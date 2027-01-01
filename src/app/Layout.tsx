import { useMascotName } from '@/components/mascot/mascots'
import { playSfx } from '@/lib/sfx'
import { cheer } from '@/store/mascot'
import { Suspense, useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { Splash } from '@/components/mascot/Splash'
import { EventFall } from '@/components/events/EventScene'
import { PillDressings } from '@/components/events/PillDressing'
import { StreakCelebration } from '@/components/mascot/StreakCelebration'
import { NewAchievements } from '@/components/achievements/NewAchievements'
import { useStudyData } from '@/lib/useStudyData'
import { AnimatePresence, animate, motion, useMotionValue, useMotionValueEvent, useTransform, type PanInfo } from 'framer-motion'
import { Link, NavLink, Outlet, useLocation, useNavigate, useNavigationType } from 'react-router-dom'
import { PanelLeftClose, PanelLeftOpen } from 'lucide-react'
import { AppIcon } from '@/components/ui/AppIcon'
import { StreakCount } from '@/components/home/StreakCount'
import { CardOptions } from '@/components/review/CardOptions'
import { ChatSettings } from '@/components/chat/ChatSettings'
import { PrintMenu } from '@/components/course/PrintMenu'
import { useSettings } from '@/store/settings'
import { useCourse } from '@/lib/courseModel'
import { useScrolled } from '@/lib/useScrollCompact'
import { useReviewQueue } from '@/lib/useReviewQueue'
import { AudioStatus } from '@/components/AudioStatus'
import { UpdatePrompt } from '@/components/UpdatePrompt'
import { spring } from '@/components/ui/motion'
import { StreakFlame } from '@/components/ui/StreakFlame'
import { FloatingCard } from '@/components/ui/FloatingCard'
import { GoalFlame } from '@/components/ui/GoalFlame'
import { NAV } from '@/components/layout/nav'
import { LINE_ICONS, MenuIcon } from '@/components/layout/DockIcons'
import { MobileMenu } from '@/components/layout/MobileMenu'
import { isSubpage } from '@/components/ui/BackBar'
import { LearnedCard, MiniStat, sideItem, TodayCard } from '@/components/layout/SidebarParts'
import { DesktopFrame } from '@/components/layout/DesktopFrame'

// Loaded on first open: it brings in every lesson's vocabulary.
import { RouteSkeleton } from './skeletons'
import { BrandMark } from '@/components/layout/BrandMark'

const SettingsIcon = LINE_ICONS['/settings']
const SearchIcon = ({ className }: { className?: string }) => <AppIcon name="search" className={className} />

function Brand() {
  return <Link to="/" data-brand className="flex items-center gap-2.5 rounded-full" aria-label="Baobao · Home">
    <BrandMark live className="size-11 shrink-0 transition-transform duration-300 ease-[cubic-bezier(0.34,1.4,0.64,1)] hover:-rotate-6 hover:scale-105" />
  </Link>
}

export function Layout() {
  const { pathname, search, state } = useLocation()
  // A page opens at its top; going back, the browser puts it where it was.
  const how = useNavigationType()
  useLayoutEffect(() => { if (how !== 'POP') window.scrollTo({ top: 0, behavior: 'instant' }) }, [pathname])
  /** The map fills the page, under the bars. */
  const full = pathname === '/explore'
  const PageIcon = LINE_ICONS['/' + (pathname.split('/')[1] ?? '')]
  // The phone tab bar's oval: where the open tab sits inside the bar (kept at the last spot, faded, when no tab is open).
  const dock = useRef<HTMLDivElement>(null)
  const [bead, setBead] = useState<{ x: number; width: number; on: boolean } | null>(null)
  const beadFirst = useRef(true)
  useLayoutEffect(() => {
    const el = dock.current
    if (!el) return
    const measure = () => {
      const on = el.querySelector<HTMLElement>('a[aria-current="page"]')
      setBead((prev) => on ? { x: on.offsetLeft, width: on.offsetWidth, on: true } : prev ? { ...prev, on: false } : null)
    }
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(el)
    return () => observer.disconnect()
  }, [pathname])
  useEffect(() => { if (bead) beadFirst.current = false }, [bead])
  // Phone menu: the header, page and tab bar slide right together (one motion value), uncovering the menu behind.
  // Everything (page, menu parallax and fade, veil) is driven by `shift`, so a swipe and a tap move the same thing.
  const [menuOpen, setMenuOpen] = useState(false)
  const [menuWidth, setMenuWidth] = useState(300)
  const [shifted, setShifted] = useState(false)
  const menuButton = useRef<HTMLButtonElement>(null)
  const width = useRef(300)
  const shift = useMotionValue(0)
  const progress = useTransform(shift, (v) => Math.min(1, v / width.current))
  const menuX = useTransform(shift, (v) => (v - width.current) * 0.3)
  useMotionValueEvent(shift, 'change', (v) => setShifted(v > 0.5))
  const measureMenu = () => {
    width.current = Math.min(document.documentElement.clientWidth * 0.82, 340)
    setMenuWidth(width.current)
  }
  // Glide to open or shut, keeping the finger's speed when a swipe hands over.
  const settle = (open: boolean, velocity = 0) => {
    setMenuOpen(open)
    animate(shift, open ? width.current : 0, { ...spring.smooth, velocity })
  }
  const openMenu = () => { measureMenu(); settle(true) }
  const closeMenu = () => settle(false)
  // Swipes: from the left edge to open, on the page or the menu to close. A fast flick wins over position.
  const dragged = useRef(false)
  const dragFrom = useRef(0)
  const swipe = {
    // Read where the page is on touch-down: onPanStart can land after the first onPan.
    onPointerDown: () => { dragged.current = false; if (!shift.get()) measureMenu(); dragFrom.current = shift.get() },
    onPanStart: () => { dragged.current = true },
    onPan: (_: PointerEvent, info: PanInfo) => shift.set(Math.min(width.current, Math.max(0, dragFrom.current + info.offset.x))),
    onPanEnd: (_: PointerEvent, info: PanInfo) => {
      const v = info.velocity.x
      settle(v > 400 ? true : v < -400 ? false : shift.get() > width.current / 2, v)
      // Runs after the click that ends a drag (framer defers it a frame), so later taps and Enter count again.
      requestAnimationFrame(() => { dragged.current = false })
    },
  }
  useEffect(() => {
    if (!menuOpen) return
    const root = document.documentElement
    root.style.overflow = 'hidden'
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') { settle(false); menuButton.current?.focus() } }
    window.addEventListener('keydown', onKey)
    return () => { root.style.overflow = ''; window.removeEventListener('keydown', onKey) }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [menuOpen])
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { if (shift.get()) settle(false) }, [pathname])
  // Stop requested audio when the learner changes pages or lesson tabs.
  useEffect(() => () => { window.speechSynthesis?.cancel() }, [pathname, search])
  const { loaded, minutesToday, streak } = useCourse()
  // Cards to review today (due + today's new words), as on Anki's deck list.
  const { counts } = useReviewQueue()
  const available = counts.fresh + counts.learning + counts.review
  const goal = useSettings((s) => s.dailyMinutes)
  // The tab's icon follows the mascot and the event, as the iOS app icon does (Settings › Appearance).
  const look = useSettings((s) => s.mascot), event = useSettings((s) => s.event)
  useEffect(() => {
    const link = document.querySelector<HTMLLinkElement>('link[rel="icon"]')
    if (link) link.href = `${import.meta.env.BASE_URL}icons/${look}-${event}.png`
  }, [look, event])

  // "/" or Ctrl/⌘+K opens the Search tab from anywhere (not while typing).
  const navigate = useNavigate()
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const typing = e.target instanceof HTMLElement && e.target.matches('input, textarea, select, [contenteditable="true"]')
      if ((e.key === 'k' || e.key === 'K') && (e.metaKey || e.ctrlKey)) { e.preventDefault(); navigate('/search') }
      else if (e.key === '/' && !typing && !e.metaKey && !e.ctrlKey && !e.altKey) { e.preventDefault(); navigate('/search') }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [navigate])

  // The mascot cheers and a card shows when the daily goal is reached; the streak screen below when the streak grows.
  // Only on a change seen while the app is open, not on load.
  const seen = useRef<number | null>(null)
  const [flame, setFlame] = useState(false)
  const [reached, setReached] = useState(false)
  const [splash, setSplash] = useState(true)
  const endSplash = useCallback(() => setSplash(false), [])
  const endFlame = useCallback(() => setFlame(false), [])
  const endReached = useCallback(() => setReached(false), [])
  const { days } = useStudyData()
  useEffect(() => {
    if (!loaded) return
    const before = seen.current
    seen.current = minutesToday
    if (before === null || minutesToday <= before) return
    if (before < goal && minutesToday >= goal) { cheer('happy', 2400); void playSfx('goal'); setReached(true) }
  }, [loaded, minutesToday, goal])
  // Today's first full minute lights the streak: it grows while the app is open (minutesToday rounds, so it can't tell).
  const seenStreak = useRef<number | null>(null)
  useEffect(() => {
    if (!loaded) return
    const before = seenStreak.current
    seenStreak.current = streak
    if (before !== null && streak > before) { cheer('starry', 2400); setFlame(true) }
  }, [loaded, streak])

  const collapsed = useSettings((s) => s.sidebarCollapsed)
  const scrolled = useScrolled()
  const name = useMascotName()
  const setSettings = useSettings((s) => s.set)
  const side = ({ isActive }: { isActive: boolean }) => sideItem(isActive, collapsed)

  return (
    <div className={`min-h-dvh overflow-x-clip transition-[padding] duration-200 motion-reduce:transition-none md:bg-(--frame) md:py-3 md:pr-3 ${collapsed ? 'md:pl-[6.5rem]' : 'md:pl-[17.5rem]'}`}>
      {/* Phone: the backdrop stays put behind the page (iOS ignores background-attachment: fixed). */}
      <div aria-hidden="true" className="page-art pointer-events-none fixed inset-0 -z-10 md:hidden" />
      <a href="#main-content" className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:rounded-full focus:bg-primary-bg focus:px-4 focus:py-2.5 focus:text-on-primary">Skip to content</a>

      <aside className={`fixed inset-y-2.5 left-2.5 z-20 hidden flex-col gap-5 [@media(max-height:70rem)]:gap-4 overflow-y-auto rounded-[1.75rem] bg-(--sidebar) py-4 shadow-(--sidebar-shadow) text-label transition-[width] duration-200 motion-reduce:transition-none md:flex ${collapsed ? 'w-[5rem] px-3' : 'w-[16rem] px-4'}`}>
        {/* Logo and course name; Home stays in the nav below. */}
        <div className={`flex items-center ${collapsed ? 'flex-col gap-3' : 'gap-1'}`}>
          <div className="flex min-w-0 flex-1 items-center gap-2 py-1 pl-1">
            <span data-brand className="size-10 shrink-0"><BrandMark live className="size-10" /></span>
            {!collapsed && <span className="min-w-0 flex-1 truncate font-display text-title3 font-black tracking-tight text-label">{name}</span>}
          </div>
          <button type="button" onClick={() => setSettings({ sidebarCollapsed: !collapsed })} aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'} aria-expanded={!collapsed}
            title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'} className="grid size-10 cursor-pointer place-items-center rounded-full text-secondary-label hover:bg-(--hover-on-ink) hover:text-label">
            {collapsed ? <PanelLeftOpen aria-hidden="true" className="size-5" /> : <PanelLeftClose aria-hidden="true" className="size-5" />}
          </button>
        </div>
        {/* Today's streak and the words learned under the name, as the iPad sidebar has them. */}
        <div>
          {collapsed
            ? <div className="grid gap-3">
              <MiniStat title={`Today ${minutesToday}/${goal} min · ${streak}-day streak`} icon={<StreakFlame className="size-6" lit={minutesToday > 0} />} value={streak} />
              <LearnedCard mini />
            </div>
            : <div className="grid gap-3"><TodayCard streak={streak} minutes={minutesToday} goal={goal} /><LearnedCard /></div>}
        </div>
        <nav aria-label="Main" className="flex flex-col gap-1.5 [@media(max-height:70rem)]:gap-0.5">
          {NAV.filter((n) => n.tab).map((n) => {
            const Icon = LINE_ICONS[n.to]
            return <NavLink key={n.to} to={n.to} end={n.end} className={side} title={collapsed ? n.label : undefined}>
              {({ isActive }) => <>
                <span aria-hidden="true" className="relative grid size-10 shrink-0 place-items-center">
                  <Icon active={isActive} className="size-6" />
                  {collapsed && n.to === '/review' && available > 0 && <span className="absolute top-0.5 right-0.5 size-3 rounded-full bg-danger ring-2 ring-(--sidebar)" />}
                </span>
                <span className={collapsed ? 'sr-only' : ''}>{n.label}</span>
                {!collapsed && n.to === '/review' && available > 0 && <span className="ml-auto text-subhead font-semibold tabular-nums text-tertiary-label">{available}</span>}
              </>}
            </NavLink>
          })}
          {/* Search last of the tabs, as iPad's sidebar has it; / still opens it. */}
          <NavLink to="/search" className={side} title={collapsed ? 'Search (/)' : undefined}>
            <span aria-hidden="true" className="grid size-10 shrink-0 place-items-center"><SearchIcon className="size-6" /></span>
            <span className={collapsed ? 'sr-only' : ''}>Search</span>
          </NavLink>
          {!collapsed && <p className="mt-4 mb-1 px-3 text-footnote font-bold text-tertiary-label [@media(max-height:70rem)]:mt-1">Library</p>}
          {NAV.filter((n) => !n.tab).map((n) => {
            const Icon = LINE_ICONS[n.to]
            return <NavLink key={n.to} to={n.to} end={n.end} className={side} title={collapsed ? n.label : undefined}>
              {({ isActive }) => <>
                <span aria-hidden="true" className="relative grid size-10 shrink-0 place-items-center">
                  <Icon active={isActive} className="size-6" />
                  {collapsed && n.to === '/review' && available > 0 && <span className="absolute top-0.5 right-0.5 size-3 rounded-full bg-danger ring-2 ring-(--sidebar)" />}
                </span>
                <span className={collapsed ? 'sr-only' : ''}>{n.label}</span>
                {!collapsed && n.to === '/review' && available > 0 && <span className="ml-auto text-subhead font-semibold tabular-nums text-tertiary-label">{available}</span>}
              </>}
            </NavLink>
          })}
          <NavLink to="/settings" className={side} title={collapsed ? 'Settings' : undefined}>
            {({ isActive }) => <>
              <span aria-hidden="true" className="grid size-10 shrink-0 place-items-center"><SettingsIcon active={isActive} className="size-6" /></span>
              <span className={collapsed ? 'sr-only' : ''}>Settings</span>
            </>}
          </NavLink>
        </nav>
      </aside>

      {/* A solid bar in the page colour: no blur, so nothing scrolling under it smears into grey. */}
      {/* Behind the page, on a grey of its own as iOS's; drifts in a little slower than the page and fades up. */}
      {shifted && <div aria-hidden="true" className="fixed inset-0 bg-(--menu-backdrop) md:hidden" />}
      {shifted && <motion.div style={{ x: menuX, opacity: progress }} {...swipe} className="fixed inset-y-0 left-0 touch-pan-y md:hidden">
        <MobileMenu width={menuWidth} onClose={closeMenu} today={{ streak, minutes: minutesToday, goal }} />
      </motion.div>}
      {/* An edge strip to swipe the menu open, as on iOS. */}
      {!menuOpen && <motion.div aria-hidden="true" {...swipe} className="fixed top-[calc(env(safe-area-inset-top)+4rem)] bottom-0 left-0 z-20 w-4 touch-pan-y md:hidden" />}
      {!isSubpage(pathname, search) && <motion.header style={{ x: shift }} className="pointer-events-none sticky top-0 z-20 pt-[env(safe-area-inset-top)] md:hidden *:*:pointer-events-auto">
        {/* Only over a scrolled page, so at rest it doesn't fade what is just under the bar. */}
        <span aria-hidden="true" className={`absolute inset-0 bg-linear-to-b from-paper from-55% to-transparent transition-opacity duration-200 ${scrolled ? '' : 'opacity-0'}`} />
        {/* Three slots: menu at the left, Baobao centred, search at the right; quiet grey glyphs, no chips. */}
        <div className="relative mx-auto grid h-[4.5rem] max-w-[51.25rem] grid-cols-[1fr_auto_1fr] items-center px-4 md:px-7">
          <button ref={menuButton} type="button" onClick={openMenu} aria-label="Menu" title="Menu" aria-expanded={menuOpen} aria-controls="mobile-menu"
            className="glass grid size-[3.25rem] cursor-pointer place-items-center justify-self-start rounded-full transition-transform active:scale-90"><MenuIcon className="size-[1.625rem]" /></button>
          {/* As iOS: the open page's icon in the middle of the bar; Baobao waits there for the opening to land. */}
          <span data-brand className="grid size-11 place-items-center">{PageIcon ? <PageIcon active className="size-[1.875rem]" /> : <Brand />}</span>
          <span className="justify-self-end">{pathname === '/' && <StreakCount className="glass min-h-[3.25rem] px-3" />}{pathname === '/review' && <CardOptions />}{pathname === '/lesson' && <PrintMenu />}{pathname === '/chat' && <ChatSettings />}</span>
        </div>
      </motion.header>}

      {/* While aside, the page paints its own backdrop so the menu behind never shows through it. */}
      <motion.div style={{ x: shift }} className={`md:min-h-[calc(100dvh-1.5rem)] ${shifted ? 'max-md:relative max-md:z-10 max-md:min-h-dvh max-md:page-art' : ''} md:rounded-[2.5rem] md:page-art md:relative md:isolate`}>
        {/* Inside the sheet: the sheet isolates, so the frame's blur must share its stacking context to sit under the notch. */}
        <EventFall className="z-[5] max-md:hidden" />
        <DesktopFrame left={collapsed ? 'left-[6.5rem]' : 'left-[17.5rem]'} />
      {/* One column for every page, as iOS readable(): 820 wide with 28 at the sides on iPad and desktop, 16 on a phone. Wider as a
          panel opens beside the page: --beside goes from 0 to 1 (components/lesson/LessonGrammar). */}
      <main id="main-content" className={full ? 'max-md:-mt-[calc(4.5rem+env(safe-area-inset-top))]' : 'mx-auto w-full max-w-[calc(51.25rem+var(--beside,0)*(min(100%,78rem)-51.25rem))] min-w-0 px-4 max-md:-mt-3 pb-[calc(6.75rem+var(--dock-gap))] md:px-7 md:pt-[4.5rem] md:pb-14'}>
        {!full && <AudioStatus />}
        <PillDressings />
        {/* Each page springs in, the next lesson from the right; while its code downloads, a placeholder of the same shape holds its place. */}
        <motion.div key={pathname} initial={state?.next ? { opacity: 0, x: 90 } : { opacity: 0, y: 12 }} animate={{ opacity: 1, x: 0, y: 0 }} transition={spring.smooth}>
          <Suspense fallback={<RouteSkeleton pathname={pathname} />}><Outlet /></Suspense>
        </motion.div>
      </main>
      </motion.div>

      {/* The page edge while the menu is open: a fade over the page and a tap target that closes it. */}
      {shifted && <motion.div style={{ x: shift }} className="fixed inset-0 z-30 md:hidden">
        <motion.button type="button" onClick={() => { if (!dragged.current) closeMenu(); dragged.current = false }} {...swipe} aria-label="Close menu"
          className="absolute inset-0 cursor-default overflow-hidden rounded-l-[2.5rem] border-l border-separator">
          <motion.span aria-hidden="true" style={{ opacity: progress }} className="absolute inset-0 bg-[color-mix(in_srgb,var(--color-paper)_55%,transparent)]" />
        </motion.button>
        {/* The page and its bars are square: these cover what of them is outside the rounded corners. */}
        {['top', 'bottom'].map((at) => <span key={at} aria-hidden="true" className="pointer-events-none absolute left-0 size-10"
          style={{ [at]: 0, background: `radial-gradient(circle at 100% ${at === 'top' ? '100%' : '0'}, transparent 2.5rem, var(--page-art) calc(2.5rem + 0.5px))` }} />)}
      </motion.div>}

      <UpdatePrompt />
      <AnimatePresence>{flame && <StreakCelebration streak={streak} days={days} close={endFlame} />}</AnimatePresence>
      {createPortal(<AnimatePresence>{reached && !splash && !flame && <FloatingCard title="Daily goal reached" text={`${goal} minutes of Chinese today. Your streak is safe.`} close={endReached}><GoalFlame /></FloatingCard>}</AnimatePresence>, document.body)}
      <NewAchievements wait={splash || flame || reached} />
      {splash && <Splash done={endSplash} />}
      {/* Phones: over the page, under the bars and Chat's box. While the menu is open the page is a layer of its own, and it falls over both. */}
      <EventFall className={`md:hidden ${shifted ? 'z-[15]' : 'z-[5]'}`} />

      <motion.nav aria-label="Main" style={{ x: shift }} className="fixed inset-x-0 bottom-0 z-20 flex md:hidden justify-center px-4 pb-(--dock-gap) pointer-events-none">
        {/* What scrolls behind and below the bar blurs away into the page (iOS's scroll edge). */}
        {!full && <span aria-hidden="true" className="absolute inset-x-0 -top-2 -bottom-6 bg-linear-to-t from-paper/80 to-transparent backdrop-blur-md [mask-image:linear-gradient(transparent,#000_55%)]" />}
        {/* Phone tab bar: a raised pill of plain icon tabs, the open one filled on an oval; the other pages live in the menu. */}
        <div className="pointer-events-auto relative flex w-full">
          {/* As wide as the page content (same side padding as <main>), the tabs sharing it evenly. */}
          <div ref={dock} className="glass relative flex w-full gap-0.5 rounded-full p-2 pb-[11px]">
            {/* 3 px more below, for the oval's lip: the same gap all round it. */}
            {/* One oval slides to the open tab. Measured with offsetLeft (not a shared layoutId), so it never flies in from elsewhere. */}
            {bead && <motion.span aria-hidden="true" initial={false} animate={{ x: bead.x, width: bead.width, opacity: bead.on ? 1 : 0 }}
              transition={beadFirst.current ? { duration: 0 } : spring.snappy}
              className="seg-pill pointer-events-none absolute top-1.5 bottom-[9px] left-0 rounded-full" />}
            {NAV.filter((n) => n.tab).map((n) => {
              const Icon = LINE_ICONS[n.to]
              return <NavLink key={n.to} to={n.to} end={n.end} aria-label={n.label} title={n.label}
                className="group relative grid h-12 min-w-0 flex-1 place-items-center rounded-full text-label transition-transform duration-200 active:scale-90">
                {({ isActive }) => <>
                  <Icon active={isActive} className="relative size-6" />
                  {n.to === '/review' && available > 0 && <span className="absolute top-1 left-[calc(50%+0.35rem)] inline-flex h-[1.125rem] min-w-[1.125rem] items-center justify-center rounded-full bg-danger px-1 text-[0.6875rem] font-bold tabular-nums text-white">{available > 99 ? '99+' : available}</span>}
                </>}
              </NavLink>
            })}
            {/* Search as the last tab of the same bar. */}
            <NavLink to="/search" aria-label="Search" title="Search"
              className="relative grid h-12 min-w-0 flex-1 place-items-center rounded-full text-label transition-transform duration-200 active:scale-90">
              <SearchIcon className="relative size-6" />
            </NavLink>
          </div>
        </div>
      </motion.nav>
    </div>
  )
}
