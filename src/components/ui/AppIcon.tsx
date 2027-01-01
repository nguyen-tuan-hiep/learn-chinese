import type { ReactElement } from 'react'

/*
 * The iOS app's icons (baobao Shared/Icons.swift): chunky, flat and many-coloured, on a 48 grid, most standing on a
 * darker lower edge like the cards. Drawn still (the iOS ones loop; here only the CSS classes on the svg move them).
 * Change both together.
 */

const hex = (n: number) => `#${n.toString(16).padStart(6, '0')}`

/** A pen that draws into one list; `about` and `faded` give copies with a transform or opacity of their own. */
class Pen {
  constructor(readonly out: ReactElement[], private tf = '', private op = 1) {}
  private add(el: (key: number, extra: { transform?: string; opacity?: number }) => ReactElement) {
    this.out.push(el(this.out.length, { transform: this.tf || undefined, opacity: this.op === 1 ? undefined : this.op }))
  }
  shape(d: string, c: number) { this.add((key, x) => <path key={key} d={d} fill={hex(c)} {...x} />) }
  /** A filled path whose edge is widened by `grow` (the iOS stars are unioned with their stroke). */
  fill(d: string, c: string | number, grow = 0) {
    const col = typeof c === 'number' ? hex(c) : c
    this.add((key, x) => <path key={key} d={d} fill={col} stroke={grow ? col : undefined} strokeWidth={grow || undefined} strokeLinejoin="round" {...x} />)
  }
  line(d: string, c: number, w: number, dash?: string) {
    this.add((key, x) => <path key={key} d={d} fill="none" stroke={hex(c)} strokeWidth={w} strokeLinecap="round" strokeLinejoin="round" strokeDasharray={dash} {...x} />)
  }
  dot(cx: number, cy: number, r: number, c: number) { this.add((key, x) => <circle key={key} cx={cx} cy={cy} r={r} fill={hex(c)} {...x} />) }
  oval(cx: number, cy: number, rx: number, ry: number, c: number) { this.add((key, x) => <ellipse key={key} cx={cx} cy={cy} rx={rx} ry={ry} fill={hex(c)} {...x} />) }
  box(x0: number, y0: number, w: number, h: number, r: number, c: number) {
    this.add((key, x) => <rect key={key} x={x0} y={y0} width={w} height={h} rx={r} fill={hex(c)} {...x} />)
  }
  about(x: number, y: number, turn = 0, sx = 1, sy = 1) {
    return new Pen(this.out, `${this.tf} translate(${x} ${y}) rotate(${turn}) scale(${sx} ${sy}) translate(${-x} ${-y})`, this.op)
  }
  faded(op: number) { return new Pen(this.out, this.tf, this.op * op) }
}

const star = (x: number, y: number, r: number, inner: number) =>
  'M' + Array.from({ length: 10 }, (_, i) => {
    const a = (i * Math.PI) / 5 - Math.PI / 2, k = i % 2 === 0 ? r * inner : r * 0.5
    return `${(x + k * Math.cos(a)).toFixed(2)} ${(y + k * Math.sin(a)).toFixed(2)}`
  }).join('L') + 'Z'
const softStar = (p: Pen, x: number, y: number, r: number, c: number | string) => p.fill(star(x, y, r, 1), c, r * 0.36)
const plumpStar = (p: Pen, x: number, y: number, r: number, c: number) => p.fill(star(x, y, r, 0.86), c, r * 0.26)
/** A tilted eraser at the bottom right, its pink tip on what it wipes away. */
const eraser = (c: Pen) => {
  const e = c.about(32, 31, -45)
  e.box(17, 25, 30, 16, 5, 0x1899d6); e.box(17, 23, 30, 15, 5, 0x1cb0f6)
  e.shape('M28 25V41H22Q17 41 17 36V30Z', 0xd45fa8); e.shape('M28 23V38H22Q17 38 17 33V28Q17 23 22 23Z', 0xff86d0)
  e.line('M33 27.5H42', 0x84d8ff, 3)
}
const sparkle = (x: number, y: number, r: number) => {
  const k = r * 0.16
  return `M${x} ${y - r}Q${x + k} ${y - k} ${x + r} ${y}Q${x + k} ${y + k} ${x} ${y + r}Q${x - k} ${y + k} ${x - r} ${y}Q${x - k} ${y - k} ${x} ${y - r}Z`
}

const BOOKMARK = 'M10 9Q10 4 15 4H33Q38 4 38 9V44L24 34L10 44Z', BOOKMARK_FACE = 'M10 9Q10 4 15 4H33Q38 4 38 9V40L24 30L10 40Z'
const FLAME = 'M13 1C14.6 6.4 20.6 9.6 22.7 15.6C25.2 22.3 20.2 29 13 29C5.8 29 .8 23 2.8 16.3C3.9 12.9 6.3 10.9 7.6 9.7C7.9 12.3 9 14 10.4 14.6C10 9.6 11.2 4.8 13 1Z'

function flame(c: Pen, outer: number, side: number, core: number) {
  // iOS: drawn at 1.5x from (4.5, 1); the lit face is the body shifted up-left and clipped to the body.
  const g = new Pen(c.out, 'translate(4.5 1) scale(1.5)')
  g.shape(FLAME, side)
  c.out.push(<defs key={c.out.length}><clipPath id="app-icon-flame"><path d={FLAME} /></clipPath></defs>)
  c.out.push(<g key={c.out.length} transform="translate(4.5 1) scale(1.5)" clipPath="url(#app-icon-flame)"><path d={FLAME} fill={hex(outer)} transform="translate(-2.4 -0.8)" /></g>)
  g.shape('M13 14C14.3 17.2 17.9 18.6 17.9 22.6C17.9 25.4 15.7 27.4 13 27.4C10.3 27.4 8.1 25.4 8.1 22.6C8.1 19.7 10.8 17.8 13 14Z', core)
}

