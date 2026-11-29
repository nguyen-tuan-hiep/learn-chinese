/**
 * Two-tone icons in the streak flame's style: a solid shape and a pale core, fixed colours in both themes.
 * Each moves gently on the flame's 2.4 s beat (index.css: .glyph-bob, .glyph-tilt, .glyph-hands).
 * The iOS app ships the same drawings (Assets.xcassets/glyph-*); change both together.
 */

export function LessonsIcon({ className = 'size-6' }: { className?: string }) {
  return <svg viewBox="0 0 24 24" aria-hidden="true" className={`glyph-bob shrink-0 ${className}`}><path fill="#3cc57a" d="M3 5.6c0-.85.74-1.5 1.58-1.4 2.6.32 4.9 1.2 7.42 2.75 2.52-1.55 4.82-2.43 7.42-2.75.84-.1 1.58.55 1.58 1.4v11.5c0 .72-.54 1.32-1.26 1.4-2.55.3-4.9 1.2-7.74 2.95-2.84-1.75-5.19-2.65-7.74-2.95A1.41 1.41 0 0 1 3 17.1z" /><path fill="#c8f7a6" d="M5.6 7.1c1.95.33 3.65 1 5.4 2.03v8.9c-1.73-.93-3.45-1.53-5.4-1.84zM18.4 7.1c-1.95.33-3.65 1-5.4 2.03v8.9c1.73-.93 3.45-1.53 5.4-1.84z" /></svg>
}

export function TodayIcon({ className = 'size-6' }: { className?: string }) {
  return <svg viewBox="0 0 24 24" aria-hidden="true" className={`shrink-0 ${className}`}><path fill="#9a7bff" d="M12 2.5a9.5 9.5 0 1 1 0 19 9.5 9.5 0 0 1 0-19z" /><path className="glyph-hands" fill="#ece4ff" d="M12 6.2c.75 0 1.35.6 1.35 1.35v3.9l2.55 1.6a1.35 1.35 0 1 1-1.44 2.29l-3.18-2A1.35 1.35 0 0 1 10.65 12.2V7.55c0-.75.6-1.35 1.35-1.35z" /></svg>
}

export function WordsIcon({ className = 'size-6' }: { className?: string }) {
  return <svg viewBox="0 0 24 24" aria-hidden="true" className={`glyph-tilt shrink-0 ${className}`}><path fill="#4b9dff" d="M7.5 2.5h9.5a3 3 0 0 1 3 3v13a3 3 0 0 1-3 3H7.5A3.5 3.5 0 0 1 4 18V6a3.5 3.5 0 0 1 3.5-3.5z" /><path fill="#c6ebff" d="M9 6h6.5c.83 0 1.5.67 1.5 1.5v2.5c0 .83-.67 1.5-1.5 1.5H9c-.83 0-1.5-.67-1.5-1.5V7.5C7.5 6.67 8.17 6 9 6zM7.5 16.5H20v2.2H7.6a1.1 1.1 0 0 1-.1-2.2z" /></svg>
}
