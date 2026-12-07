import fs from 'node:fs'
import path from 'node:path'
import ts from 'typescript'
import { fileURLToPath } from 'node:url'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const source = fs.readFileSync(path.join(root, 'src/game/world.ts'), 'utf8')
const viewSource = fs.readFileSync(path.join(root, 'src/game/GameView.tsx'), 'utf8')
const bgmSource = fs.readFileSync(path.join(root, 'src/game/bgm.ts'), 'utf8')
const cssSource = fs.readFileSync(path.join(root, 'src/game/game.css'), 'utf8')
const compiled = ts.transpileModule(source, {
  compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS },
}).outputText
const sandboxModule = { exports: {} }
new Function('exports', 'module', compiled)(sandboxModule.exports, sandboxModule)
const world = sandboxModule.exports
const assert = (condition, message) => {
  if (!condition) throw new Error(`평화로운 마을 검사 실패: ${message}`)
}

// Background props must not be culled when Aru or Ara approaches them.
assert(!viewSource.includes("if (sceneUnits.some((unit) => Math.hypot(unit.x - x, unit.y - y) < 1.15)) continue"), '배경 소품은 이동 중인 캐릭터와의 거리를 이유로 사라지지 않음')
assert(viewSource.includes('TILE_W + 3.2, DEPTH_STEP + 3.2'), '바닥 타일은 확대·축소 중에도 경계 틈이 생기지 않도록 겹쳐 그림')
assert(viewSource.includes('const neighborTerrain = dx === 0 && dy === 0 ? terrain : terrainAt(nx, ny, seed)') && viewSource.includes('Math.exp(-(dx * dx + dy * dy) * .72)') && !viewSource.includes('const blendWidth = 38'), '서로 다른 바닥 재질은 주변 3×3 지형 팔레트를 섞어 타일 경계가 완만하게 연결')
assert(viewSource.includes('function tileColorAt') && viewSource.includes('const shifts = [16, 8, 0]') && viewSource.includes("const result = '#' + rgb.map"), '바닥색은 이웃 지형 색상을 반영한 혼합 팔레트로 계산')
assert(viewSource.includes('function drawGroundBoundaryBlend') && viewSource.includes('const edgeColor = blendGroundColors(ownColor, neighborColor, .5)') && viewSource.includes('const width = 19'), '서로 다른 지형 타일의 양쪽 경계가 같은 중간색으로 19px씩 부드럽게 전이')
assert(!viewSource.includes('className="move-stick"') && !viewSource.includes('handleStickPointerDown'), '이동 입력은 목표 지점을 누르는 방식으로 통일')
assert(viewSource.includes('advanceCompanionMovement(current)') && viewSource.includes('const COMPANION_STEP_INTERVAL_MS = 560') && viewSource.includes('}, COMPANION_STEP_INTERVAL_MS)'), '아루·아라 이동은 560ms 간격으로 한 걸음씩 진행해 반응성을 높임')
assert(viewSource.includes('const WORLD_TICK_INTERVAL_MS = 4500') && viewSource.includes('}, WORLD_TICK_INTERVAL_MS)'), '게임의 하루 흐름은 기존보다 약 2.6배 느린 4.5초 간격으로 진행')
assert(viewSource.includes('const KEYBOARD_STEP_INTERVAL_MS = 310') && viewSource.includes('const VISUAL_TIME_SCALE = .52') && viewSource.includes('animationTimeRef.current += frameDelta * VISUAL_TIME_SCALE'), '키보드 이동도 310ms 간격으로 조정하되 배경·동물의 느린 시각적 시간은 유지')
assert(bgmSource.includes('export async function startNatureAmbience') && bgmSource.includes('setScene: (scene: NatureSoundScene)') && bgmSource.includes('function createSoftNoise'), '강물·바람·비·벌레·모닥불 소리를 만드는 독립 자연 음향 엔진')
assert(bgmSource.includes("export type BgmTrackId = 'moonlit-garden' | 'misty-river' | 'quiet-lake'") && bgmSource.includes('export const BGM_TRACKS') && bgmSource.includes('export async function startImpressionistBgm'), '달빛 정원·물안개·별빛 호수 세 가지 오리지널 피아노 배경음악과 재생 엔진')
assert(['moonlit-garden', 'misty-river', 'quiet-lake'].every((id) => bgmSource.includes("'" + id + "': {")) && !bgmSource.includes('export async function startStarRouteBgm'), '기존 별빛 항로 곡은 세 가지 새 오리지널 곡으로 교체')
assert(viewSource.includes('BGM_TRACKS.map') && viewSource.includes('function playBgmTrack') && viewSource.includes('function selectBgmTrack') && viewSource.includes('startImpressionistBgm(trackId, bgmVolume)'), '게임 안에서 세 곡을 선택하고 듣거나 현재 재생 중인 곡을 즉시 전환')
assert(viewSource.includes('bgm-track-listen') && viewSource.includes('배경 음악 음량') && viewSource.includes('game-ambience-volume') && cssSource.includes('.bgm-track-option.selected'), '세 곡 선택 UI와 배경음악·자연 소리 개별 음량 조절')
assert(viewSource.includes('function natureSoundSceneFor') && viewSource.includes('nearWater') && viewSource.includes('nearHearth') && viewSource.includes('toggleNatureAmbience') && viewSource.includes('game-ambience-volume'), '현재 지형·시간·날씨에 맞춰 자연 소리를 선택하고 별도 음량을 조절')
assert(viewSource.includes("const pairOffset = unit.id === 'aru' ? -.72 : unit.id === 'ara' ? .72 : 0"), '아루와 아라는 이동 중에도 서로 다른 화면 위치를 유지')
assert(viewSource.includes('const dx = (wx - p.x) / 58') && viewSource.includes('.sort((a, b) => a.score - b.score)[0]?.unit'), '겹치는 캐릭터 터치 영역은 손가락과 가까운 친구를 선택')
assert(viewSource.includes('visual.x += dx * .18') && viewSource.includes('visual.y += dy * .18') && viewSource.includes('animationTimeRef.current / 180'), '캐릭터 위치는 조금 더 민첩한 0.18 보간으로 목적지를 따라감')
assert(world.MAP_W === 260 && world.MAP_H === 200, '기존 맵보다 10배 넓고 높은 탐험 월드')

assert(viewSource.includes('stone-axe-panel') && viewSource.includes('STONE_AXE_MAX_DURABILITY') && viewSource.includes('craftStoneAxe(current)'), '첫 도끼 튜토리얼·제작 버튼·내구도 UI가 게임 화면에 표시')
assert(!viewSource.includes('// Keep unvisited ground almost black') && !viewSource.includes("rgba(3, 9, 13, .88)") && viewSource.includes('// Repaint only the exact procedural canopy'), '시야 음영 없이 전체 지도를 표시하면서 전경 나무 수관 가림은 유지')

assert([1, 2, 3, 4, 5, 6, 7].map((day) => world.getWeatherForDay(12345, day)).includes('sunny'), '날씨 주기에 맑은 날 포함')
assert([1, 2, 3, 4, 5, 6, 7].map((day) => world.getWeatherForDay(12345, day)).includes('cloudy'), '날씨 주기에 흐린 날 포함')
assert([1, 2, 3, 4, 5, 6, 7].map((day) => world.getWeatherForDay(12345, day)).includes('rainy'), '날씨 주기에 비 오는 날 포함')
assert(viewSource.includes('const MIN_CAMERA_ZOOM = .02'), '카메라는 전체 맵이 보일 만큼 축소 가능')
assert(viewSource.includes('squirrelOffsets') && viewSource.includes('Wildlife explores a broad home range') && viewSource.includes('const radius = spec.species === \'squirrel\' ? 3.2 +') && !viewSource.includes('perchedOnTreeId') && !viewSource.includes('perchedTreeIds'), '다람쥐는 나무 꼭대기가 아니라 넓은 서식지 경로를 지면에서 이동')

assert(source.includes("'flowerHill'") && source.includes("'rockMountain'") && source.includes("'snowMountain'"), '꽃산·바위산·설산이 서로 다른 지형으로 생성')
assert(source.includes('seaDistance') && source.includes('MAP_H * .86'), '남서쪽에 넓은 바다와 해안 지형을 생성')
assert(viewSource.includes('terrain === \'flowerHill\'') && viewSource.includes('terrain === \'rockMountain\'') && viewSource.includes('terrain === \'snowMountain\''), '꽃산·바위산·설산은 각각 다른 지표 장식을 렌더링')
assert(source.includes("'rockMountain') && random01(seed, x, y, 206)") && source.includes("'flowerHill') && random01(seed, x, y, 203)"), '꽃산에는 열매, 바위산에는 돌 자원이 추가로 생성')
assert(viewSource.includes('flowerRidge') && viewSource.includes('snowRidge') && viewSource.includes('rockRidge') && viewSource.includes('seaShelf'), '네 지역마다 독립된 서식지 기준점이 생성')
assert(viewSource.includes("addPatch('snowyOwl', snowRidge") && viewSource.includes("addPatch('mountainCat', rockRidge") && viewSource.includes("addPatch('pearlButterfly', flowerRidge") && viewSource.includes("addPatch('blackSwan', seaShelf"), '희귀 동물은 설산·바위산·꽃산·바닷가에 각각 배치')
assert((viewSource.match(/const segmentDuration = animal\.species === 'rabbit' \? 3\.6 : 12\.5/g) ?? []).length >= 2, '토끼와 다람쥐는 이전보다 훨씬 긴 이동·휴식 주기를 공유')
assert(viewSource.includes('const segmentDuration = animal.species === \'rabbit\' ? 3.6 : 12.5'), '야생동물은 충분히 천천히 넓은 서식지를 돌아다님')
assert(viewSource.includes('function drawProceduralTreeCanopy') && viewSource.includes('Irregular crown with visible branch gaps') && viewSource.includes('Layered foliage follows the branch structure') && !viewSource.includes('ctx.ellipse(x, y, rx, ry'), '나무는 둥근 풍선형 수관 대신 가지 틈이 보이는 층진 수관을 사용')
assert(viewSource.includes('nextMeteorAt: 60 * 60 * 1000') && viewSource.includes('writeSkyPlayState'), '유성은 실제 플레이 시간 한 시간 단위로 저장·예약')
assert(viewSource.includes('className="sky-status"') && viewSource.includes('<CloudRain'), '상단에 낮밤·구름·비 상태 표시')
assert(viewSource.includes("gameWeather === 'sunny'") && viewSource.includes("gameWeather === 'cloudy'") && viewSource.includes('<Moon'), '상단 상태 아이콘은 밤·맑음·흐림·비에 맞춰 구분')
assert(viewSource.includes('drawProceduralTreeCanopy(ctx, current.season, sway, 1, treeVariant)') && viewSource.includes('drawProceduralTreeCanopy(ctx, current.season, sway, .84, treeVariant)'), '전경 나무 가림도 같은 변형 수관 형태를 재사용')
assert(viewSource.includes('ctx.translate(p.x, p.y - (animal.species === \'rabbit\' ? hop') && viewSource.includes('drawAmbientRabbit(ctx, animal') && viewSource.includes('drawAmbientSquirrel(ctx, animal'), '토끼와 다람쥐는 지면 그림자와 관절형 신체로 렌더링')
assert(viewSource.includes('const sunX = width * .86') && viewSource.includes('const cloudDrift'), '맑은 날 태양과 흐린 날 구름을 캔버스 상단에 표시')
assert(viewSource.includes('const renderMinX') && viewSource.includes('visibleNodes'), '확장 맵은 카메라 주변만 렌더링')
assert(viewSource.includes('Soft, irregular ground-cover patches') && viewSource.includes('bladeCount = 5 +') && viewSource.includes('if (detail > .16)') && viewSource.includes('leafX'), '초지에 더 촘촘한 풀 무리·낮은 잎·드문 꽃 디테일 추가')
assert(source.includes('A* visits tiles near the shortest route') && source.includes('const cameFrom = new Int32Array(tileCount)') && source.includes('const gScore = new Int32Array(tileCount)'), '대형 맵 길찾기는 A*와 typed array를 사용')
assert(viewSource.includes('function createScenicPropPoints') && viewSource.includes('const scenicPropMarkers') && viewSource.includes("addCluster('fern'") && viewSource.includes("addCluster('mushrooms'"), '수풀·양치식물·버섯은 숲 중심을 기준으로 설계된 군락에 배치')
assert(viewSource.includes('const coverCell = 3') && viewSource.includes('for (let sample = 0; sample < 2; sample += 1)') && viewSource.includes('const densityRoll = seeded(seed, cellX + sample * 19, cellY, 11403)'), '큰 군락 사이 빈 공간은 더 작은 셀 간격으로 두 군데씩 낮은 지면 식생을 배치해 채움')
assert(viewSource.includes("terrain === 'forest'") && viewSource.includes("terrain === 'meadow'") && viewSource.includes("terrain === 'flowerHill'") && viewSource.includes("terrain === 'snowMountain'") && viewSource.includes("terrain === 'rockMountain'"), '숲·초원·꽃산·설산·바위산은 지형별 다른 지면 식생 밀도를 사용')
assert(viewSource.includes("'grass-tuft'") && viewSource.includes("'flower-patch'") && viewSource.includes("'pebble-patch'") && viewSource.includes("'dry-scrub'") && viewSource.includes("'snow-tuft'"), '넓은 공터에는 낮은 풀·꽃무리·자갈·건조 관목·눈풀 디테일을 추가')
assert(viewSource.includes('Math.hypot(x - homeCenter.x, y - homeCenter.y) < 8.5') && viewSource.includes('occupied.has(`${x},${y}`)') && !viewSource.includes('if (crowded) continue'), '시작 야영지는 비우고 낮은 식생끼리는 서로 붙어 자연스러운 군락을 형성')
assert(viewSource.includes('Broken staggered rows make each grove read as a planted stand') && viewSource.includes('const offsets: Point[] = [') && !viewSource.includes('seeded(seed, x, y, 9880) < .11'), '배경 나무는 어긋난 줄의 숲 군락으로 정렬되고 독립 확률 배치를 사용하지 않음')
assert(viewSource.includes("addCluster('snow-pine'") && viewSource.includes("addCluster('crystal'") && viewSource.includes("addCluster('sea-grass'") && viewSource.includes("addCluster('shell'") && viewSource.includes("addCluster('alpine-shrub'"), '설산 침엽수·바위산 수정 결정·해초·조개·고산 관목이 각 지역에만 배치')
assert(viewSource.includes('Curved alpine flower drifts') && viewSource.includes('const seaDistance = Math.pow((x - MAP_W * .13)') && viewSource.includes('layered wave crests') && viewSource.includes("rgba(227,219,198,.40)"), '지역 내부 지면에 연속 꽃밭·바위층·파도선·조수 반짝임 표현')
assert(!viewSource.includes('const roll = seeded(current.seed, x, y, 3301)') && !viewSource.includes('if (roll < .11)'), '수풀 장식의 타일별 무작위 살포 로직 제거')
assert(!source.includes('Math.hypot(offset.x, offset.y) > 5.1 && random01(seed, x, y, 3201)'), '자원 나무 군락의 바깥 나무도 무작위로 솎지 않고 배치 패턴 유지')
assert(viewSource.includes('const paintInterval = visibleTileCount > MAP_W * MAP_H * .65'), '전체 맵 축소 시 프레임 부하를 자동 완화')
assert(viewSource.includes('readSkyPlayState') && viewSource.includes('writeSkyPlayState'), '유성 간격은 저장된 실제 플레이 시간으로 누적')
assert(viewSource.includes('ctx.translate(p.x, p.y - (animal.species === \'rabbit\' ? hop') && !viewSource.includes('ctx.moveTo(-15, 4)'), '다람쥐와 토끼는 지면에 붙은 상태에서 독립 다리·꼬리 동작')
assert(!viewSource.includes('drawImageWithHorizontalBleed') && !viewSource.includes('worldArtRef.current.tree') && !viewSource.includes('worldArtRef.current.rock'), '나무와 돌 렌더링은 잘린 원본 비트맵에 의존하지 않음')

