use cpal::traits::{DeviceTrait, HostTrait, StreamTrait};
use std::sync::{Arc, Mutex};
use std::time::Duration;

// probe_audio 用独立线程执行，避免阻塞 tokio runtime 导致前端白屏
pub use blocking_probe::probe_audio;

mod blocking_probe {
    use super::*;
    use std::sync::mpsc;

    pub async fn probe_audio() -> Result<super::AudioProbeResult, String> {
        let (tx, rx) = mpsc::channel::<Result<super::AudioProbeResult, String>>();

        std::thread::spawn(move || {
            let result = || -> Result<super::AudioProbeResult, String> {
                let host = cpal::default_host();

                let input_devices = super::enumerate_devices(&host, true).unwrap_or_default();
                let output_devices = super::enumerate_devices(&host, false).unwrap_or_default();

                let default_input = host
                    .default_input_device()
                    .and_then(|d| super::device_info(&d, true).ok());
                let default_output = host
                    .default_output_device()
                    .and_then(|d| super::device_info(&d, false).ok());

                let mic_stats = super::probe_microphone_blocking(&host);
                let loopback_stats = super::probe_loopback_blocking(&host);

                Ok(super::AudioProbeResult {
                    input_devices,
                    output_devices,
                    default_input,
                    default_output,
                    mic_stats,
                    loopback_stats,
                    probe_duration_ms: super::PROBE_DURATION_MS,
                })
            };

            let _ = tx.send(result());
        });

        // 在独立线程中等待结果，不阻塞 tokio 的 async 线程
        tokio::task::spawn_blocking(move || {
            rx.recv().map_err(|e| format!("Probe thread disconnected: {}", e))?
        })
        .await
        .map_err(|e| format!("Probe task join failed: {}", e))?
    }
}

#[derive(Debug, Clone, serde::Serialize)]
pub struct AudioDeviceInfo {
    pub name: String,
    pub is_default: bool,
    pub sample_rate: u32,
    pub channels: u16,
    pub sample_format: String,
}

#[derive(Debug, Clone, serde::Serialize)]
pub struct ProbeStats {
    pub rms_max: f32,
    pub rms_avg: f32,
    pub peak: f32,
    pub frames_collected: usize,
    pub speech_frames: usize,
    pub error: Option<String>,
}

#[derive(Debug, Clone, serde::Serialize)]
pub struct AudioProbeResult {
    pub input_devices: Vec<AudioDeviceInfo>,
    pub output_devices: Vec<AudioDeviceInfo>,
    pub default_input: Option<AudioDeviceInfo>,
    pub default_output: Option<AudioDeviceInfo>,
    pub mic_stats: Option<ProbeStats>,
    pub loopback_stats: Option<ProbeStats>,
    pub probe_duration_ms: u64,
}

const PROBE_DURATION_MS: u64 = 3000;
const VAD_THRESHOLD: f32 = 0.02;

fn enumerate_devices(
    host: &cpal::Host,
    is_input: bool,
) -> Result<Vec<AudioDeviceInfo>, String> {
    let devices = if is_input {
        host.input_devices()
    } else {
        host.output_devices()
    }
    .map_err(|e| e.to_string())?;

    let default_name = if is_input {
        host.default_input_device().and_then(|d| d.name().ok())
    } else {
        host.default_output_device().and_then(|d| d.name().ok())
    };

    let mut result = Vec::new();
    for device in devices {
        if let Ok(info) = device_info(&device, is_input) {
            result.push(AudioDeviceInfo {
                is_default: default_name.as_deref() == Some(&info.name),
                ..info
            });
        }
    }
    Ok(result)
}

fn device_info(device: &cpal::Device, is_input: bool) -> Result<AudioDeviceInfo, String> {
    let name = device.name().map_err(|e| e.to_string())?;
    let config = if is_input {
        device.default_input_config()
    } else {
        device.default_output_config()
    }
    .map_err(|e| e.to_string())?;

    Ok(AudioDeviceInfo {
        name,
        is_default: false,
        sample_rate: config.sample_rate().0,
        channels: config.channels(),
        sample_format: format!("{:?}", config.sample_format()),
    })
}

