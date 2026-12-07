export type Terrain = 'grass' | 'meadow' | 'forest' | 'water' | 'shallowWater' | 'shore' | 'hill' | 'desert' | 'flowerHill' | 'rockMountain' | 'snowMountain'
export type ResourceKind = 'tree' | 'berry' | 'deer' | 'stone' | 'fish' | 'clay' | 'copper' | 'tin' | 'iron' | 'fiber'
export type BuildingKind = 'campfire' | 'hut' | 'storage' | 'farm' | 'kiln' | 'bronze_workshop' | 'trade_post' | 'iron_furnace' | 'palisade' | 'watchtower' | 'training_yard' | 'dolmen'
export type UnitId = string
export type WorkerRole = 'general' | 'forager' | 'hunter' | 'builder' | 'farmer' | 'craftsman' | 'guard'
export type Point = { x: number; y: number }

/** Converts analog/keyboard input into one of the four cardinal directions. */
export function cardinalDirection(x: number, y: number, deadZone = .18): Point {
  if (!Number.isFinite(x) || !Number.isFinite(y) || Math.hypot(x, y) < deadZone) return { x: 0, y: 0 }
  if (Math.abs(x) >= Math.abs(y)) return { x: Math.sign(x), y: 0 }
  return { x: 0, y: Math.sign(y) }
}
export type GardenKind = 'wildflower' | 'herb' | 'berry' | 'waterlily'
export type GardenPlot = Point & { id: string; kind: GardenKind; plantedDay: number; growth: number; care?: number; lastTendedDay?: number }
export type NatureSpecies = 'deer' | 'bird' | 'butterfly' | 'firefly' | 'wildflower' | 'herb' | 'fish' | 'rabbit' | 'squirrel' | 'sparrow' | 'magpie' | 'duck' | 'kingfisher' | 'grasshopper' | 'ladybug' | 'stagBeetle' | 'honeybee' | 'rhinocerosBeetle' | 'sunflower' | 'dandelion' | 'forsythia' | 'rose' | 'venusFlytrap' | 'sundew' | 'cactus' | 'scorpion' | 'desertFox' | 'oasis' | 'frog' | 'lotus' | 'trout' | 'carp' | 'catfish' | 'eel' | 'minnow' | 'loach' | 'salmon' | 'heron' | 'egret' | 'crane' | 'owl' | 'woodpecker' | 'pheasant' | 'swallow' | 'dragonfly' | 'prayingMantis' | 'cicada' | 'tigerBeetle' | 'cricket' | 'swallowtail' | 'monarch' | 'blueMorpho' | 'redAdmiral' | 'peacockButterfly' | 'whiteButterfly' | 'whiteStag' | 'riverOtter' | 'goldenCarp' | 'blackSwan' | 'moonMoth' | 'jewelBeetle' | 'giantDragonfly' | 'crimsonPheasant' | 'silverFox' | 'goldenTurtle' | 'mountainCat' | 'snowyOwl' | 'pearlButterfly' | 'rainbowTrout' | 'giantSalamander' | 'whale'
export type NatureDiscovery = { species: NatureSpecies; discoveredDay: number; season: '봄' | '여름' | '가을' | '겨울'; note: string }
export type FestivalRecord = { id: string; day: number; season: '봄' | '여름' | '가을' | '겨울'; title: string; memory: string }
export type CompanionTask = 'garden_care' | 'nature_walk' | 'festival_prep' | 'hearth_chat' | 'daily_moment' | 'wildlife_watch' | 'flower_pause' | 'playful_chat'
export type CompanionActivity = { id: string; day: number; tick: number; characterId: string; characterName: string; kind: CompanionTask | 'discovery' | 'festival' | 'daily_moment'; title: string; detail: string }
export type DailyMoment = { id: string; icon: string; title: string; description: string; aruLine: string; araLine: string }
export type ResourceNode = Point & { id: string; kind: ResourceKind; amount: number; max: number; territoryId?: string }
export type Building = Point & { id: string; kind: BuildingKind; progress: number; householdId?: string; milestoneRecorded?: boolean }
export type LifeStage = 'child' | 'adolescent' | 'adult'
export type BondKind = 'friend' | 'partner' | 'family'
export type SocialBond = { id: string; a: UnitId; b: UnitId; kind: BondKind; affinity: number; sinceDay: number; lastInteractionDay: number }
export type HouseholdProduction = { grain: number; food: number; pottery: number; bronze: number; ironTools: number }
export type Household = { id: string; memberIds: UnitId[]; childIds: UnitId[]; createdDay: number; nextChildDay: number; maxChildren: number; homeBuildingId?: string; production?: HouseholdProduction }
export type SettlementSpecialty = 'agriculture' | 'mining' | 'fishing'
export type DiplomacyStatus = 'neutral' | 'friendly' | 'allied' | 'tense' | 'hostile'
export type CaravanStatus = 'approaching' | 'arrived' | 'departing' | 'returned'
export type NeighborSettlement = { id: string; name: string; region: string; specialty: string; specialtyType: SettlementSpecialty; affinity: number; relation: DiplomacyStatus; incidentCount: number; lastIncidentDay: number; lastTradeDay: number; lastCaravanDay: number; lastDiplomacyDay: number; tradeCount: number }
export type TradeCaravan = { id: string; settlementId: string; status: CaravanStatus; startTick: number; arrivalTick: number; departTick: number; returnTick: number; visitorCount: number; traded: boolean }
export type LocalSpecialty = { type: SettlementSpecialty | 'craft' | 'mixed'; label: string; description: string }
export type JointProject = { id: string; settlementId: string; kind: 'trade_waymarker'; x: number; y: number; progress: number; completed: boolean; startedDay: number }
export type TradeOffer = { id: string; title: string; description: string; give: Partial<Stock>; receive: Partial<Stock>; minEra: '청동기' | '초기 철기' }
export type TerritoryAccess = 'neighbor' | 'shared' | 'local' | 'contested'
export type BorderTerritory = { id: string; name: string; neighborId: string; resourceLabel: string; localInfluence: number; neighborInfluence: number; access: TerritoryAccess; tension: number; lastActionDay: number; lastIncidentDay: number }
export type BronzeArtifactKind = 'liaoningDagger' | 'bronzeMirror' | 'ritualBell' | 'koreanDagger'
export type BronzeArtifacts = Record<BronzeArtifactKind, number>
export type RegionalNetwork = { leagueEstablished: boolean; councilCount: number; lastCouncilDay: number; lastRitualDay: number }
export type RegionalStanding = { score: number; title: string; alliedCount: number; memberNames: string[]; controlledTerritories: number; sharedTerritories: number }
export type RaidThreat = { id: string; settlementId: string; attackers: number; strength: number; arrivalTick: number; stage: 'warning' | 'assault' }
export type BattleRecord = { id: string; day: number; settlementName: string; outcome: 'defended' | 'raided'; attackStrength: number; defenseStrength: number; losses: number }
export type MilitaryState = { stoneSpears: number; bronzeWeapons: number; ironWeapons: number; defensePrepared: boolean; raidsDefended: number; raidsSuffered: number; lastRaidDay: number; threat: RaidThreat | null; battleHistory: BattleRecord[] }
export type CultureMilestone = { id: string; day: number; title: string; description: string; category: 'culture' | 'leadership' | 'defense' | 'exploration' | 'era' }
export type CultureState = { leaderId: UnitId | null; dolmenCount: number; rituals: number; prestige: number; milestones: CultureMilestone[]; lastPicnicDay?: number; lastNatureWalkDay?: number; lastFestivalDay?: number; festivalCount?: number; festivalUntilTick?: number; festivalPrep?: number }
export type PeninsulaRegionStatus = 'capital' | 'undiscovered' | 'expedition' | 'discovered' | 'outpost' | 'settlement'
export type PeninsulaRegion = { id: string; name: string; zone: string; description: string; specialty: SettlementSpecialty; specialtyLabel: string; resourceLabel: string; distanceDays: number; status: PeninsulaRegionStatus; population: number; influence: number; mapX: number; mapY: number; lastExpeditionDay: number; lastSupportDay: number; unlockEra: Era }
export type PeninsulaExpedition = { id: string; regionId: string; startTick: number; arrivalTick: number; settlers: number; status: 'travelling' | 'arrived' }
export type PeninsulaNetwork = { regions: PeninsulaRegion[]; expeditions: PeninsulaExpedition[] }

export type Unit = Point & {
  id: UnitId
  name: string
  color: string
  path: Point[]
  targetId: string | null
  order: 'idle' | 'move' | 'gather' | 'hunt' | 'build' | 'social' | 'sleep'
  progress: number
  /** Player-directed gathering pauses at the resource until the player starts each work action. */
  manualGather?: boolean
  gatheringStarted?: boolean
  health: number
  autonomous: boolean
  role: WorkerRole
  mood?: number
  ageDays?: number
  lifeStage?: LifeStage
  generation?: number
  parents?: UnitId[]
  householdId?: string
  homeBuildingId?: string
  companionTask?: CompanionTask | null
  companionTaskTarget?: Point
  /** In-game tick when a completed daily nature visit should finish its quiet pause. */
  companionTaskUntilTick?: number
  /** Next in-game tick at which a calm idle companion may start a small ambient activity. */
  companionNextIdleTick?: number
  ambientText?: string
  ambientUntilTick?: number
}
export type Stock = { food: number; wood: number; stone: number; fiber: number; hide: number; grain: number; clay: number; pottery: number; copper: number; tin: number; bronze: number; iron: number; ironTools: number }
export type Era = '신석기 정착기' | '청동기' | '초기 철기'
export type GameState = {
  version: 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 | 12 | 13 | 14 | 15 | 16
  /** Spatial layout revision; version 2 expands the world to 260×200 tiles. */
  mapVersion?: number
  seed: number
  day: number
  season: '봄' | '여름' | '가을' | '겨울'
  /** Day on which the current season began; optional for older save compatibility. */
  seasonStartDay?: number
  era: Era
  knowledge: number
  stock: Stock
  units: Unit[]
  relationships: SocialBond[]
  households: Household[]
  neighbors: NeighborSettlement[]
  caravans: TradeCaravan[]
  jointProjects: JointProject[]
  territories: BorderTerritory[]
  artifacts: BronzeArtifacts
  regionalNetwork: RegionalNetwork
  military: MilitaryState
  culture: CultureState
  peninsula: PeninsulaNetwork
  gardens: GardenPlot[]
  natureDiscoveries: NatureDiscovery[]
  /** Persistent familiarity earned through gentle wildlife interactions. */
  natureAffinity?: Partial<Record<NatureSpecies, number>>
  /** Species that reached full trust; each bond unlocks a one-time gift. */
  natureBonds?: NatureSpecies[]
  /** Building ids visited by the companions; optional for older saves. */
  visitedBuildings?: string[]
  /** 12×12 map chunks seen by the selected companion; optional for older saves. */
  exploredChunks?: string[]
  /** Remaining uses of the currently carried stone axe. */
  stoneAxeDurability?: number
  /** Number of stone axes made by this community. */
  stoneAxeCraftCount?: number
  /** First-tool tutorial is completed after the first stone axe is made. */
  toolTutorialCompleted?: boolean
  festivals: FestivalRecord[]
  companionActivities: CompanionActivity[]
  nodes: ResourceNode[]
  buildings: Building[]
  tick: number
  log: string[]
  selectedUnit: UnitId
  autoWork: boolean
  /** Optional relaxed sandbox: building materials are not consumed. */
  creativeMode?: boolean
  /** Keeps the child-facing village calm: companions follow the selected character and residents do not roam independently. */
  calmScene?: boolean
  /** Enables autonomous, peaceful daily activities for Aru and Ara when calmScene is disabled. */
  companionAutonomy?: boolean
}

export const MAP_W = 260
export const MAP_H = 200
export const TILE_W = 46
export const TILE_H = 26
// Keep the starting camp centered when expanding legacy 26×20 worlds to the
// larger exploration map. The old camp reference tile remains (8, 11).
export const MAP_HOME_OFFSET_X = Math.floor(MAP_W / 2) - 8
export const MAP_HOME_OFFSET_Y = Math.floor(MAP_H / 2) - 11
export const MAP_HOME_CENTER = { x: MAP_HOME_OFFSET_X + 7.5, y: MAP_HOME_OFFSET_Y + 11 }
export const SAVE_KEY = 'stone-age-companion:han peninsula game:v1'
export const STONE_AXE_MAX_DURABILITY = 24
export const STONE_AXE_COST: Partial<Stock> = { wood: 2, stone: 1, fiber: 1 }
export const TICKS_PER_DAY = 42
export const DAYS_PER_SEASON = 7
export type DayPhase = '새벽' | '아침' | '낮' | '저녁' | '밤'
export type Weather = 'sunny' | 'cloudy' | 'rainy'

export function getDayPhase(tick: number): DayPhase {
  const hour = ((tick % TICKS_PER_DAY) / TICKS_PER_DAY) * 24
  if (hour < 5) return '새벽'
  if (hour < 11) return '아침'
  if (hour < 16) return '낮'
  if (hour < 20) return '저녁'
  return '밤'
}

export function getCommunityMood(units: Unit[]): number {
  if (!units.length) return 0
  return Math.round(units.reduce((sum, unit) => sum + (unit.mood ?? 70), 0) / units.length)
}

function random01(seed: number, x: number, y: number, salt = 0): number {
  let n = Math.imul(seed ^ salt, 0x45d9f3b)
  n = Math.imul(n ^ (x * 374761393), 0x45d9f3b)
  n = Math.imul(n ^ (y * 668265263), 0x45d9f3b)
  n = (n ^ (n >>> 16)) >>> 0
  return n / 4294967295
}

export function getWeatherForDay(seed: number, day: number): Weather {
  // A predictable seven-day rhythm guarantees that every weather mood appears
  // regularly, while the seed varies which day of the cycle starts with rain.
  const cycleDay = ((Math.floor(day) - 1 + Math.abs(seed % 7)) % 7 + 7) % 7
  if (cycleDay === 0 || cycleDay === 5) return 'rainy'
  if (cycleDay === 2 || cycleDay === 3) return 'cloudy'
  return 'sunny'
}

function smoothNoise(seed: number, x: number, y: number, salt: number, scale: number): number {
  const sampleX = x / scale
  const sampleY = y / scale
  const x0 = Math.floor(sampleX)
  const y0 = Math.floor(sampleY)
  const rawX = sampleX - x0
  const rawY = sampleY - y0
  const blendX = rawX * rawX * (3 - 2 * rawX)
  const blendY = rawY * rawY * (3 - 2 * rawY)
  const topLeft = random01(seed, x0, y0, salt)
  const topRight = random01(seed, x0 + 1, y0, salt)
  const bottomLeft = random01(seed, x0, y0 + 1, salt)
  const bottomRight = random01(seed, x0 + 1, y0 + 1, salt)
  const top = topLeft + (topRight - topLeft) * blendX
  const bottom = bottomLeft + (bottomRight - bottomLeft) * blendX
  return top + (bottom - top) * blendY
}

/** Three shallow fords connect both banks of the winding central river. */
const RIVER_FORD_CENTERS = [MAP_HOME_OFFSET_Y - 47, Math.round(MAP_HOME_CENTER.y), MAP_HOME_OFFSET_Y + 65]

export function isRiverFordTile(x: number, y: number): boolean {
  const riverX = Math.round(MAP_W * 0.577 + Math.sin(y * 0.038) * 22 + Math.sin(y * 0.017) * 13)
  return RIVER_FORD_CENTERS.some((centerY) => Math.abs(y - centerY) <= 2)
    && Math.abs(x - riverX) < 3.8
}
function calculateTerrainAt(x: number, y: number, seed: number): Terrain {
  const clearing = Math.hypot(x - MAP_HOME_CENTER.x, y - MAP_HOME_CENTER.y) < 4.8
  const seaDistance = Math.pow((x - MAP_W * .13) / 27, 2) + Math.pow((y - MAP_H * .86) / 20, 2)
  const seaEdge = (smoothNoise(seed, x, y, 811, 9) - .5) * .26
  if (seaDistance < .78 + seaEdge) return 'water'
  if (seaDistance < 1.02 + seaEdge) return 'shallowWater'
  if (seaDistance < 1.28 + seaEdge) return 'shore'
  const river = Math.round(MAP_W * 0.577 + Math.sin(y * 0.038) * 22 + Math.sin(y * 0.017) * 13)
  const distance = Math.abs(x - river)
  // A broad sea basin in the south-west joins the existing winding river system.
  // The river remains deep except at three broad, walkable shallow-water fords.
  if (distance < 3.8) return isRiverFordTile(x, y) ? 'shallowWater' : 'water'
  if (distance < 7.2) return 'shallowWater'
  if (distance < 15.5) return 'shore'
  const flowerDistance = Math.pow((x - MAP_W * .18) / 25, 2) + Math.pow((y - MAP_H * .17) / 22, 2)
  const flowerEdge = (smoothNoise(seed, x, y, 812, 8) - .5) * .22
  if (!clearing && flowerDistance < .92 + flowerEdge) return 'flowerHill'
  const snowDistance = Math.pow((x - MAP_W * .82) / 24, 2) + Math.pow((y - MAP_H * .15) / 22, 2)
  const snowEdge = (smoothNoise(seed, x, y, 813, 8) - .5) * .24
  if (snowDistance < .94 + snowEdge) return 'snowMountain'
  const rockDistance = Math.pow((x - MAP_W * .84) / 26, 2) + Math.pow((y - MAP_H * .78) / 24, 2)
  const rockEdge = (smoothNoise(seed, x, y, 814, 9) - .5) * .24
  if (rockDistance < .95 + rockEdge) return 'rockMountain'
  // One bounded dryland region replaces scattered dark-brown patches.
  const desertDistance = Math.pow((x - MAP_W * 0.16) / 25, 2) + Math.pow((y - MAP_H * 0.53) / 23, 2)
  const desertEdge = (smoothNoise(seed, x, y, 131, 7) - 0.5) * 0.34
  if (desertDistance < 1 + desertEdge) return 'desert'
  const hillNoise = smoothNoise(seed, x, y, 29, 28)
  if (!clearing && hillNoise > 0.90) return 'hill'
  const forestNoise = smoothNoise(seed, x, y, 71, 32) + smoothNoise(seed, x - 2, y + 2, 17, 36) * 0.30
  if (!clearing && forestNoise > 0.73) return 'forest'
  if (smoothNoise(seed, x, y, 113, 24) > 0.72) return 'meadow'
  return 'grass'
}

const TERRAIN_VALUES: Terrain[] = ['grass', 'meadow', 'forest', 'hill', 'water', 'shallowWater', 'shore', 'desert', 'flowerHill', 'rockMountain', 'snowMountain']
const terrainCache = new Map<number, Uint8Array>()

const EXPLORATION_CHUNK_SIZE = 12

function revealExploration(explored: string[] | undefined, point: Point, radius = 1): string[] {
  const keys = new Set(explored ?? [])
  const centerX = Math.floor(point.x / EXPLORATION_CHUNK_SIZE)
  const centerY = Math.floor(point.y / EXPLORATION_CHUNK_SIZE)
  for (let dy = -radius; dy <= radius; dy += 1) for (let dx = -radius; dx <= radius; dx += 1) {
    if (dx * dx + dy * dy > radius * radius + 1) continue
    const x = centerX + dx, y = centerY + dy
    if (x >= 0 && y >= 0 && x <= Math.floor((MAP_W - 1) / EXPLORATION_CHUNK_SIZE) && y <= Math.floor((MAP_H - 1) / EXPLORATION_CHUNK_SIZE)) keys.add(`${x},${y}`)
  }
  return [...keys]
}

export function terrainAt(x: number, y: number, seed: number): Terrain {
  if (!Number.isInteger(x) || !Number.isInteger(y) || x < 0 || y < 0 || x >= MAP_W || y >= MAP_H) {
    return calculateTerrainAt(x, y, seed)
  }
  let grid = terrainCache.get(seed)
  if (!grid) {
    grid = new Uint8Array(MAP_W * MAP_H)
    for (let row = 0; row < MAP_H; row += 1) {
      for (let column = 0; column < MAP_W; column += 1) {
        grid[row * MAP_W + column] = TERRAIN_VALUES.indexOf(calculateTerrainAt(column, row, seed))
      }
    }
    terrainCache.set(seed, grid)
    // Keep at most two explored worlds in memory.
    if (terrainCache.size > 2) terrainCache.delete(terrainCache.keys().next().value as number)
  }
  return TERRAIN_VALUES[grid[y * MAP_W + x]] ?? 'grass'
}

function node(id: string, kind: ResourceKind, x: number, y: number, amount: number): ResourceNode {
  return { id, kind, x, y, amount, max: amount }
}

function territoryForPoint(x: number, y: number): string | undefined {
  const localX = x - MAP_HOME_OFFSET_X
  const localY = y - MAP_HOME_OFFSET_Y
  if (localX <= 6 && localY <= 7) return 'northeast-hills'
  if (localX <= 7 && localY >= 13) return 'south-coast'
  if ((localX >= 13 && localX <= 18 && localY <= 15) || (localX >= 19 && localY <= 15)) return 'west-river'
  return undefined
}

function nearestTerrainAnchor(seed: number, preferred: Point, allowed: Terrain[], radius: number, salt: number): Point | null {
  let best: { point: Point; score: number } | null = null
  const minX = Math.max(2, Math.floor(preferred.x - radius))
  const maxX = Math.min(MAP_W - 3, Math.ceil(preferred.x + radius))
  const minY = Math.max(2, Math.floor(preferred.y - radius))
  const maxY = Math.min(MAP_H - 3, Math.ceil(preferred.y + radius))
  for (let y = minY; y <= maxY; y += 1) for (let x = minX; x <= maxX; x += 1) {
    if (!allowed.includes(terrainAt(x, y, seed))) continue
    const d = Math.hypot(x - preferred.x, y - preferred.y)
    if (d > radius) continue
    const score = d + random01(seed, x, y, salt) * 1.65
    if (!best || score < best.score) best = { point: { x, y }, score }
  }
  return best?.point ?? null
}

function createNodes(seed: number): ResourceNode[] {
  const nodes: ResourceNode[] = []
  let index = 0
  for (let y = 1; y < MAP_H - 1; y += 1) {
    for (let x = 1; x < MAP_W - 1; x += 1) {
      const terrain = terrainAt(x, y, seed)
      if ((terrain === 'meadow' || terrain === 'grass' || terrain === 'forest' || terrain === 'flowerHill') && random01(seed, x, y, 203) > 0.987 && Math.hypot(x - MAP_HOME_CENTER.x, y - MAP_HOME_CENTER.y) > 3) nodes.push(node(`n${index++}`, 'berry', x, y, 5 + Math.floor(random01(seed, x, y, 204) * 5)))
      if ((terrain === 'hill' || terrain === 'shore' || terrain === 'rockMountain') && random01(seed, x, y, 206) > 0.978) nodes.push(node(`n${index++}`, 'stone', x, y, 6 + Math.floor(random01(seed, x, y, 207) * 7)))
      if (terrain === 'shallowWater' && random01(seed, x, y, 208) > 0.84) nodes.push(node(`n${index++}`, 'fish', x, y, 4 + Math.floor(random01(seed, x, y, 209) * 5)))
      if (terrain === 'shore' && random01(seed, x, y, 213) > 0.93) nodes.push(node(`n${index++}`, 'clay', x, y, 5 + Math.floor(random01(seed, x, y, 214) * 4)))
      if ((terrain === 'hill' || terrain === 'rockMountain') && random01(seed, x, y, 210) > 0.986) nodes.push(node(`n${index++}`, 'copper', x, y, 4))
      if ((terrain === 'hill' || terrain === 'rockMountain') && random01(seed, x, y, 211) > 0.991) nodes.push(node(`n${index++}`, 'tin', x, y, 3))
      if ((terrain === 'hill' || terrain === 'rockMountain') && random01(seed, x, y, 212) > 0.994) nodes.push(node(`n${index++}`, 'iron', x, y, 5))
    }
  }
  // The landscape is arranged in readable groves, meadows and riverside patches.
  // Resource placement is seeded and deterministic, with a small irregular edge
  // so the clusters feel natural rather than like a grid of identical circles.
  const occupied = new Set(nodes.map((item) => `${item.x},${item.y}`))
  const grovePreferences: Point[] = [
    { x: MAP_HOME_OFFSET_X - 28, y: MAP_HOME_OFFSET_Y - 22 },
    { x: MAP_HOME_OFFSET_X + 34, y: MAP_HOME_OFFSET_Y - 25 },
    { x: MAP_HOME_OFFSET_X - 42, y: MAP_HOME_OFFSET_Y + 24 },
    { x: MAP_HOME_OFFSET_X + 43, y: MAP_HOME_OFFSET_Y + 29 },
    { x: 34, y: 34 }, { x: 112, y: 28 }, { x: 214, y: 48 },
    { x: 30, y: 155 }, { x: 135, y: 168 }, { x: 229, y: 165 },
    { x: 72, y: 95 }, { x: 190, y: 112 },
    { x: 18, y: 92 }, { x: 244, y: 98 }, { x: 122, y: 18 }, { x: 126, y: 184 },
    { x: 42, y: 182 }, { x: 218, y: 18 }, { x: 82, y: 45 }, { x: 178, y: 154 },
  ]
  const groveOffsets: Point[] = [
    { x: 0, y: 0 }, { x: -1, y: -1 }, { x: 1, y: -1 }, { x: -1, y: 1 }, { x: 1, y: 1 },
    { x: -2, y: 0 }, { x: 2, y: 0 }, { x: 0, y: -2 }, { x: 0, y: 2 },
    { x: -3, y: -2 }, { x: 3, y: -2 }, { x: -3, y: 2 }, { x: 3, y: 2 },
    { x: -4, y: 0 }, { x: 4, y: 0 }, { x: -2, y: -4 }, { x: 2, y: -4 },
    { x: -2, y: 4 }, { x: 2, y: 4 }, { x: -5, y: -2 }, { x: 5, y: 2 },
    { x: -5, y: 2 }, { x: 5, y: -2 }, { x: 0, y: -5 }, { x: 0, y: 5 },
    // A few outer-edge trees thicken each grove without closing its walking gaps.
    { x: -6, y: -2 }, { x: 6, y: -2 }, { x: -6, y: 2 }, { x: 6, y: 2 },
  ]
  grovePreferences.forEach((preferred, groveIndex) => {
    const anchor = nearestTerrainAnchor(seed, preferred, ['forest'], 24, 3200 + groveIndex)
    if (!anchor) return
    for (const offset of groveOffsets) {
      const x = anchor.x + offset.x
      const y = anchor.y + offset.y
      const key = `${x},${y}`
      if (x < 2 || y < 2 || x >= MAP_W - 2 || y >= MAP_H - 2 || occupied.has(key) || terrainAt(x, y, seed) !== 'forest') continue
      nodes.push(node(`n${index++}`, 'tree', x, y, 7 + Math.floor(random01(seed, x, y, 3202) * 5)))
      occupied.add(key)
    }
  })

  // Fiber grows in small, harvestable meadow patches: families can gather grass
  // and reeds before spending them on huts, gardens or fences.
  const fiberPreferences: Point[] = [
    { x: MAP_HOME_OFFSET_X + 12, y: MAP_HOME_OFFSET_Y + 17 },
    { x: MAP_HOME_OFFSET_X + 25, y: MAP_HOME_OFFSET_Y - 12 },
    { x: MAP_W * .22, y: MAP_H * .62 }, { x: MAP_W * .78, y: MAP_H * .33 },
    { x: MAP_W * .12, y: MAP_H * .18 }, { x: MAP_W * .36, y: MAP_H * .42 },
    { x: MAP_W * .68, y: MAP_H * .54 }, { x: MAP_W * .88, y: MAP_H * .80 },
    { x: MAP_W * .54, y: MAP_H * .88 }, { x: MAP_W * .42, y: MAP_H * .15 },
    { x: MAP_W * .43, y: MAP_H * .30 }, { x: MAP_W * .88, y: MAP_H * .55 },
  ]
  const fiberOffsets: Point[] = [{ x: 0, y: 0 }, { x: -1, y: 0 }, { x: 1, y: 0 }, { x: 0, y: -1 }, { x: 0, y: 1 }, { x: -2, y: -1 }, { x: 2, y: 1 }, { x: -2, y: 1 }, { x: 2, y: -1 }, { x: -3, y: 0 }, { x: 3, y: 0 }]
  fiberPreferences.forEach((preferred, patchIndex) => {
    const anchor = nearestTerrainAnchor(seed, preferred, ['meadow', 'grass', 'shore'], 20, 3300 + patchIndex)
    if (!anchor) return
    for (const offset of fiberOffsets) {
      const x = anchor.x + offset.x
      const y = anchor.y + offset.y
      const key = `${x},${y}`
      if (occupied.has(key) || terrainAt(x, y, seed) === 'water' || terrainAt(x, y, seed) === 'hill') continue
      nodes.push(node(`n${index++}`, 'fiber', x, y, 5 + Math.floor(random01(seed, x, y, 3301) * 3)))
      occupied.add(key)
    }
  })

  // Stone outcrops form broad, findable clusters rather than a few lucky tiles.
  const stonePreferences: Point[] = [
    { x: MAP_HOME_OFFSET_X - 17, y: MAP_HOME_OFFSET_Y - 20 },
    { x: MAP_HOME_OFFSET_X + 34, y: MAP_HOME_OFFSET_Y - 18 },
    { x: MAP_HOME_OFFSET_X - 37, y: MAP_HOME_OFFSET_Y + 26 },
    { x: MAP_HOME_OFFSET_X + 39, y: MAP_HOME_OFFSET_Y + 30 },
    { x: MAP_W * .12, y: MAP_H * .46 }, { x: MAP_W * .82, y: MAP_H * .18 },
    { x: MAP_W * .78, y: MAP_H * .82 }, { x: MAP_W * .36, y: MAP_H * .87 },
    { x: MAP_W * .84, y: MAP_H * .78 }, { x: MAP_W * .90, y: MAP_H * .86 },
  ]
  const stoneOffsets: Point[] = [{ x: 0, y: 0 }, { x: -1, y: 0 }, { x: 1, y: 0 }, { x: 0, y: -1 }, { x: 0, y: 1 }, { x: -2, y: -1 }, { x: 2, y: -1 }, { x: -2, y: 1 }, { x: 2, y: 1 }, { x: -3, y: 0 }, { x: 3, y: 0 }, { x: 0, y: -3 }]
  stonePreferences.forEach((preferred, patchIndex) => {
    const anchor = nearestTerrainAnchor(seed, preferred, ['hill', 'shore', 'rockMountain'], 32, 3350 + patchIndex)
    if (!anchor) return
    for (const offset of stoneOffsets) {
      const x = anchor.x + offset.x, y = anchor.y + offset.y
      const key = `${x},${y}`
      if (occupied.has(key) || x < 2 || y < 2 || x >= MAP_W - 2 || y >= MAP_H - 2 || !['hill', 'shore', 'rockMountain'].includes(terrainAt(x, y, seed))) continue
      nodes.push(node(`n${index++}`, 'stone', x, y, 6 + Math.floor(random01(seed, x, y, 3351) * 5)))
      occupied.add(key)
    }
  })

  // Deer graze in little family groups at meadow edges, rather than appearing
  // as isolated points sprinkled across the entire map.
  const deerPreferences: Point[] = [
    { x: MAP_HOME_OFFSET_X + 28, y: MAP_HOME_OFFSET_Y + 2 },
    { x: MAP_HOME_OFFSET_X - 34, y: MAP_HOME_OFFSET_Y + 30 },
    { x: MAP_W * .78, y: MAP_H * .72 },
  ]
  const herdOffsets: Point[] = [{ x: -2, y: 0 }, { x: 0, y: 0 }, { x: 2, y: 1 }]
  deerPreferences.forEach((preferred, herdIndex) => {
    const anchor = nearestTerrainAnchor(seed, preferred, ['meadow', 'grass'], 28, 3400 + herdIndex)
    if (!anchor) return
    for (const offset of herdOffsets) {
      const x = anchor.x + offset.x
      const y = anchor.y + offset.y
      const key = `${x},${y}`
      if (occupied.has(key) || !['meadow', 'grass'].includes(terrainAt(x, y, seed))) continue
      nodes.push(node(`n${index++}`, 'deer', x, y, 1))
      occupied.add(key)
    }
  })

  // Ensure the first camp has a small reachable starter patch, but not enough
  // materials to skip learning how to gather.
  const atHome = (x: number, y: number) => ({ x: x + MAP_HOME_OFFSET_X, y: y + MAP_HOME_OFFSET_Y })
  const add = (kind: ResourceKind, x: number, y: number, amount: number) => {
    const point = atHome(x, y)
    const key = `${point.x},${point.y}`
    if (occupied.has(key)) return
    nodes.push(node(`n${index++}`, kind, point.x, point.y, amount))
    occupied.add(key)
  }
  add('berry', 4, 10, 8); add('berry', 11, 13, 7)
  add('tree', 4, 7, 10); add('tree', 10, 7, 9); add('tree', 5, 14, 8)
  add('fiber', 3, 9, 6); add('fiber', 12, 14, 6)
  add('deer', 3, 6, 1); add('deer', 11, 5, 1)
  add('stone', 3, 4, 9); add('stone', 8, 4, 8); add('clay', 13, 11, 7)
  add('copper', 2, 2, 7); add('copper', 4, 3, 6); add('tin', 5, 2, 5); add('iron', 1, 3, 8)
  return nodes.map((item) => ({ ...item, territoryId: territoryForPoint(item.x, item.y) }))
}

