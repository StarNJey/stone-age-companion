# 먼 옛날의 친구 · Stone Age Companion

선사시대의 가상 인물과 **자유롭게 대화하는 2D 시네마틱 대화형 PWA**입니다. 3D 모델 대신 표정·상황별 2D 캐릭터 이미지를 전환합니다. 사용자가 직접 대화 주제를 정하며, 미리 정해진 질문이나 다음 답변 선택지를 표시하지 않습니다.

## 현재 구현 범위

- 반응형 PWA 화면과 남성 아루 / 여성 아라 전환
- 캐릭터별 최근 최대 500개 메시지를 브라우저 localStorage에 저장하고 재접속 시 복원(서버 DB 저장·기기 간 동기화 없음)
- 장기 기억: 공통 기본 기억, 캐릭터별 과거 에피소드, 사용자가 직접 저장한 특별 기억을 브라우저에 별도 저장하고 관리 화면에서 수정·삭제
- 2D 캐릭터 초상화: 서버가 사용자 메시지에서 뚜렷한 감정 신호를 감지할 때만 사전 정의된 정지 이미지로 변경
- 음성 재생 중에도 해당 감정의 정지 이미지를 계속 표시(입 모양 애니메이션 없음)
- 배경 장면은 고정하고, 대화 중에는 표정 신호가 분명한 경우에만 캐릭터 정지 초상화를 변경(대기 중 임시 표정 전환 없음)
- Cloudflare Workers AI 대화 API (기본 모델: Qwen 3.8 27B; 대화문만 생성하고 감정 상태는 서버에서 별도 판정)
- 토큰 절약형 문맥: 최근 8개 메시지 + 브라우저에서 검색한 공통·특별 기억과 관련 에피소드 최대 3개만 전송
- 오래된 대화 중 민감하지 않은 구간은 20개 메시지 이상 쌓이면 최대 24개씩 요약하고, 요약 결과는 브라우저에만 저장
- Workers AI 연결 실패 시 화면 시험용 데모 응답
- Azure Speech REST 음성 합성: 서버에서 MP3를 생성하고 Web Audio로 재생해 iOS Safari의 스피커 출력 제약을 회피하도록 구성. 실제 답변 언어에 따라 음성 선택
- Azure Speech 마이크 입력: 한국어·영어 자동 언어 식별 및 전사(실패 시 브라우저 음성 인식으로 대체)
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

`preview:cf`는 앱을 빌드한 다음 Pages Functions를 로컬로 실행하면서 Workers AI 바인딩을 사용합니다. 실제 계정의 AI 사용량이 발생할 수 있습니다. Azure 음성 기능을 로컬에서 시험하려면 `.dev.vars.example`을 `.dev.vars`로 복사하고 실제 Azure Speech 키를 입력해야 합니다. Azure 연결에 실패하면 NPC 음성은 브라우저 기본 음성으로 대체됩니다.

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

`wrangler.toml`의 기본 모델은 Qwen 3.8 27B입니다. Cloudflare 대시보드의 Pages 환경 변수에 `AI_MODEL`을 별도로 등록했다면 아래 모델 ID로 변경하거나 기존 재정의 변수를 삭제하세요.

```toml
[ai]
binding = "AI"

[vars]
AI_MODEL = "@cf/qwen/qwen3.8-27b"
AZURE_SPEECH_REGION = "koreacentral"
```

Cloudflare Pages 환경 변수에 `AI_MODEL`을 별도로 등록해 두었다면 `@cf/qwen/qwen3.8-27b`인지 확인하세요. Qwen 3.8은 기본적으로 thinking 출력을 생성하므로 함수에서 `enable_thinking=false`를 설정합니다. 응답 형식도 Workers AI 기본 응답과 OpenAI 호환 `choices` 응답을 모두 처리합니다.

모델에는 감정·언어를 포함한 JSON을 만들도록 요구하지 않습니다. 모델은 자연스러운 대화문만 생성하고, 서버는 최근 대화 맥락과 사용자의 언어를 감지해 응답 언어를 정합니다. Qwen 3.8은 기본 thinking 모드가 대화 UI에 맞지 않아 `chat_template_kwargs.enable_thinking=false`로 최종 답변만 받습니다. 감정 표현은 대화 생성과 분리해 서버가 별도로 선택합니다.

Azure Speech 키는 저장소나 브라우저에 넣지 않습니다. Cloudflare Pages Secret으로 등록합니다. TTS 호출은 `/api/speech`에서 처리하므로 키가 클라이언트에 노출되지 않습니다.

```bash
npx wrangler pages secret put AZURE_SPEECH_KEY --project-name stone-age-companion
```

