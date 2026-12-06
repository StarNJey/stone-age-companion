import { useCallback, useEffect, useMemo, useRef, useState, type MouseEvent as ReactMouseEvent, type PointerEvent as ReactPointerEvent, type WheelEvent as ReactWheelEvent } from 'react'
import { Compass, Heart, Home, Map as MapIcon, MapPin, Pause, Play, Users, Flower2, Sun, Moon, Cloud, CloudRain, Star, X } from 'lucide-react'
import {
  MAP_H, MAP_W, MAP_HOME_OFFSET_X, MAP_HOME_OFFSET_Y, TILE_W, advanceCompanionMovement, getDayPhase, getWeatherForDay, loadGame, newGame, orderMove, saveGame, terrainAt, tickGame, NATURE_GUIDE, canObserveNature, observeNature, canStartCompanionHearthRest, startCompanionHearthRest, steerUnit,
  type GameState, type Unit, type Point, type Weather, type NatureSpecies, SAVE_KEY
} from './world'
import './game.css'

type Layout = { scale: number; offsetX: number; offsetY: number; width: number; height: number }
const emptyLayout: Layout = { scale: 1, offsetX: 0, offsetY: 0, width: 0, height: 0 }


// The world keeps its simple tile coordinates, but the display uses a 3/4 top-down
// projection rather than diamond-shaped strategy-game isometric tiles. This gives
// the scene a cozy 2.5D life-sim feel while keeping movement and pathfinding 2D.
const DEPTH_STEP = TILE_W * .78
const MIN_CAMERA_ZOOM = .02
function worldPerspective(y: number) {
  const depth = Math.max(0, Math.min(1, y / Math.max(1, MAP_H - 1)))
  return .86 + depth * .28
}
function iso(x: number, y: number) { return { x: (x + .5) * TILE_W, y: (y + .5) * DEPTH_STEP } }
function seeded(seed: number, x: number, y: number, salt = 0) { let v = Math.sin(seed * .00013 + x * 127.1 + y * 311.7 + salt * 74.7) * 43758.5453; return v - Math.floor(v) }
function tileColor(terrain: ReturnType<typeof terrainAt>, variation: number, season: GameState['season']): string {
  if (terrain === 'water') return variation > .5 ? '#7eb4b4' : '#6da4a9'
  if (season === '겨울') {
    if (terrain === 'shore') return variation > .5 ? '#d1c6aa' : '#c5b99d'
    if (terrain === 'forest') return variation > .5 ? '#84977a' : '#758a70'
    if (terrain === 'hill') return variation > .5 ? '#b5b09a' : '#a8a38d'
    return variation > .5 ? '#c6d1b2' : '#b8c6a5'
  }
  if (season === '가을') {
    if (terrain === 'forest') return variation > .5 ? '#a18a58' : '#92794e'
    if (terrain === 'meadow') return variation > .5 ? '#c8b978' : '#b9a96a'
  }
  if (terrain === 'shore') return variation > .5 ? '#d1b883' : '#c3a875'
  if (terrain === 'forest') return variation > .5 ? '#71945b' : '#64864f'
  if (terrain === 'hill') return variation > .5 ? '#aaa47a' : '#9b966e'
  if (terrain === 'meadow') return variation > .5 ? '#b8c982' : '#aabd76'
  return variation > .5 ? '#a3c47d' : '#94b66f'
}
function drawTreeEdgeFoliage(
  ctx: CanvasRenderingContext2D,
  treeWidth: number,
  treeHeight: number,
  seed: number,
  season: GameState['season'],
) {
  const palette = season === '가을'
    ? ['#9d8148', '#816b3f', '#ae8e50', '#b09a62']
    : season === '겨울'
      ? ['#71805b', '#607451', '#82906a', '#879675']
      : ['#6f984c', '#588a42', '#7ba451', '#8ab35b']
  // Rebuild a full, rounded outer crown beyond the tightly cropped right edge.
  // The clusters overlap each other so the silhouette reads as one continuous canopy.
  const edge = treeWidth / 2
  const clusters: Array<[number, number, number, number]> = [
    [edge - 3, -treeHeight * .76, 13, 12],
    [edge + 3, -treeHeight * .66, 16, 14],
    [edge + 8, -treeHeight * .54, 18, 15],
    [edge + 6, -treeHeight * .42, 16, 14],
    [edge + 1, -treeHeight * .30, 14, 12],
    [edge + 12, -treeHeight * .59, 10, 11],
    [edge + 18, -treeHeight * .49, 13, 12],
    [edge + 15, -treeHeight * .70, 11, 10],
  ]
  clusters.forEach(([x, y, rx, ry], index) => {
    const jitter = (seeded(seed, index, Math.floor(treeHeight), 8841) - .5) * 3
    ctx.fillStyle = 'rgba(34,65,37,.28)'
    ctx.beginPath(); ctx.ellipse(x + 1, y + 2, rx + 1.5, ry + 1.5, -.18, 0, Math.PI * 2); ctx.fill()
    const leaf = ctx.createRadialGradient(x - rx * .34, y - ry * .38, 1, x, y, Math.max(rx, ry) * 1.15)
    leaf.addColorStop(0, '#a8c978')
    leaf.addColorStop(.34, palette[index % palette.length])
    leaf.addColorStop(1, '#315c35')
    ctx.fillStyle = leaf
    ctx.beginPath(); ctx.ellipse(x + jitter, y, rx, ry, -.18, 0, Math.PI * 2); ctx.fill()
  })
}


function drawRockRightEdge(ctx: CanvasRenderingContext2D, seed: number) {
  // Extend the stone silhouette just beyond the source image so its right rim
  // reads as a rounded contour rather than a straight crop.
  const shade = seeded(seed, 4, 8, 8831)
  ctx.save()
  ctx.fillStyle = 'rgba(49,57,50,.34)'
  ctx.beginPath()
  ctx.moveTo(13, -12); ctx.quadraticCurveTo(20, -16, 24, -10)
  ctx.quadraticCurveTo(29, -5, 24, 1); ctx.quadraticCurveTo(18, 5, 11, 1)
  ctx.closePath(); ctx.fill()
  const stone = ctx.createLinearGradient(12, -15, 26, 4)
  stone.addColorStop(0, shade > .5 ? '#c6c5b8' : '#b6b8ae')
  stone.addColorStop(.52, '#858980')
  stone.addColorStop(1, '#555e54')
  ctx.fillStyle = stone
  ctx.beginPath()
  ctx.moveTo(11, -13); ctx.quadraticCurveTo(17, -18, 22, -13)
  ctx.quadraticCurveTo(28, -9, 25, -2); ctx.quadraticCurveTo(23, 3, 16, 2)
  ctx.quadraticCurveTo(11, -2, 11, -13); ctx.fill()
  ctx.fillStyle = 'rgba(241,239,222,.30)'
  ctx.beginPath(); ctx.ellipse(17, -12, 3.5, 1.7, -.25, 0, Math.PI * 2); ctx.fill()
  ctx.restore()
}

type AmbientAnimal = {
  id: string
  species: 'rabbit' | 'squirrel'
  x: number
  y: number
  phase: number
  fur: string
  accent: string
  waypoints: Point[]
  perchedOnTreeId?: string
}

function createAmbientAnimals(seed: number, nodes: GameState['nodes'], buildings: GameState['buildings']): AmbientAnimal[] {
  const result: AmbientAnimal[] = []
  const reserved = new Set<string>()
  const occupied = new Set([
    ...nodes.map((node) => `${node.x},${node.y}`),
    ...buildings.map((building) => `${building.x},${building.y}`),
  ])
  const specs: Array<{ species: AmbientAnimal['species']; fur: string; accent: string }> = [
    { species: 'rabbit', fur: '#ded5c3', accent: '#c58f91' },
    { species: 'squirrel', fur: '#a96f42', accent: '#e2bd87' },
  ]
  specs.forEach((spec, index) => {
    let chosen: Point | null = null
    let perchedOnTreeId: string | undefined
    if (spec.species === 'squirrel') {
      const nearbyTrees = nodes.filter((node) =>
        node.kind === 'tree' && node.amount > 0 &&
        Math.hypot(node.x - (MAP_HOME_OFFSET_X + 8), node.y - (MAP_HOME_OFFSET_Y + 11)) < 34
      )
      const treeCandidates = nearbyTrees.length ? nearbyTrees : nodes.filter((node) => node.kind === 'tree' && node.amount > 0)
      if (!treeCandidates.length) return
      const tree = treeCandidates[Math.floor(seeded(seed, 3, 7, 906) * treeCandidates.length)]
      chosen = { x: tree.x, y: tree.y }
      perchedOnTreeId = tree.id
    } else {
      for (let attempt = 0; attempt < 240 && !chosen; attempt += 1) {
        const nearVillage = index < 2
        const x = nearVillage
          ? MAP_HOME_OFFSET_X + 3 + Math.floor(seeded(seed, index * 31 + attempt, 17, 901) * 12)
          : 2 + Math.floor(seeded(seed, index * 23 + attempt, 37, 903) * (MAP_W - 4))
        const y = nearVillage
          ? MAP_HOME_OFFSET_Y + 6 + Math.floor(seeded(seed, index * 19 + attempt, 29, 902) * 10)
          : 2 + Math.floor(seeded(seed, index * 17 + attempt, 53, 904) * (MAP_H - 4))
        const terrain = terrainAt(x, y, seed)
        const key = `${x},${y}`
        if (terrain === 'water' || terrain === 'hill' || occupied.has(key) || reserved.has(key)) continue
        chosen = { x, y }
      }
    }
    if (!chosen) return
    reserved.add(`${chosen.x},${chosen.y}`)
    const waypoints: Point[] = [chosen]
    if (!perchedOnTreeId) {
      for (let step = 0; step < 5; step += 1) {
        let waypoint: Point | null = null
        for (let attempt = 0; attempt < 40 && !waypoint; attempt += 1) {
          const x = Math.max(1, Math.min(MAP_W - 2, chosen.x + Math.round((seeded(seed, index * 29 + step * 7 + attempt, 71, 921) - .5) * 5)))
          const y = Math.max(1, Math.min(MAP_H - 2, chosen.y + Math.round((seeded(seed, index * 31 + step * 11 + attempt, 73, 923) - .5) * 5)))
          const terrain = terrainAt(x, y, seed)
          const key = `${x},${y}`
          if (terrain === 'water' || terrain === 'hill' || occupied.has(key) || (waypoints.length && Math.abs(x - waypoints[waypoints.length - 1].x) + Math.abs(y - waypoints[waypoints.length - 1].y) > 2)) continue
          waypoint = { x, y }
        }
        if (waypoint) waypoints.push(waypoint)
      }
      if (waypoints.length > 2) waypoints.push(...waypoints.slice(1, -1).reverse())
    }
    result.push({
      id: `${spec.species}-${index}`,
      ...spec,
      ...chosen,
      waypoints,
      perchedOnTreeId,
      phase: seeded(seed, index * 13 + 1, index * 7 + 3, 907) * Math.PI * 2,
    })
  })
  return result
}

function ambientAnimalPosition(animal: AmbientAnimal, time: number): Point {
  const route = animal.waypoints.length > 1 ? animal.waypoints : [{ x: animal.x, y: animal.y }]
  const segmentDuration = animal.species === 'rabbit' ? 72 : 88
  const cycle = (time / 1000 + animal.phase) / segmentDuration
  const segment = Math.floor(cycle)
  const phase = cycle - segment
  const from = route[((segment % route.length) + route.length) % route.length]
  const to = route[((segment + 1) % route.length + route.length) % route.length]
  // Each little creature travels briefly, then pauses to sniff, groom or look around.
  const travel = Math.min(1, phase / (animal.species === 'rabbit' ? .075 : .06))
  const eased = travel * travel * (3 - 2 * travel)
  return {
    x: from.x + (to.x - from.x) * eased,
    y: from.y + (to.y - from.y) * eased,
  }
}

type AmbientButterfly = { tile: Point; screen: Point; phase: number }
type PendingNatureObservation = { species: NatureSpecies; target: Point; expiresAt: number; alreadyKnown: boolean }
type NatureMarker = { species: NatureSpecies; x: number; y: number }
type NatureEncounter = { species: NatureSpecies; characterId: 'aru' | 'ara'; alreadyKnown: boolean }
type WorldRenderIndex = {
  nodes: GameState['nodes']; buildings: GameState['buildings']; gardens: GameState['gardens']
  occupiedTiles: Set<string>; occupiedTreeTiles: Set<string>; nodesByChunk: Map<string, GameState['nodes']>
}
type AmbientBird = { tile: Point; screen: Point; phase: number }
type AmbientFirefly = { tile: Point; screen: Point; phase: number }
type WorldArtName = 'rabbit' | 'squirrel' | 'deer' | 'bird' | 'butterfly' | 'firefly' | 'tree' | 'rock' | 'hut' | 'campfire' | 'flower' | 'shrub' | 'fern' | 'stump' | 'fallen-log' | 'mushrooms'

function ambientButterflyPosition(seed: number, index: number, time: number): AmbientButterfly | null {
  const tx = 2 + Math.floor(seeded(seed, index * 7 + 2, index * 11 + 3, 233) * (MAP_W - 4))
  const ty = 2 + Math.floor(seeded(seed, index * 13 + 1, index * 5 + 6, 239) * (MAP_H - 4))
  const terrain = terrainAt(tx, ty, seed)
  if (terrain !== 'meadow' && terrain !== 'grass') return null
  const base = iso(tx, ty)
  const phase = time / (5200 + index * 360) + index * 1.2
  return {
    tile: { x: tx, y: ty },
    screen: { x: base.x + Math.sin(phase) * 3.5, y: base.y - 10 + Math.cos(phase * 1.3) * 1.4 },
    phase,
  }
}

function ambientBirdPosition(seed: number, index: number, time: number): AmbientBird {
  const progress = ((time / 92000 + index * .38) % 1 + 1) % 1
  const tx = MAP_HOME_OFFSET_X - 14 + progress * 28
  const ty = MAP_HOME_OFFSET_Y - 14 + index * 1.35 + Math.sin(progress * Math.PI * 2 + index) * .45
  const offset = seeded(seed, index * 17 + 5, index * 9 + 2, 931) * .8
  return { tile: { x: Math.round(tx), y: Math.round(ty) }, screen: iso(tx, ty), phase: time / 480 + index + offset }
}

function ambientFireflyPosition(seed: number, index: number, time: number): AmbientFirefly | null {
  const tx = 3 + seeded(seed, index * 5 + 2, index * 3 + 1, 721) * (MAP_W - 6)
  const ty = 3 + seeded(seed, index * 11 + 4, index * 7 + 2, 722) * (MAP_H - 6)
  const terrain = terrainAt(Math.floor(tx), Math.floor(ty), seed)
  if (terrain !== 'meadow' && terrain !== 'grass' && terrain !== 'shore') return null
  const phase = time / (4600 + index * 360) + index * 2
  const base = iso(tx, ty)
  return { tile: { x: Math.floor(tx), y: Math.floor(ty) }, screen: { x: base.x, y: base.y - 7 + Math.sin(time / 2600 + index) * .65 }, phase }
}

function drawAmbientAnimal(ctx: CanvasRenderingContext2D, animal: AmbientAnimal, time: number, sprite?: HTMLImageElement) {
  const pos = ambientAnimalPosition(animal, time)
  const perched = Boolean(animal.perchedOnTreeId)
  const p = iso(pos.x, pos.y)
  const t = time / 1000 + animal.phase
  const route = animal.waypoints.length > 1 ? animal.waypoints : [{ x: animal.x, y: animal.y }]
  const segmentDuration = animal.species === 'rabbit' ? 72 : 88
  const cycle = (time / 1000 + animal.phase) / segmentDuration
  const segment = Math.floor(cycle)
  const from = route[((segment % route.length) + route.length) % route.length]
  const to = route[((segment + 1) % route.length + route.length) % route.length]
  const moving = !perched && (cycle - segment) < (animal.species === 'rabbit' ? .075 : .06)
  const hop = perched ? Math.sin(t * .55) * .08 : animal.species === 'rabbit'
    ? (moving ? Math.max(0, Math.sin(t * 2.2)) * .55 : Math.sin(t * .32) * .08)
    : Math.sin(t * (moving ? 2.4 : .42)) * (moving ? .45 : .16)
  ctx.save()
  // The squirrel's anchor is the tree trunk, not an arbitrary ground tile.
  const branchSway = perched ? Math.sin(time * .55) * .45 : 0
  ctx.translate(p.x + (perched ? 12 + branchSway : 0), p.y + (perched ? -32 : hop))
  const perspective = worldPerspective(pos.y)
  ctx.scale(perspective, perspective)
  if (!perched && to.x < from.x) ctx.scale(-1, 1)
  if (perched) {
    // A branch grows out from the trunk to the squirrel's feet, so it reads
    // as a real perch instead of an animal hovering in the crown.
    ctx.strokeStyle = '#4e3829'; ctx.lineWidth = 5; ctx.lineCap = 'round'
    ctx.beginPath(); ctx.moveTo(-15, 4); ctx.quadraticCurveTo(-5, -1, 13, 4); ctx.stroke()
    ctx.strokeStyle = '#967047'; ctx.lineWidth = 1.5
    ctx.beginPath(); ctx.moveTo(-11, 2); ctx.quadraticCurveTo(-1, -1, 10, 3); ctx.stroke()
    ctx.strokeStyle = '#5c402e'; ctx.lineWidth = 1
    ctx.beginPath(); ctx.moveTo(3, 3); ctx.lineTo(7, -3); ctx.stroke()
  } else {
    ctx.fillStyle = 'rgba(17,25,18,.27)'
    ctx.beginPath(); ctx.ellipse(0, 5, animal.species === 'rabbit' ? 9 : 10, 3.4, 0, 0, Math.PI * 2); ctx.fill()
  }
  if (sprite?.complete && sprite.naturalWidth > 0) {
    const h = animal.species === 'rabbit' ? 42 : 46
    const w = h * sprite.naturalWidth / sprite.naturalHeight
    ctx.drawImage(sprite, -w / 2, -h + 4, w, h)
    ctx.restore()
    return
  }
  if (animal.species === 'rabbit') {
    ctx.fillStyle = animal.fur
    ctx.beginPath(); ctx.ellipse(-1, -1, 7.4, 4.7, -.14, 0, Math.PI * 2); ctx.fill()
    ctx.beginPath(); ctx.ellipse(5, -5.1, 4.5, 4, .12, 0, Math.PI * 2); ctx.fill()
    ctx.beginPath(); ctx.ellipse(3.8, -10, 1.65, 5.6, -.24, 0, Math.PI * 2); ctx.ellipse(7.5, -9.7, 1.55, 5.2, .2, 0, Math.PI * 2); ctx.fill()
    ctx.fillStyle = animal.accent
    ctx.beginPath(); ctx.ellipse(3.8, -10.1, .68, 3.8, -.24, 0, Math.PI * 2); ctx.ellipse(7.5, -9.8, .62, 3.4, .2, 0, Math.PI * 2); ctx.fill()
    ctx.fillStyle = '#f0e6d2'; ctx.beginPath(); ctx.arc(-8, -1, 2.1, 0, Math.PI * 2); ctx.fill()
    ctx.fillStyle = '#3b3028'; ctx.beginPath(); ctx.arc(6.4, -5.8, .78, 0, Math.PI * 2); ctx.fill()
    ctx.fillStyle = '#b77d77'; ctx.beginPath(); ctx.arc(9.1, -4.1, .9, 0, Math.PI * 2); ctx.fill()
    ctx.strokeStyle = '#78624d'; ctx.lineWidth = 1.1; ctx.lineCap = 'round'
    ctx.beginPath(); ctx.moveTo(-3, 2); ctx.lineTo(-4.4, 5); ctx.moveTo(3, 2); ctx.lineTo(4, 5); ctx.stroke()
    ctx.strokeStyle = 'rgba(255,245,225,.48)'; ctx.lineWidth = .8
    ctx.beginPath(); ctx.arc(-2, -2.2, 2.8, 3.4, 5.3); ctx.stroke()
  } else {
    const sway = Math.sin(t * .55) * .55
    ctx.lineCap = 'round'; ctx.lineJoin = 'round'
    ctx.strokeStyle = '#67472f'; ctx.lineWidth = 5.4
    ctx.beginPath(); ctx.moveTo(-3, -2); ctx.bezierCurveTo(-14, -8, -13 + sway, -20, -5, -19); ctx.bezierCurveTo(2, -18, 0, -10, -5, -10); ctx.stroke()
    ctx.strokeStyle = animal.fur; ctx.lineWidth = 4.1
    ctx.beginPath(); ctx.moveTo(-3, -2); ctx.bezierCurveTo(-14, -8, -13 + sway, -20, -5, -19); ctx.bezierCurveTo(2, -18, 0, -10, -5, -10); ctx.stroke()
    ctx.fillStyle = animal.accent; ctx.beginPath(); ctx.ellipse(-8, -16, 2.2, 3.5, -.4, 0, Math.PI * 2); ctx.fill()
    ctx.fillStyle = animal.fur; ctx.beginPath(); ctx.ellipse(-1, -1, 6.5, 7.1, -.2, 0, Math.PI * 2); ctx.fill()
    ctx.beginPath(); ctx.arc(5, -8.1, 4.1, 0, Math.PI * 2); ctx.fill()
    ctx.beginPath(); ctx.moveTo(2, -11); ctx.lineTo(2.8, -15); ctx.lineTo(5.2, -11); ctx.closePath(); ctx.fill()
    ctx.fillStyle = animal.accent; ctx.beginPath(); ctx.moveTo(3.1, -12); ctx.lineTo(3.2, -14); ctx.lineTo(4.4, -11.8); ctx.closePath(); ctx.fill()
    ctx.fillStyle = '#f2e4ca'; ctx.beginPath(); ctx.ellipse(5.4, -5.5, 2.2, 2.8, 0, 0, Math.PI * 2); ctx.fill()
    ctx.fillStyle = '#302820'; ctx.beginPath(); ctx.arc(6.1, -8.3, .75, 0, Math.PI * 2); ctx.fill()
    ctx.strokeStyle = '#704a31'; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(-1, 4); ctx.lineTo(-2, 7); ctx.moveTo(3, 3); ctx.lineTo(4, 7); ctx.stroke()
    ctx.fillStyle = '#b18a58'; ctx.beginPath(); ctx.arc(1.5, -2.2, 1.2, 0, Math.PI * 2); ctx.fill()
  }
  ctx.restore()
}

function createNatureMarkers(seed: number): NatureMarker[] {
  const markers: NatureMarker[] = []
  const occupied = new Set<string>()
  const centerX = MAP_HOME_OFFSET_X + 8
  const centerY = MAP_HOME_OFFSET_Y + 11
  for (let index = 0; index < NATURE_GUIDE.length; index += 1) {
    const entry = NATURE_GUIDE[index]
    let chosen: Point | null = null
    for (let attempt = 0; attempt < 180 && !chosen; attempt += 1) {
      const ring = 4 + Math.floor(index / 4) * 2.4 + attempt * .12
      const angle = index * 2.399963 + seeded(seed, index + attempt * 7, 31, 9801) * .8
      const radius = ring + seeded(seed, index * 5 + attempt, 43, 9802) * 1.5
      const x = Math.max(2, Math.min(MAP_W - 3, Math.round(centerX + Math.cos(angle) * radius)))
      const y = Math.max(2, Math.min(MAP_H - 3, Math.round(centerY + Math.sin(angle) * radius)))
      const terrain = terrainAt(x, y, seed)
      const key = `${x},${y}`
      if (occupied.has(key) || terrain === 'water' || terrain === 'hill') continue
      chosen = { x, y }
      occupied.add(key)
    }
    if (chosen) markers.push({ species: entry.species, ...chosen })
  }
  return markers
}

