import type { Gender } from '../types'

export type MemoryKind = 'core' | 'episode' | 'pinned'
export type MemoryScope = 'shared' | Gender
export type LocalMemory = {
  id: string
  kind: MemoryKind
  scope: MemoryScope
  content: string
  tags: string[]
  importance: number
  createdAt: number
  updatedAt: number
}
export type MemorySummaryResult = {
  core: string[]
  episodes: Array<{ summary: string; tags: string[]; importance: number }>
}

const STORAGE_KEY = 'stone-age-companion:long-term-memory:v1'
const MAX_MEMORIES = 120
const MAX_CORE = 8
const MAX_EPISODES_PER_CHARACTER = 40
const MAX_PINNED = 20
const SUMMARY_THRESHOLD = 20
const WORKING_MEMORY_MESSAGES = 8
const MEMORY_CONTEXT_CHAR_LIMIT = 1800

type MemoryStore = {
  version: 2
  items: LocalMemory[]
  summarizedThroughId: Record<Gender, string | null>
}

function emptyStore(): MemoryStore {
  return { version: 2, items: [], summarizedThroughId: { male: null, female: null } }
}

function makeId(): string {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) return crypto.randomUUID()
  return `memory-${Date.now()}-${Math.random().toString(36).slice(2)}`
}

function cleanTags(value: unknown): string[] {
  if (!Array.isArray(value)) return []
  return [...new Set(value.filter((tag): tag is string => typeof tag === 'string')
    .map((tag) => tag.trim().toLowerCase().slice(0, 36)).filter(Boolean))].slice(0, 8)
}

function sanitizeMemory(value: unknown): LocalMemory | null {
  if (!value || typeof value !== 'object') return null
  const item = value as Record<string, unknown>
  if (!['core', 'episode', 'pinned'].includes(String(item.kind))) return null
  if (!['shared', 'male', 'female'].includes(String(item.scope))) return null
  if (typeof item.content !== 'string' || !item.content.trim()) return null
  const now = Date.now()
  return {
    id: typeof item.id === 'string' && item.id ? item.id.slice(0, 100) : makeId(),
    kind: item.kind as MemoryKind,
    scope: item.scope as MemoryScope,
    content: item.content.trim().slice(0, 420),
    tags: cleanTags(item.tags),
    importance: Math.max(1, Math.min(5, Number(item.importance) || 3)),
    createdAt: Number.isFinite(Number(item.createdAt)) ? Number(item.createdAt) : now,
    updatedAt: Number.isFinite(Number(item.updatedAt)) ? Number(item.updatedAt) : now
  }
}

function readStore(): MemoryStore {
  if (typeof window === 'undefined') return emptyStore()
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY)
    if (!raw) return emptyStore()
    const parsed = JSON.parse(raw) as Record<string, unknown>
    const items = Array.isArray(parsed.items)
      ? parsed.items.map(sanitizeMemory).filter((item): item is LocalMemory => item !== null)
      : []
    const cursor = parsed.summarizedThroughId && typeof parsed.summarizedThroughId === 'object'
      ? parsed.summarizedThroughId as Record<string, unknown>
      : {}
    return {
      version: 2,
      items: items.slice(-MAX_MEMORIES),
      summarizedThroughId: {
        male: typeof cursor.male === 'string' ? cursor.male.slice(0, 120) : null,
        female: typeof cursor.female === 'string' ? cursor.female.slice(0, 120) : null
      }
    }
  } catch {
    return emptyStore()
  }
}

function writeStore(store: MemoryStore): boolean {
  if (typeof window === 'undefined') return false
  try {
    store.items = store.items.slice(-MAX_MEMORIES)
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(store))
    return true
  } catch {
    return false
  }
}

function normalizeForMatch(text: string): string {
  return text.toLowerCase().replace(/[^\p{Script=Hangul}a-z0-9]+/gu, ' ').trim()
}

function extractTags(text: string): string[] {
  const words = text.toLowerCase().match(/[\p{Script=Hangul}]{2,}|[a-z]{3,}/gu) ?? []
  return [...new Set(words)].slice(0, 8)
}

