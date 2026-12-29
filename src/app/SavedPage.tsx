import { useState } from 'react'
import { BackBar } from '@/components/ui/BackBar'
import { Link, Navigate, useParams } from 'react-router-dom'
import { Bookmark, ChevronRight, Plus } from 'lucide-react'
import { AppIcon } from '@/components/ui/AppIcon'
import { LargeTitle } from '@/components/ui/PageHeader'
import { Button } from '@/components/ui/Button'
import { Pinyin } from '@/components/hanzi/Pinyin'
import { SpeakButton } from '@/components/hanzi/SpeakButton'
import { lessonName, WORDS } from '@/data/course'
import { addList, DEFAULT_LIST, editList, inLists, removeList, saveTo, useLists, useSavedWords, type WordList } from '@/lib/saved'
import { Sheet } from '@/components/ui/Sheet'
import { StrokeOrderGuide } from '@/components/hanzi/StrokeOrder'
import { CollectionEditor, CollectionIcon } from '@/components/saved/Collections'
import type { Word } from '@/data/types'

const count = (n: number) => `${n} ${n === 1 ? 'word' : 'words'}`

/** Saved words in the course (words it no longer has are left out). */
function useShown() {
  const saved = useSavedWords()
  return saved?.filter((s) => WORDS.has(s.wordId))
}

/** All (every saved word) first, then Default and the learner's collections, each with its count. */
export function SavedPage() {
  const shown = useShown(), lists = useLists()
  const [editing, setEditing] = useState<WordList | 'new' | null>(null)
  const [deleting, setDeleting] = useState<WordList | null>(null)
  if (!shown || !lists) return null
  const words = (id: string) => count(shown.filter((s) => inLists(s).includes(id)).length)
  const row = 'flex min-h-16 min-w-0 flex-1 cursor-pointer items-center gap-3.5 px-4 py-2.5 text-left transition-colors active:bg-fill'
  const action = 'grid size-9 shrink-0 cursor-pointer place-items-center rounded-full text-secondary-label hover:bg-fill hover:text-label'

  return <div className="mx-auto w-full min-w-0 space-y-7 pt-3 pb-10 sm:pt-4 md:pt-0">
    <LargeTitle eyebrow={count(shown.length)} title="Saved" pose="saved" />
    <div className="glass overflow-hidden rounded-[1.375rem]!">
      <Link to="/saved/all" className={row}>
        <CollectionIcon icon="bookmark" color="orange" />
        <span className="min-w-0 flex-1"><span className="block text-headline font-bold">All</span><span className="block text-subhead text-secondary-label">Every saved word</span></span>
        <span className="font-display text-xl font-black tabular-nums">{shown.length}</span>
        <ChevronRight aria-hidden="true" className="size-4 text-tertiary-label" />
      </Link>
    </div>
    <section>
      <div className="mb-2 flex items-baseline justify-between px-1">
        <h2 className="font-display text-[1.375rem] font-black">Collections</h2>
        <span className="text-subhead tabular-nums text-secondary-label">{lists.length + 1}</span>
      </div>
      <ul className="space-y-4">
        {[{ id: DEFAULT_LIST, name: 'Default' } as WordList, ...lists].map((l) => <li key={l.id} className="glass flex items-center overflow-hidden rounded-[1.375rem]! pr-2">
          <Link to={`/saved/${encodeURIComponent(l.id)}`} className={row}>
            <CollectionIcon icon={l.icon} color={l.color} />
            <span className="min-w-0 flex-1"><span className="block truncate text-headline font-semibold">{l.name}</span><span className="block text-subhead text-secondary-label">{words(l.id)}</span></span>
          </Link>
          {/* Default can't be renamed or deleted. */}
          {l.id !== DEFAULT_LIST && <>
            <button type="button" aria-label={`Edit ${l.name}`} onClick={() => setEditing(l)} className={action}><AppIcon name="edit" className="size-6" /></button>
            <button type="button" aria-label={`Delete ${l.name}`} onClick={() => setDeleting(l)} className={action}><AppIcon name="trash" className="size-6" /></button>
          </>}
          {l.id === DEFAULT_LIST && <ChevronRight aria-hidden="true" className="mr-2 size-4 text-tertiary-label" />}
        </li>)}
        <li><button type="button" onClick={() => setEditing('new')} className="glass flex min-h-12 w-full cursor-pointer items-center justify-center gap-2 rounded-[1.375rem]! text-callout font-bold text-[#1899d6] dark:text-[#1cb0f6]">
          <Plus aria-hidden="true" className="size-4" strokeWidth={3} />New Collection
        </button></li>
      </ul>
      <p className="mt-2 px-4 text-footnote text-secondary-label">Group saved words to review them together.</p>
    </section>

    <CollectionEditor open={!!editing} title={editing === 'new' ? 'New Collection' : 'Edit Collection'} initial={editing && editing !== 'new' ? editing : undefined}
      onClose={() => setEditing(null)}
      onDone={(name, icon, color) => void (editing === 'new' ? addList(name, icon, color) : editing && editList(editing.id, name, icon, color))} />
    <Sheet open={!!deleting} onClose={() => setDeleting(null)} label="Delete collection">
      {deleting && <div role="alertdialog" aria-label={`Delete ${deleting.name}?`} className="space-y-4 text-center">
        <p className="text-headline font-semibold">Delete “{deleting.name}”?</p>
        <p className="text-subhead text-secondary-label">Words that are in no other collection are unsaved.</p>
        <div className="grid grid-cols-2 gap-2">
          <Button variant="fill" onClick={() => setDeleting(null)}>Cancel</Button>
          <Button variant="danger" onClick={() => { void removeList(deleting.id); setDeleting(null) }}>Delete Collection</Button>
        </div>
      </div>}
    </Sheet>
  </div>
}

