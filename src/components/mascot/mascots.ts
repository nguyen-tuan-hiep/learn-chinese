import { ellipse, G, pathLength, rect, rrect, star, type Pt } from '@/lib/gfx'
import { useSettings, type MascotName } from '@/store/settings'
import type { Mood, Pose } from './Baobao'

/*
 * The mascots of Settings › Appearance, drawn as the iOS app draws them (Shared/Mascots.swift, MascotMark.swift, Huhu.swift,
 * Miaomiao.swift, Fengfeng.swift, PixelMascot.swift), in the same 200-point box. Change both together.
 */

export const MASCOTS: { id: MascotName; name: string; han: string; note: string }[] = [
  { id: 'baobao', name: 'Baobao', han: '包包', note: 'The steamed bun' },
  { id: 'huhu', name: 'Huhu', han: '虎虎', note: 'The brave tiger' },
  { id: 'fengfeng', name: 'Fengfeng', han: '凤凤', note: 'The fire phoenix' },
  { id: 'miaomiao', name: 'Miaomiao', han: '喵喵', note: 'The lucky cat' },
  { id: 'pixel', name: 'Xiangxiang', han: '象象', note: 'The lucky elephant' },
  { id: 'gungun', name: 'Gungun', han: '滚滚', note: 'The roly-poly panda' },
  { id: 'longlong', name: 'Longlong', han: '龙龙', note: 'The little dragon' },
  { id: 'jiujiu', name: 'Jiujiu', han: '九九', note: 'The nine-tailed fox' },
]
/** The picked mascot's name, as the app calls itself. */
export const useMascotName = () => useSettings((s) => MASCOTS.find((m) => m.id === s.mascot)!.name)
/** How far down to move it beside a line of text, as a share of its size: its middle, not its box's, level with the text's (iOS Mascot.level). */
export const levelOf = (m: MascotName) => (m === 'fengfeng' ? 0.05 : m === 'jiujiu' ? 0.09 : 0) - 0.0375
/** Drawn flat (Baobao and the three of their own), not in pixels. */
export const isFlat = (m: MascotName) => m === 'baobao' || m === 'huhu' || m === 'fengfeng' || m === 'miaomiao'

const STREAK = 0xff9600, INK = 0x3a2418, DROP = 0x7cc4ff

/** How the mascot is at the moment (FlatLook.Moment): `sway` is where its loop is, `top` stretches what is on its head. */
export interface Moment { sway: number; top: number; warmth: number }
/** A colour as the flame lights it: toward itself multiplied by #ffd59a. */
const lit = (m: Moment, n: number) => {
  const k = Math.min(Math.max(m.warmth, 0), 1), part = (s: number, by: number) => Math.round(((n >> s) & 255) * (1 - k * (1 - by)))
  return `rgb(${part(16, 1)} ${part(8, 0.835)} ${part(0, 0.604)})`
}

export type Eyes = { k: 'open'; dx?: number; dy?: number } | { k: 'wink' | 'happy' | 'shut' | 'squint' | 'sad' | 'starry' } | { k: 'cool'; up: number }
export type Mouth = 'open' | 'smile' | 'o' | 'sad'

export function starFill(g: G, x: number, y: number, r: number, col: number) {
  const p = star(x, y, r)
  g.fill(p, col); g.stroke(p, col, r * 0.26, { join: 'round' })
}

/** Two wide lenses on a bridge, each with a white glint. */
export function sunglasses(g: G, y: number) {
  const c = g.copy().translate(0, y)
  c.stroke('M56 110H144', INK, 5)
  for (const x of [58, 104]) {
    const lens = rrect(x, 106, 38, 22, [4, 4, 11, 14])
    c.fill(lens, INK)
    c.copy().clip(lens).fill(`M${x + 10} 106L${x + 18} 106L${x + 8} 128L${x} 128Z`, 'rgb(255 255 255 / 0.85)')
  }
}

/** The eyes of a flat mascot whose `open` one draws an eye about the origin, as seen on the left (the right is mirrored). */
function eyes(g: G, e: Eyes, apart: number, y: number, ink: number, open: (c: G, left: boolean, dx: number, dy: number) => void) {
  const each = (art: (c: G, left: boolean) => void) => {
    for (const left of [true, false]) art(g.copy().translate(left ? 100 - apart : 100 + apart, y).scale(left ? 1 : -1, 1), left)
  }
  const arch = 'M-11 4Q0 -10 11 4'
  const see = (dx: number, dy: number, winking = false) => {
    each((c, left) => (winking && !left ? c.line(arch, ink, 5) : open(c, left, left ? dx : -dx, dy)))
    // The light is on the same side in both.
    for (const x of winking ? [100 - apart] : [100 - apart, 100 + apart]) { g.oval(x + 4 + dx * 0.4, y - 5 + dy * 0.4, 4, 4.4, 0xffffff); g.dot(x - 4 + dx * 0.4, y + 5 + dy * 0.4, 2, 0xffffff) }
  }
  switch (e.k) {
    case 'open': see(e.dx ?? 0, e.dy ?? 0); break
    case 'wink': see(0, 0, true); break
    case 'happy': each((c) => c.line(arch, ink, 5)); break
    case 'shut': each((c) => c.line('M-11 -1Q0 10 11 -1', ink, 5)); break
    case 'squint': each((c) => c.line('M-10 2H10', ink, 5)); g.shape('M156 66Q150 76 156 80Q162 76 156 66Z', DROP); break
    case 'sad':
      see(0, 6)
      each((c) => c.line('M-13 -17L9 -24', ink, 4))
      g.shape('M62 116Q57 124 62 128Q67 124 62 116Z', DROP); break
    case 'starry': for (const x of [100 - apart, 100 + apart]) starFill(g, x, y, 13, STREAK); break
    case 'cool': sunglasses(g, e.up - 14)
  }
}

