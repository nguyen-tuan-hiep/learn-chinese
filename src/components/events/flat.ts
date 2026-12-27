import { ellipse, G, hex, rrect, type Shape } from '@/lib/gfx'

/*
 * The events' pictures for the flat mascots (iOS App/Views/FlatArt.swift): each stands in for the pixel rows it is passed
 * beside to `cells`, in the same box, at 10 units to a cell. Flat fills only, with one cut shade, like the mascots.
 */

export type Art = (c: G) => void

const snow = 0xf4f9fd, frost = 0xc4d8f0, gold = 0xffc83d, red = 0xe0483e, wine = 0xb93029
const leafy = 0x5aa84e, forest = 0x3d8443, wood = 0x9a5a2a, bark = 0x7a4426, ink = 0x3a2418, orange = 0xf39234, rust = 0xd8701f
const rad = (d: number) => (d * Math.PI) / 180

// Building blocks

/** `p` in its shade, and then lit from the top left: the shade is what is left along the right and the bottom. */
export function shaded(c: G, p: Shape, lit: number, shade: number, dx: number, dy: number) {
  c.fill(p, shade)
  c.copy().clip(p).translate(-dx, -dy).fill(p, lit)
}
export function ball(c: G, x: number, y: number, r: number, lit = snow, shade = frost) {
  shaded(c, ellipse(x - r, y - r, r * 2, r * 2), lit, shade, r * 0.2, r * 0.14)
}
/** Ground, water or hills from edge to edge: `top` is its height at x, and it reaches down to `bottom`. */
export function strip(c: G, width: number, bottom: number, n: number, top: (x: number) => number, opacity = 1) {
  const p = new Path2D()
  p.moveTo(0, bottom)
  for (let x = 0; x <= width + 4; x += 2) p.lineTo(x, top(x))
  p.lineTo(width + 4, bottom); p.closePath()
  c.fill(p, n, opacity)
}
/** Snow lying along the ground at `y`. */
export function drifts(c: G, width: number, y: number) {
  strip(c, width, y + 10, snow, (x) => y - 1.5 - Math.sin(x * 0.05) * 2 - Math.sin(x * 0.021 + 1) * 1.5)
  strip(c, width, y + 10, frost, (x) => y + 6 - Math.sin(x * 0.04 + 2) * 1.2)
}
/** A line through `points`, thick in the middle and pointed at both ends: a frond, a blade. */
export function blade(points: { x: number; y: number }[], width: number) {
  const over: number[][] = [], under: number[][] = []
  points.forEach((p, i) => {
    const a = points[Math.max(0, i - 1)], b = points[Math.min(points.length - 1, i + 1)], long = Math.max(0.01, Math.hypot(b.x - a.x, b.y - a.y))
    const w = (width / 2) * Math.sin(Math.PI * (0.12 + (0.88 * i) / (points.length - 1)))
    over.push([p.x + ((b.y - a.y) / long) * w, p.y - ((b.x - a.x) / long) * w])
    under.push([p.x - ((b.y - a.y) / long) * w, p.y + ((b.x - a.x) / long) * w])
  })
  const p = new Path2D()
  ;[...over, ...under.reverse()].forEach(([x, y], i) => (i ? p.lineTo(x, y) : p.moveTo(x, y)))
  p.closePath()
  return p
}
/** A small fallen leaf about the origin, 20 long, with its vein. */
export function fallen(c: G, n: number) {
  c.shape('M-10 0Q-4 -8 3 -6Q8 -4 10 0Q8 4 3 6Q-4 8 -10 0Z', n)
  c.line('M-13 0H5', 0x7a4426, 1)
}
/** Five petals about a heart. */
export function blossom(c: G, x: number, y: number, r: number, n: number, heart = 0xfff2b8) {
  for (let i = 0; i < 5; i++) {
    const a = (i * 2 * Math.PI) / 5 - Math.PI / 2
    c.dot(x + Math.cos(a) * r * 0.62, y + Math.sin(a) * r * 0.62, r * 0.5, n)
  }
  c.dot(x, y, r * 0.34, heart)
}

