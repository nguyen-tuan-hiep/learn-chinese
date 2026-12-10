/** Pronunciation-chart entry (initials, finals, tones). */
export interface Item {
  id: string
  kind: 'syllable' | 'word'
  /** Pinyin with tone marks, syllables separated by spaces. */
  pinyin: string
  /** Text handed to the zh-CN voice (a character reads more reliably than raw pinyin). */
  say: string
  /** Sound being taught, e.g. "zh" — syllable items only. */
  label?: string
  hanzi?: string
  meaning?: string
  /** Pronunciation tip or memory story, in English. */
  note?: string
}

export interface Lesson {
  id: string
  title: string
  subtitle: string
  glyph: string
  items: Item[]
}

/** One vocabulary entry of a textbook lesson, as in the course CSVs. */
export interface Word {
  /** Progress key, also the review card ref: its lesson id plus the word's index, e.g. `hsk3-1-03-0`. */
  id: string
  hanzi: string
  /** Pinyin as the book file gives it, a word's syllables written together (e.g. "xuéshēng"). */
  pinyin: string
  /** Part of speech abbreviation from the book file ("dt.", "đt.", "n."…), empty when it has none. */
  pos: string
  /** Vietnamese gloss from the book file. */
  meaning: string
  /** Memory-aid emoji from the book file, shown next to the word. */
  emoji?: string
}

/** A lesson of the New HSK (HSK 3.0) textbooks. */
export interface CourseLesson {
  /** Level and lesson: `hsk3-1-03`. */
  id: string
  level: number
  number: number
  /** Chinese title. */
  title: string
  titlePinyin?: string
  /** Vietnamese title, when the book file has one. */
  translation?: string
  /** The textbook: "HSK 1", "HSK 4A", and its id (`hsk3-4a`). */
  book: string
  bookId: string
  words: Word[]
  /** Names of people, places and brands in the lesson: shown apart from the new words, not studied or counted. */
  properNouns: Word[]
}
