import type { CargoSpawn, Gear, Progress, Weapon } from './types'

type Slot = 'Special' | 'Ammunition' | 'Module' | 'Permanent' | 'Pickup'
interface Item {
  name: string
  price: number
  description: string
  slot: Slot
}

const item = (slot: Slot, name: string, price: number, description: string): Item =>
  ({ slot, name, price, description })

/** The order of purchasable equipment is the Trading Post's display order. */
export const gear: Record<Gear, Item> = {
  homing: item('Special', 'Homing Missiles', 400, 'Launch missiles that track nearby enemies.'),
  anti: item('Special', 'Anti-Gravity', 1000, 'Toggle gravity off. Uses weapon energy while active.'),
  smart: item('Special', 'Smart Bombs', 2500, 'Blast enemies across the screen.'),
  timed: item('Special', 'Time Bombs', 150, 'Drop a charge that explodes after a short delay.'),
  star: item('Special', 'Star Bullets', 400, 'Release a star that fires on passing enemies.'),
  multi: item('Special', 'Multi-Warhead Missiles', 400, 'Launch a tracking missile that can hit multiple targets.'),
  bullets: item('Ammunition', 'Titanium Bullet Pack', 800, 'Double your main cannon’s damage.'),
  powerBullets: item('Ammunition', 'Military Bullet System', 1600, 'Triple your main cannon’s damage.'),
  superShield: item('Module', 'Super Shields', 500, 'Double the strength of your shields.'),
  killer: item('Module', 'Momentum Killer', 800, 'Release thrust to brake in midflight.'),
  engine: item('Module', 'Efficient Engines', 500, 'Cut fuel use in half when thrusting or boosting.'),
  double: item('Module', 'Double Strength Thrusters', 1000, 'Increase lift for heavy loads and strong gravity.'),
  map: item('Permanent', 'Mapping Device', 1500, 'Pause and press Select to view the terrain.'),
  navigator: item('Permanent', 'Super Mapping Device', 5000, 'Show cargo and wormholes on the planetary map.'),
  nippon: item('Permanent', 'Nippon Sports Jetpod', 10000, 'Fire faster and tow small wormholes.'),
  italian: item('Permanent', 'Italian Racing Jetpod', 25000, 'Fire at top speed and fly through small wormholes.'),
  shield: item('Permanent', 'Shields', 0, 'Press Down to raise shields and release cargo. Up lowers them.'),
  booster: item('Permanent', 'Boosters', 0, 'Hold Select while thrusting for extra lift.'),
  life: item('Pickup', 'Spare Pod', 0, 'Fly into it in your spacesuit to recover a pod.'),
  fuel: item('Pickup', 'Fuel Tank', 0, 'Replenish your pod’s fuel supply.'),
}

const equipment: Gear[] = [
  'homing', 'anti', 'smart', 'timed', 'star', 'multi', 'bullets', 'powerBullets',
  'superShield', 'killer', 'engine', 'double',
]
const firstShop: Partial<Record<Gear, number>> = {
  homing: 2, timed: 2, bullets: 2, engine: 2,
  anti: 4, multi: 4, superShield: 4,
  star: 8, killer: 8, double: 8,
  smart: 10, powerBullets: 10,
}

export function newProgress(): Progress {
  return {
    planet: 1, lives: 4, score: 1000, money: 1000, parts: [], crystals: 0,
    owned: {}, equipped: [], pod: 'standard', weapon: null, ammo: 100,
  }
}

/** Departure and warp destinations both grant the components of skipped planets.
 * Urownd fills the eleventh socket in place of Shankoo. */
export function advance(p: Progress, destination: number) {
  if (!Number.isInteger(destination) || destination < 1 || destination > 13)
    throw new RangeError('Unknown planet')
  p.planet = destination
  p.parts = Array.from({ length: destination === 13 ? 10 : destination - 1 }, (_, i) => i + 1)
}

/** The HUD points and the Trading Post balance are the same six-digit account. */
export function awardPoints(p: Progress, amount: number) {
  p.score = p.money = Math.max(0, p.score + Math.trunc(amount)) % 1_000_000
}

const count = (p: Progress, g: Gear) => (p.owned[g] ?? 0) + Number(p.equipped.includes(g))

/** The shop is indexed by the approaching planet. Map and pod shops alternate. */
export function stock(p: Progress): Gear[] {
  if (p.planet < 2 || p.planet > 12 || p.planet % 2) return []
  const items = equipment.filter(g => (firstShop[g] ?? Infinity) <= p.planet)
  if (p.planet % 4 === 0) {
    if (p.pod === 'standard') items.push('nippon')
    if (p.pod !== 'italian') items.push('italian')
  } else {
    if (!p.owned.map && !p.owned.navigator) items.push('map')
    if (p.planet >= 6 && !p.owned.navigator) items.push('navigator')
  }
  return items
}

