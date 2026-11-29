import { useCallback, useEffect, useMemo, useRef, useState, type MouseEvent as ReactMouseEvent } from 'react'
import { ArrowLeftRight, Baby, BookOpen, Compass, Heart, Hammer, Home, MapPin, Pause, Play, RotateCcw, Sparkles, Users, Handshake, Truck, Gift, Flower2 } from 'lucide-react'
import {
  BUILDINGS, MAP_H, MAP_W, TILE_H, TILE_W, TRADE_OFFERS, activeCaravanFor, advanceEra, assignWorkerRole, canAdvanceEra, canBuild, canInviteCaravan, canProposeAlliance, canStartJointProject, canTradeWithSettlement, caravanPosition, completeCaravanTrade,
  getCommunityMood, getDayPhase, getDiplomacyLabel, getLifeStageLabel, getLocalSpecialty, getRelationshipLabel, getSettlementProgress, getSettlementTier, getSpecialtyLabel, getVillageRoads, inviteTradeCaravan, loadGame, newGame, orderGather, orderMove, placeBuilding, populationCapacity, proposeAlliance, recommendBuildingSite, saveGame, sendDiplomaticGift, startJointProject, terrainAt, tickGame, tradePostReady, tradeWithSettlement, WORKER_ROLES, ARTIFACT_RECIPES, canNegotiateTerritoryAccess, negotiateTerritoryAccess, canSecureTerritory, secureTerritory, canCraftBronzeArtifact, craftBronzeArtifact, canHoldSeasonalRitual, holdSeasonalRitual, getRegionalStanding, canConveneRegionalCouncil, conveneRegionalCouncil, getTerritoryLabel, canHoldVillagePicnic, holdVillagePicnic, canTakeNatureWalk, takeNatureWalk, appointCommunityLeader, canHoldDolmenRite, holdDolmenRite, canDispatchExpedition, dispatchExpedition, canEstablishOutpost, establishOutpost, canSupportOutpost, supportOutpost, setCreativeMode, GARDEN_OPTIONS, NATURE_GUIDE, canPlantGarden, plantGarden, canObserveNature, observeNature, canHoldSeasonalFestival, holdSeasonalFestival, canCompanionCareGarden, assignCompanionGardenCare, canStartCompanionNatureWalk, startCompanionNatureWalk, canPrepareFestival, prepareFestival,
  type Building, type BuildingKind, type GameState, type ResourceKind, type Unit, type WorkerRole, type Point, SAVE_KEY
} from './world'
import './game.css'

type Layout = { scale: number; offsetX: number; offsetY: number; width: number; height: number }
const emptyLayout: Layout = { scale: 1, offsetX: 0, offsetY: 0, width: 0, height: 0 }
const resourceMeta: Record<ResourceKind, { label: string; icon: string }> = {
  tree: { label: '나무', icon: '🪵' }, berry: { label: '열매', icon: '🫐' }, deer: { label: '사슴 친구', icon: '🦌' }, stone: { label: '돌', icon: '🪨' }, fish: { label: '물고기', icon: '🐟' }, clay: { label: '점토', icon: '🟤' }, copper: { label: '구리', icon: '🟠' }, tin: { label: '주석', icon: '⚪' }, iron: { label: '철광석', icon: '⛓️' }
}
const roleLabel = (role: WorkerRole) => WORKER_ROLES.find((item) => item.value === role)?.label ?? '만능 일꾼'
const orderLabel = (unit: Unit) => unit.companionTask === 'garden_care' ? '정원 돌보는 중' : unit.companionTask === 'nature_walk' ? '숲길 산책 중' : unit.companionTask === 'festival_prep' ? '축제 준비 중' : unit.companionTask === 'hearth_chat' ? '모닥불에서 이야기 중' : unit.order === 'idle' ? '대기 중' : unit.order === 'move' ? '이동 중' : unit.order === 'hunt' ? '동물 친구 구경 중' : unit.order === 'build' ? '건설 중' : unit.order === 'social' ? '모닥불에서 교류 중' : unit.order === 'sleep' ? '휴식 중' : '작업 중'
const buildingNames: Record<BuildingKind, string> = { campfire: '모닥불', hut: '움집', storage: '저장 시설', farm: '밭', kiln: '토기 가마', bronze_workshop: '청동 공방', trade_post: '이웃 만남터', iron_furnace: '철 도구 공방', palisade: '꽃밭 울타리', watchtower: '강가 쉼터', training_yard: '놀이마당', dolmen: '고인돌' }

function iso(x: number, y: number) { return { x: (x - y) * TILE_W / 2, y: (x + y) * TILE_H / 2 } }
function seeded(seed: number, x: number, y: number, salt = 0) { let v = Math.sin(seed * .00013 + x * 127.1 + y * 311.7 + salt * 74.7) * 43758.5453; return v - Math.floor(v) }
function tileColor(terrain: ReturnType<typeof terrainAt>, variation: number, season: GameState['season']): string {
  if (terrain === 'water') return variation > .5 ? '#78aeb0' : '#6ca3a8'
  if (season === '겨울') {
    if (terrain === 'shore') return variation > .5 ? '#d8d5c1' : '#c8c9b5'
    if (terrain === 'forest') return variation > .5 ? '#8b9b7a' : '#7c916f'
    if (terrain === 'hill') return variation > .5 ? '#b9b7a5' : '#aaa997'
    return variation > .5 ? '#d0d2b8' : '#c3c9ae'
  }
  if (season === '가을') {
    if (terrain === 'forest') return variation > .5 ? '#a6a46f' : '#9b9364'
    if (terrain === 'meadow') return variation > .5 ? '#c3b27a' : '#b8a56f'
  }
  if (terrain === 'shore') return variation > .5 ? '#cbbb8a' : '#c0b17f'
  if (terrain === 'forest') return variation > .5 ? '#78966b' : '#6e8c62'
  if (terrain === 'hill') return variation > .5 ? '#aaa47d' : '#9d9a73'
  if (terrain === 'meadow') return variation > .5 ? '#b2c07b' : '#a7b66f'
  return variation > .5 ? '#a0b473' : '#96aa68'
}
function costText(cost: Partial<GameState['stock']>) { return Object.entries(cost).map(([key, value]) => `${({ food: '식량', wood: '나무', stone: '돌', fiber: '섬유', hide: '천연 섬유', clay: '점토', copper: '구리', tin: '주석', iron: '철' } as Record<string, string>)[key] ?? key} ${value}`).join(' · ') }

