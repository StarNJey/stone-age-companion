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
  | 'speaking-open'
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
  if (gesture === 'hand_to_chest') return 'sincere'
  if (expression === 'surprised') return 'surprised'
  if (expression === 'concerned' || emotion === 'empathetic') return 'concerned'
  if (expression === 'warm_smile' || emotion === 'happy') return 'soft-smile'
  if (emotion === 'thoughtful' || emotion === 'curious' || gesture === 'listen') return 'thinking'
  if (emotion === 'serious') return 'serious'
  if (expression === 'soft_smile') return 'soft-smile'
  return 'neutral'
}

function portraitUrl(gender: Gender, state: PortraitState) {
  // Both characters use the previously approved portrait/expression artwork.
  // Ara's eight expression panels were cropped from the existing couple expression sheet.
  return `/characters/${gender === 'male' ? 'aru' : 'ara'}/expressions/${state}.webp`
}

export default function CharacterStage({ gender, emotion, expression, gesture, speaking }: Props) {
  const [mouthOpen, setMouthOpen] = useState(false)
  const [assetFailed, setAssetFailed] = useState(false)
  const [sceneFailed, setSceneFailed] = useState(false)
  const desiredState = useMemo(
    () => choosePortraitState(emotion, expression, gesture),
    [emotion, expression, gesture]
  )
  const visualState: PortraitState = speaking && mouthOpen ? 'speaking-open' : desiredState
  const src = assetFailed
    ? `/characters/${gender === 'male' ? 'aru' : 'ara'}/expressions/neutral.webp`
    : portraitUrl(gender, visualState)
  const fallbackSrc = `/characters/${gender === 'male' ? 'aru' : 'ara'}/expressions/neutral.webp`
  const sceneName = emotion === 'happy' ? 'village-day' : emotion === 'curious' ? 'forest-morning' : emotion === 'empathetic' ? 'campfire-night' : emotion === 'serious' ? 'rain-shelter' : 'campfire-evening'
  const sceneSrc = `/scenes/${sceneName}.webp`

  useEffect(() => {
    setAssetFailed(false)
  }, [gender, visualState])

  useEffect(() => {
    setSceneFailed(false)
  }, [sceneName])

  useEffect(() => {
    if (!speaking) {
      setMouthOpen(false)
      return
    }
    const timer = window.setInterval(() => setMouthOpen((open) => !open), 260)
    return () => window.clearInterval(timer)
  }, [speaking, gender])

  return (
    <section className={`character-stage ${gender}`} aria-label="선사시대 대화 상대">
      {!sceneFailed && <img className="scene-environment-image" src={sceneSrc} alt="" aria-hidden="true" onError={() => setSceneFailed(true)} />}
      <div className="character-backdrop" style={{ backgroundImage: `url("${src}")` }} />
      <div className="character-shade" />
      <img
        className={`character-portrait${speaking ? ' is-speaking' : ''}`}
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
