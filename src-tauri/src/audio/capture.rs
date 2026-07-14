use cpal::traits::{DeviceTrait, HostTrait, StreamTrait};
use cpal::{Stream, StreamConfig};

pub struct AudioCapture {
    stream: Option<Stream>,
}

impl AudioCapture {
    pub fn new_microphone(callback: impl Fn(&[f32]) + Send + 'static) -> Result<Self, String> {
        let host = cpal::default_host();
        let device = host.default_input_device()
            .ok_or_else(|| "No microphone device found".to_string())?;

        let config = device.default_input_config()
            .map_err(|e| e.to_string())?;

        let stream = Self::build_stream(device, &config, callback)
            .map_err(|e| e.to_string())?;

        Ok(Self { stream: Some(stream) })
    }

    pub fn new_system(callback: impl Fn(&[f32]) + Send + 'static) -> Result<Self, String> {
        let host = cpal::default_host();
        let device = host.default_output_device()
            .ok_or_else(|| "No output device found".to_string())?;

        let config = device.default_output_config()
            .map_err(|e| e.to_string())?;

        let stream = Self::build_loopback_stream(device, &config, callback)
            .map_err(|e| e.to_string())?;

        Ok(Self { stream: Some(stream) })
    }

    fn build_stream(
        device: cpal::Device,
        config: &cpal::SupportedStreamConfig,
        callback: impl Fn(&[f32]) + Send + 'static,
    ) -> Result<Stream, cpal::BuildStreamError> {
        let stream_config = StreamConfig {
            channels: config.channels(),
            sample_rate: config.sample_rate(),
            buffer_size: cpal::BufferSize::Default,
        };

        match config.sample_format() {
            cpal::SampleFormat::F32 => device.build_input_stream(
                &stream_config,
                move |data: &[f32], _: &cpal::InputCallbackInfo| {
                    callback(data);
                },
                |e| eprintln!("Audio stream error: {}", e),
                None,
            ),
            cpal::SampleFormat::I16 => device.build_input_stream(
                &stream_config,
                move |data: &[i16], _: &cpal::InputCallbackInfo| {
                    let f32_data: Vec<f32> = data.iter().map(|&s| s as f32 / 32768.0).collect();
                    callback(&f32_data);
                },
                |e| eprintln!("Audio stream error: {}", e),
                None,
            ),
            cpal::SampleFormat::U16 => device.build_input_stream(
                &stream_config,
                move |data: &[u16], _: &cpal::InputCallbackInfo| {
                    let f32_data: Vec<f32> = data.iter().map(|&s| (s as f32 - 32768.0) / 32768.0).collect();
                    callback(&f32_data);
                },
                |e| eprintln!("Audio stream error: {}", e),
                None,
            ),
            _ => return Err(cpal::BuildStreamError::DeviceNotAvailable),
        }
    }

    fn build_loopback_stream(
        device: cpal::Device,
        config: &cpal::SupportedStreamConfig,
        callback: impl Fn(&[f32]) + Send + 'static,
    ) -> Result<Stream, cpal::BuildStreamError> {
        #[cfg(target_os = "windows")]
        {
            let stream_config = StreamConfig {
                channels: config.channels(),
                sample_rate: config.sample_rate(),
                buffer_size: cpal::BufferSize::Default,
            };

            match config.sample_format() {
                cpal::SampleFormat::F32 => device.build_output_stream(
                    &stream_config,
                    move |data: &mut [f32], _: &cpal::OutputCallbackInfo| {
                        callback(data);
                    },
                    |e| eprintln!("Loopback stream error: {}", e),
                    None,
                ),
                cpal::SampleFormat::I16 => device.build_output_stream(
                    &stream_config,
                    move |data: &mut [i16], _: &cpal::OutputCallbackInfo| {
                        let f32_data: Vec<f32> = data.iter().map(|&s| s as f32 / 32768.0).collect();
                        callback(&f32_data);
                    },
                    |e| eprintln!("Loopback stream error: {}", e),
                    None,
                ),
                cpal::SampleFormat::U16 => device.build_output_stream(
                    &stream_config,
                    move |data: &mut [u16], _: &cpal::OutputCallbackInfo| {
                        let f32_data: Vec<f32> = data.iter().map(|&s| (s as f32 - 32768.0) / 32768.0).collect();
                        callback(&f32_data);
                    },
                    |e| eprintln!("Loopback stream error: {}", e),
                    None,
                ),
                _ => return Err(cpal::BuildStreamError::DeviceNotAvailable),
            }
        }
        #[cfg(not(target_os = "windows"))]
        {
            Err(cpal::BuildStreamError::DeviceNotAvailable)
        }
    }

    pub fn play(&self) -> Result<(), String> {
        if let Some(stream) = &self.stream {
            stream.play().map_err(|e| e.to_string())
        } else {
            Ok(())
        }
    }

    pub fn pause(&self) -> Result<(), String> {
        if let Some(stream) = &self.stream {
            stream.pause().map_err(|e| e.to_string())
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