// New games are explicitly family-friendly and begin with welcoming neighbors.
let game = world.newGame(12345)
assert(game.mapVersion === 2, '새 마을은 확장 맵 버전으로 시작')
assert(game.units.find((unit) => unit.id === 'aru')?.x === world.MAP_HOME_OFFSET_X + 7, '아루는 확장 맵 중앙 정착지에서 시작')
assert(game.version === 16, '아루·아라 자율 일상 저장 버전')
assert(game.seasonStartDay === game.day, '새 마을은 현재 계절 시작일을 저장')
assert(game.calmScene === true && game.autoWork === false && game.companionAutonomy === false, '새 마을은 차분한 캐릭터 중심 모드로 시작')
assert(game.creativeMode === false, '새 마을은 자원 모으기 모드로 시작')
assert(game.neighbors.every((item) => ['friendly', 'allied'].includes(item.relation)), '모든 이웃은 우호 관계')
assert(world.WORKER_ROLES.find((item) => item.value === 'hunter')?.label === '숲길 안내자', '사냥 역할 대신 숲길 안내자')
assert(world.BUILDINGS.find((item) => item.kind === 'trade_post')?.name === '이웃 만남터', '이웃 만남터 건물 이름')
assert(world.BUILDINGS.find((item) => item.kind === 'palisade')?.name === '꽃밭 울타리', '방어용 구조물이 아닌 꽃밭 울타리')
assert(world.BUILDINGS.find((item) => item.kind === 'watchtower')?.name === '강가 쉼터', '감시 초소가 아닌 강가 쉼터')
let sandbox = { ...game, creativeMode: true, stock: { ...game.stock, wood: 0, fiber: 0 } }
assert(world.canBuild(sandbox, 'hut') === true, '편안한 꾸미기 모드는 재료 없이 건설 가능')
assert(world.canBuild({ ...sandbox, era: '신석기 정착기' }, 'bronze_workshop') === false, '꾸미기 모드도 시대별 건물 해금은 유지')
const sandboxSite = world.recommendBuildingSite(sandbox, 'hut')
const sandboxBuilt = sandboxSite ? world.placeBuilding(sandbox, 'hut', sandboxSite) : sandbox
assert(sandboxBuilt.buildings.some((item) => item.kind === 'hut'), '편안한 꾸미기 모드에서 움집 배치')

assert(sandboxBuilt.stock.wood === 0 && sandboxBuilt.stock.fiber === 0, '자유 건설은 보유 자원을 소비하지 않음')

// A new click must not cancel a companion's active construction assignment.
const constructionSite = world.recommendBuildingSite(sandbox, 'hut')
let construction = constructionSite ? world.placeBuilding({ ...sandbox, selectedUnit: 'aru', calmScene: false }, 'hut', constructionSite) : sandbox
const constructionTestHut = construction.buildings.find((item) => item.kind === 'hut' && item.progress < 100)
assert(Boolean(constructionTestHut), '건설 지속성 테스트용 미완성 움집 배치')
construction = {
  ...construction,
  calmScene: false,
  units: construction.units.map((unit) => unit.id === 'aru' && constructionTestHut
    ? { ...unit, x: constructionTestHut.x - 1, y: constructionTestHut.y, path: [], targetId: constructionTestHut.id, order: 'build', progress: 0 }
    : unit),
}
const constructionBuilder = construction.units.find((unit) => unit.id === 'aru')
const constructionCommand = world.orderMove(construction, 'aru', { x: construction.units.find((unit) => unit.id === 'ara').x + 3, y: construction.units.find((unit) => unit.id === 'ara').y + 2 })
assert(constructionCommand.units.find((unit) => unit.id === 'aru')?.order === 'build' && constructionCommand.units.find((unit) => unit.id === 'aru')?.targetId === constructionTestHut.id, '다른 장소를 클릭해도 건설 담당자의 작업 명령과 건물 대상은 유지')
assert(constructionCommand.units.find((unit) => unit.id === 'ara')?.order === 'move' && constructionCommand.selectedUnit === 'ara', '건설 중 다른 장소 이동 명령은 다른 동료에게 전달')
const constructionProgress = world.tickGame(construction, 12)
assert((constructionProgress.buildings.find((item) => item.id === constructionTestHut.id)?.progress ?? 0) > 0, '다른 명령과 무관하게 배정된 건설 작업은 계속 진척')
const constructionFiber = construction.nodes.find((node) => node.kind === 'fiber' && node.amount > 0)
const constructionGather = constructionFiber ? world.orderGather(construction, 'aru', constructionFiber.id) : construction
assert(constructionGather.units.find((unit) => unit.id === 'aru')?.order === 'build' && constructionGather.units.find((unit) => unit.id === 'ara')?.order === 'gather', '건설 중 자원 클릭도 건설을 보존하고 다른 동료에게 채집을 지시')

// Building must replace an ongoing calm-scene activity and keep progressing.
let calmConstructionStart = {
  ...sandbox,
  selectedUnit: 'aru',
  calmScene: true,
  units: sandbox.units.map((unit) => unit.id === 'aru'
    ? { ...unit, path: [], targetId: null, order: 'idle', companionTask: 'flower_pause', companionTaskTarget: { x: unit.x + 2, y: unit.y }, ambientText: '꽃을 살펴보고 있어요.' }
    : unit),
}
const calmConstructionBeforeCount = calmConstructionStart.buildings.length
calmConstructionStart = world.placeBuilding(calmConstructionStart, 'hut', constructionSite)
const calmConstructionHut = calmConstructionStart.buildings.find((item) => !sandbox.buildings.some((old) => old.id === item.id))
const calmConstructionBuilder = calmConstructionStart.units.find((unit) => unit.id === 'aru')
assert(calmConstructionStart.buildings.length === calmConstructionBeforeCount + 1, '자율 활동 중에도 건설 명령이 정상적으로 건물을 배치')
assert(calmConstructionBuilder?.order === 'build' && calmConstructionBuilder.targetId === calmConstructionHut?.id && !calmConstructionBuilder.companionTask, '건설을 시작하면 이전 자율 활동을 종료하고 건설 명령을 유지')
let calmConstructionProgress = calmConstructionStart
for (let i = 0; i < 100 && (calmConstructionProgress.buildings.find((item) => item.id === calmConstructionHut?.id)?.progress ?? 0) === 0; i += 1) {
  calmConstructionProgress = world.advanceCompanionMovement(calmConstructionProgress)
  calmConstructionProgress = world.tickGame(calmConstructionProgress, 1)
}
assert((calmConstructionProgress.buildings.find((item) => item.id === calmConstructionHut?.id)?.progress ?? 0) > 0, '평온 모드에서도 자율 활동 중 시작한 건설이 0%에서 벗어나 실제 진척')
const staleCalmBuild = {
  ...calmConstructionStart,
  units: calmConstructionStart.units.map((unit) => unit.id === 'aru' ? { ...unit, companionTask: 'garden_care', companionTaskTarget: { x: unit.x, y: unit.y } } : unit),
}
const staleCalmBuildTick = world.tickGame(staleCalmBuild, 1)
assert(staleCalmBuildTick.units.find((unit) => unit.id === 'aru')?.order === 'build' && staleCalmBuildTick.units.find((unit) => unit.id === 'aru')?.targetId === calmConstructionHut?.id, '이전 저장에 남은 자율 활동 정보도 진행 중인 건설 명령을 취소하지 않음')

// A save that already lost its builder assignment should self-heal.
let orphanedConstruction = {
  ...calmConstructionStart,
  units: calmConstructionStart.units.map((unit) => unit.id === 'aru'
    ? { ...unit, path: [], targetId: null, order: 'idle', progress: 0, companionTask: undefined, companionTaskTarget: undefined }
    : unit),
}
orphanedConstruction = world.tickGame(orphanedConstruction, 1)
let recoveredConstructionBuilder = orphanedConstruction.units.find((unit) => unit.order === 'build' && unit.targetId === calmConstructionHut?.id)
assert(Boolean(recoveredConstructionBuilder), '담당자 명령이 이미 사라진 예전 저장의 0% 건물을 유휴 동료가 자동으로 이어받음')
for (let i = 0; i < 100 && (orphanedConstruction.buildings.find((item) => item.id === calmConstructionHut?.id)?.progress ?? 0) === 0; i += 1) {
  orphanedConstruction = world.advanceCompanionMovement(orphanedConstruction)
  orphanedConstruction = world.tickGame(orphanedConstruction, 1)
}
assert((orphanedConstruction.buildings.find((item) => item.id === calmConstructionHut?.id)?.progress ?? 0) > 0, '이미 저장된 고아 건물도 자동 재배정 후 실제 건설을 재개')

const savedCreative = world.setCreativeMode(game, true)
globalThis.window = { localStorage: { getItem: () => JSON.stringify(savedCreative), setItem: () => {} } }
assert(world.loadGame().creativeMode === true, '편안한 꾸미기 모드 설정은 다시 접속해도 저장')

// Deer watching is an observation interaction; the animal and resources remain untouched.
let wildlife = world.newGame(123)
wildlife = {
  ...wildlife,
  nodes: [...wildlife.nodes, { id: 'friendly-deer', kind: 'deer', x: world.MAP_HOME_OFFSET_X + 9, y: world.MAP_HOME_OFFSET_Y + 11, amount: 1, max: 1 }],
  selectedUnit: 'player',
  calmScene: false,
  autoWork: false,
}
const foodBeforeObservation = wildlife.stock.food
const deerAmountBefore = wildlife.nodes.find((item) => item.id === 'friendly-deer').amount
wildlife = world.orderGather(wildlife, 'player', 'friendly-deer')
wildlife = world.tickGame(wildlife, 3)
assert(wildlife.nodes.find((item) => item.id === 'friendly-deer').amount === deerAmountBefore, '사슴은 사라지거나 소모되지 않음')
assert(wildlife.stock.food === foodBeforeObservation, '사슴 관찰로 식량·동물 자원을 얻지 않음')
assert(wildlife.units.find((item) => item.id === 'player').mood > 76, '동물 관찰은 즐거운 경험')
assert(wildlife.log.some((line) => line.includes('사슴') && line.includes('관찰')), '사슴 관찰 기록')

// Calm-scene mode freezes player orders; ordinary residents can take short scenic routes.
let calmMotion = world.newGame(777)
calmMotion = {
  ...calmMotion,
  units: calmMotion.units.map((unit) => unit.id === 'aru'
    ? { ...unit, path: [{ x: world.MAP_HOME_OFFSET_X + 8, y: world.MAP_HOME_OFFSET_Y + 11 }], order: 'move' }
    : unit.id === 'player'
      ? { ...unit, x: 4, y: 4, path: [{ x: 5, y: 4 }], order: 'move' }
      : unit),
}
calmMotion.units.push({ id: 'quiet-settler', name: '주민', color: '#9a8a70', x: 2, y: 2, path: [{ x: 3, y: 2 }], targetId: null, order: 'move', progress: 0, health: 100, autonomous: true, role: 'general', mood: 70, ageDays: 420, lifeStage: 'adult', generation: 0, parents: [] })
calmMotion = world.tickGame(calmMotion, 1)
assert(calmMotion.units.find((unit) => unit.id === 'aru')?.x === world.MAP_HOME_OFFSET_X + 7, '차분한 장면의 주인공 이동은 경제 시계와 분리')
calmMotion = world.advanceCompanionMovement(calmMotion)
assert(calmMotion.units.find((unit) => unit.id === 'aru')?.x === world.MAP_HOME_OFFSET_X + 8, '선택된 주인공은 빠른 이동 시계로 실제 이동')
assert(calmMotion.units.find((unit) => unit.id === 'player')?.x === 4 && calmMotion.units.find((unit) => unit.id === 'player')?.path.length === 0, '익명 플레이어 경로는 차분한 장면에서 정지')
assert(calmMotion.units.find((unit) => unit.id === 'quiet-settler')?.x === 3 && calmMotion.units.find((unit) => unit.id === 'quiet-settler')?.path.length === 0, '평온 모드의 다른 주민도 이미 받은 산책 경로를 천천히 이동')

// Combat is disabled even for old callers or injected legacy threat values.
assert(world.canCraftMilitaryWeapon(game, 'stone') === false, '무기 제작 비활성')
assert(world.defenseStrength(game) === 0, '방어력 계산 비활성')
let noCombat = world.raiseRaidThreat(game, 'mountainfolk')
assert(noCombat.military.threat === null, '습격 위협 생성 불가')
noCombat = world.prepareVillageDefense(noCombat)
assert(noCombat.military.threat === null && noCombat.military.defensePrepared === false, '방어 태세·전투 상태 비활성')
noCombat = { ...noCombat, military: { ...noCombat.military, threat: { id: 'legacy', settlementId: 'mountainfolk', attackers: 5, strength: 20, arrivalTick: 1, stage: 'warning' } } }
noCombat = world.tickGame(noCombat, 1)
assert(noCombat.military.threat === null, '이전 저장의 습격 상태 제거')

// Natural gathering spots slowly recover; this keeps exploration relaxing and sustainable.
let regrowth = world.newGame(314)
const berryNode = regrowth.nodes.find((item) => item.kind === 'berry')
const fishNode = regrowth.nodes.find((item) => item.kind === 'fish')
regrowth = { ...regrowth, day: 1, tick: world.TICKS_PER_DAY - 1, nodes: regrowth.nodes.map((item) => item.id === berryNode?.id || item.id === fishNode?.id ? { ...item, amount: 0 } : item) }
regrowth = world.tickGame(regrowth, 1)
assert(regrowth.day === 2, '하루 경과')
assert(regrowth.nodes.find((item) => item.id === berryNode?.id)?.amount === 1, '열매 자원은 이틀 주기로 천천히 회복')
assert(regrowth.nodes.find((item) => item.id === fishNode?.id)?.amount === 1, '물고기 자원은 이틀 주기로 천천히 회복')

// Food shortage is not a fail state: no one is harmed, lost, or removed.
let gentleShortage = world.newGame(987)
gentleShortage = { ...gentleShortage, day: 2, tick: world.TICKS_PER_DAY - 1, stock: { ...gentleShortage.stock, food: 0 } }
const residentCount = gentleShortage.units.length
const moodBeforeShortage = gentleShortage.units.map((unit) => unit.mood ?? 70)
const healthBefore = gentleShortage.units.map((unit) => unit.health)
gentleShortage = world.tickGame(gentleShortage, 1)
assert(gentleShortage.units.length === residentCount, '식량이 없어도 주민이 떠나지 않음')
assert(gentleShortage.units.every((unit, index) => unit.health >= healthBefore[index]), '식량이 없어도 주민 건강 불이익 없음')
assert(gentleShortage.stock.food === 0, '식량은 음수가 되지 않음')
assert(gentleShortage.units.every((unit, index) => (unit.mood ?? 70) >= moodBeforeShortage[index]), '식량이 부족하고 휴식을 놓쳐도 기분이 벌점으로 하락하지 않음')

