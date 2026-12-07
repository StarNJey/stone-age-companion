export type BgmController = {
  setVolume: (volume: number) => void
  stop: () => void
}

export type BgmTrackId = 'moonlit-garden' | 'misty-river' | 'quiet-lake'

export const BGM_TRACKS: ReadonlyArray<{ id: BgmTrackId; name: string; description: string }> = [
  { id: 'moonlit-garden', name: '달빛 정원', description: '잔잔한 피아노 선율과 여백이 있는 따뜻한 밤' },
  { id: 'misty-river', name: '물안개', description: '맑은 아르페지오가 천천히 흐르는 이른 아침' },
  { id: 'quiet-lake', name: '별빛 호수', description: '부드러운 화성과 은은한 울림이 머무는 저녁' },
]

type MelodyNote = readonly [midi: number, beat: number, length: number, velocity: number]
type ChordBar = { bass: number; notes: number[]; melody: MelodyNote[] }
type Composition = { bpm: number; beatsPerBar: number; pattern: number[]; bars: ChordBar[] }

// Three original, impressionist-leaning piano miniatures. Their melodies and
// harmonic progressions are newly written for this game, not quotations from
// Debussy or any existing recording.
const COMPOSITIONS: Record<BgmTrackId, Composition> = {
  'moonlit-garden': {
    bpm: 51, beatsPerBar: 3, pattern: [0, 2, 1, 3, 2, 1],
    bars: [
      { bass: 37, notes: [61, 65, 68, 72, 75], melody: [[77, .2, 1.5, 43], [80, 2.0, .65, 31]] },
      { bass: 44, notes: [56, 60, 63, 68, 73], melody: [[78, .55, 1.9, 38]] },
      { bass: 46, notes: [58, 61, 65, 68, 72], melody: [[75, .25, .95, 34], [77, 1.65, .9, 31]] },
      { bass: 41, notes: [53, 56, 60, 63, 68], melody: [[73, .55, 1.8, 39]] },
      { bass: 42, notes: [54, 58, 61, 65, 70], melody: [[72, .2, 1.35, 36], [77, 1.95, .7, 29]] },
      { bass: 44, notes: [56, 60, 63, 65, 70], melody: [[75, .7, 1.8, 37]] },
      { bass: 49, notes: [61, 65, 68, 72, 77], melody: [[73, .3, .95, 33], [72, 1.75, .9, 30]] },
      { bass: 37, notes: [61, 65, 68, 72, 75], melody: [[73, .55, 1.95, 39]] },
    ],
  },
  'misty-river': {
    bpm: 48, beatsPerBar: 3, pattern: [0, 1, 2, 3, 2, 1],
    bars: [
      { bass: 40, notes: [64, 67, 71, 74, 78], melody: [[79, .15, 1.25, 38], [83, 1.9, .65, 30]] },
      { bass: 45, notes: [69, 73, 76, 79, 83], melody: [[81, .55, 1.6, 36]] },
      { bass: 43, notes: [67, 71, 74, 78, 81], melody: [[78, .2, .9, 33], [76, 1.55, .95, 31]] },
      { bass: 47, notes: [71, 74, 78, 81, 85], melody: [[79, .6, 1.65, 37]] },
      { bass: 40, notes: [64, 67, 71, 74, 78], melody: [[83, .25, 1.2, 37], [81, 1.9, .7, 29]] },
      { bass: 45, notes: [69, 73, 76, 79, 83], melody: [[79, .65, 1.5, 35]] },
      { bass: 42, notes: [66, 69, 73, 76, 81], melody: [[76, .25, .9, 32], [74, 1.55, .9, 30]] },
      { bass: 40, notes: [64, 67, 71, 74, 78], melody: [[76, .5, 1.9, 37]] },
    ],
  },
  'quiet-lake': {
    bpm: 46, beatsPerBar: 4, pattern: [0, 1, 2, 3, 2, 4, 3, 1],
    bars: [
      { bass: 44, notes: [68, 72, 75, 79, 82], melody: [[84, .4, 2.1, 39], [82, 3.0, .7, 28]] },
      { bass: 39, notes: [63, 67, 70, 74, 77], melody: [[79, .65, 2.0, 35]] },
      { bass: 41, notes: [65, 68, 72, 75, 79], melody: [[80, .25, 1.1, 33], [84, 2.0, .9, 32]] },
      { bass: 46, notes: [70, 74, 77, 80, 84], melody: [[82, .6, 2.2, 38]] },
      { bass: 44, notes: [68, 72, 75, 79, 82], melody: [[87, .35, 1.7, 36], [84, 2.7, .8, 30]] },
      { bass: 39, notes: [63, 67, 70, 74, 79], melody: [[82, .75, 1.9, 35]] },
      { bass: 41, notes: [65, 68, 72, 75, 80], melody: [[80, .3, 1.2, 32], [79, 2.1, 1.0, 30]] },
      { bass: 44, notes: [68, 72, 75, 79, 82], melody: [[80, .65, 2.6, 37]] },
    ],
  },
}

