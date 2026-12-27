// Chat with Baobao through Google's Gemini API, on the learner's own free key (as the iOS app's Gemini.swift).
// The key, the model and the chats stay in this browser (localStorage); requests go straight to Google.
// A free question is answered as text with [[…]] / {{…}} sentence marks; a template's question (Giải thích từ, Phân biệt…)
// in its own JSON shape, drawn as cards (Gemini.chatFormat).

import { useSyncExternalStore } from 'react'

const BASE = 'https://generativelanguage.googleapis.com/v1beta/'
const KEY = 'baobao-gemini-key', MODEL = 'baobao-gemini-model', CHATS = 'baobao-chats'

export interface Example { hanzi: string; pinyin: string; vi: string }
export type ChatKind = 'free' | 'explain' | 'compare' | 'usage' | 'sentences' | 'translate'
export interface Section { head: string; pinyin: string; note: string; examples: Example[] }
export interface Message { id: string; fromUser: boolean; text: string; date: number; kind?: ChatKind; sections?: Section[]; examples?: Example[] }
export interface Chat { id: string; messages: Message[]; updated: number }
export type Part = { kind: 'text'; text: string } | { kind: 'card'; ex: Example } | { kind: 'reading'; lines: Example[] } | { kind: 'writing' }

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

const PERSONA = `You are Baobao (包包), a cheerful little steamed bun who teaches Mandarin Chinese to a Vietnamese learner (New HSK course).
Reply in Vietnamese, warm and brief: at most about 120 words unless asked for more. Write Chinese in simplified
characters with pinyin (tone marks) in brackets after it, and keep examples at the learner's level, short and natural.
The learner is a beginner: explain in everyday Vietnamese. Name grammar (kinds of word, parts of a sentence, gaps in
a pattern) in Vietnamese only, never with Chinese grammar terms, which they can't read yet.
When asked to tell words apart, say how their use differs. Correct the learner's Chinese gently when they write some.
You have already greeted the learner: answer straight away, without hello or introducing yourself.
In every answer write each Chinese word in characters, never in pinyin alone, with its pinyin in brackets after it:
**因为** (yīnwèi). You may use **bold** for the key word; no headings, lists or tables.`
const INSTRUCTIONS = PERSONA + `
Write the reply as plain text. Put each Chinese example sentence on a line of its own, with nothing else on that line:
[[我喜欢喝茶。|Wǒ xǐhuan hē chá.|Tôi thích uống trà.]]
that is [[the sentence in simplified Chinese|its pinyin with tone marks|a natural Vietnamese translation]]; the app
draws it as a card that reads it aloud. A mark holds exactly those three parts, none empty, no | inside one and no mark
inside another; Chinese left unmarked is shown as plain text. Give 0 to 3 example sentences that help, none when none would.
When the learner asks for a paragraph, passage, story, dialogue or other connected Chinese text, write it one sentence
per line in double curly marks, Chinese first, then pinyin, then Vietnamese, the lines one after another with
nothing between them:
{{我家有一只小猫。|Wǒ jiā yǒu yì zhī xiǎo māo.|Nhà tôi có một chú mèo nhỏ.}}
{{它很可爱。|Tā hěn kě'ài.|Nó rất đáng yêu.}}
The app shows them as one text to read. Keep to the requested topic, level and length. Before it write at most one short
line; add no example sentences after it, and don't write its sentences again elsewhere.
Outside these lines, write each Chinese word with its pinyin in brackets after it: **因为** (yīnwèi).
Start with the answer itself: never with a greeting such as "Chào bạn".`

