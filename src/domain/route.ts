import type { RouteLeg, RouteQuote, TravelMode } from '@/domain/types'

/**
 * 駅すぱあと（有料版）の代わりに使う経路テーブル。
 * 新幹線・特急・指定席は区間 50km 以上、飛行機は空港間 700km 以上だけを候補にする。
 * 繁閑料金は見ない。片道の鉄道営業キロが 601km 以上なら往復割引（1割引）を鉄道運賃へかける。
 * 金額は普通指定席のきっぷ料金に寄せた固定値で、判定日 12:00 出発という条件の代替。
 */

interface Station {
  id: string
  name: string
  prefecture: string
}

interface RawEdge {
  a: string
  b: string
  km: number
  minutes: number
  mode: TravelMode
  fare: number
}

const STATIONS: readonly Station[] = [
  { id: 'kamiyacho', name: '神谷町', prefecture: '東京都' },
  { id: 'tokyo', name: '東京', prefecture: '東京都' },
  { id: 'yokohama', name: '横浜', prefecture: '神奈川県' },
  { id: 'omiya', name: '大宮', prefecture: '埼玉県' },
  { id: 'chiba', name: '千葉', prefecture: '千葉県' },
  { id: 'kashiwa', name: '柏', prefecture: '千葉県' },
  { id: 'hachioji', name: '八王子', prefecture: '東京都' },
  { id: 'takasaki', name: '高崎', prefecture: '群馬県' },
  { id: 'sendai', name: '仙台', prefecture: '宮城県' },
  { id: 'morioka', name: '盛岡', prefecture: '岩手県' },
  { id: 'shizuoka', name: '静岡', prefecture: '静岡県' },
  { id: 'nagoya', name: '名古屋', prefecture: '愛知県' },
  { id: 'kanazawa', name: '金沢', prefecture: '石川県' },
  { id: 'niigata', name: '新潟', prefecture: '新潟県' },
  { id: 'kyoto', name: '京都', prefecture: '京都府' },
  { id: 'shin_osaka', name: '新大阪', prefecture: '大阪府' },
  { id: 'osaka', name: '大阪', prefecture: '大阪府' },
  { id: 'kobe', name: '三ノ宮', prefecture: '兵庫県' },
  { id: 'himeji', name: '姫路', prefecture: '兵庫県' },
  { id: 'nara', name: '奈良', prefecture: '奈良県' },
  { id: 'otsu', name: '大津', prefecture: '滋賀県' },
  { id: 'wakayama', name: '和歌山', prefecture: '和歌山県' },
  { id: 'okayama', name: '岡山', prefecture: '岡山県' },
  { id: 'hiroshima', name: '広島', prefecture: '広島県' },
  { id: 'hakata', name: '博多', prefecture: '福岡県' },
  { id: 'sapporo', name: '札幌', prefecture: '北海道' },
  { id: 'naha', name: '那覇', prefecture: '沖縄県' },
  { id: 'hnd', name: '羽田空港', prefecture: '東京都' },
  { id: 'cts', name: '新千歳空港', prefecture: '北海道' },
  { id: 'oka', name: '那覇空港', prefecture: '沖縄県' },
  { id: 'itami', name: '伊丹空港', prefecture: '大阪府' },
  { id: 'fukuoka_ap', name: '福岡空港', prefecture: '福岡県' },
]

