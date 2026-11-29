import type { ChatMessage, Gender } from '../types'

const STORAGE_KEY = 'stone-age-companion:conversation-store:v1'
const STORE_VERSION = 1 as const
const MAX_SAVED_MESSAGES = 500

type StoredConversations = Partial<Record<Gender, ChatMessage[]>>
type ConversationStore = {
  version: typeof STORE_VERSION
  activeCharacter: Gender
  conversations: StoredConversations
}

export type InitialConversationSession = {
  gender: Gender
  messages: ChatMessage[]
}

function emptyStore(): ConversationStore {
  return { version: STORE_VERSION, activeCharacter: 'male', conversations: {} }
}

function validGender(value: unknown): value is Gender {
  return value === 'male' || value === 'female'
}

function sanitizeMessages(value: unknown): ChatMessage[] {
  if (!Array.isArray(value)) return []
  return value
    .filter((item): item is Record<string, unknown> => Boolean(item) && typeof item === 'object')
    .filter((item) => (item.role === 'user' || item.role === 'assistant') && typeof item.content === 'string')
    .map((item) => ({
      id: typeof item.id === 'string' && item.id ? item.id : `saved-${Date.now()}-${Math.random().toString(36).slice(2)}`,
      role: item.role as ChatMessage['role'],
      content: (item.content as string).slice(0, 4000),
      ...(typeof item.language === 'string' ? { language: item.language.slice(0, 20) } : {})
    }))
    .slice(-MAX_SAVED_MESSAGES)
}

function readStore(): ConversationStore {
  if (typeof window === 'undefined') return emptyStore()
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY)
    if (!raw) return emptyStore()
    const parsed = JSON.parse(raw) as Record<string, unknown>
    const rawConversations = parsed.conversations && typeof parsed.conversations === 'object'
      ? parsed.conversations as Record<string, unknown>
      : {}
    return {
      version: STORE_VERSION,
      activeCharacter: validGender(parsed.activeCharacter) ? parsed.activeCharacter : 'male',
      conversations: {
        male: sanitizeMessages(rawConversations.male),
        female: sanitizeMessages(rawConversations.female)
      }
    }
  } catch {
    return emptyStore()
  }
}

export function loadInitialConversationSession(
  welcome: Record<Gender, string>
): InitialConversationSession {
  const store = readStore()
  const gender = store.activeCharacter
  const saved = store.conversations[gender] ?? []
  return {
    gender,
    messages: saved.length
      ? saved
      : [{ id: makeId(), role: 'assistant', content: welcome[gender] }]
  }
}

export function loadSavedConversation(gender: Gender, welcome: string): ChatMessage[] {
  const saved = readStore().conversations[gender] ?? []
  return saved.length ? saved : [{ id: makeId(), role: 'assistant', content: welcome }]
}

export function saveConversation(gender: Gender, messages: ChatMessage[]): boolean {
  if (typeof window === 'undefined') return false
  try {
    const store = readStore()
    store.activeCharacter = gender
    store.conversations[gender] = sanitizeMessages(messages).slice(-MAX_SAVED_MESSAGES)
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(store))
    return true
  } catch {
    return false
  }
}

export function clearAllSavedConversations(): boolean {
  if (typeof window === 'undefined') return false
  try {
    window.localStorage.removeItem(STORAGE_KEY)
    return true
  } catch {
    return false
  }
}

function makeId(): string {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) return crypto.randomUUID()
  return `message-${Date.now()}-${Math.random().toString(36).slice(2)}`
}

export const savedConversationLimit = MAX_SAVED_MESSAGES
