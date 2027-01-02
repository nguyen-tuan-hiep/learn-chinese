// Chat with Baobao through Google's Gemini API, on the learner's own free key (as the iOS app's Gemini.swift).
// The key, the model and the chats stay in this browser (localStorage); requests go straight to Google.
// Every answer is text, its pieces marked by kind: chatPrompt.ts tells the model how, chatParts.ts reads them.

import { useSyncExternalStore } from 'react'
import { lengthNote, tidied, type Example } from './chatParts'
import { chatInstructions, DEPTH_NOTE, GRAMMAR_NOTE, WORD_TASK } from './chatPrompt'

const BASE = 'https://generativelanguage.googleapis.com/v1beta/'
const KEY = 'baobao-gemini-key', MODEL = 'baobao-gemini-model', CHATS = 'baobao-chats', PASSAGE = 'baobao-passage-', EXPLAIN = 'baobao-explain-'
const MODELS = 'baobao-gemini-models', CHECKED = 'baobao-gemini-checked', CHECKED_AT = 'baobao-gemini-checked-at', USAGE = 'baobao-gemini-usage', LIMITS = 'baobao-gemini-limits', THINKING = 'baobao-gemini-thinking'

export type ChatKind = 'free' | 'explain' | 'compare' | 'usage' | 'sentences' | 'translate'
export interface Section { head: string; pinyin: string; note: string; examples: Example[] }
/** `sections` and `examples`: only in chats kept from when a template's answer had a fixed shape. */
export interface Message { id: string; fromUser: boolean; text: string; date: number; kind?: ChatKind; /** The grammar point a lesson's chat is about, on its first question. */ about?: string; sections?: Section[]; examples?: Example[] }
export interface Chat { id: string; messages: Message[]; updated: number }

// A tiny store so the Chat pages redraw when the key, model or chats change.
const listeners = new Set<() => void>()
let version = 0
const changed = () => { version++; listeners.forEach((l) => l()) }
export const useGemini = () => useSyncExternalStore((l) => { listeners.add(l); return () => listeners.delete(l) }, () => version)

export const getKey = () => localStorage.getItem(KEY) ?? ''
export const getModel = () => localStorage.getItem(MODEL) ?? ''
/** Another key may reach other models: they are listed and tested again. */
export function setKey(key: string) {
  if (key.trim() !== getKey()) { [MODEL, MODELS, CHECKED, CHECKED_AT].forEach((k) => localStorage.removeItem(k)); lastError = '' }
  key.trim() ? localStorage.setItem(KEY, key.trim()) : localStorage.removeItem(KEY); changed()
}
export function setModel(model: string) { localStorage.setItem(MODEL, model); changed() }
export const ready = () => !!getKey() && !!getModel()

let chatsCache: Chat[] | null = null
export function getChats(): Chat[] {
  if (!chatsCache) { try { chatsCache = JSON.parse(localStorage.getItem(CHATS) ?? '[]') } catch { chatsCache = [] } }
  return chatsCache!
}
/** The latest 50 chats, each keeping its last 200 messages, as on iOS. */
export function saveChats(chats: Chat[]) {
  chatsCache = [...chats].sort((a, b) => b.updated - a.updated).slice(0, 50).map((c) => ({ ...c, messages: c.messages.slice(-200) }))
  localStorage.setItem(CHATS, JSON.stringify(chatsCache)); changed()
}

/** Everything the AI wrote that this browser keeps: the chats, word explanations and lesson dialogues, not the key or model. */
const keptKeys = () => Object.keys(localStorage).filter((k) => k === CHATS || k.startsWith(PASSAGE) || k.startsWith(EXPLAIN))
/** The bytes it takes up (iOS Gemini.keptSize). */
export const keptSize = () => keptKeys().reduce((n, k) => n + new Blob([localStorage.getItem(k)!]).size, 0)
export function eraseKept() { keptKeys().forEach((k) => localStorage.removeItem(k)); chatsCache = null; changed() }

export const chatTitle = (c: Chat) => c.messages.find((m) => m.fromUser)?.text ?? 'New Chat'

