import type { GameEvent, GameState } from './types'

// Loop boundaries in seconds, measured while converting the supplied audio.
// Parts of one track start together and may have independent loop periods.
type Clip = [name: string, loopStart?: number, loopEnd?: number]
const tracks: Record<number, Clip[]> = {
  1: [['title']],
  2: [['star-ring']],
  3: [['landing']],
  4: [['trading-post', 23.1969375, 46.3427917]],
  5: [['cyberzone', 1.8075417, 15.9679375]],
  7: [['preludon-approach', 0.0701667, 9.6546458]],
  8: [['preludon', 0.0638229, 639.0288230]],
  9: [['mexomorf-approach', 0.0654687, 12.8447604]],
  10: [['mexomorf', 0.0864687, 253.9086562]],
  11: [['omebru-approach', 0.0720729, 31.6875312]],
  12: [['omebru-a', 0.1987605, 95.2100734], ['omebru-b', 0.0676042, 1.0553746]],
  13: [['corso-qwero-approach', 0.6614583, 6.7183125]],
  14: [['corso-qwero', 0.0601667, 322.4213333]],
  15: [['bokky-approach', 0.0576667, 19.3430833]],
  16: [['bokky-a', 0.0705937, 126.5053935], ['bokky-b', 7.9371458, 126.4697786], ['bokky-c', 7.9339895, 110.6622695]],
  17: [['lemonte-approach', 0.0473542, 13.4423125]],
  18: [['lemonte', 0.0556042, 288.1056667]],
  19: [['chorlton-approach', 0.0741979, 12.8535104]],
  20: [['chorlton', 0.0516667, 92.4020625]],
  21: [['shishkebab-approach', 1.7305208, 13.5946458]],
  22: [['shishkebab', 4.4724895, 1328.0951146]],
  23: [['zlaz-tordus-approach', 0.0668125, 9.5347917]],
  24: [['zlaz-tordus', 20.6151355, 41.1984480]],
  25: [['shammy-gen-approach', 0.3161458, 20.0674792]],
  26: [['shammy-gen', 0.0513542, 164.6513958]],
  27: [['shankoo-approach', 0.3313855, 16.0891980]],
  28: [['shankoo', 0.3650313, 204.8338229]],
  29: [['miplezur-approach', 0.0648542, 7.1367500]],
  30: [['miplezur', 0.0508229, 150.6402188]],
  31: [['gem-run', 6.5454896, 64.9675313]],
  32: [['ending', 0.0467292, 96.2741875]],
  33: [['warpship', 0.0575729, 55.9670104]],
}

const effects = [
  'shot', 'spark', 'enemy', 'burst', 'explosion', 'ricochet', 'thrust', 'attach',
  'damage', 'tow', 'gem', 'death', 'warp', 'beep', 'delivery', 'eject', 'assemble', 'fuel',
] as const
type Effect = typeof effects[number]
type Voice = { source: AudioBufferSourceNode; gain: GainNode }
const eventSounds: Partial<Record<string, Effect>> = {
  move:'beep', confirm:'beep', deny:'ricochet', hook:'attach', shot:'shot', special:'shot',
  enemyShot:'enemy', hit:'burst', explosion:'explosion', explode:'explosion', bossHit:'burst',
  damage:'damage', warp:'warp', splash:'burst', pickup:'gem', bonusComplete:'delivery',
  death:'death', eject:'eject', upgrade:'fuel', deliver:'delivery', dock:'delivery',
}
const effectGain: Partial<Record<Effect, number>> = {
  beep:0.18, enemy:0.22, burst:0.25, spark:0.24, explosion:0.33, thrust:0.56, tow:0.12,
  damage:0.32, shot:0.48, delivery:0.34, death:0.46, eject:0.37,
}

function flightTrack(planet: number) {
  // Optional Urownd uses the Zlaz Tordus cues.
  return 6 + 2 * (planet === 13 ? 9 : planet)
}

