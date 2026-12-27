import type { GameState, Mode } from './types'
import type { MenuItem, MenuView } from './menu-types'
import type { AudioEngine } from './audio'
import { canEquip, gear, stock } from './economy'
import { displayWarps } from './warps'
import './ui.css'

declare const __VERSION__: string

const esc = (t = '') => t.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;')
const num = (n: number) => Math.max(0, Math.trunc(n)).toString().padStart(6, '0')
const id = (n: number) => String(n).padStart(2, '0')

// Cut the title lettering by hand so the game has the same silhouette offline
// on all three desktop platforms. Each word has separate face and bevel passes.
const solar = `
  <path d="M53 17 70 0h90v25H84v12h59l17 16v30l-17 17H53V75h75V62H69L53 46Z"/>
  <path d="M169 18 187 0h74l18 18v64l-18 18h-74l-18-18Zm32 13v38l6 6h34l6-6V31l-6-6h-34Z"/>
  <path d="M288 0h32v74h60l-13 26h-79Z"/>
  <path d="M375 100 422 0h45l40 100h-34l-6-16h-51l-7 16Zm51-39h32l-14-36Z"/>
  <path d="M513 0h92l17 17v37l-15 15 21 31h-38l-20-29h-25v29h-32Zm32 25v22h40l5-5V30l-5-5Z"/>
`
const jetman = `
  <path d="M2 56h31v15l5 5h20l5-5V0h32v83l-17 17H19L2 83Z"/>
  <path d="M104 0h89v24h-58v14h48v23h-48v15h58v24h-89Z"/>
  <path d="M200 0h95v26h-32v74h-32V26h-31Z"/>
  <path d="M302 0h39l22 43 22-43h39v100h-31V43l-23 44h-15l-23-44v57h-30Z"/>
  <path d="M430 100 474 0h44l42 100h-34l-6-16h-51l-6 16Zm48-39h33l-15-36Z"/>
  <path d="M566 0h32l44 54V0h30v100h-32l-44-54v54h-30Z"/>
`
function word(name: string, letters: string, face: string[], edge: string, bevel: string) {
  const stops = [0, 0.46, 0.47, 0.75, 1]
  return `
    <defs>
      <g id="sj-${name}" fill-rule="evenodd">${letters}</g>
      <linearGradient id="sj-${name}-fill" x1="0" y1="0" x2="0" y2="100" gradientUnits="userSpaceOnUse">
        ${face.map((color, i) => `<stop offset="${stops[i]}" stop-color="${color}"/>`).join('')}
      </linearGradient>
    </defs>
    <g stroke-linejoin="round">
      <use href="#sj-${name}" y="8" stroke="#030e28" stroke-width="12"/>
      <use href="#sj-${name}" y="7" stroke="${edge}" stroke-width="4" fill="${edge}"/>
      <use href="#sj-${name}" stroke="${bevel}" stroke-width="4" fill="${bevel}"/>
      <use href="#sj-${name}" fill="url(#sj-${name}-fill)"/>
    </g>`
}
const logo = `
  <h1 class="sj-logo" aria-label="Solar Jetman. Hunt for the Golden Warpship">
    <svg aria-hidden="true" viewBox="0 0 735 288">
      <defs>
        <path id="sj-star" d="M0-28 4-4 24 0 4 4 0 28-4 4-24 0-4-4Z"/>
        <linearGradient id="sj-streak"><stop stop-color="#ff6823"/><stop offset="1" stop-color="#fff78c"/></linearGradient>
      </defs>
      <g transform="rotate(-4 367 144) translate(56 28) skewX(-12)">
        ${word('solar', solar, ['#fff', '#e8fbff', '#84cef8', '#bdefff', '#feffff'], '#165099', '#d8ffff')}
        <use href="#sj-star" x="224" y="50" fill="#ffe277"/>
        <g transform="translate(0 110)">
          ${word('jetman', jetman, ['#fff48d', '#ffca34', '#ffad17', '#ff801a', '#ffb12e'], '#bd3615', '#ffe382')}
          <path fill="url(#sj-streak)" d="M3 6h50v8H7Zm-15 16h65v8H-8Zm-12 16h77v8H-20Z"/>
        </g>
        <use href="#sj-star" x="528" y="0" fill="#fff" class="sj-glint"/>
      </g>
    </svg>
    <span>Hunt for the Golden Warpship</span>
  </h1>`