지역이 다르면 `AZURE_SPEECH_REGION`을 실제 Azure Speech 리소스 리전에 맞춥니다. 로컬 Pages Functions 실행에서는 `.dev.vars.example`을 `.dev.vars`로 복사해 키를 입력하고, `.dev.vars`를 Git에 커밋하지 않습니다. Azure 키가 없거나 Azure 연결에 실패하면 브라우저의 `speechSynthesis` 음성으로 읽습니다. 이 음성은 기기·운영체제에 설치된 목소리를 사용하므로 Azure Neural 음성과 품질·성별 선택 결과가 다를 수 있습니다. iPhone Safari에서는 화면 상단 스피커 버튼을 직접 눌러 오디오를 활성화한 뒤 자동 읽기를 사용하세요.

## 구조

- `src/App.tsx`: 대화 화면, 자유 입력, 남녀 전환, 음성 설정
- `src/components/CharacterStage.tsx`: 두 캐릭터의 2D 정지 표정 이미지 선택(배경 고정, 입력 대기 중 이미지 교체 없음)
- `src/lib/chat.ts`: 최근 대화 8개와 브라우저가 검색한 기억만 `/api/chat`에 전달, 개발용 fallback
- `src/lib/memory-store.ts`: 브라우저 전용 장기 기억 저장·검색·수정·삭제 및 요약 위치 관리
- `src/lib/speech.ts`: Azure MP3를 Web Audio로 재생, iOS 오디오 활성화 및 브라우저 기본 음성 대체
- `src/lib/voice-input.ts`: Azure Speech의 한국어·영어 자동 언어 식별 및 마이크 전사, 실패 시 브라우저 인식 대체
- `functions/api/chat.ts`: 입력 검증, 최근 대화 문맥 기반 언어 판단, 검색된 장기 기억 포함, Workers AI 대화 생성, 안전 지침 우선 적용, 감정 신호 분리 판정
- `functions/api/memory.ts`: 오래된 대화 최대 24개 메시지의 민감도 검사 및 장기 기억 요약. 요약 결과를 서버에 저장하지 않고 호출 응답으로만 반환
- `functions/api/speech-token.ts`: Azure 마이크 음성 인식용 단기 토큰 발급
- `functions/api/speech.ts`: Azure TTS 음성을 서버에서 생성해 MP3로 전달
- `functions/api/safety.ts`: 한국어·영어 위험 신호를 분류하고 우선 안전 지침과 위기 안내문 제공
- `public/characters/`: 캐릭터별 2D 표정 이미지
- `public/scenes/`: 감정과 상황에 따른 배경 이미지

캐릭터 연출 상태는 서버가 사용자 메시지에서 감정 신호가 뚜렷할 때만 제한된 값으로 선택합니다. 중립적인 대화에서는 직전 표정을 유지합니다. 모델은 이미지 경로·애니메이션 코드·JSON 메타데이터를 생성하지 않습니다.

## 빌드·검증 상태

Cloudflare Functions(채팅·위기 분류·음성 API)와 독립 음성 모듈의 TypeScript 검사를 수행했습니다. 이 패키지를 만든 실행 환경에서는 npm 의존성 설치가 네트워크 시간 초과로 완료되지 않아 React 프런트엔드 전체 프로덕션 빌드는 다시 실행하지 못했습니다. 내려받은 환경에서 `npm install` 후 `npm run build`로 최종 확인해 주세요.

## 대화 품질과 음성 기능

- 캐릭터 지침은 선사시대 수렵·채집 공동체의 제한된 경험과 지식을 유지하되, 한국어는 현대적인 자연스러운 해요체를 사용하도록 조정했습니다. 옛 사극 말투(“그대”, “하오”, “구려” 등)는 금지합니다.
- 사용자의 말을 그대로 반복하는 데 그치지 않고, 질문에 직접 답하거나 새로운 관찰·의견·구체적인 사례를 더하도록 지시합니다. 매 답변 끝에 질문을 붙이지 않도록 했습니다.
- 기본 모델은 Cloudflare Workers AI의 `@cf/qwen/qwen3.8-27b`입니다. 한국어 또는 영어로 대화문만 생성하도록 하고, 문법과 구어체 품질 지침을 명시했습니다. 문법과 구어체 지침은 단일 생성 호출에 포함합니다. 무료 사용량을 아끼기 위해 별도 문장 교정 호출을 하지 않습니다. 모델 출력의 자연스러움이 매번 보장되는 것은 아닙니다.
- 입력창의 마이크 버튼은 Azure Speech에서 한국어·영어를 자동 판별해 문장으로 입력합니다. 이 과정에서 음성이 Azure Speech로 전송됩니다. Azure가 실패하면 브라우저 인식으로 대체하며, 대체 언어는 현재 대화 내용 또는 브라우저 언어를 기준으로 선택합니다.
- 답변 옆 “듣기” 버튼은 NPC 답변을 읽습니다. 상단 스피커 버튼을 켜면 새 답변을 자동으로 읽습니다. 실제 답변의 문자 언어를 먼저 판별해 한국어면 아루 `ko-KR-HyunsuNeural` / 아라 `ko-KR-JiMinNeural`, 영어면 아루 `en-US-AndrewNeural` / 아라 `en-US-JennyNeural`을 선택합니다. 언어 태그와 실제 문장이 다르면 실제 문자를 우선합니다. Azure 연결에 실패하면 기기 기본 음성으로 대체하고 사용 엔진과 실패 사유를 표시합니다.
- Azure 음성 인식은 한국어·영어 자동 식별을 위해 음성을 Microsoft Azure Speech로 전송합니다. 사용 전에 개인정보 안내를 확인하세요.

