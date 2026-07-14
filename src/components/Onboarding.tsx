import { useState } from 'react';

interface OnboardingProps {
  onComplete: () => void;
}

const steps = [
  {
    title: '欢迎使用 UtterBridge',
    subtitle: '日语会议实时辅助工具',
    description: '帮助您在日语会议中实时理解和回复',
    button: '继续',
  },
  {
    title: '隐私声明',
    subtitle: '我们尊重您的隐私',
    description: '• 麦克风音频仅本地存储，不上传\n• AI 分析时会发送文本到 LLM 服务商\n• 您可随时关闭录制、删除历史',
    button: '我同意',
  },
  {
    title: '开始使用',
    subtitle: '准备就绪',
    description: '点击开始使用，首次使用建议先下载模型',
    button: '开始使用',
  },
];

export function Onboarding({ onComplete }: OnboardingProps) {
  const [currentStep, setCurrentStep] = useState(0);

  const handleNext = () => {
    if (currentStep < steps.length - 1) {
      setCurrentStep(currentStep + 1);
    } else {
      onComplete();
    }
  };

  const step = steps[currentStep];

  return (
    <div className="fixed inset-0 bg-black/80 backdrop-blur-sm flex items-center justify-center z-50">
      <div className="bg-gray-900/90 rounded-2xl p-8 w-[320px] border border-white/10">
        <div className="flex justify-center mb-6">
          <div className="w-16 h-16 rounded-full bg-gradient-to-br from-blue-500 to-green-500 flex items-center justify-center">
            <span className="text-white text-2xl font-bold">U</span>
          </div>
        </div>

        <h2 className="text-xl font-bold text-white text-center mb-2">{step.title}</h2>
        <p className="text-white/50 text-center mb-6">{step.subtitle}</p>

        <div className="bg-black/30 rounded-lg p-4 mb-6">
          <pre className="text-xs text-white/70 whitespace-pre-wrap">
            {step.description}
          </pre>
        </div>

        <div className="flex justify-center gap-2 mb-6">
          {steps.map((_, index) => (
            <div
              key={index}
              className={`w-2 h-2 rounded-full transition-colors ${
                index === currentStep ? 'bg-blue-500' : 'bg-white/20'
              }`}
            />
          ))}
        </div>

        <button
          onClick={handleNext}
          className="w-full py-3 bg-blue-500 hover:bg-blue-600 text-white rounded-lg font-medium transition-colors"
        >
          {step.button}
        </button>
      </div>
    </div>
  );
}