// Winter and Christmas

export const pine: Art = (c) => {
  c.box(51, 106, 18, 24, 3, bark)
  for (const [tier, dark, flakes] of [
    ['M60 44Q64 44 67 48L113 104Q119 114 106 114H14Q1 114 7 104L53 48Q56 44 60 44Z', 'M64 44L113 104Q119 114 106 114H78Q88 80 64 44Z', 'M14 109Q30 116 44 109M76 109Q90 116 106 109'],
    ['M60 20Q64 20 67 24L99 70Q105 80 93 80H27Q15 80 21 70L53 24Q56 20 60 20Z', 'M64 20L99 70Q105 80 93 80H74Q82 50 64 20Z', 'M28 75Q42 82 54 75M72 75Q82 81 93 75'],
    ['M60 0Q64 0 67 4L87 38Q92 47 81 47H39Q28 47 33 38L53 4Q56 0 60 0Z', 'M64 0L87 38Q92 47 81 47H70Q76 24 64 0Z', 'M40 43Q50 49 60 43'],
  ]) { c.shape(tier, leafy); c.shape(dark, forest); c.line(flakes, snow, 7) }
  c.shape('M60 0Q64 0 67 4L78 23Q70 27 65 21Q60 27 55 21Q50 27 42 23L53 4Q56 0 60 0Z', snow)
}
export const house: Art = (c) => {
  c.box(10, 40, 120, 70, 5, 0xb8703c); c.box(100, 40, 30, 70, 5, wood)
  c.shape('M53 110V84Q53 70 70 70Q87 70 87 84V110Z', wine); c.dot(80, 92, 3, gold)
  for (const x of [19, 96]) { c.box(x - 3, 65, 31, 27, 6, bark); c.box(x, 68, 25, 21, 4, 0xffd95a); c.line(`M${x + 12.5} 68V89M${x} 78.5H${x + 25}`, bark, 3) }
  c.shape('M62 4Q70 -3 78 4L137 50Q145 62 131 64Q121 65 116 58Q109 70 98 60Q89 71 78 60Q70 70 60 60Q49 71 40 59Q31 69 23 59Q18 65 9 64Q-5 62 3 50Z', snow)
  c.shape('M72 -1Q76 1 78 4L137 50Q145 62 131 64Q121 65 116 58Q109 70 98 60Q106 30 72 -1Z', frost)
}
export const lamp: Art = (c) => {
  c.box(26, 58, 8, 66, 3, 0x4a4a52); c.box(15, 118, 30, 12, 5, 0x4a4a52); c.box(20, 66, 20, 6, 3, 0x4a4a52)
  c.shape('M9 22H51L43 60H17Z', gold); c.shape('M18 24H36L32 58H20Z', 0xffe9a0)
  c.line('M10 22L18 60M50 22L42 60M30 22V60M16 60H44', 0x4a4a52, 4)
  c.shape('M4 24Q8 8 30 6Q52 8 56 24Z', 0x4a4a52); c.shape('M8 15Q14 2 30 2Q46 2 52 15Q46 19 41 14Q35 20 30 14Q24 20 19 14Q14 19 8 15Z', snow)
}
/** The mascot's scarf, in its box. */
export const scarf: Art = (c) => {
  c.shape('M118 146L142 142L148 172Q138 178 127 175Z', wine); c.line('M127 169L147 165', snow, 4)
  c.shape('M27 128Q100 158 173 128Q180 138 173 145Q100 174 27 145Q20 138 27 128Z', red); c.line('M33 143Q100 167 167 143', wine, 4)
}
export const topHat: Art = (c) => {
  c.shape('M31 5Q55 -3 79 5L76 44H34Z', 0x4a4a52); c.shape('M66 1Q73 2 79 5L76 44H64Z', 0x35353c)
  c.shape('M32.5 27H77.5L76.5 38H33.5Z', red); c.box(8, 37, 94, 13, 6.5, 0x4a4a52)
}
/** The snowman under its hat, as far as it is dressed. */
export const snowman = (carrot: boolean, buttons: number): Art => (c) => {
  ball(c, 55, 105, 46); ball(c, 55, 61, 36); ball(c, 55, 22, 27)
  c.dot(45, 17, 4, ink); c.dot(68, 17, 4, ink); c.line('M44 34Q54 41 64 36', ink, 3.5)
  if (carrot) c.shape('M57 21Q80 23 101 30Q105 32 100 33Q78 35 57 33Q51 27 57 21Z', orange); else c.dot(57, 27, 2.5, frost)
  for (const y of [56, 74].slice(0, buttons)) c.dot(57, y, 4.5, ink)
}
/** A Santa hat. */
export const santa: Art = (c) => {
  c.shape('M8 54Q14 4 56 0Q96 0 104 40L84 46V54Z', red); c.shape('M66 1Q96 6 104 40L84 46V54H68Q76 24 66 1Z', wine)
  ball(c, 97, 40, 12); c.box(0, 48, 92, 21, 10, snow); c.box(6, 60, 80, 9, 4.5, frost)
}

