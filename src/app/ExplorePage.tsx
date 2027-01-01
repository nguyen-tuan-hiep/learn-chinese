import { memo, useEffect, useMemo, useRef, useState } from 'react'
import { AppIcon, type IconName } from '@/components/ui/AppIcon'
import { PopMenu, useDismiss } from '@/components/ui/PopMenu'
import { Mark } from '@/components/ui/GlyphIcons'
import { Sheet } from '@/components/ui/Sheet'
import { SpeakButton } from '@/components/hanzi/SpeakButton'
import { LiveMascot } from '@/components/mascot/LiveMascot'
import type { ExploreMap } from '@/lib/exploreMap'
import type { Kind, Place } from '@/lib/explorePlaces'
import hanFont from '@/assets/explore-han.woff2'

type Lib = typeof import('@/lib/explorePlaces')

const KIND: Record<Kind, { name: string; icon: IconName }> = {
  regions: { name: 'Regions', icon: 'explore' }, areas: { name: 'Areas inside regions', icon: 'areas' }, history: { name: 'History', icon: 'placeHistory' }, nature: { name: 'Nature', icon: 'placeNature' }, cities: { name: 'Cities', icon: 'placeCity' },
  food: { name: 'Food', icon: 'placeFood' }, culture: { name: 'Culture', icon: 'placeCulture' }, wildlife: { name: 'Wildlife', icon: 'placeAnimal' },
}
const AREA: Record<string, string> = { city: 'City area', autonomous: 'Autonomous prefecture', prefecture: 'Prefecture', league: 'League', county: 'County', forest: 'Forestry district' }
const typeOf = (p: Place): { name: string; icon: IconName } => p.kind ? KIND[p.kind]
  : p.sort === 'city' ? { name: 'City', icon: 'placeCity' } : p.sort === 'nature' ? KIND.nature : p.type ? { name: AREA[p.type], icon: 'explore' } : { name: 'Region', icon: 'explore' }

/** Only the characters Explore uses, in one small file: the course's font would come in some seventy pieces here. */
let fonts: Promise<unknown> | undefined
const loadFonts = () => fonts ??= (() => {
  const han = new FontFace('Explore Han', `url(${hanFont})`)
  document.fonts.add(han)
  return Promise.allSettled([han.load(), document.fonts.load('800 12px Nunito', 'Bắc Kinh')])
})()

/**
 * The illustrated map of China, as the iOS app's Explore. On its own: it reads and writes nothing of the learner's, and time
 * here is not study time (no useStudyTimer).
 */