function musicFor(s: GameState, current: number) {
  switch (s.mode) {
    case 'controls': case 'pause': case 'map': return current
    case 'title': case 'intro': case 'password': case 'about': return 1
    case 'briefing': return flightTrack(s.progress.planet) - 1
    case 'landing': return 3
    case 'shop': case 'depart': return 4
    case 'bonus': return s.bonus?.kind === 'bonus' ? 31 : 5
    case 'finale': return 33
    case 'assembly': case 'gameover': return 0
    case 'ending': return 32
    case 'flight': case 'equipment': case 'dock':
      if (s.level.id === 28 || s.level.id === 29) return current === 10 ? 10 : 2
      return flightTrack(s.progress.planet)
  }
}

async function readAsset(path: string): Promise<ArrayBuffer> {
  const assets = (globalThis as typeof globalThis & { __audio?: Record<string, string> }).__audio
  if (assets) {
    const data = assets[path]
    if (!data) throw new Error('Missing embedded cue ' + path)
    const bytes = atob(data)
    const result = new Uint8Array(bytes.length)
    for (let i = 0; i < bytes.length; ++i) result[i] = bytes.charCodeAt(i)
    return result.buffer
  }
  const response = await fetch('./' + path)
  if (!response.ok) throw new Error('Cannot load ' + path)
  return response.arrayBuffer()
}

/** Instantiated on page load, but creates no audio context until a gesture. */
export class AudioEngine {
  private context?: AudioContext
  private master!: GainNode
  private music!: GainNode
  private muted = false
  private paused = false
  private track = 0
  private playlist: Voice[] = []
  private loading?: { id: number; buffers: Promise<AudioBuffer[]> }
  private preload?: { id: number; buffers: Promise<AudioBuffer[]> }
  private effects = new Map<Effect, AudioBuffer>()
  private playing = new Map<Effect, Voice>()
  private last = new Map<Effect, number>()
  private previous?: GameState['mode']
  private pilot = false

  unlock() {
    if (!this.context) {
      if (typeof AudioContext === 'undefined') return
      // Keep decoded audio at its native rate, especially the long planet cues.
      try { this.context = new AudioContext({sampleRate: 32000}) }
      catch { try { this.context = new AudioContext() } catch { return } }
      this.master = this.context.createGain()
      this.master.gain.value = this.muted ? 0 : 0.86
      this.master.connect(this.context.destination)
      this.music = this.context.createGain()
      this.music.gain.value = 0.56
      this.music.connect(this.master)
      for (const name of effects) {
        void this.decode(name + '.wav')
          .then(sound => this.effects.set(name, sound))
          .catch(e => console.warn('Effect unavailable', e))
      }
    }
    if (this.context.state === 'suspended') void this.context.resume().catch(() => {})
  }

  mute(muted: boolean) {
    if (this.muted === muted) return
    this.muted = muted
    if (this.context) this.master.gain.setTargetAtTime(muted ? 0 : 0.86, this.context.currentTime, 0.01)
  }

  private async decode(file: string) {
    return this.context!.decodeAudioData(await readAsset('audio/' + file))
  }

  private load(id: number) {
    const buffers = Promise.all(tracks[id].map(([name]) => this.decode(name + '.mp3')))
      .catch(e => { console.warn('Music unavailable', e); return [] })
    return {id, buffers}
  }

  private play(buffer: AudioBuffer, bus: GainNode, volume: number, at: number, loop?: [number, number]): Voice {
    const ctx = this.context!
    const source = ctx.createBufferSource()
    const gain = ctx.createGain()
    source.buffer = buffer
    if (loop) {
      source.loop = true
      source.loopStart = loop[0]
      source.loopEnd = loop[1]
    }
    source.connect(gain)
    gain.connect(bus)
    gain.gain.value = volume
    source.start(at)
    return { source, gain }
  }

  private stop(v: Voice, fade = 0.014) {
    const time = this.context!.currentTime
    v.gain.gain.setTargetAtTime(0, time, fade / 4)
    v.source.stop(time + fade)
  }