export interface Own {
  body: (g: G, m: Moment, eyes: Eyes, mouth: Mouth) => void
  arm: (g: G, m: Moment, hand: Pt) => void
  hand: (left: boolean, up: number) => Pt
}

// MARK: Huhu, the tiger, after the cloth tigers made for children.

const huhu: Own = (() => {
  const fur = 0xffa826, shade = 0xe87f1c, cream = 0xfff1d6, red = 0xe23b3b, ink = 0x2b1a1c, toe = 0xd9a878
  const head = 'M100 50C124 50 150 54 156 78C160 94 160 108 154 120C148 134 126 138 100 138C74 138 52 134 46 120C40 108 40 94 44 78C50 54 76 50 100 50Z'
  const trunk = 'M66 124C58 146 64 166 78 168H122C136 166 142 146 134 124Z'
  const tail = 'M70 156C34 170 12 146 22 118C28 100 44 104 40 116'
  return {
    body(g, m, e, mouth) {
      const fill = (c: G, d: string, n: number) => c.fill(d, lit(m, n))
      const sway = Math.min(Math.max(m.sway, -1.5), 1.5), t = g.about(70, 156, 3 * sway)
      t.stroke(tail, lit(m, fur), 15, { cap: 'round' })
      t.stroke(tail, ink, 15, { dash: [8, 16], phase: -14 })
      t.line('M41 112L40 116', ink, 15)
      g.both((c) => { fill(c, 'M74 160H94V170C94 174 70 174 68 168Z', cream); c.line('M78 171V166M86 171V166', toe, 2) })
      g.shaded(trunk, lit(m, fur), lit(m, shade), (b) => {
        b.fill(ellipse(78, 128, 40, 48), lit(m, cream))
        b.both((c) => c.shape('M58 142Q72 140 76 146Q70 150 58 150ZM60 156Q72 154 75 160Q70 163 60 163Z', ink))
      })
      g.about(100, 72, 0, 1, Math.max(0.8, m.top)).both((c) => { c.fill(ellipse(32, 40, 36, 36), lit(m, fur)); c.dot(50, 58, 10.5, red); c.dot(50, 58, 4.5, 0xffd34d) })
      g.shaded(head, lit(m, fur), lit(m, shade), (h) => h.both((c) => c.shape('M40 92Q56 90 62 97Q56 102 40 101ZM40 110Q54 108 60 114Q54 119 40 118ZM66 46Q70 58 80 62Q76 50 78 44Z', ink)))
      g.line('M89 62H111M91 71H109M87 80H113M100 62V80', ink, 5)
      g.both((c) => { c.dot(76, 103, 17, cream); c.oval(86, 125, 17, 13, cream) })
      g.oval(100, 130, 14, 10, cream)
      eyes(g, e, 24, 103, ink, (c, _l, dx, dy) => { c.oval(0, 0, 13, 13.5, 0x2fae6b); c.oval(dx * 0.4, dy * 0.4, 9, 11, ink) })
      if (e.k !== 'sad') g.both((c) => c.shape('M62 84Q74 76 88 85Q86 90 80 87Q70 84 62 84Z', ink))
      if (mouth === 'open') {
        g.shape('M88 126Q100 130 112 126Q112 142 100 142Q88 142 88 126Z', 0xa02832); g.oval(100, 138, 6.5, 3.6, 0xff8f8a)
        g.shape('M90 126.5L97 128L93 134ZM110 126.5L103 128L107 134Z', 0xffffff)
      } else if (mouth === 'o') g.oval(100, 131, 5.5, 6, 0xa02832)
      g.line(mouth === 'sad' ? 'M100 118V124M88 131Q94 124 100 124Q106 124 112 131' : 'M100 118V124M100 124Q94 130 87 126M100 124Q106 130 113 126', ink, 3)
      g.shape('M91 112Q100 107 109 112Q108 119 100 121Q92 119 91 112Z', red)
      g.both((c) => { c.oval(56, 124, 7, 4.5, 0xff7d5c); c.dot(78, 123, 1.5, toe); c.dot(74, 128, 1.5, toe) })
    },
    arm(g, m, hand) {
      const a = g.limb({ x: hand.x < 100 ? 60 : 140, y: 136 }, hand)
      a.along.fill(rrect(-10.5, -10.5, a.long + 21, 21, 10.5), lit(m, hand.x < 100 ? fur : shade))
      a.along.line(`M${Math.round(a.long / 2)} -9V2`, ink, 4.5)
      a.hand.dot(0, 0, 12.5, cream); a.hand.line('M11 -4H6M11 4H6', toe, 2)
    },
    hand(left, up) {
      const a = 0.75 + up * 0.85, long = 26 + Math.min(up, 2) * 8
      return { x: left ? 60 - long * Math.sin(a) : 140 + long * Math.sin(a), y: 136 + long * Math.cos(a) }
    },
  }
})()

// MARK: Miaomiao, the lucky cat: a calico with one gold eye and one blue, and a bell on a red collar.