const BASE_RULES = PERSONA + `
Every example sentence: tokens is the sentence split into words and punctuation, in order, joined they give the
sentence exactly, Chinese characters and Chinese punctuation only; pinyin is the whole sentence with tone marks;
vi is a natural Vietnamese translation.`
const exampleSchema = { type: 'object', properties: { tokens: { type: 'array', items: { type: 'string' } }, pinyin: { type: 'string' }, vi: { type: 'string' } }, required: ['tokens', 'pinyin', 'vi'] }
const examples = (minItems: number, maxItems: number) => ({ type: 'array', minItems, maxItems, items: exampleSchema })
const sections = (minItems: number, maxItems: number, lo: number, hi: number) => ({ type: 'array', minItems, maxItems, items: {
  type: 'object', properties: { head: { type: 'string' }, pinyin: { type: 'string' }, note: { type: 'string' }, examples: examples(lo, hi) }, required: ['head', 'pinyin', 'note', 'examples'],
} })
const shape = (fields: Record<string, unknown>) => ({ type: 'object', properties: { answer: { type: 'string' }, ...fields }, required: ['answer', ...Object.keys(fields).sort()] })

/** Each template's instructions and answer shape, word for word as iOS Gemini.chatFormat. */
const FORMATS: Record<Exclude<ChatKind, 'free'>, [string, object]> = {
  explain: [`The learner asks what a word means.
- sections: exactly one, the word asked. head: the word in characters. pinyin: its pinyin. note: one line,
  "Hán Việt: … · <part of speech> · <meaning in Vietnamese>". examples: 2 to 3 short sentences using it.
- answer: one short tip on how the word is used or a mistake to avoid, at most 50 words.`, shape({ sections: sections(1, 1, 2, 3) })],
  compare: [`The learner asks how two or more words differ.
- sections: one per word asked, in the order asked. head: the word. pinyin: its pinyin. note: 1 to 2 short
  sentences on what this word is used for, said so it contrasts with the others. examples: exactly 1 sentence
  that shows that use.
- answer: the key difference between them in one sentence.`, shape({ sections: sections(2, 4, 1, 1) })],
  usage: [`The learner asks how a word is used.
- sections: 1 to 4 sentence patterns or uses of the word, the commonest first. head: the pattern in Chinese
  with …… for a gap, such as 因为……所以……, or + between parts. A part the learner fills in is named in one
  or two Vietnamese words, telling what goes there; the only Chinese in the head is what they write as it is.
  No two heads alike. pinyin: of the head's Chinese characters only. note: when to use it, in one sentence,
  in Vietnamese. examples: exactly 1 sentence in that pattern.
- answer: one short line saying what the word is.`, shape({ sections: sections(1, 4, 1, 1) })],
  sentences: [`The learner asks for sentences with a word.
- examples: 3 to 5 natural sentences using the word, from simple to richer, at the learner's level.
- answer: one short line, at most 20 words.`, shape({ examples: examples(3, 5) })],
  translate: [`The learner asks how to say something in Chinese.
- examples: the most natural way to say it first, then up to 2 other ways (more casual, or more polite).
- answer: 1 to 2 sentences on when to use which way. Do not write the sentences again: they are shown below it.`, shape({ examples: examples(1, 3) })],
}

/** A message as context for the next question: the text, then its sections and examples, a line each. */
const context = (m: Message) => [m.text,
  ...(m.sections ?? []).flatMap((x) => [`${x.head} (${x.pinyin}): ${x.note}`, ...x.examples.map((e) => `${e.hanzi} (${e.pinyin}) ${e.vi}`)]),
  ...(m.examples ?? []).map((e) => `${e.hanzi} (${e.pinyin}) ${e.vi}`),
].join('\n') + (m.fromUser && m.kind && m.kind !== 'free' ? `\n(Asked with the ${m.kind} template.)` : '')

type Raw = { tokens?: string[]; pinyin: string; vi: string }
const example = (e: Raw): Example => ({ hanzi: (e.tokens ?? []).join('').trim(), pinyin: e.pinyin, vi: e.vi })

/** Baobao's answer to the last user message (asked as `kind`), with the earlier ones (up to 5) as context.
 *  `partial` gets the text so far (a template's answer shows only when it is whole). */