// Neighbors never become hostile; old hostile / tense relationships are normalized.
let friendly = world.newGame(88)
friendly = { ...friendly, neighbors: friendly.neighbors.map((neighbor) => neighbor.id === 'mountainfolk' ? { ...neighbor, affinity: 2, relation: 'hostile', incidentCount: 9 } : neighbor) }
friendly = world.processDiplomaticEvents(friendly)
assert(friendly.neighbors.find((item) => item.id === 'mountainfolk').relation === 'friendly', '이웃 관계는 항상 평화롭게 유지')
assert(friendly.neighbors.find((item) => item.id === 'mountainfolk').incidentCount === 0, '과거 갈등 기록은 진행에 사용하지 않음')

// An invited visiting family stays for several game days, with no immediate rush.
let visitors = world.newGame(12345)
visitors = {
  ...visitors,
  era: '청동기',
  buildings: [...visitors.buildings, { id: 'friendly-meeting-place', kind: 'trade_post', x: world.MAP_HOME_OFFSET_X + 9, y: world.MAP_HOME_OFFSET_Y + 12, progress: 100 }],
  stock: { ...visitors.stock, food: 90, pottery: 5, grain: 30, clay: 10, stone: 20 },
}
assert(world.canInviteCaravan(visitors, 'riverfolk'), '이웃 방문 초대 가능')
visitors = world.inviteTradeCaravan(visitors, 'riverfolk')
visitors = world.tickGame(visitors, world.TICKS_PER_DAY)
assert(visitors.caravans[0].status === 'arrived', '이웃 방문단 도착')
const stayDays = (visitors.caravans[0].returnTick - visitors.tick) / world.TICKS_PER_DAY
assert(stayDays >= 3.9, '방문 친구들이 넉넉히 머무름')
visitors = world.tickGame(visitors, world.TICKS_PER_DAY * 3)
assert(visitors.caravans[0].status === 'arrived', '체류 중 거래를 재촉하지 않음')
const stockBeforeTrade = { ...visitors.stock }
visitors = world.completeCaravanTrade(visitors, visitors.caravans[0].id, 'pottery-grain')
assert(visitors.stock.pottery === stockBeforeTrade.pottery - 2 && visitors.stock.grain > stockBeforeTrade.grain, '도착한 이웃과 현장 물건 나눔')

// Gentle activities remain available and never decrease well-being.
let rest = world.newGame(991)
const moodBefore = rest.units.map((unit) => unit.mood ?? 70)
rest = world.takeNatureWalk(rest)
assert(rest.units.every((unit, index) => (unit.mood ?? 70) >= moodBefore[index]), '숲길 산책은 기분을 해치지 않음')
assert(rest.log[0].includes('산책'), '산책 기록 저장')

// Hearth rest should never interrupt a player-ordered walk, and is free when idle.
let hearthRest = world.newGame(992)
assert(world.canStartCompanionHearthRest(hearthRest), '아루와 아라가 쉬고 있을 때 모닥불 휴식 가능')
const hearthFoodBefore = hearthRest.stock.food
hearthRest = world.startCompanionHearthRest(hearthRest)
assert(hearthRest.units.filter((unit) => ['aru', 'ara'].includes(unit.id)).every((unit) => unit.companionTask === 'hearth_chat'), '두 친구가 함께 모닥불 휴식 시작')
assert(hearthRest.stock.food === hearthFoodBefore, '모닥불 휴식은 식량을 소비하지 않음')
const movingBuddy = { ...world.newGame(993), units: world.newGame(993).units.map((unit) => unit.id === 'aru' ? { ...unit, order: 'move', path: [{ x: world.MAP_HOME_OFFSET_X + 8, y: world.MAP_HOME_OFFSET_Y + 11 }] } : unit) }
assert(!world.canStartCompanionHearthRest(movingBuddy), '모닥불 휴식은 직접 명령한 이동을 중단하지 않음')

// Previous save formats retain the settlement but are converted to peaceful version 15.
let legacy = world.newGame(99)
legacy.version = 11
legacy.season = '가을'
legacy.day = 20
delete legacy.seasonStartDay
legacy.caravans = undefined
legacy.jointProjects = undefined
legacy.neighbors = legacy.neighbors.map((neighbor) => ({ ...neighbor, relation: 'hostile', incidentCount: 7 }))
legacy.military = { ...legacy.military, threat: { id: 'old-threat', settlementId: 'riverfolk', attackers: 4, strength: 20, arrivalTick: 1, stage: 'warning' }, defensePrepared: true, battleHistory: [{ id: 'old-battle', day: 3, settlementName: 'test', outcome: 'raided', attackStrength: 10, defenseStrength: 0, losses: 2 }] }
legacy.territories = legacy.territories.map((item) => ({ ...item, access: 'contested', tension: 80 }))
globalThis.window = { localStorage: { getItem: () => JSON.stringify(legacy), setItem: () => {} } }
const migrated = world.loadGame()
assert(migrated.version === 16 && migrated.calmScene === true, '이전 저장은 차분한 캐릭터 중심 버전 16으로 이전')
assert(migrated.season === '가을' && migrated.seasonStartDay === 20, '기존 저장은 계절을 유지하고 현재 날짜부터 계절 주기를 시작')
assert(migrated.neighbors.every((item) => ['friendly', 'allied'].includes(item.relation)), '이전 적대 관계 우호화')
assert(migrated.military.threat === null && migrated.military.defensePrepared === false && migrated.military.battleHistory.length === 0, '이전 전투 상태 제거')
assert(migrated.territories.every((item) => item.access !== 'contested' && item.tension === 0), '이전 분쟁 지역은 공동 자연 공간으로 이전')
assert(Array.isArray(migrated.caravans) && Array.isArray(migrated.jointProjects), '기존 교류 기록 호환')

console.log('평화로운 가족 모드 검사 통과: 새 게임 우호 관계, 사슴 관찰, 전투 비활성, 식량 부족 무벌칙, 이웃 방문, 즐거운 활동, 구버전 세이브 이전')


// Gardens, nature journal and seasonal festivals are safe, persistent activities.
let natureVillage = world.newGame(2026)
assert(Array.isArray(natureVillage.gardens) && natureVillage.gardens.length === 0, '새 마을은 빈 정원으로 시작')
assert(Array.isArray(natureVillage.natureDiscoveries) && natureVillage.natureDiscoveries.length === 0, '새 자연 도감은 비어 있음')
assert(Array.isArray(natureVillage.festivals) && natureVillage.festivals.length === 0, '새 축제 기록은 비어 있음')
// Supply the materials used by this isolated garden test; a fresh town now has to gather them.
natureVillage = { ...natureVillage, stock: { ...natureVillage.stock, fiber: 2 } }
assert(world.canPlantGarden(natureVillage, 'wildflower'), '재료를 준비한 뒤 초원에 들꽃 정원을 만들 수 있음')
natureVillage = world.plantGarden(natureVillage, 'wildflower')
assert(natureVillage.gardens.length === 1 && natureVillage.gardens[0].kind === 'wildflower', '들꽃 정원이 지도 좌표와 함께 저장')
const oldGrowth = natureVillage.gardens[0].growth
natureVillage = { ...natureVillage, tick: world.TICKS_PER_DAY - 1 }
natureVillage = world.tickGame(natureVillage, 1)
assert(natureVillage.gardens[0].growth > oldGrowth, '봄철 들꽃 정원이 자람')
assert(world.canObserveNature(natureVillage, 'butterfly') === true, '봄 낮에는 나비 관찰 가능')
natureVillage = world.observeNature(natureVillage, 'butterfly')
assert(natureVillage.natureDiscoveries.some((item) => item.species === 'butterfly'), '나비 관찰이 도감에 기록')
let whaleVillage = { ...world.newGame(2038), tick: Math.floor(world.TICKS_PER_DAY * 8 / 24) }
assert(world.canObserveNature(whaleVillage, 'whale'), '낮에는 앞바다의 고래를 관찰할 수 있음')
whaleVillage = world.observeNature(whaleVillage, 'whale')
assert(whaleVillage.natureDiscoveries.some((item) => item.species === 'whale'), '고래 관찰이 자연 도감에 기록')
const discoveryCount = natureVillage.natureDiscoveries.length
natureVillage = world.observeNature(natureVillage, 'butterfly')
assert(natureVillage.natureDiscoveries.length === discoveryCount, '같은 동식물은 도감에 중복 기록되지 않음')
let fireflyVillage = { ...world.newGame(2030), season: '여름', tick: Math.floor(world.TICKS_PER_DAY * 21 / 24) }
assert(world.canObserveNature(fireflyVillage, 'firefly'), '여름 밤에는 반딧불이 관찰 가능')
fireflyVillage = world.observeNature(fireflyVillage, 'firefly')
assert(fireflyVillage.natureDiscoveries.some((item) => item.species === 'firefly'), '반딧불이 발견 기록')
assert(!world.canObserveNature({ ...fireflyVillage, tick: 0 }, 'firefly'), '반딧불이는 낮에는 관찰할 수 없음')
let birdVillage = { ...world.newGame(2035), tick: Math.floor(world.TICKS_PER_DAY * 8 / 24) }
assert(world.canObserveNature(birdVillage, 'bird'), '아침에는 강가의 새 관찰 가능')
birdVillage = world.observeNature(birdVillage, 'bird')
assert(birdVillage.natureDiscoveries.some((item) => item.species === 'bird'), '새 관찰이 자연 도감에 기록')
assert(!world.canObserveNature({ ...birdVillage, tick: Math.floor(world.TICKS_PER_DAY * 21 / 24) }, 'bird'), '밤에는 강가의 새 관찰이 제한됨')
let deerAndFishGuide = world.newGame(2038)
deerAndFishGuide = world.observeNature(deerAndFishGuide, 'deer')
deerAndFishGuide = world.observeNature(deerAndFishGuide, 'fish')
assert(deerAndFishGuide.natureDiscoveries.some((item) => item.species === 'deer'), '사슴을 가까이에서 관찰하면 자연 도감에 기록')
assert(deerAndFishGuide.natureDiscoveries.some((item) => item.species === 'fish'), '물고기를 가까이에서 관찰하면 자연 도감에 기록')
assert(!deerAndFishGuide.log[0].includes('식량'), '사슴과 물고기 관찰은 자원 채집으로 처리되지 않음')
assert(world.canObserveNature({ ...world.newGame(2036), season: '여름' }, 'wildflower'), '여름에는 들꽃 정원 관찰 가능')
assert(!world.canObserveNature({ ...world.newGame(2037), season: '겨울' }, 'herb'), '겨울에는 향기 풀 관찰 제한')
let festivalVillage = world.newGame(2040)
const initialMood = festivalVillage.units.map((unit) => unit.mood ?? 70)
festivalVillage = world.holdSeasonalFestival(festivalVillage)
assert(festivalVillage.festivals.length === 1 && festivalVillage.culture.festivalCount === 1, '계절 축제가 기억으로 저장')
assert(festivalVillage.units.every((unit, index) => (unit.mood ?? 70) >= initialMood[index]), '축제는 주민 기분을 높이거나 유지')
assert(festivalVillage.culture.festivalUntilTick > festivalVillage.tick, '축제 조명이 하루 동안 유지')
assert(!world.canHoldSeasonalFestival(festivalVillage), '축제는 4일 간격으로 열려 서두르지 않음')
// A season lasts seven complete in-game days and advances from the current saved season.
let seasonVillage = world.newGame(2045)
seasonVillage = world.tickGame(seasonVillage, world.TICKS_PER_DAY * 6)
assert(seasonVillage.day === 7 && seasonVillage.season === '봄', '봄은 7일 동안 유지')
seasonVillage = world.tickGame(seasonVillage, world.TICKS_PER_DAY)
assert(seasonVillage.day === 8 && seasonVillage.season === '여름' && seasonVillage.seasonStartDay === 8, '8일째 여름으로 천천히 전환')
let berryVillage = { ...world.newGame(2050), day: 3, tick: world.TICKS_PER_DAY - 1, gardens: [{ id: 'berry-test', kind: 'berry', x: world.MAP_HOME_OFFSET_X + 9, y: world.MAP_HOME_OFFSET_Y + 10, plantedDay: 1, growth: 100 }] }
const foodBeforeBerry = berryVillage.stock.food
const berryControl = world.tickGame({ ...berryVillage, gardens: [] }, 1)
berryVillage = world.tickGame(berryVillage, 1)
assert(berryVillage.stock.food === berryControl.stock.food + 1 && berryVillage.stock.food > foodBeforeBerry - berryVillage.units.length, '완전히 자란 열매 덤불은 나흘마다 열매 수확')
let allGardens = world.newGame(2070)
allGardens = { ...allGardens, stock: { ...allGardens.stock, fiber: 4, wood: 3 } }
for (const kind of ['wildflower', 'herb', 'berry', 'waterlily']) {
  assert(world.canPlantGarden(allGardens, kind), `${kind} 정원 배치 가능`)
  allGardens = world.plantGarden(allGardens, kind)
}
assert(new Set(allGardens.gardens.map((item) => `${item.x},${item.y}`)).size === 4, '네 정원은 서로 다른 빈 타일에 배치')
let fullGarden = { ...allGardens, gardens: Array.from({ length: 36 }, (_, index) => ({ id: `g${index}`, kind: 'wildflower', x: index + 1, y: 1, plantedDay: 1, growth: 50 })) }
assert(!world.canPlantGarden(fullGarden, 'herb'), '정원은 최대 36곳')
let creativeFestival = { ...world.newGame(2080), creativeMode: true, stock: { ...world.newGame(2080).stock, food: 0 } }
assert(world.canHoldSeasonalFestival(creativeFestival), '꾸미기 모드에서는 식량 없이 축제 가능')
creativeFestival = world.holdSeasonalFestival(creativeFestival)
assert(creativeFestival.stock.food === 0 && creativeFestival.festivals.length === 1, '꾸미기 모드 축제는 식량을 소비하지 않음')

// v13 saves migrate without losing the settlement and gain empty activity collections.
let v13Save = world.newGame(2060)
v13Save.version = 13
delete v13Save.gardens
delete v13Save.natureDiscoveries
delete v13Save.festivals
globalThis.window = { localStorage: { getItem: () => JSON.stringify(v13Save), setItem: () => {} } }
const v15Migrated = world.loadGame()
assert(v15Migrated.version === 16 && v15Migrated.calmScene === true && v15Migrated.companionAutonomy === false && Array.isArray(v15Migrated.gardens) && Array.isArray(v15Migrated.natureDiscoveries) && Array.isArray(v15Migrated.festivals) && Array.isArray(v15Migrated.companionActivities), 'v13 세이브에 동료 활동·정원·도감·축제·자율 일상 필드 자동 추가')

