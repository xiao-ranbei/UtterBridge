import { useState } from 'react';
import { useTranslation } from 'react-i18next';

interface OnboardingProps {
  onComplete: () => void;
}

type StepKey = 'welcome' | 'privacy' | 'ready';
const STEP_KEYS: StepKey[] = ['welcome', 'privacy', 'ready'];

export function Onboarding({ onComplete }: OnboardingProps) {
  const { t } = useTranslation();
  const [currentStep, setCurrentStep] = useState(0);

  const handleNext = () => {
    if (currentStep < STEP_KEYS.length - 1) {
      setCurrentStep(currentStep + 1);
    } else {
      onComplete();
    }
  };

  const stepKey = STEP_KEYS[currentStep];
  const title = t(`onboarding.${stepKey}.title`);
  const subtitle = t(`onboarding.${stepKey}.subtitle`);
  const description = t(`onboarding.${stepKey}.description`);
  const button = t(`onboarding.${stepKey}.button`);

  return (
    <div className="fixed inset-0 bg-black/80 backdrop-blur-sm flex items-center justify-center z-50">
      <div className="bg-gray-900/90 rounded-2xl p-8 w-[320px] border border-white/10">
        <div className="flex justify-center mb-6">
          <div className="w-16 h-16 rounded-full bg-gradient-to-br from-blue-500 to-green-500 flex items-center justify-center">
            <span className="text-white text-2xl font-bold">U</span>
          </div>
        </div>

        <h2 className="text-xl font-bold text-white text-center mb-2">{title}</h2>
        <p className="text-white/50 text-center mb-6">{subtitle}</p>

        <div className="bg-black/30 rounded-lg p-4 mb-6">
          <pre className="text-xs text-white/70 whitespace-pre-wrap">
            {description}
          </pre>
        </div>

        <div className="flex justify-center gap-2 mb-6">
          {STEP_KEYS.map((_, index) => (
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
          {button}
        </button>
      </div>
    </div>
  );
}
