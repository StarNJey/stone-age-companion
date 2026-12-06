export type BgmController = {
  setVolume: (volume: number) => void
  stop: () => void
}

type VoiceKind = 'dulcimer' | 'panflute' | 'strings' | 'bass'

const TEMPO = 106
const BEAT = 60 / TEMPO
const BARS = 16
const PHRASE_SECONDS = BARS * 4 * BEAT
const SEMITONE_DOWN = -2

const progression: Array<[number, number[]]> = [
  [62, [62, 66, 69, 74]],
  [59, [59, 62, 66, 71]],
  [55, [55, 59, 62, 67]],
  [57, [57, 61, 64, 69]],
  [52, [52, 55, 59, 64]],
  [59, [59, 62, 66, 71]],
  [55, [55, 59, 62, 67]],
  [57, [57, 61, 64, 69]],
]

const melody: Array<Array<[number, number, number]>> = [
  [[74, 0, .55], [78, .5, .45], [81, 1, .7], [83, 2, .5], [81, 2.5, .45], [78, 3, .8]],
  [[78, 0, .5], [81, .5, .5], [86, 1, 1], [83, 2, .55], [81, 2.75, .55], [78, 3.5, .4]],
  [[79, 0, .7], [83, 1, .5], [86, 1.5, .5], [83, 2, .7], [81, 3, .5], [79, 3.5, .4]],
  [[76, 0, .55], [81, .5, .45], [85, 1, .8], [83, 2, .5], [81, 2.5, .45], [76, 3, .8]],
  [[76, 0, .6], [79, .5, .5], [83, 1, .9], [81, 2, .5], [79, 2.5, .5], [76, 3, .8]],
  [[78, 0, .6], [83, .5, .5], [86, 1, .9], [83, 2, .5], [81, 2.5, .5], [78, 3, .8]],
  [[79, 0, .55], [83, .5, .45], [86, 1, .75], [88, 2, .5], [86, 2.5, .5], [83, 3, .8]],
  [[76, 0, .65], [81, 1, .55], [85, 1.5, .5], [83, 2.5, .5], [81, 3, .8]],
]

function frequency(midi: number): number {
  return 440 * Math.pow(2, (midi + SEMITONE_DOWN - 69) / 12)
}

function addVoice(
  context: AudioContext,
  bus: AudioNode,
  kind: VoiceKind,
  midi: number,
  start: number,
  beats: number,
  velocity: number,
  pan: number,
): void {
  const duration = Math.max(.12, beats * BEAT)
  const isPluck = kind === 'dulcimer'
  const isFlute = kind === 'panflute'
  const isPad = kind === 'strings'
  const cutoff = kind === 'dulcimer' ? 3400 : isFlute ? 2450 : isPad ? 1550 : 360
  const peak = (isPlute(kind) ? .043 : isFlute ? .052 : isPad ? .012 : .046) * Math.min(1, velocity / 68)

  const filter = context.createBiquadFilter()
  filter.type = 'lowpass'
  filter.frequency.setValueAtTime(cutoff, start)
  filter.Q.value = .42

  const envelope = context.createGain()
  envelope.gain.setValueAtTime(.0001, start)
  if (isPluck) {
    envelope.gain.linearRampToValueAtTime(peak, start + .012)
    envelope.gain.exponentialRampToValueAtTime(.0001, start + Math.max(.22, duration * .92))
  } else if (isPad) {
    envelope.gain.linearRampToValueAtTime(peak, start + .62)
    envelope.gain.setValueAtTime(peak * .88, start + Math.max(.65, duration - .18))
    envelope.gain.exponentialRampToValueAtTime(.0001, start + duration + .45)
  } else if (isFlute) {
    envelope.gain.linearRampToValueAtTime(peak, start + .075)
    envelope.gain.setValueAtTime(peak * .82, start + Math.max(.1, duration - .12))
    envelope.gain.exponentialRampToValueAtTime(.0001, start + duration + .22)
  } else {
    envelope.gain.linearRampToValueAtTime(peak, start + .025)
    envelope.gain.exponentialRampToValueAtTime(.0001, start + duration + .18)
  }

  const stereo = context.createStereoPanner()
  stereo.pan.setValueAtTime(Math.max(-.7, Math.min(.7, pan)), start)
  filter.connect(envelope)
  envelope.connect(stereo)
  stereo.connect(bus)

  const fundamental = context.createOscillator()
  fundamental.type = isPluck ? 'triangle' : 'sine'
  fundamental.frequency.setValueAtTime(frequency(midi), start)
  fundamental.connect(filter)
  fundamental.start(start)
  fundamental.stop(start + duration + (isPad ? .5 : .25))

  // A restrained second partial gives the dulcimer and pan flute some body,
  // while the low-pass stage keeps the top end gentle on the ears.
  if (isPluck || isFlute) {
    const harmonic = context.createOscillator()
    const harmonicGain = context.createGain()
    harmonic.type = 'sine'
    harmonic.frequency.setValueAtTime(frequency(midi) * 2.01, start)
    harmonicGain.gain.value = isPluck ? .115 : .10
    harmonic.connect(harmonicGain)
    harmonicGain.connect(filter)
    harmonic.start(start)
    harmonic.stop(start + duration + .25)
  }
}