// Lunar New Year

/** A lion dance head worn as a hat. */
export const lion: Art = (c) => {
  for (const [x, turn] of [[26, -24], [234, 24]]) { const e = c.about(x, 44, turn); e.oval(x, 40, 24, 28, snow); e.oval(x, 42, 14, 18, gold) }
  c.shape('M22 100Q16 14 130 6Q244 14 238 100Z', red); c.shape('M190 16Q240 34 238 100H214Q222 42 190 16Z', wine)
  c.line('M40 52Q56 22 92 30M220 52Q204 22 168 30', gold, 9)
  c.shape('M130 -14Q150 0 148 24Q130 40 112 24Q110 0 130 -14Z', gold); c.dot(130, 14, 9, leafy)
  for (const x of [82, 178]) { c.oval(x, 58, 27, 25, snow); c.oval(x, 59, 20, 18.5, 0xffffff); c.dot(x + (x < 130 ? 4 : -4), 61, 12, ink); c.dot(x + (x < 130 ? 8 : 0), 56, 4, 0xffffff) }
  c.shape('M112 66Q130 48 148 66Q152 82 130 84Q108 82 112 66Z', gold); c.dot(122, 75, 3.5, wine); c.dot(138, 75, 3.5, wine)
  c.line('M16 96Q130 78 244 96', gold, 11)
  for (let i = 0; i < 13; i++) c.oval(10 + i * 20, 106 - 6 * Math.sin((Math.PI * i) / 12), 13, 12, i % 2 === 0 ? snow : frost)
}
const paper: Art = (c) => {
  shaded(c, ellipse(1, 6, 78, 52), red, wine, 9, 5)
  c.line('M40 8Q12 32 40 57M40 8Q68 32 40 57M40 8V57', 0xffb347, 3)
  c.box(26, 0, 28, 10, 4, gold); c.box(26, 53, 28, 9, 4, gold)
}
/** A paper lantern with its tassel. */
export const lantern: Art = (c) => { paper(c); c.line('M40 60V78', gold, 5); c.dot(40, 66, 5, wine) }

// Dragon Boat

