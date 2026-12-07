import { useCallback, useEffect, useMemo, useRef, useState, type MouseEvent as ReactMouseEvent, type PointerEvent as ReactPointerEvent, type WheelEvent as ReactWheelEvent } from 'react'
import { BookOpen, Compass, Heart, Home, Map as MapIcon, Pause, Play, Users, Flower2, Sun, Moon, Cloud, CloudRain, Star, X } from 'lucide-react'
import { Music2, Volume2, VolumeX, Waves } from 'lucide-react'
import { BGM_TRACKS, startImpressionistBgm, startNatureAmbience, type BgmController, type BgmTrackId, type NatureAmbienceController, type NatureSoundScene } from './bgm'
import {
  BUILDINGS, MAP_H, MAP_W, MAP_HOME_OFFSET_X, MAP_HOME_OFFSET_Y, TILE_W, STONE_AXE_MAX_DURABILITY, isRiverFordTile, cardinalDirection, advanceCompanionMovement, getDayPhase, getWeatherForDay, getVillageRoads, loadGame, orderGather, startGathering, orderMove, saveGame, terrainAt, tickGame, NATURE_GUIDE, canObserveNature, observeNature, getDailyMoment, hasExperiencedDailyMoment, startDailyMomentVisit, canCraftStoneAxe, craftStoneAxe, canStartCompanionHearthRest, startCompanionHearthRest, steerUnit, canBuild, recommendBuildingSite, placeBuilding, canPlantGarden, plantGarden, recordBuildingVisit,
  type Building, type BuildingKind, type GameState, type Unit, type Point, type Weather, type NatureSpecies, type ResourceKind, SAVE_KEY, interactWithNature
} from './world'
import './game.css'

type Layout = { scale: number; offsetX: number; offsetY: number; width: number; height: number }
const emptyLayout: Layout = { scale: 1, offsetX: 0, offsetY: 0, width: 0, height: 0 }


// The world keeps its simple tile coordinates, but the display uses a 3/4 top-down
// projection rather than diamond-shaped strategy-game isometric tiles. This gives
// the scene a cozy 2.5D life-sim feel while keeping movement and pathfinding 2D.
const DEPTH_STEP = TILE_W * .78
const MIN_CAMERA_ZOOM = .02
// A slower clock and restrained visual tempo keep the village calm on every device.
const WORLD_TICK_INTERVAL_MS = 4500
const COMPANION_STEP_INTERVAL_MS = 560
const KEYBOARD_STEP_INTERVAL_MS = 310
const VISUAL_TIME_SCALE = .52
function worldPerspective(y: number) {
  const depth = Math.max(0, Math.min(1, y / Math.max(1, MAP_H - 1)))
  return .86 + depth * .28
}
function iso(x: number, y: number) { return { x: (x + .5) * TILE_W, y: (y + .5) * DEPTH_STEP } }
function applyCreatureHeading(ctx: CanvasRenderingContext2D, screenDx: number, screenDy: number) {
  if (Math.hypot(screenDx, screenDy) < .001) return
  const facingLeft = screenDx < 0
  const pitch = Math.atan2(screenDy, Math.max(.001, Math.abs(screenDx)))
  ctx.rotate(facingLeft ? -pitch : pitch)
  if (facingLeft) ctx.scale(-1, 1)
}
function seeded(seed: number, x: number, y: number, salt = 0) { let v = Math.sin(seed * .00013 + x * 127.1 + y * 311.7 + salt * 74.7) * 43758.5453; return v - Math.floor(v) }
const terrainColorCache = new Map<string, string>()

function tileColorAt(terrain: ReturnType<typeof terrainAt>, x: number, y: number, seed: number, season: GameState['season']): string {
  const cacheKey = `${seed}:${season}:${x}:${y}`
  const cached = terrainColorCache.get(cacheKey)
  if (cached) return cached
  // Blend neighboring terrain palettes before painting each tile, rather than
  // laying rectangular gradient strips over hard terrain boundaries.
  const own = tileColor(terrain, .75, season)
  const shifts = [16, 8, 0]
  const totals = [0, 0, 0]
  let totalWeight = 0
  for (let dy = -1; dy <= 1; dy += 1) {
    for (let dx = -1; dx <= 1; dx += 1) {
      const nx = x + dx, ny = y + dy
      if (nx < 0 || ny < 0 || nx >= MAP_W || ny >= MAP_H) continue
      const neighborTerrain = dx === 0 && dy === 0 ? terrain : terrainAt(nx, ny, seed)
      const color = tileColor(neighborTerrain, .75, season)
      const value = Number.parseInt(color.slice(1), 16)
      const weight = dx === 0 && dy === 0 ? 3.4 : Math.exp(-(dx * dx + dy * dy) * .72)
      shifts.forEach((shift, index) => { totals[index] += ((value >> shift) & 255) * weight })
      totalWeight += weight
    }
  }
  const ownValue = Number.parseInt(own.slice(1), 16)
  const rgb = shifts.map((shift, index) => Math.round((totals[index] / totalWeight) * .58 + ((ownValue >> shift) & 255) * .42))
  const result = '#' + rgb.map((value) => value.toString(16).padStart(2, '0')).join('')
  if (terrainColorCache.size > 240000) terrainColorCache.clear()
  terrainColorCache.set(cacheKey, result)
  return result
}

function blendGroundColors(first: string, second: string, amount: number): string {
  const a = Number.parseInt(first.slice(1), 16)
  const b = Number.parseInt(second.slice(1), 16)
  const t = Math.max(0, Math.min(1, amount))
  const channel = (shift: number) => Math.round(((a >> shift) & 255) * (1 - t) + ((b >> shift) & 255) * t)
  return `rgb(${channel(16)}, ${channel(8)}, ${channel(0)})`
}

function drawGroundBoundaryBlend(
  ctx: CanvasRenderingContext2D,
  center: Point,
  side: 'left' | 'right' | 'top' | 'bottom',
  ownColor: string,
  neighborColor: string,
) {
  const edgeColor = blendGroundColors(ownColor, neighborColor, .5)
  const width = 19
  const left = center.x - TILE_W / 2
  const top = center.y - DEPTH_STEP / 2
  ctx.save()
  ctx.beginPath()
  ctx.rect(left, top, TILE_W, DEPTH_STEP)
  ctx.clip()
  let gradient: CanvasGradient
  if (side === 'left') {
    gradient = ctx.createLinearGradient(left, 0, left + width, 0)
    gradient.addColorStop(0, edgeColor); gradient.addColorStop(1, ownColor)
    ctx.fillStyle = gradient; ctx.fillRect(left, top, width, DEPTH_STEP)
  } else if (side === 'right') {
    gradient = ctx.createLinearGradient(left + TILE_W - width, 0, left + TILE_W, 0)
    gradient.addColorStop(0, ownColor); gradient.addColorStop(1, edgeColor)
    ctx.fillStyle = gradient; ctx.fillRect(left + TILE_W - width, top, width, DEPTH_STEP)
  } else if (side === 'top') {
    gradient = ctx.createLinearGradient(0, top, 0, top + width)
    gradient.addColorStop(0, edgeColor); gradient.addColorStop(1, ownColor)
    ctx.fillStyle = gradient; ctx.fillRect(left, top, TILE_W, width)
  } else {
    gradient = ctx.createLinearGradient(0, top + DEPTH_STEP - width, 0, top + DEPTH_STEP)
    gradient.addColorStop(0, ownColor); gradient.addColorStop(1, edgeColor)
    ctx.fillStyle = gradient; ctx.fillRect(left, top + DEPTH_STEP - width, TILE_W, width)
  }
  ctx.restore()
}


/** Large, seed-stable silhouettes make the four distant regions readable at a glance. */
function drawRegionalLandmarks(
  ctx: CanvasRenderingContext2D,
  seed: number,
  minX: number,
  minY: number,
  maxX: number,
  maxY: number,
) {
  const landmarks = [
    { kind: 'flower', x: MAP_W * .18, y: MAP_H * .17, label: '꽃바람 고개' },
    { kind: 'snow', x: MAP_W * .82, y: MAP_H * .15, label: '흰눈 능선' },
    { kind: 'rock', x: MAP_W * .84, y: MAP_H * .78, label: '거인의 바위문' },
    { kind: 'coast', x: MAP_W * .13 + 23, y: MAP_H * .86, label: '바람곶 해안' },
  ] as const

  for (const landmark of landmarks) {
    if (landmark.x < minX - 12 || landmark.x > maxX + 12 || landmark.y < minY - 14 || landmark.y > maxY + 14) continue
    const p = iso(landmark.x, landmark.y)
    const scale = worldPerspective(landmark.y)
    ctx.save()
    ctx.translate(p.x, p.y)
    ctx.scale(scale, scale)

    // A compact, soft footprint keeps each large feature attached to the ground.
    ctx.fillStyle = 'rgba(25,35,36,.20)'
    ctx.beginPath()
    ctx.ellipse(0, 8, landmark.kind === 'snow' ? 154 : landmark.kind === 'rock' ? 126 : 82, 18, 0, 0, Math.PI * 2)
    ctx.fill()

    if (landmark.kind === 'flower') {
      // A small grove of tall alpine flowers: curved stems, leaves and layered petals.
      ctx.fillStyle = 'rgba(65,111,62,.45)'
      ctx.beginPath(); ctx.ellipse(0, 0, 91, 13, 0, 0, Math.PI * 2); ctx.fill()
      const blooms = [
        { x: -43, h: 66, color: '#d99ac5', petal: '#f6c5dc' },
        { x: -13, h: 93, color: '#aa8dcc', petal: '#dfc9f1' },
        { x: 22, h: 78, color: '#e7b3a2', petal: '#ffe0c5' },
        { x: 50, h: 57, color: '#d69ab6', petal: '#f6c4d8' },
      ]
      for (let i = 0; i < blooms.length; i += 1) {
        const bloom = blooms[i]
        const lean = (seeded(seed, i, 41, 8818) - .5) * 12
        ctx.strokeStyle = '#587d50'; ctx.lineWidth = 3; ctx.lineCap = 'round'
        ctx.beginPath(); ctx.moveTo(bloom.x, 3); ctx.quadraticCurveTo(bloom.x + lean, -bloom.h * .52, bloom.x + lean * .65, -bloom.h); ctx.stroke()
        ctx.fillStyle = 'rgba(86,132,73,.88)'
        ctx.beginPath(); ctx.ellipse(bloom.x - 9, -bloom.h * .38, 12, 4, -.42, 0, Math.PI * 2); ctx.fill()
        ctx.beginPath(); ctx.ellipse(bloom.x + 8, -bloom.h * .58, 11, 3.6, .48, 0, Math.PI * 2); ctx.fill()
        const cx = bloom.x + lean * .65, cy = -bloom.h
        for (let petal = 0; petal < 7; petal += 1) {
          const angle = petal / 7 * Math.PI * 2
          ctx.fillStyle = petal % 2 ? bloom.color : bloom.petal
          ctx.beginPath()
          ctx.ellipse(cx + Math.cos(angle) * 9, cy + Math.sin(angle) * 8, 6.5, 4.4, angle, 0, Math.PI * 2)
          ctx.fill()
        }
        ctx.fillStyle = '#e8c66d'; ctx.beginPath(); ctx.arc(cx, cy, 4.1, 0, Math.PI * 2); ctx.fill()
      }
    } else if (landmark.kind === 'snow') {
      // Three overlapping ridges create a distant mountain skyline, not a single tile-sized cone.
      ctx.fillStyle = '#778e9a'
      ctx.beginPath(); ctx.moveTo(-174, 5); ctx.lineTo(-111, -148); ctx.lineTo(-48, 5); ctx.closePath(); ctx.fill()
      ctx.fillStyle = '#647d8b'
      ctx.beginPath(); ctx.moveTo(-102, 5); ctx.lineTo(4, -245); ctx.lineTo(111, 5); ctx.closePath(); ctx.fill()
      ctx.fillStyle = '#8aa0a8'
      ctx.beginPath(); ctx.moveTo(48, 5); ctx.lineTo(132, -174); ctx.lineTo(204, 5); ctx.closePath(); ctx.fill()
      // Shaded rock faces give each peak volume.
      ctx.fillStyle = 'rgba(43,66,80,.28)'
      ctx.beginPath(); ctx.moveTo(4, -245); ctx.lineTo(26, -117); ctx.lineTo(4, -84); ctx.lineTo(-18, -130); ctx.closePath(); ctx.fill()
      ctx.beginPath(); ctx.moveTo(-111, -148); ctx.lineTo(-80, -42); ctx.lineTo(-119, -67); ctx.closePath(); ctx.fill()
      ctx.beginPath(); ctx.moveTo(132, -174); ctx.lineTo(158, -58); ctx.lineTo(119, -81); ctx.closePath(); ctx.fill()
      // Snow caps follow the mountain ridgelines.
      ctx.fillStyle = '#f5f7f1'
      ctx.beginPath(); ctx.moveTo(4, -245); ctx.lineTo(34, -174); ctx.lineTo(10, -186); ctx.lineTo(-2, -159); ctx.lineTo(-29, -178); ctx.closePath(); ctx.fill()
      ctx.beginPath(); ctx.moveTo(-111, -148); ctx.lineTo(-82, -88); ctx.lineTo(-107, -101); ctx.lineTo(-123, -84); ctx.closePath(); ctx.fill()
      ctx.beginPath(); ctx.moveTo(132, -174); ctx.lineTo(160, -113); ctx.lineTo(137, -126); ctx.lineTo(119, -105); ctx.closePath(); ctx.fill()
      ctx.strokeStyle = 'rgba(255,255,255,.68)'; ctx.lineWidth = 2
      ctx.beginPath(); ctx.moveTo(-3, -236); ctx.lineTo(-15, -202); ctx.moveTo(4, -226); ctx.lineTo(27, -183); ctx.stroke()
    } else if (landmark.kind === 'rock') {
      // A natural stone arch makes the rocky range recognizable even when zoomed far out.
      ctx.fillStyle = '#626d73'
      ctx.beginPath()
      ctx.moveTo(-137, 7); ctx.lineTo(-113, -101); ctx.quadraticCurveTo(-102, -154, -65, -150)
      ctx.lineTo(-20, -73); ctx.quadraticCurveTo(0, -107, 25, -139)
      ctx.quadraticCurveTo(65, -176, 94, -127); ctx.lineTo(137, 7); ctx.closePath()
      ctx.moveTo(-83, 12); ctx.lineTo(-70, -69); ctx.quadraticCurveTo(-62, -111, -43, -111)
      ctx.lineTo(-15, -55); ctx.quadraticCurveTo(0, -32, 17, -58)
      ctx.lineTo(53, -112); ctx.quadraticCurveTo(73, -125, 81, -83); ctx.lineTo(96, 12); ctx.closePath()
      ctx.fill('evenodd')
      ctx.strokeStyle = 'rgba(219,226,222,.52)'; ctx.lineWidth = 3
      ctx.beginPath(); ctx.moveTo(-110, -97); ctx.lineTo(-96, -132); ctx.lineTo(-73, -137); ctx.moveTo(36, -127); ctx.lineTo(65, -160); ctx.lineTo(86, -132); ctx.stroke()
      ctx.fillStyle = 'rgba(42,51,56,.30)'
      ctx.beginPath(); ctx.moveTo(-136, 7); ctx.lineTo(-114, -34); ctx.lineTo(-92, 7); ctx.closePath(); ctx.fill()
      ctx.beginPath(); ctx.moveTo(91, 7); ctx.lineTo(113, -51); ctx.lineTo(139, 7); ctx.closePath(); ctx.fill()
    } else {
      // Dark sea stacks and a pale surf line mark the coast where shallow water meets sand.
      ctx.strokeStyle = 'rgba(235,247,238,.75)'; ctx.lineWidth = 4; ctx.lineCap = 'round'
      ctx.beginPath()
      ctx.moveTo(-147, 1); ctx.quadraticCurveTo(-104, -12, -61, 1)
      ctx.quadraticCurveTo(-18, 14, 24, 0); ctx.quadraticCurveTo(83, -14, 143, 1)
      ctx.stroke()
      ctx.fillStyle = '#657a79'
      ctx.beginPath(); ctx.moveTo(-72, 4); ctx.lineTo(-61, -69); ctx.lineTo(-44, -91); ctx.lineTo(-24, -55); ctx.lineTo(-16, 4); ctx.closePath(); ctx.fill()
      ctx.fillStyle = '#81908a'
      ctx.beginPath(); ctx.moveTo(24, 4); ctx.lineTo(36, -112); ctx.lineTo(58, -145); ctx.lineTo(82, -87); ctx.lineTo(91, 4); ctx.closePath(); ctx.fill()
      ctx.fillStyle = 'rgba(39,61,66,.35)'
      ctx.beginPath(); ctx.moveTo(36, -112); ctx.lineTo(58, -145); ctx.lineTo(82, -87); ctx.lineTo(58, -100); ctx.closePath(); ctx.fill()
      ctx.fillStyle = '#d6c8a5'
      ctx.beginPath(); ctx.ellipse(-92, 3, 9, 3.5, -.2, 0, Math.PI * 2); ctx.ellipse(111, -1, 8, 3, .2, 0, Math.PI * 2); ctx.fill()
      ctx.strokeStyle = 'rgba(226,244,234,.68)'; ctx.lineWidth = 2
      ctx.beginPath(); ctx.moveTo(-116, -5); ctx.quadraticCurveTo(-90, -16, -64, -7); ctx.moveTo(83, -8); ctx.quadraticCurveTo(108, -18, 132, -8); ctx.stroke()
    }

    // Small in-world place names reward close exploration without adding a HUD panel.
    ctx.font = '600 15px sans-serif'
    ctx.textAlign = 'center'
    ctx.lineJoin = 'round'
    ctx.lineWidth = 4
    ctx.strokeStyle = 'rgba(33,43,40,.62)'
    ctx.strokeText(landmark.label, 0, 35)
    ctx.fillStyle = 'rgba(255,249,227,.94)'
    ctx.fillText(landmark.label, 0, 35)
    ctx.restore()
  }
}

function tileColor(terrain: ReturnType<typeof terrainAt>, variation: number, season: GameState['season']): string {
  if (terrain === 'water') return variation > .5 ? '#679ca4' : '#568a96'
  if (terrain === 'shallowWater') return variation > .5 ? '#a5c9bc' : '#8fb8ad'
  if (terrain === 'desert') return variation > .5 ? '#856143' : '#735039'
  if (terrain === 'flowerHill') return variation > .5 ? '#d6a6bd' : '#c18eac'
  if (terrain === 'rockMountain') return variation > .5 ? '#8e8f91' : '#686f75'
  if (terrain === 'snowMountain') return variation > .5 ? '#e3e8e6' : '#bfcfd2'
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
  if (terrain === 'hill') return variation > .5 ? '#98a476' : '#899563'
  if (terrain === 'meadow') return variation > .5 ? '#aeb77e' : '#a1aa73'
  return variation > .5 ? '#9bab75' : '#909f6c'
}
/**
 * Several cut-out environment props touch the left/right image borders.
 * Reflect a narrow edge strip so the silhouette does not end in a flat crop.
 */
function drawProceduralTreeCanopy(
  ctx: CanvasRenderingContext2D,
  season: GameState['season'],
  sway = 0,
  size = 1,
  variant = 0,
) {
  ctx.save()
  const widthFactor = variant === 1 ? .88 : variant === 2 ? 1.08 : 1
  const heightFactor = variant === 1 ? 1.12 : variant === 2 ? .94 : 1
  ctx.scale(size * widthFactor, size * heightFactor)
  ctx.translate(sway, 0)
  const palette = season === '가을'
    ? { deep: '#604d31', shadow: '#79613b', mid: '#9b8147', light: '#c5a65e', tip: '#d7b86d' }
    : season === '겨울'
      ? { deep: '#354d3d', shadow: '#4c6749', mid: '#68845a', light: '#91a477', tip: '#b6c4a0' }
      : season === '봄'
        ? { deep: '#315b36', shadow: '#477442', mid: '#6f984e', light: '#9cbd65', tip: '#c0d77c' }
        : { deep: '#294f32', shadow: '#3c6939', mid: '#5e8745', light: '#86aa59', tip: '#b0c96f' }

  // Irregular crown with visible branch gaps: a tree silhouette, not a round green balloon.
  const crown = new Path2D()
  crown.moveTo(-4, -38)
  crown.bezierCurveTo(-17, -48, -34, -45, -40, -58)
  crown.bezierCurveTo(-51, -68, -42, -83, -31, -88)
  crown.bezierCurveTo(-37, -103, -23, -115, -9, -111)
  crown.bezierCurveTo(-4, -129, 15, -127, 20, -111)
  crown.bezierCurveTo(39, -117, 49, -101, 41, -87)
  crown.bezierCurveTo(56, -77, 52, -60, 39, -55)
  crown.bezierCurveTo(30, -43, 12, -48, 5, -38)
  crown.bezierCurveTo(1, -34, -1, -34, -4, -38)
  crown.closePath()
  // Back boughs sit behind the crown, creating visible layers instead of one flat cut-out.
  const backShade = ctx.createLinearGradient(-42, -110, 44, -42)
  backShade.addColorStop(0, palette.shadow); backShade.addColorStop(.55, palette.mid); backShade.addColorStop(1, palette.deep)
  ctx.fillStyle = backShade
  for (const [x,y,rx,ry,angle] of [[-29,-83,18,24,-.3],[0,-111,22,23,0],[29,-82,19,24,.35]] as number[][]) {
    ctx.save(); ctx.translate(x,y); ctx.rotate(angle)
    ctx.beginPath(); ctx.ellipse(0,0,rx,ry,0,0,Math.PI*2); ctx.fill()
    ctx.restore()
  }

  const fill = ctx.createLinearGradient(-34, -118, 34, -39)
  fill.addColorStop(0, palette.light)
  fill.addColorStop(.36, palette.mid)
  fill.addColorStop(.76, palette.shadow)
  fill.addColorStop(1, palette.deep)
  ctx.fillStyle = fill
  ctx.shadowColor = 'rgba(17,31,20,.34)'
  ctx.shadowBlur = 7
  ctx.shadowOffsetY = 4
  ctx.fill(crown)
  ctx.shadowColor = 'transparent'
  ctx.shadowBlur = 0
  ctx.shadowOffsetY = 0
  ctx.save()
  ctx.clip(crown)

  // Layered foliage follows the branch structure and leaves narrow dark gaps between boughs.
  const boughs: Array<[number, number, number, number, number]> = [
    [-26,-81,20,9,-.55],[-12,-101,20,9,-.2],[10,-104,22,10,.25],[30,-83,17,9,.65],
    [-28,-62,21,9,-.35],[-5,-73,25,10,.05],[20,-63,22,10,.4],[2,-49,20,8,.1],
  ]
  for (let i=0;i<boughs.length;i+=1) {
    const [x,y,rx,ry,angle]=boughs[i]
    ctx.save()
    ctx.translate(x,y)
    ctx.rotate(angle)
    const shade=ctx.createLinearGradient(0,-ry,0,ry)
    shade.addColorStop(0,i%3===0?palette.tip:palette.light)
    shade.addColorStop(.48,palette.mid)
    shade.addColorStop(1,palette.deep)
    ctx.fillStyle=shade
    ctx.beginPath()
    ctx.moveTo(-rx,-ry*.1)
    ctx.quadraticCurveTo(-rx*.8,-ry*1.25,-rx*.12,-ry)
    ctx.quadraticCurveTo(rx*.72,-ry*1.15,rx,0)
    ctx.quadraticCurveTo(rx*.55,ry*.95,-rx*.28,ry*.72)
    ctx.quadraticCurveTo(-rx*1.12,ry*.52,-rx,-ry*.1)
    ctx.closePath()
    ctx.fill()
    ctx.restore()
  }
  // Rounded leaf masses overlap like real boughs; each has its own light-facing edge and dark underside.
  const leafMasses: Array<[number,number,number,number,number]> = [
    [-28,-79,15,12,-.35],[-14,-94,17,13,-.18],[8,-96,18,13,.2],[29,-78,15,12,.42],
    [-26,-59,17,11,-.2],[-5,-68,20,12,.05],[19,-59,17,11,.26],[2,-47,15,9,0],
  ]
  for (let i=0;i<leafMasses.length;i+=1) {
    const [x,y,rx,ry,angle]=leafMasses[i]
    ctx.save(); ctx.translate(x,y); ctx.rotate(angle)
    const mass=ctx.createLinearGradient(-rx,-ry,rx,ry)
    mass.addColorStop(0,i%3===0?palette.tip:palette.light)
    mass.addColorStop(.5,palette.mid)
    mass.addColorStop(1,palette.deep)
    ctx.fillStyle=mass
    ctx.beginPath(); ctx.ellipse(0,0,rx,ry,0,0,Math.PI*2); ctx.fill()
    ctx.strokeStyle='rgba(31,59,34,.18)'; ctx.lineWidth=.7
    ctx.beginPath(); ctx.arc(0,0,rx*.72,Math.PI*1.05,Math.PI*1.85); ctx.stroke()
    ctx.restore()
  }

  // Small leaf strokes sit on the outer edges of the boughs to give the crown a fine silhouette.
  for (let i=0;i<38;i+=1) {
    const x=-39+((i*37)%79)
    const y=-113+((i*23)%68)
    const length=3.2+(i%4)*.8
    const angle=((i*17)%11-5)*.12
    ctx.save()
    ctx.translate(x,y)
    ctx.rotate(angle)
    ctx.fillStyle=i%5===0?palette.tip:i%2===0?palette.light:palette.shadow
    ctx.beginPath()
    ctx.moveTo(-length,0)
    ctx.quadraticCurveTo(-1,-3,length,0)
    ctx.quadraticCurveTo(0,2,-length,0)
    ctx.closePath()
    ctx.fill()
    ctx.restore()
  }
  // Branches are visible only through small gaps, grounding the foliage in the trunk.
  ctx.strokeStyle='rgba(64,54,35,.56)'
  ctx.lineWidth=2.2
  ctx.lineCap='round'
  ctx.beginPath()
  ctx.moveTo(0,-42);ctx.quadraticCurveTo(-8,-65,-29,-80)
  ctx.moveTo(1,-47);ctx.quadraticCurveTo(13,-69,34,-82)
  ctx.moveTo(0,-54);ctx.quadraticCurveTo(-2,-84,2,-111)
  ctx.stroke()
  // Sunlit leaf tips and darker pockets make the crown read as a deep volume.
  for (let i=0;i<18;i+=1) {
    const x=-34+((i*29)%69)
    const y=-108+((i*19)%61)
    ctx.fillStyle=i%3===0?'rgba(238,220,151,.34)':'rgba(19,43,27,.16)'
    ctx.beginPath(); ctx.ellipse(x,y,2.3+(i%3),1.2+(i%2)*.6,(i%5-2)*.16,0,Math.PI*2); ctx.fill()
  }
  ctx.restore()
  ctx.strokeStyle='rgba(35,65,39,.72)'
  ctx.lineWidth=1.25
  ctx.stroke(crown)
  ctx.restore()
}
function drawProceduralTree(
  ctx: CanvasRenderingContext2D,
  season: GameState['season'],
  sway = 0,
  size = 1,
  variant = 0,
) {
  const widthFactor = variant === 1 ? .88 : variant === 2 ? 1.08 : 1
  const heightFactor = variant === 1 ? 1.12 : variant === 2 ? .94 : 1
  ctx.save()
  ctx.scale(size * widthFactor, size * heightFactor)
  const ground = ctx.createRadialGradient(0,1,2,0,2,28)
  ground.addColorStop(0,'rgba(16,27,19,.30)'); ground.addColorStop(.58,'rgba(21,33,23,.16)'); ground.addColorStop(1,'rgba(21,33,23,0)')
  ctx.fillStyle = ground; ctx.beginPath(); ctx.ellipse(0,3,29,10,0,0,Math.PI*2); ctx.fill()
  // Exposed roots anchor the tree to the ground plane.
  ctx.strokeStyle = '#644632'; ctx.lineCap = 'round'; ctx.lineWidth = 5.4
  ctx.beginPath()
  ctx.moveTo(-1,-5); ctx.quadraticCurveTo(-10,2,-20,4)
  ctx.moveTo(2,-5); ctx.quadraticCurveTo(11,1,21,4)
  ctx.moveTo(0,-4); ctx.quadraticCurveTo(-2,1,-6,5)
  ctx.stroke()
  ctx.strokeStyle = 'rgba(194,145,94,.48)'; ctx.lineWidth = 1.25
  ctx.beginPath(); ctx.moveTo(-8,1); ctx.quadraticCurveTo(-15,4,-19,4); ctx.moveTo(7,1); ctx.quadraticCurveTo(15,4,19,4); ctx.stroke()

  const bark = ctx.createLinearGradient(-10, 0, 11, 0)
  bark.addColorStop(0, '#4f382b'); bark.addColorStop(.2, '#8c5b3a'); bark.addColorStop(.48, '#c08b59')
  bark.addColorStop(.72, '#8a5939'); bark.addColorStop(1, '#493326')
  ctx.fillStyle = bark
  ctx.beginPath()
  ctx.moveTo(-7,-4); ctx.bezierCurveTo(-10,-15,-7,-32,-8,-49)
  ctx.quadraticCurveTo(-8,-57,-3,-59); ctx.lineTo(4,-58)
  ctx.quadraticCurveTo(9,-43,7,-27); ctx.bezierCurveTo(7,-14,11,-8,8,-4)
  ctx.quadraticCurveTo(3,1,0,1); ctx.quadraticCurveTo(-5,1,-7,-4); ctx.closePath(); ctx.fill()
  // Bark ridges catch light independently from the shaded trunk sides.
  ctx.strokeStyle = 'rgba(54,36,26,.56)'; ctx.lineWidth = 1.15; ctx.lineCap = 'round'
  ctx.beginPath()
  ctx.moveTo(-5,-52); ctx.quadraticCurveTo(-3,-29,-5,-8)
  ctx.moveTo(5,-48); ctx.quadraticCurveTo(3,-30,5,-13)
  ctx.moveTo(0,-42); ctx.quadraticCurveTo(1,-25,0,-6)
  ctx.stroke()
  ctx.strokeStyle = 'rgba(224,175,119,.56)'; ctx.lineWidth = 1.5
  ctx.beginPath(); ctx.moveTo(-2,-48); ctx.quadraticCurveTo(-4,-30,-2,-10); ctx.stroke()
  // A small bark knot and moss tuft prevent the trunk from reading as a flat cylinder.
  ctx.fillStyle = 'rgba(57,39,29,.52)'; ctx.beginPath(); ctx.ellipse(2,-24,2.5,4,.18,0,Math.PI*2); ctx.fill()
  ctx.strokeStyle = 'rgba(220,172,114,.46)'; ctx.lineWidth = .75; ctx.beginPath(); ctx.arc(2,-24,1.4,0,Math.PI*1.6); ctx.stroke()
  ctx.fillStyle = season === '겨울' ? '#6f8873' : '#67864d'
  ctx.beginPath(); ctx.ellipse(-5,-5,3.6,1.35,-.25,0,Math.PI*2); ctx.ellipse(4,-6,2.8,1.1,.2,0,Math.PI*2); ctx.fill()
  // Branches are visible through the lower crown openings.
  ctx.strokeStyle = '#765036'; ctx.lineWidth = 6.4
  ctx.beginPath(); ctx.moveTo(-1,-37); ctx.quadraticCurveTo(-11,-50,-25,-66); ctx.moveTo(2,-39); ctx.quadraticCurveTo(13,-52,25,-68); ctx.stroke()
  ctx.strokeStyle = 'rgba(213,157,99,.54)'; ctx.lineWidth = 1.65
  ctx.beginPath(); ctx.moveTo(-2,-39); ctx.quadraticCurveTo(-12,-51,-22,-64); ctx.moveTo(1,-41); ctx.quadraticCurveTo(12,-54,22,-66); ctx.stroke()
  ctx.restore()
  drawProceduralTreeCanopy(ctx, season, sway, size, variant)
}

function drawProceduralRock(ctx: CanvasRenderingContext2D, kind: string = 'stone', size = 1) {
  const palettes: Record<string, [string, string, string]> = {
    stone: ['#c5c1ad', '#928f81', '#5e625c'],
    clay: ['#d0a080', '#a87958', '#704d3c'],
    copper: ['#d3a07a', '#a66a46', '#674737'],
    tin: ['#d4d9cf', '#9da99f', '#59645e'],
    iron: ['#7d827b', '#555b56', '#353b38'],
  }
  const colors = palettes[kind] ?? palettes.stone
  ctx.save()
  ctx.scale(size, size)
  ctx.fillStyle = 'rgba(21,27,25,.27)'
  ctx.beginPath()
  ctx.ellipse(0, 3.5, 20, 5.2, -.04, 0, Math.PI * 2)
  ctx.fill()

  const stone = ctx.createLinearGradient(-14, -20, 15, 5)
  stone.addColorStop(0, colors[0])
  stone.addColorStop(.48, colors[1])
  stone.addColorStop(1, colors[2])
  ctx.fillStyle = stone
  ctx.beginPath()
  ctx.moveTo(-19, 0)
  ctx.bezierCurveTo(-22, -4, -17, -10, -13, -12)
  ctx.lineTo(-8, -21)
  ctx.quadraticCurveTo(-5, -25, 1, -22)
  ctx.lineTo(12, -18)
  ctx.quadraticCurveTo(19, -15, 18, -8)
  ctx.lineTo(21, -2)
  ctx.quadraticCurveTo(20, 3, 13, 4)
  ctx.lineTo(-12, 4)
  ctx.quadraticCurveTo(-18, 4, -19, 0)
  ctx.closePath()
  ctx.fill()
  ctx.strokeStyle = 'rgba(55,57,50,.36)'
  ctx.lineWidth = 1.2
  ctx.stroke()

  ctx.fillStyle = 'rgba(255,246,218,.30)'
  ctx.beginPath()
  ctx.moveTo(-13, -12); ctx.lineTo(-7, -21); ctx.quadraticCurveTo(-4, -24, 1, -21)
  ctx.lineTo(5, -16); ctx.lineTo(-3, -11); ctx.closePath()
  ctx.fill()
  ctx.fillStyle = 'rgba(52,57,51,.18)'
  ctx.beginPath()
  ctx.moveTo(5, -16); ctx.lineTo(12, -18); ctx.quadraticCurveTo(19, -15, 18, -8)
  ctx.lineTo(21, -2); ctx.quadraticCurveTo(13, 2, 4, -4); ctx.closePath()
  ctx.fill()
  ctx.strokeStyle = 'rgba(255,248,224,.34)'
  ctx.lineWidth = 1
  ctx.beginPath()
  ctx.moveTo(-13, -12); ctx.lineTo(-7, -19); ctx.lineTo(-1, -21)
  ctx.stroke()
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
    { species: 'rabbit', fur: '#eadfce', accent: '#c58f91' },
    { species: 'rabbit', fur: '#cbbca8', accent: '#d09a9d' },
    { species: 'rabbit', fur: '#e7d7c8', accent: '#bf858e' },
    { species: 'squirrel', fur: '#a96f42', accent: '#e2bd87' },
    { species: 'squirrel', fur: '#bd8050', accent: '#edd0a1' },
  ]
  const home = { x: MAP_HOME_OFFSET_X + 8, y: MAP_HOME_OFFSET_Y + 11 }
  const rabbitPatches = [
    findNatureAnchor(seed, { x: home.x + 17, y: home.y + 8 }, ['meadow', 'grass'], 24, 9001),
    findNatureAnchor(seed, { x: MAP_W * .72, y: MAP_H * .66 }, ['meadow', 'grass'], 30, 9002),
  ].filter((point): point is Point => Boolean(point))
  const squirrelGroves = [
    { x: home.x - 26, y: home.y - 21 },
    { x: MAP_W * .73, y: MAP_H * .22 },
  ]
  const reservedTreeIds = new Set<string>()
  const squirrelOffsets: Point[] = [
    { x: 0, y: 1 }, { x: 1, y: 0 }, { x: -1, y: 0 }, { x: 0, y: -1 },
    { x: 1, y: 1 }, { x: -1, y: 1 }, { x: 1, y: -1 }, { x: -1, y: -1 },
  ]
  specs.forEach((spec, index) => {
    let chosen: Point | null = null
    if (spec.species === 'squirrel') {
      const grove = squirrelGroves[Math.floor((index - 4) / 2) % squirrelGroves.length]
      const treeCandidates = nodes
        .filter((node) => node.kind === 'tree' && node.amount > 0 && !reservedTreeIds.has(node.id))
        .sort((a, b) => Math.hypot(a.x - grove.x, a.y - grove.y) - Math.hypot(b.x - grove.x, b.y - grove.y))
      if (!treeCandidates.length) return
      const shortlist = treeCandidates.slice(0, Math.min(5, treeCandidates.length))
      const tree = shortlist[Math.floor(seeded(seed, index, 7, 906) * shortlist.length)]
      const orderedOffsets = [...squirrelOffsets].sort((a, b) =>
        seeded(seed, index + a.x * 3, a.y, 910) - seeded(seed, index + b.x * 3, b.y, 910))
      for (const offset of orderedOffsets) {
        const x = tree.x + offset.x
        const y = tree.y + offset.y
        const terrain = terrainAt(x, y, seed)
        const key = `${x},${y}`
        if (!['forest', 'meadow', 'grass'].includes(terrain) || occupied.has(key) || reserved.has(key)) continue
        chosen = { x, y }
        break
      }
      if (!chosen) return
      reservedTreeIds.add(tree.id)
    } else {
      const groupIndex = Math.floor(index / 2) % Math.max(1, rabbitPatches.length)
      const anchor = rabbitPatches[groupIndex]
      if (!anchor) return
      const familyOffsets: Point[] = [
        { x: -1, y: 0 }, { x: 1, y: 1 }, { x: 0, y: -1 }, { x: 2, y: 0 },
      ]
      for (let attempt = 0; attempt < familyOffsets.length && !chosen; attempt += 1) {
        const nextOffset = familyOffsets[(index % 2 + attempt) % familyOffsets.length]
        const x = anchor.x + nextOffset.x
        const y = anchor.y + nextOffset.y
        const terrain = terrainAt(x, y, seed)
        const key = `${x},${y}`
        if ((terrain !== 'meadow' && terrain !== 'grass') || occupied.has(key) || reserved.has(key)) continue
        chosen = { x, y }
      }
    }
    if (!chosen) return
    reserved.add(`${chosen.x},${chosen.y}`)
    const waypoints: Point[] = [chosen]
    {
      // Wildlife explores a broad home range instead of pacing a tiny 1-tile square.
      // Squirrels roam around a grove; rabbits make wider loops across open grass.
      const radius = spec.species === 'squirrel' ? 3.2 + seeded(seed,index,31,924)*2.1 : 5 + seeded(seed,index,32,924)*4
      const startAngle = seeded(seed,index,33,924) * Math.PI * 2
      const steps = 14
      for (let step=1;step<steps;step+=1) {
        const angle=startAngle + step/steps*Math.PI*2
        const wobble=.72+seeded(seed,index,step,925)*.52
        const x=Math.round(chosen.x+Math.cos(angle)*radius*wobble)
        const y=Math.round(chosen.y+Math.sin(angle)*radius*.72*wobble)
        const terrain=terrainAt(x,y,seed)
        const key=`${x},${y}`
        if (!['forest','meadow','grass','flowerHill','rockMountain'].includes(terrain) || occupied.has(key) || reserved.has(key)) continue
        if (Math.abs(x-chosen.x)+Math.abs(y-chosen.y)<3) continue
        // Do not let a straight animation segment cut across the river or sea.
        let crossesWater=false
        for(let sample=1;sample<8;sample+=1){
          const sx=Math.round(chosen.x+(x-chosen.x)*sample/8)
          const sy=Math.round(chosen.y+(y-chosen.y)*sample/8)
          if(terrainAt(sx,sy,seed)==='water'){crossesWater=true;break}
        }
        if(crossesWater)continue
        if (waypoints.some((point)=>Math.hypot(point.x-x,point.y-y)<2)) continue
        waypoints.push({x,y})
      }
      // Keep a varied, continuous route with a few intermediate resting places.
      if (waypoints.length<5) {
        for(let step=0;step<16&&waypoints.length<7;step+=1){
          const angle=startAngle+step/16*Math.PI*2
          const x=Math.round(chosen.x+Math.cos(angle)*4)
          const y=Math.round(chosen.y+Math.sin(angle)*3)
          const terrain=terrainAt(x,y,seed)
          if(['forest','meadow','grass','flowerHill'].includes(terrain)&&!occupied.has(`${x},${y}`)&&!waypoints.some(p=>p.x===x&&p.y===y))waypoints.push({x,y})
        }
      }
    }
    result.push({
      id: `${spec.species}-${index}`,
      ...spec,
      ...chosen,
      waypoints,
      phase: seeded(seed, index * 13 + 1, index * 7 + 3, 907) * Math.PI * 2,
    })
  })
  return result
}