function initialTerritories(): BorderTerritory[] {
  return [
    { id: 'west-river', name: '서쪽 하천 평야', neighborId: 'riverfolk', resourceLabel: '곡물·점토·하천 자원', localInfluence: 28, neighborInfluence: 52, access: 'neighbor', tension: 0, lastActionDay: -99, lastIncidentDay: -99 },
    { id: 'northeast-hills', name: '북동쪽 산길', neighborId: 'mountainfolk', resourceLabel: '돌·구리·주석·철광석', localInfluence: 24, neighborInfluence: 58, access: 'neighbor', tension: 0, lastActionDay: -99, lastIncidentDay: -99 },
    { id: 'south-coast', name: '남서쪽 물목', neighborId: 'coastfolk', resourceLabel: '물고기·해안 채집 자원', localInfluence: 34, neighborInfluence: 46, access: 'neighbor', tension: 0, lastActionDay: -99, lastIncidentDay: -99 },
  ]
}

const emptyArtifacts = (): BronzeArtifacts => ({ liaoningDagger: 0, bronzeMirror: 0, ritualBell: 0, koreanDagger: 0 })
const emptyRegionalNetwork = (): RegionalNetwork => ({ leagueEstablished: false, councilCount: 0, lastCouncilDay: -99, lastRitualDay: -99 })
const emptyMilitary = (): MilitaryState => ({ stoneSpears: 0, bronzeWeapons: 0, ironWeapons: 0, defensePrepared: false, raidsDefended: 0, raidsSuffered: 0, lastRaidDay: -99, threat: null, battleHistory: [] })
const emptyCulture = (): CultureState => ({ leaderId: null, dolmenCount: 0, rituals: 0, prestige: 0, milestones: [], lastPicnicDay: -99, lastNatureWalkDay: -99, lastFestivalDay: -99, festivalCount: 0, festivalUntilTick: -1, festivalPrep: 0 })
function initialPeninsula(): PeninsulaNetwork {
  return {
    regions: [
      { id: 'central-river', name: '중부 큰강 유역', zone: '중부', description: '현재 공동체의 발상지이자 강과 숲이 만나는 중심 정착지입니다.', specialty: 'agriculture', specialtyLabel: '농경·교역', resourceLabel: '곡물·나무·점토', distanceDays: 0, status: 'capital', population: 3, influence: 40, mapX: 55, mapY: 44, lastExpeditionDay: -99, lastSupportDay: -99, unlockEra: '신석기 정착기' },
      { id: 'west-plains', name: '서쪽 넓은 들', zone: '서부', description: '넓은 충적지와 얕은 물길이 이어지는 농경 잠재 지역입니다.', specialty: 'agriculture', specialtyLabel: '농경', resourceLabel: '곡물·점토·갈대', distanceDays: 2, status: 'undiscovered', population: 0, influence: 0, mapX: 35, mapY: 35, lastExpeditionDay: -99, lastSupportDay: -99, unlockEra: '신석기 정착기' },
      { id: 'northeast-mountains', name: '북동쪽 산줄기', zone: '북동부', description: '산지와 계곡에 석재와 금속 광물이 분포하는 곳입니다.', specialty: 'mining', specialtyLabel: '광물·석재', resourceLabel: '돌·구리·주석', distanceDays: 3, status: 'undiscovered', population: 0, influence: 0, mapX: 70, mapY: 19, lastExpeditionDay: -99, lastSupportDay: -99, unlockEra: '청동기' },
      { id: 'south-coast', name: '남쪽 바닷가', zone: '남부 해안', description: '연안 어로와 조개 채취, 바닷길 교류가 가능한 지역입니다.', specialty: 'fishing', specialtyLabel: '어로·해안 교역', resourceLabel: '물고기·조개·소금 자원', distanceDays: 2, status: 'undiscovered', population: 0, influence: 0, mapX: 52, mapY: 82, lastExpeditionDay: -99, lastSupportDay: -99, unlockEra: '신석기 정착기' },
      { id: 'southeast-basin', name: '동남쪽 골짜기', zone: '동남부', description: '철광석과 산림 자원을 잇는 계곡 교통로입니다.', specialty: 'mining', specialtyLabel: '광물·금속', resourceLabel: '철광석·나무·석재', distanceDays: 4, status: 'undiscovered', population: 0, influence: 0, mapX: 76, mapY: 69, lastExpeditionDay: -99, lastSupportDay: -99, unlockEra: '초기 철기' },
      { id: 'northwest-river', name: '북서쪽 큰물길', zone: '북서부', description: '큰 강과 여러 취락을 잇는 교역·농경의 길목입니다.', specialty: 'agriculture', specialtyLabel: '농경·교역', resourceLabel: '곡물·토기·교역품', distanceDays: 4, status: 'undiscovered', population: 0, influence: 0, mapX: 23, mapY: 20, lastExpeditionDay: -99, lastSupportDay: -99, unlockEra: '청동기' },
    ],
    expeditions: [],
  }
}

function addMilestone(state: GameState, title: string, description: string, category: CultureMilestone['category']): GameState {
  const milestone: CultureMilestone = { id: `milestone-${state.day}-${state.tick}-${title}`, day: state.day, title, description, category }
  const milestones = [...(state.culture?.milestones ?? []), milestone].slice(-40)
  return { ...state, culture: { ...(state.culture ?? emptyCulture()), milestones, prestige: (state.culture?.prestige ?? 0) + 4 } }
}


export function newGame(seed = Math.floor(Math.random() * 2_000_000_000)): GameState {
  return {
    version: 16,
    mapVersion: 2,
    seed,
    day: 1,
    season: '봄',
    seasonStartDay: 1,
    era: '신석기 정착기',
    knowledge: 0,
    stock: { food: 32, wood: 4, stone: 2, fiber: 1, hide: 1, grain: 4, clay: 1, pottery: 0, copper: 0, tin: 0, bronze: 0, iron: 0, ironTools: 0 },
    units: [
      { id: 'player', name: '나', color: '#e3c08a', ...{ x: MAP_HOME_OFFSET_X + 8, y: MAP_HOME_OFFSET_Y + 11 }, path: [], targetId: null, order: 'idle', progress: 0, health: 100, autonomous: false, role: 'general', mood: 76, ageDays: 640, lifeStage: 'adult', generation: 0, parents: [] },
      { id: 'aru', name: '아루', color: '#8eb1a0', x: MAP_HOME_OFFSET_X + 7, y: MAP_HOME_OFFSET_Y + 11, path: [], targetId: null, order: 'idle', progress: 0, health: 100, autonomous: true, role: 'hunter', mood: 78, ageDays: 520, lifeStage: 'adult', generation: 0, parents: [] },
      { id: 'ara', name: '아라', color: '#c99b9b', x: MAP_HOME_OFFSET_X + 8, y: MAP_HOME_OFFSET_Y + 12, path: [], targetId: null, order: 'idle', progress: 0, health: 100, autonomous: true, role: 'forager', mood: 80, ageDays: 500, lifeStage: 'adult', generation: 0, parents: [] }
    ],
    relationships: [{ id: 'bond-aru-ara', a: 'aru', b: 'ara', kind: 'friend', affinity: 82, sinceDay: 1, lastInteractionDay: 1 }],
    households: [],
    neighbors: [
      { id: 'riverfolk', name: '갈대섬 강마을', region: '서쪽 하천 유역', specialty: '곡물과 민무늬토기', specialtyType: 'agriculture', affinity: 66, relation: 'friendly', incidentCount: 0, lastIncidentDay: -99, lastTradeDay: -99, lastCaravanDay: -99, lastDiplomacyDay: -99, tradeCount: 0 },
      { id: 'mountainfolk', name: '솔재 산마을', region: '북동쪽 산자락', specialty: '돌·광물·천연 섬유', specialtyType: 'mining', affinity: 62, relation: 'friendly', incidentCount: 0, lastIncidentDay: -99, lastTradeDay: -99, lastCaravanDay: -99, lastDiplomacyDay: -99, tradeCount: 0 },
      { id: 'coastfolk', name: '바람곶 해안취락', region: '남서쪽 바닷가', specialty: '어로와 해안 교류', specialtyType: 'fishing', affinity: 68, relation: 'friendly', incidentCount: 0, lastIncidentDay: -99, lastTradeDay: -99, lastCaravanDay: -99, lastDiplomacyDay: -99, tradeCount: 0 },
    ],
    caravans: [],
    jointProjects: [],
    territories: initialTerritories(),
    artifacts: emptyArtifacts(),
    regionalNetwork: emptyRegionalNetwork(),
    military: emptyMilitary(),
    culture: emptyCulture(),
    peninsula: initialPeninsula(),
    gardens: [],
    natureDiscoveries: [],
    natureAffinity: {},
    natureBonds: [],
    visitedBuildings: [],
    exploredChunks: revealExploration([], MAP_HOME_CENTER, 1),
    stoneAxeDurability: 0,
    stoneAxeCraftCount: 0,
    toolTutorialCompleted: false,
    festivals: [],
    companionActivities: [],
    nodes: createNodes(seed),
    buildings: [{ id: 'b0', kind: 'campfire', x: MAP_HOME_OFFSET_X + 7, y: MAP_HOME_OFFSET_Y + 12, progress: 100 }],
    tick: 0,
    log: ['강가의 작은 야영지에서 새로운 삶이 시작됐습니다.', '아루와 아라에게 일을 맡기고 첫 움집을 지어 보세요.'],
    selectedUnit: 'aru',
    autoWork: false,
    creativeMode: false,
    companionAutonomy: false,
    calmScene: true
  }
}

export function loadGame(): GameState {
  if (typeof window === 'undefined') return newGame(78623)
  try {
    const raw = window.localStorage.getItem(SAVE_KEY)
    if (!raw) return newGame()
    const parsed = JSON.parse(raw) as GameState
    if (![1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16].includes(parsed.version) || !Array.isArray(parsed.units) || !Array.isArray(parsed.nodes) || !Array.isArray(parsed.buildings) || !parsed.stock) return newGame()
    // Expand legacy map coordinates once, preserving the saved village and all progress.
    const expandOldMap = parsed.mapVersion !== 2
    const shiftPoint = <T extends Point>(point: T): T => expandOldMap
      ? { ...point, x: point.x + MAP_HOME_OFFSET_X, y: point.y + MAP_HOME_OFFSET_Y }
      : point
    const roleFor = (id: string): WorkerRole => id === 'aru' ? 'hunter' : id === 'ara' ? 'forager' : 'general'
    const units = parsed.units.map((unit) => {
      const ageDays = typeof unit.ageDays === 'number' ? unit.ageDays : (unit.id === 'aru' ? 520 : unit.id === 'ara' ? 500 : unit.id === 'player' ? 640 : 420)
      const lifeStage: LifeStage = unit.lifeStage ?? (ageDays >= 48 ? 'adult' : ageDays >= 24 ? 'adolescent' : 'child')
      const migrated = { ...unit, role: unit.role ?? roleFor(unit.id), mood: typeof unit.mood === 'number' ? Math.max(0, Math.min(100, unit.mood)) : 72, ageDays, lifeStage, generation: unit.generation ?? (unit.id.startsWith('villager-') ? 1 : 0), parents: unit.parents ?? [] }
      return expandOldMap
        ? { ...shiftPoint(migrated), path: (migrated.path ?? []).map((point) => shiftPoint(point)), companionTaskTarget: migrated.companionTaskTarget ? shiftPoint(migrated.companionTaskTarget) : undefined }
        : migrated
    })
    const stock = { ...parsed.stock, pottery: parsed.stock.pottery ?? 0, bronze: parsed.stock.bronze ?? 0, ironTools: parsed.stock.ironTools ?? 0 } as Stock
    const hasStoneAxeState = Number.isFinite(parsed.stoneAxeDurability)
    // Saves created before the stone-axe tutorial receive one small starter kit.
    // It is granted once during migration, so the first tool is never a soft lock.
    if (!hasStoneAxeState) {
      stock.wood = Math.max(stock.wood, STONE_AXE_COST.wood ?? 0)
      stock.stone = Math.max(stock.stone, STONE_AXE_COST.stone ?? 0)
      stock.fiber = Math.max(stock.fiber, STONE_AXE_COST.fiber ?? 0)
    }
    const relationships: SocialBond[] = Array.isArray(parsed.relationships) ? parsed.relationships : [{ id: 'bond-aru-ara', a: 'aru', b: 'ara', kind: 'friend', affinity: 78, sinceDay: 1, lastInteractionDay: parsed.day ?? 1 }]
    const households: Household[] = Array.isArray(parsed.households) ? parsed.households.map((household) => ({ ...household, production: household.production ?? { grain: 0, food: 0, pottery: 0, bronze: 0, ironTools: 0 } })) : []
    const neighborFallbacks: NeighborSettlement[] = [
      { id: 'riverfolk', name: '갈대섬 강마을', region: '서쪽 하천 유역', specialty: '곡물과 민무늬토기', specialtyType: 'agriculture', affinity: 66, relation: 'friendly', incidentCount: 0, lastIncidentDay: -99, lastTradeDay: -99, lastCaravanDay: -99, lastDiplomacyDay: -99, tradeCount: 0 },
      { id: 'mountainfolk', name: '솔재 산마을', region: '북동쪽 산자락', specialty: '돌·광물·천연 섬유', specialtyType: 'mining', affinity: 62, relation: 'friendly', incidentCount: 0, lastIncidentDay: -99, lastTradeDay: -99, lastCaravanDay: -99, lastDiplomacyDay: -99, tradeCount: 0 },
      { id: 'coastfolk', name: '바람곶 해안취락', region: '남서쪽 바닷가', specialty: '어로와 해안 교류', specialtyType: 'fishing', affinity: 68, relation: 'friendly', incidentCount: 0, lastIncidentDay: -99, lastTradeDay: -99, lastCaravanDay: -99, lastDiplomacyDay: -99, tradeCount: 0 },
    ]
    const neighbors: NeighborSettlement[] = neighborFallbacks.map((fallback) => {
      const saved = Array.isArray(parsed.neighbors) ? parsed.neighbors.find((item) => item.id === fallback.id) : undefined
      const rawRelation = saved?.relation
      const peacefulRelation: DiplomacyStatus = rawRelation === 'allied' ? 'allied' : 'friendly'
      return { ...fallback, ...(saved ?? {}), specialtyType: saved?.specialtyType ?? fallback.specialtyType, relation: peacefulRelation, incidentCount: 0, lastIncidentDay: -99, lastCaravanDay: saved?.lastCaravanDay ?? -99, lastDiplomacyDay: saved?.lastDiplomacyDay ?? -99 }
    })
    const caravans: TradeCaravan[] = Array.isArray(parsed.caravans) ? parsed.caravans : []
    const jointProjects: JointProject[] = Array.isArray(parsed.jointProjects) ? parsed.jointProjects.map((project) => shiftPoint(project)) : []
    const territories: BorderTerritory[] = initialTerritories().map((fallback) => {
      const saved = Array.isArray(parsed.territories) ? parsed.territories.find((item) => item.id === fallback.id) : undefined
      return { ...fallback, ...(saved ?? {}), access: saved?.access === 'contested' ? 'shared' : (saved?.access ?? fallback.access), localInfluence: saved?.localInfluence ?? fallback.localInfluence, neighborInfluence: saved?.neighborInfluence ?? fallback.neighborInfluence, tension: 0, lastActionDay: saved?.lastActionDay ?? -99, lastIncidentDay: -99 }
    })
    const artifacts: BronzeArtifacts = { ...emptyArtifacts(), ...(parsed.artifacts ?? {}) }
    const regionalNetwork: RegionalNetwork = { ...emptyRegionalNetwork(), ...(parsed.regionalNetwork ?? {}) }
    const military: MilitaryState = { ...emptyMilitary(), ...(parsed.military ?? {}), threat: null, defensePrepared: false, battleHistory: [] }
    const culture: CultureState = { ...emptyCulture(), ...(parsed.culture ?? {}), milestones: Array.isArray(parsed.culture?.milestones) ? parsed.culture.milestones : [] }
    const peninsulaFallback = initialPeninsula()
    const savedPeninsula = parsed.peninsula
    const peninsula: PeninsulaNetwork = {
      regions: peninsulaFallback.regions.map((fallback) => ({ ...fallback, ...(savedPeninsula?.regions?.find((region) => region.id === fallback.id) ?? {}) })),
      expeditions: Array.isArray(savedPeninsula?.expeditions) ? savedPeninsula.expeditions : [],
    }
    const nodes = parsed.nodes.map((item) => { const moved = shiftPoint(item); return { ...moved, territoryId: item.territoryId ?? territoryForPoint(moved.x, moved.y) } })
    const buildings = parsed.buildings.map((building) => shiftPoint(building))
    const gardens = Array.isArray(parsed.gardens)
      ? parsed.gardens.map((garden) => ({ ...shiftPoint(garden), care: garden.care ?? 45, lastTendedDay: garden.lastTendedDay ?? -99 }))
      : []
    const calmScene = parsed.calmScene ?? true
    const loadedUnits = calmScene
      ? units.map((unit) => ({ ...unit, path: [], targetId: null, order: 'idle' as const, progress: 0, companionTask: undefined, companionTaskTarget: undefined, companionTaskUntilTick: undefined, ambientText: undefined, ambientUntilTick: undefined }))
      : units
    return assignHouseholdHomes({ ...parsed, version: 16, mapVersion: 2, stoneAxeDurability: hasStoneAxeState ? Math.max(0, Math.min(STONE_AXE_MAX_DURABILITY, parsed.stoneAxeDurability ?? 0)) : 0, stoneAxeCraftCount: Math.max(0, parsed.stoneAxeCraftCount ?? 0), toolTutorialCompleted: Boolean(parsed.toolTutorialCompleted), calmScene, autoWork: calmScene ? false : Boolean(parsed.autoWork), seasonStartDay: Number.isFinite(parsed.seasonStartDay) ? parsed.seasonStartDay : parsed.day, companionAutonomy: calmScene ? false : (parsed.companionAutonomy ?? true), gardens, natureDiscoveries: Array.isArray(parsed.natureDiscoveries) ? parsed.natureDiscoveries : [], visitedBuildings: Array.isArray(parsed.visitedBuildings) ? parsed.visitedBuildings : [], exploredChunks: Array.isArray(parsed.exploredChunks) ? parsed.exploredChunks : revealExploration([], units.find((unit) => unit.id === parsed.selectedUnit) ?? units.find((unit) => unit.id === 'aru') ?? units[0] ?? MAP_HOME_CENTER, 1), festivals: Array.isArray(parsed.festivals) ? parsed.festivals : [], companionActivities: Array.isArray(parsed.companionActivities) ? parsed.companionActivities.slice(-30) : [], creativeMode: Boolean(parsed.creativeMode), units: loadedUnits, relationships, households, neighbors, caravans, jointProjects, territories, artifacts, regionalNetwork, military, culture: { ...culture, lastPicnicDay: culture.lastPicnicDay ?? -99, lastNatureWalkDay: culture.lastNatureWalkDay ?? -99, lastFestivalDay: culture.lastFestivalDay ?? -99, festivalCount: culture.festivalCount ?? 0, festivalUntilTick: culture.festivalUntilTick ?? -1, festivalPrep: culture.festivalPrep ?? 0 }, peninsula, nodes, buildings, stock, selectedUnit: units.some((unit) => unit.id === parsed.selectedUnit) ? parsed.selectedUnit : units[0]?.id ?? 'player' })
  } catch { return newGame() }
}

export function saveGame(state: GameState): boolean {
  try { window.localStorage.setItem(SAVE_KEY, JSON.stringify(state)); return true } catch { return false }
}

export const TRADE_OFFERS: Record<string, TradeOffer[]> = {
  riverfolk: [
    { id: 'pottery-grain', title: '토기와 곡물 교환', description: '토기 2점을 곡물 8자루와 바꿉니다.', give: { pottery: 2 }, receive: { grain: 8 }, minEra: '청동기' },
    { id: 'grain-clay', title: '곡물과 점토 교환', description: '곡물 5자루를 점토 4덩이와 바꿉니다.', give: { grain: 5 }, receive: { clay: 4 }, minEra: '청동기' },
  ],
  mountainfolk: [
    { id: 'fiber-stone', title: '섬유와 석재 교환', description: '섬유 3묶음을 석재 7개와 바꿉니다.', give: { fiber: 3 }, receive: { stone: 7 }, minEra: '청동기' },
    { id: 'grain-tin', title: '곡물과 주석 교환', description: '곡물 9자루를 주석 2개와 바꿉니다.', give: { grain: 9 }, receive: { tin: 2 }, minEra: '청동기' },
    { id: 'bronze-iron', title: '청동기와 철 원료 교환', description: '청동 2점을 철광석 3개와 바꿉니다.', give: { bronze: 2 }, receive: { iron: 3 }, minEra: '초기 철기' },
  ],
  coastfolk: [
    { id: 'pottery-fish', title: '토기와 해산물 교환', description: '토기 1점을 식량 9로 바꿉니다.', give: { pottery: 1 }, receive: { food: 9 }, minEra: '청동기' },
    { id: 'grain-fish', title: '곡물과 어획물 교환', description: '곡물 6자루를 식량 10으로 바꿉니다.', give: { grain: 6 }, receive: { food: 10 }, minEra: '청동기' },
  ],
}

export function getLocalSpecialty(state: GameState): LocalSpecialty {
  const adults = state.units.filter((unit) => (unit.ageDays ?? 420) >= 48)
  const farmers = adults.filter((unit) => unit.role === 'farmer').length
  const craftsmen = adults.filter((unit) => unit.role === 'craftsman').length
  const hunters = adults.filter((unit) => unit.role === 'hunter').length
  const foragers = adults.filter((unit) => unit.role === 'forager').length
  const farms = state.buildings.filter((building) => building.kind === 'farm' && building.progress >= 100).length
  const workshops = state.buildings.filter((building) => ['kiln', 'bronze_workshop', 'iron_furnace', 'dolmen'].includes(building.kind) && building.progress >= 100).length
  if (farmers >= 2 && farms >= 1 && farmers + farms >= craftsmen + hunters + foragers) return { type: 'agriculture', label: '농경 중심 공동체', description: '농부와 경작지가 공동체의 주된 생산 기반입니다.' }
  if (craftsmen >= 2 && workshops >= 1) return { type: 'craft', label: '장인·제작 중심 공동체', description: '토기와 금속 가공에 특화되어 교역품 생산에 유리합니다.' }
  if (hunters + foragers >= 2 && hunters + foragers > farmers + craftsmen) return { type: 'fishing', label: '자연 관찰·채집 중심 공동체', description: '열매와 물가 자원, 자연 관찰에 강점을 가집니다.' }
  if (craftsmen >= 1 && state.nodes.some((node) => ['copper', 'tin', 'iron', 'stone'].includes(node.kind) && node.amount > 0)) return { type: 'mining', label: '광물·석재 중심 공동체', description: '광물과 석재 채취 인력이 공동체의 기반입니다.' }
  return { type: 'mixed', label: '복합 정착 공동체', description: '다양한 생업을 함께 유지하는 단계입니다.' }
}

export function caravanPosition(state: GameState, caravan: TradeCaravan): Point {
  const index = caravan.settlementId === 'riverfolk' ? 0 : caravan.settlementId === 'mountainfolk' ? 1 : 2
  const starts: Point[] = [
    { x: MAP_W - 4, y: MAP_HOME_OFFSET_Y + 11 },
    { x: MAP_HOME_OFFSET_X + 9, y: 2 },
    { x: 3, y: MAP_HOME_OFFSET_Y + 18 },
  ]
  const start = starts[index]
  const post = state.buildings.find((building) => building.kind === 'trade_post' && building.progress >= 100) ?? state.buildings.find((building) => building.kind === 'campfire') ?? { x: MAP_HOME_OFFSET_X + 8, y: MAP_HOME_OFFSET_Y + 11 }
  let progress = 0
  if (caravan.status === 'approaching') progress = Math.max(0, Math.min(1, (state.tick - caravan.startTick) / Math.max(1, caravan.arrivalTick - caravan.startTick)))
  else if (caravan.status === 'arrived') progress = 1
  else if (caravan.status === 'departing') progress = 1 - Math.max(0, Math.min(1, (state.tick - caravan.departTick) / Math.max(1, caravan.returnTick - caravan.departTick)))
  const eased = progress * progress * (3 - 2 * progress)
  return { x: start.x + (post.x - start.x) * eased, y: start.y + (post.y - start.y) * eased }
}

export function activeCaravanFor(state: GameState, settlementId: string): TradeCaravan | undefined {
  return (state.caravans ?? []).find((caravan) => caravan.settlementId === settlementId && caravan.status !== 'returned')
}

export function canInviteCaravan(state: GameState, settlementId: string): boolean {
  const neighbor = state.neighbors.find((item) => item.id === settlementId)
  return Boolean(tradePostReady(state) && neighbor && state.stock.food >= 5 && !activeCaravanFor(state, settlementId) && state.day - neighbor.lastCaravanDay >= (neighbor.relation === 'allied' ? 1 : 3))
}

