pub mod capture;
pub mod mixer;
pub mod vad;
pub mod probe;

use std::sync::{Arc, Mutex};
use std::thread;
use std::time::Duration;

use vad::VadEngine;

#[derive(Debug, Clone, serde::Serialize)]
pub struct VoiceSegment {
    pub source: Source,
    pub data: Vec<f32>,
    pub sample_rate: u32,
    pub duration_ms: u64,
    pub timestamp_ms: u64,
}

#[derive(Debug, Clone, PartialEq, serde::Serialize)]
pub enum Source {
    System,
    Microphone,
}

struct AudioSourceState {
    buffer: Vec<f32>,
    vad: VadEngine,
    in_speech: bool,
    silence_frames: usize,
    start_time_ms: u64,
}

impl AudioSourceState {
    fn new() -> Self {
        Self {
            buffer: Vec::new(),
            vad: VadEngine::new(),
            in_speech: false,
            silence_frames: 0,
            start_time_ms: 0,
        }
    }
}

unsafe impl Send for AudioSourceState {}
unsafe impl Sync for AudioSourceState {}

pub struct AudioEngine {
    is_running: Arc<Mutex<bool>>,
    tts_active: Arc<Mutex<bool>>,
    mic_state: Arc<Mutex<AudioSourceState>>,
    system_state: Arc<Mutex<AudioSourceState>>,
    target_sample_rate: u32,
}

impl AudioEngine {
    pub fn new() -> Self {
        Self {
            is_running: Arc::new(Mutex::new(false)),
            tts_active: Arc::new(Mutex::new(false)),
            mic_state: Arc::new(Mutex::new(AudioSourceState::new())),
            system_state: Arc::new(Mutex::new(AudioSourceState::new())),
            target_sample_rate: 16000,
        }
    }

    pub fn start<F>(&self, callback: F) -> Result<(), String>
    where
        F: FnMut(VoiceSegment) + Send + 'static,
    {
        let mut running = self.is_running.lock().map_err(|e| e.to_string())?;
        if *running {
            return Ok(());
        }
        *running = true;

        let is_running_clone = self.is_running.clone();
        let tts_active_clone = self.tts_active.clone();
        let mic_state_clone = self.mic_state.clone();
        let system_state_clone = self.system_state.clone();
        let target_sample_rate = self.target_sample_rate;

        thread::spawn(move || {
            Self::audio_thread_main(
                is_running_clone,
                tts_active_clone,
                mic_state_clone,
                system_state_clone,
                target_sample_rate,
                callback,
            );
        });

        Ok(())
    }

    pub fn stop(&self) {
        let mut running = self.is_running.lock().unwrap();
        *running = false;
    }

    pub fn set_tts_active(&self, active: bool) {
        let mut tts = self.tts_active.lock().unwrap();
        *tts = active;
    }

