import { useEffect, useMemo, useRef, useState, type FormEvent, type KeyboardEvent } from 'react'
import { Bookmark, Brain, Flame, Globe2, LoaderCircle, MessageCircle, Mic, MicOff, Pencil, RotateCcw, Send, ShieldCheck, Sparkles, Trash2, UserRound, Users, Wifi, WifiOff, Volume2, VolumeX, Square, Gamepad2 } from 'lucide-react'
import CharacterStage from './components/CharacterStage'
import GameView from './game/GameView'
import { getCompanionGameContext } from './game/world'
import { sendMessage } from './lib/chat'
import { speakCharacterLine, stopSpeech, unlockSpeechAudio, warmSpeechToken } from './lib/speech'
import { startAutoLanguageVoiceInput, type VoiceInputHandle } from './lib/voice-input'
import { clearAllSavedConversations, loadInitialConversationSession, loadSavedConversation, saveConversation, savedConversationLimit } from './lib/conversation-storage'
import { addManualMemory, advanceSummaryCursor, canWriteMemoryStore, clearAllMemories, deleteMemory, getAllMemories, getMemoryContext, getSummaryCursorId, isMessagePinned, mergeMemorySummary, resetSummaryCursor, updateMemory, pinMessage, type LocalMemory, type MemoryScope } from './lib/memory-store'
import type { CharacterReply, ChatMessage, Emotion, Expression, Gender, Gesture } from './types'

const welcome: Record<Gender, string> = {
  male: '안녕하세요. 저는 아루예요. 오늘은 어떤 이야기를 나눠 볼까요? 꼭 특별한 일이 아니어도 괜찮아요.',
  female: '어서 와요. 저는 아라예요. 편하게 이야기해요. 요즘 마음에 자주 떠오르는 일이 있나요?'
}

const initialState: Omit<CharacterReply, 'text'> = {
  emotion: 'neutral', expression: 'soft_smile', gesture: 'rest', language: 'ko-KR'
}

