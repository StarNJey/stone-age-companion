import type * as SpeechSDKTypes from 'microsoft-cognitiveservices-speech-sdk'
import type { Gender } from '../types'

type SpeechCallbacks = {
  onStart?: () => void
  onEnd?: () => void
  onError?: (message: string) => void
}

type TokenResponse = { token: string; region: string }

const voices: Record<string, { male: string; female: string }> = {
  'ko-KR': { male: 'ko-KR-InJoonNeural', female: 'ko-KR-SunHiNeural' },
  'en-US': { male: 'en-US-GuyNeural', female: 'en-US-JennyNeural' },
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

function inferLocale(text: string, preferred?: string): string {
  if (preferred && voices[preferred]) return preferred
  if (/[\uac00-\ud7af]/.test(text)) return 'ko-KR'
  if (/[\u3040-\u30ff]/.test(text)) return 'ja-JP'
  if (/[\u4e00-\u9fff]/.test(text)) return 'zh-CN'
  if (/[\u0400-\u04ff]/.test(text)) return 'ru-RU'
  if (/[\u0600-\u06ff]/.test(text)) return 'ar-SA'
  return 'en-US'
}

let activeSynthesizer: SpeechSDKTypes.SpeechSynthesizer | null = null
let activeDestination: SpeechSDKTypes.SpeakerAudioDestination | null = null
let activeBrowserUtterance: SpeechSynthesisUtterance | null = null
let requestId = 0
let cachedToken: (TokenResponse & { expiresAt: number }) | null = null
let speechSdkPromise: Promise<typeof import('microsoft-cognitiveservices-speech-sdk')> | null = null

function loadSpeechSdk() {
  speechSdkPromise ??= import('microsoft-cognitiveservices-speech-sdk')
  return speechSdkPromise
}

export function stopSpeech() {
  requestId += 1
  try { activeDestination?.close() } catch { /* no-op */ }
  try { activeSynthesizer?.close() } catch { /* no-op */ }
  try {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) window.speechSynthesis.cancel()
  } catch { /* no-op */ }
  activeSynthesizer = null
  activeDestination = null
  activeBrowserUtterance = null
}

async function getSpeechToken(): Promise<TokenResponse> {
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
  try { await getSpeechToken() } catch { /* Browser speech is available as a fallback. */ }
}

async function speakWithAzure(
  text: string,
  gender: Gender,
  locale: string,
  callbacks: SpeechCallbacks,
  currentRequest: number
): Promise<void> {
  const { token, region } = await getSpeechToken()
  if (currentRequest !== requestId) return
  const SpeechSDK = await loadSpeechSdk()
  if (currentRequest !== requestId) return

  const voiceSet = voices[locale] ?? voices['en-US']
  const voiceName = gender === 'female' ? voiceSet.female : voiceSet.male
  const speechConfig = SpeechSDK.SpeechConfig.fromAuthorizationToken(token, region)
  speechConfig.speechSynthesisLanguage = locale
  speechConfig.speechSynthesisVoiceName = voiceName
  speechConfig.speechSynthesisOutputFormat = SpeechSDK.SpeechSynthesisOutputFormat.Audio24Khz48KBitRateMonoMp3

  const destination = new SpeechSDK.SpeakerAudioDestination()
  activeDestination = destination
  const audioConfig = SpeechSDK.AudioConfig.fromSpeakerOutput(destination)
  const synthesizer = new SpeechSDK.SpeechSynthesizer(speechConfig, audioConfig)
  activeSynthesizer = synthesizer

  let markAudioStarted: (() => void) | null = null
  const audioStarted = new Promise<void>((resolve) => { markAudioStarted = resolve })
  let hasAudioStarted = false
  destination.onAudioStart = () => {
    hasAudioStarted = true
    callbacks.onStart?.()
    markAudioStarted?.()
  }
  destination.onAudioEnd = () => {
    callbacks.onEnd?.()
    synthesizer.close()
    if (activeSynthesizer === synthesizer) activeSynthesizer = null
    if (activeDestination === destination) activeDestination = null
  }

  await new Promise<void>((resolve, reject) => {
    synthesizer.speakTextAsync(
      text,
      () => resolve(),
      (error) => reject(new Error(error))
    )
  })

  // If the SDK synthesizes audio but browser playback never starts, fall back to device speech.
  if (!hasAudioStarted) {
    let timer: number | undefined
    try {
      await Promise.race([
        audioStarted,
        new Promise<void>((_resolve, reject) => {
          timer = window.setTimeout(() => reject(new Error('Azure 음성 출력이 브라우저에서 시작되지 않았습니다.')), 2500)
        })
      ])
    } finally {
      if (timer !== undefined) window.clearTimeout(timer)
    }
  }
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

  // Voice gender metadata is not standardized; use name hints only when available.
  const hints = gender === 'female'
    ? ['female', 'woman', 'zira', 'samantha', 'susan', 'xiaoxiao', 'sunhi', 'nanami']
    : ['male', 'man', 'david', 'mark', 'guy', 'injoon', 'keita', 'yunxi']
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
    utterance.onstart = () => callbacks.onStart?.()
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
  const currentRequest = requestId
  const locale = inferLocale(text, preferredLocale)

  try {
    await speakWithAzure(text, gender, locale, callbacks, currentRequest)
  } catch (azureError) {
    if (currentRequest !== requestId) return
    try { activeDestination?.close() } catch { /* no-op */ }
    try { activeSynthesizer?.close() } catch { /* no-op */ }
    activeDestination = null
    activeSynthesizer = null
    try {
      await speakWithBrowser(text, gender, locale, callbacks)
    } catch (browserError) {
      if (currentRequest !== requestId) return
      const azureMessage = azureError instanceof Error ? azureError.message : 'Azure Speech 연결 실패'
      const browserMessage = browserError instanceof Error ? browserError.message : '브라우저 음성 읽기 실패'
      const combined = `Azure 음성 서비스를 사용할 수 없습니다 (${azureMessage}). ${browserMessage}`
      callbacks.onError?.(combined)
      throw new Error(combined)
    }
  }
}