/** One day's use of one model, as Google's usageMetadata counts it. */
export interface Usage { requests: number; input: number; output: number; thoughts: number; errors: number }
const NONE: Usage = { requests: 0, input: 0, output: 0, thoughts: 0, errors: 0 }
export interface Limit { perDay: number; perMinute: number }
export interface Model { id: string; name: string }
const read = <T,>(k: string, none: T): T => { try { return JSON.parse(localStorage.getItem(k) ?? 'null') ?? none } catch { return none } }
const keep = (k: string, v: unknown) => { try { localStorage.setItem(k, JSON.stringify(v)) } catch { /* full: an answer matters more than its count */ } }

/** The day Google counts by: its quotas start again at midnight in California. */
const googleDay = (at = Date.now()) => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Los_Angeles', year: 'numeric', month: '2-digit', day: '2-digit' }).format(at)
/** When the day's count starts again, in this device's time. */
export function resetTime() {
  const HOUR = 3_600_000, today = googleDay()
  let t = Math.ceil(Date.now() / HOUR) * HOUR
  while (googleDay(t) === today) t += HOUR
  return new Date(t).toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' })
}
/** What each model was used for over the last `days` Google days, today included (iOS Gemini.usage). */
export function usage(days: number): Record<string, Usage> {
  const since = googleDay(Date.now() - (days - 1) * 86_400_000), out: Record<string, Usage> = {}
  for (const [k, u] of Object.entries(read<Record<string, Usage>>(USAGE, {}))) if (k.slice(0, 10) >= since) out[k.slice(11)] = plus(out[k.slice(11)] ?? NONE, u)
  return out
}
const plus = (a: Usage, b: Usage): Usage => ({ requests: a.requests + b.requests, input: a.input + b.input, output: a.output + b.output, thoughts: a.thoughts + b.thoughts, errors: a.errors + b.errors })
/** Counted per day ("2026-12-29 gemini-…") and kept for 31 days: enough for the month shown. */
function record(u: Partial<Usage>, model: string) {
  const oldest = googleDay(Date.now() - 31 * 86_400_000), key = `${googleDay()} ${model}`
  const all = Object.fromEntries(Object.entries(read<Record<string, Usage>>(USAGE, {})).filter(([k]) => k >= oldest))
  recent = [...recent.filter((r) => r.at > Date.now() - 60_000), { ...NONE, ...u, at: Date.now(), model }]
  keep(USAGE, { ...all, [key]: plus(all[key] ?? NONE, { ...NONE, ...u }) }); changed()
}
/** What was used in the last minute, for the limits a minute. Not kept: a minute passes before a reload matters. */
let recent: (Usage & { at: number; model: string })[] = []
export const lastMinute = (model: string): Usage => recent.filter((r) => r.model === model && r.at > Date.now() - 60_000).reduce<Usage>(plus, NONE)
interface Meta { promptTokenCount?: number; candidatesTokenCount?: number; thoughtsTokenCount?: number }
const counted = (m?: Meta): Usage => ({ requests: 1, input: m?.promptTokenCount ?? 0, output: m?.candidatesTokenCount ?? 0, thoughts: m?.thoughtsTokenCount ?? 0, errors: 0 })

/** The free tier's, as on iOS. Google tells it only in AI Studio. */
export const freeLimit = (model: string): Limit | undefined => model.includes('flash-lite') ? { perDay: 500, perMinute: 15 } : model.startsWith('gemma') ? { perDay: 14_400, perMinute: 30 }
  : model.includes('flash') ? { perDay: 20, perMinute: 5 } : undefined
/** A model's quota: what a 429 taught or was typed in, else the free tier's. */
export const getLimit = (model: string): Limit | undefined => read<Record<string, Limit>>(LIMITS, {})[model] ?? freeLimit(model)
/** Input tokens a minute on the free tier (AI Studio, Jan 2027). */
export const tokenLimit = (model: string) => model.startsWith('gemma') ? 16_000 : 250_000
export function setLimit(model: string, limit?: Limit) { keep(LIMITS, { ...read(LIMITS, {}), [model]: limit }); changed() }