function natureGreeting(species: NatureSpecies, characterId: 'aru' | 'ara'): string {
  const lines: Record<NatureSpecies, { aru: string; ara: string }> = {
    deer: { aru: '우와, 사슴이다! 안녕, 천천히 풀을 먹어. 우리는 멀리서 조용히 볼게!', ara: '어머, 사슴이야! 정말 우아하다. 놀라지 않게 살금살금 인사하자!' },
    rabbit: { aru: '토끼야, 안녕! 귀가 쫑긋쫑긋 움직이는 게 정말 귀여워!', ara: '꺄, 숲토끼다! 폭신폭신해 보여. 맛있는 풀 많이 먹어!' },
    squirrel: { aru: '다람쥐 안녕! 도토리를 꼭 안고 있네. 볼이 통통해서 귀여워!', ara: '우와, 다람쥐다! 나무 위에서 만나다니 신기해. 반가워!' },
    bird: { aru: '작은 새야 안녕! 예쁜 목소리로 노래해 줘!', ara: '와아, 새가 날아왔어! 작은 날개가 바쁘게 움직이네!' },
    sparrow: { aru: '참새다! 짹짹 안녕! 작고 동그란 모습이 귀여워!', ara: '어머, 참새들이 모였어! 무슨 이야기를 나누고 있을까?' },
    magpie: { aru: '까치야 안녕! 반짝이는 깃털과 긴 꼬리가 멋지다!', ara: '우와, 까치다! 좋은 소식을 가져온 것처럼 반가워!' },
    duck: { aru: '청둥오리 안녕! 물 위를 둥실둥실 떠가는 모습이 멋져!', ara: '꽥꽥, 오리다! 물결을 살살 가르며 헤엄치네!' },
    kingfisher: { aru: '물총새다! 파란 깃털이 보석처럼 반짝여. 정말 예뻐!', ara: '와, 물총새야! 물가를 쌩 하고 날아가는 모습이 신기해!' },
    butterfly: { aru: '나비야 안녕! 날개를 팔랑팔랑, 꽃 구경 같이 할래?', ara: '와아, 나비다! 알록달록 날개가 꽃잎처럼 예뻐!' },
    firefly: { aru: '반딧불이 안녕! 작은 별이 풀숲에 내려온 것 같아!', ara: '어머, 반짝반짝 빛나! 밤길을 밝혀줘서 고마워!' },
    grasshopper: { aru: '메뚜기야 안녕! 긴 다리로 폴짝 뛰는 게 대단해!', ara: '앗, 풀잎 위에 메뚜기다! 어디까지 점프할 수 있을까?' },
    ladybug: { aru: '무당벌레다! 빨간 등에 까만 점이 콕콕, 정말 귀여워!', ara: '우와, 무당벌레야! 손가락 끝에 살짝 앉아 줄래?' },
    stagBeetle: { aru: '사슴벌레다! 멋진 집게 턱을 가졌네. 안녕!', ara: '와, 사슴벌레! 나무 위 작은 용사처럼 멋지다!' },
    honeybee: { aru: '꿀벌아 안녕! 꽃가루 모으느라 바쁘구나. 조심히 다녀!', ara: '윙윙, 꿀벌이다! 꽃들을 도와줘서 고마워!' },
    rhinocerosBeetle: { aru: '장수풍뎅이다! 작은 뿔이 멋져. 만나서 반가워!', ara: '우와, 장수풍뎅이! 갑옷처럼 반짝이는 등이 멋지다!' },
    wildflower: { aru: '들꽃아 안녕! 작은 꽃잎이 햇빛을 받아 반짝반짝해!', ara: '예쁜 들꽃을 찾았어! 바람에 살랑이는 모습이 참 좋아!' },
    herb: { aru: '향기 풀을 찾았다! 가까이 오니 싱그러운 냄새가 나!', ara: '우와, 향기로운 풀이야! 우리 곁에서 오래 자라렴!' },
    sunflower: { aru: '해바라기다! 나보다 훨씬 크네. 햇님을 보고 있구나!', ara: '와아, 커다란 노란 꽃! 얼굴처럼 활짝 웃는 것 같아!' },
    dandelion: { aru: '민들레야 안녕! 하얀 씨앗을 후- 불면 어디로 날아갈까?', ara: '어머, 민들레 홀씨다! 바람을 타고 멀리 여행하겠네!' },
    forsythia: { aru: '개나리다! 노란 꽃이 봄 햇살처럼 환하게 피었어!', ara: '우와, 개나리꽃! 가지마다 노란 별이 달린 것 같아!' },
    rose: { aru: '장미야 안녕! 꽃잎이 겹겹이 포개져 정말 예쁘다!', ara: '향긋한 장미다! 조심조심 가까이에서 구경하자!' },
    venusFlytrap: { aru: '파리지옥이다! 잎이 작은 입처럼 생겼네. 정말 신기해!', ara: '어머, 잎이 덫이라고? 식물도 이렇게 특별하구나!' },
    sundew: { aru: '끈끈이주걱이다! 잎의 반짝이는 방울이 보석 같아!', ara: '우와, 이슬방울 같은 끈끈이가 있어! 신기한 식물이야!' },
    fish: { aru: '물고기 안녕! 물속에서 반짝반짝 헤엄치는구나!', ara: '와, 물고기다! 맑은 물에서 꼬리를 살랑살랑 흔드네!' },
  }
  return lines[species][characterId]
}

type SkyPlayState = {
  activeMs: number
  nextMeteorAt: number
  meteorPending: boolean
  meteorStartAt: number | null
}

function readSkyPlayState(seed: number): SkyPlayState {
  const empty: SkyPlayState = { activeMs: 0, nextMeteorAt: 60 * 60 * 1000, meteorPending: false, meteorStartAt: null }
  if (typeof window === 'undefined') return empty
  try {
    const raw = window.localStorage.getItem(`${SAVE_KEY}:sky-play:${seed}`)
    if (!raw) return empty
    const saved = JSON.parse(raw) as Partial<SkyPlayState>
    const activeMs = Number.isFinite(saved.activeMs) ? Math.max(0, saved.activeMs as number) : 0
    return {
      activeMs,
      nextMeteorAt: Number.isFinite(saved.nextMeteorAt) && (saved.nextMeteorAt as number) > activeMs
        ? saved.nextMeteorAt as number
        : (Math.floor(activeMs / (60 * 60 * 1000)) + 1) * 60 * 60 * 1000,
      meteorPending: Boolean(saved.meteorPending),
      meteorStartAt: typeof saved.meteorStartAt === 'number' ? saved.meteorStartAt : null,
    }
  } catch {
    return empty
  }
}

function writeSkyPlayState(seed: number, state: SkyPlayState) {
  if (typeof window === 'undefined') return
  try { window.localStorage.setItem(`${SAVE_KEY}:sky-play:${seed}`, JSON.stringify(state)) } catch { /* Sky animation timing is optional save data. */ }
}

