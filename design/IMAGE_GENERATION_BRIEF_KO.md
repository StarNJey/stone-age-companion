# 기존 캐릭터 이미지 사용 지침

## 승인된 원본

사용자가 선택한 원본은 `design/references/pair_style_reference.jpg`입니다. 이 이미지에서 분리한 인물별 크롭을 아래 경로로 사용합니다.

- 아루: `design/references/aru_male_upper_body_reference.jpg`
- 아라: `design/references/ara_female_upper_body_reference.jpg`

이 이미지는 새로 생성할 대상이 아닙니다. 앱 기본 이미지로 그대로 사용하며, 얼굴·헤어·의상·조명을 다른 이미지로 교체하지 않습니다.

## 앱 에셋 경로

- 아루 기본 이미지: `public/characters/aru/expressions/neutral.webp`
- 아라 기본 이미지: `public/characters/ara/expressions/base.webp`
- 아루 기존 표정 이미지: `public/characters/aru/expressions/` 아래 9종

아라는 별도 표정 자산이 없는 상태이므로 현재는 모든 감정에서 승인된 기본 이미지를 유지합니다. 파일이 없는 상태를 다른 인물 이미지로 자동 대체하지 않습니다.

## 추후 표정 이미지 추가 원칙

추후 표정을 추가할 때에도 위 두 원본을 참조해 동일한 가상 인물로 유지해야 합니다. 표정만 달라야 하며 얼굴형, 나이 인상, 머리 모양, 의상, 조명, 카메라 구도가 바뀌면 안 됩니다.

아라의 의상은 높은 목선의 튜닉과 양 어깨·가슴을 모두 덮는 모피 숄입니다. 맨 어깨, 가슴골, 깊게 파인 목선, 속옷, 밀착 의상, 성적 포즈는 허용하지 않습니다.

## 현재 작업 원칙

- 현재 승인된 이미지의 사용만으로 화면을 먼저 완성합니다.
- 별도 표정·배경 이미지 제작은 필요할 때 선택적으로 진행합니다.
- 대화 화면에는 추천 답변이나 다음 질문 선택지를 표시하지 않습니다.


## 이미 생성된 아라 표정의 연결

기존 남녀 감정표현 합본 이미지에서 아라의 표정 8개를 분리해 `public/characters/ara/expressions/`에 배치했습니다. 새 얼굴을 만들지 않고 기존 생성 이미지를 재사용합니다. `CharacterStage.tsx`가 아루·아라 모두에게 동일한 감정 매핑을 적용하며, 음성 재생 중에는 `speaking-open.webp`로 전환합니다.