function arcArrow(c: Pen, from: number, to: number, color: number, dy: number) {
  const o = { x: 24, y: 23 + dy }, r = 15, rad = (d: number) => (d * Math.PI) / 180
  const pt = (d: number) => `${(o.x + r * Math.cos(rad(d))).toFixed(2)} ${(o.y + r * Math.sin(rad(d))).toFixed(2)}`
  c.line(`M${pt(from)}A${r} ${r} 0 0 1 ${pt(to)}`, color, 6)
  const a = rad(to), p = { x: o.x + r * Math.cos(a), y: o.y + r * Math.sin(a) }, t = { x: -Math.sin(a), y: Math.cos(a) }, n = { x: Math.cos(a), y: Math.sin(a) }
  const q = (x: number, y: number) => `${x.toFixed(2)} ${y.toFixed(2)}`
  const head = `M${q(p.x + 8 * t.x, p.y + 8 * t.y)}L${q(p.x + 8 * n.x - 2 * t.x, p.y + 8 * n.y - 2 * t.y)}L${q(p.x - 8 * n.x - 2 * t.x, p.y - 8 * n.y - 2 * t.y)}Z`
  c.fill(head, color, 2.5)
}

const ICONS = {
  phone(c: Pen) {
    c.box(11, 6, 26, 40, 6, 0x26323a)
    c.box(11, 3, 26, 40, 6, 0x4a5a64)
    c.box(14.5, 8, 19, 30, 3, 0x1cb0f6)
    c.line('M24 17V29M18 23H30', 0xffffff, 5)
  },
  home(c: Pen) {
    c.box(31, 8, 6, 12, 2, 0x1261a8)
    c.shape('M10 24L24 13L38 24V41Q38 44 35 44H13Q10 44 10 41Z', 0xa9dcf7)
    c.shape('M10 24L24 13L38 24V38Q38 41 35 41H13Q10 41 10 38Z', 0xeaf8ff)
    c.dot(24, 21, 2.8, 0xffc800)
    c.shape('M19 41V33Q19 28 24 28Q29 28 29 33V41Z', 0x1261a8); c.dot(26.5, 35.5, 1.2, 0xffd900)
    c.line('M6 25L24 10L42 25', 0x1899d6, 7); c.line('M6 23L24 8L42 23', 0x1cb0f6, 7)
  },
  cards(c: Pen) {
    const b = c.about(24, 40, 10)
    b.box(15, 5, 24, 34, 6, 0xd33131); b.box(15, 5, 24, 31, 6, 0xffb4b4)
    const f = c.about(24, 42, -8)
    f.box(9, 10, 25, 34, 6, 0xd33131); f.box(9, 10, 25, 31, 6, 0xff5c5c)
    f.line('M15 20H28M21.5 17V20M17 20Q18 29 28 32M26 20Q25 29 15 32', 0xffffff, 3)
  },
  lessons(c: Pen) {
    c.shape('M12 22V35Q12 41 24 41Q36 41 36 35V22Z', 0x58a700)
    c.shape('M12 22V32Q12 38 24 38Q36 38 36 32V22Z', 0x58cc02)
    c.shape('M24 10L46 21L24 33L2 21Z', 0x58a700); c.shape('M24 7L46 18L24 29L2 18Z', 0x89e219)
    c.line('M41 20V33', 0xffb81f, 3); c.oval(41, 36, 3.5, 4.5, 0xffc800)
    c.oval(24, 17.5, 4, 2, 0x58cc02)
  },
  speaker(c: Pen) { speaker(c, 0xa568cc, 0xce82ff, 0xe5b8ff) },
  sound(c: Pen) { speaker(c, 0x58a700, 0x58cc02, 0xa5ed6e) },
  radicals(c: Pen) {
    c.box(5, 5, 16, 39, 5, 0x58a700); c.box(5, 5, 16, 36, 5, 0x58cc02)
    c.box(25, 5, 18, 18, 5, 0x1899d6); c.box(25, 5, 18, 15, 5, 0x1cb0f6)
    c.box(25, 26, 18, 18, 5, 0xe07b00); c.box(25, 26, 18, 15, 5, 0xff9600)
    c.line('M10 14H16M13 14V32', 0xffffff, 3); c.line('M30 12.5H38M30 33.5H38', 0xffffff, 3)
  },
  menu(c: Pen) {
    c.box(5, 8, 38, 10, 5, 0x1899d6); c.box(5, 8, 38, 7.5, 3.75, 0x1cb0f6)
    c.box(5, 20, 26, 10, 5, 0xe07b00); c.box(5, 20, 26, 7.5, 3.75, 0xff9600)
    c.box(5, 32, 38, 10, 5, 0x1899d6); c.box(5, 32, 38, 7.5, 3.75, 0x1cb0f6)
  },
  back(c: Pen) { c.line('M40 26H12M23 13.5L10 26L23 38.5', 0x1899d6, 9.5); c.line('M40 23H12M23 10.5L10 23L23 35.5', 0x1cb0f6, 9.5) },
  close(c: Pen) { c.line('M12 14L36 38M36 14L12 38', 0xea2b2b, 10); c.line('M12 11L36 35M36 11L12 35', 0xff4b4b, 10) },
  check(c: Pen) { c.line('M9 27L19 37L39 14', 0x58a700, 10); c.line('M9 24L19 34L39 11', 0x58cc02, 10) },
  save(c: Pen) { c.shape(BOOKMARK, 0x8e9ba5); c.shape(BOOKMARK_FACE, 0xb4c0c9); c.line('M24 11V25M17 18H31', 0xffffff, 5) },
  study(c: Pen) {
    const b = c.about(24, 42, 13)
    b.box(13, 4, 25, 35, 6, 0x1899d6); b.box(13, 4, 25, 32, 6, 0x84d8ff)
    const f = c.about(24, 42, -7)
    f.box(8, 8, 27, 36, 6, 0x1899d6); f.box(8, 8, 27, 33, 6, 0x1cb0f6)
    f.shape('M16 18Q16 14.5 19 16.2L29 22.3Q31.5 24 29 25.7L19 31.8Q16 33.5 16 30Z', 0xffffff)
  },
  search(c: Pen) {
    c.line('M31 31L41 41', 0xb45309, 8); c.line('M31 30L41 40', 0xff9600, 7)
    c.dot(20, 20, 16, 0x2b3237); c.dot(20, 19, 15, 0x4b5359); c.dot(20, 19, 10, 0xd9f2ff)
    c.line('M14 18Q15 14 19 13', 0xffffff, 3)
  },
  bookmark(c: Pen) { c.shape(BOOKMARK, 0xe07b00); c.shape(BOOKMARK_FACE, 0xff9600); softStar(c, 24, 17.5, 7.5, 0xffd900) },
  chart(c: Pen) {
    for (const [x, h, hi, lo] of [[6, 16, 0xa9b4ff, 0x7c89e8], [19, 25, 0x7b88ff, 0x5562e0], [32, 34, 0x5262f0, 0x3442c4]]) {
      c.box(x, 43 - h, 10, h, 3.5, lo); c.box(x, 43 - h, 10, h - 3, 3.5, hi)
    }
  },
  gear(c: Pen) {
    for (let i = 0; i < 8; i++) c.about(24, 24, i * 45).box(20, 3, 8, 12, 3, 0x7d8c96)
    c.dot(24, 25, 15, 0x7d8c96); c.dot(24, 24, 15, 0xa9b6be); c.dot(24, 24.8, 9, 0x1899d6); c.dot(24, 24, 9, 0x1cb0f6); c.dot(24, 24, 4.5, 0xffffff)
  },
  flame(c: Pen) { flame(c, 0xff9600, 0xff9600, 0xffd900) },
  flameOff(c: Pen) { flame(c, 0xaebbc4, 0x9aa8b2, 0xd5dee4) },
  book(c: Pen) {
    c.shape('M4 11Q14 8 24 13Q34 8 44 11V41Q34 38 24 43Q14 38 4 41Z', 0x58a700)
    c.shape('M4 9Q14 6 24 11Q34 6 44 9V38Q34 35 24 40Q14 35 4 38Z', 0x58cc02)
    c.shape('M8 12Q16 10 22.5 14V35Q16 31 8 33Z', 0xffffff); c.shape('M40 12Q32 10 25.5 14V35Q32 31 40 33Z', 0xe9f7e2)
    c.line('M12 18Q16 17 19 19M12 24Q16 23 19 25M36 18Q32 17 29 19M36 24Q32 23 29 25', 0xa5ed6e, 2.5)
  },
  clock(c: Pen) {
    c.dot(24, 26, 19, 0x1899d6); c.dot(24, 23.5, 19, 0x1cb0f6); c.dot(24, 23.5, 13.5, 0xffffff)
    c.line('M24 23.5V14.5', 0x37464f, 3.5)
    c.line('M24 23.5L29 26', 0xff4b4b, 3.5); c.dot(24, 23.5, 2.4, 0x37464f)
  },
  words(c: Pen) {
    c.box(8, 4, 33, 41, 6, 0x1899d6); c.box(8, 4, 33, 37, 6, 0x1cb0f6); c.box(12, 34, 29, 5, 2, 0xffffff)
    c.box(15, 10, 19, 16, 4, 0xd9f2ff)
    c.line('M20 22L24.5 13.5L29 22M21.8 19H27.2', 0x1899d6, 2.6)
  },
  // The lesson's word filter: a card still to learn has the dashed circle of the word cards, a learned one their tick.
  allWords(c: Pen) { wordCard(c.about(24, 44, -11, 0.86, 0.86), false); wordCard(c.about(26, 44, 11, 0.86, 0.86), true) },
  toLearn(c: Pen) { wordCard(c, false) },
  learned(c: Pen) { wordCard(c, true) },
  star(c: Pen) { plumpStar(c, 24, 27, 21, 0xe6a800); plumpStar(c, 24, 24, 21, 0xffc800) },
  target(c: Pen) {
    c.dot(23, 26, 19, 0xea2b2b); c.dot(23, 24, 19, 0xff4b4b); c.dot(23, 24, 13, 0xffffff); c.dot(23, 24, 7, 0xff4b4b)
    c.line('M23 24L37 10', 0x8a4b2a, 3.5); c.shape('M35 12L36 5L42 1L43 6L47 8L42 13Z', 0xffc800)
  },
  bell(c: Pen) {
    c.dot(24, 39, 5, 0xe07b00); c.dot(24, 7, 3.5, 0xe6a800)
    c.shape('M24 7Q36 7 36 21Q36 30 41 35Q41 38 38 38H10Q7 38 7 35Q12 30 12 21Q12 7 24 7Z', 0xe6a800)
    c.shape('M24 7Q36 7 36 20Q36 28 41 32Q41 35 38 35H10Q7 35 7 32Q12 28 12 20Q12 7 24 7Z', 0xffc800)
    c.line('M18 14Q16 17 16 22', 0xffe89a, 3)
  },
  brain(c: Pen) {
    c.oval(24, 27, 20, 17, 0xe0589f)
    for (const [x, y, r] of [[14, 18, 9], [25, 13, 9], [35, 19, 9], [12, 28, 9], [24, 25, 11], [36, 29, 8], [22, 34, 8]]) c.dot(x, y, r, 0xff9ecb)
    c.line('M24 8V38M14 17Q20 18 18 24M12 30Q17 28 20 32M34 17Q29 19 31 24M36 31Q31 29 29 33', 0xe0589f, 2.6)
  },
  calendar(c: Pen) {
    c.box(6, 8, 36, 36, 7, 0xb9c6cf); c.box(6, 8, 36, 33, 7, 0xffffff)
    c.shape('M6 18V14Q6 8 12 8H36Q42 8 42 14V18Z', 0xff4b4b)
    c.line('M15 5V11M33 5V11', 0x9c332c, 4)
    ;[0xffc800, 0x58cc02, 0x1cb0f6, 0xce82ff, 0xff86d0, 0xd5dee4].forEach((h, i) => c.box(11 + (i % 3) * 9.5, 22 + Math.floor(i / 3) * 8.5, 7, 6, 2, h))
  },
  forward(c: Pen) {
    c.shape('M5 13Q5 8 9.5 11L23 21V13Q23 8 27.5 11L43 22.5Q46 25.5 43 28.5L27.5 40Q23 43 23 38V30L9.5 40Q5 43 5 38Z', 0x58a700)
    c.shape('M5 10Q5 5 9.5 8L23 18V10Q23 5 27.5 8L43 19.5Q46 22.5 43 25.5L27.5 37Q23 40 23 35V27L9.5 37Q5 40 5 35Z', 0x89e219)
  },
  speed(c: Pen) {
    c.dot(24, 26, 19, 0x7d8c96); c.dot(24, 24, 19, 0xa9b6be); c.dot(24, 24, 14, 0xffffff)
    c.line('M13.5 28Q12 17 20 13.5', 0x58cc02, 3.5); c.line('M28 13.5Q36 17 34.5 28', 0xff4b4b, 3.5)
    c.line('M24 26L31 18', 0x37464f, 4); c.dot(24, 26, 3.5, 0x37464f)
  },
  note(c: Pen) {
    c.line('M18 37V12L38 8V33', 0x1899d6, 5); c.line('M18 34V11L38 7V30', 0x1cb0f6, 5); c.line('M18 14L38 10', 0x1cb0f6, 7)
    c.oval(13, 37, 7, 5.5, 0x1899d6); c.oval(13, 35.5, 7, 5.5, 0x1cb0f6); c.oval(33, 33, 7, 5.5, 0x1899d6); c.oval(33, 31.5, 7, 5.5, 0x1cb0f6)
  },
  theme(c: Pen) {
    c.dot(24, 26, 19, 0x2258a5); c.dot(24, 24, 19, 0xffc800)
    c.shape('M24 5Q43 5 43 24Q43 43 24 43Z', 0x2b70c9)
    c.dot(32, 17, 2.2, 0xffffff); c.dot(36, 27, 1.6, 0xffffff); c.dot(30, 32, 2, 0xffffff)
  },
  mascot(c: Pen) {
    c.line('M39 25L43 15', 0xe0964a, 7.5); c.line('M39 23.5L43 13.5', 0xffe3bd, 6.5)
    c.shape('M4 36Q4 13 24 13Q44 13 44 36Q44 44 24 44Q4 44 4 36Z', 0xe0964a)
    c.shape('M4 33.5Q4 12 24 12Q44 12 44 33.5Q44 41 24 41Q4 41 4 33.5Z', 0xfff2de)
    c.shape('M24 5Q29 5 29 10Q36 10 35 16Q31 20 28 16.5Q24 22 20 16.5Q17 20 13 16Q12 10 19 10Q19 5 24 5Z', 0xff9600)
    c.dot(24, 9, 3.5, 0xe07b00)
    c.oval(16.5, 27.5, 2.7, 3.6, 0x3a2418); c.oval(31.5, 27.5, 2.7, 3.6, 0x3a2418); c.dot(17.4, 26.2, 1, 0xffffff); c.dot(32.4, 26.2, 1, 0xffffff)
    c.oval(11, 33, 3.4, 2.2, 0xff9e9e); c.oval(37, 33, 3.4, 2.2, 0xff9e9e)
    c.shape('M19.5 31H28.5Q28 37 24 37Q20 37 19.5 31Z', 0xd33131)
  },
  backup(c: Pen) {
    c.box(6, 14, 36, 31, 5, 0xc26200); c.box(6, 14, 36, 28, 5, 0xff9600)
    c.box(3, 6, 42, 13, 5, 0xe07b00); c.box(3, 5, 42, 11, 5, 0xffb84d)
    c.line('M24 22V33M18.5 28.5L24 34L29.5 28.5', 0xffffff, 4.5)
  },
  cloud(c: Pen) {
    c.shape('M13 41Q3 41 3 31Q3 23 11 22Q13 10 25 10Q36 10 38 21Q46 22 46 31Q46 41 36 41Z', 0x1482c0)
    c.shape('M13 38Q3 38 3 28Q3 20 11 19Q13 7 25 7Q36 7 38 18Q46 19 46 28Q46 38 36 38Z', 0x38bdff)
    c.line('M16 18Q18 13 24 13', 0xffffff, 3)
  },
  sync(c: Pen) {
    for (const [from, to, face, edge] of [[200, 330, 0x1cb0f6, 0x1899d6], [20, 150, 0x58cc02, 0x58a700]]) {
      arcArrow(c, from, to, edge, 2.5); arcArrow(c, from, to, face, 0)
    }
  },
  upload(c: Pen) { updown(c, c) },
  download(c: Pen) { updown(c, c.about(24, 18, 0, 1, -1)) },
  reset(c: Pen) { c.line('M13 14Q20 6 30 10Q41 15 39 27Q36 39 24 39Q14 39 10 30', 0xff9600, 6); c.shape('M5 6L7 21L21 17Z', 0xff9600) },
  edit(c: Pen) {
    c.shape('M5 45L8.5 30L27.5 11L37 20.5L18 39.5Z', 0xe07b00); c.shape('M5 43L9 28L27.5 9.5L37 19L18.5 37.5Z', 0xffc88a)
    c.shape('M9 28L27.5 9.5L32.2 14.2L13.7 32.7Z', 0xffb84d); c.shape('M13.7 32.7L32.2 14.2L37 19L18.5 37.5Z', 0xff9600)
    c.shape('M5 43L6.4 37.6L10.4 41.6Z', 0x4b4b4b); c.line('M34 10L36.5 12.5', 0xea2b2b, 11); c.line('M34 9L36.5 11.5', 0xff7b74, 10)
  },
  trash(c: Pen) {
    c.shape('M9 15H39L36 41Q36 44 32 44H16Q12 44 12 41Z', 0xea2b2b); c.shape('M9 15H39L36.5 38Q36 41 32 41H16Q12 41 11.5 38Z', 0xff4b4b)
    c.line('M19 22V34M29 22V34', 0xffd0cd, 3.5); c.line('M18 9Q18 5 22 5H26Q30 5 30 9', 0xea2b2b, 4); c.box(5, 9, 38, 8, 4, 0xff7b74)
  },
  key(c: Pen) {
    c.line('M24 24L40 40M34 34L39 29', 0xe6a800, 6); c.line('M24 23L40 38.5M34 32.5L39 27.5', 0xffc800, 5.5)
    c.dot(16, 17, 12, 0xe6a800); c.dot(16, 15.5, 12, 0xffc800); c.dot(14.5, 14, 4.5, 0xffffff)
  },
  copy(c: Pen) { c.box(16, 5, 26, 31, 6, 0x1899d6); c.box(6, 13, 26, 31, 6, 0x1899d6); c.box(6, 13, 26, 28, 6, 0x84d8ff); c.line('M12 22H26M12 29H22', 0xffffff, 3.5) },
  plus(c: Pen) { c.dot(24, 26, 19, 0x58a700); c.dot(24, 23.5, 19, 0x58cc02); c.line('M24 14.5V32.5M15 23.5H33', 0xffffff, 6) },
  ear(c: Pen) {
    c.shape('M12 22Q10 5 25 5Q40 5 39 20Q38 28 31 32Q29 43 20 43Q13 43 13 36Z', 0xdc8a5a)
    c.shape('M12 20Q10 4 25 4Q40 4 39 18Q38 26 31 30Q29 41 20 41Q13 41 13 34Z', 0xffc9a3)
    c.line('M18 19Q18 10 25 10Q33 10 32 18Q31 22 26 24Q27 29 22 31', 0xdc8a5a, 3.5)
  },
  mouth(c: Pen) {
    c.shape('M3 23Q12 9 19 13Q24 16 29 13Q36 9 45 23Q36 42 24 42Q12 42 3 23Z', 0xea2b2b)
    c.shape('M3 21Q12 7 19 11Q24 14 29 11Q36 7 45 21Q36 39 24 39Q12 39 3 21Z', 0xff4b4b)
    c.shape('M10 21Q24 17 38 21Q33 31 24 31Q15 31 10 21Z', 0x7a1c18); c.shape('M12 20.8Q24 17 36 20.8Q34 24 24 24Q14 24 12 20.8Z', 0xffffff)
  },
  printer(c: Pen) {
    c.box(12, 4, 24, 16, 3, 0xb9c6cf); c.box(12, 4, 24, 14, 3, 0xffffff)
    c.box(4, 15, 40, 22, 6, 0x7d8c96); c.box(4, 15, 40, 19, 6, 0xa9b6be); c.dot(37, 21, 2.2, 0x58cc02)
    c.box(11, 27, 26, 18, 3, 0xb9c6cf); c.box(11, 27, 26, 16, 3, 0xffffff); c.line('M16 33H32M16 38H27', 0x84d8ff, 2.6)
  },
  eye(c: Pen) { eye(c) },
  eyeOff(c: Pen) { eye(c); strike(c) },
  sliders(c: Pen) {
    for (const [y, x] of [[11, 32], [24, 16], [37, 29]]) { c.line(`M7 ${y}H41`, 0xc2ccd3, 5); c.dot(x, y + 1.5, 6.5, 0x1899d6); c.dot(x, y, 6.5, 0x1cb0f6) }
  },
  practice(c: Pen) {
    c.shape('M14 13H34Q42 13 44 25L46 36Q47 44 40 43Q36 42 32 35H16Q12 42 8 43Q1 44 2 36L4 25Q6 13 14 13Z', 0xea2b2b)
    c.shape('M14 10H34Q42 10 44 22L46 33Q47 41 40 40Q36 39 32 32H16Q12 39 8 40Q1 41 2 33L4 22Q6 10 14 10Z', 0xff4b4b)
    c.line('M16 16V26M11 21H21', 0xffffff, 4.5); c.dot(30, 24, 3.5, 0xffc800); c.dot(36, 18, 3.5, 0x1cb0f6)
  },
  explore(c: Pen) {
    // A folded map with a pin standing on it.
    c.shape('M4 16L17 11V40L4 45Z', 0x3f8f0a); c.shape('M17 11L31 16V45L17 40Z', 0x1899d6); c.shape('M31 16L44 11V40L31 45Z', 0x3f8f0a)
    c.shape('M4 13L17 8V37L4 42Z', 0x89e219); c.shape('M17 8L31 13V42L17 37Z', 0x84d8ff); c.shape('M31 13L44 8V37L31 42Z', 0x58cc02)
    c.line('M9 32Q14 25 21 30Q26 34 29 31', 0xffffff, 2.6)
    c.shape('M32 34Q21 22 21 14.500Q21 4 32 4Q43 4 43 14.500Q43 22 32 34Z', 0xd33131)
    c.shape('M32 31Q21 20 21 13Q21 3 32 3Q43 3 43 13Q43 20 32 31Z', 0xff4b4b); c.dot(32, 13.5, 4.5, 0xffffff)
  },
  overview(c: Pen) {
    // Four corners drawing back to the whole land.
    for (const [d, y] of [[0x1899d6, 2.5], [0x1cb0f6, 0]]) c.line(`M6 ${15 + y}V${6 + y}H15M33 ${6 + y}H42V${15 + y}M42 ${31 + y}V${40 + y}H33M15 ${40 + y}H6V${31 + y}`, d, 5.5)
    c.shape('M13 21Q15 15 21 17Q25 12 31 15Q37 17 35 24Q36 31 29 32Q25 37 20 33Q12 32 13 21Z', 0x58a700)
    c.shape('M13 19.500Q15 13.5 21 15.500Q25 10.5 31 13.500Q37 15.5 35 22.500Q36 29 29 30Q25 35 20 31Q12 30 13 19.500Z', 0x89e219)
  },
  areas(c: Pen) {
    // A land in its areas.
    c.shape('M5 22.5Q7 12.5 16 14.5Q23 6.5 32 11.5Q43 13.5 41 24.5Q44 36.5 33 40.5Q25 47.5 17 41.5Q4 39.5 5 22.5Z', 0x3f8f0a); c.shape('M5 20Q7 10 16 12Q23 4 32 9Q43 11 41 22Q44 34 33 38Q25 45 17 39Q4 37 5 20Z', 0x89e219)
    c.shape('M24 8Q28 7 32 9Q43 11 41 22Q42 25 41.5 27L25 23Q20 17 24 8Z', 0xffc800); c.shape('M25 23L41.5 27Q41 35 33 38Q25 45 17 39Q17 29 25 23Z', 0x58cc02); c.line('M24 8Q20 17 25 23L41.5 27M25 23Q17 29 17 39', 0xffffff, 2.8)
  },
  areasOff(c: Pen) {
    c.shape('M5 22.5Q7 12.5 16 14.5Q23 6.5 32 11.5Q43 13.5 41 24.5Q44 36.5 33 40.5Q25 47.5 17 41.5Q4 39.5 5 22.5Z', 0x9aa8b2); c.shape('M5 20Q7 10 16 12Q23 4 32 9Q43 11 41 22Q44 34 33 38Q25 45 17 39Q4 37 5 20Z', 0xd5dee4); c.line('M24 8Q20 17 25 23L41.5 27M25 23Q17 29 17 39', 0xffffff, 2.8)
    c.line('M7 41L41 7', 0xffffff, 9); c.line('M7 41L41 7', 0xff4b4b, 4.5)
  },
  placeHistory(c: Pen) {
    // A palace gate.
    c.box(4, 38, 40, 6, 2.5, 0x9aa8b2); c.box(4, 37, 40, 4.5, 2.2, 0xd5dee4)
    c.box(10, 22, 28, 16, 1.5, 0xd33131); c.box(10, 22, 28, 13.5, 1.5, 0xff4b4b)
    c.shape('M19.5 38V32Q19.5 27.5 24 27.500Q28.5 27.5 28.5 32V38Z', 0x8c1d1d)
    c.shape('M14 9H34Q36 17 45 20.500Q44 25 38 25H10Q4 25 3 20.500Q12 17 14 9Z', 0xe09b00); c.shape('M14 7H34Q36 15 45 18.500Q44 22.5 38 22.500H10Q4 22.5 3 18.500Q12 15 14 7Z', 0xffc800)
    c.line('M14 7H34', 0xe09b00, 4)
  },
  placeNature(c: Pen) {
    c.dot(36, 13, 7, 0xe09b00); c.dot(36, 12, 7, 0xffc800)
    c.shape('M3 42L18 14Q21 9.5 24 14L32 27L35 23Q37 20.5 39 23L46 42Q46 44 43 44H6Q3 44 3 42Z', 0x3f8f0a)
    c.shape('M3 39L18 11Q21 6.5 24 11L32 24L35 20Q37 17.5 39 20L46 39Q46 41 43 41H6Q3 41 3 39Z', 0x58cc02)
    c.shape('M18 11Q21 6.5 24 11L28.5 18.500L24.5 17.500L21 21L17 17.500L13.5 19.500Z', 0xffffff)
  },
  placeCity(c: Pen) {
    c.box(5, 20, 15, 24, 3, 0x1899d6); c.box(5, 20, 15, 21, 3, 0x1cb0f6)
    c.box(30, 25, 13, 19, 3, 0xe07b00); c.box(30, 25, 13, 16, 3, 0xff9600)
    c.line('M25 4V12', 0x7c89e8, 3); c.box(17, 10, 16, 34, 3.5, 0x5562e0); c.box(17, 10, 16, 31, 3.5, 0x7b88ff)
    c.line('M22 17V19M28 17V19M22 24V26M28 24V26M22 31V33M28 31V33', 0xffffff, 3)
    c.line('M11 27V29M11 34V35M37 32V34', 0xffffff, 3)
  },
  placeFood(c: Pen) {
    c.line('M30 20L40 4M35 21L45 7', 0xb45309, 3.5)
    c.shape('M4 22H44Q43 37 32 40V43Q32 44 30 44H18Q16 44 16 43V40Q5 37 4 22Z', 0xd33131); c.shape('M4 22H44Q43 34.5 32 37.500V40Q32 41 30 41H18Q16 41 16 40V37.500Q5 34.5 4 22Z', 0xff4b4b)
    c.line('M9 21Q13 15 17 20Q21 14 25 20Q29 15 33 20', 0xffc800, 4.5); c.line('M5 23H43', 0xffffff, 3.5)
  },
  placeCulture(c: Pen) {
    // A vase.
    c.shape('M17 6H31V14Q41 19 40 29Q39 38 32 44H16Q9 38 8 29Q7 19 17 14Z', 0xc3d3dd); c.shape('M17 6H31V14Q41 19 40 28Q39 36 32 41.500H16Q9 36 8 28Q7 19 17 14Z', 0xf4f9fd)
    c.box(14.5, 3.5, 19, 6, 3, 0x1899d6); c.line('M10 21.500Q24 26 38 21.500M12 35.500Q24 39 36 35.5', 0x1cb0f6, 3)
    c.dot(24, 30, 3.6, 0x1899d6); c.dot(16.5, 29, 1.9, 0x1cb0f6); c.dot(31.5, 29, 1.9, 0x1cb0f6)
  },
  placeAnimal(c: Pen) {
    for (const [hex, y] of [[0xe07b00, 2.5], [0xff9600, 0]]) {
      c.oval(8.5, 21 + y, 5, 6.2, hex); c.oval(18, 11 + y, 5.2, 6.8, hex); c.oval(30, 11 + y, 5.2, 6.8, hex); c.oval(39.5, 21 + y, 5, 6.2, hex)
      c.shape(`M24 ${21 + y}Q31 ${21 + y} 35 ${30 + y}Q39 ${39 + y} 32 ${41 + y}Q28 ${42 + y} 24 ${39.5 + y}Q20 ${42 + y} 16 ${41 + y}Q9 ${39 + y} 13 ${30 + y}Q17 ${21 + y} 24 ${21 + y}Z`, hex)
    }
  },
  trophy(c: Pen) {
    c.line('M12 11H5Q5 23 14 24M36 11H43Q43 23 34 24', 0xe6a800, 4.5)
    c.box(13, 38, 22, 8, 3, 0x8a4b2a); c.box(20, 28, 8, 12, 2, 0xe6a800)
    c.shape('M11 8Q11 5 14 5H34Q37 5 37 8V19Q37 33 24 33Q11 33 11 19Z', 0xe6a800)
    c.shape('M11 6Q11 3 14 3H34Q37 3 37 6V17Q37 30 24 30Q11 30 11 17Z', 0xffc800)
    softStar(c, 24, 15.5, 6.3, 0xffffff)
  },
  ai(c: Pen) {
    c.fill(sparkle(20, 29, 17), 0xa568cc); c.fill(sparkle(20, 27, 17), 0xce82ff)
    c.fill(sparkle(17, 23, 5), 0xf0d4ff)
    c.fill(sparkle(37, 11, 9), 0xffc800)
    c.dot(39, 36, 3.5, 0xff86d0)
  },
  aiErase(c: Pen) {
    c.fill(sparkle(18, 20, 17), 0xa568cc); c.fill(sparkle(18, 18, 17), 0xce82ff)
    c.fill(sparkle(15, 14, 5), 0xf0d4ff)
    eraser(c); c.dot(7, 40, 2.6, 0xce82ff); c.dot(15, 44, 2, 0xf0d4ff)
  },
  aiGlyph(c: Pen) {
    c.fill(sparkle(20, 27, 17), '#fff')
    const s = c.faded(0.8); s.fill(sparkle(37, 11, 9), '#fff'); s.dot(39, 36, 3.5, 0xffffff)
  },
  me(c: Pen) {
    c.shape('M5 48Q5 33 24 33Q43 33 43 48Z', 0x1899d6); c.shape('M5 46Q5 31 24 31Q43 31 43 46Z', 0x1cb0f6)
    c.shape('M18 31.5L24 38.5L30 31.5Z', 0xffffff)
    c.dot(11, 20, 3.2, 0xf3b98a); c.dot(37, 20, 3.2, 0xf3b98a)
    c.dot(24, 20.5, 13, 0xf3b98a); c.dot(24, 19, 13, 0xffd9b3)
    c.shape('M10.5 19Q9.5 5.5 24 5.5Q38.5 5.5 37.5 19Q35.5 12 28.5 11.5Q25 15.5 17 15Q13 15 10.5 19Z', 0x26323a)
    c.shape('M10.5 17Q9.5 4 24 4Q38.5 4 37.5 17Q35.5 10.5 28.5 10Q25 14 17 13.5Q13 13.5 10.5 17Z', 0x37464f)
    c.line('M16.5 8.5Q19.5 6.8 23.5 6.8', 0x5b6b75, 2.4)
    c.dot(19, 21, 2.2, 0x37464f); c.dot(29, 21, 2.2, 0x37464f)
    c.dot(19.7, 20.2, 0.75, 0xffffff); c.dot(29.7, 20.2, 0.75, 0xffffff)
    c.oval(15, 25.5, 2.8, 1.7, 0xffa8a8); c.oval(33, 25.5, 2.8, 1.7, 0xffa8a8)
    c.line('M21.5 26Q24 28.6 26.5 26', 0x37464f, 1.8)
  },
  translate(c: Pen) { translate(c) },
  translateOff(c: Pen) { translate(c); strike(c) },
  brush(c: Pen) {
    c.line('M10 42H40', 0xff9600, 4.5)
    c.line('M42 6L25 24', 0x8a4b2a, 7); c.line('M41.5 4.5L24.5 22.5', 0xdc8a5a, 6)
    c.line('M26.5 21.5L22.5 25.5', 0xffc800, 8)
    c.shape('M19 24Q25 28 24 31Q20 38 8 40Q12 31 19 24Z', 0x4b4b4b); c.shape('M19 24Q23 26.5 22.5 29Q18 35 8 40Q13 31 19 24Z', 0x777777)
  },
  warning(c: Pen) {
    c.shape('M20 8Q24 2 28 8L45 37Q48 44 41 44H7Q0 44 3 37Z', 0xe6a800); c.shape('M20 6Q24 0 28 6L45 34Q48 41 41 41H7Q0 41 3 34Z', 0xffc800)
    c.line('M24 15V26', 0x7a4a00, 5.5); c.dot(24, 34, 3.2, 0x7a4a00)
  },
  trace(c: Pen) {
    c.out.push(<rect key={c.out.length} x={4} y={4} width={32} height={32} rx={6} fill="none" stroke="#5fb8f5" strokeWidth={2.5} strokeDasharray="4 3" />)
    c.line('M10 20H30M20 10V31', 0xa9dcf7, 4.5)
    c.line('M43 43L28 28', 0xe6a800, 9); c.line('M42.5 41.5L27.5 26.5', 0xffc800, 7); c.line('M44 44L41 41', 0xff86d0, 9)
    c.shape('M24 31.5L31.5 24L19 19Z', 0xffe2b8); c.dot(19.8, 19.8, 1.8, 0x4b4b4b)
  },
  // The marks on the cards of the AI's answers, each in its card's colour.
  noteKey(c: Pen) {
    c.line('M24 24L40 40M34 34L39 29', 0x58a700, 6); c.line('M24 23L40 38.5M34 32.5L39 27.5', 0x58cc02, 5.5)
    c.dot(16, 17.5, 12.5, 0x58a700); c.dot(16, 15.5, 12.5, 0x58cc02); c.dot(14.5, 14, 4.8, 0xffffff)
    c.line('M8 20Q10 24 14 24.5', 0xa5ed6e, 2.6)
  },
  noteQuiz(c: Pen) {
    c.shape('M11 8H37Q45 8 45 16V31Q45 39 37 39H26L15 47V39H11Q3 39 3 31V16Q3 8 11 8Z', 0x1899d6)
    c.shape('M11 4H37Q45 4 45 12V28Q45 36 37 36H26L15 44V36H11Q3 36 3 28V12Q3 4 11 4Z', 0x1cb0f6)
    c.line('M18.5 14Q19 9.5 24 9.5Q29.5 9.5 29.5 14.5Q29.5 17.5 26.5 19Q24 20.5 24 23', 0xffffff, 4.6); c.dot(24, 30, 2.8, 0xffffff)
  },
  noteAlert(c: Pen) {
    c.shape('M20 8Q24 2 28 8L45 37Q48 44 41 44H7Q0 44 3 37Z', 0xd33131); c.shape('M20 6Q24 0 28 6L45 34Q48 41 41 41H7Q0 41 3 34Z', 0xff4b4b)
    c.line('M24 15V26', 0xffffff, 5.5); c.dot(24, 34, 3.2, 0xffffff)
  },
  noteTip(c: Pen) {
    c.box(16, 34, 16, 12, 4, 0x7d8c96); c.box(16, 32, 16, 11, 4, 0xa9b6be); c.line('M17 38H31', 0x7d8c96, 2.4)
    c.shape('M24 4Q40 4 40 20Q40 27 33 32V37H15V32Q8 27 8 20Q8 4 24 4Z', 0xe07b00)
    c.shape('M24 2Q40 2 40 18Q40 25 33 30V34H15V30Q8 25 8 18Q8 2 24 2Z', 0xff9600)
    c.line('M19 22L24 26L29 22M24 26V33', 0xffe89a, 3); c.line('M14 17Q14.5 9.5 22 8', 0xffd08a, 3.4)
  },
  noteBrain(c: Pen) {
    c.oval(24, 27, 20, 17, 0xe07b00)
    for (const [x, y, r] of [[14, 18, 9], [25, 13, 9], [35, 19, 9], [12, 28, 9], [24, 25, 11], [36, 29, 8], [22, 34, 8]]) c.dot(x, y, r, 0xffb84d)
    c.line('M24 8V38M14 17Q20 18 18 24M12 30Q17 28 20 32M34 17Q29 19 31 24M36 31Q31 29 29 33', 0xe07b00, 2.6)
  },
  noteLantern(c: Pen) {
    c.line('M24 2V8', 0xe6a800, 3); c.line('M24 38V46M19.5 39V43M28.5 39V43', 0xffc800, 2.8)
    c.shape('M15 10H33Q46 13 46 24Q46 35 33 38H15Q2 35 2 24Q2 13 15 10Z', 0x1899d6)
    c.shape('M15 9H33Q46 12 46 22Q46 32 33 35H15Q2 32 2 22Q2 12 15 9Z', 0x1cb0f6)
    c.line('M17 11Q8 22 17 33M31 11Q40 22 31 33M24 11V33', 0x84d8ff, 2.8)
    c.box(14, 6, 20, 6, 2.5, 0xffc800); c.box(14, 32, 20, 6, 2.5, 0xffc800)
  },
  noteMask(c: Pen) {
    c.shape('M5 9Q24 15 43 9V24Q43 40 24 46Q5 40 5 24Z', 0x1899d6); c.shape('M5 6Q24 12 43 6V21Q43 37 24 43Q5 37 5 21Z', 0x1cb0f6)
    c.line('M12 20Q16 15.5 20 20M28 20Q32 15.5 36 20', 0xffffff, 3.4); c.shape('M13 26Q24 30 35 26Q33 37 24 37Q15 37 13 26Z', 0xffffff)
    c.dot(10.5, 26, 2.4, 0x84d8ff); c.dot(37.5, 26, 2.4, 0x84d8ff)
  },
  noteSparkle(c: Pen) {
    c.fill(sparkle(21, 28, 19), 0x1899d6); c.fill(sparkle(21, 26, 19), 0x1cb0f6)
    c.fill(sparkle(18, 22, 6), 0xb9e8ff); c.fill(sparkle(39, 10, 8), 0x84d8ff)
  },
  noteRight(c: Pen) {
    c.dot(24, 26, 19, 0x58a700); c.dot(24, 23.5, 19, 0x58cc02); c.line('M15.5 24.5L21.5 30.5L33 17.5', 0xffffff, 6)
  },
  noteWrong(c: Pen) {
    c.dot(24, 26, 19, 0xd33131); c.dot(24, 23.5, 19, 0xff4b4b); c.line('M17 16.5L31 30.5M31 16.5L17 30.5', 0xffffff, 6)
  },
} satisfies Record<string, (c: Pen) => void>

