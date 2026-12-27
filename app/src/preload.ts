// Supplied by the build for both the static site and the single-file release.
declare const __AUDIO_SIZES__: Record<string, number>
declare global {
  var __audio: Record<string, string> | undefined
}

type Clip = ArrayBuffer | AudioBuffer
type Progress = (bytes: number) => void

async function readAsset(path: string, size: number, advance: Progress, signal: AbortSignal) {
  const data = new Uint8Array(size)
  if (globalThis.__audio) {
    // Base64 conversion is synchronous. Let the loader paint between large tracks.
    if (size > 512 * 1024) await new Promise(resolve => setTimeout(resolve, 0))
    const encoded = globalThis.__audio[path]
    if (!encoded) throw new Error('Missing embedded audio')
    const bytes = atob(encoded)
    if (bytes.length !== size) throw new Error('Wrong embedded audio size')
    for (let i = 0; i < size; ++i) data[i] = bytes.charCodeAt(i)
    advance(size)
    return data.buffer
  }

  const response = await fetch('./' + path, {signal})
  if (!response.ok || !response.body) throw new Error('HTTP ' + response.status)
  const reader = response.body.getReader()
  let offset = 0
  while (true) {
    const {done, value} = await reader.read()
    if (done) break
    data.set(value, offset)
    offset += value.length
    advance(value.length)
  }
  if (offset !== size) throw new Error('Incomplete audio')
  return data.buffer
}

export async function preloadAudio(bank: Map<string, Clip>, progress: (fraction: number) => void) {
  const files = Object.entries(__AUDIO_SIZES__)
  const total = files.reduce((sum, [, size]) => sum + size, 0)
  const queue = files.filter(([file]) => !bank.has(file)).sort((a, b) => b[1] - a[1])
  let loaded = total - queue.reduce((sum, [, size]) => sum + size, 0)
  // Give the whole queue one inactivity timeout, even if every request stalls.
  const controller = new AbortController()
  let timer: ReturnType<typeof setTimeout> | undefined
  function advance(bytes: number) {
    if (!globalThis.__audio) {
      clearTimeout(timer)
      timer = setTimeout(() => controller.abort(), 30000)
    }
    loaded += bytes
    progress(loaded / total)
  }
  advance(0)
  // Decode effects and short cues without opening an output device. Keeping
  // long tracks compressed until their scenes avoids hundreds of MB of PCM.
  let decoder: OfflineAudioContext | undefined
  try { decoder = new OfflineAudioContext(1, 1, 32000) }
  catch { /* Decode from memory on the first gesture if offline decoding is disabled. */ }
  async function worker() {
    while (queue.length && !controller.signal.aborted) {
      const [file, size] = queue.shift()!
      const path = 'audio/' + file
      try {
        const bytes = await readAsset(path, size, advance, controller.signal)
        const short = file.endsWith('.wav') || size <= 512 * 1024
        bank.set(file, decoder && short ? await decoder.decodeAudioData(bytes) : bytes)
        if (globalThis.__audio) delete globalThis.__audio[path]
      } catch (error) {
        console.warn('Could not prepare ' + file, error)
      }
    }
  }
  try {
    await Promise.all(Array.from({length: globalThis.__audio ? 1 : 6}, worker))
    return bank.size === files.length
  } finally {
    clearTimeout(timer)
  }
}