## 화면 연출과 한계

- 캐릭터 표정 전환은 개별 2D 이미지 사이를 바꾸는 방식입니다. 3D 얼굴 리깅이나 픽셀 단위의 실시간 얼굴 변형은 사용하지 않습니다. 사용자가 메시지를 보내고 AI가 답변을 만드는 동안 이전 이미지를 유지합니다.
- 2D 캐릭터는 대화 상대의 감정에 맞는 정지 이미지를 유지합니다. 음성 재생 중 입 모양 이미지를 교체하지 않습니다.
- 아루와 아라의 표정 이미지 세트를 포함합니다. 일부 감정이 매핑되는 이미지는 캐릭터별 에셋 상황에 따라 대체 이미지가 사용될 수 있습니다.
- 새 에셋이 없더라도 앱은 기본 이미지와 CSS 배경으로 표시됩니다.

## 개인정보·안전

### 브라우저 대화 저장

- 캐릭터별 최근 최대 500개 메시지를 브라우저 `localStorage`에 저장하고, 다시 접속하면 마지막으로 선택한 캐릭터와 해당 대화 전체를 복원합니다.
- 아루와 아라의 대화는 별도로 저장됩니다. 캐릭터를 전환하면 해당 캐릭터와 나눴던 이전 대화가 다시 표시됩니다.
- 상단 초기화 버튼은 현재 선택한 캐릭터의 대화만 초기화합니다. 개인정보 안내의 '이 브라우저의 대화와 기억 모두 삭제' 기능은 양쪽 캐릭터의 로컬 대화와 장기 기억을 함께 삭제합니다.
- 로컬 저장 데이터는 해당 브라우저 프로필·기기에만 존재하며 다른 기기와 동기화되지 않습니다. 사이트 데이터 삭제나 시크릿 모드 사용 시 사라질 수 있습니다. `localStorage`는 별도 암호화되지 않으며, 같은 브라우저 프로필에 접근할 수 있는 사람은 기록을 볼 수 있으므로 개인 기기에서 사용하고 민감한 개인정보는 입력하지 마세요.

### 외부 서비스 전송 및 개발자 접근

- 앱은 대화 본문을 개발자 운영 데이터베이스나 애플리케이션 로그에 저장하지 않으며, 개발자가 과거 대화 이력을 관리 화면에서 조회하는 기능도 없습니다.
- 답변 생성 시 최근 대화 최대 8개 메시지와 브라우저에서 검색된 기본·특별 기억, 관련성 높은 과거 에피소드 일부가 Cloudflare Pages Function을 거쳐 Workers AI로 전송됩니다.
- 오래된 대화 메시지가 20개 이상 쌓이면, 요약을 위해 그중 최대 24개 메시지를 별도의 Workers AI 요청으로 전송할 수 있습니다. 이 요약 결과는 브라우저에 저장되고 서버 데이터베이스에는 보관하지 않습니다. 이후에는 현재 주제와 관련 있는 요약만 선택해 답변 생성 요청에 포함합니다.
- 따라서 '대화 및 기억 저장은 브라우저에만 한다'는 뜻이지, AI 처리 과정에서도 대화 내용이나 선택된 기억이 전혀 전송되지 않는다는 뜻은 아닙니다.
- Azure 음성 합성을 사용할 때는 읽어 줄 NPC 답변 텍스트만 Microsoft Azure Speech TTS로 전송됩니다. 마이크 입력을 사용하면 음성 데이터가 Azure Speech STT로 전송되어 텍스트로 변환됩니다. Azure 연결 실패로 기기·브라우저 기본 음성 기능으로 대체되면 해당 기능 제공자의 처리 방식이 적용됩니다. 음성 기능을 사용하지 않으면 이 음성 관련 전송은 발생하지 않습니다.
- Cloudflare는 Workers AI의 표준 추론 요청에서 고객 콘텐츠를 서비스 제공에 필요한 동안만 처리하고 추론 후 보관하지 않으며 모델 학습에 사용하지 않는다고 안내합니다. Microsoft는 실시간 사전 구축 음성 합성의 입력 텍스트·출력 오디오와 실시간 음성 인식 오디오를 저장하지 않는다고 안내합니다. 세부 조건과 예외는 제공자 정책을 확인하세요.
  - Cloudflare: https://developers.cloudflare.com/workers-ai/platform/data-usage/
  - Microsoft TTS: https://learn.microsoft.com/en-us/azure/ai-services/speech-service/text-to-speech/data-privacy-security
  - Microsoft STT: https://learn.microsoft.com/en-us/azure/ai-foundry/responsible-ai/speech-service/speech-to-text/data-privacy-security

