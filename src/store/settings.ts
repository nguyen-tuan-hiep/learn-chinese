import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import { FSRS_MODEL_VERSION, FSRS_WEIGHTS } from '@/lib/fsrsScheduler'

export type Theme = 'system' | 'light' | 'dark'
/** The mascots and seasonal events of Settings › Appearance, as on iOS (Mascot, SeasonEvent). */
export type MascotName = 'baobao' | 'huhu' | 'fengfeng' | 'miaomiao' | 'pixel' | 'gungun' | 'longlong' | 'jiujiu'
export type EventName = 'none' | 'spring' | 'summer' | 'autumn' | 'winter' | 'lunarNewYear' | 'dragonBoat' | 'midAutumn' | 'halloween' | 'christmas'

/** Anki-like FSRS defaults. Existing due dates are not rewritten when these change. */
export interface SrsSettings {
  fsrsModel: typeof FSRS_MODEL_VERSION
  fsrsWeights: number[]
  desiredRetention: number
  newCardsPerDay: number
  maximumInterval: number
  learnAheadMinutes: number
}

export const DEFAULT_SRS_SETTINGS = {
  fsrsModel: FSRS_MODEL_VERSION,
  fsrsWeights: [...FSRS_WEIGHTS],
  desiredRetention: 0.9,
  newCardsPerDay: 20,
  maximumInterval: 3650,
  learnAheadMinutes: 20,
} as const satisfies SrsSettings

interface Settings {
  /** Study-time goal per day, in minutes. */
  dailyMinutes: number
  speechRate: number
  theme: Theme
  /** Who keeps you company on every page. */
  mascot: MascotName
  /** A scene to tap on Home and something falling over the app. */
  event: EventName
  /** Preferred zh-CN voice name; null = automatic. */
  voice: string | null
  /** Sidebar shows icons only (tablet and desktop). */
  sidebarCollapsed: boolean
  /** How a level shows its lessons: a winding path of stops, or the compact list (iOS LessonLayout). */
  lessonLayout: 'path' | 'list'
  /** Review cards (iOS card options): what the front asks from, and a field to type the pinyin before turning it. */
  cardFront: 'hanzi' | 'meaning'
  typePinyin: boolean
  /** Short sounds for words learned, answers, a finished lesson, the daily goal and a tap on an event's scene. */
  soundEffects: boolean
  /** Scheduler model associated with the persisted parameters. */
  fsrsModel: typeof FSRS_MODEL_VERSION
  /** Exact FSRS-6 parameters used for scheduling; persisted so backups are reproducible. */
  fsrsWeights: number[]
  /** Target probability of recalling a review card when it becomes due. */
  desiredRetention: number
  /** Maximum unseen flashcards introduced on a local calendar day. */
  newCardsPerDay: number
  /** Longest review interval FSRS may schedule, in days. */
  maximumInterval: number
  /** Show same-day learning cards this many minutes before they are due. */
  learnAheadMinutes: number
  set: (patch: Partial<Omit<Settings, 'set'>>) => void
}

export const useSettings = create<Settings>()(
  persist(
    (set) => ({
      dailyMinutes: 15,
      speechRate: 0.8,
      theme: 'system',
      mascot: 'baobao',
      event: 'none',
      voice: null,
      sidebarCollapsed: false,
      lessonLayout: 'path',
      cardFront: 'hanzi',
      typePinyin: false,
      soundEffects: true,
      ...DEFAULT_SRS_SETTINGS,
      set: (patch) => set(patch),
    }),
    {
      name: 'hanyu-settings',
      // Numbering started over; settings saved under an older number are kept as they are.
      version: 0,
      migrate: (state) => state as Settings,
      partialize: ({ dailyMinutes, speechRate, theme, mascot, event, voice, sidebarCollapsed, lessonLayout, cardFront, typePinyin, soundEffects, fsrsModel, fsrsWeights, desiredRetention, newCardsPerDay, maximumInterval, learnAheadMinutes }) => ({
        dailyMinutes, speechRate, theme, mascot, event, voice, sidebarCollapsed, lessonLayout, cardFront, typePinyin, soundEffects,
        fsrsModel, fsrsWeights, desiredRetention, newCardsPerDay, maximumInterval, learnAheadMinutes,
      }),
    },
  ),
)