const miaomiao: Own = (() => {
  const white = 0xfffaf2, shade = 0xddd2d6, orange = 0xf59a3c, black = 0x443c48, pink = 0xff9fae, ink = 0x2b1a1c, toe = 0xc9bcc2
  const head = 'M100 58C116 58 130 60 138 68C152 80 158 96 154 108C150 124 128 132 100 132C72 132 50 124 46 108C42 96 48 80 62 68C70 60 84 58 100 58Z'
  const trunk = 'M78 118C64 134 56 152 62 164C66 171 134 171 138 164C144 152 136 134 122 118Z'
  const tail = 'M66 160C30 172 10 148 20 122C26 104 14 94 20 82'
  return {
    body(g, m, e, mouth) {
      const fill = (c: G, d: string, n: number) => c.fill(d, lit(m, n))
      const sway = Math.min(Math.max(m.sway, -1.5), 1.5), t = g.about(66, 160, 3 * sway), L = pathLength(tail)
      t.stroke(tail, lit(m, white), 14, { cap: 'round' })
      // Its last fifth, the tip, in black.
      t.stroke(tail, lit(m, black), 14, { cap: 'round', dash: [0.2 * L, 2 * L], phase: -0.8 * L })
      g.shaded(trunk, lit(m, white), lit(m, shade), (c) => fill(c, 'M124 118C120 136 128 150 146 152V110Z', orange))
      g.both((c) => { c.fill(ellipse(71, 158.5, 26, 15), lit(m, white)); c.line('M80 171V167M87 171V167', toe, 2) })
      const ears = g.about(100, 80, 0, 1, Math.max(0.8, m.top))
      for (const [c, n] of [[ears, orange], [ears.about(100, 0, 0, -1), black]] as [G, number][]) {
        fill(c, 'M50 88C44 66 44 44 50 34C52 31 55 31 58 33C70 42 82 54 88 64Z', n); c.shape('M56 76C52 62 52 52 55 45C64 52 71 58 76 65Z', pink)
      }
      g.shaded(head, lit(m, white), lit(m, shade), (h) => {
        fill(h, 'M40 50H94C96 70 88 84 72 88C58 91 50 98 44 108L30 100Z', orange)
        fill(h, 'M160 50H112C110 66 120 78 134 80C146 82 152 90 158 104L170 90Z', black)
      })
      eyes(g, e, 23, 102, ink, (c, left, dx, dy) => {
        c.oval(0, 0, 13, 14, ink); c.oval(0, 1, 10.5, 11.5, left ? 0xffc53a : 0x52b8f0); c.oval(0, 6, 7, 5, left ? 0xe8901c : 0x2a7fd0); c.oval(dx * 0.4, dy * 0.4, 4.4, 9.5, ink)
        c.line('M-13 -5Q-11 -13 0 -14.5M-13 -5L-19 -7', ink, 3.5)
      })
      if (mouth === 'open') { g.shape('M93 121Q100 125 107 121Q107 131 100 131Q93 131 93 121Z', 0xa83a48); g.oval(100, 128, 4, 2.6, 0xff9a98) }
      else if (mouth === 'o') g.oval(100, 125, 4.5, 5, 0xa83a48)
      g.line(mouth === 'sad' ? 'M100 117V119M90 126Q95 119 100 119Q105 119 110 126' : 'M100 117V119Q98 124 92 123Q87 122 86 118M100 119Q102 124 108 123Q113 122 114 118', ink, 3)
      g.shape('M94 111Q100 109 106 111Q105 116 100 117.5Q95 116 94 111Z', 0xf0708a)
      g.both((c) => { c.oval(62, 115, 8.5, 5, 0xffb0b4); c.line('M54 107L36 103M54 113L35 114', 0xb7a6ac, 2.2) })
      g.line('M74 133Q100 143 126 133', 0xd8343c, 8)
      g.dot(100, 143, 8.5, 0xd98a00); g.dot(100, 142, 8.5, 0xffc83d); g.line('M94 142H106', 0x8a5a12, 2); g.dot(100, 146, 1.8, 0x8a5a12)
    },
    arm(g, m, hand) {
      const a = g.limb({ x: hand.x < 100 ? 68 : 132, y: 134 }, hand)
      for (const [r, n] of [[9.5, shade], [8, hand.x < 100 ? white : 0xf3ebea]]) a.along.fill(rrect(-r, -r, a.long + r * 2, r * 2, r), lit(m, n))
      a.hand.fill(ellipse(-11.5, -11.5, 23, 23), lit(m, white))
      if (hand.y < 129) { a.hand.oval(-1, 0, 4.2, 5, pink); for (const y of [-5.5, 0, 5.5]) a.hand.dot(7 - Math.abs(y) * 0.3, y, 2.2, pink) }
      else a.hand.line('M10 -3.6H6M10 3.6H6', toe, 2)
    },
    hand(left, up) {
      const a = 0.46 + up * 0.95, long = 27 + Math.min(up, 2) * 10
      return { x: left ? 68 - long * Math.sin(a) : 132 + long * Math.sin(a), y: 134 + long * Math.cos(a) }
    },
  }
})()

// MARK: Fengfeng, the phoenix: a long tail of three plumes, a fan of a crest, and a jewel on its brow.

