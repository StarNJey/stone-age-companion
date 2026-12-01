# 이미지 제작 목록 — Prototype 21 이후 관리

## 현재 이미지 통합 상태 — Prototype 23.1 (2026-12-01)

이미지 통합을 마친 에셋은 아래와 같습니다. 파일은 실제 게임 로더가 읽는 경로에 설치되어 있으며, 별도 코드 수정 없이 페이지 새로고침 후 사용됩니다.

| 상태 | 에셋 | 프로젝트 경로 |
|---|---|---|
| 완료 | 아라 전신 9개 포즈 | `public/characters/ara/sprites/` |
| 완료 | 토끼·다람쥐·사슴·새·나비·반딧불이 | `public/art/creatures/` |
| 완료 | 나무·바위·움집·모닥불·꽃 | `public/art/environment/` |
| 대기 | 대화용 배경 5종 | `public/scenes/` |

아라의 원본 3×3 스프라이트 시트는 `design/references/ara_full_body_sprite_sheet_source.png`에 보관했습니다. 동물·환경물은 생성된 2.5D 에셋 보드에서 각 오브젝트를 개별 크롭하고 투명 배경을 유지해 WebP로 변환했습니다. 같은 보드의 별도 chibi 아루·아라 그림은 승인된 캐릭터 초상·전신 디자인과 외관이 달라 게임에 넣지 않았습니다.

아라의 새 전신 이미지는 기존 초상화와 재질·의상 계열은 맞지만, 머리 묶음과 세부 실루엣은 완전히 동일하지 않습니다. 최종 캐릭터 일관성은 실제 플레이 화면에서 한 번 더 확인하는 것이 좋습니다.

---

게임의 이동·카메라·관찰·저장·터치 로직은 이미지 없이 작동하도록 준비되어 있습니다. 앞으로 필요한 작업은 아래 파일을 생성해 정해진 경로에 넣는 것입니다. 그래픽 파일이 없거나 로드되지 않으면 현재 Canvas 절차 드로잉 또는 아루·아라 초상화가 자동으로 대체합니다. **이미지를 추가해도 게임 코드를 수정할 필요가 없도록** 런타임 로더와 이미지 검사를 마련했습니다.

## 아트 디렉션

- 목표: 동물의 숲처럼 편안하게 머물고 싶은 작은 선사시대 숲 마을. 귀여움은 유지하되 유아용 캐릭터·과장된 파스텔 장식·과도하게 큰 눈은 피합니다.
- 재질: 고품질 3D/2.5D 게임 에셋 또는 섬세한 핸드페인팅 3D. 부드러운 자연광, 은은한 그림자, 약간의 질감, 절제된 색감.
- 팔레트: 이끼·올리브·잎의 짙은 녹색, 따뜻한 흙·나무색, 강물 청록, 계절 꽃의 낮은 채도 포인트.
- 모든 캐릭터·동물은 같은 카메라 높이와 3/4 시점, 비슷한 광원과 재질을 사용합니다. 아이콘처럼 납작한 정면 컷아웃과 사진처럼 사실적인 동물을 섞지 않습니다.
- 단일 오브젝트 에셋은 투명 배경, 오브젝트 하나, 중앙 배치, 글자·테두리·바닥판·장면 배경 없음. WebP 권장, PNG 원본도 허용.

## 1. 아라 전신 스프라이트 시트 — 최우선

**참조:** `public/characters/ara/expressions/neutral.webp`, `soft-smile.webp`, 그리고 `public/characters/aru/sprites/`의 전신 포즈 9개.

- 하나의 투명 배경 3×3 시트. 각 셀 크기가 동일하고 캐릭터 전체가 셀 안에 들어가야 합니다. 여백과 캐릭터의 발 위치를 모든 칸에서 일정하게 유지합니다.
- 기존 아라의 얼굴·짙은 갈색 머리·머리 장식·크림색과 갈색 선사시대 의상을 유지합니다. 의상이나 인물 인상을 새로 디자인하지 않습니다.
- 아루 스프라이트와 높이·렌즈·조명·질감·비율을 맞춥니다. 귀엽지만 아기처럼 과장된 머리·눈 비율은 피합니다.
- 행 우선 순서(왼쪽에서 오른쪽, 위에서 아래):
  1. `idle` — 편안한 기본 대기
  2. `walk-a` — 걷기 왼발 앞
  3. `walk-b` — 걷기 오른발 앞
  4. `look-left` — 왼쪽 둘러보기
  5. `look-right` — 오른쪽 둘러보기
  6. `wave` — 자연스럽게 손 흔들기
  7. `sit` — 바닥이나 낮은 통나무에 편하게 앉기
  8. `inspect` — 꽃이나 작은 자연물을 가까이 살피기
  9. `confident` — 편안하고 자신 있는 기본 자세
- 배경·바닥·그림자 플레이트·셀 경계·번호·글자는 생성하지 않습니다. 부드러운 투명 가장자리와 자연스러운 발밑 접촉 그림자만 허용합니다.

생성 후 프로젝트 루트에서 실행:

```bash
python tools/slice_character_sprite_sheet.py /path/to/ara-sheet.png ara
python tools/validate_2d_assets.py
```

분리 결과는 `public/characters/ara/sprites/{idle,walk-a,walk-b,look-left,look-right,wave,sit,inspect,confident}.webp`에 저장됩니다. 기본 순서는 위 3×3 행 우선 순서입니다. 이미지 생성기가 포즈 위치를 바꾸면 `--order` 옵션으로 실제 순서를 지정합니다.