/** How much `model` can be told to think before it answers; none for Gemma and Gemini 2, which refuse a level (Google's docs, Jan 2027). */
export const levelsOf = (model: string): string[] => !model.startsWith('gemini') || model.startsWith('gemini-2') ? []
  : [...(model.includes('flash-lite') || model.startsWith('gemini-3-flash') ? ['minimal'] : []), 'low', 'medium', 'high']
/** The level picked for a model; '' leaves it to Google's default. */
export const getLevel = (model: string) => { const l = read<Record<string, string>>(THINKING, {})[model] ?? ''; return levelsOf(model).includes(l) ? l : '' }
export function setLevel(model: string, level: string) { keep(THINKING, { ...read(THINKING, {}), [model]: level }); changed() }
const thinking = (model: string) => (getLevel(model) ? { thinkingConfig: { thinkingLevel: getLevel(model) } } : {})

/** Which request quota a 429 names: a day's or a minute's, its size, and the wait Google asks for ("23s"). */
interface Quota { daily: boolean; limit?: number; retry?: string }
interface Detail { violations?: { quotaId?: string; quotaValue?: string }[]; retryDelay?: string }
function quota(details: Detail[] = []): Quota | undefined {
  const retry = details.find((d) => d.retryDelay)?.retryDelay
  const requests = details.flatMap((d) => d.violations ?? []).filter((v) => v.quotaId?.includes('Requests'))
  // A day's quota first: when both ran out, waiting a minute doesn't help.
  const v = requests.find((x) => x.quotaId!.includes('PerDay')) ?? requests.find((x) => x.quotaId!.includes('PerMinute'))
  if (!v) return retry ? { daily: false, retry } : undefined
  return { daily: v.quotaId!.includes('PerDay'), limit: v.quotaValue ? Number(v.quotaValue) : undefined, retry }
}

/** Google's answer was no: its status, and the quota that ran out if it names one. */
class Refused extends Error { constructor(readonly code: number, message: string, readonly quota?: Quota) { super(message) } }
async function check(r: Response) {
  if (r.ok) return
  let error: { message?: string; details?: Detail[] } | undefined
  try { error = (await r.json()).error } catch { /* not JSON */ }
  if (r.status !== 429) throw new Refused(r.status, error?.message ?? `HTTP ${r.status}`)
  const q = quota(error?.details)
  throw new Refused(429, q && !q.daily ? `Too many requests this minute${q.limit ? ` (limit ${q.limit})` : ''}. Try again in ${q.retry ?? 'a minute'}.`
    : `Today’s free limit${q?.limit ? ` (${q.limit} requests)` : ''} for this model is used up. It resets at ${resetTime()}.`, q)
}
/** The model will never answer this key: retired, not allowed, or without free requests. */
const closes = (e: Refused) => e.code === 404 || e.code === 403 || /no longer available|is not found/.test(e.message) || e.quota?.limit === 0

/** Only Flash, Flash-Lite and Gemma 4 suit short answers on a free key (Gemini.suits). */
export const suits = (id: string) => ((id.startsWith('gemini') && id.includes('flash')) || id.startsWith('gemma-4'))
  && !['image', 'tts', 'audio', 'live', 'embedding', 'robotics', 'computer-use', 'banana', 'transcribe', 'pro', 'omni', 'customtools'].some((w) => id.includes(w))

/** The models that answered their test, kept so Settings shows them at once. */
export const getModels = () => read<Model[]>(MODELS, [])
const WEEK = 7 * 86_400_000
/** Last tested over a week ago: time to list and test them again. */
export const stale = () => read(CHECKED_AT, 0) < Date.now() - WEEK
let checking = false, lastError = ''
export const isChecking = () => checking
export const getLastError = () => lastError

/** The newest stable Flash-Lite: the cheapest that writes well enough. */
function pickDefault() {
  const all = getModels(), stable = all.filter(({ id }) => !/preview|exp|latest/.test(id))
  setModel((stable.find(({ id }) => id.includes('flash-lite')) ?? stable[0] ?? all[0])?.id ?? '')
}