export function ExplorePage() {
  const canvas = useRef<HTMLCanvasElement>(null), room = useRef<HTMLDivElement>(null)
  const [map, setMap] = useState<ExploreMap | null>(null)
  const [lib, setLib] = useState<Lib | null>(null)
  const [missing, setMissing] = useState<'network' | 'error' | null>(null)
  const [hidden, setHidden] = useState<ReadonlySet<Kind>>(new Set())
  const [chosen, setChosen] = useState<Place | null>(null)
  const [opened, setOpened] = useState<Place | null>(null)
  const [finding, setFinding] = useState(false)
  useEffect(() => {
    let gone = false, loaded = false, made: ExploreMap | undefined
    void (async () => {
      const { ExploreMap } = await import('@/lib/exploreMap')
      if (gone || !canvas.current || !room.current) return
      // The land first, at once. Its places take longer: they come once it has settled.
      made = new ExploreMap(canvas.current, room.current)
      made.onOpen = setOpened
      made.onChoose = setChosen
      setMap(made)
      setHidden(made.hidden)
      const wait = (ms: number) => new Promise((done) => setTimeout(done, ms)), ready = loadFonts()
      let late = true
      const [places] = await Promise.all([import('@/lib/explorePlaces'), wait(350), Promise.race([ready.then(() => { late = false }), wait(3000)])])
      if (gone) return
      loaded = true
      made.show(places)
      setLib(places)
      if (late) void ready.then(() => { if (!gone) made?.rename() })
    })().catch((e) => { console.error(e); if (!gone) setMissing(loaded ? 'error' : 'network') })
    return () => { gone = true; made?.destroy() }
  }, [])
  const hide = (h: ReadonlySet<Kind>) => { map?.setHidden(h); setHidden(h) }
  const round = 'grid size-11 cursor-pointer place-items-center rounded-full'

  const pick = (p: Place) => {
    // From a place's sheet it may be one that is hidden.
    const group = lib!.groupOf(p)
    if (hidden.has(group)) hide(new Set([...hidden].filter((k) => k !== group)))
    setFinding(false); setOpened(null)
    // Once the sheet has gone down.
    setTimeout(() => map?.goTo(p), 250)
  }

  return <div className="explore relative h-dvh overflow-hidden bg-[#ddf4ff] md:h-[calc(100dvh-1.5rem)] md:rounded-[2.5rem] dark:bg-[#17303f]">
    <h1 className="sr-only">Explore China</h1>
    <canvas ref={canvas} tabIndex={0} role="application" aria-label="Map of China. Arrow keys move it, plus and minus zoom, 0 shows all of it, Enter tells about the chosen place. Find places lists everything on the map."
      className={`absolute inset-0 size-full cursor-grab touch-none select-none outline-offset-[-6px] transition-[opacity,scale] duration-350 motion-reduce:transition-opacity ${map ? '' : 'scale-112 opacity-0 motion-reduce:scale-100'}`} />
    {/* Where the bars leave the map in sight: the whole country is fitted in here. */}
    <div ref={room} aria-hidden="true" className="pointer-events-none absolute inset-x-3 top-[calc(4.5rem+env(safe-area-inset-top))] bottom-[calc(5.5rem+var(--dock-gap))] md:inset-6" />
    <p aria-live="polite" className="sr-only">{chosen && !opened ? `${chosen.zh}, ${chosen.vi}` : ''}</p>
    {chosen && lib?.opens(chosen) && <button type="button" onClick={() => map?.open()} className="sr-only">More about {chosen.vi}</button>}
    {missing && <div role="alert" className="absolute inset-0 grid place-content-center gap-1.5 px-8 text-center">
      <p className="font-display text-title2 font-extrabold">The map can’t be opened</p>
      <p className="text-callout text-secondary-label">{missing === 'network' ? 'Check your connection, then open this page again' : 'Something went wrong. Reload the page to try again'}</p>
    </div>}
    {map && !missing && <>
      <div className="absolute top-[calc(0.625rem+env(safe-area-inset-top))] right-4 z-10 glass flex h-[3.25rem] items-center rounded-full px-1 md:top-4">
        <button type="button" onClick={() => setFinding(true)} disabled={!lib} aria-label="Find places" title="Find places" className={round}><AppIcon name="search" className="size-[1.625rem]" /></button>
        <Filter lib={lib} hidden={hidden} onHide={hide} className={round} />
        <button type="button" onClick={() => map.overview()} aria-label="Show the whole map" title="Show the whole map" className={round}><AppIcon name="overview" className="size-[1.625rem]" /></button>
      </div>
    </>}
    <Sheet open={finding} onClose={() => setFinding(false)} label="Find places" tall>
      {lib && <Finder lib={lib} hidden={hidden} onShowAll={() => hide(new Set())} onPick={pick} />}
    </Sheet>
    <Sheet open={!!opened} onClose={() => setOpened(null)} label={opened ? opened.vi : 'Place'}>
      {lib && opened && <PlaceDetails lib={lib} place={opened} onPick={pick} />}
    </Sheet>
  </div>
}

/** One of Explore's pictures; drawn when it comes near the screen. */
function Picture({ lib, id, size }: { lib: Lib; id: string; size: number }) {
  const ref = useRef<HTMLImageElement>(null)
  useEffect(() => {
    const el = ref.current!
    const seen = new IntersectionObserver(([e]) => {
      if (!e.isIntersecting) return
      seen.disconnect()
      el.src = lib.artImage(id)
    }, { rootMargin: '300px' })
    seen.observe(el)
    return () => seen.disconnect()
  }, [lib, id])
  return <img ref={ref} alt="" width={size} height={size} draggable={false} />
}

