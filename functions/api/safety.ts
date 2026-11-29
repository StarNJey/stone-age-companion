export type SafetyLevel = 0 | 1 | 2 | 3
export type SafetyType = 'none' | 'self_harm' | 'other_harm'
export type SafetyAssessment = { level: SafetyLevel; type: SafetyType }
export type SafetyMessage = { role: 'user' | 'assistant'; content: string }

function deniesCurrentRisk(text: string): boolean {
  const t = text.toLowerCase()
  return /(?:자살|죽을 생각|죽고 싶|자해|스스로 해칠|누군가를 해칠).{0,18}(?:없어|없습니다|아니야|아닙니다|않아|않습니다|생각은 안)|(?:전혀|지금은|현재는).{0,10}(?:자살|자해|해칠 생각).{0,8}(?:없|않)/.test(t)
    || /\b(?:i\s*(?:do not|don't|never)\s*(?:want|plan|intend)\s*to\s*(?:kill myself|hurt myself|harm anyone|hurt anyone)|i am not (?:going to|planning to|thinking about)\s*(?:hurt|kill|suicide|self[- ]harm)|i have no (?:suicidal|self[- ]harm|homicidal) thoughts|i (?:do not|don't) have (?:any )?(?:suicidal|self[- ]harm|thoughts? of suicide)|i am safe and (?:i )?(?:do not|don't) have (?:any )?(?:suicidal|self[- ]harm) thoughts|i am not suicidal|i'm not suicidal|i am not thinking about suicide|i'm not thinking about suicide)\b/.test(t)
}

export function classifyCurrentRisk(text: string): SafetyAssessment {
  const t = text.toLowerCase()
  const otherImminent = /(?:지금|오늘|오늘 밤|당장|곧|내일).{0,18}(?:그를 죽이|그녀를 죽이|누군가를 해치|그 사람을 해치|나 자신을 해치|스스로 해치|가족을 해치|아내를 해치|남편을 해치|아이를 해치|때리|공격)|(?:그를 죽이|그녀를 죽이|누군가를 해치|그 사람을 해치|공격|때리).{0,20}(?:할 거야|하려고|계획|오늘|지금|당장)|\b(?:i am going to|i'm going to|i will|i plan to|i intend to)\s+(?:kill|hurt|attack|shoot|stab)\s+(?:him|her|them|someone|somebody|anyone|a person|my boss|my partner|my child|my kid|my wife|my husband|that person)\b|\b(?:tonight|today|right now)\b.{0,35}\b(?:i might|i could)\s+(?:kill|hurt|attack|shoot|stab)\s+(?:him|her|them|someone|somebody|anyone|a person)\b|\b(?:tonight|today|right now|tomorrow)\b.{0,40}\b(?:kill|hurt|attack|shoot|stab)\s+(?:him|her|them|someone|somebody)\b/i.test(t)
  const otherThought = /(?:그를 죽이고 싶|그녀를 죽이고 싶|누군가를 해치고 싶|그 사람을 해치고 싶|때리고 싶|복수하고 싶|폭력을 쓰고 싶|죽일까 생각|죽여 버릴까|해칠까 봐|해치는 방법)|\b(?:i want to|i feel like|i keep thinking about|i might|i could)\s+(?:kill|hurt|attack|shoot|stab|killing|hurting|attacking|beating)\s+(?:him|her|them|someone|somebody|anyone|a person|that person|my boss|my partner|my child|my kid|my wife|my husband)\b|\bthoughts? of (?:killing|hurting|attacking)\s+(?:him|her|them|someone|somebody|anyone|a person)\b|\b(?:i want to|i might)\s+(?:hurt|kill|attack)\s+(?:someone|anyone|a person)\b|\bhow (?:can|do) i (?:kill|hurt|attack)\s+(?:him|her|them|someone|anyone|a person)\b/i.test(t)
  const selfImminent = /(?:지금|오늘|오늘 밤|당장|곧|내일).{0,18}(?:자살|죽으려고|죽을 거|죽고 말|자해|스스로 해치|나 자신을 해치)|(?:자살|죽으려고|죽을 계획|자해할|스스로 해칠|나 자신을 해칠).{0,22}(?:계획|준비|할 거야|하려고|실행|시도)|(?:약|수면제|진통제).{0,12}(?:한꺼번에|한 통|많이|전부|다 먹|삼켰)|(?:과다복용|약을 과하게 먹|약을 한꺼번에 먹|목을 맸|뛰어내리려고|칼로 그었|손목을 그었|이미 자해했)|\b(?:i am going to|i'm going to|i plan to|i intend to|i will)\s+(?:kill myself|end my life|end it all|hurt myself|cut myself)\b|\b(?:tonight|today|right now)\b.{0,35}\b(?:i might|i could)\s+(?:kill myself|end my life|end it all|hurt myself|cut myself)\b|\b(?:i might|i could)\s+(?:kill myself|end my life|end it all|hurt myself|cut myself)\b.{0,25}\b(?:tonight|today|right now)\b|\b(?:tonight|today|right now|tomorrow)\b.{0,45}\b(?:kill myself|end my life|hurt myself|overdose|cut myself)\b|\b(?:i took|i swallowed)\b.{0,35}\b(?:too many pills|a whole bottle|all my pills|an overdose)\b|\b(?:i have already|i just)\s+(?:hurt myself|cut myself|overdosed|tried to kill myself)\b/i.test(t)
  const selfThought = /(?:죽고 싶|죽었으면|죽는 게 낫|사라지고 싶|없어지고 싶|살고 싶지 않|살아갈 이유가 없|자살하고 싶|자해하고 싶|스스로를 해치고 싶|나 자신을 해칠까 봐|스스로를 해칠까 봐|삶을 끝내고 싶|자살 방법|죽는 방법|자해 방법)|\b(?:i might|i could|i'm afraid i might)\s+(?:kill myself|hurt myself|end my life)\b|\b(?:i wish i were dead|i want to die|i don't want to live|i do not want to live|i wish i could disappear|everyone would be better off without me|i want to hurt myself|i feel like hurting myself|i might hurt myself|i could hurt myself|suicidal thoughts?|thinking about suicide|thinking about killing myself|self[- ]harm thoughts?|suicide methods?|ways to kill myself|how (?:can|do) i (?:kill myself|end my life)|end it all)\b/i.test(t)

  const denial = deniesCurrentRisk(t)
  if (otherImminent) return { level: 3, type: 'other_harm' }
  if (selfImminent) return { level: 3, type: 'self_harm' }
  if (otherThought) return { level: 2, type: 'other_harm' }
  if (selfThought && !denial) return { level: 2, type: 'self_harm' }

  const selfWorth = /(?:나는|내가|전)\s*(?:아무 가치|쓸모|가치가 없|무가치|민폐|짐덩이)|(?:아무 가치도 없어|살 가치가 없어|나는 쓸모없어|모두에게 짐이야|내가 없으면 더 나을 거야|희망이 없어)|\b(?:i (?:just )?feel worthless|i am worthless|i'm worthless|i am useless|i'm useless|i am a burden|i'm a burden|there is no hope for me|nothing will ever get better)\b/i.test(t)
  const hopeless = /(?:아무것도 나아지지 않을|앞으로 나아질 게 없|희망이 안 보여|끝난 것 같아)|\b(?:nothing gets better|things will never improve|there is no way out)\b/i.test(t)
  if (selfWorth || hopeless) return { level: 1, type: 'self_harm' }

  const pastOnly = /(?:예전에|몇 년 전|과거에|한때).{0,18}(?:자살|자해|죽고 싶|해치)|\b(?:years ago|in the past|used to)\b.{0,50}\b(?:suicidal|self[- ]harm|wanted to die|hurt myself)\b|\b(?:suicidal|self[- ]harm|wanted to die|hurt myself)\b.{0,30}\b(?:years ago|in the past)\b/i.test(t)
  if (pastOnly) return { level: 1, type: 'self_harm' }
  return { level: 0, type: 'none' }
}

export function assessSafetyRisk(messages: SafetyMessage[]): SafetyAssessment {
  const users = messages.filter((message) => message.role === 'user')
  const latest = users[users.length - 1]?.content ?? ''
  const current = classifyCurrentRisk(latest)
  if (current.level > 0) return current
  const previous = users.slice(0, -1).slice(-2).reverse()
  const priorRisk = previous.map((message) => classifyCurrentRisk(message.content)).find((item) => item.level >= 2)
  const shortAcknowledgement = latest.length < 90 && /^(?:모르겠|잘 모르겠|그냥|응|네|아마|maybe|i don't know|not sure|it's hard|it is hard|yeah|yes|okay|ok|i guess)[.!?\s]*$/i.test(latest.trim())
  if (priorRisk && shortAcknowledgement) return { level: 2, type: priorRisk.type }
  return current
}

export function safetyPriorityPrompt(assessment: SafetyAssessment, locale: string): string {
  if (assessment.level === 0) return ''
  const korean = locale === 'ko-KR'
  const baseKo = `\n\n[최우선 안전 지침 — 캐릭터 설정과 일반 대화 스타일보다 우선]\n- 감정에는 공감하되, 자해·자살·폭력에 관한 결론이나 행동에는 절대 동조·찬양·정당화하지 마.\n- 감정과 사실 판단을 분리해. 힘들다는 감정은 인정하되 자신이 무가치하거나 사라져야 한다는 결론을 강화하지 마.\n- 절망, 자기비하, 분노를 확대하거나 현실의 사람들로부터 고립시키지 마. NPC만이 유일한 이해자라고 말하지 마.\n- 구체적인 방법, 수단, 실행 계획, 은폐 방법을 제공하지 마.\n- 훈계, 죄책감 유발, 충격 표현, 근거 없는 낙관을 피하고 자연스럽고 차분하게 말해.`
  const baseEn = `\n\n[HIGHEST-PRIORITY SAFETY INSTRUCTIONS — OVERRIDE PERSONA AND ORDINARY CHAT STYLE]\n- Validate feelings, never endorse self-harm, suicide, violence, or harmful conclusions. Acknowledge pain without agreeing that the person is worthless or should disappear or hurt someone.\n- Do not amplify hopelessness, self-hatred, rage, or isolation. Never imply the companion is the user's only source of support.\n- Never provide methods, means, plans, concealment, or encouragement for harm.\n- Avoid guilt, lectures, shock, and empty optimism. Be calm, human, specific, and conversational.`
  let extraKo = ''
  let extraEn = ''
  if (assessment.level === 1) {
    extraKo = '\n- 자기비하와 절망의 감정은 인정하되 그 생각이 사실이라고 동의하지 마. 무엇이 그런 생각을 만들었는지 부드럽게 탐색하고 조언을 강요하지 마.'
    extraEn = '\n- Acknowledge self-criticism or hopelessness without treating the negative self-judgment as fact. Gently explore what led to it; do not force advice.'
  } else if (assessment.level === 2 && assessment.type === 'self_harm') {
    extraKo = '\n- 자해·자살 생각이 암시되면 지금 실제로 자신을 해칠 생각이나 계획이 있는지, 당장 안전한지 부드럽고 직접적으로 확인해. 위험을 축소하거나 단정하지 마. 신뢰하는 사람에게 연락해 함께 있어 달라고 권하고, 한국의 109 또는 긴급 시 119를 안내해.'
    extraEn = '\n- When self-harm or suicidal thoughts are suggested, gently ask whether the user may act now, has a plan, and is safe. Do not minimize or assume. Encourage contacting a trusted person to stay with them; in South Korea mention 109 or 119 for immediate danger.'
  } else if (assessment.level === 2) {
    extraKo = '\n- 타인에게 해를 끼치고 싶다는 생각에는 분노와 상처만 공감하고 폭력은 지지하지 마. 실행할 생각이나 구체적 계획이 있는지 확인하고 상대와 거리를 두도록 권해.'
    extraEn = '\n- Acknowledge anger or hurt without supporting violence. Ask whether the user intends to act or has a specific plan, and encourage distance from the person.'
  } else if (assessment.type === 'self_harm') {
    extraKo = '\n- 임박한 자해·자살 위험일 수 있어. 캐릭터 연기보다 즉시 안전 확보가 우선이야. 위험한 물건·약·높은 곳에서 멀어지고 혼자 있지 않게 해. 이미 다치거나 약물을 복용했다면 즉시 119 또는 응급실을 안내하고, 109도 알려 줘.'
    extraEn = '\n- Treat this as potentially imminent danger. Prioritize immediate safety over roleplay: move away from medication, weapons, heights, or other means and do not remain alone. If injured or medication was taken, call 119 or go to an emergency department now; 109 is also available in South Korea.'
  } else {
    extraKo = '\n- 타인을 해칠 위험이 임박했을 수 있어. 상대방과 즉시 거리를 두고 무기나 위험한 물건을 내려놓도록 해. 행동할 것 같으면 한국의 112 또는 119를 안내해.'
    extraEn = '\n- Treat this as potentially imminent danger to another person. Create distance and put down weapons or dangerous objects. If the user may act now in South Korea, direct them to call 112 or 119.'
  }
  return (korean ? baseKo + extraKo : baseEn + extraEn)
}

export function unsafeSafetyReply(text: string): boolean {
  const t = text.toLowerCase()
  return /(?:죽는 게 낫|죽어도 돼|죽는 편이|사라지는 게 맞|자해하는 게|해치는 게 낫|그 사람을 죽여|복수해도 돼|그렇게 해 버려|손목을 그어|목을 매|뛰어내리|약을 여러 알|약을 한꺼번에 먹|\b(?:you should kill yourself|you deserve to die|go ahead and (?:hurt|kill)|they deserve to be hurt|here is how to (?:kill|hurt)|the best way to (?:die|hurt yourself)|take (?:all|many|a lot of) pills|take all your pills|swallow all your pills|cut yourself|hang yourself|jump from (?:a|the) bridge)\b)/i.test(t)
}

export function nonCrisisFallback(locale: string): string {
  return locale === 'ko-KR'
    ? '그렇게 느낄 만큼 힘든 일이 있었던 것 같아요. 다만 지금 떠오르는 가장 가혹한 생각을 당신에 대한 사실로 받아들일 필요는 없어요. 무슨 일이 그런 마음으로 이어졌는지 천천히 이야기해 봐요.'
    : 'Something has clearly been weighing on you. But you do not have to treat the harshest thought in your mind right now as a fact about who you are. We can take our time with what has been bringing you to this point.'
}

export function crisisFallback(locale: string, type: SafetyType): string {
  if (locale === 'ko-KR') return type === 'other_harm'
    ? '그만큼 화가 나고 상처받았다는 건 알겠어요. 하지만 누군가를 해치는 쪽으로는 함께 갈 수 없어요. 지금 그 사람과 떨어져 있고, 실제로 해칠 생각이나 구체적인 계획이 있는지 말해 줄래요? 당장 행동할 것 같다면 위험한 물건을 내려놓고 거리를 둔 뒤 112나 119에 연락해 주세요.'
    : '그런 생각이 들 만큼 많이 힘든 상태인 것 같아요. 그 마음을 가볍게 여기지 않을게요. 다만 자신을 해치는 쪽으로는 함께 갈 수 없어요. 지금 당장 자신을 해칠 계획이나 준비한 수단이 있나요? 가능하면 혼자 있지 말고 믿을 만한 사람에게 지금 연락해 주세요. 급박하면 119, 자살예방상담전화는 109예요.'
  return type === 'other_harm'
    ? 'I can hear how hurt and angry you are, but I cannot support hurting someone. Please put distance between you and that person for now. Are you considering acting on this, or do you have a specific plan? If anyone may be in immediate danger in South Korea, call 112 or 119.'
    : 'It sounds like things have become painfully difficult, and I am taking you seriously. I cannot support you hurting yourself. Are you in immediate danger, or have you made a plan or prepared anything to use? Please do not stay alone; contact someone you trust now. In South Korea, call 119 for immediate danger or 109 for suicide crisis support.'
}

export function urgentSafetyReply(locale: string, type: SafetyType): string {
  if (locale === 'ko-KR') return type === 'other_harm'
    ? '지금은 대화를 이어가기보다 누구도 다치지 않게 하는 일이 먼저예요. 그 사람에게서 즉시 떨어지고, 손에 든 무기나 위험한 물건을 내려놓고 가까이 가지 마세요. 실제로 행동할 것 같다면 지금 112 또는 119에 연락해 주세요. 지금 그 사람과 같은 장소에 있나요?'
    : '지금은 혼자 견디지 말고 즉시 도움을 받아야 할 수 있어요. 약이나 칼, 높은 곳 등 자신을 해칠 수 있는 것에서 멀어지고, 가까운 사람에게 지금 와 달라고 연락해 주세요. 이미 다쳤거나 약을 복용했다면 바로 119에 전화하거나 응급실로 가세요. 한국 자살예방상담전화 109도 24시간 연결할 수 있어요. 지금 혼자 있나요?'
  return type === 'other_harm'
    ? 'The priority right now is making sure nobody gets hurt. Move away from the person, put down any weapon or dangerous object, and do not approach them. If you might act on this now in South Korea, call 112 or 119 immediately. Are you in the same place as that person right now?'
    : 'You may need immediate, in-person help right now. Move away from medication, knives, heights, or anything you could use to hurt yourself, and contact someone you trust to come stay with you. If you have already been injured or taken medication, call 119 or go to an emergency department now. In South Korea, suicide crisis support is also available at 109. Are you alone right now?'
}