// Daily seasonal moments are deterministic, rotate through the whole season, and never require attendance.
const dailyMomentBase = world.newGame(77421)
const repeatedDailyMoment = world.getDailyMoment(dailyMomentBase)
assert(JSON.stringify(repeatedDailyMoment) === JSON.stringify(world.getDailyMoment(dailyMomentBase)), '같은 날짜와 세이브에서는 오늘의 장면이 항상 동일')
for (const season of ['봄', '여름', '가을', '겨울']) {
  const titles = Array.from({ length: 7 }, (_, offset) => world.getDailyMoment({ ...dailyMomentBase, season, day: offset + 1 }).title)
  assert(new Set(titles).size === 7, `${season}의 일주일 동안 오늘의 장면 7개가 중복 없이 순환`)
}
const dailyMomentNextDay = world.getDailyMoment({ ...dailyMomentBase, day: dailyMomentBase.day + 1 })
assert(repeatedDailyMoment.title !== dailyMomentNextDay.title, '게임 날짜가 바뀌면 새로운 계절 장면이 나타남')
let dailyMomentMemory = world.recordDailyMoment(dailyMomentBase)
assert(world.hasExperiencedDailyMoment(dailyMomentMemory), '오늘의 장면을 기록하면 해당 날짜의 경험 상태가 저장')
assert(dailyMomentMemory.companionActivities.some((item) => item.kind === 'daily_moment' && item.title === repeatedDailyMoment.title), '오늘의 장면과 대화가 동료 일지에 보존')
assert(dailyMomentMemory.units.find((unit) => unit.id === 'aru')?.ambientText === repeatedDailyMoment.aruLine && dailyMomentMemory.units.find((unit) => unit.id === 'ara')?.ambientText === repeatedDailyMoment.araLine, '장면을 함께 보면 아루와 아라의 대사가 실제 말풍선에 표시')
assert(dailyMomentMemory.units.find((unit) => unit.id === 'aru')?.mood === (dailyMomentBase.units.find((unit) => unit.id === 'aru')?.mood ?? 70) + 2, '오늘의 장면은 소모품 없이 두 친구의 기분을 조금 북돋움')
const duplicateDailyMemory = world.recordDailyMoment(dailyMomentMemory)
assert(duplicateDailyMemory.companionActivities.length === dailyMomentMemory.companionActivities.length, '같은 날 장면을 다시 눌러도 일지 항목이 중복되지 않음')
assert(!world.hasExperiencedDailyMoment({ ...dailyMomentMemory, day: dailyMomentMemory.day + 1 }), '다음 게임 날짜에는 새 장면을 경험할 수 있음')
let dailyMomentVisit = world.startDailyMomentVisit({ ...dailyMomentBase, calmScene: true }, { x: world.MAP_HOME_OFFSET_X + 10, y: world.MAP_HOME_OFFSET_Y + 10 })
const dailyMomentVisitors = dailyMomentVisit.units.filter((unit) => unit.id === 'aru' || unit.id === 'ara')
assert(dailyMomentVisitors.length === 2 && dailyMomentVisitors.every((unit) => unit.companionTask === 'daily_moment' && Boolean(unit.companionTaskTarget)), '오늘의 장면을 선택하면 아루와 아라에게 서로 다른 도착 위치가 배정')
assert(dailyMomentVisitors[0].companionTaskTarget.x !== dailyMomentVisitors[1].companionTaskTarget.x || dailyMomentVisitors[0].companionTaskTarget.y !== dailyMomentVisitors[1].companionTaskTarget.y, '두 친구가 같은 칸에 겹치지 않고 장면 양옆에 도착')
assert(!world.hasExperiencedDailyMoment(dailyMomentVisit), '두 친구가 출발할 때는 아직 추억을 기록하지 않음')
const dailyMomentWorldTick = world.tickGame(dailyMomentVisit, 1)
assert(dailyMomentWorldTick.units.filter((unit) => unit.id === 'aru' || unit.id === 'ara').every((unit) => unit.companionTask === 'daily_moment' && (unit.path.length > 0 || (unit.companionTaskTarget && unit.x === unit.companionTaskTarget.x && unit.y === unit.companionTaskTarget.y))), '일반적인 시간 진행이 함께 걷기 경로와 방문 행동을 취소하지 않음')
dailyMomentVisit = dailyMomentWorldTick
for (let step = 0; step < 120 && !world.hasExperiencedDailyMoment(dailyMomentVisit); step += 1) {
  dailyMomentVisit = world.advanceCompanionMovement(dailyMomentVisit)
  if (step % 4 === 0 && !world.hasExperiencedDailyMoment(dailyMomentVisit)) dailyMomentVisit = world.tickGame(dailyMomentVisit, 1)
}
assert(world.hasExperiencedDailyMoment(dailyMomentVisit), '두 친구가 실제 경로를 따라 모두 도착한 뒤에만 오늘의 추억을 기록')
assert(dailyMomentVisit.units.find((unit) => unit.id === 'aru')?.ambientText === repeatedDailyMoment.aruLine && dailyMomentVisit.units.find((unit) => unit.id === 'ara')?.ambientText === repeatedDailyMoment.araLine, '장면에 도착하면 두 친구의 전용 대사가 말풍선으로 표시')
const pausingVisitors = dailyMomentVisit.units.filter((unit) => unit.id === 'aru' || unit.id === 'ara')
assert(pausingVisitors.every((unit) => unit.companionTask === 'daily_moment' && Number.isFinite(unit.companionTaskUntilTick) && unit.companionTaskUntilTick > dailyMomentVisit.tick), '추억을 기록한 뒤에도 두 친구가 지정된 시간 동안 장면 곁에 머묾')
const dailyMomentPauseUntil = Math.max(...pausingVisitors.map((unit) => unit.companionTaskUntilTick ?? dailyMomentVisit.tick))
while (dailyMomentVisit.tick < dailyMomentPauseUntil) {
  dailyMomentVisit = world.tickGame(dailyMomentVisit, 1)
  dailyMomentVisit = world.advanceCompanionMovement(dailyMomentVisit)
}
assert(dailyMomentVisit.units.filter((unit) => unit.id === 'aru' || unit.id === 'ara').every((unit) => !unit.companionTask && !unit.companionTaskUntilTick && !unit.ambientText), '함께 바라보는 시간이 끝나면 두 친구가 말풍선과 방문 행동을 정리하고 일상으로 복귀')
assert(viewSource.includes('kid-daily-moment') && viewSource.includes('startDailyMomentVisit(current, dailyMomentPoint)') && viewSource.includes('아루와 아라와 함께 보러 가기') && viewSource.includes('kid-daily-dot'), '관찰 메뉴에서 두 친구를 장면으로 보내고 도착 후 기록하는 조작 제공')
assert(viewSource.includes('dailyMomentPoses') && viewSource.includes("'inspect', 'sit'") && viewSource.includes('dailyMomentSpeaker') && viewSource.includes('unit.id === dailyMomentSpeaker'), '두 친구가 바라보기·살펴보기·앉기 동작을 순환하고 말풍선을 번갈아 표시')
assert(viewSource.includes('두 친구가 잠시 머물며 주변을 살펴보고 있어요.'), '함께 장면을 감상하는 동안 관찰 카드에 머무름 상태를 표시')
assert(viewSource.includes('function drawDailyMomentScene') && viewSource.includes('drawDailyMomentScene(ctx, dailyMoment.id, dailyMomentPoint') && viewSource.includes('dailyMomentPoint'), '오늘의 장면이 실제 지도에 애니메이션 소품으로 렌더링')
assert(viewSource.includes('focusDailyMomentOnMap') && viewSource.includes('지도에서 장면 찾기') && viewSource.includes('아루와 아라가 오늘의 장면을 향해 함께 걷고 있어요.'), '관찰 카드에서 장면을 찾거나 두 친구와 함께 방문할 수 있음')
const dailySceneIds = ['dew-dandelion','swallow-nest','butterfly-rest','seed-travel','deer-tracks','bird-bath','new-leaves','cicada-song','dragonfly-water','firefly-lights','kingfisher-shadow','summer-rain','leaf-shade','lotus-bloom','squirrel-acorn','leaf-carpet','migrating-birds','mushroom-ring','berry-scent','silver-web','acorn-crunch','frost-flowers','fox-tracks','owl-call','fish-under-ice','hearth-stars','winter-bird','quiet-snow']
assert(dailySceneIds.every((id) => viewSource.includes(`'${id}'`)), '28개의 계절 장면이 지도 장면 렌더러에서 각각 처리')
assert(viewSource.includes('dailyMoment.id, dailyMomentPoint'), '게임 날짜에 따른 장면 변경이 캔버스 렌더링에 반영')
assert(cssSource.includes('.kid-daily-moment') && cssSource.includes('.kid-daily-dot') && cssSource.includes('.kid-daily-moment-find'), '오늘의 장면 카드·탐색 버튼·관찰 메뉴 표시가 모바일 스타일을 가짐')

// Aru and Ara now carry out garden care, nature walks, and festival preparation as real world tasks.
let livedVillage = { ...world.newGame(2190), calmScene: false }
livedVillage = { ...livedVillage, stock: { ...livedVillage.stock, fiber: 2 } }
livedVillage = world.plantGarden(livedVillage, 'wildflower')
const beforeCare = livedVillage.gardens[0].growth
assert(world.canCompanionCareGarden(livedVillage, 'aru'), '정원이 있으면 아루에게 돌봄을 맡길 수 있음')
livedVillage = world.assignCompanionGardenCare(livedVillage, 'aru')
for (let i = 0; i < 60 && livedVillage.units.find((unit) => unit.id === 'aru')?.companionTask; i++) livedVillage = world.tickGame(livedVillage, 1)
assert(livedVillage.gardens[0].growth > beforeCare, '아루의 돌봄으로 정원 성장')
assert(livedVillage.companionActivities.some((item) => item.characterId === 'aru' && item.kind === 'garden_care'), '아루의 정원 돌봄이 일지에 기록')
assert(!livedVillage.units.find((unit) => unit.id === 'aru')?.companionTask, '정원 돌봄 완료 후 아루가 일반 생활로 복귀')
assert(world.canStartCompanionNatureWalk(livedVillage), '두 동료가 산책을 시작할 수 있음')
livedVillage = world.startCompanionNatureWalk(livedVillage)
for (let i = 0; i < 80 && livedVillage.units.some((unit) => unit.companionTask === 'nature_walk'); i++) livedVillage = world.tickGame(livedVillage, 1)
assert(livedVillage.companionActivities.some((item) => item.kind === 'nature_walk'), '두 동료의 산책 경험이 기록')
assert(livedVillage.units.filter((unit) => unit.id === 'aru' || unit.id === 'ara').every((unit) => !unit.companionTask), '산책 후 두 동료가 일상으로 복귀')
assert(world.canPrepareFestival(livedVillage), '축제 준비 가능')
livedVillage = world.prepareFestival(livedVillage)
for (let i = 0; i < 80 && livedVillage.units.some((unit) => unit.companionTask === 'festival_prep'); i++) livedVillage = world.tickGame(livedVillage, 1)
assert((livedVillage.culture.festivalPrep ?? 0) >= 50, '아루와 아라의 준비로 축제 준비도가 50 이상')
assert(livedVillage.companionActivities.some((item) => item.kind === 'festival_prep'), '축제 준비 경험이 기록')
assert(world.canHoldSeasonalFestival(livedVillage), '준비를 마치면 계절 축제를 열 수 있음')
livedVillage = world.holdSeasonalFestival(livedVillage)
assert(livedVillage.culture.festivalPrep === 0 && livedVillage.companionActivities.some((item) => item.kind === 'festival'), '축제 후 준비도 초기화 및 축제 경험 기록')
// The small, selected game-life context is available for a later companion conversation.
globalThis.window = { localStorage: { getItem: () => JSON.stringify(livedVillage), setItem: () => {} } }
const aruContext = world.getCompanionGameContext('male')
const araContext = world.getCompanionGameContext('female')
assert(aruContext.includes('아루') && aruContext.includes('정원 돌보기'), '아루가 자신의 최근 활동을 대화에 참고할 수 있음')
assert(araContext.includes('아라') && araContext.includes('숲길 산책'), '아라가 산책 경험을 대화에 참고할 수 있음')
assert(aruContext.length <= 850 && araContext.length <= 850, '게임 대화 문맥은 850자 이하로 제한')
const activeGardenState = { ...livedVillage, units: livedVillage.units.map((unit) => unit.id === 'aru' ? { ...unit, companionTask: 'garden_care' } : unit) }
globalThis.window = { localStorage: { getItem: () => JSON.stringify(activeGardenState), setItem: () => {} } }
assert(world.getCompanionGameContext('male').includes('현재 활동: 정원 돌보기'), '아루는 대화 중 자신이 진행 중인 활동도 기억')
assert(aruContext.includes('나비') || aruContext.includes('들꽃') || aruContext.includes('자연 도감'), '발견한 자연 친구의 이름이 대화 문맥에 포함')

console.log('자연 생활 검사 통과: 정원 돌봄, 캐릭터별 숲길 산책, 축제 준비, 브라우저 장기 활동 일지, 대화 문맥 연결, v16 세이브 이전')


// Autonomous companion routines are local simulation only, respect manual orders, and can be disabled.
let autonomousVillage = { ...world.newGame(616), calmScene: false, companionAutonomy: true, autoWork: true }
autonomousVillage = {
  ...autonomousVillage,
  gardens: [{ id: 'test-wildflower', x: world.MAP_HOME_OFFSET_X + 10, y: world.MAP_HOME_OFFSET_Y + 10, kind: 'wildflower', plantedDay: 1, growth: 30, care: 30, lastTendedDay: -1 }],
  tick: 7,
}
autonomousVillage = world.tickGame(autonomousVillage, 1)
assert(autonomousVillage.units.find((unit) => unit.id === 'ara')?.companionTask === 'garden_care', '아라는 돌봄이 필요한 정원이 있으면 아침에 먼저 살핌')
assert(autonomousVillage.units.find((unit) => unit.id === 'aru')?.companionTask === 'nature_walk', '아루는 아침에 숲길 산책을 선택')
assert(autonomousVillage.units.find((unit) => unit.id === 'ara')?.ambientText, '자율 활동 중 짧은 말풍선 문구 표시')
let autonomyOff = { ...world.newGame(617), companionAutonomy: false, tick: 7 }
autonomyOff = world.tickGame(autonomyOff, 1)
assert(autonomyOff.units.find((unit) => unit.id === 'aru')?.companionTask == null, '자율 일상을 끄면 아루에게 자동 명령을 내리지 않음')
assert(autonomyOff.units.find((unit) => unit.id === 'ara')?.companionTask == null, '자율 일상을 끄면 아라에게 자동 명령을 내리지 않음')
let eveningVillage = { ...world.newGame(618), calmScene: false, companionAutonomy: true, autoWork: true, tick: 27 }
eveningVillage = world.tickGame(eveningVillage, 1)
assert(eveningVillage.units.find((unit) => unit.id === 'aru')?.companionTask === 'hearth_chat', '저녁에 아루가 모닥불 대화 장소로 이동')
assert(eveningVillage.units.find((unit) => unit.id === 'ara')?.companionTask === 'hearth_chat', '저녁에 아라도 모닥불 대화 장소로 이동')
eveningVillage = world.tickGame(eveningVillage, 18)
assert(eveningVillage.companionActivities.some((item) => item.kind === 'hearth_chat'), '모닥불 대화가 하루 활동 기록에 저장')
assert(eveningVillage.relationships.find((bond) => bond.a === 'aru' && bond.b === 'ara')?.affinity > 82, '모닥불 대화로 두 동료 친밀도 상승')
assert(eveningVillage.units.find((unit) => unit.id === 'aru')?.ambientText, '모닥불 대화 후 말풍선 표시')
let manualPriority = { ...world.newGame(619), calmScene: false, companionAutonomy: true, autoWork: true, tick: 8 }
manualPriority = world.orderMove(manualPriority, 'aru', { x: world.MAP_HOME_OFFSET_X + 9, y: world.MAP_HOME_OFFSET_Y + 10 })
manualPriority = world.tickGame(manualPriority, 1)
assert(manualPriority.units.find((unit) => unit.id === 'aru')?.companionTask == null, '플레이어가 직접 이동을 지시하면 자율 일상이 덮어쓰지 않음')
let oldAutonomySave = { ...world.newGame(620), version: 15, companionAutonomy: undefined }
globalThis.window = { localStorage: { getItem: () => JSON.stringify(oldAutonomySave), setItem: () => {} } }
assert(world.loadGame().calmScene === true && world.loadGame().companionAutonomy === false && world.loadGame().version === 16, 'v15 저장은 차분한 캐릭터 중심 모드로 이전')