const icons = {
  play: '<path d="M6 3 21 12 6 21Z" stroke-linejoin="round" fill="currentColor"/>',
  resume: '<path d="M3 4v6h6M4 9a9 9 0 1 1 .6 7M12 7v5l3 2"/>',
  password: '<rect x="4" y="10" width="16" height="11" rx="2"/><path d="M7 10V7a5 5 0 0 1 10 0v3M12 14v3"/>',
  controls: '<path d="M8 5h8c4 0 5 3 6 9 1 7-2 7-6 2H8c-4 5-7 5-6-2C3 8 4 5 8 5ZM8 9v4m-2-2h4m5 1h.1m2.7-2h.1"/>',
  about: '<circle cx="12" cy="12" r="9.5"/><path d="M11 11h1v5m-1.5 0h3M12 7.6v.1"/>',
  sound: '<path d="M2 9h4l6-5v16l-6-5H2Zm14 0a5 5 0 0 1 0 6m3-9a9 9 0 0 1 0 12"/>',
  silent: '<path d="M2 9h4l6-5v16l-6-5H2Zm14 0 6 6m-6 0 6-6"/>',
  next: '<path d="m7 4 8 8-8 8"/>',
  check: '<path d="m4 12 5 5L20 6"/>',
  back: '<path d="M21 12H4m8 8-8-8 8-8"/>',
  suit: '<path d="M3 9a9 9 0 0 1 18 0v7l-4 5H7l-4-5z" fill="currentColor" stroke="none"/><rect x="5" y="6" width="14" height="9" rx="4" fill="#061622" stroke="none"/><path stroke="#80def8" d="M8 10q0-2 3-2h4"/>',
  pod: '<path fill="currentColor" stroke="none" d="M2 11Q3 6 6 6q1-4 6-4t6 4q3 0 4 5l-3 6-3 1 1 3H7l1-3-3-1Z"/><path fill="#061622" stroke="none" d="M7 8q1-4 5-4t5 4l-2 1H9Zm-1 6h12l-2 2H8Z"/>',
}
function icon(name: keyof typeof icons) {
  return `<svg class="sj-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${icons[name]}</svg>`
}
function button(v: MenuView, i: number, label: string, cls = '') {
  const item = v.items[i]
  const active = v.index === i
  return `<button class="sj-choice ${cls}${active ? ' is-active' : ''}" data-index="${i}" aria-label="${esc(item.label)}" ${active ? 'aria-current="true"' : ''} ${item.disabled ? 'aria-disabled="true"' : ''}>${label}</button>`
}
function keys(...labels: string[]) {
  return labels.map(label => `<kbd>${esc(label)}</kbd>`).join('')
}
function footer(v: MenuView, backAction = 'Back') {
  const password = v.password !== undefined && v.items.length >= 16
  const navigate = v.gamepad ? keys('D-pad') : password ? keys('←','↑','↓','→') : keys('↑','↓')
  return `<footer class="sj-footer">
    ${v.canBack ? `<button data-back>${keys(v.gamepad ? 'Back' : 'Esc')} ${esc(backAction)}</button>` : ''}
    ${v.items.length > 1 ? `<span>${navigate} Navigate</span>` : ''}
    ${v.items.length ? `<span>${keys(v.gamepad ? 'A' : 'Enter')} Select</span>` : ''}
    ${v.hint && v.hint !== backAction ? `<span class="sj-hint">${esc(v.hint)}</span>` : ''}
  </footer>`
}
function title(v: MenuView) {
  const labels = ['play', 'resume', 'password', 'controls', 'about'] as const
  return `${logo}<nav class="sj-title-options" aria-label="Main menu">${labels.map((label, i) => {
    const item=v.items[i]
    return button(v, i, `${icon(label)}<strong>${esc(item.label)}</strong>${item.detail ? `<small>${esc(item.detail)}</small>` : ''}`, 'sj-title-btn')
  }).join('')}</nav>
  <span class="sj-version">v${__VERSION__}</span>
  ${button(v, labels.length, icon(v.muted ? 'silent' : 'sound'), 'sj-sound')}
  ${footer(v)}`
}