function ambientAnimalPosition(animal: AmbientAnimal, time: number): Point {
  const route = animal.waypoints.length > 1 ? animal.waypoints : [{ x: animal.x, y: animal.y }]
  const segmentDuration = animal.species === 'rabbit' ? 3.6 : 12.5
  const cycle = (time / 1000 + animal.phase) / segmentDuration
  const segment = Math.floor(cycle)
  const phase = cycle - segment
  const from = route[((segment % route.length) + route.length) % route.length]
  const to = route[((segment + 1) % route.length + route.length) % route.length]
  // Each little creature travels briefly, then pauses to sniff, groom or look around.
  const travel = Math.min(1, phase / (animal.species === 'rabbit' ? .58 : .52))
  const eased = travel * travel * (3 - 2 * travel)
  return {
    x: from.x + (to.x - from.x) * eased,
    y: from.y + (to.y - from.y) * eased,
  }
}

type AmbientButterfly = { tile: Point; screen: Point; phase: number }
type PendingNatureObservation = { species: NatureSpecies; target: Point; expiresAt: number; alreadyKnown: boolean; rare?: boolean }
type NatureMarker = { species: NatureSpecies; x: number; y: number; rare?: boolean; bonded?: boolean }

function deerVisualMotion(node: GameState['nodes'][number], time: number, nearbyCompanion?: Point) {
  const phase = time / 12000 + seeded(1, node.x, node.y, 12001) * Math.PI * 2
  const xWave = Math.sin(phase)
  const yWave = Math.sin(phase * .72 + .8)
  const wanderX = node.x + xWave * 1.05
  const wanderY = node.y + yWave * .42
  const velocityX = Math.cos(phase) * 1.05
  const velocityY = Math.cos(phase * .72 + .8) * .72 * .42
  const distance = nearbyCompanion ? Math.hypot(wanderX - nearbyCompanion.x, wanderY - nearbyCompanion.y) : Infinity
  const bondBlendRaw = nearbyCompanion ? Math.max(0, Math.min(1, (7.5 - distance) / 3.8)) : 0
  const bondBlend = bondBlendRaw * bondBlendRaw * (3 - 2 * bondBlendRaw)
  const side = seeded(1, node.x, node.y, 12014) > .5 ? 1 : -1
  const friendSpot = nearbyCompanion
    ? { x: nearbyCompanion.x + side * 2.1, y: nearbyCompanion.y + .8 }
    : { x: wanderX, y: wanderY }
  const x = wanderX + (friendSpot.x - wanderX) * bondBlend
  const y = wanderY + (friendSpot.y - wanderY) * bondBlend
  const bondedClose = bondBlend > .72
  const moving = bondedClose ? false : Math.abs(velocityX) + Math.abs(velocityY) > .52
  return {
    x, y,
    screenDx: bondedClose && nearbyCompanion ? (nearbyCompanion.x - x) * TILE_W : velocityX * TILE_W,
    screenDy: bondedClose && nearbyCompanion ? (nearbyCompanion.y - y) * DEPTH_STEP : velocityY * DEPTH_STEP,
    moving,
    bondedClose,
    stride: Math.sin(phase * 2.4 + node.x) * (moving ? 1 : .08),
    bob: moving ? Math.abs(Math.sin(phase * 2.4 + node.x)) * 1.25 : Math.sin(time / 1500 + node.x) * .18,
  }
}

function natureMarkerPosition(marker: NatureMarker, time: number): Point {
  if (['wildflower','herb','sunflower','dandelion','forsythia','rose','venusFlytrap','sundew','cactus','oasis','lotus'].includes(marker.species)) return { x: marker.x, y: marker.y }
  const butterfly = ['butterfly','swallowtail','monarch','blueMorpho','redAdmiral','peacockButterfly','whiteButterfly','moonMoth','pearlButterfly'].includes(marker.species)
  const bird = ['bird','sparrow','magpie','kingfisher','heron','egret','crane','owl','woodpecker','pheasant','swallow','blackSwan','crimsonPheasant','snowyOwl'].includes(marker.species)
  const fish = ['fish','trout','carp','catfish','eel','minnow','loach','salmon','goldenCarp','rainbowTrout','whale'].includes(marker.species)
  const phase = time / (butterfly ? 760 : bird ? 1450 : fish ? 2200 : marker.species === 'desertFox' ? 2400 : 3000) + marker.x * .31 + marker.y * .19
  const radiusX = butterfly ? 1.6 : bird ? 1.35 : marker.species === 'whale' ? 2.3 : fish ? .78 : marker.species === 'desertFox' ? .75 : marker.species === 'scorpion' ? .38 : .58
  const radiusY = butterfly ? .95 : bird ? .62 : marker.species === 'whale' ? .34 : fish ? .42 : .40
  return { x: marker.x + Math.sin(phase) * radiusX, y: marker.y + Math.cos(phase * .82) * radiusY }
}
type NatureEncounter = { species: NatureSpecies; characterId: 'aru' | 'ara'; alreadyKnown: boolean; recorded: boolean; rare?: boolean; feedback?: string }
type BuildingEncounter = { buildingId: string; kind: BuildingKind; characterId: 'aru' | 'ara'; alreadyVisited: boolean }
type PendingBuildingVisit = { buildingId: string; characterId: 'aru' | 'ara'; expiresAt: number }
type WorldRenderIndex = {
  nodes: GameState['nodes']; occupiedSignature: string
  occupiedTiles: Set<string>; nodesByChunk: Map<string, GameState['nodes']>
}
type AmbientBird = { tile: Point; screen: Point; phase: number }
type AmbientFirefly = { tile: Point; screen: Point; phase: number }
type WorldArtName = 'rabbit' | 'squirrel' | 'deer' | 'bird' | 'butterfly' | 'firefly' | 'tree' | 'rock' | 'hut' | 'campfire' | 'flower' | 'shrub' | 'fern' | 'stump' | 'fallen-log' | 'mushrooms'
type ScenicPropKind = 'shrub' | 'fern' | 'stump' | 'fallen-log' | 'mushrooms' | 'snow-pine' | 'alpine-shrub' | 'boulder' | 'crystal' | 'sea-grass' | 'shell' | 'grass-tuft' | 'flower-patch' | 'pebble-patch' | 'dry-scrub' | 'snow-tuft'
type ScenicProp = Point & { kind: ScenicPropKind }

function ambientButterflyPosition(seed: number, index: number, time: number): AmbientButterfly | null {
  const home = { x: MAP_HOME_OFFSET_X + 8, y: MAP_HOME_OFFSET_Y + 11 }
  const anchor = findNatureAnchor(seed, { x: home.x + 27, y: home.y + 2 }, ['meadow', 'grass'], 32, 9233)
  if (!anchor) return null
  // One butterfly follows a loose loop above the flower meadow.
  const tx = anchor.x
  const ty = anchor.y
  const terrain = terrainAt(tx, ty, seed)
  if (terrain !== 'meadow' && terrain !== 'grass') return null
  const base = iso(tx, ty)
  const phase = time / 2350 + index * 1.2
  return {
    tile: { x: tx, y: ty },
    screen: { x: base.x + Math.sin(phase) * 18, y: base.y - 13 + Math.cos(phase * 1.3) * 7 },
    phase,
  }
}

