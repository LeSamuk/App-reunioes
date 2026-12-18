import type { Meeting } from './types'

const MEETINGS_KEY = 'reunioes.meetings.v1'
const API_KEY = 'reunioes.anthropicKey'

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