function about(v: MenuView) {
  return `<section class="sj-sheet sj-standard sj-about">
    ${heading({...v,subtitle:'Version '+__VERSION__})}
    <p>I loved playing Solar Jetman as a kid. I still think it’s one of the most underrated games on the NES.</p>
    <p>I built this version entirely with <strong>OpenAI Astra 6.3</strong>.</p>
    <p>Enjoy rediscovering it!<span class="sj-signature">— Josh McQueen</span></p>
    ${options(v)}
  </section>${footer(v)}`
}

function heading(v: MenuView) {
  const size = v.heading.length > 22 ? 'sj-long' : ''
  return `<header>
    ${v.subtitle ? `<div class="sj-overline">${esc(v.subtitle)}</div>` : ''}
    <h2 class="${size}">${esc(v.heading)}</h2>
  </header>`
}
function alert(v: MenuView) {
  return v.error ? `<p class="sj-error" role="alert">${esc(v.error)}</p>` : ''
}
function options(v: MenuView) {
  return `<nav class="sj-options">${v.items.map((item, i) =>
    button(v, i, `${icon('next')}<strong>${esc(item.label)}</strong>${item.detail ? `<small>${esc(item.detail)}</small>` : ''}`, 'sj-option')
  ).join('')}</nav>`
}
function passwordMark(code?: string) {
  if (!code) return ''
  return `<div class="sj-code"><span>Password</span><b>${esc(code.replaceAll(' ', '').match(/.{1,6}/g)?.join(' '))}</b></div>`
}
function password(v: MenuView) {
  const code = v.password || ''
  const digits = Array.from({length: 12}, (_, i) =>
    `<b class="${i === code.length ? 'is-next' : ''}">${esc(code[i] || '·')}</b>`
  )
  return `<section class="sj-sheet sj-password">
    ${heading(v)}
    <p>${esc(v.text || (v.gamepad ? 'Select 12 letters.' : 'Type or select 12 letters.'))}</p>
    <div class="sj-password-code" aria-live="polite">${digits.join('')}</div>
    <nav aria-label="Password keys">${v.items.map((item, i) =>
      button(v, i, esc(item.label), i < 16 ? 'sj-letter' : 'sj-entry')
    ).join('')}</nav>
    ${alert(v)}
  </section>${footer(v)}`
}
function controls(v: MenuView) {
  const bindings = [
    ['Rotate', keys('←','→'), 'D-pad left / right'],
    ['Thrust', keys('Z'), 'A · South'],
    ['Fire', keys('X'), 'B · East'],
    ['Raise shields and release cargo', keys('↓'), 'D-pad down'],
    ['Lower shields', keys('↑'), 'D-pad up'],
    ['Boost', keys('Shift') + ' + ' + keys('Z'), 'Shoulder + A'],
    ['Special weapon', keys('Shift') + ' + ' + keys('X'), 'Shoulder + B'],
    ['Pause / resume', keys('Enter'), 'Start'],
    ['Map while paused', keys('Shift'), 'Either shoulder'],
  ]
  return `<section class="sj-sheet sj-controls">
    ${heading(v)}
    <table>
      <thead><tr><th>Action</th><th>Keyboard</th><th>Gamepad</th></tr></thead>
      <tbody>${bindings.map(([name, key, pad]) =>
        `<tr><th>${name}</th><td>${key}</td><td>${pad}</td></tr>`).join('')}
      </tbody>
    </table>
    <div class="sj-help">${options(v)}<p>${esc(v.text || 'Fly close with shields down to tow cargo. Find or equip upgrades to use them.')}</p></div>
  </section>${footer(v)}`
}
function mapScreen(s: GameState, v: MenuView) {
  const {width, height, dock, solids, water} = s.level
  const r = Math.max(width / 360, height / 220)
  const navigator = !!s.progress.owned.navigator || s.progress.equipped.includes('navigator')
  const terrain = solids.map(p => p.length ? 'M' + p.map(q => `${q.x},${q.y}`).join(' ') + 'Z' : '').join('')
  const cargo = navigator ? s.cargo.filter(c => !c.delivered && !c.hidden && c.kind !== 'wormhole') : []
  const portals = navigator ? displayWarps(s).filter(w => !w.hidden) : []
  const mothership = s.level.id <= 13
  return `<section class="sj-sheet sj-map">
    ${heading(v)}
    <svg role="img" aria-label="${esc(s.level.name)} terrain and position" viewBox="${-r*6} ${-r*6} ${width + r*12} ${height + r*12}">
      <defs>
        <pattern id="sj-grid" width="${r*12}" height="${r*12}" patternUnits="userSpaceOnUse">
          <path d="M0 ${r*12}V0H${r*12}" stroke="#3c96bc" stroke-opacity=".36" stroke-width="${r * .3}" fill="none"/>
        </pattern>
      </defs>
      <rect width="${width}" height="${height}" fill="url(#sj-grid)" stroke="#275a7e" stroke-width="${r*.4}"/>
      ${water.map(w => `<rect x="${w.x}" y="${w.y}" width="${w.width}" height="${w.height}" fill="#0b60ce70"/>`).join('')}
      <path d="${terrain}" fill="#15516a" stroke="#4aa4ba" stroke-width="${r*.6}" stroke-linejoin="round"/>
      ${cargo.map(c => `<path fill="#faacfc" transform="translate(${c.x} ${c.y}) scale(${r})" d="M0-3 3 0 0 3-3 0Z"/>`).join('')}
      ${portals.map(w => `<circle cx="${w.x}" cy="${w.y}" r="${r*2.7}" fill="none" stroke="#b39aff" stroke-width="${r}"/>`).join('')}
      ${mothership ? `<path fill="#ffce5b" transform="translate(${dock.x} ${dock.y}) scale(${r})" d="M-5 0v-6h2v4h6v-4h2v6Z"/>` : ''}
      <circle cx="${s.player.x}" cy="${s.player.y}" r="${r*3}" fill="white" stroke="#032441" stroke-width="${r}"/>
      <circle class="sj-ping" cx="${s.player.x}" cy="${s.player.y}" r="${r*5}" fill="none" stroke="white" stroke-width="${r*.75}"/>
    </svg>
    <div class="sj-legend">
      <span>● You</span><span ${mothership ? '' : 'hidden'}>⎵ Mothership</span>${navigator ? '<span>◆ Cargo</span><span>○ Warp</span>' : ''}
    </div>
    ${options(v)}
  </section>${footer(v)}`
}

