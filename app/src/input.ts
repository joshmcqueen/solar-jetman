import {idle, type Input} from './types'

const keys: Partial<Record<string, keyof Input>> = {
  ArrowLeft:'left', ArrowRight:'right', ArrowUp:'up', ArrowDown:'down',
  KeyZ:'thrust', KeyX:'fire', Enter:'start', NumpadEnter:'start',
  ShiftLeft:'select', ShiftRight:'select', Escape:'back'
}

function readPad(pad: Gamepad, previous: Input): Input {
  const down = (n: number) => pad.buttons[n]?.pressed ?? false
  const x = pad.axes[0] || 0, y = pad.axes[1] || 0
  // Hysteresis keeps a stick near the threshold from moving several menu rows.
  const axis = (v: number, was: boolean) => v > (was ? 0.35 : 0.55)
  return {
    left:down(14) || axis(-x, previous.left),
    right:down(15) || axis(x, previous.right),
    up:down(12) || axis(-y, previous.up),
    down:down(13) || axis(y, previous.down),
    thrust:down(0), fire:down(1), select:down(4) || down(5),
    start:down(9), back:down(8)
  }
}

function connectedPads() {
  // Embedded browsers may disable the Gamepad API through permissions policy.
  try { return navigator.getGamepads?.() ?? [] }
  catch { return [] }
}

const actions = Object.keys(idle()) as (keyof Input)[]

export class Controls {
  /** The last active device determines the button legends in the interface. */
  gamepad = false
  private readonly held = new Set<string>()
  private taps = idle()
  private padIndex: number | null = null
  private previousPad = idle()
  private waitForRelease = false
  private blurred = false
  private disposed = false
  private readonly unlock: () => void
  private readonly pause: () => void
  private readonly type: (character:string) => boolean

  constructor(unlock:()=>void, pause:()=>void, type:(character:string)=>boolean) {
    this.unlock = unlock
    this.pause = pause
    this.type = type
    window.addEventListener('keydown', this.keyDown)
    window.addEventListener('keyup', this.keyUp)
    window.addEventListener('pointerdown', this.pointer)
    window.addEventListener('blur', this.blur)
    window.addEventListener('focus', this.focus)
    window.addEventListener('gamepaddisconnected', this.disconnect)
    document.addEventListener('visibilitychange', this.visibility)
  }

  private pointer = () => {
    this.gamepad = false
    this.unlock()
  }

  private keyDown = (e: KeyboardEvent) => {
    if (e.ctrlKey || e.metaKey || e.altKey || e.isComposing || this.blurred || document.hidden) return
    const action = keys[e.code]
    if (e.repeat || this.held.has(e.code)) {
      if (action || e.key === 'Backspace') e.preventDefault()
      return
    }
    if (!action && e.key !== 'Backspace' && !/^[a-z]$/i.test(e.key)) return
    this.gamepad = false
    this.unlock()
    // Password entry takes precedence over X and Z, even between fixed ticks.
    if ((e.key === 'Backspace' || /^[a-z]$/i.test(e.key)) && this.type(e.key)) {
      e.preventDefault()
    } else if (action) {
      this.held.add(e.code)
      this.taps[action] = true
      e.preventDefault()
    }
  }

  private keyUp = (e: KeyboardEvent) => {
    this.held.delete(e.code)
  }

  private blur = () => {
    if (this.blurred) return
    this.blurred = true
    this.clear()
    this.pause()
  }

  private focus = () => { this.blurred = false }

  private visibility = () => {
    if (document.hidden) this.blur()
    else if (document.hasFocus()) this.focus()
  }

  private disconnect = (e: GamepadEvent) => {
    if (this.padIndex === e.gamepad.index) this.lostPad()
  }

  private lostPad() {
    const active = this.gamepad
    this.padIndex = null
    this.gamepad = false
    this.clear()
    if (active && !this.blurred) this.pause()
  }

  /** Sample once per simulation tick. Quick down/up events count for one tick. */
  sample(): Input {
    if (this.disposed || this.blurred || document.hidden) return idle()
    const pads = connectedPads()
    if (this.padIndex !== null && !pads[this.padIndex]?.connected) {
      this.lostPad()
      return idle()
    }

    const input = this.taps
    this.taps = idle()
    for (const code of this.held) input[keys[code]!] = true

    let waiting = false
    for (const pad of pads) {
      if (!pad?.connected) continue
      const current = readPad(pad, pad.index === this.padIndex ? this.previousPad : idle())
      if (!actions.some(k => current[k])) continue
      if (this.waitForRelease) {
        waiting = true
        break
      }
      if (this.padIndex !== pad.index || actions.some(k => current[k] && !this.previousPad[k])) {
        this.unlock()
        this.gamepad = true
      }
      this.padIndex = pad.index
      this.previousPad = current
      for (const k of actions) input[k] ||= current[k]
      return input
    }
    this.waitForRelease = waiting
    this.previousPad = idle()
    return input
  }

  clear(): void {
    this.held.clear()
    this.taps = idle()
    this.previousPad = idle()
    this.waitForRelease = true
  }

  dispose(): void {
    this.disposed = true
    this.clear()
    window.removeEventListener('keydown', this.keyDown)
    window.removeEventListener('keyup', this.keyUp)
    window.removeEventListener('pointerdown', this.pointer)
    window.removeEventListener('blur', this.blur)
    window.removeEventListener('focus', this.focus)
    window.removeEventListener('gamepaddisconnected', this.disconnect)
    document.removeEventListener('visibilitychange', this.visibility)
  }
}