/** The words of All, Default or one collection, newest first. */
export function SavedWordsPage() {
  const { list = 'all' } = useParams()
  const shown = useShown(), lists = useLists()
  const [open, setOpen] = useState<Word | null>(null)
  if (!shown || !lists) return null
  const collection = list === 'all' ? null : list === DEFAULT_LIST ? { id: DEFAULT_LIST, name: 'Default' } : lists.find((l) => l.id === list)
  if (collection === undefined) return <Navigate to="/saved" replace />
  const title = collection?.name ?? 'All'
  const rows = shown.filter((s) => !collection || inLists(s).includes(collection.id))
  // From All it unsaves the word; from a collection it leaves that one, unsaved if it was the last.
  const remove = (wordId: string, now: string[]) => void saveTo(wordId, collection ? now.filter((l) => l !== collection.id) : [])

  return <div className="mx-auto w-full min-w-0 space-y-6 pb-10">
    <BackBar to="/saved" label="Back to Saved" />
    <LargeTitle eyebrow={count(rows.length)} title={title} pose="saved" />
    {!rows.length && <div className="glass-card flex flex-col items-center gap-3 rounded-3xl px-6 py-10 text-center">
      <span className="grid size-14 place-items-center rounded-full bg-tint-soft text-tint-text"><Bookmark aria-hidden="true" className="size-6" /></span>
      <p className="text-headline font-semibold">No words here yet</p>
      <p className="max-w-sm text-subhead text-secondary-label">Tap the bookmark on a word in a lesson or on the back of a review card to save it.</p>
      <Link to="/lesson" className="chunky cta mt-2 inline-flex min-h-11 items-center rounded-2xl px-5 text-subhead">Go to lessons</Link>
    </div>}
    {rows.length > 0 && <ul className="glass-card overflow-hidden rounded-3xl">
      {rows.map((s, i) => {
        const { word, lesson } = WORDS.get(s.wordId)!
        return <li key={word.id} className={`flex items-center gap-3 px-4 py-3 sm:px-5 ${i ? 'border-t border-separator' : ''}`}>
          <button type="button" onClick={() => setOpen(word)} className="flex min-w-0 flex-1 cursor-pointer items-center gap-4 rounded-2xl text-left">
            <span lang="zh-CN" className="font-han w-16 shrink-0 text-center text-3xl leading-tight break-all">{word.hanzi}</span>
            <span className="min-w-0">
              <Pinyin text={word.pinyin} className="block text-headline font-semibold" />
              <span className="block truncate text-subhead">{word.meaning}</span>
              <span className="block truncate text-caption text-secondary-label">{lessonName(lesson)} · {lesson.title}</span>
            </span>
          </button>
          <SpeakButton text={word.hanzi} size="sm" />
          <button type="button" aria-label={`Remove ${word.hanzi} from ${title}`} onClick={() => remove(word.id, inLists(s))}
            className="grid size-9 shrink-0 cursor-pointer place-items-center rounded-full bg-tint-soft text-tint-text">
            <Bookmark aria-hidden="true" className="size-[1.125rem]" fill="currentColor" />
          </button>
        </li>
      })}
    </ul>}
    <Sheet open={!!open} onClose={() => setOpen(null)} label={open ? `How to write ${open.hanzi}` : 'How to write'} tall>
      {open && <StrokeOrderGuide key={open.id} hanzi={open.hanzi} pinyin={open.pinyin} meaning={open.meaning} wordId={open.id} onClose={() => setOpen(null)} />}
    </Sheet>
  </div>
}
