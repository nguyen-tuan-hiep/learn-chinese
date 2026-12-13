import { useLiveQuery } from 'dexie-react-hooks'
import { db, type SavedWord, type WordList } from './db'
import { useSync } from './sync'

/** Default: the collection every saved word without another goes in. It has no row. */
export const DEFAULT_LIST = 'default'

/** The collections a word shows in: none when unsaved; Default when saved with none (older rows, older apps'). */
export function inLists(w: SavedWord | undefined): string[] {
  if (!w?.savedAt) return []
  return w.lists?.length ? w.lists : [DEFAULT_LIST]
}

/** Unsaved rows and deleted collections wait for sync to push their delete; with sync off there is nobody to tell. */
const syncing = () => !!useSync.getState().key

/** Puts a word in exactly these collections; none unsaves it. It keeps its first save time while it stays saved. */
export async function saveTo(wordId: string, lists: string[]) {
  const row = await db.saved.get(wordId)
  if (lists.length) await db.saved.put({ wordId, savedAt: row?.savedAt ?? Date.now(), lists })
  else if (row) await (syncing() ? db.saved.put({ wordId }) : db.saved.delete(wordId))
}

export async function addList(name: string, icon?: string, color?: string) {
  const id = crypto.randomUUID().toUpperCase()
  await db.lists.put({ id, name, icon, color, created: Date.now() })
  return id
}

export async function editList(id: string, name: string, icon?: string, color?: string) {
  await db.lists.update(id, { name, icon, color })
}

/** Deletes a collection. Its words stay saved in their other collections; those in no other are unsaved. */
export async function removeList(id: string) {
  await db.transaction('rw', [db.saved, db.lists], async () => {
    for (const w of await db.saved.toArray()) {
      if (!inLists(w).includes(id)) continue
      await saveTo(w.wordId, inLists(w).filter((l) => l !== id))
    }
    await (syncing() ? db.lists.update(id, { removed: true }) : db.lists.delete(id))
  })
}

export function useSavedRow(wordId: string) {
  return useLiveQuery(() => db.saved.get(wordId), [wordId])
}

/** Saved words, newest first. */
export function useSavedWords() {
  return useLiveQuery(async () => (await db.saved.toArray()).filter((s) => s.savedAt).sort((a, b) => b.savedAt! - a.savedAt!), [], undefined)
}

/** The learner's collections, oldest first (Default not among them). */
export function useLists() {
  return useLiveQuery(async () => (await db.lists.toArray()).filter((l) => !l.removed && l.id !== DEFAULT_LIST).sort((a, b) => a.created - b.created), [], undefined)
}

export type { WordList }