export default function App() {
  const [initialSession] = useState(() => loadInitialConversationSession(welcome))
  const [gender, setGender] = useState<Gender>(initialSession.gender)
  const [gameMode, setGameMode] = useState(false)
  const [messages, setMessages] = useState<ChatMessage[]>(initialSession.messages)
  const [storageAvailable, setStorageAvailable] = useState(true)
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
  const [showMemories, setShowMemories] = useState(false)
  const [memoryItems, setMemoryItems] = useState<LocalMemory[]>(() => getAllMemories())
  const [memoryDraft, setMemoryDraft] = useState('')
  const [memoryKind, setMemoryKind] = useState<'core' | 'pinned'>('core')
  const [editingMemoryId, setEditingMemoryId] = useState<string | null>(null)
  const [editingMemoryText, setEditingMemoryText] = useState('')
  const [memoryBusy, setMemoryBusy] = useState(false)
  const [memoryError, setMemoryError] = useState('')
  const [isResetting, setIsResetting] = useState(false)
  const [safetyLevel, setSafetyLevel] = useState<0 | 1 | 2 | 3>(0)
  const [safetyType, setSafetyType] = useState<'none' | 'self_harm' | 'other_harm'>('none')
  const listRef = useRef<HTMLDivElement | null>(null)
  const inputRef = useRef<HTMLInputElement | null>(null)
  const voiceInputRef = useRef<VoiceInputHandle | null>(null)
  const voiceInputRequestRef = useRef(0)
  const memoryBusyRef = useRef(false)
  const resetInProgressRef = useRef(false)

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

  useEffect(() => {
    const saved = saveConversation(gender, messages)
    setStorageAvailable((current) => current === saved ? current : saved)
  }, [gender, messages])

  const npcName = gender === 'male' ? '아루' : '아라'
  const userMessageCount = useMemo(() => messages.filter((item) => item.role === 'user').length, [messages])
  const pinnedMessageKeys = useMemo(() => new Set(memoryItems.filter((item) => item.kind === 'pinned' && item.scope === gender).map((item) => item.content)), [memoryItems, gender])
  const visibleMemories = useMemo(() => memoryItems.filter((item) => item.scope === 'shared' || item.scope === gender).sort((a, b) => b.updatedAt - a.updatedAt), [memoryItems, gender])

  function refreshMemories() { setMemoryItems(getAllMemories()) }

  async function summarizeOlderMessages(snapshot: ChatMessage[], character: Gender, includeWorkingTail = false): Promise<boolean> {
    if (memoryBusyRef.current) return true
    if (!canWriteMemoryStore()) { setMemoryError('브라우저 저장 공간을 사용할 수 없어 기억을 만들지 않았습니다.'); return false }
    const cursorId = getSummaryCursorId(character)
    const cursorIndex = cursorId ? snapshot.findIndex((message) => message.id === cursorId) : -1
    let start = cursorIndex >= 0 ? cursorIndex + 1 : 0
    const end = includeWorkingTail ? snapshot.length : Math.max(0, snapshot.length - 8)
    let remaining = end - start
    if ((!includeWorkingTail && remaining < 20) || (includeWorkingTail && remaining < 4)) return true
    memoryBusyRef.current = true
    setMemoryBusy(true)
    setMemoryError('')
    let batches = 0
    try {
      while (remaining >= 4 && batches < (includeWorkingTail ? 6 : 1)) {
        let batchSize = Math.min(24, remaining)
        if (includeWorkingTail && remaining > batchSize && remaining - batchSize < 4) batchSize = remaining - 4
        if (batchSize < 4) break
        const batch = snapshot.slice(start, start + batchSize)
        if (batch.filter((message) => message.role === 'user').length < 2) {
          const last = batch[batch.length - 1]
          if (!advanceSummaryCursor(character, last.id)) throw new Error('요약 위치를 브라우저에 저장하지 못했습니다.')
          start += batch.length
          remaining = end - start
          batches += 1
          continue
        }
        const response = await fetch('/api/memory', {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ gender: character, messages: batch.map(({ id, role, content }) => ({ id, role, content })) })
        })
        const data = await response.json().catch(() => ({})) as { core?: string[]; episodes?: Array<{ summary: string; tags: string[]; importance: number }>; skipped?: boolean; error?: string }
        if (!response.ok) throw new Error(data.error || `기억 요약 오류 (${response.status})`)
        if (!data.skipped) {
          if (!mergeMemorySummary(character, { core: data.core ?? [], episodes: data.episodes ?? [] })) throw new Error('요약된 기억을 브라우저에 저장하지 못했습니다.')
          refreshMemories()
        }
        const last = batch[batch.length - 1]
        if (!advanceSummaryCursor(character, last.id)) throw new Error('요약 위치를 브라우저에 저장하지 못했습니다.')
        start += batch.length
        remaining = end - start
        batches += 1
        if (!includeWorkingTail) break
      }
      if (includeWorkingTail && remaining >= 4) throw new Error('아직 요약하지 못한 대화가 많이 남아 있습니다. 대화 초기화를 취소하고 조금 더 대화한 뒤 다시 시도해 주세요.')
      return true
    } catch (error) {
      const message = error instanceof Error ? error.message : '오래된 대화를 요약하지 못했습니다.'
      setMemoryError(message)
      return false
    } finally {
      memoryBusyRef.current = false
      setMemoryBusy(false)
    }
  }

  function handlePinMessage(message: ChatMessage) {
    if (memoryBusy || memoryBusyRef.current || message.role !== 'user') return
    if (isMessagePinned(gender, message.content)) return
    if (pinMessage(gender, message.content)) { refreshMemories(); setMemoryError('') }
    else setMemoryError('이 내용을 기억으로 저장하지 못했습니다.')
  }

  function saveManualMemory() {
    if (memoryBusy || memoryBusyRef.current || !memoryDraft.trim()) return
    const scope: MemoryScope = memoryKind === 'core' ? 'shared' : gender
    if (addManualMemory(memoryKind, scope, memoryDraft)) { setMemoryDraft(''); refreshMemories(); setMemoryError('') }
    else setMemoryError('기억을 저장하지 못했습니다. 브라우저 저장 공간을 확인해 주세요.')
  }

  function saveEditedMemory(id: string) {
    if (memoryBusy || memoryBusyRef.current) return
    if (updateMemory(id, editingMemoryText)) { setEditingMemoryId(null); setEditingMemoryText(''); refreshMemories() }
  }

  function changeGender(next: Gender) {
    if (next === gender || isSending || isResetting) return
    voiceInputRequestRef.current += 1
    voiceInputRef.current?.abort()
    voiceInputRef.current = null
    setIsListening(false)
    stopSpeech()
    setSpeaking(false)
    setSpeechLoading(false)
    setGender(next)
    setMessages(loadSavedConversation(next, welcome[next]))
    setReplyState(initialState)
    setDemoMode(false)
    setConnectionError('')
    setSafetyLevel(0)
    setSafetyType('none')
    setSpeechError('')
    setSpeechProvider(null)
    setSpeechLocale(null)
  }

  async function resetConversation() {
    if (isSending || memoryBusy || memoryBusyRef.current || resetInProgressRef.current) return
    resetInProgressRef.current = true
    setIsResetting(true)
    try {
      const archived = await summarizeOlderMessages(messages, gender, true)
      if (!archived) {
        const proceed = window.confirm(`최근 대화를 장기 기억으로 정리하지 못했습니다.\n그대로 초기화하면 아직 요약되지 않은 대화가 기억에 남지 않을 수 있습니다.\n\n그래도 초기화할까요?`)
        if (!proceed) return
      }
      voiceInputRequestRef.current += 1
      voiceInputRef.current?.abort()
      voiceInputRef.current = null
      setIsListening(false)
      stopSpeech()
      setSpeaking(false)
      setSpeechLoading(false)
      setMessages([{ id: crypto.randomUUID(), role: 'assistant', content: welcome[gender] }])
      resetSummaryCursor(gender)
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
    } finally {
      resetInProgressRef.current = false
      setIsResetting(false)
    }
  }

  function clearAllLocalConversations() {
    if (isSending || memoryBusy || memoryBusyRef.current || isResetting || resetInProgressRef.current) return
    const confirmed = window.confirm('이 브라우저에 저장된 아루와 아라의 모든 대화와 장기 기억을 삭제할까요? 삭제한 내용은 복구할 수 없습니다.')
    if (!confirmed) return
    const conversationsCleared = clearAllSavedConversations()
    const memoriesCleared = clearAllMemories()
    const cleared = conversationsCleared && memoriesCleared
    setMemoryItems([])
    setMemoryError('')
    setMessages([{ id: crypto.randomUUID(), role: 'assistant', content: welcome[gender] }])
    setReplyState(initialState)
    setInput('')
    setDemoMode(false)
    setConnectionError('')
    setSafetyLevel(0)
    setSafetyType('none')
    setShowPrivacy(false)
    setStorageAvailable(cleared)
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
    if (!content || isSending || isResetting) return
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
      const memories = getMemoryContext(content, gender)
      const gameContext = getCompanionGameContext(gender)
      const { reply, demo, error } = await sendMessage(nextMessages, gender, memories, gameContext)
      const assistantMessage: ChatMessage = { id: crypto.randomUUID(), role: 'assistant', content: reply.text, language: reply.language }
      const completedMessages = [...nextMessages, assistantMessage]
      setMessages(completedMessages)
      void summarizeOlderMessages(completedMessages, gender)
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
    <main className={`app-shell${gameMode ? ' game-mode-shell' : ''}`}>
      {!gameMode && <CharacterStage
        gender={gender}
        emotion={replyState.emotion as Emotion}
        expression={replyState.expression as Expression}
        gesture={replyState.gesture as Gesture}
        speaking={speaking}
      />}
      {!gameMode && <div className="global-vignette" />}

      <header className="topbar">
        <a className="brand" href="#home" aria-label="먼 옛날의 친구 홈">
          <span className="brand-mark"><Flame size={19} strokeWidth={1.8} /></span>
          <span><strong>먼 옛날의 친구</strong><small>STONE AGE COMPANION</small></span>
        </a>
        <div className="top-actions">
          <button className="game-mode-toggle" type="button" onClick={() => { setGameMode((value) => !value); setShowPrivacy(false); setShowMemories(false) }} aria-label={gameMode ? '대화 화면으로 돌아가기' : '게임 시작하기'}>{gameMode ? <MessageCircle size={15} /> : <Gamepad2 size={15} />}<span>{gameMode ? '대화' : '게임'}</span></button>
          {!gameMode && <><button className={`icon-button ${autoSpeak ? 'voice-enabled' : ''}`} type="button" onClick={() => { unlockSpeechAudio(); setAutoSpeak((value) => !value) }} aria-label={autoSpeak ? '자동 음성 끄기' : '자동 음성 켜기'} title={autoSpeak ? '자동 음성 켜짐' : '자동 음성 꺼짐'}>
            {autoSpeak ? <Volume2 size={16} /> : <VolumeX size={16} />}
          </button>
          <span className="language-note"><Globe2 size={14} /> 언어 자동 인식</span>
          <button className="icon-button" type="button" onClick={() => { refreshMemories(); setShowMemories((value) => !value); setShowPrivacy(false) }} aria-label="장기 기억 관리" title="장기 기억 관리"><Brain size={17} /></button>
          <button className="icon-button" type="button" onClick={() => setShowPrivacy((value) => !value)} aria-label="대화 개인정보 및 저장 안내">
            <ShieldCheck size={17} />
          </button>
          <button className="icon-button" type="button" onClick={() => void resetConversation()} disabled={isSending || memoryBusy || isResetting} aria-label="현재 캐릭터 대화 초기화" title="현재 캐릭터 대화 초기화">
            <RotateCcw size={16} />
          </button></>}
        </div>
      </header>

      {gameMode && <GameView />}

      {showPrivacy && (
        <div className="privacy-popover" role="dialog" aria-label="대화와 개인정보 안내">
          <strong>대화와 개인정보</strong>
          <div className="privacy-section">
            <b>1. 대화 기록 저장</b>
            <p>대화 기록은 이 브라우저의 로컬 저장소에 보관됩니다(캐릭터별 최근 최대 {savedConversationLimit}개 메시지). 개발자 운영 데이터베이스에 저장하거나 개발자가 과거 대화 기록을 조회하는 기능은 없습니다. 다른 기기나 브라우저와 동기화되지 않으며, 브라우저의 사이트 데이터 삭제 또는 시크릿 모드 이용 시 사라질 수 있습니다. localStorage는 별도 암호화되지 않으며, 같은 브라우저 프로필을 사용하는 사람은 기록을 볼 수 있으므로 개인 기기에서 사용하고 민감한 개인정보는 입력하지 않는 것이 좋습니다.</p>
          </div>
          <div className="privacy-section">
            <b>2. AI 답변 생성</b>
            <p>새 답변을 만들 때 최근 대화 최대 8개 메시지와 브라우저에서 검색한 기본·특별 기억 및 현재 질문과 관련 있는 과거 기억 일부가 Cloudflare Workers AI로 전송됩니다. 오래된 대화 메시지가 일정량(기본 20개) 쌓이면, 그중 최대 24개 메시지를 요약하기 위해 별도 요청으로 Cloudflare에 전송할 수 있습니다. 요약 결과는 이 브라우저에만 저장되며, 다음 답변에는 관련 있는 기억만 선별해 전송합니다. 따라서 대화 기록을 서버에 저장하지 않는다는 뜻이지, AI 처리 과정에서도 대화 내용이나 기억이 전혀 전송되지 않는다는 뜻은 아닙니다.</p>
          </div>
          <div className="privacy-section">
            <b>3. 음성 기능</b>
            <p>Azure 음성 합성을 사용할 때는 읽어 줄 NPC 답변 문장만 Microsoft Azure Speech로 전송됩니다. 마이크 입력을 사용할 때는 음성 데이터가 Azure Speech로 전송되어 텍스트로 변환됩니다. Azure 연결 실패로 기기·브라우저 기본 음성 기능으로 대체되면 해당 기능 제공자의 처리 방식이 적용됩니다. 음성 기능을 사용하지 않으면 이 음성 데이터 전송은 발생하지 않습니다.</p>
          </div>
          <div className="privacy-section">
            <b>4. 게임 저장</b>
            <p>정착지 지도, 주민, 자원, 건물, 날짜와 시대 진행은 이 브라우저에 저장됩니다. 게임의 전체 저장 데이터와 시뮬레이션은 이 브라우저에만 보관되고 서버로 전송되지 않습니다. 다만 아루·아라가 게임 속 최근 경험을 대화에 자연스럽게 이어가기 위해, 최근 활동 몇 건·현재 계절과 시대·정원 및 도감 요약(최대 약 850자)이 채팅 요청에 함께 포함되어 Cloudflare Workers AI로 전송될 수 있습니다. 게임 전체 지도·주민 명단·자원 수량은 전송하지 않습니다. 사이트 데이터나 브라우저 저장공간을 삭제하면 게임 저장도 사라질 수 있습니다.</p>
          </div>
          <p className="privacy-note">이 앱은 대화 본문을 자체 서버 데이터베이스나 애플리케이션 로그에 저장하지 않습니다. 다만 Cloudflare와 Microsoft는 각 서비스 제공자로서 데이터를 처리하며, 각 사업자의 개인정보 처리 정책이 적용됩니다.</p>
          <div className="privacy-links">
            <a href="https://developers.cloudflare.com/workers-ai/platform/data-usage/" target="_blank" rel="noreferrer">Cloudflare AI 데이터 처리 정책</a>
            <a href="https://learn.microsoft.com/en-us/azure/ai-services/speech-service/text-to-speech/data-privacy-security" target="_blank" rel="noreferrer">Microsoft 음성 합성(TTS) 데이터 처리 정책</a>
            <a href="https://learn.microsoft.com/en-us/azure/ai-foundry/responsible-ai/speech-service/speech-to-text/data-privacy-security" target="_blank" rel="noreferrer">Microsoft 음성 인식(STT) 데이터 처리 정책</a>
          </div>
          <div className="privacy-actions">
            <button className="privacy-clear" type="button" onClick={clearAllLocalConversations} disabled={isSending || memoryBusy || isResetting}>이 브라우저의 대화와 기억 모두 삭제</button>
            <button type="button" onClick={() => setShowPrivacy(false)}>확인</button>
          </div>
        </div>
      )}


      {showMemories && (
        <div className="memory-backdrop" role="presentation" onClick={() => setShowMemories(false)}>
          <section className="memory-panel" role="dialog" aria-modal="true" aria-label="장기 기억 관리" onClick={(event) => event.stopPropagation()}>
            <div className="memory-panel-heading">
              <div><strong><Brain size={17} /> 장기 기억</strong><span>기억은 이 브라우저에만 저장됩니다.</span></div>
              <button type="button" onClick={() => setShowMemories(false)} aria-label="기억 관리 닫기">×</button>
            </div>
            <p className="memory-intro">아루와 아라가 오래된 이야기를 이어갈 수 있도록 중요한 내용을 짧게 기억합니다. 공통 기억은 두 캐릭터가 공유하고, 특별 기억은 선택한 캐릭터와 나눈 이야기입니다.</p>
            <form className="memory-add-form" onSubmit={(event) => { event.preventDefault(); saveManualMemory() }}>
              <div className="memory-add-controls">
                <select value={memoryKind} onChange={(event) => setMemoryKind(event.target.value as 'core' | 'pinned')} disabled={memoryBusy} aria-label="기억 종류">
                  <option value="core">두 캐릭터가 공유할 기본 기억</option>
                  <option value="pinned">{npcName}의 특별 기억</option>
                </select>
                <button type="submit" disabled={memoryBusy || memoryDraft.trim().length < 4}>기억 추가</button>
              </div>
              <textarea value={memoryDraft} onChange={(event) => setMemoryDraft(event.target.value)} maxLength={420} rows={2} placeholder="기억해 두었으면 하는 내용을 적어 주세요." disabled={memoryBusy} />
            </form>
            {memoryBusy && <div className="memory-status"><LoaderCircle className="spin" size={13} /> 오래된 대화를 정리해 기억하고 있습니다…</div>}
            {memoryError && <div className="memory-error">{memoryError}</div>}
            <div className="memory-list">
              {visibleMemories.length === 0 && <p className="memory-empty">아직 저장된 장기 기억이 없습니다. 대화가 쌓이면 중요한 내용을 자동으로 정리하며, 직접 추가할 수도 있습니다.</p>}
              {visibleMemories.map((item) => (
                <article className="memory-item" key={item.id}>
                  <div className="memory-item-meta"><span>{item.kind === 'core' ? '기본 기억 · 공유' : item.kind === 'pinned' ? '특별 기억' : '과거 대화 요약'}</span><small>{new Date(item.updatedAt).toLocaleDateString()}</small></div>
                  {editingMemoryId === item.id ? (
                    <><textarea value={editingMemoryText} onChange={(event) => setEditingMemoryText(event.target.value)} maxLength={420} rows={2} disabled={memoryBusy} /><div className="memory-item-actions"><button type="button" onClick={() => saveEditedMemory(item.id)} disabled={memoryBusy}>저장</button><button type="button" onClick={() => setEditingMemoryId(null)} disabled={memoryBusy}>취소</button></div></>
                  ) : (
                    <><p>{item.content}</p><div className="memory-item-actions"><button type="button" onClick={() => { setEditingMemoryId(item.id); setEditingMemoryText(item.content) }} disabled={memoryBusy}><Pencil size={12} /> 수정</button><button type="button" onClick={() => { if (deleteMemory(item.id)) refreshMemories() }} disabled={memoryBusy}><Trash2 size={12} /> 삭제</button></div></>
                  )}
                </article>
              ))}
            </div>
            <div className="memory-panel-footer"><span>{visibleMemories.length}개 기억 · 브라우저 로컬 저장</span><button type="button" onClick={() => setShowMemories(false)}>닫기</button></div>
          </section>
        </div>
      )}

      {!gameMode && <>
      <section className="character-ui" aria-label="대화 상대 설정">
        <div className="character-caption">
          <span className="eyebrow"><span className="live-dot" /> 불가의 대화</span>
          <h1>{npcName}<span className="name-dot">.</span></h1>
          <p>{gender === 'male' ? '호기심 많은 선사시대의 청년' : '다정하고 지혜로운 선사시대의 동반자'}</p>
        </div>
        <div className="gender-switch" role="group" aria-label="대화 상대 선택">
          <button type="button" className={gender === 'male' ? 'selected' : ''} onClick={() => changeGender('male')} disabled={isSending}>
            <UserRound size={15} /> 남성
          </button>
          <button type="button" className={gender === 'female' ? 'selected' : ''} onClick={() => changeGender('female')} disabled={isSending}>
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
          {messages.map((message) => (
            <article className={`message ${message.role}`} key={message.id}>
              {message.role === 'assistant' && <span className="message-avatar"><Flame size={14} /></span>}
              <div className="message-body">
                {message.role === 'assistant' && <span className="message-name">{npcName}</span>}
                <p>{message.content}</p>
                {message.role === 'user' && <button className={`memory-pin-button${pinnedMessageKeys.has(message.content) ? ' pinned' : ''}`} type="button" onClick={() => handlePinMessage(message)} disabled={memoryBusy || pinnedMessageKeys.has(message.content)} title="이 내용을 기억하기"><Bookmark size={11} /> {pinnedMessageKeys.has(message.content) ? '기억됨' : '기억하기'}</button>}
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
            disabled={isSending || isResetting}
          />
          <button className={`voice-input-button${isListening ? ' listening' : ''}`} type="button" onClick={toggleVoiceInput} disabled={isSending || isResetting} aria-label={isListening ? '음성 입력 중지' : '음성으로 입력'} title={isListening ? '음성 입력 중지' : '음성으로 입력'}>
            {isListening ? <MicOff size={16} /> : <Mic size={16} />}
          </button>
          <button type="submit" disabled={!input.trim() || isSending || isResetting} aria-label="메시지 보내기">
            {isSending ? <LoaderCircle className="spin" size={18} /> : <Send size={17} />}
          </button>
        </form>
        {speechError && <div className="voice-error">음성 기능: {speechError}</div>}
        <div className="conversation-footer"><Sparkles size={12} /> {isListening ? '한국어 또는 영어를 말하면 언어를 자동 감지해 입력란에 넣습니다.' : autoSpeak ? '새 답변을 자동으로 읽습니다.' : '마이크로 말하거나 답변 옆 듣기 버튼을 눌러 보세요.'}{speechProvider && <span className={`speech-provider ${speechProvider}`}>{speechProvider === 'azure' ? '· Azure Neural' : '· 기기 기본 음성'}{speechLocale === 'ko-KR' ? ' · 한국어' : speechLocale === 'en-US' ? ' · English' : speechLocale ? ` · ${speechLocale}` : ''}</span>}<span className={`local-save-status${storageAvailable ? '' : ' unavailable'}`}>{storageAvailable ? '· 이 브라우저에 저장됨' : '· 브라우저 저장을 사용할 수 없음'}{memoryBusy ? ' · 기억 정리 중' : memoryError ? ' · 기억 정리 오류' : isResetting ? ' · 대화 초기화 중' : ''}</span></div>
      </section>

      <div className="bottom-note"><span>REAL TALK, ANCIENT WORLD</span><span>당신의 이야기를 듣고 있습니다</span></div>
      </>}
    </main>
  )
}
