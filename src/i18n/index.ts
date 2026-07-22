import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import zh from './locales/zh';
import ja from './locales/ja';
import en from './locales/en';

export type AppLanguage = 'zh' | 'ja' | 'en';

export const SUPPORTED_LANGUAGES: AppLanguage[] = ['zh', 'ja', 'en'];

/**
 * 初始化 i18n
 * @param initialLanguage 初始语言（来自 config.ui.language）
 */
export function initI18n(initialLanguage: string = 'zh') {
  // 兼容配置中可能存储的 BCP47 形式（zh-CN / ja-JP / en-US）
  const normalized: AppLanguage = normalizeLanguage(initialLanguage);

  i18n.use(initReactI18next).init({
    resources: {
      zh: { translation: zh },
      ja: { translation: ja },
      en: { translation: en },
    },
    lng: normalized,
    fallbackLng: 'zh',
    interpolation: {
      escapeValue: false, // React 已防注入
    },
  });
  return i18n;
}

/**
 * 将任意语言标识规范化为 AppLanguage
 */
export function normalizeLanguage(lang: string): AppLanguage {
  const lower = lang.toLowerCase();
  if (lower.startsWith('zh')) return 'zh';
  if (lower.startsWith('ja')) return 'ja';
  if (lower.startsWith('en')) return 'en';
  return 'zh';
}

export default i18n;
