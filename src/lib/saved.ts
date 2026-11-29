import { useLiveQuery } from 'dexie-react-hooks'
import { db } from './db'

export async function setSaved(wordId: string, saved: boolean) {
  await db.saved.put(saved ? { wordId, savedAt: Date.now() } : { wordId })
}

export function useIsSaved(wordId: string) {
  return useLiveQuery(async () => !!(await db.saved.get(wordId))?.savedAt, [wordId], false)
}

/** Saved words, newest first. */
export function useSavedWords() {
  return useLiveQuery(async () => (await db.saved.toArray()).filter((s) => s.savedAt).sort((a, b) => b.savedAt! - a.savedAt!), [], undefined)
}