function trade(s: GameState, v: MenuView) {
  const selected = v.items[v.index]
  const shopping = s.mode === 'shop'
  const choice = (shopping ? stock : canEquip)(s.progress)[v.index]
  const guide = shopping ? 'Visit Equip pod after landing to mount your purchases.' :
    'Mount one item of each type. Choose another in the same slot to swap it.'
  const description = selected?.description?.replace('Select', v.gamepad ? 'a shoulder button' : 'Shift')
  const row = (item: MenuItem, i: number) => button(v, i,
    `${item.selected ? icon('check') : icon('next')}<strong>${esc(item.label)}</strong>
    ${item.detail ? `<small>${esc(item.detail)}</small>` : ''}
    ${item.price != null ? `<b>${item.price.toLocaleString('en-US')}</b>` : ''}`, 'sj-product')
  return `<section class="sj-sheet sj-trade">
    ${heading(v)}
    <div class="sj-account"><span>Points</span> ${num(s.progress.money)}</div>
    <div class="sj-inventory">
      <div class="sj-stock">
        <div class="sj-overline">${shopping ? 'For sale' : 'In storage'} <span>${id(v.index+1)} / ${id(v.items.length)}</span></div>
        <nav>${v.items.map(row).join('')}</nav>
      </div>
      <div class="sj-details" aria-live="polite">
        ${choice ? `<div class="sj-overline">${gear[choice].slot}</div>` : ''}
        ${selected ? `<h3>${esc(selected.label)}</h3>
          ${description ? `<p>${esc(description)}</p>` : ''}
          ${selected.price != null ? `<p class="sj-price">${selected.price.toLocaleString('en-US')} points</p>` : ''}
          ${selected.selected ? `<div class="sj-equipped">${icon('check')} Equipped</div>` : ''}` : ''}
        <p class="sj-shop-help">${esc(v.text || (choice && gear[choice].slot === 'Permanent' ? 'Installs immediately and stays with you when you lose a pod.' : guide))}</p>
        ${alert(v)}
      </div>
    </div>
  </section>${footer(v, v.hint)}`
}

