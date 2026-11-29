import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Bookmark } from 'lucide-react'
import { LargeTitle } from '@/components/ui/PageHeader'
import { Pinyin } from '@/components/hanzi/Pinyin'
import { SaveButton } from '@/components/hanzi/SaveButton'
import { SpeakButton } from '@/components/hanzi/SpeakButton'
import { lessonName, WORDS } from '@/data/course'
import { useSavedWords } from '@/lib/saved'
import { useSettings } from '@/store/settings'
import { Sheet } from '@/components/ui/Sheet'
import { StrokeOrderGuide } from '@/components/hanzi/StrokeOrder'
import type { Word } from '@/data/types'

/** Words the learner saved from a lesson or review, newest first. */
export function SavedPage() {
  const saved = useSavedWords()
  const version = useSettings((s) => s.hskVersion)
  const [open, setOpen] = useState<Word | null>(null)
  // Only the course in use (HSK 2.0 or 3.0); words from a course the app no longer has are left out.
  const words = (saved ?? []).flatMap((s) => WORDS.get(s.wordId) ?? []).filter((w) => w.lesson.version === version)

  return <div className="mx-auto w-full max-w-3xl min-w-0 space-y-6 pt-6 pb-10 sm:pt-8">
    <LargeTitle eyebrow={saved ? `${words.length} ${words.length === 1 ? 'word' : 'words'}` : undefined} title="Saved" />
    {saved && !words.length && <div className="glass-card flex flex-col items-center gap-3 rounded-3xl px-6 py-10 text-center">
      <span className="grid size-14 place-items-center rounded-full bg-tint-soft text-tint-text"><Bookmark aria-hidden="true" className="size-6" /></span>
      <p className="text-headline font-semibold">No saved words yet</p>
      <p className="max-w-sm text-subhead text-secondary-label">Tap the bookmark on a word in a lesson or on the back of a review card to keep it here.</p>
      <Link to="/lesson" className="ink-pill mt-2 inline-flex min-h-11 items-center rounded-full px-5 text-subhead font-semibold">Go to lessons</Link>
    </div>}
    {words.length > 0 && <ul className="glass-card overflow-hidden rounded-3xl">
      {words.map(({ word, lesson }, i) => <li key={word.id} className={`flex items-center gap-3 px-4 py-3 sm:px-5 ${i ? 'border-t border-separator' : ''}`}>
        <button type="button" onClick={() => setOpen(word)} className="flex min-w-0 flex-1 cursor-pointer items-center gap-4 rounded-2xl text-left">
          <span lang="zh-CN" className="font-han w-16 shrink-0 text-center text-3xl leading-tight break-all">{word.hanzi}</span>
          <span className="min-w-0">
            <Pinyin text={word.pinyin} className="block text-headline font-semibold" />
            <span className="block truncate text-subhead">{word.meaning}</span>
            <span className="block truncate text-caption text-secondary-label">{lessonName(lesson)} · {lesson.title}</span>
          </span>
        </button>
        <SpeakButton text={word.hanzi} size="sm" />
        <SaveButton wordId={word.id} hanzi={word.hanzi} size="sm" />
      </li>)}
    </ul>}
    <Sheet open={!!open} onClose={() => setOpen(null)} label={open ? `How to write ${open.hanzi}` : 'How to write'}>
      {open && <StrokeOrderGuide key={open.id} hanzi={open.hanzi} pinyin={open.pinyin} meaning={open.meaning} onClose={() => setOpen(null)} />}
    </Sheet>
  </div>
}