function noteFrequency(midi: number): number {
  return 440 * Math.pow(2, (midi - 69) / 12)
}

function addPianoNote(
  context: AudioContext,
  bus: AudioNode,
  midi: number,
  start: number,
  beats: number,
  velocity: number,
  pan: number,
  beatSeconds: number,
): void {
  const duration = Math.max(.22, beats * beatSeconds)
  const fundamental = noteFrequency(midi)
  const peak = .074 * Math.min(1, velocity / 72)
  const filter = context.createBiquadFilter()
  filter.type = 'lowpass'
  filter.frequency.setValueAtTime(Math.min(3600, 2450 + midi * 13), start)
  filter.Q.value = .38
  const envelope = context.createGain()
  envelope.gain.setValueAtTime(.0001, start)
  envelope.gain.linearRampToValueAtTime(peak, start + .016)
  envelope.gain.exponentialRampToValueAtTime(Math.max(.0002, peak * .34), start + Math.min(.19, duration * .28))
  envelope.gain.exponentialRampToValueAtTime(.0001, start + duration + .36)
  const stereo = context.createStereoPanner()
  stereo.pan.setValueAtTime(Math.max(-.55, Math.min(.55, pan)), start)
  filter.connect(envelope)
  envelope.connect(stereo)
  stereo.connect(bus)

  const fundamentalOsc = context.createOscillator()
  fundamentalOsc.type = 'sine'
  fundamentalOsc.frequency.setValueAtTime(fundamental, start)
  fundamentalOsc.connect(filter)
  fundamentalOsc.start(start)
  fundamentalOsc.stop(start + duration + .4)

  // Restrained, slightly inharmonic partials suggest felt piano strings without
  // adding the brittle high-frequency attack of a bright bell or pluck.
  const second = context.createOscillator()
  const secondGain = context.createGain()
  second.type = 'sine'
  second.frequency.setValueAtTime(fundamental * 2.002, start)
  secondGain.gain.value = .16
  second.connect(secondGain)
  secondGain.connect(filter)
  second.start(start)
  second.stop(start + duration + .36)

  const third = context.createOscillator()
  const thirdGain = context.createGain()
  third.type = 'sine'
  third.frequency.setValueAtTime(fundamental * 3.006, start)
  thirdGain.gain.value = .035
  third.connect(thirdGain)
  thirdGain.connect(filter)
  third.start(start)
  third.stop(start + duration + .34)
}

function addWarmSustain(context: AudioContext, bus: AudioNode, midi: number, start: number, duration: number, velocity: number, pan: number): void {
  const oscillator = context.createOscillator()
  const envelope = context.createGain()
  const stereo = context.createStereoPanner()
  oscillator.type = 'sine'
  oscillator.frequency.setValueAtTime(noteFrequency(midi), start)
  const peak = .0048 * Math.min(1, velocity / 40)
  envelope.gain.setValueAtTime(.0001, start)
  envelope.gain.linearRampToValueAtTime(peak, start + .72)
  envelope.gain.setTargetAtTime(.0001, start + Math.max(.8, duration - .1), .42)
  stereo.pan.setValueAtTime(pan, start)
  oscillator.connect(envelope)
  envelope.connect(stereo)
  stereo.connect(bus)
  oscillator.start(start)
  oscillator.stop(start + duration + 1.25)
}