function ambientBirdPosition(seed: number, index: number, time: number): AmbientBird {
  const progress = ((time / 11500 + index * .38) % 1 + 1) % 1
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


function drawBirdRig(ctx: CanvasRenderingContext2D, time: number, species: NatureSpecies, size = 1, startled = false, perched = false) {
  const phase = time / (perched ? 380 : startled ? 72 : 125) + (species.length * .37)
  const flap = perched ? Math.sin(phase) * .08 : Math.sin(phase)
  const longLegged = ['heron','egret','crane'].includes(species)
  const owl = species === 'owl' || species === 'snowyOwl'
  const swan = species === 'blackSwan'
  const snowy = species === 'snowyOwl'
  const palette = snowy ? ['#f4f0e5','#d8d5c8','#b8b9b0'] :
    owl ? ['#b99b71','#80684d','#594b3c'] :
    swan ? ['#303638','#1d2528','#11191c'] :
    species === 'kingfisher' ? ['#5e9a9b','#d58c54','#3d6a70'] :
    ['#b6a27d','#7e7763','#4d554c']
  ctx.save()
  ctx.scale(size, size)
  ctx.lineCap = 'round'
  ctx.lineJoin = 'round'
  // Tail feathers fan independently behind the torso.
  ctx.fillStyle = palette[2]
  for (let feather = 0; feather < 4; feather += 1) {
    const spread = (feather - 1.5) * 2.2
    ctx.beginPath()
    ctx.moveTo(-6, -12)
    ctx.quadraticCurveTo(-13, -17 + spread, -17, -12 + spread * .7)
    ctx.quadraticCurveTo(-11, -9, -5, -10)
    ctx.closePath()
    ctx.fill()
  }
  const body = ctx.createLinearGradient(-8, -20, 9, -5)
  body.addColorStop(0, palette[0]); body.addColorStop(.58, palette[1]); body.addColorStop(1, palette[2])
  ctx.fillStyle = body
  ctx.beginPath(); ctx.ellipse(0, -13, longLegged ? 9 : 10, longLegged ? 5.5 : 6.2, -.08, 0, Math.PI * 2); ctx.fill()
  // The far wing is a separate articulated shape, not a rotation of the whole bird.
  ctx.save()
  ctx.translate(-1, -15)
  ctx.rotate(-.24 - flap * .48)
  ctx.scale(1, startled ? .28 + (flap + 1) * .39 : .42 + (flap + 1) * .27)
  ctx.fillStyle = palette[2]
  ctx.beginPath(); ctx.moveTo(-2, 1); ctx.quadraticCurveTo(-7, -12, -15, -16); ctx.quadraticCurveTo(-13, -5, -7, 4); ctx.closePath(); ctx.fill()
  ctx.fillStyle = palette[0]
  ctx.beginPath(); ctx.moveTo(-3, 0); ctx.quadraticCurveTo(-6, -9, -12, -13); ctx.quadraticCurveTo(-9, -3, -5, 3); ctx.closePath(); ctx.fill()
  ctx.restore()
  // Shoulder, flight feathers and coverts flex around the near-wing joint.
  ctx.save()
  ctx.translate(1, -15)
  ctx.rotate(.18 + flap * (startled ? .76 : .57))
  ctx.scale(1, startled ? .36 + (flap + 1) * .34 : .48 + (flap + 1) * .25)
  ctx.fillStyle = palette[2]
  ctx.beginPath(); ctx.moveTo(-2, 1); ctx.quadraticCurveTo(-7, -13, -14, -17); ctx.quadraticCurveTo(-12, -4, -6, 4); ctx.closePath(); ctx.fill()
  ctx.fillStyle = palette[0]
  ctx.beginPath(); ctx.moveTo(-2, 0); ctx.quadraticCurveTo(-5, -9, -10, -13); ctx.quadraticCurveTo(-8, -3, -4, 3); ctx.closePath(); ctx.fill()
  ctx.strokeStyle = 'rgba(255,245,220,.36)'; ctx.lineWidth = .65
  for (let i = 0; i < 3; i += 1) {
    ctx.beginPath(); ctx.moveTo(-3 - i * 1.4, -2); ctx.quadraticCurveTo(-7 - i * 1.2, -7, -9 - i * 1.3, -10 - i * .7); ctx.stroke()
  }
  ctx.restore()
  // Neck and head are allowed to counter-bob while the body stays level.
  ctx.save()
  ctx.translate(7, -17 + Math.sin(phase * .5) * .55)
  if (swan) {
    ctx.strokeStyle = palette[1]; ctx.lineWidth = 3.2
    ctx.beginPath(); ctx.moveTo(-1, 4); ctx.quadraticCurveTo(6, -2, 4, -10); ctx.stroke()
    ctx.fillStyle = palette[0]; ctx.beginPath(); ctx.arc(4, -10, 2.6, 0, Math.PI * 2); ctx.fill()
    ctx.fillStyle = '#d7a45f'; ctx.beginPath(); ctx.moveTo(6, -10); ctx.lineTo(11, -9); ctx.lineTo(6, -7); ctx.closePath(); ctx.fill()
    ctx.fillStyle = '#f3e6c8'; ctx.beginPath(); ctx.arc(4.8, -11, .62, 0, Math.PI * 2); ctx.fill()
  } else {
    ctx.fillStyle = palette[0]; ctx.beginPath(); ctx.ellipse(0, 0, owl ? 5.6 : 4.4, 4.7, .1, 0, Math.PI * 2); ctx.fill()
    if (owl) {
      ctx.beginPath(); ctx.moveTo(-4,-2); ctx.lineTo(-5,-8); ctx.lineTo(-1,-4); ctx.moveTo(2,-3); ctx.lineTo(6,-8); ctx.lineTo(5,-1); ctx.fill()
      ctx.fillStyle = snowy ? '#d9ab54' : '#e1c174'
      ctx.beginPath(); ctx.arc(-1.6, .4, 2.2, 0, Math.PI * 2); ctx.arc(2.2, .4, 2.2, 0, Math.PI * 2); ctx.fill()
      ctx.fillStyle = '#282a27'; ctx.beginPath(); ctx.arc(-1.4,.4,.9,0,Math.PI*2); ctx.arc(2.2,.4,.9,0,Math.PI*2); ctx.fill()
    } else {
      ctx.fillStyle = '#f5ead1'; ctx.beginPath(); ctx.arc(1.4,-1.2,1.35,0,Math.PI*2); ctx.fill()
      ctx.fillStyle = '#242724'; ctx.beginPath(); ctx.arc(1.8,-1.1,.65,0,Math.PI*2); ctx.fill()
      ctx.fillStyle = species === 'woodpecker' ? '#b84f42' : palette[1]
      ctx.beginPath(); ctx.moveTo(3,1); ctx.lineTo(10,-.2); ctx.lineTo(3,2.6); ctx.closePath(); ctx.fill()
      if (species === 'woodpecker' || species === 'pheasant' || species === 'crimsonPheasant') {
        ctx.fillStyle = species === 'woodpecker' ? '#c44b3e' : '#9d6544'
        ctx.beginPath(); ctx.moveTo(-2,-3); ctx.quadraticCurveTo(0,-9,4,-5); ctx.quadraticCurveTo(1,-3,-2,-3); ctx.fill()
      }
    }
  }
  ctx.restore()
  if (longLegged) {
    ctx.strokeStyle = species === 'crane' ? '#9a5b43' : '#a77f53'; ctx.lineWidth = 1.25
    const legSwing = Math.sin(phase * .7) * (startled ? 2.6 : .7)
    ctx.beginPath(); ctx.moveTo(-2,-8); ctx.lineTo(-3 + legSwing,-1); ctx.moveTo(4,-8); ctx.lineTo(5 - legSwing,-1); ctx.stroke()
  } else if (!startled) {
    ctx.strokeStyle = swan ? '#b2a69a' : '#9a805e'; ctx.lineWidth = .9
    ctx.beginPath(); ctx.moveTo(-2,-7); ctx.lineTo(-2, -3); ctx.moveTo(3,-7); ctx.lineTo(3,-3); ctx.stroke()
  }
  ctx.restore()
}

function drawButterflyRig(ctx: CanvasRenderingContext2D, time: number, species: NatureSpecies, size = 1) {
  const flap = Math.sin(time / 72 + species.length * .61)
  const fold = .14 + Math.abs(flap) * .86
  const colors: Record<string, [string,string,string]> = {
    swallowtail: ['#e8c45f','#292b2a','#f4e8c8'], monarch: ['#e58c4e','#40302a','#f4d9a2'],
    blueMorpho: ['#77b8cb','#315d85','#e4f0e9'], redAdmiral: ['#b95c59','#302f35','#e8d8c4'],
    peacockButterfly: ['#c18b5d','#644d3e','#83a0a0'], whiteButterfly: ['#eee8d7','#a6a397','#f5f0dd'],
  }
  const palette = colors[species] ?? ['#d8bd8e','#8e7168','#f0dfc8']
  ctx.save()
  ctx.scale(size, size)
  ctx.lineCap = 'round'
  // Four wings pivot separately from the thorax; the upper pair has a wider beat.
  for (const side of [-1, 1]) {
    ctx.save()
    ctx.translate(0, -1)
    ctx.scale(side * fold, 1)
    const wing = ctx.createRadialGradient(-4, -5, 1, -4, -5, 13)
    wing.addColorStop(0, palette[2]); wing.addColorStop(.55, palette[0]); wing.addColorStop(1, palette[1])
    ctx.fillStyle = wing
    ctx.beginPath(); ctx.moveTo(0,0); ctx.quadraticCurveTo(-4,-13,-15,-12); ctx.quadraticCurveTo(-17,-3,-4,2); ctx.closePath(); ctx.fill()
    ctx.strokeStyle = 'rgba(255,246,224,.48)'; ctx.lineWidth = .7
    ctx.beginPath(); ctx.moveTo(-1,-1); ctx.quadraticCurveTo(-8,-7,-13,-10); ctx.moveTo(-2,0); ctx.quadraticCurveTo(-9,-2,-15,-3); ctx.stroke()
    ctx.restore()
    ctx.save()
    ctx.translate(0,0)
    ctx.scale(side * fold * .72, 1)
    ctx.fillStyle = palette[0]
    ctx.beginPath(); ctx.moveTo(0,0); ctx.quadraticCurveTo(-6,5,-10,10); ctx.quadraticCurveTo(-12,3,-3,-2); ctx.closePath(); ctx.fill()
    ctx.restore()
  }
  ctx.strokeStyle = '#59493d'; ctx.lineWidth = 1.15
  ctx.beginPath(); ctx.moveTo(0,-1); ctx.lineTo(0,7); ctx.stroke()
  ctx.fillStyle = '#433b35'; ctx.beginPath(); ctx.ellipse(0,2,1.7,5,0,0,Math.PI*2); ctx.fill()
  ctx.strokeStyle = '#665345'; ctx.lineWidth = .65
  ctx.beginPath(); ctx.moveTo(-.7,-2); ctx.quadraticCurveTo(-4,-9,-7,-9); ctx.moveTo(.7,-2); ctx.quadraticCurveTo(4,-9,7,-9); ctx.stroke()
  ctx.restore()
}

function drawDeerRig(ctx: CanvasRenderingContext2D, time: number, step: number, headDip: number, white = false) {
  const coat = ctx.createLinearGradient(-18,-31,18,1)
  coat.addColorStop(0, white ? '#fff9e8' : '#d1a16a')
  coat.addColorStop(.48, white ? '#e9e3d2' : '#a87849')
  coat.addColorStop(1, white ? '#b9b4a6' : '#765137')
  const legSwing = step * .72
  const drawLeg = (hipX: number, hipY: number, phase: number, thickness: number) => {
    ctx.save()
    ctx.translate(hipX, hipY)
    ctx.rotate(phase * .075)
    ctx.strokeStyle = white ? '#aaa695' : '#68472f'; ctx.lineWidth = thickness + 1.1
    ctx.beginPath(); ctx.moveTo(0,0); ctx.lineTo(phase * .62,6); ctx.lineTo(phase * .78,12); ctx.stroke()
    ctx.strokeStyle = coat; ctx.lineWidth = thickness
    ctx.beginPath(); ctx.moveTo(0,0); ctx.lineTo(phase * .62,6); ctx.lineTo(phase * .78,12); ctx.stroke()
    ctx.fillStyle = '#40362e'
    ctx.beginPath(); ctx.moveTo(phase * .78 - 1.1,11); ctx.lineTo(phase * .78 + 1.8,11); ctx.lineTo(phase * .78 + 1.7,13); ctx.lineTo(phase * .78 - .7,13); ctx.closePath(); ctx.fill()
    ctx.restore()
  }
  // Far legs are drawn first, each with its own gait phase.
  drawLeg(-11,-12,-legSwing,2.4)
  drawLeg(8,-12,legSwing,2.4)
  ctx.fillStyle = 'rgba(23,30,23,.25)'; ctx.beginPath(); ctx.ellipse(0,5,18,4.4,0,0,Math.PI*2); ctx.fill()
  ctx.fillStyle = coat; ctx.beginPath(); ctx.ellipse(-1,-17,17,8.2,-.08,0,Math.PI*2); ctx.fill()
  const belly = ctx.createLinearGradient(0,-12,0,-3); belly.addColorStop(0,'rgba(255,241,213,.36)'); belly.addColorStop(1,'rgba(60,39,26,.12)')
  ctx.fillStyle = belly; ctx.beginPath(); ctx.ellipse(0,-13,13,5.2,.04,0,Math.PI*2); ctx.fill()
  // Neck and head counterbalance the stride instead of being baked into a single picture.
  ctx.save()
  ctx.translate(10,-20 + headDip * .38)
  ctx.rotate(-.16 + Math.sin(time / 850) * .008)
  ctx.fillStyle = coat; ctx.beginPath(); ctx.moveTo(-3,4); ctx.quadraticCurveTo(3,-8,5,-15); ctx.lineTo(11,-14); ctx.quadraticCurveTo(7,-2,5,7); ctx.closePath(); ctx.fill()
  ctx.fillStyle = coat; ctx.beginPath(); ctx.ellipse(9,-15,5.3,4.1,.1,0,Math.PI*2); ctx.fill()
  ctx.fillStyle = white ? '#e8e1d1' : '#b98656'
  ctx.beginPath(); ctx.moveTo(7,-17); ctx.lineTo(5,-23); ctx.lineTo(10,-19); ctx.closePath(); ctx.fill()
  ctx.beginPath(); ctx.moveTo(11,-17); ctx.lineTo(16,-22); ctx.lineTo(14,-16); ctx.closePath(); ctx.fill()
  ctx.fillStyle = '#342b25'; ctx.beginPath(); ctx.arc(11,-16,1,0,Math.PI*2); ctx.fill()
  ctx.fillStyle = white ? '#ded9c9' : '#8f5d39'; ctx.beginPath(); ctx.ellipse(14,-12,2.1,1.5,0,0,Math.PI*2); ctx.fill()
  // Antlers branch from the skull and flex slightly with the head.
  ctx.strokeStyle = white ? '#d2c5a1' : '#745237'; ctx.lineWidth = 1.35; ctx.lineCap = 'round'
  ctx.beginPath()
  ctx.moveTo(8,-18); ctx.lineTo(5,-23); ctx.lineTo(3,-25); ctx.moveTo(5,-23); ctx.lineTo(2,-23); ctx.moveTo(5,-23); ctx.lineTo(6,-27)
  ctx.moveTo(12,-18); ctx.lineTo(14,-23); ctx.lineTo(16,-25); ctx.moveTo(14,-23); ctx.lineTo(18,-23); ctx.moveTo(14,-23); ctx.lineTo(13,-27)
  ctx.stroke()
  ctx.restore()
  // Near legs swing opposite to the far pair and show separate knees and hooves.
  drawLeg(-7,-12,legSwing,2.8)
  drawLeg(11,-12,-legSwing,2.8)
  ctx.strokeStyle = white ? 'rgba(255,255,245,.64)' : 'rgba(244,205,153,.52)'
  ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(-9,-21); ctx.quadraticCurveTo(-18,-20,-19,-14); ctx.stroke()
  if (!white) {
    ctx.fillStyle = 'rgba(247,225,190,.76)'
    for (let i = 0; i < 5; i += 1) { ctx.beginPath(); ctx.arc(-7 + i * 4,-20 - (i % 2) * 2,.75,0,Math.PI*2); ctx.fill() }
  }
}

function drawAmbientRabbit(ctx: CanvasRenderingContext2D, animal: AmbientAnimal, time: number, moving: boolean, hop: number) {
  const fur = ctx.createLinearGradient(-9,-20,9,5)
  fur.addColorStop(0, animal.fur); fur.addColorStop(.7, animal.accent); fur.addColorStop(1, '#79624d')
  const stride = moving ? Math.sin(time / 145 + animal.phase) : 0
  ctx.fillStyle = fur; ctx.beginPath(); ctx.ellipse(-1,-5,8.6,5.2,-.12,0,Math.PI*2); ctx.fill()
  ctx.fillStyle = '#f0e6d2'; ctx.beginPath(); ctx.arc(-9,-5,2.3,0,Math.PI*2); ctx.fill()
  // Rear and front legs are separate joints; the hind pair folds during each hop.
  ctx.strokeStyle = '#725c48'; ctx.lineWidth = 2.2; ctx.lineCap = 'round'
  ctx.beginPath()
  ctx.moveTo(-5,-2); ctx.quadraticCurveTo(-10 + stride * 2,2,-11 + stride * 3,5)
  ctx.moveTo(3,-2); ctx.quadraticCurveTo(6 - stride * 2,1,7 - stride * 2,5)
  ctx.stroke()
  ctx.fillStyle = fur; ctx.beginPath(); ctx.ellipse(5,-10,4.3,4.1,.12,0,Math.PI*2); ctx.fill()
  const earLift = moving ? Math.sin(time / 170 + animal.phase) * .11 : Math.sin(time / 850) * .035
  ctx.save(); ctx.translate(3,-13); ctx.rotate(-.28 + earLift)
  ctx.fillStyle = fur; ctx.beginPath(); ctx.ellipse(0,-5,1.8,6.1,-.22,0,Math.PI*2); ctx.ellipse(3,-4.4,1.65,5.6,.18,0,Math.PI*2); ctx.fill()
  ctx.fillStyle = '#c68e91'; ctx.beginPath(); ctx.ellipse(0,-5, .7,4.2,-.22,0,Math.PI*2); ctx.ellipse(3,-4.4,.65,3.8,.18,0,Math.PI*2); ctx.fill()
  ctx.restore()
  ctx.fillStyle = '#302a25'; ctx.beginPath(); ctx.arc(6,-10.8,.78,0,Math.PI*2); ctx.fill()
  ctx.fillStyle = '#b77d77'; ctx.beginPath(); ctx.arc(9,-8.7,.9,0,Math.PI*2); ctx.fill()
  ctx.strokeStyle = 'rgba(255,245,225,.5)'; ctx.lineWidth = .7; ctx.beginPath(); ctx.arc(-1,-6,4,3.4,5.2); ctx.stroke()
  ctx.fillStyle = fur; ctx.beginPath(); ctx.ellipse(3,0,2.7,2.2,stride * .1,0,Math.PI*2); ctx.fill()
  void hop
}

function drawAmbientSquirrel(ctx: CanvasRenderingContext2D, animal: AmbientAnimal, time: number, moving: boolean, bonded = false) {
  const fur = ctx.createLinearGradient(-12,-24,10,4)
  fur.addColorStop(0, '#d3a16b'); fur.addColorStop(.58, animal.fur); fur.addColorStop(1, '#704b31')
  const run = moving ? Math.sin(time / 620 + animal.phase) * .18 : Math.sin(time / 1100 + animal.phase) * .06
  // A soft, rounded plume tail keeps the squirrel's familiar friendly silhouette.
  ctx.save()
  ctx.translate(-8,-13 + run * .35)
  ctx.rotate(-.18 + run * .025)
  ctx.fillStyle = '#68432d'; ctx.beginPath(); ctx.ellipse(-1,-4,8.2,11.2,-.28,0,Math.PI*2); ctx.fill()
  ctx.fillStyle = '#c08a55'; ctx.beginPath(); ctx.ellipse(-1,-4.8,5.8,8.8,-.28,0,Math.PI*2); ctx.fill()
  ctx.fillStyle = '#e7c49a'; ctx.beginPath(); ctx.ellipse(.5,-4,2.2,6.2,-.2,0,Math.PI*2); ctx.fill()
  ctx.restore()
  ctx.fillStyle = fur; ctx.beginPath(); ctx.ellipse(-1,-5,6.7,8.1,-.16,0,Math.PI*2); ctx.fill()
  ctx.fillStyle = animal.fur; ctx.beginPath(); ctx.arc(5,-13,4.4,0,Math.PI*2); ctx.fill()
  ctx.fillStyle = '#b77c55'; ctx.beginPath(); ctx.moveTo(2,-16); ctx.quadraticCurveTo(1,-21,5,-19); ctx.quadraticCurveTo(7,-18,6,-16); ctx.closePath(); ctx.fill()
  ctx.fillStyle = animal.accent; ctx.beginPath(); ctx.moveTo(3,-17); ctx.quadraticCurveTo(3,-19,5,-18); ctx.lineTo(5,-16); ctx.closePath(); ctx.fill()
  ctx.fillStyle = '#302820'; ctx.beginPath(); ctx.arc(6.5,-13.8,.72,0,Math.PI*2); ctx.fill()
  ctx.fillStyle = '#e7d0ab'; ctx.beginPath(); ctx.ellipse(6,-10,2.1,2.4,0,0,Math.PI*2); ctx.fill()
  ctx.strokeStyle = '#674a34'; ctx.lineWidth = 1.8
  ctx.beginPath(); ctx.moveTo(-3,1); ctx.lineTo(-4 + run * 1.6,5); ctx.moveTo(3,1); ctx.lineTo(4 - run * 1.6,5); ctx.stroke()
  ctx.fillStyle = '#b08a58'; ctx.beginPath(); ctx.arc(1,-4,1.2,0,Math.PI*2); ctx.fill()
  if (bonded) {
    ctx.fillStyle = '#9a6b35'; ctx.beginPath(); ctx.ellipse(1,3,2.2,2.8,-.2,0,Math.PI*2); ctx.fill()
    ctx.fillStyle = '#d9b76c'; ctx.beginPath(); ctx.ellipse(1,2.6,1.25,1.7,-.2,0,Math.PI*2); ctx.fill()
    ctx.strokeStyle = '#65834a'; ctx.lineWidth = .8; ctx.beginPath(); ctx.moveTo(1,0); ctx.lineTo(2,-1.6); ctx.stroke()
  }
  void time
}


function drawAmbientAnimal(ctx: CanvasRenderingContext2D, animal: AmbientAnimal, time: number, _sprite?: HTMLImageElement, nearbyCompanion?: Point, bonded = false) {
  const basePos = ambientAnimalPosition(animal, time)
  const companionDistance = nearbyCompanion ? Math.hypot(basePos.x - nearbyCompanion.x, basePos.y - nearbyCompanion.y) : Infinity
  const bondedNear = bonded && Boolean(nearbyCompanion) && companionDistance < 8.5
  const bondBlendRaw = bondedNear ? Math.max(0, Math.min(1, (8.5 - companionDistance) / 4.5)) : 0
  const bondBlend = bondBlendRaw * bondBlendRaw * (3 - 2 * bondBlendRaw)
  const bondAngle = time / 4600 + animal.phase
  const bondedTarget = nearbyCompanion
    ? animal.species === 'squirrel'
      ? { x: nearbyCompanion.x + Math.cos(bondAngle) * 1.45, y: nearbyCompanion.y + Math.sin(bondAngle) * .78 }
      : { x: nearbyCompanion.x + Math.cos(bondAngle) * 1.9, y: nearbyCompanion.y + Math.sin(bondAngle) * 1.05 }
    : basePos
  const friendlyPos = {
    x: basePos.x + (bondedTarget.x - basePos.x) * bondBlend,
    y: basePos.y + (bondedTarget.y - basePos.y) * bondBlend,
  }
  const retreating = !bonded && ((animal.species === 'rabbit' && companionDistance < 4.8) || (animal.species === 'squirrel' && companionDistance < 1.6))
  const observing = bondedNear || (animal.species === 'squirrel' && companionDistance < 5.8 && !retreating)
  const separation = Math.max(.001, companionDistance)
  const awayX = nearbyCompanion ? (basePos.x - nearbyCompanion.x) / separation : Math.cos(animal.phase)
  const awayY = nearbyCompanion ? (basePos.y - nearbyCompanion.y) / separation : Math.sin(animal.phase)
  const retreatDistance = retreating
    ? animal.species === 'rabbit'
      ? Math.min(3, (4.8 - companionDistance) * .82 + .5)
      : Math.min(.72, (1.6 - companionDistance) * .3 + .12)
    : 0
  const pos = bondedNear
    ? friendlyPos
    : { x: basePos.x + awayX * retreatDistance, y: basePos.y + awayY * retreatDistance }
  const p = iso(pos.x, pos.y)
  const t = time / 1000 + animal.phase
  const segmentDuration = animal.species === 'rabbit' ? 3.6 : 12.5
  const cycle = (time / 1000 + animal.phase) / segmentDuration
  const routeMoving = (cycle - Math.floor(cycle)) < (animal.species === 'rabbit' ? .58 : .52)
  const moving = bondedNear ? false : retreating ? true : observing ? false : routeMoving
  const hop = animal.species === 'rabbit'
    ? (moving ? Math.max(0, Math.sin(t * (retreating ? 9 : 7.5))) * (retreating ? .62 : .42) : Math.sin(t * (bondedNear ? 2.3 : 1.8)) * (bondedNear ? .045 : .08))
    : Math.sin(t * (moving ? (retreating ? 8 : 5.5) : .8)) * (moving ? (retreating ? .42 : .22) : .08)
  ctx.save()
  ctx.translate(p.x, p.y - (animal.species === 'rabbit' ? hop : Math.max(0, hop * .4)))
  const perspective = worldPerspective(pos.y)
  ctx.scale(perspective, perspective)
  const before = ambientAnimalPosition(animal, time - 100)
  const after = ambientAnimalPosition(animal, time + 100)
  const headingX = retreating ? awayX : observing && nearbyCompanion ? nearbyCompanion.x - basePos.x : after.x - before.x
  const headingY = retreating ? awayY : observing && nearbyCompanion ? nearbyCompanion.y - basePos.y : after.y - before.y
  applyCreatureHeading(ctx, headingX * TILE_W, headingY * DEPTH_STEP)
  ctx.fillStyle = 'rgba(17,25,18,.29)'
  ctx.beginPath(); ctx.ellipse(0, 5, animal.species === 'rabbit' ? 10 : 11, 3.4, 0, 0, Math.PI * 2); ctx.fill()
  if (animal.species === 'rabbit') {
    drawAmbientRabbit(ctx, animal, time, moving, hop)
  } else {
    drawAmbientSquirrel(ctx, animal, time, moving, bondedNear)
  }
  if (bondedNear) {
    ctx.save()
    ctx.globalAlpha = .58 + Math.sin(time / 510 + animal.phase) * .18
    ctx.fillStyle = '#ffe3a0'
    ctx.font = 'bold 8px sans-serif'
    ctx.textAlign = 'center'
    ctx.fillText('♥', 0, -25)
    ctx.restore()
  }
  ctx.restore()
}

function drawLivingGarden(
  ctx: CanvasRenderingContext2D,
  garden: GameState['gardens'][number],
  seed: number,
  time: number,
  season: GameState['season'],
  phase: string,
  flowerArt?: HTMLImageElement,
) {
  const p = iso(garden.x, garden.y)
  const growth = Math.max(0, Math.min(1, garden.growth / 100))
  const care = Math.max(0, Math.min(1, (garden.care ?? 45) / 100))
  const healthy = .48 + care * .52
  const seasonalBloom = season === '봄' ? 1 : season === '여름' ? .92 : season === '가을' ? .38 : .035
  const bloom = Math.max(0, Math.min(1, (growth - .1) / .72)) * seasonalBloom * healthy
  const wind = Math.sin(time / 1750 + garden.x * .7 + garden.y * .4)
  const morningDew = (phase === '새벽' || phase === '아침') && season !== '겨울'

  ctx.save()
  ctx.translate(p.x, p.y)
  const perspective = worldPerspective(garden.y)
  ctx.scale(perspective, perspective)
  ctx.fillStyle = 'rgba(32,42,28,.24)'
  ctx.beginPath(); ctx.ellipse(0, 5, 15, 5.5, 0, 0, Math.PI * 2); ctx.fill()

  if (garden.kind === 'waterlily') {
    ctx.fillStyle = 'rgba(104,157,151,.58)'
    ctx.beginPath(); ctx.ellipse(0, 1, 15, 6, 0, 0, Math.PI * 2); ctx.fill()
    ctx.strokeStyle = 'rgba(205,230,213,.38)'; ctx.lineWidth = .65
    for (let ripple = 0; ripple < 2; ripple += 1) {
      const rippleSize = 5 + ((time / 950 + ripple * 3) % 8)
      ctx.beginPath(); ctx.ellipse(0, 1, rippleSize, rippleSize * .34, 0, 0, Math.PI * 2); ctx.stroke()
    }
    for (let i = 0; i < 3; i += 1) {
      const x = -8 + i * 8
      ctx.save(); ctx.translate(x, -1); ctx.rotate(wind * .025 + i * .08)
      ctx.fillStyle = i % 2 ? '#719d78' : '#82ab7e'
      ctx.beginPath(); ctx.ellipse(0, 0, 4.8, 2.5, -.3, 0, Math.PI * 2); ctx.fill()
      ctx.strokeStyle = 'rgba(226,237,197,.38)'; ctx.lineWidth = .6
      ctx.beginPath(); ctx.moveTo(-3, 0); ctx.lineTo(3, 0); ctx.stroke()
      if (season !== '겨울' && bloom > .2 && i === 1) {
        for (let petal = 0; petal < 6; petal += 1) {
          const angle = petal / 6 * Math.PI * 2
          ctx.fillStyle = petal % 2 ? '#e7b8c9' : '#f4d8db'
          ctx.beginPath(); ctx.ellipse(Math.cos(angle) * 3.1, -4 + Math.sin(angle) * 3, 2.5, 1.4, angle, 0, Math.PI * 2); ctx.fill()
        }
        ctx.fillStyle = '#e8c46f'; ctx.beginPath(); ctx.arc(0, -4, 1.5, 0, Math.PI * 2); ctx.fill()
      }
      ctx.restore()
    }
  } else {
    const stemCount = garden.kind === 'wildflower' ? 6 : 5
    const stemColor = garden.kind === 'berry' ? '#688953' : garden.kind === 'herb' ? '#759766' : '#73945e'
    for (let i = 0; i < stemCount; i += 1) {
      const x = -12 + i * (24 / (stemCount - 1))
      const height = (4 + growth * 10 + seeded(seed, garden.x + i, garden.y, 601) * 3) * healthy
      const sway = wind * (1.15 + (i % 3) * .22)
      const tipX = x + (i % 2 ? 2 : -2) + sway
      const tipY = -height
      ctx.strokeStyle = stemColor
      ctx.lineWidth = garden.kind === 'berry' ? 1.45 : 1.15
      ctx.lineCap = 'round'
      ctx.beginPath(); ctx.moveTo(x, 4); ctx.quadraticCurveTo(x - 1 + sway * .35, -height * .45, tipX, tipY); ctx.stroke()

      ctx.fillStyle = garden.kind === 'herb' ? '#91aa72' : '#7d9f62'
      ctx.beginPath(); ctx.ellipse(x - 2.6 + sway * .25, -height * .4, 3.3, 1.7, -.35 + wind * .035, 0, Math.PI * 2); ctx.fill()
      ctx.beginPath(); ctx.ellipse(x + 2.5 + sway * .25, -height * .62, 3, 1.5, .35 + wind * .035, 0, Math.PI * 2); ctx.fill()

      if (garden.kind === 'wildflower' && bloom > .06) {
        const colors = ['#f1d69a', '#e9b8c1', '#d9c4ed', '#f2e7d1', '#eebf8e']
        const petals = season === '가을' ? 4 : 5
        for (let petal = 0; petal < petals; petal += 1) {
          const angle = petal / petals * Math.PI * 2
          ctx.fillStyle = colors[(i + petal) % colors.length]
          ctx.beginPath()
          ctx.ellipse(tipX + Math.cos(angle) * 2.2, tipY + Math.sin(angle) * 2.2, 2.05 * bloom, 1.25 * bloom, angle, 0, Math.PI * 2)
          ctx.fill()
        }
        ctx.fillStyle = '#e6bd69'; ctx.beginPath(); ctx.arc(tipX, tipY, .8 * bloom, 0, Math.PI * 2); ctx.fill()
      } else if (garden.kind === 'berry' && growth > .62 && (season === '여름' || season === '가을')) {
        ctx.fillStyle = i % 2 ? '#a75569' : '#bd7958'
        ctx.beginPath(); ctx.arc(tipX + 1, tipY + 1, 1.65 * healthy, 0, Math.PI * 2); ctx.fill()
        ctx.fillStyle = 'rgba(255,230,205,.62)'; ctx.beginPath(); ctx.arc(tipX + 1.5, tipY + .4, .5, 0, Math.PI * 2); ctx.fill()
      } else if (garden.kind === 'herb' && season === '가을' && growth > .65) {
        ctx.strokeStyle = '#b3a46b'; ctx.lineWidth = .7
        ctx.beginPath(); ctx.moveTo(tipX, tipY); ctx.lineTo(tipX - 1.2, tipY - 4); ctx.moveTo(tipX, tipY - 1); ctx.lineTo(tipX + 1.5, tipY - 3.5); ctx.stroke()
      }
      if (morningDew && growth > .25 && i % 2 === 0) {
        const glint = .42 + (Math.sin(time / 460 + i) + 1) * .22
        ctx.globalAlpha = glint
        ctx.fillStyle = '#f3f3db'; ctx.beginPath(); ctx.arc(tipX - .8, tipY + 2.2, .85, 0, Math.PI * 2); ctx.fill()
        ctx.globalAlpha = 1
      }
    }

    if (garden.kind === 'wildflower' && season === '겨울') {
      ctx.strokeStyle = 'rgba(183,190,160,.65)'; ctx.lineWidth = .8
      for (let i = 0; i < 3; i += 1) {
        const x = -6 + i * 6
        ctx.beginPath(); ctx.moveTo(x, 2); ctx.lineTo(x + wind * .5, -5 - (i % 2) * 2); ctx.stroke()
      }
    }
  }

  if (garden.kind === 'wildflower' && flowerArt?.complete && flowerArt.naturalWidth > 0) {
    const artHeight = 29 * Math.max(.18, growth) * seasonalBloom
    const artWidth = artHeight * flowerArt.naturalWidth / flowerArt.naturalHeight
    ctx.globalAlpha = .84
    ctx.drawImage(flowerArt, -artWidth / 2, -artHeight + 5, artWidth, artHeight)
    ctx.globalAlpha = 1
  }

  // A small pollinator visits a mature garden only in the warm, bright part of the year.
  const pollinatorSeason = season === '봄' || season === '여름'
  const pollinatorTime = phase === '아침' || phase === '낮'
  const pollinatorChance = seeded(seed, garden.x, garden.y, 6204)
  if (garden.kind !== 'waterlily' && growth > .38 && pollinatorSeason && pollinatorTime && pollinatorChance > .35) {
    const visitorPhase = time / 2450 + pollinatorChance * Math.PI * 2
    ctx.save()
    ctx.globalAlpha = .78
    ctx.translate(Math.cos(visitorPhase) * 11, -15 + Math.sin(visitorPhase * 1.35) * 3.5)
    if (garden.kind === 'wildflower') {
      drawButterflyRig(ctx, time + visitorPhase * 80, 'butterfly', .36)
    } else {
      ctx.fillStyle = '#e4bf55'; ctx.beginPath(); ctx.ellipse(0, 0, 2.8, 1.7, .12, 0, Math.PI * 2); ctx.fill()
      ctx.strokeStyle = '#443c2d'; ctx.lineWidth = .8; ctx.beginPath(); ctx.moveTo(-1, -1); ctx.lineTo(-1, 1); ctx.moveTo(1, -1); ctx.lineTo(1, 1); ctx.stroke()
      ctx.fillStyle = 'rgba(238,244,231,.76)'; ctx.beginPath(); ctx.ellipse(-1, -2, 2, 1.5, -.3, 0, Math.PI * 2); ctx.ellipse(2, -2, 2, 1.5, .3, 0, Math.PI * 2); ctx.fill()
    }
    ctx.restore()
  }
  ctx.restore()
}

function findNatureAnchor(seed: number, preferred: Point, terrains: ReturnType<typeof terrainAt>[], radius: number, salt: number): Point | null {
  let best: { point: Point; score: number } | null = null
  for (let y = Math.max(2, Math.floor(preferred.y - radius)); y <= Math.min(MAP_H - 3, Math.ceil(preferred.y + radius)); y += 1) {
    for (let x = Math.max(2, Math.floor(preferred.x - radius)); x <= Math.min(MAP_W - 3, Math.ceil(preferred.x + radius)); x += 1) {
      if (!terrains.includes(terrainAt(x, y, seed))) continue
      const distance = Math.hypot(x - preferred.x, y - preferred.y)
      if (distance > radius) continue
      const score = distance + seeded(seed, x, y, salt) * 1.35
      if (!best || score < best.score) best = { point: { x, y }, score }
    }
  }
  return best?.point ?? null
}

function createNatureMarkers(seed: number, nodes: GameState['nodes'], buildings: GameState['buildings']): NatureMarker[] {
  const markers: NatureMarker[] = []
  // Keep wildlife and flower patches away from harvest nodes and construction sites.
  const occupied = new Set([
    ...nodes.map((node) => `${node.x},${node.y}`),
    ...buildings.map((building) => `${building.x},${building.y}`),
  ])
  const home = { x: MAP_HOME_OFFSET_X + 8, y: MAP_HOME_OFFSET_Y + 11 }
  const riverX = Math.round(MAP_W * .577 + Math.sin(home.y * .038) * 22 + Math.sin(home.y * .017) * 13)
  const meadows = [
    findNatureAnchor(seed, { x: home.x + 27, y: home.y + 1 }, ['meadow', 'grass'], 34, 9811),
    findNatureAnchor(seed, { x: MAP_W * .22, y: MAP_H * .28 }, ['meadow', 'grass'], 42, 9812),
    findNatureAnchor(seed, { x: MAP_W * .78, y: MAP_H * .68 }, ['meadow', 'grass'], 42, 9813),
  ].filter((point): point is Point => Boolean(point))
  const groves = [
    findNatureAnchor(seed, { x: home.x - 29, y: home.y - 24 }, ['forest'], 34, 9821),
    findNatureAnchor(seed, { x: MAP_W * .73, y: MAP_H * .24 }, ['forest'], 42, 9822),
    findNatureAnchor(seed, { x: MAP_W * .28, y: MAP_H * .78 }, ['forest'], 42, 9823),
  ].filter((point): point is Point => Boolean(point))
  const riverbanks = [
    findNatureAnchor(seed, { x: riverX + 10, y: home.y + 12 }, ['shore'], 24, 9831),
    findNatureAnchor(seed, { x: riverX - 10, y: MAP_H * .72 }, ['shore'], 40, 9832),
  ].filter((point): point is Point => Boolean(point))
  const shallowBanks = [
    findNatureAnchor(seed, { x: riverX + 5, y: home.y + 8 }, ['shallowWater'], 22, 9833),
    findNatureAnchor(seed, { x: riverX - 5, y: MAP_H * .70 }, ['shallowWater'], 38, 9834),
  ].filter((point): point is Point => Boolean(point))
  const desert = findNatureAnchor(seed, { x: MAP_W * .16, y: MAP_H * .53 }, ['desert'], 8, 9835)
  const flowerRidge = findNatureAnchor(seed, { x: MAP_W * .18, y: MAP_H * .17 }, ['flowerHill'], 24, 9836)
  const snowRidge = findNatureAnchor(seed, { x: MAP_W * .82, y: MAP_H * .15 }, ['snowMountain'], 24, 9837)
  const rockRidge = findNatureAnchor(seed, { x: MAP_W * .84, y: MAP_H * .78 }, ['rockMountain'], 26, 9838)
  const seaShelf = findNatureAnchor(seed, { x: MAP_W * .13, y: MAP_H * .86 }, ['shallowWater'], 34, 9839)
  const deepSea = findNatureAnchor(seed, { x: MAP_W * .13, y: MAP_H * .86 }, ['water'], 28, 9840)
  const spiral: Point[] = [
    { x: 0, y: 0 }, { x: -1, y: -1 }, { x: 0, y: -1 }, { x: 1, y: -1 }, { x: 1, y: 0 }, { x: 1, y: 1 }, { x: 0, y: 1 }, { x: -1, y: 1 }, { x: -1, y: 0 }, { x: -2, y: -2 }, { x: -1, y: -2 }, { x: 0, y: -2 }, { x: 1, y: -2 }, { x: 2, y: -2 }, { x: 2, y: -1 }, { x: 2, y: 0 }, { x: 2, y: 1 }, { x: 2, y: 2 }, { x: 1, y: 2 }, { x: 0, y: 2 }, { x: -1, y: 2 }, { x: -2, y: 2 }, { x: -2, y: 1 }, { x: -2, y: 0 }, { x: -2, y: -1 }, { x: -3, y: -3 }, { x: -2, y: -3 }, { x: -1, y: -3 }, { x: 0, y: -3 }, { x: 1, y: -3 }, { x: 2, y: -3 }, { x: 3, y: -3 }, { x: 3, y: -2 }, { x: 3, y: -1 }, { x: 3, y: 0 }, { x: 3, y: 1 }, { x: 3, y: 2 }, { x: 3, y: 3 }, { x: 2, y: 3 }, { x: 1, y: 3 }, { x: 0, y: 3 }, { x: -1, y: 3 }, { x: -2, y: 3 }, { x: -3, y: 3 }, { x: -3, y: 2 }, { x: -3, y: 1 }, { x: -3, y: 0 }, { x: -3, y: -1 }, { x: -3, y: -2 }, { x: -4, y: -4 }, { x: -3, y: -4 }, { x: -2, y: -4 }, { x: -1, y: -4 }, { x: 0, y: -4 }, { x: 1, y: -4 }, { x: 2, y: -4 }, { x: 3, y: -4 }, { x: 4, y: -4 }, { x: 4, y: -3 }, { x: 4, y: -2 }, { x: 4, y: -1 }, { x: 4, y: 0 }, { x: 4, y: 1 }, { x: 4, y: 2 }, { x: 4, y: 3 }, { x: 4, y: 4 }, { x: 3, y: 4 }, { x: 2, y: 4 }, { x: 1, y: 4 }, { x: 0, y: 4 }, { x: -1, y: 4 }, { x: -2, y: 4 }, { x: -3, y: 4 }, { x: -4, y: 4 }, { x: -4, y: 3 }, { x: -4, y: 2 }, { x: -4, y: 1 }, { x: -4, y: 0 }, { x: -4, y: -1 }, { x: -4, y: -2 }, { x: -4, y: -3 }, { x: -5, y: -5 }, { x: -4, y: -5 }, { x: -3, y: -5 }, { x: -2, y: -5 }, { x: -1, y: -5 }, { x: 0, y: -5 }, { x: 1, y: -5 }, { x: 2, y: -5 }, { x: 3, y: -5 }, { x: 4, y: -5 }, { x: 5, y: -5 }, { x: 5, y: -4 }, { x: 5, y: -3 }, { x: 5, y: -2 }, { x: 5, y: -1 }, { x: 5, y: 0 }, { x: 5, y: 1 }, { x: 5, y: 2 }, { x: 5, y: 3 }, { x: 5, y: 4 }, { x: 5, y: 5 }, { x: 4, y: 5 }, { x: 3, y: 5 }, { x: 2, y: 5 }, { x: 1, y: 5 }, { x: 0, y: 5 }, { x: -1, y: 5 }, { x: -2, y: 5 }, { x: -3, y: 5 }, { x: -4, y: 5 }, { x: -5, y: 5 }, { x: -5, y: 4 }, { x: -5, y: 3 }, { x: -5, y: 2 }, { x: -5, y: 1 }, { x: -5, y: 0 }, { x: -5, y: -1 }, { x: -5, y: -2 }, { x: -5, y: -3 }, { x: -5, y: -4 }, { x: -6, y: -6 }, { x: -5, y: -6 }, { x: -4, y: -6 }, { x: -3, y: -6 }, { x: -2, y: -6 }, { x: -1, y: -6 }, { x: 0, y: -6 }, { x: 1, y: -6 }, { x: 2, y: -6 }, { x: 3, y: -6 }, { x: 4, y: -6 }, { x: 5, y: -6 }, { x: 6, y: -6 }, { x: 6, y: -5 }, { x: 6, y: -4 }, { x: 6, y: -3 }, { x: 6, y: -2 }, { x: 6, y: -1 }, { x: 6, y: 0 }, { x: 6, y: 1 }, { x: 6, y: 2 }, { x: 6, y: 3 }, { x: 6, y: 4 }, { x: 6, y: 5 }, { x: 6, y: 6 }, { x: 5, y: 6 }, { x: 4, y: 6 }, { x: 3, y: 6 }, { x: 2, y: 6 }, { x: 1, y: 6 }, { x: 0, y: 6 }, { x: -1, y: 6 }, { x: -2, y: 6 }, { x: -3, y: 6 }, { x: -4, y: 6 }, { x: -5, y: 6 }, { x: -6, y: 6 }, { x: -6, y: 5 }, { x: -6, y: 4 }, { x: -6, y: 3 }, { x: -6, y: 2 }, { x: -6, y: 1 }, { x: -6, y: 0 }, { x: -6, y: -1 }, { x: -6, y: -2 }, { x: -6, y: -3 }, { x: -6, y: -4 }, { x: -6, y: -5 }
  ]
  const addPatch = (species: NatureSpecies, anchor: Point | null | undefined, count: number, allowed: ReturnType<typeof terrainAt>[], salt: number, rare = false) => {
    if (!anchor) return
    const start = Math.floor(seeded(seed, salt, count, 9841) * spiral.length)
    for (let i = 0; i < count; i += 1) {
      let chosen: Point | null = null
      for (let attempt = 0; attempt < spiral.length; attempt += 1) {
        const offset = spiral[(start + i * 3 + attempt) % spiral.length]
        const jitterX = Math.round((seeded(seed, i, salt + attempt, 9842) - .5) * .7)
        const jitterY = Math.round((seeded(seed, salt + attempt, i, 9843) - .5) * .7)
        const x = anchor.x + offset.x + jitterX
        const y = anchor.y + offset.y + jitterY
        const key = `${x},${y}`
        if (x < 2 || y < 2 || x >= MAP_W - 2 || y >= MAP_H - 2 || occupied.has(key)) continue
        if (!allowed.includes(terrainAt(x, y, seed))) continue
        chosen = { x, y }
        occupied.add(key)
        break
      }
      if (chosen) markers.push({ species, ...chosen, ...(rare ? { rare: true } : {}) })
    }
  }
  const meadow = (index: number) => meadows[index % Math.max(1, meadows.length)]
  const grove = (index: number) => groves[index % Math.max(1, groves.length)]
  const bank = (index: number) => riverbanks[index % Math.max(1, riverbanks.length)]

  // Each habitat is a recognizable little scene: flowers share a sunny clearing,
  // beetles stay near old trees, and water birds and insectivorous plants gather
  // along the reed-lined banks. No species is sprinkled uniformly across the map.
  addPatch('wildflower', meadow(0), 5, ['meadow', 'grass'], 9851)
  addPatch('sunflower', meadow(1), 4, ['meadow', 'grass'], 9852)
  addPatch('dandelion', meadow(0), 5, ['meadow', 'grass'], 9853)
  addPatch('rose', meadow(2), 3, ['meadow', 'grass'], 9854)
  addPatch('forsythia', grove(0), 4, ['forest', 'meadow'], 9855)
  addPatch('herb', meadow(1), 5, ['meadow', 'grass'], 9856)
  addPatch('venusFlytrap', bank(0), 3, ['shore', 'grass'], 9857)
  addPatch('sundew', bank(1), 4, ['shore', 'grass'], 9858)
  addPatch('butterfly', meadow(0), 1, ['meadow', 'grass'], 9859)
  addPatch('honeybee', meadow(1), 2, ['meadow', 'grass'], 9860)
  addPatch('ladybug', meadow(2), 2, ['meadow', 'grass', 'forest'], 9861)
  addPatch('grasshopper', meadow(0), 2, ['meadow', 'grass'], 9862)
  addPatch('stagBeetle', grove(0), 1, ['forest'], 9863)
  addPatch('rhinocerosBeetle', grove(1), 1, ['forest'], 9864)
  addPatch('sparrow', meadow(0), 2, ['meadow', 'forest'], 9865)
  addPatch('magpie', grove(1), 1, ['forest', 'meadow'], 9866)
  addPatch('bird', meadow(1), 1, ['meadow', 'forest'], 9867)
  addPatch('duck', bank(0), 1, ['shore'], 9868)
  addPatch('kingfisher', bank(1), 1, ['shore'], 9869)
  addPatch('cactus', desert ?? undefined, 5, ['desert'], 9870)
  addPatch('scorpion', desert ?? undefined, 3, ['desert'], 9871)
  addPatch('desertFox', desert ?? undefined, 1, ['desert'], 9872)
  addPatch('oasis', desert ?? undefined, 1, ['desert'], 9873)
  addPatch('fish', shallowBanks[0], 4, ['shallowWater'], 9874)
  addPatch('frog', shallowBanks[0], 3, ['shallowWater'], 9875)
  addPatch('lotus', shallowBanks[1] ?? shallowBanks[0], 4, ['shallowWater'], 9876)

  // Far more everyday wildlife lives in distinct habitat pockets. These are
  // small local groups, not one giant mixed crowd in the starting clearing.
  addPatch('heron', bank(0), 2, ['shore'], 9881)
  addPatch('egret', bank(1), 2, ['shore'], 9882)
  addPatch('crane', shallowBanks[1] ?? shallowBanks[0], 2, ['shallowWater'], 9883)
  addPatch('owl', grove(1), 2, ['forest'], 9884)
  addPatch('woodpecker', grove(0), 3, ['forest'], 9885)
  addPatch('pheasant', grove(2), 2, ['forest', 'meadow'], 9886)
  addPatch('swallow', meadow(2), 3, ['meadow', 'grass'], 9887)

  addPatch('trout', shallowBanks[0], 3, ['shallowWater'], 9891)
  addPatch('carp', shallowBanks[1] ?? shallowBanks[0], 3, ['shallowWater'], 9892)
  addPatch('catfish', shallowBanks[0], 2, ['shallowWater'], 9893)
  addPatch('eel', shallowBanks[1] ?? shallowBanks[0], 2, ['shallowWater'], 9894)
  addPatch('minnow', shallowBanks[0], 4, ['shallowWater'], 9895)
  addPatch('loach', shallowBanks[1] ?? shallowBanks[0], 3, ['shallowWater'], 9896)
  addPatch('salmon', shallowBanks[0], 2, ['shallowWater'], 9897)

  addPatch('dragonfly', shallowBanks[0], 3, ['shallowWater'], 9901)
  addPatch('prayingMantis', meadow(1), 2, ['meadow', 'grass'], 9902)
  addPatch('cicada', grove(0), 3, ['forest'], 9903)
  addPatch('tigerBeetle', desert ?? undefined, 2, ['desert'], 9904)
  addPatch('cricket', meadow(2), 3, ['meadow', 'grass'], 9905)

  addPatch('swallowtail', meadow(2), 1, ['meadow', 'grass'], 9911)
  addPatch('monarch', meadow(1), 1, ['meadow', 'grass'], 9912)
  addPatch('blueMorpho', meadow(2), 2, ['meadow', 'grass'], 9913)
  addPatch('redAdmiral', meadow(0), 2, ['meadow', 'grass'], 9914)
  addPatch('peacockButterfly', meadow(1), 2, ['meadow', 'grass'], 9915)
  addPatch('whiteButterfly', meadow(2), 3, ['meadow', 'grass'], 9916)

  // Every rare creature below has exactly one deterministic spawn per map.
  // They are spread across the whole world, so the first meeting is a surprise.
  addPatch('whiteStag', snowRidge ?? meadow(2), 1, ['snowMountain', 'meadow', 'grass'], 9921, true)
  addPatch('riverOtter', seaShelf ?? shallowBanks[1] ?? shallowBanks[0], 1, ['shallowWater'], 9922, true)
  addPatch('goldenCarp', seaShelf ?? shallowBanks[0], 1, ['shallowWater'], 9923, true)
  addPatch('blackSwan', seaShelf ?? shallowBanks[1] ?? shallowBanks[0], 1, ['shallowWater'], 9924, true)
  addPatch('moonMoth', grove(2), 1, ['forest'], 9925, true)
  addPatch('jewelBeetle', rockRidge ?? grove(1), 1, ['rockMountain', 'forest'], 9926, true)
  addPatch('giantDragonfly', seaShelf ?? shallowBanks[0], 1, ['shallowWater'], 9927, true)
  addPatch('crimsonPheasant', grove(0), 1, ['forest'], 9928, true)
  addPatch('silverFox', snowRidge ?? grove(2), 1, ['snowMountain', 'forest'], 9929, true)
  addPatch('goldenTurtle', seaShelf ?? shallowBanks[1] ?? shallowBanks[0], 1, ['shallowWater'], 9930, true)
  addPatch('mountainCat', rockRidge ?? grove(1), 1, ['rockMountain', 'forest'], 9931, true)
  addPatch('snowyOwl', snowRidge ?? grove(0), 1, ['snowMountain', 'forest'], 9932, true)
  addPatch('pearlButterfly', flowerRidge ?? meadow(1), 1, ['flowerHill', 'meadow', 'grass'], 9933, true)
  addPatch('rainbowTrout', seaShelf ?? shallowBanks[0], 1, ['shallowWater'], 9934, true)
  addPatch('giantSalamander', seaShelf ?? shallowBanks[1] ?? shallowBanks[0], 1, ['shallowWater'], 9935, true)

  // Flower mountain has a dense, location-specific bloom instead of the same meadow mix.
  addPatch('wildflower', flowerRidge, 7, ['flowerHill'], 9941)
  addPatch('sunflower', flowerRidge, 4, ['flowerHill'], 9942)
  addPatch('rose', flowerRidge, 3, ['flowerHill'], 9943)
  addPatch('honeybee', flowerRidge, 3, ['flowerHill'], 9944)
  addPatch('swallowtail', flowerRidge, 2, ['flowerHill'], 9945)
  addPatch('whale', deepSea, 1, ['water'], 9956, true)
  return markers
}


function createScenicPropPoints(
  seed: number,
  nodes: GameState['nodes'],
  buildings: GameState['buildings'],
  trees: Point[],
): ScenicProp[] {
  const props: ScenicProp[] = []
  const occupied = new Set([
    ...nodes.map((node) => `${node.x},${node.y}`),
    ...buildings.map((building) => `${building.x},${building.y}`),
    ...trees.map((tree) => `${tree.x},${tree.y}`),
  ])

  // Every decoration belongs to a hand-composed cluster around a habitat anchor.
  // The offsets describe a loose crescent, understory bed or shoreline fringe;
  // they are not independent per-tile random rolls.
  const addCluster = (
    kind: ScenicPropKind,
    preferred: Point,
    allowed: ReturnType<typeof terrainAt>[],
    offsets: Point[],
    salt: number,
    maxDistance = 30,
  ) => {
    const anchor = findNatureAnchor(seed, preferred, allowed, maxDistance, salt)
    if (!anchor) return
    offsets.forEach((offset) => {
      const x = anchor.x + offset.x
      const y = anchor.y + offset.y
      const key = `${x},${y}`
      if (x < 2 || y < 2 || x >= MAP_W - 2 || y >= MAP_H - 2 || occupied.has(key)) return
      if (!allowed.includes(terrainAt(x, y, seed))) return
      // The fixed offset pattern leaves planned walking gaps between clusters.
      props.push({ x, y, kind })
      occupied.add(key)
    })
  }

  const forestCenters: Point[] = [
    { x: MAP_HOME_OFFSET_X - 28, y: MAP_HOME_OFFSET_Y - 23 },
    { x: MAP_HOME_OFFSET_X + 34, y: MAP_HOME_OFFSET_Y - 24 },
    { x: MAP_HOME_OFFSET_X - 41, y: MAP_HOME_OFFSET_Y + 25 },
    { x: MAP_HOME_OFFSET_X + 43, y: MAP_HOME_OFFSET_Y + 29 },
    { x: MAP_W * .18, y: MAP_H * .22 }, { x: MAP_W * .75, y: MAP_H * .23 },
    { x: MAP_W * .22, y: MAP_H * .76 }, { x: MAP_W * .78, y: MAP_H * .76 },
    { x: MAP_W * .50, y: MAP_H * .18 }, { x: MAP_W * .50, y: MAP_H * .83 },
    { x: MAP_W * .36, y: MAP_H * .45 }, { x: MAP_W * .64, y: MAP_H * .57 },
    // New intermediate anchors break up the long unframed stretches between the main groves.
    { x: MAP_W * .12, y: MAP_H * .43 }, { x: MAP_W * .88, y: MAP_H * .36 },
    { x: MAP_W * .13, y: MAP_H * .65 }, { x: MAP_W * .88, y: MAP_H * .77 },
    { x: MAP_W * .56, y: MAP_H * .49 }, { x: MAP_W * .34, y: MAP_H * .90 },
    { x: MAP_W * .08, y: MAP_H * .29 }, { x: MAP_W * .91, y: MAP_H * .22 },
    { x: MAP_W * .08, y: MAP_H * .78 }, { x: MAP_W * .91, y: MAP_H * .67 },
    { x: MAP_W * .43, y: MAP_H * .08 }, { x: MAP_W * .62, y: MAP_H * .91 },
    { x: MAP_W * .28, y: MAP_H * .52 }, { x: MAP_W * .72, y: MAP_H * .46 },
  ]
  forestCenters.forEach((center, index) => {
    addCluster('fern', center, ['forest'], [{x:-7,y:-1},{x:-6,y:3},{x:6,y:-3},{x:7,y:2}], 10001 + index)
    addCluster('shrub', center, ['forest'], [{x:-4,y:-6},{x:2,y:-7},{x:7,y:-5},{x:-8,y:5},{x:7,y:6}], 10101 + index)
    if (index % 2 === 0) {
      addCluster('mushrooms', center, ['forest'], [{x:-2,y:6},{x:0,y:7},{x:2,y:6}], 10201 + index)
    }
    if (index % 3 === 1) addCluster('fallen-log', center, ['forest'], [{x:-7,y:7}], 10301 + index)
    if (index % 4 === 2) addCluster('stump', center, ['forest'], [{x:8,y:-1}], 10401 + index)
  })

  // Open country is framed by a few intentional hedgerows and fern pockets.
  const meadowCenters: Point[] = [
    { x: MAP_W * .34, y: MAP_H * .22 }, { x: MAP_W * .65, y: MAP_H * .37 },
    { x: MAP_W * .35, y: MAP_H * .68 }, { x: MAP_W * .68, y: MAP_H * .83 },
    { x: MAP_HOME_OFFSET_X + 28, y: MAP_HOME_OFFSET_Y + 2 },
    { x: MAP_W * .14, y: MAP_H * .47 }, { x: MAP_W * .86, y: MAP_H * .52 },
    { x: MAP_W * .48, y: MAP_H * .72 }, { x: MAP_W * .60, y: MAP_H * .12 },
  ]
  meadowCenters.forEach((center, index) => {
    addCluster('shrub', center, ['meadow', 'grass'], [{x:-5,y:-2},{x:-3,y:3},{x:4,y:3},{x:6,y:-1}], 10501 + index)
    addCluster('fern', center, ['meadow', 'grass'], [{x:-7,y:1},{x:7,y:2}], 10601 + index)
    addCluster('grass-tuft', center, ['meadow', 'grass'], [{x:-4,y:-5},{x:1,y:-6},{x:5,y:-4},{x:-5,y:5},{x:5,y:5}], 10651 + index)
    if (index % 2 === 0) addCluster('flower-patch', center, ['meadow'], [{x:-7,y:7},{x:0,y:8},{x:7,y:7}], 10681 + index)
  })

  // Flower mountain: low alpine scrub borders broad flower beds.
  const flower = { x: MAP_W * .18, y: MAP_H * .17 }
  addCluster('alpine-shrub', flower, ['flowerHill'], [{x:-10,y:-3},{x:-8,y:5},{x:-2,y:8},{x:6,y:7},{x:11,y:1},{x:8,y:-7}], 10701, 24)

  // Snow range: small groups of firs sit in sheltered saddles, leaving the peaks visible.
  const snow = { x: MAP_W * .82, y: MAP_H * .15 }
  addCluster('snow-pine', snow, ['snowMountain'], [{x:-14,y:-3},{x:-12,y:4},{x:-9,y:9},{x:-3,y:11},{x:3,y:12},{x:8,y:8},{x:13,y:3},{x:15,y:-4},{x:5,y:-7},{x:-5,y:-9}], 10801, 24)
  addCluster('boulder', snow, ['snowMountain'], [{x:-15,y:-4},{x:14,y:-8},{x:13,y:10}], 10851, 24)

  // Rocky mountain: boulders gather along a broken ridge and quartz seams.
  const rock = { x: MAP_W * .84, y: MAP_H * .78 }
  addCluster('boulder', rock, ['rockMountain'], [{x:-13,y:-5},{x:-9,y:2},{x:-3,y:7},{x:5,y:8},{x:11,y:3},{x:14,y:-5},{x:4,y:-10}], 10901, 26)
  addCluster('crystal', rock, ['rockMountain'], [{x:-6,y:-8},{x:8,y:-3},{x:1,y:11}], 10951, 26)
  addCluster('alpine-shrub', rock, ['rockMountain'], [{x:-15,y:6},{x:13,y:8},{x:0,y:-12}], 11001, 26)

  // Coast: kelp follows shallow water; shells and rounded stones sit above the tide line.
  const coast = { x: MAP_W * .13, y: MAP_H * .86 }
  addCluster('sea-grass', coast, ['shallowWater'], [{x:-13,y:-6},{x:-10,y:-1},{x:-8,y:5},{x:-4,y:-9},{x:0,y:-5},{x:2,y:2},{x:5,y:-8},{x:7,y:4},{x:11,y:-2},{x:13,y:6},{x:0,y:10}], 11101, 28)
  addCluster('shell', coast, ['shore'], [{x:-15,y:-5},{x:-12,y:1},{x:-10,y:7},{x:-5,y:11},{x:0,y:9},{x:4,y:12},{x:9,y:7},{x:14,y:3},{x:12,y:-5},{x:5,y:-9}], 11151, 30)
  addCluster('boulder', coast, ['shore'], [{x:-16,y:2},{x:15,y:-3},{x:0,y:13}], 11201, 30)

  // Two jittered samples per habitat cell create connected patches of ground cover.
  // Low plants may sit near one another; only occupied tiles and the camp clearing are protected.
  const coverCell = 3
  const homeCenter = { x: MAP_HOME_OFFSET_X + 7.5, y: MAP_HOME_OFFSET_Y + 11 }
  let coverRow = 0
  for (let cellY = 2; cellY < MAP_H - 2; cellY += coverCell, coverRow += 1) {
    const rowStagger = coverRow % 2 === 0 ? 0 : 2
    for (let cellX = 2; cellX < MAP_W - 2; cellX += coverCell) {
      for (let sample = 0; sample < 2; sample += 1) {
      const x = Math.min(MAP_W - 3, cellX + ((rowStagger + Math.floor(seeded(seed, cellX + sample * 13, cellY, 11401) * coverCell)) % coverCell))
      const y = Math.min(MAP_H - 3, cellY + Math.floor(seeded(seed, cellY + sample * 17, cellX, 11402) * coverCell))
      const terrain = terrainAt(x, y, seed)
      const densityRoll = seeded(seed, cellX + sample * 19, cellY, 11403)
      const variant = seeded(seed, x, y, 11404)
      let density = 0
      let kind: ScenicPropKind = 'grass-tuft'

      if (terrain === 'forest') {
        density = .47
        kind = variant < .54 ? 'grass-tuft' : variant < .82 ? 'fern' : variant < .94 ? 'shrub' : 'mushrooms'
      } else if (terrain === 'meadow') {
        density = .58
        kind = variant < .64 ? 'grass-tuft' : 'flower-patch'
      } else if (terrain === 'grass') {
        density = .46
        kind = variant < .82 ? 'grass-tuft' : 'flower-patch'
      } else if (terrain === 'flowerHill') {
        density = .66
        kind = variant < .78 ? 'flower-patch' : 'alpine-shrub'
      } else if (terrain === 'hill') {
        density = .34
        kind = variant < .72 ? 'pebble-patch' : 'dry-scrub'
      } else if (terrain === 'shore') {
        density = .38
        kind = variant < .52 ? 'pebble-patch' : variant < .82 ? 'shell' : 'grass-tuft'
      } else if (terrain === 'desert') {
        density = .30
        kind = variant < .68 ? 'dry-scrub' : 'pebble-patch'
      } else if (terrain === 'snowMountain') {
        density = .34
        kind = variant < .68 ? 'snow-tuft' : 'pebble-patch'
      } else if (terrain === 'rockMountain') {
        density = .28
        kind = variant < .72 ? 'pebble-patch' : 'alpine-shrub'
      }
      if (!density || densityRoll > density || occupied.has(`${x},${y}`)) continue
      // Preserve a calm, uncluttered breathing space around the starting camp.
      if (Math.hypot(x - homeCenter.x, y - homeCenter.y) < 8.5) continue
      props.push({ x, y, kind })
      occupied.add(`${x},${y}`)
      }
    }
  }

  return props
}

function drawScenicProp(
  ctx: CanvasRenderingContext2D,
  prop: ScenicProp,
  seed: number,
  time: number,
  season: GameState['season'],
  art: Partial<Record<WorldArtName, HTMLImageElement>>,
) {
  if (prop.kind === 'mushrooms' && season === '겨울') return
  const p = iso(prop.x, prop.y)
  const sway = Math.sin(time / 900 + prop.x * .7 + prop.y) * .8
  ctx.save()
  ctx.translate(p.x + sway, p.y + 2)
  ctx.scale(worldPerspective(prop.y), worldPerspective(prop.y))
  const groundCover = ['grass-tuft','flower-patch','pebble-patch','dry-scrub','snow-tuft'].includes(prop.kind)
  ctx.fillStyle = groundCover ? 'rgba(18,28,24,.12)' : 'rgba(18,28,24,.22)'
  ctx.beginPath(); ctx.ellipse(0, 4, groundCover ? 8.5 : prop.kind === 'snow-pine' ? 17 : 12, groundCover ? 2.6 : 4, 0, 0, Math.PI * 2); ctx.fill()

  const sprite = ['shrub','fern','stump','fallen-log','mushrooms'].includes(prop.kind) ? art[prop.kind as WorldArtName] : undefined
  if (sprite?.complete && sprite.naturalWidth > 0) {
    const baseHeight = prop.kind === 'fern' ? 54 : prop.kind === 'shrub' ? 49 : prop.kind === 'stump' ? 42 : prop.kind === 'fallen-log' ? 34 : 35
    const height = baseHeight * (.92 + seeded(seed, prop.x, prop.y, 11301) * .16)
    const width = height * sprite.naturalWidth / sprite.naturalHeight
    ctx.drawImage(sprite, -width / 2, -height + 4, width, height)
    ctx.restore()
    return
  }

  if (prop.kind === 'snow-pine') {
    ctx.fillStyle = '#735c46'; ctx.fillRect(-2, -31, 4, 34)
    for (let layer = 0; layer < 4; layer += 1) {
      const y = -17 - layer * 12
      const spread = 20 - layer * 3.4
      ctx.fillStyle = layer % 2 ? '#426e64' : '#355f59'
      ctx.beginPath(); ctx.moveTo(0, y - 17); ctx.lineTo(-spread, y + 8); ctx.quadraticCurveTo(0, y + 1, spread, y + 8); ctx.closePath(); ctx.fill()
      ctx.strokeStyle = 'rgba(247,250,241,.88)'; ctx.lineWidth = 3.4; ctx.lineCap = 'round'
      ctx.beginPath(); ctx.moveTo(0, y - 15); ctx.lineTo(-spread * .48, y + 1); ctx.moveTo(0, y - 15); ctx.lineTo(spread * .48, y + 1); ctx.stroke()
    }
  } else if (prop.kind === 'boulder') {
    const stones = [{x:-7,y:-4,rx:11,ry:8},{x:7,y:-3,rx:12,ry:9},{x:0,y:-11,rx:9,ry:8}]
    for (const stone of stones) {
      const gradient = ctx.createLinearGradient(stone.x-stone.rx,stone.y-stone.ry,stone.x+stone.rx,stone.y+stone.ry)
      gradient.addColorStop(0, '#a6aaa4'); gradient.addColorStop(.52, '#747e7f'); gradient.addColorStop(1, '#4f5e63')
      ctx.fillStyle = gradient
      ctx.beginPath(); ctx.moveTo(stone.x-stone.rx,stone.y+stone.ry*.35); ctx.lineTo(stone.x-stone.rx*.55,stone.y-stone.ry); ctx.lineTo(stone.x+stone.rx*.25,stone.y-stone.ry*.88); ctx.lineTo(stone.x+stone.rx,stone.y+stone.ry*.18); ctx.lineTo(stone.x+stone.rx*.45,stone.y+stone.ry); ctx.closePath(); ctx.fill()
      ctx.strokeStyle='rgba(226,231,222,.42)';ctx.lineWidth=1.2;ctx.beginPath();ctx.moveTo(stone.x-stone.rx*.5,stone.y-stone.ry*.55);ctx.lineTo(stone.x+stone.rx*.18,stone.y-stone.ry*.62);ctx.stroke()
    }
  } else if (prop.kind === 'crystal') {
    ctx.fillStyle = '#3b6778'; ctx.beginPath(); ctx.moveTo(-9,2); ctx.lineTo(-5,-22); ctx.lineTo(-1,-31); ctx.lineTo(5,-19); ctx.lineTo(9,2); ctx.closePath(); ctx.fill()
    ctx.fillStyle = '#9ad4dc'; ctx.beginPath(); ctx.moveTo(-1,-31); ctx.lineTo(2,-18); ctx.lineTo(-5,-22); ctx.closePath(); ctx.fill()
    ctx.fillStyle = 'rgba(224,251,247,.74)'; ctx.beginPath(); ctx.moveTo(-1,-29); ctx.lineTo(4,-18); ctx.lineTo(2,-6); ctx.closePath(); ctx.fill()
    ctx.strokeStyle='rgba(206,243,241,.72)';ctx.lineWidth=1;ctx.beginPath();ctx.moveTo(-5,-22);ctx.lineTo(-3,-8);ctx.stroke()
  } else if (prop.kind === 'sea-grass') {
    for (let blade = 0; blade < 5; blade += 1) {
      const x = (blade - 2) * 4
      const height = 14 + seeded(seed, prop.x, prop.y + blade, 11302) * 13
      ctx.strokeStyle = blade % 2 ? '#548d76' : '#82a985'; ctx.lineWidth = 2.2; ctx.lineCap = 'round'
      ctx.beginPath(); ctx.moveTo(x, 5); ctx.quadraticCurveTo(x + sway * 2, -height * .45, x + (blade - 2) * 3, -height); ctx.stroke()
      ctx.fillStyle = 'rgba(181,215,174,.6)'; ctx.beginPath(); ctx.ellipse(x + (blade-2)*2, -height*.48, 4, 1.5, -.4, 0, Math.PI*2); ctx.fill()
    }
  } else if (prop.kind === 'shell') {
    ctx.fillStyle = '#e9d6bd'; ctx.beginPath(); ctx.ellipse(0,-3,10,5.4,-.08,Math.PI,Math.PI*2); ctx.closePath(); ctx.fill()
    ctx.strokeStyle = '#b78e78'; ctx.lineWidth = .9
    for(let rib=-3;rib<=3;rib+=1){ctx.beginPath();ctx.moveTo(0,-3);ctx.quadraticCurveTo(rib*2,-11,rib*2.6,-5);ctx.stroke()}
    ctx.fillStyle='rgba(255,248,228,.75)';ctx.beginPath();ctx.ellipse(-3,-7,3,1.4,-.3,0,Math.PI*2);ctx.fill()
  } else if (prop.kind === 'alpine-shrub') {
    const palette = prop.y < MAP_H * .4 ? ['#6e925e','#8eac72','#b1bd7d'] : ['#587c55','#769669','#a3b77c']
    for(let leaf=0;leaf<7;leaf+=1){
      const x=(leaf-3)*4
      const h=7+seeded(seed,prop.x+leaf,prop.y,11303)*6
      ctx.fillStyle=palette[leaf%palette.length]
      ctx.beginPath();ctx.ellipse(x,-h*.45,5.5,4.2,(leaf-3)*.12,0,Math.PI*2);ctx.fill()
    }
    if (terrainAt(prop.x,prop.y,seed)==='flowerHill') {
      for(let flower=0;flower<3;flower+=1){const fx=(flower-1)*7;ctx.fillStyle=['#f2bad2','#dfc5f0','#f5dfad'][flower];ctx.beginPath();ctx.arc(fx,-13,2.1,0,Math.PI*2);ctx.fill();ctx.fillStyle='#e8c66f';ctx.beginPath();ctx.arc(fx,-13,.7,0,Math.PI*2);ctx.fill()}
    }
  } else if (prop.kind === 'grass-tuft' || prop.kind === 'snow-tuft') {
    const snowy = prop.kind === 'snow-tuft'
    const terrain = terrainAt(prop.x, prop.y, seed)
    const colors = snowy
      ? ['#59766b','#6f8a78','#dce7df']
      : terrain === 'forest'
        ? ['#496d43','#63864d','#7e9b5d']
        : terrain === 'meadow' || terrain === 'flowerHill'
          ? ['#789657','#96aa68','#c2b477']
          : ['#627f51','#83a064','#a7b47b']
    for (let blade = 0; blade < (snowy ? 7 : 9); blade += 1) {
      const bladeCount = snowy ? 7 : 9
      const bx = (blade - (bladeCount - 1) / 2) * (snowy ? 2.8 : 3.15)
      const height = (snowy ? 6 : 8) + seeded(seed, prop.x + blade, prop.y, 11411) * (snowy ? 5 : 9)
      const lean = (seeded(seed, prop.x, prop.y + blade, 11412) - .5) * 4 + sway * .6
      ctx.strokeStyle = colors[blade % colors.length]
      ctx.lineWidth = blade % 3 === 0 ? 1.25 : .9
      ctx.lineCap = 'round'
      ctx.beginPath(); ctx.moveTo(bx, 3); ctx.quadraticCurveTo(bx + lean * .3, -height * .45, bx + lean, -height); ctx.stroke()
      if (snowy) {
        ctx.fillStyle = 'rgba(241,247,240,.78)'
        ctx.beginPath(); ctx.arc(bx + lean, -height, .9, 0, Math.PI * 2); ctx.fill()
      }
    }
  } else if (prop.kind === 'flower-patch') {
    const petals = prop.y < MAP_H * .4 ? ['#e4b6cf','#d3c1e8','#f2d7a3'] : ['#e4b8a9','#e8d4a6','#c8c6df']
    for (let flower = 0; flower < 5; flower += 1) {
      const fx = (flower - 2) * 5.8 + (seeded(seed, prop.x, prop.y + flower, 11421) - .5) * 2
      const height = 7 + seeded(seed, prop.x + flower, prop.y, 11422) * 4
      ctx.strokeStyle = 'rgba(91,125,68,.72)'; ctx.lineWidth = 1
      ctx.beginPath(); ctx.moveTo(fx, 3); ctx.quadraticCurveTo(fx + sway, -height * .45, fx + sway * .35, -height); ctx.stroke()
      ctx.fillStyle = petals[flower]
      ctx.beginPath(); ctx.arc(fx + sway * .35, -height - 1, season === '겨울' ? 1.2 : 2.1, 0, Math.PI * 2); ctx.fill()
      if (season !== '겨울') {
        ctx.fillStyle = '#e8c779'; ctx.beginPath(); ctx.arc(fx + sway * .35, -height - 1, .7, 0, Math.PI * 2); ctx.fill()
      }
    }
  } else if (prop.kind === 'pebble-patch') {
    const stones = 3 + Math.floor(seeded(seed, prop.x, prop.y, 11431) * 2)
    for (let stone = 0; stone < stones; stone += 1) {
      const sx = (stone - (stones - 1) / 2) * 5 + (seeded(seed, prop.x + stone, prop.y, 11432) - .5) * 2
      const sy = -1 + seeded(seed, prop.x, prop.y + stone, 11433) * 3
      const radius = 1.7 + seeded(seed, prop.x + stone, prop.y + 2, 11434) * 2.1
      ctx.fillStyle = stone % 2 ? '#8e9991' : '#a8aaa0'
      ctx.beginPath(); ctx.ellipse(sx, sy, radius * 1.35, radius * .72, -.12, 0, Math.PI * 2); ctx.fill()
      ctx.strokeStyle = 'rgba(236,235,218,.48)'; ctx.lineWidth = .65
      ctx.beginPath(); ctx.arc(sx - .4, sy - .4, radius * .66, Math.PI * 1.05, Math.PI * 1.8); ctx.stroke()
    }
  } else if (prop.kind === 'dry-scrub') {
    for (let stem = 0; stem < 7; stem += 1) {
      const sx = (stem - 3) * 3.2
      const height = 5 + seeded(seed, prop.x + stem, prop.y, 11441) * 7
      ctx.strokeStyle = stem % 2 ? '#9d926a' : '#b4a27a'
      ctx.lineWidth = 1.1; ctx.lineCap = 'round'
      ctx.beginPath(); ctx.moveTo(sx, 3); ctx.quadraticCurveTo(sx + sway, -height * .55, sx + (stem - 2) * 2, -height); ctx.stroke()
      ctx.fillStyle = 'rgba(195,174,126,.64)'
      ctx.beginPath(); ctx.ellipse(sx + (stem - 2) * 2, -height, 2.3, .9, -.35, 0, Math.PI * 2); ctx.fill()
    }
  } else {
    // Gentle fallbacks keep the scene composed even while optional prop sprites load.
    if (prop.kind === 'shrub') {
      ctx.fillStyle='#527b49';ctx.beginPath();ctx.arc(-7,-7,8,0,Math.PI*2);ctx.arc(3,-12,10,0,Math.PI*2);ctx.arc(10,-6,7,0,Math.PI*2);ctx.fill()
      ctx.fillStyle='rgba(188,214,135,.65)';ctx.beginPath();ctx.arc(1,-15,3,0,Math.PI*2);ctx.arc(-8,-9,2.3,0,Math.PI*2);ctx.fill()
    } else if (prop.kind === 'fern') {
      ctx.strokeStyle='#548451';ctx.lineWidth=2
      for(let frond=-2;frond<=2;frond+=1){ctx.beginPath();ctx.moveTo(0,3);ctx.quadraticCurveTo(frond*7,-10,frond*11-2,-24-Math.abs(frond)*2);ctx.stroke()}
    } else if (prop.kind === 'mushrooms') {
      for(let m=0;m<3;m+=1){const x=(m-1)*7;ctx.strokeStyle='#efe1c9';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(x,-2);ctx.lineTo(x,-8);ctx.stroke();ctx.fillStyle=m%2?'#c87865':'#b95d4e';ctx.beginPath();ctx.arc(x,-9,4,Math.PI,Math.PI*2);ctx.fill()}
    } else if (prop.kind === 'stump') {
      ctx.fillStyle='#795a40';ctx.fillRect(-7,-16,14,17);ctx.fillStyle='#c49b6e';ctx.beginPath();ctx.ellipse(0,-16,7,3,0,0,Math.PI*2);ctx.fill()
    } else if (prop.kind === 'fallen-log') {
      ctx.fillStyle='#795c43';ctx.beginPath();ctx.roundRect(-18,-11,36,10,5);ctx.fill();ctx.fillStyle='#c39a6c';ctx.beginPath();ctx.ellipse(17,-6,4.4,4.5,0,0,Math.PI*2);ctx.fill()
    }
  }
  ctx.restore()
}

function createScenicTreePoints(seed: number, nodes: GameState['nodes'], buildings: GameState['buildings']): Point[] {
  const points: Point[] = []
  const occupied = new Set([
    ...nodes.map((node) => `${node.x},${node.y}`),
    ...buildings.map((building) => `${building.x},${building.y}`),
  ])
  const centers = [
    { x: MAP_HOME_OFFSET_X - 28, y: MAP_HOME_OFFSET_Y - 23 },
    { x: MAP_HOME_OFFSET_X + 34, y: MAP_HOME_OFFSET_Y - 24 },
    { x: MAP_HOME_OFFSET_X - 41, y: MAP_HOME_OFFSET_Y + 25 },
    { x: MAP_HOME_OFFSET_X + 43, y: MAP_HOME_OFFSET_Y + 29 },
    { x: MAP_W * .18, y: MAP_H * .22 }, { x: MAP_W * .75, y: MAP_H * .23 },
    { x: MAP_W * .22, y: MAP_H * .76 }, { x: MAP_W * .78, y: MAP_H * .76 },
    { x: MAP_W * .50, y: MAP_H * .18 }, { x: MAP_W * .50, y: MAP_H * .83 },
    { x: MAP_W * .36, y: MAP_H * .45 }, { x: MAP_W * .64, y: MAP_H * .57 },
    { x: MAP_W * .43, y: MAP_H * .30 }, { x: MAP_W * .88, y: MAP_H * .56 },
    // Additional groves occupy the middle distances between the original forest silhouettes.
    { x: MAP_W * .12, y: MAP_H * .43 }, { x: MAP_W * .88, y: MAP_H * .36 },
    { x: MAP_W * .13, y: MAP_H * .65 }, { x: MAP_W * .88, y: MAP_H * .77 },
    { x: MAP_W * .56, y: MAP_H * .49 }, { x: MAP_W * .34, y: MAP_H * .90 },
    { x: MAP_W * .24, y: MAP_H * .36 }, { x: MAP_W * .76, y: MAP_H * .48 },
    { x: MAP_W * .24, y: MAP_H * .61 }, { x: MAP_W * .76, y: MAP_H * .88 },
    { x: MAP_W * .44, y: MAP_H * .73 }, { x: MAP_W * .56, y: MAP_H * .28 },
  ]
  // Broken staggered rows make each grove read as a planted stand, not scattered dots.
  const offsets: Point[] = [
    { x: -6, y: -4 }, { x: -3, y: -5 }, { x: 1, y: -5 }, { x: 5, y: -4 },
    { x: -7, y: -1 }, { x: -3, y: -2 }, { x: 1, y: -2 }, { x: 5, y: -1 },
    { x: -6, y: 3 }, { x: -2, y: 4 }, { x: 2, y: 4 }, { x: 6, y: 3 },
    { x: -3, y: 7 }, { x: 2, y: 7 },
    { x: -9, y: -3 }, { x: 8, y: -3 }, { x: -9, y: 2 }, { x: 9, y: 2 },
    { x: -5, y: 9 }, { x: 5, y: 9 },
    { x: -11, y: -6 }, { x: -8, y: -7 }, { x: -1, y: -8 }, { x: 7, y: -7 }, { x: 11, y: -5 },
    { x: -11, y: 5 }, { x: 11, y: 5 }, { x: -7, y: 10 }, { x: 0, y: 11 }, { x: 8, y: 10 },
  ]
  centers.forEach((preferred, groveIndex) => {
    const anchor = findNatureAnchor(seed, preferred, ['forest'], 28, 9870 + groveIndex)
    if (!anchor) return
    for (const offset of offsets) {
      const x = anchor.x + offset.x
      const y = anchor.y + offset.y
      const key = `${x},${y}`
      if (x < 2 || y < 2 || x >= MAP_W - 2 || y >= MAP_H - 2 || occupied.has(key) || terrainAt(x, y, seed) !== 'forest') continue
      points.push({ x, y })
      occupied.add(key)
    }
  })
  return points
}



/** Draws one tiny, animated nature vignette for the current day's moment. */
function drawDailyMomentScene(
  ctx: CanvasRenderingContext2D,
  sceneId: string,
  point: Point,
  time: number,
  season: GameState['season'],
) {
  const p = iso(point.x, point.y)
  const pulse = .72 + (Math.sin(time / 720) + 1) * .14
  const drift = Math.sin(time / 1150 + point.x) * 1.4
  const waterScenes = ['dragonfly-water','kingfisher-shadow','bird-bath','lotus-bloom','fish-under-ice']
  const birdScenes = ['swallow-nest','kingfisher-shadow','migrating-birds','winter-bird','owl-call']
  const flowerScenes = ['dew-dandelion','butterfly-rest','seed-travel','new-leaves','lotus-bloom']
  const trackScenes = ['deer-tracks','fox-tracks']
  const leafScenes = ['leaf-carpet','acorn-crunch','squirrel-acorn','berry-scent']
  const glowScenes = ['firefly-lights','frost-flowers','hearth-stars','quiet-snow','summer-rain']
  ctx.save()
  ctx.translate(p.x, p.y)
  ctx.scale(worldPerspective(point.y), worldPerspective(point.y))
  ctx.fillStyle = 'rgba(28,39,29,.20)'
  ctx.beginPath(); ctx.ellipse(0, 4, 18, 4.5, 0, 0, Math.PI * 2); ctx.fill()

  if (waterScenes.includes(sceneId)) {
    ctx.fillStyle = 'rgba(116,177,177,.25)'
    ctx.beginPath(); ctx.ellipse(0, 2, 18, 5, -.08, 0, Math.PI * 2); ctx.fill()
    for (let ring = 0; ring < 3; ring += 1) {
      const r = 5 + ((time / 520 + ring * 5) % 12)
      ctx.globalAlpha = Math.max(.12, .46 - r / 38)
      ctx.strokeStyle = 'rgba(216,244,227,.82)'; ctx.lineWidth = .8
      ctx.beginPath(); ctx.ellipse(0, 2, r, r * .27, 0, 0, Math.PI * 2); ctx.stroke()
    }
    ctx.globalAlpha = 1
    if (sceneId === 'lotus-bloom') {
      ctx.fillStyle = '#6f9e69'
      ctx.beginPath(); ctx.ellipse(-8, 1, 7, 2.5, -.24, 0, Math.PI * 2); ctx.ellipse(8, 2, 6, 2.2, .25, 0, Math.PI * 2); ctx.fill()
      for (let petal = 0; petal < 9; petal += 1) {
        const a = petal / 9 * Math.PI * 2
        ctx.fillStyle = petal % 2 ? '#efb6c5' : '#f7d8dc'
        ctx.beginPath(); ctx.ellipse(Math.cos(a) * 3, -13 + Math.sin(a) * 2.8, 2, 4.3, a, 0, Math.PI * 2); ctx.fill()
      }
      ctx.fillStyle = '#e9c478'; ctx.beginPath(); ctx.arc(0, -13, 2.2, 0, Math.PI * 2); ctx.fill()
    } else if (sceneId === 'fish-under-ice') {
      ctx.fillStyle = 'rgba(217,236,225,.8)'
      ctx.beginPath(); ctx.ellipse(drift, 0, 5.5, 2.2, 0, 0, Math.PI * 2)
      ctx.moveTo(drift - 4, 0); ctx.lineTo(drift - 8, -2.7); ctx.lineTo(drift - 8, 2.7); ctx.closePath(); ctx.fill()
      ctx.fillStyle = 'rgba(78,104,110,.65)'; ctx.beginPath(); ctx.arc(drift + 3, -.4, .55, 0, Math.PI * 2); ctx.fill()
    } else if (sceneId === 'dragonfly-water') {
      ctx.strokeStyle = '#547d72'; ctx.lineWidth = 1.3
      ctx.beginPath(); ctx.moveTo(-2, -6); ctx.lineTo(3, -13); ctx.stroke()
      ctx.fillStyle = 'rgba(205,231,220,.9)'
      ctx.beginPath(); ctx.ellipse(-3, -12, 4.4, 1.5, -.5, 0, Math.PI * 2); ctx.ellipse(4, -12, 4.4, 1.5, .5, 0, Math.PI * 2); ctx.fill()
      ctx.strokeStyle = '#6d8b76'; ctx.beginPath(); ctx.moveTo(1, -12); ctx.lineTo(7, -17); ctx.stroke()
    } else if (sceneId === 'kingfisher-shadow' || sceneId === 'bird-bath') {
      ctx.fillStyle = '#64877c'; ctx.beginPath(); ctx.ellipse(0, -9 + drift * .15, 5, 3.4, -.12, 0, Math.PI * 2); ctx.arc(4, -12 + drift * .15, 2.2, 0, Math.PI * 2); ctx.fill()
      ctx.fillStyle = '#d6b078'; ctx.beginPath(); ctx.moveTo(6, -12); ctx.lineTo(10, -11); ctx.lineTo(6, -10); ctx.closePath(); ctx.fill()
      ctx.strokeStyle = 'rgba(237,248,226,.8)'; ctx.lineWidth = 1
      ctx.beginPath(); ctx.moveTo(-5, -5); ctx.quadraticCurveTo(0, -2, 5, -5); ctx.stroke()
    }
  } else if (trackScenes.includes(sceneId)) {
    ctx.rotate(-.18)
    for (let i = 0; i < 4; i += 1) {
      const x = (i - 1.5) * 8
      const y = (i % 2) * 4
      ctx.fillStyle = sceneId === 'fox-tracks' || season === '겨울' ? 'rgba(229,235,225,.72)' : 'rgba(92,91,64,.48)'
      ctx.beginPath(); ctx.ellipse(x, y, 2.1, 3.2, -.2, 0, Math.PI * 2); ctx.fill()
      for (let toe = -1; toe <= 1; toe += 1) {
        ctx.beginPath(); ctx.arc(x + toe * 1.5, y - 2.7, .8, 0, Math.PI * 2); ctx.fill()
      }
    }
  } else if (birdScenes.includes(sceneId)) {
    ctx.strokeStyle = '#74583d'; ctx.lineWidth = 2.6; ctx.lineCap = 'round'
    ctx.beginPath(); ctx.moveTo(-15, 1); ctx.quadraticCurveTo(0, -2, 14, 1); ctx.stroke()
    if (sceneId === 'swallow-nest') {
      ctx.strokeStyle = '#a77c55'; ctx.lineWidth = 1.4
      for (let i = 0; i < 7; i += 1) {
        const x = -8 + i * 2.5
        ctx.beginPath(); ctx.moveTo(x, -1 + Math.sin(i) * .8); ctx.quadraticCurveTo(x + 1, -7, x + 2, -2); ctx.stroke()
      }
    }
    const birdCount = sceneId === 'migrating-birds' ? 3 : 1
    for (let i = 0; i < birdCount; i += 1) {
      const bx = (i - (birdCount - 1) / 2) * 10 + drift
      const by = sceneId === 'owl-call' ? -12 : -9 - Math.sin(time / 230 + i) * 1.4
      ctx.fillStyle = sceneId === 'owl-call' ? '#9a8064' : '#667d72'
      ctx.beginPath(); ctx.ellipse(bx, by, 4.6, 3.2, -.15, 0, Math.PI * 2); ctx.arc(bx + 3.5, by - 2.2, 2.2, 0, Math.PI * 2); ctx.fill()
      ctx.fillStyle = '#e5c17e'; ctx.beginPath(); ctx.moveTo(bx + 5, by - 2); ctx.lineTo(bx + 8, by - 1); ctx.lineTo(bx + 5, by); ctx.closePath(); ctx.fill()
      ctx.fillStyle = '#2d342d'; ctx.beginPath(); ctx.arc(bx + 4, by - 2.6, .55, 0, Math.PI * 2); ctx.fill()
      ctx.strokeStyle = '#536c5e'; ctx.lineWidth = 1.1
      ctx.beginPath(); ctx.moveTo(bx - 2, by - 1); ctx.quadraticCurveTo(bx - 5, by - 7, bx - 8, by - 5); ctx.stroke()
    }
    if (sceneId === 'owl-call') {
      ctx.fillStyle = '#efe0bd'; ctx.beginPath(); ctx.arc(-1, -13, 1.15, 0, Math.PI * 2); ctx.arc(5, -13, 1.15, 0, Math.PI * 2); ctx.fill()
    }
  } else if (flowerScenes.includes(sceneId)) {
    if (sceneId === 'new-leaves') {
      ctx.strokeStyle = '#75563b'; ctx.lineWidth = 2.2; ctx.beginPath(); ctx.moveTo(-10, 3); ctx.quadraticCurveTo(1, -7, 10, -17); ctx.stroke()
      ctx.fillStyle = '#7fa56c'
      for (const [x, y, angle] of [[-3,-5,-.55],[5,-11,.45],[1,-8,-.1],[10,-16,.5]] as number[][]) {
        ctx.beginPath(); ctx.ellipse(x, y, 5, 2.4, angle, 0, Math.PI * 2); ctx.fill()
      }
    } else if (sceneId === 'butterfly-rest') {
      const wing = 2.4 + Math.abs(Math.sin(time / 145)) * 2.5
      ctx.fillStyle = '#d7a9bb'
      ctx.beginPath(); ctx.ellipse(-3, -15, wing, 4, -.45, 0, Math.PI * 2); ctx.ellipse(3, -15, wing, 4, .45, 0, Math.PI * 2); ctx.fill()
      ctx.strokeStyle = '#594f40'; ctx.lineWidth = .8; ctx.beginPath(); ctx.moveTo(0,-14); ctx.lineTo(0,-18); ctx.stroke()
    } else {
      ctx.strokeStyle = '#66864d'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(0, 3); ctx.quadraticCurveTo(-2, -8, drift, -17); ctx.stroke()
      ctx.fillStyle = '#7c9c59'; ctx.beginPath(); ctx.ellipse(-4,-6,4.2,2,-.5,0,Math.PI*2); ctx.ellipse(4,-10,4.2,2,.5,0,Math.PI*2); ctx.fill()
      for (let i=0;i<7;i+=1) {
        const a=i/7*Math.PI*2
        ctx.fillStyle = sceneId === 'seed-travel' ? '#f1eee0' : '#e9c9a6'
        ctx.beginPath(); ctx.ellipse(Math.cos(a)*3,-18+Math.sin(a)*3,2.3,3.3,a,0,Math.PI*2); ctx.fill()
      }
      ctx.fillStyle='#e6be75';ctx.beginPath();ctx.arc(0,-18,2,0,Math.PI*2);ctx.fill()
      if(sceneId==='seed-travel'){
        ctx.fillStyle='rgba(244,237,208,.9)'
        for(let i=0;i<4;i++){const x=10+((time/42+i*9)%24);const y=-16-(i%2)*4+Math.sin(time/330+i)*2;ctx.beginPath();ctx.ellipse(x,y,2.5,1.2,.7,0,Math.PI*2);ctx.fill()}
      }
    }
  } else if (leafScenes.includes(sceneId)) {
    if (sceneId === 'berry-scent') {
      ctx.fillStyle = '#61864e'
      ctx.beginPath(); ctx.ellipse(-2,-3,12,7,-.1,0,Math.PI*2); ctx.fill()
      for (let i=0;i<6;i++){ctx.fillStyle=i%2?'#a64d62':'#6f577c';ctx.beginPath();ctx.arc(-8+(i%3)*7,-5+Math.floor(i/3)*4,2,0,Math.PI*2);ctx.fill()}
    } else {
      for (let i=0;i<5;i++) {
        const x=-12+i*6+Math.sin(time/900+i)*1.5
        const y=-2-Math.abs(Math.sin(time/720+i))*7
        ctx.save();ctx.translate(x,y);ctx.rotate(time/1300+i)
        ctx.fillStyle=i%2?'#bc9567':'#d0a56f'
        ctx.beginPath();ctx.ellipse(0,0,4.5,2.5,.2,0,Math.PI*2);ctx.fill();ctx.restore()
      }
      if(sceneId==='squirrel-acorn'||sceneId==='acorn-crunch'){
        ctx.fillStyle='#8c603f';ctx.beginPath();ctx.ellipse(0,-4,3,4,.1,0,Math.PI*2);ctx.fill()
        ctx.fillStyle='#b38b59';ctx.beginPath();ctx.arc(0,-7,3,Math.PI,Math.PI*2);ctx.fill()
      }
    }
  } else if (sceneId === 'mushroom-ring') {
    for(let i=0;i<5;i++){
      const a=i/5*Math.PI*2, x=Math.cos(a)*11, y=Math.sin(a)*3
      ctx.fillStyle='#ead7ba';ctx.fillRect(x-1.2,y-6,2.4,7)
      ctx.fillStyle=i%2?'#bd7862':'#d18b70'
      ctx.beginPath();ctx.ellipse(x,y-6,4,2.4,0,Math.PI,Math.PI*2);ctx.fill()
      ctx.fillStyle='rgba(250,239,214,.8)';ctx.beginPath();ctx.arc(x-1,y-7, .7,0,Math.PI*2);ctx.fill()
    }
  } else if (sceneId === 'silver-web') {
    ctx.strokeStyle='rgba(233,237,224,.72)';ctx.lineWidth=.8
    for(let ray=0;ray<8;ray++){const a=ray/8*Math.PI*2;ctx.beginPath();ctx.moveTo(0,-12);ctx.lineTo(Math.cos(a)*15,-12+Math.sin(a)*12);ctx.stroke()}
    for(let ring=1;ring<4;ring++){ctx.beginPath();ctx.ellipse(0,-12,ring*3.7,ring*2.8,.1,0,Math.PI*2);ctx.stroke()}
    ctx.fillStyle='rgba(250,242,213,.9)';ctx.beginPath();ctx.arc(4,-14,1.4,0,Math.PI*2);ctx.fill()
  } else if (sceneId === 'leaf-shade') {
    ctx.fillStyle='rgba(44,65,43,.18)'
    ctx.beginPath();ctx.ellipse(-2,-7,18,6,-.12,0,Math.PI*2);ctx.fill()
    ctx.strokeStyle='#74593e';ctx.lineWidth=2.5;ctx.beginPath();ctx.moveTo(-14,2);ctx.quadraticCurveTo(0,-9,13,-19);ctx.stroke()
    for(let i=0;i<7;i++){
      const x=-9+i*3.2, y=-4-i*2.2
      ctx.fillStyle=i%2?'#81a56c':'#9bb77a'
      ctx.beginPath();ctx.ellipse(x,y,5,2.4,(i-3)*.14,0,Math.PI*2);ctx.fill()
    }
    ctx.strokeStyle='rgba(241,219,159,.52)';ctx.lineWidth=1
    for(let i=0;i<3;i++){const x=-8+i*8;ctx.beginPath();ctx.moveTo(x,-22);ctx.lineTo(x+3,-7);ctx.stroke()}
  } else if (sceneId === 'cicada-song') {
    ctx.strokeStyle='#72563b';ctx.lineWidth=4;ctx.beginPath();ctx.moveTo(-2,4);ctx.quadraticCurveTo(0,-8,4,-18);ctx.stroke()
    ctx.fillStyle='#78935d';ctx.beginPath();ctx.ellipse(2,-13,3.8,2.4,-.4,0,Math.PI*2);ctx.fill()
    ctx.strokeStyle='rgba(233,223,185,.8)';ctx.lineWidth=1
    for(let i=0;i<3;i++){const r=8+i*5;ctx.beginPath();ctx.arc(3,-13,r,-.7,.7);ctx.stroke()}
  } else if (glowScenes.includes(sceneId)) {
    for(let i=0;i<5;i++){
      const a=i/5*Math.PI*2+time/1800
      const radius=8+(i%2)*5
      const x=Math.cos(a)*radius, y=-8+Math.sin(a)*radius*.42
      ctx.save();ctx.globalAlpha=pulse;ctx.shadowColor=sceneId==='frost-flowers'?'#e7f1f1':'#f5e7a2';ctx.shadowBlur=sceneId==='hearth-stars'?5:9
      ctx.fillStyle=sceneId==='frost-flowers'?'rgba(233,245,248,.95)':'rgba(247,226,151,.95)'
      ctx.beginPath();ctx.arc(x,y,sceneId==='quiet-snow'?1.3:1.6,0,Math.PI*2);ctx.fill();ctx.restore()
    }
    if(sceneId==='summer-rain'||sceneId==='quiet-snow'){
      for(let i=0;i<6;i++){
        const x=-15+i*6+Math.sin(time/900+i)*2
        const y=-23+((time/45+i*7)%24)
        ctx.strokeStyle=sceneId==='quiet-snow'?'rgba(245,249,245,.85)':'rgba(192,220,228,.72)'
        ctx.lineWidth=1;ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x-1,y+3);ctx.stroke()
      }
    }
  } else {
    // The remaining scenes get a subtle, seed-like sparkle so every day is visible.
    ctx.globalAlpha=pulse;ctx.fillStyle='rgba(246,224,159,.9)'
    for(let i=0;i<4;i++){const a=i/4*Math.PI*2;ctx.beginPath();ctx.arc(Math.cos(a)*8,-10+Math.sin(a)*5,1.4,0,Math.PI*2);ctx.fill()}
  }

  // A quiet warm glint makes the day's scene findable without a large quest marker.
  ctx.globalAlpha = .8
  ctx.fillStyle = 'rgba(242,218,155,.9)'
  ctx.font = 'bold 11px sans-serif'
  ctx.textAlign = 'center'
  ctx.shadowColor = 'rgba(246,224,165,.62)'
  ctx.shadowBlur = 5
  ctx.fillText('✦', 0, -31 + Math.sin(time / 520) * 1.5)
  ctx.restore()
}

