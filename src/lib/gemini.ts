// Chat with Baobao through Google's Gemini API, on the learner's own free key (as the iOS app's Gemini.swift).
// The key, the model and the chats stay in this browser (localStorage); requests go straight to Google.
// Every answer is text, its pieces marked by kind: chatPrompt.ts tells the model how, chatParts.ts reads them.

import { useSyncExternalStore } from 'react'
import { lengthNote, tidied, type Example } from './chatParts'
import { chatInstructions, DEPTH_NOTE, WORD_TASK } from './chatPrompt'

const BASE = 'https://generativelanguage.googleapis.com/v1beta/'
const KEY = 'baobao-gemini-key', MODEL = 'baobao-gemini-model', CHATS = 'baobao-chats'

export type ChatKind = 'free' | 'explain' | 'compare' | 'usage' | 'sentences' | 'translate'
export interface Section { head: string; pinyin: string; note: string; examples: Example[] }
/** `sections` and `examples`: only in chats kept from when a template's answer had a fixed shape. */
export interface Message { id: string; fromUser: boolean; text: string; date: number; kind?: ChatKind; sections?: Section[]; examples?: Example[] }
export interface Chat { id: string; messages: Message[]; updated: number }

// A tiny store so the Chat pages redraw when the key, model or chats change.
const listeners = new Set<() => void>()
let version = 0
const changed = () => { version++; listeners.forEach((l) => l()) }
export const useGemini = () => useSyncExternalStore((l) => { listeners.add(l); return () => listeners.delete(l) }, () => version)

export const getKey = () => localStorage.getItem(KEY) ?? ''
export const getModel = () => localStorage.getItem(MODEL) ?? ''
export function setKey(key: string) { key ? localStorage.setItem(KEY, key.trim()) : localStorage.removeItem(KEY); changed() }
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
export const chatTitle = (c: Chat) => c.messages.find((m) => m.fromUser)?.text ?? 'New Chat'

async function check(r: Response) {
  if (r.ok) return
  let message = `${r.status}`
  try { message = (await r.json()).error?.message ?? message } catch { /* not JSON */ }
  if (r.status === 429) message = 'Today’s free limit for this model is used up, or too many requests a minute. Try again later or pick another model.'
  throw new Error(message)
}

/** Only Flash, Flash-Lite and Gemma 4 suit short answers on a free key (Gemini.suits). */
const suits = (id: string) => ((id.startsWith('gemini') && id.includes('flash')) || id.startsWith('gemma-4'))
  && !['image', 'tts', 'audio', 'live', 'embedding', 'robotics', 'computer-use', 'banana', 'transcribe', 'pro', 'omni', 'customtools'].some((w) => id.includes(w))