function scheduleComposition(context: AudioContext, bus: AudioNode, composition: Composition, phraseStart: number): void {
  const beatSeconds = 60 / composition.bpm
  const phraseBeats = composition.bars.length * composition.beatsPerBar
  for (let bar = 0; bar < composition.bars.length; bar += 1) {
    const harmony = composition.bars[bar]
    const start = phraseStart + bar * composition.beatsPerBar * beatSeconds
    const step = composition.beatsPerBar / composition.pattern.length

    // A low, unhurried foundation and a soft sustained inner harmony.
    addPianoNote(context, bus, harmony.bass, start, composition.beatsPerBar * .82, 23, 0, beatSeconds)
    if (bar % 2 === 1) addPianoNote(context, bus, harmony.bass + 7, start + beatSeconds * 2.05, .72, 15, .04, beatSeconds)
    harmony.notes.slice(1, 4).forEach((note, index) => {
      addWarmSustain(context, bus, note, start, composition.beatsPerBar * beatSeconds, 19 + (index === 1 ? 3 : 0), (index - 1) * .13)
    })

    // A slow, rolling left-hand figure; each miniature has its own contour.
    composition.pattern.forEach((chordIndex, index) => {
      const octave = index >= composition.pattern.length / 2 && index % 2 === 0 ? 12 : 0
      const midi = harmony.notes[chordIndex % harmony.notes.length] + octave
      const velocity = 29 + (index % 3) * 2
      addPianoNote(context, bus, midi, start + index * step * beatSeconds, step * 1.22, velocity, (index % 2 ? .12 : -.12), beatSeconds)
    })

    harmony.melody.forEach(([midi, offset, length, velocity], index) => {
      addPianoNote(context, bus, midi, start + offset * beatSeconds, length, velocity, index % 2 ? .12 : -.08, beatSeconds)
    })
  }
  // Keep the final chord breathing before the next quiet cycle begins.
  void phraseBeats
}

/** Starts one of three original, soft impressionist piano soundtracks. */
export async function startImpressionistBgm(trackId: BgmTrackId = 'moonlit-garden', initialVolume = .24): Promise<BgmController> {
  const composition = COMPOSITIONS[trackId] ?? COMPOSITIONS['moonlit-garden']
  const context = new AudioContext()
  await context.resume()

  const bus = context.createGain()
  const master = context.createGain()
  const softFilter = context.createBiquadFilter()
  const compressor = context.createDynamicsCompressor()
  softFilter.type = 'lowpass'
  softFilter.frequency.value = 3350
  softFilter.Q.value = .32
  compressor.threshold.value = -23
  compressor.knee.value = 20
  compressor.ratio.value = 1.8
  compressor.attack.value = .025
  compressor.release.value = .48

  const delayA = context.createDelay(1.4)
  const feedbackA = context.createGain()
  const wetA = context.createGain()
  const delayB = context.createDelay(1.8)
  const feedbackB = context.createGain()
  const wetB = context.createGain()
  delayA.delayTime.value = .39
  feedbackA.gain.value = .14
  wetA.gain.value = .115
  delayB.delayTime.value = .67
  feedbackB.gain.value = .09
  wetB.gain.value = .065

  bus.connect(softFilter)
  bus.connect(delayA)
  delayA.connect(feedbackA)
  feedbackA.connect(delayA)
  delayA.connect(wetA)
  wetA.connect(softFilter)
  bus.connect(delayB)
  delayB.connect(feedbackB)
  feedbackB.connect(delayB)
  delayB.connect(wetB)
  wetB.connect(softFilter)
  softFilter.connect(master)
  master.connect(compressor)
  compressor.connect(context.destination)

  const setVolume = (volume: number) => {
    const safe = Math.max(0, Math.min(.6, volume))
    master.gain.setTargetAtTime(safe * .72, context.currentTime, .32)
  }
  setVolume(initialVolume)

  let stopped = false
  let nextTimer: number | undefined
  const phraseSeconds = composition.bars.length * composition.beatsPerBar * (60 / composition.bpm)
  let nextStart = context.currentTime + .22
  const queueNext = () => {
    const scheduleAt = nextStart + phraseSeconds * .94
    const delayMs = Math.max(40, (scheduleAt - context.currentTime) * 1000)
    nextTimer = window.setTimeout(() => {
      if (stopped) return
      nextStart += phraseSeconds
      scheduleComposition(context, bus, composition, nextStart)
      queueNext()
    }, delayMs)
  }
  scheduleComposition(context, bus, composition, nextStart)
  queueNext()

  return {
    setVolume,
    stop: () => {
      if (stopped) return
      stopped = true
      if (nextTimer !== undefined) window.clearTimeout(nextTimer)
      master.gain.setTargetAtTime(.0001, context.currentTime, .42)
      window.setTimeout(() => { void context.close() }, 1500)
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
