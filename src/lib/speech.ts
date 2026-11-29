import type { Gender } from '../types'

type SpeechCallbacks = {
  onStart?: () => void
  onEnd?: () => void
  onError?: (message: string) => void
  onProvider?: (provider: 'azure' | 'browser', locale: string) => void
  onFallback?: (reason: string) => void
}

type TokenResponse = { token: string; region: string }

const voices: Record<string, { male: string; female: string }> = {
  'ko-KR': { male: 'ko-KR-HyunsuNeural', female: 'ko-KR-JiMinNeural' },
  'en-US': { male: 'en-US-AndrewNeural', female: 'en-US-JennyNeural' },
  'ja-JP': { male: 'ja-JP-KeitaNeural', female: 'ja-JP-NanamiNeural' },
  'zh-CN': { male: 'zh-CN-YunxiNeural', female: 'zh-CN-XiaoxiaoNeural' },
  'de-DE': { male: 'de-DE-ConradNeural', female: 'de-DE-KatjaNeural' },
  'fr-FR': { male: 'fr-FR-HenriNeural', female: 'fr-FR-DeniseNeural' },
  'es-ES': { male: 'es-ES-AlvaroNeural', female: 'es-ES-ElviraNeural' },
  'pt-BR': { male: 'pt-BR-AntonioNeural', female: 'pt-BR-FranciscaNeural' },
  'it-IT': { male: 'it-IT-DiegoNeural', female: 'it-IT-ElsaNeural' },
  'ru-RU': { male: 'ru-RU-DmitryNeural', female: 'ru-RU-SvetlanaNeural' },
  'ar-SA': { male: 'ar-SA-HamedNeural', female: 'ar-SA-ZariyahNeural' }
}

function countMatches(value: string, pattern: RegExp): number {
  return (value.match(pattern) || []).length
}

function detectLocaleFromText(text: string): string | null {
  const hangul = countMatches(text, /[\uac00-\ud7a3]/g)
  const kana = countMatches(text, /[\u3040-\u30ff]/g)
  const han = countMatches(text, /[\u3400-\u9fff]/g)
  const cyrillic = countMatches(text, /[\u0400-\u04ff]/g)
  const arabic = countMatches(text, /[\u0600-\u06ff]/g)
  const latin = countMatches(text, /[A-Za-zÀ-ÖØ-öø-ÿ]/g)

  if (hangul > 0 && hangul >= latin * 0.25) return 'ko-KR'
  if (kana > 0) return 'ja-JP'
  if (han > 0) return 'zh-CN'
  if (cyrillic > 0) return 'ru-RU'
  if (arabic > 0) return 'ar-SA'
  if (latin > 0) return 'en-US'
  return null
}

function inferLocale(text: string, preferred?: string): string {
  // The script used in the actual reply is more reliable than a model-supplied language tag.
  // This prevents an English answer mislabeled ko-KR from being read in Korean.
  const detected = detectLocaleFromText(text)
  if (detected === 'en-US' && preferred && voices[preferred] && !['ko-KR', 'en-US'].includes(preferred)) return preferred
  if (detected) return detected
  return preferred && voices[preferred] ? preferred : 'en-US'
}

let activeAudioSource: AudioBufferSourceNode | null = null
let audioContext: AudioContext | null = null
let activeBrowserUtterance: SpeechSynthesisUtterance | null = null
let requestId = 0
let cachedToken: (TokenResponse & { expiresAt: number }) | null = null

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null
  if (audioContext) return audioContext
  const AudioContextConstructor = window.AudioContext || (window as Window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
  if (!AudioContextConstructor) return null
  audioContext = new AudioContextConstructor()
  return audioContext
}

/** Must be called synchronously from a tap/click to unlock audio on iOS Safari. */
export function unlockSpeechAudio(): void {
  const context = getAudioContext()
  if (!context) return
  try {
    if (context.state === 'suspended') void context.resume().catch(() => undefined)
    const buffer = context.createBuffer(1, 1, context.sampleRate)
    const source = context.createBufferSource()
    const gain = context.createGain()
    gain.gain.value = 0
    source.buffer = buffer
    source.connect(gain)
    gain.connect(context.destination)
    source.start(0)
    source.onended = () => { source.disconnect(); gain.disconnect() }
  } catch { /* Actual playback reports a useful error if the context remains locked. */ }
}

export function stopSpeech() {
  requestId += 1
  try { activeAudioSource?.stop() } catch { /* no-op */ }
  try { activeAudioSource?.disconnect() } catch { /* no-op */ }
  try {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) window.speechSynthesis.cancel()
  } catch { /* no-op */ }
  activeAudioSource = null
  activeBrowserUtterance = null
}

export async function getSpeechCredentials(): Promise<TokenResponse> {
  if (cachedToken && cachedToken.expiresAt > Date.now() + 60_000) {
    return { token: cachedToken.token, region: cachedToken.region }
  }
  const response = await fetch('/api/speech-token', { method: 'GET', cache: 'no-store' })
  const data = await response.json().catch(() => ({})) as Partial<TokenResponse> & { error?: string }
  if (!response.ok || !data.token || !data.region) {
    throw new Error(data.error || `음성 서비스 인증 실패 (${response.status})`)
  }
  cachedToken = { token: data.token, region: data.region, expiresAt: Date.now() + 9 * 60_000 }
  return { token: data.token, region: data.region }
}

export async function warmSpeechToken(): Promise<void> {
  try { await getSpeechCredentials() } catch { /* Azure errors are shown when the user requests speech. */ }
}

