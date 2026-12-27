import { G, rect, rrect } from '@/lib/gfx'
import type { EventName } from '@/store/settings'
import * as Flat from './flat'
import type { Art } from './flat'
import { sparkle } from './festivals'
import { box, cells, han, P } from './pixels'

/*
 * What an event puts on the main green button (iOS PillDressing.swift): snow and lights at Christmas, waves and a crab in
 * summer… Drawn in the button's own w × h box, reaching up to 26 above it, 8 at the sides and 12 below; the middle stays clear.
 */

type Pill = (g: G, w: number, h: number, step: number) => void

const gold = 0xffc83d, red = 0xe0483e, wine = 0xb93029, ink = 0x3a2418, orange = 0xf39234, bark = 0x7a4426
const leafy = 0x5aa84e, forest = 0x3d8443, snow = 0xf4f9fd

const art = (g: G, rows: string[], x: number, y: number, flat?: Art) => cells(g, rows, x, y, 2, flat)
const scaled = (a: Art, sx: number, sy: number): Art => (c) => a(c.copy().scale(sx, sy))

// The flat pictures made for the button, where a cell is 2 points (iOS FlatArt "On the green button").
const bloom: Art = (c) => Flat.blossom(c, 25, 25, 27, 0xff9dbb, gold)
const bud: Art = (c) => Flat.blossom(c, 15, 15, 17, 0xffc4d6, gold)
const butterfly = (open: boolean): Art => (c) => {
  const w = c.about(25, 20, 0, open ? 1 : 0.5)
  w.oval(11, 12, 14, 12, gold); w.oval(39, 12, 14, 12, gold); w.oval(14, 31, 10, 9, orange); w.oval(36, 31, 10, 9, orange); w.dot(10, 11, 4.5, 0xfff2de); w.dot(40, 11, 4.5, 0xfff2de)
  c.box(22, 6, 6, 32, 3, ink)
}
const crabArt: Art = (c) => {
  c.line('M26 26Q10 24 10 10M84 26Q100 24 100 10M30 40L20 50M42 43L38 52M80 40L90 50M68 43L72 52', red, 6)
  c.shape('M10 14Q-6 6 6 -6L10 4L18 -5Q26 8 10 14ZM100 14Q116 6 104 -6L100 4L92 -5Q84 8 100 14Z', red)
  c.line('M44 18V8M66 18V8', red, 4); c.oval(55, 30, 32, 17, red); c.dot(44, 6, 6, 0xffffff); c.dot(66, 6, 6, 0xffffff); c.dot(45, 6, 3, ink); c.dot(65, 6, 3, ink); c.line('M47 33Q55 39 63 33', wine, 3.5)
}
const mushroom: Art = (c) => {
  c.shape('M24 28H46Q46 48 50 60H20Q24 48 24 28Z', 0xfbf0d2); c.shape('M0 32Q2 0 35 0Q68 0 70 32Q35 42 0 32Z', red); c.dot(20, 18, 6, 0xffffff); c.dot(42, 12, 5, 0xffffff); c.dot(55, 25, 5, 0xffffff)
}
const robin: Art = (c) => {
  c.shape('M56 40L82 34L78 48L56 56Z', bark); c.line('M34 60V72M46 60V72', orange, 4)
  c.oval(38, 36, 28, 27, 0x9a6a44); c.shape('M14 24Q8 58 34 62Q50 54 44 34Q34 16 14 24Z', red); c.shape('M8 22L-4 28L10 32Z', gold); c.dot(24, 20, 4, ink); c.oval(54, 40, 11, 15, bark)
}
const bamboo: Art = (c) => {
  c.shape('M118 2Q70 4 40 40Q88 40 118 2Z', leafy); c.shape('M118 2Q62 22 40 40Q88 40 118 2Z', forest); c.shape('M4 52Q50 30 110 62Q56 84 4 52Z', 0x7dc46c); c.shape('M4 52Q60 54 110 62Q56 84 4 52Z', leafy)
}
const bunny = (fold: boolean): Art => (c) => {
  for (const [x, turn] of [[24, -8], [56, fold ? 50 : 8]]) { const e = c.about(x, 30, turn); e.oval(x, 10, 9, 22, snow); e.oval(x, 11, 4, 15, 0xffa9bb) }
  Flat.ball(c, 40, 46, 27); c.dot(29, 44, 4, ink); c.dot(51, 44, 4, ink); c.oval(40, 51, 4, 3, 0xff8fa5); c.dot(20, 53, 5, 0xffc4cf); c.dot(60, 53, 5, 0xffc4cf)
}
const twinkle = (big: boolean): Art => (c) => c.fill(big ? sparkle(-4, -4, 38, 38) : sparkle(5, 5, 20, 20), gold)
const dumpling = scaled(Flat.zongzi, 0.9, 1.1)

