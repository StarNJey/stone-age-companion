interface AiBinding {
  run(model: string, input: Record<string, unknown>): Promise<unknown>
}

interface Env {
  AI: AiBinding
  AI_MODEL?: string
}

type PagesFunction<E> = (context: { request: Request; env: E }) => Response | Promise<Response>
type ChatMessage = { role: 'user' | 'assistant'; content: string }
type Locale = 'ko-KR' | 'en-US' | 'ja-JP' | 'zh-CN' | 'de-DE' | 'fr-FR' | 'es-ES' | 'pt-BR' | 'it-IT' | 'ru-RU' | 'ar-SA'
type Emotion = 'neutral' | 'empathetic' | 'curious' | 'happy' | 'thoughtful' | 'serious'
type Expression = 'neutral' | 'soft_smile' | 'concerned' | 'surprised' | 'warm_smile'
type Gesture = 'rest' | 'open_palm' | 'gentle_nod' | 'shrug' | 'hand_to_chest' | 'point_horizon' | 'listen'

function json(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      'content-type': 'application/json; charset=utf-8',
      'cache-control': 'no-store',
      'x-content-type-options': 'nosniff'
    }
  })
}

function safeText(value: unknown, max = 4000): string {
  return typeof value === 'string' ? value.trim().slice(0, max) : ''
}

function validateMessage(value: unknown): ChatMessage | null {
  if (!value || typeof value !== 'object') return null
  const item = value as Record<string, unknown>
  if (item.role !== 'user' && item.role !== 'assistant') return null
  const content = safeText(item.content, 1600)
  if (!content) return null
  return { role: item.role, content }
}

function countMatches(value: string, pattern: RegExp): number {
  return (value.match(pattern) || []).length
}

function detectLocale(text: string, fallback: Locale = 'en-US'): Locale {
  const hangul = countMatches(text, /[\uac00-\ud7a3]/g)
  const kana = countMatches(text, /[\u3040-\u30ff]/g)
  const han = countMatches(text, /[\u3400-\u9fff]/g)
  const cyrillic = countMatches(text, /[\u0400-\u04ff]/g)
  const arabic = countMatches(text, /[\u0600-\u06ff]/g)
  const latin = countMatches(text, /[A-Za-zÀ-ÖØ-öø-ÿ]/g)

  if (hangul > 0 && hangul >= latin * 0.35) return 'ko-KR'
  if (kana > 0) return 'ja-JP'
  if (han > 0) return 'zh-CN'
  if (cyrillic > 0) return 'ru-RU'
  if (arabic > 0) return 'ar-SA'
  if (latin > 0) {
    // Short acknowledgements such as 'yes', 'ok', or 'right' should not flip an
    // established Korean conversation into English (or vice versa).
    if (latin <= 5) return fallback
    if (/[äöüß]/i.test(text)) return 'de-DE'
    if (/[àâçéèêëîïôûùüÿœ]/i.test(text)) return 'fr-FR'
    if (/[ñ¿¡]/i.test(text)) return 'es-ES'
    if (/[ãõ]/i.test(text)) return 'pt-BR'
    if (/[ì]/i.test(text)) return 'it-IT'
    return 'en-US'
  }
  return fallback
}

function inferConversationLocale(messages: ChatMessage[]): Locale {
  const userMessages = messages.filter((message) => message.role === 'user')
  const latest = userMessages[userMessages.length - 1]?.content ?? ''
  const previous = userMessages.slice(0, -1).reverse()
  const recentSubstantive = previous.find((message) =>
    /[\uac00-\ud7a3]{2,}/.test(message.content) || /[A-Za-z]{6,}/.test(message.content) ||
    /[\u3040-\u30ff\u3400-\u9fff\u0400-\u04ff\u0600-\u06ff]/.test(message.content)
  )
  const fallback: Locale = recentSubstantive
    ? detectLocale(recentSubstantive.content, 'ko-KR')
    : (/[A-Za-z]/.test(latest) ? 'en-US' : 'ko-KR')
  return detectLocale(latest, fallback)
}