function tokensForMatch(text: string): Set<string> {
  const normalized = normalizeForMatch(text)
  const tokens = new Set<string>()
  for (const word of normalized.split(/\s+/).filter(Boolean)) {
    if (/^[a-z0-9]+$/.test(word)) tokens.add(word)
    else {
      tokens.add(word)
      for (let i = 0; i < word.length - 1; i += 1) tokens.add(word.slice(i, i + 2))
    }
  }
  return tokens
}

function overlapScore(queryTokens: Set<string>, memory: LocalMemory): number {
  const memoryTokens = tokensForMatch(`${memory.content} ${memory.tags.join(' ')}`)
  if (!queryTokens.size || !memoryTokens.size) return 0
  let hits = 0
  for (const token of queryTokens) if (memoryTokens.has(token)) hits += 1
  return hits / Math.max(1, Math.min(queryTokens.size, 18))
}

export function getAllMemories(): LocalMemory[] { return readStore().items }

export function canWriteMemoryStore(): boolean {
  if (typeof window === 'undefined') return false
  const probeKey = `${STORAGE_KEY}:probe`
  try {
    window.localStorage.setItem(probeKey, '1')
    window.localStorage.removeItem(probeKey)
    return true
  } catch { return false }
}

export function getSummaryCursorId(gender: Gender): string | null {
  return readStore().summarizedThroughId[gender]
}

export function advanceSummaryCursor(gender: Gender, messageId: string): boolean {
  if (!messageId) return false
  const store = readStore()
  store.summarizedThroughId[gender] = messageId.slice(0, 120)
  return writeStore(store)
}

export function resetSummaryCursor(gender: Gender): boolean {
  const store = readStore()
  store.summarizedThroughId[gender] = null
  return writeStore(store)
}

function makeMemory(kind: MemoryKind, scope: MemoryScope, content: string, tags: string[], importance: number): LocalMemory {
  const now = Date.now()
  return { id: makeId(), kind, scope, content: content.trim().slice(0, 420), tags: cleanTags(tags.length ? tags : extractTags(content)), importance: Math.max(1, Math.min(5, Math.round(importance))), createdAt: now, updatedAt: now }
}

function similarity(a: LocalMemory, b: LocalMemory): number {
  const aTokens = tokensForMatch(`${a.content} ${a.tags.join(' ')}`)
  const bTokens = tokensForMatch(`${b.content} ${b.tags.join(' ')}`)
  let common = 0
  for (const token of aTokens) if (bTokens.has(token)) common += 1
  return common / Math.max(1, Math.min(aTokens.size, bTokens.size))
}

function upsertMemory(store: MemoryStore, incoming: LocalMemory): void {
  const match = store.items.find((item) => item.kind === incoming.kind && item.scope === incoming.scope && similarity(item, incoming) >= 0.62)
  if (match) {
    match.content = incoming.content
    match.tags = [...new Set([...match.tags, ...incoming.tags])].slice(0, 8)
    match.importance = Math.max(match.importance, incoming.importance)
    match.updatedAt = Date.now()
    return
  }
  store.items.push(incoming)
}

function enforceLimits(store: MemoryStore): void {
  const by = (kind: MemoryKind, scope?: MemoryScope) => store.items.filter((item) => item.kind === kind && (!scope || item.scope === scope)).sort((a, b) => b.importance - a.importance || b.updatedAt - a.updatedAt)
  const keep = new Set([
    ...by('core', 'shared').slice(0, MAX_CORE),
    ...by('pinned').sort((a, b) => b.updatedAt - a.updatedAt).slice(0, MAX_PINNED),
    ...by('episode', 'male').slice(0, MAX_EPISODES_PER_CHARACTER),
    ...by('episode', 'female').slice(0, MAX_EPISODES_PER_CHARACTER)
  ].map((item) => item.id))
  store.items = store.items.filter((item) => keep.has(item.id)).slice(-MAX_MEMORIES)
}

