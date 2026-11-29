import { getSpeechCredentials } from './speech'

export type VoiceInputLocale = 'ko-KR' | 'en-US'
export type VoiceInputHandle = { stop: () => void; abort: () => void }

type RecognitionCallbacks = {
  onText: (text: string, locale: VoiceInputLocale) => void
  onError: (message: string) => void
  onEnd: () => void
}

type RecognitionAlternative = { transcript: string }
type RecognitionResult = {
  isFinal: boolean
  [index: number]: RecognitionAlternative
}
type RecognitionEvent = { results: ArrayLike<RecognitionResult> }
type RecognitionErrorEvent = { error: string }
type BrowserRecognition = {
  lang: string
  continuous: boolean
  interimResults: boolean
  maxAlternatives: number
  onresult: ((event: RecognitionEvent) => void) | null
  onerror: ((event: RecognitionErrorEvent) => void) | null
  onend: (() => void) | null
  start: () => void
  stop: () => void
  abort: () => void
}
type BrowserRecognitionConstructor = new () => BrowserRecognition
type SpeechRecognitionWindow = Window & {
  SpeechRecognition?: BrowserRecognitionConstructor
  webkitSpeechRecognition?: BrowserRecognitionConstructor
}

function startBrowserFallback(
  callbacks: RecognitionCallbacks,
  locale: VoiceInputLocale
): VoiceInputHandle {
  const browserWindow = window as SpeechRecognitionWindow
  const Recognition = browserWindow.SpeechRecognition ?? browserWindow.webkitSpeechRecognition
  if (!Recognition) {
    throw new Error('Azure 음성 인식에 실패했고, 이 브라우저는 기본 음성 입력도 지원하지 않습니다. Chrome 또는 Edge 최신 버전을 사용해 주세요.')
  }

  const recognition = new Recognition()
  let ended = false
  const finish = () => {
    if (ended) return
    ended = true
    callbacks.onEnd()
  }

  recognition.lang = locale
  recognition.continuous = false
  recognition.interimResults = false
  recognition.maxAlternatives = 1
  recognition.onresult = (event) => {
    const finalText: string[] = []
    for (let index = 0; index < event.results.length; index += 1) {
      const result = event.results[index]
      if (result?.isFinal && result[0]?.transcript) finalText.push(result[0].transcript.trim())
    }
    const transcript = finalText.join(' ').trim()
    if (transcript) callbacks.onText(transcript, locale)
  }
  recognition.onerror = (event) => {
    const messages: Record<string, string> = {
      'not-allowed': '마이크 사용이 차단되어 있습니다. 브라우저 주소창의 사이트 권한에서 마이크를 허용해 주세요.',
      'service-not-allowed': '브라우저 음성 인식 서비스가 허용되지 않았습니다.',
      'no-speech': '음성이 감지되지 않았습니다. 마이크에 가까이 말해 주세요.',
      'audio-capture': '마이크를 찾을 수 없습니다. 입력 장치 연결을 확인해 주세요.',
      network: '음성 인식 서비스에 연결하지 못했습니다.'
    }
    callbacks.onError(messages[event.error] || `음성 입력 오류: ${event.error}`)
  }
  recognition.onend = finish
  recognition.start()

  return {
    stop: () => recognition.stop(),
    abort: () => { recognition.abort(); finish() }
  }
}

/**
 * Uses Azure Speech's at-start language identification for Korean and English.
 * If Azure recognition cannot initialize, use the browser recognizer as a fallback.
 */
export async function startAutoLanguageVoiceInput(
  callbacks: RecognitionCallbacks,
  fallbackLocale: VoiceInputLocale = 'ko-KR'
): Promise<VoiceInputHandle> {
  try {
    const { token, region } = await getSpeechCredentials()
    const SpeechSDK = await import('microsoft-cognitiveservices-speech-sdk')
    const speechConfig = SpeechSDK.SpeechConfig.fromAuthorizationToken(token, region)
    speechConfig.speechRecognitionLanguage = fallbackLocale
    const autoDetect = SpeechSDK.AutoDetectSourceLanguageConfig.fromLanguages(['ko-KR', 'en-US'])
    const audioConfig = SpeechSDK.AudioConfig.fromDefaultMicrophoneInput()
    const recognizer = SpeechSDK.SpeechRecognizer.FromConfig(speechConfig, autoDetect, audioConfig)

    let finished = false
    const finish = () => {
      if (finished) return
      finished = true
      try { recognizer.close() } catch { /* no-op */ }
      try { audioConfig.close() } catch { /* no-op */ }
      callbacks.onEnd()
    }

    const handle: VoiceInputHandle = {
      stop: finish,
      abort: finish
    }

    recognizer.recognizeOnceAsync(
      (result) => {
        if (finished) return
        try {
          if (result.reason === SpeechSDK.ResultReason.RecognizedSpeech && result.text?.trim()) {
            const detected = SpeechSDK.AutoDetectSourceLanguageResult.fromResult(result).language
            const locale: VoiceInputLocale = detected?.toLowerCase().startsWith('en') ? 'en-US' : 'ko-KR'
            callbacks.onText(result.text.trim(), locale)
          } else if (result.reason === SpeechSDK.ResultReason.NoMatch) {
            callbacks.onError('음성을 인식하지 못했습니다. 한국어나 영어로 한 문장씩 말해 주세요.')
          } else {
            callbacks.onError('음성 인식이 완료되지 않았습니다. 다시 시도해 주세요.')
          }
        } finally {
          finish()
        }
      },
      (error) => {
        if (finished) return
        callbacks.onError(`Azure 음성 인식 실패: ${String(error)}`)
        finish()
      }
    )

    return handle
  } catch (error) {
    const detail = error instanceof Error ? error.message : '알 수 없는 오류'
    try {
      const fallback = startBrowserFallback(callbacks, fallbackLocale)
      callbacks.onError(`Azure 자동 언어 인식을 사용할 수 없어 ${fallbackLocale === 'en-US' ? '영어' : '한국어'} 브라우저 인식으로 전환했습니다. (${detail})`)
      return fallback
    } catch (fallbackError) {
      const message = fallbackError instanceof Error ? fallbackError.message : detail
      callbacks.onEnd()
      throw new Error(message)
    }
  }
}
