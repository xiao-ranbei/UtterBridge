use std::collections::VecDeque;

#[derive(Debug, Clone)]
pub struct VadSegment {
    pub data: Vec<f32>,
    pub sample_rate: u32,
    pub duration_ms: u64,
}

pub struct VadEngine {
    buffer: VecDeque<f32>,
    in_speech: bool,
    silence_frames: usize,
    max_silence_frames: usize,
    frame_size: usize,
    threshold: f32,
}

impl VadEngine {
    pub fn new() -> Self {
        Self {
            buffer: VecDeque::new(),
            in_speech: false,
            silence_frames: 0,
            max_silence_frames: 20,
            frame_size: 512,
            threshold: 0.02,
        }
    }

    fn rms(&self, frame: &[f32]) -> f32 {
        let sum_sq: f32 = frame.iter().map(|x| x * x).sum();
        (sum_sq / frame.len() as f32).sqrt()
    }

    pub fn process_frame(&mut self, frame: &[f32], _sample_rate: u32) {
        for &sample in frame {
            self.buffer.push_back(sample);
        }

        while self.buffer.len() >= self.frame_size {
            let mut frame_data = Vec::with_capacity(self.frame_size);
            for _ in 0..self.frame_size {
                frame_data.push(self.buffer.pop_front().unwrap());
            }

            let rms = self.rms(&frame_data);
            let is_speech = rms > self.threshold;

            if is_speech {
                self.silence_frames = 0;
                if !self.in_speech {
                    self.in_speech = true;
                }
            } else {
                if self.in_speech {
                    self.silence_frames += 1;
                    if self.silence_frames >= self.max_silence_frames {
                        self.in_speech = false;
                        self.silence_frames = 0;
                    }
                }
            }
        }
    }

    pub fn pop_segment(&mut self) -> Option<VadSegment> {
        if !self.in_speech && self.buffer.len() > self.frame_size * 2 {
            let data: Vec<f32> = self.buffer.drain(..).collect();
            let duration_ms = (data.len() * 1000) as u64 / 16000;

            if duration_ms > 50 {
                return Some(VadSegment {
                    data,
                    sample_rate: 16000,
                    duration_ms,
                });
            }
        }
        None
    }
}
