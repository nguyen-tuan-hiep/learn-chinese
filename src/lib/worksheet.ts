import type { CourseLesson } from '@/data/types'

const HAN = /\p{Script=Han}/u

// One row of 18 米字格 boxes as an inline SVG in mm: printers get vector lines (a CSS background image was rasterised and came out blurry).
const N = 18
const frame = Array.from({ length: N + 1 }, (_, i) => `M${i * 10} 0V10`).join('') + `M0 0H${N * 10}M0 10H${N * 10}`
const guides = `M0 5H${N * 10}` + Array.from({ length: N }, (_, i) => `M${i * 10 + 5} 0V10M${i * 10} 0l10 10M${i * 10 + 10} 0l-10 10`).join('')
const GRID = new DOMParser().parseFromString(
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${N * 10} 10" fill="none" stroke="#c0392b" stroke-opacity=".6" aria-hidden="true">`
  + `<path d="${frame}" stroke-width=".28"/><path d="${guides}" stroke-width=".14" stroke-dasharray=".7"/></svg>`, 'image/svg+xml').documentElement

function el(tag: string, cls: string, text?: string) {
  const n = document.createElement(tag)
  n.className = cls
  if (text) n.textContent = text
  return n
}

/**
 * Prints a writing-practice sheet, the same layout as the iOS app: per word a label line, then per character
 * one row of 18 1 cm 米字格 boxes (one ink character and three faint ones to trace). Lesson headings only when
 * printing several lessons (a whole level). Built with plain DOM so a whole level (~4,000 characters) stays quick.
 */
export function printWorksheet(lessons: CourseLesson[]) {
  document.querySelector('.print-sheet')?.remove()
  const sheet = el('div', 'print-sheet')
  for (const lesson of lessons) {
    let heading: HTMLElement | null = lessons.length > 1
      ? el('p', 'ws-heading', `Lesson ${lesson.number} · ${lesson.title}  ${lesson.titlePinyin}`) : null
    for (const word of lesson.words) {
      const chars = [...word.hanzi].filter((c) => HAN.test(c))
      if (!chars.length) continue
      chars.forEach((c, i) => {
        const block = el('div', 'ws-char')
        // The heading and the word's label stay on the page of its first character.
        if (i === 0) {
          if (heading) { block.append(heading); heading = null }
          block.append(el('p', 'ws-label', `${word.hanzi}  ${word.pinyin}  ·  ${word.meaning}`))
        }
        const trace = el('div', 'ws-row')
        trace.lang = 'zh-CN'
        trace.append(document.importNode(GRID, true))
        for (let k = 0; k < 4; k++) trace.append(el('span', k ? 'ws-faint' : '', c))
        block.append(trace)
        sheet.append(block)
      })
    }
  }
  document.body.append(sheet)
  window.addEventListener('afterprint', () => sheet.remove(), { once: true })
  window.print()
}