fn probe_microphone_blocking(host: &cpal::Host) -> Option<ProbeStats> {
    let device = host.default_input_device()?;
    let config = device.default_input_config().ok()?;

    let stats_arc = Arc::new(Mutex::new(ProbeStatsInner {
        rms_max: 0.0,
        rms_sum: 0.0,
        rms_count: 0,
        peak: 0.0,
        frames: 0,
        speech_frames: 0,
    }));

    let stats_clone = stats_arc.clone();
    let stream_config = cpal::StreamConfig {
        channels: config.channels(),
        sample_rate: config.sample_rate(),
        buffer_size: cpal::BufferSize::Default,
    };
    let channels = config.channels() as usize;

    let stream = match config.sample_format() {
        cpal::SampleFormat::F32 => device.build_input_stream(
            &stream_config,
            move |data: &[f32], _: &_| {
                process_frame_f32(data, channels, &stats_clone);
            },
            |e| eprintln!("Mic probe error: {}", e),
            None,
        ),
        cpal::SampleFormat::I16 => device.build_input_stream(
            &stream_config,
            move |data: &[i16], _: &_| {
                let f32_data: Vec<f32> = data.iter().map(|&s| s as f32 / 32768.0).collect();
                process_frame_f32(&f32_data, channels, &stats_clone);
            },
            |e| eprintln!("Mic probe error: {}", e),
            None,
        ),
        cpal::SampleFormat::U16 => device.build_input_stream(
            &stream_config,
            move |data: &[u16], _: &_| {
                let f32_data: Vec<f32> =
                    data.iter().map(|&s| (s as f32 - 32768.0) / 32768.0).collect();
                process_frame_f32(&f32_data, channels, &stats_clone);
            },
            |e| eprintln!("Mic probe error: {}", e),
            None,
        ),
        _ => return Some(ProbeStats {
            rms_max: 0.0,
            rms_avg: 0.0,
            peak: 0.0,
            frames_collected: 0,
            speech_frames: 0,
            error: Some("Unsupported sample format".to_string()),
        }),
    };

    let stream = match stream {
        Ok(s) => s,
        Err(e) => {
            return Some(ProbeStats {
                rms_max: 0.0,
                rms_avg: 0.0,
                peak: 0.0,
                frames_collected: 0,
                speech_frames: 0,
                error: Some(format!("Failed to open stream: {}", e)),
            });
        }
    };

    if let Err(e) = stream.play() {
        return Some(ProbeStats {
            rms_max: 0.0,
            rms_avg: 0.0,
            peak: 0.0,
            frames_collected: 0,
            speech_frames: 0,
            error: Some(format!("Failed to start stream: {}", e)),
        });
    }

    // 采集 3 秒（阻塞线程）
    std::thread::sleep(Duration::from_millis(PROBE_DURATION_MS));

    drop(stream);

    let stats = stats_arc.lock().unwrap();
    let rms_avg = if stats.rms_count > 0 {
        stats.rms_sum / stats.rms_count as f32
    } else {
        0.0
    };

    Some(ProbeStats {
        rms_max: stats.rms_max,
        rms_avg,
        peak: stats.peak,
        frames_collected: stats.frames,
        speech_frames: stats.speech_frames,
        error: None,
    })
}

