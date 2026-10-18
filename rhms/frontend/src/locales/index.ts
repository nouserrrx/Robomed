import { fr } from './fr'
import { en } from './en'
import { ar } from './ar'
import type { Language, Translations, TranslationDictionary } from './types'

export { fr, en, ar }
export type { Language, Translations, TranslationDictionary }

export const translations: Translations = {}

const allKeys = new Set([...Object.keys(fr), ...Object.keys(en), ...Object.keys(ar)])
for (const key of allKeys) {
  translations[key] = {
    fr: fr[key] || '',
    en: en[key] || '',
    ar: ar[key] || '',
  }
}

export default translations
