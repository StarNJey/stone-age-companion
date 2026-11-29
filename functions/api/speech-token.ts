interface Env {
  AZURE_SPEECH_KEY?: string
  AZURE_SPEECH_REGION?: string
}

type PagesFunction<E> = (context: { request: Request; env: E }) => Response | Promise<Response>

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

export const onRequestGet: PagesFunction<Env> = async ({ request, env }) => {
  const origin = request.headers.get('origin')
  const requestUrl = new URL(request.url)
  if (origin) {
    try {
      if (new URL(origin).host !== requestUrl.host) return json({ error: '허용되지 않은 요청입니다.' }, 403)
    } catch {
      return json({ error: '올바르지 않은 Origin입니다.' }, 400)
    }
  }

  const key = env.AZURE_SPEECH_KEY
  const region = env.AZURE_SPEECH_REGION || 'koreacentral'
  if (!key) return json({ error: 'Azure Speech 키가 설정되지 않았습니다. 배포 환경에 AZURE_SPEECH_KEY를 등록해 주세요.' }, 503)

  try {
    const response = await fetch(`https://${region}.api.cognitive.microsoft.com/sts/v1.0/issueToken`, {
      method: 'POST',
      headers: { 'Ocp-Apim-Subscription-Key': key }
    })
    if (!response.ok) {
      return json({ error: `Azure Speech 인증 실패 (${response.status})` }, 502)
    }
    const token = await response.text()
    return json({ token, region })
  } catch {
    return json({ error: 'Azure Speech 인증 서버에 연결하지 못했습니다.' }, 502)
  }
}