export default function GameView() {
  const [game, setGame] = useState<GameState>(() => {
    const loaded = loadGame()
    // Older saves focused the anonymous player marker; the new life-sim view opens on Aru.
    return loaded.selectedUnit === 'player' && loaded.units.some((unit) => unit.id === 'aru')
      ? { ...loaded, selectedUnit: 'aru' }
      : loaded
  })
  const [paused, setPaused] = useState(false)
  const [kidTab, setKidTab] = useState<'friends' | 'decorate' | 'discover'>('friends')
  const [kidPanelOpen, setKidPanelOpen] = useState(false)
  const [showParentPanel, setShowParentPanel] = useState(false)
  const [mapOverview, setMapOverview] = useState(false)
  const [cameraZoom, setCameraZoom] = useState(1)
  const [toast, setToast] = useState('가고 싶은 곳을 눌러 이동해요.')
  const [saveState, setSaveState] = useState<'saved' | 'error'>('saved')
  const [natureEncounter, setNatureEncounter] = useState<NatureEncounter | null>(null)
  const canvasRef = useRef<HTMLCanvasElement | null>(null)
  const layoutRef = useRef<Layout>(emptyLayout)
  const stateRef = useRef(game)
  const characterImagesRef = useRef<Record<'aru' | 'ara', HTMLImageElement | null>>({ aru: null, ara: null })
  const companionSpritesRef = useRef<Record<'aru' | 'ara', Record<string, HTMLImageElement>>>({ aru: {}, ara: {} })
  const worldArtRef = useRef<Partial<Record<WorldArtName, HTMLImageElement>>>({})
  const cameraZoomRef = useRef(1)
  const canvasPointersRef = useRef<Map<number, { x: number; y: number }>>(new Map())
  const pinchStartRef = useRef({ distance: 0, zoom: 1 })
  const suppressCanvasTapUntilRef = useRef(0)
  const pendingAnimalObservationRef = useRef<PendingNatureObservation | null>(null)
  const worldRenderIndexRef = useRef<WorldRenderIndex | null>(null)
  const visualUnitsRef = useRef<Record<string, { x: number; y: number }>>({})
  const facingRef = useRef<Record<string, number>>({ aru: 1, ara: 1 })
  const animationTimeRef = useRef(0)
  const initialSkyPlayRef = useRef(readSkyPlayState(game.seed))
  const skyPlaySeedRef = useRef(game.seed)
  const activePlayTimeRef = useRef(initialSkyPlayRef.current.activeMs)
  const lastActiveFrameRef = useRef<number | null>(null)
  const nextMeteorAtRef = useRef(initialSkyPlayRef.current.nextMeteorAt)
  const meteorPendingRef = useRef(initialSkyPlayRef.current.meteorPending)
  const meteorStartAtRef = useRef<number | null>(initialSkyPlayRef.current.meteorStartAt)
  const lastSkySaveAtRef = useRef(initialSkyPlayRef.current.activeMs)

  useEffect(() => {
    if (skyPlaySeedRef.current === game.seed) return
    const saved = readSkyPlayState(game.seed)
    skyPlaySeedRef.current = game.seed
    activePlayTimeRef.current = saved.activeMs
    nextMeteorAtRef.current = saved.nextMeteorAt
    meteorPendingRef.current = saved.meteorPending
    meteorStartAtRef.current = saved.meteorStartAt
    lastSkySaveAtRef.current = saved.activeMs
    lastActiveFrameRef.current = null
  }, [game.seed])
  useEffect(() => {
    stateRef.current = game
    const timer = window.setTimeout(() => setSaveState(saveGame(game) ? 'saved' : 'error'), 700)
    return () => window.clearTimeout(timer)
  }, [game])
  useEffect(() => {
    const saveLatest = () => { saveGame(stateRef.current) }
    window.addEventListener('pagehide', saveLatest)
    return () => window.removeEventListener('pagehide', saveLatest)
  }, [])
  useEffect(() => { cameraZoomRef.current = cameraZoom }, [cameraZoom])
  useEffect(() => {
    if (showParentPanel || game.calmScene !== false) return
    setGame((prev) => prev.calmScene !== false ? prev : ({
      ...prev,
      calmScene: true,
      autoWork: false,
      companionAutonomy: false,
      units: prev.units.map((unit) => ({ ...unit, path: [], targetId: null, order: 'idle' as const, progress: 0, companionTask: undefined, companionTaskTarget: undefined, ambientText: undefined, ambientUntilTick: undefined })),
    }))
  }, [showParentPanel, game.calmScene])
  useEffect(() => {
    const aru = new Image(); aru.src = '/characters/aru/expressions/neutral.webp'
    const ara = new Image(); ara.src = '/characters/ara/expressions/neutral.webp'
    characterImagesRef.current = { aru, ara }
    const spriteNames = ['idle', 'walk-a', 'walk-b', 'look-left', 'look-right', 'wave', 'sit', 'inspect', 'confident']
    const spriteSets: Record<'aru' | 'ara', Record<string, HTMLImageElement>> = { aru: {}, ara: {} }
    // Both characters use the same runtime loader. Missing optional Ara poses
    // silently fall back to her approved portrait until the art files are added.
    for (const character of ['aru', 'ara'] as const) for (const name of spriteNames) {
      const image = new Image()
      image.onerror = () => { delete spriteSets[character][name] }
      image.src = `/characters/${character}/sprites/${name}.webp`
      spriteSets[character][name] = image
    }
    companionSpritesRef.current = spriteSets
    const optionalArtPaths: Record<WorldArtName, string> = {
      rabbit: '/art/creatures/rabbit.webp', squirrel: '/art/creatures/squirrel.webp', deer: '/art/creatures/deer.webp',
      bird: '/art/creatures/bird.webp', butterfly: '/art/creatures/butterfly.webp', firefly: '/art/creatures/firefly.webp',
      tree: '/art/environment/tree.webp', rock: '/art/environment/rock.webp', hut: '/art/environment/hut.webp',
      campfire: '/art/environment/campfire.webp', flower: '/art/environment/flower.webp',
      shrub: '/art/environment/props/shrub.webp', fern: '/art/environment/props/fern.webp',
      stump: '/art/environment/props/stump.webp', 'fallen-log': '/art/environment/props/fallen-log.webp',
      mushrooms: '/art/environment/props/mushrooms.webp',
    }
    for (const [name, path] of Object.entries(optionalArtPaths) as Array<[WorldArtName, string]>) {
      const image = new Image()
      image.onerror = () => { delete worldArtRef.current[name] }
      image.src = path
      worldArtRef.current[name] = image
    }
  }, [])
  useEffect(() => {
    // Opening a menu, journal, or overview pauses the simulation: children can
    // explore the controls without the world advancing while they decide.
    if (paused || kidPanelOpen || mapOverview || showParentPanel) return
    const timer = window.setInterval(() => {
      // The play view uses one calm simulation speed; parents no longer need a speed control.
      if (document.visibilityState === 'visible') setGame((current) => tickGame(current, 1))
    }, 1750)
    return () => window.clearInterval(timer)
  }, [paused, kidPanelOpen, mapOverview, showParentPanel])

  useEffect(() => {
    if (!game.calmScene || paused || kidPanelOpen || mapOverview || showParentPanel) return
    const timer = window.setInterval(() => {
      if (document.visibilityState === 'visible') setGame((current) => advanceCompanionMovement(current))
    }, 360)
    return () => window.clearInterval(timer)
  }, [game.calmScene, paused, kidPanelOpen, mapOverview, showParentPanel])

  const selectedUnit = game.units.find((unit) => unit.id === game.selectedUnit) ?? game.units[0]
  const dayPhase = getDayPhase(game.tick)
  const gameWeather: Weather = getWeatherForDay(game.seed, game.day)
  const weatherLabel = gameWeather === 'rainy' ? '비 오는 날' : gameWeather === 'cloudy' ? '흐린 날' : '맑은 날'
  const isNight = dayPhase === '밤'
  const roadSignature = game.buildings.filter((building) => building.progress >= 100).map((building) => `${building.id}:${building.kind}:${building.x}:${building.y}`).join('|')
  const villageRoads = useMemo(() => getVillageRoads(game), [game.seed, roadSignature])
  const ambientAnimals = useMemo(() => createAmbientAnimals(game.seed, game.nodes, game.buildings), [game.seed, game.nodes, game.buildings])
  const natureMarkers = useMemo(() => createNatureMarkers(game.seed), [game.seed])

  const drawWorld = useCallback(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const bounds = canvas.getBoundingClientRect()
    const dpr = Math.min(window.devicePixelRatio || 1, 2)
    const width = Math.max(1, Math.floor(bounds.width))
    const height = Math.max(1, Math.floor(bounds.height))
    if (canvas.width !== Math.floor(width * dpr) || canvas.height !== Math.floor(height * dpr)) {
      canvas.width = Math.floor(width * dpr)
      canvas.height = Math.floor(height * dpr)
    }
    const ctx = canvas.getContext('2d')
    if (!ctx) return
    const desktop = width > 760
    const current = stateRef.current
    const mapWidth = MAP_W * TILE_W
    const mapHeight = MAP_H * DEPTH_STEP
    const xMin = 0
    const xMax = mapWidth
    let scale: number
    let offsetX: number
    let offsetY: number

    if (mapOverview) {
      // The overview is an intentional map mode, not the default play camera.
      const availableWidth = width - 20
      scale = Math.min((availableWidth - 8) / mapWidth, (height - 170) / mapHeight, desktop ? 1.14 : .95)
      offsetX = width / 2 - ((xMin + xMax) / 2) * scale
      offsetY = Math.max(72, (height - mapHeight * scale) / 2 - 8)
    } else {
      // Close, character-following camera: show a small, legible part of the valley.
      const focusUnit = current.units.find((unit) => unit.id === current.selectedUnit) ?? current.units.find((unit) => unit.id === 'aru') ?? current.units[0]
      const focusVisual = focusUnit ? (visualUnitsRef.current[focusUnit.id] ?? focusUnit) : { x: MAP_HOME_OFFSET_X + 8, y: MAP_HOME_OFFSET_Y + 11 }
      const focusPoint = iso(focusVisual.x, focusVisual.y)
      const mobileScale = Math.max(1.38, Math.min(1.62, width / 390 * 1.52))
      // A medium-wide follow camera keeps both companions and their surroundings visible.
      scale = (desktop ? 1.48 : mobileScale) * cameraZoom
      offsetX = width * .5 - focusPoint.x * scale
      // Keep the companion slightly below center so nearby terrain remains visible in front.
      offsetY = height * (desktop ? .64 : .65) - focusPoint.y * scale
    }

    const worldLeft = -offsetX / scale
    const worldRight = (width - offsetX) / scale
    const worldTop = -offsetY / scale
    const worldBottom = (height - offsetY) / scale
    // Include several rows above the screen because tree canopies are much taller than their tile.
    const renderMinX = Math.max(0, Math.floor(worldLeft / TILE_W) - 4)
    const renderMaxX = Math.min(MAP_W - 1, Math.ceil(worldRight / TILE_W) + 4)
    const renderMinY = Math.max(0, Math.floor(worldTop / DEPTH_STEP) - 9)
    const renderMaxY = Math.min(MAP_H - 1, Math.ceil(worldBottom / DEPTH_STEP) + 4)
    const layout = { scale, offsetX, offsetY, width, height }
    layoutRef.current = layout
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    const bg = ctx.createLinearGradient(0, 0, width, height)
    bg.addColorStop(0, '#789c72'); bg.addColorStop(.48, '#688d68'); bg.addColorStop(1, '#456a56')
    ctx.fillStyle = bg; ctx.fillRect(0, 0, width, height)
    ctx.save(); ctx.translate(offsetX, offsetY); ctx.scale(scale, scale)
    const poly = (x: number, y: number) => {
      const p = iso(x, y)
      ctx.beginPath()
      // Deliberately overlap neighboring ground fills. Sub-pixel gaps can appear
      // when the camera scale and device-pixel ratio are fractional.
      ctx.rect(p.x - TILE_W / 2 - 1.6, p.y - DEPTH_STEP / 2 - 1.6, TILE_W + 3.2, DEPTH_STEP + 3.2)
    }
    // Scenic trees and small natural details are presentation-only: they do not
    // create harvest nodes, block paths, or change the saved game state.
    let renderIndex = worldRenderIndexRef.current
    if (!renderIndex || renderIndex.nodes !== current.nodes || renderIndex.buildings !== current.buildings || renderIndex.gardens !== current.gardens) {
      const occupiedTiles = new Set<string>()
      const occupiedTreeTiles = new Set<string>()
      const nodesByChunk = new Map<string, GameState['nodes']>()
      const addOccupied = (x: number, y: number) => occupiedTiles.add(`${x},${y}`)
      for (const node of current.nodes) {
        addOccupied(node.x, node.y)
        if (node.kind === 'tree' && node.amount > 0) occupiedTreeTiles.add(`${node.x},${node.y}`)
        const chunkKey = `${Math.floor(node.x / 16)},${Math.floor(node.y / 16)}`
        const bucket = nodesByChunk.get(chunkKey)
        if (bucket) bucket.push(node)
        else nodesByChunk.set(chunkKey, [node])
      }
      for (const building of current.buildings) addOccupied(building.x, building.y)
      for (const garden of current.gardens ?? []) addOccupied(garden.x, garden.y)
      renderIndex = { nodes: current.nodes, buildings: current.buildings, gardens: current.gardens, occupiedTiles, occupiedTreeTiles, nodesByChunk }
      worldRenderIndexRef.current = renderIndex
    }
    const { occupiedTiles, occupiedTreeTiles, nodesByChunk } = renderIndex
    const visibleNodes: GameState['nodes'] = []
    for (let chunkY = Math.floor(renderMinY / 16); chunkY <= Math.floor(renderMaxY / 16); chunkY += 1) {
      for (let chunkX = Math.floor(renderMinX / 16); chunkX <= Math.floor(renderMaxX / 16); chunkX += 1) {
        const bucket = nodesByChunk.get(`${chunkX},${chunkY}`)
        if (!bucket) continue
        for (const node of bucket) {
          if (node.x >= renderMinX && node.x <= renderMaxX && node.y >= renderMinY && node.y <= renderMaxY) visibleNodes.push(node)
        }
      }
    }
    visibleNodes.sort((a, b) => a.y - b.y)
    const perchedTreeIds = new Set(ambientAnimals.map((animal) => animal.perchedOnTreeId).filter((id): id is string => Boolean(id)))
    const scenicTreePoints: Point[] = []

    // A soft, square-grid woodland seen from a high 3/4 camera. Ground seams are
    // deliberately subtle; the eye should read one continuous garden, not a board.
    for (let sum = renderMinX + renderMinY; sum <= renderMaxX + renderMaxY; sum += 1) {
      const startY = Math.max(renderMinY, sum - renderMaxX)
      const endY = Math.min(renderMaxY, sum - renderMinX)
      for (let y = startY; y <= endY; y += 1) {
        const x = sum - y
        const terrain = terrainAt(x, y, current.seed)
        const p = iso(x, y)
        poly(x, y)
        const baseColor = tileColor(terrain, .75, current.season)
        ctx.fillStyle = baseColor
        ctx.fill()
        // Keep the ground surface calm and readable; only occasional material
        // details are drawn below, instead of speckles and patches on every tile.
        if (terrain === 'water') {
          if (seeded(current.seed, x, y, 98) > .68) {
            const ripple = Math.sin(animationTimeRef.current / 2800 + x * .7 + y * .4) * .8
            ctx.strokeStyle = 'rgba(188,220,206,.18)'; ctx.lineWidth = .7
            ctx.beginPath(); ctx.moveTo(p.x - 7 + ripple, p.y - 2); ctx.quadraticCurveTo(p.x, p.y - 3.8, p.x + 7 + ripple, p.y - 2); ctx.stroke()
          }
        } else if (terrain === 'meadow' || terrain === 'grass') {
          const speck = seeded(current.seed, x, y, 55)
          if (speck > .84) {
            ctx.strokeStyle = terrain === 'meadow' ? 'rgba(222,211,139,.22)' : 'rgba(198,211,143,.14)'
            ctx.lineWidth = .8
            for (let blade = 0; blade < 2; blade += 1) {
              const bx = p.x - 13 + blade * 10 + (speck - .5) * 3
              ctx.beginPath(); ctx.moveTo(bx, p.y + 5); ctx.quadraticCurveTo(bx - 1, p.y + 1, bx + 1, p.y - 3 - blade % 2); ctx.stroke()
            }
          }
          if (terrain === 'meadow' && speck > .91) {
            ctx.fillStyle = 'rgba(239,220,157,.65)'; ctx.beginPath(); ctx.arc(p.x + 5, p.y - 3, 1.1, 0, Math.PI * 2); ctx.fill()
          }
        } else if (terrain === 'hill' && seeded(current.seed, x, y, 64) > .90) {
          ctx.fillStyle = 'rgba(44,49,38,.18)'; ctx.beginPath(); ctx.ellipse(p.x + 4, p.y + 1, 5, 2, -.2, 0, Math.PI * 2); ctx.fill()
          ctx.fillStyle = 'rgba(204,196,160,.26)'; ctx.beginPath(); ctx.moveTo(p.x - 4, p.y + 1); ctx.lineTo(p.x - 1, p.y - 4); ctx.lineTo(p.x + 2, p.y); ctx.closePath(); ctx.fill()
        } else if (terrain === 'shore' && seeded(current.seed, x, y, 76) > .84) {
          ctx.fillStyle = 'rgba(220,209,169,.35)'; ctx.beginPath(); ctx.ellipse(p.x - 4, p.y + 1, 2.4, 1.1, .3, 0, Math.PI * 2); ctx.fill()
          ctx.beginPath(); ctx.ellipse(p.x + 5, p.y - 2, 1.5, .8, -.2, 0, Math.PI * 2); ctx.fill()
        }
        if (current.season === '겨울' && terrain !== 'water' && seeded(current.seed, x, y, 92) > .93) {
          ctx.fillStyle = 'rgba(238,239,220,.46)'; ctx.beginPath(); ctx.arc(p.x - 5, p.y - 2, 1.8, 0, Math.PI * 2); ctx.fill()
          ctx.beginPath(); ctx.arc(p.x + 4, p.y + 2, 1.1, 0, Math.PI * 2); ctx.fill()
        }
      }
    }

    // One continuous lighting wash for the whole floor replaces per-tile gradients,
    // so adjacent tiles of the same material share the same light and shade.
    const groundLighting = ctx.createLinearGradient(0, 0, 0, MAP_H * DEPTH_STEP)
    groundLighting.addColorStop(0, 'rgba(255,255,255,.045)')
    groundLighting.addColorStop(.52, 'rgba(255,255,255,0)')
    groundLighting.addColorStop(1, 'rgba(20,31,24,.075)')
    ctx.fillStyle = groundLighting
    ctx.fillRect(renderMinX * TILE_W - TILE_W, renderMinY * DEPTH_STEP - DEPTH_STEP * 2, (renderMaxX - renderMinX + 3) * TILE_W, (renderMaxY - renderMinY + 5) * DEPTH_STEP)

    // Blend unlike ground materials across a broad transition zone, not a sharp edge.
    const blendWidth = 14
    for (let y = renderMinY; y <= renderMaxY; y += 1) {
      for (let x = renderMinX; x <= renderMaxX; x += 1) {
        const terrain = terrainAt(x, y, current.seed)
        const point = iso(x, y)
        const baseColor = tileColor(terrain, .75, current.season)
        const left = point.x - TILE_W / 2
        const right = point.x + TILE_W / 2
        const top = point.y - DEPTH_STEP / 2
        const bottom = point.y + DEPTH_STEP / 2

        if (x + 1 < MAP_W) {
          const nextTerrain = terrainAt(x + 1, y, current.seed)
          if (nextTerrain !== terrain) {
            const nextColor = tileColor(nextTerrain, .75, current.season)
            const gradient = ctx.createLinearGradient(right - blendWidth, 0, right + blendWidth, 0)
            gradient.addColorStop(0, baseColor)
            gradient.addColorStop(1, nextColor)
            ctx.fillStyle = gradient
            ctx.fillRect(right - blendWidth, top - 1.6, blendWidth * 2, DEPTH_STEP + 3.2)
          }
        }

        if (y + 1 < MAP_H) {
          const nextTerrain = terrainAt(x, y + 1, current.seed)
          if (nextTerrain !== terrain) {
            const nextColor = tileColor(nextTerrain, .75, current.season)
            const gradient = ctx.createLinearGradient(0, bottom - blendWidth, 0, bottom + blendWidth)
            gradient.addColorStop(0, baseColor)
            gradient.addColorStop(1, nextColor)
            ctx.fillStyle = gradient
            ctx.fillRect(left - 1.6, bottom - blendWidth, TILE_W + 3.2, blendWidth * 2)
          }
        }
      }
    }

    // Fill the clearing and forest edges with the existing approved environment art.
    // These details are deterministic for a world seed and remain purely visual.
    const scenicTreeKeys = new Set(scenicTreePoints.map((tree) => `${tree.x},${tree.y}`))
    const treeArtForScenery = worldArtRef.current.tree
    const flowerArtForScenery = worldArtRef.current.flower
    const rockArtForScenery = worldArtRef.current.rock
    for (let y = Math.max(1, renderMinY); y <= Math.min(MAP_H - 2, renderMaxY); y += 1) {
      for (let x = Math.max(1, renderMinX); x <= Math.min(MAP_W - 2, renderMaxX); x += 1) {
        const key = `${x},${y}`
        const terrain = terrainAt(x, y, current.seed)
        const roll = seeded(current.seed, x, y, 1221)
        if (terrain === 'forest' && !occupiedTiles.has(key) && !occupiedTreeTiles.has(key) && roll > .86) {
          scenicTreePoints.push({ x, y })
        }
        if (!occupiedTiles.has(key)) {
          const p = iso(x, y)
          const detailRoll = seeded(current.seed, x, y, 1222)
          if (current.season !== '겨울' && flowerArtForScenery?.complete && flowerArtForScenery.naturalWidth > 0 &&
            ((terrain === 'meadow' && detailRoll > .80) || (terrain === 'grass' && detailRoll > .997))) {
            const h = 25 + seeded(current.seed, x, y, 1223) * 8
            const w = h * flowerArtForScenery.naturalWidth / flowerArtForScenery.naturalHeight
            const sway = Math.sin(animationTimeRef.current / 1850 + x * .8 + y * .6) * .018
            ctx.save()
            ctx.translate(p.x, p.y + 2)
            const perspective = worldPerspective(y)
            ctx.scale(perspective, perspective)
            ctx.rotate(sway)
            ctx.globalAlpha = .88
            ctx.drawImage(flowerArtForScenery, -w / 2, -h + 3, w, h)
            ctx.restore()
          }
          if (rockArtForScenery?.complete && rockArtForScenery.naturalWidth > 0 &&
            (terrain === 'shore' || terrain === 'hill') && seeded(current.seed, x, y, 1224) > .94) {
            const size = 17 + seeded(current.seed, x, y, 1225) * 7
            const w = size * rockArtForScenery.naturalWidth / rockArtForScenery.naturalHeight
            ctx.save()
            ctx.translate(p.x + (seeded(current.seed, x, y, 1226) - .5) * 12, p.y + 3)
            const perspective = worldPerspective(y)
            ctx.scale(perspective, perspective)
            ctx.globalAlpha = .84
            ctx.drawImage(rockArtForScenery, -w / 2, -size * .62, w, size * .62)
            ctx.restore()
          }
        }
      }
    }
    if (treeArtForScenery?.complete && treeArtForScenery.naturalWidth > 0) {
      for (const tree of scenicTreePoints) {
        const p = iso(tree.x, tree.y)
        const sway = Math.sin(animationTimeRef.current / 1650 + tree.x * .8 + tree.y) * 1.05
        ctx.save()
        ctx.translate(p.x + sway, p.y - 3)
        const perspective = worldPerspective(tree.y) * .82
        ctx.scale(perspective, perspective)
        ctx.rotate(Math.sin(animationTimeRef.current / 2100 + tree.x + tree.y) * .012)
        ctx.fillStyle = 'rgba(17,29,21,.24)'
        ctx.beginPath(); ctx.ellipse(0, 7, 17, 6, 0, 0, Math.PI * 2); ctx.fill()
        const treeHeight = 111
        const treeWidth = treeHeight * treeArtForScenery.naturalWidth / treeArtForScenery.naturalHeight * 1.08
        drawTreeEdgeFoliage(ctx, treeWidth, treeHeight, seeded(current.seed, tree.x, tree.y, 8852), current.season)
        ctx.drawImage(treeArtForScenery, -treeWidth / 2, -106, treeWidth, treeHeight)
        ctx.restore()
      }
    }

    // Small butterflies drift over meadows in spring and summer; they can be approached and observed.
    if (current.season === '봄' || current.season === '여름') {
      for (let i = 0; i < 1; i += 1) {
        const butterfly = ambientButterflyPosition(current.seed, i, animationTimeRef.current)
        if (!butterfly) continue
        const { x: bx, y: by } = butterfly.screen
        const phase = butterfly.phase
        const wing = 1.2 + Math.abs(Math.sin(phase * 2.4)) * 1.8
        ctx.save(); ctx.translate(bx, by); ctx.rotate(Math.sin(phase) * .22)
        const butterflyArt = worldArtRef.current.butterfly
        if (butterflyArt?.complete && butterflyArt.naturalWidth > 0) {
          const h = 22; const w = h * butterflyArt.naturalWidth / butterflyArt.naturalHeight
          ctx.drawImage(butterflyArt, -w / 2, -h / 2, w, h)
        } else {
          ctx.fillStyle = ['#d8bd8e', '#c99eaa', '#b9b68a', '#b6a7ce'][i % 4]
          ctx.beginPath(); ctx.ellipse(-2, 0, wing, 2.1, -.38, 0, Math.PI * 2); ctx.ellipse(2, 0, wing, 2.1, .38, 0, Math.PI * 2); ctx.fill()
          ctx.strokeStyle = 'rgba(68,61,49,.5)'; ctx.lineWidth = .55; ctx.beginPath(); ctx.moveTo(0,-1); ctx.lineTo(0,2); ctx.stroke()
        }
        ctx.restore()
      }
    }
    // Fireflies softly glow near grass and water on warm evenings; they are collectible observations.
    const dayPhase = getDayPhase(current.tick)
    if ((current.season === '여름' || current.season === '가을') && (dayPhase === '저녁' || dayPhase === '밤')) {
      for (let i = 0; i < 1; i += 1) {
        const firefly = ambientFireflyPosition(current.seed, i, animationTimeRef.current)
        if (!firefly) continue
        const pulse = .38 + (Math.sin(firefly.phase) + 1) * .18
        ctx.save(); ctx.globalAlpha = pulse; ctx.shadowColor = '#f5ec9c'; ctx.shadowBlur = 7
        const fireflyArt = worldArtRef.current.firefly
        if (fireflyArt?.complete && fireflyArt.naturalWidth > 0) ctx.drawImage(fireflyArt, firefly.screen.x - 5, firefly.screen.y - 6, 10, 12)
        else { ctx.fillStyle = 'rgba(240,239,155,1)'; ctx.beginPath(); ctx.arc(firefly.screen.x, firefly.screen.y, 1.35, 0, Math.PI * 2); ctx.fill() }
        ctx.restore()
      }
    }

    // Small birds glide above the river during morning and daytime.
    if (dayPhase === '아침' || dayPhase === '낮') {
      for (let i = 0; i < 1; i += 1) {
        const bird = ambientBirdPosition(current.seed, i, animationTimeRef.current)
        const { x, y } = bird.screen
        const wing = Math.sin(bird.phase) * 1.7
        const birdArt = worldArtRef.current.bird
        if (birdArt?.complete && birdArt.naturalWidth > 0) {
          const h = 18; const w = h * birdArt.naturalWidth / birdArt.naturalHeight
          ctx.drawImage(birdArt, x - w / 2, y - h / 2, w, h)
        } else {
          ctx.strokeStyle = 'rgba(247,241,218,.78)'; ctx.lineWidth = 1.25; ctx.lineCap = 'round'
          ctx.beginPath(); ctx.moveTo(x - 4, y); ctx.quadraticCurveTo(x - 1, y - 3 - wing, x, y); ctx.quadraticCurveTo(x + 2, y - 3 + wing, x + 4, y); ctx.stroke()
        }
      }
    }

    // Organic footpaths connect the hearth with homes, fields and workshops.
    // They are derived from completed buildings and do not consume resources.
    for (const road of villageRoads) {
      const points = road.map((point) => iso(point.x, point.y))
      if (points.length < 2) continue
      ctx.save()
      ctx.lineCap = 'round'; ctx.lineJoin = 'round'
      ctx.beginPath(); points.forEach((point, index) => index === 0 ? ctx.moveTo(point.x, point.y + 2) : ctx.lineTo(point.x, point.y + 2))
      if (showParentPanel) {
        ctx.strokeStyle = 'rgba(42,37,27,.28)'; ctx.lineWidth = 10; ctx.stroke()
        ctx.beginPath(); points.forEach((point, index) => index === 0 ? ctx.moveTo(point.x, point.y + 1) : ctx.lineTo(point.x, point.y + 1))
        ctx.strokeStyle = 'rgba(180,151,103,.42)'; ctx.lineWidth = 5.5; ctx.stroke()
        ctx.setLineDash([2, 7]); ctx.lineWidth = 1.2; ctx.strokeStyle = 'rgba(225,205,163,.25)'; ctx.stroke(); ctx.setLineDash([])
      } else {
        ctx.shadowColor = 'rgba(71,53,34,.20)'; ctx.shadowBlur = 5; ctx.strokeStyle = 'rgba(113,83,52,.50)'; ctx.lineWidth = 17; ctx.stroke()
        ctx.shadowBlur = 0; ctx.strokeStyle = 'rgba(190,157,111,.46)'; ctx.lineWidth = 13; ctx.stroke()
        ctx.strokeStyle = 'rgba(230,205,161,.22)'; ctx.lineWidth = 1.5; ctx.stroke()
      }
      ctx.restore()
    }

    // Borderlands: subtle rings show neighboring resource regions and current access status.
    if (showParentPanel) for (const territory of (current.territories ?? [])) {
      const centers: Record<string, Point> = {
        'west-river': { x: MAP_HOME_OFFSET_X + 23, y: MAP_HOME_OFFSET_Y + 10 },
        'northeast-hills': { x: MAP_HOME_OFFSET_X + 3.5, y: MAP_HOME_OFFSET_Y + 4 },
        'south-coast': { x: MAP_HOME_OFFSET_X + 4, y: MAP_HOME_OFFSET_Y + 16 },
      }
      const center = centers[territory.id]
      if (!center) continue
      const p = iso(center.x, center.y)
      const color = territory.access === 'local' ? 'rgba(231,196,123,.68)' : territory.access === 'shared' || territory.access === 'contested' ? 'rgba(139,193,157,.68)' : 'rgba(183,194,164,.34)'
      ctx.save(); ctx.beginPath(); ctx.ellipse(p.x, p.y, 108, 57, 0, 0, Math.PI * 2)
      ctx.fillStyle = territory.access === 'shared' || territory.access === 'contested' ? 'rgba(115,164,126,.035)' : 'rgba(229,214,171,.018)'; ctx.fill()
      ctx.strokeStyle = color; ctx.lineWidth = 1.25; ctx.setLineDash(territory.access === 'local' ? [7, 4] : [2, 7]); ctx.stroke(); ctx.setLineDash([])
      ctx.fillStyle = 'rgba(13,22,18,.72)'; ctx.beginPath(); ctx.roundRect(p.x - 38, p.y - 8, 76, 13, 4); ctx.fill()
      ctx.fillStyle = '#efe3c9'; ctx.font = 'bold 7px sans-serif'; ctx.textAlign = 'center'; ctx.fillText(territory.name, p.x, p.y + 1)
      ctx.restore()
    }

    // Selected villager route preview, drawn as soft stepping stones.
    const activeUnit = current.units.find((unit) => unit.id === current.selectedUnit)
    if (showParentPanel && activeUnit?.path.length) {
      const visual = visualUnitsRef.current[activeUnit.id] ?? activeUnit
      const route = [iso(visual.x, visual.y), ...activeUnit.path.map((point) => iso(point.x, point.y))]
      ctx.save(); ctx.strokeStyle = 'rgba(250,220,163,.58)'; ctx.lineWidth = 2; ctx.setLineDash([3, 5])
      ctx.beginPath(); route.forEach((point, index) => index === 0 ? ctx.moveTo(point.x, point.y) : ctx.lineTo(point.x, point.y)); ctx.stroke()
      ctx.setLineDash([])
      route.slice(1).forEach((point, index) => { ctx.fillStyle = `rgba(255,226,174,${Math.max(.18,.55-index*.035)})`; ctx.beginPath(); ctx.arc(point.x, point.y, Math.max(1.5,3-index*.045), 0, Math.PI*2); ctx.fill() })
      ctx.restore()
    }

    // Resources.
    for (const node of visibleNodes) {
      if (node.amount <= 0) continue
      if ((node.kind === 'copper' || node.kind === 'tin') && current.era === '신석기 정착기') continue
      if (node.kind === 'iron' && current.era !== '초기 철기') continue
      const p = iso(node.x, node.y)
      ctx.save(); ctx.translate(p.x, p.y - 3)
      const nodePerspective = worldPerspective(node.y)
      ctx.scale(nodePerspective, nodePerspective)
      if (node.kind === 'tree') {
        ctx.fillStyle = 'rgba(17,29,21,.4)'; ctx.beginPath(); ctx.ellipse(0, 8, 14, 5.5, 0, 0, Math.PI * 2); ctx.fill()
        const treeArt = worldArtRef.current.tree
        if (treeArt?.complete && treeArt.naturalWidth > 0) {
          const sway = Math.sin(animationTimeRef.current / 1500 + node.x * .8 + node.y) * .7
          ctx.translate(sway, 0)
          const treeHeight = 132
          const treeWidth = treeHeight * treeArt.naturalWidth / treeArt.naturalHeight * 1.08
          drawTreeEdgeFoliage(ctx, treeWidth, treeHeight, seeded(current.seed, node.x, node.y, 8851), current.season)
          ctx.drawImage(treeArt, -treeWidth / 2, -124, treeWidth, treeHeight)
        } else {
          // Rounded trunk with a lit left edge and darker right edge.
          const trunk = ctx.createLinearGradient(-5, 0, 5, 0)
          trunk.addColorStop(0, '#785238'); trunk.addColorStop(.34, '#bd8750'); trunk.addColorStop(.72, '#98633d'); trunk.addColorStop(1, '#63452f')
          ctx.fillStyle = trunk
          ctx.beginPath(); ctx.moveTo(-5, 1); ctx.quadraticCurveTo(-4, -10, -3, -20); ctx.lineTo(4, -20); ctx.quadraticCurveTo(5, -8, 6, 2); ctx.closePath(); ctx.fill()
          ctx.fillStyle = 'rgba(232,185,119,.42)'; ctx.fillRect(-3.2, -15, 1.6, 13)
          const sway = Math.sin(animationTimeRef.current / 1500 + node.x * .8 + node.y) * .7
          ctx.translate(sway, 0)
          ctx.scale(1.32, 1.14)
          const canopy = current.season === '가을'
            ? ['#657d43', '#9d8148', '#816b3f', '#ae8e50', '#596f3d', '#947947']
            : current.season === '겨울' ? ['#52674b', '#71805b', '#607451', '#82906a', '#52674b', '#72815d']
            : ['#477b3e', '#6f984c', '#588a42', '#7ba451', '#3f7139', '#699348']
          const lobes: Array<[number,number,number]> = [[0,-25,15],[-12,-18,12],[12,-17,13],[-5,-8,12],[10,-7,11],[-18,-8,8],[18,-8,8]]
          // A soft canopy shadow gives the foliage volume, even before the final tree art arrives.
          ctx.fillStyle = 'rgba(29,54,31,.18)'; ctx.beginPath(); ctx.ellipse(1, -8, 25, 15, 0, 0, Math.PI * 2); ctx.fill()
          lobes.forEach(([ox, oy, radius], index) => {
            const shade = ctx.createRadialGradient(ox - radius * .32, oy - radius * .38, 1, ox, oy, radius * 1.1)
            shade.addColorStop(0, index % 2 ? '#a5c875' : '#add17c')
            shade.addColorStop(.32, canopy[index % canopy.length])
            shade.addColorStop(1, '#315c35')
            ctx.fillStyle = shade; ctx.beginPath(); ctx.arc(ox, oy, radius, 0, Math.PI * 2); ctx.fill()
            ctx.strokeStyle = 'rgba(224,239,178,.13)'; ctx.lineWidth = 1
            ctx.beginPath(); ctx.arc(ox - 1, oy - 1.5, radius * .72, 3.55, 5.18); ctx.stroke()
          })
          ctx.fillStyle = 'rgba(244,235,185,.14)'; ctx.beginPath(); ctx.ellipse(-8, -29, 7, 3.1, -.45, 0, Math.PI * 2); ctx.fill()
        }
      } else if (node.kind === 'berry') {
        ctx.fillStyle = '#476a3b'; ctx.beginPath(); ctx.ellipse(0, 0, 9, 5, 0, 0, Math.PI * 2); ctx.fill()
        for (const [x, y] of [[-5,-2],[1,-4],[5,0],[-1,2]] as number[][]) { ctx.fillStyle = '#a64d50'; ctx.beginPath(); ctx.arc(x,y,1.8,0,Math.PI*2); ctx.fill() }
      } else if (node.kind === 'deer') {
        const deerTime = animationTimeRef.current / 1000 + node.x * .71 + node.y
        const grazing = Math.sin(deerTime * .42) > .48
        const step = Math.sin(deerTime * 3.2) * (grazing ? .25 : 1.05)
        const headDip = grazing ? 4 + Math.max(0, Math.sin(deerTime * 2.1)) * 1.7 : Math.sin(deerTime * .8) * .45
        ctx.fillStyle = 'rgba(25,35,26,.3)'; ctx.beginPath(); ctx.ellipse(0, 7, 11, 4, 0, 0, Math.PI * 2); ctx.fill()
        const deerArt = worldArtRef.current.deer
        if (deerArt?.complete && deerArt.naturalWidth > 0) {
          ctx.drawImage(deerArt, -22, -34 + headDip * .25, 44, 39)
        } else {
          ctx.fillStyle = '#a77c4c'; ctx.beginPath(); ctx.ellipse(0, 0, 8, 4.6, -.15, 0, Math.PI * 2); ctx.fill()
          ctx.beginPath(); ctx.arc(8, -3 + headDip, 3, 0, Math.PI * 2); ctx.fill()
          ctx.strokeStyle = '#5a412d'; ctx.lineWidth = 1.3; ctx.beginPath(); ctx.moveTo(-5, 2); ctx.lineTo(-6 - step, 8); ctx.moveTo(3,2); ctx.lineTo(4 + step,8); ctx.stroke()
          ctx.fillStyle = '#d7b77a'; ctx.beginPath(); ctx.arc(-8, -1, 2, 0, Math.PI * 2); ctx.fill()
          ctx.strokeStyle = '#d0b98e'; ctx.beginPath(); ctx.moveTo(8,-5 + headDip); ctx.lineTo(6,-10 + headDip); ctx.lineTo(4,-11 + headDip); ctx.moveTo(8,-5 + headDip); ctx.lineTo(10,-10 + headDip); ctx.lineTo(12,-11 + headDip); ctx.stroke()
        }
      } else if (node.kind === 'stone' || node.kind === 'clay' || node.kind === 'copper' || node.kind === 'tin' || node.kind === 'iron') {
        const c = node.kind === 'clay' ? '#a87958' : node.kind === 'copper' ? '#a66a46' : node.kind === 'tin' ? '#a9b3ad' : node.kind === 'iron' ? '#4d5555' : '#90948b'
        ctx.fillStyle = 'rgba(21,27,25,.3)'; ctx.beginPath(); ctx.ellipse(0, 5, 11, 4, 0, 0, Math.PI * 2); ctx.fill()
        const rockArt = worldArtRef.current.rock
        if (rockArt?.complete && rockArt.naturalWidth > 0) {
          drawRockRightEdge(ctx, seeded(current.seed, node.x, node.y, 8849))
          ctx.drawImage(rockArt, -22, -25, 44, 33)
        }
        else {
          ctx.fillStyle = c; ctx.beginPath(); ctx.moveTo(-10,3); ctx.lineTo(-7,-4); ctx.lineTo(-1,-8); ctx.lineTo(7,-5); ctx.lineTo(10,2); ctx.lineTo(3,5); ctx.closePath(); ctx.fill()
          ctx.fillStyle = 'rgba(255,255,255,.2)'; ctx.beginPath(); ctx.moveTo(-6,-3); ctx.lineTo(-1,-7); ctx.lineTo(3,-4); ctx.closePath(); ctx.fill()
        }
      } else if (node.kind === 'fish') {
        ctx.fillStyle = 'rgba(206,228,205,.7)'; ctx.beginPath(); ctx.ellipse(0, 0, 6, 2.5, 0, 0, Math.PI * 2); ctx.fill(); ctx.beginPath(); ctx.moveTo(-5,0); ctx.lineTo(-10,-3); ctx.lineTo(-10,3); ctx.closePath(); ctx.fill()
      }
      ctx.restore()
      if (selectedNode === node.id) { ctx.strokeStyle = 'rgba(255,236,190,.9)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.ellipse(p.x, p.y + 5, 16, 8, 0, 0, Math.PI * 2); ctx.stroke() }
      if (showParentPanel) {
        ctx.fillStyle = 'rgba(16,25,21,.72)'; ctx.beginPath(); ctx.roundRect(p.x - 9, p.y + 8, 18, 9, 4); ctx.fill()
        ctx.fillStyle = '#f5ead4'; ctx.font = '7px sans-serif'; ctx.textAlign = 'center'; ctx.fillText(String(node.amount), p.x, p.y + 15)
      }
    }

    // Depth-sorted scene props and characters. Each object is painted according to
    // its ground contact point, so a friend can pass behind a hut or in front of a tree.
    const sceneUnits = showParentPanel
      ? current.units.slice().sort((a, b) => a.y - b.y)
      : current.units.filter((unit) => unit.id === 'aru' || unit.id === 'ara').sort((a, b) => a.y - b.y)
    const depthItems: Array<{ depth: number; order: number; draw: () => void }> = []

    // Decorative forest props are generated from the world seed, not saved as
    // game objects. They only occupy empty natural tiles and never block movement.
    const scenicProps: Array<{ x: number; y: number; kind: 'shrub' | 'fern' | 'stump' | 'fallen-log' | 'mushrooms' }> = []
    for (let y = Math.max(1, renderMinY); y <= Math.min(MAP_H - 2, renderMaxY); y += 1) {
      for (let x = Math.max(1, renderMinX); x <= Math.min(MAP_W - 2, renderMaxX); x += 1) {
        const key = `${x},${y}`
        if (occupiedTiles.has(key)) continue
        if (scenicTreeKeys.has(key)) continue
        // Keep this layout independent of character positions. Culling props near
        // moving units makes bushes and logs blink out, then pop back into view.
        const terrain = terrainAt(x, y, current.seed)
        const roll = seeded(current.seed, x, y, 3301)
        let kind: 'shrub' | 'fern' | 'stump' | 'fallen-log' | 'mushrooms' | undefined
        if (terrain === 'forest') {
          if (roll < .11) kind = 'fern'
          else if (roll < .19) kind = 'shrub'
          else if (roll < .24 && current.season !== '겨울') kind = 'mushrooms'
          else if (roll < .27) kind = 'stump'
        } else if (terrain === 'meadow') {
          if (roll < .075) kind = 'shrub'
          else if (roll < .13 && current.season !== '겨울') kind = 'mushrooms'
          else if (roll < .17) kind = 'fern'
        } else if (terrain === 'grass') {
          if (roll < .055) kind = 'shrub'
          else if (roll < .09) kind = 'fern'
        } else if (terrain === 'shore') {
          const nearWater = [[x - 1, y], [x + 1, y], [x, y - 1], [x, y + 1]]
            .some(([nx, ny]) => terrainAt(nx, ny, current.seed) === 'water')
          if (nearWater && roll < .12) kind = 'fallen-log'
          else if (nearWater && roll < .17) kind = 'stump'
        }
        if (kind) scenicProps.push({ x, y, kind })
      }
    }
    for (const prop of scenicProps) {
      depthItems.push({ depth: prop.y, order: 1, draw: () => {
        const art = worldArtRef.current[prop.kind]
        if (!art?.complete || art.naturalWidth <= 0) return
        const p = iso(prop.x, prop.y)
        const baseHeight = prop.kind === 'fern' ? 55 : prop.kind === 'shrub' ? 48 : prop.kind === 'stump' ? 43 : prop.kind === 'fallen-log' ? 32 : 34
        const height = baseHeight * (.88 + seeded(current.seed, prop.x, prop.y, 3302) * .22)
        const width = height * art.naturalWidth / art.naturalHeight
        ctx.save()
        ctx.translate(p.x + (seeded(current.seed, prop.x, prop.y, 3303) - .5) * 5, p.y + 3)
        const perspective = worldPerspective(prop.y)
        ctx.scale(perspective, perspective)
        ctx.fillStyle = 'rgba(18,28,19,.22)'
        ctx.beginPath(); ctx.ellipse(0, 4, Math.max(8, width * .28), 4.2, 0, 0, Math.PI * 2); ctx.fill()
        ctx.globalAlpha = .96
        ctx.drawImage(art, -width / 2, -height + 4, width, height)
        ctx.restore()
      } })
    }

    for (const marker of natureMarkers) {
      if (marker.x < renderMinX || marker.x > renderMaxX || marker.y < renderMinY || marker.y > renderMaxY) continue
      depthItems.push({ depth: marker.y, order: 1.7, draw: () => {
        const entry = NATURE_GUIDE.find((item) => item.species === marker.species)
        if (!entry) return
        const p = iso(marker.x, marker.y)
        const isPlant = ['wildflower', 'herb', 'sunflower', 'dandelion', 'forsythia', 'rose', 'venusFlytrap', 'sundew'].includes(marker.species)
        const size = isPlant ? 21 : 22
        ctx.save()
        ctx.translate(p.x, p.y - 8)
        const perspective = worldPerspective(marker.y)
        ctx.scale(perspective, perspective)
        ctx.fillStyle = isPlant ? 'rgba(255,242,207,.76)' : 'rgba(242,247,223,.72)'
        ctx.beginPath(); ctx.ellipse(0, 0, 13, 10, 0, 0, Math.PI * 2); ctx.fill()
        ctx.shadowColor = 'rgba(26,34,20,.3)'; ctx.shadowBlur = 3
        ctx.font = `${size}px "Apple Color Emoji","Segoe UI Emoji",sans-serif`
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle'
        ctx.fillText(entry.icon, 0, 0)
        ctx.restore()
      } })
    }

    for (const building of current.buildings) {
      if (building.x < renderMinX || building.x > renderMaxX || building.y < renderMinY || building.y > renderMaxY) continue
      depthItems.push({ depth: building.y, order: 0, draw: () => {
        drawBuilding(ctx, building, buildingNames[building.kind])
        if (showParentPanel && building.kind === 'hut' && building.progress >= 100 && building.householdId) {
          const p = iso(building.x, building.y)
          ctx.fillStyle = 'rgba(20,27,21,.78)'; ctx.beginPath(); ctx.arc(p.x + 17, p.y - 25, 6, 0, Math.PI * 2); ctx.fill()
          ctx.fillStyle = '#efc18d'; ctx.font = '8px sans-serif'; ctx.textAlign = 'center'; ctx.fillText('⌂', p.x + 17, p.y - 22)
        }
      } })
    }

    for (const garden of (current.gardens ?? [])) {
      if (garden.x < renderMinX || garden.x > renderMaxX || garden.y < renderMinY || garden.y > renderMaxY) continue
      depthItems.push({ depth: garden.y, order: 1, draw: () => {
        const p = iso(garden.x, garden.y)
        const bloom = .45 + garden.growth / 180
        ctx.save(); ctx.translate(p.x, p.y)
        const gardenPerspective = worldPerspective(garden.y)
        ctx.scale(gardenPerspective, gardenPerspective)
        ctx.fillStyle = 'rgba(32,42,28,.24)'; ctx.beginPath(); ctx.ellipse(0, 5, 14, 5.5, 0, 0, Math.PI * 2); ctx.fill()
        if (garden.kind === 'waterlily') {
          ctx.fillStyle = 'rgba(104,157,151,.52)'; ctx.beginPath(); ctx.ellipse(0, 1, 13, 5, 0, 0, Math.PI * 2); ctx.fill()
          for (let i = 0; i < 3; i += 1) { const x = -7 + i * 7; ctx.fillStyle = '#7caa81'; ctx.beginPath(); ctx.ellipse(x, -1, 4, 2.2, -.3, 0, Math.PI * 2); ctx.fill(); ctx.fillStyle = garden.growth > 55 ? '#f1c8d9' : '#c8d6a5'; ctx.beginPath(); ctx.arc(x + 1, -3, 2.2 * bloom, 0, Math.PI * 2); ctx.fill() }
        } else {
          const stemColor = garden.kind === 'herb' ? '#759766' : garden.kind === 'berry' ? '#688953' : '#73945e'
          for (let i = 0; i < 5; i += 1) {
            const x = -10 + i * 5
            const height = (4 + seeded(current.seed, garden.x + i, garden.y, 601) * 4) * bloom
            ctx.strokeStyle = stemColor; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(x, 4); ctx.quadraticCurveTo(x - 1, 0, x + (i % 2 ? 2 : -2), -height); ctx.stroke()
            ctx.fillStyle = garden.kind === 'herb' ? '#8ba66d' : '#7d9f62'; ctx.beginPath(); ctx.ellipse(x + (i % 2 ? 3 : -3), 1 - height * .45, 3, 1.5, i % 2 ? .4 : -.4, 0, Math.PI * 2); ctx.fill()
            if (garden.kind === 'wildflower' && garden.growth > 20) {
              const colors = ['#f1d69a', '#e9b8c1', '#d9c4ed', '#f2e7d1']
              ctx.fillStyle = colors[i % colors.length]; ctx.beginPath(); ctx.arc(x + (i % 2 ? 2 : -2), -height, 2.3 * bloom, 0, Math.PI * 2); ctx.fill()
              ctx.fillStyle = '#e6bd69'; ctx.beginPath(); ctx.arc(x + (i % 2 ? 2 : -2), -height, .75, 0, Math.PI * 2); ctx.fill()
            } else if (garden.kind === 'berry' && garden.growth > 65 && i % 2 === 0) {
              ctx.fillStyle = '#a75569'; ctx.beginPath(); ctx.arc(x + 1, -height + 1, 1.7, 0, Math.PI * 2); ctx.fill()
            }
          }
        }
        const flowerArt = garden.kind === 'wildflower' ? worldArtRef.current.flower : undefined
        if (flowerArt?.complete && flowerArt.naturalWidth > 0) {
          const h = 34 * bloom
          const w = h * flowerArt.naturalWidth / flowerArt.naturalHeight
          ctx.drawImage(flowerArt, -w / 2, -h + 3, w, h)
        }
        ctx.restore()
      } })
    }

    for (const animal of ambientAnimals) {
      const animalPoint = ambientAnimalPosition(animal, animationTimeRef.current)
      depthItems.push({ depth: animalPoint.y, order: 2, draw: () => drawAmbientAnimal(ctx, animal, animationTimeRef.current, worldArtRef.current[animal.species]) })
    }
    for (const unit of sceneUnits) {
      const visual = visualUnitsRef.current[unit.id] ?? unit
      depthItems.push({ depth: visual.y, order: 3, draw: () => drawUnit(ctx, unit, unit.id === current.selectedUnit) })
    }
    depthItems.sort((a, b) => a.depth - b.depth || a.order - b.order)
    for (const item of depthItems) item.draw()

    // Foreground canopy occlusion uses the exact same transform as the base tree.
    // Only the top 78% of the same image is redrawn, so the canopy never resizes or jumps.
    if (!showParentPanel) {
      const treeArt = worldArtRef.current.tree
      if (treeArt?.complete && treeArt.naturalWidth > 0) {
        const drawnTreeCanopies = new Set<string>()
        for (const unit of sceneUnits) {
          const visual = visualUnitsRef.current[unit.id] ?? unit
          for (const node of visibleNodes) {
            if (node.kind !== 'tree' || node.amount <= 0 || drawnTreeCanopies.has(node.id) || perchedTreeIds.has(node.id)) continue
            const dx = Math.abs(node.x - visual.x)
            const dy = node.y - visual.y
            if (dy <= .25 || dy > 3 || dx > 1.15) continue
            drawnTreeCanopies.add(node.id)
            const p = iso(node.x, node.y)
            ctx.save()
            ctx.translate(p.x, p.y - 3)
            ctx.scale(worldPerspective(node.y), worldPerspective(node.y))
            const sway = Math.sin(animationTimeRef.current / 1500 + node.x * .8 + node.y) * .7
            ctx.translate(sway, 0)
            const treeHeight = 132
            const treeWidth = treeHeight * treeArt.naturalWidth / treeArt.naturalHeight * 1.08
            const crownSourceHeight = Math.round(treeArt.naturalHeight * .78)
            const crownHeight = treeHeight * .78
            ctx.drawImage(treeArt, 0, 0, treeArt.naturalWidth, crownSourceHeight, -treeWidth / 2, -124, treeWidth, crownHeight)
            ctx.restore()
          }
        }
        const drawnScenicCanopies = new Set<string>()
        for (const unit of sceneUnits) {
          const visual = visualUnitsRef.current[unit.id] ?? unit
          for (const tree of scenicTreePoints) {
            const dx = Math.abs(tree.x - visual.x)
            const dy = tree.y - visual.y
            const key = `${tree.x},${tree.y}`
            if (drawnScenicCanopies.has(key) || dy <= .25 || dy > 3 || dx > 1.15) continue
            drawnScenicCanopies.add(key)
            const p = iso(tree.x, tree.y)
            const sway = Math.sin(animationTimeRef.current / 1650 + tree.x * .8 + tree.y) * 1.05
            ctx.save()
            ctx.translate(p.x + sway, p.y - 3)
            const treeScale = worldPerspective(tree.y) * .82
            ctx.scale(treeScale, treeScale)
            ctx.rotate(Math.sin(animationTimeRef.current / 2100 + tree.x + tree.y) * .012)
            const treeHeight = 111
            const treeWidth = treeHeight * treeArt.naturalWidth / treeArt.naturalHeight * 1.08
            const crownSourceHeight = Math.round(treeArt.naturalHeight * .78)
            const crownHeight = treeHeight * .78
            ctx.drawImage(treeArt, 0, 0, treeArt.naturalWidth, crownSourceHeight, -treeWidth / 2, -106, treeWidth, crownHeight)
            ctx.restore()
          }
        }
      }
    }

    // No raid markers are drawn in the peaceful village mode.

        // Crafted bronze heritage objects are displayed around the workshop as prestige markers.
    const heritageCount = Object.values(current.artifacts ?? {}).reduce((sum, value) => sum + value, 0)
    const bronzeWorkshop = current.buildings.find((building) => building.kind === 'bronze_workshop' && building.progress >= 100)
    if (showParentPanel && heritageCount > 0 && bronzeWorkshop) {
      const p = iso(bronzeWorkshop.x, bronzeWorkshop.y)
      const labels = [
        ...(current.artifacts.liaoningDagger ? ['비파형 동검'] : []),
        ...(current.artifacts.bronzeMirror ? ['축제와 모임 거울'] : []),
        ...(current.artifacts.ritualBell ? ['청동 방울'] : []),
        ...(current.artifacts.koreanDagger ? ['세형 동검 모형'] : []),
      ]
      ctx.save(); ctx.fillStyle = 'rgba(17,24,18,.78)'; ctx.beginPath(); ctx.roundRect(p.x - 42, p.y - 59, 84, 14, 5); ctx.fill()
      ctx.fillStyle = '#edcf91'; ctx.font = 'bold 7px sans-serif'; ctx.textAlign = 'center'; ctx.fillText(`유물 ${heritageCount}점 · ${labels.slice(0,2).join(' · ')}`, p.x, p.y - 49); ctx.restore()
    }
    if (showParentPanel && current.regionalNetwork?.leagueEstablished) {
      const hub = current.buildings.find((building) => building.kind === 'campfire')
      if (hub) { const p = iso(hub.x, hub.y); ctx.save(); ctx.fillStyle = 'rgba(19,29,22,.8)'; ctx.beginPath(); ctx.roundRect(p.x - 34, p.y - 58, 68, 13, 5); ctx.fill(); ctx.fillStyle = '#ebd49f'; ctx.font = 'bold 7px sans-serif'; ctx.textAlign = 'center'; ctx.fillText('이웃 마을 모임', p.x, p.y - 49); ctx.restore() }
    }

    // Incoming and departing trade caravans are visible in the isometric world.
    if (showParentPanel) for (const caravan of (current.caravans ?? []).filter((item) => item.status !== 'returned')) {
      const position = caravanPosition(current, caravan)
      const p = iso(position.x, position.y)
      const pulse = Math.sin(animationTimeRef.current / 210) * .8
      ctx.save(); ctx.translate(p.x, p.y)
      ctx.fillStyle = 'rgba(17,24,18,.48)'; ctx.beginPath(); ctx.ellipse(0, 7, 16, 5, 0, 0, Math.PI * 2); ctx.fill()
      ctx.strokeStyle = '#5b4631'; ctx.lineWidth = 2.2; ctx.lineCap = 'round'
      for (const offset of [-9, 0, 9]) {
        ctx.beginPath(); ctx.moveTo(offset, -2); ctx.lineTo(offset - 1, 5); ctx.stroke()
        ctx.fillStyle = '#c79b70'; ctx.beginPath(); ctx.arc(offset, -9 - pulse * .25, 3.1, 0, Math.PI * 2); ctx.fill()
        ctx.fillStyle = caravan.status === 'arrived' ? '#d8b879' : '#9db18a'
        ctx.beginPath(); ctx.moveTo(offset - 3, -6); ctx.lineTo(offset + 3, -6); ctx.lineTo(offset + 4, 1); ctx.lineTo(offset - 4, 1); ctx.closePath(); ctx.fill()
      }
      ctx.fillStyle = '#9a7149'; ctx.fillRect(5, -16, 9, 8)
      ctx.fillStyle = '#e8d3a8'; ctx.font = 'bold 7px sans-serif'; ctx.textAlign = 'center'
      ctx.fillText(caravan.status === 'arrived' ? '이웃 방문' : caravan.status === 'departing' ? '집으로 돌아가는 중' : '이웃이 오는 중', 0, -21)
      ctx.restore()
    }
    // Completed allied trade-route waymarkers appear as small standing stones near the trade post.
    if (showParentPanel) for (const project of (current.jointProjects ?? []).filter((item) => item.completed)) {
      const p = iso(project.x, project.y)
      ctx.save(); ctx.translate(p.x, p.y)
      ctx.fillStyle = 'rgba(15,22,17,.36)'; ctx.beginPath(); ctx.ellipse(0, 7, 13, 4, 0, 0, Math.PI * 2); ctx.fill()
      ctx.fillStyle = '#a69b7d'; ctx.beginPath(); ctx.moveTo(-6, 4); ctx.lineTo(-5, -18); ctx.lineTo(-1, -25); ctx.lineTo(5, -20); ctx.lineTo(7, 3); ctx.closePath(); ctx.fill()
      ctx.strokeStyle = '#5a5749'; ctx.lineWidth = 1.1; ctx.beginPath(); ctx.moveTo(-2, -17); ctx.lineTo(2, -12); ctx.lineTo(-2, -7); ctx.stroke()
      ctx.fillStyle = '#e7d5ad'; ctx.font = 'bold 7px sans-serif'; ctx.textAlign = 'center'; ctx.fillText('산책길 표지', 0, -30)
      ctx.restore()
    }
    ctx.restore()

    // A small seasonal celebration leaves warm lanterns around the hearth for one day.
    if ((current.culture?.festivalUntilTick ?? -1) > current.tick) {
      const hearth = current.buildings.find((building) => building.kind === 'campfire')
      if (hearth) {
        const p = iso(hearth.x, hearth.y)
        for (let i = 0; i < 8; i += 1) {
          const angle = i / 8 * Math.PI * 2
          const x = p.x + Math.cos(angle) * 37
          const y = p.y + Math.sin(angle) * 18 - 12
          const pulse = .55 + Math.sin(animationTimeRef.current / 280 + i) * .16
          ctx.save(); ctx.fillStyle = `rgba(255,220,143,${pulse})`; ctx.shadowColor = '#ffd88e'; ctx.shadowBlur = 8
          ctx.beginPath(); ctx.arc(x, y, 2.5, 0, Math.PI * 2); ctx.fill(); ctx.restore()
        }
      }
    }

    // Soft full-scene lighting follows the settlement's daily rhythm.
    const phase = getDayPhase(current.tick)
    const tint = phase === '밤' ? 'rgba(35,49,72,.25)' : phase === '저녁' ? 'rgba(218,151,94,.10)' : phase === '새벽' ? 'rgba(143,176,184,.10)' : phase === '아침' ? 'rgba(240,196,126,.055)' : 'rgba(255,231,176,.015)'
    ctx.fillStyle = tint; ctx.fillRect(0, 0, width, height)
    const weather = getWeatherForDay(current.seed, current.day)
    const reduceSkyMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false
    // A low-glare sun disk sits above the landscape on clear days; clouds and rain
    // are painted afterwards so they can pass in front of it.
    if (phase !== '밤' && weather === 'sunny') {
      const sunX = width * .86
      const sunY = Math.max(42, height * .12)
      const sunPulse = reduceSkyMotion ? 0 : Math.sin(animationTimeRef.current / 1900) * .7
      ctx.save()
      ctx.translate(sunX, sunY)
      ctx.strokeStyle = 'rgba(255,225,159,.48)'
      ctx.lineWidth = 1.4
      for (let ray = 0; ray < 8; ray += 1) {
        const angle = ray / 8 * Math.PI * 2
        ctx.beginPath()
        ctx.moveTo(Math.cos(angle) * 21, Math.sin(angle) * 21)
        ctx.lineTo(Math.cos(angle) * (26 + sunPulse), Math.sin(angle) * (26 + sunPulse))
        ctx.stroke()
      }
      const sunGlow = ctx.createRadialGradient(-4, -5, 1, 0, 0, 20)
      sunGlow.addColorStop(0, 'rgba(255,248,207,.98)')
      sunGlow.addColorStop(.58, 'rgba(255,217,131,.94)')
      sunGlow.addColorStop(1, 'rgba(245,184,94,.72)')
      ctx.fillStyle = sunGlow
      ctx.shadowColor = 'rgba(255,213,132,.4)'
      ctx.shadowBlur = 16
      ctx.beginPath(); ctx.arc(0, 0, 15, 0, Math.PI * 2); ctx.fill()
      ctx.restore()
    }
    if (weather === 'cloudy' || weather === 'rainy') {
      const cloudAlpha = phase === '밤' ? .24 : weather === 'rainy' ? .44 : .34
      const cloudDrift = reduceSkyMotion ? 0 : animationTimeRef.current / 90
      ctx.save()
      for (let cloudIndex = 0; cloudIndex < 4; cloudIndex += 1) {
        const cloudWidth = 74 + seeded(current.seed, cloudIndex, 2, 7801) * 54
        const baseX = seeded(current.seed, cloudIndex, 5, 7802) * (width + 120) - 60
        const x = ((baseX + cloudDrift + width + 120) % (width + 120)) - 60
        const y = 34 + seeded(current.seed, cloudIndex, 8, 7803) * Math.min(150, height * .23)
        ctx.save()
        ctx.translate(x, y)
        ctx.shadowColor = 'rgba(24,34,41,.16)'
        ctx.shadowBlur = 11
        ctx.fillStyle = phase === '밤' ? `rgba(128,145,162,${cloudAlpha})` : `rgba(235,239,226,${cloudAlpha})`
        ctx.beginPath()
        ctx.ellipse(0, 4, cloudWidth * .47, 9, 0, 0, Math.PI * 2)
        ctx.ellipse(-cloudWidth * .17, -2, cloudWidth * .22, 13, 0, 0, Math.PI * 2)
        ctx.ellipse(cloudWidth * .06, -7, cloudWidth * .25, 17, 0, 0, Math.PI * 2)
        ctx.ellipse(cloudWidth * .27, 0, cloudWidth * .2, 11, 0, 0, Math.PI * 2)
        ctx.fill()
        ctx.restore()
      }
      if (weather === 'rainy' && !reduceSkyMotion) {
        const rainTime = animationTimeRef.current
        ctx.strokeStyle = phase === '밤' ? 'rgba(184,205,220,.32)' : 'rgba(223,239,238,.48)'
        ctx.lineWidth = .85
        ctx.lineCap = 'round'
        for (let drop = 0; drop < 76; drop += 1) {
          const seedX = seeded(current.seed, drop, 31, 7811) * width
          const seedY = seeded(current.seed, drop, 37, 7812) * height
          const speed = 180 + seeded(current.seed, drop, 41, 7813) * 190
          const y = (seedY + rainTime / 1000 * speed) % (height + 36) - 18
          const x = (seedX - rainTime / 1000 * 24 + width) % width
          const length = 5 + seeded(current.seed, drop, 43, 7814) * 5
          ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x - 2.5, y + length); ctx.stroke()
        }
      }
      ctx.restore()
    }
    if (phase === '밤') {
      for (let i = 0; i < 46; i += 1) {
        const sx = seeded(current.seed, i, 2, 511) * width
        const sy = 12 + seeded(current.seed, i, 5, 512) * Math.min(95, height * .24)
        ctx.fillStyle = `rgba(244,235,206,${.16 + seeded(current.seed, i, 8, 513) * .27 + Math.sin(animationTimeRef.current / 850 + i * 1.7) * .055})`
        ctx.beginPath(); ctx.arc(sx, sy, .65 + seeded(current.seed, i, 11, 514) * .7, 0, Math.PI * 2); ctx.fill()
      }
      const meteorStart = meteorStartAtRef.current
      if (meteorStart !== null) {
        const age = activePlayTimeRef.current - meteorStart
        if (age >= 0 && age < 2400 && !reduceSkyMotion) {
          const progress = age / 2400
          const x = width * (.82 - progress * .44)
          const y = height * (.055 + progress * .16)
          ctx.save()
          ctx.lineCap = 'round'
          ctx.strokeStyle = 'rgba(221,236,255,.22)'
          ctx.lineWidth = 7
          ctx.shadowColor = '#d9edff'
          ctx.shadowBlur = 14
          ctx.beginPath(); ctx.moveTo(x + 54, y - 29); ctx.lineTo(x, y); ctx.stroke()
          ctx.strokeStyle = 'rgba(255,255,240,.96)'
          ctx.lineWidth = 1.8
          ctx.beginPath(); ctx.moveTo(x + 48, y - 25); ctx.lineTo(x, y); ctx.stroke()
          ctx.fillStyle = '#fffdf0'
          ctx.beginPath(); ctx.arc(x, y, 2.1, 0, Math.PI * 2); ctx.fill()
          ctx.restore()
        } else if (age >= 2400) {
          meteorStartAtRef.current = null
        }
      }
    }

    // A restrained seasonal atmosphere adds life without turning the screen
    // into a busy particle effect. Honor the device's reduced-motion setting.
    const reduceMotion = reduceSkyMotion
    if (!mapOverview && !reduceMotion) {
      const time = animationTimeRef.current
      const isWinter = current.season === '겨울'
      const particleCount = isWinter ? 7 : 5
      ctx.save()
      for (let i = 0; i < particleCount; i += 1) {
        const seedX = seeded(current.seed, i, 91, 701) * width
        const seedY = seeded(current.seed, i, 37, 702) * height
        const drift = (time * (isWinter ? .006 : .009) + seedY) % (height + 36) - 18
        const sway = Math.sin(time / (isWinter ? 2400 : 3000) + i * 1.7) * (isWinter ? 9 : 15)
        const x = (seedX + sway + width) % width
        const y = drift
        const alpha = .12 + seeded(current.seed, i, 19, 703) * .16
        ctx.save()
        ctx.translate(x, y)
        ctx.rotate(time / (isWinter ? 24000 : 18000) + i * 1.9)
        if (isWinter) {
          ctx.fillStyle = `rgba(248,249,239,${alpha + .08})`
          ctx.beginPath(); ctx.arc(0, 0, 1.1 + seeded(current.seed, i, 22, 704) * 1.5, 0, Math.PI * 2); ctx.fill()
        } else if (current.season === '봄') {
          ctx.fillStyle = `rgba(246,211,207,${alpha})`
          ctx.beginPath(); ctx.ellipse(0, 0, 2.2, 1.15, 0, 0, Math.PI * 2); ctx.fill()
        } else if (current.season === '여름') {
          ctx.fillStyle = `rgba(244,224,157,${alpha})`
          ctx.shadowColor = '#f4df9d'; ctx.shadowBlur = 4
          ctx.beginPath(); ctx.arc(0, 0, 1.1, 0, Math.PI * 2); ctx.fill()
        } else {
          ctx.fillStyle = `rgba(213,155,91,${alpha + .05})`
          ctx.beginPath(); ctx.ellipse(0, 0, 2.5, 1.25, .2, 0, Math.PI * 2); ctx.fill()
          ctx.strokeStyle = `rgba(129,88,49,${alpha})`; ctx.lineWidth = .55
          ctx.beginPath(); ctx.moveTo(-1.5, 0); ctx.lineTo(1.7, 0); ctx.stroke()
        }
        ctx.restore()
      }
      ctx.restore()
    }

    const vignette = ctx.createRadialGradient(width * .5, height * .43, Math.min(width, height) * .18, width * .5, height * .43, Math.max(width, height) * .72)
    vignette.addColorStop(0, 'rgba(8,16,11,0)')
    vignette.addColorStop(1, phase === '밤' ? 'rgba(7,13,20,.34)' : 'rgba(11,20,13,.24)')
    ctx.fillStyle = vignette; ctx.fillRect(0, 0, width, height)
  }, [ambientAnimals, cameraZoom, mapOverview, selectedNode, showParentPanel, villageRoads])

  useEffect(() => {
    drawWorld()
    const canvas = canvasRef.current
    if (!canvas) return
    const observer = new ResizeObserver(drawWorld)
    observer.observe(canvas)
    let frame = 0
    let lastPaint = 0
    const animate = (now: number) => {
      frame = window.requestAnimationFrame(animate)
      const cameraScale = Math.max(.001, layoutRef.current.scale)
      const visibleColumns = Math.min(MAP_W, canvas.clientWidth / (TILE_W * cameraScale))
      const visibleRows = Math.min(MAP_H, canvas.clientHeight / (DEPTH_STEP * cameraScale))
      const visibleTileCount = visibleColumns * visibleRows
      // When fully zoomed out, fewer animation frames keep the 52,000-tile map
      // comfortable on phones while close-up walking remains smooth.
      const paintInterval = visibleTileCount > MAP_W * MAP_H * .65 ? 120 : visibleTileCount > 6500 ? 72 : 48
      if (now - lastPaint < paintInterval) return
      lastPaint = now
      const latest = stateRef.current
      const activePlay = !paused && !kidPanelOpen && !mapOverview && !showParentPanel && document.visibilityState === 'visible'
      if (activePlay) {
        const previousFrame = lastActiveFrameRef.current
        if (previousFrame !== null) activePlayTimeRef.current += Math.min(120, Math.max(0, now - previousFrame))
        lastActiveFrameRef.current = now
        animationTimeRef.current = now
        let skyStateChanged = false
        while (activePlayTimeRef.current >= nextMeteorAtRef.current) {
          meteorPendingRef.current = true
          nextMeteorAtRef.current += 60 * 60 * 1000
          skyStateChanged = true
        }
        if (meteorPendingRef.current && getDayPhase(latest.tick) === '밤') {
          meteorPendingRef.current = false
          meteorStartAtRef.current = activePlayTimeRef.current
          skyStateChanged = true
        }
        if (skyStateChanged || activePlayTimeRef.current - lastSkySaveAtRef.current >= 30000) {
          writeSkyPlayState(latest.seed, {
            activeMs: activePlayTimeRef.current,
            nextMeteorAt: nextMeteorAtRef.current,
            meteorPending: meteorPendingRef.current,
            meteorStartAt: meteorStartAtRef.current,
          })
          lastSkySaveAtRef.current = activePlayTimeRef.current
        }
      } else {
        lastActiveFrameRef.current = null
      }
      for (const unit of latest.units) {
        const visual = visualUnitsRef.current[unit.id] ?? (visualUnitsRef.current[unit.id] = { x: unit.x, y: unit.y })
        const dx = unit.x - visual.x
        const dy = unit.y - visual.y
        if ((unit.id === 'aru' || unit.id === 'ara') && Math.abs(dx) > .01) facingRef.current[unit.id] = dx < 0 ? -1 : 1
        visual.x += dx * .24
        visual.y += dy * .24
        if (Math.abs(dx) < .02) visual.x = unit.x
        if (Math.abs(dy) < .02) visual.y = unit.y
      }
      const pendingObservation = pendingAnimalObservationRef.current
      if (pendingObservation) {
        const active = latest.units.find((unit) => unit.id === latest.selectedUnit)
        if (Date.now() > pendingObservation.expiresAt) {
          pendingAnimalObservationRef.current = null
          setToast('찾던 자연 친구를 놓쳤어요. 천천히 주변을 더 둘러봐요.')
        } else if (active) {
          const distance = Math.abs(active.x - pendingObservation.target.x) + Math.abs(active.y - pendingObservation.target.y)
          if (distance <= 2.5 && active.path.length === 0) {
            pendingAnimalObservationRef.current = null
            const canRecord = !pendingObservation.alreadyKnown && canObserveNature(latest, pendingObservation.species)
            if (canRecord) setGame((state) => observeNature(state, pendingObservation.species))
            setNatureEncounter({
              species: pendingObservation.species,
              characterId: active.id === 'ara' ? 'ara' : 'aru',
              alreadyKnown: pendingObservation.alreadyKnown,
            })
            const entry = NATURE_GUIDE.find((item) => item.species === pendingObservation.species)
            setToast(entry ? `${entry.label}을(를) 만났어요!` : '새로운 자연 친구를 만났어요!')
          }
        }
      }
      drawWorld()
    }
    frame = window.requestAnimationFrame(animate)
    return () => { observer.disconnect(); window.cancelAnimationFrame(frame) }
  }, [drawWorld, paused, kidPanelOpen, mapOverview, showParentPanel])

  function drawBuilding(ctx: CanvasRenderingContext2D, building: Building, title: string) {
    const current = stateRef.current
    const p = iso(building.x, building.y)
    const buildingPerspective = worldPerspective(building.y)
    const progress = Math.max(0, Math.min(100, building.progress)) / 100
    ctx.save(); ctx.translate(p.x, p.y); ctx.scale(buildingPerspective, buildingPerspective)
    ctx.fillStyle = 'rgba(12,21,16,.34)'; ctx.beginPath(); ctx.ellipse(0, 9, 24, 10, 0, 0, Math.PI * 2); ctx.fill()
    if (building.kind === 'campfire') {
      const phase = getDayPhase(stateRef.current.tick)
      const glow = ctx.createRadialGradient(0, -2, 3, 0, -2, phase === '밤' ? 58 : 39)
      glow.addColorStop(0, phase === '밤' ? 'rgba(255,166,77,.28)' : 'rgba(255,166,77,.16)')
      glow.addColorStop(1, 'rgba(255,166,77,0)')
      ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(0, -2, phase === '밤' ? 58 : 39, 0, Math.PI * 2); ctx.fill()
      const campfireArt = worldArtRef.current.campfire
      if (campfireArt?.complete && campfireArt.naturalWidth > 0) {
        ctx.drawImage(campfireArt, -39, -53, 78, 65)
      } else {
        ctx.fillStyle = '#6d6652'; ctx.beginPath(); ctx.ellipse(0, 4, 14, 7, 0, 0, Math.PI * 2); ctx.fill()
        ctx.strokeStyle = '#6c4930'; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(-11,4); ctx.lineTo(10,0); ctx.moveTo(-8,-1); ctx.lineTo(9,6); ctx.stroke()
        const flicker = Math.sin(animationTimeRef.current / 85) * 2
        ctx.fillStyle = '#d66d32'; ctx.beginPath(); ctx.moveTo(-5,1); ctx.quadraticCurveTo(-8,-10,0,-17-flicker); ctx.quadraticCurveTo(9,-8,5,1); ctx.closePath(); ctx.fill()
        ctx.fillStyle = '#f5c15e'; ctx.beginPath(); ctx.moveTo(-2,1); ctx.quadraticCurveTo(-4,-8,1,-12-flicker); ctx.quadraticCurveTo(6,-5,3,1); ctx.closePath(); ctx.fill()
        ctx.fillStyle = 'rgba(220,216,196,.25)'; ctx.beginPath(); ctx.arc(-3,-22-flicker,2.2,0,Math.PI*2); ctx.fill()
      }
    } else if (building.kind === 'farm') {
      // A compact, raised vegetable bed. The rounded rows and fruit highlights
      // intentionally read like small 3D props in a 2D world view.
      ctx.save()
      ctx.shadowColor = 'rgba(39,31,20,.30)'; ctx.shadowBlur = 5; ctx.shadowOffsetY = 3
      const soil = ctx.createLinearGradient(0, -18, 0, 18)
      soil.addColorStop(0, '#9a7048'); soil.addColorStop(.45, '#795238'); soil.addColorStop(1, '#5d402f')
      ctx.fillStyle = soil; ctx.beginPath(); ctx.roundRect(-29, -17, 58, 37, 7); ctx.fill()
      ctx.shadowColor = 'transparent'; ctx.shadowBlur = 0; ctx.shadowOffsetY = 0
      ctx.fillStyle = 'rgba(222,177,111,.36)'; ctx.beginPath(); ctx.roundRect(-25, -14, 50, 30, 5); ctx.fill()
      ctx.strokeStyle = 'rgba(70,47,30,.48)'; ctx.lineWidth = 1.2
      for (let row = 0; row < 4; row++) {
        const yy = -9 + row * 8
        ctx.beginPath(); ctx.moveTo(-22, yy + 3); ctx.quadraticCurveTo(0, yy + 1, 22, yy + 3); ctx.stroke()
        for (let col = 0; col < 5; col++) {
          const gx = -19 + col * 9 + (row % 2 ? 2 : 0)
          const plantY = yy + 1 + (col % 2) * 1.2
          const grow = current.season === '겨울' ? .38 : current.season === '봄' ? .74 : current.season === '가을' ? 1 : .92
          const leaf = ctx.createRadialGradient(gx - 2, plantY - 4, 1, gx, plantY, 8)
          leaf.addColorStop(0, '#a8c86a'); leaf.addColorStop(.55, '#6f9e48'); leaf.addColorStop(1, '#416d38')
          ctx.fillStyle = leaf
          ctx.beginPath(); ctx.ellipse(gx - 3, plantY, 4.8 * grow, 2.8 * grow, -.46, 0, Math.PI * 2); ctx.ellipse(gx + 3, plantY - 1, 5.1 * grow, 3 * grow, .48, 0, Math.PI * 2); ctx.fill()
          ctx.strokeStyle = 'rgba(211,231,153,.35)'; ctx.lineWidth = .7
          ctx.beginPath(); ctx.moveTo(gx - 5, plantY); ctx.quadraticCurveTo(gx - 2, plantY - 3, gx, plantY - 1); ctx.stroke()
          if ((current.season === '여름' || current.season === '가을') && (col + row) % 3 === 0) {
            const fruit = ctx.createRadialGradient(gx - 1.8, plantY - 4.4, .5, gx, plantY - 1.5, 4.3)
            fruit.addColorStop(0, current.season === '가을' ? '#ffe29a' : '#efc57b')
            fruit.addColorStop(.5, current.season === '가을' ? '#d78a43' : '#b8a75b')
            fruit.addColorStop(1, '#815238')
            ctx.fillStyle = fruit; ctx.beginPath(); ctx.ellipse(gx, plantY - 2.2, 3.2, 3.8, -.2, 0, Math.PI * 2); ctx.fill()
          }
        }
      }
      ctx.restore()
      if (current.season === '겨울') {
        ctx.fillStyle = 'rgba(235,239,222,.42)'; ctx.beginPath(); ctx.roundRect(-24,-13,48,5,2); ctx.fill()
      }
    } else if (building.kind === 'storage') {
      // Raised granary on short stilts with a woven grain container.
      ctx.strokeStyle = '#6b5037'; ctx.lineWidth = 2.5
      for (const x of [-12, 12]) { ctx.beginPath(); ctx.moveTo(x,0); ctx.lineTo(x,11); ctx.stroke() }
      ctx.fillStyle = '#98754d'; ctx.beginPath(); ctx.moveTo(-20,-3); ctx.lineTo(0,-14); ctx.lineTo(20,-3); ctx.lineTo(0,7); ctx.closePath(); ctx.fill()
      ctx.fillStyle = '#c09a62'; ctx.beginPath(); ctx.moveTo(-18,-5); ctx.quadraticCurveTo(-14,-19,0,-21); ctx.quadraticCurveTo(14,-19,18,-5); ctx.lineTo(0,4); ctx.closePath(); ctx.fill()
      ctx.strokeStyle = 'rgba(93,63,38,.65)'; ctx.lineWidth = 1
      for (let y=-13;y<0;y+=4) { ctx.beginPath(); ctx.moveTo(-12,y); ctx.lineTo(12,y+2); ctx.stroke() }
      ctx.fillStyle = '#59432e'; ctx.fillRect(-3,-7,6,10)
    } else if (building.kind === 'kiln' || building.kind === 'iron_furnace') {
      ctx.fillStyle = building.kind === 'iron_furnace' ? '#55554f' : '#a56e4d'
      ctx.beginPath(); ctx.moveTo(-18,4); ctx.lineTo(-16,-13); ctx.quadraticCurveTo(0,-29,16,-13); ctx.lineTo(18,4); ctx.quadraticCurveTo(0,12,-18,4); ctx.fill()
      ctx.fillStyle = building.kind === 'iron_furnace' ? '#322f2b' : '#754b37'
      ctx.beginPath(); ctx.ellipse(0,2,7,5,0,0,Math.PI*2); ctx.fill()
      ctx.strokeStyle = 'rgba(240,194,123,.5)'; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.arc(0,2,5,Math.PI,Math.PI*2); ctx.stroke()
      ctx.fillStyle = '#493d31'; ctx.fillRect(10,-29,5,13)
      ctx.fillStyle = 'rgba(193,192,174,.25)'; ctx.beginPath(); ctx.arc(13,-35 + Math.sin(animationTimeRef.current/300)*2,3,0,Math.PI*2); ctx.fill()
      if (building.kind === 'iron_furnace' && progress >= 1) { ctx.fillStyle='rgba(246,133,63,.8)'; ctx.beginPath(); ctx.ellipse(0,2,3,2,0,0,Math.PI*2); ctx.fill() }
    } else if (building.kind === 'dolmen') {
      // Megalithic capstone supported by upright stones; a communal monument, not a house.
      ctx.fillStyle = '#77766a'; ctx.beginPath(); ctx.moveTo(-22,1); ctx.lineTo(-18,-18); ctx.lineTo(-11,-21); ctx.lineTo(-8,2); ctx.closePath(); ctx.fill()
      ctx.fillStyle = '#8d8b7e'; ctx.beginPath(); ctx.moveTo(7,2); ctx.lineTo(9,-18); ctx.lineTo(17,-20); ctx.lineTo(21,2); ctx.closePath(); ctx.fill()
      ctx.fillStyle = '#aaa696'; ctx.beginPath(); ctx.moveTo(-25,-17); ctx.lineTo(-17,-29); ctx.lineTo(13,-31); ctx.lineTo(25,-20); ctx.lineTo(20,-13); ctx.lineTo(-19,-12); ctx.closePath(); ctx.fill()
      ctx.strokeStyle = 'rgba(48,48,42,.48)'; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(-15,-25); ctx.lineTo(-4,-26); ctx.moveTo(7,-25); ctx.lineTo(17,-22); ctx.stroke()
    } else if (building.kind === 'palisade') {
      // A low woven garden border with flowers, never a defensive wall.
      ctx.strokeStyle = '#9b784d'; ctx.lineWidth = 2.5; ctx.lineCap = 'round'
      ctx.beginPath(); ctx.moveTo(-20,5); ctx.lineTo(-20,-3); ctx.moveTo(-10,8); ctx.lineTo(-10,-2); ctx.moveTo(0,10); ctx.lineTo(0,0); ctx.moveTo(10,8); ctx.lineTo(10,-2); ctx.moveTo(20,5); ctx.lineTo(20,-3); ctx.stroke()
      ctx.strokeStyle = '#c5a16d'; ctx.lineWidth = 1.7; ctx.beginPath(); ctx.moveTo(-21,-1); ctx.quadraticCurveTo(-10,4,0,-1); ctx.quadraticCurveTo(10,4,21,-1); ctx.stroke()
      for (const fx of [-15,-3,9,17]) { ctx.fillStyle = fx % 2 ? '#e9c5a2' : '#d9b56e'; ctx.beginPath(); ctx.arc(fx,-7,2.2,0,Math.PI*2); ctx.fill(); ctx.fillStyle='#7d9b68'; ctx.fillRect(fx-.5,-5,1,5) }
    } else if (building.kind === 'watchtower') {
      // Open riverside rest pavilion with a bench and a soft thatched roof.
      ctx.strokeStyle = '#876544'; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.moveTo(-13,8); ctx.lineTo(-13,-17); ctx.moveTo(13,8); ctx.lineTo(13,-17); ctx.stroke()
      ctx.fillStyle = '#c1a06e'; ctx.beginPath(); ctx.moveTo(-24,-15); ctx.quadraticCurveTo(-18,-29,0,-32); ctx.quadraticCurveTo(18,-29,24,-15); ctx.lineTo(0,-10); ctx.closePath(); ctx.fill()
      ctx.strokeStyle = '#e2c18a'; ctx.lineWidth = 1.4; ctx.beginPath(); ctx.moveTo(-20,-16); ctx.quadraticCurveTo(0,-25,20,-16); ctx.stroke()
      ctx.fillStyle = '#9c7650'; ctx.fillRect(-9,-3,18,3); ctx.strokeStyle='#795b40'; ctx.lineWidth=1.4; ctx.beginPath(); ctx.moveTo(-7,0); ctx.lineTo(-8,5); ctx.moveTo(7,0); ctx.lineTo(8,5); ctx.stroke()
      ctx.fillStyle='#86a36e'; ctx.beginPath(); ctx.arc(-18,7,3,0,Math.PI*2); ctx.arc(18,7,3,0,Math.PI*2); ctx.fill()
    } else if (building.kind === 'training_yard') {
      // A soft play clearing with stepping stones and a small seesaw.
      ctx.fillStyle = '#9b845f'; ctx.beginPath(); ctx.ellipse(0,4,23,10,0,0,Math.PI*2); ctx.fill()
      ctx.fillStyle = '#c1a17a'; ctx.beginPath(); ctx.ellipse(-10,3,5,2.5,-.2,0,Math.PI*2); ctx.ellipse(4,7,4,2,.2,0,Math.PI*2); ctx.fill()
      ctx.strokeStyle = '#795838'; ctx.lineWidth = 2.6; ctx.beginPath(); ctx.moveTo(-2,3); ctx.lineTo(1,-8); ctx.moveTo(-12,-1); ctx.lineTo(12,-6); ctx.stroke()
      ctx.fillStyle = '#d9b77d'; ctx.beginPath(); ctx.arc(-12,-1,2,0,Math.PI*2); ctx.arc(12,-6,2,0,Math.PI*2); ctx.fill()
      ctx.fillStyle = '#d88a78'; ctx.beginPath(); ctx.arc(18,-2,2.2,0,Math.PI*2); ctx.fill()
    } else {
      const isWorkshop = building.kind === 'bronze_workshop'
      const hutArt = building.kind === 'hut' ? worldArtRef.current.hut : undefined
      if (hutArt?.complete && hutArt.naturalWidth > 0) {
        ctx.drawImage(hutArt, -52, -93, 104, 98)
      } else {
        const roof = isWorkshop ? '#956548' : '#816044'
        ctx.fillStyle = '#8b6847'; ctx.beginPath(); ctx.moveTo(-22,2); ctx.lineTo(0,-11); ctx.lineTo(22,2); ctx.lineTo(0,14); ctx.closePath(); ctx.fill()
        ctx.fillStyle = roof; ctx.beginPath(); ctx.moveTo(-24,-4); ctx.lineTo(0,-31); ctx.lineTo(24,-4); ctx.lineTo(0,9); ctx.closePath(); ctx.fill()
        ctx.fillStyle = isWorkshop ? '#554134' : '#513d2d'; ctx.beginPath(); ctx.moveTo(-5,-1); ctx.lineTo(5,-1); ctx.lineTo(5,12); ctx.lineTo(-5,12); ctx.closePath(); ctx.fill()
        ctx.strokeStyle = '#c5a174'; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(-19,-4); ctx.lineTo(0,-26); ctx.lineTo(19,-4); ctx.stroke()
      }
      if (isWorkshop) {
        ctx.fillStyle = '#b97843'; ctx.fillRect(-17,-2,6,7); ctx.fillStyle='#e2b66e'; ctx.fillRect(-15,-5,2,4)
        ctx.strokeStyle = '#e5c18d'; ctx.lineWidth = 1.4; ctx.beginPath(); ctx.moveTo(13,-15); ctx.lineTo(19,-23); ctx.lineTo(17,-28); ctx.stroke()
      } else if (building.kind === 'trade_post') {
        ctx.strokeStyle='#6c4e34'; ctx.lineWidth=2; ctx.beginPath(); ctx.moveTo(16,-24); ctx.lineTo(16,-43); ctx.stroke()
        ctx.fillStyle='#9a5545'; ctx.beginPath(); ctx.moveTo(16,-42); ctx.lineTo(29,-38); ctx.lineTo(16,-32); ctx.closePath(); ctx.fill()
      }
    }
    if (showParentPanel) {
      if (building.progress < 100) {
        ctx.fillStyle = 'rgba(14,20,16,.78)'; ctx.fillRect(-19, -39, 38, 5)
        ctx.fillStyle = '#e7b66e'; ctx.fillRect(-18, -38, 36 * progress, 3)
        ctx.fillStyle = '#f8edd8'; ctx.font = 'bold 8px sans-serif'; ctx.textAlign = 'center'; ctx.fillText(`${Math.round(building.progress)}%`,0,-43)
        ctx.strokeStyle = '#8f7048'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(-21,5); ctx.lineTo(-18,-4); ctx.moveTo(20,5); ctx.lineTo(17,-4); ctx.stroke()
      } else {
        ctx.fillStyle = 'rgba(16,24,18,.76)'; ctx.beginPath(); ctx.roundRect(-26,-42,52,12,5); ctx.fill()
        ctx.fillStyle='#f1e5cc'; ctx.font='bold 8px sans-serif'; ctx.textAlign='center'; ctx.fillText(title,0,-33)
      }
    }
    ctx.restore()
  }

  function drawUnit(ctx: CanvasRenderingContext2D, unit: Unit, selected: boolean) {
    const visual = visualUnitsRef.current[unit.id] ?? unit
    const moving = Math.abs(unit.x - visual.x) + Math.abs(unit.y - visual.y) > .035 || unit.path.length > 0
    // When the siblings are resting, a subtle lateral spacing keeps their large sprites
    // from merging into one silhouette; it disappears while they walk together.
    const pairOffset = !moving ? (unit.id === 'aru' ? -.22 : unit.id === 'ara' ? .22 : 0) : 0
    const p = iso(visual.x + pairOffset, visual.y)
    const bob = moving ? Math.sin(animationTimeRef.current / 520 + (unit.id === 'ara' ? 1 : 0)) * .34 : Math.sin(animationTimeRef.current / 2500 + unit.x) * .42
    const idleSway = !moving && (unit.id === 'aru' || unit.id === 'ara')
      ? Math.sin(animationTimeRef.current / 3100 + (unit.id === 'ara' ? 1.4 : 0)) * .009
      : 0
    ctx.save(); ctx.translate(p.x, p.y + bob)
    const depthScale = worldPerspective(visual.y)
    const facing = unit.id === 'aru' || unit.id === 'ara' ? (facingRef.current[unit.id] ?? 1) : 1
    ctx.scale(facing * depthScale, depthScale)
    ctx.rotate(idleSway)
    if (unit.id !== 'aru' && unit.id !== 'ara' && (unit.ageDays ?? 420) < 48) ctx.scale((unit.ageDays ?? 420) < 24 ? .72 : .86, (unit.ageDays ?? 420) < 24 ? .72 : .86)
    const contactShadow = ctx.createRadialGradient(0, 6, 2, 0, 7, 28)
    contactShadow.addColorStop(0, 'rgba(12,22,17,.30)'); contactShadow.addColorStop(1, 'rgba(12,22,17,0)')
    ctx.fillStyle = contactShadow; ctx.beginPath(); ctx.ellipse(0, 7, unit.id === 'aru' || unit.id === 'ara' ? 25 : 20, 9, 0, 0, Math.PI * 2); ctx.fill()
    if (selected && showParentPanel) {
      ctx.strokeStyle = 'rgba(255,220,157,.62)'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.ellipse(0, 4, 23, 8, 0, 0, Math.PI * 2); ctx.stroke()
    }
    let labelY = -67
    let bubbleY = -88
    let statusY = -47
    if (unit.id === 'aru' || unit.id === 'ara') {
      // Both siblings share one pose-selection and rendering pipeline. Ara's
      // pose files can be added later without changing the renderer.
      const idlePoses = ['idle', 'look-left', 'idle', 'look-right', 'idle', 'confident']
      const idlePose = idlePoses[Math.floor(animationTimeRef.current / 7800) % idlePoses.length]
      const spriteKey = moving
        ? (Math.floor(animationTimeRef.current / 180) % 2 === 0 ? 'walk-a' : 'walk-b')
        : unit.ambientText && (unit.ambientUntilTick ?? -1) >= stateRef.current.tick
          ? 'wave'
          : unit.order === 'sleep' || unit.companionTask === 'hearth_chat'
            ? 'sit'
            : unit.order === 'hunt' || unit.companionTask === 'garden_care'
              ? 'inspect'
              : unit.companionTask === 'nature_walk'
                ? 'look-left'
                : idlePose
      const spriteSet = companionSpritesRef.current[unit.id]
      const sprite = spriteSet[spriteKey] ?? spriteSet.idle
      if (sprite?.complete && sprite.naturalWidth > 0) {
        const h = spriteKey === 'sit' ? 150 : spriteKey === 'inspect' ? 158 : selected ? 180 : 174
        const w = h * sprite.naturalWidth / sprite.naturalHeight
        ctx.save()
        ctx.shadowColor = 'rgba(8,15,10,.42)'; ctx.shadowBlur = 8; ctx.shadowOffsetY = 4
        const breath = moving ? 1 : 1 + Math.sin(animationTimeRef.current / 1850 + (unit.id === 'ara' ? 1.2 : 0)) * .006
        ctx.translate(Math.sin(animationTimeRef.current / 2300 + (unit.id === 'ara' ? .8 : 0)) * (moving ? .12 : .32), 0)
        ctx.scale(1, breath)
        ctx.drawImage(sprite, -w / 2, -h + 6, w, h)
        ctx.restore()
        labelY = -h - 6
        bubbleY = labelY - 20
        statusY = -h + 8
      } else {
        const portrait = characterImagesRef.current[unit.id]
        if (portrait?.complete && portrait.naturalWidth > 0) {
          const w = 58, h = 66, left = -w / 2, top = -h + 9
          ctx.save(); ctx.shadowColor = 'rgba(7,14,10,.55)'; ctx.shadowBlur = 10; ctx.shadowOffsetY = 4
          ctx.fillStyle = unit.id === 'ara' ? '#705247' : '#67513d'
          ctx.beginPath(); ctx.roundRect(left - 2, top - 2, w + 4, h + 4, [12, 12, 7, 7]); ctx.fill()
          ctx.beginPath(); ctx.roundRect(left, top, w, h, [10, 10, 5, 5]); ctx.clip()
          ctx.drawImage(portrait, 0, 0, portrait.naturalWidth, portrait.naturalHeight, left, top, w, h)
          ctx.restore()
          if (unit.id === 'ara') {
            ctx.strokeStyle = 'rgba(241,195,181,.98)'; ctx.lineWidth = selected ? 2 : 1.35
            ctx.beginPath(); ctx.roundRect(left, top, w, h, [10, 10, 5, 5]); ctx.stroke()
          }
        } else {
          ctx.fillStyle = unit.color; ctx.beginPath(); ctx.ellipse(0, -18, 10, 13, 0, 0, Math.PI * 2); ctx.fill()
        }
      }
    } else {
      // Distinct but lightweight settlers: layered tunics, limbs and role tools are drawn
      // in code so the daily-life simulation does not depend on newly generated sprites.
      const villagerColor = unit.color || '#987754'
      const stride = moving ? Math.sin(animationTimeRef.current / 62 + (unit.id.length * .7)) * 3.2 : Math.sin(animationTimeRef.current / 520 + unit.x) * .35
      ctx.strokeStyle = '#59432f'; ctx.lineWidth = 3; ctx.lineCap = 'round'
      ctx.beginPath(); ctx.moveTo(-3, -3); ctx.lineTo(-5 - stride, 7); ctx.moveTo(3, -3); ctx.lineTo(5 + stride, 7); ctx.stroke()
      ctx.strokeStyle = '#9a7655'; ctx.lineWidth = 3.2
      ctx.beginPath(); ctx.moveTo(-6, -16); ctx.lineTo(-10 - stride * .5, -5); ctx.moveTo(6, -16); ctx.lineTo(10 + stride * .5, -6); ctx.stroke()
      ctx.fillStyle = villagerColor; ctx.beginPath(); ctx.moveTo(-8, -19); ctx.quadraticCurveTo(-10, -9, -7, -4); ctx.lineTo(7, -4); ctx.quadraticCurveTo(10, -11, 8, -19); ctx.quadraticCurveTo(0, -24, -8, -19); ctx.fill()
      ctx.fillStyle = 'rgba(236,213,173,.38)'; ctx.beginPath(); ctx.moveTo(-7, -17); ctx.lineTo(0, -11); ctx.lineTo(7, -17); ctx.strokeStyle = 'rgba(236,213,173,.38)'; ctx.lineWidth = 1.2; ctx.stroke()
      ctx.fillStyle = '#d1a77f'; ctx.beginPath(); ctx.arc(0, -27, 6.2, 0, Math.PI * 2); ctx.fill()
      ctx.fillStyle = '#3c3027'; ctx.beginPath(); ctx.arc(0, -29, 6.5, Math.PI, Math.PI * 2); ctx.fill()
      ctx.fillStyle = '#74543a'; ctx.beginPath(); ctx.arc(-5, -25, 2.1, 0, Math.PI * 2); ctx.fill()
      if (unit.role !== 'general') {
        const tool = unit.role === 'hunter' ? '⌁' : unit.role === 'farmer' ? '⚒' : unit.role === 'builder' ? '⌂' : unit.role === 'craftsman' ? '◆' : unit.role === 'guard' ? '▣' : '◌'
        ctx.font = 'bold 9px sans-serif'; ctx.textAlign = 'center'; ctx.fillStyle = '#f0d7a7'; ctx.fillText(tool, 12, -9)
      }
    }
    // Keep the play view visually quiet: nameplates appear on the selected friend;
    // parents can still see every name while using the management panel.
    if (showParentPanel) {
      ctx.fillStyle = 'rgba(49,56,38,.82)'; ctx.beginPath(); ctx.roundRect(-23, labelY, 46, 13, 5); ctx.fill()
      ctx.fillStyle = '#fff2d8'; ctx.font = 'bold 8px sans-serif'; ctx.textAlign = 'center'; ctx.fillText(unit.name, 0, labelY + 9)
    }
    if ((showParentPanel || selected) && unit.ambientText && (unit.ambientUntilTick ?? -1) >= stateRef.current.tick) {
      const bubbleText = unit.ambientText.length > 19 ? `${unit.ambientText.slice(0, 18)}…` : unit.ambientText
      ctx.font = '7px sans-serif'
      const bubbleWidth = Math.min(112, Math.max(54, ctx.measureText(bubbleText).width + 14))
      ctx.fillStyle = 'rgba(255,250,235,.96)'; ctx.strokeStyle = 'rgba(103,83,59,.55)'; ctx.lineWidth = .8
      ctx.beginPath(); ctx.roundRect(-bubbleWidth / 2, bubbleY, bubbleWidth, 16, 5); ctx.fill(); ctx.stroke()
      ctx.beginPath(); ctx.moveTo(-3, bubbleY + 16); ctx.lineTo(1, bubbleY + 20); ctx.lineTo(4, bubbleY + 16); ctx.closePath(); ctx.fill(); ctx.stroke()
      ctx.fillStyle = '#514534'; ctx.textAlign = 'center'; ctx.fillText(bubbleText, 0, bubbleY + 11)
    }
    if (showParentPanel && (unit.order !== 'idle' || unit.companionTask)) {
      ctx.fillStyle = unit.order === 'hunt' ? '#e2a96d' : unit.order === 'build' ? '#d6be85' : '#b9d08d'
      ctx.beginPath(); ctx.arc(20, statusY, 4.3, 0, Math.PI * 2); ctx.fill()
      ctx.fillStyle = '#263328'; ctx.font = 'bold 6px sans-serif'; ctx.fillText(unit.companionTask === 'garden_care' ? '✿' : unit.companionTask === 'nature_walk' ? '⌁' : unit.companionTask === 'festival_prep' ? '♫' : unit.companionTask === 'hearth_chat' ? '♡' : unit.order === 'hunt' ? '♡' : unit.order === 'build' ? '⌂' : unit.order === 'social' ? '♡' : unit.order === 'sleep' ? 'z' : '·', 20, statusY + 2)
    }
    ctx.restore()
  }

  function handleCanvasPointerDown(event: ReactPointerEvent<HTMLCanvasElement>) {
    if (event.pointerType !== 'touch') return
    const pointers = canvasPointersRef.current
    pointers.set(event.pointerId, { x: event.clientX, y: event.clientY })
    try { event.currentTarget.setPointerCapture(event.pointerId) } catch { /* Pointer capture is optional on older mobile browsers. */ }
    if (pointers.size === 2) {
      const [a, b] = [...pointers.values()]
      pinchStartRef.current = { distance: Math.hypot(a.x - b.x, a.y - b.y), zoom: cameraZoomRef.current }
      suppressCanvasTapUntilRef.current = Date.now() + 500
    }
  }

  function handleCanvasPointerMove(event: ReactPointerEvent<HTMLCanvasElement>) {
    const pointers = canvasPointersRef.current
    if (!pointers.has(event.pointerId)) return
    pointers.set(event.pointerId, { x: event.clientX, y: event.clientY })
    if (pointers.size < 2 || mapOverview) return
    const [a, b] = [...pointers.values()]
    const start = pinchStartRef.current
    if (start.distance <= 0) return
    const nextZoom = Math.max(MIN_CAMERA_ZOOM, Math.min(1.48, start.zoom * Math.hypot(a.x - b.x, a.y - b.y) / start.distance))
    cameraZoomRef.current = nextZoom
    setCameraZoom(nextZoom)
    suppressCanvasTapUntilRef.current = Date.now() + 500
  }

  function handleCanvasPointerUp(event: ReactPointerEvent<HTMLCanvasElement>) {
    const pointers = canvasPointersRef.current
    if (pointers.size >= 2) suppressCanvasTapUntilRef.current = Date.now() + 500
    pointers.delete(event.pointerId)
    if (pointers.size < 2) pinchStartRef.current.distance = 0
    try { if (event.currentTarget.hasPointerCapture(event.pointerId)) event.currentTarget.releasePointerCapture(event.pointerId) } catch { /* Ignore a lost pointer capture. */ }
  }

  function adjustCameraZoom(delta: number) {
    // Use a proportional step so zoom remains controllable even at the new very-low minimum.
    const factor = delta < 0 ? .84 : 1.19
    const nextZoom = Math.max(MIN_CAMERA_ZOOM, Math.min(1.48, Math.round(cameraZoomRef.current * factor * 1000) / 1000))
    cameraZoomRef.current = nextZoom
    setCameraZoom(nextZoom)
  }

  function resetCameraZoom() {
    cameraZoomRef.current = 1
    setCameraZoom(1)
  }

  function handleCanvasWheel(event: ReactWheelEvent<HTMLCanvasElement>) {
    if (mapOverview) return
    event.preventDefault()
    adjustCameraZoom(event.deltaY < 0 ? .08 : -.08)
  }

  function selectPlayCompanion(id: 'aru' | 'ara') {
    pendingAnimalObservationRef.current = null
    setGame((prev) => ({
      ...prev,
      selectedUnit: id,
      calmScene: true,
      autoWork: false,
      companionAutonomy: false,
      units: prev.units.map((unit) => (unit.id === 'aru' || unit.id === 'ara')
        ? { ...unit, path: [], targetId: null, order: 'idle' as const, progress: 0, companionTask: undefined, companionTaskTarget: undefined, ambientText: undefined, ambientUntilTick: undefined }
        : unit.id === 'player' ? { ...unit, path: [], targetId: null, order: 'idle' as const, companionTask: undefined, companionTaskTarget: undefined } : unit),
    }))
  }

  function handleCanvasClick(event: ReactMouseEvent<HTMLCanvasElement>) {
    if (Date.now() < suppressCanvasTapUntilRef.current) return
    const rect = event.currentTarget.getBoundingClientRect()
    const layout = layoutRef.current
    const sx = event.clientX - rect.left
    const sy = event.clientY - rect.top
    const wx = (sx - layout.offsetX) / layout.scale
    const wy = (sy - layout.offsetY) / layout.scale
    const point = {
      x: Math.round(wx / TILE_W - .5),
      y: Math.round(wy / DEPTH_STEP - .5),
    }
    if (point.x < 0 || point.y < 0 || point.x >= MAP_W || point.y >= MAP_H) return
    const current = stateRef.current
    setKidPanelOpen(false)
    if (mapOverview) setMapOverview(false)
    const clickableUnits = showParentPanel ? current.units : current.units.filter((unit) => unit.id === 'aru' || unit.id === 'ara')
    const clickedUnit = [...clickableUnits].reverse().find((unit) => {
      const visual = visualUnitsRef.current[unit.id] ?? unit
      const p = iso(visual.x, visual.y)
      if (unit.id === 'aru' || unit.id === 'ara') {
        // Full-body Aru has a taller touch target than the existing Ara portrait.
        const topReach = 164
        return Math.abs(p.x - wx) <= 42 && wy >= p.y - topReach && wy <= p.y + 18
      }
      return Math.hypot(p.x - wx, p.y - wy) < 22
    })
    if (clickedUnit && !buildMode) {
      pendingAnimalObservationRef.current = null
      setMapOverview(false)
      setKidPanelOpen(false)
      showParentPanel ? setGame((prev) => ({ ...prev, selectedUnit: clickedUnit.id })) : selectPlayCompanion(clickedUnit.id as 'aru' | 'ara')
      setToast(`${clickedUnit.name} 선택됨 · ${clickedUnit.order === 'idle' ? '대기 중' : clickedUnit.order === 'hunt' ? '동물 친구 구경 중' : clickedUnit.order === 'build' ? '건설 중' : '작업 중'}`)
      return
    }
    const clickedAnimal = [...ambientAnimals].reverse().find((animal) => {
      const animalPosition = ambientAnimalPosition(animal, animationTimeRef.current)
      const animalPoint = iso(animalPosition.x, animalPosition.y)
      const hitPoint = animal.perchedOnTreeId ? { x: animalPoint.x + 12, y: animalPoint.y - 32 } : animalPoint
      return Math.hypot(hitPoint.x - wx, hitPoint.y - wy) < 17
    })
    const clickedButterfly = !clickedAnimal && (current.season === '봄' || current.season === '여름')
      ? Array.from({ length: 1 }, (_, index) => ambientButterflyPosition(current.seed, index, animationTimeRef.current)).filter((item): item is AmbientButterfly => Boolean(item)).find((item) => Math.hypot(item.screen.x - wx, item.screen.y - wy) < 12)
      : undefined
    const currentPhase = getDayPhase(current.tick)
    const clickedBird = !clickedAnimal && !clickedButterfly && (currentPhase === '아침' || currentPhase === '낮')
      ? Array.from({ length: 1 }, (_, index) => ambientBirdPosition(current.seed, index, animationTimeRef.current)).find((item) => Math.hypot(item.screen.x - wx, item.screen.y - wy) < 14)
      : undefined
    const clickedFirefly = !clickedAnimal && !clickedButterfly && !clickedBird && (current.season === '여름' || current.season === '가을') && (currentPhase === '저녁' || currentPhase === '밤')
      ? Array.from({ length: 1 }, (_, index) => ambientFireflyPosition(current.seed, index, animationTimeRef.current)).filter((item): item is AmbientFirefly => Boolean(item)).find((item) => Math.hypot(item.screen.x - wx, item.screen.y - wy) < 14)
      : undefined
    const clickedGarden = !clickedAnimal && !clickedButterfly && !clickedBird && !clickedFirefly
      ? [...current.gardens].reverse().find((garden) => (garden.kind === 'wildflower' || garden.kind === 'herb') && Math.hypot(iso(garden.x, garden.y).x - wx, iso(garden.x, garden.y).y - wy) < 17)
      : undefined
    const clickedMarker = !clickedAnimal && !clickedButterfly && !clickedBird && !clickedFirefly
      ? [...natureMarkers].reverse().find((marker) => {
          const p = iso(marker.x, marker.y)
          return Math.hypot(p.x - wx, p.y - 8 - wy) < 20
        })
      : undefined
    const clickedGarden = !clickedAnimal && !clickedButterfly && !clickedBird && !clickedFirefly && !clickedMarker
      ? [...current.gardens].reverse().find((garden) => (garden.kind === 'wildflower' || garden.kind === 'herb') && Math.hypot(iso(garden.x, garden.y).x - wx, iso(garden.x, garden.y).y - wy) < 17)
      : undefined
    const clickedNatureNode = !clickedAnimal && !clickedButterfly && !clickedBird && !clickedFirefly && !clickedMarker && !clickedGarden
      ? [...current.nodes].reverse().find((node) => (node.kind === 'deer' || node.kind === 'fish') && node.amount > 0 && Math.hypot(iso(node.x, node.y).x - wx, iso(node.x, node.y).y - wy) < 24)
      : undefined
    if (clickedAnimal || clickedButterfly || clickedBird || clickedFirefly || clickedMarker || clickedGarden || clickedNatureNode) {
      setMapOverview(false)
      setKidPanelOpen(false)
      const gardenSpecies = clickedGarden?.kind === 'wildflower' ? 'wildflower' : clickedGarden?.kind === 'herb' ? 'herb' : null
      const species: NatureSpecies = clickedAnimal ? clickedAnimal.species : clickedButterfly ? 'butterfly' : clickedBird ? 'bird' : clickedFirefly ? 'firefly' : clickedMarker ? clickedMarker.species : clickedNatureNode ? clickedNatureNode.kind as 'deer' | 'fish' : gardenSpecies!
      const targetTile = clickedAnimal
        ? (() => { const position = ambientAnimalPosition(clickedAnimal, animationTimeRef.current); return { x: Math.round(position.x), y: Math.round(position.y) } })()
        : clickedButterfly?.tile ?? clickedBird?.tile ?? clickedFirefly?.tile ?? (clickedMarker ? { x: clickedMarker.x, y: clickedMarker.y } : clickedNatureNode ? { x: clickedNatureNode.x, y: clickedNatureNode.y } : { x: clickedGarden!.x, y: clickedGarden!.y })
      const active = current.units.find((unit) => unit.id === current.selectedUnit)
      if (!active) return
      const alreadyKnown = current.natureDiscoveries.some((item) => item.species === species)
      const entry = NATURE_GUIDE.find((item) => item.species === species)
      const distance = Math.abs(active.x - targetTile.x) + Math.abs(active.y - targetTile.y)
      if (distance <= 2.2) {
        if (!alreadyKnown && canObserveNature(current, species)) setGame(observeNature(current, species))
        setNatureEncounter({ species, characterId: active.id === 'ara' ? 'ara' : 'aru', alreadyKnown })
        setToast(entry ? `${entry.label}을(를) 만났어요!` : '새로운 자연 친구를 만났어요!')
      } else {
        const candidates = [
          { x: targetTile.x + 1, y: targetTile.y }, { x: targetTile.x - 1, y: targetTile.y },
          { x: targetTile.x, y: targetTile.y + 1 }, { x: targetTile.x, y: targetTile.y - 1 },
        ].sort((a, b) => (Math.abs(a.x - active.x) + Math.abs(a.y - active.y)) - (Math.abs(b.x - active.x) + Math.abs(b.y - active.y)))
        let route: GameState | null = null
        for (const target of candidates) {
          const attempt = steerUnit(current, active.id, target)
          if (attempt !== current && (attempt.units.find((unit) => unit.id === active.id)?.path.length ?? 0) > 0) { route = attempt; break }
        }
        if (route) {
          pendingAnimalObservationRef.current = { species, target: targetTile, expiresAt: Date.now() + 30000, alreadyKnown }
          setGame(route)
          setToast(entry ? `${entry.label}에게 천천히 다가가고 있어요.` : '자연 친구에게 다가가고 있어요.')
        } else {
          setToast('그곳으로 가는 길을 찾지 못했어요.')
        }
      }
      return
    }
    pendingAnimalObservationRef.current = null
    const clickedNode = [...current.nodes].reverse().find((node) => {
      if (node.amount <= 0) return false
      const p = iso(node.x, node.y)
      return Math.hypot(p.x - wx, p.y - wy) < (node.kind === 'tree' ? 35 : 20)
    })
    if (clickedNode) {
      const label = clickedNode.kind === 'tree' ? '나무' : clickedNode.kind === 'stone' ? '돌멩이' : clickedNode.kind === 'berry' ? '열매' : '자연물'
      setToast(`${label}을 가까이에서 살펴봐요.`)
      return
    }
    setGame((prev) => orderMove(prev, prev.selectedUnit, point))
    setToast(`${selectedUnit.name}에게 이동을 지시했습니다.`)
  }

  function selectBuild(kind: BuildingKind) {
    if (!canBuild(game, kind)) { setToast('자원이 부족하거나 아직 해당 시대의 건축이 아닙니다.'); return }
    setBuildMode(kind); setToast(`${buildingNames[kind]}을(를) 지을 빈 땅을 선택하세요.`)
  }

  function runSimpleBuild(kind: BuildingKind) {
    // Child-facing decorating is an immediate, no-cost creative action. Era and
    // construction requirements remain available in the parent management panel.
    const relaxed = { ...game, creativeMode: true, era: '초기 철기' as GameState['era'], selectedUnit: game.selectedUnit }
    if (!canBuild(relaxed, kind)) { setToast('이 장식은 지금 마을에 놓기 어려워요. 다른 자리를 살펴봐요.'); return }
    const point = recommendBuildingSite(relaxed, kind)
    if (!point) { setToast('마을에 새로 꾸밀 자리가 없어요. 주변을 조금 정리해 볼까요?'); return }
    const next = placeBuilding(relaxed, kind, point)
    const originalIds = new Set(game.buildings.map((building) => building.id))
    const createdIds = new Set(next.buildings.filter((building) => !originalIds.has(building.id)).map((building) => building.id))
    setGame({
      ...next,
      era: game.era,
      creativeMode: game.creativeMode,
      selectedUnit: game.selectedUnit,
      stock: game.stock,
      units: game.units,
      buildings: next.buildings.map((building) => createdIds.has(building.id) ? { ...building, progress: 100 } : building),
    })
    setKidPanelOpen(false)
    setToast(`${BUILDINGS.find((item) => item.kind === kind)?.name ?? '새 장식'}을(를) 마을에 놓았어요.`)
  }

  function plantSimpleGarden(kind: 'wildflower' | 'berry' | 'herb' | 'waterlily') {
    const relaxed = game.creativeMode ? game : { ...game, creativeMode: true }
    if (!canPlantGarden(relaxed, kind)) { setToast('정원을 만들 자리가 조금 더 필요해요.'); return }
    const next = plantGarden(relaxed, kind)
    setGame({ ...next, creativeMode: game.creativeMode })
    setKidPanelOpen(false)
    setToast(next.log[0] ?? '작은 정원을 만들었어요!')
  }


  function sendFriendsForWalk() {
    setGame((prev) => ({
      ...prev,
      calmScene: true,
      autoWork: false,
      companionAutonomy: false,
      units: prev.units.map((unit) => (unit.id === 'aru' || unit.id === 'ara')
        ? { ...unit, path: [], targetId: null, order: 'idle' as const, progress: 0, companionTask: undefined, companionTaskTarget: undefined, ambientText: undefined, ambientUntilTick: undefined }
        : unit.id === 'player'
          ? { ...unit, path: [], targetId: null, order: 'idle' as const, companionTask: undefined, companionTaskTarget: undefined }
          : unit),
    }))
    setKidPanelOpen(false)
    setToast('한 친구를 움직이면 다른 친구가 천천히 뒤따라와요.')
  }


  function openKidTab(tab: 'friends' | 'decorate' | 'discover') {
    if (kidPanelOpen && kidTab === tab) {
      setKidPanelOpen(false)
      return
    }
    setKidTab(tab)
    setKidPanelOpen(true)
  }

  function startFreshGame() {
    if (!window.confirm('새로운 마을을 만들어 볼까요? 지금 마을은 브라우저에 백업되어 언제든 돌아올 수 있어요.')) return
    let backupAvailable = false
    try {
      const currentSave = window.localStorage.getItem(SAVE_KEY)
      if (currentSave) {
        // Never replace the active save until its backup has been written successfully.
        window.localStorage.setItem(`${SAVE_KEY}:backup`, currentSave)
        backupAvailable = true
      } else {
        backupAvailable = Boolean(window.localStorage.getItem(`${SAVE_KEY}:backup`))
      }
    } catch {
      setToast('이전 마을을 안전하게 백업하지 못했어요. 저장 공간을 확인한 뒤 다시 시도해 주세요.')
      return
    }
    setHasBackup(backupAvailable)
    const next = newGame()
    setGame(next); setBuildMode(null); setSelectedNode(null)
    setToast(backupAvailable ? '새로운 마을이 시작됐어요. 이전 마을도 안전하게 보관했어요.' : '새로운 마을이 시작됐어요.')
  }

  function restorePreviousGame() {
    try {
      const backup = window.localStorage.getItem(`${SAVE_KEY}:backup`)
      if (!backup) { setHasBackup(false); setToast('복원할 이전 마을이 없습니다.'); return }
      window.localStorage.setItem(SAVE_KEY, backup)
      window.localStorage.removeItem(`${SAVE_KEY}:backup`)
      const restored = loadGame()
      setGame(restored); setBuildMode(null); setSelectedNode(null); setHasBackup(false)
      setToast('이전 마을로 돌아왔어요.')
    } catch { setToast('이전 마을을 복원하지 못했습니다. 브라우저 저장 공간을 확인해 주세요.') }
  }

  return (
    <section className="game-view" aria-label="한반도의 새벽 게임">
      <canvas ref={canvasRef} className="game-canvas" onPointerDown={handleCanvasPointerDown} onPointerMove={handleCanvasPointerMove} onPointerUp={handleCanvasPointerUp} onPointerCancel={handleCanvasPointerUp} onWheel={handleCanvasWheel} onClick={handleCanvasClick} aria-label="마을 지도. 아루나 아라를 선택한 뒤 가고 싶은 바닥을 누르면 그곳으로 이동합니다. 두 손가락이나 확대·축소 버튼으로 화면 배율을 바꿀 수 있어요." />
      <div className="game-topline">
        <div className="game-title-block">
          <span className="game-eyebrow">서두르지 않아도 되는 곳</span>
          <strong>{showParentPanel ? settlementTier : '강가의 숲'}</strong>
          <span>{game.season} · {dayPhase}</span>
          <div className="sky-status" aria-label={`${isNight ? '밤' : dayPhase} · ${weatherLabel}`}>
            {isNight
              ? <Moon size={15} aria-hidden="true"/>
              : gameWeather === 'sunny'
                ? <Sun size={15} aria-hidden="true"/>
                : gameWeather === 'cloudy'
                  ? <Cloud size={15} aria-hidden="true"/>
                  : <CloudRain size={15} aria-hidden="true"/>}
            <b>{isNight ? '밤' : dayPhase} · {weatherLabel}</b>
            {isNight && <Star size={11} aria-hidden="true" className="sky-star"/>}
          </div>
        </div>
        <div className="game-controls"><button type="button" onClick={() => { setKidPanelOpen(false); setMapOverview((value) => !value) }} title={mapOverview ? '마을로 돌아가기' : '전체 지도 보기'} aria-label={mapOverview ? '마을로 돌아가기' : '전체 지도 보기'} aria-pressed={mapOverview}><MapIcon size={17}/></button><button type="button" className="zoom-control" disabled={mapOverview} onClick={() => adjustCameraZoom(-.10)} title="축소" aria-label="화면 축소">−</button><button type="button" className="zoom-control" disabled={mapOverview} onClick={() => adjustCameraZoom(.10)} title="확대" aria-label="화면 확대">＋</button><button type="button" className="zoom-reset" disabled={mapOverview} onClick={resetCameraZoom} title="기본 배율로 돌아가기" aria-label="기본 배율로 돌아가기">1×</button><button type="button" onClick={() => setPaused((v) => !v)} title={paused ? '계속 놀기' : '잠깐 쉬기'} aria-label={paused ? '계속 놀기' : '잠깐 쉬기'}>{paused ? <Play size={18}/> : <Pause size={18}/>}</button><button type="button" className="grownup-toggle" onClick={() => { setKidPanelOpen(false); setShowParentPanel((value) => !value) }} aria-expanded={showParentPanel}>{showParentPanel ? '놀이 화면' : '부모 메뉴'}</button></div>
      </div>
      {showParentPanel && <div className="resource-bar">
        <ResourceChip icon="🍎" label="식량" value={Math.floor(game.stock.food)}/>
        <ResourceChip icon="🪵" label="나무" value={game.stock.wood}/>
        <ResourceChip icon="🪨" label="돌" value={game.stock.stone}/>
        <ResourceChip icon="🌾" label="곡물" value={game.stock.grain}/>
        <ResourceChip icon="🧵" label="섬유" value={game.stock.fiber}/>
        <ResourceChip icon="🟤" label="점토" value={game.stock.clay}/>
        {game.stock.hide > 0 && <ResourceChip icon="🧶" label="천연 섬유" value={game.stock.hide}/>}
        {game.stock.pottery > 0 && <ResourceChip icon="🏺" label="토기" value={game.stock.pottery}/>}
        {game.stock.bronze > 0 && <ResourceChip icon="🟠" label="청동" value={game.stock.bronze}/>}
        {game.stock.ironTools > 0 && <ResourceChip icon="⚒️" label="철제 도구" value={game.stock.ironTools}/>}
        {game.era !== '신석기 정착기' && <><ResourceChip icon="🟠" label="구리" value={game.stock.copper}/><ResourceChip icon="⚪" label="주석" value={game.stock.tin}/></>} 
        {game.era === '초기 철기' && <ResourceChip icon="⛓️" label="철" value={game.stock.iron}/>} 
      </div>}
      <aside className={`game-sidebar ${showParentPanel ? 'parent-panel-open' : 'parent-panel-hidden'}`}>
        <div className="game-side-heading"><div><span>우리의 작은 마을</span><strong><Users size={14}/> 주민 {game.units.length}/{populationCapacity(game)}명</strong></div><span className="health-pill">모두의 기분 {getCommunityMood(game.units)}%</span></div>
        <div className="settlement-card">
          <div className="settlement-card-heading"><strong>마을 발전</strong><span>{settlementProgress.population}/{settlementProgress.capacity}명 수용</span></div>
          <div className="settlement-card-stats"><span>움집 <b>{settlementProgress.completedHuts}</b></span><span>밭 <b>{settlementProgress.farms}</b></span><span>가구 <b>{settlementProgress.households}</b></span><span>건물 <b>{settlementProgress.buildings}</b></span></div>
          <div className="settlement-stage-track"><i style={{ width: `${Math.min(100, settlementProgress.buildings * 12 + settlementProgress.population * 2)}%` }}/></div>
          <small>완성된 건물 사이에 마을 오솔길이 자연스럽게 연결됩니다.</small>
        </div>
        <div className="unit-list">
          {game.units.map((unit) => <button type="button" key={unit.id} className={`unit-card ${game.selectedUnit === unit.id ? 'selected' : ''}`} onClick={() => { setGame((prev) => ({ ...prev, selectedUnit: unit.id })); setToast(`${unit.name} 선택됨`) }}>
            {unit.id === 'aru' || unit.id === 'ara'
              ? <img className="unit-avatar" src={`/characters/${unit.id}/expressions/neutral.webp`} alt={`${unit.name} 초상화`} />
              : <span className="unit-color" style={{ background: unit.color }}/>}
            <span className="unit-card-copy"><strong>{unit.name}</strong><small>{getLifeStageLabel(unit)} · {Math.max(1, (unit.generation ?? 0) + 1)}세대 · {roleLabel(unit.role)} · {orderLabel(unit)} · 기분 {Math.round(unit.mood ?? 70)}%</small></span><span className="unit-mood" title={`기분 ${Math.round(unit.mood ?? 70)}%`}><i style={{ width: `${unit.mood ?? 70}%` }}/></span>
          </button>)}
        </div>
        <div className="worker-role-panel">
          <label htmlFor="worker-role-select">선택 주민의 역할</label>
          <select id="worker-role-select" value={selectedUnit.role} disabled={(selectedUnit.ageDays ?? 420) < 48} onChange={(event) => setGame((prev) => assignWorkerRole(prev, prev.selectedUnit, event.target.value as WorkerRole))}>
            {WORKER_ROLES.map((role) => <option key={role.value} value={role.value}>{role.label}</option>)}
          </select>
          <small>{(selectedUnit.ageDays ?? 420) < 48 ? '아직 성장 중입니다. 성인이 되면 일을 맡을 수 있습니다.' : WORKER_ROLES.find((role) => role.value === selectedUnit.role)?.description}</small>
        </div>
        <div className="social-panel">
          <div className="social-panel-heading"><strong><Heart size={13}/> 가족과 친구</strong><span>{householdRows.length}가구 · {settlementProgress.completedHuts}채의 움집</span></div>
          {householdRows.length > 0 && householdRows.map((household) => <div className="household-row" key={household.id}><Home size={12}/><span><strong>{household.memberNames.join(' · ')}</strong><small>{household.homeLabel} · {household.residents}명 · {household.childNames.length ? `아이: ${household.childNames.join(' · ')}` : '함께 살아가는 가구'}</small><small>공동 생산 기여 · {household.productionLabel}</small></span><Baby size={12}/><b>{household.childNames.length}</b></div>)}
          {relationshipRows.map((bond) => <div className="bond-row" key={bond.id}><span>{bond.aName} ↔ {bond.bName}</span><small>{getRelationshipLabel(bond.kind)} · 친밀도 {bond.affinity}</small><i><b style={{ width: `${bond.affinity}%` }}/></i></div>)}
          {relationshipRows.length === 0 && <p className="empty-bonds">주민들이 모닥불에서 대화를 나누면 관계가 쌓입니다.</p>}
        </div>
        <div className="specialty-panel">
          <div className="specialty-heading"><strong>우리 마을의 특화</strong><b>{localSpecialty.label}</b></div>
          <small>{localSpecialty.description}</small>
          <div className="specialty-grid"><span>농부 {game.units.filter((unit) => unit.role === 'farmer' && (unit.ageDays ?? 420) >= 48).length}</span><span>동물 관찰꾼 {game.units.filter((unit) => unit.role === 'hunter' && (unit.ageDays ?? 420) >= 48).length}</span><span>장인 {game.units.filter((unit) => unit.role === 'craftsman' && (unit.ageDays ?? 420) >= 48).length}</span></div>
        </div>
        <div className="trade-panel">
          <div className="trade-panel-heading"><strong><ArrowLeftRight size={13}/> 이웃 마을과 나눔</strong><span>{neighborRows.length}곳</span></div>
          {!hasTradePost && <p className="trade-lock">이웃 만남터를 지으면 이웃 마을 사람들이 놀러 오고 서로 필요한 물건을 나눌 수 있어요.</p>}
          {neighborRows.map((neighbor) => {
            const offers = TRADE_OFFERS[neighbor.id] ?? []
            const unlockedOffers = offers.filter((offer) => offer.minEra === '청동기' ? game.era !== '신석기 정착기' : game.era === '초기 철기')
            const cooldown = game.day - neighbor.lastTradeDay < 2
            const caravan = activeCaravanFor(game, neighbor.id)
            const statusText = caravan?.status === 'approaching' ? '이웃이 오는 중' : caravan?.status === 'arrived' ? '이웃 도착 · 함께 나누기' : caravan?.status === 'departing' ? '집으로 돌아가는 중' : getDiplomacyLabel(neighbor.relation)
            const canGift = game.stock.food >= 3 && game.day - neighbor.lastDiplomacyDay >= 1 && neighbor.relation !== 'allied'
            return <div className={`neighbor-card relation-${neighbor.relation}`} key={neighbor.id}>
              <div className="neighbor-card-heading"><span><strong>{neighbor.name}</strong><small>{neighbor.region} · {getSpecialtyLabel(neighbor.specialtyType)} 특화 · {neighbor.specialty}</small></span><b>{statusText} · {neighbor.affinity}</b></div>
              <div className="neighbor-affinity"><i><b style={{ width: `${neighbor.affinity}%` }}/></i></div>
              <div className="diplomacy-actions">
                {!caravan && <button type="button" disabled={!canInviteCaravan(game, neighbor.id)} onClick={() => { const next = inviteTradeCaravan(game, neighbor.id); setGame(next); setToast(next.log[0]) }}><Truck size={10}/> 이웃 초대 · 식량 5</button>}
                {caravan?.status === 'approaching' && <small className="caravan-status">도착까지 약 {Math.max(1, Math.ceil((caravan.arrivalTick - game.tick) / 42))}일</small>}
                {caravan?.status === 'arrived' && <small className="caravan-status">이웃 {caravan.visitorCount}명 · {caravan.traded ? '선물 나눔 완료' : '함께 나눌 준비가 되었어요'}</small>}
                {caravan?.status === 'departing' && <small className="caravan-status">이웃들이 집으로 돌아가는 중입니다.</small>}
                <button type="button" disabled={!canGift} onClick={() => { const next = sendDiplomaticGift(game, neighbor.id); setGame(next); setToast(next.log[0]) }}><Gift size={10}/> 작은 선물 · 식량 3</button>
                {neighbor.relation !== 'allied'
                  ? <button type="button" disabled={!canProposeAlliance(game, neighbor.id)} onClick={() => { const next = proposeAlliance(game, neighbor.id); setGame(next); setToast(next.log[0]) }}><Handshake size={10}/> 가까운 이웃 약속</button>
                  : <small className="caravan-status">서로 돕는 가까운 이웃입니다.</small>}
              </div>
              {neighbor.relation === 'allied' && (() => {
                const jointProject = (game.jointProjects ?? []).find((item) => item.settlementId === neighbor.id)
                return <div className="joint-project">
                  {!jointProject
                    ? <button type="button" disabled={!canStartJointProject(game, neighbor.id)} onClick={() => { const next = startJointProject(game, neighbor.id); setGame(next); setToast(next.log[0]) }}><Hammer size={10}/> 함께 걷는 산책길 · 나무 8 · 돌 4</button>
                    : <div className="joint-project-progress"><strong>{jointProject.completed ? '산책길 표지 완성' : '산책길 표지 만드는 중'}</strong><i><b style={{ width: `${jointProject.progress}%` }}/></i><small>{jointProject.completed ? '이웃 마을과 함께 걷는 길에 예쁜 표지가 세워졌습니다.' : `공사 ${Math.floor(jointProject.progress)}% · 우리 마을 건축가가 함께 도와줍니다.`}</small></div>}
                </div>
              })()}
              {unlockedOffers.length === 0 ? <small className="trade-lock">새로운 물건은 청동기와 철기 시대에 만나 볼 수 있어요.</small> : unlockedOffers.map((offer) => {
                const canTrade = canTradeWithSettlement(game, neighbor.id, offer.id)
                const giveText = Object.entries(offer.give).map(([key, value]) => `${({ food: '식량', grain: '곡물', fiber: '섬유', hide: '천연 섬유', pottery: '토기', bronze: '청동' } as Record<string,string>)[key] ?? key} ${value}`).join(' + ')
                const receiveText = Object.entries(offer.receive).map(([key, value]) => `${({ food: '식량', grain: '곡물', stone: '돌', clay: '점토', tin: '주석', iron: '철' } as Record<string,string>)[key] ?? key} ${value}`).join(' + ')
                const caravanCanTrade = caravan?.status === 'arrived' && !caravan.traded && canTrade
                return <div className="trade-offer" key={offer.id}><span><strong>{offer.title}</strong><small>{giveText} → {receiveText}</small></span><button type="button" disabled={!canTrade || (caravan?.status === 'arrived' && caravan.traded)} onClick={() => { const next = caravanCanTrade && caravan ? completeCaravanTrade(game, caravan.id, offer.id) : tradeWithSettlement(game, neighbor.id, offer.id); setGame(next); setToast(next.log[0]) }}>{!hasTradePost ? '만남 장소 필요' : !caravan ? '이웃 초대하기' : caravan.status === 'approaching' ? '오는 중' : caravan.status === 'departing' ? '집으로 돌아가는 중' : caravan.traded ? '거래 완료' : cooldown ? '휴식 중' : canTrade ? '함께 나누기' : '물자 부족'}</button></div>
              })}
              <small className="neighbor-footnote">물건 나눔 {neighbor.tradeCount}회 · {neighbor.relation === 'allied' ? '가까운 친구 · 서로 더 자주 방문해요' : '특산물에 따라 나눔 보너스'}</small>
            </div>
          })}
        </div>
        <div className="territory-panel">
          <div className="trade-panel-heading"><strong>🌿 함께 가꾸는 주변 자연</strong><span>{game.territories.length}곳의 자연 공간</span></div>
          {game.territories.map((territory) => {
            const neighbor = game.neighbors.find((item) => item.id === territory.neighborId)
            return <div className={`territory-row territory-${territory.access}`} key={territory.id}>
              <div className="territory-row-heading"><strong>{territory.name}</strong><b>{getTerritoryLabel(territory.access)}</b></div>
              <small>{neighbor?.name}와 함께 돌보는 곳 · {territory.resourceLabel}</small>
              <div className="territory-influence"><i><b style={{ width: `${Math.round((territory.localInfluence + territory.neighborInfluence) / 2)}%` }}/></i><span>우리와 이웃이 함께 가꾸는 정도</span></div>
              <div className="territory-tension"><span>함께 가꾸는 정도</span><b>{Math.max(0, Math.min(100, Math.round((territory.localInfluence + territory.neighborInfluence) / 2)))}%</b></div>
              <div className="diplomacy-actions">
                {territory.access === 'neighbor' && <button type="button" disabled={!canNegotiateTerritoryAccess(game, territory.id)} onClick={() => { const next = negotiateTerritoryAccess(game, territory.id); setGame(next); setToast(next.log[0]) }}>자연 함께 돌보기 · 식량 4</button>}
                {territory.access === 'shared' && <button type="button" disabled={!canSecureTerritory(game, territory.id)} onClick={() => { const next = secureTerritory(game, territory.id); setGame(next); setToast(next.log[0]) }}>함께 쉬는 쉼터 만들기 · 나무 10 · 돌 6</button>}
                {territory.access === 'local' && <small className="caravan-status">이곳의 자연 자원을 함께 돌보고 이용합니다.</small>}
                
              </div>
            </div>
          })}
        </div>
        <div className="heritage-panel">
          <div className="trade-panel-heading"><strong>🏺 마을의 문화와 축제</strong><span>{Object.values(game.artifacts).reduce((sum, value) => sum + value, 0)}점</span></div>
          <div className="artifact-counts"><span>비파형 동검 모형 <b>{game.artifacts.liaoningDagger}</b></span><span>축제와 모임 거울 <b>{game.artifacts.bronzeMirror}</b></span><span>청동 방울 <b>{game.artifacts.ritualBell}</b></span><span>세형 동검 모형 <b>{game.artifacts.koreanDagger}</b></span></div>
          {ARTIFACT_RECIPES.filter((recipe) => recipe.minEra === '청동기' ? game.era !== '신석기 정착기' : game.era === '초기 철기').map((recipe) => <div className="heritage-recipe" key={recipe.kind}><span><strong>{recipe.label}</strong><small>청동 {recipe.bronze} · 지식 {recipe.knowledge}</small></span><button type="button" disabled={!canCraftBronzeArtifact(game, recipe.kind)} onClick={() => { const next = craftBronzeArtifact(game, recipe.kind); setGame(next); setToast(next.log[0]) }}>제작</button></div>)}
          <button className="ritual-button" type="button" disabled={!canHoldSeasonalRitual(game)} onClick={() => { const next = holdSeasonalRitual(game); setGame(next); setToast(next.log[0]) }}>계절 마을 축제 · 식량 8</button>
          <small className="territory-note">청동 거울과 방울로 마을을 꾸미고, 계절마다 이웃과 작은 축제를 열어 보세요.</small>
        </div>
        <div className="peaceful-panel">
          <div className="trade-panel-heading"><strong><Flower2 size={13}/> 평화로운 마을 생활</strong><span>오늘도 평온해요</span></div>
          <p className="peaceful-copy">여기는 서두르지 않아도 되는 평화로운 마을이에요. 주민과 동물, 이웃을 돌보며 천천히 함께 성장해 보세요.</p>
          <div className="peaceful-actions">
            <button type="button" disabled={!canHoldVillagePicnic(game)} onClick={() => { const next = holdVillagePicnic(game); setGame(next); setToast(next.log[0]) }}><span>🧺</span><b>모두 함께 소풍</b><small>식량 8 · 기분과 우호도 상승</small></button>
            <button type="button" disabled={!canTakeNatureWalk(game)} onClick={() => { const next = takeNatureWalk(game); setGame(next); setToast(next.log[0]) }}><span>🌿</span><b>숲길 산책</b><small>무료 · 기분과 지식 상승</small></button>
          </div>
          <div className="peaceful-facts"><span>🦌 사슴은 해치지 않고 멀리서 구경해요.</span><span>🤝 이웃과는 선물과 물건 나눔으로 친해져요.</span><span>🌱 식량이 부족해도 주민이 다치거나 떠나지 않아요.</span></div>
        </div>
        <div className="nature-life-panel">
          <div className="trade-panel-heading"><strong>🌼 정원과 자연 도감</strong><span>{game.natureDiscoveries.length}/{NATURE_GUIDE.length}종 발견</span></div>
          <p className="nature-copy">꽃과 향기 풀을 심고, 계절마다 만나는 자연 친구를 도감에 기록해 보세요.</p>
          <div className="companion-activity-panel">
            <div className="companion-activity-heading"><strong>아루와 아라의 오늘</strong><span>함께하는 작은 일</span></div>
            <div className="companion-activity-actions">
              <button type="button" disabled={!canCompanionCareGarden(game, 'aru')} onClick={() => { const next = assignCompanionGardenCare(game, 'aru'); setGame(next); setToast(next.log[0]) }}><span>🌱</span><b>아루, 정원 돌보기</b></button>
              <button type="button" disabled={!canCompanionCareGarden(game, 'ara')} onClick={() => { const next = assignCompanionGardenCare(game, 'ara'); setGame(next); setToast(next.log[0]) }}><span>🌼</span><b>아라, 꽃 돌보기</b></button>
              <button type="button" disabled={!canStartCompanionNatureWalk(game)} onClick={() => { const next = startCompanionNatureWalk(game); setGame(next); setToast(next.log[0]) }}><span>🦋</span><b>둘이서 숲길 산책</b></button>
              <button type="button" disabled={!canPrepareFestival(game)} onClick={() => { const next = prepareFestival(game); setGame(next); setToast(next.log[0]) }}><span>🏮</span><b>축제 함께 준비</b></button>
            </div>
            <div className="festival-prep-meter"><span>축제 준비</span><i><b style={{ width: `${game.culture.festivalPrep ?? 0}%` }}/></i><strong>{game.culture.festivalPrep ?? 0}%</strong></div>
            <div className="companion-activity-history">{(game.companionActivities ?? []).slice(-3).reverse().map((activity) => <span key={activity.id}>제{activity.day}일 · {activity.characterName}: {activity.title}</span>)}{!(game.companionActivities ?? []).length && <span>아루와 아라에게 작은 일을 부탁해 보세요.</span>}</div>
          </div>
          <div className="garden-action-grid">
            {GARDEN_OPTIONS.map((option) => <button type="button" key={option.kind} disabled={!canPlantGarden(game, option.kind)} onClick={() => { const next = plantGarden(game, option.kind); setGame(next); setToast(next.log[0]) }}>
              <span>{option.icon}</span><b>{option.label}</b><small>{game.creativeMode ? '재료 없이 심기' : costText(option.cost)}</small>
            </button>)}
          </div>
          <div className="garden-summary"><span>🌱 정원 {game.gardens.length}/36</span><span>🌸 꽃과 풀의 성장 {game.gardens.length ? Math.round(game.gardens.reduce((sum, item) => sum + item.growth, 0) / game.gardens.length) : 0}%</span><span>🫐 열매 덤불 {game.gardens.filter((item) => item.kind === 'berry').length}곳</span></div>
          <div className="nature-observe-list">
            {NATURE_GUIDE.map((entry) => {
              const found = game.natureDiscoveries.some((item) => item.species === entry.species)
              const available = canObserveNature(game, entry.species)
              const discovery = game.natureDiscoveries.find((item) => item.species === entry.species)
              return <div className={`nature-entry ${found ? 'found' : ''}`} key={entry.species}>
                <span className="nature-entry-icon">{entry.icon}</span><span className="nature-entry-copy"><b>{entry.label}</b><small>{found ? `${discovery?.discoveredDay}일째 발견 · ${entry.description}` : entry.description}</small></span>
                <button type="button" disabled={found || !available} onClick={() => { const next = observeNature(game, entry.species); setGame(next); setToast(next.log[0]) }}>{found ? '기록됨' : available ? '관찰하기' : '다음에'}</button>
              </div>
            })}
          </div>
          <div className="season-festival-card">
            <span className="season-festival-icon">{game.season === '봄' ? '🌷' : game.season === '여름' ? '✨' : game.season === '가을' ? '🍎' : '🔥'}</span>
            <div><b>{game.season === '봄' ? '들꽃 맞이 축제' : game.season === '여름' ? '강가 반딧불 축제' : game.season === '가을' ? '풍성한 열매 나눔' : '모닥불 옛이야기 밤'}</b><small>주민과 이웃이 함께하는 작은 계절 모임 · {game.creativeMode ? '재료 없이' : '식량 3 · 4일 간격'}</small></div>
            <button type="button" disabled={!canHoldSeasonalFestival(game)} onClick={() => { const next = holdSeasonalFestival(game); setGame(next); setToast(next.log[0]) }}>함께 즐기기</button>
          </div>
          <div className="festival-history">{game.festivals.slice(-2).reverse().map((festival) => <span key={festival.id}>제{festival.day}일 · {festival.title}</span>)}{game.festivals.length === 0 && <span>첫 축제를 열면 이곳에 마을의 추억이 남아요.</span>}</div>
        </div>
        <div className="culture-panel">
          <div className="trade-panel-heading"><strong>🪨 마을의 추억과 문화</strong><span>마을의 자랑 {game.culture.prestige}</span></div>
          <div className="culture-stats"><span>고인돌 {game.culture.dolmenCount}</span><span>축제와 모임 {game.culture.rituals}회</span><span>유물 {Object.values(game.artifacts).reduce((sum, n) => sum + n, 0)}점</span></div>
          <label className="culture-leader-label" htmlFor="community-leader">마을 대표</label>
          <div className="leader-select-row"><select id="community-leader" value={game.culture.leaderId ?? ''} onChange={(event) => { if (event.target.value) { const next = appointCommunityLeader(game, event.target.value); setGame(next); setToast(next.log[0]) } }}><option value="">대표 선택</option>{game.units.filter((unit) => (unit.ageDays ?? 420) >= 48).map((unit) => <option key={unit.id} value={unit.id}>{unit.name}</option>)}</select><small>{game.units.find((unit) => unit.id === game.culture.leaderId)?.name ?? '아직 선출되지 않음'}</small></div>
          <button className="ritual-button" type="button" disabled={!canHoldDolmenRite(game)} onClick={() => { const next = holdDolmenRite(game); setGame(next); setToast(next.log[0]) }}>고인돌 앞 옛이야기 모임 · 식량 8</button>
          <div className="milestone-list">{game.culture.milestones.slice(-4).reverse().map((item) => <div key={item.id}><strong>제{item.day}일 · {item.title}</strong><small>{item.description}</small></div>)}{game.culture.milestones.length === 0 && <small>마을 축제, 큰돌 기념물, 여행와 시대 발전의 추억이 이곳에 쌓입니다.</small>}</div>
        </div>
        <div className="peninsula-panel">
          <div className="trade-panel-heading"><strong><Compass size={13}/> 한반도 여행 지도</strong><span>{game.peninsula.regions.filter((region) => ['capital','outpost','settlement'].includes(region.status)).length}곳의 마을</span></div>
          <svg className="peninsula-map" viewBox="0 0 100 100" role="img" aria-label="한반도 한반도 여행 지도">
            <path d="M55 4 L69 9 L73 17 L70 24 L80 31 L73 40 L76 48 L69 55 L74 64 L65 74 L61 84 L52 93 L43 90 L40 80 L31 73 L27 63 L21 57 L25 48 L20 40 L29 31 L31 22 L40 17 L44 8 Z" fill="rgba(145,157,117,.23)" stroke="rgba(223,207,166,.65)" strokeWidth="1.4"/>
            <path d="M48 8 Q42 25 50 37 T47 62 T53 89" fill="none" stroke="rgba(127,177,177,.55)" strokeWidth="1.5" strokeDasharray="2 2"/>
            {game.peninsula.regions.map((region) => <g key={region.id}><circle cx={region.mapX} cy={region.mapY} r={region.status === 'capital' ? 4 : 3} fill={region.status === 'capital' ? '#f0cd7e' : ['outpost','settlement'].includes(region.status) ? '#a9d08f' : region.status === 'discovered' || region.status === 'expedition' ? '#d8b77d' : '#657365'} stroke="#18251e" strokeWidth="1"/><circle cx={region.mapX} cy={region.mapY} r={region.status === 'capital' ? 6 : 5} fill="none" stroke="rgba(247,232,200,.3)"/></g>)}
          </svg>
          <div className="region-list">{game.peninsula.regions.filter((region) => region.status !== 'capital').map((region) => {
            const expedition = game.peninsula.expeditions.find((item) => item.regionId === region.id && item.status === 'travelling')
            const status = region.status === 'undiscovered' ? '아직 가 보지 않은 곳' : region.status === 'expedition' ? '여행 중' : region.status === 'discovered' ? '새로운 곳 발견' : region.status === 'outpost' ? '작은 마을' : '이웃 마을'
            return <div className="region-card" key={region.id}><div><strong>{region.name}</strong><small>{region.zone} · {region.specialtyLabel} · {status}</small><small>{region.resourceLabel}{region.population ? ` · 인구 ${region.population}` : ''}</small></div>{region.status === 'undiscovered' ? <button type="button" disabled={!canDispatchExpedition(game, region.id)} onClick={() => { const next = dispatchExpedition(game, region.id); setGame(next); setToast(next.log[0]) }}>함께 둘러보기 · 식량 8</button> : region.status === 'expedition' ? <small>도착까지 {Math.max(0, Math.ceil(((expedition?.arrivalTick ?? game.tick) - game.tick) / 42))}일</small> : region.status === 'discovered' ? <button type="button" disabled={!canEstablishOutpost(game, region.id)} onClick={() => { const next = establishOutpost(game, region.id); setGame(next); setToast(next.log[0]) }}>작은 마을 만들기 · 식량 10</button> : <button type="button" disabled={!canSupportOutpost(game, region.id)} onClick={() => { const next = supportOutpost(game, region.id); setGame(next); setToast(next.log[0]) }}>이웃 돕기 · 식량 6</button>}</div>
          })}</div>
          <small>새로운 곳을 둘러보고 마음에 들면 작은 마을을 만들 수 있습니다. 서부 평야·남부 해안은 신석기부터, 북동 산지·북서 물길은 청동기부터, 동남 골짜기는 초기 철기부터 개척할 수 있습니다. 지도는 역사적 국경이 아닌 게임용 개략도입니다.</small>
        </div>
        <div className="regional-network-panel">
          <div className="trade-panel-heading"><strong>🏛️ 이웃 마을과 함께하는 모임</strong><span>함께한 시간 {regionalStanding.score}</span></div>
          <strong className="regional-standing-title">{regionalStanding.title}</strong>
          <small>가까운 이웃 {regionalStanding.alliedCount}곳 · 함께 가꾸는 곳 {regionalStanding.sharedTerritories + regionalStanding.controlledTerritories}곳</small>
          {regionalStanding.memberNames.length > 0 && <small>연결된 취락: {regionalStanding.memberNames.join(' · ')}</small>}
          <button type="button" disabled={!canConveneRegionalCouncil(game)} onClick={() => { const next = conveneRegionalCouncil(game); setGame(next); setToast(next.log[0]) }}>이웃 마을 모임 열기 · 식량 8 · 토기 1</button>
          {game.regionalNetwork.leagueEstablished && <small className="caravan-status">이웃 마을 모임 {game.regionalNetwork.councilCount}회 · 함께 축제와 산책길을 준비합니다.</small>}
          {!game.regionalNetwork.leagueEstablished && <small>가까운 이웃 마을 두 곳과 친해지면 작은 모임을 열 수 있습니다.</small>}
        </div>
        <div className="auto-work-row"><span><Heart size={13}/> 마을 친구들의 자유로운 일상</span><button type="button" className={game.calmScene === false ? 'switch on' : 'switch'} aria-pressed={game.calmScene === false} onClick={() => setGame((prev) => { const enable = prev.calmScene !== false; return { ...prev, calmScene: !enable, autoWork: enable, companionAutonomy: enable, units: enable ? prev.units : prev.units.map((unit) => ({ ...unit, path: [], targetId: null, order: 'idle' as const, progress: 0, companionTask: undefined, companionTaskTarget: undefined })) } })}>{game.calmScene === false ? '켜짐' : '차분하게'}</button></div>
        <small className="companion-autonomy-note">차분한 모드에서는 선택한 친구와 동료 한 명만 함께 움직입니다. 켜면 주민들의 자율 작업과 일상 이동이 다시 시작됩니다.</small>
        <div className="build-heading"><strong><Hammer size={14}/> 마을 꾸미기</strong><span>집과 정자, 꽃밭을 지어 보세요</span></div>
        <button type="button" className={`creative-mode-toggle ${game.creativeMode ? 'active' : ''}`} aria-pressed={Boolean(game.creativeMode)} onClick={() => setGame((prev) => setCreativeMode(prev, !prev.creativeMode))}><span>{game.creativeMode ? '🌼 편안한 꾸미기 모드 켜짐' : '🧺 편안한 꾸미기 모드'}</span><small>{game.creativeMode ? '건축 재료 없이 자유롭게 지어요 · 시대 조건은 유지' : '켜면 건축 재료를 사용하지 않고 자유롭게 꾸밀 수 있어요'}</small></button>
        <div className="build-list">
          {visibleBuildings.map((item) => <button type="button" key={item.kind} className={`build-option ${buildMode === item.kind ? 'active' : ''}`} onClick={() => selectBuild(item.kind)} disabled={!canBuild(game, item.kind)}>
            <span className="build-icon">{item.kind === 'farm' ? '🌱' : item.kind === 'campfire' ? '🔥' : item.kind === 'storage' ? '🧺' : item.kind === 'kiln' ? '🏺' : item.kind === 'bronze_workshop' ? '🟠' : item.kind === 'trade_post' ? '🛖' : item.kind === 'iron_furnace' ? '⚒️' : item.kind === 'palisade' ? '🌷' : item.kind === 'watchtower' ? '🌅' : item.kind === 'training_yard' ? '🛝' : item.kind === 'dolmen' ? '🪨' : '🏠'}</span>
            <span><strong>{item.name}</strong><small>{game.creativeMode ? '재료 없이 지어요' : costText(item.cost)}</small></span>
          </button>)}
        </div>
        {buildMode && <div className="recommended-site"><span>지형과 마을 동선을 고려한 추천 부지</span><button type="button" onClick={() => {
          const point = recommendBuildingSite(game, buildMode)
          if (!point) { setToast('추천할 수 있는 빈 땅이 없습니다.'); return }
          const next = placeBuilding(game, buildMode, point)
          setGame(next); setBuildMode(null)
          setToast(next.buildings.length > game.buildings.length ? `${buildingNames[buildMode]} 추천 부지에 공사를 시작했습니다.` : next.log[0])
        }}>추천 위치에 건설</button></div>}
        <div className="age-progress"><div className="age-progress-heading"><strong><BookOpen size={13}/> 시대 발전</strong><span>지식 {game.knowledge}</span></div>
          <div className="age-meter"><i style={{ width: `${Math.min(100, game.knowledge / (game.era === '신석기 정착기' ? 45 : game.era === '청동기' ? 130 : 300) * 100)}%` }}/></div>
          <p>{ageCheck.reason}</p><button type="button" onClick={() => { const next = advanceEra(game); setGame(next); setToast(next.era !== game.era ? `${next.era} 시대에 진입했습니다!` : next.log[0]) }} disabled={!ageCheck.ok}>시대 발전</button>
        </div>
        <div className="game-log"><strong>최근 소식</strong>{game.log.slice(0,3).map((line, index) => <p key={`${index}-${line}`}>{line}</p>)}</div>
      </aside>
      {!showParentPanel && <section className="kid-hub" aria-label="어린이 놀이 메뉴">
        {kidPanelOpen && <div className="kid-panel">
          {kidTab === 'friends' && <>
            <div className="kid-panel-heading"><strong>함께 마을을 둘러볼 친구</strong><span>아루와 아라 중 한 명을 선택해 보세요</span></div>
            <div className="kid-friends">
              {(['aru', 'ara'] as const).map((id) => {
                const friend = game.units.find((unit) => unit.id === id)
                if (!friend) return null
                const status = friend.companionTask === 'nature_walk' ? '숲길을 걷는 중' : friend.companionTask === 'garden_care' ? '정원을 돌보는 중' : friend.companionTask === 'festival_prep' ? '모임을 준비하는 중' : friend.companionTask === 'hearth_chat' ? '모닥불 곁에서 쉬는 중' : '함께 둘러볼 수 있어요'
                return <button type="button" key={id} className={`kid-friend-card ${game.selectedUnit === id ? 'selected' : ''}`} onClick={() => { setMapOverview(false); setKidPanelOpen(false); selectPlayCompanion(id); setToast(`${friend.name}와 함께 마을을 둘러봐요!`) }}>
                  <img src={`/characters/${id}/expressions/soft-smile.webp`} alt={friend.name}/>
                  <span><strong>{friend.name}</strong><small>{status}</small></span>
                </button>
              })}
            </div>
            <div className="kid-action-row">
              <button type="button" className="kid-action primary" onClick={sendFriendsForWalk}><Compass size={16}/> 함께 산책</button>
              <button type="button" className="kid-action" disabled={!canStartCompanionHearthRest(game)} onClick={() => { const next = startCompanionHearthRest(game); setGame(next); setKidPanelOpen(false); setToast('모닥불 곁에서 잠시 쉬어요.') }}><Heart size={16}/> 모닥불 휴식</button>
            </div>
          </>}
          {kidTab === 'decorate' && <>
            <div className="kid-panel-heading"><strong>마을에 작은 변화를 더해요</strong><span>원하는 장소를 골라 마을을 가꿔 보세요</span></div>
            <div className="kid-decor-grid">
              <button type="button" onClick={() => runSimpleBuild('hut')}><span><Home size={21}/></span><strong>움집</strong></button>
              <button type="button" onClick={() => runSimpleBuild('training_yard')}><span><Users size={21}/></span><strong>놀이마당</strong></button>
              <button type="button" onClick={() => runSimpleBuild('watchtower')}><span>🌿</span><strong>강가 쉼터</strong></button>
              <button type="button" onClick={() => runSimpleBuild('farm')}><span>🌱</span><strong>작은 텃밭</strong></button>
              <button type="button" onClick={() => plantSimpleGarden('wildflower')}><span><Flower2 size={21}/></span><strong>들꽃 정원</strong></button>
              <button type="button" onClick={() => plantSimpleGarden('berry')}><span>🫐</span><strong>열매 덤불</strong></button>
            </div>
          </>}
          {kidTab === 'discover' && <>
            <div className="kid-panel-heading"><strong>오늘은 무엇을 만났을까요?</strong><span>기록을 채우지 않아도 괜찮아요. 천천히 구경해요.</span></div>
            <div className="kid-discovery-summary"><span><BookOpen size={20}/></span><strong>우리 주변에서 만난 자연 친구들</strong></div>
            <div className="kid-discovery-summary"><span><Heart size={18}/></span><strong>오늘은 천천히 둘러봐도 좋아요.</strong></div>
            {game.natureDiscoveries.length > 0 && <div className="kid-discovery-list">{game.natureDiscoveries.slice(-4).map((item) => { const entry = NATURE_GUIDE.find((guide) => guide.species === item.species); return <span key={item.species}>{entry?.icon} {entry?.label}</span> })}</div>}
            {(game.companionActivities ?? []).length > 0 && <div className="kid-memory-list"><strong>함께한 작은 순간</strong>{game.companionActivities.slice(-2).reverse().map((item) => <p key={item.id}>{item.title} <span>· {item.characterName}</span></p>)}</div>}
          </>}
        </div>}
        <nav className="kid-tabs" aria-label="놀이 메뉴">
          <button type="button" className={kidPanelOpen && kidTab === 'friends' ? 'active' : ''} aria-expanded={kidPanelOpen && kidTab === 'friends'} onClick={() => openKidTab('friends')}><span><Users size={19}/></span><strong>친구</strong></button>
          <button type="button" className={kidPanelOpen && kidTab === 'decorate' ? 'active' : ''} aria-expanded={kidPanelOpen && kidTab === 'decorate'} onClick={() => openKidTab('decorate')}><span><Home size={19}/></span><strong>꾸미기</strong></button>
          <button type="button" className={kidPanelOpen && kidTab === 'discover' ? 'active' : ''} aria-expanded={kidPanelOpen && kidTab === 'discover'} onClick={() => openKidTab('discover')}><span><Compass size={19}/></span><strong>관찰</strong></button>
        </nav>
        {kidPanelOpen && <div className="kid-toast" role="status">{toast}</div>}
      </section>}
      {showParentPanel && <div className="parent-panel-hint"><button type="button" onClick={() => setShowParentPanel(false)}>아이 놀이 화면으로 돌아가기</button><button type="button" onClick={() => setSpeed((value) => value === 0.5 ? 1 : value === 1 ? 2 : 0.5)}>속도 {speed}×</button><button type="button" onClick={startFreshGame}><RotateCcw size={13}/> 새 마을</button>{hasBackup && <button type="button" onClick={restorePreviousGame}>이전 마을 복원</button>}<span className={`save-indicator ${saveState}`}><span/> {saveState === 'saved' ? '자동 저장됨' : '저장 공간 확인 필요'}</span></div>}
      {showParentPanel && <div className="game-hint"><MapPin size={12}/>{toast}<span> · 부모 관리 화면</span></div>}
      {buildMode && <button className="cancel-build" type="button" onClick={() => { setBuildMode(null); setToast('건설을 취소했습니다.') }}>건설 취소</button>}
      {selectedTarget && <div className="target-card"><strong>{resourceMeta[selectedTarget.kind].icon} {resourceMeta[selectedTarget.kind].label}</strong><span>남은 양 {selectedTarget.amount}</span><button type="button" onClick={() => setSelectedNode(null)}>×</button></div>}
    </section>
  )
}

function ResourceChip({ icon, label, value, warning = false }: { icon: string; label: string; value: number; warning?: boolean }) {
  return <div className={`resource-chip${warning ? ' warning' : ''}`}><span>{icon}</span><small>{label}</small><strong>{value}</strong></div>
}
