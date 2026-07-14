pub mod capture;
pub mod mixer;
pub mod vad;

use std::sync::{Arc, Mutex};

#[derive(Debug, Clone, serde::Serialize)]
pub struct VoiceSegment {
    pub source: Source,
    pub data: Vec<f32>,
    pub sample_rate: u32,
    pub duration_ms: u64,
    pub timestamp_ms: u64,
}

#[derive(Debug, Clone, serde::Serialize)]
pub enum Source {
    System,
    Microphone,
}

pub struct AudioEngine {
    is_running: Arc<Mutex<bool>>,
    tts_active: Arc<Mutex<bool>>,
}

impl AudioEngine {
    pub fn new() -> Self {
        Self {
            is_running: Arc::new(Mutex::new(false)),
            tts_active: Arc::new(Mutex::new(false)),
        }
    }

    pub fn start<F>(&mut self, mut callback: F) -> Result<(), String>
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

        std::thread::spawn(move || {
            Self::run_capture_loop(is_running_clone, tts_active_clone, callback);
        });

        Ok(())
    }

    pub fn stop(&mut self) {
        let mut running = self.is_running.lock().unwrap();
        *running = false;
    }

    pub fn set_tts_active(&self, active: bool) {
        let mut tts = self.tts_active.lock().unwrap();
        *tts = active;
    }

    fn run_capture_loop<F>(
        is_running: Arc<Mutex<bool>>,
        tts_active: Arc<Mutex<bool>>,
        mut callback: F,
    ) where
        F: FnMut(VoiceSegment) + Send + 'static,
    {
        let mut sample_count = 0u64;
        let sample_rate = 16000u32;
        let frame_size = 512;
        let mut buffer = vec![0.0f32; frame_size];
        let mut segment_data: Vec<f32> = Vec::new();
        let mut segment_start = 0u64;
        let mut in_segment = false;
        let mut silence_count = 0;

        while *is_running.lock().unwrap() {
            let tts = *tts_active.lock().unwrap();
            if tts {
                std::thread::sleep(std::time::Duration::from_millis(10));
                continue;
            }

            for i in 0..frame_size {
                buffer[i] = (std::f32::consts::PI * 2.0 * 440.0 * sample_count as f32 / sample_rate as f32).sin() * 0.1;
                buffer[i] += (std::f32::consts::PI * 2.0 * 880.0 * sample_count as f32 / sample_rate as f32).sin() * 0.05;
                sample_count += 1;
            }

            let rms: f32 = buffer.iter().map(|x| x * x).sum::<f32>().sqrt() / frame_size as f32;
            let is_speech = rms > 0.01;
            let timestamp_ms = sample_count * 1000 / sample_rate as u64;

            if is_speech {
                silence_count = 0;
                if !in_segment {
                    in_segment = true;
                    segment_start = timestamp_ms;
                    segment_data.clear();
                }
                segment_data.extend_from_slice(&buffer);
            } else if in_segment {
                silence_count += 1;
                if silence_count >= 10 {
                    in_segment = false;
                    let duration_ms = (segment_data.len() * 1000) as u64 / sample_rate as u64;
                    if duration_ms > 50 {
                        callback(VoiceSegment {
                            source: Source::Microphone,
                            data: segment_data.clone(),
                            sample_rate,
                            duration_ms,
                            timestamp_ms: segment_start,
                        });
                    }
                    segment_data.clear();
                }
            }

            std::thread::sleep(std::time::Duration::from_millis(30));
        }
    }
}