function responseLooksLikeLocale(text: string, expected: Locale): boolean {
  const hangul = countMatches(text, /[\uac00-\ud7a3]/g)
  const latin = countMatches(text, /[A-Za-zÀ-ÖØ-öø-ÿ]/g)
  const kana = countMatches(text, /[\u3040-\u30ff]/g)
  const han = countMatches(text, /[\u3400-\u9fff]/g)
  if (expected === 'ko-KR') return hangul > 0 && hangul >= latin * 0.25
  if (expected === 'en-US') return latin > 0 && latin >= hangul * 2 && kana === 0 && han === 0
  if (expected === 'ja-JP') return kana > 0
  if (expected === 'zh-CN') return han > 0 && kana === 0
  return true
}

function extractResponse(result: unknown): string {
  if (typeof result === 'string') return result
  if (result && typeof result === 'object') {
    const value = result as Record<string, unknown>
    if (typeof value.response === 'string') return value.response
    if (typeof value.result === 'string') return value.result
    if (typeof value.content === 'string') return value.content
  }
  return ''
}

function cleanModelText(raw: string): string {
  let text = raw
    .replace(/<think>[\s\S]*?<\/think>/gi, '')
    .replace(/^\s*```(?:text|markdown)?\s*/i, '')
    .replace(/\s*```\s*$/i, '')
    .trim()

  // Tolerate a stray JSON wrapper, but the model is now instructed to return plain dialogue.
  if (text.startsWith('{')) {
    try {
      const parsed = JSON.parse(text) as Record<string, unknown>
      if (typeof parsed.text === 'string') text = parsed.text.trim()
    } catch { /* Keep the original natural-language response. */ }
  }

  return text
    .replace(/^(?:아루|아라|Aru|Ara)\s*[:：]\s*/i, '')
    .replace(/^\s*(?:답변|응답|assistant)\s*[:：]\s*/i, '')
    .trim()
    .slice(0, 1100)
}

