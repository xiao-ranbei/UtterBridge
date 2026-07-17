pub struct VadEngine {
    speech_buffer: Vec<f32>,
}

impl VadEngine {
    pub fn new() -> Self {
        Self {
            speech_buffer: Vec::new(),
        }
    }

    pub fn process_frame(&mut self, frame: &[f32], _sample_rate: u32) {
        self.speech_buffer.extend_from_slice(frame);
    }

    pub fn drain_buffer(&mut self) -> Vec<f32> {
        self.speech_buffer.drain(..).collect()
    }
}

impl Default for VadEngine {
    fn default() -> Self {
        Self::new()
    }
}