fn probe_loopback_blocking(host: &cpal::Host) -> Option<ProbeStats> {
    let device = host.default_output_device()?;
    // 在 output device 上用 default_input_config 获取 loopback 格式
    // cpal 在 Windows WASAPI 上会自动设置 AUDCLNT_STREAMFLAGS_LOOPBACK
    let config = device.default_output_config().ok()?;

    let stats_arc = Arc::new(Mutex::new(ProbeStatsInner {
        rms_max: 0.0,
        rms_sum: 0.0,
        rms_count: 0,
        peak: 0.0,
        frames: 0,
        speech_frames: 0,
    }));

    let stats_clone = stats_arc.clone();
    let stream_config = cpal::StreamConfig {
        channels: config.channels(),
        sample_rate: config.sample_rate(),
        buffer_size: cpal::BufferSize::Default,
    };
    let channels = config.channels() as usize;

    // 在 output device 上调用 build_input_stream 实现 WASAPI loopback 捕获
    // cpal 的 WASAPI 后端会自动设置 AUDCLNT_STREAMFLAGS_LOOPBACK 标志
    let stream = match config.sample_format() {
        cpal::SampleFormat::F32 => device.build_input_stream(
            &stream_config,
            move |data: &[f32], _: &_| {
                process_frame_f32(data, channels, &stats_clone);
            },
            |e| eprintln!("Loopback probe error: {}", e),
            None,
        ),
        cpal::SampleFormat::I16 => device.build_input_stream(
            &stream_config,
            move |data: &[i16], _: &_| {
                let f32_data: Vec<f32> = data.iter().map(|&s| s as f32 / 32768.0).collect();
                process_frame_f32(&f32_data, channels, &stats_clone);
            },
            |e| eprintln!("Loopback probe error: {}", e),
            None,
        ),
        cpal::SampleFormat::U16 => device.build_input_stream(
            &stream_config,
            move |data: &[u16], _: &_| {
                let f32_data: Vec<f32> =
                    data.iter().map(|&s| (s as f32 - 32768.0) / 32768.0).collect();
                process_frame_f32(&f32_data, channels, &stats_clone);
            },
            |e| eprintln!("Loopback probe error: {}", e),
            None,
        ),
        _ => return Some(ProbeStats {
            rms_max: 0.0,
            rms_avg: 0.0,
            peak: 0.0,
            frames_collected: 0,
            speech_frames: 0,
            error: Some("Unsupported sample format".to_string()),
        }),
    };

    let stream = match stream {
        Ok(s) => s,
        Err(e) => {
            return Some(ProbeStats {
                rms_max: 0.0,
                rms_avg: 0.0,
                peak: 0.0,
                frames_collected: 0,
                speech_frames: 0,
                error: Some(format!("Failed to open stream: {}", e)),
            });
        }
    };

    if let Err(e) = stream.play() {
        return Some(ProbeStats {
            rms_max: 0.0,
            rms_avg: 0.0,
            peak: 0.0,
            frames_collected: 0,
            speech_frames: 0,
            error: Some(format!("Failed to start stream: {}", e)),
        });
    }

    std::thread::sleep(Duration::from_millis(PROBE_DURATION_MS));

    drop(stream);

    let stats = stats_arc.lock().unwrap();
    let rms_avg = if stats.rms_count > 0 {
        stats.rms_sum / stats.rms_count as f32
    } else {
        0.0
    };

    Some(ProbeStats {
        rms_max: stats.rms_max,
        rms_avg,
        peak: stats.peak,
        frames_collected: stats.frames,
        speech_frames: stats.speech_frames,
        error: None,
    })
}

struct ProbeStatsInner {
    rms_max: f32,
    rms_sum: f32,
    rms_count: usize,
    peak: f32,
    frames: usize,
    speech_frames: usize,
}

fn process_frame_f32(data: &[f32], channels: usize, stats: &Arc<Mutex<ProbeStatsInner>>) {
    // 转 mono
    let mono: Vec<f32> = if channels <= 1 {
        data.to_vec()
    } else {
        data.chunks(channels)
            .map(|chunk| chunk.iter().sum::<f32>() / channels as f32)
            .collect()
    };

    // 计算 RMS（按 256 样本为一帧）
    let frame_size = 256;
    for chunk in mono.chunks(frame_size) {
        if chunk.len() < frame_size / 2 {
            continue;
        }
        let sum_sq: f32 = chunk.iter().map(|&x| x * x).sum();
        let rms = (sum_sq / chunk.len() as f32).sqrt();
        let peak = chunk.iter().map(|&x| x.abs()).fold(0.0f32, f32::max);

        let mut s = stats.lock().unwrap();
        s.frames += 1;
        if rms > s.rms_max {
            s.rms_max = rms;
        }
        if peak > s.peak {
            s.peak = peak;
        }
        s.rms_sum += rms;
        s.rms_count += 1;
        if rms > VAD_THRESHOLD {
            s.speech_frames += 1;
        }
    }
}
