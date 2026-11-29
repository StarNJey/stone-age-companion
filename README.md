# 먼 옛날의 친구 · Stone Age Companion

선사시대의 가상 인물과 **자유롭게 대화하는 2D 시네마틱 대화형 PWA**입니다. 3D 모델 대신 표정·상황별 2D 캐릭터 이미지를 전환합니다. 사용자가 직접 대화 주제를 정하며, 미리 정해진 질문이나 다음 답변 선택지를 표시하지 않습니다.

## 현재 구현 범위

- 반응형 PWA 화면과 남성 아루 / 여성 아라 전환
- 2D 캐릭터 초상화: AI가 반환한 감정·표정·제스처에 따라 사전 정의된 이미지 파일을 선택
- 음성 재생 중 입을 벌린 이미지와 기본 이미지를 번갈아 표시하는 간단한 2D 발화 애니메이션
- 감정에 따라 상황별 배경 이미지 선택(해당 배경 이미지가 아직 없으면 캐릭터 이미지의 흐림 배경으로 자동 대체)
- Cloudflare Workers AI 대화 API (기본 모델: Llama 3.1 8B Instruct Fast)
- Workers AI 연결 실패 시 화면 시험용 데모 응답
- Azure Speech 음성 합성 및 남녀 음성 선택(키 미설정 또는 서비스 연결 실패 시 브라우저 기본 음성으로 대체)
- 브라우저 음성 인식을 이용한 한국어 마이크 입력(지원 브라우저에서만 사용 가능)
- 빠른 질문, 추천 질문, 답변 선택 버튼은 없음. 채팅 입력란에서 자유롭게 대화

## 그래픽 자산 상태

앱의 기본 캐릭터는 사용자가 마음에 들어 한 **기존 모닥불 앞 남녀 커플 이미지**에서 잘라낸 상반신 레퍼런스를 그대로 사용합니다. 새 얼굴이나 다른 캐릭터 이미지를 기본값으로 대체하지 않습니다.

- 아루 기본 이미지: `public/characters/aru/expressions/neutral.webp`
- 아라 기본 이미지: `public/characters/ara/expressions/neutral.webp`
- 원본 커플 이미지 및 개별 크롭: `design/references/`

아루는 9종, 아라는 8종의 표정 에셋을 사용합니다. 아라의 표정은 기존 남녀 감정표현 합본에서 분리한 이미지입니다. 새 이미지가 추가되더라도 원본 이미지의 얼굴·헤어스타일·의상과 일치하는지 확인한 뒤 연결합니다.

여성 캐릭터는 목·어깨·가슴을 가리는 높은 목선의 튜닉과 모피 숄을 착용합니다. 노출이나 성적 강조가 있는 의상·포즈로 교체하지 않습니다.

### 상황별 배경

`public/scenes/`에 상황별 배경 이미지를 추가할 수 있습니다. 현재 별도의 배경 에셋이 없으면 캐릭터 이미지 자체의 캠프 배경을 흐리게 사용합니다.

## 로컬 실행

요구사항: Node.js 20.19+ 또는 22.12+, npm.

```bash
npm install
npm run dev
```

Vite가 표시하는 로컬 주소를 엽니다. `npm run dev`는 화면 개발용이므로 Cloudflare Pages Functions가 실행되지 않습니다. 이때는 데모 답변이 표시되고, 실제 AI 연결 실패 사유가 화면에 나타납니다. 이미지 파일 상태는 `npm run check:assets`로 확인할 수 있습니다. Cloudflare Pages Functions와 Workers AI를 함께 시험하려면 아래 Preview 명령을 사용합니다.

```bash
npx wrangler login
npm run preview:cf
```