console.log('아루·아라 자율 일상 검사 통과: 아침 정원·산책, 자율 기능 끄기, 저녁 모닥불 대화, 친밀도, 수동 명령 우선, v15 세이브 이전')


// Close-up exploration controls: gentle steering is quiet, companions follow, and small animals are catalogued.
let exploration = world.newGame(3321)
exploration = { ...exploration, selectedUnit: 'aru' }
const oldLogLength = exploration.log.length
const guided = world.steerUnit(exploration, 'aru', { x: world.MAP_HOME_OFFSET_X + 9, y: world.MAP_HOME_OFFSET_Y + 11 })
assert(guided.units.find((unit) => unit.id === 'aru').path.length > 0, '목표 지점 선택은 아루에게 실제 이동 경로를 지정')
assert(guided.log.length === oldLogLength, '이동 경로 변경은 활동 기록을 과도하게 쌓지 않음')
const walking = world.advanceCompanionMovement(guided)
assert(walking.units.find((unit) => unit.id === 'aru').x !== exploration.units.find((unit) => unit.id === 'aru').x || walking.units.find((unit) => unit.id === 'aru').y !== exploration.units.find((unit) => unit.id === 'aru').y, '이동 중인 아루는 실제 타일을 이동')
assert(walking.units.find((unit) => unit.id === 'ara').x === exploration.units.find((unit) => unit.id === 'ara').x && walking.units.find((unit) => unit.id === 'ara').y === exploration.units.find((unit) => unit.id === 'ara').y && walking.units.find((unit) => unit.id === 'ara').path.length === 0, '아루를 움직여도 아라는 독립적으로 현재 위치를 유지')
assert(world.NATURE_GUIDE.some((entry) => entry.species === 'rabbit') && world.NATURE_GUIDE.some((entry) => entry.species === 'squirrel'), '숲토끼와 다람쥐는 자연 도감에 등록')
assert(world.canObserveNature(exploration, 'rabbit') && world.canObserveNature(exploration, 'squirrel'), '숲토끼와 다람쥐는 시기 제한 없이 관찰 가능')
let wildlifeFriend = world.newGame(7767)
const quietWatch = world.interactWithNature(wildlifeFriend, 'rabbit', 'observe')
assert(quietWatch.natureAffinity.rabbit === 1, '조용히 관찰하면 해당 생물의 친밀도가 저장')
const offeredFood = world.interactWithNature(quietWatch, 'rabbit', 'feed')
assert(offeredFood.stock.food === quietWatch.stock.food - 1 && offeredFood.natureAffinity.rabbit === 3, '먹이를 주면 식량을 소비하고 친밀도가 상승')
const playfulFriend = world.interactWithNature(offeredFood, 'rabbit', 'play')
assert(playfulFriend.natureAffinity.rabbit === 6 && playfulFriend.units.find((unit) => unit.id === 'aru').mood > offeredFood.units.find((unit) => unit.id === 'aru').mood, '친밀도가 쌓인 뒤 함께 놀면 친밀도와 기분이 상승')
const nearBond = world.interactWithNature(playfulFriend, 'rabbit', 'play')
const fullBond = world.interactWithNature(nearBond, 'rabbit', 'play')
assert(fullBond.natureAffinity.rabbit === 10 && fullBond.natureBonds.includes('rabbit'), '친밀도 10 달성 시 숲의 친구 상태가 실제로 해금')
assert(fullBond.stock.food === nearBond.stock.food + 3 && fullBond.knowledge === nearBond.knowledge + 2 && fullBond.culture.prestige === nearBond.culture.prestige + 3, '첫 우정 달성 보상으로 식량 3·지식 2·명성 3 지급')
const repeatedBond = world.interactWithNature(fullBond, 'rabbit', 'play')
assert(repeatedBond.stock.food === fullBond.stock.food && repeatedBond.knowledge === fullBond.knowledge && repeatedBond.culture.prestige === fullBond.culture.prestige, '이미 맺은 우정은 반복 상호작용으로 보상을 중복 지급하지 않음')
const noFoodFriend = world.interactWithNature({ ...wildlifeFriend, stock: { ...wildlifeFriend.stock, food: 0 } }, 'rabbit', 'feed')
assert(noFoodFriend.natureAffinity?.rabbit == null && noFoodFriend.stock.food === 0, '먹이가 없으면 먹이 주기 보상을 지급하지 않음')

const rabbitObserved = world.observeNature(exploration, 'rabbit')
assert(rabbitObserved.natureDiscoveries.some((entry) => entry.species === 'rabbit'), '숲토끼 발견이 도감에 저장')
const squirrelObserved = world.observeNature(rabbitObserved, 'squirrel')
assert(squirrelObserved.natureDiscoveries.some((entry) => entry.species === 'squirrel'), '다람쥐 발견이 도감에 저장')
assert(viewSource.includes('function applyNatureInteraction') && viewSource.includes('nature-bond-unlocked') && viewSource.includes('bonded:(current.natureBonds??[]).includes(marker.species)'), '친밀도 10 보상 UI와 지도 황금 하트 표식을 제공')
console.log('근거리 탐험 검사 통과: 조용한 방향 조작, 동료 독립 이동, 사슴·토끼·다람쥐·새·물고기·곤충·정원 관찰 규칙')

// Terrain should form connected landscape regions rather than isolated tile noise.
for (const seed of [123, 12345, 31415, 2026, 55555]) {
  let transitions = 0
  let comparisons = 0
  const counts = new Map()
  for (let y = 0; y < world.MAP_H; y += 1) {
    for (let x = 0; x < world.MAP_W; x += 1) {
      const terrain = world.terrainAt(x, y, seed)
      counts.set(terrain, (counts.get(terrain) ?? 0) + 1)
      if (x + 1 < world.MAP_W) {
        comparisons += 1
        if (terrain !== world.terrainAt(x + 1, y, seed)) transitions += 1
      }
      if (y + 1 < world.MAP_H) {
        comparisons += 1
        if (terrain !== world.terrainAt(x, y + 1, seed)) transitions += 1
      }
    }
  }
  assert(transitions / comparisons < 0.32, `seed ${seed}: 지형은 한 칸씩 흩어지지 않고 연결된 영역을 형성`)
  assert((counts.get('forest') ?? 0) > 45, `seed ${seed}: 숲 지역이 충분히 생성`)
  assert((counts.get('hill') ?? 0) > 60, `seed ${seed}: 언덕 지역이 충분히 생성`)
  assert((counts.get('hill') ?? 0) < 5000, `seed ${seed}: 언덕이 지도 절반을 덮지 않고 작은 자연 패치로 제한`)
  assert((counts.get('desert') ?? 0) > 300 && (counts.get('desert') ?? 0) < 5000, `seed ${seed}: 진한 갈색 사막은 제한된 단일 생태 구역으로 생성`)
  assert((counts.get('meadow') ?? 0) > 10, `seed ${seed}: 초지 지역이 생성`)
  for (let y = world.MAP_HOME_OFFSET_Y + 7; y <= world.MAP_HOME_OFFSET_Y + 15; y += 1) {
    for (let x = world.MAP_HOME_OFFSET_X + 3; x <= world.MAP_HOME_OFFSET_X + 12; x += 1) {
      if (Math.hypot(x - world.MAP_HOME_CENTER.x, y - world.MAP_HOME_CENTER.y) < 4.8) {
        const terrain = world.terrainAt(x, y, seed)
        assert(terrain !== 'hill' && terrain !== 'forest', `seed ${seed}: 시작 정착지 주변의 열린 공간 유지`)
      }
    }
  }
}
console.log('지형 연결성 검사 통과: 타일 얼룩 억제, 숲·언덕·초지·사막 분포, 시작 정착지 개방 공간')
const desertSeed = 12345
assert(world.terrainAt(Math.round(world.MAP_W * .16), Math.round(world.MAP_H * .53), desertSeed) === 'desert', '사막 지형은 지도 한 곳의 중심부에 모여 생성')
assert(world.terrainAt(Math.round(world.MAP_HOME_CENTER.x), Math.round(world.MAP_HOME_CENTER.y), desertSeed) !== 'desert', '시작 마을은 사막 구역과 겹치지 않음')
const shallowWorld = world.newGame(88221)
let shallowGoal = null
let shallowDistance = Infinity
let deepGoal = null
for (let y = 3; y < world.MAP_H - 3; y += 1) {
  const riverX = Math.round(world.MAP_W * .577 + Math.sin(y * .038) * 22 + Math.sin(y * .017) * 13)
  const candidate = { x: riverX - 5, y }
  if (world.terrainAt(candidate.x, candidate.y, shallowWorld.seed) === 'shallowWater') {
    const unit = shallowWorld.units.find((item) => item.id === 'aru')
    const distance = Math.abs(unit.x - candidate.x) + Math.abs(unit.y - candidate.y)
    if (distance > 5 && distance < shallowDistance) { shallowGoal = candidate; shallowDistance = distance; deepGoal = { x: riverX, y } }
  }
}
assert(shallowGoal && deepGoal, '강 가장자리에 걸어 들어갈 수 있는 얕은 물과 가운데 깊은 물이 모두 생성')
const shallowRoute = world.orderMove(shallowWorld, 'aru', shallowGoal)
const shallowPath = shallowRoute.units.find((unit) => unit.id === 'aru').path
assert(shallowPath.length > 0 && shallowPath.at(-1).x === shallowGoal.x && shallowPath.at(-1).y === shallowGoal.y, '아루는 얕은 물가까지 실제 이동 경로를 찾음')
assert(shallowPath.every((point) => world.terrainAt(point.x, point.y, shallowWorld.seed) !== 'water'), '얕은 물로 가는 경로도 깊은 물을 통과하지 않음')
const deepRoute = world.orderMove(shallowWorld, 'aru', deepGoal)
assert(!deepRoute.units.find((unit) => unit.id === 'aru').path.some((point) => world.terrainAt(point.x, point.y, shallowWorld.seed) === 'water'), '가운데 깊은 물은 계속 이동 경로에서 차단')

// The three river fords must connect the west and east banks, not merely deepen the banks.
const fordTestWorld = world.newGame(88222)
const fordCenters = [world.MAP_HOME_OFFSET_Y - 47, Math.round(world.MAP_HOME_CENTER.y), world.MAP_HOME_OFFSET_Y + 65]
for (const fordY of fordCenters) {
  const riverX = Math.round(world.MAP_W * .577 + Math.sin(fordY * .038) * 22 + Math.sin(fordY * .017) * 13)
  assert(world.isRiverFordTile(riverX, fordY) && world.terrainAt(riverX, fordY, fordTestWorld.seed) === 'shallowWater', `강 여울목 ${fordY}행 중앙은 얕은 물로 생성`)
  const westStart = { x: riverX - 18, y: fordY }
  const eastTarget = { x: riverX + 18, y: fordY }
  const fordState = {
    ...fordTestWorld,
    selectedUnit: 'aru',
    calmScene: false,
    units: fordTestWorld.units.map((unit) => unit.id === 'aru'
      ? { ...unit, ...westStart, path: [], targetId: null, order: 'idle', progress: 0, companionTask: undefined }
      : unit),
  }
  const crossed = world.orderMove(fordState, 'aru', eastTarget)
  const crossingPath = crossed.units.find((unit) => unit.id === 'aru')?.path ?? []
  assert(crossingPath.length > 0 && crossingPath.at(-1)?.x === eastTarget.x && crossingPath.at(-1)?.y === eastTarget.y, `강 여울목 ${fordY}행을 통해 동쪽 땅까지 경로를 찾음`)
  assert(crossingPath.some((point) => world.isRiverFordTile(point.x, point.y) && world.terrainAt(point.x, point.y, fordTestWorld.seed) === 'shallowWater'), `강 여울목 ${fordY}행에서 얕은 물 타일을 밟고 건넘`)
  assert(crossingPath.every((point) => world.terrainAt(point.x, point.y, fordTestWorld.seed) !== 'water'), `강 여울목 ${fordY}행 이동 경로는 깊은 물을 밟지 않음`)
}
assert(viewSource.includes('isRiverFordTile(x, y)') && viewSource.includes('Pebbles visible through the clear, shallow river'), '걸어서 건널 수 있는 여울목에 얕은 물속 징검돌 시각 표시')
assert(shallowWorld.nodes.filter((node) => node.kind === 'fish').every((node) => world.terrainAt(node.x, node.y, shallowWorld.seed) === 'shallowWater'), '채집 물고기 자원은 얕은 물가에만 배치')
assert((shallowWorld.exploredChunks ?? []).length > 0, '새 게임은 시작 주변 탐험 구역을 저장')
let fogWalk = world.orderMove(shallowWorld, 'aru', { x: world.MAP_HOME_OFFSET_X - 22, y: world.MAP_HOME_OFFSET_Y - 7 })
const fogInitial = new Set(shallowWorld.exploredChunks ?? [])
for (let step = 0; step < 40 && fogWalk.units.find((unit) => unit.id === 'aru').path.length; step += 1) fogWalk = world.advanceCompanionMovement(fogWalk)
assert((fogWalk.exploredChunks ?? []).some((key) => !fogInitial.has(key)), '동료가 이동하면 새 탐험 청크가 추가되고 이전 탐험 기록은 유지')
assert(['cactus', 'scorpion', 'desertFox', 'oasis', 'frog', 'lotus'].every((species) => world.NATURE_GUIDE.some((entry) => entry.species === species)), '추가된 사막·얕은 물 생물이 자연 도감에 등록')
assert(viewSource.includes("addPatch('cactus', desert ?? undefined, 5, ['desert']") && viewSource.includes("addPatch('scorpion', desert ?? undefined, 3, ['desert']") && viewSource.includes("addPatch('desertFox', desert ?? undefined, 1, ['desert']") && viewSource.includes("addPatch('oasis', desert ?? undefined, 1, ['desert']"), '선인장·전갈·사막 여우·오아시스는 사막 안에만 등장')
assert(viewSource.includes("addPatch('fish', shallowBanks[0], 4, ['shallowWater']") && viewSource.includes("addPatch('frog', shallowBanks[0], 3, ['shallowWater']") && viewSource.includes("addPatch('lotus', shallowBanks[1] ?? shallowBanks[0], 4, ['shallowWater']"), '물고기·개구리·연꽃은 얕은 물가에만 등장')
console.log('사막·얕은 물·이동·탐험 시야 검사 통과: 깊은 물 차단, 얕은 물 통과, 사막 중심, 탐험 기록 저장')