function install(p: Progress, g: Gear) {
  if (g === 'nippon' || g === 'italian') {
    if (p.pod === 'italian' && g === 'nippon') return
    if (g === 'italian') {
      delete p.owned.nippon
      p.equipped = p.equipped.filter(x => x !== 'nippon')
    }
    p.pod = g
  }
  p.owned[g] = 1
  if (!p.equipped.includes(g)) p.equipped.push(g)
}

export function buy(p: Progress, g: Gear): boolean {
  if (!stock(p).includes(g) || p.money < gear[g].price || count(p, g) >= 9) return false
  p.score = p.money = p.money - gear[g].price
  if (gear[g].slot === 'Permanent') install(p, g)
  else p.owned[g] = (p.owned[g] ?? 0) + 1
  return true
}

export function canEquip(p: Progress): Gear[] {
  return equipment.filter(g => count(p, g) > 0)
}

function remove(p: Progress, g: Gear) {
  p.equipped.splice(p.equipped.indexOf(g), 1)
  p.owned[g] = (p.owned[g] ?? 0) + 1
  if (p.weapon === g) p.weapon = null
}

/** Opening Equip Pod or the Trading Post returns mounted packs to the stores. */
export function unload(p: Progress) {
  for (const g of [...p.equipped]) if (equipment.includes(g)) remove(p, g)
}

/** The original checks for a spare before a selection, even on the mounted row.
 * A swap returns the previous pack. Selecting the same type stows it. */
export function equip(p: Progress, g: Gear): boolean {
  if (!equipment.includes(g) || !p.owned[g]) return false
  const slot = gear[g].slot
  const previous = p.equipped.find(x => gear[x].slot === slot)
  if (previous) remove(p, previous)
  if (previous === g) return true
  p.owned[g] = (p.owned[g] ?? 0) - 1
  p.equipped.push(g)
  if (slot === 'Special') {
    p.weapon = g as Weapon
    p.ammo = 100
  }
  return true
}

/** Ejection clears the special and utility module. Pilot death also clears the gun upgrade. */
export function losePod(p: Progress, pilotDied = false) {
  p.equipped = p.equipped.filter(g => gear[g].slot === 'Permanent' ||
    (!pilotDied && gear[g].slot === 'Ammunition'))
  p.weapon = null
}

const relics: Record<number, string> = {
  423: 'Tennis balls', 618: 'Hamburgers', 194: 'Jellybeans', 865: 'Empty containers',
  1: 'Absolutely nothing', 748: 'Tribbles', 554: 'Bananas', 663: 'Speakers', 299: 'Soft drinks',
  354: 'Geological samples', 1287: 'Robot kit', 402: 'English phone box', 93: 'Computer gear',
  2453: 'Easter Island heads', 493: 'Grass', 893: 'Microwave ovens', 4872: 'A pile of gems',
  750: 'Radioactives', 1000: 'Alien specimens',
}

/** Called once when cargo reaches a collector. Fuel-cell quotas belong to the current level. */
export function award(p: Progress, c: Pick<CargoSpawn, 'kind' | 'value'>): string {
  const g = c.kind
  switch (g) {
    case 'wormhole': return ''
    case 'part': {
      const component = p.planet === 13 ? 11 : p.planet
      if (!p.parts.includes(component)) p.parts.push(component)
      return 'Golden Warpship  ·  ' + p.parts.length + ' / 12'
    }
    case 'cell': return 'Fuel cell delivered'
    case 'gem':
    case 'crystal': {
      p.crystals = ((p.crystals ?? 0) + 1) % 7
      if (p.crystals === 0) {
        p.lives++
        awardPoints(p, 2000)
        return 'Crystal bonus  ·  +1 life  ·  +2,000'
      }
      awardPoints(p, 500)
      return 'Crystal  ·  +500  ·  ' + (7 - p.crystals) + ' more for a life'
    }
    case 'treasure': {
      const amount = c.value ?? 1000
      awardPoints(p, amount)
      return (relics[amount] ?? 'Treasure') + '  ·  +' + amount.toLocaleString('en-US')
    }
    case 'life': {
      // Spares in the field restore the suit directly. Only towed pods reach this path.
      const amount = c.value ?? 4000
      awardPoints(p, amount)
      return 'Spare pod  ·  +' + amount.toLocaleString('en-US')
    }
    case 'orb':
    case 'fuel': return 'Fuel tank recovered'
    default:
      if (gear[g].slot === 'Permanent') {
        install(p, g)
        if (g === 'shield') return 'Shields online  ·  Down to raise, Up to lower'
        if (g === 'booster') return 'Boosters online  ·  Select + thrust'
        if (g === 'map') return 'Navigator online  ·  Pause, then Select'
        return gear[g].name + ' online'
      }
      if (count(p, g) >= 9) return gear[g].name + '  ·  Stores full'
      p.owned[g] = (p.owned[g] ?? 0) + 1
      return gear[g].name + ' stored'
  }
}

