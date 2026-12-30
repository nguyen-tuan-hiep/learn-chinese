/** Each book's landmark, the iOS app's paintings (App/Assets.xcassets, scene-*) as WebP. */
const files = import.meta.glob<string>('../assets/art/scene-*.webp', { eager: true, import: 'default' })
const scene = (v: string): string | undefined => files[`../assets/art/scene-hsk${v}.webp`]

/** As on iOS (`hsk3-4a` → scene-hsk4a; the web's single HSK 5 and 6 take the iOS 5A and 6A). */
export const bookArt = (bookId: string): string => {
  const v = bookId.replace(/^hsk3-/, '').toLowerCase()
  return scene(v === '5' || v === '6' ? v + 'a' : v) ?? scene('1')!
}