/** A landmark: its picture, names, and what it is. An area: its names, and the landmarks in it. */
function PlaceDetails({ lib, place, onPick }: { lib: Lib; place: Place; onPick: (p: Place) => void }) {
  const inside = useMemo(() => place.sort === 'area' ? lib.inside(place) : [], [lib, place])
  const region = lib.regionOf(place), type = typeOf(place)
  const row = 'flex items-center gap-3 py-2.5'
  return <div className="explore space-y-4">
    {place.art && <div className="glass glass-tint grid place-items-center rounded-[26px]! py-3.5 [--tint-mix:18%] [--tint:#89e219]"><Picture lib={lib} id={place.art} size={136} /></div>}
    <div className="flex items-center gap-3">
      <div className="min-w-0 flex-1">
        <h2 lang="zh-CN" className="font-han text-[2.25rem]">{place.zh}</h2>
        <p className="font-pinyin text-title3 font-bold text-tint-text">{place.pinyin}</p>
      </div>
      <SpeakButton text={place.zh} className="size-13!" />
    </div>
    <div>
      <p className="font-display text-title2 font-extrabold">{place.vi}</p>
      {place.en !== place.vi && <p className="text-callout text-secondary-label">{place.en}</p>}
    </div>
    <dl className="glass divide-y divide-separator rounded-[20px]! px-3.5 text-callout">
      <div className={row}><AppIcon name={type.icon} className="size-7" /><dt className="text-secondary-label">Category</dt><dd className="ml-auto text-right font-bold">{type.name}</dd></div>
      {region && <div className={row}><AppIcon name="explore" className="size-7" /><dt className="text-secondary-label">{place.wide ? 'Shown in' : 'Location'}</dt>
        <dd className="ml-auto text-right font-bold"><span lang="zh-CN" className="font-han text-lg">{region.zh}</span>{'  '}{region.vi}</dd></div>}
    </dl>
    {inside.length > 0 && <section>
      <h3 className="text-headline font-extrabold">In this area</h3>
      <Rows lib={lib} found={inside} onPick={onPick} />
    </section>}
    {place.text && place.text.split('\n\n').map((part) => <p key={part} lang="vi" className="text-body leading-relaxed">{part}</p>)}
    {place.sources.length > 0 && <div className="text-footnote">
      <p className="font-bold text-secondary-label">Sources</p>
      {place.sources.map((s) => {
        const page = s.startsWith('https')
        return <a key={s} href={page ? s : `https://en.wikipedia.org/wiki/${encodeURIComponent(s.replaceAll(' ', '_'))}`} target="_blank" rel="noreferrer"
          className="flex min-h-8 items-center text-tint-text hover:underline">{place.sort === 'area' ? 'Borders: OCHA (CC BY-IGO), fitted to this map' : s.includes('openstreetmap') ? 'River: © OpenStreetMap contributors' : page ? new URL(s).host : `Wikipedia: ${s}`}</a>
      })}
    </div>}
  </div>
}

/** What the map shows: each group on or off, at once. A dot on the button tells that some are off. */
function Filter({ lib, hidden, onHide, className }: { lib: Lib | null; hidden: ReadonlySet<Kind>; onHide: (h: ReadonlySet<Kind>) => void; className: string }) {
  const [open, setOpen] = useState(false)
  const box = useRef<HTMLDivElement>(null)
  useDismiss(open, () => setOpen(false), box)
  const toggle = (k: Kind) => { const h = new Set(hidden); if (!h.delete(k)) h.add(k); onHide(h) }
  const item = 'flex min-h-11 w-full cursor-pointer items-center gap-3 rounded-xl px-3 text-left text-subhead font-bold hover:bg-fill'
  return <div ref={box}>
    <button type="button" onClick={() => setOpen(!open)} disabled={!lib} aria-haspopup="menu" aria-expanded={open} aria-label={hidden.size ? 'Filter: some of the map is hidden' : 'Filter'} title="Filter" className={`relative ${className}`}>
      <AppIcon name="filter" className="size-[1.625rem]" />
      {hidden.size > 0 && <span aria-hidden="true" className="absolute top-1.5 right-1.5 size-3 rounded-full border-2 border-(--card-fill) bg-[#ff4b4b]" />}
    </button>
    {lib && <PopMenu open={open} aria-label="Show on the map" className="glass absolute top-full right-0 z-30 mt-2 max-h-[calc(100dvh-10rem)] w-72 overflow-y-auto rounded-2xl">
      <button type="button" role="menuitem" onClick={() => onHide(new Set(hidden.size ? [] : lib.KINDS))} className={`${item} text-tint-text`}>{hidden.size ? 'Select all' : 'Unselect all'}</button>
      <div className="mx-3 my-1 h-px bg-separator" />
      {lib.KINDS.map((k) => {
        const on = !hidden.has(k)
        return <button key={k} type="button" role="menuitemcheckbox" aria-checked={on} onClick={() => toggle(k)} className={item}>
          <AppIcon name={KIND[k].icon} className="size-6 shrink-0" />
          <span className="min-w-0 flex-1">{KIND[k].name}</span>
          <span className="text-secondary-label tabular-nums">{lib.PLACES.filter((p) => lib.groupOf(p) === k).length}</span>
          <span aria-hidden="true" className={`grid size-5 shrink-0 place-items-center rounded-full ${on ? 'bg-tint text-white' : 'border-2 border-tertiary-label'}`}>{on && <Mark name="tick" className="size-3" />}</span>
        </button>
      })}
    </PopMenu>}
  </div>
}

