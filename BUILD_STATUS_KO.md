# 수정 기록: 안전 우선순위 계층 · iPhone Azure 음성 출력

## 안전 기능
- 일반 대화(level 0)는 기존 캐릭터 프롬프트와 Workers AI 단일 호출을 그대로 사용합니다. 안전 검사를 위한 별도 LLM 호출은 없습니다.
- 위험 수준 1(자기비하·절망): 감정은 인정하되 부정적인 자기판단을 사실로 강화하지 않는 우선 지침을 같은 호출에 추가합니다.
- 위험 수준 2(자해·자살 또는 타해 생각): 같은 AI 호출에 최우선 안전 지침을 추가하고, 생성된 답변에 위험한 동조·행동 방법이 있는지 검사합니다. AI 실패 또는 위험한 답변이면 안전 안내문으로 대체합니다.
- 위험 수준 3(임박한 계획·실행·이미 발생한 피해 등): 생성 모델의 즉흥 응답을 사용하지 않고 즉시 안전 확보와 현실의 긴급 지원을 안내합니다.
- 위험 수준 2 이상에서는 유형에 따라 한국의 109(자살예방상담), 112(경찰), 119(응급구조) 연락 링크를 표시합니다.
- 브라우저/데모 연결이 실패해도 감지된 위험 표현에는 기본 안전 안내를 우선합니다.
- 감지는 규칙 기반 보조 장치이며 임상 평가나 완전한 위험 탐지가 아닙니다. 간접 표현·문맥·비유·다국어 혼용을 놓치거나 오분류할 수 있습니다. 공개 전 사람의 검토와 별도 레드팀 테스트가 필요합니다.

## iPhone Azure 음성
- NPC TTS는 `/api/speech`가 Azure에서 MP3를 생성해 클라이언트에 전달합니다. Azure Key는 서버 Secret으로 유지합니다.
- 클라이언트는 지속형 `AudioContext`와 Web Audio로 MP3를 재생합니다. 재생 버튼·자동 음성 켜기·메시지 보내기 등 사용자 탭/클릭 이벤트 안에서 `unlockSpeechAudio()`를 실행해 iOS Safari의 사용자 동작 기반 오디오 제한에 대응합니다.
- 자동 음성 사용 전 상단 스피커 버튼을 직접 한 번 누르는 것을 권장합니다. 백그라운드 복귀 후 자동 재생이 차단되면 답변의 '듣기' 버튼을 직접 누릅니다.
- 음성 인식은 기존 `/api/speech-token` 경로와 Azure SDK를 계속 사용합니다. 변경 대상은 NPC 음성 출력입니다.
- Cloudflare의 기존 `AZURE_SPEECH_KEY`, `AZURE_SPEECH_REGION` 설정을 그대로 사용합니다. 새 Secret은 필요하지 않습니다.

## 점검 결과
- Cloudflare Functions strict TypeScript 검사: 통과 (`chat.ts`, `speech-token.ts`, `speech.ts`, `safety.ts`).
- 브라우저 음성·채팅 모듈 strict TypeScript 검사: 통과.
- TS/TSX 11개 파일 구문 변환 검사: 오류 0건.
- 안전 분류·응답 검사 22개 사례: 통과.
- 일반/위험/위험 답변 대체/임박한 위험에 대한 Chat API 테스트 4개: 통과. 일반 대화는 AI 1회, 위험 단계 1·2도 AI 1회, 단계 3은 AI 호출 0회.
- Azure TTS 서버 경로 모의 테스트 2개: 통과. MP3 응답 및 영어 여성 음성 선택, Secret 누락 진단을 확인.
- 데모/네트워크 실패 상태의 로컬 안전 안내 테스트 4개: 통과.
- 필수 연결 캐릭터 표정 이미지 17/17 확인.
- 실제 iPhone Safari 기기 재생 테스트와 전체 Vite 프로덕션 빌드는 이 실행 환경에서 수행하지 못했습니다. 사용자 환경에서 `npm install` 후 `npm run build`를 실행하고, 실제 iPhone Safari에서 재생을 확인해야 합니다.

## iPhone 입력창 자동 확대 방지

- 모바일 Safari의 입력창 포커스 자동 확대를 방지하기 위해 채팅 입력창 글자 크기를 16px로 설정했습니다. iOS Safari는 16px보다 작은 폼 컨트롤 글자 크기에서 화면을 자동 확대할 수 있습니다.
- 모바일에서 마이크·전송 버튼의 터치 영역도 40px로 확대했습니다.
- 접근성을 위해 viewport의 최대 확대 배율을 제한하는 설정은 추가하지 않았습니다.


## 브라우저 대화 저장 및 개인정보 안내
- 캐릭터별 최근 최대 500개 대화 메시지를 브라우저 localStorage에 저장하고 재접속 시 복원합니다. 현재 마지막으로 선택한 캐릭터도 저장합니다.
- 남성/여성 캐릭터 전환 시 각 캐릭터의 기존 대화로 돌아갑니다. 초기화 버튼은 현재 캐릭터 기록만 초기화합니다. 개인정보 안내에서 모든 캐릭터의 브라우저 저장 대화를 모두 삭제할 수 있습니다.
- 화면은 최근 7개 메시지가 아니라 저장된 전체 대화 이력을 스크롤로 표시합니다. Workers AI로 전송하는 문맥은 비용·토큰 절약을 위해 최근 최대 20개 메시지로 제한됩니다.
- 개인정보 팝오버에 로컬 저장 범위, Cloudflare AI 전송, Azure TTS 답변 텍스트 전송, Azure STT 마이크 음성 전송을 각각 구분해 표시합니다. 개발자 자체 DB 및 앱 로그에는 대화 본문을 저장하지 않는다는 코드 구조를 명시하되, 외부 서비스 처리 사실을 함께 고지합니다.
- 공식 데이터 처리 안내: Cloudflare Workers AI https://developers.cloudflare.com/workers-ai/platform/data-usage/ ; Microsoft Speech TTS https://learn.microsoft.com/en-us/azure/ai-services/speech-service/text-to-speech/data-privacy-security ; Microsoft Speech STT https://learn.microsoft.com/en-us/azure/ai-foundry/responsible-ai/speech-service/speech-to-text/data-privacy-security

## 브라우저 로컬 대화 저장 · 개인정보 고지
- 아루/아라별 최근 최대 500개 메시지를 브라우저 `localStorage`에 저장합니다. 마지막 캐릭터와 해당 캐릭터의 대화가 재접속 시 복원됩니다.
- 모든 메시지를 화면의 스크롤 기록에서 볼 수 있으며, AI 답변 생성 요청에는 종전과 같이 최근 최대 20개 메시지만 포함됩니다.
- 현재 캐릭터 초기화와 전체 캐릭터 저장 대화 삭제를 구분했습니다. 전체 삭제는 개인정보 안내 팝오버에서 실행합니다.
- 개인정보 안내에 localStorage 저장 위치, 비동기화·비암호화 주의, Cloudflare Workers AI 처리, Azure TTS 텍스트 전송, Azure STT 음성 전송, 개발자 자체 DB/앱 로그 미저장 범위를 표시합니다.
- 저장 모듈 strict TypeScript 검사 통과. 브라우저 localStorage 모의 런타임 테스트(초기 복원, 캐릭터별 기록, 마지막 캐릭터 복원, 500개 제한, 전체 삭제) 통과.
- 8개 TS/TSX 파일 transpile 구문 검사 통과. 이 실행 환경에는 프로젝트의 React/Vite 의존성이 설치되어 있지 않아 전체 `npm run build`는 실행하지 못했습니다.