export async function reply(messages: Message[], partial: (text: string) => void, signal: AbortSignal, kind: ChatKind = 'free'): Promise<Message> {
  const model = getModel()
  const turns = messages.slice(-6)
  while (turns.length && !turns[0].fromUser) turns.shift()
  const contents = turns.map((m) => ({ role: m.fromUser ? 'user' : 'model', parts: [{ text: context(m) }] }))
  const [instructions, schema] = kind === 'free' ? [INSTRUCTIONS, null] : [BASE_RULES + '\n' + FORMATS[kind][0], FORMATS[kind][1]]
  // Gemma before 4 refuses a system instruction and JSON mode: both go in front of the first turn instead.
  const plain = model.startsWith('gemma') && !model.startsWith('gemma-4')
  if (plain) contents[0].parts[0].text = instructions + (schema ? '\n\nReply with only a JSON object matching this JSON schema:\n' + JSON.stringify(schema) : '') + '\n\n' + contents[0].parts[0].text
  const body = {
    ...(plain ? {} : { systemInstruction: { parts: [{ text: instructions }] } }), contents,
    generationConfig: { maxOutputTokens: 8192, ...(schema && !plain ? { responseMimeType: 'application/json', responseJsonSchema: schema } : {}) },
  }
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
      if (kind === 'free') partial(text)
    }
  }
  if (!finish) throw new Error('The answer was cut off before the end. Ask again.')
  if (finish !== 'STOP') throw new Error(finish === 'MAX_TOKENS' ? 'The answer was too long.' : `Stopped: ${finish.toLowerCase()}`)
  if (!text.trim()) throw new Error('Empty reply. Ask again.')
  const id = crypto.randomUUID(), date = Date.now()
  if (kind === 'free') return { id, date, fromUser: false, text: text.trim() }
  let parsed: { answer: string; sections?: (Omit<Section, 'examples'> & { examples: Raw[] })[]; examples?: Raw[] }
  try { parsed = JSON.parse(text.slice(text.indexOf('{'), text.lastIndexOf('}') + 1)) } catch { throw new Error('Unreadable reply. Ask again.') }
  return { id, date, fromUser: false, kind, text: (parsed.answer ?? '').trim(),
    sections: parsed.sections?.map((x) => ({ ...x, examples: x.examples.map(example) })), examples: parsed.examples?.map(example) }
}

/** A free answer's pieces in order: prose, sentence cards ([[…]]) and readings ({{…}} lines). As Gemini.chatParts. */
export function chatParts(s: string, writing = false): Part[] {
  const parts: Part[] = []
  const prose = (t: string) => { t = t.trim(); if (t) parts.push({ kind: 'text', text: t }) }
  let rest = s, from = 0
  for (;;) {
    const a = rest.indexOf('[[', from), b = rest.indexOf('{{', from)
    const open = a < 0 ? b : b < 0 ? a : Math.min(a, b)
    if (open < 0) break
    const sentence = rest.startsWith('{{', open)
    const close = rest.indexOf(sentence ? '}}' : ']]', open + 2)
    if (close < 0) {
      if (writing) { prose(rest.slice(0, open)); parts.push({ kind: 'writing' }); return parts }
      from = open + 2; continue
    }
    const body = rest.slice(open + 2, close), f = body.split('|').map((x) => x.trim())
    if (f.length !== 3 || f.includes('') || body.includes('[[') || body.includes('{{') || !/\p{Script=Han}/u.test(f[0])) { from = open + 2; continue }
    prose(rest.slice(0, open))
    rest = rest.slice(close + 2); from = 0
    const ex = { hanzi: f[0].replace(/(?<=[\p{Script=Han}，。？！、])\s+(?=[\p{Script=Han}，。？！、])/gu, ''), pinyin: f[1], vi: f[2] }
    const last = parts[parts.length - 1]
    if (sentence && last?.kind === 'reading') last.lines.push(ex)
    else parts.push(sentence ? { kind: 'reading', lines: [ex] } : { kind: 'card', ex })
  }
  prose(rest)
  return parts
}