const EDGES: readonly RawEdge[] = [
  { a: 'kamiyacho', b: 'tokyo', km: 4, minutes: 15, mode: 'subway', fare: 180 },
  { a: 'tokyo', b: 'yokohama', km: 28, minutes: 25, mode: 'local', fare: 490 },
  { a: 'tokyo', b: 'omiya', km: 30, minutes: 28, mode: 'local', fare: 570 },
  { a: 'tokyo', b: 'chiba', km: 39, minutes: 45, mode: 'local', fare: 660 },
  { a: 'tokyo', b: 'kashiwa', km: 32, minutes: 40, mode: 'local', fare: 570 },
  { a: 'tokyo', b: 'hachioji', km: 47, minutes: 48, mode: 'local', fare: 830 },
  {
    a: 'tokyo',
    b: 'takasaki',
    km: 105,
    minutes: 50,
    mode: 'shinkansen',
    fare: 4980,
  },
  {
    a: 'tokyo',
    b: 'sendai',
    km: 351,
    minutes: 89,
    mode: 'shinkansen',
    fare: 11000,
  },
  {
    a: 'tokyo',
    b: 'morioka',
    km: 535,
    minutes: 125,
    mode: 'shinkansen',
    fare: 14720,
  },
  {
    a: 'tokyo',
    b: 'shizuoka',
    km: 180,
    minutes: 58,
    mode: 'shinkansen',
    fare: 6490,
  },
  {
    a: 'tokyo',
    b: 'nagoya',
    km: 366,
    minutes: 96,
    mode: 'shinkansen',
    fare: 11090,
  },
  {
    a: 'tokyo',
    b: 'kanazawa',
    km: 450,
    minutes: 155,
    mode: 'shinkansen',
    fare: 14380,
  },
  {
    a: 'tokyo',
    b: 'niigata',
    km: 334,
    minutes: 98,
    mode: 'shinkansen',
    fare: 10560,
  },
  {
    a: 'tokyo',
    b: 'kyoto',
    km: 513,
    minutes: 132,
    mode: 'shinkansen',
    fare: 13980,
  },
  {
    a: 'tokyo',
    b: 'shin_osaka',
    km: 553,
    minutes: 150,
    mode: 'shinkansen',
    fare: 14720,
  },
  {
    a: 'tokyo',
    b: 'okayama',
    km: 733,
    minutes: 190,
    mode: 'shinkansen',
    fare: 17160,
  },
  {
    a: 'tokyo',
    b: 'hiroshima',
    km: 894,
    minutes: 230,
    mode: 'shinkansen',
    fare: 19080,
  },
  {
    a: 'tokyo',
    b: 'hakata',
    km: 1175,
    minutes: 295,
    mode: 'shinkansen',
    fare: 23390,
  },
  { a: 'shin_osaka', b: 'osaka', km: 4, minutes: 5, mode: 'local', fare: 170 },
  { a: 'osaka', b: 'kobe', km: 33, minutes: 22, mode: 'local', fare: 430 },
  { a: 'osaka', b: 'nara', km: 48, minutes: 48, mode: 'local', fare: 820 },
  {
    a: 'osaka',
    b: 'himeji',
    km: 87,
    minutes: 32,
    mode: 'shinkansen',
    fare: 3280,
  },
  {
    a: 'osaka',
    b: 'wakayama',
    km: 64,
    minutes: 55,
    mode: 'limited',
    fare: 1320,
  },
  { a: 'osaka', b: 'kyoto', km: 42, minutes: 28, mode: 'local', fare: 580 },
  { a: 'kyoto', b: 'otsu', km: 10, minutes: 12, mode: 'local', fare: 240 },
  {
    a: 'osaka',
    b: 'hiroshima',
    km: 342,
    minutes: 90,
    mode: 'shinkansen',
    fare: 10340,
  },
  { a: 'tokyo', b: 'hnd', km: 19, minutes: 28, mode: 'local', fare: 510 },
  { a: 'osaka', b: 'itami', km: 14, minutes: 30, mode: 'local', fare: 450 },
  { a: 'sapporo', b: 'cts', km: 46, minutes: 37, mode: 'local', fare: 1150 },
  { a: 'naha', b: 'oka', km: 6, minutes: 12, mode: 'local', fare: 230 },
  {
    a: 'hakata',
    b: 'fukuoka_ap',
    km: 8,
    minutes: 10,
    mode: 'local',
    fare: 260,
  },
  { a: 'hnd', b: 'cts', km: 820, minutes: 95, mode: 'airplane', fare: 18500 },
  { a: 'hnd', b: 'oka', km: 1554, minutes: 165, mode: 'airplane', fare: 25600 },
  {
    a: 'hnd',
    b: 'fukuoka_ap',
    km: 888,
    minutes: 105,
    mode: 'airplane',
    fare: 20100,
  },
  {
    a: 'itami',
    b: 'cts',
    km: 1060,
    minutes: 100,
    mode: 'airplane',
    fare: 19200,
  },
  {
    a: 'itami',
    b: 'oka',
    km: 1180,
    minutes: 130,
    mode: 'airplane',
    fare: 22800,
  },
]

const KANSAI = new Set([
  '大阪府',
  '京都府',
  '兵庫県',
  '滋賀県',
  '奈良県',
  '和歌山県',
])

const MIN_EXPRESS_KM = 50
const MIN_FLIGHT_KM = 700
const ROUND_TRIP_KM = 601
const MINUTE_VALUE_YEN = 30

const stationById = new Map(STATIONS.map((station) => [station.id, station]))

interface Directed {
  to: string
  km: number
  minutes: number
  mode: TravelMode
  fare: number
}

function buildGraph(): Map<string, Directed[]> {
  const graph = new Map<string, Directed[]>()
  const push = (from: string, edge: Directed) => {
    const list = graph.get(from) ?? []
    list.push(edge)
    graph.set(from, list)
  }
  for (const edge of EDGES) {
    push(edge.a, {
      to: edge.b,
      km: edge.km,
      minutes: edge.minutes,
      mode: edge.mode,
      fare: edge.fare,
    })
    push(edge.b, {
      to: edge.a,
      km: edge.km,
      minutes: edge.minutes,
      mode: edge.mode,
      fare: edge.fare,
    })
  }
  return graph
}

