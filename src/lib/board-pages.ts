import { layoutCodes, type Layout } from './preset-config'

type BoardPage = {
  path: string
  title: string
  english: string
  description: string
  heading: string
  detail: string
}

export const boardPages = {
  g: {
    path: '/boards/classic/', title: '經典舒爾特方格', english: 'Classic Schulte Grid',
    description: '在線上挑戰經典 5×5 舒爾特方格，從 1 找到 25。可改用 3×3 至 7×7 棋盤，也能生成 A4 練習單。',
    heading: '從 1 找到 25',
    detail: '每次開局都會重新排列數字。想熟悉視覺搜尋的節奏，可以先玩 3×3，再挑戰 5×5 或 7×7。主動記住下一兩個數字的位置，可以少掃一次棋盤。'
  },
  r: {
    path: '/boards/rings/', title: '旋轉圓環舒爾特方格', english: 'Rotating Ring Schulte Grid',
    description: '在同心圓環上依序找數字。預設 25 格，相鄰圓環反向旋轉，可設定速度、方向或關閉動態。',
    heading: '追蹤不同圈的數字',
    detail: '圓心維持原位，外側數字分布在同心圓環上。預設相鄰的圈反向轉動。試著先記住目標位於哪一圈，再跟著旋轉找它。可選 13 至 61 格。'
  },
  h: {
    path: '/boards/honeycomb/', title: '蜂巢舒爾特方格', english: 'Honeycomb Schulte Grid',
    description: '挑戰六角格交錯排列的蜂巢棋盤。可切換 7、19、37 或 61 格，適合比較不同的視覺搜尋路徑。',
    heading: '沿著六角格搜尋',
    detail: '蜂巢格子沿三個方向相接，鄰格沿斜線交錯排列。可以先從 19 格熟悉，由外往內掃視，再以 37 或 61 格挑戰同樣的搜尋節奏。'
  },
  p: {
    path: '/boards/polygon/', title: '不規則多邊形舒爾特方格', english: 'Voronoi Schulte Grid',
    description: '用 Voronoi 分割生成 12 至 50 個不規則格子，挑戰方形或圓形外框，依序找出打散的數字。',
    heading: '每局都是不同的多邊形',
    detail: '棋盤用 Voronoi 分割把平面切成相連的多邊形，每次開局的格子輪廓都會變化。可在自訂設定選擇方形或圓形外框，再用格子的邊界和整體輪廓協助定位。'
  },
  s: {
    path: '/boards/scatter/', title: '隨機散佈舒爾特方格', english: 'Random Scatter Schulte Grid',
    description: '在隨機散佈的圓形數字中依序找目標，可選 9 至 49 格，預設有緩慢漂移。',
    heading: '在散開的圓圈中找目標',
    detail: '數字分布在互不重疊的圓圈裡，圈與圈之間留有空間。預設會緩慢漂移。搜尋時可以先掃過一個區域，再追蹤移動中的下一個數字。'
  }
} satisfies Record<keyof typeof layoutCodes, BoardPage>

export function boardPageFor(layout: Layout) {
  const code = (Object.keys(boardPages) as (keyof typeof boardPages)[]).find(code => layoutCodes[code] === layout)
  return code && boardPages[code]
}

export function boardCodeForPath(path: string) {
  const normalized = path.endsWith('/') ? path : path+'/'
  return (Object.keys(boardPages) as (keyof typeof boardPages)[]).find(code => boardPages[code].path === normalized)
}