export default function GameView() {
  const [game, setGame] = useState<GameState>(() => loadGame())
  const [paused, setPaused] = useState(false)
  const [speed, setSpeed] = useState<0.5 | 1 | 2>(1)
  const [buildMode, setBuildMode] = useState<BuildingKind | null>(null)
  const [kidTab, setKidTab] = useState<'friends' | 'decorate' | 'discover'>('friends')
  const [showParentPanel, setShowParentPanel] = useState(false)
  const [selectedNode, setSelectedNode] = useState<string | null>(null)
  const [toast, setToast] = useState('숲과 나무, 열매를 톡톡 누르면 친구가 움직여요!')
  const [saveState, setSaveState] = useState<'saved' | 'error'>('saved')
  const [hasBackup, setHasBackup] = useState(() => { try { return typeof window !== 'undefined' && Boolean(window.localStorage.getItem(`${SAVE_KEY}:backup`)) } catch { return false } })
  const canvasRef = useRef<HTMLCanvasElement | null>(null)
  const layoutRef = useRef<Layout>(emptyLayout)
  const stateRef = useRef(game)
  const characterImagesRef = useRef<Record<'aru' | 'ara', HTMLImageElement | null>>({ aru: null, ara: null })
  const visualUnitsRef = useRef<Record<string, { x: number; y: number }>>({})
  const animationTimeRef = useRef(0)

  useEffect(() => { stateRef.current = game; setSaveState(saveGame(game) ? 'saved' : 'error') }, [game])
  useEffect(() => {
    const aru = new Image(); aru.src = '/characters/aru/expressions/neutral.webp'
    const ara = new Image(); ara.src = '/characters/ara/expressions/neutral.webp'
    characterImagesRef.current = { aru, ara }
  }, [])
  useEffect(() => {
    if (paused) return
    const interval = speed === 0.5 ? 1600 : speed === 1 ? 850 : 500
    const timer = window.setInterval(() => setGame((current) => tickGame(current, speed === 2 ? 2 : 1)), interval)
    return () => window.clearInterval(timer)
  }, [paused, speed])

  const selectedUnit = game.units.find((unit) => unit.id === game.selectedUnit) ?? game.units[0]
  const ageCheck = canAdvanceEra(game)
  const settlementTier = getSettlementTier(game)
  const settlementProgress = getSettlementProgress(game)
  const roadSignature = game.buildings.filter((building) => building.progress >= 100).map((building) => `${building.id}:${building.kind}:${building.x}:${building.y}`).join('|')
  const villageRoads = useMemo(() => getVillageRoads(game), [game.seed, roadSignature])
  const visibleBuildings = useMemo(() => BUILDINGS.filter((item) => item.unlock === 0 || (item.unlock === 1 && game.era !== '신석기 정착기') || (item.unlock === 2 && game.era === '초기 철기')), [game.era])
  const selectedTarget = game.nodes.find((node) => node.id === selectedNode)
  const relationshipRows = useMemo(() => game.relationships.map((bond) => ({ ...bond, aName: game.units.find((unit) => unit.id === bond.a)?.name ?? '알 수 없음', bName: game.units.find((unit) => unit.id === bond.b)?.name ?? '알 수 없음' })).sort((a, b) => b.affinity - a.affinity).slice(0, 4), [game.relationships, game.units])
  const householdRows = useMemo(() => game.households.map((household) => {
    const memberNames = household.memberIds.map((id) => game.units.find((unit) => unit.id === id)?.name ?? '').filter(Boolean)
    const childNames = household.childIds.map((id) => game.units.find((unit) => unit.id === id)?.name ?? '').filter(Boolean)
    const home = game.buildings.find((building) => building.id === household.homeBuildingId)
    const homeNumber = home ? game.buildings.filter((building) => building.kind === 'hut' && building.id <= home.id).length : 0
    return { ...household, memberNames, childNames, homeLabel: home ? `움집 ${homeNumber || 1}` : '거처 미배정', residents: memberNames.length + childNames.length, productionLabel: `곡물 ${household.production?.grain ?? 0} · 토기 ${household.production?.pottery ?? 0} · 청동 ${household.production?.bronze ?? 0}` }
  }), [game.households, game.units, game.buildings])
  const neighborRows = game.neighbors ?? []
  const hasTradePost = tradePostReady(game)
  const localSpecialty = getLocalSpecialty(game)
  const regionalStanding = getRegionalStanding(game)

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
    // The child-friendly view uses the whole screen; the adult panel is an optional overlay.
    const availableWidth = width - 20
    const mapWidth = (MAP_W + MAP_H - 2) * TILE_W / 2
    const mapHeight = (MAP_W + MAP_H - 2) * TILE_H / 2
    const scale = Math.min((availableWidth - 8) / mapWidth, (height - 170) / mapHeight, desktop ? 1.14 : .95)
    const xMin = -(MAP_H - 1) * TILE_W / 2
    const xMax = (MAP_W - 1) * TILE_W / 2
    const yMin = 0
    const yMax = mapHeight
    const regionWidth = width
    const offsetX = regionWidth / 2 - ((xMin + xMax) / 2) * scale
    const offsetY = Math.max(72, (height - (yMax - yMin) * scale) / 2 - 8)
    const layout = { scale, offsetX, offsetY, width, height }
    layoutRef.current = layout
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    const bg = ctx.createLinearGradient(0, 0, width, height)
    bg.addColorStop(0, '#263a35'); bg.addColorStop(.55, '#35483b'); bg.addColorStop(1, '#1d302d')
    ctx.fillStyle = bg; ctx.fillRect(0, 0, width, height)
    ctx.save(); ctx.translate(offsetX, offsetY); ctx.scale(scale, scale)
    const current = stateRef.current
    const poly = (x: number, y: number) => { const p = iso(x, y); ctx.beginPath(); ctx.moveTo(p.x, p.y - TILE_H / 2); ctx.lineTo(p.x + TILE_W / 2, p.y); ctx.lineTo(p.x, p.y + TILE_H / 2); ctx.lineTo(p.x - TILE_W / 2, p.y); ctx.closePath() }

    // A gentle river valley with individually shaded isometric ground tiles.
    for (let sum = 0; sum < MAP_W + MAP_H - 1; sum += 1) {
      for (let y = 0; y < MAP_H; y += 1) {
        const x = sum - y
        if (x < 0 || x >= MAP_W) continue
        const terrain = terrainAt(x, y, current.seed)
        const p = iso(x, y)
        poly(x, y)
        ctx.fillStyle = tileColor(terrain, seeded(current.seed, x, y), current.season); ctx.fill()
        ctx.strokeStyle = terrain === 'water' ? 'rgba(166,207,194,.13)' : 'rgba(28,43,31,.13)'; ctx.lineWidth = .7; ctx.stroke()
        if (terrain !== 'water' && seeded(current.seed, x, y, 2) > .57) {
          ctx.fillStyle = terrain === 'hill' ? 'rgba(230,218,166,.13)' : 'rgba(220,225,166,.14)'
          ctx.beginPath(); ctx.ellipse(p.x - 5, p.y - 2, 1.3, .8, 0, 0, Math.PI * 2); ctx.fill()
        }
        if (terrain === 'water') {
          const ripple = Math.sin(animationTimeRef.current / 1100 + x * .7 + y * .4) * 2
          ctx.strokeStyle = 'rgba(188,220,206,.28)'; ctx.lineWidth = 1
          ctx.beginPath(); ctx.moveTo(p.x - 9 + ripple, p.y - 2); ctx.quadraticCurveTo(p.x, p.y - 5, p.x + 8 + ripple, p.y - 2); ctx.stroke()
          ctx.strokeStyle = 'rgba(215,229,207,.12)'; ctx.beginPath(); ctx.moveTo(p.x - 5 - ripple, p.y + 4); ctx.lineTo(p.x + 4 - ripple, p.y + 4); ctx.stroke()
        } else if (terrain === 'meadow' || terrain === 'grass') {
          const speck = seeded(current.seed, x, y, 55)
          if (speck > .62) {
            ctx.strokeStyle = terrain === 'meadow' ? 'rgba(222,211,139,.42)' : 'rgba(198,211,143,.25)'
            ctx.lineWidth = .8
            for (let blade = 0; blade < 3; blade += 1) {
              const bx = p.x - 8 + blade * 7 + (speck - .5) * 3
              ctx.beginPath(); ctx.moveTo(bx, p.y + 3); ctx.quadraticCurveTo(bx - 1, p.y - 1, bx + 1, p.y - 4 - blade % 2); ctx.stroke()
            }
          }
          if (terrain === 'meadow' && speck > .91) {
            ctx.fillStyle = 'rgba(239,220,157,.65)'; ctx.beginPath(); ctx.arc(p.x + 5, p.y - 3, 1.1, 0, Math.PI * 2); ctx.fill()
          }
        } else if (terrain === 'hill' && seeded(current.seed, x, y, 64) > .73) {
          ctx.fillStyle = 'rgba(44,49,38,.18)'; ctx.beginPath(); ctx.ellipse(p.x + 4, p.y + 1, 5, 2, -.2, 0, Math.PI * 2); ctx.fill()
          ctx.fillStyle = 'rgba(204,196,160,.26)'; ctx.beginPath(); ctx.moveTo(p.x - 4, p.y + 1); ctx.lineTo(p.x - 1, p.y - 4); ctx.lineTo(p.x + 2, p.y); ctx.closePath(); ctx.fill()
        } else if (terrain === 'shore' && seeded(current.seed, x, y, 76) > .55) {
          ctx.fillStyle = 'rgba(220,209,169,.35)'; ctx.beginPath(); ctx.ellipse(p.x - 4, p.y + 1, 2.4, 1.1, .3, 0, Math.PI * 2); ctx.fill()
          ctx.beginPath(); ctx.ellipse(p.x + 5, p.y - 2, 1.5, .8, -.2, 0, Math.PI * 2); ctx.fill()
        }
        if (current.season === '겨울' && terrain !== 'water' && seeded(current.seed, x, y, 92) > .78) {
          ctx.fillStyle = 'rgba(238,239,220,.46)'; ctx.beginPath(); ctx.arc(p.x - 5, p.y - 2, 1.8, 0, Math.PI * 2); ctx.fill()
          ctx.beginPath(); ctx.arc(p.x + 4, p.y + 2, 1.1, 0, Math.PI * 2); ctx.fill()
        }
      }
    }

    // Small ambient wildlife makes the valley feel alive without adding danger or combat.
    if (current.season !== '겨울') {
      for (let i = 0; i < 9; i += 1) {
        const tx = 2 + Math.floor(seeded(current.seed, i * 7 + 2, i * 11 + 3, 233) * (MAP_W - 4))
        const ty = 2 + Math.floor(seeded(current.seed, i * 13 + 1, i * 5 + 6, 239) * (MAP_H - 4))
        const terrain = terrainAt(tx, ty, current.seed)
        if (terrain !== 'meadow' && terrain !== 'grass') continue
        const p = iso(tx, ty)
        const phase = animationTimeRef.current / (850 + i * 75) + i * 2.1
        const bx = p.x + Math.sin(phase) * 7
        const by = p.y - 13 + Math.cos(phase * 1.3) * 3
        const wing = 1.2 + Math.abs(Math.sin(phase * 2.4)) * 1.8
        ctx.save(); ctx.translate(bx, by); ctx.rotate(Math.sin(phase) * .22)
        ctx.fillStyle = ['#f2d6a5', '#e7c4cf', '#d8d2a4', '#d7c7e8'][i % 4]
        ctx.beginPath(); ctx.ellipse(-2, 0, wing, 2.1, -.38, 0, Math.PI * 2); ctx.ellipse(2, 0, wing, 2.1, .38, 0, Math.PI * 2); ctx.fill()
        ctx.strokeStyle = 'rgba(91,79,61,.42)'; ctx.lineWidth = .55; ctx.beginPath(); ctx.moveTo(0,-1); ctx.lineTo(0,2); ctx.stroke()
        ctx.restore()
      }
    }
    // Fireflies softly glow near grass and water on warm evenings; they are decorative, not collectible rewards.
    if ((current.season === '여름' || current.season === '가을') && (getDayPhase(current.tick) === '저녁' || getDayPhase(current.tick) === '밤')) {
      for (let i = 0; i < 16; i += 1) {
        const tx = 3 + seeded(current.seed, i * 5 + 2, i * 3 + 1, 721) * (MAP_W - 6)
        const ty = 3 + seeded(current.seed, i * 11 + 4, i * 7 + 2, 722) * (MAP_H - 6)
        const terrain = terrainAt(Math.floor(tx), Math.floor(ty), current.seed)
        if (terrain !== 'meadow' && terrain !== 'grass' && terrain !== 'shore') continue
        const p = iso(tx, ty)
        const blink = .25 + (Math.sin(animationTimeRef.current / (190 + i * 17) + i * 2) + 1) * .34
        ctx.save(); ctx.fillStyle = `rgba(240,239,155,${blink})`; ctx.shadowColor = '#f5ec9c'; ctx.shadowBlur = 7
        ctx.beginPath(); ctx.arc(p.x, p.y - 7 + Math.sin(animationTimeRef.current / 500 + i) * 2, 1.35, 0, Math.PI * 2); ctx.fill(); ctx.restore()
      }
    }

    // A few tiny birds glide above the river in a slow looping arc.
    for (let i = 0; i < 4; i += 1) {
      const progress = ((animationTimeRef.current / 5200 + i * .26) % 1)
      const tx = 5 + progress * 15
      const ty = 5 + i * 1.35 + Math.sin(progress * Math.PI * 2 + i) * 1.2
      const p = iso(tx, ty)
      const wing = Math.sin(animationTimeRef.current / 160 + i) * 1.7
      ctx.strokeStyle = 'rgba(247,241,218,.68)'; ctx.lineWidth = 1.15; ctx.lineCap = 'round'
      ctx.beginPath(); ctx.moveTo(p.x - 4, p.y); ctx.quadraticCurveTo(p.x - 1, p.y - 3 - wing, p.x, p.y); ctx.quadraticCurveTo(p.x + 2, p.y - 3 + wing, p.x + 4, p.y); ctx.stroke()
    }

    // Organic footpaths connect the hearth with homes, fields and workshops.
    // They are derived from completed buildings and do not consume resources.
    for (const road of villageRoads) {
      const points = road.map((point) => iso(point.x, point.y))
      if (points.length < 2) continue
      ctx.save()
      ctx.lineCap = 'round'; ctx.lineJoin = 'round'
      ctx.beginPath(); points.forEach((point, index) => index === 0 ? ctx.moveTo(point.x, point.y + 2) : ctx.lineTo(point.x, point.y + 2))
      ctx.strokeStyle = 'rgba(42,37,27,.28)'; ctx.lineWidth = 10; ctx.stroke()
      ctx.beginPath(); points.forEach((point, index) => index === 0 ? ctx.moveTo(point.x, point.y + 1) : ctx.lineTo(point.x, point.y + 1))
      ctx.strokeStyle = 'rgba(180,151,103,.42)'; ctx.lineWidth = 5.5; ctx.stroke()
      ctx.setLineDash([2, 7]); ctx.lineWidth = 1.2; ctx.strokeStyle = 'rgba(225,205,163,.25)'; ctx.stroke(); ctx.setLineDash([])
      points.slice(1, -1).forEach((point, index) => {
        if (index % 2 !== 0) return
        ctx.fillStyle = 'rgba(205,185,143,.24)'; ctx.beginPath(); ctx.ellipse(point.x + (index % 3 - 1) * 2, point.y + 2, 1.8, .9, 0, 0, Math.PI * 2); ctx.fill()
      })
      ctx.restore()
    }

    // Borderlands: subtle rings show neighboring resource regions and current access status.
    for (const territory of (current.territories ?? [])) {
      const centers: Record<string, Point> = { 'west-river': { x: 23, y: 10 }, 'northeast-hills': { x: 3.5, y: 4 }, 'south-coast': { x: 4, y: 16 } }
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
    if (activeUnit?.path.length) {
      const visual = visualUnitsRef.current[activeUnit.id] ?? activeUnit
      const route = [iso(visual.x, visual.y), ...activeUnit.path.map((point) => iso(point.x, point.y))]
      ctx.save(); ctx.strokeStyle = 'rgba(250,220,163,.58)'; ctx.lineWidth = 2; ctx.setLineDash([3, 5])
      ctx.beginPath(); route.forEach((point, index) => index === 0 ? ctx.moveTo(point.x, point.y) : ctx.lineTo(point.x, point.y)); ctx.stroke()
      ctx.setLineDash([])
      route.slice(1).forEach((point, index) => { ctx.fillStyle = `rgba(255,226,174,${Math.max(.18,.55-index*.035)})`; ctx.beginPath(); ctx.arc(point.x, point.y, Math.max(1.5,3-index*.045), 0, Math.PI*2); ctx.fill() })
      ctx.restore()
    }

    // Resources.
    for (const node of current.nodes) {
      if (node.amount <= 0) continue
      if ((node.kind === 'copper' || node.kind === 'tin') && current.era === '신석기 정착기') continue
      if (node.kind === 'iron' && current.era !== '초기 철기') continue
      const p = iso(node.x, node.y)
      ctx.save(); ctx.translate(p.x, p.y - 3)
      if (node.kind === 'tree') {
        ctx.fillStyle = 'rgba(17,29,21,.4)'; ctx.beginPath(); ctx.ellipse(0, 8, 14, 5.5, 0, 0, Math.PI * 2); ctx.fill()
        ctx.fillStyle = '#523d2e'; ctx.fillRect(-3, -4, 6, 16)
        ctx.fillStyle = '#846044'; ctx.fillRect(-1.3, -2, 2, 12)
        const sway = Math.sin(animationTimeRef.current / 1500 + node.x * .8 + node.y) * .7
        ctx.translate(sway, 0)
        const canopy = current.season === '가을'
          ? ['#75543a', '#997044', '#8a603d', '#a07843', '#6d5735']
          : current.season === '겨울' ? ['#394a3c', '#526148', '#445541', '#596349', '#3f503d']
          : ['#294a35', '#52734a', '#3e6540', '#466d43', '#5a7948']
        const leafParts: Array<[number,number,number]> = [[0,-13,11],[-7,-7,8],[7,-6,8],[-2,-2,7],[5,-13,6]]
        leafParts.forEach(([ox, oy, r], index) => { ctx.fillStyle = canopy[index]; ctx.beginPath(); ctx.arc(ox, oy, r, 0, Math.PI * 2); ctx.fill() })
        ctx.fillStyle = 'rgba(211,222,155,.22)'; ctx.beginPath(); ctx.arc(-4, -16, 3.2, 0, Math.PI * 2); ctx.fill()
        ctx.fillStyle = 'rgba(20,40,27,.22)'; ctx.beginPath(); ctx.arc(7, -4, 3.5, 0, Math.PI * 2); ctx.fill()
      } else if (node.kind === 'berry') {
        ctx.fillStyle = '#476a3b'; ctx.beginPath(); ctx.ellipse(0, 0, 9, 5, 0, 0, Math.PI * 2); ctx.fill()
        for (const [x, y] of [[-5,-2],[1,-4],[5,0],[-1,2]] as number[][]) { ctx.fillStyle = '#a64d50'; ctx.beginPath(); ctx.arc(x,y,1.8,0,Math.PI*2); ctx.fill() }
      } else if (node.kind === 'deer') {
        const step = Math.sin(animationTimeRef.current / 360 + node.x) * 1.1
        ctx.fillStyle = 'rgba(25,35,26,.3)'; ctx.beginPath(); ctx.ellipse(0, 7, 11, 4, 0, 0, Math.PI * 2); ctx.fill()
        ctx.fillStyle = '#a77c4c'; ctx.beginPath(); ctx.ellipse(0, 0, 8, 4.6, -.15, 0, Math.PI * 2); ctx.fill()
        ctx.beginPath(); ctx.arc(8, -3, 3, 0, Math.PI * 2); ctx.fill()
        ctx.strokeStyle = '#5a412d'; ctx.lineWidth = 1.3; ctx.beginPath(); ctx.moveTo(-5, 2); ctx.lineTo(-6 - step, 8); ctx.moveTo(3,2); ctx.lineTo(4 + step,8); ctx.stroke()
        ctx.fillStyle = '#d7b77a'; ctx.beginPath(); ctx.arc(-8, -1, 2, 0, Math.PI * 2); ctx.fill()
        ctx.strokeStyle = '#d0b98e'; ctx.beginPath(); ctx.moveTo(8,-5); ctx.lineTo(6,-10); ctx.lineTo(4,-11); ctx.moveTo(8,-5); ctx.lineTo(10,-10); ctx.lineTo(12,-11); ctx.stroke()
      } else if (node.kind === 'stone' || node.kind === 'clay' || node.kind === 'copper' || node.kind === 'tin' || node.kind === 'iron') {
        const c = node.kind === 'clay' ? '#a87958' : node.kind === 'copper' ? '#a66a46' : node.kind === 'tin' ? '#a9b3ad' : node.kind === 'iron' ? '#4d5555' : '#90948b'
        ctx.fillStyle = 'rgba(21,27,25,.3)'; ctx.beginPath(); ctx.ellipse(0, 5, 11, 4, 0, 0, Math.PI * 2); ctx.fill()
        ctx.fillStyle = c; ctx.beginPath(); ctx.moveTo(-10,3); ctx.lineTo(-7,-4); ctx.lineTo(-1,-8); ctx.lineTo(7,-5); ctx.lineTo(10,2); ctx.lineTo(3,5); ctx.closePath(); ctx.fill()
        ctx.fillStyle = 'rgba(255,255,255,.2)'; ctx.beginPath(); ctx.moveTo(-6,-3); ctx.lineTo(-1,-7); ctx.lineTo(3,-4); ctx.closePath(); ctx.fill()
      } else if (node.kind === 'fish') {
        ctx.fillStyle = 'rgba(206,228,205,.7)'; ctx.beginPath(); ctx.ellipse(0, 0, 6, 2.5, 0, 0, Math.PI * 2); ctx.fill(); ctx.beginPath(); ctx.moveTo(-5,0); ctx.lineTo(-10,-3); ctx.lineTo(-10,3); ctx.closePath(); ctx.fill()
      }
      ctx.restore()
      if (selectedNode === node.id) { ctx.strokeStyle = '#f3d29c'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(p.x, p.y, 15, 0, Math.PI * 2); ctx.stroke() }
      ctx.fillStyle = 'rgba(16,25,21,.72)'; ctx.beginPath(); ctx.roundRect(p.x - 9, p.y + 8, 18, 9, 4); ctx.fill()
      ctx.fillStyle = '#f5ead4'; ctx.font = '7px sans-serif'; ctx.textAlign = 'center'; ctx.fillText(String(node.amount), p.x, p.y + 15)
    }

    // Buildings. Family huts carry a small hearth mark so assigned homes are visible.
    for (const building of current.buildings) {
      drawBuilding(ctx, building, buildingNames[building.kind])
      if (building.kind === 'hut' && building.progress >= 100 && building.householdId) {
        const p = iso(building.x, building.y)
        ctx.fillStyle = 'rgba(20,27,21,.78)'; ctx.beginPath(); ctx.arc(p.x + 17, p.y - 25, 6, 0, Math.PI * 2); ctx.fill()
        ctx.fillStyle = '#efc18d'; ctx.font = '8px sans-serif'; ctx.textAlign = 'center'; ctx.fillText('⌂', p.x + 17, p.y - 22)
      }
    }

    // Small gardens are persistent world objects and grow gently with the seasons.
    for (const garden of (current.gardens ?? [])) {
      const p = iso(garden.x, garden.y)
      const bloom = .45 + garden.growth / 180
      ctx.save(); ctx.translate(p.x, p.y)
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
      ctx.restore()
    }

    // Units.
    for (const unit of current.units) drawUnit(ctx, unit, unit.id === current.selectedUnit)

    // No raid markers are drawn in the peaceful village mode.

        // Crafted bronze heritage objects are displayed around the workshop as prestige markers.
    const heritageCount = Object.values(current.artifacts ?? {}).reduce((sum, value) => sum + value, 0)
    const bronzeWorkshop = current.buildings.find((building) => building.kind === 'bronze_workshop' && building.progress >= 100)
    if (heritageCount > 0 && bronzeWorkshop) {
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
    if (current.regionalNetwork?.leagueEstablished) {
      const hub = current.buildings.find((building) => building.kind === 'campfire')
      if (hub) { const p = iso(hub.x, hub.y); ctx.save(); ctx.fillStyle = 'rgba(19,29,22,.8)'; ctx.beginPath(); ctx.roundRect(p.x - 34, p.y - 58, 68, 13, 5); ctx.fill(); ctx.fillStyle = '#ebd49f'; ctx.font = 'bold 7px sans-serif'; ctx.textAlign = 'center'; ctx.fillText('이웃 마을 모임', p.x, p.y - 49); ctx.restore() }
    }

    // Incoming and departing trade caravans are visible in the isometric world.
    for (const caravan of (current.caravans ?? []).filter((item) => item.status !== 'returned')) {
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
    for (const project of (current.jointProjects ?? []).filter((item) => item.completed)) {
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
    if (phase === '밤') {
      for (let i = 0; i < 24; i += 1) {
        const sx = seeded(current.seed, i, 2, 511) * width
        const sy = 12 + seeded(current.seed, i, 5, 512) * Math.min(95, height * .24)
        ctx.fillStyle = `rgba(244,235,206,${.18 + seeded(current.seed, i, 8, 513) * .3})`
        ctx.beginPath(); ctx.arc(sx, sy, .65 + seeded(current.seed, i, 11, 514) * .7, 0, Math.PI * 2); ctx.fill()
      }
    }
  }, [selectedNode, villageRoads])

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
      if (now - lastPaint < 32) return
      lastPaint = now
      animationTimeRef.current = now
      const latest = stateRef.current
      for (const unit of latest.units) {
        const visual = visualUnitsRef.current[unit.id] ?? (visualUnitsRef.current[unit.id] = { x: unit.x, y: unit.y })
        const dx = unit.x - visual.x
        const dy = unit.y - visual.y
        visual.x += dx * .20
        visual.y += dy * .20
        if (Math.abs(dx) < .012) visual.x = unit.x
        if (Math.abs(dy) < .012) visual.y = unit.y
      }
      drawWorld()
    }
    frame = window.requestAnimationFrame(animate)
    return () => { observer.disconnect(); window.cancelAnimationFrame(frame) }
  }, [drawWorld])

  function drawBuilding(ctx: CanvasRenderingContext2D, building: Building, title: string) {
    const current = stateRef.current
    const p = iso(building.x, building.y)
    const progress = Math.max(0, Math.min(100, building.progress)) / 100
    ctx.save(); ctx.translate(p.x, p.y)
    ctx.fillStyle = 'rgba(12,21,16,.34)'; ctx.beginPath(); ctx.ellipse(0, 9, 24, 10, 0, 0, Math.PI * 2); ctx.fill()
    if (building.kind === 'campfire') {
      const phase = getDayPhase(stateRef.current.tick)
      const glow = ctx.createRadialGradient(0, -2, 3, 0, -2, phase === '밤' ? 58 : 39)
      glow.addColorStop(0, phase === '밤' ? 'rgba(255,166,77,.28)' : 'rgba(255,166,77,.16)')
      glow.addColorStop(1, 'rgba(255,166,77,0)')
      ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(0, -2, phase === '밤' ? 58 : 39, 0, Math.PI * 2); ctx.fill()
      ctx.fillStyle = '#6d6652'; ctx.beginPath(); ctx.ellipse(0, 4, 14, 7, 0, 0, Math.PI * 2); ctx.fill()
      ctx.strokeStyle = '#6c4930'; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(-11,4); ctx.lineTo(10,0); ctx.moveTo(-8,-1); ctx.lineTo(9,6); ctx.stroke()
      const flicker = Math.sin(animationTimeRef.current / 85) * 2
      ctx.fillStyle = '#d66d32'; ctx.beginPath(); ctx.moveTo(-5,1); ctx.quadraticCurveTo(-8,-10,0,-17-flicker); ctx.quadraticCurveTo(9,-8,5,1); ctx.closePath(); ctx.fill()
      ctx.fillStyle = '#f5c15e'; ctx.beginPath(); ctx.moveTo(-2,1); ctx.quadraticCurveTo(-4,-8,1,-12-flicker); ctx.quadraticCurveTo(6,-5,3,1); ctx.closePath(); ctx.fill()
      ctx.fillStyle = 'rgba(220,216,196,.25)'; ctx.beginPath(); ctx.arc(-3,-22-flicker,2.2,0,Math.PI*2); ctx.fill()
    } else if (building.kind === 'farm') {
      ctx.fillStyle = '#5c4932'; ctx.beginPath(); ctx.moveTo(-23,1); ctx.lineTo(0,-12); ctx.lineTo(23,1); ctx.lineTo(0,13); ctx.closePath(); ctx.fill()
      ctx.fillStyle = '#876644'; ctx.beginPath(); ctx.moveTo(-20,0); ctx.lineTo(0,-10); ctx.lineTo(20,0); ctx.lineTo(0,10); ctx.closePath(); ctx.fill()
      const cropStage = current.season === '봄' ? .28 : current.season === '여름' ? .82 : current.season === '가을' ? 1 : .08
      const cropColor = current.season === '가을' ? '#c5a34f' : current.season === '겨울' ? '#887b4c' : '#789650'
      for (let row=0;row<4;row++) {
        const yy = -5 + row * 3
        ctx.strokeStyle = 'rgba(58,42,29,.68)'; ctx.lineWidth = 1.4; ctx.beginPath(); ctx.moveTo(-16 + row*1.4, yy); ctx.lineTo(12 + row*1.4, yy+8); ctx.stroke()
        for (let col=0;col<5;col++) {
          const gx = -12 + col*6 + row*1.4
          const height = (1 + seeded(current.seed, building.x + col, building.y + row, 97) * 2.2) * cropStage
          ctx.strokeStyle = cropColor
          ctx.lineWidth = current.season === '겨울' ? 1 : 1.35
          ctx.beginPath(); ctx.moveTo(gx, yy+1); ctx.lineTo(gx-1.3, yy-1-height*2.8); ctx.moveTo(gx, yy+1); ctx.lineTo(gx+2.1, yy-height*2.2); ctx.stroke()
          if (current.season === '가을' && col % 2 === 0) { ctx.fillStyle = 'rgba(226,199,111,.78)'; ctx.beginPath(); ctx.arc(gx, yy-2-height*2.4, 1.1, 0, Math.PI*2); ctx.fill() }
        }
      }
      if (current.season === '겨울') {
        ctx.fillStyle = 'rgba(224,225,205,.38)'; ctx.fillRect(-18,-2,36,2)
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
      const roof = isWorkshop ? '#956548' : '#816044'
      ctx.fillStyle = '#8b6847'; ctx.beginPath(); ctx.moveTo(-22,2); ctx.lineTo(0,-11); ctx.lineTo(22,2); ctx.lineTo(0,14); ctx.closePath(); ctx.fill()
      ctx.fillStyle = roof; ctx.beginPath(); ctx.moveTo(-24,-4); ctx.lineTo(0,-31); ctx.lineTo(24,-4); ctx.lineTo(0,9); ctx.closePath(); ctx.fill()
      ctx.fillStyle = isWorkshop ? '#554134' : '#513d2d'; ctx.beginPath(); ctx.moveTo(-5,-1); ctx.lineTo(5,-1); ctx.lineTo(5,12); ctx.lineTo(-5,12); ctx.closePath(); ctx.fill()
      ctx.strokeStyle = '#c5a174'; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(-19,-4); ctx.lineTo(0,-26); ctx.lineTo(19,-4); ctx.stroke()
      if (isWorkshop) {
        ctx.fillStyle = '#b97843'; ctx.fillRect(-17,-2,6,7); ctx.fillStyle='#e2b66e'; ctx.fillRect(-15,-5,2,4)
        ctx.strokeStyle = '#e5c18d'; ctx.lineWidth = 1.4; ctx.beginPath(); ctx.moveTo(13,-15); ctx.lineTo(19,-23); ctx.lineTo(17,-28); ctx.stroke()
      } else if (building.kind === 'trade_post') {
        ctx.strokeStyle='#6c4e34'; ctx.lineWidth=2; ctx.beginPath(); ctx.moveTo(16,-24); ctx.lineTo(16,-43); ctx.stroke()
        ctx.fillStyle='#9a5545'; ctx.beginPath(); ctx.moveTo(16,-42); ctx.lineTo(29,-38); ctx.lineTo(16,-32); ctx.closePath(); ctx.fill()
      }
    }
    if (building.progress < 100) {
      ctx.fillStyle = 'rgba(14,20,16,.78)'; ctx.fillRect(-19, -39, 38, 5)
      ctx.fillStyle = '#e7b66e'; ctx.fillRect(-18, -38, 36 * progress, 3)
      ctx.fillStyle = '#f8edd8'; ctx.font = 'bold 8px sans-serif'; ctx.textAlign = 'center'; ctx.fillText(`${Math.round(building.progress)}%`,0,-43)
      // Construction stakes and scattered material make unfinished sites readable.
      ctx.strokeStyle = '#8f7048'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(-21,5); ctx.lineTo(-18,-4); ctx.moveTo(20,5); ctx.lineTo(17,-4); ctx.stroke()
    } else {
      ctx.fillStyle = 'rgba(16,24,18,.76)'; ctx.beginPath(); ctx.roundRect(-26,-42,52,12,5); ctx.fill()
      ctx.fillStyle='#f1e5cc'; ctx.font='bold 8px sans-serif'; ctx.textAlign='center'; ctx.fillText(title,0,-33)
    }
    ctx.restore()
  }

  function drawUnit(ctx: CanvasRenderingContext2D, unit: Unit, selected: boolean) {
    const visual = visualUnitsRef.current[unit.id] ?? unit
    const p = iso(visual.x, visual.y)
    const moving = Math.abs(unit.x - visual.x) + Math.abs(unit.y - visual.y) > .035 || unit.path.length > 0
    const bob = moving ? Math.sin(animationTimeRef.current / 75 + (unit.id === 'ara' ? 1 : 0)) * 1.8 : Math.sin(animationTimeRef.current / 680 + unit.x) * .55
    ctx.save(); ctx.translate(p.x, p.y + bob)
    if (unit.id !== 'aru' && unit.id !== 'ara' && (unit.ageDays ?? 420) < 48) ctx.scale((unit.ageDays ?? 420) < 24 ? .72 : .86, (unit.ageDays ?? 420) < 24 ? .72 : .86)
    ctx.fillStyle = 'rgba(12,22,17,.48)'; ctx.beginPath(); ctx.ellipse(0, 8, unit.id === 'player' ? 10 : 17, 5.5, 0, 0, Math.PI * 2); ctx.fill()
    if (selected) {
      ctx.strokeStyle = 'rgba(255,220,157,.9)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.ellipse(0, 4, 24, 10, 0, 0, Math.PI * 2); ctx.stroke()
      ctx.strokeStyle = 'rgba(255,220,157,.2)'; ctx.lineWidth = 5; ctx.beginPath(); ctx.ellipse(0, 4, 27, 12, 0, 0, Math.PI * 2); ctx.stroke()
    }
    if (unit.id === 'aru' || unit.id === 'ara') {
      // Keep the approved original portraits. The previous tiny 30x43 full-image squeeze
      // distorted their faces; this 52.4x59 frame preserves the source image's 836:941 ratio.
      const portrait = characterImagesRef.current[unit.id]
      if (portrait?.complete && portrait.naturalWidth > 0) {
        const w = 52.4
        const h = 59
        const left = -w / 2
        const top = -h + 9
        ctx.save()
        ctx.shadowColor = 'rgba(7,14,10,.62)'; ctx.shadowBlur = 8; ctx.shadowOffsetY = 3
        ctx.fillStyle = unit.id === 'aru' ? '#4b3a2d' : '#563b36'
        ctx.beginPath(); ctx.roundRect(left - 2, top - 2, w + 4, h + 4, [14, 14, 7, 7]); ctx.fill()
        ctx.beginPath(); ctx.roundRect(left, top, w, h, [12, 12, 5, 5]); ctx.clip()
        // Draw the original high-quality bust portrait without stretching or replacing it.
        ctx.drawImage(portrait, 0, 0, portrait.naturalWidth, portrait.naturalHeight, left, top, w, h)
        ctx.restore()
        ctx.strokeStyle = unit.id === 'aru' ? 'rgba(231,204,161,.98)' : 'rgba(241,195,181,.98)'
        ctx.lineWidth = selected ? 2 : 1.35
        ctx.beginPath(); ctx.roundRect(left, top, w, h, [12, 12, 5, 5]); ctx.stroke()
        ctx.fillStyle = 'rgba(16,22,18,.48)'; ctx.fillRect(left + 2, top + h - 10, w - 4, 8)
      } else {
        ctx.fillStyle = unit.color; ctx.beginPath(); ctx.ellipse(0, -18, 10, 13, 0, 0, Math.PI * 2); ctx.fill()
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
    // Nameplate sits above the portrait; the bigger frame keeps both approved faces legible.
    ctx.fillStyle = 'rgba(12,20,16,.88)'; ctx.beginPath(); ctx.roundRect(-21, -67, 42, 13, 5); ctx.fill()
    ctx.fillStyle = '#fff0d3'; ctx.font = 'bold 8px sans-serif'; ctx.textAlign = 'center'; ctx.fillText(unit.name, 0, -58)
    if (unit.ambientText && (unit.ambientUntilTick ?? -1) >= stateRef.current.tick) {
      const bubbleText = unit.ambientText.length > 19 ? `${unit.ambientText.slice(0, 18)}…` : unit.ambientText
      ctx.font = '7px sans-serif'
      const bubbleWidth = Math.min(112, Math.max(54, ctx.measureText(bubbleText).width + 14))
      ctx.fillStyle = 'rgba(255,250,235,.96)'; ctx.strokeStyle = 'rgba(103,83,59,.55)'; ctx.lineWidth = .8
      ctx.beginPath(); ctx.roundRect(-bubbleWidth / 2, -88, bubbleWidth, 16, 5); ctx.fill(); ctx.stroke()
      ctx.beginPath(); ctx.moveTo(-3, -72); ctx.lineTo(1, -68); ctx.lineTo(4, -72); ctx.closePath(); ctx.fill(); ctx.stroke()
      ctx.fillStyle = '#514534'; ctx.textAlign = 'center'; ctx.fillText(bubbleText, 0, -77)
    }
    if (unit.order !== 'idle' || unit.companionTask) {
      ctx.fillStyle = unit.order === 'hunt' ? '#e2a96d' : unit.order === 'build' ? '#d6be85' : '#b9d08d'
      ctx.beginPath(); ctx.arc(20, -47, 4.3, 0, Math.PI * 2); ctx.fill()
      ctx.fillStyle = '#263328'; ctx.font = 'bold 6px sans-serif'; ctx.fillText(unit.companionTask === 'garden_care' ? '✿' : unit.companionTask === 'nature_walk' ? '⌁' : unit.companionTask === 'festival_prep' ? '♫' : unit.companionTask === 'hearth_chat' ? '♡' : unit.order === 'hunt' ? '♡' : unit.order === 'build' ? '⌂' : unit.order === 'social' ? '♡' : unit.order === 'sleep' ? 'z' : '·', 20, -45)
    }
    ctx.restore()
  }

  function handleCanvasClick(event: ReactMouseEvent<HTMLCanvasElement>) {
    const rect = event.currentTarget.getBoundingClientRect()
    const layout = layoutRef.current
    const sx = event.clientX - rect.left
    const sy = event.clientY - rect.top
    const wx = (sx - layout.offsetX) / layout.scale
    const wy = (sy - layout.offsetY) / layout.scale
    const a = wx / (TILE_W / 2); const b = wy / (TILE_H / 2)
    const point = { x: Math.round((a + b) / 2), y: Math.round((b - a) / 2) }
    if (point.x < 0 || point.y < 0 || point.x >= MAP_W || point.y >= MAP_H) return
    const current = stateRef.current
    const clickedUnit = [...current.units].reverse().find((unit) => {
      const visual = visualUnitsRef.current[unit.id] ?? unit
      const p = iso(visual.x, visual.y)
      if (unit.id === 'aru' || unit.id === 'ara') {
        // Hit-test the full portrait card, not only the feet marker.
        return Math.abs(p.x - wx) <= 27 && wy >= p.y - 54 && wy <= p.y + 13
      }
      return Math.hypot(p.x - wx, p.y - wy) < 22
    })
    if (clickedUnit && !buildMode) {
      setGame((prev) => ({ ...prev, selectedUnit: clickedUnit.id }))
      setToast(`${clickedUnit.name} 선택됨 · ${clickedUnit.order === 'idle' ? '대기 중' : clickedUnit.order === 'hunt' ? '동물 친구 구경 중' : clickedUnit.order === 'build' ? '건설 중' : '작업 중'}`)
      return
    }
    if (buildMode) {
      const next = placeBuilding(current, buildMode, point)
      setGame(next); setBuildMode(null)
      setToast(next.buildings.length > current.buildings.length ? `${buildingNames[buildMode]} 건설을 시작했습니다.` : next.log[0])
      return
    }
    const clickedNode = [...current.nodes].reverse().find((node) => {
      if (node.amount <= 0) return false
      if ((node.kind === 'copper' || node.kind === 'tin') && current.era === '신석기 정착기') return false
      if (node.kind === 'iron' && current.era !== '초기 철기') return false
      const p = iso(node.x, node.y); return Math.hypot(p.x - wx, p.y - wy) < (node.kind === 'tree' ? 18 : 14)
    })
    if (clickedNode) {
      setSelectedNode(clickedNode.id)
      setGame((prev) => orderGather(prev, prev.selectedUnit, clickedNode.id))
      setToast(`${selectedUnit.name}에게 ${resourceMeta[clickedNode.kind].label} 작업을 맡겼습니다.`)
      return
    }
    setSelectedNode(null)
    setGame((prev) => orderMove(prev, prev.selectedUnit, point))
    setToast(`${selectedUnit.name}에게 이동을 지시했습니다.`)
  }

  function selectBuild(kind: BuildingKind) {
    if (!canBuild(game, kind)) { setToast('자원이 부족하거나 아직 해당 시대의 건축이 아닙니다.'); return }
    setBuildMode(kind); setToast(`${buildingNames[kind]}을(를) 지을 빈 땅을 선택하세요.`)
  }

  function runSimpleBuild(kind: BuildingKind) {
    // In the children's playground, decorating never consumes materials.
    const relaxed = { ...game, creativeMode: true, selectedUnit: 'player' }
    if (!canBuild(relaxed, kind)) { setToast('이 장식은 조금 더 자란 마을에서 만날 수 있어요.'); return }
    const point = recommendBuildingSite(relaxed, kind)
    if (!point) { setToast('마을에 새로 꾸밀 자리가 없어요.'); return }
    const next = placeBuilding(relaxed, kind, point)
    setGame({ ...next, creativeMode: true, selectedUnit: game.selectedUnit })
    setToast(`${BUILDINGS.find((item) => item.kind === kind)?.name ?? '새 건물'}을(를) 예쁜 자리에 놓았어요!`)
  }

  function plantSimpleGarden(kind: 'wildflower' | 'berry' | 'herb' | 'waterlily') {
    const relaxed = game.creativeMode ? game : { ...game, creativeMode: true }
    if (!canPlantGarden(relaxed, kind)) { setToast('정원을 만들 자리가 조금 더 필요해요.'); return }
    const next = plantGarden(relaxed, kind)
    setGame({ ...next, creativeMode: true })
    setToast(next.log[0] ?? '작은 정원을 만들었어요!')
  }

  function findNatureFriend() {
    const relaxed = game.creativeMode ? game : { ...game, creativeMode: true }
    const nextEntry = NATURE_GUIDE.find((entry) => !game.natureDiscoveries.some((item) => item.species === entry.species) && canObserveNature(game, entry.species))
    if (!nextEntry) { setToast('아직 새로운 친구가 보이지 않아요. 조금 뒤에 다시 찾아봐요!'); return }
    const next = observeNature(relaxed, nextEntry.species)
    setGame(next)
    setToast(`${nextEntry.icon} ${nextEntry.label}! 새로운 자연 친구를 만났어요.`)
  }

  function openSeasonFestival() {
    const relaxed = game.creativeMode ? game : { ...game, creativeMode: true }
    if (!canHoldSeasonalFestival(relaxed)) { setToast('다음 작은 축제는 며칠 뒤에 열 수 있어요.'); return }
    const next = holdSeasonalFestival(relaxed)
    setGame(next)
    setToast(next.log[0] ?? '마을에 축제가 시작됐어요!')
  }

  function sendFriendsForWalk() {
    if (!canStartCompanionNatureWalk(game)) { setToast('아루와 아라가 잠깐 쉬고 있어요. 조금 뒤에 다시 불러 주세요.'); return }
    const next = startCompanionNatureWalk(game)
    setGame(next)
    setToast('아루와 아라가 함께 숲길 산책을 떠났어요!')
  }

  function askFriendToCareGarden() {
    if (!game.gardens.length) { setKidTab('decorate'); setToast('먼저 작은 꽃밭을 만들어 주세요!'); return }
    const friend = (['ara', 'aru'] as const).find((id) => canCompanionCareGarden(game, id))
    if (!friend) { setToast('아루와 아라가 다른 일을 마치면 정원을 돌볼게요.'); return }
    const next = assignCompanionGardenCare(game, friend)
    setGame(next)
    setToast(`${friend === 'ara' ? '아라' : '아루'}가 꽃과 풀을 살피러 갔어요.`)
  }

  function startFreshGame() {
    if (!window.confirm('새로운 마을을 만들어 볼까요? 지금 마을은 브라우저에 백업되어 언제든 돌아올 수 있어요.')) return
    try {
      const currentSave = window.localStorage.getItem(SAVE_KEY)
      if (currentSave) { window.localStorage.setItem(`${SAVE_KEY}:backup`, currentSave); setHasBackup(true) }
    } catch { /* A backup is helpful but must never block starting a new village. */ }
    const next = newGame()
    setGame(next); setBuildMode(null); setSelectedNode(null); setToast('새로운 마을이 시작됐어요. 이전 마을은 백업되어 있습니다.')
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
      <canvas ref={canvasRef} className="game-canvas" onClick={handleCanvasClick} aria-label="마을 지도. 친구를 누르면 선택되고 나무와 열매를 누르면 친구가 다가가요." />
      <div className="game-topline">
        <div className="game-title-block"><span className="game-eyebrow">🌿 강가의 작은 마을</span><strong>{settlementTier}</strong><span>제{game.day}일 · {game.season}</span></div>
        <div className="game-controls"><button type="button" onClick={() => setPaused((v) => !v)} title={paused ? '계속 놀기' : '잠깐 쉬기'} aria-label={paused ? '계속 놀기' : '잠깐 쉬기'}>{paused ? <Play size={18}/> : <Pause size={18}/>}</button><button type="button" className="grownup-toggle" onClick={() => setShowParentPanel((value) => !value)} aria-expanded={showParentPanel}>{showParentPanel ? '놀이 화면' : '부모 메뉴'}</button></div>
      </div>
      <div className="resource-bar">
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
      </div>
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
          <div className="garden-summary"><span>🌱 정원 {game.gardens.length}/12</span><span>🌸 꽃과 풀의 성장 {game.gardens.length ? Math.round(game.gardens.reduce((sum, item) => sum + item.growth, 0) / game.gardens.length) : 0}%</span><span>🫐 열매 덤불 {game.gardens.filter((item) => item.kind === 'berry').length}곳</span></div>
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
            <div><b>{game.season === '봄' ? '들꽃 맞이 축제' : game.season === '여름' ? '강가 반딧불 축제' : game.season === '가을' ? '풍성한 열매 나눔' : '모닥불 옛이야기 밤'}</b><small>주민과 이웃이 함께하는 작은 계절 모임 · {game.creativeMode ? '재료 없이' : '식량 3'}</small></div>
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
        <div className="auto-work-row"><span><Sparkles size={13}/> 마을 친구들이 알아서 돕기</span><button type="button" className={game.autoWork ? 'switch on' : 'switch'} onClick={() => setGame((prev) => ({ ...prev, autoWork: !prev.autoWork }))}>{game.autoWork ? '켜짐' : '꺼짐'}</button></div>
        <div className="auto-work-row"><span><Heart size={13}/> 아루·아라의 자율 일상</span><button type="button" className={game.companionAutonomy !== false ? 'switch on' : 'switch'} aria-pressed={game.companionAutonomy !== false} onClick={() => setGame((prev) => ({ ...prev, companionAutonomy: prev.companionAutonomy === false }))}>{game.companionAutonomy !== false ? '켜짐' : '꺼짐'}</button></div>
        <small className="companion-autonomy-note">켜 두면 아루와 아라가 아침에는 정원과 숲을 살피고, 저녁에는 모닥불 곁에서 이야기를 나눕니다. 플레이어의 직접 명령이 항상 우선합니다.</small>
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
        <div className="kid-panel">
          {kidTab === 'friends' && <>
            <div className="kid-panel-heading"><strong>오늘은 누구와 놀까요?</strong><span>친구들은 마을에서 잘 지내고 있어요</span></div>
            <div className="kid-friends">
              {(['aru', 'ara'] as const).map((id) => {
                const friend = game.units.find((unit) => unit.id === id)
                if (!friend) return null
                const status = friend.companionTask === 'nature_walk' ? '🌿 산책 중' : friend.companionTask === 'garden_care' ? '🌼 정원 돌보는 중' : friend.companionTask === 'festival_prep' ? '🎈 축제 준비 중' : friend.companionTask === 'hearth_chat' ? '💬 이야기 중' : '😊 함께 놀 수 있어요'
                return <button type="button" key={id} className={`kid-friend-card ${game.selectedUnit === id ? 'selected' : ''}`} onClick={() => { setGame((prev) => ({ ...prev, selectedUnit: id })); setToast(`${friend.name}와 함께 마을을 둘러봐요!`) }}>
                  <img src={`/characters/${id}/expressions/soft-smile.webp`} alt={friend.name}/>
                  <span><strong>{friend.name}</strong><small>{status}</small></span>
                </button>
              })}
            </div>
            <div className="kid-action-row">
              <button type="button" className="kid-action primary" onClick={sendFriendsForWalk}>🌳 함께 산책하기</button>
              <button type="button" className="kid-action" onClick={askFriendToCareGarden}>🌼 꽃 돌보기</button>
            </div>
          </>}
          {kidTab === 'decorate' && <>
            <div className="kid-panel-heading"><strong>우리 마을을 꾸며요</strong><span>마음에 드는 것을 톡 눌러 보세요</span></div>
            <div className="kid-decor-grid">
              <button type="button" onClick={() => runSimpleBuild('hut')}><span>🏡</span><strong>작은 움집</strong></button>
              <button type="button" onClick={() => runSimpleBuild('training_yard')}><span>🛝</span><strong>놀이마당</strong></button>
              <button type="button" onClick={() => plantSimpleGarden('wildflower')}><span>🌼</span><strong>들꽃 심기</strong></button>
              <button type="button" onClick={() => plantSimpleGarden('berry')}><span>🫐</span><strong>열매 덤불</strong></button>
            </div>
          </>}
          {kidTab === 'discover' && <>
            <div className="kid-panel-heading"><strong>숲속에는 누가 살까요?</strong><span>새로운 자연 친구를 찾아봐요</span></div>
            <div className="kid-discovery-summary"><span>📖</span><strong>자연 친구 {game.natureDiscoveries.length}종을 만났어요</strong></div>
            <div className="kid-action-row">
              <button type="button" className="kid-action primary" onClick={findNatureFriend}>🔎 자연 친구 찾기</button>
              <button type="button" className="kid-action" onClick={openSeasonFestival}>🎉 작은 축제 열기</button>
            </div>
            {game.natureDiscoveries.length > 0 && <div className="kid-discovery-list">{game.natureDiscoveries.slice(-4).map((item) => { const entry = NATURE_GUIDE.find((guide) => guide.species === item.species); return <span key={item.species}>{entry?.icon} {entry?.label}</span> })}</div>}
          </>}
        </div>
        <nav className="kid-tabs" aria-label="놀이 메뉴">
          <button type="button" className={kidTab === 'friends' ? 'active' : ''} onClick={() => setKidTab('friends')}><span>🧑‍🤝‍🧑</span><strong>친구</strong></button>
          <button type="button" className={kidTab === 'decorate' ? 'active' : ''} onClick={() => setKidTab('decorate')}><span>🏡</span><strong>꾸미기</strong></button>
          <button type="button" className={kidTab === 'discover' ? 'active' : ''} onClick={() => setKidTab('discover')}><span>🦋</span><strong>구경하기</strong></button>
        </nav>
        <div className="kid-toast" role="status">{toast}</div>
      </section>}
      {showParentPanel && <div className="parent-panel-hint"><button type="button" onClick={() => setShowParentPanel(false)}>아이 놀이 화면으로 돌아가기</button><button type="button" onClick={() => setSpeed((value) => value === 0.5 ? 1 : value === 1 ? 2 : 0.5)}>속도 {speed}×</button><button type="button" onClick={startFreshGame}><RotateCcw size={13}/> 새 마을</button>{hasBackup && <button type="button" onClick={restorePreviousGame}>이전 마을 복원</button>}<span className={`save-indicator ${saveState}`}><span/> {saveState === 'saved' ? '자동 저장됨' : '저장 공간 확인 필요'}</span></div>}
      <div className="game-hint"><MapPin size={12}/>{toast}<span> · 친구를 선택하고 나무·열매를 눌러 함께 마을을 가꿔요</span></div>
      {buildMode && <button className="cancel-build" type="button" onClick={() => { setBuildMode(null); setToast('건설을 취소했습니다.') }}>건설 취소</button>}
      {selectedTarget && <div className="target-card"><strong>{resourceMeta[selectedTarget.kind].icon} {resourceMeta[selectedTarget.kind].label}</strong><span>남은 양 {selectedTarget.amount}</span><button type="button" onClick={() => setSelectedNode(null)}>×</button></div>}
    </section>
  )
}

function ResourceChip({ icon, label, value, warning = false }: { icon: string; label: string; value: number; warning?: boolean }) {
  return <div className={`resource-chip${warning ? ' warning' : ''}`}><span>{icon}</span><small>{label}</small><strong>{value}</strong></div>
}
