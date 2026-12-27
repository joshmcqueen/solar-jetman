import {test, type TestContext} from 'node:test'
import assert from 'node:assert/strict'
import {Controls} from '../app/src/input'
import {idle} from '../app/src/types'

function harness(t: TestContext) {
  const win = new EventTarget()
  const doc = Object.assign(new EventTarget(), {hidden:false, hasFocus:() => true})
  const gamepad = {
    index:0, connected:true, axes:[0,0],
    buttons:Array.from({length:16}, () => ({pressed:false}))
  }
  const pads = [gamepad]
  const nav = {getGamepads: () => pads}
  const globals = {window:win, document:doc, navigator:nav}
  const restore: (() => void)[] = []
  for (const [key, value] of Object.entries(globals)) {
    const old = Object.getOwnPropertyDescriptor(globalThis, key)
    Object.defineProperty(globalThis, key, {configurable:true, value})
    restore.push(() => {
      if (old) Object.defineProperty(globalThis, key, old)
      else Reflect.deleteProperty(globalThis, key)
    })
  }

  const events = {unlocked:0, paused:0, typing:false, letters:[] as string[]}
  const input = new Controls(
    () => { events.unlocked++ },
    () => { events.paused++ },
    key => {
      if (events.typing) events.letters.push(key)
      return events.typing
    }
  )
  t.after(() => {
    input.dispose()
    restore.forEach(reset => reset())
  })
  function key(code:string, down=true, extra={}) {
    const e = Object.assign(new Event(down ? 'keydown' : 'keyup', {cancelable:true}),
      {code, key:code.startsWith('Key') ? code.slice(3).toLowerCase() : code}, extra)
    win.dispatchEvent(e)
    return e.defaultPrevented
  }
  function buttons(...held:number[]) {
    gamepad.buttons.forEach((b,i) => { b.pressed = held.includes(i) })
  }
  return {win,doc,key,gamepad,buttons,pads,nav,sample:() => input.sample(),input,events}
}

test('sub-tick taps, held boost and fire, independent releases and no repeat after clear', t => {
  const {key,sample,input} = harness(t)
  assert.equal(key('Enter'), true)
  key('Enter', false)
  assert.deepEqual(sample(), {...idle(),start:true})
  assert.deepEqual(sample(), idle())

  key('ShiftLeft')
  key('ShiftRight')
  key('KeyZ')
  key('KeyX')
  key('ArrowLeft')
  const steering = {...idle(),left:true,select:true,thrust:true,fire:true}
  assert.deepEqual(sample(), steering)
  key('ShiftLeft', false)
  assert.deepEqual(sample(), steering)
  key('ArrowLeft', false)
  key('KeyZ', false)
  assert.deepEqual(sample(), {...idle(),select:true,fire:true})
  input.clear()
  key('KeyX',true,{repeat:true})
  assert.deepEqual(sample(), idle())
})

test('password typing takes precedence over actions without stealing browser shortcuts', t => {
  const {key,sample,events} = harness(t)
  events.typing = true
  assert.equal(key('KeyZ'),true)
  key('KeyZ', false)
  key('KeyX')
  key('Backspace')
  key('Backspace',true,{repeat:true})
  assert.equal(key('KeyX', true, {metaKey:true}), false)
  assert.equal(key('KeyZ', true, {ctrlKey:true}), false)
  assert.deepEqual(events.letters, ['z','x','Backspace'])
  assert.deepEqual(sample(),idle())
  key('NumpadEnter')
  key('Escape')
  assert.deepEqual(sample(),{...idle(),start:true,back:true})
})

test('D-pad and face button combinations, digital stick thresholds and activity hints', t => {
  const {gamepad,buttons,key,sample,input,events} = harness(t)
  buttons(0,1,4,13,15)
  const all = {...idle(),thrust:true,fire:true,select:true,down:true,right:true}
  assert.deepEqual(sample(),all)
  assert.deepEqual(sample(),all)
  assert.equal(events.unlocked,1)
  assert.equal(input.gamepad,true)
  buttons(5,8,9,12,14)
  assert.deepEqual(sample(),{...idle(),select:true,back:true,start:true,up:true,left:true})
  buttons()
  sample()
  gamepad.axes = [0.49,-0.2]
  assert.deepEqual(sample(),idle())
  gamepad.axes = [0.7,-0.9]
  assert.deepEqual(sample(),{...idle(),right:true,up:true})
  gamepad.axes = [0.45,-0.25]
  key('KeyZ')
  assert.deepEqual(sample(),{...idle(),right:true,thrust:true})
  assert.equal(input.gamepad,false)
})

test('blur and visibility changes pause once, clear keyboard and require neutral pad', t => {
  const {win,doc,key,sample,buttons,events} = harness(t)
  key('ArrowRight')
  buttons(0)
  assert.equal(sample().thrust,true)
  win.dispatchEvent(new Event('blur'))
  doc.hidden = true
  doc.dispatchEvent(new Event('visibilitychange'))
  key('KeyX')
  assert.deepEqual(sample(),idle())
  doc.hidden = false
  doc.dispatchEvent(new Event('visibilitychange'))
  win.dispatchEvent(new Event('focus'))
  assert.deepEqual(sample(),idle())
  assert.equal(events.paused,1)
  buttons()
  sample()
  buttons(0)
  assert.deepEqual(sample(),{...idle(),thrust:true})
})

test('unplug events and missing pad scans pause once and allow reconnection', t => {
  const {win,gamepad,pads,sample,buttons,input,events} = harness(t)
  buttons(9)
  assert.equal(sample().start,true)
  gamepad.connected = false
  win.dispatchEvent(Object.assign(new Event('gamepaddisconnected'),{gamepad}))
  assert.deepEqual(sample(), idle())
  assert.equal(input.gamepad,false)
  gamepad.connected = true
  buttons(1)
  assert.equal(sample().fire,true)
  pads.pop()
  assert.deepEqual(sample(),idle())
  assert.deepEqual(sample(),idle())
  assert.equal(events.paused,2)
})

test('keyboard works even if gamepads are inaccessible, dispose removes listeners', t => {
  const {win,key,nav,sample,input,events} = harness(t)
  nav.getGamepads = () => { throw new Error('Gamepad API unavailable') }
  key('ArrowDown')
  assert.deepEqual(sample(), {...idle(),down:true})
  win.dispatchEvent(new Event('pointerdown'))
  input.dispose()
  win.dispatchEvent(new Event('blur'))
  key('ArrowUp')
  assert.deepEqual(sample(), idle())
  assert.equal(events.paused,0)
  assert.equal(events.unlocked,2)
})
