import type { CourseLesson } from '@/data/types'

const HAN = /\p{Script=Han}/u

// One row of 18 1 cm boxes (solid frame; dotted centre cross and inner square), drawn once at ~600 dpi and shared by every row.
// Not vector: Chrome expands each dot into its own path, so a whole level took over a minute to preview.
const N = 18, S = 24 // px per mm
let grid: string | undefined
function gridRow() {
  if (grid) return grid
  const c = document.createElement('canvas')
  c.width = N * 10 * S; c.height = 10 * S
  const g = c.getContext('2d')!
  // #c0392b at 60% on white, opaque so overlapping lines and dots don't darken.
  g.strokeStyle = g.fillStyle = '#d98880'
  // Frame lines sit inside the edges so none is clipped.
  const w = 0.28 * S, e = w / 2, W = c.width - e, H = c.height - e
  g.lineWidth = w
  g.beginPath()
  for (let i = 0; i <= N; i++) { const x = Math.min(Math.max(i * 10 * S, e), W); g.moveTo(x, 0); g.lineTo(x, c.height) }
  g.moveTo(0, e); g.lineTo(c.width, e); g.moveTo(0, H); g.lineTo(c.width, H)
  g.stroke()
  const dots = (x1: number, y1: number, x2: number, y2: number) => {
    const n = Math.round(Math.hypot(x2 - x1, y2 - y1) / 0.55)
    g.beginPath()
    for (let k = 0; k <= n; k++) { const x = (x1 + (x2 - x1) * k / n) * S, y = (y1 + (y2 - y1) * k / n) * S; g.moveTo(x + 0.11 * S, y); g.arc(x, y, 0.11 * S, 0, 2 * Math.PI) }
    g.fill()
  }
  dots(0, 5, N * 10, 5)
  for (let i = 0; i < N; i++) {
    const o = i * 10
    dots(o + 5, 0, o + 5, 10)
    dots(o + 2.5, 2.5, o + 7.5, 2.5); dots(o + 7.5, 2.5, o + 7.5, 7.5); dots(o + 7.5, 7.5, o + 2.5, 7.5); dots(o + 2.5, 7.5, o + 2.5, 2.5)
  }
  return (grid = c.toDataURL())
}

/** A text line whose Chinese part uses the box font: pinyin stays in the system font (it has ǎ ǒ), and the PDF embeds one CJK font, not two. */
function line(cls: string, before: string, han: string, after: string) {
  const p = el('p', cls, before)
  const h = el('span', '', han)
  h.lang = 'zh-CN'
  p.append(h, after)
  return p
}

function el(tag: string, cls: string, text?: string) {
  const n = document.createElement(tag)
  n.className = cls
  if (text) n.textContent = text
  return n
}

/**
 * Prints a writing-practice sheet, the same layout as the iOS app: per word a label line, then per character
 * one row of 18 1 cm boxes (one ink character and three faint ones to trace). Lesson headings only when
 * printing several lessons (a whole level). Built with plain DOM so a whole level (~4,000 characters) stays quick.
 */
export async function printWorksheet(lessons: CourseLesson[]) {
  document.querySelector('.print-sheet')?.remove()
  const src = gridRow()
  const sheet = el('div', 'print-sheet')
  for (const lesson of lessons) {
    let heading: HTMLElement | null = lessons.length > 1
      ? line('ws-heading', `Lesson ${lesson.number} · `, lesson.title, `  ${lesson.titlePinyin ?? ''}`) : null
    for (const word of lesson.words) {
      const chars = [...word.hanzi].filter((c) => HAN.test(c))
      if (!chars.length) continue
      chars.forEach((c, i) => {
        // Later characters of a word sit flush under the first: overlap the shared frame line instead of doubling it.
        const block = el('div', i ? 'ws-char ws-cont' : 'ws-char')
        // The heading and the word's label stay on the page of its first character.
        if (i === 0) {
          if (heading) { block.append(heading); heading = null }
          block.append(line('ws-label', '', word.hanzi, `  ${word.pinyin}  ·  ${word.meaning}`))
        }
        const trace = el('div', 'ws-row')
        trace.lang = 'zh-CN'
        const img = el('img', '') as HTMLImageElement
        img.src = src; img.alt = ''
        trace.append(img)
        for (let k = 0; k < 4; k++) trace.append(el('span', k ? 'ws-faint' : '', c))
        block.append(trace)
        sheet.append(block)
      })
    }
  }
  document.body.append(sheet)
  // Every row shares one image; print once it is decoded so the boxes are not blank.
  await sheet.querySelector('img')?.decode().catch(() => {})
  window.addEventListener('afterprint', () => sheet.remove(), { once: true })
  window.print()
}
