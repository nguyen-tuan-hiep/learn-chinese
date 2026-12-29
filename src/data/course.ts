/**
 * The course: New HSK (HSK 3.0), one JSON file per textbook in src/data/vocabulary (hsk1.json, hsk2.json, … hsk4a.json,
 * hsk4b.json), the same files as the iOS app's App/Resources/Data. Each file is one book, as the textbooks are; a
 * level split into volumes (4A, 4B) numbers its lessons on. Each lesson is a word list; progress is one lessonState row per word (`done.vocab`) plus one
 * per lesson.
 */
import type { CourseLesson, Word } from './types'

export interface Book {
  /** `hsk3-1`, `hsk3-4a`. */
  id: string
  level: number
  /** "HSK 1", "HSK 4A". */
  name: string
  /** e.g. "Giáo trình New HSK 4A". */
  textbook: string
  lessons: CourseLesson[]
}

interface FileWord { hanzi: string; pinyin: string; pos?: string; meaning: string; emoji?: string }

interface BookFile {
  title: string
  lessons: { title: string; title_pinyin?: string; title_vi?: string; words: FileWord[]; proper_nouns?: FileWord[] }[]
}

const files = import.meta.glob<BookFile>('./vocabulary/hsk*.json', { eager: true, import: 'default' })

const volumes = Object.entries(files).flatMap(([path, file]) => {
  const m = /hsk(\d+)([a-z]?)\.json$/.exec(path)
  return m ? [{ level: Number(m[1]), volume: m[2], file }] : []
}).sort((a, b) => a.level - b.level || a.volume.localeCompare(b.volume))

/** Ids are `hsk3-<level>-<lesson>` and `…-<index>` per word, as saved progress (and the iOS app) has them. */
const numbered = new Map<number, number>() // lessons so far in each level
export const BOOKS: Book[] = volumes.map(({ level, volume, file }) => {
  const name = `HSK ${level}${volume.toUpperCase()}`, bookId = `hsk3-${level}${volume}`
  const lessons = file.lessons.map((l): CourseLesson => {
    const number = (numbered.get(level) ?? 0) + 1
    numbered.set(level, number)
    const id = `hsk3-${level}-${String(number).padStart(2, '0')}`
    const word = (w: FileWord, wid: string): Word => {
      if (!w.hanzi || !w.meaning) throw new Error(`hsk${level}${volume}.json: a word in ${l.title} has no hanzi or meaning`)
      return { id: wid, hanzi: w.hanzi, pinyin: w.pinyin, pos: w.pos ?? '', meaning: w.meaning, emoji: w.emoji || undefined }
    }
    return {
      id, level, number, book: name, bookId, title: l.title, titlePinyin: l.title_pinyin || undefined, translation: l.title_vi || undefined,
      words: l.words.map((w, i) => word(w, `${id}-${i}`)),
      properNouns: (l.proper_nouns ?? []).map((w, i) => word(w, `${id}-p${i}`)),
    }
  })
  return { id: bookId, level, name, textbook: file.title, lessons }
})

export const LESSONS: CourseLesson[] = BOOKS.flatMap((book) => book.lessons)

export const lessonName = (lesson: Pick<CourseLesson, 'book' | 'number'>) => `${lesson.book} · Lesson ${lesson.number}`

/** Every word by id, with its lesson. */
export const WORDS: Map<string, { word: Word; lesson: CourseLesson }> = new Map(
  LESSONS.flatMap((lesson) => lesson.words.map((word) => [word.id, { word, lesson }] as const)),
)

export function findCourseLesson(id: string): CourseLesson | undefined {
  return LESSONS.find((l) => l.id === id)
}

/** The lesson after this one, or undefined at the end. */
export function followingLesson(lesson: CourseLesson): CourseLesson | undefined {
  return LESSONS[LESSONS.indexOf(lesson) + 1]
}

const CJK = /\p{Script=Han}/u

/** Characters introduced in a lesson for the first time (course order). */
export function newCharacters(lesson: CourseLesson): string[] {
  const before = new Set(LESSONS.slice(0, LESSONS.indexOf(lesson)).flatMap((l) => l.words.flatMap((w) => [...w.hanzi])))
  const out: string[] = []
  for (const w of lesson.words) for (const ch of w.hanzi) if (CJK.test(ch) && !before.has(ch) && !out.includes(ch)) out.push(ch)
  return out
}