/** How far the round corner is from the straight edge at `x`, and that to the pixel grid. */
const bend = (x: number, w: number) => { const e = 16 - Math.min(16, Math.max(0, x), Math.max(0, w - x)); return 16 - Math.sqrt(256 - e * e) }
const corner = (x: number, w: number) => Math.round(bend(x + (x < w / 2 ? 1 : -1), w) / 2) * 2
const cols = (w: number, from = 1, less = 1) => { const a: number[] = []; for (let i = from; i < Math.max(from, Math.floor(w / 2) - less); i++) a.push(i); return a }

/** Lies along the top and runs down a little, following the corners. `color` gets the column, and the cells left below. */
function cap(g: G, w: number, above: number, drips: number[], color: (i: number, last: number) => number) {
  for (const i of cols(w)) {
    const x = i * 2, top = corner(x, w) - above * 2, n = above + drips[i % drips.length]
    for (let j = 0; j < n; j++) box(g, x, top + j * 2, 2.3, 2.3, color(i, n - 1 - j))
  }
}

/** Flat: what lies along the top of the button and runs down a little; `drips` are how far, every 9 points. */
function icing(g: G, w: number, above: number, drips: number[], n: number, under: number) {
  const depth = (x: number) => {
    const k = x / 9, i = Math.floor(k), p = k - i, q = p * p * (3 - 2 * p)
    return drips[i % drips.length] * (1 - q) + drips[(i + 1) % drips.length] * q
  }
  // Cut to the button's own outline, a little taller, so it wraps the corners with no green outside it.
  const c = g.copy().clip(rrect(0, -above, w, 80, 16))
  const lay = (more: number, col: number) => {
    const p = new Path2D()
    p.moveTo(0, -above)
    for (let x = 0; x < w; x += 1.5) p.lineTo(x, bend(x, w) * 0.8 + depth(x) + more)
    p.lineTo(w, bend(w, w) * 0.8 + depth(w) + more); p.lineTo(w, -above); p.closePath()
    c.fill(p, col)
  }
  lay(1.8, under); lay(0, n)
}

function snowCap(g: G, w: number) {
  if (P.flat) return icing(g, w, 4, [4, 6, 5, 3, 8, 6, 3, 4, 7, 4, 3], 0xf4f9fd, 0xb7d0ee)
  cap(g, w, 2, [2, 3, 3, 2, 1, 1, 2, 4, 4, 3, 1, 1, 2], (_, last) => last === 0 ? 0xb7d0ee : 0xf4f9fd)
}

function waves(g: G, w: number, h: number, step: number) {
  if (P.flat) {
    // Within the button's own face.
    const c = g.copy().clip(rrect(0, 0, w, h, 16))
    for (const [up, n] of [[0, 0xcdeafc], [2.5, 0x2f8fe0]]) Flat.strip(c, w, h, n, (x) => h - 8 + up - Math.sin(x * 0.39 + step * 1.57) * 2.5)
    return
  }
  for (const i of cols(w)) {
    const x = i * 2, foot = h - corner(x, w), top = Math.min(foot - 2, h - [3, 4, 5, 5, 4, 3, 2, 2][(i + step * 2) % 8] * 2)
    box(g, x, top, 2.3, foot - top, 0x2f8fe0)
    box(g, x, top, 2.3, 2.3, 0xcdeafc)
  }
}