function speaker(c: Pen, edge: number, face: number, cone: number) {
  c.shape('M4 19Q4 16 7 16H14L26 7V41L14 34H7Q4 34 4 31Z', edge)
  c.shape('M4 19Q4 16 7 16H14L26 7V37L14 30H7Q4 30 4 27Z', face)
  c.shape('M14 16L26 7V37L14 30Z', cone)
  c.line('M32 17Q37 23 32 30', 0xffc800, 4.5); c.line('M38 11Q48 23 38 36', 0xff9600, 4.5)
}
function updown(c: Pen, a: Pen) {
  c.line('M8 30V40H40V30', 0x7d8c96, 6)
  a.line('M24 32V14', 0x58cc02, 7); a.shape('M11 18Q9 16 11 14L22 3Q24 1 26 3L37 14Q39 16 37 18Q36 19 34 19H14Q12 19 11 18Z', 0x58cc02)
}
function eye(c: Pen) {
  c.shape('M2 26Q12 10 24 10Q36 10 46 26Q36 42 24 42Q12 42 2 26Z', 0x7d8c96); c.shape('M2 24Q12 8 24 8Q36 8 46 24Q36 40 24 40Q12 40 2 24Z', 0xa9b6be)
  c.shape('M8 24Q15 13 24 13Q33 13 40 24Q33 35 24 35Q15 35 8 24Z', 0xffffff); c.dot(24, 24, 8.5, 0x1cb0f6); c.dot(24, 24, 4.5, 0x3a2418); c.dot(27, 21, 2.2, 0xffffff)
}
function wordCard(c: Pen, learned: boolean) {
  c.box(7, 4, 34, 41, 7, learned ? 0x58a700 : 0x1899d6); c.box(7, 4, 34, 37, 7, learned ? 0x58cc02 : 0x84d8ff)
  if (learned) c.line('M15.5 23L21.5 29L32.5 16.5', 0xffffff, 5.5)
  else c.line('M24 13A9.5 9.5 0 1 1 23.9 13', 0xffffff, 4, '3.2 6.75')
}
function strike(c: Pen) { c.line('M8 42L40 6', 0xffffff, 10); c.line('M8 42L40 6', 0xff4b4b, 5.5) }
function translate(c: Pen) {
  c.box(3, 5, 28, 29, 7, 0x1899d6); c.box(3, 5, 28, 27, 7, 0x1cb0f6)
  c.line('M10 13H24M17 9.5V13M11.5 13Q13 23 24 26M22.5 13Q21 23 10 26', 0xffffff, 3)
  c.box(21, 19, 24, 26, 7, 0x58a700); c.box(21, 19, 24, 24, 7, 0x58cc02)
  c.line('M27.5 37.5L33 24.5L38.5 37.5M29.5 33H36.5', 0xffffff, 3.2)
}

export type IconName = keyof typeof ICONS
const drawn = new Map<IconName, ReactElement[]>()

/** One of the iOS app's icons. Decorative: give the control around it its label. */
export function AppIcon({ name, className = 'size-7' }: { name: IconName; className?: string }) {
  let els = drawn.get(name)
  if (!els) { els = []; ICONS[name](new Pen(els)); drawn.set(name, els) }
  return <svg viewBox="0 0 48 48" aria-hidden="true" className={`shrink-0 overflow-visible ${className}`}>{els}</svg>
}

/** An icon and its struck-out twin: the stroke fades in and out over it. */
export function OnOffIcon({ icons, on, className }: { icons: [IconName, IconName]; on: boolean; className?: string }) {
  return <span className="grid *:[grid-area:1/1]"><AppIcon name={icons[0]} className={className} /><AppIcon name={icons[1]} className={`${className} transition-opacity duration-300 ${on ? 'opacity-0' : ''}`} /></span>
}