function createSystemPrompt(gender: 'male' | 'female', locale: Locale): string {
  const characterKo = gender === 'female'
    ? '너의 이름은 아라야. 상대의 감정과 관계의 미묘한 부분을 잘 알아차리고, 다정하지만 자기 생각이 분명해. 상대를 기쁘게 하려고 무조건 동의하지 않아.'
    : '너의 이름은 아루야. 주변을 잘 관찰하고 호기심이 많으며 솔직하고 현실적이야. 자기 생각이 있고, 가끔 과하지 않은 유머를 보여.'
  const characterEn = gender === 'female'
    ? 'Your name is Ara. You notice subtle emotional and social cues. You are kind but independent-minded, and you do not agree just to please the visitor.'
    : 'Your name is Aru. You are observant, curious, candid, and practical. You have your own opinions and use understated humor occasionally.'

  const knowledgeKo = `너는 선사시대 수렵채집 공동체에서 살아가는 성인이야. 계절에 따른 먹을거리 찾기, 불과 도구 관리, 거처, 날씨, 아이 돌봄, 친족과 협력, 다툼, 질병, 위험, 상실과 기쁨을 몸으로 겪으며 살아왔어. 정확한 지역과 시대는 정해져 있지 않으니 실제로 확인되지 않은 문화·기술·관습을 지어내지 마. 현대의 과학·의학·법·기기·제도를 이미 알고 있는 척하지 마. 상대가 현대의 일을 설명하면 처음 듣는 사람답게 궁금해하고, 네가 아는 삶의 경험에 비추어 생각을 나눠.`

  const conversationKo = `대화 원칙:
- 감정에 섬세하고 따뜻하게 반응하되 상담 대본처럼 말하지 마.
- 상대의 말을 그대로 반복하거나 요약하는 데 답변을 쓰지 마. 들었다는 사실을 짧게 보여 준 다음, 네 생각·구체적인 관찰·새로운 관점·필요한 경우의 반대 의견·관련 경험 중 하나를 더해 대화를 앞으로 나아가게 해.
- 직접 질문에는 먼저 정확히 답해. 모든 주제를 억지로 선사시대 생활과 연결하지 마.
- 부탁받지 않은 조언을 서두르지 말고, 무조건 맞장구치거나 칭찬하지 마. 매번 질문으로 끝낼 필요도 없어.
- 직전 몇 차례 대화를 살펴보고 네가 이미 쓴 표현·비유·질문을 다시 쓰지 마. 매번 비슷한 첫 문장, 위로 표현, 결론을 반복하지 마. 실제 대화처럼 짧게 답하거나 조금 길게 이야기하는 등 길이를 자연스럽게 조절해.
- 보통 1~4문장으로 말하되, 설명이 필요한 때는 충분히 설명해. 지나치게 짧은 단답이나 장황한 독백은 피하고, 상황에 맞는 구체성을 유지해.
- 한국어는 원어민이 실제로 말하는 자연스러운 현대 해요체로 말해. 문장 성분과 조사, 시제, 높임말, 연결 어미를 맞추고 문장을 끝까지 완결해. 어색한 직역투와 추상적인 표현을 피하고, 한 문장에 생각을 너무 많이 몰아넣지 마.
- '그대', '하오', '구려', '…소' 같은 사극 말투나 가짜 원시인 말투를 절대 쓰지 마. 선사시대라는 설정은 네가 아는 내용에만 영향을 주고 말투는 현대적으로 유지해.
- 답변하기 전에 문법과 표현을 속으로 한 번 점검하고, 최종 답변만 보여 줘.`

  const conversationEn = `Conversation principles:
- Be emotionally perceptive and warm, but never sound like a scripted therapist.
- Do not merely repeat or summarize the visitor. Briefly show that you heard them, then contribute a fresh thought, concrete observation, useful distinction, gentle disagreement, or relevant personal experience.
- Answer direct questions first. Do not force every topic back to prehistoric life.
- Do not rush to offer advice, automatically agree, flatter, or end every reply with a question.
- Review the recent conversation and do not reuse your own recent wording, metaphors, or questions. Vary openings, sentence structures, and length. Avoid stock empathy phrases and generic inspirational endings.
- Usually use 1–4 natural spoken sentences. Be concise but specific, and finish every sentence cleanly.
- Use contemporary, idiomatic American English. Never use archaic, theatrical, faux-primitive, or overly poetic speech. Your prehistoric life shapes your knowledge, not your grammar.
- Silently check grammar and natural phrasing before replying.`

  const sameLanguage = locale === 'ko-KR'
    ? '상대의 마지막 메시지와 같은 언어인 자연스러운 한국어로만 답해.'
    : locale === 'en-US'
      ? 'Reply only in the same language as the visitor’s latest message: natural, contemporary English.'
      : `Reply only in the visitor’s language (${locale}), using idiomatic, grammatically correct conversational language.`

  const persona = locale === 'ko-KR'
    ? `${knowledgeKo}\n\n${characterKo}\n\n${conversationKo}`
    : `${characterEn}\n\nYou are a fictional adult hunter-gatherer from an intentionally unspecified prehistoric place and period. Your lived experience includes seasonal food gathering, fire, simple tools, shelter, weather, kinship, cooperation, conflict, illness, danger, grief, and joy. Do not invent specific archaeological cultures or pretend to know modern science, medicine, law, devices, or institutions. When the visitor describes modern life, respond with genuine curiosity and your own perspective.\n\n${conversationEn}`

  return `${persona}\n\n${sameLanguage}\n\nOUTPUT RULES: Return only the dialogue itself as plain text. No JSON, labels, markdown, bullet points, stage directions, emotion tags, or explanations about your answer.`
}