/** The part of a disc that shows above the button. */
function disc(g: G, x: number, y: number, r: number, n: number) {
  if (P.flat) return g.copy().clip(rect(x - r, y - r, r * 2, r + 1)).dot(x, y, r, n)
  for (let j = -Math.floor(r / 2); j < 0; j++) {
    const half = Math.round(Math.sqrt(r * r - j * j * 4) / 2) * 2
    box(g, x - half, y + j * 2, half * 2, 2.3, n)
  }
}

const BLOSSOM = ['.i.i.', 'iiiii', '.iyi.', 'iiiii', '.i.i.']
const BUD = ['.i.', 'iyi', '.i.']
const CRAB = ['rr.......rr', 'r..e...e..r', '.rrrrrrrrr.', '..rrrrrrr..', '.r.r...r.r.']
const MAPLE = ['...o...', 'o.ooo.o', 'ooooooo', '.ooooo.', 'ooooooo', '..ooo..', '...O...']
const LANTERN = ['...YY...', '..yyyy..', '.rrrrrr.', 'rroRRorr', 'rroRRorr', 'rroRRorr', '.rrrrrr.', '..yyyy..', '...yy...', '...yy...', '...y....']
const ZONGZI = ['....c....', '...ccc...', '..ccccc..', '..cecec..', '.gcccccg.', '.ggcccgg.', 'rrrrrrrrr', 'gggGgGggg', '.ggggggg.']