function loadout(s: GameState) {
  const p = s.progress
  const name = s.finale ? 'Golden Warpship' : s.player.pilot ? 'Pilot suit' :
    p.pod === 'standard' ? 'Standard Jetpod' : gear[p.pod].name
  const items = p.equipped.filter(g => g !== 'nippon' && g !== 'italian' && !(g === 'map' && p.owned.navigator))
  return `<aside class="sj-loadout">
    <div class="sj-overline">${name}</div>
    ${!s.finale && !s.player.pilot && items.length ? `<ul>${items.map(g => `<li>${icon('check')}${gear[g].name}</li>`).join('')}</ul>` : ''}
    <div class="sj-parts">Warpship parts <b>${id(p.parts.length)} / 12</b></div>
    <div class="sj-part-meter">${Array.from({length: 12}, (_,i) => `<i class="${p.parts.includes(i+1) ? 'found' : ''}"></i>`).join('')}</div>
  </aside>`
}
function menu(s: GameState, v: MenuView) {
  switch (s.mode) {
    case 'title': return title(v)
    case 'about': return about(v)
    case 'controls': return controls(v)
    case 'password': return password(v)
    case 'map': return mapScreen(s,v)
    case 'shop':
    case 'equipment': return trade(s,v)
    case 'landing':
      return `<div class="sj-landing" data-skip>${heading(v)}${v.hint ? `<small>${esc(v.hint)}</small>` : ''}</div>`
    default:
      return `${s.mode === 'depart' ? '<div class="sj-depart" data-skip></div>' : ''}
      <section class="sj-sheet sj-standard">
        ${heading(v)}
        ${v.text ? `<p>${esc(v.text)}</p>` : ''}
        ${v.objective ? `<div class="sj-objective">${esc(v.objective)}</div>` : ''}
        ${options(v)}
        ${alert(v)}
      </section>${s.mode === 'pause' || s.mode === 'dock' ? loadout(s) : ''}
      ${passwordMark(v.password)}${footer(v, s.mode === 'pause' ? 'Resume' : 'Back')}`
  }
}