function drawNatureMarker(ctx: CanvasRenderingContext2D, marker: NatureMarker, _art: Partial<Record<WorldArtName, HTMLImageElement>>, time: number, season: GameState['season'], nearbyCompanion?: Point, movementVector: Point = { x: 1, y: 0 }) {
  const basePoint = iso(marker.x, marker.y)
  const species = marker.species
  const plantSpecies: NatureSpecies[] = ['wildflower', 'herb', 'sunflower', 'dandelion', 'forsythia', 'rose', 'venusFlytrap', 'sundew', 'cactus', 'lotus']
  const birdSpecies: NatureSpecies[] = ['bird', 'sparrow', 'magpie', 'kingfisher', 'heron', 'egret', 'crane', 'owl', 'woodpecker', 'pheasant', 'swallow', 'blackSwan', 'crimsonPheasant', 'snowyOwl']
  const fishSpecies: NatureSpecies[] = ['fish', 'trout', 'carp', 'catfish', 'eel', 'minnow', 'loach', 'salmon', 'goldenCarp', 'rainbowTrout', 'whale']
  const butterflySpecies: NatureSpecies[] = ['butterfly', 'swallowtail', 'monarch', 'blueMorpho', 'redAdmiral', 'peacockButterfly', 'whiteButterfly', 'moonMoth', 'pearlButterfly']
  const insectSpecies: NatureSpecies[] = ['grasshopper', 'ladybug', 'stagBeetle', 'honeybee', 'rhinocerosBeetle', 'dragonfly', 'prayingMantis', 'cicada', 'tigerBeetle', 'cricket', 'jewelBeetle', 'giantDragonfly']
  const mammalSpecies: NatureSpecies[] = ['whiteStag', 'riverOtter', 'silverFox', 'mountainCat']
  ctx.save()
  ctx.globalAlpha = season === '겨울' && plantSpecies.includes(species) ? .72 : 1
  const isFlyingButterfly = butterflySpecies.includes(species)
  const isFlyingBird = birdSpecies.includes(species)
  const companionDistance = nearbyCompanion ? Math.hypot(marker.x - nearbyCompanion.x, marker.y - nearbyCompanion.y) : Infinity
  const startledBird = isFlyingBird && companionDistance < 3.8
  const flutteringButterfly = isFlyingButterfly && companionDistance < 5.2
  const alertMammal = mammalSpecies.includes(species) && companionDistance < (marker.bonded ? 8 : 5.5)
  // Butterflies ease into a loose orbit around a visitor instead of snapping to a new point.
  const orbitProximity = flutteringButterfly ? Math.max(0, Math.min(1, (5.2 - companionDistance) / 2.8)) : 0
  const orbitBlend = orbitProximity * orbitProximity * (3 - 2 * orbitProximity)
  const orbitAngle = time / 1750 + marker.x * .73 + marker.y * .41
  const orbitTarget = nearbyCompanion
    ? iso(nearbyCompanion.x + Math.cos(orbitAngle) * (marker.bonded ? 1.55 : 2.25), nearbyCompanion.y + Math.sin(orbitAngle) * (marker.bonded ? .9 : 1.25))
    : basePoint
  const bondedApproachRaw = marker.bonded && nearbyCompanion && (birdSpecies.includes(species) || mammalSpecies.includes(species))
    ? Math.max(0, Math.min(1, (8 - companionDistance) / 4.2))
    : 0
  const bondedApproach = bondedApproachRaw * bondedApproachRaw * (3 - 2 * bondedApproachRaw)
  const bondedSide = species.length % 2 === 0 ? 1 : -1
  const bondedTarget = nearbyCompanion
    ? birdSpecies.includes(species)
      ? iso(nearbyCompanion.x + bondedSide * 1.1, nearbyCompanion.y + .55)
      : iso(nearbyCompanion.x + bondedSide * 2.05, nearbyCompanion.y + .9)
    : basePoint
  const orbitPoint = {
    x: basePoint.x + (orbitTarget.x - basePoint.x) * orbitBlend,
    y: basePoint.y + (orbitTarget.y - basePoint.y) * orbitBlend,
  }
  const p = {
    x: orbitPoint.x + (bondedTarget.x - orbitPoint.x) * bondedApproach,
    y: orbitPoint.y + (bondedTarget.y - orbitPoint.y) * bondedApproach,
  }
  const bondedPerch = marker.bonded && birdSpecies.includes(species) && bondedApproach > .72
  // Nearby birds share one gentle take-off pulse, so a small group responds together.
  const flockPulse = startledBird && nearbyCompanion
    ? Math.max(0, Math.sin(time / 430 + nearbyCompanion.x * .6 + nearbyCompanion.y * .4))
    : 0
  const awayX = nearbyCompanion ? (marker.x - nearbyCompanion.x) / Math.max(.001, companionDistance) : 0
  const birdDriftX = isFlyingBird && !bondedPerch ? awayX * flockPulse * 4.2 : 0
  const birdLift = isFlyingBird && !bondedPerch ? flockPulse * 8.5 : 0
  const flightBob = isFlyingButterfly
    ? Math.sin(time / (flutteringButterfly ? 72 : 170) + marker.x * .9) * (flutteringButterfly ? 7.2 : 4.2)
    : isFlyingBird ? Math.sin(time / (bondedPerch ? 760 : startledBird ? 105 : 300) + marker.y) * (bondedPerch ? 1 : startledBird ? 5.4 : 2.4) : 0
  ctx.translate(p.x + birdDriftX, p.y - 6 - flightBob - birdLift)
  const perspective = worldPerspective(marker.y)
  const markerScale = isFlyingButterfly ? .78 : species === 'whale' ? 1.65 : 1
  ctx.scale(perspective * markerScale, perspective * markerScale)
  const sway = Math.sin(time / (isFlyingButterfly ? (flutteringButterfly ? 90 : 260) : 780) + marker.x * .8 + marker.y) * (isFlyingButterfly ? (flutteringButterfly ? .9 : .25) : .7)
  if (marker.bonded) {
    const bondGlow = ctx.createRadialGradient(0, -15, 2, 0, -15, 33)
    bondGlow.addColorStop(0, 'rgba(255,225,137,.42)')
    bondGlow.addColorStop(.55, 'rgba(255,215,120,.18)')
    bondGlow.addColorStop(1, 'rgba(255,215,120,0)')
    ctx.fillStyle = bondGlow; ctx.beginPath(); ctx.arc(0, -15, 33, 0, Math.PI * 2); ctx.fill()
    ctx.font = 'bold 10px sans-serif'; ctx.textAlign = 'center'; ctx.fillStyle = '#fff0b0'
    ctx.shadowColor = 'rgba(84,61,29,.45)'; ctx.shadowBlur = 4; ctx.fillText('♥', 0, -40); ctx.shadowBlur = 0
  }
  if (marker.rare) {
    const glow = ctx.createRadialGradient(0, -13, 1, 0, -13, 29)
    glow.addColorStop(0, 'rgba(255,231,157,.34)'); glow.addColorStop(.55, 'rgba(255,216,130,.16)'); glow.addColorStop(1, 'rgba(255,216,130,0)')
    ctx.fillStyle = glow; ctx.beginPath(); ctx.ellipse(0, -13, 29, 25, 0, 0, Math.PI * 2); ctx.fill()
    ctx.strokeStyle = 'rgba(255,231,169,.70)'; ctx.lineWidth = 1; ctx.setLineDash([2, 3]); ctx.beginPath(); ctx.ellipse(0, -12, 17, 14, 0, 0, Math.PI * 2); ctx.stroke(); ctx.setLineDash([])
  }
  ctx.fillStyle = 'rgba(22,32,22,.24)'
  ctx.beginPath(); ctx.ellipse(0, 5, plantSpecies.includes(species) ? 11 : 13, 4, 0, 0, Math.PI * 2); ctx.fill()

  if (birdSpecies.includes(species)) {
    ctx.save()
    ctx.translate(sway, (species === 'kingfisher' ? -4 : ['heron','egret','crane'].includes(species) ? -1 : -2) + Math.sin(time / 480 + marker.x) * 1.1)
    applyCreatureHeading(ctx, movementVector.x, movementVector.y)
    ctx.rotate(Math.sin(time / (startledBird ? 170 : 880) + marker.y) * (startledBird ? .035 : .012))
    ctx.shadowColor = 'rgba(26,35,26,.28)'; ctx.shadowBlur = marker.rare ? 8 : 4; ctx.shadowOffsetY = 2
    drawBirdRig(ctx, time + marker.x * 83, species, ['heron','egret','crane','blackSwan'].includes(species) ? 1.16 : 1, startledBird && !bondedPerch, bondedPerch)
    ctx.shadowBlur = 0; ctx.shadowOffsetY = 0
    ctx.restore()
  } else if (mammalSpecies.includes(species)) {
    ctx.save()
    applyCreatureHeading(ctx, movementVector.x, movementVector.y)
    const step = alertMammal ? 0 : Math.sin(time / (species === 'riverOtter' ? 430 : 680) + marker.x) * 1.8
    const alertTilt = alertMammal
      ? -.14 + Math.sin(time / 900 + marker.x) * .035
      : Math.sin(time / 1900 + marker.x) * .012
    if (species === 'whiteStag') {
      ctx.fillStyle = '#f0ead3'; ctx.beginPath(); ctx.ellipse(0,-11,11,6,-.12,0,Math.PI*2); ctx.fill()
      ctx.save(); ctx.translate(8,-17); ctx.rotate(alertTilt)
      ctx.fillStyle='#e0d9c3';ctx.beginPath();ctx.ellipse(0,0,5,4.4,-.1,0,Math.PI*2);ctx.moveTo(-1,-2);ctx.lineTo(-4,-12);ctx.lineTo(2,-4);ctx.moveTo(3,-2);ctx.lineTo(8,-11);ctx.lineTo(6,-1);ctx.closePath();ctx.fill()
      ctx.strokeStyle='#9d8868';ctx.lineWidth=1.4;ctx.beginPath();ctx.moveTo(0,-3);ctx.lineTo(-2,-12);ctx.lineTo(-5,-14);ctx.moveTo(-1,-8);ctx.lineTo(-6,-10);ctx.moveTo(3,-3);ctx.lineTo(8,-12);ctx.lineTo(11,-13);ctx.moveTo(6,-8);ctx.lineTo(11,-10);ctx.stroke()
      ctx.fillStyle='#433b33';ctx.beginPath();ctx.arc(2,-1,1,0,Math.PI*2);ctx.fill()
      ctx.restore()
      ctx.strokeStyle='#cabd9e';ctx.lineWidth=1.7;ctx.beginPath();ctx.moveTo(-5,-6);ctx.lineTo(-6+step,-1);ctx.moveTo(5,-6);ctx.lineTo(6-step,-1);ctx.stroke()
    } else if (species === 'riverOtter') {
      const fur=ctx.createLinearGradient(-12,-17,12,-3);fur.addColorStop(0,'#b68c5b');fur.addColorStop(1,'#604b37')
      ctx.fillStyle=fur;ctx.beginPath();ctx.ellipse(0,-10,13,5.5,-.16,0,Math.PI*2);ctx.moveTo(-10,-11);ctx.quadraticCurveTo(-19,-10,-20,-4);ctx.stroke();ctx.fill()
      ctx.save();ctx.translate(10,-14);ctx.rotate(alertTilt)
      ctx.fillStyle=fur;ctx.beginPath();ctx.arc(0,0,4.4,0,Math.PI*2);ctx.fill()
      ctx.fillStyle='#e6d5b6';ctx.beginPath();ctx.ellipse(1,3,3,2,0,0,Math.PI*2);ctx.fill()
      ctx.fillStyle='#332d27';ctx.beginPath();ctx.arc(2,-1,1,0,Math.PI*2);ctx.fill()
      ctx.restore()
      ctx.strokeStyle='#806043';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(-5,-6);ctx.lineTo(-7+step,-1);ctx.moveTo(5,-6);ctx.lineTo(7-step,-1);ctx.stroke()
    } else {
      const fox=species==='silverFox'
      const coat=ctx.createLinearGradient(-12,-20,13,-2);coat.addColorStop(0,fox?'#e0ddd4':'#a9a39a');coat.addColorStop(.55,fox?'#9c9992':'#686d69');coat.addColorStop(1,fox?'#6b625c':'#393d3b')
      ctx.fillStyle=coat;ctx.beginPath();ctx.ellipse(-1,-10,10,6,-.12,0,Math.PI*2);ctx.fill()
      ctx.save();ctx.translate(8,-15);ctx.rotate(alertTilt)
      ctx.fillStyle=coat;ctx.beginPath();ctx.ellipse(0,0,5,5,0,0,Math.PI*2);ctx.fill()
      ctx.fillStyle=fox?'#d2b7a2':'#8e9692';ctx.beginPath();ctx.moveTo(-3,-3);ctx.lineTo(-5,-12);ctx.lineTo(1,-5);ctx.closePath();ctx.fill();ctx.beginPath();ctx.moveTo(2,-3);ctx.lineTo(7,-11);ctx.lineTo(6,-1);ctx.closePath();ctx.fill()
      ctx.fillStyle='#e9e2d4';ctx.beginPath();ctx.ellipse(2,3,3.3,2.1,0,0,Math.PI*2);ctx.fill();ctx.fillStyle='#262523';ctx.beginPath();ctx.arc(2,-1,1,0,Math.PI*2);ctx.fill()
      ctx.restore()
      ctx.strokeStyle=fox?'#776052':'#5b5d58';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(-5,-6);ctx.lineTo(-7+step,-1);ctx.moveTo(3,-6);ctx.lineTo(5-step,-1);ctx.stroke()
      ctx.fillStyle=fox?'#ece0cf':'#c3c8c1';ctx.beginPath();ctx.ellipse(-11,-10,5,2.5,-.3,0,Math.PI*2);ctx.fill()
    }
    ctx.restore()
  } else if (species === 'goldenTurtle' || species === 'giantSalamander') {
    ctx.save()
    applyCreatureHeading(ctx, movementVector.x, movementVector.y)
    if (species === 'goldenTurtle') {
      const shell=ctx.createRadialGradient(-3,-19,1,0,-12,14);shell.addColorStop(0,'#f8df8b');shell.addColorStop(.6,'#c39a43');shell.addColorStop(1,'#685032')
      ctx.fillStyle='#75945b';ctx.beginPath();ctx.ellipse(0,-7,12,5,0,0,Math.PI*2);ctx.arc(10,-11,4,0,Math.PI*2);ctx.fill()
      ctx.fillStyle=shell;ctx.beginPath();ctx.ellipse(0,-14,11,7,0,Math.PI,Math.PI*2);ctx.fill();ctx.strokeStyle='#f5d88e';ctx.lineWidth=.8;ctx.beginPath();ctx.arc(0,-14,7,Math.PI,Math.PI*2);ctx.stroke()
      ctx.fillStyle='#272a22';ctx.beginPath();ctx.arc(11,-12,1,0,Math.PI*2);ctx.fill()
    } else {
      ctx.fillStyle='#8b9e71';ctx.beginPath();ctx.ellipse(0,-10,13,4.5,0,0,Math.PI*2);ctx.arc(11,-11,3.5,0,Math.PI*2);ctx.fill()
      ctx.strokeStyle='#b3bd8d';ctx.lineWidth=1.2;ctx.beginPath();ctx.moveTo(-9,-10);ctx.lineTo(-14,-7);ctx.moveTo(-4,-7);ctx.lineTo(-7,-3);ctx.moveTo(4,-7);ctx.lineTo(7,-3);ctx.moveTo(9,-10);ctx.lineTo(14,-7);ctx.stroke()
      for(let dot=0;dot<5;dot++){ctx.fillStyle='#d0d6a0';ctx.beginPath();ctx.arc(-8+dot*4,-11+(dot%2),.9,0,Math.PI*2);ctx.fill()}
    }
    ctx.restore()
  } else if (species === 'oasis') {
    ctx.fillStyle='rgba(38,133,139,.78)';ctx.beginPath();ctx.ellipse(0,0,19,7,-.08,0,Math.PI*2);ctx.fill()
    ctx.strokeStyle='rgba(199,229,207,.72)';ctx.lineWidth=1;ctx.beginPath();ctx.ellipse(0,-1,13,3.8,-.08,0,Math.PI*2);ctx.stroke()
    ctx.fillStyle='#7f9a58';ctx.beginPath();ctx.ellipse(-11,-4,5,2.2,-.4,0,Math.PI*2);ctx.ellipse(9,2,4,2,.3,0,Math.PI*2);ctx.fill()
    for(const [x,y] of [[-13,-6],[12,-5]] as number[][]){ctx.strokeStyle='#70563b';ctx.lineWidth=2.4;ctx.beginPath();ctx.moveTo(x,y+4);ctx.lineTo(x+1,y-13);ctx.stroke();ctx.strokeStyle='#668d4e';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(x+1,y-8);ctx.quadraticCurveTo(x-9,y-15,x-8,y-20);ctx.moveTo(x+1,y-8);ctx.quadraticCurveTo(x+8,y-17,x+11,y-19);ctx.stroke()}
  } else if (fishSpecies.includes(species) || species === 'frog' || species === 'scorpion' || species === 'desertFox') {
    ctx.save()
    applyCreatureHeading(ctx, movementVector.x, movementVector.y)
    const walk=Math.sin(time/(species==='desertFox'?560:780)+marker.x)*1.3
    if(fishSpecies.includes(species)){
      if (species === 'whale') {
        // A large breaching whale is unmistakable at the open coast.
        const rise = Math.max(0, Math.sin(time / 1450 + marker.x * .13)) * 7
        const body = ctx.createLinearGradient(-42, -34, 36, -5)
        body.addColorStop(0, '#8bb5bd'); body.addColorStop(.42, '#416f80'); body.addColorStop(1, '#244957')
        ctx.fillStyle = 'rgba(18,64,77,.24)'; ctx.beginPath(); ctx.ellipse(0, 4, 45, 7, 0, 0, Math.PI * 2); ctx.fill()
        ctx.fillStyle = body; ctx.beginPath(); ctx.ellipse(1 + walk * 2, -19 - rise, 39, 15, -.04, 0, Math.PI * 2); ctx.fill()
        ctx.fillStyle = '#d9e3d9'; ctx.beginPath(); ctx.ellipse(6 + walk * 2, -10 - rise, 25, 5.5, .04, 0, Math.PI * 2); ctx.fill()
        ctx.fillStyle = '#355f70'; ctx.beginPath(); ctx.moveTo(-32, -20 - rise); ctx.quadraticCurveTo(-47, -34 - rise, -50, -28 - rise); ctx.quadraticCurveTo(-46, -18 - rise, -35, -14 - rise); ctx.closePath(); ctx.fill()
        ctx.beginPath(); ctx.moveTo(-34, -20 - rise); ctx.quadraticCurveTo(-52, -14 - rise, -54, -6 - rise); ctx.quadraticCurveTo(-41, -8 - rise, -31, -15 - rise); ctx.closePath(); ctx.fill()
        ctx.fillStyle = '#2f5969'; ctx.beginPath(); ctx.moveTo(-2, -31 - rise); ctx.quadraticCurveTo(5, -45 - rise, 14, -30 - rise); ctx.closePath(); ctx.fill()
        ctx.fillStyle = '#172f39'; ctx.beginPath(); ctx.arc(29 + walk * 2, -22 - rise, 1.7, 0, Math.PI * 2); ctx.fill()
        ctx.strokeStyle = 'rgba(238,250,246,.92)'; ctx.lineWidth = 2.2; ctx.lineCap = 'round'
        ctx.beginPath(); ctx.moveTo(15, -32 - rise); ctx.quadraticCurveTo(18, -42 - rise, 14, -50 - rise); ctx.quadraticCurveTo(23, -45 - rise, 23, -36 - rise); ctx.stroke()
        ctx.fillStyle = 'rgba(223,247,242,.72)'; ctx.beginPath(); ctx.ellipse(-34, -2, 15, 4, -.18, 0, Math.PI * 2); ctx.ellipse(40, -3, 14, 3.5, .12, 0, Math.PI * 2); ctx.fill()
      } else {
        const fishPalette: Record<string,[string,string,string]> = {
          fish:['#b9e2d7','#4e9fa8','#286d7b'], trout:['#d9c8a4','#688b78','#3d5e57'], carp:['#f3d29a','#c17d52','#784f48'],
          catfish:['#b5b6a9','#77877d','#485c5a'], eel:['#c7c7a0','#6e816b','#394d47'], minnow:['#d6e1cf','#91b3a3','#557b79'],
          loach:['#d4bc8e','#9a805d','#685743'], salmon:['#eec7ae','#df8b75','#8b5c60'], goldenCarp:['#fff0aa','#e7a83d','#a45b29'], rainbowTrout:['#d8e5d8','#7ba7a3','#426f80'],
        }
        const [light,mid,dark]=fishPalette[species]??fishPalette.fish
        const swim=walk*(species==='eel'?1.5:.55)
        const long=species==='eel'||species==='loach'?12:species==='minnow'?6:9
        ctx.fillStyle='rgba(20,71,79,.18)';ctx.beginPath();ctx.ellipse(0,2,long+2,3,0,0,Math.PI*2);ctx.fill()
        const body=ctx.createLinearGradient(-long,-17,long,-7);body.addColorStop(0,light);body.addColorStop(.56,mid);body.addColorStop(1,dark)
        ctx.fillStyle=body;ctx.beginPath()
        if(species==='eel'||species==='loach'){ctx.moveTo(-long,-12);ctx.quadraticCurveTo(-4,-20+swim,4,-12);ctx.quadraticCurveTo(long,-5,long+2,-12);ctx.quadraticCurveTo(5,-17,-long,-12);ctx.closePath()}
        else ctx.ellipse(swim*.45,-12,long,4.2,0,0,Math.PI*2)
        ctx.fill()
        ctx.fillStyle=mid;ctx.beginPath();ctx.moveTo(-long+2-swim*.3,-12);ctx.lineTo(-long-5-swim*.3,-18);ctx.lineTo(-long-5-swim*.3,-6);ctx.closePath();ctx.fill()
        ctx.beginPath();ctx.moveTo(-2,-15);ctx.lineTo(1,-20);ctx.lineTo(4,-15);ctx.closePath();ctx.fill()
        ctx.fillStyle=light;ctx.beginPath();ctx.arc(long*.58+swim*.45,-13,1.5,0,Math.PI*2);ctx.fill();ctx.fillStyle='#263d3c';ctx.beginPath();ctx.arc(long*.58+swim*.45,-13,.7,0,Math.PI*2);ctx.fill()
        if(['carp','goldenCarp','rainbowTrout','trout','salmon'].includes(species)){ctx.fillStyle=species==='rainbowTrout'?'#e88c83':species==='goldenCarp'?'#f8e19b':'rgba(255,228,185,.8)';for(let scale=0;scale<5;scale++){ctx.beginPath();ctx.arc(-4+scale*2.2,-13+(scale%2),.65,0,Math.PI*2);ctx.fill()}}
        if(species==='catfish'){ctx.strokeStyle='#8c9885';ctx.lineWidth=.8;ctx.beginPath();ctx.moveTo(long*.6,-11);ctx.quadraticCurveTo(long+5,-8,long+6,-4);ctx.moveTo(long*.6,-13);ctx.quadraticCurveTo(long+5,-15,long+7,-17);ctx.stroke()}
        if(species==='goldenCarp'){ctx.shadowColor='#ffd36a';ctx.shadowBlur=8;ctx.strokeStyle='rgba(255,231,156,.8)';ctx.lineWidth=1;ctx.beginPath();ctx.ellipse(0,-12,long+1,5,0,0,Math.PI*2);ctx.stroke();ctx.shadowBlur=0}
      }
    } else if(species==='frog'){
      const hop=Math.max(0,Math.sin(time/1500+marker.x))*2.4
      ctx.fillStyle='#4f8d58';ctx.beginPath();ctx.ellipse(0,-10-hop,8,5.6,0,0,Math.PI*2);ctx.fill();ctx.beginPath();ctx.arc(-5,-15-hop,3,0,Math.PI*2);ctx.arc(5,-15-hop,3,0,Math.PI*2);ctx.fill()
      ctx.fillStyle='#fff2cf';ctx.beginPath();ctx.arc(-5,-16-hop,1.6,0,Math.PI*2);ctx.arc(5,-16-hop,1.6,0,Math.PI*2);ctx.fill();ctx.fillStyle='#26352b';ctx.beginPath();ctx.arc(-5,-16-hop,.7,0,Math.PI*2);ctx.arc(5,-16-hop,.7,0,Math.PI*2);ctx.fill()
      ctx.strokeStyle='#527b49';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(-5,-7);ctx.lineTo(-10+walk,-3);ctx.moveTo(5,-7);ctx.lineTo(10-walk,-3);ctx.stroke()
    } else if(species==='scorpion'){
      ctx.strokeStyle='#65432e';ctx.lineWidth=2;ctx.lineCap='round';ctx.beginPath();ctx.moveTo(5,-13);ctx.quadraticCurveTo(13,-19,11,-25);ctx.quadraticCurveTo(10,-30,15,-31);ctx.stroke()
      ctx.fillStyle='#9b633e';ctx.beginPath();ctx.ellipse(0,-12,7,4.3,0,0,Math.PI*2);ctx.fill();ctx.strokeStyle='#8d5837';ctx.lineWidth=1.5
      for(let leg=-1;leg<=1;leg++){ctx.beginPath();ctx.moveTo(-3,-10+leg);ctx.lineTo(-8,-5+leg*3+walk);ctx.moveTo(3,-10+leg);ctx.lineTo(8,-5+leg*3-walk);ctx.stroke()}
      ctx.beginPath();ctx.moveTo(-5,-14);ctx.lineTo(-11,-19);ctx.lineTo(-14,-17);ctx.moveTo(5,-14);ctx.lineTo(11,-19);ctx.lineTo(14,-17);ctx.stroke()
      ctx.fillStyle='#e9c17b';ctx.beginPath();ctx.arc(14,-17,1.5,0,Math.PI*2);ctx.arc(-14,-17,1.5,0,Math.PI*2);ctx.fill()
    } else {
      ctx.fillStyle='#cf9a66';ctx.beginPath();ctx.ellipse(-1,-10,10,6,-.12,0,Math.PI*2);ctx.fill();ctx.fillStyle='#e1b780';ctx.beginPath();ctx.arc(8,-15,5.3,0,Math.PI*2);ctx.fill()
      ctx.fillStyle='#d6a26a';ctx.beginPath();ctx.moveTo(5,-19);ctx.lineTo(3,-27);ctx.lineTo(10,-21);ctx.closePath();ctx.fill();ctx.beginPath();ctx.moveTo(11,-19);ctx.lineTo(15,-26);ctx.lineTo(15,-17);ctx.closePath();ctx.fill()
      ctx.fillStyle='#2d2924';ctx.beginPath();ctx.arc(10,-16,1,0,Math.PI*2);ctx.fill();ctx.strokeStyle='#80563b';ctx.lineWidth=1.6;ctx.beginPath();ctx.moveTo(-5,-6);ctx.lineTo(-7+walk,-1);ctx.moveTo(3,-6);ctx.lineTo(5-walk,-1);ctx.stroke()
      ctx.fillStyle='#e8d3b3';ctx.beginPath();ctx.ellipse(-11,-10,4,2,-.2,0,Math.PI*2);ctx.fill()
    }
    ctx.restore()
  } else if (species === 'duck') {
    ctx.save()
    applyCreatureHeading(ctx, movementVector.x, movementVector.y)
    const body = ctx.createRadialGradient(-5, -16, 1, 0, -10, 19)
    body.addColorStop(0, '#f0e3bb'); body.addColorStop(.62, '#c5b17f'); body.addColorStop(1, '#806c4c')
    ctx.fillStyle = body; ctx.beginPath(); ctx.ellipse(0, -10, 13, 8, -.1, 0, Math.PI * 2); ctx.fill()
    ctx.fillStyle = '#9b6a35'; ctx.beginPath(); ctx.arc(8, -21, 6, 0, Math.PI * 2); ctx.fill()
    ctx.fillStyle = '#e2b95d'; ctx.beginPath(); ctx.moveTo(12, -21); ctx.lineTo(19, -19); ctx.lineTo(12, -17); ctx.closePath(); ctx.fill()
    ctx.fillStyle = '#231f1a'; ctx.beginPath(); ctx.arc(10, -22, 1, 0, Math.PI * 2); ctx.fill()
    ctx.fillStyle = 'rgba(255,255,255,.65)'; ctx.beginPath(); ctx.ellipse(-5, -14, 5, 2.1, -.3, 0, Math.PI * 2); ctx.fill()
    ctx.strokeStyle = '#986c39'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(-3, -3); ctx.lineTo(-4, 2); ctx.moveTo(5, -3); ctx.lineTo(6, 2); ctx.stroke()
    ctx.restore()
  } else if (butterflySpecies.includes(species)) {
    ctx.save()
    applyCreatureHeading(ctx, movementVector.x, movementVector.y)
    const palettes: Record<string,[string,string,string]> = {
      butterfly:['#f6d98d','#e98f85','#9c5368'], swallowtail:['#ffdf83','#d9a647','#433c36'], monarch:['#f9a34f','#df683b','#312c2b'],
      blueMorpho:['#a4e1ef','#368fc2','#284f80'], redAdmiral:['#f0b5a0','#cb5360','#493d4d'], peacockButterfly:['#dfb4d7','#986a9c','#443a52'],
      whiteButterfly:['#fff4d8','#d7d9ca','#899e91'], moonMoth:['#d8e9a9','#a3bf83','#688a73'], pearlButterfly:['#fff7e0','#e5c9a7','#b38f7b'],
    }
    const [upper,lower,edge]=palettes[species]??palettes.butterfly
    const flap=.5+Math.abs(Math.sin(time/58+marker.x))*.5
    for(const side of [-1,1]){
      const wing=ctx.createLinearGradient(0,-25,side*12,-5);wing.addColorStop(0,upper);wing.addColorStop(1,lower)
      ctx.fillStyle=wing;ctx.strokeStyle=edge;ctx.lineWidth=.85
      ctx.beginPath();ctx.ellipse(side*6,-17,6.5*flap,9,side*.23,0,Math.PI*2);ctx.fill();ctx.stroke()
      ctx.beginPath();ctx.ellipse(side*6,-7,4.8,5.5,side*.5,0,Math.PI*2);ctx.fill();ctx.stroke()
      if(['monarch','swallowtail','peacockButterfly'].includes(species)){ctx.fillStyle='#fff0d4';ctx.beginPath();ctx.arc(side*8,-18,1.1,0,Math.PI*2);ctx.arc(side*5,-8,.8,0,Math.PI*2);ctx.fill()}
      if(species==='moonMoth'){ctx.fillStyle='#e9dcae';ctx.beginPath();ctx.arc(side*8,-15,1.8,0,Math.PI*2);ctx.fill()}
    }
    ctx.strokeStyle='#51463a';ctx.lineWidth=1.5;ctx.beginPath();ctx.moveTo(0,-12);ctx.lineTo(0,-1);ctx.moveTo(0,-12);ctx.quadraticCurveTo(-4,-20,-6,-21);ctx.moveTo(0,-12);ctx.quadraticCurveTo(4,-20,6,-21);ctx.stroke()
    ctx.restore()
  } else if (insectSpecies.includes(species)) {
    const wing = 3.2 + Math.abs(Math.sin(time / 140 + marker.x)) * 1.1
    const shellColor = species === 'ladybug' ? '#d85d4c' : species === 'honeybee' ? '#e4ba55' : species === 'grasshopper' || species === 'cricket' ? '#85a85c' : species === 'stagBeetle' ? '#70513d' : species === 'rhinocerosBeetle' ? '#675448' : species === 'jewelBeetle' ? '#2b9a88' : species === 'tigerBeetle' ? '#4d7658' : species === 'cicada' ? '#8f9a6e' : species === 'prayingMantis' ? '#71944d' : '#d2a5b5'
    ctx.save()
    ctx.globalAlpha = .82
    ctx.fillStyle = 'rgba(247,244,218,.92)'
    ctx.beginPath(); ctx.ellipse(-4, -12, wing + 1, 3, -.48, 0, Math.PI * 2); ctx.ellipse(4, -12, wing + 1, 3, .48, 0, Math.PI * 2); ctx.fill()
    ctx.restore()
    const shell = ctx.createRadialGradient(-3, -17, 1, 0, -12, 12)
    shell.addColorStop(0, species === 'ladybug' ? '#ffb5a0' : '#e7d49b')
    shell.addColorStop(.46, shellColor)
    shell.addColorStop(1, '#473e32')
    ctx.fillStyle = shell
    ctx.beginPath(); ctx.ellipse(0, -12, species === 'grasshopper' ? 8 : 7, 5.2, species === 'grasshopper' ? -.24 : .08, 0, Math.PI * 2); ctx.fill()
    if (species === 'dragonfly' || species === 'giantDragonfly') {
      ctx.fillStyle='rgba(190,226,232,.72)';ctx.strokeStyle='rgba(235,248,245,.76)';ctx.lineWidth=.7
      const wingLength=species==='giantDragonfly'?12:9
      ctx.beginPath();ctx.ellipse(-5,-16,wingLength,2.2,-.35,0,Math.PI*2);ctx.ellipse(5,-16,wingLength,2.2,.35,0,Math.PI*2);ctx.fill();ctx.stroke()
      ctx.strokeStyle=species==='giantDragonfly'?'#bd6a4d':'#538c87';ctx.lineWidth=2.6;ctx.beginPath();ctx.moveTo(-1,-18);ctx.lineTo(3,-7);ctx.stroke()
      ctx.fillStyle='#2a403d';ctx.beginPath();ctx.arc(-1,-18,2,0,Math.PI*2);ctx.arc(3,-18,2,0,Math.PI*2);ctx.fill()
    } else if (species === 'prayingMantis') {
      ctx.strokeStyle='#678a49';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(-3,-12);ctx.lineTo(-8,-3);ctx.moveTo(3,-12);ctx.lineTo(8,-3);ctx.moveTo(-2,-15);ctx.lineTo(-7,-21);ctx.lineTo(-1,-19);ctx.moveTo(2,-15);ctx.lineTo(8,-21);ctx.lineTo(2,-19);ctx.stroke()
      ctx.fillStyle='#9db66a';ctx.beginPath();ctx.ellipse(0,-13,4,7,-.3,0,Math.PI*2);ctx.fill()
    } else if (species === 'cicada') {
      ctx.fillStyle='rgba(206,224,194,.75)';ctx.beginPath();ctx.ellipse(-5,-14,9,3,-.5,0,Math.PI*2);ctx.ellipse(5,-14,9,3,.5,0,Math.PI*2);ctx.fill()
      ctx.fillStyle='#89966d';ctx.beginPath();ctx.ellipse(0,-12,6,5,0,0,Math.PI*2);ctx.fill()
    } else if (species === 'ladybug') {
      ctx.fillStyle = '#3b3029'
      for (const [x, y] of [[-3,-14],[2,-14],[-1,-10]] as number[][]) { ctx.beginPath(); ctx.arc(x, y, 1, 0, Math.PI * 2); ctx.fill() }
      ctx.strokeStyle = '#4d342c'; ctx.lineWidth = .8; ctx.beginPath(); ctx.moveTo(0,-17); ctx.lineTo(0,-7); ctx.stroke()
    } else if (species === 'honeybee') {
      ctx.strokeStyle = '#51402e'; ctx.lineWidth = 2
      for (const x of [-2, 3]) { ctx.beginPath(); ctx.moveTo(x, -16); ctx.lineTo(x + 1, -8); ctx.stroke() }
      ctx.fillStyle = '#332b26'; ctx.beginPath(); ctx.arc(6, -13, 2.2, 0, Math.PI * 2); ctx.fill()
    } else if (species === 'stagBeetle' || species === 'rhinocerosBeetle') {
      ctx.strokeStyle = '#4f3a2c'; ctx.lineWidth = 1.5; ctx.lineCap = 'round'
      ctx.beginPath()
      ctx.moveTo(1,-16); ctx.quadraticCurveTo(2,-23,5,-23); ctx.moveTo(1,-16); ctx.quadraticCurveTo(5,-21,7,-20)
      ctx.stroke()
    } else if (species === 'grasshopper') {
      ctx.strokeStyle = '#577747'; ctx.lineWidth = 1.7
      ctx.beginPath(); ctx.moveTo(-2,-9); ctx.lineTo(-8,-3); ctx.lineTo(-11,1); ctx.moveTo(2,-9); ctx.lineTo(7,-2); ctx.lineTo(11,1); ctx.stroke()
    }
    ctx.fillStyle = '#28251f'; ctx.beginPath(); ctx.arc(6, -14, .8, 0, Math.PI * 2); ctx.fill()
    ctx.strokeStyle = '#64503c'; ctx.lineWidth = .8; ctx.beginPath(); ctx.moveTo(-2,-16); ctx.quadraticCurveTo(-5,-22,-7,-21); ctx.moveTo(2,-16); ctx.quadraticCurveTo(5,-22,7,-21); ctx.stroke()
    ctx.strokeStyle = 'rgba(255,244,207,.62)'; ctx.lineWidth = .8; ctx.beginPath(); ctx.arc(-2,-14,3,3.5,5.3); ctx.stroke()
  } else if (plantSpecies.includes(species)) {
    if (species !== 'cactus' && species !== 'lotus') {
      const stalk = ctx.createLinearGradient(-2, -5, 2, 3)
      stalk.addColorStop(0, '#9fb36d'); stalk.addColorStop(1, '#486d40')
      ctx.strokeStyle = stalk; ctx.lineWidth = species === 'sunflower' || species === 'forsythia' ? 2.2 : 1.6
      ctx.beginPath(); ctx.moveTo(0, 4); ctx.quadraticCurveTo(-2, -10, sway, -20); ctx.stroke()
      ctx.fillStyle = '#719b55'
      ctx.beginPath(); ctx.ellipse(-5, -7, 5, 2.4, -.45, 0, Math.PI * 2); ctx.ellipse(5, -11, 5.5, 2.5, .45, 0, Math.PI * 2); ctx.fill()
    }
    if (species === 'cactus') {
      const cactus=ctx.createLinearGradient(-5,-10,7,0);cactus.addColorStop(0,'#9fc17c');cactus.addColorStop(.48,'#56834b');cactus.addColorStop(1,'#315d3c')
      ctx.fillStyle=cactus;ctx.beginPath();ctx.roundRect(-5,-26,10,30,5);ctx.roundRect(-12,-19,7,15,3);ctx.roundRect(5,-22,7,17,3);ctx.fill()
      ctx.fillStyle='#eab6a3';ctx.beginPath();ctx.arc(0,-28,2,0,Math.PI*2);ctx.arc(-3,-27,1.6,0,Math.PI*2);ctx.arc(3,-27,1.6,0,Math.PI*2);ctx.fill()
      ctx.strokeStyle='rgba(238,234,195,.82)';ctx.lineWidth=.7;for(let y=-22;y<1;y+=5){ctx.beginPath();ctx.moveTo(-3,y);ctx.lineTo(-5,y-2);ctx.moveTo(3,y+1);ctx.lineTo(5,y-1);ctx.stroke()}
    } else if (species === 'lotus') {
      ctx.fillStyle='#6b9b69';ctx.beginPath();ctx.ellipse(-7,1,8,3,-.25,0,Math.PI*2);ctx.ellipse(7,2,7,2.8,.25,0,Math.PI*2);ctx.fill()
      for(let petal=0;petal<9;petal++){const a=petal/9*Math.PI*2;ctx.fillStyle=petal%2?'#f2b5c7':'#f7d0d7';ctx.beginPath();ctx.ellipse(Math.cos(a)*3,-18+Math.sin(a)*3,2.3,5,a,0,Math.PI*2);ctx.fill()}
      ctx.fillStyle='#e9be70';ctx.beginPath();ctx.arc(0,-18,2.4,0,Math.PI*2);ctx.fill()
    } else if (species === 'venusFlytrap') {
      ctx.fillStyle = '#71984f'
      ctx.beginPath(); ctx.moveTo(-1,-12); ctx.quadraticCurveTo(-13,-21,-9,-26); ctx.quadraticCurveTo(0,-27,1,-17); ctx.closePath(); ctx.fill()
      ctx.fillStyle = '#d97c70'; ctx.beginPath(); ctx.ellipse(-5,-22,4,2.2,-.28,0,Math.PI*2); ctx.fill()
      ctx.strokeStyle = '#516d3f'; ctx.lineWidth = .9; ctx.beginPath(); ctx.moveTo(-9,-25); ctx.lineTo(-12,-28); ctx.moveTo(-5,-26); ctx.lineTo(-4,-30); ctx.moveTo(-1,-23); ctx.lineTo(2,-26); ctx.stroke()
    } else if (species === 'sundew') {
      ctx.strokeStyle = '#8aab69'; ctx.lineWidth = 1.1
      for (let i = -2; i <= 2; i += 1) { ctx.beginPath(); ctx.moveTo(0,-8); ctx.lineTo(i*3,-17-Math.abs(i)); ctx.stroke(); ctx.fillStyle = '#d87b78'; ctx.beginPath(); ctx.arc(i*3,-18-Math.abs(i),1.5,0,Math.PI*2); ctx.fill() }
    } else if (species === 'rose') {
      const colors = ['#d98088','#b95765','#eaa3a1','#9d4355']
      for (let petal = 0; petal < 8; petal += 1) {
        const a = petal / 8 * Math.PI * 2
        ctx.fillStyle = colors[petal % colors.length]
        ctx.beginPath(); ctx.ellipse(Math.cos(a)*3,-21+Math.sin(a)*3,3.3,4.2,a,0,Math.PI*2); ctx.fill()
      }
      ctx.fillStyle = '#e8c47d'; ctx.beginPath(); ctx.arc(0,-21,2.2,0,Math.PI*2); ctx.fill()
    } else if (species === 'dandelion') {
      ctx.fillStyle = '#f7df8b'
      for (let petal = 0; petal < 10; petal += 1) { const a = petal/10*Math.PI*2; ctx.beginPath(); ctx.ellipse(Math.cos(a)*4,-20+Math.sin(a)*4,2.1,3,a,0,Math.PI*2); ctx.fill() }
      ctx.fillStyle = '#d5a94f'; ctx.beginPath(); ctx.arc(0,-20,2.5,0,Math.PI*2); ctx.fill()
    } else {
      const petalColor = species === 'sunflower' ? '#e7b84e' : species === 'forsythia' ? '#eacb62' : '#e9c3a5'
      const petals = species === 'sunflower' ? 14 : species === 'forsythia' ? 9 : 8
      for (let petal = 0; petal < petals; petal += 1) {
        const a = petal / petals * Math.PI * 2
        ctx.fillStyle = petalColor
        ctx.beginPath(); ctx.ellipse(Math.cos(a)*4,-20+Math.sin(a)*4,2.4,4,a,0,Math.PI*2); ctx.fill()
      }
      ctx.fillStyle = species === 'sunflower' ? '#65452d' : '#d3a54d'
      ctx.beginPath(); ctx.arc(0,-20,3.1,0,Math.PI*2); ctx.fill()
      if (species === 'sunflower') {
        ctx.fillStyle = '#d7b47c'
        for (let i=0;i<7;i+=1){const a=i/7*Math.PI*2;ctx.beginPath();ctx.arc(Math.cos(a)*1.9,-20+Math.sin(a)*1.9,.55,0,Math.PI*2);ctx.fill()}
      }
    }
  } else {
    ctx.fillStyle = '#6b9652'
    ctx.beginPath(); ctx.ellipse(-4,-2,5,2,.4,0,Math.PI*2); ctx.ellipse(4,-4,5,2,-.4,0,Math.PI*2); ctx.fill()
  }
  ctx.restore()
}