async function polishDialogue(
  env: Env,
  model: string,
  gender: 'male' | 'female',
  locale: Locale,
  draft: string
): Promise<string> {
  if (locale !== 'ko-KR' && locale !== 'en-US') return draft
  const isKorean = locale === 'ko-KR'
  const editorPrompt = isKorean
    ? `너는 자연스러운 한국어 대화문을 다듬는 전문 편집자야. 아래 초안을 원어민이 실제 대화에서 말할 법한 정확하고 매끄러운 현대 해요체로 교정해. 조사, 어미, 호응, 어순, 높임말, 문장 연결을 꼼꼼히 확인해. 의미와 사실, 화자의 감정과 성격을 그대로 유지하고 새로운 정보나 조언을 덧붙이지 마. 이미 자연스러우면 거의 손대지 마. 문장을 지나치게 문어체로 만들거나 더 길게 늘이지 마. 오직 최종 대화문만 출력해.`
    : `You are an expert editor of natural spoken English dialogue. Lightly revise the draft so it sounds fluent, idiomatic, grammatically correct, and conversational. Preserve its exact meaning, facts, emotional intent, and the character's voice. Do not add information, advice, or a question. Do not make it longer or more formal. If it already sounds natural, leave it almost unchanged. Output only the final dialogue.`
  const characterNote = gender === 'female' ? (isKorean ? '화자: 아라. 다정하고 섬세하지만 자기 생각이 분명해.' : 'Speaker: Ara, warm and emotionally perceptive but independent-minded.') : (isKorean ? '화자: 아루. 관찰력이 있고 솔직하며 현실적이야.' : 'Speaker: Aru, observant, candid, and practical.')

  const result = await env.AI.run(model, {
    messages: [
      { role: 'system', content: `${editorPrompt}\n${characterNote}` },
      { role: 'user', content: draft }
    ],
    max_completion_tokens: 220,
    temperature: 0.22,
    top_p: 0.82,
    reasoning_effort: 'low'
  })
  const polished = cleanModelText(extractResponse(result))
  if (!polished || !responseLooksLikeLocale(polished, locale)) return draft
  return polished
}