function hud(s: GameState, v: MenuView) {
  const finale = s.mode === 'finale'
  const bonus = s.mode === 'bonus'
  const steer = v.gamepad ? 'D-pad' : finale ? 'Arrows' : '← →'
  const controls = finale ? `${steer}  Steer     ${v.gamepad ? 'B' : 'X'}  Fire` :
    bonus && s.bonus?.kind === 'bonus' ? `${steer}  Steer` : ''
  return `
    <div class="sj-rack">
      <div class="sj-readings">
        <div><span>${finale ? 'Hull' : 'Fuel'}</span><i class="sj-gauge" role="meter" aria-label="${finale ? 'Hull' : 'Fuel'}" aria-valuemin="0" aria-valuemax="100"></i></div>
        ${!finale ? '<div><span>Weapon</span><i class="sj-gauge sj-weapon" role="meter" aria-label="Weapon" aria-valuemin="0" aria-valuemax="100"></i></div>' : ''}
      </div>
      <div class="sj-right">
        <div class="sj-pilots">${icon(s.player.pilot ? 'suit' : 'pod')}<strong></strong></div>
        <div class="sj-score"><span>Points</span><b></b></div>
      </div>
      ${bonus ? `<div class="sj-bonus"><span>${s.bonus?.kind === 'bonus' ? 'Bonus' : 'Cyberzone'}</span><b></b></div>` : ''}
      ${controls ? `<div class="sj-steer">${controls}</div>` : ''}
      <div class="sj-notice" role="status" hidden></div>
    </div>`
}
function gauge(el: HTMLElement | undefined, value: number) {
  if (!el) return
  const level = String(Math.min(100, Math.max(0, Math.round(value))))
  if (el.getAttribute('aria-valuenow') !== level) {
    el.setAttribute('aria-valuenow', level)
    el.style.setProperty('--level', level + '%')
    el.classList.toggle('is-low', value < 20)
  }
}
function text(node: HTMLElement | null, value: string) {
  if (node && node.textContent !== value) node.textContent = value
}

export async function loadGame(sound: AudioEngine) {
  const loading = document.getElementById('loading')!
  loading.insertAdjacentHTML('afterbegin', logo)
  const label = loading.querySelector<HTMLElement>('[role=status]')!
  const bar = loading.querySelector<HTMLElement>('[role=progressbar]')!
  const percent = loading.querySelector('b')!
  const actions = loading.querySelector<HTMLElement>('.sj-loading-actions')!
  const [retry, play] = actions.querySelectorAll('button')
  function update(value: number) {
    if (bar.getAttribute('aria-valuenow') === String(value)) return
    bar.setAttribute('aria-valuenow', String(value))
    bar.style.setProperty('--level', value + '%')
    percent.textContent = value + '%'
  }
  while (true) {
    label.textContent = 'Loading audio'
    const ready = await sound.prepare(fraction => update(Math.min(99, Math.floor(fraction * 100))))
    if (ready) break
    label.textContent = 'Some audio failed to load'
    actions.hidden = false
    retry.focus()
    const again = await new Promise<boolean>(resolve => {
      retry.onclick = () => resolve(true)
      play.onclick = () => resolve(false)
    })
    if (!again) return
    actions.hidden = true
  }
  update(100)
  label.textContent = 'Ready'
  // Show completion briefly, even on a cached or offline launch.
  await new Promise(resolve => setTimeout(resolve, 200))
}

export class UI {
  private readonly host: HTMLElement
  private readonly screen = document.createElement('div')
  private mode?: Mode
  private signature = ''
  private index = -1
  private gauges: HTMLElement[] = []
  private lives: HTMLElement | null = null
  private points: HTMLElement | null = null
  private notice: HTMLElement | null = null
  private bonus: HTMLElement | null = null

  constructor(host: HTMLElement, choose: (index:number)=>void, hover: (index:number)=>void, back: ()=>void) {
    this.host = host
    host.classList.add('sj-ui')
    this.screen.className = 'sj-screen'
    host.replaceChildren(this.screen)
    host.addEventListener('pointermove', e => {
      if (e.pointerType !== 'mouse' || !(e.target instanceof Element) || e.buttons) return
      const button = e.target.closest<HTMLElement>('[data-index]')
      if (button && button.getAttribute('aria-disabled') !== 'true') hover(Number(button.dataset.index))
    })
    host.addEventListener('focusin', e => {
      if (e.target instanceof HTMLElement && e.target.matches(':focus-visible') && e.target.dataset.index !== undefined) hover(Number(e.target.dataset.index))
    })
    host.addEventListener('click', e => {
      if (!(e.target instanceof Element)) return
      const button = e.target.closest<HTMLElement>('[data-index]')
      if (button) choose(Number(button.dataset.index))
      else if (e.target.closest('[data-back]')) back()
      else if (e.target.closest('[data-skip]')) choose(0)
    })
  }