`preview:cf`는 앱을 빌드한 다음 Pages Functions를 로컬로 실행하면서 Workers AI 바인딩을 사용합니다. 실제 계정의 AI 사용량이 발생할 수 있습니다. Azure Speech도 로컬에서 시험하려면 `.dev.vars.example`을 `.dev.vars`로 복사해 실제 Azure Speech 키를 입력해야 합니다. 키가 없더라도 NPC의 음성 읽기는 브라우저 기본 음성으로 대체됩니다.

## Cloudflare Pages 배포

1. 이 프로젝트를 GitHub Private Repository에 푸시합니다.
2. Cloudflare Dashboard → Workers & Pages → Create application → Pages → Connect to Git에서 해당 저장소를 선택합니다.
3. Framework preset은 Vite, Build command는 `npm run build`, Build output directory는 `dist`로 지정합니다.
4. `wrangler.toml`의 Workers AI binding 이름이 `AI`인지 확인합니다.
5. Cloudflare Pages Functions 설정에 Workers AI 바인딩이 적용되었는지 확인하고 배포합니다.

CLI 배포:

```bash
npx wrangler login
npm run deploy
```

## 환경 설정

`wrangler.toml`의 기본 모델은 다음과 같습니다.

```toml
[ai]
binding = "AI"

[vars]
AI_MODEL = "@cf/meta/llama-3.1-8b-instruct-fast"
AZURE_SPEECH_REGION = "koreacentral"
```

8B 모델은 JSON Mode를 강제하지 않습니다. 시스템 프롬프트로 JSON 응답을 요청하고 서버에서 형식을 파싱·검증합니다. JSON이 아닌 출력이면 텍스트 답변과 안전한 표정 기본값을 사용합니다.

Azure Speech 키는 저장소에 넣지 않습니다. Cloudflare Pages Secret으로 등록합니다.

```bash
npx wrangler pages secret put AZURE_SPEECH_KEY --project-name stone-age-companion
```

지역이 다르면 `AZURE_SPEECH_REGION`을 실제 Azure Speech 리소스 리전에 맞춥니다. 로컬 Pages Functions 실행에서는 `.dev.vars.example`을 `.dev.vars`로 복사해 키를 입력하고, `.dev.vars`를 Git에 커밋하지 않습니다. Azure 키가 없거나 Azure 연결에 실패하면 브라우저의 `speechSynthesis` 음성으로 읽습니다. 이 음성은 기기·운영체제에 설치된 목소리를 사용하므로 Azure Neural 음성과 품질·성별 선택 결과가 다를 수 있습니다.

## 구조

- `src/App.tsx`: 대화 화면, 자유 입력, 남녀 전환, 음성 설정
- `src/components/CharacterStage.tsx`: 두 캐릭터의 2D 표정 이미지·상황 배경 전환 및 발화 이미지 토글
- `src/lib/chat.ts`: `/api/chat` 호출 및 개발용 fallback
- `src/lib/speech.ts`: Azure Speech 음성 합성 및 브라우저 기본 음성 대체
- `src/lib/voice-input.ts`: 브라우저 음성 인식 기반 한국어 마이크 입력
- `functions/api/chat.ts`: 입력 검증, Workers AI 호출, 캐릭터 감정·표정 반환
- `functions/api/speech-token.ts`: 브라우저용 단기 Azure Speech 토큰 발급
- `public/characters/`: 캐릭터별 2D 표정 이미지
- `public/scenes/`: 감정과 상황에 따른 배경 이미지

AI 응답은 `emotion`, `expression`, `gesture`라는 제한된 값으로 캐릭터 연출을 선택합니다. 모델이 임의 URL이나 코드를 생성해서 이미지/애니메이션을 실행하지 않습니다.

## 빌드·검증 상태

Cloudflare Functions와 독립 음성 모듈의 TypeScript 검사를 수행했습니다. 이 패키지를 만든 실행 환경에서는 npm 의존성 설치가 네트워크 시간 초과로 완료되지 않아 React 프런트엔드 전체 프로덕션 빌드는 다시 실행하지 못했습니다. 내려받은 환경에서 `npm install` 후 `npm run build`로 최종 확인해 주세요.

