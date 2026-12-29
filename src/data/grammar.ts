/**
 * The grammar points of each lesson: one JSON file per textbook in src/data/grammar, named and laid out as its word list in
 * src/data/vocabulary: the same book and lesson fields, and `hanzi`, `pinyin`, `meaning` for anything in Chinese. A field with
 * nothing in it is left empty, not out.
 * Loaded with the Grammar tab only (components/lesson/LessonGrammar).
 */
import { chatParts } from '@/lib/chatParts'
import { LESSONS } from './course'
import type { CourseLesson } from './types'

type Examples = { hanzi: string; pinyin: string; meaning: string }[]
/** One side of a point in depth: its uses, a comparison, common mistakes, questions to check oneself. */
export interface GrammarSection { title: string; text: string; examples: Examples; notes: string }
/** `explanation`, `text` and `notes` are written in the chat's blocks (lib/chatParts). */
export interface GrammarPoint {
  title: string
  title_vi: string
  patterns: string[]
  explanation: string
  examples: Examples
  notes: string
  sections: GrammarSection[]
}
interface GrammarFile { lessons: { lesson: number; title: string; title_pinyin: string; title_vi: string; points: GrammarPoint[] }[] }

const files = import.meta.glob<GrammarFile>('./grammar/hsk*.json', { eager: true, import: 'default' })

/** A lesson's points; none for a book whose grammar isn't written yet. */
export const grammarOf = (lesson: CourseLesson): GrammarPoint[] =>
  files[`./grammar/${lesson.bookId.replace('hsk3-', 'hsk')}.json`]?.lessons.find((l) => l.lesson === lesson.number)?.points ?? []

const cards = (examples: Examples) => examples.map((e) => `[[${e.hanzi}|${e.pinyin}|${e.meaning}]]`)
/** The point in short, as one text in the chat's blocks. */
export const pointText = (p: GrammarPoint) => [...p.patterns.map((x) => `== ${x} ==`), p.explanation, ...cards(p.examples), p.notes].filter(Boolean).join('\n')
export const sectionText = (s: GrammarSection) => [s.text, ...cards(s.examples), s.notes].filter(Boolean).join('\n')
/** All the page says about a point: what the AI is told the learner has read. */
export const wholeText = (p: GrammarPoint) => [pointText(p), ...p.sections.map((s) => `## ${s.title}\n${sectionText(s)}`)].join('\n')

if (import.meta.env.DEV) {
  const kept = Object.values(files).flatMap((f) => f.lessons)
  console.assert(kept.length === LESSONS.length && kept.every((l) => LESSONS.some((x) => x.title === l.title && x.titlePinyin === l.title_pinyin && x.translation === l.title_vi && grammarOf(x) === l.points)), 'grammar: lessons differ from the books')
  for (const p of kept.flatMap((l) => l.points)) {
    const parts = chatParts(wholeText(p))
    // A mark left in the prose was not read as its block.
    const loose = parts.find((x) => x.kind === 'text' && /\[\[|\]\]|\{\{|\}\}|\(\(|==|\||^@/m.test(x.text))
    console.assert(!loose && parts.filter((x) => x.kind === 'card').length >= p.examples.length, 'grammar point', p.title_vi, loose)
  }
}
