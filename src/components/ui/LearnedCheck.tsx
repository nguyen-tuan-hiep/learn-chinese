import { AnimatePresence, motion } from 'framer-motion'
import { Mark } from '@/components/ui/GlyphIcons'
import { playSfx } from '@/lib/sfx'
import { burst } from './burst'

/** The learned circle: dashed while not, a green tick stamped on with a burst of confetti once it is. */
export function LearnedCheck({ learned, onToggle, disabled }: { learned: boolean; onToggle: () => void; disabled?: boolean }) {
  return <button type="button" disabled={disabled} aria-pressed={learned} aria-label={learned ? 'Learned' : 'Not learned'}
    onClick={(e) => { e.stopPropagation(); if (!learned) { burst(e.currentTarget); void playSfx('learned') } onToggle() }}
    className="grid size-11 shrink-0 cursor-pointer place-items-center transition-transform active:scale-90">
    <AnimatePresence mode="popLayout" initial={false}>
      {learned ? <motion.span key="on" initial={{ scale: 1.35, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ opacity: 0 }} transition={{ type: 'spring', stiffness: 500, damping: 22 }}
        className="grid size-[38px] place-items-center rounded-full bg-[#58cc02] text-white"><Mark name="tick" className="size-5" /></motion.span>
        : <motion.span key="off" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
          {/* Drawn, not a dashed border: browsers pick that one's dashes themselves. */}
          <svg viewBox="0 0 38 38" aria-hidden="true" className="size-[38px] text-secondary-label/60"><circle cx="19" cy="19" r="18.25" fill="none" stroke="currentColor" strokeWidth="1.5" strokeDasharray="4 3" /></svg></motion.span>}
    </AnimatePresence>
  </button>
}