export function inviteTradeCaravan(state: GameState, settlementId: string): GameState {
  if (!canInviteCaravan(state, settlementId)) return addLog(state, '이웃 만남터와 식량 5를 준비하면 친구들을 초대할 수 있어요.')
  const neighbor = state.neighbors.find((item) => item.id === settlementId)
  if (!neighbor) return state
  const baseTravelDays = settlementId === 'riverfolk' ? 1 : settlementId === 'mountainfolk' ? 2 : 3
  const travelDays = neighbor.relation === 'allied' ? Math.max(1, baseTravelDays - 1) : baseTravelDays
  const caravan: TradeCaravan = { id: `caravan-${settlementId}-${state.tick}`, settlementId, status: 'approaching', startTick: state.tick, arrivalTick: state.tick + travelDays * TICKS_PER_DAY, departTick: 0, returnTick: 0, visitorCount: 2 + (settlementId === 'mountainfolk' ? 1 : 0), traded: false }
  const neighbors = state.neighbors.map((item) => item.id === settlementId ? { ...item, lastCaravanDay: state.day } : item)
  return addLog({ ...state, stock: { ...state.stock, food: state.stock.food - 5 }, neighbors, caravans: [...(state.caravans ?? []).filter((item) => item.status !== 'returned'), caravan] }, `${neighbor.name}의 이웃들이 놀러 오도록 초대했습니다. ${travelDays}일 뒤 도착할 예정입니다.`)
}

export function completeCaravanTrade(state: GameState, caravanId: string, offerId: string): GameState {
  const caravan = (state.caravans ?? []).find((item) => item.id === caravanId)
  if (!caravan || caravan.status !== 'arrived') return addLog(state, '친구들이 마을에 머무는 동안 함께 물건을 나눌 수 있어요.')
  if (!canTradeWithSettlement(state, caravan.settlementId, offerId)) return addLog(state, '물건을 나눌 준비가 되었는지 재료를 확인해 주세요.')
  const traded = tradeWithSettlement(state, caravan.settlementId, offerId)
  const caravans = (traded.caravans ?? []).map((item) => item.id === caravanId ? { ...item, traded: true, status: 'departing' as const, departTick: traded.tick, returnTick: traded.tick + 8 } : item)
  return addLog({ ...traded, caravans }, '이웃들이 선물을 나누고 즐거운 마음으로 집으로 돌아갑니다.')
}

export const ARTIFACT_RECIPES: Array<{ kind: BronzeArtifactKind; label: string; description: string; bronze: number; knowledge: number; minEra: Era }> = [
  { kind: 'liaoningDagger', label: '비파형 동검 전시 모형', description: '청동기 시대의 기술과 교류를 소개하는 전시용 모형을 만듭니다.', bronze: 4, knowledge: 25, minEra: '청동기' },
  { kind: 'bronzeMirror', label: '청동 의례 거울', description: '햇빛을 반사하는 의례용 청동 거울을 제작합니다.', bronze: 3, knowledge: 30, minEra: '청동기' },
  { kind: 'ritualBell', label: '청동 방울', description: '의례와 공동체 모임에 쓰이는 청동 방울을 제작합니다.', bronze: 2, knowledge: 35, minEra: '청동기' },
  { kind: 'koreanDagger', label: '세형 동검 전시 모형', description: '초기 철기 시대의 금속 문화를 배우기 위한 전시용 모형을 만듭니다.', bronze: 5, knowledge: 80, minEra: '초기 철기' },
]

export function getTerritoryLabel(access: TerritoryAccess): string {
  return ({ neighbor: '함께 둘러보는 자연', shared: '함께 가꾸는 곳', local: '함께 만든 쉼터', contested: '함께 가꾸는 곳' })[access]
}

export function canNegotiateTerritoryAccess(state: GameState, territoryId: string): boolean {
  const territory = (state.territories ?? []).find((item) => item.id === territoryId)
  const neighbor = state.neighbors.find((item) => item.id === territory?.neighborId)
  return Boolean(territory && neighbor && territory.access === 'neighbor' && neighbor.affinity >= 40 && state.stock.food >= 4 && state.day - territory.lastActionDay >= 2)
}

export function negotiateTerritoryAccess(state: GameState, territoryId: string): GameState {
  if (!canNegotiateTerritoryAccess(state, territoryId)) return addLog(state, '이웃에게 인사하고 식량 4를 나누면 함께 자연을 돌볼 수 있어요.')
  const territory = state.territories.find((item) => item.id === territoryId)!
  const neighbors = state.neighbors.map((item) => item.id === territory.neighborId ? { ...item, affinity: Math.min(100, item.affinity + 5), relation: item.affinity + 5 >= 60 && item.relation === 'neutral' ? 'friendly' as const : item.relation, lastDiplomacyDay: state.day } : item)
  const territories = state.territories.map((item) => item.id === territoryId ? { ...item, access: 'shared' as const, localInfluence: Math.min(100, item.localInfluence + 12), tension: Math.max(0, item.tension - 15), lastActionDay: state.day } : item)
  return addLog({ ...state, stock: { ...state.stock, food: state.stock.food - 4 }, neighbors, territories }, `${territory.name}에서 ${territory.resourceLabel}을 함께 이용하기로 합의했습니다.`)
}

export function canSecureTerritory(state: GameState, territoryId: string): boolean {
  const territory = (state.territories ?? []).find((item) => item.id === territoryId)
  const neighbor = state.neighbors.find((item) => item.id === territory?.neighborId)
  return Boolean(territory && neighbor && territory.access === 'shared' && neighbor.affinity >= 58 && state.stock.wood >= 10 && state.stock.stone >= 6 && state.day - territory.lastActionDay >= 2)
}

export function secureTerritory(state: GameState, territoryId: string): GameState {
  if (!canSecureTerritory(state, territoryId)) return addLog(state, '이웃과 함께 쉴 작은 정자를 만들려면 나무 10과 돌 6이 필요해요.')
  const territory = state.territories.find((item) => item.id === territoryId)!
  const neighbors = state.neighbors.map((item) => item.id === territory.neighborId ? { ...item, affinity: Math.min(100, item.affinity + 8), relation: item.relation === 'allied' ? 'allied' as const : 'friendly' as const } : item)
  const territories = state.territories.map((item) => item.id === territoryId ? { ...item, access: 'local' as const, tension: 0, localInfluence: Math.max(item.localInfluence, item.neighborInfluence), lastActionDay: state.day } : item)
  return addLog({ ...state, stock: { ...state.stock, wood: state.stock.wood - 10, stone: state.stock.stone - 6 }, neighbors, territories }, `${territory.name}에 이웃과 함께 쉬고 자연을 바라볼 작은 쉼터를 만들었습니다.`)
}

export function canResolveTerritorialDispute(_state: GameState, _territoryId: string): boolean {
  return false
}

export function resolveTerritorialDispute(state: GameState, territoryId: string): GameState {
  const territory = state.territories.find((item) => item.id === territoryId)
  if (!territory) return state
  const neighbors = state.neighbors.map((item) => item.id === territory.neighborId ? { ...item, affinity: Math.min(100, item.affinity + 4), relation: item.affinity + 4 >= 60 ? 'friendly' as const : item.relation } : item)
  const territories = state.territories.map((item) => item.id === territoryId ? { ...item, access: 'shared' as const, tension: 0, lastActionDay: state.day } : item)
  return addLog({ ...state, neighbors, territories }, `${territory.name}을(를) 이웃과 함께 돌보기로 다시 약속했습니다.`)
}

export function territoryForResource(state: GameState, territoryId?: string): BorderTerritory | undefined {
  return territoryId ? state.territories.find((item) => item.id === territoryId) : undefined
}

export function canCraftBronzeArtifact(state: GameState, kind: BronzeArtifactKind): boolean {
  const recipe = ARTIFACT_RECIPES.find((item) => item.kind === kind)
  const workshop = state.buildings.some((building) => building.kind === 'bronze_workshop' && building.progress >= 100)
  return Boolean(recipe && state.era !== '신석기 정착기' && (recipe.minEra !== '초기 철기' || state.era === '초기 철기') && workshop && state.stock.bronze >= recipe.bronze && state.knowledge >= recipe.knowledge)
}

export function craftBronzeArtifact(state: GameState, kind: BronzeArtifactKind): GameState {
  if (!canCraftBronzeArtifact(state, kind)) return addLog(state, '유물 제작에는 시대·청동 작업장·청동 재고·지식 조건이 필요합니다.')
  const recipe = ARTIFACT_RECIPES.find((item) => item.kind === kind)!
  const artifacts = { ...state.artifacts, [kind]: state.artifacts[kind] + 1 }
  const regionalNetwork = { ...state.regionalNetwork }
  return addLog({ ...state, stock: { ...state.stock, bronze: state.stock.bronze - recipe.bronze }, artifacts, regionalNetwork, knowledge: state.knowledge + 8 }, `${recipe.label}을(를) 완성했습니다. 전문 장인의 기술과 취락의 위신이 높아졌습니다.`)
}

export function canHoldSeasonalRitual(state: GameState): boolean {
  const hasRitualObject = state.artifacts.bronzeMirror > 0 || state.artifacts.ritualBell > 0
  return Boolean(state.era !== '신석기 정착기' && hasRitualObject && state.stock.food >= 8 && state.day - state.regionalNetwork.lastRitualDay >= 8)
}

export function holdSeasonalRitual(state: GameState): GameState {
  if (!canHoldSeasonalRitual(state)) return addLog(state, '계절 축제를 열려면 청동 거울이나 방울, 식량 8과 8일의 여유가 필요합니다.')
  const neighbors = state.neighbors.map((item) => ({ ...item, affinity: Math.min(100, item.affinity + 3), relation: item.relation === 'allied' ? 'allied' as const : item.affinity + 3 >= 60 ? 'friendly' as const : 'neutral' as const }))
  const units = state.units.map((unit) => ({ ...unit, mood: Math.min(100, (unit.mood ?? 70) + 5) }))
  return addLog({ ...state, stock: { ...state.stock, food: state.stock.food - 8 }, units, neighbors, knowledge: state.knowledge + 12, regionalNetwork: { ...state.regionalNetwork, lastRitualDay: state.day } }, '계절 마을 축제가 열렸습니다. 청동 거울이 햇빛을 반짝이고 방울 소리에 이웃들도 함께 웃었습니다.')
}



export const GARDEN_OPTIONS: Array<{ kind: GardenKind; label: string; icon: string; description: string; cost: Partial<Stock> }> = [
  { kind: 'wildflower', label: '들꽃 정원', icon: '🌼', description: '계절마다 색이 바뀌는 작은 꽃밭', cost: { fiber: 2, food: 1 } },
  { kind: 'herb', label: '향기 풀밭', icon: '🌿', description: '향기로운 풀과 약초를 돌보는 곳', cost: { fiber: 1, wood: 1 } },
  { kind: 'berry', label: '열매 덤불', icon: '🫐', description: '천천히 열매가 자라는 작은 덤불', cost: { wood: 2, food: 1 } },
  { kind: 'waterlily', label: '물가 꽃자리', icon: '🪷', description: '강가에 수련이 피어나는 쉼터', cost: { fiber: 1 } },
]

export const NATURE_GUIDE: Array<{ species: NatureSpecies; label: string; icon: string; description: string }> = [
  { species: 'deer', label: '사슴', icon: '🦌', description: '풀밭에서 조용히 풀을 뜯는 숲의 친구' },
  { species: 'rabbit', label: '숲토끼', icon: '🐇', description: '풀숲 사이를 조심스럽게 오가는 작은 토끼' },
  { species: 'squirrel', label: '다람쥐', icon: '🐿️', description: '도토리를 모으며 나무와 바위 사이를 바쁘게 다니는 친구' },
  { species: 'bird', label: '강가의 새', icon: '🐦', description: '아침 강물 위를 날아가는 작은 새' },
  { species: 'sparrow', label: '참새', icon: '🐦', description: '작은 부리로 씨앗을 쪼고 풀숲에 모여드는 동그란 새' },
  { species: 'magpie', label: '까치', icon: '🐦‍⬛', description: '검고 흰 깃털과 긴 꼬리가 눈에 띄는 영리한 새' },
  { species: 'duck', label: '청둥오리', icon: '🦆', description: '물가에서 헤엄치며 물풀과 작은 먹이를 찾는 오리' },
  { species: 'kingfisher', label: '물총새', icon: '🐦', description: '푸른빛 깃털을 반짝이며 물가를 빠르게 스치는 새' },
  { species: 'butterfly', label: '나비', icon: '🦋', description: '따뜻한 날 꽃 주변을 오가는 나비' },
  { species: 'firefly', label: '반딧불이', icon: '✨', description: '여름 저녁 풀숲을 밝히는 작은 빛' },
  { species: 'grasshopper', label: '메뚜기', icon: '🦗', description: '긴 뒷다리로 풀잎 사이를 폴짝 뛰어다니는 곤충' },
  { species: 'ladybug', label: '무당벌레', icon: '🐞', description: '빨간 등껍질에 까만 점이 콕콕 박힌 작은 곤충' },
  { species: 'stagBeetle', label: '사슴벌레', icon: '🪲', description: '나뭇가지에 앉아 집게처럼 생긴 큰 턱을 보여 주는 딱정벌레' },
  { species: 'honeybee', label: '꿀벌', icon: '🐝', description: '꽃가루를 모으며 꽃 사이를 부지런히 오가는 벌' },
  { species: 'rhinocerosBeetle', label: '장수풍뎅이', icon: '🪲', description: '반짝이는 단단한 등과 이마의 작은 뿔이 멋진 곤충' },
  { species: 'wildflower', label: '들꽃', icon: '🌼', description: '햇살이 잘 드는 초원에 피는 꽃' },
  { species: 'herb', label: '향기 풀', icon: '🌿', description: '강가와 숲 가장자리에서 자라는 풀' },
  { species: 'sunflower', label: '해바라기', icon: '🌻', description: '노란 꽃잎을 활짝 펼치고 햇빛을 향하는 큰 꽃' },
  { species: 'dandelion', label: '민들레', icon: '🌼', description: '노란 꽃이 지면 하얀 솜털 씨앗이 바람에 날아가는 풀꽃' },
  { species: 'forsythia', label: '개나리', icon: '🌼', description: '봄이면 가느다란 가지마다 노란 꽃이 모여 피는 나무' },
  { species: 'rose', label: '장미', icon: '🌹', description: '겹겹이 포개진 꽃잎과 은은한 향기를 가진 꽃' },
  { species: 'venusFlytrap', label: '파리지옥', icon: '🌱', description: '잎 끝의 작은 덫을 닫아 곤충을 잡는 신기한 식물' },
  { species: 'sundew', label: '끈끈이주걱', icon: '🌿', description: '잎에 맺힌 반짝이는 끈끈한 방울로 작은 곤충을 붙잡는 식물' },
  { species: 'cactus', label: '선인장', icon: '🌵', description: '물을 아껴 줄기 속에 저장하며 뜨거운 모래땅에서 자라는 식물' },
  { species: 'scorpion', label: '전갈', icon: '🦂', description: '모래 아래 그늘에 숨어 천천히 움직이는 사막의 작은 사냥꾼' },
  { species: 'desertFox', label: '사막 여우', icon: '🦊', description: '큰 귀로 작은 소리를 듣고 모래언덕을 조용히 걷는 여우' },
  { species: 'oasis', label: '오아시스', icon: '🏝️', description: '사막 한가운데 샘물이 고여 작은 생명들이 모여드는 곳' },
  { species: 'frog', label: '개구리', icon: '🐸', description: '얕은 물과 갈대 사이에서 폴짝 뛰며 지내는 작은 양서류' },
  { species: 'lotus', label: '연꽃', icon: '🪷', description: '얕은 물 위에 둥근 잎을 띄우고 분홍 꽃을 피우는 수생식물' },
  { species: 'fish', label: '강물의 물고기', icon: '🐟', description: '얕은 물속을 오가는 물고기' },
  { species: 'trout', label: '산천어', icon: '🐟', description: '차고 맑은 얕은 물에서 빠르게 헤엄치는 물고기' },
  { species: 'carp', label: '잉어', icon: '🐠', description: '물풀 사이를 느긋하게 헤엄치는 큰 물고기' },
  { species: 'catfish', label: '메기', icon: '🐟', description: '물 밑바닥을 살피며 수염으로 먹이를 찾는 물고기' },
  { species: 'eel', label: '장어', icon: '🐍', description: '길고 매끈한 몸으로 물속을 구불구불 움직이는 물고기' },
  { species: 'minnow', label: '피라미', icon: '🐟', description: '작은 무리를 지어 은빛으로 반짝이며 헤엄치는 물고기' },
  { species: 'loach', label: '미꾸라지', icon: '🐟', description: '얕은 강바닥의 모래와 진흙 사이를 누비는 물고기' },
  { species: 'salmon', label: '연어', icon: '🐟', description: '물살을 거슬러 오르는 힘찬 물고기' },
  { species: 'heron', label: '왜가리', icon: '🪶', description: '긴 다리로 물가에 서서 작은 물고기를 기다리는 새' },
  { species: 'egret', label: '백로', icon: '🕊️', description: '하얀 깃털을 고르게 다듬으며 물가를 걷는 새' },
  { species: 'crane', label: '두루미', icon: '🪽', description: '긴 목과 다리로 얕은 물가를 천천히 거니는 새' },
  { species: 'owl', label: '수리부엉이', icon: '🦉', description: '숲 그늘에서 커다란 눈으로 주변을 살피는 새' },
  { species: 'woodpecker', label: '딱따구리', icon: '🐦', description: '나무줄기를 톡톡 두드려 작은 벌레를 찾는 새' },
  { species: 'pheasant', label: '꿩', icon: '🪶', description: '숲 가장자리에서 긴 꼬리를 흔들며 걷는 새' },
  { species: 'swallow', label: '제비', icon: '🐦', description: '초원 위를 빠르게 날며 작은 곤충을 잡는 새' },
  { species: 'dragonfly', label: '잠자리', icon: '🪰', description: '투명한 네 날개로 물가 위를 빠르게 나는 곤충' },
  { species: 'prayingMantis', label: '사마귀', icon: '🦗', description: '앞다리를 접고 풀잎 위에서 먹잇감을 기다리는 곤충' },
  { species: 'cicada', label: '매미', icon: '🪲', description: '숲의 나무에 붙어 여름 노래를 들려주는 곤충' },
  { species: 'tigerBeetle', label: '길앞잡이', icon: '🪲', description: '땅 위를 빠르게 달리는 반짝이는 딱정벌레' },
  { species: 'cricket', label: '귀뚜라미', icon: '🦗', description: '풀숲에 숨어 다리로 작은 소리를 내는 곤충' },
  { species: 'swallowtail', label: '호랑나비', icon: '🦋', description: '노란 날개와 검은 무늬, 꼬리처럼 긴 날개 끝이 특징인 나비' },
  { species: 'monarch', label: '왕나비', icon: '🦋', description: '주황색 날개에 검은 줄무늬가 선명한 나비' },
  { species: 'blueMorpho', label: '푸른모르포나비', icon: '🦋', description: '햇빛을 받으면 푸른 날개가 번쩍이는 신비로운 나비' },
  { species: 'redAdmiral', label: '붉은줄흰나비', icon: '🦋', description: '붉은 띠와 짙은 날개가 어우러진 나비' },
  { species: 'peacockButterfly', label: '공작나비', icon: '🦋', description: '날개에 눈처럼 보이는 둥근 무늬가 있는 나비' },
  { species: 'whiteButterfly', label: '흰나비', icon: '🦋', description: '작고 하얀 날개를 살랑이며 꽃 사이를 오가는 나비' },
  { species: 'whiteStag', label: '흰 사슴', icon: '🦌', description: '숲속 깊은 곳에서 맑은 빛처럼 잠깐 모습을 드러내는 희귀한 사슴' },
  { species: 'riverOtter', label: '수달', icon: '🦦', description: '강가 바위 사이를 재빠르게 오가며 노는 물가의 포유류' },
  { species: 'goldenCarp', label: '황금 잉어', icon: '🐠', description: '금빛 비늘이 햇빛을 받아 반짝이는 단 한 마리의 희귀 물고기' },
  { species: 'blackSwan', label: '검은 백조', icon: '🦢', description: '검은 깃털과 굽은 목이 아름다운 희귀한 물새' },
  { species: 'moonMoth', label: '달나방', icon: '🌙', description: '밤에 연둣빛 날개를 펼치는 커다란 희귀 나방' },
  { species: 'jewelBeetle', label: '보석풍뎅이', icon: '🪲', description: '청록색 등껍질이 보석처럼 빛나는 희귀 딱정벌레' },
  { species: 'giantDragonfly', label: '왕잠자리', icon: '🪰', description: '커다란 투명 날개로 물가를 순찰하는 희귀한 잠자리' },
  { species: 'crimsonPheasant', label: '붉은 꿩', icon: '🪶', description: '붉은 깃털과 길게 늘어진 꼬리를 가진 희귀한 새' },
  { species: 'silverFox', label: '은빛 여우', icon: '🦊', description: '눈밭과 바위 그늘을 조용히 오가는 희귀한 은빛 여우' },
  { species: 'goldenTurtle', label: '황금 거북', icon: '🐢', description: '등딱지가 금빛으로 빛나는 아주 드문 강가의 거북' },
  { species: 'mountainCat', label: '산고양이', icon: '🐈', description: '바위와 숲 사이를 소리 없이 지나는 야생 고양이' },
  { species: 'snowyOwl', label: '눈부엉이', icon: '🦉', description: '설산 능선의 눈 덮인 바위틈에서 밤을 지키는 흰 깃털의 새' },
  { species: 'pearlButterfly', label: '진주나비', icon: '🦋', description: '진주처럼 은은하게 빛나는 희귀한 나비' },
  { species: 'rainbowTrout', label: '무지개 송어', icon: '🐟', description: '옆구리에 여러 빛깔이 번지는 희귀한 물고기' },
  { species: 'giantSalamander', label: '도롱뇽', icon: '🦎', description: '물속 바위 밑에서 조용히 쉬는 커다란 양서류' },
  { species: 'whale', label: '긴수염고래', icon: '🐋', description: '바람곶 앞바다에서 숨을 쉬러 수면 위로 올라오는 거대한 고래' },
]

function gardenSite(state: GameState, kind: GardenKind): Point | null {
  const hearth = state.buildings.find((building) => building.kind === 'campfire') ?? { x: MAP_HOME_OFFSET_X + 8, y: MAP_HOME_OFFSET_Y + 11 }
  let best: { point: Point; score: number } | null = null
  const occupied = new Set([
    ...state.buildings.map((item) => `${item.x},${item.y}`),
    ...state.nodes.map((item) => `${item.x},${item.y}`),
    ...state.units.map((item) => `${item.x},${item.y}`),
    ...state.gardens.map((item) => `${item.x},${item.y}`),
  ])
  for (let y = 1; y < MAP_H - 1; y += 1) for (let x = 1; x < MAP_W - 1; x += 1) {
    const terrain = terrainAt(x, y, state.seed)
    if (!passable(x, y, state)) continue
    if (occupied.has(`${x},${y}`)) continue
    if (kind === 'waterlily' && terrain !== 'shore') continue
    if (kind !== 'waterlily' && !['grass', 'meadow', 'shore'].includes(terrain)) continue
    const distance = Math.abs(x - hearth.x) + Math.abs(y - hearth.y)
    const score = Math.abs(distance - (kind === 'waterlily' ? 5 : 3)) + (terrain === 'meadow' && kind === 'wildflower' ? -.8 : 0) + ((state.seed + x * 13 + y * 19) % 7) * .01
    if (!best || score < best.score) best = { point: { x, y }, score }
  }
  return best?.point ?? null
}

export function canPlantGarden(state: GameState, kind: GardenKind): boolean {
  const option = GARDEN_OPTIONS.find((item) => item.kind === kind)
  if (!option || state.gardens.length >= 36 || !gardenSite(state, kind)) return false
  return Boolean(state.creativeMode) || Object.entries(option.cost).every(([key, value]) => (state.stock[key as keyof Stock] ?? 0) >= (value ?? 0))
}

export function plantGarden(state: GameState, kind: GardenKind): GameState {
  if (!canPlantGarden(state, kind)) return addLog(state, '정원을 만들 빈자리를 찾거나 필요한 재료를 준비해 주세요. 자유 꾸미기 모드에서는 재료 없이 만들 수 있어요.')
  const option = GARDEN_OPTIONS.find((item) => item.kind === kind)!
  const point = gardenSite(state, kind)!
  const stock = { ...state.stock }
  if (!state.creativeMode) for (const [key, value] of Object.entries(option.cost)) stock[key as keyof Stock] -= value ?? 0
  const plot: GardenPlot = { ...point, id: `garden-${kind}-${state.day}-${state.gardens.length + 1}`, kind, plantedDay: state.day, growth: 8, care: 45, lastTendedDay: -99 }
  const next = { ...state, stock, gardens: [...state.gardens, plot] }
  return addLog(next, `${option.label}을(를) 만들었습니다. 시간이 흐르면 천천히 자라납니다.`)
}

export function canObserveNature(state: GameState, species: NatureSpecies): boolean {
  if (state.natureDiscoveries.some((item) => item.species === species)) return false
  const phase = getDayPhase(state.tick)
  if (species === 'butterfly' || species === 'wildflower') return state.season === '봄' || state.season === '여름'
  if (species === 'firefly') return (state.season === '여름' || state.season === '가을') && (phase === '저녁' || phase === '밤')
  if (['bird','sparrow','magpie','duck','kingfisher','heron','egret','crane','woodpecker','pheasant','swallow','blackSwan','crimsonPheasant'].includes(species)) return phase === '아침' || phase === '낮'
  if (species === 'owl' || species === 'snowyOwl' || species === 'moonMoth') return phase === '밤' || phase === '새벽'
  if (species === 'herb') return state.season !== '겨울'
  if (['fish','trout','carp','catfish','eel','minnow','loach','salmon','goldenCarp','rainbowTrout','frog','riverOtter','goldenTurtle','giantSalamander','whale'].includes(species)) return phase !== '밤'
  if (['butterfly','wildflower','swallowtail','monarch','blueMorpho','redAdmiral','peacockButterfly','whiteButterfly','pearlButterfly'].includes(species)) return state.season === '봄' || state.season === '여름'
  if (species === 'lotus') return state.season === '봄' || state.season === '여름'
  return true
}

export function observeNature(state: GameState, species: NatureSpecies): GameState {
  const entry = NATURE_GUIDE.find((item) => item.species === species)
  if (!entry) return state
  if (state.natureDiscoveries.some((item) => item.species === species)) return addLog(state, `${entry.label}은(는) 이미 자연 도감에 기록되어 있어요.`)
  if (!canObserveNature(state, species)) return addLog(state, `${entry.label}을(를) 관찰하기 좋은 계절이나 시간이 되면 다시 살펴보세요.`)
  const discovery: NatureDiscovery = { species, discoveredDay: state.day, season: state.season, note: entry.description }
  const units = state.units.map((unit) => ({ ...unit, mood: Math.min(100, (unit.mood ?? 70) + 3) }))
  const next = { ...state, units, natureDiscoveries: [...state.natureDiscoveries, discovery], knowledge: state.knowledge + 1, culture: { ...state.culture, prestige: state.culture.prestige + 1 } }
  return addLog(next, `자연 도감에 ${entry.icon} ${entry.label}을(를) 기록했습니다. 아루와 아라, 주민들이 새로운 자연 친구를 알게 되었습니다.`)
}