/** One small request: whether the model works (undefined when it was slow or the network failed: tried again next time). */
async function test(id: string, key: string): Promise<boolean | undefined> {
  try {
    const r = await fetch(`${BASE}models/${id}:generateContent`, { method: 'POST', signal: AbortSignal.timeout(20_000), headers: { 'content-type': 'application/json', 'x-goog-api-key': key },
      body: JSON.stringify({ contents: [{ role: 'user', parts: [{ text: 'Hi' }] }], generationConfig: { maxOutputTokens: 16 } }) })
    await check(r)
    record(counted((await r.json()).usageMetadata), id)
    return true
  } catch (e) {
    if (!(e instanceof Refused)) return undefined
    // A quota above 0 that ran out, or Google being busy, still means the model works.
    return (e.quota?.limit ?? 0) > 0 || e.code >= 500
  }
}

/** Lists the models this key can call and keeps those that answer one test request each, once a week (iOS Gemini.loadModels). */
export async function loadModels() {
  const key = getKey()
  if (checking || !key) return
  checking = true; lastError = ''; changed()
  try {
    const r = await fetch(`${BASE}models?pageSize=1000`, { headers: { 'x-goog-api-key': key } })
    await check(r)
    const { models = [] } = await r.json() as { models?: { name: string; displayName?: string; supportedGenerationMethods?: string[] }[] }
    const listed = models.map((m) => ({ id: m.name.replace(/^models\//, ''), m })).filter(({ id, m }) => suits(id) && m.supportedGenerationMethods?.includes('generateContent'))
      .map(({ id, m }): Model => ({ id, name: m.displayName ?? id })).sort((a, b) => (a.id < b.id ? 1 : -1))
    const known: Record<string, boolean> = stale() ? {} : read(CHECKED, {}), asks = listed.filter(({ id }) => known[id] === undefined)
    const answers = await Promise.all(asks.map(({ id }) => test(id, key)))
    // Removed or changed while the tests were out.
    if (getKey() !== key) return
    asks.forEach(({ id }, i) => { if (answers[i] !== undefined) known[id] = answers[i]! })
    keep(CHECKED, known); if (asks.length) keep(CHECKED_AT, Date.now())
    const works = listed.filter(({ id }) => known[id])
    keep(MODELS, works)
    if (!works.length) lastError = 'No model answered with this key. Check it in AI Studio, or try again later.'
    if (!works.some(({ id }) => id === getModel())) pickDefault()
  } catch (e) { if (getKey() === key) lastError = e instanceof Error ? e.message : String(e) } finally { checking = false; changed() }
  // Another key was added meanwhile.
  if (getKey() && getKey() !== key) await loadModels()
}

/** A request refused: counted, its limit learned from Google's own number, and a model closed to this key taken off the list. */
function refused(e: Refused, model: string): Error {
  record({ errors: 1 }, model)
  if (closes(e)) {
    keep(CHECKED, { ...read(CHECKED, {}), [model]: false })
    keep(MODELS, getModels().filter(({ id }) => id !== model))
    if (getModel() === model) pickDefault()
    const next = getModel()
    return new Error(`${model} can’t be used with this key, so it’s left out of the list now. ${next ? `Ask again to use ${next}.` : 'Load the models again in Settings › AI.'}`)
  }
  if (e.quota?.limit) {
    const n = e.quota.limit, old = getLimit(model) ?? { perDay: n, perMinute: n }
    setLimit(model, e.quota.daily ? { ...old, perDay: n } : { ...old, perMinute: n })
  }
  return e
}

if (import.meta.env.DEV) {
  const q = quota([{ violations: [{ quotaId: 'GenerateRequestsPerMinutePerProjectPerModel-FreeTier', quotaValue: '15' }, { quotaId: 'GenerateRequestsPerDayPerProjectPerModel-FreeTier', quotaValue: '500' }] }, { retryDelay: '23s' }])
  console.assert(q?.daily && q.limit === 500 && q.retry === '23s', 'quota: the day first', q)
  console.assert(closes(new Refused(429, '', { daily: true, limit: 0 })) && !closes(new Refused(429, '', q)) && !closes(new Refused(400, 'bad')), 'closes')
  console.assert(levelsOf('gemini-3.8-flash').join() === 'low,medium,high' && levelsOf('gemini-3.5-flash-lite')[0] === 'minimal' && !levelsOf('gemma-4-26b-a4b-it').length, 'levelsOf')
  console.assert(googleDay(Date.UTC(2026, 11, 29, 7, 59)) === '2026-12-28' && googleDay(Date.UTC(2026, 11, 29, 8)) === '2026-12-29', 'googleDay')
}

/** A message as context for the next question: the text, then its sections and examples, a line each. */
const context = (m: Message) => [m.text,
  ...(m.sections ?? []).flatMap((x) => [`${x.head} (${x.pinyin}): ${x.note}`, ...x.examples.map((e) => `${e.hanzi} (${e.pinyin}) ${e.vi}`)]),
  ...(m.examples ?? []).map((e) => `${e.hanzi} (${e.pinyin}) ${e.vi}`),
].join('\n') + (m.fromUser && m.kind && m.kind !== 'free' ? `\n(Asked with the ${m.kind} template.)` : '')

/** Asks the chosen model, the answer streamed: `partial` gets the text so far. */
async function send(contents: { role: string; parts: { text: string }[] }[], instructions: string, partial: (text: string) => void, signal?: AbortSignal): Promise<string> {
  const model = getModel()
  // Gemma before 4 refuses a system instruction: it goes in front of the first turn instead.
  const plain = model.startsWith('gemma') && !model.startsWith('gemma-4')
  if (plain) contents[0].parts[0].text = instructions + '\n\n' + contents[0].parts[0].text
  return stream({ ...(plain ? {} : { systemInstruction: { parts: [{ text: instructions }] } }), contents, generationConfig: { maxOutputTokens: 8192, ...thinking(model) } }, partial, signal)
}

/** One streamed request to the chosen model: `partial` gets the text so far, the whole of it is returned. */
async function stream(body: object, partial: (text: string) => void, signal?: AbortSignal): Promise<string> {
  const model = getModel()
  let text = '', buffer = '', finish: string | undefined, meta: Meta | undefined
  lastError = ''
  try {
    const r = await fetch(`${BASE}models/${model}:streamGenerateContent?alt=sse`, {
      method: 'POST', signal, headers: { 'content-type': 'application/json', 'x-goog-api-key': getKey() }, body: JSON.stringify(body),
    })
    await check(r)
    // Taken: it counts, even when stopped or cut off before the end.
    try {
      const reader = r.body!.pipeThrough(new TextDecoderStream()).getReader()
      for (;;) {
        const { value, done } = await reader.read()
        if (done) break
        buffer += value
        const lines = buffer.split('\n'); buffer = lines.pop()!
        for (const line of lines) {
          if (!line.startsWith('data:')) continue
          const piece = JSON.parse(line.slice(5)), c = piece.candidates?.[0]
          meta = piece.usageMetadata ?? meta
          text += (c?.content?.parts ?? []).filter((p: { thought?: boolean }) => !p.thought).map((p: { text?: string }) => p.text ?? '').join('')
          if (c?.finishReason) finish = c.finishReason
          partial(text)
        }
      }
    } finally { record(counted(meta), model) }
  } catch (e) {
    const error = e instanceof Refused ? refused(e, model) : e
    if (!signal?.aborted) lastError = error instanceof Error ? error.message : String(error)
    throw error
  }
  if (!finish) throw new Error('The answer was cut off before the end. Ask again.')
  if (finish !== 'STOP') throw new Error(finish === 'MAX_TOKENS' ? 'The answer was too long.' : `Stopped: ${finish.toLowerCase()}`)
  if (!text.trim()) throw new Error('Empty reply. Ask again.')
  return text.trim()
}

/** Baobao's answer to the last user message (asked as `kind`), with the earlier ones (up to 5) as context. */
export async function reply(messages: Message[], partial: (text: string) => void, signal: AbortSignal, kind: ChatKind = 'free'): Promise<Message> {
  const turns = messages.slice(-6)
  while (turns.length && !turns[0].fromUser) turns.shift()
  const contents = turns.map((m) => ({ role: m.fromUser ? 'user' : 'model', parts: [{ text: context(m) }] }))
  // A text of a length asked for is only that text.
  const asked = messages.at(-1)!.text, length = lengthNote(asked)
  contents.at(-1)!.parts[0].text += length || DEPTH_NOTE
  // Told with every question, so later ones about it still have it.
  const about = messages.find((m) => m.about)?.about
  const text = await send(contents, chatInstructions(kind, length ? 0 : 5) + (about ? GRAMMAR_NOTE + about : ''), (t) => partial(tidied(t, asked)), signal)
  return { id: crypto.randomUUID(), date: Date.now(), fromUser: false, text: tidied(text, asked) }
}

/** One line of a lesson dialogue: who says it, its words in order, pinyin and Vietnamese (iOS Gemini.Line). */
export interface Line { speaker: string; tokens: string[]; pinyin: string; vi: string }
export interface Passage { title: string; lines: Line[]; model?: string; date?: number }

const PASSAGE_RULES = `You write reading practice for a Vietnamese learner of Mandarin Chinese (New HSK course), in simplified Chinese.
Write a short natural dialogue of 6–10 lines that uses as many of the lesson's new words as fit naturally.
Choose 2 to 4 speakers to fit the scene: use 3 or 4 when it suits (a class, a family, friends, a shop), not always 2.
Every other word must be simpler than the lesson's level: no harder vocabulary or grammar.
- title: a short Chinese title.
- speaker: the speaker's name in Chinese; use the lesson's proper nouns as names when there are people among them.
- tokens: the line split into words and punctuation marks, in order; joined they must give the line exactly.
  Keep each of the lesson's words as one token. Tokens are Chinese characters and Chinese punctuation only:
  never pinyin, Latin letters or line breaks.
- pinyin: the whole line with tone marks. vi: a natural Vietnamese translation.`
const PASSAGE_SCHEMA = { type: 'object', properties: {
  title: { type: 'string' },
  lines: { type: 'array', minItems: 6, maxItems: 10, items: { type: 'object', properties: {
    speaker: { type: 'string' }, tokens: { type: 'array', items: { type: 'string' } }, pinyin: { type: 'string' }, vi: { type: 'string' },
  }, required: ['speaker', 'tokens', 'pinyin', 'vi'] } },
}, required: ['title', 'lines'] }

/** The dialogue last written for a lesson, kept on this device until asked again. */
export const keptPassage = (lessonId: string): Passage | null => { try { return JSON.parse(localStorage.getItem(PASSAGE + lessonId) ?? 'null') } catch { return null } }

/** JSON still being written, read as far as it goes: cut back to where closing what is open makes it whole. */
export function partialJson(s: string): unknown {
  for (let end = s.length; end > 0; end--) {
    const part = s.slice(0, end), open: string[] = []
    let quoted = false
    for (let i = 0; i < part.length; i++) {
      const c = part[i]
      if (quoted) { if (c === '\\') i++; else if (c === '"') quoted = false }
      else if (c === '"') quoted = true
      else if (c === '{' || c === '[') open.push(c === '{' ? '}' : ']')
      else if (c === '}' || c === ']') open.pop()
    }
    try { return JSON.parse(part + (quoted ? '"' : '') + open.reverse().join('')) } catch { /* mid-key or after a comma: a little less */ }
  }
  return null
}

/** The dialogue in a reply, whole or still being written: only the lines that have begun to say something. */
function readPassage(text: string): Passage | null {
  const at = text.indexOf('{'), whole = text.lastIndexOf('}') + 1
  if (at < 0) return null
  let out: Partial<Passage> | null
  try { out = JSON.parse(text.slice(at, whole)) } catch { out = partialJson(text.slice(at)) as Partial<Passage> | null }
  const lines = (Array.isArray(out?.lines) ? out.lines as Partial<Line>[] : []).map((l) => ({
    speaker: l.speaker ?? '', tokens: (l.tokens ?? []).map((t) => t.replace(/\n/g, '')).filter(Boolean), pinyin: l.pinyin ?? '', vi: l.vi ?? '',
  })).filter((l) => l.speaker && l.tokens.length)
  return out?.title ? { title: out.title, lines } : null
}

/** A dialogue built on one lesson's words (iOS Gemini.passage), streamed: `partial` gets what is written so far. Plain Gemma models get the schema in the prompt. */
export async function passage(lesson: { id: string; book: string; number: number; title: string; words: { hanzi: string; pinyin: string; meaning: string }[]; properNouns: { hanzi: string; meaning: string }[] }, partial: (p: Passage) => void): Promise<Passage> {
  const model = getModel(), plain = model.startsWith('gemma') && !model.startsWith('gemma-4')
  const words = lesson.words.map((w) => `${w.hanzi} (${w.pinyin}): ${w.meaning}`).join('\n')
  const names = lesson.properNouns.map((w) => `${w.hanzi} (${w.meaning})`).join(', ')
  const prompt = `${lesson.book}, lesson ${lesson.number}: ${lesson.title}\nNew words:\n${words}` + (names ? `\nProper nouns: ${names}` : '')
  const text = await stream(plain
    ? { contents: [{ role: 'user', parts: [{ text: `${PASSAGE_RULES}\n\nReply with only a JSON object matching this JSON schema:\n${JSON.stringify(PASSAGE_SCHEMA)}\n\n${prompt}` }] }], generationConfig: { maxOutputTokens: 8192 } }
    : { systemInstruction: { parts: [{ text: PASSAGE_RULES }] }, contents: [{ role: 'user', parts: [{ text: prompt }] }],
      generationConfig: { maxOutputTokens: 8192, ...thinking(model), responseMimeType: 'application/json', responseJsonSchema: PASSAGE_SCHEMA } },
  (t) => { const p = readPassage(t); if (p) partial(p) })
  const read = readPassage(text)
  if (!read?.lines.length) throw new Error('Unreadable reply. Ask again.')
  const out = { ...read, model, date: Date.now() }
  localStorage.setItem(PASSAGE + lesson.id, JSON.stringify(out))
  return out
}

if (import.meta.env.DEV) {
  const whole = '{"title":"买\\"茶","lines":[{"speaker":"李","tokens":["你","好"],"vi":"Chào"},{"speaker":"王","tokens":["好"]}]}'
  for (let i = 1; i <= whole.length; i++) console.assert(partialJson(whole.slice(0, i)) !== null, 'partialJson', whole.slice(0, i))
  console.assert(JSON.stringify(partialJson(whole)) === whole, 'partialJson whole')
  console.assert(readPassage(whole.slice(0, 52))?.lines[0].tokens[0] === '你', 'readPassage', readPassage(whole.slice(0, 52)))
}

export interface Compare { hanzi: string; pinyin: string; vi: string; difference: string }
/** `text` is the answer in the chat's blocks; the other fields are only in those kept from before there were blocks. */
export interface Answer { text?: string; meaning?: string; hanviet?: string; examples?: Example[]; tip?: string; similar?: Compare[]; lookalike?: Compare[]; model?: string; date?: number }

/** The AI explanation kept for a word, if it was asked for before (iOS Gemini.kept). */
export const keptAnswer = (wordId: string): Answer | null => { try { return JSON.parse(localStorage.getItem(EXPLAIN + wordId) ?? 'null') } catch { return null } }

/** Explains a word in the chat's blocks (iOS Gemini.explain). Kept per word. */
export async function explain(word: { id: string; hanzi: string; pinyin: string; meaning: string }, level: string | undefined, partial: (a: Answer) => void): Promise<Answer> {
  const model = getModel() // it may be changed while this one answers
  const prompt = `Word: ${word.hanzi} (${word.pinyin})${level ? `, ${level}` : ''}. Course meaning: ${word.meaning}.`
  const text = await send([{ role: 'user', parts: [{ text: prompt + DEPTH_NOTE }] }], chatInstructions('explain', 5, WORD_TASK), (t) => partial({ text: tidied(t, word.hanzi) }))
  const out: Answer = { text: tidied(text, word.hanzi), model, date: Date.now() }
  localStorage.setItem(EXPLAIN + word.id, JSON.stringify(out))
  return out
}
