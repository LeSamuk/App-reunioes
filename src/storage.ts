import type { Meeting } from './types'

const MEETINGS_KEY = 'reunioes.meetings.v1'
const API_KEY = 'reunioes.anthropicKey'
const GEMINI_KEY = 'reunioes.geminiKey'
const PROVIDER_KEY = 'reunioes.provider'

export type Provider = 'gemini' | 'claude'

export function getProvider(): Provider {
  return localStorage.getItem(PROVIDER_KEY) === 'claude' ? 'claude' : 'gemini'
}

export function setProvider(p: Provider) {
  localStorage.setItem(PROVIDER_KEY, p)
}

export function getGeminiKey(): string {
  return localStorage.getItem(GEMINI_KEY) ?? ''
}

export function setGeminiKey(key: string) {
  if (key) localStorage.setItem(GEMINI_KEY, key)
  else localStorage.removeItem(GEMINI_KEY)
}

/** chave da IA escolhida está configurada? */
export function hasAiKey(): boolean {
  return getProvider() === 'claude' ? !!getApiKey() : !!getGeminiKey()
}

export function loadMeetings(): Meeting[] {
  try {
    const raw = localStorage.getItem(MEETINGS_KEY)
    return raw ? (JSON.parse(raw) as Meeting[]) : []
  } catch {
    return []
  }
}

export function saveMeetings(meetings: Meeting[]) {
  localStorage.setItem(MEETINGS_KEY, JSON.stringify(meetings))
}

export function getApiKey(): string {
  return localStorage.getItem(API_KEY) ?? ''
}

export function setApiKey(key: string) {
  if (key) localStorage.setItem(API_KEY, key)
  else localStorage.removeItem(API_KEY)
}

export function newId(): string {
  return crypto.randomUUID?.() ?? Math.random().toString(36).slice(2) + Date.now().toString(36)
}

const WELCOME_KEY = 'reunioes.welcomeSeen'
export const welcomeSeen = () => localStorage.getItem(WELCOME_KEY) === '1'
export const setWelcomeSeen = (v: boolean) =>
  v ? localStorage.setItem(WELCOME_KEY, '1') : localStorage.removeItem(WELCOME_KEY)