/** The models this key can call to write text, newest first. */
export async function listModels(key: string): Promise<string[]> {
  const r = await fetch(`${BASE}models?pageSize=1000`, { headers: { 'x-goog-api-key': key } })
  await check(r)
  const { models = [] } = await r.json() as { models?: { name: string; supportedGenerationMethods?: string[] }[] }
  return models.map((m) => ({ id: m.name.replace(/^models\//, ''), m })).filter(({ id, m }) => suits(id) && m.supportedGenerationMethods?.includes('generateContent'))
    .map(({ id }) => id).sort().reverse()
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
  const body = { ...(plain ? {} : { systemInstruction: { parts: [{ text: instructions }] } }), contents, generationConfig: { maxOutputTokens: 8192 } }
  const r = await fetch(`${BASE}models/${model}:streamGenerateContent?alt=sse`, {
    method: 'POST', signal, headers: { 'content-type': 'application/json', 'x-goog-api-key': getKey() }, body: JSON.stringify(body),
  })
  await check(r)
  const reader = r.body!.pipeThrough(new TextDecoderStream()).getReader()
  let text = '', buffer = '', finish: string | undefined
  for (;;) {
    const { value, done } = await reader.read()
    if (done) break
    buffer += value
    const lines = buffer.split('\n'); buffer = lines.pop()!
    for (const line of lines) {
      if (!line.startsWith('data:')) continue
      const c = JSON.parse(line.slice(5)).candidates?.[0]
      text += (c?.content?.parts ?? []).filter((p: { thought?: boolean }) => !p.thought).map((p: { text?: string }) => p.text ?? '').join('')
      if (c?.finishReason) finish = c.finishReason
      partial(text)
    }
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
  const text = await send(contents, chatInstructions(kind, length ? 0 : 5), (t) => partial(tidied(t, asked)), signal)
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
export const keptPassage = (lessonId: string): Passage | null => { try { return JSON.parse(localStorage.getItem(`baobao-passage-${lessonId}`) ?? 'null') } catch { return null } }

/** One non-streamed JSON answer from the chosen model; plain Gemma models get the schema in the prompt. */
async function askJson(rules: string, schema: object, prompt: string): Promise<string> {
  const model = getModel()
  const plain = model.startsWith('gemma') && !model.startsWith('gemma-4')
  const body = plain
    ? { contents: [{ role: 'user', parts: [{ text: `${rules}\n\nReply with only a JSON object matching this JSON schema:\n${JSON.stringify(schema)}\n\n${prompt}` }] }], generationConfig: { maxOutputTokens: 8192 } }
    : { systemInstruction: { parts: [{ text: rules }] }, contents: [{ role: 'user', parts: [{ text: prompt }] }],
      generationConfig: { maxOutputTokens: 8192, responseMimeType: 'application/json', responseJsonSchema: schema } }
  const r = await fetch(`${BASE}models/${model}:generateContent`, { method: 'POST', headers: { 'content-type': 'application/json', 'x-goog-api-key': getKey() }, body: JSON.stringify(body) })
  await check(r)
  const c = (await r.json()).candidates?.[0]
  if (c?.finishReason && c.finishReason !== 'STOP') throw new Error(c.finishReason === 'MAX_TOKENS' ? 'The answer was too long.' : `Stopped: ${String(c.finishReason).toLowerCase()}`)
  return (c?.content?.parts ?? []).filter((p: { thought?: boolean }) => !p.thought).map((p: { text?: string }) => p.text ?? '').join('')
}

/** A dialogue built on one lesson's words (iOS Gemini.passage). Not streamed: shortcut, shown whole when it comes. */
export async function passage(lesson: { id: string; book: string; number: number; title: string; words: { hanzi: string; pinyin: string; meaning: string }[]; properNouns: { hanzi: string; meaning: string }[] }): Promise<Passage> {
  const model = getModel()
  const words = lesson.words.map((w) => `${w.hanzi} (${w.pinyin}): ${w.meaning}`).join('\n')
  const names = lesson.properNouns.map((w) => `${w.hanzi} (${w.meaning})`).join(', ')
  const prompt = `${lesson.book}, lesson ${lesson.number}: ${lesson.title}\nNew words:\n${words}` + (names ? `\nProper nouns: ${names}` : '')
  const text = await askJson(PASSAGE_RULES, PASSAGE_SCHEMA, prompt)
  let out: Passage
  try { out = JSON.parse(text.slice(text.indexOf('{'), text.lastIndexOf('}') + 1)) } catch { throw new Error('Unreadable reply. Ask again.') }
  if (!out.lines?.length) throw new Error('Empty reply. Ask again.')
  out = { ...out, lines: out.lines.map((l) => ({ ...l, tokens: l.tokens.map((t) => t.replace(/\n/g, '')) })), model, date: Date.now() }
  localStorage.setItem(`baobao-passage-${lesson.id}`, JSON.stringify(out))
  return out
}

export interface Compare { hanzi: string; pinyin: string; vi: string; difference: string }
/** `text` is the answer in the chat's blocks; the other fields are only in those kept from before there were blocks. */
export interface Answer { text?: string; meaning?: string; hanviet?: string; examples?: Example[]; tip?: string; similar?: Compare[]; lookalike?: Compare[]; model?: string; date?: number }

/** The AI explanation kept for a word, if it was asked for before (iOS Gemini.kept). */
export const keptAnswer = (wordId: string): Answer | null => { try { return JSON.parse(localStorage.getItem(`baobao-explain-${wordId}`) ?? 'null') } catch { return null } }

/** Explains a word in the chat's blocks (iOS Gemini.explain). Kept per word. */
export async function explain(word: { id: string; hanzi: string; pinyin: string; meaning: string }, level: string | undefined, partial: (a: Answer) => void): Promise<Answer> {
  const prompt = `Word: ${word.hanzi} (${word.pinyin})${level ? `, ${level}` : ''}. Course meaning: ${word.meaning}.`
  const text = await send([{ role: 'user', parts: [{ text: prompt + DEPTH_NOTE }] }], chatInstructions('explain', 5, WORD_TASK), (t) => partial({ text: tidied(t, word.hanzi) }))
  const out: Answer = { text: tidied(text, word.hanzi), model: getModel(), date: Date.now() }
  localStorage.setItem(`baobao-explain-${word.id}`, JSON.stringify(out))
  return out
}
