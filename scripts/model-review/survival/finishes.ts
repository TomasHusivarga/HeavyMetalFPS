export const finishIds = ['stock', 'wax', 'noise', 'water', 'wood', 'access', 'gold'] as const
export type FinishId = (typeof finishIds)[number]

type Metal = 'iron' | 'edge' | 'chrome'
type Finish = {
  name: string
  colors: Record<Metal, string>
  swatch: string
  highlight?: string
}

export const finishParts: Record<string, Metal> = {
  Frame_iron: 'iron',
  Frame_edge: 'edge',
  Hammer_edge: 'edge',
  Drum_iron: 'iron',
  Drum_edge: 'edge',
  Drum_chrome: 'chrome',
  Yoke_iron: 'iron',
  Yoke_edge: 'edge',
}

export const finishes: Record<FinishId, Finish> = {
  stock: {
    name: 'Stock',
    colors: { iron: '#433d40', edge: '#918980', chrome: '#867f79' },
    swatch: '#918980',
  },
  wax: {
    name: 'Hot Wax',
    colors: { iron: '#b33b13', edge: '#ffc16a', chrome: '#502320' },
    swatch: '#f16a23',
    highlight: '#884622',
  },
  noise: {
    name: 'White Noise',
    colors: { iron: '#b5c8d1', edge: '#536d84', chrome: '#d3ecf2' },
    swatch: '#d3ecf2',
    highlight: '#425e79',
  },
  water: {
    name: 'Blackwater',
    colors: { iron: '#0e2833', edge: '#56c3b4', chrome: '#19646d' },
    swatch: '#56c3b4',
    highlight: '#22696b',
  },
  wood: {
    name: 'Bloodwood',
    colors: { iron: '#681322', edge: '#c6916a', chrome: '#a02632' },
    swatch: '#c43848',
    highlight: '#743335',
  },
  access: {
    name: 'All Access',
    colors: { iron: '#14274c', edge: '#37ccff', chrome: '#e7ca91' },
    swatch: '#188aff',
    highlight: '#1774d4',
  },
  gold: {
    name: 'Last Press',
    colors: { iron: '#ba7420', edge: '#ffe49a', chrome: '#efb73b' },
    swatch: '#efb73b',
    highlight: '#98672b',
  },
}