  update(s: GameState, v: MenuView) {
    const {mode, progress:p, player} = s
    const changed = this.mode !== mode
    if (changed) {
      this.mode = mode
      this.host.dataset.mode = mode
      this.signature = ''
      this.index = -1
    }
    if (mode === 'flight' || mode === 'bonus' || mode === 'finale') {
      // Keep the instruments mounted throughout flight. No layout measurements
      // or HTML replacement for changing meter levels, warnings or timers.
      const key = `${player.pilot}:${v.gamepad}:${s.bonus?.kind}`
      if (this.signature !== key) {
        this.signature = key
        this.screen.innerHTML = hud(s, v)
        this.gauges = Array.from(this.screen.querySelectorAll('.sj-gauge'))
        this.lives = this.screen.querySelector('.sj-pilots strong')
        this.points = this.screen.querySelector('.sj-score b')
        this.notice = this.screen.querySelector('.sj-notice')
        this.bonus = this.screen.querySelector('.sj-bonus b')
      }
      gauge(this.gauges[0], mode === 'finale' ? (s.finale?.health ?? 0) * 25 : 100 * player.fuel / Math.max(player.maxFuel, 1))
      gauge(this.gauges[1], p.ammo)
      const returning = !!s.recovery && s.recovery <= 152
      text(this.lives, '× ' + Math.max(0, p.lives - Number(player.pilot && !returning)))
      text(this.points, num(p.score))
      if (s.bonus) {
        const b = s.bonus
        const timer = b.kind === 'cyberzone' ? '    T ' + id(Math.max(0, Math.floor((b.time-1)/128))) : ''
        text(this.bonus, `${b.collected} / ${b.total}${timer}`)
      }
      const message = s.messageTicks > 0 ? s.message : ''
      text(this.notice, message)
      if (this.notice && this.notice.hidden !== !message) this.notice.hidden = !message
      return
    }

    const stock = mode === 'shop' || mode === 'equipment'
    const key = JSON.stringify([v.heading, v.subtitle, v.text, v.items, v.password, v.error, v.objective, v.hint,
      v.canBack, v.muted, v.gamepad, stock ? v.index : null, p.money])
    if (this.signature !== key) {
      this.signature = key
      const list = this.screen.querySelector('.sj-stock nav')
      const y = list?.scrollTop || 0
      const focus = this.screen.contains(document.activeElement)
      this.screen.innerHTML = menu(s,v)
      if (stock) {
        const nav = this.screen.querySelector<HTMLElement>('.sj-stock nav')!
        const row = nav.querySelector<HTMLElement>('.is-active')
        nav.scrollTop = y
        if (row && row.offsetTop < nav.scrollTop) nav.scrollTop = row.offsetTop
        if (row && row.offsetTop + row.offsetHeight > nav.scrollTop + nav.clientHeight) {
          nav.scrollTop = row.offsetTop + row.offsetHeight - nav.clientHeight
        }
      }
      if (focus) this.screen.querySelector<HTMLElement>('.is-active')?.focus({preventScroll: true})
    } else if (this.index !== v.index) {
      for (const button of this.screen.querySelectorAll<HTMLElement>('[data-index]')) {
        const active = Number(button.dataset.index) === v.index
        button.classList.toggle('is-active', active)
        if (active) button.setAttribute('aria-current', 'true')
        else button.removeAttribute('aria-current')
      }
    }
    this.index = v.index
  }
}
