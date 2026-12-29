// An AI answer cut into its pieces, each drawn its own way (components/chat/AnswerParts). As the iOS app's Gemini.chatParts.

export interface Example { hanzi: string; pinyin: string; vi: string; /** Who says it, in a dialogue. */ speaker?: string }
/** "打电话 (dǎ diànhuà) = gọi điện"; pinyin and meaning empty when left out. */
export interface Pair { zh: string; pinyin: string; vi: string }
/** A word on its card; `hanviet` is empty when it has none. */
export interface WordCard { hanzi: string; pinyin: string; hanviet: string; vi: string }
export type BlockKind = 'key' | 'parts' | 'gloss' | 'family' | 'same' | 'opposite' | 'scale' | 'time' | 'sound' | 'cards' | 'pick' | 'order'
export type Part =
  | { kind: 'text' | 'title'; text: string } | { kind: 'writing' }
  | { kind: 'card'; ex: Example } | { kind: 'reading'; lines: Example[] } | { kind: 'words'; words: WordCard[] }
  | { kind: 'list'; items: { number?: number; text: string }[] } | { kind: 'table'; rows: string[][] } | { kind: 'formula'; parts: string[] }
  | { kind: 'checks'; checks: { right: boolean; text: string; note: string }[] } | { kind: 'callout'; icon: string; text: string }
  | { kind: 'quiz'; question: string; answer: string } | { kind: 'block'; block: BlockKind; cells: string[] }

const HAN = /\p{Script=Han}/u
export const hasHan = (s: string) => HAN.test(s)
export const hanCount = (s: string) => (s.match(/\p{Script=Han}/gu) ?? []).length
const trimmed = (s: string) => s.split('|').map((x) => x.trim())

export function pair(cell: string): Pair {
  const at = cell.indexOf('='), head = (at < 0 ? cell : cell.slice(0, at)).replaceAll('**', '').trim(), vi = at < 0 ? '' : cell.slice(at + 1).trim()
  const m = /^(.+?)\s*[(（](.+)[)）]$/.exec(head)
  return m ? { zh: m[1], pinyin: m[2], vi } : { zh: head, pinyin: '', vi }
}

/** Whether a block written "@kind: a | b | c" has the parts it needs. */
const ACCEPTS: Record<BlockKind, (cells: string[]) => boolean> = {
  key: (c) => c.length > 0,
  // "@opposite: không có" is a sentence, not a word.
  same: (c) => c.length > 0 && c.every(hasHan), opposite: (c) => c.length > 0 && c.every(hasHan),
  gloss: (c) => c.length >= 2, scale: (c) => c.length >= 2, time: (c) => c.length >= 2, sound: (c) => c.length >= 2, cards: (c) => c.length >= 2,
  parts: (c) => c.length >= 3, family: (c) => c.length >= 3, order: (c) => c.length >= 3,
  // A question, two answers or more with one starred, and why.
  pick: (c) => c.length >= 4 && c.slice(1, -1).filter((x) => x.includes('*')).length === 1,
}

/**
 * [[hanzi|pinyin|vi]] is a sentence on a card; {{hanzi|pinyin|vi}} sentences in a row make one reading;
 * ((hanzi|pinyin|Hán Việt|vi)) words in a row share a card; all else is prose, read line by line by `blocks`. A mark that
 * isn't exactly that stays as written. While `writing`, a mark still open is a `writing` placeholder until it closes.
 */
