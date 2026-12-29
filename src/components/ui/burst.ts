const COLORS = ['#58cc02', '#1cb0f6', '#ce82ff', '#ff86d0', '#ffc83d', '#ff4b4b']
const STAR = 'polygon(50% 0%, 63% 34%, 98% 35%, 70% 57%, 79% 91%, 50% 71%, 21% 91%, 30% 57%, 2% 35%, 37% 34%)'
const rand = (a: number, b: number) => a + Math.random() * (b - a)

/** Stars and confetti thrown out once from the middle of `from` (iOS Burst). On the body, so it plays on when the card itself leaves the list. */
export function burst(from: Element, reach = 70) {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return
  const box = from.getBoundingClientRect(), count = 14
  const layer = document.createElement('div')
  layer.setAttribute('aria-hidden', 'true')
  layer.style.cssText = `position:fixed;left:${box.x + box.width / 2}px;top:${box.y + box.height / 2}px;z-index:9999;pointer-events:none`
  const flights = Array.from({ length: count }, (_, i) => {
    const bit = document.createElement('i'), side = rand(7, 12), isStar = i % 3 === 0
    const w = isStar ? side * 1.6 : side, h = isStar ? w : side / 2
    bit.style.cssText = `position:absolute;left:${-w / 2}px;top:${-h / 2}px;width:${w}px;height:${h}px;background:${COLORS[i % COLORS.length]};${isStar ? `clip-path:${STAR}` : 'border-radius:2px'}`
    layer.append(bit)
    const a = (i / count) * 2 * Math.PI + rand(-0.2, 0.2), d = reach * rand(0.65, 1.1), turn = rand(-6, 6)
    const x = d * Math.cos(a), y = d * Math.sin(a)
    // Along a curve that rises past its end and falls to it, fast at first.
    const frames = Array.from({ length: 13 }, (_, k) => {
      const q = k / 12, t = 1 - (1 - q) ** 2
      const px = 2 * (1 - t) * t * x + t * t * x, py = 2 * (1 - t) * t * (y - reach * 0.2) + t * t * (y + reach * 0.35)
      return { transform: `translate(${px}px, ${py}px) rotate(${turn * t}rad)`, opacity: q < 0.6 ? 1 : (1 - q) / 0.4 }
    })
    return bit.animate(frames, { duration: rand(600, 900), fill: 'forwards' }).finished
  })
  document.body.append(layer)
  void Promise.allSettled(flights).then(() => layer.remove())
}