function isPlute(kind: VoiceKind): boolean {
  return kind === 'dulcimer'
}

function schedulePhrase(context: AudioContext, bus: AudioNode, phraseStart: number): void {
  for (let bar = 0; bar < BARS; bar += 1) {
    const ix = bar % progression.length
    const [root, chord] = progression[ix]
    const start = phraseStart + bar * 4 * BEAT
    const pattern = bar % 2 === 0 ? [0, 2, 1, 2, 3, 2, 1, 2] : [0, 1, 2, 3, 2, 1, 2, 3]

    // Soft, rolling dulcimer ostinato; the melody and rhythm stay recognisable.
    pattern.forEach((index, step) => {
      const midi = chord[index] + (step % 4 === 1 || step % 4 === 3 ? 12 : 0)
      addVoice(context, bus, 'dulcimer', midi, start + step * .5 * BEAT, .34, 54 + (step % 3) * 2, (step % 2 ? .10 : -.10))
    })

    // A warm bass note anchors the first and third beats.
    addVoice(context, bus, 'bass', root - 12, start, .75, 37, 0)
    addVoice(context, bus, 'bass', root - 12, start + 2 * BEAT, .75, 34, 0)

    // Very quiet sustained strings cushion the harmony without crowding it.
    chord.slice(0, 3).forEach((note, index) => {
      addVoice(context, bus, 'strings', note + 12, start, 3.85, bar % 4 === 0 ? 27 : 20, (index - 1) * .12)
    })

    for (const [originalPitch, offset, length] of melody[ix]) {
      let pitch = originalPitch
      if (bar >= 8 && (ix === 1 || ix === 5) && offset === 1) pitch += 2
      addVoice(context, bus, 'panflute', pitch, start + offset * BEAT, length, bar < 8 ? 65 : 68, Math.sin(bar * .72) * .07)
    }
  }
}

/** Starts the original "Star Route" theme, transposed down two semitones. */
export async function startStarRouteBgm(initialVolume = .24): Promise<BgmController> {
  const context = new AudioContext()
  await context.resume()

  const bus = context.createGain()
  const master = context.createGain()
  const softFilter = context.createBiquadFilter()
  const compressor = context.createDynamicsCompressor()
  softFilter.type = 'lowpass'
  softFilter.frequency.value = 5100
  softFilter.Q.value = .36
  compressor.threshold.value = -20
  compressor.knee.value = 18
  compressor.ratio.value = 2
  compressor.attack.value = .012
  compressor.release.value = .28

  const delay = context.createDelay(.8)
  const feedback = context.createGain()
  const wet = context.createGain()
  delay.delayTime.value = .31
  feedback.gain.value = .14
  wet.gain.value = .12

  bus.connect(softFilter)
  bus.connect(delay)
  delay.connect(feedback)
  feedback.connect(delay)
  delay.connect(wet)
  wet.connect(softFilter)
  softFilter.connect(master)
  master.connect(compressor)
  compressor.connect(context.destination)

  const setVolume = (volume: number) => {
    const safe = Math.max(0, Math.min(.6, volume))
    master.gain.setTargetAtTime(safe * .78, context.currentTime, .08)
  }
  setVolume(initialVolume)

  let stopped = false
  let nextTimer: ReturnType<typeof setTimeout> | undefined
  let nextStart = context.currentTime + .16
  const queueNext = () => {
    const scheduleAt = nextStart + PHRASE_SECONDS * .78
    const delayMs = Math.max(40, (scheduleAt - context.currentTime) * 1000)
    nextTimer = window.setTimeout(() => {
      if (stopped) return
      nextStart += PHRASE_SECONDS
      schedulePhrase(context, bus, nextStart)
      queueNext()
    }, delayMs)
  }

  schedulePhrase(context, bus, nextStart)
  queueNext()

  return {
    setVolume,
    stop: () => {
      if (stopped) return
      stopped = true
      if (nextTimer !== undefined) window.clearTimeout(nextTimer)
      master.gain.setTargetAtTime(0, context.currentTime, .06)
      window.setTimeout(() => { void context.close() }, 450)
    },
  }
}