## 2. 동물·곤충 단일 스프라이트 — 두 번째

각각 독립 파일로 제작합니다. 동물의 현재 경로 이동·휴식·터치 관찰 동작은 코드에 있으므로 이미지는 외형만 교체합니다.

| 파일 경로 | 대상과 포즈 | 화면 사용 |
|---|---|---|
| `public/art/creatures/rabbit.webp` | 숲토끼, 귀가 잘 보이는 3/4 측면, 가볍게 뛰거나 풀을 살피는 모습 | 토끼의 짧은 왕복 경로·점프 |
| `public/art/creatures/squirrel.webp` | 다람쥐, 큰 꼬리와 작은 앞발, 도토리를 든 자연스러운 모습 | 다람쥐의 산책·꼬리 흔들림 |
| `public/art/creatures/deer.webp` | 어린 사슴, 점박이 털은 은은하게, 풀을 뜯는 옆모습 | 마을의 사슴 노드 |
| `public/art/creatures/bird.webp` | 작은 숲새, 날개를 접은 3/4 측면 | 아침·낮 강가 새 |
| `public/art/creatures/butterfly.webp` | 실제 나비 형태를 단순화한 자연스러운 날개 | 봄·여름 꽃 주변 |
| `public/art/creatures/firefly.webp` | 작은 반딧불이 한 마리, 은은한 노란빛, 과한 네온 금지 | 여름·가을 저녁·밤 |

- 캔버스에서 크기를 줄여 사용하므로 몸 전체가 잘리지 않게 투명 여백을 둡니다.
- 동물은 캐릭터보다 조금 더 자연주의적이어도 되지만, 눈을 과도하게 키우거나 장난감처럼 만들지 않습니다.
- 기본 권장 원본 크기: 작은 생물 512×512 이상, 사슴 768×768 이상.
- 생성한 투명 PNG를 지정 경로의 WebP로 변환하려면 `python tools/install_world_art.py rabbit /path/to/rabbit.png`처럼 실행합니다. `rabbit`을 파일 키(`squirrel`, `deer`, `bird`, `butterfly`, `firefly`, `tree`, `rock`, `hut`, `campfire`, `flower`)로 바꾸면 됩니다.

## 3. 숲과 마을 오브젝트 — 세 번째

| 파일 경로 | 에셋 조건 | 화면 사용 |
|---|---|---|
| `public/art/environment/tree.webp` | 잎과 가지가 겹쳐 보이는 중간 크기 숲나무, 수직형 | 지도 위 나무 자원 타일 |
| `public/art/environment/rock.webp` | 낮고 넓은 자연석 1~2개가 아닌 단일 바위 하나 | 돌·점토·광물 노드 |
| `public/art/environment/hut.webp` | 선사시대 움집 외부, 짚·나뭇가지·흙 재질, 입구가 선명 | 마을 움집 |
| `public/art/environment/campfire.webp` | 돌을 둥글게 두른 작은 장작불, 불꽃 포함 | 모닥불과 작은 연기 연출 |
| `public/art/environment/flower.webp` | 야생화 여러 줄기가 자연스럽게 모인 작은 군락 | 들꽃 정원 |

- 나무·바위·움집은 주변 타일과 겹쳐도 읽히도록 실루엣이 명확해야 합니다.
- 움집은 위에서 약간 내려다보는 3/4 시점. 정면 벽면만 있는 평면 일러스트는 피합니다.
- 모닥불은 불꽃까지 포함하고, 별도 네온 글로우·장면 배경은 넣지 않습니다. 코드에서 주변 빛 번짐을 그립니다.
- 꽃은 하나의 작은 군락으로 만들되 너무 많은 장식이 겹치지 않게 합니다.

## 4. 선택 이미지 — 캐릭터 대화 배경

아래 장면은 게임 월드의 지형을 대체하지 않고, 캐릭터 대화 화면에서만 사용합니다. 생성하지 않아도 현재 화면이 작동합니다.

- `public/scenes/campfire-evening.webp`
- `public/scenes/campfire-night.webp`
- `public/scenes/village-day.webp`
- `public/scenes/forest-morning.webp`
- `public/scenes/rain-shelter.webp`

와이드 16:9, 캐릭터를 놓을 수 있는 여유 공간, 과도한 글자·로고 없는 장면으로 제작합니다. 장면 이미지는 투명 배경이 아닌 완성된 배경 이미지이며, `python tools/install_world_art.py village-day /path/to/village-day.png` 명령으로 변환합니다. 키는 `campfire-evening`, `campfire-night`, `village-day`, `forest-morning`, `rain-shelter`입니다.

## 5. 이미지 연결·검사 규칙

- 아라 포즈 파일은 9개 경로에 넣으면 공통 스프라이트 로더가 자동으로 불러옵니다.
- 동물·환경 파일은 위 표의 정확한 경로에 넣으면 `GameView`가 자동으로 불러옵니다. 파일이 없으면 Canvas 절차 드로잉을 사용합니다.
- 에셋 추가 후 다음을 실행합니다.

```bash
python tools/validate_2d_assets.py
node tools/validate_game_systems.mjs
npm run build
```

- `validate_2d_assets.py`는 필수 이미지 누락·손상과 선택 이미지 파일의 손상·크기를 검사합니다. 선택 이미지가 아직 없으면 정상적으로 대체 그래픽을 사용합니다.
- 새 이미지는 기존 승인 캐릭터 얼굴을 덮어쓰지 않습니다. 얼굴·표정 에셋을 바꾸려면 별도 확인 후 진행합니다.
