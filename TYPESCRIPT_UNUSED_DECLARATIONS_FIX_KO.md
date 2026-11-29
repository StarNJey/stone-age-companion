# TypeScript 미사용 선언 오류 수정

이번 수정은 게임 동작을 바꾸지 않고 `noUnusedLocals` 검사에서 보고된 미사용 선언 3건만 정리합니다.

- `src/game/GameView.tsx`: 사용하지 않는 `canAppointCommunityLeader` import 제거
- `src/game/GameView.tsx`: 사용하지 않는 `BronzeArtifactKind` type import 제거
- `src/game/world.ts`: 사용하지 않는 `standing` 지역 변수 제거

`appointCommunityLeader` 함수는 화면에서 계속 사용하므로 유지했습니다. `BronzeArtifactKind` 타입과 `canAppointCommunityLeader` 함수 정의도 `world.ts` 내부에서 계속 사용되므로 유지했습니다.