export function chatParts(s: string, writing = false): Part[] {
  const parts: Part[] = []
  const prose = (t: string) => { parts.push(...blocks(t, writing)) }
  // The app draws its own marks only: a light model's HTML would show as written.
  let rest = s.replace(/<\/?(b|i|u|em|strong|br)\s*\/?>/gi, ''), from = 0
  for (;;) {
    const open = ['[[', '{{', '(('].map((m) => rest.indexOf(m, from)).filter((i) => i >= 0).sort((a, b) => a - b)[0]
    if (open === undefined) break
    const mark = rest.slice(open, open + 2), sentence = mark === '{{', word = mark === '(('
    const close = rest.indexOf(sentence ? '}}' : word ? '))' : ']]', open + 2)
    if (close < 0) {
      if (writing) { prose(rest.slice(0, open)); parts.push({ kind: 'writing' }); return parts }
      from = open + 2; continue // never closed: it is the text's own, and the marks after it still count
    }
    const body = rest.slice(open + 2, close), f = trimmed(body)
    if (!(word ? f.length === 4 && f[1] && f[3] : f.length === 3 && !f.includes('')) || /\[\[|\{\{|\(\(/.test(body) || !hasHan(f[0])) { from = open + 2; continue }
    let before = rest.slice(0, open)
    rest = rest.slice(close + 2); from = 0
    // Vietnamese or pinyin among the characters: the light model lost its way. Left out, with the line that led into it.
    if (/[\u00C0-\u024F\u1E00-\u1EFF]/.test(f[0])) {
      if (!rest.trimStart().startsWith(mark)) {
        const lines = before.trimEnd().split('\n')
        if (/^\p{L}/u.test(lines.at(-1)!)) before = lines.slice(0, -1).join('\n')
      }
      prose(before); continue
    }
    prose(before)
    // Chinese is written without spaces; a light model put them between words. Those by Latin letters stay.
    const hanzi = f[0].replace(/(?<=[\p{Script=Han}，。？！、])\s+(?=[\p{Script=Han}，。？！、])/gu, ''), last = parts.at(-1)
    if (word) {
      const w = { hanzi, pinyin: f[1], hanviet: f[2], vi: f[3] }
      if (last?.kind === 'words') last.words.push(w); else parts.push({ kind: 'words', words: [w] })
      continue
    }
    let ex: Example = { hanzi, pinyin: f[1], vi: f[2] }
    // "小明：你好！" in a dialogue: the name is shown beside the line, not read aloud with it.
    const said = sentence ? /^([\p{Script=Han}A-Za-z]{1,6})[：:]\s*([^“"].*)$/u.exec(hanzi) : null
    if (said && !'说问道答'.includes(said[1].at(-1)!)) {
      const line = (x: string) => x.replace(/^[^:：]{1,20}[:：]\s*/, '')
      ex = { hanzi: said[2], pinyin: line(f[1]), vi: line(f[2]), speaker: said[1] }
    }
    if (!sentence) parts.push({ kind: 'card', ex })
    // Sentences of one passage, with nothing but space between, read as one text.
    else if (last?.kind === 'reading') last.lines.push(ex)
    else parts.push({ kind: 'reading', lines: [ex] })
  }
  prose(rest)
  return parts
}

/** Prose cut into its headings, lists, tables and the like, each known by how its line starts. Any other line stays text. */
function blocks(s: string, writing: boolean): Part[] {
  const parts: Part[] = []
  let text: string[] = []
  const flush = () => { const t = text.join('\n').trim(); if (t) parts.push({ kind: 'text', text: t }); text = [] }
  const add = (p: Part) => {
    flush()
    const last = parts.at(-1)
    // Lines of one kind in a row are one block.
    if (last?.kind === 'list' && p.kind === 'list' && (last.items[0].number === undefined) === (p.items[0].number === undefined)) last.items.push(...p.items)
    else if (last?.kind === 'table' && p.kind === 'table') last.rows.push(...p.rows)
    else if (last?.kind === 'checks' && p.kind === 'checks') last.checks.push(...p.checks)
    else if (last?.kind === 'callout' && p.kind === 'callout' && !p.icon) last.text += '\n' + p.text
    else parts.push(p)
  }
  const lines = s.split('\n')
  for (const [i, line] of lines.entries()) {
    const l = line.trim()
    let m: RegExpExecArray | null
    if ((m = /^#{1,4}\s+(.+)$/.exec(l))) add({ kind: 'title', text: m[1].replaceAll('**', '') })
    else if ((m = /^[-•*]\s+(.+)$/.exec(l))) add({ kind: 'list', items: [{ text: m[1] }] })
    else if ((m = /^(\d{1,2})[.)]\s+(.+)$/.exec(l))) add({ kind: 'list', items: [{ number: Number(m[1]), text: m[2] }] })
    else if ((m = /^==\s*(.+?)\s*==$/.exec(l))) add({ kind: 'formula', parts: m[1].split(/[+＋]/).map((x) => x.trim()).filter(Boolean) })
    else if ((m = /^([✗✘❌✓✔✅])\uFE0F?\s*(.+)$/u.exec(l))) {
      const f = trimmed(m[2])
      add({ kind: 'checks', checks: [{ right: '✓✔✅'.includes(m[1]), text: f[0], note: f.slice(1).filter(Boolean).join(' · ') }] })
    } else if ((m = /^>\s*(\p{Extended_Pictographic}[\p{Extended_Pictographic}\p{Emoji_Modifier}\uFE0F\u200D]*)?\s*(.+)$/u.exec(l))) add({ kind: 'callout', icon: m[1] ?? '', text: m[2] })
    else if ((m = /^\?\?\s*(.+?)\s*\|\|\s*(.+)$/.exec(l))) add({ kind: 'quiz', question: m[1], answer: m[2] })
    // The answer isn't written yet: the question waits for it.
    else if (writing && i === lines.length - 1 && /^(\?\?|@)/.test(l)) { flush(); parts.push({ kind: 'writing' }); return parts }
    else if ((m = /^@([a-z]+)\s*[:：]\s*(.+)$/.exec(l)) && Object.hasOwn(ACCEPTS, m[1])) {
      const block = m[1] as BlockKind, cells = trimmed(m[2]).filter(Boolean)
      // A part missing: its words are kept, without the mark.
      if (ACCEPTS[block](cells)) add({ kind: 'block', block, cells }); else text.push(cells.join(' · '))
    } else if (l.length > 2 && l.startsWith('|') && l.endsWith('|')) {
      if (!/^[|\-: ]+$/.test(l)) add({ kind: 'table', rows: [trimmed(l.slice(1, -1))] })
    } else if (/^[-*]{3,}$/.test(l)) flush() // a rule: the blocks part the answer already
    else text.push(line)
  }
  flush()
  return parts
}

/** An answer as it is kept: no greeting, and the word asked about isn't listed as its own synonym or opposite. */
export function tidied(s: string, asked: string): string {
  const greeting = /^\s*(?:Xin chào|Chào)(?: bạn| em| các bạn)?(?: nhé| nha)?\s*[,!.]\s*/.exec(s)
  if (greeting && greeting[0].length < s.length) { s = s.slice(greeting[0].length); s = s[0].toUpperCase() + s.slice(1) }
  const words = asked.match(/\p{Script=Han}+/gu) ?? []
  if (words.length !== 1) return s
  return s.split('\n').flatMap((line) => {
    const mark = ['@same:', '@opposite:'].find((x) => line.startsWith(x))
    if (!mark) return [line]
    const cells = line.slice(mark.length).split('|'), others = cells.filter((c) => pair(c).zh !== words[0])
    return others.length === cells.length ? [line] : others.length ? [mark + others.join('|')] : []
  }).join('\n')
}

/** "(100 chữ)" asked for: a light model can't count characters, so the length is told in sentences. Empty when none is asked. */
export function lengthNote(question: string): string {
  const n = Number(/(\d{2,4})\s*(chữ|từ|字|个字)/.exec(question)?.[1] ?? 0)
  if (n < 30) return ''
  const sentences = Math.max(3, Math.round(n / 12))
  return `\n(Length: about ${n} Chinese characters, that is about ${sentences} sentences of 10 to 14 characters each. Write all ${sentences}.)`
}

if (import.meta.env.DEV) {
  const kinds = (s: string, writing = false) => chatParts(s, writing).map((p) => (p.kind === 'block' ? p.block : p.kind)).join(' ')
  const is = (s: string, want: string, writing = false) => console.assert(kinds(s, writing) === want, 'chatParts', s, kinds(s, writing))
  is('Ý là:\n[[我喜欢茶。|Wǒ xǐhuan chá.|Tôi thích trà.]]\n{{一。|Yī.|Một.}}\n{{二。|Èr.|Hai.}}\nxong [[bad]]', 'text card reading text')
  is('a [[我|wǒ', 'text writing', true)
  is('((想|xiǎng|tưởng|muốn))\n((要|yào|yếu|cần))\n## Khi nào\n- a\n- b\n1. c\n== 因为 + lý do ==\n✗ 我是高兴|sai\n✓ 我很高兴', 'words title list list formula checks')
  is('| | 想 |\n|---|---|\n| a | b |\n> 🧠 nhớ\n> tiếp\n?? hỏi || đáp\n---\n@key: nhớ\n@parts: 好 = tốt', 'table callout quiz key text')
  is('@pick: Hỏi | 不 | 没* | vì\n@same: không có\n@scale: 很 | 非常\n@pick: a | b', 'pick text scale text')
  is('@pick: Hỏi | 不', 'writing', true)
  is('Ví dụ:\n[[我 rất 好|a|b]]\nxong', 'text')
  const talk = chatParts('{{小明：你好！|Xiǎomíng: Nǐ hǎo!|Minh: Chào!}}')[0]
  console.assert(talk.kind === 'reading' && talk.lines[0].speaker === '小明' && talk.lines[0].hanzi === '你好！' && talk.lines[0].vi === 'Chào!', 'chatParts speaker', talk)
  console.assert(!JSON.stringify(chatParts('<b>缘分</b> là')).includes('<'), 'chatParts HTML')
  console.assert(JSON.stringify(pair('**打车** (dǎchē) = bắt taxi')) === '{"zh":"打车","pinyin":"dǎchē","vi":"bắt taxi"}', 'pair')
  console.assert(tidied('Chào bạn! từ này\n@same: 爱 (ài) = yêu | 喜欢 = thích', 'Giải thích từ 喜欢') === 'Từ này\n@same: 爱 (ài) = yêu ', 'tidied')
  console.assert(lengthNote('viết 120 chữ').includes('10 sentences') && !lengthNote('3 từ'), 'lengthNote')
}
