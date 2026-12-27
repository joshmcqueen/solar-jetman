import type { Level } from './types'
import { level1 } from './levels/01-preludon'
import { level2 } from './levels/02-mexomorf'
import { level3 } from './levels/03-omebru'
import { level4 } from './levels/04-corso-qwero'
import { level5 } from './levels/05-bokky'
import { level6 } from './levels/06-lemonte'
import { level7 } from './levels/07-chorlton'
import { level8 } from './levels/08-shishkebab'
import { level9 } from './levels/09-zlaz-tordus'
import { level10 } from './levels/10-shammy-gen'
import { level11 } from './levels/11-shankoo'
import { level12 } from './levels/12-miplezur'
import { level13 } from './levels/13-urownd'
import { level14 } from './levels/14-preludon-vault'
import { level15 } from './levels/15-mexomorf-vault'
import { level16 } from './levels/16-omebru-vault'
import { level17 } from './levels/17-corso-qwero-vault'
import { level18 } from './levels/18-bokky-vault'
import { level19 } from './levels/19-lemonte-vault'
import { level20 } from './levels/20-chorlton-vault'
import { level21 } from './levels/21-shishkebab-vault'
import { level22 } from './levels/22-zlaz-tordus-vault'
import { level23 } from './levels/23-shammy-gen-vault'
import { level24 } from './levels/24-shankoo-vault'
import { level25 } from './levels/25-miplezur-vault'
import { level26 } from './levels/26-urownd-vault'
import { level27 } from './levels/27-golden-warpship'
import { level28 } from './levels/28-warp-junction'
import { level29 } from './levels/29-warp-junction'
import { level30 } from './levels/30-preludon-cyberzone'
import { level31 } from './levels/31-mexomorf-cyberzone'
import { level32 } from './levels/32-omebru-cyberzone'
import { level33 } from './levels/33-corso-qwero-cyberzone'
import { level34 } from './levels/34-bokky-cyberzone'
import { level35 } from './levels/35-lemonte-cyberzone'
import { level36 } from './levels/36-chorlton-cyberzone'
import { level37 } from './levels/37-shishkebab-cyberzone'
import { level38 } from './levels/38-zlaz-tordus-cyberzone'
import { level39 } from './levels/39-shammy-gen-cyberzone'
import { level40 } from './levels/40-shankoo-cyberzone'
import { level41 } from './levels/41-miplezur-cyberzone'
import { level42 } from './levels/42-urownd-cyberzone'

// 1–13 planets, 14–26 vaults, 27 finale, 28–29 warp junctions, 30–42 Cyberzones.
// Level IDs are one-based. Look up a particular room with levels[id - 1].
export const levels: Level[] = [
  level1, level2, level3, level4, level5, level6, level7,
  level8, level9, level10, level11, level12, level13, level14,
  level15, level16, level17, level18, level19, level20, level21,
  level22, level23, level24, level25, level26, level27, level28,
  level29, level30, level31, level32, level33, level34, level35,
  level36, level37, level38, level39, level40, level41, level42,
]
