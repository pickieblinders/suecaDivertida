import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Localization from 'expo-localization';
import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';

import en from './locales/en.json';
import es from './locales/es.json';
import ptPT from './locales/pt-PT.json';

export const SUPPORTED_LANGUAGES = ['pt-PT', 'en', 'es'] as const;
export type SupportedLanguage = (typeof SUPPORTED_LANGUAGES)[number];

const LANGUAGE_STORAGE_KEY = 'sueca-divertida:language';

function detectDeviceLanguage(): SupportedLanguage {
  const tag = Localization.getLocales()[0]?.languageCode;
  if (tag === 'pt') return 'pt-PT';
  if (tag === 'es') return 'es';
  if (tag === 'en') return 'en';
  return 'pt-PT';
}

export async function initI18n(): Promise<void> {
  const stored = await AsyncStorage.getItem(LANGUAGE_STORAGE_KEY);
  const initialLanguage: SupportedLanguage =
    stored && (SUPPORTED_LANGUAGES as readonly string[]).includes(stored)
      ? (stored as SupportedLanguage)
      : detectDeviceLanguage();

  await i18n.use(initReactI18next).init({
    resources: {
      'pt-PT': { translation: ptPT },
      en: { translation: en },
      es: { translation: es },
    },
    lng: initialLanguage,
    fallbackLng: 'pt-PT',
    interpolation: { escapeValue: false },
    compatibilityJSON: 'v4',
  });
}

export async function setLanguage(language: SupportedLanguage): Promise<void> {
  await i18n.changeLanguage(language);
  await AsyncStorage.setItem(LANGUAGE_STORAGE_KEY, language);
}

export default i18n;