// A legacy 26×20 save is shifted into the center of the expanded map exactly once.
let oldMap = world.newGame(5150)
const oldMapUnits = oldMap.units.map((unit) => ({
  ...unit,
  x: unit.x - world.MAP_HOME_OFFSET_X,
  y: unit.y - world.MAP_HOME_OFFSET_Y,
  path: unit.path.map((point) => ({ x: point.x - world.MAP_HOME_OFFSET_X, y: point.y - world.MAP_HOME_OFFSET_Y })),
}))
const oldMapNodes = oldMap.nodes
  .filter((node) => node.x >= world.MAP_HOME_OFFSET_X && node.x < world.MAP_HOME_OFFSET_X + 26 && node.y >= world.MAP_HOME_OFFSET_Y && node.y < world.MAP_HOME_OFFSET_Y + 20)
  .map((node) => ({ ...node, x: node.x - world.MAP_HOME_OFFSET_X, y: node.y - world.MAP_HOME_OFFSET_Y }))
const oldMapBuildings = oldMap.buildings.map((building) => ({ ...building, x: building.x - world.MAP_HOME_OFFSET_X, y: building.y - world.MAP_HOME_OFFSET_Y }))
oldMap = { ...oldMap, mapVersion: 1, units: oldMapUnits, nodes: oldMapNodes, buildings: oldMapBuildings, gardens: [], jointProjects: [] }
globalThis.window = { localStorage: { getItem: () => JSON.stringify(oldMap), setItem: () => {} } }
const expandedSave = world.loadGame()
assert(expandedSave.mapVersion === 2, '기존 저장은 확장 맵 버전으로 한 번만 이전')
assert(expandedSave.units.find((unit) => unit.id === 'aru')?.x === world.MAP_HOME_OFFSET_X + 7, '기존 저장의 아루 위치를 중앙 정착지로 보존')
assert(expandedSave.buildings.find((building) => building.kind === 'campfire')?.x === world.MAP_HOME_OFFSET_X + 7, '기존 저장의 모닥불 위치를 중앙 정착지로 보존')
assert(expandedSave.nodes.every((node) => node.x >= world.MAP_HOME_OFFSET_X && node.x < world.MAP_HOME_OFFSET_X + 26), '기존 자원 좌표를 새 맵으로 옮김')
console.log('확장 맵 저장 이전 검사 통과: 기존 마을·주민·자원을 중앙에 보존')

// Large-map responsiveness: preserve immutable resource arrays between ticks,
// reuse scene indices, and only search a small village area for decorations.
assert(source.includes('let nodesCloned = false') && source.includes('nodes: state.nodes'), '자원 노드 배열은 실제 채집이 바뀌기 전까지 틱마다 복제하지 않음')
assert(source.includes('const minX = Math.max(1, Math.floor(centerX - 18))') && source.includes('const maxX = Math.min(MAP_W - 2, Math.ceil(centerX + 18))'), '건물 추천은 정착지 주변 반경에서만 후보를 탐색')
assert(source.includes('const terrainCache = new Map<number, Uint8Array>()') && source.includes('function calculateTerrainAt'), '지형 계산 결과는 월드별 캐시')
assert(viewSource.includes('nodesByChunk') && viewSource.includes('renderIndex.occupiedSignature !== occupiedSignature'), '화면 자원 렌더링은 청크 인덱스를 재사용')
assert(viewSource.includes('[game.seed, game.nodes, game.buildings.length]'), '동물 배치 계산은 매 틱 건물 배열 복제로 다시 실행되지 않음')
assert(viewSource.includes('const timer = window.setTimeout(() => { saveGame(game) }, 700)') && viewSource.includes('return () => window.clearTimeout(timer)'), '대형 저장 데이터는 상태 변경 후 700ms 지연 저장하고 이전 타이머를 취소')
assert(viewSource.includes('const paintInterval = visibleTileCount > MAP_W * MAP_H * .65 ? 85 : visibleTileCount > 6500 ? 48 : 32'), '가까이서 놀 때 부드러운 프레임 간격을 유지하고 전체 지도에서만 완화')

const newNatureSpecies = ['sparrow', 'magpie', 'duck', 'kingfisher', 'grasshopper', 'ladybug', 'stagBeetle', 'honeybee', 'rhinocerosBeetle', 'sunflower', 'dandelion', 'forsythia', 'rose', 'venusFlytrap', 'sundew', 'cactus', 'scorpion', 'desertFox', 'oasis', 'frog', 'lotus', 'whale']
assert(newNatureSpecies.every((species) => world.NATURE_GUIDE.some((entry) => entry.species === species)), '새·곤충·꽃·식충식물·사막·얕은 물 생물과 고래 22종이 자연 도감에 등록')
assert(viewSource.includes('function createNatureMarkers') && viewSource.includes('for (const marker of natureMarkers)'), '새 자연 관찰 대상이 실제 지도 위에 생성')
assert(viewSource.includes('function natureGreeting') && viewSource.includes('const fallback = { aru: `처음 보는') && viewSource.includes('lines[species] ?? fallback'), '확장된 모든 생물은 종별 인사말 또는 이름을 넣은 자연스러운 기본 대사로 소개')
assert(viewSource.includes('nature-encounter-card') && viewSource.includes('nature-encounter-art') && viewSource.includes('natureEncounter.recorded'), '발견 시 생물 그림·특징·인사말·도감 상태를 팝업으로 표시')
assert(viewSource.includes('setNatureEncounter({') && viewSource.includes('pendingObservation.species'), '캐릭터가 관찰 대상에 도착했을 때 발견 팝업')
assert(viewSource.includes('function drawProceduralRock') && viewSource.includes('stone: [') && viewSource.includes('copper: [') && viewSource.includes('iron: ['), '배경 돌과 광물은 독립적인 닫힌 외곽과 재질별 면 색상으로 그림')
assert(!viewSource.includes('sourceEdgeRatio') && !viewSource.includes('centerSourceWidth') && !viewSource.includes('drawImageWithHorizontalBleed'), '좌우 이미지 조각을 반사해 붙이는 임시 보정 함수를 완전히 제거')
assert(viewSource.includes('drawProceduralTree(ctx, current.season, sway, 1, treeVariant)') && viewSource.includes('drawProceduralTree(ctx, current.season, sway, .84, treeVariant)'), '자원 나무와 배경 나무는 같은 절차적 입체 모델과 자연스러운 수형 변형을 사용')
assert(viewSource.includes('function natureMarkerPosition') && viewSource.includes('butterfly ? 760 : bird ? 1450') && viewSource.includes('butterfly ? 1.6 : bird ? 1.35'), '나비와 새는 빠르고 넓은 범위로 움직이며 클릭 위치도 함께 따라감')
assert(viewSource.includes("addPatch('butterfly', meadow(0), 1") && viewSource.includes("addPatch('swallowtail', meadow(2), 1") && viewSource.includes("addPatch('monarch', meadow(1), 1"), '나비 표식은 세 서식지에 각각 한 마리씩만 배치')
assert(viewSource.includes('for (let i = 0; i < 1; i += 1) {\n        const butterfly = ambientButterflyPosition') && viewSource.includes('Array.from({ length: 1 }, (_, index) => ambientButterflyPosition'), '시작 마을의 별도 나비 무리는 한 마리로 제한')
assert(viewSource.includes('screen: { x: base.x + Math.sin(phase) * 18') && viewSource.includes('base.y - 13 + Math.cos(phase * 1.3) * 7'), '배경 나비는 넓은 비행 궤적과 높낮이로 움직임')
assert(viewSource.includes("const segmentDuration = animal.species === 'rabbit' ? 3.6 : 12.5") && viewSource.includes("animal.species === 'rabbit' ? .58 : .52") && viewSource.includes('retreating ? 9 : 7.5') && viewSource.includes('const routeMoving ='), '토끼와 다람쥐가 짧게 움직인 뒤 더 오래 쉬고 가까운 캐릭터에는 차분히 반응')
assert(viewSource.includes('butterfly ? 760 : bird ? 1450') && viewSource.includes('time / 11500') && viewSource.includes('time / (flutteringButterfly ? 72 : 170) + marker.x'), '나비와 새의 비행 궤도가 몇 초 내에 눈에 띄게 이동하고 가까운 캐릭터에 반응')
assert(viewSource.includes('const progress = ((time / 11500 + index * .38) % 1 + 1) % 1'), '새는 더 빠른 비행 주기로 화면을 가로질러 이동')
assert(viewSource.includes('for(let i=0;i<104;i++)') && viewSource.includes('for (let drop = 0; drop < 142; drop += 1)'), '밤하늘 별과 비 내림을 화면에서 더 선명하게 표시')
assert(!viewSource.includes("rgba(3, 9, 13, .88)") && !viewSource.includes("globalCompositeOperation='destination-out'") && !viewSource.includes('vision.addColorStop('), '전체 화면을 항상 표시하고 시야 음영·원형 마스크를 사용하지 않음')
assert(!viewSource.includes("miniCtx.fillStyle='rgba(4,10,11,.88)'") && !viewSource.includes("miniCtx.globalCompositeOperation='destination-out'") && !viewSource.includes('explored.has(`${Math.floor(resource.x/12)}') && !viewSource.includes('explored.has(`${Math.floor(building.x/12)}'), '미니맵 전체와 모든 자원·건물을 항상 표시')
assert(viewSource.includes('자원에 다가간 뒤 채집 버튼을 눌러요') && viewSource.includes('orderGather(commandState, commandUnitId, clickedNode.id)') && viewSource.includes('startGathering(current, selectedUnit.id)'), '자원에 접근한 뒤 채집 버튼을 직접 눌러야 작업 시작')
assert(viewSource.includes('if (facing < 0) ctx.scale(-1, 1)'), '아루·아라가 왼쪽을 볼 때 한글 말풍선은 좌우 반전하지 않음')
assert(!viewSource.includes('setSpeed') && !viewSource.includes('startFreshGame') && !viewSource.includes('restorePreviousGame') && !viewSource.includes('className="parent-panel-hint"'), '부모 메뉴에서만 제공되던 관리·속도·초기화 기능 제거')
assert(viewSource.includes('aria-label="어린이 놀이 메뉴"') && viewSource.includes('aria-label="놀이 메뉴"') && viewSource.includes('kidTab === \'friends\'') && viewSource.includes('kidTab === \'decorate\'') && viewSource.includes('kidTab === \'discover\''), '친구·꾸미기·관찰 기능은 부모 메뉴 없이 어린이 놀이 메뉴에 유지')
let natureCatalogTest = { ...world.newGame(7766), tick: 10 }
for (const species of newNatureSpecies) {
  natureCatalogTest = world.observeNature(natureCatalogTest, species)
}
assert(newNatureSpecies.every((species) => natureCatalogTest.natureDiscoveries.some((entry) => entry.species === species)), '추가한 새·곤충·식물 15종 모두 자연 도감에 기록 가능')

const expandedCreatureSpecies = ['trout','carp','catfish','eel','minnow','loach','salmon','heron','egret','crane','owl','woodpecker','pheasant','swallow','dragonfly','prayingMantis','cicada','tigerBeetle','cricket','swallowtail','monarch','blueMorpho','redAdmiral','peacockButterfly','whiteButterfly','whiteStag','riverOtter','goldenCarp','blackSwan','moonMoth','jewelBeetle','giantDragonfly','crimsonPheasant','silverFox','goldenTurtle','mountainCat','snowyOwl','pearlButterfly','rainbowTrout','giantSalamander','whale']
assert(expandedCreatureSpecies.every((species) => world.NATURE_GUIDE.some((entry) => entry.species === species)), '새 물고기·새·곤충·나비·희귀 생물 41종이 모두 자연 도감에 등록')
const uniqueRareSpecies = ['whiteStag','riverOtter','goldenCarp','blackSwan','moonMoth','jewelBeetle','giantDragonfly','crimsonPheasant','silverFox','goldenTurtle','mountainCat','snowyOwl','pearlButterfly','rainbowTrout','giantSalamander','whale']
assert(uniqueRareSpecies.every((species) => new RegExp(`addPatch\\('${species}'[^\\n]*, 1, [^\\n]*, true\\)`).test(viewSource)), '16종의 희귀 생물은 각 맵에서 정확히 한 번만 배치하는 전용 스폰')
assert(viewSource.includes('if (marker.rare)') && viewSource.includes('아주 희귀한 친구를 만났어요') && viewSource.includes('pendingObservation.rare'), '희귀 생물은 빛나는 흔적으로 구분하고 접근 후 발견 장면에도 희귀 등급을 표시')
assert(viewSource.includes('const fishSpecies') && viewSource.includes("'whale'") && viewSource.includes('const butterflySpecies') && viewSource.includes('const birdSpecies') && viewSource.includes('const insectSpecies'), '새로운 생물 종류는 실제 렌더링 그룹으로 분기')
assert(viewSource.includes("const markerScale = isFlyingButterfly ? .78 : species === 'whale' ? 1.65 : 1") && viewSource.includes('breaching whale') && viewSource.includes('deepSea') && viewSource.includes('whale: { aru:'), '고래는 앞바다에서 크게 보이며 수면 위로 솟구치고 발견 시 전용 인사말 표시')

console.log('확장 자연·발견 팝업·성능 검사 통과: 새/곤충/식물 15종, A* 경로, 지역 건설 탐색, 지형·렌더링 캐시')

// World layout should read as planned habitat scenes rather than uniform random scatter.
assert(source.includes('grovePreferences') && source.includes('groveOffsets'), '나무는 여러 숲 군락 중심으로 배치')
assert(source.includes('fiberPreferences') && source.includes('fiberOffsets'), '풀·섬유 자원은 초지별 작은 무리로 배치')
assert(source.includes('deerPreferences') && source.includes('herdOffsets'), '사슴은 초지 가장자리의 무리로 배치')
assert(viewSource.includes('function createNatureMarkers') && viewSource.includes('const meadows =') && viewSource.includes('const groves =') && viewSource.includes('const riverbanks ='), '꽃·곤충·새는 초지·숲·강가 서식지에 맞춰 군집 배치')
assert(viewSource.includes('function drawRegionalLandmarks') && viewSource.includes('drawRegionalLandmarks(ctx, current.seed, renderMinX, renderMinY, renderMaxX, renderMaxY)'), '지역 대표 랜드마크는 현재 화면에 보일 때만 그라운드 위에 렌더링')
assert(['꽃바람 고개','흰눈 능선','거인의 바위문','바람곶 해안'].every((label) => viewSource.includes(label)), '꽃산·설산·바위산·해안에 서로 다른 탐험 장소 이름을 표시')
assert(viewSource.includes('ctx.fill(\'evenodd\')') && viewSource.includes('Snow caps follow the mountain ridgelines') && viewSource.includes('Dark sea stacks and a pale surf line'), '지역 랜드마크는 암문·눈 덮인 봉우리·파도선을 별도 실루엣으로 표현')
assert(viewSource.includes('function createScenicTreePoints') && viewSource.includes('const scenicTreeMarkers'), '장식용 나무도 정해진 숲 군락을 따라 배치')
assert(viewSource.includes('function drawNatureMarker') && viewSource.includes('const insectSpecies') && viewSource.includes('const plantSpecies'), '곤충·식물의 형태를 그림자와 음영을 넣은 2.5D 도형으로 렌더링')