const DAILY_MOMENTS: Record<GameState['season'], DailyMoment[]> = {
  봄: [
    { id: 'dew-dandelion', icon: '🌼', title: '이슬 맺힌 민들레', description: '아침 햇살이 민들레 홀씨에 맺힌 이슬을 하나씩 반짝이게 해요.', aruLine: '작은 별들이 풀에 앉았어.', araLine: '햇살이 꽃을 간질이나 봐!' },
    { id: 'swallow-nest', icon: '🐦', title: '제비의 첫 인사', description: '처마 밑 둥지에서 아기 새들의 조그만 울음소리가 들려옵니다.', aruLine: '아기 새가 깨어났나 봐.', araLine: '조용히 인사만 해 주자.' },
    { id: 'butterfly-rest', icon: '🦋', title: '나비의 쉬는 자리', description: '나비 한 마리가 꽃잎 위에 내려앉아 날개를 천천히 접었다 펴요.', aruLine: '날개가 꽃잎처럼 예뻐.', araLine: '잠깐 쉬도록 기다려 주자.' },
    { id: 'seed-travel', icon: '🌱', title: '바람을 타는 꽃씨', description: '민들레 씨앗들이 바람을 타고 새로운 풀밭을 향해 여행을 떠납니다.', aruLine: '저 씨앗은 어디로 갈까?', araLine: '새로운 꽃밭을 만들겠지!' },
    { id: 'deer-tracks', icon: '🦌', title: '풀밭에 남은 발자국', description: '이른 아침 풀잎 사이로 작은 사슴 발자국이 이어져 있어요.', aruLine: '밤새 누가 다녀갔네.', araLine: '사슴 가족일지도 몰라.' },
    { id: 'bird-bath', icon: '💧', title: '참새의 작은 목욕', description: '참새가 얕은 물웅덩이에서 물을 튀기며 깃털을 정리합니다.', aruLine: '물방울이 보석 같아.', araLine: '참새도 상쾌하겠다.' },
    { id: 'new-leaves', icon: '🍃', title: '새잎이 열린 아침', description: '나뭇가지 끝에 어제보다 조금 더 연한 초록빛 새잎이 돋았습니다.', aruLine: '나무가 초록 옷을 입네.', araLine: '우리 정원에도 새잎이 났어!' },
  ],
  여름: [
    { id: 'cicada-song', icon: '🎵', title: '나무 위의 합창', description: '따뜻한 바람이 불자 매미들이 숲 한가득 여름 노래를 들려줘요.', aruLine: '숲이 노래하고 있어.', araLine: '여름이 왔다고 알려 주네!' },
    { id: 'dragonfly-water', icon: '🪷', title: '물 위를 나는 잠자리', description: '잠자리가 물 위를 스치듯 날며 동그란 물결을 남깁니다.', aruLine: '물 위를 걷는 것 같아.', araLine: '햇빛도 물결 따라 춤추네.' },
    { id: 'firefly-lights', icon: '✨', title: '풀숲에 켜진 작은 등불', description: '해가 지자 풀숲 사이로 반딧불이 하나둘 조용히 빛나기 시작해요.', aruLine: '별이 땅으로 내려왔어.', araLine: '우리도 조용히 바라보자.' },
    { id: 'kingfisher-shadow', icon: '🐟', title: '강물 위 푸른 그림자', description: '물총새 한 마리가 강물 위를 빠르게 지나가고 물결만 살짝 흔들립니다.', aruLine: '파란 빛이 번쩍했어!', araLine: '강가에 좋은 바람이 부네.' },
    { id: 'summer-rain', icon: '🌈', title: '소나기 뒤의 냄새', description: '짧은 소나기가 지나간 뒤 흙과 풀에서 싱그러운 향기가 올라옵니다.', aruLine: '땅이 숨을 쉬는 것 같아.', araLine: '비가 정원을 씻어 주었네.' },
    { id: 'leaf-shade', icon: '🌳', title: '나뭇잎 그늘 아래', description: '나뭇잎 사이로 햇살이 동그란 무늬를 만들고 시원한 그늘이 생겼어요.', aruLine: '여기는 바람도 시원해.', araLine: '조금만 더 쉬었다 가자.' },
    { id: 'lotus-bloom', icon: '🪷', title: '연꽃이 열린 물가', description: '잔잔한 물가에 연꽃 한 송이가 천천히 꽃잎을 펼칩니다.', aruLine: '물 위에 꽃이 피었어.', araLine: '향기가 여기까지 오는 것 같아.' },
  ],
  가을: [
    { id: 'squirrel-acorn', icon: '🐿️', title: '다람쥐의 작은 비밀', description: '다람쥐가 도토리 하나를 낙엽 아래 꼭꼭 숨기고 주변을 살펴봐요.', aruLine: '도토리를 숨기는 중이야.', araLine: '나중에 잘 찾을 수 있을까?' },
    { id: 'leaf-carpet', icon: '🍂', title: '바스락바스락 낙엽길', description: '숲길 위에 노란 잎과 붉은 잎이 포근한 카펫처럼 쌓였습니다.', aruLine: '걸을 때마다 소리가 나.', araLine: '가을이 바닥에도 내려왔네.' },
    { id: 'migrating-birds', icon: '🕊️', title: '하늘을 건너는 새들', description: '멀리서 새들이 무리를 지어 따뜻한 곳을 향해 날아갑니다.', aruLine: '함께 날아가니 멋지다.', araLine: '우리도 오래 기억하자.' },
    { id: 'mushroom-ring', icon: '🍄', title: '낙엽 속 버섯 가족', description: '비에 젖은 낙엽 사이로 작은 버섯들이 동그랗게 얼굴을 내밀었어요.', aruLine: '작은 집처럼 모여 있어.', araLine: '밟지 않게 조심히 지나가자.' },
    { id: 'berry-scent', icon: '🫐', title: '잘 익은 열매 향기', description: '숲 가장자리에서 달콤한 열매 향기가 바람을 타고 다가옵니다.', aruLine: '배가 고파지는 냄새야.', araLine: '새들과 조금씩 나누면 좋겠다.' },
    { id: 'silver-web', icon: '🕸️', title: '은빛 거미줄', description: '풀잎 사이 거미줄에 맺힌 물방울들이 아침빛을 받아 은빛으로 빛나요.', aruLine: '실로 만든 작은 그물 같아.', araLine: '거미가 참 부지런하네.' },
    { id: 'acorn-crunch', icon: '🌰', title: '도토리가 떨어지는 소리', description: '바람이 나뭇가지를 흔들자 도토리 몇 알이 톡톡 땅에 떨어집니다.', aruLine: '톡, 하고 떨어졌어.', araLine: '숲이 겨울 준비를 하나 봐.' },
  ],
  겨울: [
    { id: 'frost-flowers', icon: '❄️', title: '창가의 서리꽃', description: '차가운 아침, 풀잎 가장자리에 작은 서리 결정이 꽃처럼 피었습니다.', aruLine: '풀잎에 하얀 꽃이 폈어.', araLine: '추운 날만 볼 수 있는 선물이네.' },
    { id: 'fox-tracks', icon: '🐾', title: '눈 위의 발자국', description: '새하얀 눈 위로 여우가 남긴 듯한 발자국이 숲 쪽으로 이어집니다.', aruLine: '누가 먼저 산책했을까?', araLine: '발자국을 따라가진 말고 바라보자.' },
    { id: 'owl-call', icon: '🦉', title: '겨울 숲의 부엉이', description: '나뭇가지 높은 곳에서 부엉이가 낮고 부드러운 울음소리를 냅니다.', aruLine: '숲이 조용해서 잘 들려.', araLine: '부엉이도 우리를 보고 있나 봐.' },
    { id: 'fish-under-ice', icon: '🐟', title: '얼음 아래 그림자', description: '얕은 물 가장자리에서 물고기 그림자가 천천히 방향을 바꿉니다.', aruLine: '물속은 아직 움직이네.', araLine: '강도 겨울을 보내고 있어.' },
    { id: 'hearth-stars', icon: '🔥', title: '모닥불 위의 별빛', description: '모닥불 불씨가 어두운 하늘로 올라가 작은 별처럼 반짝입니다.', aruLine: '불씨가 별이 되는 것 같아.', araLine: '오늘도 함께여서 따뜻해.' },
    { id: 'winter-bird', icon: '🐦', title: '겨울새의 아침 식사', description: '작은 새들이 나뭇가지에 모여 남은 씨앗을 나누어 먹습니다.', aruLine: '친구들과 같이 먹네.', araLine: '우리도 조금 놓아 줄까?' },
    { id: 'quiet-snow', icon: '🌨️', title: '소리를 머금은 눈', description: '눈이 소복이 쌓인 숲은 발걸음 소리마저 포근하게 감싸 줍니다.', aruLine: '세상이 잠든 것 같아.', araLine: '잠깐 아무 말 없이 걷자.' },
  ],
}

export function getDailyMoment(state: Pick<GameState, 'seed' | 'day' | 'season'>): DailyMoment {
  const moments = DAILY_MOMENTS[state.season] ?? DAILY_MOMENTS['봄']
  const seedOffset = Math.abs(Math.trunc(state.seed)) % moments.length
  const dayOffset = Math.max(0, Math.floor(state.day) - 1) * 3
  return moments[(seedOffset + dayOffset) % moments.length]
}

export function hasExperiencedDailyMoment(state: GameState): boolean {
  return (state.companionActivities ?? []).some((activity) => activity.day === state.day && activity.kind === 'daily_moment')
}

export function recordDailyMoment(state: GameState): GameState {
  if (hasExperiencedDailyMoment(state)) return state
  const moment = getDailyMoment(state)
  const units = state.units.map((unit) => {
    if (unit.id !== 'aru' && unit.id !== 'ara') return unit
    return {
      ...unit,
      mood: Math.min(100, (unit.mood ?? 70) + 2),
      ambientText: unit.id === 'aru' ? moment.aruLine : moment.araLine,
      ambientUntilTick: state.tick + 12,
    }
  })
  const detail = `${moment.description} 아루: “${moment.aruLine}” 아라: “${moment.araLine}”`
  const next = {
    ...state,
    units,
    companionActivities: addCompanionActivity(state, 'both', 'daily_moment', moment.title, detail),
  }
  return addLog(next, `오늘의 순간 ‘${moment.title}’을(를) 아루와 아라의 추억으로 남겼어요.`)
}

export type NatureInteraction = 'observe' | 'feed' | 'play'

/** Gentle, repeatable creature interactions with persistent familiarity. */
export function interactWithNature(state: GameState, species: NatureSpecies, action: NatureInteraction): GameState {
  const entry = NATURE_GUIDE.find((item) => item.species === species)
  if (!entry) return state
  const affinity = state.natureAffinity?.[species] ?? 0
  if (action === 'feed' && state.stock.food < 1) return addLog(state, '먹이를 나누려면 식량 1개가 필요해요.')
  if (action === 'play' && affinity < 2) return addLog(state, '아직 조금 경계하고 있어요. 먼저 조용히 관찰하거나 먹이를 놓아 주세요.')

  const bondedBefore = (state.natureBonds ?? []).includes(species)
  const nextAffinity = Math.min(10, affinity + (action === 'observe' ? 1 : action === 'feed' ? 2 : 3))
  const becameBonded = !bondedBefore && nextAffinity >= 10
  const units = state.units.map((unit) => ({
    ...unit,
    mood: Math.min(100, (unit.mood ?? 70) + (action === 'play' ? 6 : 3)),
  }))
  const stock = action === 'feed'
    ? { ...state.stock, food: state.stock.food - 1 }
    : state.stock
  const next: GameState = {
    ...state,
    units,
    stock: becameBonded ? { ...stock, food: stock.food + 3 } : stock,
    natureAffinity: { ...(state.natureAffinity ?? {}), [species]: nextAffinity },
    natureBonds: becameBonded ? [...(state.natureBonds ?? []), species] : [...(state.natureBonds ?? [])],
    knowledge: state.knowledge + (becameBonded ? 2 : 0),
    culture: becameBonded
      ? { ...state.culture, prestige: state.culture.prestige + 3 }
      : state.culture,
  }

  if (becameBonded) {
    return addLog(next, `🌟 특별한 우정! ${entry.label}이(가) 아루와 아라를 믿고 숲의 친구가 되었어요. 선물로 식량 3, 지식 2, 명성 3을 얻었습니다. 이제 지도에서도 ${entry.label}에게 황금빛 표식이 보여요.`)
  }
  if (bondedBefore) {
    const message = action === 'feed'
      ? `${entry.label}이(가) 반가워하며 먹이를 받아먹었어요.`
      : action === 'play'
        ? `${entry.label}이(가) 먼저 다가와 함께 놀았어요!`
        : `${entry.label}과(와) 조용히 시간을 보냈어요. 오래된 친구처럼 편안합니다.`
    return addLog(next, message)
  }
  const message = action === 'observe'
    ? `${entry.label}이(가) 안심하고 움직이는 모습을 지켜봤어요. 서로 조금 친해졌습니다.`
    : action === 'feed'
      ? `${entry.label}에게 먹이를 조심스럽게 놓아 주었어요. 경계심이 조금 누그러졌습니다.`
      : `${entry.label}이(가) 한결 가까이 다가왔어요! 아루와 아라가 함께 즐거운 시간을 보냈습니다.`
  return addLog(next, message)
}

export function canHoldSeasonalFestival(state: GameState): boolean {
  return Boolean(state.creativeMode) || (state.stock.food >= 3 && state.day - (state.culture.lastFestivalDay ?? -99) >= 4)
}

export function holdSeasonalFestival(state: GameState): GameState {
  if (!canHoldSeasonalFestival(state)) return addLog(state, '작은 축제는 나흘에 한 번 열 수 있어요. 식량 3을 준비해 주세요.')
  const themes: Record<GameState['season'], string> = { 봄: '들꽃 맞이 축제', 여름: '강가 반딧불 축제', 가을: '풍성한 열매 나눔', 겨울: '모닥불 옛이야기 밤' }
  const title = themes[state.season]
  const units = state.units.map((unit) => ({ ...unit, mood: Math.min(100, (unit.mood ?? 70) + 8) }))
  const neighbors = state.neighbors.map((neighbor) => ({ ...neighbor, affinity: Math.min(100, neighbor.affinity + 2) }))
  const record: FestivalRecord = { id: `festival-${state.day}-${state.festivals.length + 1}`, day: state.day, season: state.season, title, memory: `${title}에 주민과 이웃이 함께 모여 노래하고 계절의 변화를 즐겼습니다.` }
  const prepared = (state.culture.festivalPrep ?? 0) >= 50
  const festivalUnits = prepared ? units.map((unit) => ({ ...unit, mood: Math.min(100, (unit.mood ?? 70) + 3) })) : units
  const culture = { ...state.culture, lastFestivalDay: state.day, festivalCount: (state.culture.festivalCount ?? 0) + 1, festivalUntilTick: state.tick + TICKS_PER_DAY, rituals: state.culture.rituals + 1, prestige: state.culture.prestige + 2, festivalPrep: 0 }
  const next = { ...state, stock: { ...state.stock, food: state.creativeMode ? state.stock.food : state.stock.food - 3 }, units: festivalUnits, neighbors, festivals: [...state.festivals, record].slice(-40), culture, knowledge: state.knowledge + 2, companionActivities: addCompanionActivity(state, 'both', 'festival', title, prepared ? '아루와 아라가 미리 장식과 자리를 준비해 모두가 한결 편안하게 축제를 즐겼습니다.' : '주민과 이웃이 함께 노래하고 계절의 변화를 즐겼습니다.') }
  return addLog(next, `${title}을(를) 열었습니다. 마을에 따뜻한 등불과 웃음소리가 가득합니다.`)
}

export function canHoldVillagePicnic(state: GameState): boolean {
  return state.stock.food >= 8 && state.day - (state.culture.lastPicnicDay ?? -99) >= 2
}

export function holdVillagePicnic(state: GameState): GameState {
  if (!canHoldVillagePicnic(state)) return addLog(state, '소풍을 준비하려면 식량 8과 하루의 여유가 필요합니다.')
  const units = state.units.map((unit) => ({ ...unit, mood: Math.min(100, (unit.mood ?? 70) + 9) }))
  const neighbors = state.neighbors.map((neighbor) => ({ ...neighbor, affinity: Math.min(100, neighbor.affinity + 2), relation: neighbor.relation === 'allied' ? 'allied' as const : (neighbor.affinity + 2 >= 60 ? 'friendly' as const : 'neutral' as const) }))
  return addLog({ ...state, stock: { ...state.stock, food: state.stock.food - 8 }, units, neighbors, knowledge: state.knowledge + 2, culture: { ...state.culture, lastPicnicDay: state.day, prestige: state.culture.prestige + 1 } }, '모닥불 옆에서 함께 소풍을 즐겼습니다. 주민들의 기분이 좋아지고 이웃과도 조금 더 가까워졌습니다.')
}

export function canTakeNatureWalk(state: GameState): boolean {
  return state.day - (state.culture.lastNatureWalkDay ?? -99) >= 1 && state.units.length > 0
}

export function takeNatureWalk(state: GameState): GameState {
  if (!canTakeNatureWalk(state)) return addLog(state, '오늘은 이미 산책을 다녀왔습니다. 내일 다시 숲길을 걸어 보세요.')
  const units = state.units.map((unit) => ({ ...unit, mood: Math.min(100, (unit.mood ?? 70) + 5) }))
  return addLog({ ...state, units, knowledge: state.knowledge + 1, culture: { ...state.culture, lastNatureWalkDay: state.day } }, '아루와 아라, 마을 사람들이 강가와 숲길을 천천히 산책했습니다. 새소리와 물소리를 들으며 마음이 편안해졌습니다.')
}

export function getRegionalStanding(state: GameState): RegionalStanding {
  const allied = state.neighbors.filter((item) => item.affinity >= 60)
  const sharedTerritories = state.territories.filter((item) => item.access === 'shared').length
  const controlledTerritories = state.territories.filter((item) => item.access === 'local').length
  const artifactCount = Object.values(state.artifacts).reduce((sum, value) => sum + value, 0)
  const completedProjects = state.jointProjects.filter((item) => item.completed).length
  const outposts = (state.peninsula?.regions ?? []).filter((region) => region.status === 'outpost' || region.status === 'settlement').length
  const outpostPopulation = (state.peninsula?.regions ?? []).filter((region) => region.status === 'outpost' || region.status === 'settlement').reduce((sum, region) => sum + region.population, 0)
  const culturalPrestige = Math.min(30, Math.floor((state.culture?.prestige ?? 0) / 5))
  const score = state.units.length * 2 + allied.length * 22 + state.neighbors.filter((item) => item.relation === 'friendly').length * 7 + completedProjects * 14 + artifactCount * 12 + controlledTerritories * 16 + sharedTerritories * 8 + state.regionalNetwork.councilCount * 10 + outposts * 9 + Math.floor(outpostPopulation / 2) + culturalPrestige + (state.regionalNetwork.leagueEstablished ? 25 : 0)
  const title = state.regionalNetwork.leagueEstablished && allied.length >= 2 ? '이웃 마을 네트워크' : score >= 105 && allied.length >= 1 ? '정겨운 지역 마을' : score >= 65 ? '친근한 강가 마을' : '작은 강가 마을'
  return { score, title, alliedCount: allied.length, memberNames: allied.map((item) => item.name), controlledTerritories, sharedTerritories }
}

export function canConveneRegionalCouncil(state: GameState): boolean {
  return Boolean(state.neighbors.filter((item) => item.affinity >= 60).length >= 2 && state.stock.food >= 8 && state.stock.pottery >= 1 && state.day - state.regionalNetwork.lastCouncilDay >= 8)
}

export function conveneRegionalCouncil(state: GameState): GameState {
  if (!canConveneRegionalCouncil(state)) return addLog(state, '가까운 이웃 두 곳과 친해지면 작은 지역 모임을 열 수 있습니다. 식량 8과 토기 1을 준비해 보세요.')
  const neighbors = state.neighbors.map((item) => item.affinity >= 60 ? { ...item, affinity: Math.min(100, item.affinity + 4) } : item)
  const regionalNetwork = { ...state.regionalNetwork, leagueEstablished: true, councilCount: state.regionalNetwork.councilCount + 1, lastCouncilDay: state.day }
  return addLog({ ...state, stock: { ...state.stock, food: state.stock.food - 8, pottery: state.stock.pottery - 1 }, neighbors, knowledge: state.knowledge + 20, regionalNetwork }, '이웃 마을 사람들이 함께 모여 이야기를 나누고, 산책길과 축제 날짜를 정했습니다.')
}

function processTerritorialEvents(state: GameState): GameState {
  // Peaceful mode: shared nature areas recover their calm; no border incidents or hostile claims.
  const territories = state.territories.map((territory) => ({
    ...territory,
    access: territory.access === 'contested' ? 'shared' as const : territory.access,
    tension: 0,
    lastIncidentDay: -99,
  }))
  return { ...state, territories }
}

export function processDiplomaticEvents(state: GameState): GameState {
  // Neighboring communities remain peaceful. Goodwill grows gradually through shared time and exchange.
  const neighbors = state.neighbors.map((neighbor) => {
    const affinity = Math.min(100, neighbor.affinity + (state.day % 3 === 0 ? 1 : 0))
    const relation: DiplomacyStatus = neighbor.relation === 'allied' ? 'allied' : 'friendly'
    return { ...neighbor, affinity, relation, incidentCount: 0 }
  })
  return { ...state, neighbors }
}

export function sendDiplomaticGift(state: GameState, settlementId: string): GameState {
  const neighbor = state.neighbors.find((item) => item.id === settlementId)
  if (!neighbor || state.stock.food < 3 || state.day - neighbor.lastDiplomacyDay < 1) return addLog(state, '친구에게 건넬 작은 선물로 식량 3을 준비해 주세요.')
  const affinity = Math.min(100, neighbor.affinity + 16)
  const relation: DiplomacyStatus = neighbor.relation === 'allied' ? 'allied' : 'friendly'
  const neighbors = state.neighbors.map((item) => item.id === settlementId ? { ...item, affinity, relation, incidentCount: 0, lastDiplomacyDay: state.day } : item)
  const territories = state.territories.map((item) => item.neighborId === settlementId && item.access !== 'local' ? { ...item, localInfluence: Math.min(100, item.localInfluence + 5) } : item)
  return addLog({ ...state, stock: { ...state.stock, food: state.stock.food - 3 }, neighbors, territories }, `${neighbor.name}에 정성껏 준비한 선물 바구니를 보냈습니다. 서로 더 가까워졌습니다.`)
}

export function canProposeAlliance(state: GameState, settlementId: string): boolean {
  const neighbor = state.neighbors.find((item) => item.id === settlementId)
  return Boolean(neighbor && neighbor.relation !== 'allied' && neighbor.affinity >= 60 && state.stock.food >= 3)
}

export function proposeAlliance(state: GameState, settlementId: string): GameState {
  if (!canProposeAlliance(state, settlementId)) return addLog(state, '먼저 작은 선물을 건네고 친해져 보세요. 가까워지면 이웃 약속을 맺을 수 있습니다.')
  const neighbor = state.neighbors.find((item) => item.id === settlementId)
  if (!neighbor) return state
  const neighbors = state.neighbors.map((item) => item.id === settlementId ? { ...item, relation: 'allied' as const, affinity: 100, lastDiplomacyDay: state.day } : item)
  const territories = state.territories.map((item) => item.neighborId === settlementId ? { ...item, localInfluence: Math.min(100, item.localInfluence + 20), tension: Math.max(0, item.tension - 20), access: item.access === 'contested' ? 'shared' as const : item.access } : item)
  return addLog({ ...state, stock: { ...state.stock, food: Math.max(0, state.stock.food - 3) }, neighbors, territories }, `${neighbor.name}과 가까운 이웃이 되기로 약속했습니다. 앞으로 서로 도우며 지낼 수 있습니다.`)
}

export function reconcileNeighbor(state: GameState, settlementId: string): GameState {
  const neighbor = state.neighbors.find((item) => item.id === settlementId)
  if (!neighbor) return state
  const affinity = Math.min(100, neighbor.affinity + 12)
  const relation: DiplomacyStatus = 'friendly'
  const neighbors = state.neighbors.map((item) => item.id === settlementId ? { ...item, affinity, relation, incidentCount: 0, lastDiplomacyDay: state.day } : item)
  return addLog({ ...state, neighbors }, `${neighbor.name}과 인사를 나누며 다시 사이가 좋아졌습니다.`)
}

export function getDiplomacyLabel(status: DiplomacyStatus): string {
  return ({ neutral: '새로운 이웃', friendly: '친근한 이웃', allied: '가까운 친구', tense: '친근한 이웃', hostile: '친근한 이웃' })[status]
}

export function getSpecialtyLabel(type: SettlementSpecialty): string {
  return ({ agriculture: '농경', mining: '광물', fishing: '어로' })[type]
}

export function tradePostReady(state: GameState): boolean {
  return state.buildings.some((building) => building.kind === 'trade_post' && building.progress >= 100)
}

export function canTradeWithSettlement(state: GameState, settlementId: string, offerId: string): boolean {
  if (!tradePostReady(state)) return false
  const settlement = (state.neighbors ?? []).find((item) => item.id === settlementId)
  const offer = (TRADE_OFFERS[settlementId] ?? []).find((item) => item.id === offerId)
  const caravan = activeCaravanFor(state, settlementId)
  if (!settlement || !offer || !caravan || caravan.status !== 'arrived' || caravan.traded || (offer.minEra === '청동기' && state.era === '신석기 정착기') || (offer.minEra === '초기 철기' && state.era !== '초기 철기')) return false
  if (state.day - settlement.lastTradeDay < 2) return false
  return Object.entries(offer.give).every(([key, value]) => (state.stock[key as keyof Stock] ?? 0) >= (value ?? 0))
}

export function tradeWithSettlement(state: GameState, settlementId: string, offerId: string): GameState {
  if (!canTradeWithSettlement(state, settlementId, offerId)) return addLog(state, '이웃 만남터, 물건을 나눌 조건과 보유 물자를 확인해 주세요.')
  const settlement = state.neighbors.find((item) => item.id === settlementId)
  const offer = (TRADE_OFFERS[settlementId] ?? []).find((item) => item.id === offerId)
  if (!settlement || !offer) return state
  const stock = { ...state.stock }
  for (const [key, value] of Object.entries(offer.give)) stock[key as keyof Stock] -= value ?? 0
  const relationBonus = settlement.relation === 'allied' ? 2 : settlement.affinity >= 70 ? 1 : 0
  const received = Object.entries(offer.receive).map(([key, value]) => {
    const specialtyBonus = settlement.specialtyType === 'agriculture' && ['grain', 'food'].includes(key) ? 1 : settlement.specialtyType === 'mining' && ['stone', 'tin', 'copper', 'iron'].includes(key) ? 1 : settlement.specialtyType === 'fishing' && key === 'food' ? 2 : 0
    const amount = (value ?? 0) + relationBonus + specialtyBonus
    stock[key as keyof Stock] += amount
    return `${({ food: '식량', grain: '곡물', wood: '나무', stone: '돌', hide: '천연 섬유', clay: '점토', pottery: '토기', copper: '구리', tin: '주석', bronze: '청동', iron: '철광석' } as Record<string, string>)[key] ?? key} ${amount}`
  }).join(' · ')
  const neighbors = state.neighbors.map((item) => item.id === settlementId ? { ...item, affinity: Math.min(100, item.affinity + 7), relation: item.relation === 'allied' ? 'allied' as const : Math.min(100, item.affinity + 7) >= 60 ? 'friendly' as const : item.relation, lastTradeDay: state.day, tradeCount: item.tradeCount + 1 } : item)
  const territories = state.territories.map((item) => item.neighborId === settlementId && item.access !== 'local' ? { ...item, localInfluence: Math.min(100, item.localInfluence + 3), tension: Math.max(0, item.tension - 2) } : item)
  const next = { ...state, stock, neighbors, territories, knowledge: state.knowledge + 1 }
  return addLog(next, `${settlement.name}과(와) ${offer.title}를 마쳤습니다. 받은 물자: ${received}. 서로 더 가까워졌습니다.`)
}

export function canStartJointProject(state: GameState, settlementId: string): boolean {
  const neighbor = state.neighbors.find((item) => item.id === settlementId)
  const alreadyStarted = (state.jointProjects ?? []).some((item) => item.settlementId === settlementId)
  return Boolean(neighbor && neighbor.affinity >= 70 && !alreadyStarted && state.stock.wood >= 8 && state.stock.stone >= 4)
}

export function startJointProject(state: GameState, settlementId: string): GameState {
  if (!canStartJointProject(state, settlementId)) return addLog(state, '친구들과 산책길을 만들려면 나무 8과 돌 4를 준비해 주세요.')
  const neighbor = state.neighbors.find((item) => item.id === settlementId)
  const post = state.buildings.find((item) => item.kind === 'trade_post' && item.progress >= 100)!
  const index = state.neighbors.findIndex((item) => item.id === settlementId)
  const x = Math.max(1, Math.min(MAP_W - 2, post.x + (index === 0 ? 2 : index === 1 ? -1 : 1)))
  const y = Math.max(1, Math.min(MAP_H - 2, post.y + (index === 1 ? 2 : index === 2 ? -2 : 1)))
  const project: JointProject = { id: `joint-waymarker-${settlementId}`, settlementId, kind: 'trade_waymarker', x, y, progress: 0, completed: false, startedDay: state.day }
  return addLog({ ...state, stock: { ...state.stock, wood: state.stock.wood - 8, stone: state.stock.stone - 4 }, jointProjects: [...(state.jointProjects ?? []), project] }, `${neighbor?.name ?? '가까운 이웃 마을'}과 함께 산책길 표지 만들기를 시작했습니다. 건축가를 배치하면 공사가 빨라집니다.`)
}

function advanceJointProjects(state: GameState): GameState {
  if (!(state.jointProjects ?? []).some((project) => !project.completed)) return state
  const builderCount = state.units.filter((unit) => unit.role === 'builder' && (unit.ageDays ?? 420) >= 48).length
  let next = state
  const projects = state.jointProjects.map((project) => {
    if (project.completed) return project
    // The allied settlement contributes one work unit each tick; local builders add up to two more.
    const progress = Math.min(100, project.progress + 1 + Math.min(2, builderCount))
    if (progress >= 100) {
      const neighbor = state.neighbors.find((item) => item.id === project.settlementId)
      const neighbors = next.neighbors.map((item) => item.id === project.settlementId ? { ...item, affinity: Math.min(100, item.affinity + 10), relation: 'allied' as const } : item)
      next = addLog({ ...next, neighbors, knowledge: next.knowledge + 24 }, `${neighbor?.name ?? '가까운 이웃 마을'}과 함께 만든 산책길 표지가 완성되었습니다. 지식과 우정이 깊어졌습니다.`)
      return { ...project, progress: 100, completed: true }
    }
    return { ...project, progress }
  })
  return { ...next, jointProjects: projects }
}


export function canCraftMilitaryWeapon(_state: GameState, _kind: 'stone' | 'bronze' | 'iron'): boolean {
  return false
}

export function craftMilitaryWeapon(state: GameState, _kind: 'stone' | 'bronze' | 'iron'): GameState {
  return addLog(state, '오늘은 생활 도구와 마을을 꾸밀 물건을 만들어 보세요.')
}

export function defenseStrength(_state: GameState): number {
  // Kept for compatibility with old saves; peaceful mode has no combat strength.
  return 0
}

export function raiseRaidThreat(state: GameState, _settlementId: string): GameState {
  return addLog({ ...state, military: { ...state.military, threat: null, defensePrepared: false } }, '오늘도 마을은 평온합니다. 이웃과 함께 정원을 가꾸고 산책해 보세요.')
}

export function prepareVillageDefense(state: GameState): GameState {
  return addLog({ ...state, military: { ...state.military, threat: null, defensePrepared: false } }, '마을은 평온합니다. 모두 함께 놀이마당과 쉼터, 작은 정원을 돌봅니다.')
}

function processMilitaryEvents(state: GameState): GameState {
  // Legacy military fields are kept for old save files, but this child-friendly world has no combat.
  if (!state.military.threat && !state.military.defensePrepared) return state
  return { ...state, military: { ...state.military, threat: null, defensePrepared: false } }
}

