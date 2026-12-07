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
  const peak = (isPluck ? .043 : isFlute ? .052 : isPad ? .012 : .046) * Math.min(1, velocity / 68)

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
  let nextTimer: number | undefined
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


export type NatureSoundScene = {
  terrain: string
  phase: string
  season: string
  weather: string
  nearWater: boolean
  nearForest: boolean
  nearHearth: boolean
}

export type NatureAmbienceController = {
  setVolume: (volume: number) => void
  setScene: (scene: NatureSoundScene) => void
  stop: () => void
}

function createSoftNoise(context: AudioContext, seconds = 2.4): AudioBuffer {
  const length = Math.max(1, Math.floor(context.sampleRate * seconds))
  const buffer = context.createBuffer(1, length, context.sampleRate)
  const channel = buffer.getChannelData(0)
  let smooth = 0
  for (let i = 0; i < length; i += 1) {
    const white = Math.random() * 2 - 1
    smooth = smooth * .965 + white * .035
    channel[i] = white * .42 + smooth * .58
  }
  return buffer
}

/**
 * A quiet, original procedural soundscape. It uses filtered noise and short
 * synthesized bird calls rather than copied recordings, so it can be shipped
 * with the game without introducing third-party audio assets.
 */
export async function startNatureAmbience(initialVolume = .34): Promise<NatureAmbienceController> {
  const context = new AudioContext()
  await context.resume()

  const master = context.createGain()
  const compressor = context.createDynamicsCompressor()
  compressor.threshold.value = -24
  compressor.knee.value = 20
  compressor.ratio.value = 2
  compressor.attack.value = .025
  compressor.release.value = .45
  master.connect(compressor)
  compressor.connect(context.destination)

  const noise = createSoftNoise(context)
  const fireNoise = createSoftNoise(context, .18)

  const makeNoiseLayer = (type: BiquadFilterType, frequencyHz: number, q = .55) => {
    const source = context.createBufferSource()
    source.buffer = noise
    source.loop = true
    const filter = context.createBiquadFilter()
    filter.type = type
    filter.frequency.value = frequencyHz
    filter.Q.value = q
    const gain = context.createGain()
    gain.gain.value = .0001
    source.connect(filter)
    filter.connect(gain)
    gain.connect(master)
    source.start()
    return gain
  }

  const wind = makeNoiseLayer('lowpass', 620)
  const leaves = makeNoiseLayer('bandpass', 820, .7)
  const river = makeNoiseLayer('bandpass', 360, .42)
  const surf = makeNoiseLayer('lowpass', 230, .5)
  const rain = makeNoiseLayer('lowpass', 1450, .55)

  const insect = context.createOscillator()
  const insectFilter = context.createBiquadFilter()
  const insectGain = context.createGain()
  insect.type = 'sine'
  insect.frequency.value = 2850
  insectFilter.type = 'lowpass'
  insectFilter.frequency.value = 3600
  insectGain.gain.value = .0001
  insect.connect(insectFilter)
  insectFilter.connect(insectGain)
  insectGain.connect(master)
  insect.start()

  let scene: NatureSoundScene = {
    terrain: 'meadow',
    phase: '낮',
    season: '봄',
    weather: 'sunny',
    nearWater: false,
    nearForest: false,
    nearHearth: false,
  }
  let stopped = false
  let birdTimer: number | undefined
  let fireTimer: number | undefined

  const setGain = (node: GainNode, value: number, time = .8) => {
    node.gain.setTargetAtTime(Math.max(.0001, value), context.currentTime, time)
  }

  const chirp = () => {
    if (stopped) return
    const start = context.currentTime + .025
    const oscillator = context.createOscillator()
    const envelope = context.createGain()
    const pan = context.createStereoPanner()
    const low = 1550 + Math.random() * 520
    oscillator.type = 'sine'
    oscillator.frequency.setValueAtTime(low, start)
    oscillator.frequency.exponentialRampToValueAtTime(low * (1.2 + Math.random() * .16), start + .095)
    oscillator.frequency.exponentialRampToValueAtTime(low * .82, start + .24)
    envelope.gain.setValueAtTime(.0001, start)
    envelope.gain.exponentialRampToValueAtTime(.012, start + .025)
    envelope.gain.exponentialRampToValueAtTime(.0001, start + .29)
    pan.pan.setValueAtTime((Math.random() - .5) * .62, start)
    oscillator.connect(envelope)
    envelope.connect(pan)
    pan.connect(master)
    oscillator.start(start)
    oscillator.stop(start + .32)
  }

  const crackle = () => {
    if (stopped) return
    const start = context.currentTime + .02
    const source = context.createBufferSource()
    const filter = context.createBiquadFilter()
    const envelope = context.createGain()
    source.buffer = fireNoise
    filter.type = 'bandpass'
    filter.frequency.value = 900 + Math.random() * 1050
    filter.Q.value = .8
    envelope.gain.setValueAtTime(.0001, start)
    envelope.gain.exponentialRampToValueAtTime(.004 + Math.random() * .004, start + .012)
    envelope.gain.exponentialRampToValueAtTime(.0001, start + .14)
    source.connect(filter)
    filter.connect(envelope)
    envelope.connect(master)
    source.start(start)
    source.stop(start + .17)
  }

  const scheduleBird = () => {
    if (stopped) return
    const delay = scene.phase === '아침' || scene.phase === '낮' || scene.phase === '새벽'
      ? 2600 + Math.random() * 2400
      : 4600 + Math.random() * 2800
    birdTimer = window.setTimeout(() => {
      if (stopped) return
      const birdsAllowed = ['아침', '낮', '새벽'].includes(scene.phase) && scene.weather !== 'rainy'
      if (birdsAllowed) {
        chirp()
        if (Math.random() > .62) window.setTimeout(chirp, 260 + Math.random() * 320)
      }
      scheduleBird()
    }, delay)
  }

  const scheduleFire = () => {
    if (stopped) return
    fireTimer = window.setTimeout(() => {
      if (stopped) return
      if (scene.nearHearth) crackle()
      scheduleFire()
    }, 620 + Math.random() * 1050)
  }

  const setVolume = (volume: number) => {
    const safe = Math.max(0, Math.min(.6, volume))
    master.gain.setTargetAtTime(safe * .68, context.currentTime, .22)
  }

  const setScene = (next: NatureSoundScene) => {
    scene = next
    const forested = next.nearForest || next.terrain === 'forest'
    const openField = ['meadow', 'grass', 'flowerHill', 'hill'].includes(next.terrain)
    const coast = next.terrain === 'shore' || next.terrain === 'water' || next.terrain === 'shallowWater'
    const warmEvening = (next.season === '여름' || next.season === '가을') && (next.phase === '저녁' || next.phase === '밤')
    setGain(wind, forested ? .009 : .0055)
    setGain(leaves, forested || openField ? .008 : .002)
    setGain(river, next.nearWater ? .018 : .0001)
    setGain(surf, coast ? .017 : .0001)
    setGain(rain, next.weather === 'rainy' ? .018 : next.weather === 'cloudy' ? .0025 : .0001)
    setGain(insectGain, warmEvening ? .0015 : .0001)
  }

  setVolume(initialVolume)
  setScene(scene)
  scheduleBird()
  scheduleFire()

  return {
    setVolume,
    setScene,
    stop: () => {
      if (stopped) return
      stopped = true
      if (birdTimer !== undefined) window.clearTimeout(birdTimer)
      if (fireTimer !== undefined) window.clearTimeout(fireTimer)
      master.gain.setTargetAtTime(0, context.currentTime, .18)
      window.setTimeout(() => { void context.close() }, 650)
    },
  }
}
