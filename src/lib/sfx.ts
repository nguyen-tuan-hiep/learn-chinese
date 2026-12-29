import { useSettings } from '@/store/settings'

/*
 * Short interface sounds, the iOS app's own files (App/Resources/Sounds). An event's sound is named after the event.
 * Off with Settings › Sound › Sound effects; the voice that reads words is another matter (speech.ts).
 */
let context: AudioContext | null = null
const files = new Map<string, Promise<ArrayBuffer>>(), decoded = new Map<string, Promise<AudioBuffer>>()

const file = (name: string) => {
  let f = files.get(name)
  if (!f) {
    f = fetch(`${import.meta.env.BASE_URL}sounds/${name}.wav`).then((r) => { if (!r.ok) throw new Error(`No sound ${name}`); return r.arrayBuffer() })
    // Offline the first time: tried again the next.
    f.catch(() => files.delete(name))
    files.set(name, f)
  }
  return f
}

/** Fetches sounds ahead, so the first one plays without delay. */
export const prepareSfx = (...names: string[]) => { if (useSettings.getState().soundEffects) names.forEach((n) => void file(n).catch(() => {})) }

export async function playSfx(name: string) {
  if (!useSettings.getState().soundEffects) return
  const asked = performance.now()
  try {
    const ctx = (context ??= new AudioContext())
    // Asked for within the tap itself: Safari only lets sound start from one.
    const running = ctx.state === 'running' ? null : ctx.resume()
    let sound = decoded.get(name)
    if (!sound) {
      sound = file(name).then((b) => ctx.decodeAudioData(b.slice(0)))
      sound.catch(() => decoded.delete(name))
      decoded.set(name, sound)
    }
    const [buffer] = await Promise.all([sound, running])
    // Held back until a later tap, or by a slow network: a sound that late means nothing.
    if (performance.now() - asked > 1000) return
    const source = ctx.createBufferSource()
    source.buffer = buffer
    source.connect(ctx.destination)
    source.start()
  } catch { /* a sound is never worth an error */ }
}
