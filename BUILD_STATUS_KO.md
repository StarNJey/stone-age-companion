# 수정 버전 점검 메모

- `npm run dev`는 Vite 화면만 실행합니다. Cloudflare Pages Functions 및 Workers AI가 실행되지 않아 데모 답변이 나오는 것이 정상입니다.
- 실제 AI 로컬 테스트는 `npx wrangler login` 후 `npm run preview:cf`로 진행합니다.
- 대화 프롬프트를 현대적인 자연스러운 해요체로 수정하고, 사용자의 말을 단순 반복하지 않고 직접 답변·새 관찰·의견을 제공하도록 조정했습니다. 질문을 매번 끝에 붙이지 않도록 했습니다.
- Azure Speech 연결 실패 시 브라우저 기본 음성으로 NPC 답변을 읽도록 대체 경로를 추가했습니다. Azure Neural 음성보다 품질이 낮을 수 있습니다.
- 입력창에 한국어 마이크 입력 버튼을 추가했습니다. 브라우저의 SpeechRecognition 지원 및 마이크 권한이 필요합니다.
- AI 연결이 실패하면 데모 응답이라는 사실과 연결 오류를 화면에 표시합니다.
- Functions, chat client, voice input, speech module에 대한 독립 TypeScript 검사를 수행했습니다.
- 이 패키지를 만드는 환경에서 `npm install`이 네트워크 시간 초과로 끝나 전체 Vite production build는 검증하지 못했습니다. 사용 환경에서 `npm install` 후 `npm run build`를 다시 실행해야 합니다.
