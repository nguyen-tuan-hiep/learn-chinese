import { motion } from 'framer-motion'
import { Bookmark } from 'lucide-react'
import { spring } from '@/components/ui/motion'
import { setSaved, useIsSaved } from '@/lib/saved'

/** Round bookmark toggle beside the speak button: saves the word to the Saved page. */
export function SaveButton({ wordId, hanzi, size = 'md', className = '' }: { wordId: string; hanzi: string; size?: 'sm' | 'md'; className?: string }) {
  const saved = useIsSaved(wordId)
  const dims = size === 'sm' ? 'size-9' : 'size-11'
  return <motion.button type="button" aria-pressed={saved} aria-label={saved ? `Remove ${hanzi} from Saved` : `Save ${hanzi}`}
    title={saved ? 'Saved' : 'Save'} whileTap={{ scale: 0.92 }} transition={spring.snappy}
    onClick={(e) => { e.stopPropagation(); void setSaved(wordId, !saved) }}
    className={`${dims} grid shrink-0 cursor-pointer place-items-center rounded-full transition-colors ${saved ? 'bg-tint-soft text-tint-text' : 'bg-fill text-label hover:bg-separator'} ${className}`}>
    <Bookmark aria-hidden="true" className="size-[1.125rem]" fill={saved ? 'currentColor' : 'none'} />
  </motion.button>
}