const fengfeng: Own = (() => {
  const red = 0xee4136, wine = 0xb8283a, orange = 0xff8126, gold = 0xffc53a, cream = 0xffe9b8, amber = 0xf0951e, ink = 0x2e1020, jade = 0x17b8a6
  const head = 'M100 54C130 54 148 74 148 98C148 106 153 112 160 115C150 121 142 120 137 118C128 130 114 136 100 136C86 136 72 130 63 118C58 120 50 121 40 115C47 112 52 106 52 98C52 74 70 54 100 54Z'
  const chest = 'M68 118C58 140 66 162 100 162C134 162 142 140 132 118Z'
  const PLUMES: [string, number, number, number, number, number][] = [
    ['M112 162C60 182 -4 150 12 74C18 128 60 150 112 140Z', wine, 12, 70, 8, 1.1],
    ['M112 160C66 168 14 130 38 50C36 108 74 138 112 136Z', orange, 39, 44, 14, 1.1],
    ['M112 164C70 186 26 176 10 128C30 158 70 162 112 148Z', gold, 11, 122, -16, 0.95],
  ]
  const rad = (d: number) => (d * Math.PI) / 180
  function faceEyes(g: G, e: Eyes) {
    const open = (c: G, x0: number, dx: number, dy: number) => {
      const x = x0 + dx * 0.5, y = 106 + dy * 0.5
      c.oval(x, y, 11.5, 14.5, ink); c.oval(x, y + 7.5, 7.5, 5.5, jade)
      c.oval(x + 4, y - 6, 4.6, 5, 0xffffff); c.dot(x - 4.5, y + 3, 2.2, 0xffffff)
    }
    // A long lash that turns up at its outer end: the "phoenix eye".
    const lash = (c: G) => c.line('M89 94Q77 85 66 97L57 94', ink, 4)
    switch (e.k) {
      case 'open': open(g, 78, e.dx ?? 0, e.dy ?? 0); open(g, 122, e.dx ?? 0, e.dy ?? 0); g.both(lash); break
      case 'wink': open(g, 78, 0, 0); lash(g); g.about(100, 0, 0, -1).line('M90 111Q78 95 66 110L56 104', ink, 5); break
      case 'happy': g.both((c) => c.line('M90 111Q78 95 66 110L56 104', ink, 5)); break
      case 'shut': g.both((c) => c.line('M90 106Q78 118 66 107L56 103', ink, 5)); break
      case 'squint': g.both((c) => c.line('M90 108H66L56 103', ink, 5)); g.shape('M156 72Q150 82 156 86Q162 82 156 72Z', DROP); break
      case 'sad':
        open(g, 78, 0, 5); open(g, 122, 0, 5)
        g.both((c) => c.line('M62 95L84 87', ink, 4))
        g.shape('M66 122Q61 130 66 134Q71 130 66 122Z', DROP); break
      case 'starry': for (const x of [78, 122]) starFill(g, x, 107, 13, STREAK); break
      case 'cool': sunglasses(g, e.up - 11)
    }
  }
  return {
    body(g, m, e, mouth) {
      const fill = (c: G, d: string, n: number) => c.fill(d, lit(m, n))
      const sway = Math.min(Math.max(m.sway, -1.5), 1.5)
      // The tail: three plumes, each with a jade eye, swaying one after another.
      const base = g.about(112, 162, 0, 0.92, 0.92)
      PLUMES.forEach(([plume, n, x, y, turn, size], i) => {
        const t = base.about(112, 154, sway * (1 + 0.6 * i))
        fill(t, plume, n)
        const c = t.copy().translate(x, y).rotate(rad(turn)).scale(size)
        fill(c, 'M0 -20C13 -10 13 8 0 18C-13 8 -13 -10 0 -20Z', gold); fill(c, 'M0 -13C9 -6 9 7 0 13C-9 7 -9 -6 0 -13Z', wine)
        c.oval(0, 1, 5.8, 8, jade); c.oval(0, 3, 2.8, 4, 0x0e4f6e)
      })
      for (const x of ['86 156V170M77 170L86 165L95 170', '114 156V170M105 170L114 165L123 170']) g.line('M' + x, amber, 4.5)
      const b = g.copy().clip(chest)
      fill(b, chest, wine); fill(b.about(100, 140, 0, 0.88), chest, red)
      // Its breast feathers, a row over a row.
      for (const [y, n, xs] of [[150, orange, [76, 88, 100, 112, 124]], [140, gold, [70, 82, 94, 106, 118, 130]], [130, cream, [76, 88, 100, 112, 124]]] as [number, number, number[]][]) {
        for (const x of xs) b.fill(ellipse(x - 7.5, y - 10, 15, 20), lit(m, n))
      }
      // The crest: five fine stems fanned out behind the head, each tipped with jade like the tail.
      const crest = g.about(100, 62, sway * 1.5, 1, m.top)
      for (const [turn, long] of [[-56, 36], [-28, 43], [0, 47], [28, 43], [56, 36]]) {
        const f = crest.copy().translate(100, 62).rotate(rad(turn))
        f.fill(rect(-1.3, -long, 2.6, long), lit(m, gold))
        f.fill(ellipse(-7, -long - 8, 14, 16), lit(m, gold))
        f.oval(0, 0.5 - long, 4.4, 5.2, jade); f.oval(0, 1.5 - long, 2, 2.4, 0x0e4f6e)
      }
      const h = g.copy().clip(head)
      fill(h, head, wine); h.translate(-8, -5); fill(h, head, red)
      fill(g, 'M100 80C94 74 91 69 100 60C109 69 106 74 100 80Z', gold); g.oval(100, 71, 3, 4, jade)
      g.both((c) => { fill(c, 'M98 116C90 129 66 127 57 113C54 107 50 102 43 99C50 78 92 72 98 116Z', cream); c.oval(63, 122, 8.5, 5, 0xff8f6a) })
      faceEyes(g, e)
      if (mouth === 'open') { g.shape('M90 121Q91 138 100 138Q109 138 110 121Z', 0x9c2430); g.oval(100, 133, 5.5, 4, 0xff8f8a) }
      else if (mouth === 'o') g.oval(100, 126, 6, 7, 0x9c2430)
      else if (mouth === 'smile') g.line('M89 122Q94 128 100 127Q106 128 111 122', 0x9c2430, 3)
      else g.line('M90 129Q100 121 110 129', 0x9c2430, 3.5)
      g.shape('M87 119C89 111 95 107 100 107C105 107 111 111 113 119C108 121 104 123 100 128C96 123 92 121 87 119Z', 0xffb524)
      g.shape('M100 107C105 107 111 111 113 119C108 121 104 123 100 128C103 121 103 113 100 107Z', amber)
    },
    arm(g, m, hand) {
      const left = hand.x < 100, from = { x: left ? 62 : 138, y: 138 }, dx = hand.x - from.x, dy = hand.y - from.y, long = Math.max(18, Math.hypot(dx, dy))
      const w = g.copy().translate(from.x, from.y).rotate(Math.atan2(dy, dx))
      // The pale feather is the upper one of a wing held low, on either side.
      const up = left ? 1 : -1
      for (const [turn, n, size] of [[-32, wine, 0.8], [-12, red, 0.95], [8, gold, 1.05], [28, cream, 0.85]]) {
        w.copy().translate(long * 0.55, 0).rotate(rad(turn * up)).scale(size).fill('M-6 0C2 -11 20 -11 32 0C20 9 2 9 -6 0Z', lit(m, n))
      }
      const p = new Path2D()
      p.moveTo(-10, 0)
      p.bezierCurveTo(-10, -13, long * 0.5, -14, long * 0.9, -3)
      p.bezierCurveTo(long * 0.95, 3, long * 0.8, 9, long * 0.5, 11)
      p.bezierCurveTo(0, 14, -10, 10, -10, 0)
      w.fill(p, lit(m, orange))
    },
    hand(left, up) {
      const a = 0.9 + up * 0.8
      return { x: left ? 62 - 28 * Math.sin(a) : 138 + 28 * Math.sin(a), y: 138 + 28 * Math.cos(a) }
    },
  }
})()