async function speakWithAzure(
  text: string,
  gender: Gender,
  locale: string,
  callbacks: SpeechCallbacks,
  currentRequest: number
): Promise<void> {
  const response = await fetch('/api/speech', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    cache: 'no-store',
    body: JSON.stringify({ text, gender, locale })
  })
  if (!response.ok) {
    const data = await response.json().catch(() => ({})) as { error?: string }
    throw new Error(data.error || `Azure 음성 합성 실패 (${response.status})`)
  }
  if (currentRequest !== requestId) return

  const context = getAudioContext()
  if (!context) throw new Error('이 브라우저에서 Web Audio를 사용할 수 없습니다.')
  if (context.state !== 'running') {
    // Safari may report a non-running state after an interruption as well as an initial suspend.
    try { await context.resume() } catch { /* checked below */ }
  }
  if (context.state !== 'running') {
    throw new Error('브라우저가 오디오 재생을 허용하지 않았습니다. 듣기 버튼을 직접 눌러 오디오를 먼저 활성화해 주세요.')
  }

  const audioData = await response.arrayBuffer()
  if (currentRequest !== requestId) return
  const audioBuffer = await context.decodeAudioData(audioData.slice(0))
  if (currentRequest !== requestId) return

  const source = context.createBufferSource()
  source.buffer = audioBuffer
  source.connect(context.destination)
  activeAudioSource = source

  await new Promise<void>((resolve, reject) => {
    source.onended = () => {
      source.disconnect()
      if (activeAudioSource === source) activeAudioSource = null
      if (currentRequest === requestId) callbacks.onEnd?.()
      resolve()
    }
    try {
      source.start(0)
      callbacks.onProvider?.('azure', locale)
      callbacks.onStart?.()
    } catch (error) {
      if (activeAudioSource === source) activeAudioSource = null
      source.disconnect()
      reject(error instanceof Error ? error : new Error('Azure 오디오 재생을 시작하지 못했습니다.'))
    }
  })
}

function chooseBrowserVoice(locale: string, gender: Gender): SpeechSynthesisVoice | null {
  const available = window.speechSynthesis.getVoices()
  if (!available.length) return null
  const wanted = locale.toLowerCase()
  const language = wanted.split('-')[0]
  const localCandidates = available.filter((voice) => voice.lang.toLowerCase() === wanted)
  const languageCandidates = available.filter((voice) => voice.lang.toLowerCase().startsWith(`${language}-`))
  const candidates = localCandidates.length ? localCandidates : languageCandidates
  if (!candidates.length) return null

  const hints = gender === 'female'
    ? ['female', 'woman', 'jenny', 'ava', 'zira', 'samantha', 'susan', 'xiaoxiao', 'sunhi', 'nanami']
    : ['male', 'man', 'andrew', 'guy', 'david', 'mark', 'injoon', 'keita', 'yunxi']
  return candidates.find((voice) => hints.some((hint) => voice.name.toLowerCase().includes(hint))) ?? candidates[0]
}

function speakWithBrowser(
  text: string,
  gender: Gender,
  locale: string,
  callbacks: SpeechCallbacks
): Promise<void> {
  if (typeof window === 'undefined' || !('speechSynthesis' in window) || typeof SpeechSynthesisUtterance === 'undefined') {
    return Promise.reject(new Error('이 브라우저는 기본 음성 읽기를 지원하지 않습니다.'))
  }

  const synthesis = window.speechSynthesis
  synthesis.cancel()
  const utterance = new SpeechSynthesisUtterance(text)
  utterance.lang = locale
  utterance.rate = 0.96
  utterance.pitch = gender === 'female' ? 1.02 : 0.98
  utterance.voice = chooseBrowserVoice(locale, gender)
  activeBrowserUtterance = utterance

  return new Promise<void>((resolve, reject) => {
    utterance.onstart = () => { callbacks.onProvider?.('browser', locale); callbacks.onStart?.() }
    utterance.onend = () => {
      if (activeBrowserUtterance === utterance) activeBrowserUtterance = null
      callbacks.onEnd?.()
      resolve()
    }
    utterance.onerror = (event) => {
      if (activeBrowserUtterance === utterance) activeBrowserUtterance = null
      reject(new Error(`브라우저 음성 읽기 실패: ${event.error}`))
    }
    synthesis.speak(utterance)
  })
}

export async function speakCharacterLine(
  text: string,
  gender: Gender,
  preferredLocale?: string,
  callbacks: SpeechCallbacks = {}
): Promise<void> {
  stopSpeech()
  if (!text.trim()) return
  unlockSpeechAudio()
  const currentRequest = requestId
  const locale = inferLocale(text, preferredLocale)

  try {
    await speakWithAzure(text, gender, locale, callbacks, currentRequest)
  } catch (azureError) {
    if (currentRequest !== requestId) return
    try { activeAudioSource?.stop() } catch { /* no-op */ }
    activeAudioSource = null
    const azureMessage = azureError instanceof Error ? azureError.message : 'Azure Speech 연결 실패'
    callbacks.onFallback?.(azureMessage)
    try {
      await speakWithBrowser(text, gender, locale, callbacks)
    } catch (browserError) {
      if (currentRequest !== requestId) return
      const browserMessage = browserError instanceof Error ? browserError.message : '브라우저 음성 읽기 실패'
      const combined = `Azure 음성 서비스를 사용할 수 없습니다 (${azureMessage}). ${browserMessage}`
      callbacks.onError?.(combined)
      throw new Error(combined)
    }
  }
}