## 대화 품질과 음성 기능

- 캐릭터 지침은 선사시대 수렵·채집 공동체의 제한된 경험과 지식을 유지하되, 한국어는 현대적인 자연스러운 해요체를 사용하도록 조정했습니다. 옛 사극 말투(“그대”, “하오”, “구려” 등)는 금지합니다.
- 사용자의 말을 그대로 반복하는 데 그치지 않고, 질문에 직접 답하거나 새로운 관찰·의견·구체적인 사례를 더하도록 지시합니다. 매 답변 끝에 질문을 붙이지 않도록 했습니다.
- 현재 모델은 기본값으로 Llama 3.1 8B Instruct Fast입니다. 프롬프트 조정으로 반복을 줄일 수는 있지만, 작은 모델의 추론·표현력에는 한계가 있어 모든 대화에서 사람처럼 자연스럽게 말한다고 보장할 수는 없습니다.
- 입력창의 마이크 버튼은 브라우저 음성 인식으로 한국어 문장을 입력합니다. 지원 여부와 인식 품질은 브라우저·기기·마이크 권한에 따라 달라질 수 있습니다.
- 답변 옆 “듣기” 버튼은 NPC 답변을 읽습니다. 상단 스피커 버튼을 켜면 새 답변을 자동으로 읽습니다. Azure Speech 키가 있으면 Azure 음성을 사용하고, 사용할 수 없으면 기기 기본 음성으로 대체합니다.
- 브라우저 음성 인식은 브라우저가 제공하는 음성 인식 서비스로 음성을 전송할 수 있습니다. 사용 전에 개인정보 안내를 확인하세요.

## 화면 연출과 한계

- 캐릭터 표정 전환은 개별 2D 이미지 사이를 바꾸는 방식입니다. 3D 얼굴 리깅이나 픽셀 단위의 실시간 얼굴 변형은 사용하지 않습니다.
- 현재 2D 발화 연출은 입을 연 이미지와 기본 이미지를 약 260ms 간격으로 교체합니다. 음소 단위의 정밀 립싱크가 아닙니다.
- 아루와 아라의 표정 이미지 세트를 포함합니다. 일부 감정이 매핑되는 이미지는 캐릭터별 에셋 상황에 따라 대체 이미지가 사용될 수 있습니다.
- 새 에셋이 없더라도 앱은 기본 이미지와 CSS 배경으로 표시됩니다.

## 개인정보·안전

- AI 연결 시 사용자가 입력한 대화는 답변 생성을 위해 Cloudflare Workers AI로 전송됩니다.
- 기본 버전은 대화 내용을 서버 DB에 저장하지 않습니다. 브라우저 메모리에만 존재하며 새로고침하면 초기화됩니다.
- 로그인, 사용자별 저장, 정교한 rate limit은 아직 없습니다. 공개 배포 전 Cloudflare Turnstile, rate limiting, Cloudflare Access 또는 인증을 검토하세요.
- 민감한 개인정보, 비밀번호, 사건 당사자 식별정보 등을 입력하지 않도록 안내하세요.

## 2D 캐릭터 표정 에셋

- 아루: `public/characters/aru/expressions/`의 9개 표정 이미지
- 아라: `public/characters/ara/expressions/`의 8개 표정 이미지(기존 남녀 감정표현 합본에서 분리)
- AI가 반환한 `emotion`, `expression`, `gesture` 값은 `src/components/CharacterStage.tsx`에서 캐릭터 표정 파일로 매핑됩니다.
- Azure TTS 재생 중 두 캐릭터 모두 `speaking-open.webp`와 현재 감정 이미지를 번갈아 표시합니다. 이것은 이미지 프레임 전환 방식이며 음소별 정밀 립싱크는 아닙니다.
- 에셋 파일 검사는 `npm run check:assets`로 실행합니다. 현재 필수 표정 파일은 아루 9개, 아라 8개입니다.
