interface Env {
  AZURE_SPEECH_KEY?: string
  AZURE_SPEECH_REGION?: string
}

type PagesFunction<E> = (context: { request: Request; env: E }) => Response | Promise<Response>
type Locale = 'ko-KR' | 'en-US' | 'ja-JP' | 'zh-CN' | 'de-DE' | 'fr-FR' | 'es-ES' | 'pt-BR' | 'it-IT' | 'ru-RU' | 'ar-SA'
type Gender = 'male' | 'female'

const voices: Record<Locale, Record<Gender, string>> = {
  'ko-KR': { male: 'ko-KR-HyunsuNeural', female: 'ko-KR-JiMinNeural' },
  'en-US': { male: 'en-US-AndrewNeural', female: 'en-US-JennyNeural' },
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

function json(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', 'x-content-type-options': 'nosniff' }
  })
}

function escapeXml(value: string): string {
  return value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;').replace(/'/g, '&apos;')
}

export const onRequestPost: PagesFunction<Env> = async ({ request, env }) => {
  const origin = request.headers.get('origin')
  if (origin) {
    try {
      if (new URL(origin).host !== new URL(request.url).host) return json({ error: '허용되지 않은 요청입니다.' }, 403)
    } catch {
      return json({ error: '올바르지 않은 Origin입니다.' }, 400)
    }
  }

  const contentLength = Number(request.headers.get('content-length') || '0')
  if (contentLength > 12_000) return json({ error: '음성 요청이 너무 큽니다.' }, 413)

  let body: Record<string, unknown>
  try { body = await request.json() as Record<string, unknown> }
  catch { return json({ error: '올바르지 않은 음성 요청입니다.' }, 400) }

  const text = typeof body.text === 'string' ? body.text.trim().slice(0, 2400) : ''
  if (!text) return json({ error: '읽을 문장이 없습니다.' }, 400)
  const locale = typeof body.locale === 'string' && body.locale in voices ? body.locale as Locale : 'ko-KR'
  const gender: Gender = body.gender === 'female' ? 'female' : 'male'
  const voice = voices[locale][gender]
  const key = env.AZURE_SPEECH_KEY
  const region = (env.AZURE_SPEECH_REGION || 'koreacentral').trim().toLowerCase()
  if (!key) return json({ error: 'Azure Speech 키가 설정되지 않았습니다. AZURE_SPEECH_KEY Secret을 확인해 주세요.' }, 503)
  if (!/^[a-z0-9-]+$/.test(region)) return json({ error: 'Azure Speech 리전 설정이 올바르지 않습니다.' }, 500)

  const ssmlText = escapeXml(text)
    .replace(/([.!?。！？])(?=\s|$)/g, '$1<break time="170ms"/>')
    .replace(/([,，、])(?=\s|[^\s])/g, '$1<break time="85ms"/>')
  const ssml = `<speak version="1.0" xmlns="http://www.w3.org/2001/10/synthesis" xml:lang="${locale}"><voice name="${voice}"><prosody rate="-3%">${ssmlText}</prosody></voice></speak>`

  try {
    const azureResponse = await fetch(`https://${region}.tts.speech.microsoft.com/cognitiveservices/v1`, {
      method: 'POST',
      headers: {
        'Ocp-Apim-Subscription-Key': key,
        'Content-Type': 'application/ssml+xml',
        'X-Microsoft-OutputFormat': 'audio-24khz-48kbitrate-mono-mp3',
        'User-Agent': 'stone-age-companion/0.1.0'
      },
      body: ssml
    })
    if (!azureResponse.ok) {
      const detail = (await azureResponse.text().catch(() => '')).slice(0, 300)
      return json({ error: `Azure 음성 합성 실패 (${azureResponse.status})${detail ? `: ${detail}` : ''}` }, 502)
    }
    return new Response(azureResponse.body, {
      status: 200,
      headers: {
        'content-type': 'audio/mpeg',
        'cache-control': 'no-store',
        'x-content-type-options': 'nosniff'
      }
    })
  } catch {
    return json({ error: 'Azure Speech 서버에 연결하지 못했습니다.' }, 502)
  }
}