export function canAppointCommunityLeader(state: GameState, unitId: string): boolean {
  const unit = state.units.find((item) => item.id === unitId)
  return Boolean(unit && (unit.ageDays ?? 420) >= 48 && state.units.length >= 3 && state.stock.food >= 2 && state.day - (state.culture.milestones.filter((item) => item.category === 'leadership').at(-1)?.day ?? -99) >= 6)
}

export function appointCommunityLeader(state: GameState, unitId: string): GameState {
  if (!canAppointCommunityLeader(state, unitId)) return addLog(state, '마을을 잘 돌볼 성인 친구를 대표로 골라 보세요.')
  const leader = state.units.find((item) => item.id === unitId)!
  let next: GameState = { ...state, stock: { ...state.stock, food: state.stock.food - 2 }, culture: { ...state.culture, leaderId: unitId, prestige: state.culture.prestige + 12 } }
  next = addLog(next, `${leader.name}이(가) 공동체의 마을 대표로 뽑혔습니다.`)
  return addMilestone(next, `${leader.name} 마을 대표 선정`, `이웃과 주민들의 이야기를 잘 듣는 ${leader.name}을(를) 마을 대표로 정했습니다.`, 'leadership')
}

export function canHoldDolmenRite(state: GameState): boolean {
  return state.culture.dolmenCount > 0 && state.stock.food >= 8 && state.day - (state.culture.milestones.filter((item) => item.category === 'culture' && item.title === '고인돌 앞 이야기 모임').at(-1)?.day ?? -99) >= 8
}

export function holdDolmenRite(state: GameState): GameState {
  if (!canHoldDolmenRite(state)) return addLog(state, '고인돌 한 기를 세우고 식량 8을 모으면 옛이야기 모임을 열 수 있어요.')
  let next: GameState = { ...state, stock: { ...state.stock, food: state.stock.food - 8 }, knowledge: state.knowledge + 10, units: state.units.map((unit) => ({ ...unit, mood: Math.min(100, (unit.mood ?? 70) + 6) })), culture: { ...state.culture, rituals: state.culture.rituals + 1, prestige: state.culture.prestige + 10 } }
  next = addLog(next, '마을 사람들이 고인돌 앞에 모여 옛사람들의 삶을 떠올리며 함께 노래하고 이야기를 나누었습니다.')
  return addMilestone(next, '고인돌 앞 이야기 모임', '공동체의 옛이야기를 나누고 함께 노래했습니다.', 'culture')
}

function initialRegionForTick(): PeninsulaNetwork { return initialPeninsula() }

export function canDispatchExpedition(state: GameState, regionId: string): boolean {
  const region = state.peninsula.regions.find((item) => item.id === regionId)
  const active = state.peninsula.expeditions.some((item) => item.regionId === regionId && item.status === 'travelling')
  const adults = state.units.filter((unit) => (unit.ageDays ?? 420) >= 48).length
  const eraRank: Record<Era, number> = { '신석기 정착기': 0, '청동기': 1, '초기 철기': 2 }
  return Boolean(region && !['capital', 'outpost', 'settlement', 'expedition'].includes(region.status) && !active && eraRank[state.era] >= eraRank[region.unlockEra] && adults >= 2 && state.stock.food >= 8 && state.stock.wood >= 5 && state.day - region.lastExpeditionDay >= 3)
}

export function dispatchExpedition(state: GameState, regionId: string): GameState {
  if (!canDispatchExpedition(state, regionId)) return addLog(state, '새 장소를 둘러보려면 성인 주민 2명과 식량 8, 나무 5를 준비하면 됩니다.')
  const region = state.peninsula.regions.find((item) => item.id === regionId)!
  const expedition: PeninsulaExpedition = { id: `expedition-${regionId}-${state.tick}`, regionId, startTick: state.tick, arrivalTick: state.tick + region.distanceDays * TICKS_PER_DAY, settlers: 2, status: 'travelling' }
  const peninsula = { ...state.peninsula, regions: state.peninsula.regions.map((item) => item.id === regionId ? { ...item, status: 'expedition' as const, lastExpeditionDay: state.day } : item), expeditions: [...state.peninsula.expeditions.filter((item) => item.status !== 'arrived'), expedition] }
  return addLog({ ...state, stock: { ...state.stock, food: state.stock.food - 8, wood: state.stock.wood - 5 }, peninsula }, `${region.name}으로 두 사람의 탐사대를 보냈습니다. ${region.distanceDays}일 뒤 도착할 예정입니다.`)
}

export function canEstablishOutpost(state: GameState, regionId: string): boolean {
  const region = state.peninsula.regions.find((item) => item.id === regionId)
  if (!region || region.status !== 'discovered') return false
  const eraRank: Record<Era, number> = { '신석기 정착기': 0, '청동기': 1, '초기 철기': 2 }
  return eraRank[state.era] >= eraRank[region.unlockEra]
    && state.stock.food >= 10 && state.stock.wood >= 8 && state.stock.stone >= 4
}

export function establishOutpost(state: GameState, regionId: string): GameState {
  if (!canEstablishOutpost(state, regionId)) return addLog(state, '새로운 작은 마을을 세우려면 식량 10, 나무 8, 돌 4를 준비하면 됩니다.')
  const region = state.peninsula.regions.find((item) => item.id === regionId)!
  const peninsula = { ...state.peninsula, regions: state.peninsula.regions.map((item) => item.id === regionId ? { ...item, status: 'outpost' as const, population: 3, influence: 18, lastSupportDay: state.day } : item) }
  let next: GameState = { ...state, stock: { ...state.stock, food: state.stock.food - 10, wood: state.stock.wood - 8, stone: state.stock.stone - 4 }, peninsula, knowledge: state.knowledge + 12 }
  next = addLog(next, `${region.name}에 작은 거점을 세웠습니다. 지역 특성에 맞는 자원이 주기적으로 본거지로 들어옵니다.`)
  return addMilestone(next, `${region.name} 거점 개척`, `${region.zone}에 ${region.specialtyLabel}을 위한 새로운 전초 거점을 세웠습니다.`, 'exploration')
}

export function canSupportOutpost(state: GameState, regionId: string): boolean {
  const region = state.peninsula.regions.find((item) => item.id === regionId)
  return Boolean(region && (region.status === 'outpost' || region.status === 'settlement') && region.population < 10 && state.stock.food >= 6 && state.stock.wood >= 3 && state.day - region.lastSupportDay >= 4)
}

export function supportOutpost(state: GameState, regionId: string): GameState {
  if (!canSupportOutpost(state, regionId)) return addLog(state, '새 마을을 도우려면 식량 6과 나무 3, 약간의 시간이 필요합니다.')
  const region = state.peninsula.regions.find((item) => item.id === regionId)!
  const population = Math.min(10, region.population + 2)
  const status: PeninsulaRegionStatus = population >= 7 ? 'settlement' : 'outpost'
  const peninsula = { ...state.peninsula, regions: state.peninsula.regions.map((item) => item.id === regionId ? { ...item, population, status, influence: Math.min(100, item.influence + 8), lastSupportDay: state.day } : item) }
  return addLog({ ...state, stock: { ...state.stock, food: state.stock.food - 6, wood: state.stock.wood - 3 }, peninsula }, `${region.name} 거점에 주민을 더 보내 인구가 ${population}명이 되었습니다.`)
}

function updatePeninsulaNetwork(state: GameState): GameState {
  let next = state
  const expeditions = next.peninsula.expeditions.map((expedition) => {
    if (expedition.status === 'travelling' && next.tick >= expedition.arrivalTick) {
      const region = next.peninsula.regions.find((item) => item.id === expedition.regionId)
      if (region) {
        next.peninsula.regions = next.peninsula.regions.map((item) => item.id === expedition.regionId ? { ...item, status: 'discovered' as const, influence: Math.max(item.influence, 8) } : item)
        next = addLog(next, `${region.name} 탐사대가 돌아와 지형과 자원 정보를 전했습니다. 새로운 지역이 지도에 기록되었습니다.`)
        next = addMilestone(next, `${region.name} 발견`, `${region.zone}의 지형과 자원 정보를 확인했습니다.`, 'exploration')
      }
      return { ...expedition, status: 'arrived' as const }
    }
    return expedition
  })
  next.peninsula.expeditions = expeditions.slice(-12)
  return next
}

function processOutpostProduction(state: GameState): GameState {
  if (state.day % 4 !== 0) return state
  let next = state
  for (const region of state.peninsula.regions.filter((item) => item.status === 'outpost' || item.status === 'settlement')) {
    if (region.specialty === 'agriculture') next.stock.grain += Math.max(1, Math.floor(region.population * .8))
    else if (region.specialty === 'mining') {
      next.stock.stone += Math.max(1, Math.floor(region.population * .55))
      if (next.era !== '신석기 정착기') next.stock.copper += Math.max(1, Math.floor(region.population * .2))
      if (next.era === '초기 철기' && region.id === 'southeast-basin') next.stock.iron += Math.max(1, Math.floor(region.population * .25))
    } else next.stock.food += Math.max(2, Math.floor(region.population * 1.1))
    next.peninsula.regions = next.peninsula.regions.map((item) => item.id === region.id ? { ...item, influence: Math.min(100, item.influence + 1) } : item)
  }
  return next
}

export const WORKER_ROLES: Array<{ value: WorkerRole; label: string; description: string }> = [
  { value: 'general', label: '만능 일꾼', description: '부족한 자원을 우선 수집합니다.' },
  { value: 'forager', label: '채집꾼', description: '열매와 물고기, 섬유 수집에 능합니다.' },
  { value: 'hunter', label: '숲길 안내자', description: '숲과 들판을 살피고 동물을 관찰하며 물가를 둘러봅니다.' },
  { value: 'builder', label: '건축가', description: '미완성 건축물을 먼저 완성합니다.' },
  { value: 'farmer', label: '농부', description: '가을 수확량을 늘립니다.' },
  { value: 'craftsman', label: '장인', description: '토기·청동·철 생산을 담당합니다.' },
  { value: 'guard', label: '마을 돌봄이', description: '놀이마당과 쉼터, 작은 정원을 돌봅니다.' },
]

export function populationCapacity(state: GameState): number {
  const completedHuts = state.buildings.filter((building) => building.kind === 'hut' && building.progress >= 100).length
  return 3 + completedHuts * 4
}

export type SettlementTier = '강가의 작은 쉼터' | '작은 움집 마을' | '풍요로운 농경 마을' | '정겨운 큰 마을' | '이웃 마을 모임'

export function getSettlementTier(state: GameState): SettlementTier {
  const huts = state.buildings.filter((building) => building.kind === 'hut' && building.progress >= 100).length
  const hasFarm = state.buildings.some((building) => building.kind === 'farm' && building.progress >= 100)
  const hasStorage = state.buildings.some((building) => building.kind === 'storage' && building.progress >= 100)
  const hasKiln = state.buildings.some((building) => building.kind === 'kiln' && building.progress >= 100)
  const hasWorkshop = state.buildings.some((building) => (building.kind === 'bronze_workshop' || building.kind === 'iron_furnace') && building.progress >= 100)
  const hasTrade = state.buildings.some((building) => building.kind === 'trade_post' && building.progress >= 100)
  if (state.regionalNetwork?.leagueEstablished || (state.units.length >= 16 && hasTrade && hasWorkshop)) return '이웃 마을 모임'
  if (state.units.length >= 10 && huts >= 3 && hasKiln) return '정겨운 큰 마을'
  if (huts >= 2 && hasFarm && hasStorage) return '풍요로운 농경 마을'
  if (huts >= 1) return '작은 움집 마을'
  return '강가의 작은 쉼터'
}

export function getSettlementProgress(state: GameState): { completedHuts: number; households: number; farms: number; buildings: number; capacity: number; population: number } {
  return {
    completedHuts: state.buildings.filter((building) => building.kind === 'hut' && building.progress >= 100).length,
    households: state.households.length,
    farms: state.buildings.filter((building) => building.kind === 'farm' && building.progress >= 100).length,
    buildings: state.buildings.filter((building) => building.progress >= 100).length,
    capacity: populationCapacity(state),
    population: state.units.length,
  }
}

/** Returns derived footpaths connecting the central hearth with completed public buildings. */
export function getVillageRoads(state: GameState): Point[][] {
  const completed = state.buildings.filter((building) => building.progress >= 100)
  const hub = completed.find((building) => building.kind === 'campfire') ?? completed.find((building) => building.kind === 'hut')
  if (!hub) return []
  const adjacent = (building: Building) => [
    { x: building.x + 1, y: building.y }, { x: building.x - 1, y: building.y },
    { x: building.x, y: building.y + 1 }, { x: building.x, y: building.y - 1 },
  ].filter((point) => passable(point.x, point.y, state))
  const starts = adjacent(hub)
  if (!starts.length) return []
  const roads: Point[][] = []
  const targets = completed.filter((building) => building.id !== hub.id && ['hut', 'storage', 'farm', 'kiln', 'trade_post', 'bronze_workshop', 'iron_furnace', 'training_yard', 'dolmen', 'watchtower'].includes(building.kind))
    .sort((a, b) => distance(hub, a) - distance(hub, b))
  for (const target of targets) {
    const ends = adjacent(target)
    let best: Point[] | null = null
    for (const start of starts) {
      for (const end of ends) {
        const path = findPath(start, end, state)
        if (path.length && (!best || path.length < best.length)) best = path
      }
    }
    if (best) roads.push([hub, ...best, target])
  }
  return roads
}

export function assignWorkerRole(state: GameState, unitId: UnitId, role: WorkerRole): GameState {
  const unit = state.units.find((item) => item.id === unitId)
  if (!unit) return state
  if ((unit.ageDays ?? 420) < 48) return addLog(state, `${unit.name}은(는) 아직 성장 중이어서 직업을 맡을 수 없습니다.`)
  const units = state.units.map((item) => item.id === unitId ? { ...item, role, targetId: null, path: [], progress: 0, order: 'idle' as const, companionTask: null, companionTaskTarget: undefined } : item)
  return addLog({ ...state, units }, `${unit.name}의 역할을 ${WORKER_ROLES.find((item) => item.value === role)?.label ?? role}(으)로 바꿨습니다.`)
}

function passable(x: number, y: number, state: GameState): boolean {
  if (x < 0 || y < 0 || x >= MAP_W || y >= MAP_H) return false
  const terrain = terrainAt(x, y, state.seed)
  if (terrain === 'water') return false
  return !state.buildings.some((building) => building.x === x && building.y === y && building.kind !== 'farm')
}

function findPath(start: Point, goal: Point, state: GameState): Point[] {
  const startX = Math.round(start.x), startY = Math.round(start.y)
  const goalX = Math.round(goal.x), goalY = Math.round(goal.y)
  if (startX === goalX && startY === goalY) return []
  if (startX < 0 || startY < 0 || goalX < 0 || goalY < 0 || startX >= MAP_W || goalX >= MAP_W || startY >= MAP_H || goalY >= MAP_H) return []

  // A* visits tiles near the shortest route instead of flooding the entire
  // 52,000-cell world for every character click.
  const tileCount = MAP_W * MAP_H
  const startIndex = startY * MAP_W + startX
  const goalIndex = goalY * MAP_W + goalX
  const cameFrom = new Int32Array(tileCount)
  cameFrom.fill(-2)
  cameFrom[startIndex] = -1
  const gScore = new Int32Array(tileCount)
  gScore.fill(0x3fffffff)
  gScore[startIndex] = 0
  const closed = new Uint8Array(tileCount)
  const blocked = new Uint8Array(tileCount)
  for (const building of state.buildings) {
    if (building.kind !== 'farm' && building.x >= 0 && building.y >= 0 && building.x < MAP_W && building.y < MAP_H) {
      blocked[building.y * MAP_W + building.x] = 1
    }
  }

  const heuristic = (index: number) => Math.abs(index % MAP_W - goalX) + Math.abs(Math.floor(index / MAP_W) - goalY)
  const heap: Array<{ index: number; priority: number }> = []
  const push = (item: { index: number; priority: number }) => {
    heap.push(item)
    let child = heap.length - 1
    while (child > 0) {
      const parent = (child - 1) >> 1
      if (heap[parent].priority <= item.priority) break
      heap[child] = heap[parent]
      child = parent
    }
    heap[child] = item
  }
  const pop = (): { index: number; priority: number } | undefined => {
    if (!heap.length) return undefined
    const first = heap[0]
    const last = heap.pop()!
    if (heap.length) {
      let parent = 0
      while (true) {
        const left = parent * 2 + 1
        if (left >= heap.length) break
        const right = left + 1
        const child = right < heap.length && heap[right].priority < heap[left].priority ? right : left
        if (heap[child].priority >= last.priority) break
        heap[parent] = heap[child]
        parent = child
      }
      heap[parent] = last
    }
    return first
  }

  const directions = [1, -1, MAP_W, -MAP_W]
  push({ index: startIndex, priority: heuristic(startIndex) })
  let found = false
  while (heap.length) {
    const current = pop()!
    const currentIndex = current.index
    if (closed[currentIndex]) continue
    if (current.priority !== gScore[currentIndex] + heuristic(currentIndex)) continue
    if (currentIndex === goalIndex) { found = true; break }
    closed[currentIndex] = 1
    const x = currentIndex % MAP_W
    const y = Math.floor(currentIndex / MAP_W)
    for (const delta of directions) {
      const nextIndex = currentIndex + delta
      const nextX = nextIndex % MAP_W
      const nextY = Math.floor(nextIndex / MAP_W)
      if (nextX < 0 || nextY < 0 || nextX >= MAP_W || nextY >= MAP_H) continue
      // Prevent a horizontal step from wrapping around at the edge of a row.
      if (Math.abs(nextX - x) + Math.abs(nextY - y) !== 1) continue
      const nextTerrain = terrainAt(nextX, nextY, state.seed)
      if (closed[nextIndex] || blocked[nextIndex] || nextTerrain === 'water') continue
      const tentative = gScore[currentIndex] + (nextTerrain === 'shallowWater' ? 2 : 1)
      if (tentative >= gScore[nextIndex]) continue
      cameFrom[nextIndex] = currentIndex
      gScore[nextIndex] = tentative
      push({ index: nextIndex, priority: tentative + heuristic(nextIndex) })
    }
  }
  if (!found) return []
  const path: Point[] = []
  let cursor = goalIndex
  while (cursor !== startIndex) {
    path.push({ x: cursor % MAP_W, y: Math.floor(cursor / MAP_W) })
    cursor = cameFrom[cursor]
    if (cursor < 0) return []
  }
  return path.reverse()
}

function routeAdjacent(unit: Unit, target: Point, state: GameState): Point[] {
  const candidates = [{ x: target.x + 1, y: target.y }, { x: target.x - 1, y: target.y }, { x: target.x, y: target.y + 1 }, { x: target.x, y: target.y - 1 }]
    .filter((point) => passable(point.x, point.y, state))
  let best: Point[] = []
  for (const candidate of candidates) {
    if (candidate.x === unit.x && candidate.y === unit.y) return []
    const path = findPath(unit, candidate, state)
    if (path.length && (!best.length || path.length < best.length)) best = path
  }
  return best
}

/** Reassigns an unfinished building if an older save lost its builder order. */
function resumeUnassignedBuildingWork(state: GameState): GameState {
  let next = state
  for (const building of next.buildings.filter((item) => item.progress < 100)) {
    if (next.units.some((unit) => unit.order === 'build' && unit.targetId === building.id)) continue
    const candidates = next.units
      .filter((unit) => (unit.id === 'aru' || unit.id === 'ara') && (unit.ageDays ?? 420) >= 48 && unit.order === 'idle' && unit.path.length === 0)
      .sort((a, b) => {
        if (a.id === next.selectedUnit) return -1
        if (b.id === next.selectedUnit) return 1
        return distance(a, building) - distance(b, building)
      })
    const builder = candidates.find((unit) => {
      const path = routeAdjacent(unit, building, next)
      return path.length > 0 || distance(unit, building) <= 1
    })
    if (!builder) continue
    const path = routeAdjacent(builder, building, next)
    next = {
      ...next,
      units: next.units.map((unit) => unit.id === builder.id ? {
        ...unit,
        path,
        targetId: building.id,
        order: 'build' as const,
        progress: 0,
        manualGather: false,
        gatheringStarted: false,
        companionTask: null,
        companionTaskTarget: undefined,
        companionTaskUntilTick: undefined,
        ambientText: undefined,
        ambientUntilTick: undefined,
      } : unit),
    }
  }
  return next
}

function resolveCommandUnit(state: GameState, unitId: UnitId): { state: GameState; unit: Unit } | null {
  const selected = state.units.find((unit) => unit.id === unitId)
  if (!selected) return null
  const unfinishedBuild = selected.order === 'build' && selected.targetId
    ? state.buildings.some((building) => building.id === selected.targetId && building.progress < 100)
    : false
  if (!unfinishedBuild) return { state, unit: selected }

  // A click elsewhere must not silently cancel a construction assignment.
  // Keep the builder at work and give the new command to the other companion.
  const otherCompanion = state.units.find((unit) =>
    (unit.id === 'aru' || unit.id === 'ara') &&
    unit.id !== selected.id &&
    unit.order !== 'build' &&
    (unit.ageDays ?? 420) >= 48
  )
  if (!otherCompanion) return null
  return { state: { ...state, selectedUnit: otherCompanion.id }, unit: otherCompanion }
}

export function orderMove(state: GameState, unitId: UnitId, point: Point): GameState {
  const command = resolveCommandUnit(state, unitId)
  if (!command) return addLog(state, '건설은 계속 진행하고 있어요. 다른 친구가 없어서 이동 명령은 잠시 기다려 주세요.')
  const commandState = command.state
  const movingUnit = command.unit
  if ((movingUnit.ageDays ?? 420) < 48) return addLog(commandState, `${movingUnit.name}은(는) 아직 어려서 혼자 이동할 수 없습니다.`)
  const units = commandState.units.map((unit) => unit.id !== movingUnit.id ? unit : ({ ...unit, path: findPath(movingUnit, point, commandState), targetId: null, order: 'move' as const, progress: 0, manualGather: false, gatheringStarted: false, companionTask: null, companionTaskTarget: undefined }))
  return addLog({ ...commandState, units }, `${movingUnit.name}에게 이동을 지시했습니다.`)
}

/**
 * Quiet path steering used for companion following and automatic approach actions.
 * Unlike orderMove, it does not write an activity log entry for each route update.
 */
export function steerUnit(state: GameState, unitId: UnitId, point: Point): GameState {
  const command = resolveCommandUnit(state, unitId)
  if (!command) return state
  const commandState = command.state
  const movingUnit = command.unit
  if ((movingUnit.ageDays ?? 420) < 48) return state
  const target = { x: Math.max(1, Math.min(MAP_W - 2, Math.round(point.x))), y: Math.max(1, Math.min(MAP_H - 2, Math.round(point.y))) }
  if (movingUnit.x === target.x && movingUnit.y === target.y) return commandState
  if (movingUnit.path[0]?.x === target.x && movingUnit.path[0]?.y === target.y) return commandState
  const path = findPath(movingUnit, target, commandState)
  if (!path.length) return commandState
  return {
    ...commandState,
    units: commandState.units.map((unit) => unit.id !== movingUnit.id ? unit : ({
      ...unit,
      path,
      targetId: null,
      order: 'move' as const,
      progress: 0,
      manualGather: false,
      gatheringStarted: false,
      companionTask: null,
      companionTaskTarget: undefined,
    })),
  }
}

/**
 * Sends both companions to the two nearest walkable sides of today's nature scene.
 * The memory is deliberately not recorded here: it is recorded only after both
 * characters have physically arrived at their own positions.
 */
export function startDailyMomentVisit(state: GameState, point: Point): GameState {
  if (hasExperiencedDailyMoment(state)) return state
  const companions = (['aru', 'ara'] as const)
    .map((id) => state.units.find((unit) => unit.id === id))
    .filter((unit): unit is Unit => Boolean(unit))
  if (companions.length !== 2) return addLog(state, '아루와 아라가 모두 있어야 함께 장면을 보러 갈 수 있어요.')
  if (companions.some((unit) => unit.companionTask === 'daily_moment')) return state

  const center = { x: Math.round(point.x), y: Math.round(point.y) }
  const offsets: Point[] = [
    { x: 0, y: -1 }, { x: 1, y: 0 }, { x: 0, y: 1 }, { x: -1, y: 0 },
    { x: 1, y: -1 }, { x: 1, y: 1 }, { x: -1, y: 1 }, { x: -1, y: -1 },
  ]
  const occupied = new Set(state.units
    .filter((unit) => unit.id !== 'aru' && unit.id !== 'ara')
    .map((unit) => `${Math.round(unit.x)},${Math.round(unit.y)}`))
  const candidates = offsets
    .map((offset) => ({ x: center.x + offset.x, y: center.y + offset.y }))
    .filter((target) => passable(target.x, target.y, state) && !occupied.has(`${target.x},${target.y}`))

  const routes = companions.map((unit) => candidates.flatMap((target) => {
    const alreadyThere = unit.x === target.x && unit.y === target.y
    const path = alreadyThere ? [] : findPath(unit, target, state)
    return alreadyThere || path.length ? [{ target, path }] : []
  }))
  let best: { first: (typeof routes)[number][number]; second: (typeof routes)[number][number]; score: number } | null = null
  for (const first of routes[0]) for (const second of routes[1]) {
    const separation = Math.abs(first.target.x - second.target.x) + Math.abs(first.target.y - second.target.y)
    if (first.target.x === second.target.x && first.target.y === second.target.y) continue
    const score = first.path.length + second.path.length + Math.max(0, separation - 2) * 1.25
    if (!best || score < best.score) best = { first, second, score }
  }
  if (!best) return addLog(state, '오늘의 장면 가까이 갈 수 있는 길을 찾지 못했어요.')

  const targets = { aru: best.first, ara: best.second }
  const units = state.units.map((unit) => {
    if (unit.id !== 'aru' && unit.id !== 'ara') return unit
    const route = targets[unit.id]
    return {
      ...unit,
      path: route.path,
      targetId: null,
      order: (route.path.length ? 'move' : 'idle') as Unit['order'],
      progress: 0,
      manualGather: false,
      gatheringStarted: false,
      companionTask: 'daily_moment' as const,
      companionTaskTarget: route.target,
      companionTaskUntilTick: undefined,
      ambientText: undefined,
      ambientUntilTick: undefined,
    }
  })
  return {
    ...state,
    calmScene: true,
    autoWork: false,
    companionAutonomy: false,
    units,
  }
}


/** Finds a nearby flower-rich or leafy place without sending a companion on a long journey. */
function nearbyCalmNatureSpot(unit: Unit, state: GameState): Point | null {
  let best: { point: Point; score: number } | null = null
  const occupied = new Set([
    ...state.nodes.map((node) => `${node.x},${node.y}`),
    ...state.buildings.map((building) => `${building.x},${building.y}`),
  ])
  for (let y = Math.max(2, Math.floor(unit.y - 8)); y <= Math.min(MAP_H - 3, Math.ceil(unit.y + 8)); y += 1) {
    for (let x = Math.max(2, Math.floor(unit.x - 8)); x <= Math.min(MAP_W - 3, Math.ceil(unit.x + 8)); x += 1) {
      const distanceFromUnit = Math.abs(unit.x - x) + Math.abs(unit.y - y)
      if (distanceFromUnit < 2 || distanceFromUnit > 9 || !passable(x, y, state)) continue
      if (occupied.has(`${x},${y}`)) continue
      const terrain = terrainAt(x, y, state.seed)
      const suitable = unit.id === 'ara'
        ? terrain === 'meadow' || terrain === 'flowerHill'
        : terrain === 'forest' || terrain === 'meadow' || terrain === 'shore'
      if (!suitable) continue
      const scenicBonus = terrain === 'meadow' || terrain === 'flowerHill' ? 2.2 : terrain === 'shore' ? 1.7 : 1
      const score = distanceFromUnit - scenicBonus + random01(state.seed, x, y, unit.id === 'ara' ? 8841 : 8842) * .9
      if (!best || score < best.score) best = { point: { x, y }, score }
    }
  }
  return best?.point ?? null
}

function startCalmCompanionPause(
  state: GameState,
  unitId: 'aru' | 'ara',
  task: 'wildlife_watch' | 'flower_pause',
  target: Point,
  text: string,
): GameState {
  const unit = state.units.find((item) => item.id === unitId)
  if (!unit || unit.order !== 'idle' || unit.path.length || unit.companionTask) return state
  const path = findPath(unit, target, state)
  if (!path.length && distance(unit, target) > 1) return state
  return {
    ...state,
    units: state.units.map((item) => item.id === unitId ? {
      ...item,
      path,
      targetId: null,
      order: path.length ? 'move' as const : 'idle' as const,
      progress: 0,
      companionTask: task,
      companionTaskTarget: { ...target },
      companionNextIdleTick: state.tick + 36,
      ambientText: text,
      ambientUntilTick: state.tick + 12,
    } : item),
  }
}

/**
 * Calm-scene autonomy is deliberately small: it never interrupts a player order,
 * gathers resources, or sends the pair on long trips. It adds a daily exchange and
 * occasional nearby nature pauses while both companions are otherwise idle.
 */
/**
 * Other residents take turns on short, quiet errands: a garden visit, a pause
 * beside the hearth, or a short walk to a nearby natural place. They never work
 * for resources in the child-facing calm scene.
 */
