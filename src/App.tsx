import { useEffect, useMemo, useRef, useState, type FormEvent, type KeyboardEvent } from 'react'
import { Flame, Globe2, LoaderCircle, MessageCircle, Mic, MicOff, RotateCcw, Send, ShieldCheck, Sparkles, UserRound, Users, Wifi, WifiOff, Volume2, VolumeX, Square } from 'lucide-react'
import CharacterStage from './components/CharacterStage'
import { sendMessage } from './lib/chat'
import { speakCharacterLine, stopSpeech, unlockSpeechAudio, warmSpeechToken } from './lib/speech'
import { startAutoLanguageVoiceInput, type VoiceInputHandle } from './lib/voice-input'
import type { CharacterReply, ChatMessage, Emotion, Expression, Gender, Gesture } from './types'

const welcome: Record<Gender, string> = {
  male: '안녕하세요. 저는 아루예요. 오늘은 어떤 이야기를 나눠 볼까요? 꼭 특별한 일이 아니어도 괜찮아요.',
  female: '어서 와요. 저는 아라예요. 편하게 이야기해요. 요즘 마음에 자주 떠오르는 일이 있나요?'
}

const initialState: Omit<CharacterReply, 'text'> = {
  emotion: 'neutral', expression: 'soft_smile', gesture: 'rest', language: 'ko-KR'
}

