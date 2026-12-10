/** The iOS app's paintings (Baobao/Assets.xcassets, as WebP): Baobao's poses, the heroes, each book and radical group. */
const files = import.meta.glob<string>('../assets/art/*.webp', { eager: true, import: 'default' })

export const art = (name: string): string | undefined => files[`../assets/art/${name}.webp`]

/** A book's painting (`hsk3-4a` → level-4a); a volume without its own yet shows the path. */
export const bookArt = (bookId: string): string => art(`level-${bookId.replace(/^hsk3-/, '')}`) ?? art('path-hero')!

/** Style for an `.art-tile` card. */
export const artStyle = (src: string) => ({ '--art': `url("${src}")` }) as React.CSSProperties