export const zongzi: Art = (c) => {
  c.shape('M42 5Q50 -3 58 5L97 66Q103 80 88 80H12Q-3 80 3 66Z', 0xfbf0d2); c.shape('M50 -1Q55 0 58 5L97 66Q103 80 88 80H74Q88 46 50 -1Z', 0xeedbac)
  c.shape('M22 36Q34 50 50 52Q66 50 78 36L97 66Q103 80 88 80H12Q-3 80 3 66Z', leafy); c.shape('M78 36L97 66Q103 80 88 80H54Q72 62 78 36Z', forest)
  c.line('M12 66Q50 78 88 66', red, 4.5)
  c.dot(41, 34, 4, ink); c.dot(59, 34, 4, ink); c.line('M46 41Q50 45 54 41', ink, 3); c.dot(34, 41, 3.5, 0xf8a3a6); c.dot(66, 41, 3.5, 0xf8a3a6)
}
/** The dragon at the bow. */
export const dragon: Art = (c) => {
  c.line('M58 22Q50 4 34 4M78 24Q80 6 66 -4', gold, 8)
  for (const [x, y] of [[88, 18], [104, 34], [113, 54], [118, 76]]) c.dot(x, y, 13, gold)
  c.shape('M124 100Q122 44 96 28Q74 12 50 20Q34 26 28 36L8 38Q-3 42 0 53Q6 60 18 57L38 58L40 74Q46 88 62 100Z', leafy)
  c.shape('M124 100Q122 44 96 28Q86 21 76 19Q104 48 98 100Z', forest)
  c.shape('M16 57L40 55L42 74L24 72Q12 68 16 57Z', wine); c.shape('M20 68Q30 74 44 70L50 80Q36 88 22 82Q12 76 20 68Z', leafy); c.shape('M22 56H30L26 64Z', 0xffffff)
  c.dot(52, 38, 10, 0xffffff); c.dot(49, 39, 5.5, ink); c.line('M40 28Q50 20 62 28', forest, 5); c.dot(10, 46, 3, forest)
}
export const dragonTail: Art = (c) => {
  c.shape('M0 50Q24 46 30 22Q34 2 60 -2Q52 8 58 18Q46 18 48 30Q46 52 14 54Z', leafy); c.shape('M60 -2Q52 8 58 18Q50 18 48 24Q40 16 42 6Q50 -1 60 -2Z', gold)
}
/** The hull about `x`, 148 long and 20 deep. */
export function hull(g: G, x: number, deck: number, paint: number, dark: number) {
  const c = g.copy().translate(x, deck)
  c.shape('M-74 0H74Q70 18 48 20H-48Q-70 18 -74 0Z', paint); c.shape('M-68 11Q0 17 68 11Q62 19 48 20H-48Q-62 19 -68 11Z', dark)
  c.box(-76, -2, 152, 6, 3, gold)
  for (let i = 0; i < 9; i++) c.dot(-60 + i * 15, 9, 2.6, gold)
}

// Mid-Autumn

export const mooncake: Art = (c) => {
  for (let x = 10; x <= 110.001; x += 16.6) c.box(x - 10, 14, 20, 38 - Math.abs(x - 60) * 0.1, 9, Math.floor(x / 16.6) % 2 === 0 ? 0xc27f2f : 0xb06e25)
  c.oval(60, 16, 60, 16, 0xe2a344); c.oval(60, 14, 50, 11.5, 0xf5c676)
  for (let i = 0; i < 6; i++) { const a = (i * Math.PI) / 3; c.oval(60 + Math.cos(a) * 24, 14 + Math.sin(a) * 5.5, 9, 3.4, 0xd99a3a) }
  c.oval(60, 14, 7, 3, 0xd99a3a)
}
/** The jade rabbit, facing right. */
export const rabbit: Art = (c) => {
  for (const [x, turn] of [[36, -14], [50, 8]]) { const e = c.about(x, 26, turn); e.oval(x, 9, 7, 18, x < 40 ? frost : snow); e.oval(x, 10, 3, 12, 0xffa9bb) }
  ball(c, 6, 60, 8); shaded(c, ellipse(2, 36, 60, 44), snow, frost, 9, 6)
  ball(c, 47, 34, 18); c.dot(54, 31, 3.2, ink); c.dot(50, 40, 3.6, 0xf8a3a6); c.oval(58, 56, 9, 5.5, snow)
}
export const cloud: Art = (c) => {
  c.box(2, 20, 136, 30, 15, frost); c.box(2, 18, 136, 26, 13, snow)
  for (const [x, y, r] of [[34, 26, 17], [62, 19, 22], [94, 24, 17]]) c.dot(x, y, r, snow)
}
/** A sky lantern, its middle clear for a word. */
export const sky: Art = (c) => {
  c.shape('M16 0H64Q82 0 79 18L69 58Q67 64 60 64H20Q13 64 11 58L1 18Q-2 0 16 0Z', 0xffcf52); c.shape('M58 0H64Q82 0 79 18L69 58Q67 64 60 64H52Q66 30 58 0Z', orange)
  c.box(12, 57, 56, 9, 4, rust); c.shape('M40 64Q49 72 40 80Q31 72 40 64Z', 0xffe08a)
}
/** The crescent about the origin, its hollow at the top. */
export const moon: Art = (c) => {
  const k = c.copy().clipOut(ellipse(-46, -78, 102, 102))
  shaded(k, ellipse(-57, -57, 114, 114), 0xffe08a, 0xf5cb5c, 6, 5)
  for (const [x, y, r] of [[-34, 31, 5], [-6, 43, 6.5], [26, 36, 4.5]]) c.oval(x, y, r * 1.2, r, 0xf0c553)
}