export const OWN: Partial<Record<MascotName, Own>> = { huhu, miaomiao, fengfeng }

// MARK: Baobao, in the canvas (as MascotMark paints it), for the scenes and the picker.

const BUN = 'M28 140C28 88 60 54 100 54C140 54 172 88 172 140C172 160 148 168 100 168C52 168 28 160 28 140Z'
const MOUTH = 'M87 126H113Q111 145 100 145Q89 145 87 126Z'

function baobao(g: G, m: Moment, mood: Mood, blink: boolean, pose: Required<Pose>) {
  const dough = g.copy().clip(BUN)
  dough.fill(BUN, lit(m, 0xefbd83))
  dough.translate(-13, -8).fill(BUN, lit(m, 0xfff2de))
  // The pleated top: five rounded petals fanning out from the knot, stretching from its base.
  const top = g.about(100, 62, 0, 1, m.top)
  for (const turn of [-76, -38, 0, 38, 76]) top.about(100, 58, turn).fill(rrect(92.5, 60, 15, 34, 7.5), lit(m, 0xf0aa52))
  top.fill(ellipse(88, 46, 24, 21), lit(m, 0xdc8a35))
  for (const side of [-1, 1]) {
    // Each arm swings from its shoulder; raised, it turns up and out.
    g.copy().translate(100 + side * 58, 124).rotate(-side * (side < 0 ? pose.armL : pose.armR)).translate(side * 10, 12).rotate((side * 18 * Math.PI) / 180)
      .fill(ellipse(-12, -15, 24, 30), lit(m, 0xffe6c6))
  }
  for (const cx of [64, 136]) g.fill(ellipse(cx - 11, 127, 22, 13), 0xf8a3a6)
  const openMouth = () => { g.fill(MOUTH, 0xb8473f); g.copy().clip(MOUTH).fill(ellipse(91, 134, 18, 14), 0xf08a82) }
  const eyesOpen = (look: number) => {
    if (blink) return g.line('M67 112Q78 121 89 112M111 112Q122 121 133 112', INK, 5)
    for (const x of [78, 122]) { g.oval(x, 111, 14, 16.5, 0xffffff); g.oval(x, 113 + look, 8.5, 10, INK); g.dot(x + 3.5, 108 + look, 3.5, 0xffffff) }
  }
  switch (mood) {
    case 'idle': eyesOpen(0); openMouth(); break
    case 'happy': g.line('M70 121Q77 111 84 121M116 121Q123 111 130 121', INK, 5); openMouth(); break
    case 'sad':
      eyesOpen(4)
      g.stroke('M62 96L82 88M118 88L138 96', INK, 4, { cap: 'round' })
      g.stroke('M90 139Q100 129 110 139', INK, 4, { cap: 'round' })
      g.fill('M86 124Q81 132 86 136Q91 132 86 124Z', DROP); break
    case 'thinking':
      g.stroke('M70 119H86M114 119H130', INK, 5, { cap: 'round' })
      g.stroke('M91 133Q95.5 129 100 133Q104.5 137 109 133', INK, 4, { cap: 'round', join: 'round' })
      g.fill('M150 78Q144 88 150 92Q156 88 150 78Z', DROP); break
    case 'starry': for (const cx of [78, 122]) starFill(g, cx, 117, 11, STREAK); openMouth(); break
    case 'cool': sunglasses(g, pose.glassesY); openMouth()
  }
}

// MARK: The pixel mascots: one build (a block of a body, arms at the sides, stubby legs), on a 10-point grid.