export default function App() {
  const [gender, setGender] = useState<Gender>('male')
  const [messages, setMessages] = useState<ChatMessage[]>(() => [
    { id: crypto.randomUUID(), role: 'assistant', content: welcome.male }
  ])
  const [input, setInput] = useState('')
  const [isSending, setIsSending] = useState(false)
  const [replyState, setReplyState] = useState<Omit<CharacterReply, 'text'>>(initialState)
  const [speaking, setSpeaking] = useState(false)
  const [speechLoading, setSpeechLoading] = useState(false)
  const [speechError, setSpeechError] = useState('')
  const [speechProvider, setSpeechProvider] = useState<'azure' | 'browser' | null>(null)
  const [speechLocale, setSpeechLocale] = useState<string | null>(null)
  const [autoSpeak, setAutoSpeak] = useState(false)
  const [demoMode, setDemoMode] = useState(false)
  const [connectionError, setConnectionError] = useState('')
  const [isListening, setIsListening] = useState(false)
  const [showPrivacy, setShowPrivacy] = useState(false)
  const [safetyLevel, setSafetyLevel] = useState<0 | 1 | 2 | 3>(0)
  const [safetyType, setSafetyType] = useState<'none' | 'self_harm' | 'other_harm'>('none')
  const listRef = useRef<HTMLDivElement | null>(null)
  const inputRef = useRef<HTMLInputElement | null>(null)
  const voiceInputRef = useRef<VoiceInputHandle | null>(null)
  const voiceInputRequestRef = useRef(0)

  useEffect(() => {
    void warmSpeechToken()
    return () => {
      voiceInputRef.current?.abort()
      stopSpeech()
    }
  }, [])

  useEffect(() => {
    if (listRef.current) listRef.current.scrollTo({ top: listRef.current.scrollHeight, behavior: 'smooth' })
  }, [messages, isSending])

  const npcName = gender === 'male' ? '아루' : '아라'
  const userMessageCount = useMemo(() => messages.filter((item) => item.role === 'user').length, [messages])

  function changeGender(next: Gender) {
    if (next === gender) return
    voiceInputRequestRef.current += 1
    voiceInputRef.current?.abort()
    voiceInputRef.current = null
    setIsListening(false)
    stopSpeech()
    setSpeaking(false)
    setSpeechLoading(false)
    setGender(next)
    setMessages([{ id: crypto.randomUUID(), role: 'assistant', content: welcome[next] }])
    setReplyState(initialState)
    setDemoMode(false)
    setConnectionError('')
    setSafetyLevel(0)
    setSafetyType('none')
    setSpeechError('')
    setSpeechProvider(null)
    setSpeechLocale(null)
  }

  function resetConversation() {
    voiceInputRequestRef.current += 1
    voiceInputRef.current?.abort()
    voiceInputRef.current = null
    setIsListening(false)
    stopSpeech()
    setSpeaking(false)
    setSpeechLoading(false)
    setMessages([{ id: crypto.randomUUID(), role: 'assistant', content: welcome[gender] }])
    setReplyState(initialState)
    setDemoMode(false)
    setConnectionError('')
    setSafetyLevel(0)
    setSafetyType('none')
    setInput('')
    setSpeechError('')
    setSpeechProvider(null)
    setSpeechLocale(null)
    inputRef.current?.focus()
  }

  async function playVoice(text: string, language?: string) {
    setSpeechError('')
    setSpeechProvider(null)
    setSpeechLocale(null)
    setSpeechLoading(true)
    setSpeaking(false)
    try {
      await speakCharacterLine(text, gender, language, {
        onProvider: (provider, locale) => { setSpeechProvider(provider); setSpeechLocale(locale) },
        onFallback: (reason) => {
          setSpeechProvider('browser')
          setSpeechError(`Azure 음성을 사용하지 못해 기기 기본 음성으로 대체했습니다. (${reason})`)
        },
        onStart: () => { setSpeechLoading(false); setSpeaking(true) },
        onEnd: () => { setSpeechLoading(false); setSpeaking(false) },
        onError: (message) => { setSpeechError(message); setSpeechLoading(false); setSpeaking(false) }
      })
      setSpeechLoading(false)
    } catch (error) {
      setSpeechLoading(false)
      setSpeaking(false)
      setSpeechError(error instanceof Error ? error.message : '음성 재생에 실패했습니다.')
    }
  }

  function toggleVoice(text: string, language?: string) {
    if (speaking || speechLoading) {
      stopSpeech()
      setSpeaking(false)
      setSpeechLoading(false)
      return
    }
    unlockSpeechAudio()
    void playVoice(text, language)
  }

  async function toggleVoiceInput() {
    if (isListening) {
      voiceInputRequestRef.current += 1
      voiceInputRef.current?.stop()
      voiceInputRef.current = null
      setIsListening(false)
      return
    }

    const requestId = voiceInputRequestRef.current + 1
    voiceInputRequestRef.current = requestId
    setSpeechError('')
    setIsListening(true)

    const latestUserMessage = [...messages].reverse().find((message) => message.role === 'user')
    const fallbackLocale = latestUserMessage && /[A-Za-z]/.test(latestUserMessage.content) && !/[가-힣]/.test(latestUserMessage.content)
      ? 'en-US' as const
      : 'ko-KR' as const

    try {
      const handle = await startAutoLanguageVoiceInput({
        onText: (transcript, _locale) => setInput((current) => `${current}${current.trim() ? ' ' : ''}${transcript}`),
        onError: (message) => setSpeechError(message),
        onEnd: () => {
          if (voiceInputRequestRef.current === requestId) {
            setIsListening(false)
            voiceInputRef.current = null
          }
        }
      }, fallbackLocale)
      if (voiceInputRequestRef.current !== requestId) {
        handle.abort()
      } else {
        voiceInputRef.current = handle
      }
    } catch (error) {
      if (voiceInputRequestRef.current === requestId) {
        setIsListening(false)
        setSpeechError(error instanceof Error ? error.message : '음성 입력을 시작하지 못했습니다.')
      }
    }
  }

  async function submitMessage(event?: FormEvent) {
    event?.preventDefault()
    const content = input.trim()
    if (!content || isSending) return
    if (autoSpeak) unlockSpeechAudio()
    const userMessage: ChatMessage = { id: crypto.randomUUID(), role: 'user', content }
    const nextMessages = [...messages, userMessage]
    setMessages(nextMessages)
    setInput('')
    setIsSending(true)
    voiceInputRequestRef.current += 1
    voiceInputRef.current?.abort()
    voiceInputRef.current = null
    setIsListening(false)
    stopSpeech()
    setSpeaking(false)
    setSpeechLoading(false)
    // Keep the current portrait while waiting. The expression changes only after a new reply.
    try {
      const { reply, demo, error } = await sendMessage(nextMessages, gender)
      const assistantMessage: ChatMessage = { id: crypto.randomUUID(), role: 'assistant', content: reply.text, language: reply.language }
      setMessages((current) => [...current, assistantMessage])
      setReplyState((current) => {
        // Neutral/ordinary turns should not reset a meaningful portrait expression.
        // Only switch the 2D portrait when the user has expressed a clear new emotion.
        if (reply.emotion === 'neutral' && reply.expression === 'neutral') return current
        if (
          current.emotion === reply.emotion &&
          current.expression === reply.expression &&
          current.gesture === reply.gesture
        ) return current
        return { emotion: reply.emotion, expression: reply.expression, gesture: reply.gesture }
      })
      setDemoMode(demo)
      setConnectionError(error || '')
      setSafetyLevel(reply.safetyLevel ?? 0)
      setSafetyType(reply.safetyType ?? 'none')
      setSpeaking(false)
      if (autoSpeak) void playVoice(reply.text, reply.language)
    } finally {
      setIsSending(false)
    }
  }

  function handleKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === 'Enter' && !event.shiftKey) {
      event.preventDefault()
      void submitMessage()
    }
  }

  return (
    <main className="app-shell">
      <CharacterStage
        gender={gender}
        emotion={replyState.emotion as Emotion}
        expression={replyState.expression as Expression}
        gesture={replyState.gesture as Gesture}
        speaking={speaking}
      />
      <div className="global-vignette" />

      <header className="topbar">
        <a className="brand" href="#home" aria-label="먼 옛날의 친구 홈">
          <span className="brand-mark"><Flame size={19} strokeWidth={1.8} /></span>
          <span><strong>먼 옛날의 친구</strong><small>STONE AGE COMPANION</small></span>
        </a>
        <div className="top-actions">
          <button className={`icon-button ${autoSpeak ? 'voice-enabled' : ''}`} type="button" onClick={() => { unlockSpeechAudio(); setAutoSpeak((value) => !value) }} aria-label={autoSpeak ? '자동 음성 끄기' : '자동 음성 켜기'} title={autoSpeak ? '자동 음성 켜짐' : '자동 음성 꺼짐'}>
            {autoSpeak ? <Volume2 size={16} /> : <VolumeX size={16} />}
          </button>
          <span className="language-note"><Globe2 size={14} /> 언어 자동 인식</span>
          <button className="icon-button" type="button" onClick={() => setShowPrivacy((value) => !value)} aria-label="개인정보 안내">
            <ShieldCheck size={17} />
          </button>
          <button className="icon-button" type="button" onClick={resetConversation} aria-label="대화 초기화">
            <RotateCcw size={16} />
          </button>
        </div>
      </header>

      {showPrivacy && (
        <div className="privacy-popover">
          <strong>대화와 개인정보</strong>
          <p>AI 대화 내용은 답변 생성을 위해 Cloudflare로 전송됩니다. 마이크 음성은 한국어·영어 자동 식별과 텍스트 변환을 위해 Azure Speech로 전송됩니다. 이 앱은 음성 파일이나 대화 기록을 자체 서버에 저장하지 않습니다.</p>
          <button type="button" onClick={() => setShowPrivacy(false)}>확인</button>
        </div>
      )}

      <section className="character-ui" aria-label="대화 상대 설정">
        <div className="character-caption">
          <span className="eyebrow"><span className="live-dot" /> 불가의 대화</span>
          <h1>{npcName}<span className="name-dot">.</span></h1>
          <p>{gender === 'male' ? '호기심 많은 선사시대의 청년' : '다정하고 지혜로운 선사시대의 동반자'}</p>
        </div>
        <div className="gender-switch" role="group" aria-label="대화 상대 선택">
          <button type="button" className={gender === 'male' ? 'selected' : ''} onClick={() => changeGender('male')}>
            <UserRound size={15} /> 남성
          </button>
          <button type="button" className={gender === 'female' ? 'selected' : ''} onClick={() => changeGender('female')}>
            <Users size={15} /> 여성
          </button>
        </div>
      </section>

      <section className="conversation" aria-label="대화 내용">
        <div className="conversation-heading">
          <div className="conversation-title"><MessageCircle size={16} /><span>이야기 나누기</span><span className="count-pill">{userMessageCount}</span></div>
          <span className={demoMode ? 'connection-state demo' : 'connection-state'}>
            {demoMode ? <><WifiOff size={12} /> 데모 모드</> : <><Wifi size={12} /> {isSending ? '생각하는 중' : '대화 준비됨'}</>}
          </span>
        </div>
        <div className="message-list" ref={listRef}>
          {messages.slice(-7).map((message) => (
            <article className={`message ${message.role}`} key={message.id}>
              {message.role === 'assistant' && <span className="message-avatar"><Flame size={14} /></span>}
              <div className="message-body">
                {message.role === 'assistant' && <span className="message-name">{npcName}</span>}
                <p>{message.content}</p>
                {message.role === 'assistant' && (
                  <button className="message-voice" type="button" onClick={() => toggleVoice(message.content, message.language)} aria-label="이 답변 음성으로 듣기">
                    {speechLoading || (speaking && message === messages[messages.length - 1]) ? <Square size={11} /> : <Volume2 size={12} />}
                    {speechLoading ? '취소' : speaking && message === messages[messages.length - 1] ? '멈추기' : '듣기'}
                  </button>
                )}
              </div>
            </article>
          ))}
          {isSending && <article className="message assistant typing-message"><span className="message-avatar"><Flame size={14} /></span><div className="typing"><i /><i /><i /></div></article>}
        </div>
        {safetyLevel >= 2 && (
          <div className="safety-support" role="alert" aria-live="assertive">
            <strong>{safetyType === 'other_harm' ? '누군가 다칠 수 있는 상황이라면' : '지금 안전을 먼저 챙겨 주세요'}</strong>
            <span>{safetyType === 'other_harm'
              ? '상대방과 거리를 두고 위험한 물건을 내려놓으세요. 당장 행동할 것 같다면 긴급 도움을 요청하세요.'
              : '가능하면 혼자 있지 말고 믿을 수 있는 사람에게 지금 연락해 주세요. 급박한 위험이나 부상·약물 복용이 있다면 즉시 응급 도움을 요청하세요.'}</span>
            <div className="safety-actions">
              {safetyType === 'self_harm' && <a href="tel:109">109 자살예방상담</a>}
              {safetyType === 'other_harm' && <a href="tel:112">112 경찰</a>}
              <a href="tel:119">119 응급구조</a>
            </div>
          </div>
        )}
        {demoMode && connectionError && (
          <div className="connection-warning">
            <strong>실제 AI에 연결되지 않아 데모 답변을 표시하고 있습니다.</strong>
            <span>{connectionError}</span>
          </div>
        )}
        <form className="chat-form" onSubmit={(event) => void submitMessage(event)}>
          <input
            ref={inputRef}
            value={input}
            onChange={(event) => setInput(event.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="오늘 마음에 담아 둔 이야기를 들려주세요..."
            aria-label="메시지 입력"
            maxLength={1600}
            disabled={isSending}
          />
          <button className={`voice-input-button${isListening ? ' listening' : ''}`} type="button" onClick={toggleVoiceInput} disabled={isSending} aria-label={isListening ? '음성 입력 중지' : '음성으로 입력'} title={isListening ? '음성 입력 중지' : '음성으로 입력'}>
            {isListening ? <MicOff size={16} /> : <Mic size={16} />}
          </button>
          <button type="submit" disabled={!input.trim() || isSending} aria-label="메시지 보내기">
            {isSending ? <LoaderCircle className="spin" size={18} /> : <Send size={17} />}
          </button>
        </form>
        {speechError && <div className="voice-error">음성 기능: {speechError}</div>}
        <div className="conversation-footer"><Sparkles size={12} /> {isListening ? '한국어 또는 영어를 말하면 언어를 자동 감지해 입력란에 넣습니다.' : autoSpeak ? '새 답변을 자동으로 읽습니다.' : '마이크로 말하거나 답변 옆 듣기 버튼을 눌러 보세요.'}{speechProvider && <span className={`speech-provider ${speechProvider}`}>{speechProvider === 'azure' ? '· Azure Neural' : '· 기기 기본 음성'}{speechLocale === 'ko-KR' ? ' · 한국어' : speechLocale === 'en-US' ? ' · English' : speechLocale ? ` · ${speechLocale}` : ''}</span>}</div>
      </section>

      <div className="bottom-note"><span>REAL TALK, ANCIENT WORLD</span><span>당신의 이야기를 듣고 있습니다</span></div>
    </main>
  )
}
