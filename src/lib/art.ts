/** The iOS app's paintings (Baobao/Assets.xcassets, as WebP): Baobao's poses, the heroes, each book and radical group. */
const files = import.meta.glob<string>('../assets/art/*.webp', { eager: true, import: 'default' })

export const art = (name: string): string | undefined => files[`../assets/art/${name}.webp`]

/** A book's landmark, as on iOS (`hsk3-4a` → scene-hsk4a; the web's single HSK 5 and 6 take the iOS 5A and 6A). */
export const bookArt = (bookId: string): string => {
  const v = bookId.replace(/^hsk3-/, '').toLowerCase()
  return art(`scene-hsk${v === '5' || v === '6' ? v + 'a' : v}`) ?? art('scene-hsk1')!
}

/** Style for an `.art-tile` card. */
export const artStyle = (src: string) => ({ '--art': `url("${src}")` }) as React.CSSProperties