function scheduleCalmResidentBehavior(state: GameState): GameState {
  if (!state.calmScene || state.tick % 12 !== 0) return state
  const residents = state.units.filter((unit) =>
    unit.id !== 'player' &&
    unit.id !== 'aru' &&
    unit.id !== 'ara' &&
    (unit.ageDays ?? 420) >= 48 &&
    unit.order === 'idle' &&
    unit.path.length === 0 &&
    !unit.companionTask &&
    state.tick >= (unit.companionNextIdleTick ?? 12)
  )
  const unit = residents[0]
  if (!unit) return state

  const visitIndex = Math.floor(state.tick / 12 + unit.id.length) % 3
  let target: Point | null = null
  let line = '마을 친구가 숲길을 천천히 걸으며 새소리에 귀를 기울여요.'

  if (visitIndex === 0 && state.gardens.length) {
    const garden = state.gardens
      .filter((item) => Math.abs(item.x - unit.x) + Math.abs(item.y - unit.y) <= 12)
      .sort((a, b) => distance(unit, a) - distance(unit, b))[0]
    if (garden) {
      const path = routeAdjacent(unit, garden, state)
      target = path.length ? path[path.length - 1] : null
      line = '마을 친구가 정원에 들러 새잎과 꽃을 살펴봐요.'
    }
  } else if (visitIndex === 1) {
    const hearth = state.buildings.find((building) => building.kind === 'campfire' && building.progress >= 100)
    if (hearth) {
      const seats = [
        { x: hearth.x - 1, y: hearth.y + 1 }, { x: hearth.x + 1, y: hearth.y + 1 },
        { x: hearth.x - 2, y: hearth.y }, { x: hearth.x + 2, y: hearth.y },
      ].filter((point) => passable(point.x, point.y, state)
        && !state.units.some((other) => other.id !== unit.id && other.x === point.x && other.y === point.y && other.path.length === 0))
      target = seats.sort((a, b) => distance(unit, a) - distance(unit, b))[0] ?? null
      line = '마을 친구가 모닥불 곁에 앉아 이웃과 조용히 이야기를 나눠요.'
    }
  }

  if (!target) {
    target = nearbyCalmNatureSpot(unit, state)
    line = '마을 친구가 강가와 숲 사이를 산책하며 주변 풍경을 바라봐요.'
  }
  if (!target) {
    return {
      ...state,
      units: state.units.map((item) => item.id === unit.id
        ? { ...item, companionNextIdleTick: state.tick + 24 }
        : item),
    }
  }
  const path = findPath(unit, target, state)
  if (!path.length) {
    return {
      ...state,
      units: state.units.map((item) => item.id === unit.id
        ? { ...item, companionNextIdleTick: state.tick + 24 }
        : item),
    }
  }
  return {
    ...state,
    units: state.units.map((item) => item.id === unit.id ? {
      ...item,
      path,
      targetId: null,
      order: 'move' as const,
      progress: 0,
      companionNextIdleTick: state.tick + 72,
      ambientText: line,
      ambientUntilTick: state.tick + 8,
      mood: Math.min(100, (item.mood ?? 70) + 1),
    } : item),
  }
}

function scheduleCalmCompanionBehavior(state: GameState): GameState {
  if (!state.calmScene || state.units.some((unit) => unit.companionTask === 'daily_moment')) return state
  const companions = (['aru', 'ara'] as const)
    .map((id) => state.units.find((unit) => unit.id === id))
    .filter((unit): unit is Unit => Boolean(unit))
  if (companions.length !== 2 || companions.some((unit) => unit.companionTask)) return state
  const ready = companions.filter((unit) =>
    unit.order === 'idle' &&
    unit.path.length === 0 &&
    !unit.companionTask &&
    state.tick >= (unit.companionNextIdleTick ?? 8)
  )
  if (!ready.length) return state

  const chattedToday = state.companionActivities.some((item) => item.day === state.day && item.kind === 'playful_chat')
  if (ready.length === 2 && !chattedToday && distance(ready[0], ready[1]) <= 5) {
    const lines = state.day % 2 === 0
      ? { aru: '아라, 저기 나비가 빙글빙글 날아!', ara: '정말이네. 우리도 한 바퀴 돌아볼까?' }
      : { aru: '우리 잠깐 쉬었다 갈까?', ara: '좋아. 여기 앉아서 바람 소리 듣자.' }
    return {
      ...state,
      units: state.units.map((unit) => unit.id === 'aru' || unit.id === 'ara' ? {
        ...unit,
        path: [],
        targetId: null,
        order: 'idle' as const,
        progress: 0,
        companionTask: 'playful_chat' as const,
        companionTaskTarget: { x: unit.x, y: unit.y },
        companionNextIdleTick: state.tick + 12,
        ambientText: lines[unit.id],
        ambientUntilTick: state.tick + 9,
      } : unit),
    }
  }

  // Let one companion begin an activity at a time so they do not crowd the same spot.
  const unit = ready.find((item) => item.id === 'ara') ?? ready[0]
  const companionId: 'aru' | 'ara' = unit.id === 'ara' ? 'ara' : 'aru'
  if (companionId === 'aru') {
    const deer = state.nodes
      .filter((node) => node.kind === 'deer' && node.amount > 0)
      .filter((node) => {
        const d = Math.abs(unit.x - node.x) + Math.abs(unit.y - node.y)
        return d >= 2 && d <= 10
      })
      .sort((a, b) => distance(unit, a) - distance(unit, b))[0]
    if (deer) {
      const path = routeAdjacent(unit, deer, state)
      if (path.length) return startCalmCompanionPause(state, 'aru', 'wildlife_watch', path[path.length - 1], '사슴이 풀을 뜯고 있네. 조금 떨어져서 조용히 바라보자.')
    }
  } else {
    const garden = state.gardens
      .filter((item) => {
        const d = Math.abs(unit.x - item.x) + Math.abs(unit.y - item.y)
        return d >= 2 && d <= 10
      })
      .sort((a, b) => distance(unit, a) - distance(unit, b))[0]
    if (garden) {
      const path = routeAdjacent(unit, garden, state)
      if (path.length) return startCalmCompanionPause(state, 'ara', 'flower_pause', path[path.length - 1], '이 꽃잎을 좀 더 가까이에서 살펴볼까?')
    }
  }

  const spot = nearbyCalmNatureSpot(unit, state)
  if (spot) {
    const line = unit.id === 'ara'
      ? '들꽃이 바람에 살랑살랑 흔들리고 있어.'
      : '숲에서 작은 새소리가 들려. 잠깐 귀 기울여 보자.'
    const started = startCalmCompanionPause(state, companionId, companionId === 'ara' ? 'flower_pause' : 'wildlife_watch', spot, line)
    if (started !== state) return started
  }

  // Do not re-scan the nearby area on every 360ms movement frame when no spot is suitable.
  return {
    ...state,
    units: state.units.map((item) => ready.some((candidate) => candidate.id === item.id)
      ? { ...item, companionNextIdleTick: state.tick + 12 }
      : item),
  }
}

/** Advances Aru and Ara independently of the slower world-economy clock. */
export function advanceCompanionMovement(state: GameState): GameState {
  if (!state.calmScene) return state
  let moved = false
  const units = state.units.map((unit) => {
    if ((unit.id !== 'aru' && unit.id !== 'ara') || !unit.path.length) return unit
    const [point, ...rest] = unit.path
    moved = true
    return {
      ...unit,
      x: point.x,
      y: point.y,
      path: rest,
      order: (rest.length === 0 && unit.order === 'move' ? 'idle' : unit.order) as Unit['order'],
    }
  })
  const explorer = units.find((unit) => unit.id === state.selectedUnit) ?? units.find((unit) => unit.id === 'aru')
  let next: GameState = moved ? {
    ...state,
    units,
    exploredChunks: explorer ? revealExploration(state.exploredChunks, explorer, 1) : state.exploredChunks,
  } : state
  const visitors = next.units.filter((unit) => unit.id === 'aru' || unit.id === 'ara')
  const bothArrived = visitors.length === 2 && visitors.every((unit) =>
    unit.companionTask === 'daily_moment' &&
    unit.path.length === 0 &&
    Boolean(unit.companionTaskTarget) &&
    unit.x === unit.companionTaskTarget?.x &&
    unit.y === unit.companionTaskTarget?.y
  )
  if (bothArrived && !hasExperiencedDailyMoment(next)) {
    // Keep the task active for a quiet shared pause after the memory is written.
    // The renderer cycles through looking, inspecting and sitting poses during it.
    next = recordDailyMoment(next)
    const finishAt = next.tick + 12
    next = {
      ...next,
      units: next.units.map((unit) => unit.companionTask === 'daily_moment'
        ? { ...unit, companionTaskUntilTick: finishAt, progress: 0, order: 'idle' as const }
        : unit),
    }
    return next
  }
  if (bothArrived && hasExperiencedDailyMoment(next)) {
    const finishAt = Math.max(...visitors.map((unit) => unit.companionTaskUntilTick ?? next.tick))
    if (next.tick >= finishAt) {
      next = {
        ...next,
        units: next.units.map((unit) => unit.companionTask === 'daily_moment'
          ? { ...unit, companionTask: null, companionTaskTarget: undefined, companionTaskUntilTick: undefined, ambientText: undefined, ambientUntilTick: undefined, order: 'idle' as const }
          : unit),
      }
      return next
    }
  }
  const withCompanionRoutine = scheduleCalmCompanionBehavior(next)
  return scheduleCalmResidentBehavior(withCompanionRoutine)
}

export function canCraftStoneAxe(state: GameState): boolean {
  return (state.stoneAxeDurability ?? 0) <= 0 && Object.entries(STONE_AXE_COST).every(([key, value]) => (state.stock[key as keyof Stock] ?? 0) >= (value ?? 0))
}

export function craftStoneAxe(state: GameState): GameState {
  if ((state.stoneAxeDurability ?? 0) > 0) return addLog(state, '아직 사용할 수 있는 돌도끼가 있어요.')
  if (!canCraftStoneAxe(state)) return addLog(state, '돌도끼를 만들려면 나무 2개, 돌 1개, 풀·섬유 1개가 필요해요.')
  const stock = { ...state.stock }
  for (const [key, value] of Object.entries(STONE_AXE_COST)) stock[key as keyof Stock] -= value ?? 0
  return addLog({ ...state, stock, stoneAxeDurability: STONE_AXE_MAX_DURABILITY, stoneAxeCraftCount: (state.stoneAxeCraftCount ?? 0) + 1, toolTutorialCompleted: true }, `돌도끼를 만들었어요! ${STONE_AXE_MAX_DURABILITY}번 정도 나무·풀·돌을 채집할 수 있어요.`)
}

function requiresStoneAxe(kind: ResourceKind): boolean {
  return kind === 'tree' || kind === 'fiber' || kind === 'stone'
}

export function orderGather(state: GameState, unitId: UnitId, nodeId: string): GameState {
  const target = state.nodes.find((item) => item.id === nodeId && item.amount > 0)
  const command = resolveCommandUnit(state, unitId)
  if (!target || !command) return state
  const commandState = command.state
  const unit = command.unit
  if ((unit.ageDays ?? 420) < 48) return addLog(commandState, `${unit.name}은(는) 아직 어려서 작업할 수 없습니다.`)
  const path = routeAdjacent(unit, target, commandState)
  if (!path.length && Math.abs(unit.x - target.x) + Math.abs(unit.y - target.y) > 1) return addLog(commandState, '그곳으로 가는 길을 찾지 못했습니다.')
  const order: Unit['order'] = target.kind === 'deer' ? 'hunt' : 'gather'
  const units = commandState.units.map((item) => item.id === unit.id ? { ...item, path, targetId: nodeId, order, progress: 0, manualGather: order === 'gather' && (item.id === 'aru' || item.id === 'ara'), gatheringStarted: false, companionTask: null, companionTaskTarget: undefined } : item)
  return addLog({ ...commandState, units }, `${unit.name}: ${resourceLabel(target.kind)}을(를) 시작합니다.`)
}

/** Starts one deliberate gathering action after a companion has reached the resource. */
export function startGathering(state: GameState, unitId: UnitId): GameState {
  const unit = state.units.find((item) => item.id === unitId)
  if (!unit || unit.order !== 'gather' || !unit.manualGather || !unit.targetId) return state
  const target = state.nodes.find((item) => item.id === unit.targetId && item.amount > 0)
  if (!target) return state
  if (unit.path.length > 0 || distance(unit, target) > 1) return addLog(state, `${unit.name}이(가) 자원 가까이 다가가고 있어요.`)
  if (requiresStoneAxe(target.kind) && (state.stoneAxeDurability ?? 0) <= 0) {
    return addLog(state, '돌도끼가 필요해요. 새 도구를 만든 뒤 다시 시도해 주세요.')
  }
  if (unit.gatheringStarted) return state
  const units = state.units.map((item) => item.id === unitId ? { ...item, gatheringStarted: true, progress: 0 } : item)
  return { ...state, units }
}

function resourceLabel(kind: ResourceKind): string {
  return ({ tree: '나무 채집', berry: '열매 채집', deer: '사슴 관찰', stone: '돌 채집', fish: '물고기 잡기', clay: '점토 채집', copper: '구리 채집', tin: '주석 채집', iron: '철광석 채집', fiber: '풀·섬유 채집' })[kind]
}

export const BUILDINGS: Array<{ kind: BuildingKind; name: string; description: string; cost: Partial<Stock>; unlock: number }> = [
  { kind: 'hut', name: '움집', description: '공동체의 거처. 인구 수용과 휴식', cost: { wood: 14, fiber: 4 }, unlock: 0 },
  { kind: 'storage', name: '저장 시설', description: '곡물과 자원을 보관', cost: { wood: 12 }, unlock: 0 },
  { kind: 'farm', name: '밭', description: '계절마다 곡물과 식량 생산', cost: { wood: 5, fiber: 2 }, unlock: 0 },
  { kind: 'kiln', name: '토기 가마', description: '토기와 점토 기술 발전', cost: { wood: 9, clay: 3 }, unlock: 0 },
  { kind: 'training_yard', name: '놀이마당', description: '아이와 주민이 함께 쉬고 돌놀이·그네놀이를 즐기는 공간', cost: { wood: 8, stone: 3 }, unlock: 0 },
  { kind: 'palisade', name: '꽃밭 울타리', description: '꽃과 작은 나무를 둘러 주는 낮은 울타리', cost: { wood: 10, fiber: 4 }, unlock: 0 },
  { kind: 'bronze_workshop', name: '청동 공방', description: '구리와 주석으로 생활용품과 전시 유물을 만드는 곳', cost: { wood: 18, stone: 10, copper: 3, tin: 2 }, unlock: 1 },
  { kind: 'trade_post', name: '이웃 만남터', description: '이웃이 찾아와 서로 필요한 물건을 나누고 쉬는 곳', cost: { wood: 16, stone: 8 }, unlock: 1 },
  { kind: 'watchtower', name: '강가 쉼터', description: '강과 숲을 바라보며 쉬는 작은 정자', cost: { wood: 10, stone: 5 }, unlock: 1 },
  { kind: 'dolmen', name: '고인돌 기념물', description: '옛사람들의 삶과 공동체의 기억을 간직하는 큰돌 기념물', cost: { stone: 22, food: 8 }, unlock: 1 },
  { kind: 'iron_furnace', name: '철 도구 공방', description: '농사와 생활에 쓰는 철제 도구를 만드는 곳', cost: { wood: 22, stone: 16, iron: 4 }, unlock: 2 }
]


export function recordBuildingVisit(state: GameState, buildingId: string): GameState {
  const building = state.buildings.find((item) => item.id === buildingId && item.progress >= 100)
  if (!building || (state.visitedBuildings ?? []).includes(buildingId)) return state
  const visitedBuildings = [...(state.visitedBuildings ?? []), buildingId]
  const units = state.units.map((unit) => unit.id === 'aru' || unit.id === 'ara'
    ? { ...unit, mood: Math.min(100, (unit.mood ?? 70) + 4) }
    : unit)
  const eventText: Record<BuildingKind, string> = {
    campfire: '불씨가 타닥타닥 소리를 냅니다. 아루와 아라는 오늘 만난 친구 이야기를 나눕니다.',
    hut: '움집 안은 따뜻하고 포근합니다. 두 친구는 바람을 피하며 잠깐 쉬어 갑니다.',
    storage: '잘 모아 둔 나무와 열매가 가지런히 놓여 있습니다. 아루와 아라는 함께 수확물을 정리합니다.',
    farm: '흙 사이로 작은 싹이 올라옵니다. 두 친구는 다음 계절에 어떤 열매가 열릴지 상상합니다.',
    kiln: '가마 안쪽에 따뜻한 열기가 남아 있습니다. 흙으로 만든 그릇을 조심스럽게 살펴봅니다.',
    bronze_workshop: '반짝이는 청동 도구가 햇살을 받아 빛납니다. 두 친구는 장인의 손길에 감탄합니다.',
    trade_post: '먼 곳에서 온 친구들이 남긴 작은 선물이 보입니다. 다음 만남을 기대해 봅니다.',
    iron_furnace: '불빛 아래 단단한 도구가 만들어집니다. 아루와 아라는 새로운 기술이 신기합니다.',
    palisade: '낮은 울타리 안에 꽃들이 모여 피었습니다. 두 친구는 향기를 맡으며 웃습니다.',
    watchtower: '강과 숲이 한눈에 들어옵니다. 바람 소리를 들으며 잠깐 풍경을 바라봅니다.',
    training_yard: '발자국 옆에 작은 돌멩이가 놓여 있습니다. 아루와 아라는 누가 더 멀리 굴릴지 놀이를 시작합니다.',
    dolmen: '커다란 돌 아래 고요한 그늘이 드리웁니다. 두 친구는 오래전 이곳에 살았던 사람들을 생각합니다.',
  }
  return addLog({ ...state, units, visitedBuildings }, eventText[building.kind])
}

export function setCreativeMode(state: GameState, enabled: boolean): GameState {
  return addLog({ ...state, creativeMode: enabled }, enabled ? '편안한 꾸미기 모드를 켰습니다. 건축 재료를 사용하지 않고 마을을 꾸밀 수 있어요.' : '모으고 만들기 모드로 돌아왔습니다. 자원을 모아 건물을 지어 보세요.')
}

export function canBuild(state: GameState, kind: BuildingKind): boolean {
  const definition = BUILDINGS.find((item) => item.kind === kind)
  if (!definition || (definition.unlock === 1 && state.era === '신석기 정착기') || (definition.unlock === 2 && state.era !== '초기 철기')) return false
  if (kind === 'dolmen' && state.buildings.filter((building) => building.kind === 'dolmen').length >= 3) return false
  if (kind === 'watchtower' && state.buildings.filter((building) => building.kind === 'watchtower').length >= 4) return false
  return Boolean(state.creativeMode) || Object.entries(definition.cost).every(([key, value]) => (state.stock[key as keyof Stock] ?? 0) >= (value ?? 0))
}

/** Recommends a nearby land tile without scanning the full expanded world. */
export function recommendBuildingSite(state: GameState, kind: BuildingKind): Point | null {
  const completedHomes = state.buildings.filter((building) => building.kind === 'hut' && building.progress >= 100)
  const hearth = state.buildings.find((building) => building.kind === 'campfire') ?? completedHomes[0]
  const completedStorage = state.buildings.filter((building) => building.kind === 'storage' && building.progress >= 100)
  const centerX = hearth?.x ?? MAP_HOME_CENTER.x
  const centerY = hearth?.y ?? MAP_HOME_CENTER.y
  // Building suggestions are deliberately local to the village; the child
  // decorate action should not search all fifty thousand map tiles.
  const minX = Math.max(1, Math.floor(centerX - 18))
  const maxX = Math.min(MAP_W - 2, Math.ceil(centerX + 18))
  const minY = Math.max(1, Math.floor(centerY - 18))
  const maxY = Math.min(MAP_H - 2, Math.ceil(centerY + 18))
  const occupied = new Set<string>()
  for (const building of state.buildings) occupied.add(`${building.x},${building.y}`)
  for (const node of state.nodes) if (node.kind !== 'fish') occupied.add(`${node.x},${node.y}`)
  for (const unit of state.units) occupied.add(`${Math.round(unit.x)},${Math.round(unit.y)}`)
  let best: { point: Point; score: number } | null = null
  for (let y = minY; y <= maxY; y += 1) {
    for (let x = minX; x <= maxX; x += 1) {
      if (occupied.has(`${x},${y}`)) continue
      const terrain = terrainAt(x, y, state.seed)
      if (terrain === 'water' || (kind === 'farm' && terrain !== 'grass' && terrain !== 'meadow')) continue
      const point = { x, y }
      let nearestHut = completedHomes.length ? Infinity : 4
      for (const home of completedHomes) nearestHut = Math.min(nearestHut, distance(point, home))
      const hearthDistance = hearth ? distance(point, hearth) : 5
      let nearestStorage = completedStorage.length ? Infinity : 5
      for (const storage of completedStorage) nearestStorage = Math.min(nearestStorage, distance(point, storage))
      let score = 0
      if (kind === 'hut') {
        score += completedHomes.length ? Math.abs(nearestHut - 3) * 2 : Math.abs(hearthDistance - 3)
        score += Math.max(0, 2 - hearthDistance) * 4
      } else if (kind === 'farm') {
        score += Math.abs(hearthDistance - 5) * .9
        score += terrain === 'meadow' ? -.7 : 0
        const nearWater = terrainAt(x + 1, y, state.seed) === 'shore' || terrainAt(x - 1, y, state.seed) === 'shore'
          || terrainAt(x, y + 1, state.seed) === 'shore' || terrainAt(x, y - 1, state.seed) === 'shore'
        score += nearWater ? -1.2 : 1.5
        score += nearestHut < 2 ? 4 : 0
      } else if (kind === 'storage') {
        score += Math.abs(hearthDistance - 2.5)
        if (completedHomes.some((home) => distance(point, home) < 2)) score += 2
      } else if (kind === 'trade_post') {
        score += Math.abs(hearthDistance - 4)
        score += terrain === 'shore' ? -2 : terrain === 'meadow' ? -.5 : 1
      } else {
        score += Math.abs(hearthDistance - 3.5)
        score += Math.abs(nearestStorage - 3) * .35
        score += kind === 'kiln' && terrain === 'shore' ? -1 : 0
      }
      score += ((state.seed + x * 31 + y * 17) % 11) * .015
      if (!best || score < best.score) best = { point, score }
    }
  }
  return best?.point ?? null
}

export function placeBuilding(state: GameState, kind: BuildingKind, point: Point): GameState {
  const definition = BUILDINGS.find((item) => item.kind === kind)
  const builder = state.units.find((unit) => unit.id === state.selectedUnit) ?? state.units[0]
  if (builder && (builder.ageDays ?? 420) < 48) return addLog(state, `${builder.name}은(는) 아직 어려서 건설을 맡을 수 없습니다.`)
  if (!definition || !canBuild(state, kind) || !passable(point.x, point.y, state) || state.nodes.some((n) => n.x === point.x && n.y === point.y && n.kind !== 'fish') || state.buildings.some((b) => b.x === point.x && b.y === point.y) || state.units.some((u) => u.x === point.x && u.y === point.y)) return addLog(state, '그곳에는 건물을 지을 수 없거나 자원이 부족합니다.')
  const stock = { ...state.stock }
  if (!state.creativeMode) Object.entries(definition.cost).forEach(([key, value]) => { stock[key as keyof Stock] -= value ?? 0 })
  const building: Building = { id: `b${Date.now()}${Math.floor(Math.random() * 100)}`, kind, x: point.x, y: point.y, progress: 0 }
  const path = routeAdjacent(builder, point, { ...state, stock, buildings: [...state.buildings, building] })
  // Do not create an unreachable structure: an empty path is valid only when
  // the builder is already standing on one of the building's adjacent tiles.
  if (!path.length && distance(builder, point) > 1) return addLog(state, '건설할 자리까지 갈 수 있는 길이 없어요. 조금 더 가까운 곳을 선택해 주세요.')
  const units = state.units.map((unit) => unit.id === builder.id ? {
    ...unit,
    path,
    targetId: building.id,
    order: 'build' as const,
    progress: 0,
    manualGather: false,
    gatheringStarted: false,
    // A direct construction order always replaces an earlier calm-scene activity.
    companionTask: null,
    companionTaskTarget: undefined,
    companionTaskUntilTick: undefined,
    ambientText: undefined,
    ambientUntilTick: undefined,
  } : unit)
  return addLog({ ...state, stock, units, buildings: [...state.buildings, building] }, `${definition.name} 공사를 시작했습니다. ${builder.name}에게 건설을 맡겼습니다.`)
}

function addLog(state: GameState, text: string): GameState { return { ...state, log: [text, ...state.log].slice(0, 5) } }

function distance(a: Point, b: Point): number { return Math.abs(a.x - b.x) + Math.abs(a.y - b.y) }

function welcomeNewResident(state: GameState): GameState {
  if (state.day < 5 || state.day % 4 !== 1 || state.stock.food < 48 || state.units.length >= populationCapacity(state)) return state
  const completedHut = state.buildings.find((building) => building.kind === 'hut' && building.progress >= 100)
  if (!completedHut) return state
  const names = ['누리', '마루', '보리', '가람', '해온', '다온', '소담', '하람']
  const residentIndex = state.units.filter((unit) => unit.id.startsWith('villager-')).length
  const id = `villager-${residentIndex + 1}`
  const offsets = [{ x: 1, y: 0 }, { x: -1, y: 0 }, { x: 0, y: 1 }, { x: 0, y: -1 }, { x: 2, y: 0 }, { x: 0, y: 2 }]
  const spawn = offsets.map((offset) => ({ x: completedHut.x + offset.x, y: completedHut.y + offset.y }))
    .find((point) => passable(point.x, point.y, state) && !state.units.some((unit) => unit.x === point.x && unit.y === point.y))
  if (!spawn) return state
  const resident: Unit = {
    id, name: names[residentIndex % names.length], color: ['#a9b68e', '#c29a78', '#8eabb1', '#b5a1bc'][residentIndex % 4],
    ...spawn, path: [], targetId: null, order: 'idle', progress: 0, health: 100, autonomous: true,
    role: state.buildings.some((building) => building.kind === 'farm' && building.progress >= 100) ? 'farmer' : 'general', mood: 72, ageDays: 420, lifeStage: 'adult', generation: 1, parents: [],
  }
  return addLog({ ...state, units: [...state.units, resident] }, `${resident.name}이(가) 강 건너 이웃 공동체에서 찾아왔습니다. 이제 주민은 ${state.units.length + 1}명입니다.`)
}

function sendResidentsToBuilding(state: GameState, mode: 'social' | 'sleep'): GameState {
  const residents = state.units.filter((unit) => unit.autonomous && !unit.companionTask)
  if (!residents.length) return state
  const completed = state.buildings.filter((building) => building.progress >= 100)
  const campfire = completed.find((building) => building.kind === 'campfire')
  let next = state
  // Reserve distinct standing tiles around the destination so residents do not stack
  // on the same isometric cell when they gather or go to sleep.
  const reserved = new Set(state.units.map((unit) => `${unit.x},${unit.y}`))
  for (const resident of residents) {
    let destination: Building | undefined
    const residentHousehold = next.households.find((household) => household.memberIds.includes(resident.id) || ((resident.ageDays ?? 0) < 48 && household.childIds.includes(resident.id)))
    if (mode === 'social') {
      // Children stay near their assigned home; adults gather around the communal hearth.
      if ((resident.ageDays ?? 420) < 48) continue
      destination = campfire
    } else {
      const assignedHome = resident.homeBuildingId ?? residentHousehold?.homeBuildingId
      const huts = completed.filter((building) => building.kind === 'hut')
      destination = huts.find((building) => building.id === assignedHome)
        ?? huts.sort((a, b) => distance(resident, a) - distance(resident, b))[0]
        ?? campfire
    }
    if (!destination) continue
    reserved.delete(`${resident.x},${resident.y}`)
    const candidates = [
      { x: destination.x + 1, y: destination.y }, { x: destination.x - 1, y: destination.y },
      { x: destination.x, y: destination.y + 1 }, { x: destination.x, y: destination.y - 1 },
      { x: destination.x + 1, y: destination.y + 1 }, { x: destination.x + 1, y: destination.y - 1 },
      { x: destination.x - 1, y: destination.y + 1 }, { x: destination.x - 1, y: destination.y - 1 },
    ].filter((point) => passable(point.x, point.y, next) && !reserved.has(`${point.x},${point.y}`))
    const routes = candidates.map((point) => ({ point, path: findPath(resident, point, next) }))
      .filter((route) => route.path.length > 0 || (route.point.x === resident.x && route.point.y === resident.y))
      .sort((a, b) => a.path.length - b.path.length)
    const chosen = routes[0]
    if (!chosen) { reserved.add(`${resident.x},${resident.y}`); continue }
    reserved.add(`${chosen.point.x},${chosen.point.y}`)
    next = {
      ...next,
      units: next.units.map((unit) => unit.id === resident.id
        ? { ...unit, path: chosen.path, targetId: destination!.id, order: mode, progress: 0 }
        : unit),
    }
  }
  return next
}

function wakeResidents(state: GameState): GameState {
  return {
    ...state,
    units: state.units.map((unit) => unit.autonomous && (unit.order === 'sleep' || unit.order === 'social')
      ? { ...unit, path: [], targetId: null, order: 'idle' as const, progress: 0 }
      : unit),
  }
}