// Original wildlife art is used at a larger size and with depth/shadows.
assert(viewSource.includes('function drawAmbientRabbit') && viewSource.includes('function drawAmbientSquirrel') && viewSource.includes('drawAmbientRabbit(ctx, animal, time, moving, hop)'), '토끼·다람쥐는 단일 비트맵 대신 몸통·머리·귀·다리·꼬리가 따로 움직이는 관절형 드로잉')
assert(viewSource.includes('function drawDeerRig') && viewSource.includes('drawDeerRig(ctx, animationTimeRef.current + node.x * 120') && !viewSource.includes('const deerH = 55'), '사슴은 목·머리·뿔·네 다리를 분리한 절차적 애니메이션으로 렌더링')
assert(viewSource.includes("function deerVisualMotion(node: GameState['nodes'][number], time: number, nearbyCompanion?: Point)") && viewSource.includes('const wanderX = node.x + xWave * 1.05') && viewSource.includes('const wanderY = node.y + yWave * .42') && viewSource.includes('const bondBlend') && viewSource.includes('const bondedClose'), '일반 사슴은 원래 관찰 지점을 유지하면서 초지 안에서 실제로 천천히 배회')
assert(viewSource.includes('deerMotion?.screenDx') && viewSource.includes('deerMotion?.screenDy') && viewSource.includes('applyCreatureHeading(ctx, deerMotion?.screenDx ?? 1, deerMotion?.screenDy ?? 0)') && viewSource.includes('deerMotion?.stride') && viewSource.includes('deerMotion?.bob'), '사슴 그림 전체를 실제 화면 이동 벡터에 맞춰 회전시키고 걸음·몸 흔들림을 동기화')
assert(viewSource.includes('function drawBirdRig') && viewSource.includes('function drawButterflyRig') && viewSource.includes('drawBirdRig(ctx, animationTimeRef.current + bird.phase * 28') && viewSource.includes('drawButterflyRig(ctx, animationTimeRef.current + phase * 17'), '새의 양쪽 날개와 나비의 네 날개가 각각 독립적으로 움직이는 애니메이션')
assert(viewSource.includes('const bondedPerch = marker.bonded') && viewSource.includes('const bondedTarget = nearbyCompanion') && viewSource.includes('bondedPerch'), '친해진 새는 곁에 내려앉고 나비·포유류는 가까이 다가와 머무름')
assert(viewSource.includes('function drawLivingGarden') && viewSource.includes('const seasonalBloom') && viewSource.includes('const morningDew') && viewSource.includes('pollinatorSeason') && viewSource.includes('flowerArt?.complete'), '정원은 계절·성장·돌봄에 따라 꽃·열매·이슬·수분 곤충이 달라짐')

// Materials and construction must be earned, and the build must take time.
let economy = world.newGame(8821)
assert(economy.nodes.filter((node) => node.kind === 'tree').length > 115, '나무 군락 확장 후 채집용 나무가 맵 전역에 더 넉넉히 생성')
assert(economy.nodes.filter((node) => node.kind === 'fiber').length > 35, '돌도끼를 쓰는 풀 자원이 여러 군락으로 넉넉히 생성')
assert(economy.nodes.filter((node) => node.kind === 'stone').length > 40, '확장된 노두 군락에 채집용 돌 자원이 더 넉넉히 생성')
assert(economy.nodes.filter((node) => node.kind === 'fiber').length > 60, '풀·섬유 채집 군락이 맵 여러 곳에 충분히 생성')
const stoneHarvestTarget = economy.nodes.find((node) => node.kind === 'stone' && node.amount > 0)
assert(Boolean(stoneHarvestTarget), '돌도끼로 채집할 돌 노두 존재')
const treeRespawnProbe = { ...economy, day: 5, tick: 6 * world.TICKS_PER_DAY - 1, nodes: economy.nodes.map((node) => node.id === economy.nodes.find((item) => item.kind === 'tree')?.id ? { ...node, amount: 0 } : node) }
const treeRespawned = world.tickGame(treeRespawnProbe, 1)
assert(treeRespawned.day === 6 && treeRespawned.nodes.find((node) => node.id === treeRespawnProbe.nodes.find((item) => item.kind === 'tree')?.id)?.amount > 0, '나무는 풀보다 느린 6일 주기로 재생')
const stoneRespawnProbe = { ...economy, day: 11, tick: 12 * world.TICKS_PER_DAY - 1, nodes: economy.nodes.map((node) => node.id === economy.nodes.find((item) => item.kind === 'stone')?.id ? { ...node, amount: 0 } : node) }
const stoneRespawned = world.tickGame(stoneRespawnProbe, 1)
assert(stoneRespawned.day === 12 && stoneRespawned.nodes.find((node) => node.id === stoneRespawnProbe.nodes.find((item) => item.kind === 'stone')?.id)?.amount > 0, '돌은 풀과 나무보다 느린 12일 주기로 재생')
const hutCost = world.BUILDINGS.find((item) => item.kind === 'hut').cost
assert(economy.stock.wood < hutCost.wood && economy.stock.fiber < hutCost.fiber, '새 마을 시작 재료만으로는 움집을 즉시 건설할 수 없음')
assert(!world.canBuild(economy, 'hut'), '초기 재료로 움집 건설 차단')
const fiberSource = economy.nodes.find((item) => item.kind === 'fiber' && item.amount > 0)
assert(Boolean(fiberSource), '시작 마을 근처에 채집할 풀·섬유가 생성')
for (const kind of ['tree', 'stone']) {
  const requiredNode = economy.nodes.find((item) => item.kind === kind && item.amount > 0)
  assert(Boolean(requiredNode), `${kind} 자원 노드 존재`)
  const noToolOrder = world.orderGather(economy, 'aru', requiredNode.id)
  const selectedWithoutTool = noToolOrder.units.find((unit) => unit.id === 'aru')
  assert(selectedWithoutTool?.order === 'gather' && selectedWithoutTool.manualGather === true && selectedWithoutTool.gatheringStarted === false, `${kind} 대상은 선택할 수 있지만 돌도끼 없이 작업은 시작되지 않음`)
}
assert(world.canCraftStoneAxe(economy), '초기 자원은 돌도끼를 한 번 만들 수 있게 준비')
const blockedGather = world.orderGather(economy, 'aru', fiberSource.id)
assert(blockedGather.units.find((unit) => unit.id === 'aru')?.order === 'gather' && blockedGather.units.find((unit) => unit.id === 'aru')?.manualGather === true && blockedGather.units.find((unit) => unit.id === 'aru')?.gatheringStarted === false, '도끼가 없어도 자원 대상은 지정되지만 직접 도구를 만들기 전까지 채집은 시작되지 않음')
const legacyToolSave = { ...economy, stoneAxeDurability: undefined, stoneAxeCraftCount: undefined, toolTutorialCompleted: undefined, stock: { ...economy.stock, wood: 0, stone: 0, fiber: 0 } }
globalThis.window = { localStorage: { getItem: () => JSON.stringify(legacyToolSave), setItem: () => {} } }
const migratedToolSave = world.loadGame()
assert(migratedToolSave.stock.wood >= 2 && migratedToolSave.stock.stone >= 1 && migratedToolSave.stock.fiber >= 1 && migratedToolSave.stoneAxeDurability === 0, '구버전 저장에도 첫 돌도끼 제작용 재료를 한 번 지급')
const noToolTree = economy.nodes.find((node) => node.kind === 'tree' && node.amount > 0)
const noToolTick = world.tickGame({
  ...economy,
  calmScene: true,
  units: economy.units.map((unit) => unit.id === 'aru' ? { ...unit, x: noToolTree.x - 1, y: noToolTree.y, targetId: noToolTree.id, order: 'gather', progress: 0, path: [] } : unit),
}, 3)
assert(noToolTick.nodes.find((node) => node.id === noToolTree.id)?.amount > 0 && noToolTick.stock.wood === economy.stock.wood, '자동·이전 명령도 도끼 없이 실제 채집을 할 수 없음')
let axeVillage = world.craftStoneAxe(economy)
assert(axeVillage.stoneAxeDurability === world.STONE_AXE_MAX_DURABILITY && axeVillage.toolTutorialCompleted, '첫 돌도끼 제작은 튜토리얼을 완료하고 내구도 24를 설정')
assert(axeVillage.stock.wood === economy.stock.wood - 2 && axeVillage.stock.stone === economy.stock.stone - 1 && axeVillage.stock.fiber === economy.stock.fiber - 1, '돌도끼는 나무 2·돌 1·풀 1을 소비')
const treeTarget = axeVillage.nodes.find((item) => item.kind === 'tree' && item.amount > 0)
const treeBefore = axeVillage.stock.wood
const treeHarvest = world.tickGame({
  ...axeVillage,
  calmScene: true,
  units: axeVillage.units.map((unit) => unit.id === 'aru' ? { ...unit, x: treeTarget.x - 1, y: treeTarget.y, targetId: treeTarget.id, order: 'gather', progress: 0, path: [] } : unit),
}, 3)
assert(treeHarvest.nodes.find((item) => item.id === treeTarget.id)?.amount === 0 && treeHarvest.stock.wood === treeBefore + 4, '나무를 채집하면 나무 그림이 사라지고 목재 4개를 얻음')
const manualGatherOrder = world.orderGather(axeVillage, 'aru', treeTarget.id)
const manualGatherReady = {
  ...manualGatherOrder,
  calmScene: true,
  units: manualGatherOrder.units.map((unit) => unit.id === 'aru' ? { ...unit, x: treeTarget.x - 1, y: treeTarget.y, path: [] } : unit),
}
const manualGatherWaiting = world.tickGame(manualGatherReady, 3)
assert(manualGatherWaiting.nodes.find((item) => item.id === treeTarget.id)?.amount > 0 && manualGatherWaiting.stock.wood === treeBefore, '아루가 자원에 도착해도 플레이어가 행동을 누르기 전에는 채집하지 않음')
const manualGatherStarted = world.startGathering(manualGatherWaiting, 'aru')
assert(manualGatherStarted.units.find((unit) => unit.id === 'aru')?.gatheringStarted === true, '채집 버튼을 누르면 도구 사용 동작을 시작')
const manualGatherInProgress = world.tickGame(manualGatherStarted, 2)
assert(manualGatherInProgress.nodes.find((item) => item.id === treeTarget.id)?.amount > 0 && manualGatherInProgress.stock.wood === treeBefore, '채집 동작은 진행 시간이 지나야 자원 획득')
const manualGatherComplete = world.tickGame(manualGatherInProgress, 1)
assert(manualGatherComplete.nodes.find((item) => item.id === treeTarget.id)?.amount === 0 && manualGatherComplete.stock.wood === treeBefore + 4, '사용자 입력 후 작업이 완료되면 나무 4개를 획득')
const stoneTarget = axeVillage.nodes.find((item) => item.kind === 'stone' && item.amount > 0)
const stoneBefore = axeVillage.stock.stone
const stoneHarvest = world.tickGame({
  ...axeVillage,
  calmScene: true,
  units: axeVillage.units.map((unit) => unit.id === 'aru' ? { ...unit, x: stoneTarget.x - 1, y: stoneTarget.y, targetId: stoneTarget.id, order: 'gather', progress: 0, path: [] } : unit),
}, 3)
assert(stoneHarvest.nodes.find((item) => item.id === stoneTarget.id)?.amount === 0 && stoneHarvest.stock.stone === stoneBefore + 2, '돌을 채집하면 돌 노두가 사라지고 돌 2개를 얻음')
let fiberHarvest = {
  ...axeVillage,
  calmScene: true,
  selectedUnit: 'aru',
  units: axeVillage.units.map((unit) => unit.id === 'aru'
    ? { ...unit, x: fiberSource.x + 1, y: fiberSource.y, path: [], targetId: fiberSource.id, order: 'gather', progress: 0, companionTask: undefined }
    : unit),
}
const fiberBefore = fiberHarvest.stock.fiber
const axeBefore = fiberHarvest.stoneAxeDurability
fiberHarvest = world.tickGame(fiberHarvest, 3)
assert(fiberHarvest.stock.fiber === fiberBefore + 3, '풀 자원 채집은 섬유 재고를 증가')
assert(fiberHarvest.nodes.find((item) => item.id === fiberSource.id)?.amount === 0, '풀을 채집하면 해당 풀 오브젝트가 지도에서 사라짐')
assert(fiberHarvest.stoneAxeDurability === axeBefore - 1, '풀 채집 한 번에 돌도끼 내구도가 1 감소')
const depletedFiber = { ...fiberHarvest, day: 1, tick: world.TICKS_PER_DAY - 1 }
const regrownFiber = world.tickGame(depletedFiber, 1)
assert(regrownFiber.day === 2 && regrownFiber.nodes.find((item) => item.id === fiberSource.id)?.amount > 0, '풀은 이틀 뒤 먼저 다시 자람')
const brokenAxe = { ...fiberHarvest, stoneAxeDurability: 1 }
const brokenUnit = brokenAxe.units.find((unit) => unit.id === 'aru')
const secondFiber = brokenAxe.nodes.find((item) => item.kind === 'fiber' && item.amount > 0 && item.id !== fiberSource.id)
if (secondFiber) {
  const brokenHarvest = world.tickGame({
    ...brokenAxe,
    units: brokenAxe.units.map((unit) => unit.id === 'aru' ? { ...unit, x: secondFiber.x + 1, y: secondFiber.y, path: [], targetId: secondFiber.id, order: 'gather', progress: 0 } : unit),
  }, 3)
  assert(brokenHarvest.stoneAxeDurability === 0 && brokenHarvest.log.some((entry) => entry.includes('돌도끼가 오래 사용되어 부러졌어요')), '마지막 내구도 사용 후 돌도끼가 부러지고 교체 안내')
}
let workInProgress = world.newGame(8822)
const builderUnit = workInProgress.units.find((unit) => unit.id === 'aru')
const unfinishedHut = { id: 'test-hut-in-progress', kind: 'hut', x: builderUnit.x + 1, y: builderUnit.y, progress: 0 }
workInProgress = {
  ...workInProgress,
  calmScene: true,
  buildings: [...workInProgress.buildings, unfinishedHut],
  units: workInProgress.units.map((unit) => unit.id === 'aru'
    ? { ...unit, targetId: unfinishedHut.id, order: 'build', progress: 0, path: [], companionTask: undefined }
    : unit),
}
workInProgress = world.tickGame(workInProgress, 2)
assert(workInProgress.buildings.find((item) => item.id === unfinishedHut.id).progress === 6, '움집은 재료를 확보해도 시뮬레이션 작업 시간이 지나야 완성')
assert(viewSource.includes('const builderState = game.creativeMode ? { ...game, creativeMode: false } : game'), '오래된 저장의 무료 꾸미기 플래그가 재료 비용을 우회하지 못함')
assert(viewSource.includes('const gardenState = game.creativeMode ? { ...game, creativeMode: false } : game'), '정원도 실제 재료가 필요')
assert(viewSource.includes('건설') && viewSource.includes('Math.round(building.progress)') && viewSource.includes('건설 ${Math.round(building.progress)}%'), '공사 중 건물에는 비계와 진행률 표시')
assert(viewSource.includes('kid-material-stock') && viewSource.includes('materialCostText(definition.cost)'), '꾸미기 메뉴에 현재 자원과 건물별 필요 재료 표시')