const GRAPH = buildGraph()

export function stationName(id: string): string {
  return stationById.get(id)?.name ?? id
}

export function originStationId(prefecture: string): 'kamiyacho' | 'osaka' {
  return KANSAI.has(prefecture) ? 'osaka' : 'kamiyacho'
}

function edgeAllowed(edge: Directed): boolean {
  if (edge.mode === 'shinkansen' || edge.mode === 'limited') {
    return edge.km >= MIN_EXPRESS_KM
  }
  if (edge.mode === 'airplane') return edge.km >= MIN_FLIGHT_KM
  return true
}

interface PathState {
  id: string
  cost: number
  legs: RouteLeg[]
}

function search(fromId: string, toId: string): RouteLeg[] | null {
  const best = new Map<string, number>([[fromId, 0]])
  const queue: PathState[] = [{ id: fromId, cost: 0, legs: [] }]
  while (queue.length > 0) {
    queue.sort((left, right) => left.cost - right.cost)
    const current = queue.shift()
    if (!current) break
    const known = best.get(current.id)
    if (known !== undefined && known < current.cost) continue
    if (current.id === toId) return current.legs
    for (const edge of GRAPH.get(current.id) ?? []) {
      if (!edgeAllowed(edge)) continue
      const nextCost =
        current.cost + edge.fare + edge.minutes * MINUTE_VALUE_YEN
      const previous = best.get(edge.to)
      if (previous !== undefined && previous <= nextCost) continue
      best.set(edge.to, nextCost)
      queue.push({
        id: edge.to,
        cost: nextCost,
        legs: [
          ...current.legs,
          {
            fromId: current.id,
            toId: edge.to,
            fromName: stationName(current.id),
            toName: stationName(edge.to),
            km: edge.km,
            minutes: edge.minutes,
            mode: edge.mode,
            fare: edge.fare,
          },
        ],
      })
    }
  }
  return null
}

function emptyQuote(fromId: string, toId: string, found: boolean): RouteQuote {
  return {
    fromId,
    toId,
    found,
    legs: [],
    oneWayKm: 0,
    oneWayMinutes: 0,
    oneWayFare: 0,
    roundTripFare: 0,
    roundTripDiscount: false,
    airplaneKm: 0,
  }
}

export function quoteRoute(fromId: string, toId: string): RouteQuote {
  if (fromId === toId) return emptyQuote(fromId, toId, true)
  const legs = search(fromId, toId)
  if (!legs) return emptyQuote(fromId, toId, false)
  const oneWayFare = legs.reduce((sum, leg) => sum + leg.fare, 0)
  const oneWayKm = legs.reduce((sum, leg) => sum + leg.km, 0)
  const oneWayMinutes = legs.reduce((sum, leg) => sum + leg.minutes, 0)
  const airplaneKm = legs
    .filter((leg) => leg.mode === 'airplane')
    .reduce((sum, leg) => sum + leg.km, 0)
  const railFare = legs
    .filter((leg) => leg.mode !== 'airplane')
    .reduce((sum, leg) => sum + leg.fare, 0)
  const railKm = oneWayKm - airplaneKm
  const roundTripDiscount = railKm >= ROUND_TRIP_KM
  const airFare = oneWayFare - railFare
  const roundTripFare =
    (roundTripDiscount ? Math.round(railFare * 1.8) : railFare * 2) +
    airFare * 2
  return {
    fromId,
    toId,
    found: true,
    legs,
    oneWayKm,
    oneWayMinutes,
    oneWayFare,
    roundTripFare,
    roundTripDiscount,
    airplaneKm,
  }
}

export const STATION_OPTIONS: readonly Station[] = STATIONS.filter(
  (station) => !station.name.endsWith('空港'),
)

export const PREFECTURE_OPTIONS: readonly string[] = [
  '北海道',
  '宮城県',
  '岩手県',
  '群馬県',
  '埼玉県',
  '千葉県',
  '東京都',
  '神奈川県',
  '新潟県',
  '石川県',
  '静岡県',
  '愛知県',
  '滋賀県',
  '京都府',
  '大阪府',
  '兵庫県',
  '奈良県',
  '和歌山県',
  '岡山県',
  '広島県',
  '福岡県',
  '沖縄県',
]

export const ROUTE_RULES = {
  expressKm: MIN_EXPRESS_KM,
  flightKm: MIN_FLIGHT_KM,
  roundTripKm: ROUND_TRIP_KM,
  walkKmForTaxi: 1.2,
  fixedLodgingYen: 6800,
  lodgingDistanceKm: 50,
} as const
