use cpal::traits::{DeviceTrait, HostTrait, StreamTrait};
use cpal::{Stream, StreamConfig};

use super::mixer::AudioMixer;

pub struct AudioCapture {
    stream: Option<Stream>,
}

impl AudioCapture {
    pub fn new_microphone(
        callback: impl Fn(&[f32]) + Send + 'static,
        target_sample_rate: u32,
    ) -> Result<Self, String> {
        let host = cpal::default_host();
        let device = host
            .default_input_device()
            .ok_or_else(|| "No microphone device found".to_string())?;

        let config = device
            .default_input_config()
            .map_err(|e| e.to_string())?;

        let mixer = AudioMixer::new(target_sample_rate);

        let stream = Self::build_input_stream(&device, &config, mixer, callback)
            .map_err(|e| e.to_string())?;

        Ok(Self {
            stream: Some(stream),
        })
    }

    pub fn new_system(
        callback: impl Fn(&[f32]) + Send + 'static,
        target_sample_rate: u32,
    ) -> Result<Self, String> {
        #[cfg(target_os = "windows")]
        {
            let host = cpal::default_host();
            let device = host
                .default_output_device()
                .ok_or_else(|| "No output device found".to_string())?;

            let config = device
                .default_output_config()
                .map_err(|e| e.to_string())?;

            let mixer = AudioMixer::new(target_sample_rate);

            let stream = Self::build_loopback_stream(&device, &config, mixer, callback)
                .map_err(|e| e.to_string())?;

            Ok(Self {
                stream: Some(stream),
            })
        }
        #[cfg(not(target_os = "windows"))]
        {
            Err("System audio capture not supported on this platform".to_string())
        }
    }

    fn build_input_stream(
        device: &cpal::Device,
        config: &cpal::SupportedStreamConfig,
        mixer: AudioMixer,
        callback: impl Fn(&[f32]) + Send + 'static,
    ) -> Result<Stream, cpal::BuildStreamError> {
        let stream_config = StreamConfig {
            channels: config.channels(),
            sample_rate: config.sample_rate(),
            buffer_size: cpal::BufferSize::Default,
        };

        let channels = config.channels() as usize;
        let source_rate = config.sample_rate().0;

        match config.sample_format() {
            cpal::SampleFormat::F32 => device.build_input_stream(
                &stream_config,
                move |data: &[f32], _: &cpal::InputCallbackInfo| {
                    let mono = Self::to_mono(data, channels);
                    let resampled = mixer.resample(&mono, source_rate);
                    callback(&resampled);
                },
                |e| eprintln!("Audio stream error: {}", e),
                None,
            ),
            cpal::SampleFormat::I16 => device.build_input_stream(
                &stream_config,
                move |data: &[i16], _: &cpal::InputCallbackInfo| {
                    let f32_data: Vec<f32> = data.iter().map(|&s| s as f32 / 32768.0).collect();
                    let mono = Self::to_mono(&f32_data, channels);
                    let resampled = mixer.resample(&mono, source_rate);
                    callback(&resampled);
                },
                |e| eprintln!("Audio stream error: {}", e),
                None,
            ),
            cpal::SampleFormat::U16 => device.build_input_stream(
                &stream_config,
                move |data: &[u16], _: &cpal::InputCallbackInfo| {
                    let f32_data: Vec<f32> =
                        data.iter().map(|&s| (s as f32 - 32768.0) / 32768.0).collect();
                    let mono = Self::to_mono(&f32_data, channels);
                    let resampled = mixer.resample(&mono, source_rate);
                    callback(&resampled);
                },
                |e| eprintln!("Audio stream error: {}", e),
                None,
            ),
            _ => Err(cpal::BuildStreamError::DeviceNotAvailable),
        }
    }

    fn build_loopback_stream(
        device: &cpal::Device,
        config: &cpal::SupportedStreamConfig,
        mixer: AudioMixer,
        callback: impl Fn(&[f32]) + Send + 'static,
    ) -> Result<Stream, cpal::BuildStreamError> {
        let stream_config = StreamConfig {
            channels: config.channels(),
            sample_rate: config.sample_rate(),
            buffer_size: cpal::BufferSize::Default,
        };

        let channels = config.channels() as usize;
        let source_rate = config.sample_rate().0;

        match config.sample_format() {
            cpal::SampleFormat::F32 => device.build_output_stream(
                &stream_config,
                move |data: &mut [f32], _: &cpal::OutputCallbackInfo| {
                    let mono = Self::to_mono(data, channels);
                    let resampled = mixer.resample(&mono, source_rate);
                    callback(&resampled);
                    for s in data.iter_mut() {
                        *s = 0.0;
                    }
                },
                |e| eprintln!("Loopback stream error: {}", e),
                None,
            ),
            cpal::SampleFormat::I16 => device.build_output_stream(
                &stream_config,
                move |data: &mut [i16], _: &cpal::OutputCallbackInfo| {
                    let f32_data: Vec<f32> = data.iter().map(|&s| s as f32 / 32768.0).collect();
                    let mono = Self::to_mono(&f32_data, channels);
                    let resampled = mixer.resample(&mono, source_rate);
                    callback(&resampled);
                    for s in data.iter_mut() {
                        *s = 0;
                    }
                },
                |e| eprintln!("Loopback stream error: {}", e),
                None,
            ),
            cpal::SampleFormat::U16 => device.build_output_stream(
                &stream_config,
                move |data: &mut [u16], _: &cpal::OutputCallbackInfo| {
                    let f32_data: Vec<f32> =
                        data.iter().map(|&s| (s as f32 - 32768.0) / 32768.0).collect();
                    let mono = Self::to_mono(&f32_data, channels);
                    let resampled = mixer.resample(&mono, source_rate);
                    callback(&resampled);
                    for s in data.iter_mut() {
                        *s = 32768;
                    }
                },
                |e| eprintln!("Loopback stream error: {}", e),
                None,
            ),
            _ => Err(cpal::BuildStreamError::DeviceNotAvailable),
        }
    }

    fn to_mono(data: &[f32], channels: usize) -> Vec<f32> {
        if channels <= 1 {
            return data.to_vec();
        }

        let mut result = Vec::with_capacity(data.len() / channels);
        for chunk in data.chunks(channels) {
            let sum: f32 = chunk.iter().sum();
            result.push(sum / channels as f32);
        }
        result
    }

    pub fn play(&self) -> Result<(), String> {
        if let Some(stream) = &self.stream {
            stream.play().map_err(|e| e.to_string())
        } else {
            Ok(())
        }
    }
}

impl Drop for AudioCapture {
    fn drop(&mut self) {
        if let Some(stream) = self.stream.take() {
            let _ = stream.pause();
        }
    }
}