/** Everything the map shows as a list: to search, and the way in for screen readers. */
function Finder({ lib, hidden, onShowAll, onPick }: { lib: Lib; hidden: ReadonlySet<Kind>; onShowAll: () => void; onPick: (p: Place) => void }) {
  const [text, setText] = useState('')
  const field = useRef<HTMLInputElement>(null)
  const all = useMemo(() => lib.searchPlaces(text), [lib, text])
  const found = useMemo(() => all.filter((p) => !hidden.has(lib.groupOf(p))), [lib, all, hidden]), more = all.length - found.length
  return <div className="explore">
    <div className="sticky top-0 z-10 -mx-4 -mt-6 bg-paper pt-6 pb-2.5 sm:-mx-5 sm:-mt-7 sm:pt-7">
      <label className="mx-4 flex h-[52px] items-center gap-2.5 rounded-[18px] border-[2.5px] border-(--card-edge) bg-(--card-fill) px-[13.5px] focus-within:border-tint">
        <AppIcon name="search" className="size-6" /><span className="sr-only">Find places</span>
        <input ref={field} type="search" value={text} onChange={(e) => setText(e.target.value)} placeholder="故宫, gu gong, Tử Cấm Thành"
          enterKeyHint="search" autoComplete="off" autoCorrect="off" autoCapitalize="off" spellCheck={false}
          className="min-w-0 flex-1 bg-transparent text-[17px] font-medium text-label outline-none placeholder:text-tertiary-label [&::-webkit-search-cancel-button]:hidden" />
        {text && <button type="button" aria-label="Clear" onClick={() => { setText(''); field.current?.focus() }}
          className="grid size-[22px] shrink-0 cursor-pointer place-items-center rounded-full bg-tertiary-label text-(--card-fill)"><Mark name="cross" className="size-3.5" /></button>}
      </label>
    </div>
    {more > 0 && (text || !found.length) && <div className="flex min-h-11 items-center justify-between gap-3 text-subhead">
      <span role="status" className="text-secondary-label">{more === 1 ? '1 result is hidden' : `${more} ${text ? 'results' : 'places'} are hidden`}</span>
      <button type="button" onClick={onShowAll} className="min-h-11 cursor-pointer font-extrabold text-tint-text">Show all</button>
    </div>}
    {found.length ? <Rows lib={lib} found={found} onPick={onPick} /> : <div className="grid place-items-center gap-1.5 px-6 pt-10 text-center">
      <LiveMascot mood="thinking" size={96} />
      <p className="font-display text-title2 font-extrabold">Nothing found</p>
      <p className="text-callout text-secondary-label">{more ? 'The filter hides what there is' : 'Try a name in Chinese, pinyin, Vietnamese or English'}</p>
    </div>}
  </div>
}

function Rows({ lib, found, onPick }: { lib: Lib; found: Place[]; onPick: (p: Place) => void }) {
  return <ul>{found.map((p) => <Row key={p.id} lib={lib} place={p} onPick={onPick} />)}</ul>
}
/** Not drawn again as the list is searched. A row off the screen is not laid out. */
const Row = memo(function Row({ lib, place: p, onPick }: { lib: Lib; place: Place; onPick: (p: Place) => void }) {
  const type = typeOf(p), region = p.sort === 'region' ? undefined : lib.regionOf(p)
  return <li className="border-separator not-first:border-t [contain-intrinsic-size:auto_66px] [content-visibility:auto]">
    <button type="button" onClick={() => onPick(p)} className="flex w-full cursor-pointer items-center gap-3.5 py-2.5 text-left transition-transform active:scale-[0.98]">
      <span className="grid size-[46px] shrink-0 place-items-center">{p.sort === 'landmark' ? <Picture lib={lib} id={p.art!} size={46} /> : <AppIcon name={type.icon} className="size-8" />}</span>
      <span className="min-w-0 flex-1">
        <span className="flex flex-wrap items-baseline gap-x-2"><span lang="zh-CN" className="font-han text-xl text-label">{p.zh}</span><span className="font-pinyin text-subhead font-bold text-tint-text">{p.pinyin}</span></span>
        <span className="block text-subhead text-secondary-label">{p.vi}</span>
      </span>
      <span className="shrink-0 text-right text-caption text-tertiary-label"><b className="block">{type.name}</b>{region?.vi}</span>
    </button>
  </li>
}, (a, b) => a.place === b.place && a.lib === b.lib)