export type PixelEyes = { k: 'open'; dx?: number; dy?: number } | { k: 'closed' | 'happy' | 'wink' | 'star' | 'cool' | 'sad' }
const DARK = 0x1f1410, CHEEK = 0xf2a08a
export const pixelLimb = (look: MascotName) => (look === 'gungun' ? 0x57504d : look === 'longlong' ? 0x329a6b : look === 'jiujiu' ? 0x7a5bd6 : 0x4796dd)

/** An arm that reaches from the shoulder to where the hand is. */
export function pixelArm(g: G, look: MascotName, from: Pt, hand: Pt) {
  for (let i = 0; i <= 8; i++) {
    const k = i / 8
    g.fill(rect(from.x + (hand.x - from.x) * k - 8, from.y + (hand.y - from.y) * k - 8, 16, 16), pixelLimb(look))
  }
}

/** Which way tail `i` of the fox's nine points, from straight up, in radians. */
export const tailAngle = (i: number) => ([0, 18, 46, 67, 88][Math.abs(i - 4)] * (i < 4 ? -1 : 1) * Math.PI) / 180
export const TAIL_ORDER = [0, 8, 1, 7, 2, 6, 3, 5, 4]
let tailArt: [number, Path2D][][] | undefined
/** Each tail as its blocks of each colour, worked out once: a curve off the back, fattest near its end, on a 5-point grid. */
export function tails() {
  return tailArt ??= Array.from({ length: 9 }, (_, i) => {
    const k = (i - 4) / 4, a = tailAngle(i), long = [96, 94, 98, 91, 88][Math.abs(i - 4)]
    const from = { x: 100 + k * 26, y: 126 }, to = { x: 100 + Math.sin(a) * long, y: 111 - Math.cos(a) * long }
    const bend = { x: (from.x + to.x) / 2 - k * 20, y: (from.y + to.y) / 2 - 10 * Math.abs(k) }
    const spine = Array.from({ length: 41 }, (_, n) => {
      const t = n / 40, u = 1 - t
      const r = t < 0.72 ? 5 + 9.5 * Math.sin((Math.PI * t) / 0.72 / 2) ** 2 : 14.5 * Math.sqrt(Math.max(0, 1 - ((t - 0.72) / 0.34) ** 2))
      return { x: u * u * from.x + 2 * t * u * bend.x + t * t * to.x, y: u * u * from.y + 2 * t * u * bend.y + t * t * to.y, t, r: Math.max(2, r) }
    })
    const paths = new Map<number, Path2D>()
    for (let gx = 0; gx < 40; gx++) for (let gy = 0; gy < 34; gy++) {
      const x = gx * 5 + 2.5, y = gy * 5 + 2.5
      let near = { d: Infinity, t: 0, x: 0 }
      for (const s of spine) { const d = Math.hypot(x - s.x, y - s.y) / s.r; if (d < near.d) near = { d, t: s.t, x: s.x } }
      if (near.d > 1) continue
      // Pink from behind the head up, so no scraps of purple show between the ears.
      const tip = near.t > 0.46
      const n = near.d > 0.72 ? (tip ? 0xf48fbd : 0x5b40b0) : near.t > 0.84 ? 0xfff3e2 : tip ? 0xffc3dc : x < near.x - 2 ? 0x9a7bf0 : 0x8668e0
      if (!paths.has(n)) paths.set(n, new Path2D())
      paths.get(n)!.rect(x - 2.5, y - 2.5, 5.3, 5.3)
    }
    // The edge first: the blocks overlap by a hair, and it shouldn't be what shows.
    const edge = [0x5b40b0, 0xf48fbd]
    return [...edge, ...[...paths.keys()].filter((n) => !edge.includes(n))].filter((n) => paths.has(n)).map((n) => [n, paths.get(n)!] as [number, Path2D])
  })
}

export interface PixelOptions { eyes?: PixelEyes; waving?: boolean; w?: number; rise?: number; lean?: number; kick?: boolean; hand?: Pt; arms?: [boolean, boolean]; tails?: boolean }

