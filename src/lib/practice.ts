import { WORDS } from '@/data/course'
import type { Word } from '@/data/types'
import { getTone, normalizePinyin } from './pinyin'
import { shuffle } from './shuffle'

/** Games with words already learned: the iOS app's (Views/PracticeView.swift). Nothing about them is saved. */
export type Game = 'match' | 'listen' | 'tones' | 'tricky'
/** Questions in a game, and learned words needed to play. */
export const GAME_LENGTH = 10

export interface Question {
  word: Word
  kind: 'listen' | 'meaning' | 'tone'
  options: string[]
  answer: number
  /** The character whose tone is asked. */
  spot?: number
}

const tonesOf = (pinyin: string) => [...pinyin].map(getTone).filter((t) => t < 5)

/** The characters whose tone can be asked: every syllable marked, so marks and characters line up, and not 一 or 不, whose tone shifts with the next one. */
export function toneSpots({ hanzi, pinyin }: Pick<Word, 'hanzi' | 'pinyin'>): number[] {
  const chars = [...hanzi]
  if (!/^\p{Script=Han}+$/u.test(hanzi) || tonesOf(pinyin).length !== chars.length) return []
  return chars.flatMap((c, i) => ('一不'.includes(c) ? [] : [i]))
}

function tone(word: Word): Question {
  const spot = shuffle(toneSpots(word))[0]
  return { word, kind: 'tone', spot, options: ['ā', 'á', 'ǎ', 'à'], answer: tonesOf(word.pinyin)[spot] - 1 }
}

/** Three wrong answers beside the right one: never one that sounds, looks or means the same; words as long as this one first. */
function pick(word: Word, kind: 'listen' | 'meaning', from: Word[]): Question {
  const wrong: Word[] = [], mixed = shuffle(from)
  for (const other of [...mixed.filter((w) => w.hanzi.length === word.hanzi.length), ...mixed]) {
    if (wrong.length === 3) break
    if (![...wrong, word].some((w) => w.hanzi === other.hanzi || w.meaning === other.meaning || normalizePinyin(w.pinyin) === normalizePinyin(other.pinyin))) wrong.push(other)
  }
  const options = shuffle([...wrong, word])
  return { word, kind, options: options.map((w) => (kind === 'meaning' ? w.meaning : w.hanzi)), answer: options.indexOf(word) }
}

export function makeQuestions(game: Exclude<Game, 'match'>, words: Word[]): Question[] {
  const all = [...WORDS.values()].map((w) => w.word)
  return shuffle(words).filter((w) => game !== 'tones' || toneSpots(w).length).slice(0, GAME_LENGTH).map((w, i) => {
    if (game === 'tones') return tone(w)
    if (game === 'listen') return pick(w, 'listen', words.length > 40 ? words : all)
    return i % 3 === 0 ? pick(w, 'meaning', all) : i % 3 === 1 || !toneSpots(w).length ? pick(w, 'listen', all) : tone(w)
  })
}

/** Match's rounds of five; no hanzi or meaning comes twice in the game. */
export function makePairs(words: Word[]): Word[][] {
  const out: Word[] = []
  for (const w of shuffle(words)) if (out.length < GAME_LENGTH && !out.some((o) => o.hanzi === w.hanzi || o.meaning === w.meaning)) out.push(w)
  return Array.from({ length: Math.ceil(out.length / 5) }, (_, i) => out.slice(i * 5, i * 5 + 5))
}

if (import.meta.env.DEV) {
  const words = [...WORDS.values()].slice(0, 60).map((w) => w.word)
  for (const game of ['listen', 'tones', 'tricky'] as const) {
    const qs = makeQuestions(game, words)
    console.assert(qs.length === GAME_LENGTH && qs.every((q) => new Set(q.options).size === 4 && q.options[q.answer]), `${game} questions`)
    console.assert(qs.every((q) => q.kind !== 'listen' || q.options[q.answer] === q.word.hanzi), `${game} answers`)
  }
  const spots = (hanzi: string, pinyin: string) => toneSpots({ hanzi, pinyin }).join()
  console.assert(spots('你好', 'nǐ hǎo') === '0,1' && spots('谢谢', 'xièxie') === '' && spots('一切', 'yíqiè') === '1' && spots('差点儿', 'chàdiǎnr') === '', 'tone spots')
  console.assert(new Set(makePairs(words).flat().map((w) => w.meaning)).size === GAME_LENGTH, 'pairs')
}
