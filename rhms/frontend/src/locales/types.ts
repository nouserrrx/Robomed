export type Language = 'fr' | 'en' | 'ar'

export type TranslationDictionary = Record<string, string>

export interface Translations {
  [key: string]: {
    fr: string
    en: string
    ar: string
  }
}