  private switchTrack(id: number) {
    if (id === this.track) return
    this.track = id
    for (const voice of this.playlist) this.stop(voice, 0.07)
    this.playlist = []
    this.loading = undefined
    if (!id) { this.preload = undefined; return }
    const request = this.preload?.id === id ? this.preload : this.load(id)
    this.loading = request
    this.preload = undefined
    void request.buffers.then(buffers => {
      // A skipped scene may finish decoding long after a subsequent one.
      if (this.loading !== request) return
      this.loading = undefined
      const time = this.context!.currentTime + 0.012
      this.playlist = buffers.map((buffer, i) => {
        const [, start, end] = tracks[id][i]
        const v = this.play(buffer, this.music, 1, time,
          start !== undefined && end !== undefined ? [start, end] : undefined)
        if (this.paused) v.source.playbackRate.value = 0
        if (id === 2) v.source.onended = () => {
          if (this.playlist.includes(v)) this.switchTrack(10)
        }
        return v
      })
    })
  }

  private cue(name: Effect, loop = false) {
    const sound = this.effects.get(name)
    if (!sound) return
    const now = this.context!.currentTime
    const old = this.playing.get(name)
    if (loop && old) return
    if (!loop && now - (this.last.get(name) ?? -1) < (name === 'spark' ? 0.14 : 0.045)) return
    if (old) this.stop(old)
    this.last.set(name, now)
    // The triangle waveform crosses the join at matching amplitudes here.
    const v = this.play(sound, this.master, effectGain[name] ?? 0.42, now,
      name === 'tow' ? [0.00521875, 1.9915625] : loop ? [0, sound.duration] : undefined)
    this.playing.set(name, v)
    v.source.onended = () => {
      if (this.playing.get(name) === v) this.playing.delete(name)
    }
  }

  private continuous(name: 'thrust' | 'tow', enabled: boolean) {
    if (enabled) this.cue(name, true)
    else {
      const voice = this.playing.get(name)
      if (voice) { this.stop(voice); this.playing.delete(name) }
    }
  }

  update(s: GameState, events: GameEvent[]) {
    const ctx = this.context
    if (!ctx) return
    const paused = s.mode === 'pause' || s.mode === 'map' || (s.mode === 'controls' && this.paused)
    if (paused !== this.paused) {
      this.paused = paused
      for (const v of this.playlist) v.source.playbackRate.value = paused ? 0 : 1
      this.music.gain.setTargetAtTime(paused ? 0 : 0.56, ctx.currentTime, 0.01)
      if (paused) {
        for (const voice of this.playing.values()) this.stop(voice)
        this.playing.clear()
      }
    }
    this.switchTrack(musicFor(s, this.track))
    if (s.mode === 'landing' && this.previous !== 'landing') this.preload = this.load(flightTrack(s.progress.planet))
    if (s.mode === 'assembly' && this.previous !== 'assembly') this.cue('assemble')
    const flying = s.mode === 'flight' || s.mode === 'bonus'
    this.continuous('thrust', flying && s.player.thrusting)
    this.continuous('tow', flying && s.player.tow !== null)
    const tow = this.playing.get('tow')
    if (tow && s.player.tether) {
      const phase = Math.floor(s.player.tether.angle)
      const bend = Math.min(phase, 128 - phase)
      tow.source.playbackRate.setTargetAtTime(321 / (257 + 2 * bend), ctx.currentTime, 0.03)
    }
    for (const e of events) {
      if (e.type === 'impact') {
        if ((e.value ?? 0) > 0) this.cue('spark')
        continue
      }
      if (e.type === 'pickup' && (e.kind === 'fuel' || e.kind === 'reload')) { this.cue('fuel'); continue }
      if (e.type === 'hit' && (e.kind === 'armor' || e.kind === 'shield')) { this.cue('ricochet'); continue }
      if (e.type === 'upgrade' && e.kind) {
        if (e.kind === 'life') this.cue('eject')
        continue // Other upgrades share the delivery event.
      }
      if (e.type === 'deliver' && s.mode === 'assembly') continue
      if (e.type === 'dock' && this.pilot) { this.cue('eject'); continue }
      const name = eventSounds[e.type]
      if (name) this.cue(name)
    }
    this.previous = s.mode
    this.pilot = s.player.pilot
  }
}