// Visiting a completed building creates a unique event once, and repeats remain gentle.
let visitTest = world.newGame(8823)
const completedVisitHut = { id: 'visit-hut-test', kind: 'hut', x: world.MAP_HOME_OFFSET_X + 12, y: world.MAP_HOME_OFFSET_Y + 12, progress: 100 }
visitTest = { ...visitTest, buildings: [...visitTest.buildings, completedVisitHut] }
const firstVisit = world.recordBuildingVisit(visitTest, completedVisitHut.id)
assert(firstVisit.visitedBuildings.includes(completedVisitHut.id), '건물 첫 방문을 저장')
const visitLogCount = firstVisit.log.length
const secondVisit = world.recordBuildingVisit(firstVisit, completedVisitHut.id)
assert(secondVisit.visitedBuildings.length === firstVisit.visitedBuildings.length && secondVisit.log.length === visitLogCount, '건물 재방문에서 첫 발견 보상을 중복 실행하지 않음')
assert(viewSource.includes('building-encounter-backdrop') && viewSource.includes('buildingVisitText'), '완성 건물에 도착하면 장소별 이야기 팝업')
assert(viewSource.includes('pendingBuildingVisitRef.current') && viewSource.includes('recordBuildingVisit'), '건물로 걸어가 도착했을 때 방문 이벤트가 발생')

// Controls: keyboard on PC, drag/zoom on mouse, joystick and two-finger camera gestures on mobile.
assert(viewSource.includes("pressed.has('w')") && viewSource.includes("pressed.has('a')") && viewSource.includes("pressed.has('s')") && viewSource.includes("pressed.has('d')"), 'PC WASD 이동')
assert(viewSource.includes('function handleJoystickPointerDown') && viewSource.includes('joystickRef.current'), '모바일 가상 조이스틱 이동')
assert(viewSource.includes('gatherActionRef') && viewSource.includes('gatherCard.style.left') && viewSource.includes('gatherCard.style.top'), '채집 조작 패널은 화면 구석이 아니라 선택한 자원 옆에 표시')
assert(viewSource.includes('Math.abs(p.x - wx) <= 72') && viewSource.includes('wy >= p.y - 142'), '나무는 작은 밑동이 아니라 눈에 보이는 수관 전체를 눌러 선택 가능')
assert(viewSource.includes('needsAxe ? \'🪓 돌도끼 만들기\' : actionLabel') && viewSource.includes('canCraftStoneAxe(game)'), '도끼가 없을 때도 나무 옆에서 바로 첫 돌도끼 제작 가능')
assert(viewSource.includes('cardinalDirection(rawX, rawY') && viewSource.includes('cardinalDirection(moveX, moveY)'), '조이스틱·키보드의 대각선 입력은 네 방향으로 스냅')
assert(world.cardinalDirection(1, 1).x === 1 && world.cardinalDirection(1, 1).y === 0, '오른쪽 위 대각선은 오른쪽으로만 이동')
assert(world.cardinalDirection(-1, 1).x === -1 && world.cardinalDirection(-1, 1).y === 0, '왼쪽 아래 대각선은 왼쪽으로만 이동')
assert(world.cardinalDirection(0, -1).x === 0 && world.cardinalDirection(0, -1).y === -1, '위쪽 입력은 위쪽으로만 이동')
assert(cssSource.includes('.joystick-direction.up') && cssSource.includes('.joystick-direction.right') && cssSource.includes('.joystick-direction.down') && cssSource.includes('.joystick-direction.left'), '모바일 이동 패드에 상하좌우 방향 표시')
assert(viewSource.includes('pinchStartRef.current = {') && viewSource.includes('centerX') && viewSource.includes('start.panX + centerX - start.centerX'), '모바일 두 손가락 줌과 시야 이동')
assert(viewSource.includes('cameraDragRef.current') && viewSource.includes('cameraPanRef.current.x += dx'), 'PC 마우스 드래그로 시야 이동')
assert(viewSource.includes('function handleCanvasWheel') && viewSource.includes('function handleMinimapClick'), 'PC 휠 확대·축소와 미니맵 시야 전환')
assert(viewSource.includes('className="game-minimap"') && viewSource.includes('className="mobile-joystick"'), '전체 맵 미니맵과 모바일 조이스틱 UI 존재')
assert(cssSource.includes('.game-minimap') && cssSource.includes('background: rgba(23, 34, 27, .98)') && cssSource.includes('.mobile-joystick'), '미니맵 불투명 배경과 조이스틱 스타일 지정')

// Calm-scene companions occasionally exchange a short line without taking over player orders.
let calmSocial = world.newGame(77421)
calmSocial = {
  ...calmSocial,
  calmScene: true,
  companionAutonomy: false,
  tick: 8,
  units: calmSocial.units.map((unit) => unit.id === 'aru' || unit.id === 'ara'
    ? { ...unit, path: [], targetId: null, order: 'idle', progress: 0, companionTask: null, companionNextIdleTick: 0 }
    : unit),
}
const calmSocialStarted = world.advanceCompanionMovement(calmSocial)
assert(calmSocialStarted.units.filter((unit) => unit.id === 'aru' || unit.id === 'ara').every((unit) => unit.companionTask === 'playful_chat' && Boolean(unit.ambientText)), '기본 평온 모드에서 아루와 아라가 하루 한 번 짧은 대화를 나눔')
let calmSocialFinished = calmSocialStarted
for (let i = 0; i < 5; i += 1) calmSocialFinished = world.tickGame(calmSocialFinished, 1)
assert(calmSocialFinished.units.filter((unit) => unit.id === 'aru' || unit.id === 'ara').every((unit) => !unit.companionTask), '일상 대화는 정해진 시간이 지나면 자동으로 끝남')
assert(calmSocialFinished.companionActivities.some((item) => item.kind === 'playful_chat'), '짧은 대화가 동료 활동 기록에 남음')
assert(world.newGame(77421).companionAutonomy === false, '별도의 장기 자율 일정 설정을 켜지 않아도 평온 모드의 짧은 행동은 독립적으로 동작')
assert((world.newGame(77421).units.find((unit) => unit.id === 'aru')).companionNextIdleTick === undefined, '이전 저장 데이터와의 호환을 위해 자율 행동 대기값은 선택적 필드')
assert(viewSource.includes("unit.companionTask === 'wildlife_watch'") && viewSource.includes("unit.companionTask === 'flower_pause'") && viewSource.includes("unit.companionTask === 'playful_chat'"), '동물 관찰·들꽃 살펴보기·서로 장난치기 전용 행동과 표현이 렌더링됨')
assert(source.includes('function nearbyCalmNatureSpot') && source.includes('routeAdjacent(unit, deer, state)'), '주변 들꽃 지점과 사슴에 실제 이동 경로를 지정')
assert(source.includes('companionNextIdleTick: state.tick + 36') && source.includes('const chattedToday = state.companionActivities.some'), '짧은 행동 사이에 충분한 휴식과 하루 한 번의 짝 대화 간격을 둠')
assert(viewSource.includes("const retreating = !bonded && ((animal.species === 'rabbit' && companionDistance < 4.8)") && viewSource.includes("(animal.species === 'squirrel' && companionDistance < 1.6))") && viewSource.includes('const observing = bondedNear || (animal.species === \'squirrel\' && companionDistance < 5.8') && viewSource.includes('const bondedTarget = nearbyCompanion'), '친구가 되기 전에는 거리를 두고 친해진 뒤에는 가까이 머무름') 
assert(viewSource.includes('const wildlifeLookDirection = nearestWildlife') && viewSource.includes('wildlifeLookDirection < 0 ? \'look-left\' : \'look-right\''), '아루와 아라는 가까운 야생동물 쪽으로 시선을 돌림')
assert(viewSource.includes("current.units.filter((unit) => unit.id !== 'player'") && source.includes("unit.id !== 'aru' && unit.id !== 'ara' && unit.id !== 'player'"), '플레이어를 제외한 마을 주민도 화면에 나타나고 평온한 일상에 참여')
assert(viewSource.includes('drawAmbientAnimal(ctx, animal, animationTimeRef.current, worldArtRef.current[animal.species], nearbyCompanion, bonded)') && viewSource.includes('const bondedNear = bonded && Boolean(nearbyCompanion)') && viewSource.includes('drawAmbientSquirrel(ctx, animal, time, moving, bondedNear)'), '야생동물 반응은 캐릭터의 보간된 실제 위치를 기준으로 렌더링')
assert(viewSource.includes('const startledBird = isFlyingBird && companionDistance < 3.8') && viewSource.includes('time / (bondedPerch ? 760 : startledBird ? 105 : 300)') && viewSource.includes('startledBird && !bondedPerch'), '새는 가까이 온 방문객에 반응하고 친해지면 편안히 내려앉음')
assert(viewSource.includes('const flutteringButterfly = isFlyingButterfly && companionDistance < 5.2') && viewSource.includes('flutteringButterfly ? 7.2 : 4.2'), '나비는 캐릭터 주변에서 더 빠르고 크게 날갯짓')
assert(viewSource.includes('const markerBefore = iso(...Object.values(natureMarkerPosition(marker, animationTimeRef.current - 150)) as [number, number])') && viewSource.includes('const markerAfter = iso(...Object.values(natureMarkerPosition(marker, animationTimeRef.current + 150)) as [number, number])') && viewSource.includes('const movementVector = { x: markerAfter.x - markerBefore.x, y: markerAfter.y - markerBefore.y }'), '야생동물의 실제 궤적을 화면 좌표로 투영해 진행 방향 벡터를 계산')
assert(viewSource.includes('function applyCreatureHeading(ctx: CanvasRenderingContext2D, screenDx: number, screenDy: number)') && viewSource.includes('ctx.rotate(facingLeft ? -pitch : pitch)') && viewSource.includes('applyCreatureHeading(ctx, movementVector.x, movementVector.y)'), '새·나비·포유류의 그림 전체가 가로·세로 이동 방향에 맞춰 회전하고 좌우 반전')
assert(viewSource.includes("species === 'goldenTurtle' || species === 'giantSalamander'") && viewSource.includes('applyCreatureHeading(ctx, movementVector.x, movementVector.y)'), '거북·도롱뇽·물고기·개구리·전갈·여우·오리도 이동 방향에 맞춰 회전')
assert(viewSource.includes('for (let sample = 0; sample < 2; sample += 1)') && viewSource.includes('Two jittered samples per habitat cell') && viewSource.includes('const coverCell = 3') && viewSource.includes('const floor = seeded(current.seed, x, y, 5611)'), '낮은 식생은 촘촘한 군락으로 보강하고 숲 바닥에도 타일 단위 하층 식생 추가')
assert(viewSource.includes('const alertMammal = mammalSpecies.includes(species) && companionDistance < (marker.bonded ? 8 : 5.5)') && viewSource.includes('const step = alertMammal ? 0'), '사슴·수달·여우 등 포유류는 캐릭터를 발견하면 잠시 걸음을 멈춤')
assert(viewSource.includes('const birdBefore = ambientBirdPosition(current.seed, i, animationTimeRef.current - 140).screen') && viewSource.includes('applyCreatureHeading(ctx, birdAfter.x - birdBefore.x, birdAfter.y - birdBefore.y)'), '마을 하늘을 지나는 새도 실제 비행 방향에 맞춰 몸을 회전')
assert(viewSource.includes('const headingX = retreating ? awayX') && viewSource.includes('applyCreatureHeading(ctx, headingX * TILE_W, headingY * DEPTH_STEP)'), '토끼·다람쥐도 이동하거나 방문객에게 다가설 때 방향을 함께 전환')
assert(viewSource.includes('} else if (terrain === \'forest\') {') && viewSource.includes('const fronds = floor > .72 ? 7 : 5') && viewSource.includes('if (detail > .10)'), '숲 바닥과 초원 타일 자체에 불규칙한 풀·잎 디테일을 채워 넓은 공터를 줄임')
assert(viewSource.includes('...natureMarkers') && viewSource.includes('const nearbyWildlife = ['), '아루와 아라의 시선은 토끼·다람쥐뿐 아니라 주변 새·나비·포유류도 인식')

assert(viewSource.includes('const flockPulse = startledBird && nearbyCompanion') && viewSource.includes('birdDriftX') && viewSource.includes('birdLift'), '가까운 새들은 방문객에게 함께 반응하는 동조된 비행 움직임')
assert(viewSource.includes('const orbitBlend = orbitProximity * orbitProximity * (3 - 2 * orbitProximity)') && viewSource.includes('const orbitTarget = nearbyCompanion'), '나비는 캐릭터 근처에서 부드럽게 원을 그리며 이동')
assert(viewSource.includes('const alertTilt = alertMammal') && viewSource.includes('ctx.rotate(alertTilt)'), '사슴·수달·여우·산고양이는 가까운 방문객을 향해 고개를 듦')

// Other residents take calm strolls without entering resource work or breaking the player's pause.
let quietResidentVillage = world.newGame(88248)
const quietResidentTemplate = quietResidentVillage.units.find((unit) => unit.id === 'aru')
quietResidentVillage = {
  ...quietResidentVillage,
  tick: 12,
  units: [
    ...quietResidentVillage.units.map((unit) => unit.id === 'aru' || unit.id === 'ara'
      ? { ...unit, companionNextIdleTick: 100 }
      : unit),
    {
      ...quietResidentTemplate,
      id: 'villager-calm-walk',
      name: '마을 친구',
      x: world.MAP_HOME_OFFSET_X + 13,
      y: world.MAP_HOME_OFFSET_Y + 11,
      path: [],
      targetId: null,
      order: 'idle',
      progress: 0,
      ageDays: 200,
      lifeStage: 'adult',
      role: 'general',
      autonomous: false,
      companionTask: undefined,
      companionTaskTarget: undefined,
      companionNextIdleTick: 0,
      ambientText: undefined,
      ambientUntilTick: undefined,
    },
  ],
}
const residentScheduledVillage = world.advanceCompanionMovement(quietResidentVillage)
const residentOnWalk = residentScheduledVillage.units.find((unit) => unit.id === 'villager-calm-walk')
assert(Boolean(residentOnWalk?.path.length) && residentOnWalk?.order === 'move' && Boolean(residentOnWalk?.ambientText), '평온 모드에서도 다른 성인 주민이 숲·정원·모닥불로 짧은 산책을 시작')
const residentAfterStep = world.tickGame(residentScheduledVillage, 1).units.find((unit) => unit.id === 'villager-calm-walk')
assert(Boolean(residentAfterStep) && (residentAfterStep.x !== residentOnWalk.x || residentAfterStep.y !== residentOnWalk.y), '다른 주민의 산책 경로는 매일 시뮬레이션 틱에 실제로 한 걸음씩 이동')

console.log('계획된 월드 배치·입체 생물·채집/건설·건물 이벤트·PC/모바일 조작 검사 통과')