function materialCostText(cost: Partial<GameState['stock']> | undefined): string {
  if (!cost) return ''
  const labels: Record<string, string> = { wood: '나무', fiber: '풀', stone: '돌', food: '열매', grain: '곡물', clay: '점토', pottery: '토기', copper: '구리', tin: '주석', bronze: '청동', iron: '철', ironTools: '철 도구', hide: '가죽' }
  return Object.entries(cost).filter(([, amount]) => (amount ?? 0) > 0).map(([key, amount]) => `${labels[key] ?? key} ${amount}`).join(' · ')
}

function buildingVisitText(kind: BuildingKind, characterId: 'aru' | 'ara', alreadyVisited: boolean): string {
  const name = characterId === 'aru' ? '아루' : '아라'
  if (alreadyVisited) return `${name}는 전에 왔던 곳을 다시 둘러봅니다. 익숙한 풍경이지만 오늘은 또 다른 작은 재미가 보여요.`
  const stories: Record<BuildingKind, string> = {
    campfire: '불씨가 타닥타닥 소리를 냅니다. 아루와 아라는 오늘 만난 친구 이야기를 나누며 따뜻하게 손을 녹입니다.',
    hut: '움집 안은 따뜻하고 포근합니다. 바람 소리가 잦아들자 두 친구는 폭신한 풀자리에서 잠깐 쉬어 갑니다.',
    storage: '잘 모아 둔 나무와 열매가 가지런히 놓여 있습니다. 아루와 아라는 함께 모은 재료를 정리하고 뿌듯해합니다.',
    farm: '흙 사이로 새싹이 올라옵니다. 두 친구는 다음 계절에 어떤 열매가 열릴지 상상하며 물을 줍니다.',
    kiln: '가마 안쪽에 따뜻한 열기가 남아 있습니다. 조심스럽게 구워진 토기를 살펴보며 손으로 톡톡 두드려 봅니다.',
    bronze_workshop: '반짝이는 청동 도구가 햇살을 받아 빛납니다. 두 친구는 장인의 손길이 만들어 낸 멋진 무늬를 구경합니다.',
    trade_post: '먼 곳에서 온 친구들이 남긴 작은 선물이 보입니다. 아루와 아라는 다음 만남을 기대하며 손을 흔듭니다.',
    iron_furnace: '불빛 아래 단단한 도구가 만들어집니다. 두 친구는 새로운 기술이 신기해 한참 동안 구경합니다.',
    palisade: '낮은 울타리 안에 꽃들이 모여 피었습니다. 두 친구는 꽃향기를 맡으며 나비를 찾아봅니다.',
    watchtower: '강과 숲이 한눈에 들어옵니다. 바람 소리를 들으며 멀리 날아가는 새를 함께 바라봅니다.',
    training_yard: '발자국 옆에 작은 돌멩이가 놓여 있습니다. 아루와 아라는 누가 더 멀리 굴릴지 놀이를 시작합니다.',
    dolmen: '커다란 돌 아래 고요한 그늘이 드리웁니다. 두 친구는 오래전 이곳에 살았던 사람들을 생각하며 잠깐 조용히 앉아 있습니다.',
  }
  return stories[kind]
}

