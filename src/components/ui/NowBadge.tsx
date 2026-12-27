/** Pale blue capsule marking the one thing being studied now ("Up next"), as iOS LevelRow's. */
export function NowBadge({ className = '', children = 'Up next' }: { className?: string; children?: string }) {
  return <span className={`inline-flex shrink-0 items-center whitespace-nowrap rounded-full bg-tint-soft px-2.5 py-0.5 text-caption font-extrabold text-tint-text ${className}`}>{children}</span>
}