/** US game checkpoint. Each of six columns holds two symbols, high row first.
 * Stores six decimal score digits, planet, lives, pod, map bits and flight upgrades.
 * Spare packs and crystal progress carry through travel, but aren't in a password. */
export const alphabet = 'BDGHKLMNPQRTVWXZ'

function checkDigit(a: number, b: number, destination: number, flags: number, last: number) {
  const sum = (a ^ b) + destination
  return ((sum ^ flags) + last + (sum >>> 8)) & 255
}

export function encode(p: Progress): string {
  const [hundredThousands, tenThousands, thousands, hundreds, tens, units] =
    String(p.score).padStart(6, '0').split('').map(Number)
  const a = (Math.min(15, p.lives) << 4) | thousands
  const b = (units << 4) | tenThousands
  const destination = ((p.planet - 1) << 2) | (p.owned.map ? 2 : 0) | (p.owned.navigator ? 1 : 0)
  const pod = p.pod === 'italian' ? 2 : p.pod === 'nippon' ? 1 : 0
  const flags = (hundreds << 4) | (pod << 2) | (p.owned.shield ? 2 : 0) | (p.owned.booster ? 1 : 0)
  const last = (tens << 4) | hundredThousands
  const columns = [a, b, destination, checkDigit(a, b, destination, flags, last), flags, last]
  return columns.map(c => alphabet[c >> 4]).join('') + columns.map(c => alphabet[c & 15]).join('')
}

export function decode(raw: string): Progress | null {
  const text = raw.toUpperCase().replace(/[\s-]/g, '')
  if (text.length !== 12) return null
  const digits = [...text].map(c => alphabet.indexOf(c))
  if (digits.some(x => x < 0)) return null
  const [a, b, destination, check, flags, last] = digits.slice(0, 6).map((hi, i) => hi * 16 + digits[6 + i])
  if (checkDigit(a, b, destination, flags, last) !== check) return null
  const score = [last & 15, b & 15, a & 15, flags >> 4, last >> 4, b >> 4]
  const pod = (flags >> 2) & 3
  const planet = (destination >> 2) + 1
  if (score.some(n => n > 9) || pod === 3 || planet > 13 || (a >> 4) === 0) return null
  const p = newProgress()
  advance(p, planet)
  p.lives = a >> 4
  p.score = p.money = Number(score.join(''))
  if (flags & 2) install(p, 'shield')
  if (flags & 1) install(p, 'booster')
  if (destination & 2) install(p, 'map')
  if (destination & 1) install(p, 'navigator')
  if (pod) install(p, pod === 1 ? 'nippon' : 'italian')
  return p
}

/** Optional local checkpoints keep spare packs and crystal progress as well. */
export function serialize(p: Progress): string {
  return JSON.stringify({ version: 1, progress: p })
}

export function deserialize(json: string): Progress | null {
  try {
    const save = JSON.parse(json)
    if (save?.version !== 1) return null
    const p: Progress = save.progress
    const bounded = (x: number, low: number, high: number) => Number.isInteger(x) && x >= low && x <= high
    const validGear = (g: string) => Object.hasOwn(gear, g)
    if (!bounded(p.planet, 1, 13) || !bounded(p.lives, 1, 255) || !bounded(p.score, 0, 999999) ||
        p.money !== p.score || !bounded(p.crystals ?? 0, 0, 6) ||
        !Number.isFinite(p.ammo) || p.ammo < 0 || p.ammo > 100 ||
        !Array.isArray(p.parts) || p.parts.some(n => !bounded(n, 1, 12)) ||
        new Set(p.parts).size !== p.parts.length || !Array.isArray(p.equipped) ||
        !p.equipped.every(validGear) || new Set(p.equipped).size !== p.equipped.length ||
        Array.isArray(p.owned) || typeof p.owned !== 'object' ||
        !Object.keys(p.owned).every(validGear) || !['standard', 'nippon', 'italian'].includes(p.pod)) return null
    for (const g of Object.keys(gear) as Gear[]) {
      const qty = p.owned[g] ?? 0
      if (gear[g].slot === 'Permanent') {
        if (qty !== Number(p.equipped.includes(g))) return null
      } else if (!bounded(qty, 0, 9) || count(p, g) > 9) return null
    }
    const mounted = p.equipped.filter(g => equipment.includes(g))
    if (new Set(mounted.map(g => gear[g].slot)).size !== mounted.length ||
        (mounted.find(g => gear[g].slot === 'Special') ?? null) !== p.weapon ||
        !!p.owned.italian !== (p.pod === 'italian') || !!p.owned.nippon !== (p.pod === 'nippon')) return null
    return p
  } catch {
    return null
  }
}
