/** Pale blue capsule marking the one thing being studied now ("Up next"), as iOS LevelRow's. */
export function NowBadge({ className = '', children = 'Up next' }: { className?: string; children?: string }) {
  return <span className={`inline-flex shrink-0 items-center whitespace-nowrap rounded-full bg-tint-soft px-2 py-[3px] text-[0.71875rem] leading-[1.364] font-extrabold text-tint-text ${className}`}>{children}</span>
}
