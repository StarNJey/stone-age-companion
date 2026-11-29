import { useEffect, useMemo, useRef, useState, type FormEvent, type KeyboardEvent } from 'react'
import { Flame, Globe2, LoaderCircle, MessageCircle, Mic, MicOff, RotateCcw, Send, ShieldCheck, Sparkles, UserRound, Users, Wifi, WifiOff, Volume2, VolumeX, Square } from 'lucide-react'
import CharacterStage from './components/CharacterStage'
import { sendMessage } from './lib/chat'
import { speakCharacterLine, stopSpeech, warmSpeechToken } from './lib/speech'
import { startKoreanVoiceInput } from './lib/voice-input'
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
  const [autoSpeak, setAutoSpeak] = useState(false)
  const [demoMode, setDemoMode] = useState(false)
  const [connectionError, setConnectionError] = useState('')
  const [isListening, setIsListening] = useState(false)
  const [showPrivacy, setShowPrivacy] = useState(false)
  const listRef = useRef<HTMLDivElement | null>(null)
  const inputRef = useRef<HTMLInputElement | null>(null)
  const voiceInputRef = useRef<ReturnType<typeof startKoreanVoiceInput> | null>(null)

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
    setSpeechError('')
  }

  function resetConversation() {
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
    setInput('')
    setSpeechError('')
    inputRef.current?.focus()
  }

  async function playVoice(text: string, language?: string) {
    setSpeechError('')
    setSpeechLoading(true)
    setSpeaking(false)
    try {
      await speakCharacterLine(text, gender, language, {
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
    void playVoice(text, language)
  }

  function toggleVoiceInput() {
    if (isListening) {
      voiceInputRef.current?.stop()
      return
    }
    setSpeechError('')
    try {
      voiceInputRef.current = startKoreanVoiceInput({
        onText: (transcript) => setInput((current) => `${current}${current.trim() ? ' ' : ''}${transcript}`),
        onError: (message) => setSpeechError(message),
        onEnd: () => {
          setIsListening(false)
          voiceInputRef.current = null
        }
      })
      setIsListening(true)
    } catch (error) {
      setIsListening(false)
      setSpeechError(error instanceof Error ? error.message : '음성 입력을 시작하지 못했습니다.')
    }
  }

  async function submitMessage(event?: FormEvent) {
    event?.preventDefault()
    const content = input.trim()
    if (!content || isSending) return
    const userMessage: ChatMessage = { id: crypto.randomUUID(), role: 'user', content }
    const nextMessages = [...messages, userMessage]
    setMessages(nextMessages)
    setInput('')
    setIsSending(true)
    voiceInputRef.current?.abort()
    voiceInputRef.current = null
    setIsListening(false)
    stopSpeech()
    setSpeaking(false)
    setSpeechLoading(false)
    setReplyState({ emotion: 'thoughtful', expression: 'neutral', gesture: 'listen' })
    try {
      const { reply, demo, error } = await sendMessage(nextMessages, gender)
      const assistantMessage: ChatMessage = { id: crypto.randomUUID(), role: 'assistant', content: reply.text, language: reply.language }
      setMessages((current) => [...current, assistantMessage])
      setReplyState({ emotion: reply.emotion, expression: reply.expression, gesture: reply.gesture })
      setDemoMode(demo)
      setConnectionError(error || '')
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
          <button className={`icon-button ${autoSpeak ? 'voice-enabled' : ''}`} type="button" onClick={() => setAutoSpeak((value) => !value)} aria-label={autoSpeak ? '자동 음성 끄기' : '자동 음성 켜기'} title={autoSpeak ? '자동 음성 켜짐' : '자동 음성 꺼짐'}>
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
          <p>AI 대화 내용은 답변 생성을 위해 Cloudflare로 전송됩니다. 마이크 음성 입력은 브라우저의 음성 인식 기능을 사용하며, 브라우저·기기 설정에 따라 음성 인식 서비스로 전송될 수 있습니다. 이 앱은 음성 파일이나 대화 기록을 자체 서버에 저장하지 않습니다.</p>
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
        <div className="conversation-footer"><Sparkles size={12} /> {isListening ? '말씀하시면 인식한 문장을 입력란에 넣습니다.' : autoSpeak ? '새 답변을 자동으로 읽습니다.' : '마이크로 말하거나 답변 옆 듣기 버튼을 눌러 보세요.'}</div>
      </section>

      <div className="bottom-note"><span>REAL TALK, ANCIENT WORLD</span><span>당신의 이야기를 듣고 있습니다</span></div>
    </main>
  )
}
