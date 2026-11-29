import type { CharacterReply, ChatMessage, Gender } from '../types'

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
  gender: Gender
): Promise<{ reply: CharacterReply; demo: boolean; error?: string }> {
  const payload = messages.slice(-20).map(({ role, content }) => ({ role, content }))
  try {
    const response = await fetch('/api/chat', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ messages: payload, gender })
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
    return {
      reply: makeLocalReply(payload[payload.length - 1]?.content || ''),
      demo: true,
      error: [reason, localServerHint].filter(Boolean).join(' ')
    }
  }
}