// Halloween

export const pumpkin: Art = (c) => {
  c.shape('M60 28Q58 8 78 0L88 10Q78 16 80 28Z', leafy)
  for (const [x, rx, n] of [[28, 27, rust], [112, 27, rust], [46, 32, orange], [94, 32, 0xe67f27], [70, 28, 0xfaa548]]) c.oval(x, 72, rx, 47, n)
  c.shape('M34 62L47 42L60 62ZM80 62L93 42L106 62ZM64 74L70 65L76 74Z', 0xffe27a)
  c.shape('M28 80Q70 92 112 80Q104 108 70 109Q36 108 28 80ZM56 86L62 95L68 87ZM80 87L86 95L91 85Z', 0xffe27a)
}
export const tomb: Art = (c) => {
  c.shape('M6 90V42Q6 0 50 0Q94 0 94 42V90Z', 0xa9b2c2); c.shape('M58 0Q94 4 94 42V90H78V42Q80 14 58 0Z', 0x858fa3)
  c.line('M32 34H68M38 52H62', 0x6f7889, 6); c.box(-3, 82, 106, 10, 5, 0x858fa3)
}
/** A witch's hat; `sway` bends its tip. */
export const witchHat = (sway = 0): Art => (c) => {
  c.oval(130, 98, 130, 13, 0x5f3c9c)
  const tip = 168 + sway * 14, cone = new Path2D()
  cone.moveTo(66, 98); cone.quadraticCurveTo(104, 60, 116, 18)
  cone.quadraticCurveTo(134, -14, tip, 8); cone.quadraticCurveTo(148, 12, 152, 34)
  cone.quadraticCurveTo(160, 66, 194, 98); cone.quadraticCurveTo(130, 112, 66, 98); cone.closePath()
  shaded(c, cone, 0x7d56bf, 0x5f3c9c, 20, 0)
  c.shape('M76 82Q130 96 185 82L194 98Q130 112 66 98Z', orange); c.box(118, 84, 24, 22, 5, gold); c.box(124, 90, 12, 10, 2, 0x5f3c9c)
}
const batHead = (c: G, y: number) => {
  c.shape(`M27 ${y - 12}L33 ${y - 6}H37L43 ${y - 12}L44 ${y}H26Z`, 0x6a45a8); c.dot(35, y, 9, 0x6a45a8); c.dot(31.5, y - 1, 2, gold); c.dot(38.5, y - 1, 2, gold)
}
/** Its wings up or down. */
export const bats: Art[] = [
  (c) => { c.shape('M35 14Q20 12 2 0Q0 16 8 28Q15 20 22 28Q29 21 35 38Q41 21 48 28Q55 20 62 28Q70 16 68 0Q50 12 35 14Z', 0x6a45a8); batHead(c, 16) },
  (c) => { c.shape('M35 8Q18 0 0 38Q8 28 14 34Q20 24 27 32Q31 26 35 36Q39 26 43 32Q50 24 56 34Q62 28 70 38Q52 0 35 8Z', 0x6a45a8); batHead(c, 10) },
]
/** A sheet with a hole for the face, its hem rippling. */
export const sheet = (t: number): Art => (c) => {
  const p = new Path2D()
  p.moveTo(-2, 124); p.bezierCurveTo(0, 50, 28, 0, 80, 0)
  p.bezierCurveTo(132, 0, 160, 50, 162, 124)
  for (let i = 4; i >= 0; i--) {
    const x = -2 + i * 32.8
    p.quadraticCurveTo(x + 16.4, 146 + Math.sin(t * 4 + i * 1.2) * 9, x, 124)
  }
  p.closePath()
  shaded(c.copy().clipOut(ellipse(32, 50, 96, 66)), p, 0xffffff, frost, 9, 5)
}
/** The pumpkin Baobao sits in, and the cap over his head. */
export const shell: Art = (c) => {
  shaded(c, 'M4 0Q22 14 36 5Q58 20 80 8Q102 20 124 5Q138 14 156 0Q168 38 126 40H34Q-8 38 4 0Z', orange, rust, 12, 5)
  c.line('M44 12Q38 26 46 37M80 13V38M116 12Q122 26 114 37', rust, 4)
}
export const lid: Art = (c) => {
  c.shape('M0 38Q14 2 80 2Q146 2 160 38Q140 48 124 38Q102 50 80 40Q58 50 36 38Q20 48 0 38Z', orange); c.shape('M110 4Q150 12 160 38Q140 48 124 38Q130 20 110 4Z', rust)
  c.line('M58 5Q46 20 48 38M102 5Q114 20 112 38', rust, 5); c.shape('M70 6Q68 -16 86 -26L98 -16Q88 -8 90 6Z', leafy); c.shape('M88 -2Q104 -18 122 -6Q108 8 88 -2Z', 0x6fbf5e)
}
/** The bristles of the witch's broom, tied at `x`, `y`. */
export function bristles(g: G, x: number, y: number) {
  const c = g.copy().translate(x, y)
  c.shape('M0 -9Q26 -24 52 -18L46 -10L58 -5L48 1L58 8L46 11L50 20Q24 24 0 9Z', gold); c.shape('M0 2Q28 6 48 1L58 8L46 11L50 20Q24 24 0 9Z', 0xd99a1e); c.box(-7, -10, 11, 20, 4, red)
}
/** The vampire's cape behind him: its top and its hem's half widths, and how far the hem blows to the left. */
export function cape(g: G, x: number, ground: number, hem: number, blow: number) {
  const cloth = (inset: number) => {
    const p = new Path2D()
    p.moveTo(x - 41 + inset, ground - 66 + inset * 2)
    p.quadraticCurveTo(x - 46 + inset, ground - 24, x - hem - blow + inset, ground - 1)
    for (let i = 1; i <= 4; i++) {
      const a = x - hem - blow + inset, wide = hem * 2 + blow - inset * 2
      p.quadraticCurveTo(a + (wide * (i - 0.5)) / 4, ground - 9, a + (wide * i) / 4, ground - 1)
    }
    p.quadraticCurveTo(x + 46 - inset, ground - 24, x + 41 - inset, ground - 66 + inset * 2)
    // The collar stands up in two points behind his head.
    p.quadraticCurveTo(x + 20, ground - 58, x, ground - 46); p.quadraticCurveTo(x - 20, ground - 58, x - 41 + inset, ground - 66 + inset * 2)
    p.closePath()
    return p
  }
  g.fill(cloth(0), 0x432a73); g.fill(cloth(5), wine)
}
/** His slicked hair, down to a point, and his collar and fangs, in the mascot's box. */
export const vampire: Art = (c) => {
  c.shape('M42 88Q50 44 100 42Q150 44 158 88Q146 68 126 68Q108 68 100 86Q92 68 74 68Q54 68 42 88Z', 0x35245c); c.shape('M118 45Q150 52 158 88Q148 71 134 68Q134 54 118 45Z', 0x261844)
  c.shape('M89 118H96L92.5 127ZM104 118H111L107.5 127Z', 0xffffff)
}

