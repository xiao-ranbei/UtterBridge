#[derive(Clone)]
pub struct AudioMixer {
    target_sample_rate: u32,
}

impl AudioMixer {
    pub fn new(target_sample_rate: u32) -> Self {
        Self {
            target_sample_rate,
        }
    }

    pub fn resample(&self, data: &[f32], source_rate: u32) -> Vec<f32> {
        if source_rate == self.target_sample_rate {
            return data.to_vec();
        }

        let ratio = self.target_sample_rate as f32 / source_rate as f32;
        let output_len = (data.len() as f32 * ratio).round() as usize;

        let mut output = Vec::with_capacity(output_len);
        for i in 0..output_len {
            let src_pos = i as f32 / ratio;
            let src_idx = src_pos.floor() as usize;

            if src_idx < data.len() - 1 {
                let frac = src_pos - src_idx as f32;
                let val = data[src_idx] * (1.0f32 - frac) + data[src_idx + 1] * frac;
                output.push(val);
            } else if src_idx < data.len() {
                output.push(data[src_idx]);
            }
        }

        output
    }
}