    fn audio_thread_main<F>(
        is_running: Arc<Mutex<bool>>,
        tts_active: Arc<Mutex<bool>>,
        mic_state: Arc<Mutex<AudioSourceState>>,
        system_state: Arc<Mutex<AudioSourceState>>,
        target_sample_rate: u32,
        mut callback: F,
    ) where
        F: FnMut(VoiceSegment) + Send + 'static,
    {
        let mic_buffer = mic_state.clone();
        let mic_callback = move |data: &[f32]| {
            let mut s = mic_buffer.lock().unwrap();
            s.buffer.extend_from_slice(data);
        };

        let sys_buffer = system_state.clone();
        let sys_callback = move |data: &[f32]| {
            let mut s = sys_buffer.lock().unwrap();
            s.buffer.extend_from_slice(data);
        };

        let mic_capture = match capture::AudioCapture::new_microphone(mic_callback, target_sample_rate)
        {
            Ok(cap) => {
                if let Err(e) = cap.play() {
                    eprintln!("Failed to start mic capture: {}", e);
                }
                Some(cap)
            }
            Err(e) => {
                eprintln!("Microphone capture unavailable: {}", e);
                None
            }
        };

        let sys_capture =
            match capture::AudioCapture::new_system(sys_callback, target_sample_rate) {
                Ok(cap) => {
                    if let Err(e) = cap.play() {
                        eprintln!("Failed to start system capture: {}", e);
                    }
                    Some(cap)
                }
                Err(e) => {
                    eprintln!("System capture unavailable: {}", e);
                    None
                }
            };

        let start_time = std::time::Instant::now();
        let frame_size = 512;
        let max_silence_frames = 15;
        let mut sample_count = 0u64;

        // 回声抑制：记录最近麦克风段的时间戳，抑制 system 源的重复段
        let last_mic_segment_ms = Arc::new(Mutex::new(0u64));

        // 包装回调：麦克风段正常输出并记录时间戳；system 段在 2s 内有麦克风段则跳过
        let last_mic_clone = last_mic_segment_ms.clone();
        let mut wrapped_callback = move |segment: VoiceSegment| {
            if segment.source == Source::Microphone {
                *last_mic_clone.lock().unwrap() = segment.timestamp_ms + segment.duration_ms;
                callback(segment);
            } else {
                // System 段：如果距离最近麦克风段 < 2s，认为是回声重复，跳过
                let last_mic = *last_mic_clone.lock().unwrap();
                if segment.timestamp_ms > last_mic && segment.timestamp_ms - last_mic < 2000 {
                    eprintln!(
                        "Echo suppression: skipping system segment (mic was {}ms ago)",
                        segment.timestamp_ms - last_mic
                    );
                    return;
                }
                callback(segment);
            }
        };

        while *is_running.lock().unwrap() {
            if *tts_active.lock().unwrap() {
                thread::sleep(Duration::from_millis(10));
                continue;
            }

            let elapsed_ms = start_time.elapsed().as_millis() as u64;

            if mic_capture.is_none() {
                let mut mock_frame = vec![0.0f32; frame_size];
                for i in 0..frame_size {
                    let t = sample_count as f32 / target_sample_rate as f32;
                    mock_frame[i] = (std::f32::consts::PI * 2.0 * 440.0 * t).sin() * 0.15
                        + (std::f32::consts::PI * 2.0 * 880.0 * t).sin() * 0.05;
                    sample_count += 1;
                }
                let mut s = mic_state.lock().unwrap();
                s.buffer.extend_from_slice(&mock_frame);
            }

            Self::process_source(
                &mic_state,
                frame_size,
                max_silence_frames,
                elapsed_ms,
                Source::Microphone,
                target_sample_rate,
                &mut wrapped_callback,
            );

            Self::process_source(
                &system_state,
                frame_size,
                max_silence_frames,
                elapsed_ms,
                Source::System,
                target_sample_rate,
                &mut wrapped_callback,
            );

            thread::sleep(Duration::from_millis(20));
        }

        drop(mic_capture);
        drop(sys_capture);
    }

    fn process_source<F>(
        state: &Arc<Mutex<AudioSourceState>>,
        frame_size: usize,
        max_silence_frames: usize,
        current_time_ms: u64,
        source: Source,
        sample_rate: u32,
        callback: &mut F,
    ) where
        F: FnMut(VoiceSegment) + Send + 'static,
    {
        let mut s = state.lock().unwrap();

        while s.buffer.len() >= frame_size {
            let frame: Vec<f32> = s.buffer.drain(..frame_size).collect();
            let rms = Self::rms(&frame);
            let is_speech = rms > 0.02;

            if is_speech {
                s.silence_frames = 0;
                if !s.in_speech {
                    s.in_speech = true;
                    s.start_time_ms = current_time_ms;
                    s.vad = VadEngine::new();
                }
                s.vad.process_frame(&frame, sample_rate);
            } else if s.in_speech {
                s.silence_frames += 1;
                s.vad.process_frame(&frame, sample_rate);

                if s.silence_frames >= max_silence_frames {
                    s.in_speech = false;
                    s.silence_frames = 0;

                    let data = s.vad.drain_buffer();
                    let duration_ms = (data.len() * 1000) as u64 / sample_rate as u64;

                    if duration_ms > 100 {
                        drop(s);
                        callback(VoiceSegment {
                            source: source.clone(),
                            data,
                            sample_rate,
                            duration_ms,
                            timestamp_ms: current_time_ms.saturating_sub(duration_ms),
                        });
                        return;
                    }
                }
            }
        }
    }

    fn rms(frame: &[f32]) -> f32 {
        if frame.is_empty() {
            return 0.0;
        }
        let sum_sq: f32 = frame.iter().map(|x| x * x).sum();
        (sum_sq / frame.len() as f32).sqrt()
    }
}

impl Default for AudioEngine {
    fn default() -> Self {
        Self::new()
    }
}
