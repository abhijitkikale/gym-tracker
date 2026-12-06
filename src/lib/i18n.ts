/** Translation scaffolding: English only for now. Add a language by adding a dictionary and a LANGUAGES entry. */
export const LANGUAGES = [{ id: 'en', label: 'English' }]

const en = {
  'profile.title': 'Profile',
  'profile.lifetime': 'Lifetime',
  'profile.name': 'Name',
  'profile.appearance': 'Appearance',
  'profile.theme': 'Theme',
  'profile.language': 'Language',
  'profile.reminders': 'Reminders',
} as const

export type TextKey = keyof typeof en
const dictionaries: Record<string, Partial<Record<TextKey, string>>> = { en }

/** Text for the language, falling back to English, then to the key itself. */
export function t(key: TextKey, lang = 'en'): string {
  return dictionaries[lang]?.[key] ?? en[key] ?? key
}