export function mergeMemorySummary(gender: Gender, result: MemorySummaryResult): boolean {
  const store = readStore()
  for (const content of result.core.slice(0, MAX_CORE)) {
    if (typeof content === 'string' && content.trim().length >= 4) upsertMemory(store, makeMemory('core', 'shared', content, extractTags(content), 4))
  }
  for (const episode of result.episodes.slice(0, 4)) {
    if (episode && typeof episode.summary === 'string' && episode.summary.trim().length >= 8) upsertMemory(store, makeMemory('episode', gender, episode.summary, episode.tags, episode.importance || 3))
  }
  enforceLimits(store)
  return writeStore(store)
}

export function pinMessage(gender: Gender, content: string): boolean {
  const text = content.trim().slice(0, 420)
  if (!text) return false
  const store = readStore()
  if (store.items.some((item) => item.kind === 'pinned' && item.scope === gender && normalizeForMatch(item.content) === normalizeForMatch(text))) return false
  upsertMemory(store, makeMemory('pinned', gender, text, extractTags(text), 5))
  enforceLimits(store)
  return writeStore(store)
}

export function isMessagePinned(gender: Gender, content: string): boolean {
  const normalized = normalizeForMatch(content)
  return readStore().items.some((item) => item.kind === 'pinned' && item.scope === gender && normalizeForMatch(item.content) === normalized)
}

export function addManualMemory(kind: 'core' | 'pinned', scope: MemoryScope, content: string): boolean {
  const text = content.trim().slice(0, 420)
  if (text.length < 4) return false
  const store = readStore()
  upsertMemory(store, makeMemory(kind, scope, text, extractTags(text), kind === 'pinned' ? 5 : 4))
  enforceLimits(store)
  return writeStore(store)
}

export function updateMemory(id: string, content: string): boolean {
  const text = content.trim().slice(0, 420)
  if (text.length < 4) return false
  const store = readStore()
  const item = store.items.find((entry) => entry.id === id)
  if (!item) return false
  item.content = text
  item.tags = extractTags(text)
  item.updatedAt = Date.now()
  return writeStore(store)
}

export function deleteMemory(id: string): boolean {
  const store = readStore()
  const next = store.items.filter((item) => item.id !== id)
  if (next.length === store.items.length) return false
  store.items = next
  return writeStore(store)
}

export function clearAllMemories(): boolean {
  if (typeof window === 'undefined') return false
  try { window.localStorage.removeItem(STORAGE_KEY); return true } catch { return false }
}

export function getMemoryContext(query: string, gender: Gender): Array<{ kind: MemoryKind; content: string }> {
  const items = readStore().items.filter((item) => item.scope === 'shared' || item.scope === gender)
  const core = items.filter((item) => item.kind === 'core').sort((a, b) => b.importance - a.importance || b.updatedAt - a.updatedAt).slice(0, 6)
  const pinned = items.filter((item) => item.kind === 'pinned').sort((a, b) => b.updatedAt - a.updatedAt).slice(0, 6)
  const episodes = items.filter((item) => item.kind === 'episode')
  const queryTokens = tokensForMatch(query)
  const referenceCue = /(?:그때|지난번|전에|예전에|기억|기억나|이야기했던|말했던|다시 이야기|우리가 나눈|그 얘기|remember|last time|earlier|before|we talked|that time|remind me)/i.test(query)
  const ranked = episodes.map((item) => ({ item, score: overlapScore(queryTokens, item) + item.importance * 0.035 + (Date.now() - item.updatedAt < 1000 * 60 * 60 * 24 * 30 ? 0.08 : 0) }))
    .filter(({ score }) => score > 0.03 || referenceCue)
    .sort((a, b) => b.score - a.score || b.item.updatedAt - a.item.updatedAt).slice(0, 3).map(({ item }) => item)
  const selected = [...core, ...pinned, ...ranked]
  const result: Array<{ kind: MemoryKind; content: string }> = []
  let chars = 0
  for (const item of selected) {
    const content = item.content.slice(0, 320)
    if (chars + content.length > MEMORY_CONTEXT_CHAR_LIMIT) continue
    result.push({ kind: item.kind, content })
    chars += content.length
  }
  return result
}

export const memoryPolicy = { summaryThresholdMessages: SUMMARY_THRESHOLD, workingMemoryMessages: WORKING_MEMORY_MESSAGES, maxContextCharacters: MEMORY_CONTEXT_CHAR_LIMIT }
