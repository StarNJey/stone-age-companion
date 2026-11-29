type RecognitionAlternative = { transcript: string }
type RecognitionResult = {
  isFinal: boolean
  [index: number]: RecognitionAlternative
}
type RecognitionEvent = {
  results: ArrayLike<RecognitionResult>
}
type RecognitionErrorEvent = { error: string }

type RecognitionCallbacks = {
  onText: (text: string) => void
  onError: (message: string) => void
  onEnd: () => void
}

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

export function startKoreanVoiceInput(callbacks: RecognitionCallbacks): { stop: () => void; abort: () => void } {
  const browserWindow = window as SpeechRecognitionWindow
  const Recognition = browserWindow.SpeechRecognition ?? browserWindow.webkitSpeechRecognition
  if (!Recognition) {
    throw new Error('이 브라우저에서는 음성 입력을 지원하지 않습니다. Chrome 또는 Edge의 최신 버전에서 다시 시도해 주세요.')
  }

  const recognition = new Recognition()
  recognition.lang = 'ko-KR'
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
    if (transcript) callbacks.onText(transcript)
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
  recognition.onend = callbacks.onEnd
  recognition.start()

  return {
    stop: () => recognition.stop(),
    abort: () => recognition.abort()
  }
}