/** `w` (-1 to 1) is where the loop is: the body bobs on its legs. `rise` and `lean` move the body over its planted feet. */
export function pixelMascot(g: G, look: MascotName, o: PixelOptions = {}) {
  const { eyes = { k: 'open' }, waving = false, w = 0, rise = 0, lean = 0, kick = false, hand, arms = [true, true] } = o
  const lift = 3 * Math.abs(w) + rise * 10, panda = look === 'gungun', dragon = look === 'longlong', fox = look === 'jiujiu'
  const body = panda ? 0xf7f1e4 : dragon ? 0x43b581 : fox ? 0x9a7bf0 : 0x74bdf5, limb = pixelLimb(look), eye = panda ? 0xffffff : DARK
  const px = (x: number, y: number, wd: number, h: number, c: number) => g.fill(rect(20 + (x + lean) * 10, 60 + y * 10 - lift, wd * 10 + 0.5, h * 10 + 0.5), c)
  g.fill(ellipse(44, 160, 112, 14), 'rgb(0 0 0 / 0.1)')
  const sock = 0x4a3596
  if (fox && o.tails !== false) {
    for (const i of TAIL_ORDER) {
      // They breathe in and out by turns.
      const a = tailAngle(i), out = (i % 2 === 0 ? 2 : -2) * w, t = g.copy().translate(lean * 10 + Math.sin(a) * out, -lift - Math.cos(a) * out)
      for (const [n, p] of tails()[i]) t.fill(p, n)
    }
  }
  // Legs run from the body down to the ground, however high it is.
  const legs = [3, 10]
  for (const x of legs.slice(0, kick ? 1 : 2)) {
    g.fill(rect(20 + x * 10, 135 - lift, 30.5, 25 + lift), limb)
    if (look === 'pixel') for (let i = 0; i < 3; i++) g.fill(rect(21.5 + x * 10 + i * 10, 154, 7, 6), 0xe6f4ff)
    if (fox) g.fill(rect(20 + x * 10, 152, 30.5, 8), sock)
  }
  if (kick) { px(13, 6.5, 2, 1.2, limb); px(14.5, 7.2, 1.5, 1.2, limb) }
  if (panda) {
    for (const x of [2, 11]) { px(x + 0.5, -0.8, 2, 1, limb); px(x, 0, 3, 1.8, limb) }
    px(3, 0.6, 10, 7.4, body); px(2, 1.4, 12, 5.9, body)
    px(2, 6, 12, 1.1, limb)
    px(13, 2, 1, 4, 0xe4d9c4)
    if (eyes.k !== 'cool') for (const [x, out] of [[4.5, 4], [9.5, 10]]) { px(x, 2.4, 2, 2.1, limb); px(out, 3, 2, 2, limb) }
    px(7.4, 4.4, 1.2, 0.6, DARK)
  } else if (dragon) {
    const gold = 0xffc83d, flame = 0xf0742e
    for (const [x, tip] of [[3.4, 2.5], [11.6, 12.5]]) { px(x, -1.2, 1, 2.4, gold); px(tip, -1.8, 1, 1.2, gold) }
    px(6.5, 0.2, 3, 1, flame); px(7.2, -0.8, 1.6, 1.2, flame)
    px(13.5, 6.5, 2.4, 1, limb); px(15.6, 6.2, 1.2, 1.2, flame)
    px(2, 1, 12, 7, body)
    px(5, 7, 6, 1, 0xf6e3b8)
    px(5.8, 5, 4.4, 1.6, 0x9be0bb)
    for (const x of [6.7, 8.8]) px(x, 5.4, 0.5, 0.5, DARK)
    for (const x of [3.6, 10.2]) px(x, 6.2, 2.2, 0.35, gold)
  } else if (fox) {
    const cream = 0xfff3e2, gold = 0xffc83d, pink = 0xff9ec4
    const pair = (x: number, y: number, wd: number, h: number, c: number) => { px(x, y, wd, h, c); px(16 - x - wd, y, wd, h, c) }
    pair(2.5, -0.5, 3, 1.5, body); pair(2.5, -1.5, 2.5, 1, body); pair(2.5, -2.5, 1.5, 1, body)
    pair(2.5, -3.5, 0.5, 1, sock); pair(3, -3, 0.5, 0.5, sock)
    pair(3, -0.5, 1.5, 1.5, pink); pair(3, -1.5, 1, 1, pink)
    px(2.5, 0.5, 11, 0.5, body); px(2, 1, 12, 7, body)
    px(6, 1, 4, 0.5, 0xb9a1ff)
    px(13.5, 1, 0.5, 6.5, limb); px(2, 7.5, 12, 0.5, limb)
    pair(1.5, 5.5, 0.5, 1, cream); pair(2, 5, 2, 2, cream); pair(4, 5.5, 1, 1.5, cream); pair(5, 6, 3, 1, cream); pair(7, 5, 1, 1, cream)
    if (eyes.k !== 'sad') pair(4.5, 1.9, 1.5, 0.4, cream)
    px(7.5, 4.9, 1, 0.6, DARK); px(7.8, 5.5, 0.4, 0.4, DARK)
    for (const [x, y, wd, h] of [[0.35, 0, 0.7, 1.75], [0, 0.35, 0.35, 1.05]]) px(7.4 + x, 1.3 + y, wd, h, gold)
    px(7.75, 2, 0.7, 0.35, body); px(8.1, 1.65, 0.35, 1.05, body)
    px(3, 7, 10, 0.6, 0xe0454f)
    px(7.3, 7, 1.4, 1.3, gold); px(7.3, 7, 1.4, 0.3, 0xffe08a); px(7.8, 7.8, 0.4, 0.5, 0x8a5a12)
  } else {
    // The elephant: big ears, pink inside, a tuft of hair, a red and gold cloth on its forehead, and a trunk that curls up.
    const pink = 0xffb3c9, red = 0xe0454f, gold = 0xffc83d, light = 0x9ad3fb
    for (const [x, y, wd, h, c] of [[-0.4, 1.4, 2.4, 3.8, body], [-1, 2, 0.6, 2.6, body], [-0.4, 4.8, 2.4, 0.4, limb], [-1, 4.2, 0.6, 0.4, limb], [0.1, 2, 1.5, 2.4, pink], [-0.4, 2.5, 0.5, 1.5, pink], [1.7, 1.4, 0.3, 3.8, limb]]) {
      px(x, y, wd, h, c); px(16 - x - wd, y, wd, h, c)
    }
    px(7, -0.7, 0.6, 1.1, limb); px(8.3, -0.4, 0.6, 0.8, limb)
    px(3, 0.3, 10, 0.8, body); px(2, 1, 12, 7, body)
    px(3, 0.3, 2, 0.4, light)
    px(13.5, 1.2, 0.5, 6.3, limb); px(2, 7.5, 12, 0.5, limb)
    px(5.5, 0.3, 5, 0.9, red); px(6.3, 1.2, 3.4, 0.6, red); px(7.1, 1.8, 1.8, 0.5, red)
    px(5.5, 1.2, 0.8, 0.3, gold); px(9.7, 1.2, 0.8, 0.3, gold); px(6.3, 1.8, 0.8, 0.3, gold); px(8.9, 1.8, 0.8, 0.3, gold); px(7.4, 2.3, 1.2, 0.4, gold)
    px(7.5, 0.7, 1, 0.9, gold)
    px(7, 4, 2, 3.8, light); px(8.6, 4, 0.4, 3.4, limb)
    px(7, 7.2, 3.6, 1.2, light); px(7, 8.2, 3.6, 0.3, limb); px(9.8, 6.4, 1, 1.9, light); px(9.8, 6.4, 1, 0.35, pink)
    for (const y of [4.9, 5.7, 6.5]) px(7, y, 1.6, 0.25, limb)
  }
  // Arms: stubs at the sides, one reaching for `hand`, or one held up and out.
  if (hand) pixelArm(g, look, { x: 38 + lean * 10, y: 108 - lift }, hand)
  else if (arms[0]) { px(0, panda ? 5 : 4, 2, 2, limb); if (fox) px(0, 5.4, 2, 0.6, sock) }
  if (waving) { px(14, 2.8, 1.5, 1.8, limb); px(14.7, 1.4, 1.6, 2, limb) } else if (arms[1]) px(14, panda ? 5 : 4, 2, 2, limb)
  if (fox) { if (waving) px(14.7, 1.4, 1.6, 0.6, sock); else if (arms[1]) px(14, 5.4, 2, 0.6, sock) }
  const blush = fox ? 0xff9db0 : CHEEK
  px(panda ? 3 : 4, 5, 1, 1, blush); px(panda ? 12 : 11, 5, 1, 1, blush)
  const iris = (x: number, y = 3) => { px(x, y + (panda ? 0.2 : 0), 1, panda ? 1.2 : 2, eye); if (fox) px(x, y + 0.1, 0.45, 0.6, 0xffffff) }
  const arch = (x: number) => { px(x - 0.5, 4, 0.5, 0.5, eye); px(x, 3.5, 1, 0.5, eye); px(x + 1, 4, 0.5, 0.5, eye) }
  switch (eyes.k) {
    case 'open': for (const x of [5, 10]) iris(x + (eyes.dx ?? 0) / 10, 3 + (eyes.dy ?? 0) / 10); break
    case 'closed': for (const x of [5, 10]) px(x, panda ? 3.7 : 4.4, 1, 0.4, eye); break
    case 'wink': iris(5); arch(10); break
    case 'happy': arch(5); arch(10); break
    case 'star': for (const x of [5, 10]) { px(x, 3, 1, 2, 0xffd24a); px(x - 0.5, 3.5, 2, 1, 0xffd24a) } break
    case 'cool':
      px(3, 3, 10, 0.5, DARK); px(4, 3, 3, 1.5, DARK); px(9, 3, 3, 1.5, DARK)
      px(4.5, 3.3, 0.5, 0.5, 0xffffff); px(9.5, 3.3, 0.5, 0.5, 0xffffff); break
    case 'sad':
      for (const x of [5, 10]) px(x, 3.5, 1, panda ? 1 : 1.5, eye)
      px(4, 2.5, 1, 0.5, DARK); px(11, 2.5, 1, 0.5, DARK)
      px(5.2, 5.2, 0.6, 1, DROP)
  }
}