### 안전 기능

- 일반 대화에서는 기존 단일 AI 호출을 유지합니다. 자해·자살·타해 위험 신호가 감지되면 같은 생성 호출에 안전 지침을 우선 적용하고, 임박한 위험으로 분류되면 모델 생성 대신 즉시 안전 안내를 반환합니다.
- 안전 분류는 한국어·영어의 주요 표현을 검사하는 규칙 기반 보조 기능입니다. 간접적·은유적 표현이나 다른 언어, 문맥에 따라 위험을 놓치거나 오분류할 수 있으므로 완전한 보호 장치로 간주하지 마세요.
- 로그인, 사용자별 서버 저장, 정교한 rate limit은 아직 없습니다. 민감한 개인정보, 비밀번호, 사건 당사자 식별정보 등을 입력하지 않도록 안내하세요.

## 2D 캐릭터 표정 에셋

- 아루: `public/characters/aru/expressions/`의 9개 표정 이미지
- 아라: `public/characters/ara/expressions/`의 8개 표정 이미지(기존 남녀 감정표현 합본에서 분리)
- 서버가 선택한 `emotion`, `expression`, `gesture` 값은 `src/components/CharacterStage.tsx`에서 캐릭터 표정 파일로 매핑됩니다. 중립적인 메시지는 기존 표정을 초기화하지 않습니다.
- 음성 재생 중에도 현재 감정 이미지 하나를 계속 표시합니다. `speaking-open.webp`는 더 이상 발화 애니메이션에 사용하지 않습니다.
- 에셋 파일 검사는 `npm run check:assets`로 실행합니다. 현재 필수 표정 파일은 아루 9개, 아라 8개입니다.


## 안전 우선순위 계층

- 일반 대화(level 0)는 기존 시스템 프롬프트와 단일 Workers AI 호출을 그대로 사용합니다.
- 자기비하·절망(level 1)은 감정은 인정하되 부정적인 자기평가를 사실로 강화하지 않는 지침을 추가합니다.
- 자해·자살 또는 타해 생각(level 2)은 같은 AI 호출에 최우선 안전 지침을 추가하고, 답변의 위험한 동조 여부를 검사합니다. 이 단계에서 AI가 실패하면 정해진 안전 안내문을 반환합니다.
- 임박한 위험(level 3)은 생성 모델이 임의로 대응하지 않도록 하고 즉시 안전 확보와 긴급 연락을 안내합니다.
- 위험 수준 2 이상이면 대화창에 한국의 109(자살예방상담), 112(경찰), 119(응급구조) 연락 링크가 해당 유형에 맞게 표시됩니다.
- 이 분류는 보조적인 규칙 기반 감지로서 임상 평가나 완전한 위험 탐지 기능이 아닙니다. 간접 표현·맥락·다국어 혼용을 놓치거나 오분류할 수 있습니다. 공개 전 별도 안전성 테스트와 사람의 검토를 권장합니다.

## iPhone 음성 재생

- NPC 음성은 `/api/speech`가 Azure TTS MP3를 생성하고, 클라이언트가 Web Audio로 재생합니다. 기존 Azure SDK의 브라우저 SpeakerAudioDestination에 직접 의존하지 않습니다.
- iPhone Safari에서 자동 음성을 쓰려면 화면 상단 스피커 버튼을 사용자가 직접 한 번 눌러 오디오를 활성화하는 것이 좋습니다. 개별 답변은 각 답변의 '듣기' 버튼을 직접 누르면 됩니다. 브라우저가 백그라운드로 갔다 돌아온 뒤 자동 재생이 차단되면 듣기 버튼을 다시 눌러 주세요.
- `AZURE_SPEECH_KEY`와 `AZURE_SPEECH_REGION`은 기존 Cloudflare 설정을 그대로 사용합니다. 새 Secret이나 별도 브라우저 설정은 필요하지 않습니다.