function natureGreeting(species: NatureSpecies, characterId: 'aru' | 'ara'): string {
  const lines: Partial<Record<NatureSpecies, { aru: string; ara: string }>> = {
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
    cactus: { aru: '선인장이다! 뾰족한 가시가 있으니 눈으로만 살펴보자!', ara: '사막에서도 자라는구나! 동그란 꽃도 피었어!' },
    scorpion: { aru: '전갈이 모래 위를 천천히 걷고 있어. 멀리서 조심히 보자!', ara: '꼬리를 높이 들었네. 사막에는 신기한 친구가 많아!' },
    desertFox: { aru: '사막 여우다! 커다란 귀로 무슨 소리를 듣고 있을까?', ara: '살금살금 걷는 모습이 정말 귀엽다. 안녕, 여우야!' },
    oasis: { aru: '사막 한가운데 물이 있어! 작은 오아시스구나!', ara: '시원한 물가에 식물도 자라네. 생명들이 쉬어 가겠다!' },
    frog: { aru: '개구리가 폴짝 뛰었어! 얕은 물가가 집인가 봐!', ara: '개굴개굴, 반가워! 물가에서 즐겁게 지내렴!' },
    lotus: { aru: '연꽃이 물 위에 활짝 피었어. 잎이 둥글둥글하네!', ara: '분홍 꽃잎이 정말 예쁘다. 물 위에 작은 정원이야!' },
    fish: { aru: '물고기 안녕! 물속에서 반짝반짝 헤엄치는구나!', ara: '와, 물고기다! 맑은 물에서 꼬리를 살랑살랑 흔드네!' },
    whale: { aru: '우와, 고래다! 바닷물이 뿜어져 나왔어. 정말 커다란 바다 친구야!', ara: '저기 고래가 숨을 쉬러 올라왔어! 꼬리도 보여. 천천히 헤엄치는 모습이 멋지다!' },
  }
  const entry = NATURE_GUIDE.find((item) => item.species === species)
  const fallback = { aru: `처음 보는 ${entry?.label ?? '자연 친구'}다! 이렇게 가까이에서 만나다니 신기해.`, ara: `우와, ${entry?.label ?? '자연 친구'}야! 오늘 여기서 만난 일을 기억할게!` }
  return (lines[species] ?? fallback)[characterId]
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

function natureSoundSceneFor(state: GameState): NatureSoundScene {
  const focus = state.units.find((unit) => unit.id === state.selectedUnit)
    ?? state.units.find((unit) => unit.id === 'aru')
    ?? state.units[0]
  const x = Math.max(1, Math.min(MAP_W - 2, Math.round(focus?.x ?? MAP_HOME_OFFSET_X + 8)))
  const y = Math.max(1, Math.min(MAP_H - 2, Math.round(focus?.y ?? MAP_HOME_OFFSET_Y + 11)))
  const terrain = terrainAt(x, y, state.seed)
  let nearWater = terrain === 'water' || terrain === 'shallowWater' || terrain === 'shore'
  let nearForest = terrain === 'forest'
  for (let dy = -3; dy <= 3; dy += 1) {
    for (let dx = -3; dx <= 3; dx += 1) {
      const nearby = terrainAt(x + dx, y + dy, state.seed)
      if (nearby === 'water' || nearby === 'shallowWater' || nearby === 'shore') nearWater = true
      if (nearby === 'forest') nearForest = true
    }
  }
  const hearth = state.buildings.find((building) => building.kind === 'campfire' && building.progress >= 100)
  const nearHearth = Boolean(hearth && Math.abs(hearth.x - x) + Math.abs(hearth.y - y) <= 7)
  return {
    terrain,
    phase: getDayPhase(state.tick),
    season: state.season,
    weather: getWeatherForDay(state.seed, state.day),
    nearWater,
    nearForest,
    nearHearth,
  }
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
  const [bgmEnabled, setBgmEnabled] = useState(false)
  const [bgmStarting, setBgmStarting] = useState(false)
  const [bgmPanelOpen, setBgmPanelOpen] = useState(false)
  const [bgmVolume, setBgmVolume] = useState(.24)
  const [selectedBgmTrack, setSelectedBgmTrack] = useState<BgmTrackId>('moonlit-garden')
  const [ambienceEnabled, setAmbienceEnabled] = useState(false)
  const [ambienceStarting, setAmbienceStarting] = useState(false)
  const [ambienceVolume, setAmbienceVolume] = useState(.34)
  const [kidTab, setKidTab] = useState<'friends' | 'decorate' | 'discover'>('friends')
  const [kidPanelOpen, setKidPanelOpen] = useState(false)
  const [mapOverview, setMapOverview] = useState(false)
  const [cameraZoom, setCameraZoom] = useState(1)
  const [toast, setToast] = useState('가고 싶은 곳을 눌러 이동해요.')
  const [natureEncounter, setNatureEncounter] = useState<NatureEncounter | null>(null)
  const [buildingEncounter, setBuildingEncounter] = useState<BuildingEncounter | null>(null)
  const [stickOffset, setStickOffset] = useState({ x: 0, y: 0 })
  const [cameraPanVersion, setCameraPanVersion] = useState(0)
  const bgmControllerRef = useRef<BgmController | null>(null)
  const ambienceControllerRef = useRef<NatureAmbienceController | null>(null)
  const canvasRef = useRef<HTMLCanvasElement | null>(null)
  const minimapRef = useRef<HTMLCanvasElement | null>(null)
  const gatherActionRef = useRef<HTMLElement | null>(null)
  const minimapBaseRef = useRef<{ seed: number; season: GameState['season']; canvas: HTMLCanvasElement } | null>(null)
  const layoutRef = useRef<Layout>(emptyLayout)
  const stateRef = useRef(game)
  const characterImagesRef = useRef<Record<'aru' | 'ara', HTMLImageElement | null>>({ aru: null, ara: null })
  const companionSpritesRef = useRef<Record<'aru' | 'ara', Record<string, HTMLImageElement>>>({ aru: {}, ara: {} })
  const worldArtRef = useRef<Partial<Record<WorldArtName, HTMLImageElement>>>({})
  const cameraZoomRef = useRef(1)
  const canvasPointersRef = useRef<Map<number, { x: number; y: number }>>(new Map())
  const pinchStartRef = useRef({ distance: 0, zoom: 1, centerX: 0, centerY: 0, panX: 0, panY: 0 })
  useEffect(() => { bgmControllerRef.current?.setVolume(bgmVolume) }, [bgmVolume])
  useEffect(() => { ambienceControllerRef.current?.setVolume(ambienceVolume) }, [ambienceVolume])
  useEffect(() => {
    if (ambienceEnabled) ambienceControllerRef.current?.setScene(natureSoundSceneFor(game))
  }, [ambienceEnabled, game.units, game.buildings, game.seed, game.day, game.season, game.tick])
  useEffect(() => () => {
    bgmControllerRef.current?.stop()
    bgmControllerRef.current = null
    ambienceControllerRef.current?.stop()
    ambienceControllerRef.current = null
  }, [])
  const cameraPanRef = useRef({ x: 0, y: 0 })
  const cameraDragRef = useRef<{ pointerId: number; x: number; y: number; startX: number; startY: number; moved: boolean } | null>(null)
  const keysPressedRef = useRef(new Set<string>())
  const lastKeyboardStepRef = useRef(0)
  const joystickRef = useRef<{ pointerId: number | null; x: number; y: number }>({ pointerId: null, x: 0, y: 0 })
  const suppressCanvasTapUntilRef = useRef(0)
  const pendingAnimalObservationRef = useRef<PendingNatureObservation | null>(null)
  const pendingBuildingVisitRef = useRef<PendingBuildingVisit | null>(null)
  const worldRenderIndexRef = useRef<WorldRenderIndex | null>(null)
  const natureMarkerCacheRef = useRef<{ seed: number; markers: NatureMarker[] } | null>(null)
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
    const timer = window.setTimeout(() => { saveGame(game) }, 700)
    return () => window.clearTimeout(timer)
  }, [game])
  useEffect(() => {
    const saveLatest = () => { saveGame(stateRef.current) }
    window.addEventListener('pagehide', saveLatest)
    return () => window.removeEventListener('pagehide', saveLatest)
  }, [])
  useEffect(() => { cameraZoomRef.current = cameraZoom }, [cameraZoom])
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null
      if (target && (target.isContentEditable || ['INPUT','TEXTAREA','SELECT'].includes(target.tagName))) return
      const key = event.key.toLowerCase()
      if (!['w','a','s','d','arrowup','arrowdown','arrowleft','arrowright'].includes(key)) return
      event.preventDefault()
      keysPressedRef.current.add(key)
    }
    const onKeyUp = (event: KeyboardEvent) => keysPressedRef.current.delete(event.key.toLowerCase())
    const clearKeys = () => keysPressedRef.current.clear()
    window.addEventListener('keydown', onKeyDown)
    window.addEventListener('keyup', onKeyUp)
    window.addEventListener('blur', clearKeys)
    return () => {
      window.removeEventListener('keydown', onKeyDown)
      window.removeEventListener('keyup', onKeyUp)
      window.removeEventListener('blur', clearKeys)
    }
  }, [])
  useEffect(() => {
    if (game.calmScene !== false) return
    setGame((prev) => prev.calmScene !== false ? prev : ({
      ...prev,
      calmScene: true,
      autoWork: false,
      companionAutonomy: false,
      units: prev.units.map((unit) => ({ ...unit, path: [], targetId: null, order: 'idle' as const, progress: 0, companionTask: undefined, companionTaskTarget: undefined, ambientText: undefined, ambientUntilTick: undefined })),
    }))
  }, [game.calmScene])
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
    if (paused || kidPanelOpen || mapOverview) return
    const timer = window.setInterval(() => {
      // The play view uses one calm simulation speed; parents no longer need a speed control.
      if (document.visibilityState === 'visible') setGame((current) => tickGame(current, 1))
    }, WORLD_TICK_INTERVAL_MS)
    return () => window.clearInterval(timer)
  }, [paused, kidPanelOpen, mapOverview])

  useEffect(() => {
    if (!game.calmScene || paused || kidPanelOpen || mapOverview) return
    const timer = window.setInterval(() => {
      if (document.visibilityState === 'visible') setGame((current) => advanceCompanionMovement(current))
    }, COMPANION_STEP_INTERVAL_MS)
    return () => window.clearInterval(timer)
  }, [game.calmScene, paused, kidPanelOpen, mapOverview])

  const selectedUnit = game.units.find((unit) => unit.id === game.selectedUnit) ?? game.units[0]
  const selectedGatherTarget = selectedUnit?.manualGather && selectedUnit.targetId
    ? game.nodes.find((node) => node.id === selectedUnit.targetId && node.amount > 0)
    : undefined
  const selectedGatherReady = Boolean(selectedGatherTarget && selectedUnit && selectedUnit.path.length === 0 && Math.abs(selectedUnit.x - selectedGatherTarget.x) + Math.abs(selectedUnit.y - selectedGatherTarget.y) <= 1)
  const dayPhase = getDayPhase(game.tick)
  const gameWeather: Weather = getWeatherForDay(game.seed, game.day)
  const weatherLabel = gameWeather === 'rainy' ? '비 오는 날' : gameWeather === 'cloudy' ? '흐린 날' : '맑은 날'
  const dailyMoment = getDailyMoment(game)
  const dailyMomentRecorded = hasExperiencedDailyMoment(game)
  const dailyMomentVisitActive = game.units.some((unit) => (unit.id === 'aru' || unit.id === 'ara') && unit.companionTask === 'daily_moment')
  const dailyMomentPoint = useMemo(() => {
    if (dailyMoment.id === 'hearth-stars') return { x: MAP_HOME_OFFSET_X + 7, y: MAP_HOME_OFFSET_Y + 11 }
    const home = { x: MAP_HOME_OFFSET_X + 8, y: MAP_HOME_OFFSET_Y + 11 }
    const riverX = Math.round(MAP_W * .577 + Math.sin(home.y * .038) * 22 + Math.sin(home.y * .017) * 13)
    const isWaterMoment = ['dragonfly-water','kingfisher-shadow','bird-bath','lotus-bloom','fish-under-ice'].includes(dailyMoment.id)
    const isForestMoment = ['swallow-nest','cicada-song','leaf-shade','squirrel-acorn','mushroom-ring','silver-web','acorn-crunch','owl-call','winter-bird','quiet-snow','fox-tracks'].includes(dailyMoment.id)
    const preferred = isWaterMoment
      ? { x: riverX + 5, y: home.y + 8 }
      : isForestMoment ? { x: home.x - 29, y: home.y - 24 } : { x: home.x + 27, y: home.y + 1 }
    const allowed = isWaterMoment ? ['shallowWater','shore'] as ReturnType<typeof terrainAt>[]
      : isForestMoment ? ['forest','snowMountain'] as ReturnType<typeof terrainAt>[]
        : ['meadow','grass','flowerHill'] as ReturnType<typeof terrainAt>[]
    const salt = dailyMoment.id.split('').reduce((value, char) => value + char.charCodeAt(0), 12000)
    return findNatureAnchor(game.seed, preferred, allowed, 42, salt) ?? preferred
  }, [game.seed, game.day, dailyMoment.id])
  const isNight = dayPhase === '밤'
  const roadSignature = game.buildings.filter((building) => building.progress >= 100).map((building) => `${building.id}:${building.kind}:${building.x}:${building.y}`).join('|')
  const villageRoads = useMemo(() => getVillageRoads(game), [game.seed, roadSignature])
  const ambientAnimals = useMemo(() => createAmbientAnimals(game.seed, game.nodes, game.buildings), [game.seed, game.nodes, game.buildings.length])
  const natureMarkers = useMemo(() => {
    const cached = natureMarkerCacheRef.current
    if (cached?.seed === game.seed) return cached.markers
    const markers = createNatureMarkers(game.seed, game.nodes, game.buildings)
    natureMarkerCacheRef.current = { seed: game.seed, markers }
    return markers
  }, [game.seed])
  const scenicTreeMarkers = useMemo(() => createScenicTreePoints(game.seed, game.nodes, game.buildings), [game.seed, game.nodes, game.buildings.length])
  const scenicPropMarkers = useMemo(() => createScenicPropPoints(game.seed, game.nodes, game.buildings, scenicTreeMarkers), [game.seed, game.nodes, game.buildings.length, scenicTreeMarkers])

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
      offsetX = width * .5 - focusPoint.x * scale + cameraPanRef.current.x
      // Keep the companion slightly below center so nearby terrain remains visible in front.
      offsetY = height * (desktop ? .64 : .65) - focusPoint.y * scale + cameraPanRef.current.y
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
    const gatherCard = gatherActionRef.current
    const gatherUnit = current.units.find((unit) => unit.id === current.selectedUnit)
    const gatherNode = gatherUnit?.manualGather && gatherUnit.targetId
      ? current.nodes.find((node) => node.id === gatherUnit.targetId && node.amount > 0)
      : undefined
    if (gatherCard && gatherNode) {
      const viewRect = canvas.parentElement?.getBoundingClientRect()
      const canvasRect = canvas.getBoundingClientRect()
      if (viewRect) {
        const groundPoint = iso(gatherNode.x, gatherNode.y)
        const anchorX = canvasRect.left - viewRect.left + offsetX + groundPoint.x * scale
        const anchorY = canvasRect.top - viewRect.top + offsetY + groundPoint.y * scale - (gatherNode.kind === 'tree' ? 64 : 9) * scale
        const cardWidth = gatherCard.offsetWidth || 156
        const cardHeight = gatherCard.offsetHeight || 74
        const placeRight = anchorX < viewRect.width * .62
        const preferredLeft = anchorX + (placeRight ? 18 : -cardWidth - 18)
        const preferredTop = anchorY - cardHeight * .52
        const left = Math.max(6, Math.min(viewRect.width - cardWidth - 6, preferredLeft))
        const top = Math.max(6, Math.min(viewRect.height - cardHeight - 78, preferredTop))
        gatherCard.style.left = `${left}px`
        gatherCard.style.top = `${top}px`
      }
    }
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
    const occupiedSignature = `${current.buildings.map((building) => `${building.kind}:${building.x}:${building.y}`).join(';')}|${(current.gardens ?? []).map((garden) => `${garden.kind}:${garden.x}:${garden.y}`).join(';')}`
    let renderIndex = worldRenderIndexRef.current
    if (!renderIndex || renderIndex.nodes !== current.nodes || renderIndex.occupiedSignature !== occupiedSignature) {
      const occupiedTiles = new Set<string>()
      const nodesByChunk = new Map<string, GameState['nodes']>()
      const addOccupied = (x: number, y: number) => occupiedTiles.add(`${x},${y}`)
      for (const node of current.nodes) {
        addOccupied(node.x, node.y)
        const chunkKey = `${Math.floor(node.x / 16)},${Math.floor(node.y / 16)}`
        const bucket = nodesByChunk.get(chunkKey)
        if (bucket) bucket.push(node)
        else nodesByChunk.set(chunkKey, [node])
      }
      for (const building of current.buildings) addOccupied(building.x, building.y)
      for (const garden of current.gardens ?? []) addOccupied(garden.x, garden.y)
      renderIndex = { nodes: current.nodes, occupiedSignature, occupiedTiles, nodesByChunk }
      worldRenderIndexRef.current = renderIndex
    }
    const { occupiedTiles, nodesByChunk } = renderIndex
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
    const scenicTreePoints = scenicTreeMarkers.filter((tree) => tree.x >= renderMinX - 2 && tree.x <= renderMaxX + 2 && tree.y >= renderMinY - 10 && tree.y <= renderMaxY + 2)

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
        const baseColor = tileColorAt(terrain, x, y, current.seed, current.season)
        ctx.fillStyle = baseColor
        ctx.fill()
        // Both sides of a material boundary fade toward the exact same midpoint
        // color, preventing the abrupt seam that remained between solid tile fills.
        const edgeNeighbors: Array<[number, number, 'left' | 'right' | 'top' | 'bottom']> = [
          [x - 1, y, 'left'], [x + 1, y, 'right'], [x, y - 1, 'top'], [x, y + 1, 'bottom'],
        ]
        for (const [nx, ny, side] of edgeNeighbors) {
          if (nx < 0 || ny < 0 || nx >= MAP_W || ny >= MAP_H) continue
          const neighborTerrain = terrainAt(nx, ny, current.seed)
          if (neighborTerrain === terrain) continue
          const neighborColor = tileColorAt(neighborTerrain, nx, ny, current.seed, current.season)
          drawGroundBoundaryBlend(ctx, p, side, baseColor, neighborColor)
        }
        // Keep the ground surface calm and readable; only occasional material
        // details are drawn below, instead of speckles and patches on every tile.
        if (terrain === 'water' || terrain === 'shallowWater') {
          if (seeded(current.seed, x, y, 98) > (terrain === 'shallowWater' ? .52 : .62)) {
            const ripple = Math.sin(animationTimeRef.current / 2800 + x * .7 + y * .4) * .8
            ctx.strokeStyle = 'rgba(188,220,206,.22)'; ctx.lineWidth = .8
            ctx.beginPath(); ctx.moveTo(p.x - 7 + ripple, p.y - 2); ctx.quadraticCurveTo(p.x, p.y - 3.8, p.x + 7 + ripple, p.y - 2); ctx.stroke()
          }
          // Pebbles visible through the clear, shallow river mark the safe crossing lanes.
          if (terrain === 'shallowWater' && isRiverFordTile(x, y) && seeded(current.seed, x, y, 11403) > .57) {
            const pebbleX = p.x + (seeded(current.seed, x, y, 11404) - .5) * 11
            const pebbleY = p.y + 1 + (seeded(current.seed, x, y, 11405) - .5) * 4
            ctx.fillStyle = 'rgba(112,126,116,.52)'
            ctx.beginPath(); ctx.ellipse(pebbleX, pebbleY, 4.3, 2.1, -.08, 0, Math.PI * 2); ctx.fill()
            ctx.fillStyle = 'rgba(223,229,204,.42)'
            ctx.beginPath(); ctx.ellipse(pebbleX - .7, pebbleY - .7, 2.1, .65, -.08, 0, Math.PI * 2); ctx.fill()
          }
          // The south-west sea has longer, layered wave crests and shallow-water glints.
          const seaDistance = Math.pow((x - MAP_W * .13) / 27, 2) + Math.pow((y - MAP_H * .86) / 20, 2)
          if (seaDistance < 1.34 && seeded(current.seed, x, y, 11401) > .43) {
            const wave = Math.sin(animationTimeRef.current / 1900 + x * .18 + y * .13) * 2
            ctx.strokeStyle = terrain === 'shallowWater' ? 'rgba(229,247,231,.48)' : 'rgba(191,231,229,.34)'
            ctx.lineWidth = terrain === 'shallowWater' ? 1.5 : 1.1
            ctx.beginPath(); ctx.moveTo(p.x - 12 + wave, p.y - 1); ctx.quadraticCurveTo(p.x - 2, p.y - 6 - Math.abs(wave), p.x + 10 + wave, p.y - 1); ctx.stroke()
            if (terrain === 'shallowWater' && seeded(current.seed, x, y, 11402) > .75) {
              ctx.fillStyle='rgba(224,240,214,.45)';ctx.beginPath();ctx.ellipse(p.x+7,p.y+2,3.2,1.1,.1,0,Math.PI*2);ctx.fill()
            }
          }
        } else if (terrain === 'forest') {
          const floor = seeded(current.seed, x, y, 5611)
          const patchX = p.x + (seeded(current.seed, x, y, 5612) - .5) * 30
          const patchY = p.y + (seeded(current.seed, x, y, 5613) - .5) * 9
          if (floor > .08) {
            ctx.fillStyle = floor > .68 ? 'rgba(115,145,78,.17)' : 'rgba(53,88,52,.14)'
            ctx.beginPath()
            ctx.ellipse(patchX, patchY + 2, 8 + floor * 10, 2.4 + floor * 1.3, (floor - .5) * .65, 0, Math.PI * 2)
            ctx.fill()
            const fronds = floor > .72 ? 7 : 5
            ctx.lineCap = 'round'
            for (let blade = 0; blade < fronds; blade += 1) {
              const bx = patchX + (blade - (fronds - 1) / 2) * 2.7
              const height = 5 + seeded(current.seed, x + blade, y, 5614) * 8
              const lean = (seeded(current.seed, x, y + blade, 5615) - .5) * 4
              ctx.strokeStyle = ['rgba(49,91,47,.48)','rgba(93,129,61,.50)','rgba(135,157,83,.38)'][blade % 3]
              ctx.lineWidth = blade % 3 === 0 ? 1.25 : .85
              ctx.beginPath(); ctx.moveTo(bx, patchY + 4); ctx.quadraticCurveTo(bx + lean * .35, patchY + 1, bx + lean, patchY - height); ctx.stroke()
            }
          }
          if (floor > .58) {
            ctx.fillStyle = 'rgba(74,109,59,.38)'
            ctx.beginPath(); ctx.ellipse(patchX + 5, patchY - 1, 3.8, 1.7, -.24, 0, Math.PI * 2); ctx.fill()
            ctx.beginPath(); ctx.ellipse(patchX + 9, patchY - 2, 2.5, 1.25, .32, 0, Math.PI * 2); ctx.fill()
          }
          if (floor > .91 && current.season !== '겨울') {
            ctx.fillStyle = 'rgba(222,202,156,.78)'
            ctx.beginPath(); ctx.arc(patchX - 5, patchY - 4, 1.2, 0, Math.PI * 2); ctx.fill()
          }
        } else if (terrain === 'desert') {
          const grain=seeded(current.seed,x,y,771)
          ctx.fillStyle='rgba(86,57,37,.16)';ctx.beginPath();ctx.ellipse(p.x+(grain-.5)*13,p.y+2,4+grain*3,1.1,grain*.5,0,Math.PI*2);ctx.fill()
          ctx.fillStyle='rgba(236,203,149,.36)';ctx.beginPath();ctx.arc(p.x-5+grain*9,p.y-2,1.2,0,Math.PI*2);ctx.fill()
        } else if (terrain === 'flowerHill') {
          const bloom=seeded(current.seed,x,y,8801)
          // Curved alpine flower drifts create broad bands rather than isolated dots.
          const drift = .5 + .5 * Math.sin((x * .17 + y * .11) + seeded(current.seed, x, y, 8804) * 1.8)
          ctx.fillStyle = drift > .56 ? 'rgba(233,185,211,.22)' : 'rgba(192,173,218,.16)'
          ctx.beginPath(); ctx.ellipse(p.x + Math.sin(y * .11) * 3, p.y + 1, 17 + drift * 7, 3.8, -.12, 0, Math.PI * 2); ctx.fill()
          if(bloom>.12){
            const petals=['#f0c1d5','#d7b9ed','#f3dfad','#fff0df','#e9a9c3']
            const flowerCount = bloom > .7 ? 5 : 4
            for(let flower=0;flower<flowerCount;flower+=1){
              const fx=p.x+(seeded(current.seed,x+flower,y,8802)-.5)*25
              const fy=p.y+(seeded(current.seed,x,y+flower,8803)-.5)*8
              ctx.strokeStyle='rgba(74,112,61,.72)';ctx.lineWidth=1
              ctx.beginPath();ctx.moveTo(fx,fy+4);ctx.quadraticCurveTo(fx-1,fy,fx,fy-3);ctx.stroke()
              ctx.fillStyle=petals[(Math.floor(bloom*100)+flower)%petals.length]
              ctx.beginPath();ctx.arc(fx,fy-4,2,0,Math.PI*2);ctx.fill()
              ctx.fillStyle='#e9c36f';ctx.beginPath();ctx.arc(fx,fy-4,.72,0,Math.PI*2);ctx.fill()
            }
          }
        } else if (terrain === 'rockMountain') {
          const ridge=seeded(current.seed,x,y,8811)
          if(ridge>.34){
            ctx.fillStyle='rgba(37,45,51,.28)'
            ctx.beginPath();ctx.moveTo(p.x-13,p.y+2);ctx.lineTo(p.x-4,p.y-12-ridge*5);ctx.lineTo(p.x+1,p.y-5);ctx.lineTo(p.x+8,p.y-15);ctx.lineTo(p.x+15,p.y+2);ctx.closePath();ctx.fill()
            ctx.fillStyle='rgba(211,216,211,.32)'
            ctx.beginPath();ctx.moveTo(p.x-4,p.y-12-ridge*5);ctx.lineTo(p.x-1,p.y-5);ctx.lineTo(p.x-7,p.y-7);ctx.closePath();ctx.fill()
            ctx.strokeStyle='rgba(227,219,198,.40)';ctx.lineWidth=1
            ctx.beginPath();ctx.moveTo(p.x-10,p.y-2);ctx.lineTo(p.x-5,p.y-5);ctx.lineTo(p.x-1,p.y-3);ctx.moveTo(p.x+5,p.y-8);ctx.lineTo(p.x+10,p.y-4);ctx.stroke()
          }
        } else if (terrain === 'snowMountain') {
          const peak=seeded(current.seed,x,y,8821)
          if(peak>.22){
            ctx.fillStyle='rgba(88,117,129,.17)'
            ctx.beginPath();ctx.moveTo(p.x-15,p.y+2);ctx.lineTo(p.x-3,p.y-16-peak*6);ctx.lineTo(p.x+14,p.y+2);ctx.closePath();ctx.fill()
            ctx.fillStyle='rgba(250,253,250,.82)'
            ctx.beginPath();ctx.moveTo(p.x-3,p.y-16-peak*6);ctx.lineTo(p.x+3,p.y-7);ctx.lineTo(p.x-1,p.y-9);ctx.lineTo(p.x-7,p.y-5);ctx.closePath();ctx.fill()
            if (peak > .64) { ctx.strokeStyle='rgba(108,145,157,.34)';ctx.lineWidth=1;ctx.beginPath();ctx.moveTo(p.x-10,p.y+1);ctx.quadraticCurveTo(p.x-3,p.y-3,p.x+3,p.y-1);ctx.stroke() }
          }
        } else if (terrain === 'meadow' || terrain === 'grass') {
          const detail = seeded(current.seed, x, y, 5501)
          const detailX = p.x + (seeded(current.seed, x, y, 5502) - .5) * 27
          const detailY = p.y + (seeded(current.seed, x, y, 5503) - .5) * 8
          // Soft, irregular ground-cover patches break up the large green planes
          // without introducing a visible tile grid.
          if (detail > .10) {
            ctx.fillStyle = terrain === 'meadow' ? 'rgba(190,184,126,.13)' : 'rgba(53,82,48,.115)'
            ctx.beginPath()
            ctx.ellipse(detailX, detailY + 2, 10 + detail * 10, 2.8 + detail * 1.6, (detail - .5) * .7, 0, Math.PI * 2)
            ctx.fill()
          }
          if (detail > .16) {
            const bladeCount = 5 + Math.floor(detail * 5)
            const colors = terrain === 'meadow'
              ? ['rgba(89,125,62,.42)', 'rgba(159,177,101,.48)', 'rgba(210,196,122,.38)', 'rgba(103,145,76,.48)']
              : ['rgba(48,91,49,.42)', 'rgba(120,157,83,.45)', 'rgba(169,185,111,.38)', 'rgba(77,126,61,.48)']
            ctx.lineCap = 'round'
            for (let blade = 0; blade < bladeCount; blade += 1) {
              const bx = detailX - 8 + blade * 2.45
              const height = 4.5 + seeded(current.seed, x + blade, y, 5504) * 7.5
              const lean = (seeded(current.seed, x, y + blade, 5505) - .5) * 5
              ctx.strokeStyle = colors[blade % colors.length]
              ctx.lineWidth = blade % 3 === 0 ? 1.15 : .8
              ctx.beginPath()
              ctx.moveTo(bx, detailY + 4)
              ctx.quadraticCurveTo(bx + lean * .35, detailY + 1, bx + lean, detailY - height)
              ctx.stroke()
            }
          }
          // Low clover-like leaves and occasional tiny flowers add a natural scale cue.
          if (detail > .52) {
            const leafX = detailX + 5
            const leafY = detailY - 2
            ctx.fillStyle = 'rgba(67,111,57,.48)'
            ctx.beginPath(); ctx.ellipse(leafX - 2, leafY, 2.2, 1.25, -.35, 0, Math.PI * 2); ctx.fill()
            ctx.beginPath(); ctx.ellipse(leafX + 1.5, leafY - 1, 2.1, 1.2, .38, 0, Math.PI * 2); ctx.fill()
            if (terrain === 'meadow' && detail > .86) {
              ctx.fillStyle = 'rgba(239,221,170,.86)'
              ctx.beginPath(); ctx.arc(leafX + 1, leafY - 4, 1.25, 0, Math.PI * 2); ctx.fill()
              ctx.fillStyle = 'rgba(190,150,84,.76)'
              ctx.beginPath(); ctx.arc(leafX + 1, leafY - 4, .48, 0, Math.PI * 2); ctx.fill()
            }
          }
          if (detail < .055) {
            ctx.strokeStyle = 'rgba(122,106,68,.20)'
            ctx.lineWidth = .85
            ctx.beginPath(); ctx.moveTo(detailX - 4, detailY + 1); ctx.quadraticCurveTo(detailX, detailY - 2, detailX + 3, detailY); ctx.stroke()
          }
        } else if (terrain === 'hill' && seeded(current.seed, x, y, 64) > .90) {
          ctx.fillStyle = 'rgba(44,49,38,.18)'; ctx.beginPath(); ctx.ellipse(p.x + 4, p.y + 1, 5, 2, -.2, 0, Math.PI * 2); ctx.fill()
          ctx.fillStyle = 'rgba(204,196,160,.26)'; ctx.beginPath(); ctx.moveTo(p.x - 4, p.y + 1); ctx.lineTo(p.x - 1, p.y - 4); ctx.lineTo(p.x + 2, p.y); ctx.closePath(); ctx.fill()
        } else if (terrain === 'shore') {
          const coastDetail = seeded(current.seed, x, y, 76)
          const coastX = p.x + (seeded(current.seed, x, y, 77) - .5) * 27
          if (coastDetail > .43) {
            ctx.fillStyle = 'rgba(220,209,169,.30)'
            ctx.beginPath(); ctx.ellipse(coastX, p.y + 1, 5 + coastDetail * 3, 1.4, -.12, 0, Math.PI * 2); ctx.fill()
            ctx.fillStyle = 'rgba(150,145,125,.42)'
            ctx.beginPath(); ctx.ellipse(coastX - 4, p.y - 1, 2.2, 1.1, .22, 0, Math.PI * 2); ctx.ellipse(coastX + 4, p.y + 1, 1.8, 1, -.2, 0, Math.PI * 2); ctx.fill()
          }
          if (coastDetail > .76) {
            ctx.strokeStyle = 'rgba(103,135,91,.46)'; ctx.lineWidth = 1.15; ctx.lineCap = 'round'
            ctx.beginPath(); ctx.moveTo(coastX - 3, p.y + 3); ctx.quadraticCurveTo(coastX - 5, p.y - 3, coastX - 7, p.y - 8); ctx.moveTo(coastX + 2, p.y + 3); ctx.quadraticCurveTo(coastX + 4, p.y - 2, coastX + 7, p.y - 6); ctx.stroke()
          }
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

    // Distinct large-scale landmarks sit above the ground wash and below foreground props.
    drawRegionalLandmarks(ctx, current.seed, renderMinX, renderMinY, renderMaxX, renderMaxY)

    // Neighbor-aware tile colors now create continuous terrain transitions.

    // Fill the clearing and forest edges with the existing approved environment art.
    // These details are deterministic for a world seed and remain purely visual.
    for (let y = Math.max(1, renderMinY); y <= Math.min(MAP_H - 2, renderMaxY); y += 1) {
      for (let x = Math.max(1, renderMinX); x <= Math.min(MAP_W - 2, renderMaxX); x += 1) {
        const key = `${x},${y}`
        const terrain = terrainAt(x, y, current.seed)
        if (!occupiedTiles.has(key)) {
          const p = iso(x, y)
          if ((terrain === 'shore' || terrain === 'hill' || terrain === 'desert') && seeded(current.seed, x, y, 1224) > .94) {
            const size = 17 + seeded(current.seed, x, y, 1225) * 7
            ctx.save()
            ctx.translate(p.x + (seeded(current.seed, x, y, 1226) - .5) * 12, p.y + 3)
            const perspective = worldPerspective(y) * (size / 22)
            ctx.scale(perspective, perspective)
            ctx.globalAlpha = .84
            drawProceduralRock(ctx, 'stone')
            ctx.restore()
          }
        }
      }
    }
    for (const tree of scenicTreePoints) {
      const p = iso(tree.x, tree.y)
      const sway = Math.sin(animationTimeRef.current / 1650 + tree.x * .8 + tree.y) * 1.05
      ctx.save()
      ctx.translate(p.x + sway, p.y - 3)
      const perspective = worldPerspective(tree.y) * .82
      ctx.scale(perspective, perspective)
      ctx.rotate(Math.sin(animationTimeRef.current / 2100 + tree.x + tree.y) * .012)
      const treeVariant = Math.floor(seeded(current.seed, tree.x, tree.y, 18031) * 3)
      drawProceduralTree(ctx, current.season, sway, .84, treeVariant)
      ctx.restore()
    }

    // Small butterflies drift over meadows in spring and summer; they can be approached and observed.
    if (current.season === '봄' || current.season === '여름') {
      for (let i = 0; i < 1; i += 1) {
        const butterfly = ambientButterflyPosition(current.seed, i, animationTimeRef.current)
        const butterflyBefore = ambientButterflyPosition(current.seed, i, animationTimeRef.current - 140)
        const butterflyAfter = ambientButterflyPosition(current.seed, i, animationTimeRef.current + 140)
        if (!butterfly || !butterflyBefore || !butterflyAfter) continue
        const { x: bx, y: by } = butterfly.screen
        const phase = butterfly.phase
        ctx.save(); ctx.translate(bx, by)
        applyCreatureHeading(ctx, butterflyAfter.screen.x - butterflyBefore.screen.x, butterflyAfter.screen.y - butterflyBefore.screen.y)
        ctx.rotate(Math.sin(phase) * .06)
        drawButterflyRig(ctx, animationTimeRef.current + phase * 17, 'butterfly', .9)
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
      for (let i = 0; i < 3; i += 1) {
        const bird = ambientBirdPosition(current.seed, i, animationTimeRef.current)
        const birdBefore = ambientBirdPosition(current.seed, i, animationTimeRef.current - 140).screen
        const birdAfter = ambientBirdPosition(current.seed, i, animationTimeRef.current + 140).screen
        const { x, y } = bird.screen
        ctx.save()
        ctx.translate(x, y + Math.sin(bird.phase * .7) * 1.6)
        applyCreatureHeading(ctx, birdAfter.x - birdBefore.x, birdAfter.y - birdBefore.y)
        ctx.shadowColor = 'rgba(22,31,26,.25)'; ctx.shadowBlur = 4; ctx.shadowOffsetY = 2
        drawBirdRig(ctx, animationTimeRef.current + bird.phase * 28, 'sparrow', 1 + (i % 2) * .08, false)
        ctx.shadowBlur = 0; ctx.shadowOffsetY = 0
        ctx.restore()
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
      ctx.shadowColor = 'rgba(71,53,34,.20)'; ctx.shadowBlur = 5; ctx.strokeStyle = 'rgba(113,83,52,.50)'; ctx.lineWidth = 17; ctx.stroke()
      ctx.shadowBlur = 0; ctx.strokeStyle = 'rgba(190,157,111,.46)'; ctx.lineWidth = 13; ctx.stroke()
      ctx.strokeStyle = 'rgba(230,205,161,.22)'; ctx.lineWidth = 1.5; ctx.stroke()
      ctx.restore()
    }

    // Resources.
    for (const node of visibleNodes) {
      if (node.amount <= 0) continue
      if ((node.kind === 'copper' || node.kind === 'tin') && current.era === '신석기 정착기') continue
      if (node.kind === 'iron' && current.era !== '초기 철기') continue
      const deerFriend = node.kind === 'deer' && (current.natureBonds?.includes('deer') ?? false)
      const nearestDeerCompanion = deerFriend
        ? current.units
          .filter((unit) => unit.id === 'aru' || unit.id === 'ara')
          .map((unit) => visualUnitsRef.current[unit.id] ?? unit)
          .sort((a, b) => Math.hypot(a.x - node.x, a.y - node.y) - Math.hypot(b.x - node.x, b.y - node.y))[0]
        : undefined
      const deerMotion = node.kind === 'deer'
        ? deerVisualMotion(node, animationTimeRef.current, nearestDeerCompanion)
        : null
      const renderX = deerMotion?.x ?? node.x
      const renderY = deerMotion?.y ?? node.y
      const p = iso(renderX, renderY)
      ctx.save(); ctx.translate(p.x, p.y - 3)
      const nodePerspective = worldPerspective(renderY)
      ctx.scale(nodePerspective, nodePerspective)
      if (node.kind === 'tree') {
        const sway = Math.sin(animationTimeRef.current / 1500 + node.x * .8 + node.y) * .7
        const treeVariant = Math.floor(seeded(current.seed, node.x, node.y, 18031) * 3)
        drawProceduralTree(ctx, current.season, sway, 1, treeVariant)
      } else if (node.kind === 'berry') {
        ctx.fillStyle = '#476a3b'; ctx.beginPath(); ctx.ellipse(0, 0, 9, 5, 0, 0, Math.PI * 2); ctx.fill()
        for (const [x, y] of [[-5,-2],[1,-4],[5,0],[-1,2]] as number[][]) { ctx.fillStyle = '#a64d50'; ctx.beginPath(); ctx.arc(x,y,1.8,0,Math.PI*2); ctx.fill() }
      } else if (node.kind === 'deer') {
        const deerTime = animationTimeRef.current / 1000 + node.x * .71 + node.y
        const grazing = Math.sin(deerTime * .42) > .48
        const step = (deerMotion?.stride ?? Math.sin(deerTime * 3.2)) * (grazing ? .28 : 1.25)
        const headDip = grazing ? 4 + Math.max(0, Math.sin(deerTime * 2.1)) * 1.7 : Math.sin(deerTime * .8) * .45
        ctx.save()
        applyCreatureHeading(ctx, deerMotion?.screenDx ?? 1, deerMotion?.screenDy ?? 0)
        ctx.translate(0, -(deerMotion?.bob ?? 0))
        ctx.rotate(deerMotion?.moving ? Math.sin(deerTime * 2.4) * .018 : 0)
        drawDeerRig(ctx, animationTimeRef.current + node.x * 120, deerMotion?.moving ? step : step * .18, deerMotion?.bondedClose ? 2.6 + Math.sin(deerTime * .6) * .5 : headDip, false)
        if (deerMotion?.bondedClose) {
          ctx.fillStyle = '#ffe2a1'; ctx.font = 'bold 9px sans-serif'; ctx.textAlign = 'center'; ctx.fillText('♥', 15, -38 + Math.sin(deerTime) * 1.4)
        }
        ctx.restore()
      } else if (node.kind === 'stone' || node.kind === 'clay' || node.kind === 'copper' || node.kind === 'tin' || node.kind === 'iron') {
        drawProceduralRock(ctx, node.kind)
      } else if (node.kind === 'fiber') {
        const sway = Math.sin(animationTimeRef.current / 820 + node.x * .7 + node.y) * .8
        const grassColors = ['#6e944b', '#9eb56b', '#4f7b45', '#b2bd78']
        ctx.lineCap = 'round'
        for (let blade = 0; blade < 7; blade += 1) {
          const bx = -10 + blade * 3.1
          const height = 8 + seeded(current.seed, node.x + blade, node.y, 7721) * 10
          ctx.strokeStyle = grassColors[blade % grassColors.length]
          ctx.lineWidth = blade % 3 === 0 ? 2.1 : 1.35
          ctx.beginPath(); ctx.moveTo(bx, 5); ctx.quadraticCurveTo(bx - 2 + sway, -height * .55, bx + (blade - 3) * .9 + sway, -height); ctx.stroke()
        }
        ctx.fillStyle = 'rgba(225,208,146,.8)'
        for (const [x, y] of [[-5,-9],[4,-12],[8,-6]] as number[][]) { ctx.beginPath(); ctx.arc(x, y, 1.15, 0, Math.PI * 2); ctx.fill() }
      } else if (node.kind === 'fish') {
        ctx.fillStyle = 'rgba(206,228,205,.7)'; ctx.beginPath(); ctx.ellipse(0, 0, 6, 2.5, 0, 0, Math.PI * 2); ctx.fill(); ctx.beginPath(); ctx.moveTo(-5,0); ctx.lineTo(-10,-3); ctx.lineTo(-10,3); ctx.closePath(); ctx.fill()
      }
      ctx.restore()

    }

    // Depth-sorted scene props and characters. Each object is painted according to
    // its ground contact point, so a friend can pass behind a hut or in front of a tree.
    const sceneUnits = current.units.filter((unit) => unit.id !== 'player' && unit.x >= renderMinX - 2 && unit.x <= renderMaxX + 2 && unit.y >= renderMinY - 2 && unit.y <= renderMaxY + 2).sort((a, b) => a.y - b.y)
    const depthItems: Array<{ depth: number; order: number; draw: () => void }> = []

    // Props are preplanned in habitat clusters and only the visible slice is depth-sorted.
    const scenicProps = scenicPropMarkers.filter((prop) =>
      prop.x >= renderMinX - 3 && prop.x <= renderMaxX + 3 &&
      prop.y >= renderMinY - 4 && prop.y <= renderMaxY + 3
    )
    for (const prop of scenicProps) {
      depthItems.push({
        depth: prop.y,
        order: 1,
        draw: () => drawScenicProp(ctx, prop, current.seed, animationTimeRef.current, current.season, worldArtRef.current),
      })
    }

    // Today's small seasonal scene is a real, animated vignette on the map.
    if (dailyMomentPoint.x >= renderMinX - 3 && dailyMomentPoint.x <= renderMaxX + 3 && dailyMomentPoint.y >= renderMinY - 3 && dailyMomentPoint.y <= renderMaxY + 3) {
      depthItems.push({
        depth: dailyMomentPoint.y,
        order: 1.55,
        draw: () => drawDailyMomentScene(ctx, dailyMoment.id, dailyMomentPoint, animationTimeRef.current, current.season),
      })
    }

    for (const marker of natureMarkers) {
      const position=natureMarkerPosition(marker,animationTimeRef.current)
      if(position.x<renderMinX||position.x>renderMaxX||position.y<renderMinY||position.y>renderMaxY)continue
      const movingMarker={...marker,...position,bonded:(current.natureBonds??[]).includes(marker.species)}
      const markerBefore = iso(...Object.values(natureMarkerPosition(marker, animationTimeRef.current - 150)) as [number, number])
      const markerAfter = iso(...Object.values(natureMarkerPosition(marker, animationTimeRef.current + 150)) as [number, number])
      const movementVector = { x: markerAfter.x - markerBefore.x, y: markerAfter.y - markerBefore.y }
      const nearestCompanion = sceneUnits
        .map((unit) => visualUnitsRef.current[unit.id] ?? unit)
        .sort((a, b) => Math.hypot(a.x - position.x, a.y - position.y) - Math.hypot(b.x - position.x, b.y - position.y))[0]
      const markerBonded = (current.natureBonds ?? []).includes(marker.species)
      const isBondableBirdOrMammal = ['bird','sparrow','magpie','kingfisher','heron','egret','crane','owl','woodpecker','pheasant','swallow','blackSwan','crimsonPheasant','snowyOwl','whiteStag','riverOtter','silverFox','mountainCat'].includes(marker.species)
      const reactionRadius = markerBonded && isBondableBirdOrMammal ? 8
        : ['bird','sparrow','magpie','kingfisher','heron','egret','crane','owl','woodpecker','pheasant','swallow','blackSwan','crimsonPheasant','snowyOwl'].includes(marker.species) ? 3.8
          : ['butterfly','swallowtail','monarch','blueMorpho','redAdmiral','peacockButterfly','whiteButterfly','moonMoth','pearlButterfly'].includes(marker.species) ? 5.2
            : ['whiteStag','riverOtter','silverFox','mountainCat'].includes(marker.species) ? 5.5 : 0
      const nearbyCompanion = nearestCompanion && reactionRadius > 0 && Math.hypot(nearestCompanion.x - position.x, nearestCompanion.y - position.y) < reactionRadius
        ? { x: nearestCompanion.x, y: nearestCompanion.y }
        : undefined
      depthItems.push({depth:movingMarker.y,order:1.7,draw:()=>drawNatureMarker(ctx,movingMarker,worldArtRef.current,animationTimeRef.current,current.season,nearbyCompanion,movementVector)})
    }

    for (const building of current.buildings) {
      if (building.x < renderMinX || building.x > renderMaxX || building.y < renderMinY || building.y > renderMaxY) continue
      depthItems.push({ depth: building.y, order: 0, draw: () => {
        drawBuilding(ctx, building)
      } })
    }

    for (const garden of (current.gardens ?? [])) {
      if (garden.x < renderMinX || garden.x > renderMaxX || garden.y < renderMinY || garden.y > renderMaxY) continue
      depthItems.push({
        depth: garden.y,
        order: 1,
        draw: () => drawLivingGarden(ctx, garden, current.seed, animationTimeRef.current, current.season, getDayPhase(current.tick), worldArtRef.current.flower),
      })
    }

    for (const animal of ambientAnimals) {
      const animalPoint = ambientAnimalPosition(animal, animationTimeRef.current)
      const nearestCompanion = sceneUnits
        .map((unit) => visualUnitsRef.current[unit.id] ?? unit)
        .sort((a, b) => Math.hypot(a.x - animalPoint.x, a.y - animalPoint.y) - Math.hypot(b.x - animalPoint.x, b.y - animalPoint.y))[0]
      const bonded = (current.natureBonds ?? []).includes(animal.species)
      const reactionRadius = bonded ? 8.5 : animal.species === 'rabbit' ? 4.8 : 5.8
      const nearbyCompanion = nearestCompanion && Math.hypot(nearestCompanion.x - animalPoint.x, nearestCompanion.y - animalPoint.y) < reactionRadius
        ? { x: nearestCompanion.x, y: nearestCompanion.y }
        : undefined
      depthItems.push({ depth: animalPoint.y, order: 2, draw: () => drawAmbientAnimal(ctx, animal, animationTimeRef.current, worldArtRef.current[animal.species], nearbyCompanion, bonded) })
    }
    for (const unit of sceneUnits) {
      const visual = visualUnitsRef.current[unit.id] ?? unit
      const nearbyWildlife = [
        ...ambientAnimals.map((animal) => ambientAnimalPosition(animal, animationTimeRef.current)),
        ...natureMarkers
          .filter((marker) => ['rabbit','squirrel','whiteStag','riverOtter','silverFox','mountainCat','bird','sparrow','magpie','kingfisher','heron','egret','crane','owl','woodpecker','pheasant','swallow','blackSwan','crimsonPheasant','snowyOwl','butterfly','swallowtail','monarch','blueMorpho','redAdmiral','peacockButterfly','whiteButterfly','moonMoth','pearlButterfly'].includes(marker.species))
          .map((marker) => natureMarkerPosition(marker, animationTimeRef.current)),
      ]
      const nearestWildlife = nearbyWildlife
        .sort((a, b) => Math.hypot(a.x - visual.x, a.y - visual.y) - Math.hypot(b.x - visual.x, b.y - visual.y))[0]
      const wildlifeLookDirection = nearestWildlife && Math.hypot(nearestWildlife.x - visual.x, nearestWildlife.y - visual.y) < 5.8
        ? (nearestWildlife.x < visual.x ? -1 : 1) as -1 | 1
        : undefined
      depthItems.push({ depth: visual.y, order: 3, draw: () => drawUnit(ctx, unit, unit.id === current.selectedUnit, wildlifeLookDirection) })
    }
    depthItems.sort((a, b) => a.depth - b.depth || a.order - b.order)
    for (const item of depthItems) item.draw()

    // No raid markers are drawn in the peaceful village mode.

    ctx.restore()

    // The entire world remains visible; there is no exploration fog or vision mask.
    // Repaint only the exact procedural canopy for companions standing behind a tree.
    ctx.save()
    ctx.translate(offsetX, offsetY)
    ctx.scale(scale, scale)
    const drawnTreeCanopies = new Set<string>()
    for (const unit of sceneUnits) {
      const visual = visualUnitsRef.current[unit.id] ?? unit
      for (const node of visibleNodes) {
        if (node.kind !== 'tree' || node.amount <= 0 || drawnTreeCanopies.has(node.id)) continue
        const dx = Math.abs(node.x - visual.x)
        const dy = node.y - visual.y
        if (dy <= .25 || dy > 3 || dx > 1.15) continue
        drawnTreeCanopies.add(node.id)
        const p = iso(node.x, node.y)
        ctx.save()
        ctx.translate(p.x, p.y - 3)
        ctx.scale(worldPerspective(node.y), worldPerspective(node.y))
        const sway = Math.sin(animationTimeRef.current / 1500 + node.x * .8 + node.y) * .7
        const treeVariant = Math.floor(seeded(current.seed, node.x, node.y, 18031) * 3)
        drawProceduralTreeCanopy(ctx, current.season, sway, 1, treeVariant)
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
        const treeVariant = Math.floor(seeded(current.seed, tree.x, tree.y, 18031) * 3)
        drawProceduralTreeCanopy(ctx, current.season, sway, .84, treeVariant)
        ctx.restore()
      }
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
    const tint = phase === '밤' ? 'rgba(22,34,57,.34)' : phase === '저녁' ? 'rgba(218,151,94,.10)' : phase === '새벽' ? 'rgba(143,176,184,.10)' : phase === '아침' ? 'rgba(240,196,126,.055)' : 'rgba(255,231,176,.015)'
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
      if (weather === 'rainy') {
        const rainTime = animationTimeRef.current
        ctx.strokeStyle = phase === '밤' ? 'rgba(196,219,237,.70)' : 'rgba(226,246,243,.78)'
        ctx.lineWidth = 1.15
        ctx.lineCap = 'round'
        for (let drop = 0; drop < 142; drop += 1) {
          const seedX = seeded(current.seed, drop, 31, 7811) * width
          const seedY = seeded(current.seed, drop, 37, 7812) * height
          const speed = reduceSkyMotion ? 55 : 180 + seeded(current.seed, drop, 41, 7813) * 190
          const y = (seedY + rainTime / 1000 * speed) % (height + 36) - 18
          const x = (seedX - rainTime / 1000 * 24 + width) % width
          const length = 9 + seeded(current.seed, drop, 43, 7814) * 8
          ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x - 3.5, y + length); ctx.stroke()
        }
      }
      ctx.restore()
    }
    if (phase === '밤') {
      for(let i=0;i<104;i++){
        const sx=seeded(current.seed,i,2,511)*width
        const sy=10+seeded(current.seed,i,5,512)*Math.min(height*.48,260)
        const twinkle=.34+seeded(current.seed,i,8,513)*.42+Math.sin(animationTimeRef.current/760+i*1.7)*.10
        ctx.save();ctx.fillStyle=`rgba(255,246,218,${Math.max(.18,Math.min(.92,twinkle))})`
        if(i%9===0){ctx.shadowColor='#e5efff';ctx.shadowBlur=8}
        ctx.beginPath();ctx.arc(sx,sy,.9+seeded(current.seed,i,11,514)*1.05,0,Math.PI*2);ctx.fill()
        if(i%13===0){ctx.strokeStyle=`rgba(255,247,221,${twinkle*.7})`;ctx.lineWidth=.8;ctx.beginPath();ctx.moveTo(sx-3,sy);ctx.lineTo(sx+3,sy);ctx.moveTo(sx,sy-3);ctx.lineTo(sx,sy+3);ctx.stroke()}
        ctx.restore()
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

    // Opaque lower-left minimap: terrain is cached by world and season, then update
    // companion markers and the current camera viewport on every frame.
    const minimap = minimapRef.current
    if (minimap) {
      const miniWidth = 144, miniHeight = 108
      const miniDpr = Math.min(window.devicePixelRatio || 1, 2)
      if (minimap.width !== miniWidth * miniDpr || minimap.height !== miniHeight * miniDpr) {
        minimap.width = miniWidth * miniDpr
        minimap.height = miniHeight * miniDpr
      }
      let base = minimapBaseRef.current
      if (!base || base.seed !== current.seed || base.season !== current.season) {
        const baseCanvas = document.createElement('canvas')
        baseCanvas.width = 130; baseCanvas.height = 100
        const baseCtx = baseCanvas.getContext('2d')
        if (baseCtx) {
          for (let my = 0; my < 100; my += 1) for (let mx = 0; mx < 130; mx += 1) {
            const terrain = terrainAt(Math.min(MAP_W - 1, mx * 2), Math.min(MAP_H - 1, my * 2), current.seed)
            baseCtx.fillStyle = tileColor(terrain, .75, current.season)
            baseCtx.fillRect(mx, my, 1, 1)
          }
          base = { seed: current.seed, season: current.season, canvas: baseCanvas }
          minimapBaseRef.current = base
        }
      }
      const miniCtx = minimap.getContext('2d')
      if (miniCtx && base) {
        miniCtx.setTransform(miniDpr, 0, 0, miniDpr, 0, 0)
        miniCtx.clearRect(0, 0, miniWidth, miniHeight)
        miniCtx.fillStyle = 'rgba(23,34,27,.98)'; miniCtx.fillRect(0, 0, miniWidth, miniHeight)
        miniCtx.strokeStyle = 'rgba(239,225,185,.82)'; miniCtx.lineWidth = 1
        miniCtx.strokeRect(.5, .5, miniWidth - 1, miniHeight - 1)
        miniCtx.drawImage(base.canvas,7,7,130,94)
        // The minimap shows the complete world and every resource/building at all times.
        for (const resource of current.nodes) {
          if (resource.amount <= 0) continue
          const px = 7 + resource.x / MAP_W * 130
          const py = 7 + resource.y / MAP_H * 94
          if (resource.kind === 'tree') miniCtx.fillStyle = '#365b35'
          else if (resource.kind === 'fiber') miniCtx.fillStyle = '#b8ca80'
          else if (resource.kind === 'deer') miniCtx.fillStyle = '#d7a574'
          else if (resource.kind === 'berry') miniCtx.fillStyle = '#a98fba'
          else continue
          miniCtx.fillRect(px, py, resource.kind === 'deer' ? 2 : 1.2, resource.kind === 'deer' ? 2 : 1.2)
        }
        for (const building of current.buildings) {
          miniCtx.fillStyle = building.progress >= 100 ? '#f3d79a' : '#ba9864'
          const px = 7 + building.x / MAP_W * 130
          const py = 7 + building.y / MAP_H * 94
          miniCtx.fillRect(px - 1.2, py - 1.2, 3, 3)
        }
        for (const companion of current.units.filter((unit) => unit.id === 'aru' || unit.id === 'ara')) {
          miniCtx.fillStyle = companion.id === 'aru' ? '#fff1c7' : '#ecacb0'
          miniCtx.beginPath(); miniCtx.arc(7 + companion.x / MAP_W * 130, 7 + companion.y / MAP_H * 94, 2.5, 0, Math.PI * 2); miniCtx.fill()
        }
        // Invert the isometric transform at the four screen corners so the
        // viewport rectangle follows the real camera rather than pixel units.
        const screenCorners = [
          [worldLeft, worldTop], [worldRight, worldTop],
          [worldLeft, worldBottom], [worldRight, worldBottom],
        ]
        const tileCorners = screenCorners.map(([ix, iy]) => ({
          x: ix / TILE_W + iy / DEPTH_STEP,
          y: iy / DEPTH_STEP - ix / TILE_W,
        }))
        const minTileX = Math.max(0, Math.min(...tileCorners.map((point) => point.x)))
        const minTileY = Math.max(0, Math.min(...tileCorners.map((point) => point.y)))
        const maxTileX = Math.min(MAP_W, Math.max(...tileCorners.map((point) => point.x)))
        const maxTileY = Math.min(MAP_H, Math.max(...tileCorners.map((point) => point.y)))
        const left = minTileX / MAP_W
        const top = minTileY / MAP_H
        const viewW = Math.max(0, (maxTileX - minTileX) / MAP_W)
        const viewH = Math.max(0, (maxTileY - minTileY) / MAP_H)
        miniCtx.fillStyle = 'rgba(255,246,216,.12)'; miniCtx.strokeStyle = '#fff6d8'; miniCtx.lineWidth = 1.35
        miniCtx.fillRect(7 + left * 130, 7 + top * 94, Math.max(3, viewW * 130), Math.max(3, viewH * 94))
        miniCtx.strokeRect(7 + left * 130, 7 + top * 94, Math.max(3, viewW * 130), Math.max(3, viewH * 94))
      }
    }
  }, [ambientAnimals, cameraZoom, cameraPanVersion, dailyMoment.id, dailyMomentPoint, mapOverview, natureMarkers, scenicTreeMarkers, villageRoads])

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
      const paintInterval = visibleTileCount > MAP_W * MAP_H * .65 ? 85 : visibleTileCount > 6500 ? 48 : 32
      if (now - lastPaint < paintInterval) return
      lastPaint = now
      const latest = stateRef.current
      const activePlay = !paused && !kidPanelOpen && !mapOverview && !natureEncounter && !buildingEncounter && document.visibilityState === 'visible'
      if (activePlay) {
        const pressed = keysPressedRef.current
        let moveX = (pressed.has('d') || pressed.has('arrowright') ? 1 : 0) - (pressed.has('a') || pressed.has('arrowleft') ? 1 : 0)
        let moveY = (pressed.has('s') || pressed.has('arrowdown') ? 1 : 0) - (pressed.has('w') || pressed.has('arrowup') ? 1 : 0)
        const keyboardDirection = cardinalDirection(moveX, moveY)
        moveX = keyboardDirection.x
        moveY = keyboardDirection.y
        if (Math.hypot(moveX, moveY) < .2) {
          const stick = joystickRef.current
          const stickDirection = cardinalDirection(stick.x, stick.y, .25)
          moveX = stickDirection.x
          moveY = stickDirection.y
        }
        if ((Math.abs(moveX) > .25 || Math.abs(moveY) > .25) && now - lastKeyboardStepRef.current > KEYBOARD_STEP_INTERVAL_MS) {
          const active = latest.units.find((unit) => unit.id === latest.selectedUnit)
          if (active && (active.order === 'idle' || active.order === 'move')) {
            const target = { x: active.x + Math.sign(moveX), y: active.y + Math.sign(moveY) }
            if (target.x >= 1 && target.y >= 1 && target.x < MAP_W - 1 && target.y < MAP_H - 1) {
              setGame((state) => steerUnit(state, state.selectedUnit, target))
              lastKeyboardStepRef.current = now
            }
          }
        }
        const previousFrame = lastActiveFrameRef.current
        const frameDelta = previousFrame === null ? 0 : Math.min(120, Math.max(0, now - previousFrame))
        if (previousFrame !== null) activePlayTimeRef.current += frameDelta
        lastActiveFrameRef.current = now
        // Simulation visuals deliberately advance at about half real time.
        animationTimeRef.current += frameDelta * VISUAL_TIME_SCALE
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
        visual.x += dx * .18
        visual.y += dy * .18
        if (Math.abs(dx) < .02) visual.x = unit.x
        if (Math.abs(dy) < .02) visual.y = unit.y
      }
      const pendingBuilding = pendingBuildingVisitRef.current
       if (pendingBuilding) {
         const building = latest.buildings.find((item) => item.id === pendingBuilding.buildingId)
         const active = latest.units.find((unit) => unit.id === pendingBuilding.characterId)
         if (!building || Date.now() > pendingBuilding.expiresAt) {
           pendingBuildingVisitRef.current = null
           setToast('건물에 가는 길을 잠시 찾지 못했어요.')
         } else if (active && Math.abs(active.x - building.x) + Math.abs(active.y - building.y) <= 2.2 && active.path.length === 0) {
           pendingBuildingVisitRef.current = null
           const alreadyVisited = (latest.visitedBuildings ?? []).includes(building.id)
           setBuildingEncounter({ buildingId: building.id, kind: building.kind, characterId: pendingBuilding.characterId, alreadyVisited })
           if (!alreadyVisited) setGame((state) => recordBuildingVisit(state, building.id))
         }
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
              recorded: canRecord,
              rare: pendingObservation.rare,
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
  }, [drawWorld, paused, kidPanelOpen, mapOverview, natureEncounter, buildingEncounter])

  function drawBuilding(ctx: CanvasRenderingContext2D, building: Building) {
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
    if (building.progress < 100) {
      ctx.strokeStyle = 'rgba(104,75,45,.86)'; ctx.lineWidth = 2.3; ctx.lineCap = 'round'
      ctx.beginPath(); ctx.moveTo(-30, 6); ctx.lineTo(-25, -34); ctx.moveTo(30, 6); ctx.lineTo(25, -34)
      ctx.moveTo(-27,-22); ctx.lineTo(27,-22); ctx.moveTo(-24,-8); ctx.lineTo(24,-8); ctx.stroke()
      ctx.fillStyle = 'rgba(28,35,27,.78)'; ctx.beginPath(); ctx.roundRect(-25,-52,50,8,4); ctx.fill()
      ctx.fillStyle = '#e4b86f'; ctx.beginPath(); ctx.roundRect(-23,-50,46 * progress,4,2); ctx.fill()
      ctx.fillStyle = '#fff2d8'; ctx.font = 'bold 8px sans-serif'; ctx.textAlign = 'center'
      ctx.fillText(`건설 ${Math.round(building.progress)}%`, 0, -57)
    }
    ctx.restore()
  }

  function drawUnit(ctx: CanvasRenderingContext2D, unit: Unit, selected: boolean, wildlifeLookDirection?: -1 | 1) {
    const visual = visualUnitsRef.current[unit.id] ?? unit
    const moving = Math.abs(unit.x - visual.x) + Math.abs(unit.y - visual.y) > .035 || unit.path.length > 0
    // Keep the siblings visually distinct in every pose. The small screen-space
    // offset prevents their tall sprites from merging without changing walk paths.
    const pairOffset = unit.id === 'aru' ? -.72 : unit.id === 'ara' ? .72 : 0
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
    let labelY = -67
    let bubbleY = -88
    if (unit.id === 'aru' || unit.id === 'ara') {
      // Both siblings share one pose-selection and rendering pipeline. Ara's
      // pose files can be added later without changing the renderer.
      const idlePoses = ['idle', 'look-left', 'idle', 'look-right', 'idle', 'confident']
      const idlePose = idlePoses[Math.floor(animationTimeRef.current / 7800) % idlePoses.length]
      const dailyMomentPoses = [facing < 0 ? 'look-left' : 'look-right', 'inspect', 'sit']
      const dailyMomentPose = dailyMomentPoses[Math.floor(animationTimeRef.current / 4200 + (unit.id === 'ara' ? 1 : 0)) % dailyMomentPoses.length]
      const spriteKey = moving
        ? (Math.floor(animationTimeRef.current / 180) % 2 === 0 ? 'walk-a' : 'walk-b')
        : unit.companionTask === 'daily_moment'
          ? dailyMomentPose
          : unit.companionTask === 'playful_chat'
            ? (Math.floor(animationTimeRef.current / 1900 + (unit.id === 'ara' ? 1 : 0)) % 2 === 0 ? 'wave' : 'confident')
            : unit.companionTask === 'wildlife_watch' || unit.companionTask === 'flower_pause'
              ? (Math.floor(animationTimeRef.current / 3200 + (unit.id === 'ara' ? 1 : 0)) % 2 === 0 ? 'inspect' : 'look-left')
              : unit.ambientText && (unit.ambientUntilTick ?? -1) >= stateRef.current.tick
            ? 'wave'
            : unit.order === 'sleep' || unit.companionTask === 'hearth_chat'
              ? 'sit'
              : unit.order === 'hunt' || unit.companionTask === 'garden_care'
                ? 'inspect'
                : unit.companionTask === 'nature_walk'
                  ? 'look-left'
                  : wildlifeLookDirection
                    ? (wildlifeLookDirection < 0 ? 'look-left' : 'look-right')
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
    // During a shared nature visit, Aru and Ara take turns speaking so their
    // speech bubbles never collide above the nearby characters.
    const dailyMomentSpeaker = Math.floor(animationTimeRef.current / 3000) % 2 === 0 ? 'aru' : 'ara'
    const speechIsCurrent = Boolean(unit.ambientText && (unit.ambientUntilTick ?? -1) >= stateRef.current.tick)
    const isSharedConversation = unit.companionTask === 'daily_moment' || unit.companionTask === 'playful_chat'
    const isNaturePause = unit.companionTask === 'wildlife_watch' || unit.companionTask === 'flower_pause'
    const showSpeechBubble = speechIsCurrent && (isSharedConversation ? unit.id === dailyMomentSpeaker : isNaturePause ? true : selected || (unit.id !== 'aru' && unit.id !== 'ara'))
    if (showSpeechBubble && unit.ambientText) {
      // The character sprite itself is mirrored to face left. Cancel that transform
      // for Korean text so the name or speech never appears backwards.
      ctx.save()
      if (facing < 0) ctx.scale(-1, 1)
      const bubbleText = unit.ambientText.length > 19 ? `${unit.ambientText.slice(0, 18)}…` : unit.ambientText
      ctx.font = '7px sans-serif'
      const bubbleWidth = Math.min(112, Math.max(54, ctx.measureText(bubbleText).width + 14))
      ctx.fillStyle = 'rgba(255,250,235,.96)'; ctx.strokeStyle = 'rgba(103,83,59,.55)'; ctx.lineWidth = .8
      ctx.beginPath(); ctx.roundRect(-bubbleWidth / 2, bubbleY, bubbleWidth, 16, 5); ctx.fill(); ctx.stroke()
      ctx.beginPath(); ctx.moveTo(-3, bubbleY + 16); ctx.lineTo(1, bubbleY + 20); ctx.lineTo(4, bubbleY + 16); ctx.closePath(); ctx.fill(); ctx.stroke()
      ctx.fillStyle = '#514534'; ctx.textAlign = 'center'; ctx.fillText(bubbleText, 0, bubbleY + 11)
      ctx.restore()
    }
    ctx.restore()
  }

  function handleCanvasPointerDown(event: ReactPointerEvent<HTMLCanvasElement>) {
    if (event.pointerType !== 'touch') {
      cameraDragRef.current = { pointerId: event.pointerId, x: event.clientX, y: event.clientY, startX: event.clientX, startY: event.clientY, moved: false }
      try { event.currentTarget.setPointerCapture(event.pointerId) } catch { /* Optional capture. */ }
      return
    }
    const pointers = canvasPointersRef.current
    pointers.set(event.pointerId, { x: event.clientX, y: event.clientY })
    try { event.currentTarget.setPointerCapture(event.pointerId) } catch { /* Optional capture. */ }
    if (pointers.size === 2) {
      const [a, b] = [...pointers.values()]
      pinchStartRef.current = {
        distance: Math.hypot(a.x - b.x, a.y - b.y),
        zoom: cameraZoomRef.current,
        centerX: (a.x + b.x) / 2,
        centerY: (a.y + b.y) / 2,
        panX: cameraPanRef.current.x,
        panY: cameraPanRef.current.y,
      }
      suppressCanvasTapUntilRef.current = Date.now() + 500
    }
  }

  function handleCanvasPointerMove(event: ReactPointerEvent<HTMLCanvasElement>) {
    const drag = cameraDragRef.current
    if (drag && drag.pointerId === event.pointerId) {
      const dx = event.clientX - drag.x
      const dy = event.clientY - drag.y
      if (Math.hypot(event.clientX - drag.startX, event.clientY - drag.startY) > 3 || drag.moved) {
        drag.moved = true
        cameraPanRef.current.x += dx
        cameraPanRef.current.y += dy
        setCameraPanVersion((version) => version + 1)
        suppressCanvasTapUntilRef.current = Date.now() + 500
      }
      drag.x = event.clientX
      drag.y = event.clientY
      return
    }
    const pointers = canvasPointersRef.current
    if (!pointers.has(event.pointerId)) return
    pointers.set(event.pointerId, { x: event.clientX, y: event.clientY })
    if (pointers.size < 2 || mapOverview) return
    const [a, b] = [...pointers.values()]
    const start = pinchStartRef.current
    if (start.distance <= 0) return
    const centerX = (a.x + b.x) / 2
    const centerY = (a.y + b.y) / 2
    const nextZoom = Math.max(MIN_CAMERA_ZOOM, Math.min(1.48, start.zoom * Math.hypot(a.x - b.x, a.y - b.y) / start.distance))
    cameraZoomRef.current = nextZoom
    cameraPanRef.current = { x: start.panX + centerX - start.centerX, y: start.panY + centerY - start.centerY }
    setCameraZoom(nextZoom)
    setCameraPanVersion((version) => version + 1)
    suppressCanvasTapUntilRef.current = Date.now() + 500
  }

  function handleCanvasPointerUp(event: ReactPointerEvent<HTMLCanvasElement>) {
    const drag = cameraDragRef.current
    if (drag && drag.pointerId === event.pointerId) {
      if (drag.moved) suppressCanvasTapUntilRef.current = Date.now() + 500
      cameraDragRef.current = null
      try { if (event.currentTarget.hasPointerCapture(event.pointerId)) event.currentTarget.releasePointerCapture(event.pointerId) } catch { /* Optional capture. */ }
      return
    }
    const pointers = canvasPointersRef.current
    if (pointers.size >= 2) suppressCanvasTapUntilRef.current = Date.now() + 500
    pointers.delete(event.pointerId)
    if (pointers.size < 2) pinchStartRef.current.distance = 0
    try { if (event.currentTarget.hasPointerCapture(event.pointerId)) event.currentTarget.releasePointerCapture(event.pointerId) } catch { /* Optional capture. */ }
  }


  function focusDailyMomentOnMap(message = '오늘의 작은 장면을 지도에서 찾아보세요.') {
    const width = layoutRef.current.width
    const height = layoutRef.current.height
    const scale = layoutRef.current.scale
    const current = stateRef.current
    const focus = current.units.find((unit) => unit.id === current.selectedUnit) ?? current.units.find((unit) => unit.id === 'aru') ?? current.units[0]
    if (!focus || !width || !height || !scale) return
    const visualFocus = visualUnitsRef.current[focus.id] ?? focus
    const focusIso = iso(visualFocus.x, visualFocus.y)
    const targetIso = iso(dailyMomentPoint.x, dailyMomentPoint.y)
    cameraPanRef.current.x = (focusIso.x - targetIso.x) * scale
    cameraPanRef.current.y = (focusIso.y - targetIso.y) * scale
    setMapOverview(false)
    setKidPanelOpen(false)
    setCameraPanVersion((version) => version + 1)
    setToast(message)
  }

  function inviteCompanionsToDailyMoment() {
    const current = stateRef.current
    const next = startDailyMomentVisit(current, dailyMomentPoint)
    if (next === current) return
    const started = next.units.filter((unit) => unit.id === 'aru' || unit.id === 'ara')
      .every((unit) => unit.companionTask === 'daily_moment')
    setGame(next)
    if (!started) {
      setToast(next.log[0] ?? '오늘의 장면으로 가는 길을 찾지 못했어요.')
      return
    }
    focusDailyMomentOnMap('아루와 아라가 오늘의 장면을 향해 함께 걷고 있어요.')
  }

  function handleMinimapClick(event: ReactMouseEvent<HTMLCanvasElement>) {
    event.preventDefault()
    event.stopPropagation()
    const canvas = event.currentTarget
    const rect = canvas.getBoundingClientRect()

    // The minimap bitmap is always drawn at 144x108 logical pixels, while its
    // CSS dimensions shrink on phones. Convert the pointer through the actual
    // content box before translating it into the 130x94 map image rectangle.
    const logicalX = (event.clientX - rect.left - canvas.clientLeft) * 144 / Math.max(1, canvas.clientWidth)
    const logicalY = (event.clientY - rect.top - canvas.clientTop) * 108 / Math.max(1, canvas.clientHeight)
    const mapX = logicalX - 7
    const mapY = logicalY - 7
    if (mapX < 0 || mapY < 0 || mapX > 130 || mapY > 94) return

    const x = (mapX / 130) * MAP_W
    const y = (mapY / 94) * MAP_H
    const width = layoutRef.current.width
    const height = layoutRef.current.height
    const scale = layoutRef.current.scale
    const current = stateRef.current
    const focus = current.units.find((unit) => unit.id === current.selectedUnit) ?? current.units.find((unit) => unit.id === 'aru') ?? current.units[0]
    if (!focus || !width || !height || !scale) return

    // Match the interpolated position used by the follow camera so a minimap
    // click always places the selected map location at the camera focus point.
    const visualFocus = visualUnitsRef.current[focus.id] ?? focus
    const focusIso = iso(visualFocus.x, visualFocus.y)
    const targetIso = iso(Math.min(MAP_W - 0.01, x), Math.min(MAP_H - 0.01, y))
    cameraPanRef.current.x = (focusIso.x - targetIso.x) * scale
    cameraPanRef.current.y = (focusIso.y - targetIso.y) * scale
    setMapOverview(false)
    setCameraPanVersion((version) => version + 1)
  }

  function handleJoystickPointerDown(event: ReactPointerEvent<HTMLDivElement>) {
    event.preventDefault()
    event.stopPropagation()
    joystickRef.current = { pointerId: event.pointerId, x: 0, y: 0 }
    setStickOffset({ x: 0, y: 0 })
    try { event.currentTarget.setPointerCapture(event.pointerId) } catch { /* Optional capture. */ }
  }

  function handleJoystickPointerMove(event: ReactPointerEvent<HTMLDivElement>) {
    if (joystickRef.current.pointerId !== event.pointerId) return
    const rect = event.currentTarget.getBoundingClientRect()
    const radius = Math.min(rect.width, rect.height) * .34
    const rawX = event.clientX - (rect.left + rect.width / 2)
    const rawY = event.clientY - (rect.top + rect.height / 2)
    const length = Math.hypot(rawX, rawY)
    const magnitude = Math.min(1, length / radius)
    const direction = cardinalDirection(rawX, rawY, radius * .16)
    const x = direction.x * magnitude * radius
    const y = direction.y * magnitude * radius
    joystickRef.current = { pointerId: event.pointerId, x: direction.x * magnitude, y: direction.y * magnitude }
    setStickOffset({ x, y })
  }

  function handleJoystickPointerUp(event: ReactPointerEvent<HTMLDivElement>) {
    if (joystickRef.current.pointerId !== event.pointerId) return
    joystickRef.current = { pointerId: null, x: 0, y: 0 }
    setStickOffset({ x: 0, y: 0 })
    try { if (event.currentTarget.hasPointerCapture(event.pointerId)) event.currentTarget.releasePointerCapture(event.pointerId) } catch { /* Optional capture. */ }
  }

  async function playBgmTrack(trackId: BgmTrackId) {
    if (bgmStarting) return
    setSelectedBgmTrack(trackId)
    setBgmStarting(true)
    const previous = bgmControllerRef.current
    bgmControllerRef.current = null
    previous?.stop()
    try {
      const controller = await startImpressionistBgm(trackId, bgmVolume)
      bgmControllerRef.current = controller
      setBgmEnabled(true)
    } catch {
      setBgmEnabled(false)
      setToast('이 브라우저에서는 배경 음악을 재생할 수 없어요.')
    } finally {
      setBgmStarting(false)
    }
  }

  function selectBgmTrack(trackId: BgmTrackId) {
    setSelectedBgmTrack(trackId)
    // When music is already playing, selection immediately crossfades to the new piece.
    if (bgmEnabled) void playBgmTrack(trackId)
  }

  async function toggleGameBgm() {
    if (bgmStarting) return
    if (bgmEnabled) {
      bgmControllerRef.current?.stop()
      bgmControllerRef.current = null
      setBgmEnabled(false)
      return
    }
    await playBgmTrack(selectedBgmTrack)
  }

  async function toggleNatureAmbience() {
    if (ambienceStarting) return
    if (ambienceEnabled) {
      ambienceControllerRef.current?.stop()
      ambienceControllerRef.current = null
      setAmbienceEnabled(false)
      return
    }
    setAmbienceStarting(true)
    try {
      const controller = await startNatureAmbience(ambienceVolume)
      controller.setScene(natureSoundSceneFor(stateRef.current))
      ambienceControllerRef.current = controller
      setAmbienceEnabled(true)
    } catch {
      setToast('이 브라우저에서는 자연 소리를 재생할 수 없어요.')
    } finally {
      setAmbienceStarting(false)
    }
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
    cameraPanRef.current = { x: 0, y: 0 }
    setCameraZoom(1)
    setCameraPanVersion((version) => version + 1)
  }

  function handleCanvasWheel(event: ReactWheelEvent<HTMLCanvasElement>) {
    if (mapOverview) return
    event.preventDefault()
    adjustCameraZoom(event.deltaY < 0 ? .08 : -.08)
  }

  function applyNatureInteraction(action: 'observe' | 'feed' | 'play') {
    if (!natureEncounter) return
    if (action === 'feed' && game.stock.food < 1) {
      setNatureEncounter((current) => current ? { ...current, feedback: '먹이를 나누려면 식량 1개가 필요해요.' } : current)
      return
    }
    const hadBond = (game.natureBonds ?? []).includes(natureEncounter.species)
    const next = interactWithNature(game, natureEncounter.species, action)
    const becameBonded = !hadBond && (next.natureBonds ?? []).includes(natureEncounter.species)
    setGame(next)
    const feedback = becameBonded
      ? '🎉 특별한 우정! 이 동물은 이제 숲의 친구예요. 식량 3, 지식 2, 명성 3을 받았고 지도에 황금빛 하트가 표시됩니다.'
      : action === 'observe'
        ? '조용히 기다리자, 조금씩 경계심을 풀고 있어요.'
        : action === 'feed'
          ? '먹이를 놓고 한 걸음 물러났어요. 친구가 다가오는지 지켜봐요.'
          : '와! 이제 도망가지 않고 먼저 다가와 함께 놀아 줘요.'
    setNatureEncounter((current) => current ? { ...current, feedback } : current)
  }

  function selectPlayCompanion(id: 'aru' | 'ara') {
    pendingAnimalObservationRef.current = null
    setGame((prev) => ({
      ...prev,
      selectedUnit: id,
      // The selected character is player-controlled; the sibling keeps its own schedule.
      calmScene: false,
      autoWork: false,
      companionAutonomy: true,
      units: prev.units.map((unit) => unit.id === id
        ? (unit.order === 'build' && unit.targetId && prev.buildings.some((building) => building.id === unit.targetId && building.progress < 100)
          ? unit
          : { ...unit, path: [], targetId: null, order: 'idle' as const, progress: 0, companionTask: undefined, companionTaskTarget: undefined, ambientText: undefined, ambientUntilTick: undefined })
        : unit),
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
    const clickableUnits = current.units.filter((unit) => unit.id === 'aru' || unit.id === 'ara')
    const clickedUnit = clickableUnits
      .map((unit) => {
        const visual = visualUnitsRef.current[unit.id] ?? unit
        // Match the small lateral offset used by drawUnit so the visible sprite
        // and its touch target stay aligned, even while a companion is walking.
        const pairOffset = unit.id === 'aru' ? -.72 : .72
        const p = iso(visual.x + pairOffset, visual.y)
        const dx = (wx - p.x) / 58
        const dy = (wy - (p.y - 58)) / 66
        return { unit, score: dx * dx + dy * dy }
      })
      // Overlapping touch areas should select the companion nearest the finger,
      // not whichever sprite happened to be drawn last.
      .filter(({ score }) => score <= 1.2)
      .sort((a, b) => a.score - b.score)[0]?.unit
    if (clickedUnit) {
      pendingAnimalObservationRef.current = null
      setMapOverview(false)
      setKidPanelOpen(false)
      selectPlayCompanion(clickedUnit.id as 'aru' | 'ara')
      setToast(`${clickedUnit.name} 선택됨 · ${clickedUnit.order === 'idle' ? '대기 중' : clickedUnit.order === 'hunt' ? '동물 친구 구경 중' : clickedUnit.order === 'build' ? '건설 중' : '작업 중'}`)
      return
    }
    const selectedForCommand = current.units.find((unit) => unit.id === current.selectedUnit)
    const selectedBuildStillActive = selectedForCommand?.order === 'build' && selectedForCommand.targetId
      ? current.buildings.some((building) => building.id === selectedForCommand.targetId && building.progress < 100)
      : false
    const alternateCompanion = selectedBuildStillActive
      ? current.units.find((unit) => (unit.id === 'aru' || unit.id === 'ara') && unit.id !== selectedForCommand?.id && unit.order !== 'build' && (unit.ageDays ?? 420) >= 48)
      : undefined
    const commandUnitId = alternateCompanion?.id ?? current.selectedUnit
    const commandState = commandUnitId === current.selectedUnit ? current : { ...current, selectedUnit: commandUnitId }
    const clickedBuilding = [...current.buildings].reverse().find((building) => {
      const p = iso(building.x, building.y)
      return Math.hypot(p.x - wx, p.y - 18 - wy) < (building.kind === 'hut' ? 48 : 38)
    })
    if (clickedBuilding) {
      if (clickedBuilding.progress < 100) {
        setToast('아직 만들고 있어요. 재료를 옮기고 차근차근 완성하고 있어요.')
        return
      }
      const active = commandState.units.find((unit) => unit.id === commandUnitId)
      if (!active) return
      const alreadyVisited = (current.visitedBuildings ?? []).includes(clickedBuilding.id)
      const distance = Math.abs(active.x - clickedBuilding.x) + Math.abs(active.y - clickedBuilding.y)
      if (distance <= 2.2) {
        if (!alreadyVisited) setGame(recordBuildingVisit(commandState, clickedBuilding.id))
        setBuildingEncounter({ buildingId: clickedBuilding.id, kind: clickedBuilding.kind, characterId: active.id === 'ara' ? 'ara' : 'aru', alreadyVisited })
        return
      }
      const candidates = [
        { x: clickedBuilding.x + 1, y: clickedBuilding.y }, { x: clickedBuilding.x - 1, y: clickedBuilding.y },
        { x: clickedBuilding.x, y: clickedBuilding.y + 1 }, { x: clickedBuilding.x, y: clickedBuilding.y - 1 },
      ].sort((a, b) => (Math.abs(a.x - active.x) + Math.abs(a.y - active.y)) - (Math.abs(b.x - active.x) + Math.abs(b.y - active.y)))
      let route: GameState | null = null
      for (const target of candidates) {
        const attempt = steerUnit(commandState, active.id, target)
        if (attempt !== current && (attempt.units.find((unit) => unit.id === active.id)?.path.length ?? 0) > 0) { route = attempt; break }
      }
      if (route) {
        pendingBuildingVisitRef.current = { buildingId: clickedBuilding.id, characterId: active.id === 'ara' ? 'ara' : 'aru', expiresAt: Date.now() + 45000 }
        setGame(route)
        setToast(`${BUILDINGS.find((item) => item.kind === clickedBuilding.kind)?.name ?? '건물'}까지 걸어가고 있어요.`)
      } else {
        setToast('건물까지 갈 길을 찾지 못했어요.')
      }
      return
    }
    const clickedAnimal = [...ambientAnimals].reverse().find((animal) => {
      const animalPosition = ambientAnimalPosition(animal, animationTimeRef.current)
      const animalPoint = iso(animalPosition.x, animalPosition.y)
      return Math.hypot(animalPoint.x - wx, animalPoint.y - wy) < 17
    })
    const clickedButterfly = !clickedAnimal && (current.season === '봄' || current.season === '여름')
      ? Array.from({ length: 1 }, (_, index) => ambientButterflyPosition(current.seed, index, animationTimeRef.current)).filter((item): item is AmbientButterfly => Boolean(item)).find((item) => Math.hypot(item.screen.x - wx, item.screen.y - wy) < 17)
      : undefined
    const currentPhase = getDayPhase(current.tick)
    const clickedBird = !clickedAnimal && !clickedButterfly && (currentPhase === '아침' || currentPhase === '낮')
      ? Array.from({ length: 3 }, (_, index) => ambientBirdPosition(current.seed, index, animationTimeRef.current)).find((item) => Math.hypot(item.screen.x - wx, item.screen.y - wy) < 20)
      : undefined
    const clickedFirefly = !clickedAnimal && !clickedButterfly && !clickedBird && (current.season === '여름' || current.season === '가을') && (currentPhase === '저녁' || currentPhase === '밤')
      ? Array.from({ length: 1 }, (_, index) => ambientFireflyPosition(current.seed, index, animationTimeRef.current)).filter((item): item is AmbientFirefly => Boolean(item)).find((item) => Math.hypot(item.screen.x - wx, item.screen.y - wy) < 14)
      : undefined
    const clickedMarker = !clickedAnimal && !clickedButterfly && !clickedBird && !clickedFirefly
      ? [...natureMarkers].reverse().find((marker) => {
          const position=natureMarkerPosition(marker,animationTimeRef.current)
          const p=iso(position.x,position.y)
          return Math.hypot(p.x-wx,p.y-8-wy)<20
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
      const movingMarker=clickedMarker?natureMarkerPosition(clickedMarker,animationTimeRef.current):null
      const targetTile = clickedAnimal
        ? (() => { const position=ambientAnimalPosition(clickedAnimal,animationTimeRef.current); return {x:Math.round(position.x),y:Math.round(position.y)} })()
        : clickedButterfly?.tile ?? clickedBird?.tile ?? clickedFirefly?.tile ?? (movingMarker ? {x:Math.round(movingMarker.x),y:Math.round(movingMarker.y)} : clickedNatureNode ? {x:clickedNatureNode.x,y:clickedNatureNode.y} : {x:clickedGarden!.x,y:clickedGarden!.y})
      const active = current.units.find((unit) => unit.id === current.selectedUnit)
      if (!active) return
      const alreadyKnown = current.natureDiscoveries.some((item) => item.species === species)
      const entry = NATURE_GUIDE.find((item) => item.species === species)
      const distance = Math.abs(active.x - targetTile.x) + Math.abs(active.y - targetTile.y)
      if (distance <= 2.2) {
        const recorded = !alreadyKnown && canObserveNature(commandState, species)
        if (recorded) setGame(observeNature(commandState, species))
        setNatureEncounter({ species, characterId: active.id === 'ara' ? 'ara' : 'aru', alreadyKnown, recorded, rare: Boolean(clickedMarker?.rare) })
        setToast(entry ? `${entry.label}을(를) 만났어요!` : '새로운 자연 친구를 만났어요!')
      } else {
        const candidates = [
          { x: targetTile.x + 1, y: targetTile.y }, { x: targetTile.x - 1, y: targetTile.y },
          { x: targetTile.x, y: targetTile.y + 1 }, { x: targetTile.x, y: targetTile.y - 1 },
        ].sort((a, b) => (Math.abs(a.x - active.x) + Math.abs(a.y - active.y)) - (Math.abs(b.x - active.x) + Math.abs(b.y - active.y)))
        let route: GameState | null = null
        for (const target of candidates) {
          const attempt = steerUnit(commandState, active.id, target)
          if (attempt !== current && (attempt.units.find((unit) => unit.id === active.id)?.path.length ?? 0) > 0) { route = attempt; break }
        }
        if (route) {
          pendingAnimalObservationRef.current = { species, target: targetTile, expiresAt: Date.now() + 30000, alreadyKnown, rare: Boolean(clickedMarker?.rare) }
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
      if (node.amount <= 0 || node.kind === 'deer' || node.kind === 'fish') return false
      const p = iso(node.x, node.y)
      if (node.kind === 'tree') {
        // The tree art extends far above the ground tile. Let the visible crown
        // select the same resource instead of requiring a tap on the tiny trunk.
        return Math.abs(p.x - wx) <= 72 && wy >= p.y - 142 && wy <= p.y + 18
      }
      return Math.hypot(p.x - wx, p.y - wy) < (node.kind === 'fiber' ? 24 : 22)
    })
    if (clickedNode) {
      const labels: Record<ResourceKind, string> = {
        tree: '나무', berry: '열매', deer: '사슴', stone: '돌', fish: '물고기',
        clay: '점토', copper: '구리', tin: '주석', iron: '철광석', fiber: '풀·섬유',
      }
      setGame(orderGather(commandState, commandUnitId, clickedNode.id))
      const commanded = commandState.units.find((unit) => unit.id === commandUnitId)
      setToast(`${commanded?.name ?? selectedUnit.name}가 ${labels[clickedNode.kind]}을(를) 모으러 가요.`)
      return
    }
    setGame(orderMove(commandState, commandUnitId, point))
    const commanded = commandState.units.find((unit) => unit.id === commandUnitId)
    setToast(`${commanded?.name ?? selectedUnit.name}에게 이동을 지시했습니다.${selectedBuildStillActive ? ' 건설은 다른 친구가 계속하고 있어요.' : ''}`)
  }

  function runSimpleBuild(kind: BuildingKind) {
    const builderState = game.creativeMode ? { ...game, creativeMode: false } : game
    const definition = BUILDINGS.find((item) => item.kind === kind)
    if (!canBuild(builderState, kind)) {
      if (definition && definition.unlock > (game.era === '신석기 정착기' ? 0 : game.era === '청동기' ? 1 : 2)) {
        setToast('이 건물은 마을이 조금 더 자란 뒤에 만들 수 있어요.')
      } else {
        const missing = Object.entries(definition?.cost ?? {}).filter(([key, amount]) => (builderState.stock[key as keyof GameState['stock']] ?? 0) < (amount ?? 0))
        setToast(missing.length ? `재료가 더 필요해요: ${missing.map(([key, amount]) => `${key === 'wood' ? '나무' : key === 'fiber' ? '풀' : key === 'stone' ? '돌' : key} ${Math.max(0, (amount ?? 0) - (game.stock[key as keyof GameState['stock']] ?? 0))}`).join(' · ')}. 주변에서 먼저 모아 봐요.` : '아직 만들 수 없는 건물이에요.')
      }
      return
    }
    const point = recommendBuildingSite(builderState, kind)
    if (!point) { setToast('마을에 새로 만들 자리가 없어요. 주변을 조금 둘러봐요.'); return }
    const next = placeBuilding(builderState, kind, point)
    const placed = next.buildings.find((building) => !game.buildings.some((old) => old.id === building.id))
    if (!placed) { setToast(next.log[0] ?? '이곳에는 건물을 만들 수 없어요.'); return }
    setGame(next)
    setKidPanelOpen(false)
    setToast(`${definition?.name ?? '건물'}을(를) 짓기 시작했어요. ${game.selectedUnit === 'ara' ? '아라' : '아루'}가 재료를 옮기며 천천히 완성할 거예요.`)
  }

  function plantSimpleGarden(kind: 'wildflower' | 'berry' | 'herb' | 'waterlily') {
    const gardenState = game.creativeMode ? { ...game, creativeMode: false } : game
    if (!canPlantGarden(gardenState, kind)) {
      setToast('정원 재료가 부족하거나 마땅한 자리가 없어요. 풀과 열매를 먼저 모아 봐요.')
      return
    }
    const next = plantGarden(gardenState, kind)
    if ((next.gardens?.length ?? 0) === (game.gardens?.length ?? 0)) { setToast(next.log[0] ?? '아직 정원을 만들 수 없어요.'); return }
    setGame(next)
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

  return (
    <section className="game-view" aria-label="한반도의 새벽 게임">
      <canvas ref={canvasRef} className="game-canvas" onPointerDown={handleCanvasPointerDown} onPointerMove={handleCanvasPointerMove} onPointerUp={handleCanvasPointerUp} onPointerCancel={handleCanvasPointerUp} onWheel={handleCanvasWheel} onClick={handleCanvasClick} onContextMenu={(event) => event.preventDefault()} aria-label="PC에서는 WASD나 마우스로, 휴대폰에서는 왼쪽 조이스틱과 두 손가락으로 이동·시야를 조절할 수 있습니다." />
      <canvas ref={minimapRef} className="game-minimap" style={{ bottom: kidPanelOpen ? 'calc(min(28dvh, 230px) + 76px)' : undefined }} onClick={handleMinimapClick} aria-label="전체 맵 미니맵. 눌러서 시야를 이동합니다." />
      {!kidPanelOpen && <div className="mobile-joystick" aria-label="이동 조이스틱" onPointerDown={handleJoystickPointerDown} onPointerMove={handleJoystickPointerMove} onPointerUp={handleJoystickPointerUp} onPointerCancel={handleJoystickPointerUp}>
        <span className="joystick-ring"/>
        <span className="joystick-direction up">▲</span>
        <span className="joystick-direction right">▶</span>
        <span className="joystick-direction down">▼</span>
        <span className="joystick-direction left">◀</span>
        <span className="joystick-thumb" style={{ transform: `translate(${stickOffset.x}px, ${stickOffset.y}px)` }}/>
      </div>}
      <div className="game-topline">
        <div className="game-title-block">
          <span className="game-eyebrow">서두르지 않아도 되는 곳</span>
          <strong>강가의 숲</strong>
          <span>{game.season} · {dayPhase}</span>
          <span className="game-gather-tip">자원에 다가간 뒤 채집 버튼을 눌러요</span>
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
        <div className="game-controls">
          <div className="bgm-control">
            <button type="button" onClick={() => { void toggleGameBgm() }} title={bgmEnabled ? '배경 음악 끄기' : '배경 음악 켜기'} aria-label={bgmEnabled ? '배경 음악 끄기' : '배경 음악 켜기'} aria-pressed={bgmEnabled} disabled={bgmStarting}>
              {bgmEnabled ? <Volume2 size={17}/> : <Music2 size={17}/>}
            </button>
            <button type="button" onClick={() => { void toggleNatureAmbience() }} title={ambienceEnabled ? '자연 소리 끄기' : '자연 소리 켜기'} aria-label={ambienceEnabled ? '자연 소리 끄기' : '자연 소리 켜기'} aria-pressed={ambienceEnabled} disabled={ambienceStarting}>
              <Waves size={16}/>
            </button>
            <button type="button" onClick={() => setBgmPanelOpen((open) => !open)} title="음악과 자연 소리 음량 조절" aria-label="음악과 자연 소리 음량 조절" aria-expanded={bgmPanelOpen}>
              {(bgmVolume === 0 && ambienceVolume === 0) ? <VolumeX size={16}/> : <Volume2 size={16}/>}
            </button>
            {bgmPanelOpen && <div className="bgm-volume-panel">
              <div className="bgm-track-panel-heading">
                <strong>달빛 아래의 음악</strong>
                <small>세 곡 모두 이 게임을 위해 만든 오리지널 음악이에요</small>
              </div>
              <div className="bgm-track-list">
                {BGM_TRACKS.map((track, index) => <div className={`bgm-track-option ${selectedBgmTrack === track.id ? 'selected' : ''}`} key={track.id}>
                  <button type="button" className="bgm-track-select" onClick={() => selectBgmTrack(track.id)} aria-pressed={selectedBgmTrack === track.id} disabled={bgmStarting}>
                    <span className="bgm-track-number">0{index + 1}</span>
                    <span className="bgm-track-copy"><strong>{track.name}</strong><small>{track.description}</small></span>
                    <span className="bgm-track-state">{bgmEnabled && selectedBgmTrack === track.id ? '재생 중' : selectedBgmTrack === track.id ? '선택됨' : ''}</span>
                  </button>
                  <button type="button" className="bgm-track-listen" onClick={() => { void playBgmTrack(track.id) }} disabled={bgmStarting}>
                    {bgmEnabled && selectedBgmTrack === track.id ? '다시 재생' : '듣기'}
                  </button>
                </div>)}
              </div>
              <div className="bgm-panel-divider"/>
              <label htmlFor="game-bgm-volume"><strong>배경 음악 음량</strong><b>{Math.round(bgmVolume * 100)}%</b></label>
              <input id="game-bgm-volume" type="range" min="0" max=".6" step=".01" value={bgmVolume} onChange={(event) => setBgmVolume(Number(event.target.value))}/>
              <label htmlFor="game-ambience-volume"><strong>자연 소리</strong><b>{Math.round(ambienceVolume * 100)}%</b></label>
              <input id="game-ambience-volume" type="range" min="0" max=".6" step=".01" value={ambienceVolume} onChange={(event) => setAmbienceVolume(Number(event.target.value))}/>
              <small>곡을 선택하면 재생 중인 음악도 바로 바뀌어요. 자연 소리는 별도로 조절할 수 있어요.</small>
            </div>}
          </div><button type="button" onClick={() => { setKidPanelOpen(false); setMapOverview((value) => !value) }} title={mapOverview ? '마을로 돌아가기' : '전체 지도 보기'} aria-label={mapOverview ? '마을로 돌아가기' : '전체 지도 보기'} aria-pressed={mapOverview}><MapIcon size={17}/></button><button type="button" className="zoom-control" disabled={mapOverview} onClick={() => adjustCameraZoom(-.10)} title="축소" aria-label="화면 축소">−</button><button type="button" className="zoom-control" disabled={mapOverview} onClick={() => adjustCameraZoom(.10)} title="확대" aria-label="화면 확대">＋</button><button type="button" className="zoom-reset" disabled={mapOverview} onClick={resetCameraZoom} title="기본 배율로 돌아가기" aria-label="기본 배율로 돌아가기">1×</button><button type="button" onClick={() => setPaused((v) => !v)} title={paused ? '계속 놀기' : '잠깐 쉬기'} aria-label={paused ? '계속 놀기' : '잠깐 쉬기'}>{paused ? <Play size={18}/> : <Pause size={18}/>}</button></div>
      </div>
      {(game.stoneAxeDurability ?? 0) > 0
        ? <div className="stone-axe-status" aria-label={`돌도끼 내구도 ${game.stoneAxeDurability} / ${STONE_AXE_MAX_DURABILITY}`}>
            <span>🪓 돌도끼</span>
            <strong>{game.stoneAxeDurability}/{STONE_AXE_MAX_DURABILITY}</strong>
            <i><b style={{ width: `${(game.stoneAxeDurability ?? 0) / STONE_AXE_MAX_DURABILITY * 100}%` }}/></i>
          </div>
        : <section className={`stone-axe-panel ${game.toolTutorialCompleted ? 'broken' : 'first-tool'}`} aria-label="돌도끼 제작 안내">
            <strong>{game.toolTutorialCompleted ? '돌도끼가 부러졌어요' : '첫 번째 도구 만들기'}</strong>
            <p>{game.toolTutorialCompleted
              ? '돌도끼는 오래 쓰면 부러져요. 재료를 모아 새 돌도끼를 만들어 주세요.'
              : '나무·풀·돌을 채집하려면 돌도끼가 필요해요. 시작 재료를 준비했으니 아래 재료로 첫 돌도끼를 만들어 보세요.'}</p>
            <div className="stone-axe-recipe">
              <span>🪵 나무 {game.stock.wood}/2</span><span>🪨 돌 {game.stock.stone}/1</span><span>🌿 풀 {game.stock.fiber}/1</span>
            </div>
            <button type="button" disabled={!canCraftStoneAxe(game)} onClick={() => setGame((current) => craftStoneAxe(current))}>
              <span>🪓</span> {game.toolTutorialCompleted ? '새 돌도끼 만들기' : '돌도끼 만들기'}
            </button>
          </section>}
      {selectedGatherTarget && selectedUnit?.manualGather && <section ref={gatherActionRef} className={`gather-action-card ${selectedGatherReady ? 'ready' : 'approaching'}`} data-resource-id={selectedGatherTarget.id} aria-live="polite">
        <div className="gather-action-heading">
          <strong>{selectedGatherTarget.kind === 'tree' ? '🪓 나무' : selectedGatherTarget.kind === 'stone' ? '🪨 돌' : selectedGatherTarget.kind === 'fiber' ? '🌿 풀·섬유' : selectedGatherTarget.kind === 'berry' ? '🫐 열매' : selectedGatherTarget.kind === 'clay' ? '🟤 점토' : selectedGatherTarget.kind === 'fish' ? '🐟 물고기' : '자원 채집'}</strong>
          <span>{!selectedGatherReady ? '이동 중' : selectedUnit.gatheringStarted ? `${selectedUnit.progress}/3` : '도착'}</span>
        </div>
        {(() => {
          const needsAxe = ['tree', 'fiber', 'stone'].includes(selectedGatherTarget.kind) && (game.stoneAxeDurability ?? 0) <= 0
          const actionLabel = selectedGatherTarget.kind === 'tree' ? '도끼질하기' : selectedGatherTarget.kind === 'stone' ? '돌 깨기' : selectedGatherTarget.kind === 'fiber' ? '풀 베기' : '채집하기'
          return <button
            type="button"
            disabled={!selectedGatherReady || selectedUnit.gatheringStarted || (needsAxe && !canCraftStoneAxe(game))}
            onClick={() => setGame((current) => needsAxe ? craftStoneAxe(current) : startGathering(current, selectedUnit.id))}
          >
            {!selectedGatherReady ? '이동 중…' : selectedUnit.gatheringStarted ? '작업 중…' : needsAxe ? '🪓 돌도끼 만들기' : actionLabel}
          </button>
        })()}
        {selectedUnit.gatheringStarted && <div className="gather-action-meter"><span style={{ width: `${Math.min(100, selectedUnit.progress / 3 * 100)}%` }}/></div>}
      </section>}
      {natureEncounter && (() => {
        const entry = NATURE_GUIDE.find((item) => item.species === natureEncounter.species)
        if (!entry) return null
        return <div className="nature-encounter-backdrop" role="presentation" onClick={() => setNatureEncounter(null)}>
          <article className="nature-encounter-card" role="dialog" aria-modal="true" aria-labelledby="nature-encounter-title" onClick={(event) => event.stopPropagation()}>
            <button type="button" className="nature-encounter-close" aria-label="발견 팝업 닫기" onClick={() => setNatureEncounter(null)}><X size={18}/></button>
            <div className="nature-encounter-art" aria-hidden="true">
              <span className="nature-encounter-spark spark-one">✦</span>
              <span className="nature-encounter-spark spark-two">✧</span>
              <span className="nature-encounter-emoji">{entry.icon}</span>
              <span className="nature-encounter-ground"/>
            </div>
            <div className="nature-encounter-copy">
              <span className="nature-encounter-kicker">{(game.natureBonds ?? []).includes(natureEncounter.species) ? '🌟 숲의 친구가 되었어요!' : natureEncounter.alreadyKnown ? '다시 만난 자연 친구' : natureEncounter.rare ? '✨ 아주 희귀한 친구를 만났어요!' : '새로운 자연 친구 발견!'}</span>
              <h2 id="nature-encounter-title">{entry.label}</h2>
              <p className="nature-encounter-description">{entry.description}</p>
              {(game.natureBonds ?? []).includes(natureEncounter.species) && <div className="nature-bond-unlocked"><strong>특별한 우정 달성!</strong><span>선물: 식량 +3 · 지식 +2 · 마을 명성 +3</span><small>이 친구는 지도에서 황금빛 하트로 표시됩니다.</small></div>}
              <blockquote className="nature-encounter-greeting">
                <strong>{natureEncounter.characterId === 'aru' ? '아루' : '아라'}</strong>
                <p>{natureGreeting(natureEncounter.species, natureEncounter.characterId)}</p>
              </blockquote>
              <small>{(game.natureBonds ?? []).includes(natureEncounter.species) ? '서로 믿는 사이가 되었어요. 다시 찾아가면 먼저 다가옵니다.' : natureEncounter.alreadyKnown ? '전에 만났던 친구예요. 또 만나서 반가워요.' : natureEncounter.rare && natureEncounter.recorded ? '이 맵에서 단 한 번 만날 수 있는 희귀한 친구를 도감에 기록했어요!' : natureEncounter.recorded ? '처음 만난 친구를 자연 도감에 기록했어요.' : '계절과 시간에 따라 도감 기록은 다음에 할 수 있어요.'}</small>
              <div className="nature-friendship-meter"><span>친밀도</span><div><i style={{ width: `${Math.min(100, (game.natureAffinity?.[natureEncounter.species] ?? 0) * 10)}%` }}/></div><b>{game.natureAffinity?.[natureEncounter.species] ?? 0}/10</b></div>
              {natureEncounter.feedback && <p className="nature-interaction-feedback">{natureEncounter.feedback}</p>}
            </div>
            <div className="nature-interaction-actions">
              <button type="button" onClick={() => applyNatureInteraction('observe')}>조용히 관찰하기</button>
              <button type="button" onClick={() => applyNatureInteraction('feed')}>먹이 놓기 · 식량 1</button>
              <button type="button" onClick={() => applyNatureInteraction('play')}>함께 놀기</button>
            </div>
            <button type="button" className="nature-encounter-done" onClick={() => setNatureEncounter(null)}>헤어지기</button>
          </article>
        </div>
      })()}
      {buildingEncounter && (() => {
        const buildingName = BUILDINGS.find((item) => item.kind === buildingEncounter.kind)?.name ?? '건물'
        const characterName = buildingEncounter.characterId === 'aru' ? '아루' : '아라'
        return <div className="nature-encounter-backdrop building-encounter-backdrop" role="presentation" onClick={() => setBuildingEncounter(null)}>
          <article className="nature-encounter-card building-encounter-card" role="dialog" aria-modal="true" aria-labelledby="building-encounter-title" onClick={(event) => event.stopPropagation()}>
            <button type="button" className="nature-encounter-close" aria-label="이야기 닫기" onClick={() => setBuildingEncounter(null)}><X size={18}/></button>
            <div className="nature-encounter-art building-encounter-art" aria-hidden="true">
              <span className="nature-encounter-spark spark-one">✦</span>
              <span className="nature-encounter-spark spark-two">✧</span>
              <span className="building-encounter-icon">{buildingEncounter.kind === 'hut' ? '🛖' : buildingEncounter.kind === 'farm' ? '🌱' : buildingEncounter.kind === 'storage' ? '🧺' : buildingEncounter.kind === 'training_yard' ? '🪵' : buildingEncounter.kind === 'watchtower' ? '🌳' : buildingEncounter.kind === 'palisade' ? '🌼' : buildingEncounter.kind === 'campfire' ? '🔥' : '🏡'}</span>
              <span className="nature-encounter-ground"/>
            </div>
            <div className="nature-encounter-copy">
              <span className="nature-encounter-kicker">{buildingEncounter.alreadyVisited ? '다시 찾아온 곳' : '새로운 장소에 도착했어요!'}</span>
              <h2 id="building-encounter-title">{buildingName}</h2>
              <p className="nature-encounter-description">{buildingVisitText(buildingEncounter.kind, buildingEncounter.characterId, buildingEncounter.alreadyVisited)}</p>
              <blockquote className="nature-encounter-greeting">
                <strong>{characterName}</strong>
                <p>{buildingEncounter.alreadyVisited ? '여기 다시 오니까 반가워. 다음에는 또 어떤 일이 생길까?' : buildingEncounter.characterId === 'aru' ? '우와, 우리가 함께 만든 곳이야! 여기서 재미있는 추억을 많이 만들자!' : '우리가 힘을 모아 만든 곳이네! 다음에는 이곳에서 어떤 하루를 보낼까?'}</p>
              </blockquote>
              <small>{buildingEncounter.alreadyVisited ? '다시 방문했어요. 장소마다 작은 이야기가 숨어 있어요.' : '처음 방문한 장소가 마을 기록에 남았어요.'}</small>
            </div>
            <button type="button" className="nature-encounter-done" onClick={() => setBuildingEncounter(null)}>계속 둘러보기</button>
          </article>
        </div>
      })()}
      <section className="kid-hub" aria-label="어린이 놀이 메뉴">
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
            <div className="kid-panel-heading"><strong>재료를 모으고 천천히 마을을 만들어요</strong><span>나무와 풀을 눌러 모은 뒤 필요한 재료가 모이면 짓기를 시작해요</span></div>
            <div className="kid-material-stock">
              <span>🪵 나무 <b>{game.stock.wood}</b></span>
              <span>🌾 풀 <b>{game.stock.fiber}</b></span>
              <span>🪨 돌 <b>{game.stock.stone}</b></span>
              <span>🫐 열매 <b>{game.stock.food}</b></span>
            </div>
            <div className="kid-decor-grid">
              {(['hut','storage','training_yard','farm','palisade','watchtower'] as BuildingKind[]).map((kind) => {
                const definition = BUILDINGS.find((item) => item.kind === kind)
                if (!definition) return null
                const icon = kind === 'hut' ? '🛖' : kind === 'storage' ? '🧺' : kind === 'training_yard' ? '🪵' : kind === 'farm' ? '🌱' : kind === 'palisade' ? '🌼' : '🌳'
                return <button type="button" key={kind} onClick={() => runSimpleBuild(kind)}>
                  <span>{icon}</span><strong>{definition.name}</strong><small>{materialCostText(definition.cost)}</small>
                </button>
              })}
              <button type="button" onClick={() => plantSimpleGarden('wildflower')}><span><Flower2 size={21}/></span><strong>들꽃 정원</strong><small>풀·열매 필요</small></button>
              <button type="button" onClick={() => plantSimpleGarden('berry')}><span>🫐</span><strong>열매 덤불</strong><small>풀·열매 필요</small></button>
            </div>
            <p className="kid-gather-hint">나무·풀더미·바위(돌)를 톡 누르면 아루나 아라가 다가가 채집해요. 얕은 물은 걸을 수 있지만 가운데 깊은 물은 건널 수 없어요. 건물은 재료를 모은 뒤 천천히 완성해요.</p>
          </>}
          {kidTab === 'discover' && <>
            <div className="kid-panel-heading"><strong>오늘은 무엇을 만났을까요?</strong><span>하루에 하나, 천천히 발견하는 작은 장면이에요.</span></div>
            <article className="kid-daily-moment" aria-label="오늘의 한 장면">
              <header className="kid-daily-moment-head">
                <span className="kid-daily-moment-icon" aria-hidden="true">{dailyMoment.icon}</span>
                <div><small>{game.season} · {weatherLabel} · {game.day}일째</small><strong>{dailyMoment.title}</strong></div>
              </header>
              <p>{dailyMoment.description}</p>
              <button type="button" className="kid-daily-moment-find" onClick={() => focusDailyMomentOnMap()}>지도에서 장면 찾기 <Compass size={13}/></button>
              <div className="kid-daily-moment-dialogue">
                <span><b>아루</b>{dailyMoment.aruLine}</span>
                <span><b>아라</b>{dailyMoment.araLine}</span>
              </div>
              {dailyMomentVisitActive && <p>{dailyMomentRecorded ? '두 친구가 잠시 머물며 주변을 살펴보고 있어요.' : '아루와 아라가 장면을 향해 걷고 있어요. 모두 도착하면 함께 바라보아요.'}</p>}
              <button type="button" disabled={dailyMomentRecorded || dailyMomentVisitActive} onClick={inviteCompanionsToDailyMoment}>
                {dailyMomentRecorded ? dailyMomentVisitActive ? '함께 바라보고 있어요…' : '오늘의 추억으로 남겼어요' : dailyMomentVisitActive ? '함께 보러 가는 중이에요…' : '아루와 아라와 함께 보러 가기'}
              </button>
            </article>
            <div className="kid-discovery-summary"><span><BookOpen size={20}/></span><strong>우리 주변에서 만난 자연 친구들</strong></div>
            {game.natureDiscoveries.length > 0 && <div className="kid-discovery-list">{game.natureDiscoveries.slice(-4).map((item) => { const entry = NATURE_GUIDE.find((guide) => guide.species === item.species); return <span key={item.species}>{entry?.icon} {entry?.label}</span> })}</div>}
            {(game.companionActivities ?? []).length > 0 && <div className="kid-memory-list"><strong>함께한 작은 순간</strong>{game.companionActivities.slice(-3).reverse().map((item) => <p key={item.id}>{item.title} <span>· {item.characterName}</span></p>)}</div>}
          </>}
        </div>}
        <nav className="kid-tabs" aria-label="놀이 메뉴">
          <button type="button" className={kidPanelOpen && kidTab === 'friends' ? 'active' : ''} aria-expanded={kidPanelOpen && kidTab === 'friends'} onClick={() => openKidTab('friends')}><span><Users size={19}/></span><strong>친구</strong></button>
          <button type="button" className={kidPanelOpen && kidTab === 'decorate' ? 'active' : ''} aria-expanded={kidPanelOpen && kidTab === 'decorate'} onClick={() => openKidTab('decorate')}><span><Home size={19}/></span><strong>꾸미기</strong></button>
          <button type="button" className={kidPanelOpen && kidTab === 'discover' ? 'active' : ''} aria-expanded={kidPanelOpen && kidTab === 'discover'} aria-label={!dailyMomentRecorded ? '관찰, 오늘의 한 장면이 있어요' : '관찰'} onClick={() => openKidTab('discover')}><span><Compass size={19}/></span><strong>관찰</strong>{!dailyMomentRecorded && <i className="kid-daily-dot" aria-hidden="true"/>}</button>
        </nav>
        {kidPanelOpen && <div className="kid-toast" role="status">{toast}</div>}
      </section>

    </section>
  )
}

