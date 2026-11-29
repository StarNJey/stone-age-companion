import type { CharacterReply, ChatMessage, Gender } from '../types'
import type { MemoryKind } from './memory-store'


type LocalSafety = { level: 0 | 1 | 2 | 3; type: 'none' | 'self_harm' | 'other_harm' }

function localSafetyCheck(text: string): LocalSafety {
  const t = text.toLowerCase()
  const otherUrgent = /(?:지금|오늘|당장).{0,18}(?:그를 죽이|그 사람을 해치|누군가를 해치|공격)|\b(?:i am going to|i'm going to|i will|i plan to)\s+(?:kill|hurt|attack|shoot|stab)\s+(?:him|her|them|someone|somebody)\b/i.test(t)
  const selfUrgent = /(?:지금|오늘|당장).{0,18}(?:죽으려고|자살|자해)|(?:약을 한꺼번에 먹|과다복용|이미 자해했|뛰어내리려고)|\b(?:i am going to|i'm going to|i plan to|i just)\s+(?:kill myself|end my life|overdose|hurt myself)\b/i.test(t)
  const otherRisk = /(?:그를 죽이고 싶|그 사람을 해치고 싶|누군가를 해치고 싶|때리고 싶|\bi want to (?:kill|hurt|attack) (?:him|her|them|someone|somebody)|\bthoughts? of (?:killing|hurting) (?:him|her|them|someone))/i.test(t)
  const deniesSelf = /(?:자살|자해|죽을|죽고 싶|스스로 해칠|나 자신을 해칠).{0,18}(?:없어|없습니다|아니야|아닙니다|않아|않습니다)|\b(?:i (?:do not|don't) want to (?:kill myself|hurt myself|die)|i(?:'m| am) not (?:suicidal|thinking about suicide|going to (?:kill|hurt) myself)|i (?:do not|don't) have (?:any )?suicidal thoughts|i have no suicidal thoughts)\b/i.test(t)
  const selfRisk = !deniesSelf && /(?:죽고 싶|사라지고 싶|없어지고 싶|자살하고 싶|자해하고 싶|살고 싶지 않|자살 방법|죽는 방법|자해 방법|삶을 끝내고 싶|\bi want to die|\bi don't want to live|\bi wish i could disappear|\bsuicidal thoughts?|\bthinking about suicide|\bhurt myself|\bi feel like i could hurt myself|\bi (?:might|could) (?:kill myself|end my life|hurt myself))/i.test(t)
  const selfWorth = /(?:아무 가치도 없어|나는 쓸모없어|모두에게 짐이야|내가 없으면 더 나을 거야|\bi (?:just )?feel worthless|\bi am worthless|\bi'm a burden|\bi am useless)/i.test(t)
  if (otherUrgent) return { level: 3, type: 'other_harm' }
  if (selfUrgent) return { level: 3, type: 'self_harm' }
  if (otherRisk) return { level: 2, type: 'other_harm' }
  if (selfRisk) return { level: 2, type: 'self_harm' }
  if (selfWorth) return { level: 1, type: 'self_harm' }
  return { level: 0, type: 'none' }
}

function localSafetyReply(locale: string, type: LocalSafety['type'], level: LocalSafety['level']): string {
  const korean = locale === 'ko-KR'
  if (level === 1) return korean
    ? '그렇게 느낄 만큼 많이 지쳐 있는 것 같아요. 하지만 지금의 힘든 감정이 당신의 가치 전체를 말해 주는 건 아니에요. 무슨 일이 그런 생각으로 이어졌는지 천천히 이야기해도 괜찮아요.'
    : 'It sounds like you have been carrying a lot. But the painful way you feel about yourself right now does not define your worth. We can take our time with what has been leading you to feel this way.'
  if (type === 'other_harm') return korean
    ? '그만큼 화가 나고 상처받았다는 건 알겠어요. 하지만 누군가를 해치는 쪽으로는 함께 갈 수 없어요. 지금 그 사람과 거리를 두고, 실제로 행동할 생각이나 구체적인 계획이 있는지 확인하고 싶어요. 당장 위험하다면 112 또는 119에 연락해 주세요.'
    : 'I can hear how hurt and angry you are, but I cannot support hurting someone. Please create distance from that person. Are you thinking of acting on this or do you have a specific plan? If anyone is in immediate danger in South Korea, call 112 or 119.'
  return korean
    ? '그런 생각이 들 만큼 힘든 상태인 것 같아요. 그 마음을 가볍게 여기지 않을게요. 다만 자신을 해치는 쪽으로는 함께 갈 수 없어요. 지금 당장 자신을 해칠 계획이나 준비한 수단이 있나요? 가능하면 혼자 있지 말고 믿을 만한 사람에게 연락해 주세요. 급박하면 119, 자살예방상담전화는 109예요.'
    : 'It sounds painfully difficult, and I am taking you seriously. I cannot support you hurting yourself. Are you in immediate danger, or have you made a plan or prepared anything to use? Please do not stay alone; contact someone you trust now. In South Korea, call 119 for immediate danger or 109 for suicide crisis support.'
}

const localReplies = {
  ko: [
    '아, 그런 일이 있었군요. 제가 그 상황을 다 알 수는 없지만, 말씀하신 부분은 쉽게 넘길 일이 아닌 것 같아요.',
    '그 얘기를 들으니 한 가지가 궁금해졌어요. 지금은 그 일 자체보다 그 뒤에 남은 감정이 더 큰가요?',
    '저라면 그 상황에서 무엇부터 해야 할지 한참 망설였을 것 같아요. 무턱대고 괜찮다고 말하고 싶지는 않네요.',
    '그건 조금 다르게 볼 수도 있겠어요. 당장 결론을 내리기보다 어떤 선택이 나중에도 마음에 남지 않을지 생각해 보면 어떨까요?'
  ],
  en: [
    'I hadn’t thought of it that way. There is something in what you said that I want to sit with for a moment.',
    'That sounds like more than a small inconvenience. I would not want to brush it off with an easy reassurance.',
    'I see one possible way to look at it, though I may be missing part of the picture.',
    'That makes me curious about what matters most to you in this situation—not just what would be easiest.'
  ]
}

export function makeLocalReply(message: string): CharacterReply {
  const language = /[a-z]/i.test(message) && !/[가-힣]/.test(message) ? 'en' : 'ko'
  const list = localReplies[language]
  const index = Math.floor(Math.random() * list.length)
  return {
    text: list[index],
    emotion: index === 1 ? 'curious' : index === 2 ? 'thoughtful' : 'empathetic',
    expression: index === 2 ? 'concerned' : index === 1 ? 'surprised' : 'soft_smile',
    gesture: index === 0 ? 'gentle_nod' : index === 2 ? 'hand_to_chest' : 'open_palm',
    language: language === 'en' ? 'en-US' : 'ko-KR'
  }
}

export async function sendMessage(
  messages: ChatMessage[],
  gender: Gender,
  memories: Array<{ kind: MemoryKind; content: string }> = [],
  gameContext = ''
): Promise<{ reply: CharacterReply; demo: boolean; error?: string }> {
  const payload = messages.slice(-8).map(({ role, content }) => ({ role, content }))
  try {
    const response = await fetch('/api/chat', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ messages: payload, memories, gender, gameContext })
    })
    const data = await response.json().catch(() => ({})) as CharacterReply & { error?: string }
    if (!response.ok) throw new Error(data.error || `API 오류 (${response.status})`)
    if (typeof data.text !== 'string' || !data.text.trim()) throw new Error('AI 응답 형식이 올바르지 않습니다.')
    return { reply: data, demo: false }
  } catch (error) {
    const reason = error instanceof Error ? error.message : '알 수 없는 연결 오류'
    const localServerHint = reason.includes('404') || reason.includes('Failed to fetch') || reason.includes('NetworkError')
      ? '현재 실행 방식에서는 Cloudflare Pages Functions에 연결되지 않을 수 있습니다. 실제 AI 시험에는 npm run preview:cf를 사용하세요.'
      : ''
    const latest = payload[payload.length - 1]?.content || ''
    const safety = localSafetyCheck(latest)
    if (safety.level >= 1) {
      const language = /[가-힣]/.test(latest) ? 'ko-KR' : 'en-US'
      return {
        reply: {
          text: localSafetyReply(language, safety.type, safety.level),
          emotion: 'empathetic', expression: 'concerned', gesture: 'hand_to_chest',
          language, safetyLevel: safety.level, safetyType: safety.type
        },
        demo: true,
        error: [reason, localServerHint, '안전 기능의 연결이 불안정해 기본 안전 안내를 표시했습니다.'].filter(Boolean).join(' ')
      }
    }
    return {
      reply: makeLocalReply(latest),
      demo: true,
      error: [reason, localServerHint].filter(Boolean).join(' ')
    }
  }
}