function assignAutonomousOrders(state: GameState): GameState {
  if (state.calmScene || !state.autoWork || getDayPhase(state.tick) === '저녁' || getDayPhase(state.tick) === '밤') return state
  let next = state
  for (const unit of next.units.filter((item) => item.autonomous && !item.companionTask && item.order === 'idle' && item.role !== 'guard' && (item.ageDays ?? 420) >= 48)) {
    // Builders seek unfinished structures before gathering. Craftsmen prioritize metal and clay resources.
    if (unit.role === 'builder') {
      const unfinished = next.buildings.find((building) => building.progress < 100 && building.kind !== 'campfire')
      if (unfinished) {
        const path = routeAdjacent(unit, unfinished, next)
        if (path.length || distance(unit, unfinished) <= 1) {
          next = { ...next, units: next.units.map((item) => item.id === unit.id ? { ...item, path, targetId: unfinished.id, order: 'build' as const, progress: 0 } : item) }
          continue
        }
      }
    }
    const stock = next.stock
    let preferences: ResourceKind[]
    switch (unit.role) {
      case 'hunter': preferences = stock.food < 75 ? ['fish', 'berry', 'deer'] : ['fish', 'berry', 'deer']; break
      case 'forager': preferences = stock.food < 95 ? ['berry', 'fish', 'deer'] : ['berry', 'tree']; break
      case 'farmer': preferences = stock.food < 100 ? ['berry', 'fish', 'tree'] : ['berry', 'tree']; break
      case 'craftsman': preferences = next.era === '초기 철기' ? ['iron', 'stone', 'copper', 'tin'] : next.era === '청동기' ? ['copper', 'tin', 'stone'] : ['clay', 'stone', 'tree']; break
      case 'builder': preferences = ['tree', 'stone', 'berry']; break
      case 'guard': preferences = stock.food < 80 ? ['berry', 'fish'] : ['tree', 'berry']; break
      default: preferences = stock.food < 65 ? ['berry', 'deer', 'fish'] : stock.wood < 55 ? ['tree', 'stone'] : ['berry', 'tree', 'stone']
    }
    const candidates = next.nodes.filter((item) => item.amount > 0 && preferences.includes(item.kind) && Math.abs(item.x - unit.x) + Math.abs(item.y - unit.y) < 12)
    candidates.sort((a, b) => distance(unit, a) - distance(unit, b))
    if (candidates[0]) next = orderGather(next, unit.id, candidates[0].id)
  }
  return next
}


function addOrImproveBond(state: GameState, a: Unit, b: Unit): GameState {
  const existingIndex = state.relationships.findIndex((bond) => (bond.a === a.id && bond.b === b.id) || (bond.a === b.id && bond.b === a.id))
  const relationships = [...state.relationships]
  if (existingIndex >= 0) {
    const existing = relationships[existingIndex]
    relationships[existingIndex] = { ...existing, affinity: Math.min(100, existing.affinity + (existing.kind === 'family' ? 1 : 4)), lastInteractionDay: state.day }
  } else {
    relationships.push({ id: `bond-${a.id}-${b.id}`, a: a.id, b: b.id, kind: 'friend', affinity: 24, sinceDay: state.day, lastInteractionDay: state.day })
  }
  return { ...state, relationships }
}

function householdFor(state: GameState, unitId: string): Household | undefined {
  const resident = state.units.find((unit) => unit.id === unitId)
  const isStillChild = (resident?.ageDays ?? 0) < 48
  return state.households.find((household) => household.memberIds.includes(unitId) || (isStillChild && household.childIds.includes(unitId)))
}

const HOME_CAPACITY = 6

function householdOccupancy(state: GameState, household: Household): number {
  const livingChildren = household.childIds.filter((id) => (state.units.find((unit) => unit.id === id)?.ageDays ?? 0) < 48)
  return new Set([...household.memberIds, ...livingChildren]).size
}

/** Assigns one physical hut to each family and keeps its members linked to that home. */
function assignHouseholdHomes(state: GameState): GameState {
  const homes = state.buildings.filter((building) => building.kind === 'hut' && building.progress >= 100)
  if (!homes.length || !state.households.length) return state
  const occupied = new Map<string, number>()
  const claimed = new Set<string>()
  for (const household of state.households) {
    if (household.homeBuildingId && homes.some((home) => home.id === household.homeBuildingId)) {
      claimed.add(household.homeBuildingId)
      occupied.set(household.homeBuildingId, householdOccupancy(state, household))
    }
  }
  let householdsChanged = false
  const households = state.households.map((household) => {
    if (household.homeBuildingId && homes.some((home) => home.id === household.homeBuildingId)) return household
    const anchor = household.memberIds.map((id) => state.units.find((unit) => unit.id === id)).find((unit): unit is Unit => Boolean(unit))
    const candidate = homes
      .filter((home) => !claimed.has(home.id) && (occupied.get(home.id) ?? 0) + householdOccupancy(state, household) <= HOME_CAPACITY)
      .sort((a, b) => (anchor ? distance(anchor, a) - distance(anchor, b) : 0))[0]
    if (!candidate) return household
    claimed.add(candidate.id)
    occupied.set(candidate.id, householdOccupancy(state, household))
    householdsChanged = true
    return { ...household, homeBuildingId: candidate.id }
  })
  if (!householdsChanged) return state
  const homeByResident = new Map<string, { householdId: string; homeBuildingId: string }>()
  for (const household of households) {
    if (!household.homeBuildingId) continue
    for (const id of household.memberIds) homeByResident.set(id, { householdId: household.id, homeBuildingId: household.homeBuildingId })
    for (const id of household.childIds) {
      if ((state.units.find((unit) => unit.id === id)?.ageDays ?? 0) < 48) homeByResident.set(id, { householdId: household.id, homeBuildingId: household.homeBuildingId })
    }
  }
  const units = state.units.map((unit) => {
    const home = homeByResident.get(unit.id)
    return home ? { ...unit, householdId: home.householdId, homeBuildingId: home.homeBuildingId } : unit
  })
  const buildings = state.buildings.map((building) => {
    const household = households.find((item) => item.homeBuildingId === building.id)
    return household ? { ...building, householdId: household.id } : building
  })
  return { ...state, households, units, buildings }
}

function formHouseholds(state: GameState): GameState {
  let next = state
  const candidates = [...next.relationships]
    .filter((bond) => bond.kind === 'friend' && bond.affinity >= 76)
    .sort((a, b) => b.affinity - a.affinity)
  for (const bond of candidates) {
    const a = next.units.find((unit) => unit.id === bond.a)
    const b = next.units.find((unit) => unit.id === bond.b)
    if (!a || !b || ['player', 'aru', 'ara'].includes(a.id) || ['player', 'aru', 'ara'].includes(b.id)) continue
    if ((a.ageDays ?? 420) < 48 || (b.ageDays ?? 420) < 48 || householdFor(next, a.id) || householdFor(next, b.id)) continue
    if (next.stock.food < 72) continue
    const completedHomes = next.buildings.filter((building) => building.kind === 'hut' && building.progress >= 100)
    const assignedHomeIds = new Set(next.households.map((item) => item.homeBuildingId).filter((id): id is string => Boolean(id)))
    const freeHome = completedHomes.filter((home) => !assignedHomeIds.has(home.id)).sort((left, right) => distance(a, left) + distance(b, left) - distance(a, right) - distance(b, right))[0]
    if (!freeHome) continue
    const household: Household = { id: `home-${a.id}-${b.id}`, memberIds: [a.id, b.id], childIds: [], createdDay: next.day, nextChildDay: next.day + 12, maxChildren: 2, homeBuildingId: freeHome.id, production: { grain: 0, food: 0, pottery: 0, bronze: 0, ironTools: 0 } }
    next = {
      ...next,
      households: [...next.households, household],
      buildings: next.buildings.map((building) => building.id === freeHome.id ? { ...building, householdId: household.id } : building),
      units: next.units.map((unit) => unit.id === a.id || unit.id === b.id ? { ...unit, householdId: household.id, homeBuildingId: freeHome.id } : unit),
      relationships: next.relationships.map((item) => item.id === bond.id ? { ...item, kind: 'partner', affinity: Math.max(82, item.affinity) } : item),
    }
    next = addLog(next, `${a.name}와 ${b.name}가 한집을 이루기로 했습니다. 둘은 함께 살아갈 준비를 시작합니다.`)
  }
  return next
}

function recordSocialInteractions(state: GameState, gathered: Unit[]): GameState {
  let next = state
  for (let i = 0; i < gathered.length; i += 1) {
    for (let j = i + 1; j < gathered.length; j += 1) {
      next = addOrImproveBond(next, gathered[i], gathered[j])
    }
  }
  return formHouseholds(next)
}

function welcomeHouseholdChildren(state: GameState): GameState {
  let next = state
  const childNames = ['새봄', '은결', '이든', '초롱', '여울', '나래', '별하', '윤슬']
  for (const householdSnapshot of [...next.households]) {
    const household = next.households.find((item) => item.id === householdSnapshot.id)
    if (!household || household.childIds.length >= household.maxChildren || next.day < household.nextChildDay) continue
    if (next.units.length >= populationCapacity(next) || next.stock.food < Math.max(28, next.units.length * 2)) continue
    const home = next.buildings.find((building) => building.id === household.homeBuildingId && building.kind === 'hut' && building.progress >= 100)
      ?? next.buildings.filter((building) => building.kind === 'hut' && building.progress >= 100)
        .sort((a, b) => {
          const parent = next.units.find((unit) => household.memberIds.includes(unit.id))
          return parent ? distance(parent, a) - distance(parent, b) : 0
        })[0]
    if (!home) continue
    const offsets = [{ x: 1, y: 0 }, { x: -1, y: 0 }, { x: 0, y: 1 }, { x: 0, y: -1 }, { x: 2, y: 0 }, { x: 0, y: 2 }]
    const spawn = offsets.map((offset) => ({ x: home.x + offset.x, y: home.y + offset.y }))
      .find((point) => passable(point.x, point.y, next) && !next.units.some((unit) => unit.x === point.x && unit.y === point.y))
    if (!spawn) continue
    const parentUnits = household.memberIds.map((id) => next.units.find((unit) => unit.id === id)).filter((unit): unit is Unit => Boolean(unit))
    const generation = Math.max(1, ...parentUnits.map((unit) => unit.generation ?? 1)) + 1
    const index = next.units.filter((unit) => unit.parents?.length).length
    const child: Unit = {
      id: `child-${household.id}-${household.childIds.length + 1}`, name: childNames[index % childNames.length], color: ['#d8b99c', '#c6b8a2', '#b4c1a2'][index % 3],
      ...spawn, path: [], targetId: null, order: 'idle', progress: 0, health: 100, autonomous: true, role: 'general', mood: 88,
      ageDays: 0, lifeStage: 'child', generation, parents: [...household.memberIds], householdId: household.id, homeBuildingId: household.homeBuildingId ?? home.id,
    }
    next = {
      ...next,
      units: [...next.units, child],
      households: next.households.map((item) => item.id === household.id ? { ...item, childIds: [...item.childIds, child.id], nextChildDay: next.day + 18 } : item),
      relationships: [...next.relationships, ...household.memberIds.map((parentId) => ({ id: `bond-${parentId}-${child.id}`, a: parentId, b: child.id, kind: 'family' as const, affinity: 100, sinceDay: next.day, lastInteractionDay: next.day }))],
    }
    next = addLog(next, `${child.name}이(가) 태어났습니다. ${parentUnits.map((unit) => unit.name).join('와 ')}와 마을 사람들이 아이를 함께 돌봅니다.`)
  }
  return next
}

export function getLifeStage(unit: Unit): LifeStage {
  const ageDays = unit.ageDays ?? 420
  return ageDays >= 48 ? 'adult' : ageDays >= 24 ? 'adolescent' : 'child'
}

export function getLifeStageLabel(unit: Unit): string {
  const stage = getLifeStage(unit)
  return stage === 'child' ? '아이' : stage === 'adolescent' ? '청소년' : '성인'
}

export function getRelationshipLabel(kind: BondKind): string {
  return kind === 'partner' ? '한집을 이룬 사이' : kind === 'family' ? '가족' : '친구'
}

function recordHouseholdProduction(state: GameState, unit: Unit | undefined, key: keyof HouseholdProduction): GameState {
  if (!unit?.householdId) return state
  return {
    ...state,
    households: state.households.map((household) => {
      if (household.id !== unit.householdId) return household
      const production: HouseholdProduction = { grain: 0, food: 0, pottery: 0, bronze: 0, ironTools: 0, ...(household.production ?? {}) }
      production[key] += 1
      return { ...household, production }
    }),
  }
}

function neighborFallbacksForTick(): NeighborSettlement[] {
  return [
    { id: 'riverfolk', name: '갈대섬 강마을', region: '서쪽 하천 유역', specialty: '곡물과 민무늬토기', specialtyType: 'agriculture', affinity: 66, relation: 'friendly', incidentCount: 0, lastIncidentDay: -99, lastTradeDay: -99, lastCaravanDay: -99, lastDiplomacyDay: -99, tradeCount: 0 },
    { id: 'mountainfolk', name: '솔재 산마을', region: '북동쪽 산자락', specialty: '돌·광물·천연 섬유', specialtyType: 'mining', affinity: 62, relation: 'friendly', incidentCount: 0, lastIncidentDay: -99, lastTradeDay: -99, lastCaravanDay: -99, lastDiplomacyDay: -99, tradeCount: 0 },
    { id: 'coastfolk', name: '바람곶 해안취락', region: '남서쪽 바닷가', specialty: '어로와 해안 교류', specialtyType: 'fishing', affinity: 68, relation: 'friendly', incidentCount: 0, lastIncidentDay: -99, lastTradeDay: -99, lastCaravanDay: -99, lastDiplomacyDay: -99, tradeCount: 0 },
  ]
}

function updateCaravanTimeline(state: GameState): GameState {
  const events: string[] = []
  const caravans = (state.caravans ?? []).map((caravan) => {
    if (caravan.status === 'approaching' && state.tick >= caravan.arrivalTick) {
      const neighbor = state.neighbors.find((item) => item.id === caravan.settlementId)
      events.push(`${neighbor?.name ?? '이웃 취락'}의 이웃 방문단 ${caravan.visitorCount}명이 도착했습니다. 나눔 메뉴에서 반갑게 맞이해 주세요.`)
      return { ...caravan, status: 'arrived' as const, returnTick: state.tick + TICKS_PER_DAY * 4 }
    }
    if (caravan.status === 'arrived' && state.tick >= caravan.returnTick) {
      events.push(`${state.neighbors.find((item) => item.id === caravan.settlementId)?.name ?? '이웃 취락'}의 방문단이 귀환을 시작했습니다.`)
      return { ...caravan, status: 'departing' as const, departTick: state.tick, returnTick: state.tick + 12 }
    }
    if (caravan.status === 'departing' && state.tick >= caravan.returnTick) {
      events.push(`${state.neighbors.find((item) => item.id === caravan.settlementId)?.name ?? '이웃 취락'}의 이웃 방문단이 마을을 떠났습니다.`)
      return { ...caravan, status: 'returned' as const }
    }
    return caravan
  }).filter((caravan) => caravan.status !== 'returned' || state.tick - caravan.returnTick < TICKS_PER_DAY * 3)
  let next = { ...state, caravans }
  for (const event of events) next = addLog(next, event)
  return next
}

function regrowNaturalResources(state: GameState): GameState {
  const nodes = state.nodes.map((item) => {
    if (item.amount >= item.max) return item
    const interval = item.kind === 'fiber' ? 2 : item.kind === 'tree' ? 6 : item.kind === 'stone' ? 12 : item.kind === 'clay' ? 10 : 2
    if (state.day % interval !== 0) return item
    // A completely harvested patch returns as a fresh resource node on its
    // habitat's regrowth cycle. Grass returns first, trees later, stone last.
    if (item.amount <= 0 && ['fiber', 'tree', 'stone'].includes(item.kind)) return { ...item, amount: item.max }
    const recover = (item.kind === 'berry' || item.kind === 'fish') ? 1 : item.kind === 'fiber' ? 2 : item.kind === 'tree' ? 1 : item.kind === 'stone' ? 1 : item.kind === 'clay' ? 1 : 0
    return recover > 0 ? { ...item, amount: Math.min(item.max, item.amount + recover) } : item
  })
  return { ...state, nodes }
}

function addCompanionActivity(state: GameState, characterId: string, kind: CompanionActivity['kind'], title: string, detail: string): CompanionActivity[] {
  const characterName = characterId === 'aru' ? '아루' : characterId === 'ara' ? '아라' : '아루와 아라'
  const entry: CompanionActivity = { id: `companion-${state.day}-${state.tick}-${characterId}-${kind}`, day: state.day, tick: state.tick, characterId, characterName, kind, title, detail }
  return [...(state.companionActivities ?? []), entry].slice(-30)
}

function processCompanionTasks(source: GameState): GameState {
  let next = source
  for (const original of [...next.units]) {
    // A construction order has priority over any stale ambient task in an old save.
    if (!original.companionTask || original.path.length > 0 || original.order === 'build') continue
    const unit = next.units.find((item) => item.id === original.id)
    if (!unit) continue
    const progress = (unit.progress ?? 0) + 1
    if (unit.companionTask === 'wildlife_watch' || unit.companionTask === 'flower_pause' || unit.companionTask === 'playful_chat') {
      if (progress < 5) {
        next.units = next.units.map((item) => item.id === unit.id ? { ...item, progress } : item)
        continue
      }
      const task = unit.companionTask
      const title = task === 'wildlife_watch' ? '동물과 새소리 살펴보기' : task === 'flower_pause' ? '들꽃과 잎사귀 살펴보기' : '서로 장난스럽게 인사하기'
      const detail = task === 'wildlife_watch'
        ? `${unit.name}이(가) 조금 떨어진 곳에서 주변 동물과 숲의 소리를 살펴보았습니다.`
        : task === 'flower_pause'
          ? `${unit.name}이(가) 들꽃과 새잎을 가까이에서 천천히 살펴보았습니다.`
          : `${unit.name}이(가) ${unit.id === 'aru' ? '아라' : '아루'}와 잠깐 이야기를 나누며 웃었습니다.`
      next.units = next.units.map((item) => item.id === unit.id ? {
        ...item,
        progress: 0,
        order: 'idle' as const,
        targetId: null,
        companionTask: null,
        companionTaskTarget: undefined,
        ambientUntilTick: next.tick + 4,
        mood: Math.min(100, (item.mood ?? 70) + 1),
      } : item)
      next.companionActivities = addCompanionActivity(next, unit.id, task, title, detail)
      continue
    }
    if (unit.companionTask === 'garden_care') {
      if (progress < 4) {
        next.units = next.units.map((item) => item.id === unit.id ? { ...item, progress } : item)
        continue
      }
      const target = next.gardens.find((garden) => garden.x === unit.companionTaskTarget?.x && garden.y === unit.companionTaskTarget?.y)
      const garden = target ?? next.gardens.slice().sort((a, b) => distance(unit, a) - distance(unit, b))[0]
      if (garden) {
        next.gardens = next.gardens.map((item) => item.id === garden.id ? { ...item, growth: Math.min(100, item.growth + 18), care: Math.min(100, (item.care ?? 45) + 28), lastTendedDay: next.day } : item)
        next.units = next.units.map((item) => item.id === unit.id ? { ...item, progress: 0, order: 'idle' as const, targetId: null, companionTask: null, companionTaskTarget: undefined, mood: Math.min(100, (item.mood ?? 70) + 2) } : item)
        next.companionActivities = addCompanionActivity(next, unit.id, 'garden_care', '정원 돌보기', `${unit.name}이(가) ${garden.kind === 'berry' ? '열매 덤불' : garden.kind === 'herb' ? '향기 풀밭' : garden.kind === 'waterlily' ? '물가 꽃자리' : '들꽃 정원'}에 물을 주고 주변을 정돈했습니다.`)
        next = addLog(next, `${unit.name}이(가) 정원을 돌보았습니다. 꽃과 풀이 조금 더 싱싱해졌습니다.`)
      }
      continue
    }
    if (unit.companionTask === 'nature_walk') {
      if (progress < 3) {
        next.units = next.units.map((item) => item.id === unit.id ? { ...item, progress } : item)
        continue
      }
      const discovery = NATURE_GUIDE.find((entry) => !next.natureDiscoveries.some((item) => item.species === entry.species) && canObserveNature(next, entry.species))
      if (discovery) next = observeNature(next, discovery.species)
      next.units = next.units.map((item) => item.id === unit.id ? { ...item, progress: 0, order: 'idle' as const, targetId: null, companionTask: null, companionTaskTarget: undefined, mood: Math.min(100, (item.mood ?? 70) + 3) } : item)
      const detail = discovery ? `${unit.name}이(가) 산책 중 ${discovery.label}을(를) 발견해 도감에 기록했습니다.` : `${unit.name}이(가) 강가와 숲길을 천천히 걸으며 새소리와 물소리를 들었습니다.`
      next.companionActivities = addCompanionActivity(next, unit.id, 'nature_walk', '숲길 산책', detail)
      next = addLog(next, detail)
      continue
    }
    if (unit.companionTask === 'festival_prep') {
      if (progress < 4) {
        next.units = next.units.map((item) => item.id === unit.id ? { ...item, progress } : item)
        continue
      }
      next.culture = { ...next.culture, festivalPrep: Math.min(100, (next.culture.festivalPrep ?? 0) + 50) }
      next.units = next.units.map((item) => item.id === unit.id ? { ...item, progress: 0, order: 'idle' as const, targetId: null, companionTask: null, companionTaskTarget: undefined, mood: Math.min(100, (item.mood ?? 70) + 2) } : item)
      next.companionActivities = addCompanionActivity(next, unit.id, 'festival_prep', '축제 준비', `${unit.name}이(가) 모닥불 주변을 정리하고 꽃과 자리를 준비했습니다.`)
      next = addLog(next, `${unit.name}이(가) 축제를 위해 모닥불 주변을 정돈했습니다.`)
      continue
    }
    if (unit.companionTask === 'hearth_chat') {
      if (progress < 5) {
        next.units = next.units.map((item) => item.id === unit.id ? { ...item, progress } : item)
        continue
      }
      const lines = unit.id === 'aru'
        ? ['오늘 강물이 참 잔잔했어.', '숲에서 작은 새 노랫소리를 들었어.', '내일은 함께 새 길을 걸어 볼까?']
        : ['꽃향기가 모닥불까지 날아오는 것 같아.', '오늘 마을이 참 포근해 보여.', '내일은 정원에 물을 조금 더 주자.']
      const line = lines[(next.day + Math.floor(next.tick / 5)) % lines.length]
      next.units = next.units.map((item) => item.id === unit.id ? { ...item, progress: 0, order: 'idle' as const, targetId: null, companionTask: null, companionTaskTarget: undefined, ambientText: line, ambientUntilTick: next.tick + 12, mood: Math.min(100, (item.mood ?? 70) + 2) } : item)
      const alreadyRecorded = next.companionActivities.some((item) => item.day === next.day && item.kind === 'hearth_chat')
      if (!alreadyRecorded) {
        next.companionActivities = addCompanionActivity(next, 'both', 'hearth_chat', '모닥불 곁의 이야기', `아루와 아라가 하루를 마무리하며 강물과 숲, 내일 할 일을 이야기했습니다.`)
        next.relationships = next.relationships.map((bond) => bond.a === 'aru' && bond.b === 'ara' ? { ...bond, affinity: Math.min(100, bond.affinity + 1), lastInteractionDay: next.day } : bond)
        next = addLog(next, '저녁이 되자 아루와 아라가 모닥불 곁에서 오늘의 작은 발견을 나누었습니다.')
      }
    }
  }
  return next
}

function scenicWalkTarget(unit: Unit, state: GameState, reserved: Set<string>): Point | null {
  let best: { point: Point; score: number } | null = null
  for (let y = 1; y < MAP_H - 1; y += 1) for (let x = 1; x < MAP_W - 1; x += 1) {
    if (!passable(x, y, state) || reserved.has(`${x},${y}`)) continue
    if (state.buildings.some((building) => building.x === x && building.y === y)) continue
    const terrain = terrainAt(x, y, state.seed)
    const scenic = terrain === 'shore' ? 5 : terrain === 'meadow' ? 3 : terrain === 'forest' ? 1 : 0
    const score = Math.abs(unit.x - x) + Math.abs(unit.y - y) - scenic
    if (!best || score < best.score) best = { point: { x, y }, score }
  }
  return best?.point ?? null
}

function companionIsFree(state: GameState, unitId: 'aru' | 'ara'): boolean {
  const unit = state.units.find((item) => item.id === unitId)
  return Boolean(unit && unit.autonomous && unit.order === 'idle' && unit.path.length === 0 && !unit.companionTask)
}

function assignAutonomousTask(state: GameState, unitId: 'aru' | 'ara', task: CompanionTask, target: Point, text: string): GameState {
  const unit = state.units.find((item) => item.id === unitId)
  if (!unit) return state
  const path = findPath(unit, target, state)
  if (!path.length && distance(unit, target) > 1) return state
  const units = state.units.map((item) => item.id === unitId ? {
    ...item,
    path,
    targetId: null,
    order: path.length ? 'move' as const : 'idle' as const,
    progress: 0,
    companionTask: task,
    companionTaskTarget: { ...target },
    ambientText: text,
    ambientUntilTick: state.tick + 18,
  } : item)
  return { ...state, units }
}

/**
 * Called once each in-game morning. It only assigns an activity to Aru/Ara when
 * they are truly idle, so player orders always win. It performs no AI request.
 */
function scheduleCompanionMorning(state: GameState): GameState {
  if (state.companionAutonomy === false) return state
  let next = state
  const recentKinds = (id: string) => next.companionActivities.filter((item) => item.characterId === id).slice(-2).map((item) => item.kind)
  for (const id of ['ara', 'aru'] as const) {
    if (!companionIsFree(next, id)) continue
    const unit = next.units.find((item) => item.id === id)!
    const recent = recentKinds(id)
    const underCare = next.gardens.filter((garden) => (garden.care ?? 45) < 82).sort((a, b) => (a.care ?? 45) - (b.care ?? 45) || distance(unit, a) - distance(unit, b))[0]
    const preferGarden = id === 'ara' && underCare && !recent.slice(-1).includes('garden_care')
    if (preferGarden && underCare) {
      const path = routeAdjacent(unit, underCare, next)
      if (path.length || distance(unit, underCare) <= 1) {
        next = { ...next, units: next.units.map((item) => item.id === id ? { ...item, path, order: path.length ? 'move' as const : 'idle' as const, progress: 0, targetId: null, companionTask: 'garden_care' as const, companionTaskTarget: { x: underCare.x, y: underCare.y }, ambientText: id === 'ara' ? '꽃이 목마르지 않게 살펴볼게.' : '정원에 새싹이 돋았네!', ambientUntilTick: next.tick + 18 } : item) }
        continue
      }
    }
    // Aru often pauses near wildlife; Ara takes a quiet nature walk when the garden is tended.
    const deer = next.nodes.filter((node) => node.kind === 'deer' && node.amount > 0).sort((a, b) => distance(unit, a) - distance(unit, b))[0]
    const deerNotYetRecorded = !next.natureDiscoveries.some((item) => item.species === 'deer')
    const useDeer = id === 'aru' && Boolean(deer) && deerNotYetRecorded && next.day % 2 === 0
    if (useDeer && deer) {
      const route = routeAdjacent(unit, deer, next)
      const target = route.length ? route[route.length - 1] : { x: unit.x, y: unit.y }
      next = assignAutonomousTask(next, id, 'nature_walk', target, '저기 사슴이 조용히 풀을 뜯고 있어. 조금 떨어져서 바라보자.')
      continue
    }
    const target = scenicWalkTarget(unit, next, new Set())
    if (!target) continue
    const activityText = id === 'ara' ? '강가에 어떤 꽃이 피었는지 보러 가자.' : '숲길에 새 발자국이 있는지 살펴볼까?'
    next = assignAutonomousTask(next, id, 'nature_walk', target, activityText)
  }
  return next
}

/** The pair meet near the hearth at dusk for a short, non-repetitive chat. */
function scheduleCompanionEveningChat(state: GameState): GameState {
  if (state.companionAutonomy === false) return state
  if (!companionIsFree(state, 'aru') || !companionIsFree(state, 'ara')) return state
  if (state.companionActivities.some((item) => item.day === state.day && item.kind === 'hearth_chat')) return state
  const hearth = state.buildings.find((building) => building.kind === 'campfire' && building.progress >= 100)
  if (!hearth) return state
  let next = state
  const offsets = [{ x: hearth.x - 1, y: hearth.y + 1 }, { x: hearth.x + 1, y: hearth.y + 1 }]
  for (const [index, id] of (['aru', 'ara'] as const).entries()) {
    const unit = next.units.find((item) => item.id === id)!
    const target = offsets[index]
    const path = findPath(unit, target, next)
    if (!path.length && distance(unit, target) > 1) return state
    next = { ...next, units: next.units.map((item) => item.id === id ? { ...item, path, order: path.length ? 'move' as const : 'idle' as const, targetId: null, progress: 0, companionTask: 'hearth_chat' as const, companionTaskTarget: target, ambientText: id === 'aru' ? '오늘 하루도 참 평화로웠어.' : '내일은 어떤 꽃이 필까?', ambientUntilTick: next.tick + 24 } : item) }
  }
  return next
}

export function canCompanionCareGarden(state: GameState, unitId: 'aru' | 'ara'): boolean {
  const unit = state.units.find((item) => item.id === unitId)
  return Boolean(unit && !unit.companionTask && state.gardens.length > 0)
}