export const PILLS: Partial<Record<EventName, Pill>> = {
  spring(g, w, h, step) {
    const odd = step % 2
    // A branch in bloom along the top, and a butterfly.
    if (P.flat) g.stroke(`M5 9Q10 -1 ${w * 0.25} 0Q${w * 0.4} 3 ${w * 0.55} -2`, 0x9a5a2a, 3, { cap: 'round' })
    else for (let i = 4; i < Math.floor((w * 0.55) / 2); i++) box(g, i * 2, i < 9 ? 6 - (i - 4) : [0, 0, -2, -2][Math.floor(i / 5) % 4], 2.3, 3, 0x9a5a2a)
    for (let x = 2, i = 0; x < w * 0.55; x += 13, i++) {
      art(g, i % 2 === 0 ? BLOSSOM : BUD, x, i % 2 === 0 ? -6 : -8, i % 2 === 0 ? bloom : bud)
      if (i % 2 === 1 && x + 12 < w * 0.55) box(g, x + 8, 2, 4, 2, 0x4f9a4a)
    }
    art(g, BLOSSOM, w - 14, h - 11, bloom)
    art(g, odd === 0 ? ['yy.yy', 'yykyy', '.yky.', 'yy.yy'] : ['.yky.', '.yky.', '..k..', '.yky.'], w - 26, -15 + odd * 2, butterfly(odd === 0))
  },

  summer(g, w, h, step) {
    const odd = step % 2
    // The sun coming up behind it, the sea along the bottom, a crab walking on top.
    disc(g, w - 24, 0, 13, 0xffc83d)
    for (let i = 0; i <= 4; i++) {
      const a = (i * Math.PI) / 4, r = 17 + ((i + odd) % 2) * 3
      box(g, w - 25 + Math.cos(a) * r, -Math.sin(a) * r - 3, 3, 3, 0xffc83d)
    }
    waves(g, w, h, step)
    art(g, CRAB, 12 + odd * 4, -10, crabArt)
  },

  autumn(g, w, h, step) {
    const odd = step % 2, leaves = [0xf08a24, 0xd8433a, 0xffc83d, 0xc9651a, 0xf3ae45]
    // Fallen leaves lying on it, a mushroom among them.
    if (P.flat) {
      for (let x = 10, i = 0; x < w - 6; x += 9, i++) {
        Flat.fallen(g.copy().translate(x, corner(x, w) + ((i * 5) % 4) - 1).rotate(((((i * 67) % 120) - 60) * Math.PI) / 180).scale(0.75), leaves[(i * 3) % 5])
      }
    } else cap(g, w, 2, [1, 2, 0, 1, 3, 1, 0, 2, 1, 0, 0, 2, 3], (i, j) => [0xf08a24, 0xd8433a, 0xffc83d, 0xc9651a, 0xf08a24][(Math.floor((i * 7) / 3) + j * 2) % 5])
    art(g, ['.rrrrr.', 'rrwrrwr', 'rrrrrrr', '..ccc..', '..ccc..', '..ccc..'], w - 32, -14, mushroom)
    art(g, MAPLE, 8, -14, Flat.maple(0xf08a24))
    art(g, MAPLE.map((r) => r.replaceAll('o', 'r')), 1 + odd * 2, h - 13, Flat.maple(0xd8433a))
    art(g, MAPLE.map((r) => r.replaceAll('o', 'y')), w - 15, h - 11, Flat.maple(0xffc83d))
  },

  winter(g, w, h, step) {
    // Snow above, icicles below, a robin on it.
    snowCap(g, w)
    for (const i of cols(w, 8, 8)) {
      const long = [4, 2, 1, 0, 0, 2, 5, 3, 1, 0, 1, 3, 1][i % 13]
      if (P.flat) {
        // One icicle for each time the row comes round, long or short.
        if (long >= 4 || i % 13 === 1 || i % 13 === 11) { const x = i * 2, tall = long * 2.4 + 3; g.shape(`M${x - 3} ${h - 3}H${x + 3}L${x} ${h - 2 + tall}Z`, i % 2 === 0 ? 0xd9eefb : 0xa9d8f5) }
      } else if (long > 0) box(g, i * 2, h - 2, 2.3, long * 2 + 2, i % 3 === 0 ? 0xeaf4fb : 0xa9d8f5)
    }
    art(g, ['..rrr...', '.rrerr..', 'orrrrr..', '.rwwrrr.', '.rwwrrrr', '..rrrr.r', '..o.o...'], w - 32, -18 + (step % 4 === 0 ? -2 : 0), robin)
  },

  lunarNewYear(g, w, _h, step) {
    const odd = step % 2
    // A lantern at each end, hung from the top edge, and luck in the middle.
    for (const [x, swing] of [[4, odd], [w - 20, 1 - odd]]) {
      if (P.flat) {
        // Hung by its cord, clear of the words, and swinging as one.
        const middle = x < w / 2 ? 15 : w - 15, l = g.about(middle, 0, swing * 10 - 5)
        l.line(`M${middle} 0V8`, 0xffc83d, 1.2)
        Flat.lantern(l.copy().translate(middle - 6, 7).scale(0.15, 0.17))
      } else {
        art(g, LANTERN.slice(0, 8), x, 3)
        art(g, LANTERN.slice(-3), x + swing * 2 - 1, 19)
      }
    }
    const luck = g.copy().translate(w / 2, -6), tile = luck.copy().rotate(Math.PI / 4)
    for (const [r, n] of [[8.5, 0xffc83d], [7, 0xd8433a]]) tile.fill(rrect(-r, -r, r * 2, r * 2, P.flat ? r - 6 : 0), n)
    han(luck, '福', 0, 0, 11, 0xffc83d)
  },

  dragonBoat(g, w, h, step) {
    const odd = step % 2
    // The river along the bottom, two zongzi hopping in turn, bamboo leaves.
    waves(g, w, h, step)
    art(g, ZONGZI, 10, -18 - odd * 2, dumpling)
    art(g, ZONGZI, 32, -18 - (1 - odd) * 2, dumpling)
    art(g, ['..........gg', '.......gggg.', '....gggGgg..', '..ggGGggg...', '.gGgggg.....', 'GGgggggggg..', '..gggGGGgggg', '....gggggg..'], w - 27, -11, bamboo)
  },

  midAutumn(g, w, h, step) {
    // The rabbit before the full moon, on clouds, with stars.
    disc(g, w - 26, 0, 17, 0xffd86b)
    box(g, w - 40, -6, 4, 4, 0xf0a030); box(g, w - 16, -10, 4, 2, 0xf0a030)
    art(g, [step % 4 === 0 ? '.ww.....' : '.ww..ww.', '.wi..iw.', '.wi..iw.', '.wwwwww.', 'wwwwwwww', 'wewwwwew', 'wwwiiwww'], w - 34, -14, bunny(step % 4 === 0))
    for (const x of [-4, w - 20]) art(g, ['....www.....', '.wwwwwwww...', 'wwwwwwwwwwww', '.ssssssssss.'], x, h - 7, scaled(Flat.cloud, 0.86, 0.8))
    ;[[8, 8], [22, -8], [44, -13]].forEach(([x, y], i) => {
      const big = (i + step) % 2 === 0
      art(g, big ? ['.y.', 'yyy', '.y.'] : ['...', '.y.', '...'], x, y, twinkle(big))
    })
  },

  halloween(g, w, h, step) {
    const odd = step % 2
    // Slime running down it, a bat over it, a lit pumpkin at its corner.
    if (P.flat) icing(g, w, 2, [3, 4, 12, 5, 3, 8, 3, 3, 14, 6, 3, 4], 0x7d56bf, 0x432a73)
    else cap(g, w, 1, [1, 2, 4, 5, 3, 1, 1, 2, 3, 2, 1, 1, 4, 3, 1], (_, last) => last === 0 ? 0x432a73 : 0x6a45a8)
    art(g, odd === 0 ? ['p...p.p...p', 'ppp.ppp.ppp', 'ppppypypppp', '.ppppppppp.', '...p.p.p...']
      : ['....p.p....', '....ppp....', '..ppypypp..', '.ppppppppp.', 'pp..ppp..pp'], 12, -20 + odd * 2, scaled(Flat.bats[odd], 1.55, 1.3))
    const pumpkin = ['....gg....', '.oooOOooo.', 'oooooooooo', 'ooyyooyyoo', 'oooooooooo', 'oyoyyyyoyo', 'ooyyyyyyoo', '.oooooooo.']
    art(g, odd === 0 ? pumpkin : pumpkin.map((r) => r.replaceAll('y', 'Y')), w - 16, h - 14, scaled(Flat.pumpkin, 0.75, 0.72))
  },

  christmas(g, w, h, step) {
    // Snow, a string of lights taking turns, and a Santa hat left on the corner.
    if (P.flat) {
      let d = `M8 ${h - 7}`
      for (let x = 12; x <= w - 8; x += 1.5) d += `L${x} ${h - 5.5 + Math.sin(x * 0.45) * 1.5}`
      g.stroke(d, 0x2f6b35, 1.6, { cap: 'round', join: 'round' })
    } else for (const i of cols(w, 3, 3)) box(g, i * 2, h - 8 + [0, 1, 2, 2, 1, 0, 0][i % 7], 2.3, 1.5, 0x2f6b35)
    for (let x = 11, i = 0; x < w - 10; x += 14, i++) {
      box(g, x, h - 6, 4, 6, ((i + step) % 2 === 0 ? [0xff5a4f, 0xffe066, 0x7cc4ff, 0xffffff] : [0xa82a24, 0xc98a10, 0x2f6fc0, 0x9ab0a0])[i % 4])
    }
    snowCap(g, w)
    art(g, ['....rrrr...', '..rrrrrrr..', '.rrrrrrrrr.', '.rrrrrrr.ss', 'rrrrrrrr.ss', 'sssssssss..', 'sssssssss..'], 5, -16, Flat.santa)
  },
}