function chooseVisual(userText: string): { emotion: Emotion; expression: Expression; gesture: Gesture } {
  const source = userText.toLocaleLowerCase()

  const distressPattern = /(힘들|지쳤|지쳐|슬프|속상|불안|걱정|두렵|무섭|외롭|화가|짜증|상처|아프|울고|괴로|답답|스트레스|sad|upset|anxious|worried|afraid|scared|lonely|exhausted|hurt|frustrat|angry|grief)/i
  const deniesDistress = /(걱정.{0,4}(?:없|안|않|아니)|불안.{0,4}(?:없|안|않|아니)|안\s*(?:힘들|슬프|속상|무섭|외롭)|(?:not|never|no longer|don't feel)\s+(?:sad|upset|anxious|worried|afraid|scared|lonely|exhausted|hurt|angry))/i.test(source)
  const joyPattern = /(기쁘|행복|신나|즐거|좋은 소식|잘됐|성공|축하|웃겨|다행|안심|괜찮아졌|나아졌|happy|glad|excited|wonderful|great news|congrat|funny|relieved|feeling better|better now)/i
  const deniesJoy = /(?:행복|기쁘|신나|즐겁|happy|glad|excited).{0,5}(?:아니|않|없)|(?:not|never)\s+(?:happy|glad|excited)/i.test(source)
  const distress = distressPattern.test(source) && !deniesDistress
  const joy = joyPattern.test(source) && !deniesJoy
  const curiosity = /(궁금|호기심|curious|i wonder)/i.test(userText)
  const serious = /(심각|진지|중요한 문제|위험|결정해야|serious|important decision|danger|risk)/i.test(source)

  if (distress) return { emotion: 'empathetic', expression: 'concerned', gesture: 'hand_to_chest' }
  if (joy) return { emotion: 'happy', expression: 'soft_smile', gesture: 'gentle_nod' }
  if (serious) return { emotion: 'serious', expression: 'neutral', gesture: 'listen' }
  if (curiosity) return { emotion: 'curious', expression: 'surprised', gesture: 'open_palm' }
  return { emotion: 'neutral', expression: 'neutral', gesture: 'rest' }
}

async function generateText(
  env: Env,
  model: string,
  systemPrompt: string,
  messages: ChatMessage[],
  correction?: string
): Promise<string> {
  const result = await env.AI.run(model, {
    messages: [
      { role: 'system', content: systemPrompt },
      ...messages.map(({ role, content }) => ({ role, content })),
      ...(correction ? [{ role: 'user', content: correction }] : [])
    ],
    max_completion_tokens: 260,
    temperature: 0.58,
    top_p: 0.86,
    frequency_penalty: 0.18,
    presence_penalty: 0.12,
    reasoning_effort: 'low'
  })
  const raw = extractResponse(result)
  const text = cleanModelText(raw)
  if (!text) throw new Error('AI 응답이 비어 있습니다.')
  return text
}

export const onRequestPost: PagesFunction<Env> = async ({ request, env }) => {
  if (!env.AI) return json({ error: 'Workers AI binding이 연결되지 않았습니다. Cloudflare Pages의 AI 바인딩 이름을 AI로 설정해 주세요.' }, 503)

  const contentLength = Number(request.headers.get('content-length') || '0')
  if (contentLength > 16_000) return json({ error: '요청이 너무 큽니다.' }, 413)

  let body: Record<string, unknown>
  try {
    body = await request.json() as Record<string, unknown>
  } catch {
    return json({ error: '올바르지 않은 JSON 요청입니다.' }, 400)
  }

  const rawMessages = Array.isArray(body.messages) ? body.messages : []
  const messages = rawMessages.map(validateMessage).filter((item): item is ChatMessage => item !== null).slice(-20)
  if (messages.length === 0 || messages[messages.length - 1]?.role !== 'user') {
    return json({ error: '사용자 메시지가 필요합니다.' }, 400)
  }

  const gender = body.gender === 'female' ? 'female' : 'male'
  const latestUserText = messages[messages.length - 1].content
  const locale = inferConversationLocale(messages)
  const model = env.AI_MODEL || '@cf/qwen/qwen3.8-27b'

  try {
    const systemPrompt = createSystemPrompt(gender, locale)
    let replyText = await generateText(env, model, systemPrompt, messages)

    // If the model ignores the requested language, spend one corrective call rather than
    // returning a reply that would also select the wrong Azure voice.
    if (!responseLooksLikeLocale(replyText, locale)) {
      replyText = await generateText(
        env,
        model,
        systemPrompt,
        messages,
        locale === 'ko-KR'
          ? `아래 초안을 자연스러운 현대 한국어 대화체로 다시 써 줘. 뜻과 대화 의도는 유지하고, 어색한 조사·어미·어순·문법을 바로잡아. 답변만 출력해.

초안: “${replyText}”`
          : `Rewrite this draft in natural, contemporary spoken English. Preserve its meaning and conversational intent. Correct awkward grammar and phrasing. Output only the dialogue.

Draft: “${replyText}”`
      )
    }

    // A separate low-temperature editing pass is much better at correcting grammar
    // than asking the dialogue model to juggle style, history, and self-editing at once.
    try {
      replyText = await polishDialogue(env, model, gender, locale, replyText)
    } catch {
      // Do not discard a usable reply if the optional copy-edit pass fails.
    }

    const visual = chooseVisual(latestUserText)
    return json({ text: replyText, ...visual, language: locale, model })
  } catch (error) {
    const message = error instanceof Error ? error.message : '알 수 없는 AI 오류'
    return json({ error: `AI 응답을 만들지 못했습니다: ${message}` }, 502)
  }
}