export function assignCompanionGardenCare(state: GameState, unitId: 'aru' | 'ara'): GameState {
  const unit = state.units.find((item) => item.id === unitId)
  if (!unit || !canCompanionCareGarden(state, unitId)) return addLog(state, '먼저 정원을 만들거나 동료의 다른 활동이 끝나기를 기다려 주세요.')
  const garden = state.gardens.slice().sort((a, b) => (a.care ?? 45) - (b.care ?? 45) || distance(unit, a) - distance(unit, b))[0]
  const path = routeAdjacent(unit, garden, state)
  if (!path.length && distance(unit, garden) > 1) return addLog(state, '정원까지 가는 길을 찾지 못했습니다.')
  const units = state.units.map((item) => item.id === unitId ? { ...item, path, order: path.length ? 'move' as const : 'idle' as const, targetId: null, progress: 0, companionTask: 'garden_care' as const, companionTaskTarget: { x: garden.x, y: garden.y } } : item)
  return addLog({ ...state, units }, `${unit.name}이(가) ${garden.kind === 'berry' ? '열매 덤불' : garden.kind === 'herb' ? '향기 풀밭' : garden.kind === 'waterlily' ? '물가 꽃자리' : '들꽃 정원'}을 돌보러 갑니다.`)
}

export function canStartCompanionNatureWalk(state: GameState): boolean {
  return ['aru', 'ara'].every((id) => {
    const unit = state.units.find((item) => item.id === id)
    return Boolean(unit && !unit.companionTask)
  })
}

export function startCompanionNatureWalk(state: GameState): GameState {
  if (!canStartCompanionNatureWalk(state)) return addLog(state, '아루와 아라가 다른 일을 마치면 함께 산책할 수 있어요.')
  let next = state
  const reserved = new Set<string>()
  for (const id of ['aru', 'ara'] as const) {
    const unit = next.units.find((item) => item.id === id)!
    const target = scenicWalkTarget(unit, next, reserved)
    if (!target) continue
    reserved.add(`${target.x},${target.y}`)
    const path = findPath(unit, target, next)
    next.units = next.units.map((item) => item.id === id ? { ...item, path, targetId: null, order: path.length ? 'move' as const : 'idle' as const, progress: 0, companionTask: 'nature_walk' as const, companionTaskTarget: target } : item)
  }
  next.culture = { ...next.culture, lastNatureWalkDay: next.day }
  return addLog(next, '아루와 아라가 함께 강가와 숲길을 산책하러 나섰습니다.')
}

/** A no-cost, no-deadline rest activity that brings both companions beside the hearth. */
export function canStartCompanionHearthRest(state: GameState): boolean {
  return ['aru', 'ara'].every((id) => {
    const unit = state.units.find((item) => item.id === id)
    // Rest never interrupts a walk, garden task, or direct player command.
    return Boolean(unit && unit.order === 'idle' && unit.path.length === 0 && !unit.companionTask)
  })
}

export function startCompanionHearthRest(state: GameState): GameState {
  if (!canStartCompanionHearthRest(state)) return addLog(state, '아루와 아라가 하던 일을 마치면 모닥불 곁에서 함께 쉴 수 있어요.')
  const hearth = state.buildings.find((building) => building.kind === 'campfire' && building.progress >= 100) ?? { x: MAP_HOME_OFFSET_X + 8, y: MAP_HOME_OFFSET_Y + 11 }
  let next = state
  const reserved = new Set<string>()
  const restTiles = [
    { x: hearth.x - 1, y: hearth.y + 1 }, { x: hearth.x + 1, y: hearth.y + 1 },
    { x: hearth.x - 2, y: hearth.y }, { x: hearth.x + 2, y: hearth.y },
  ]
  for (const id of ['aru', 'ara'] as const) {
    const unit = next.units.find((item) => item.id === id)
    if (!unit) continue
    const target = restTiles
      .filter((point) => passable(point.x, point.y, next) && !reserved.has(`${point.x},${point.y}`)
        && !next.units.some((other) => other.id !== id && other.x === point.x && other.y === point.y && other.path.length === 0))
      .sort((a, b) => distance(unit, a) - distance(unit, b))[0]
    if (!target) continue
    reserved.add(`${target.x},${target.y}`)
    const path = findPath(unit, target, next)
    if (!path.length && distance(unit, target) > 0) continue
    next = {
      ...next,
      units: next.units.map((item) => item.id === id ? {
        ...item, path, order: path.length ? 'move' as const : 'idle' as const, targetId: null, progress: 0,
        companionTask: 'hearth_chat' as const, companionTaskTarget: target,
        ambientText: id === 'aru' ? '여기 앉아서 강물 소리를 들어 보자.' : '불빛이 참 따뜻하다.' ,
        ambientUntilTick: next.tick + 24,
      } : item),
    }
  }
  return addLog(next, '아루와 아라가 모닥불 곁에 자리를 잡고 잠시 쉬어요.')
}

export function canPrepareFestival(state: GameState): boolean {
  return (state.culture.festivalPrep ?? 0) < 100 && ['aru', 'ara'].every((id) => {
    const unit = state.units.find((item) => item.id === id)
    return Boolean(unit && !unit.companionTask)
  })
}

export function prepareFestival(state: GameState): GameState {
  if (!canPrepareFestival(state)) return addLog(state, '아루와 아라가 다른 일을 마치거나 축제 준비가 끝나면 다시 부탁해 주세요.')
  const hearth = state.buildings.find((building) => building.kind === 'campfire' && building.progress >= 100) ?? { x: MAP_HOME_OFFSET_X + 7, y: MAP_HOME_OFFSET_Y + 12 }
  let next = state
  const offsets = [{ x: 1, y: 1 }, { x: -1, y: 1 }]
  for (const [index, id] of (['aru', 'ara'] as const).entries()) {
    const unit = next.units.find((item) => item.id === id)
    if (!unit || unit.companionTask) continue
    const target = { x: hearth.x + offsets[index].x, y: hearth.y + offsets[index].y }
    const path = findPath(unit, target, next)
    next.units = next.units.map((item) => item.id === id ? { ...item, path, targetId: null, order: path.length ? 'move' as const : 'idle' as const, progress: 0, companionTask: 'festival_prep' as const, companionTaskTarget: target } : item)
  }
  return addLog(next, '아루와 아라가 모닥불 주변을 정리하고 축제 장식을 준비하기 시작했습니다.')
}

export function getCompanionGameContext(character: 'male' | 'female'): string {
  if (typeof window === 'undefined') return ''
  try {
    const raw = window.localStorage.getItem(SAVE_KEY)
    if (!raw) return ''
    const state = JSON.parse(raw) as Partial<GameState>
    if (!state || typeof state.day !== 'number') return ''
    const id = character === 'male' ? 'aru' : 'ara'
    const name = character === 'male' ? '아루' : '아라'
    const activities = (Array.isArray(state.companionActivities) ? state.companionActivities : [])
      .filter((item) => item.characterId === id || item.characterId === 'both')
      .slice(-4)
    const gardens = Array.isArray(state.gardens) ? state.gardens.length : 0
    const guide = new Map(NATURE_GUIDE.map((entry) => [entry.species, entry.label]))
    const discoveries = Array.isArray(state.natureDiscoveries)
      ? state.natureDiscoveries.slice(-4).map((item) => `${guide.get(item.species) ?? '자연 친구'}(제${item.discoveredDay}일)`).join(' / ')
      : ''
    const latestFestival = Array.isArray(state.festivals) ? state.festivals[state.festivals.length - 1] : undefined
    const currentUnit = Array.isArray(state.units) ? state.units.find((unit) => unit.id === id) : undefined
    const taskLabels: Record<CompanionTask, string> = { garden_care: '정원 돌보기', nature_walk: '숲길 산책', festival_prep: '축제 준비', hearth_chat: '모닥불에서 서로 이야기 나누기', daily_moment: '오늘의 자연 장면 함께 보기', wildlife_watch: '주변 동물과 새소리 살펴보기', flower_pause: '들꽃과 잎사귀 살펴보기', playful_chat: '서로 장난스럽게 인사하기' }
    const lines = [`현재 마을: 제${state.day}일 ${state.season ?? ''}, ${state.era ?? ''}. 정원 ${gardens}곳.`]
    if (currentUnit?.companionTask) lines.push(`${name}의 현재 활동: ${taskLabels[currentUnit.companionTask]}.`)
    if (discoveries) lines.push(`최근 자연 도감 발견: ${discoveries}`)
    if (latestFestival) lines.push(`최근 축제: ${latestFestival.title} (제${latestFestival.day}일)`)
    if (activities.length) lines.push(`최근 ${name}의 경험: ${activities.map((item) => `${item.title} — ${item.detail}`).join(' / ')}`)
    return lines.join('\n').slice(0, 850)
  } catch { return '' }
}

export function tickGame(state: GameState, speed = 1): GameState {
  // Resource nodes are immutable during almost every simulation tick. Keep the
  // large array shared until a harvest actually changes one node.
  let nodesCloned = false
  let next: GameState = { ...state, seasonStartDay: state.seasonStartDay ?? state.day, tick: state.tick, relationships: (state.relationships ?? []).map((bond) => ({ ...bond })), households: (state.households ?? []).map((household) => ({ ...household, memberIds: [...household.memberIds], childIds: [...household.childIds], production: { grain: 0, food: 0, pottery: 0, bronze: 0, ironTools: 0, ...(household.production ?? {}) } })), neighbors: (state.neighbors ?? neighborFallbacksForTick()).map((neighbor) => ({ ...neighbor })), caravans: (state.caravans ?? []).map((caravan) => ({ ...caravan })), jointProjects: (state.jointProjects ?? []).map((project) => ({ ...project })), military: { ...(state.military ?? emptyMilitary()), threat: state.military?.threat ? { ...state.military.threat } : null, battleHistory: [...(state.military?.battleHistory ?? [])] }, culture: { ...(state.culture ?? emptyCulture()), milestones: [...(state.culture?.milestones ?? [])] }, gardens: (state.gardens ?? []).map((garden) => ({ ...garden })), natureDiscoveries: [...(state.natureDiscoveries ?? [])], natureAffinity: { ...(state.natureAffinity ?? {}) }, natureBonds: [...(state.natureBonds ?? [])], festivals: [...(state.festivals ?? [])], companionActivities: [...(state.companionActivities ?? [])], peninsula: { ...(state.peninsula ?? initialPeninsula()), regions: (state.peninsula?.regions ?? initialRegionForTick().regions).map((region) => ({ ...region })), expeditions: (state.peninsula?.expeditions ?? []).map((expedition) => ({ ...expedition })) }, units: state.units.map((unit) => ({ ...unit, path: [...unit.path] })), nodes: state.nodes, buildings: state.buildings.map((item) => ({ ...item })), stock: { ...state.stock } }
  const steps = Math.max(1, speed)
  for (let s = 0; s < steps; s += 1) {
    next.tick += 1
    next = resumeUnassignedBuildingWork(next)
    next = updateCaravanTimeline(next)
    next = updatePeninsulaNetwork(next)
    next = advanceJointProjects(next)
    next = processMilitaryEvents(next)
    next.units = next.units.map((unit) => {
      if (next.calmScene && unit.id === 'player') return { ...unit, path: [], targetId: null, order: 'idle' as const, progress: 0, companionTask: undefined, companionTaskTarget: undefined }
      if (next.calmScene && unit.id !== 'aru' && unit.id !== 'ara' && unit.id !== 'player' && unit.companionTask) return { ...unit, path: [], targetId: null, order: 'idle' as const, progress: 0, companionTask: undefined, companionTaskTarget: undefined, companionTaskUntilTick: undefined }
      if (next.calmScene && unit.order !== 'build' && unit.companionTask && !['hearth_chat', 'daily_moment', 'wildlife_watch', 'flower_pause', 'playful_chat'].includes(unit.companionTask)) return { ...unit, path: [], targetId: null, order: 'idle' as const, progress: 0, companionTask: undefined, companionTaskTarget: undefined, companionTaskUntilTick: undefined }
      // Companion movement is advanced on its own short clock in the canvas view.
      if (next.calmScene && (unit.id === 'aru' || unit.id === 'ara')) return unit
      if (unit.path.length) {
        const [point, ...rest] = unit.path
        return { ...unit, x: point.x, y: point.y, path: rest, order: (rest.length === 0 && unit.order === 'move' ? 'idle' : unit.order) as Unit['order'] }
      }
      return unit
    })
    // Aru and Ara keep independent destinations; selecting one never drags the other along.
    next = processCompanionTasks(next)
    for (const unit of next.units) {
      if (!unit.targetId || !['gather', 'hunt', 'build'].includes(unit.order)) continue
      // Aru and Ara pause beside a resource until the player starts the action.
      if (unit.order === 'gather' && unit.manualGather && !unit.gatheringStarted) continue
      if (unit.order === 'build') {
        const building = next.buildings.find((item) => item.id === unit.targetId)
        // Recover older saves or interrupted route updates where the assigned
        // builder has an unfinished structure but no remaining path.
        if (building && building.progress < 100 && distance(unit, building) > 1 && unit.path.length === 0) {
          const recoveryPath = routeAdjacent(unit, building, next)
          if (recoveryPath.length) unit.path = recoveryPath
          continue
        }
        if (building && building.progress < 100 && distance(unit, building) <= 1) {
          unit.progress += 1
          const workInterval = unit.role === 'builder' ? 1 : 2
          if (unit.progress >= workInterval) {
            unit.progress = 0
            // Even a small hut takes patient work: companions need time to carry
            // materials and assemble it instead of completing it in one moment.
            building.progress = Math.min(100, building.progress + (unit.role === 'builder' ? 8 : 6))
          }
          if (building.progress >= 100) {
            unit.targetId = null; unit.order = 'idle'
            if (building.kind === 'dolmen' && !building.milestoneRecorded) {
              building.milestoneRecorded = true
              next.culture = { ...next.culture, dolmenCount: next.culture.dolmenCount + 1, prestige: next.culture.prestige + 18 }
              next.knowledge += 12
              next = addLog(next, '마을 사람들이 큰돌을 옮겨 고인돌 한 기를 세웠습니다. 공동체의 위신과 기억이 높아졌습니다.')
              next = addMilestone(next, '고인돌 축조', '여러 사람이 힘을 모아 큰돌 구조물을 세웠습니다. 건축과 장례·의례 전통을 보여 주는 공동체의 기념물이 되었습니다.', 'culture')
            }
          }
        }
        continue
      }
      let target = next.nodes.find((item) => item.id === unit.targetId)
      if (target && target.amount > 0 && distance(unit, target) <= 1) {
        unit.progress += 1
        if (unit.progress >= 3) {
          unit.progress = 0
          if (target.kind === 'deer') {
            unit.targetId = null; unit.order = 'idle'; unit.mood = Math.min(100, (unit.mood ?? 70) + 4); next.knowledge += 2
            next = addLog(next, `${unit.name}이(가) 풀을 뜯는 사슴을 조용히 관찰했습니다. 사슴은 숲으로 돌아갔습니다.`)
            continue
          }
          if (requiresStoneAxe(target.kind) && (next.stoneAxeDurability ?? 0) <= 0) {
            unit.targetId = null; unit.order = 'idle'; unit.progress = 0
            next = addLog(next, `${unit.name}: 돌도끼가 없어 나무·풀·돌을 채집할 수 없습니다.`)
            continue
          }
          if (!nodesCloned) {
            next.nodes = next.nodes.map((item) => item.id === target!.id ? { ...item } : item)
            nodesCloned = true
          }
          target = next.nodes.find((item) => item.id === unit.targetId)
          if (!target) continue
          const usesStoneAxe = requiresStoneAxe(target.kind)
          target.amount = usesStoneAxe ? 0 : Math.max(0, target.amount - 1)
          const key: keyof Stock = target.kind === 'tree' ? 'wood' : target.kind === 'berry' || target.kind === 'fish' || target.kind === 'deer' ? 'food' : target.kind === 'stone' ? 'stone' : target.kind === 'clay' ? 'clay' : target.kind === 'copper' ? 'copper' : target.kind === 'tin' ? 'tin' : target.kind === 'iron' ? 'iron' : target.kind === 'fiber' ? 'fiber' : 'food'
          let yieldAmount = target.kind === 'fish' ? 3 : target.kind === 'berry' ? 2 : target.kind === 'tree' ? 4 : target.kind === 'fiber' ? 3 : target.kind === 'stone' ? 2 : 1
          if (unit.role === 'hunter' && target.kind === 'fish') yieldAmount += 2
          if (unit.role === 'forager' && (target.kind === 'berry' || target.kind === 'fish')) yieldAmount += 1
          if (unit.role === 'craftsman' && ['stone', 'clay', 'copper', 'tin', 'iron'].includes(target.kind)) yieldAmount += 1
          const localEconomy = getLocalSpecialty(next)
          if (localEconomy.type === 'fishing' && target.kind === 'fish') yieldAmount += 1
          if (localEconomy.type === 'mining' && ['stone', 'copper', 'tin', 'iron'].includes(target.kind)) yieldAmount += 1
          const territory = territoryForResource(next, target.territoryId)
          if (territory?.access === 'shared' || territory?.access === 'local') yieldAmount += 1
          if (territory?.access === 'neighbor' || territory?.access === 'contested') yieldAmount += 0
          if (territory?.access === 'neighbor') next.territories = next.territories.map((item) => item.id === territory.id ? { ...item, localInfluence: Math.min(100, item.localInfluence + 1) } : item)
          if (next.era === '초기 철기' && next.stock.ironTools >= 3 && ['tree', 'stone', 'iron', 'copper'].includes(target.kind)) yieldAmount += 1
          next.stock[key] += yieldAmount
          if (usesStoneAxe) next.stoneAxeDurability = Math.max(0, (next.stoneAxeDurability ?? 0) - 1)
          if (['berry', 'fish', 'tree', 'stone'].includes(target.kind)) next.knowledge += 1
          if (target.amount <= 0) {
            unit.targetId = null; unit.order = 'idle'; unit.progress = 0
            unit.manualGather = false; unit.gatheringStarted = false
          } else if (unit.manualGather) {
            // One player-triggered action yields one harvest, then pauses again.
            unit.progress = 0
            unit.gatheringStarted = false
          }
          if (usesStoneAxe && next.stoneAxeDurability === 0) {
            // The broken handle and stone flakes can be reused for the next tool,
            // preventing a soft-lock when the last axe use was spent on one resource type.
            next.stock.wood += 1
            next.stock.stone += 1
            next.stock.fiber += 1
            next = addLog(next, '돌도끼가 오래 사용되어 부러졌어요. 부러진 손잡이와 돌 조각은 재활용할 수 있어요. 나무 2개·돌 1개·풀 1개로 새 돌도끼를 만들 수 있어요.')
          }
        }
      } else if (target && target.amount <= 0) { unit.targetId = null; unit.order = 'idle' }
    }
    const ticksPerDay = TICKS_PER_DAY
    const tickInDay = next.tick % ticksPerDay
    if (!next.calmScene && tickInDay === 8) next = scheduleCompanionMorning(next)
    if (!next.calmScene && tickInDay === 28) {
      next = scheduleCompanionEveningChat(next)
      next = sendResidentsToBuilding(next, 'social')
      next = addLog(next, '해가 기울자 주민들이 모닥불 곁에 모여 하루의 일을 나눕니다.')
    }
    if (!next.calmScene && tickInDay === 32) {
      const gathered = next.units.filter((unit) => unit.autonomous && unit.order === 'social' && unit.path.length === 0)
      if (gathered.length >= 2) {
        const names = gathered.length === 2 ? `${gathered[0].name}와 ${gathered[1].name}` : gathered.map((unit) => unit.name).join(', ')
        next.units = next.units.map((unit) => gathered.some((member) => member.id === unit.id) ? { ...unit, mood: Math.min(100, (unit.mood ?? 70) + 3) } : unit)
        next = recordSocialInteractions(next, gathered)
        next = addLog(next, `${names}가 모닥불 곁에서 이야기를 나누었습니다. 서로에 대한 신뢰가 조금씩 쌓입니다.`)
      }
    }
    if (!next.calmScene && tickInDay === 35) {
      next = sendResidentsToBuilding(next, 'sleep')
      next = addLog(next, '밤이 깊어집니다. 주민들이 움집으로 돌아가 잠자리에 듭니다.')
    }
    if (tickInDay === 0) {
      const rested = next.units.map((unit) => {
        if (!unit.autonomous) return unit
        const slept = unit.order === 'sleep' && unit.path.length === 0
        const sleptInHut = slept && next.buildings.some((building) => building.kind === 'hut' && building.progress >= 100 && distance(unit, building) <= 1)
        return {
          ...unit,
          mood: Math.max(0, Math.min(100, (unit.mood ?? 70) + (sleptInHut ? 5 : slept ? 2 : 0))),
          health: slept ? Math.min(100, unit.health + (sleptInHut ? 3 : 1)) : unit.health,
        }
      })
      next = wakeResidents({ ...next, units: rested })
      next.day += 1
      next = regrowNaturalResources(next)
      // Seasons last a full seven in-game days. Keep the saved season as the
      // source of truth so an older village is not abruptly moved to another season.
      if (next.day - (next.seasonStartDay ?? next.day) >= DAYS_PER_SEASON) {
        const seasons = ['봄', '여름', '가을', '겨울'] as const
        const currentSeasonIndex = Math.max(0, seasons.indexOf(next.season))
        next.season = seasons[(currentSeasonIndex + 1) % seasons.length]
        next.seasonStartDay = next.day
      }
      next.gardens = next.gardens.map((garden) => {
        const growthRate = garden.kind === 'wildflower' ? (next.season === '봄' || next.season === '여름' ? 16 : next.season === '가을' ? 5 : 0)
          : garden.kind === 'herb' ? (next.season === '겨울' ? 1 : 12)
            : garden.kind === 'berry' ? (next.season === '여름' || next.season === '가을' ? 13 : 4)
              : next.season === '여름' ? 17 : 3
        return { ...garden, growth: Math.min(100, garden.growth + growthRate), care: Math.max(25, (garden.care ?? 45) - 2) }
      })
      if (next.gardens.some((garden) => garden.kind === 'berry' && garden.growth >= 100) && next.day % 4 === 0) {
        const berryBushes = next.gardens.filter((garden) => garden.kind === 'berry' && garden.growth >= 100).length
        next.stock.food += berryBushes
        next = addLog(next, `열매 덤불에서 잘 익은 열매 ${berryBushes}줌을 수확했습니다.`)
      }
      const growthEvents: string[] = []
      next.units = next.units.map((unit) => {
        const ageDays = (unit.ageDays ?? 420) + 1
        const previousStage = getLifeStage(unit)
        const lifeStage: LifeStage = ageDays >= 48 ? 'adult' : ageDays >= 24 ? 'adolescent' : 'child'
        if (lifeStage !== previousStage && lifeStage === 'adolescent') growthEvents.push(`${unit.name}이(가) 청소년이 되었습니다.`)
        if (lifeStage !== previousStage && lifeStage === 'adult') growthEvents.push(`${unit.name}이(가) 성인이 되어 공동체의 일을 맡을 수 있게 되었습니다.`)
        return { ...unit, ageDays, lifeStage, ...(lifeStage === 'adult' && previousStage !== 'adult' ? { role: 'general' as const } : {}) }
      })
      for (const message of growthEvents) next = addLog(next, message)
      next.stock.food = Math.max(0, next.stock.food - next.units.length * 0.8)
      if (next.stock.food > 0) next.units = next.units.map((unit) => ({ ...unit, health: Math.min(100, unit.health + 1), mood: Math.min(100, (unit.mood ?? 70) + 1) }))
      // In child-friendly mode, low food never causes injury, sickness, death, or loss of residents.
      // Harvest takes place at the beginning of autumn. Farmers improve yield.
      if (next.day % 16 === 9) {
        const farms = next.buildings.filter((building) => building.kind === 'farm' && building.progress >= 100).length
        if (farms > 0) {
          const farmers = next.units.filter((unit) => unit.role === 'farmer' && (unit.ageDays ?? 420) >= 48)
          const localEconomy = getLocalSpecialty(next)
          const productionBonus = (localEconomy.type === 'agriculture' ? 1.25 : 1) * (next.era === '초기 철기' ? 1 + Math.min(0.35, next.stock.ironTools * 0.07) : 1)
          const grainYield = Math.floor(farms * (6 + Math.min(3, farmers.length) * 2) * productionBonus)
          const foodYield = Math.floor(farms * (4 + Math.min(3, farmers.length)) * productionBonus)
          next.stock.grain += grainYield
          next.stock.food += foodYield
          const householdFarmers = new Map<string, number>()
          farmers.forEach((farmer) => { if (farmer.householdId) householdFarmers.set(farmer.householdId, (householdFarmers.get(farmer.householdId) ?? 0) + 1) })
          const assignedFarmers = [...householdFarmers.values()].reduce((sum, count) => sum + count, 0)
          if (assignedFarmers > 0) {
            next.households = next.households.map((household) => {
              const count = householdFarmers.get(household.id) ?? 0
              if (!count) return household
              const share = count / assignedFarmers
              const production = { grain: 0, food: 0, pottery: 0, bronze: 0, ironTools: 0, ...(household.production ?? {}) }
              production.grain += Math.floor(grainYield * share)
              production.food += Math.floor(foodYield * share)
              return { ...household, production }
            })
          }
          next = addLog(next, `가을 공동 수확이 끝났습니다. 곡물 ${grainYield}, 식량 ${foodYield}을 공동 저장고에 넣었습니다. 가구별 농경 기여도도 기록했습니다.`)
        }
      }
      // Small craft production loops begin when a specialist and the relevant workshop exist.
      const craftsmen = next.units.filter((unit) => unit.role === 'craftsman').length
      const kilnReady = next.buildings.some((building) => building.kind === 'kiln' && building.progress >= 100)
      const bronzeReady = next.buildings.some((building) => building.kind === 'bronze_workshop' && building.progress >= 100)
      const ironReady = next.buildings.some((building) => building.kind === 'iron_furnace' && building.progress >= 100)
      if (craftsmen > 0 && kilnReady && next.stock.clay >= 2 && next.day % 2 === 1) {
        next.stock.clay -= 2; next.stock.pottery += 1; next.knowledge += getLocalSpecialty(next).type === 'craft' ? 2 : 1
        const artisan = next.units.find((unit) => unit.role === 'craftsman' && unit.householdId)
        next = recordHouseholdProduction(next, artisan, 'pottery')
        next = addLog(next, '장인이 점토를 구워 토기 한 점을 완성했습니다.')
      }
      if (craftsmen > 0 && bronzeReady && next.stock.copper >= 2 && next.stock.tin >= 1) {
        next.stock.copper -= 2; next.stock.tin -= 1; next.stock.bronze += 1; next.knowledge += 2
        const artisan = next.units.find((unit) => unit.role === 'craftsman' && unit.householdId)
        next = recordHouseholdProduction(next, artisan, 'bronze')
        next = addLog(next, '청동 작업장에서 구리와 주석을 녹여 청동을 만들었습니다.')
      }
      if (craftsmen > 0 && ironReady && next.stock.iron >= 2) {
        next.stock.iron -= 2; next.stock.ironTools += 1; next.knowledge += 2
        const artisan = next.units.find((unit) => unit.role === 'craftsman' && unit.householdId)
        next = recordHouseholdProduction(next, artisan, 'ironTools')
        next = addLog(next, '철 작업장에서 철제 농공구를 완성했습니다.')
      }
      if (next.day % 4 === 0) next.knowledge += 2
      next = welcomeHouseholdChildren(next)
      next = welcomeNewResident(next)
      next = addLog(next, `제${next.day}일째 ${next.season}. 식량 ${Math.floor(next.stock.food)} · 지식 ${next.knowledge}.`)
      next = processDiplomaticEvents(next)
      next = processTerritorialEvents(next)
      next = processOutpostProduction(next)
      next = processMilitaryEvents(next)
    }
    next = assignHouseholdHomes(next)
    next = assignAutonomousOrders(next)
  }
  return next
}

export function canAdvanceEra(state: GameState): { ok: boolean; reason: string } {
  if (state.era === '신석기 정착기') {
    const huts = state.buildings.filter((b) => b.kind === 'hut' && b.progress >= 100).length
    const farm = state.buildings.some((b) => b.kind === 'farm' && b.progress >= 100)
    const storage = state.buildings.some((b) => b.kind === 'storage' && b.progress >= 100)
    if (state.day < 8 || state.knowledge < 45 || huts < 1 || !farm || !storage) return { ok: false, reason: '움집 1채, 밭, 저장 시설을 완성하고 8일·지식 45 이상을 달성하세요.' }
    return { ok: true, reason: '청동기 시대로 발전할 준비가 되었습니다.' }
  }
  if (state.era === '청동기') {
    const workshop = state.buildings.some((b) => b.kind === 'bronze_workshop' && b.progress >= 100)
    const trade = state.buildings.some((b) => b.kind === 'trade_post' && b.progress >= 100)
    if (state.day < 20 || state.knowledge < 130 || !workshop || !trade) return { ok: false, reason: '청동 공방과 이웃 만남터를 만들고, 마을의 지식을 차근차근 모아 보세요.' }
    return { ok: true, reason: '초기 철기 시대로 발전할 준비가 되었습니다.' }
  }
  return { ok: false, reason: '현재 프로토타입의 마지막 시대입니다.' }
}

export function advanceEra(state: GameState): GameState {
  const check = canAdvanceEra(state)
  if (!check.ok) return addLog(state, check.reason)
  const era: Era = state.era === '신석기 정착기' ? '청동기' : '초기 철기'
  const next = addLog({ ...state, era }, `공동체가 ${era} 시대로 발전했습니다! 새로운 기술과 건축이 열렸습니다.`)
  return addMilestone(next, `${era} 진입`, `생산 기술과 교류가 발전해 공동체가 ${era} 단계에 들어섰습니다.`, 'era')
}