/** Any mascot in its 200-point box, with a mood and a pose, as MascotMark.paint does. */
export function paintMascot(g: G, look: MascotName, mood: Mood = 'idle', blink = false, pose: Pose = {}) {
  const p: Required<Pose> = { armL: pose.armL ?? 0, armR: pose.armR ?? 0, top: pose.top ?? 1, glassesY: pose.glassesY ?? 0, warmth: pose.warmth ?? 0 }
  if (!isFlat(look)) {
    const e: PixelEyes = blink ? { k: 'closed' } : mood === 'happy' ? { k: 'happy' } : mood === 'sad' ? { k: 'sad' } : mood === 'thinking' ? { k: 'open', dx: 4, dy: -4 }
      : mood === 'starry' ? { k: 'star' } : mood === 'cool' ? { k: 'cool' } : { k: 'open' }
    return pixelMascot(g, look, { eyes: e, w: (p.top - 1) * 14 })
  }
  const m: Moment = { sway: (p.top - 1) * 12, top: p.top, warmth: p.warmth }
  g.fill(ellipse(44, 160, 112, 14), 'rgb(0 0 0 / 0.1)')
  const own = OWN[look]
  if (!own) return baobao(g, m, mood, blink, p)
  const e: Eyes = mood === 'cool' ? { k: 'cool', up: p.glassesY } : blink ? { k: 'shut' } : mood === 'happy' ? { k: 'happy' } : mood === 'sad' ? { k: 'sad' }
    : mood === 'thinking' ? { k: 'squint' } : mood === 'starry' ? { k: 'starry' } : { k: 'open' }
  own.body(g, m, e, mood === 'sad' ? 'sad' : mood === 'thinking' ? 'smile' : 'open')
  for (const left of [true, false]) own.arm(g, m, own.hand(left, left ? p.armL : p.armR))
}

/** Where the flat mascot's hand is with its arm raised `up`, in its box (MascotMark.hand). */
export function mascotHand(look: MascotName, left: boolean, up: number): Pt {
  const own = OWN[look]
  if (own) return own.hand(left, up)
  const side = left ? -1 : 1, a = -side * up
  return { x: 100 + side * 58 + side * 10 * Math.cos(a) - 12 * Math.sin(a), y: 124 + side * 10 * Math.sin(a) + 12 * Math.cos(a) }
}
