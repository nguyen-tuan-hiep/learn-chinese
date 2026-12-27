import { useState, type CSSProperties } from 'react'
import { motion } from 'framer-motion'
import { Volume2 } from 'lucide-react'
import { speak, type Gender } from '@/lib/speech'
import { useSettings } from '@/store/settings'
import { spring } from '@/components/ui/motion'

/** Round grey play button for Chinese audio (same as Word of the day's); tinted while speaking. */
export function SpeakButton({
  text,
  size = 'md',
  slow = false,
  gender,
  className = '',
}: {
  text: string
  size?: 'sm' | 'md' | 'lg'
  slow?: boolean
  gender?: Gender
  className?: string
}) {
  const rate = useSettings((s) => s.speechRate)
  const [playing, setPlaying] = useState(false)
  const dims = { sm: 'size-9', md: 'size-11', lg: 'size-16' }[size]
  const icon = { sm: 'size-4', md: 'size-[1.125rem]', lg: 'size-7' }[size]

  return (
    <motion.button
      type="button"
      aria-label={slow ? 'Listen slowly' : 'Listen'}
      title={slow ? 'Listen slowly' : 'Listen'}
      whileTap={{ scale: 0.92 }}
      transition={spring.snappy}
      onClick={async (e) => {
        e.stopPropagation()
        setPlaying(true)
        try {
          await speak(text, slow ? rate * 0.6 : rate, gender)
        } finally {
          setPlaying(false)
        }
      }}
      // As iOS: a blue chunky key with a white speaker; a stop square while it plays.
      style={{ '--face': '#1cb0f6', '--edge': '#1899d6' } as CSSProperties}
      className={`${dims} chunky shrink-0 grid place-items-center rounded-[32%] cursor-pointer text-white ${className}`}
    >
      {slow ? (
        <span className="text-[11px] font-bold">0.6×</span>
      ) : (
playing ? <span aria-hidden="true" className="size-[40%] rounded-[20%] bg-white" /> : <Volume2 aria-hidden="true" className={icon} strokeWidth={2.6} />
      )}
    </motion.button>
  )
}
