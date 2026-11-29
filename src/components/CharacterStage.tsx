import { useEffect, useMemo, useState } from 'react'
import type { Emotion, Expression, Gender, Gesture } from '../types'

type Props = {
  gender: Gender
  emotion: Emotion
  expression: Expression
  gesture: Gesture
  speaking: boolean
}

type PortraitState =
  | 'neutral'
  | 'soft-smile'
  | 'concerned'
  | 'thinking'
  | 'sincere'
  | 'surprised'
  | 'laugh'
  | 'serious'

function choosePortraitState(
  emotion: Emotion,
  expression: Expression,
  gesture: Gesture
): PortraitState {
  if (expression === 'concerned' || emotion === 'empathetic') return 'concerned'
  if (expression === 'surprised') return 'surprised'
  if (gesture === 'hand_to_chest') return 'sincere'
  if (expression === 'warm_smile' || emotion === 'happy') return 'soft-smile'
  if (emotion === 'serious') return 'serious'
  if (emotion === 'thoughtful' || emotion === 'curious' || gesture === 'listen') return 'thinking'
  if (expression === 'soft_smile') return 'soft-smile'
  return 'neutral'
}

function portraitUrl(gender: Gender, state: PortraitState) {
  // Both characters use the previously approved portrait/expression artwork.
  // Ara's eight expression panels were cropped from the existing couple expression sheet.
  return `/characters/${gender === 'male' ? 'aru' : 'ara'}/expressions/${state}.webp`
}

export default function CharacterStage({ gender, emotion, expression, gesture, speaking }: Props) {
  const [assetFailed, setAssetFailed] = useState(false)
  const [sceneFailed, setSceneFailed] = useState(false)
  const desiredState = useMemo(
    () => choosePortraitState(emotion, expression, gesture),
    [emotion, expression, gesture]
  )
  // 2D portraits are static: speech never swaps to a mouth-open frame.
  const visualState: PortraitState = desiredState
  const src = assetFailed
    ? `/characters/${gender === 'male' ? 'aru' : 'ara'}/expressions/neutral.webp`
    : portraitUrl(gender, visualState)
  const fallbackSrc = `/characters/${gender === 'male' ? 'aru' : 'ara'}/expressions/neutral.webp`
  const stableBackdropSrc = fallbackSrc
  // Keep the environment fixed. Only the portrait expression changes when a meaningful emotion is detected.
  const sceneName = 'campfire-evening'
  const sceneSrc = `/scenes/${sceneName}.webp`

  useEffect(() => {
    setAssetFailed(false)
  }, [gender, visualState])

  useEffect(() => {
    setSceneFailed(false)
  }, [sceneName])

  return (
    <section className={`character-stage ${gender}`} aria-label="선사시대 대화 상대">
      {!sceneFailed && <img className="scene-environment-image" src={sceneSrc} alt="" aria-hidden="true" onError={() => setSceneFailed(true)} />}
      <div className="character-backdrop" style={{ backgroundImage: `url("${stableBackdropSrc}")` }} />
      <div className="character-shade" />
      <img
        className="character-portrait"
        src={src}
        onError={() => {
          if (!assetFailed) setAssetFailed(true)
        }}
        alt={gender === 'male' ? '선사시대 남성 친구 아루' : '단정한 선사시대 여성 친구 아라'}
        draggable={false}
      />
      <div className="character-light" />
      <div className="character-status">
        <span className="status-dot" />
        {speaking ? '이야기하는 중' : '당신의 이야기를 듣고 있어요'}
      </div>
      <img className="character-preload" src={fallbackSrc} alt="" aria-hidden="true" />
    </section>
  )
}