// The seasons

export const kite: Art = (c) => {
  c.shape('M70 54L36 100Q60 98 80 70Q100 98 124 100L90 54Z', wine); c.shape('M74 60L52 90Q68 86 80 68Q92 86 108 90L86 60Z', gold)
  c.shape('M80 30Q46 10 2 18Q-8 34 14 46Q46 62 80 60Q114 62 146 46Q168 34 158 18Q114 10 80 30Z', red)
  c.shape('M70 34Q42 20 14 26Q14 36 28 40Q50 50 70 48ZM90 34Q118 20 146 26Q146 36 132 40Q110 50 90 48Z', gold); c.dot(42, 34, 6, red); c.dot(118, 34, 6, red)
  c.oval(80, 42, 13, 26, red); c.dot(80, 14, 15, red); c.shape('M74 2H86L80 -9Z', gold)
  for (const x of [73, 87]) { c.dot(x, 13, 5.5, 0xffffff); c.dot(x, 14, 2.8, ink) }
  c.oval(80, 46, 7, 13, 0xfff2de)
}
export const fish: Art = (c) => {
  c.shape('M28 30Q12 26 4 8Q-6 30 4 52Q12 34 28 30Z', rust); c.shape('M44 12Q54 -6 72 6L66 16Z', rust)
  c.oval(60, 30, 39, 21, orange); c.shape('M40 13Q50 30 40 47L52 50Q62 30 52 10Z', 0xfff2de); c.dot(82, 25, 5, 0xffffff); c.dot(83.5, 25, 2.8, ink); c.line('M90 36Q86 40 82 38', wine, 3)
}
/** A maple leaf. */
export const maple = (n: number): Art => (c) => {
  c.line('M35 40V68', bark, 4)
  const leaf = 'M35 2L42 15L52 11L49 28L64 21L61 32L69 37L52 48L54 55L35 52L16 55L18 48L1 37L9 32L6 21L21 28L18 11L28 15Z'
  c.fill(leaf, n); c.stroke(leaf, n, 4, { join: 'round' })
  c.copy().opacity(0.35).line('M35 52V16M35 46L16 30M35 46L54 30', bark, 2.5)
}
/** A heap of leaves standing on `ground`; `shake` slides its top. */
export function heap(g: G, x: number, ground: number, wide: number, tall: number, seed: number, shake: number) {
  const c = g.copy().translate(x, ground), p = new Path2D()
  p.moveTo(-wide, 0); p.bezierCurveTo(-wide * 0.8 + shake, -tall * 1.33, wide * 0.8 + shake, -tall * 1.33, wide, 0); p.closePath()
  c.fill(p, 0xc9651a)
  const colors = [orange, red, gold, 0xe07a22, 0xf3ae45, 0xffd569], count = Math.floor(wide * 0.9)
  for (let i = 0; i < count; i++) {
    // Spread evenly without a grid, the lowest last so they lie in front.
    const k = i / count, up = 1 - k, a = (((i + seed) * 0.618) % 1) * 2 - 1
    const l = c.copy().translate(a * Math.sqrt(1 - up * up) * 0.92 * wide + shake * up, -up * tall * 0.92 - 2)
    l.rotate(rad(((i * 53 + seed * 17) % 150) - 75)).scale(0.72)
    fallen(l, colors[(i * 7 + seed) % 6])
  }
}
/** The swimming ring about the mascot's middle, in its box. */
export function ring(g: G, top: number) {
  const tube = rrect(14, top, 172, 27, 13.5)
  g.fill(tube, 0xffffff)
  const c = g.copy().clip(tube)
  for (let x = 26; x < 190; x += 50) c.fill(`M${x} ${top}L${x + 24} ${top}L${x + 18} ${top + 27}L${x - 6} ${top + 27}Z`, 0xff6b6b)
  c.fill(`M0 ${top + 20}h200v8h-200Z`, hex(0x8a1f2b, 0.18))
}
/** A beach ball about the origin. */
export function beachBall(g: G, r: number) {
  const round = ellipse(-r, -r, r * 2, r * 2)
  g.fill(round, 0xffffff)
  const c = g.copy().clip(round)
  ;[0x1cb0f6, gold, 0xff6b6b].forEach((n, i) => {
    const a = (i * 2 * Math.PI) / 3, p = new Path2D()
    p.moveTo(0, 0); p.arc(0, 0, r * 1.1, a, a + 1.05); p.closePath()
    c.fill(p, n)
  })
  g.dot(0, 0, r * 0.2, 0xffffff)
}