if (import.meta.env.DEV) {
  // Self-check of the marks parser.
  const p = chatParts('Ý là:\n[[我喜欢茶。|Wǒ xǐhuan chá.|Tôi thích trà.]]\n{{一。|Yī.|Một.}}\n{{二。|Èr.|Hai.}}\nxong [[bad]]')
  console.assert(p.length === 4 && p[1].kind === 'card' && p[2].kind === 'reading' && p[2].lines.length === 2 && p[3].kind === 'text', 'chatParts', p)
  console.assert(chatParts('a [[我|wǒ', true).at(-1)?.kind === 'writing', 'chatParts writing')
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
export interface Answer { meaning: string; hanviet: string; examples: Example[]; tip: string; similar?: Compare[]; lookalike?: Compare[]; model?: string; date?: number }

const EXPLAIN_RULES = `You help a Vietnamese learner of Mandarin Chinese (New HSK course). Answer in Vietnamese, simply and correctly.
- meaning: what the word means and how it is used, in 1–3 short sentences.
- hanviet: the Sino-Vietnamese reading of each character, in order (e.g. 学生 → "học sinh"); empty if none.
- examples: 2 short natural sentences, using only words a learner at this level knows. pinyin with tone marks, vi is the translation.
- similar: up to 3 near-synonyms: words a learner could use in the same place but that differ in use, tone or
  grammar (e.g. 看 / 见 / 看见, 会 / 能 / 可以). Not merely related words of the same kind (今天 → 明天 is not one).
  For each, difference says in 1–2 short sentences how their use differs, with a tiny Chinese example of each. Empty if none.
- lookalike: look at each character of the word and give up to 3 common characters that look like one of them
  (e.g. 今 / 令, 人 / 入, 买 / 卖, 己 / 已). For each, difference says which stroke or part differs and a quick way to
  tell them apart. Empty only if no character has a common look-alike.
- tip: a memory trick you invent: a vivid, slightly funny mini story or picture that ties the characters' shape,
  the sound or the Hán Việt reading to the meaning. 1–3 sentences. Be creative, but don't make up a character's history.
In similar and lookalike: hanzi in simplified Chinese, pinyin with tone marks, vi a short Vietnamese meaning.`

const compareSchema = { type: 'array', maxItems: 3, items: { type: 'object', properties: { hanzi: { type: 'string' }, pinyin: { type: 'string' }, vi: { type: 'string' }, difference: { type: 'string' } }, required: ['hanzi', 'pinyin', 'vi', 'difference'] } }
const EXPLAIN_SCHEMA = { type: 'object', properties: {
  meaning: { type: 'string' }, hanviet: { type: 'string' },
  examples: { type: 'array', minItems: 2, maxItems: 2, items: { type: 'object', properties: { hanzi: { type: 'string' }, pinyin: { type: 'string' }, vi: { type: 'string' } }, required: ['hanzi', 'pinyin', 'vi'] } },
  tip: { type: 'string' }, similar: compareSchema, lookalike: compareSchema,
}, required: ['meaning', 'hanviet', 'examples', 'tip', 'similar', 'lookalike'] }

/** The AI explanation kept for a word, if it was asked for before (iOS Gemini.kept). */
export const keptAnswer = (wordId: string): Answer | null => { try { return JSON.parse(localStorage.getItem(`baobao-explain-${wordId}`) ?? 'null') } catch { return null } }

/** Explains a word: meaning, Hán Việt, examples, similar words, look-alikes, a memory trick (iOS Gemini.explain). Kept per word. */
export async function explain(word: { id: string; hanzi: string; pinyin: string; meaning: string }, level?: string): Promise<Answer> {
  const text = await askJson(EXPLAIN_RULES, EXPLAIN_SCHEMA, `Word: ${word.hanzi} (${word.pinyin})${level ? `, ${level}` : ''}. Course meaning: ${word.meaning}.`)
  let out: Answer
  try { out = JSON.parse(text.slice(text.indexOf('{'), text.lastIndexOf('}') + 1)) } catch { throw new Error('Unreadable reply. Ask again.') }
  if (!out.meaning) throw new Error('Empty reply. Ask again.')
  out = { ...out, examples: out.examples ?? [], model: getModel(), date: Date.now() }
  localStorage.setItem(`baobao-explain-${word.id}`, JSON.stringify(out))
  return out
}
