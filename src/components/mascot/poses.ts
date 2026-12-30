import { ellipse, G, hex, rrect, type Pt } from '@/lib/gfx'
import { pixelCells } from '@/components/events/pixels'
import type { MascotName } from '@/store/settings'
import { isFlat, OWN, pixelArm, pixelMascot, starFill, type Eyes, type Mouth, type PixelEyes } from './mascots'

/*
 * The mascot busy with something, one act for each page (iOS Shared/PosedMascot.swift, line for line). `t` (0 to 1) is where
 * the act is in its loop. An act is drawn once, flat, for every mascot: a pixel one holds the same props, made into pixels.
 * Change both together.
 */

export type PoseName = 'reading' | 'hello' | 'brush' | 'asleep' | 'cheer' | 'searching' | 'play' | 'saved' | 'stats' | 'settings' | 'ai' | 'tones' | 'graduate'
  | 'goal' | 'cards' | 'paint' | 'headphones' | 'robot' | 'key' | 'sync' | 'backup'

/** The 200-point body box sits this far into the picture, which is this big: props reach outside the body. */
export const INSET = { x: 30, y: 20 }, FRAME = { w: 260, h: 230 }
/** What of the picture is above its head: only props, steam and raised arms reach into it (iOS PosedMascot.headroom). */
export const HEADROOM = INSET.y + 45

const { sin, cos, min, max, abs, PI } = Math
const TAU = 2 * PI
const HAN = '"LXGW WenKai GB", KaiTi, serif'
const display = (size: number) => `900 ${size}px Nunito, sans-serif`
const BUN = 'M28 140C28 88 60 54 100 54C140 54 172 88 172 140C172 160 148 168 100 168C52 168 28 160 28 140Z'
const MOUTH = 'M85 130H115Q113 152 100 152Q87 152 85 130Z'
const INK = 0x3a2418

/** A cell of a pixel mascot's props, half a block of its body, and how many samples of the flat drawing go into it, each way. */
const CELL = 5, SAMPLES = 4
/** The words a pixel mascot shows, put pixel by pixel (PixelArt.words). */
const WORDS: Record<string, string[]> = {
  你好: ['..#..#.......#.........', '..#..#.......#...#####.', '.#..######.#####.....#.', '.#..#....#...#.#....#..', '##.#..#.#...#..#...#...', '.#....#.....#..#...#...',
    '.#..#.#.#...#.#.#######', '.#..#.#..#...##....#...', '.#.#..#..#...##....#...', '.#....#.....#..#...#...', '.#...##....#.....##....'],
  大: ['..#..', '#####', '..#..', '.#.#.', '#...#'], 人: ['..#..', '..#..', '..#..', '.#.#.', '#...#'], 中: ['..#..', '#####', '#.#.#', '#####', '..#..'],
  ā: ['#####', '.....', '.###.', '....#', '.####', '#...#', '.####'], á: ['...#.', '..#..', '.###.', '....#', '.####', '#...#', '.####'],
  ǎ: ['.#.#.', '..#..', '.###.', '....#', '.####', '#...#', '.####'], à: ['.#...', '..#..', '.###.', '....#', '.####', '#...#', '.####'],
  z: ['####', '..#.', '.#..', '####'], Z: ['#####', '...#.', '..#..', '.#...', '#####'],
}

/** With a pixel mascot the act is drawn in three goes: what is behind it, itself, and what it wears and holds. */
type Part = 'whole' | 'back' | 'mascot' | 'front'
type Arms = [number, number, number][]
type PoseEyes = { k: 'open'; dx: number; dy: number } | { k: 'wink' } | { k: 'happy' } | { k: 'sleep' }
interface Act { eyes: PoseEyes; mouth: Mouth; arms: Arms; back?: (g: G) => void; hat?: (g: G) => void; held?: number; front: (g: G) => void }

const wave = (t: number) => sin(TAU * t)
/** 0 to 1 and back once a loop, `phase` of a loop late. */
const twinkle = (t: number, phase: number) => 0.5 + 0.5 * wave(t + phase)
const circle = (x: number, y: number, r: number) => ellipse(x - r, y - r, r * 2, r * 2)

/** A four-pointed sparkle of radius `r`. */
function sparkle(g: G, x: number, y: number, r: number, c: number) {
  if (r <= 0.5) return
  const q = r * 0.25
  g.fill(new Path2D(`M${x} ${y - r}Q${x + q} ${y - q} ${x + r} ${y}Q${x + q} ${y + q} ${x} ${y + r}Q${x - q} ${y + q} ${x - r} ${y}Q${x - q} ${y - q} ${x} ${y - r}Z`), c)
}
/** Its path is new every frame: not one to keep in the cache of paths. */
const moving = (d: string) => new Path2D(d)

class Actor {
  /** The body's own space, which a held prop may have turned or moved: an arm starts from its shoulder there. */
  private space = new DOMMatrix()
  private w: number
  constructor(private look: MascotName, private t: number, private blink: boolean, private part: Part) { this.w = wave(t) }
  private get pixel() { return this.part !== 'whole' }

  draw(name: PoseName, g: G) {
    const { w, t, pixel } = this
    const open = (dx: number, dy: number): PoseEyes => (this.blink ? { k: 'sleep' } : { k: 'open', dx, dy }), happy: PoseEyes = { k: 'happy' }
    // The left arm hanging at its side.
    const rest: Arms[number] = [30, 137, -9]
    const acts: Record<PoseName, () => Act> = {
      reading: () => ({ eyes: open(5 * w, 5), mouth: 'smile', arms: [], front: (c) => { this.book(c); this.arm(c, 48, 156, 14); this.arm(c, 152, 156, -14) } }),
      hello: () => ({ eyes: open(2, 0), mouth: 'open', arms: [rest, [160 + 3 * w, 100, -140 + 22 * w]], held: 5, front: (c) => this.hello(c) }),
      brush: () => ({
        eyes: open(4 + 2 * w, 4), mouth: 'smile', arms: [rest],
        front: (c) => {
          c.stroke('M24 186Q60 168 92 180Q124 192 150 174', hex(0x2b2321, 0.85), 9, { cap: 'round' })
          const b = c.copy().translate(5 * w, 2 * cos(TAU * t))
          this.brush(b); this.arm(b, 158, 146, -20)
        },
      }),
      asleep: () => ({
        eyes: { k: 'sleep' }, mouth: 'o', arms: [[32, 146, -9], [168, 146, 9]],
        back: (c) => c.fill('M8 168Q8 150 30 150H170Q192 150 192 168Q192 186 170 186H30Q8 186 8 168Z', 0xbfcaff),
        hat: (c) => {
          c.shape('M74 62Q88 18 140 20Q160 22 170 40Q150 34 136 40Q122 46 128 64Z', 0x4f64e8)
          c.shape('M70 62Q100 52 132 64L130 74Q100 64 72 72Z', 0xffffff); c.dot(172, 42, 10, 0xffffff)
        },
        // Each z drifts up and fades in turn.
        front: (c) => ([['z', 152, 88, 22], ['z', 168, 66, 28], ['Z', 188, 40, 34]] as const).forEach(([s, x, y, size], i) => {
          const k = wave(t - i * 0.18)
          this.say(c.copy().opacity(0.75 + 0.25 * k), s, display(size), 0x9db0ff, x, y - 5 * k, true)
        }),
      }),
      cheer: () => ({
        eyes: happy, mouth: 'open', arms: [[34, 100 - 4 * w, 140], [166, 100 - 4 * w, -140]], held: 32,
        back: (c) => [[8, 40, 0xff5a52], [40, 12, 0x1fa8f0], [160, 10, 0x9c6bff], [194, 44, 0x46b81f], [-12, 84, 0xffc83d], [212, 88, 0xff63b4]].forEach(([x, y, n], i) => {
          const k = wave(t + i / 6)
          c.about(x, y, i * 50 + 25 * k).box(x - 8, y - 4 + 6 * k, 16, 8, 2.5, n)
        }),
        // A medal, hung below its smile.
        front: (c) => {
          const m = c.about(100, 156, 4 * w)
          m.shape('M88 168L82 200L93 194L100 204L107 194L118 200L112 168Z', 0xef4136)
          m.dot(100, 175, 17, 0xd98a00); m.dot(100, 172.5, 17, 0xffc83d); starFill(m, 100, 172.5, 10.5, 0xfff3c4)
        },
      }),
      searching: () => ({
        eyes: open(-5, 2 * w), mouth: 'o', arms: [[170, 137, 9]],
        front: (c) => {
          const m = c.copy().translate(6 * w, 0)
          m.line('M48 136L34 166', 0x5b2fc4, 11); m.stroke(circle(62, 108, 30), 0x9c6bff, 9)
          m.fill(circle(62, 108, 26), 0xffffff, 0.25); m.line('M46 100Q50 90 60 88', 0xffffff, 5)
          this.arm(m, 38, 158, 30)
          const q = c.about(176, 50, 10 * w)
          q.line('M160 34Q162 16 178 18Q196 22 190 38Q186 46 176 50V58', 0x9c6bff, 11); q.dot(176, 76, 6.5, 0x9c6bff)
        },
      }),
      // Three word tiles juggled round over its head.
      play: () => ({
        eyes: open(4 * cos(TAU * t), -7), mouth: 'open', arms: [[36, 104 + 6 * w, 130], [164, 104 - 6 * w, -130]],
        front: (c) => ([['字', 0x58cc02, 0x58a700], ['词', 0x1cb0f6, 0x1899d6], ['玩', 0xff9600, 0xcd7900]] as const).forEach(([s, face, edge], i) => {
          const a = TAU * (t + i / 3), x = 100 + 80 * cos(a), y = pixel ? 40 + 18 * sin(a) : 22 + 26 * sin(a)
          const tile = c.about(x, y, pixel ? 0 : 14 * sin(a)), r = pixel ? 20 : 17
          tile.box(x - r, y - r + 4, r * 2, r * 2, 9, edge); tile.box(x - r, y - r, r * 2, r * 2, 9, face)
          this.say(tile, pixel ? ['大', '人', '中'][i] : s, `22px ${HAN}`, 0xffffff, x, y)
        }),
      }),
      // A big gold star hugged in both arms, beating, with sparkles twinkling.
      saved: () => ({
        eyes: happy, mouth: 'smile', arms: [], held: 32,
        front: (c) => {
          const r = 35 * (1 + 0.03 * w)
          starFill(c, 100, 178, r, 0xe0a100); starFill(c, 100, 174.5, r, 0xffc83d); starFill(c, 94, 170, r * 0.32, 0xfff3c4)
          this.arm(c, 65, 183, 40); this.arm(c, 135, 183, -40)
          sparkle(c, 196, 104, 11 * twinkle(t, 0), 0xffc83d); sparkle(c, 112, 96, 8 * twinkle(t, 0.5), 0xff63b4)
        },
      }),
      // A card of three bars growing and shrinking in turn; its grey edge keeps the white card off white pages.
      stats: () => ({
        eyes: open(0, 6), mouth: 'smile', arms: [], held: 32,
        front: (c) => {
          c.box(55, 147, 90, 60, 13, 0xd9dee6); c.box(57.5, 149.5, 85, 52, 11, 0xffffff)
          ;[[20, 0x58cc02, 0x58a700], [31, 0x1cb0f6, 0x1899d6], [41, 0xff9600, 0xcd7900]].forEach(([base, face, edge], i) => {
            const h = base * (0.75 + 0.25 * wave(t - i * 0.2)), x = 73 + i * 20
            c.box(x, 196 - h, 14, h, 4, edge); c.box(x, 196 - h, 14, h - 3, 4, face)
          })
          this.arm(c, 55, 176, 12); this.arm(c, 145, 176, -12)
        },
      }),
      // Two gears turning behind it, one it reaches up to.
      settings: () => ({
        eyes: open(5, -6), mouth: 'smile', arms: [rest, [164, 106, -140]],
        back: (c) => { gear(c, 178, 70, 28, 8, 45 * t, 0x8a9bb0, 0x6b7c91); gear(c, 134, 24, 17, 6, -60 * t, 0xffc83d, 0xe0a100) },
        front: () => {},
      }),
      ai: () => ({ eyes: open(5, -5), mouth: 'open', arms: [rest], front: (c) => this.wand(c) }),
      graduate: () => ({
        eyes: happy, mouth: 'open', arms: [rest],
        hat: (c) => {
          const x = 148 + 4 * w
          c.shape('M72 60Q100 46 128 60V72Q100 62 72 72Z', 0x26323a); c.shape('M100 33L156 49L100 65L44 49Z', 0x26323a); c.shape('M100 30L156 46L100 62L44 46Z', 0x37464f)
          c.line(moving(`M100 46L148 50L${x} 78`), 0xffc83d, 3.5); c.dot(x, 80, 5, 0xffc83d); c.dot(100, 46, 4.5, 0xffc83d)
        },
        // A rolled diploma held up, tied in red.
        front: (c) => {
          const d = c.about(160, 122, -35 + 8 * w)
          d.box(130, 116, 60, 20, 10, 0xe3d3b0); d.box(130, 112, 60, 20, 10, 0xfff8ea); d.box(156, 110, 9, 24, 2, 0xef4136)
          this.arm(c, 162, 132, -30)
        },
      }),
      // The four tones floating up from its song, each in its tone colour.
      tones: () => ({
        eyes: happy, mouth: 'open', arms: [rest, [170, 116, -120]],
        front: (c) => ([['ā', 150, 92, 0x1cb0f6], ['á', 170, 66, 0x58cc02], ['ǎ', 190, 40, 0xff9600], ['à', 208, 14, 0xff4b4b]] as const).forEach(([s, x, y, n], i) => {
          // The pixel letters are taller, and stand in two rows.
          const k = wave(t - i * 0.15), at = pixel ? { x: 128 + i * 27, y: i % 2 === 0 ? 42 : 76 } : { x, y }
          this.say(c.copy().opacity(0.7 + 0.3 * k), s, display(30), n, at.x, at.y - 6 * k, true)
        }),
      }),
      goal: () => ({ eyes: t < 0.2 ? open(6, -5) : happy, mouth: 'open', arms: [], front: (c) => { this.bell(c); this.target(c) } }),
      cards: () => ({ eyes: open(6, -5), mouth: 'smile', arms: [rest], front: (c) => this.returning(c) }),
      paint: () => ({
        eyes: open(5, -5 + 2 * w), mouth: 'smile', arms: [], back: (c) => this.rainbow(c),
        hat: (g0) => {
          const c = g0.about(100, 60, -10)
          c.line('M98 34L102 22', 0xa82a24, 6); c.shape('M52 56Q46 28 98 28Q152 28 150 52Q148 66 122 66H72Q54 66 52 56Z', 0xd8433a)
          c.shape('M66 60H134V70Q100 62 66 70Z', 0xa82a24); c.line('M70 44Q80 36 94 36', 0xf07a6a, 5)
        },
        front: (c) => {
          c.shape('M52 142Q88 142 86 170Q84 196 48 198Q8 198 8 170Q8 142 52 142Z', 0xc98a3e); c.shape('M52 138Q88 138 86 166Q84 192 48 194Q8 194 8 166Q8 138 52 138Z', 0xf0c27a)
          c.dot(28, 156, 7.5, 0xef4136); c.dot(48, 149, 7.5, 0xffc83d); c.dot(68, 158, 7.5, 0x46b81f); c.dot(24, 176, 7.5, 0x1cb0f6)
          // A pixel arm would run right across the paints.
          if (pixel) this.arm(c, 26, 140, 0); else this.arm(c, 58, 180, 60)
          const b = c.about(160, 146, 24 + 12 * w)
          b.box(155, 86, 10, 74, 5, 0x9a4f2c); b.box(153, 82, 14, 16, 3, 0xc5cbe0); b.shape('M152 84Q148 66 160 54Q172 66 168 84Z', 0x1cb0f6)
          this.arm(b, 160, 142, -20)
        },
      }),
      headphones: () => ({
        eyes: happy, mouth: 'open', arms: [rest, [170, 137, 9]],
        hat: (c) => {
          c.line('M34 108Q30 38 100 38Q170 38 166 108', 0x37464f, 11); c.line('M50 74Q62 46 94 43', 0x6f8290, 4)
          for (const [x, inner] of [[18, 34], [158, 158]]) { c.box(inner, 90, 8, 44, 4, 0x26323a); c.box(x, 90, 24, 48, 11, 0xd6336c); c.box(x, 86, 24, 48, 11, 0xff5c93) }
        },
        front: (c) => [[188, 66, 0x1cb0f6], [4, 60, 0xff9600], [206, 26, 0xa560f8]].forEach(([x, y, n], i) => {
          const k = wave(t - i * 0.3), m = c.about(x, y, 10 * k)
          m.line(moving(`M${x + 6} ${y - 4 * k}V${y - 26 - 4 * k}Q${x + 10} ${y - 16 - 4 * k} ${x + 18} ${y - 14 - 4 * k}`), n, 5.5); m.oval(x, y + 1 - 4 * k, 8.5, 7, n)
        }),
      }),
      robot: () => ({ eyes: open(6, 1), mouth: 'open', arms: [rest], front: (c) => { this.robot(c); this.arm(c, 152, 150, -50) } }),
      key: () => ({ eyes: open(5, -5), mouth: 'open', arms: [rest], front: (c) => this.key(c) }),
      sync: () => ({ eyes: open(5, -3), mouth: 'smile', arms: [rest], front: (c) => this.cloud(c) }),
      backup: () => ({ eyes: open(6, 5 * t), mouth: 'smile', arms: [rest], front: (c) => this.chest(c) }),
    }
    this.body(g, acts[name](), name)
  }

  private body(g: G, { eyes, mouth, arms, back, hat, held = 13, front }: Act, name: PoseName) {
    const { w, look, part } = this
    if (!isFlat(look)) {
      // A pixel mascot stands taller, with its feet on the ground and its hands higher: what it wears comes down, what it holds goes up, by `held`.
      const hangs = (left: boolean) => arms.some((a) => a[0] < 100 === left && a[1] > 130)
      if (part === 'back') back?.(g)
      else if (part === 'mascot') {
        const e: PixelEyes = eyes.k === 'open' ? { k: 'open', dx: eyes.dx * 0.6, dy: eyes.dy * 0.6 } : eyes.k === 'wink' ? { k: 'wink' } : eyes.k === 'happy' && !this.blink ? { k: 'happy' } : { k: 'closed' }
        pixelMascot(g, look, { eyes: e, w, arms: [hangs(true), hangs(false)] })
      } else {
        g.translate(0, -3 * abs(w))
        hat?.(g.copy().translate(0, 8))
        this.space = DOMMatrix.fromMatrix(g.m)
        for (const [x, y] of arms) if (y <= 130) this.reach(g, x + (x < 100 ? -8 : 8), y - 14)
        front(g.copy().translate(0, -held))
      }
      return
    }
    back?.(g)
    const own = OWN[look]
    if (own) {
      g.fill(ellipse(54, 165, 92, 12), 'rgb(0 0 0 / 0.12)')
      const e: Eyes = eyes.k === 'open' || eyes.k === 'wink' ? eyes : eyes.k === 'happy' && !this.blink ? { k: 'happy' } : { k: 'shut' }
      // What it wears presses down what is on its head.
      own.body(g, { sway: w, top: ['asleep', 'graduate', 'paint', 'headphones'].includes(name) ? 0.1 : 1, warmth: 0 }, e, mouth)
      // Hats and headphones are cut for Baobao's wider head.
      hat?.(g.about(100, 0, 0, 0.87))
      this.space = DOMMatrix.fromMatrix(g.m)
      // An arm that only hangs does so its own way.
      for (const [x, y, r] of arms) { const at = own.hand(x < 100, 0); if (y > 130) this.arm(g, at.x, at.y, 0); else this.arm(g, x, y, r) }
      front(g.copy())
      return
    }
    // Baobao: the dough in its shade, then the lit dough shifted up-left, and the pleated top of five petals and a knot.
    g.fill(ellipse(42, 160, 116, 16), 'rgb(0 0 0 / 0.12)')
    g.fill(BUN, 0xefbd83)
    g.copy().clip(BUN).translate(-12, -9).fill(BUN, 0xfff2de)
    g.about(62, 88, -35).fill(ellipse(49, 81, 26, 14), 0xffffff, 0.75)
    for (const turn of [-76, -38, 0, 38, 76]) g.about(100, 58, turn).fill(rrect(92.5, 60, 15, 34, 7.5), 0xf0aa52)
    g.fill(ellipse(88, 46, 24, 21), 0xdc8a35); g.fill(ellipse(92, 49.5, 8, 5), 0xffffff, 0.5)
    hat?.(g.copy())
    const eye = (x: number, dx: number, dy: number) => { g.oval(x, 108, 17, 20, 0xffffff); g.oval(x + dx, 111 + dy, 10, 12, INK); g.dot(x + dx + 4, 105 + dy, 4.2, 0xffffff) }
    if (eyes.k === 'open') { eye(78, eyes.dx, eyes.dy); eye(122, eyes.dx, eyes.dy) }
    else if (eyes.k === 'wink') { eye(78, 0, 0); g.line('M110 114Q122 100 134 114', INK, 6) }
    else if (eyes.k === 'happy' && !this.blink) g.line('M66 116Q78 100 90 116M110 116Q122 100 134 116', INK, 6)
    else g.line('M66 112Q78 124 90 112M110 112Q122 124 134 112', INK, 5)
    for (const x of [60, 140]) g.oval(x, 130, 11, 7, 0xf8a3a6)
    if (mouth === 'o') g.oval(100, 138, 5, 6, 0xb8392f)
    else if (mouth === 'smile') g.line('M90 134Q100 143 110 134', INK, 4.5)
    else { g.fill(MOUTH, 0xb8392f); g.copy().clip(MOUTH).oval(100, 152, 11, 9, 0xff7f7a) }
    for (const [x, y, r] of arms) this.arm(g, x, y, r)
    front(g.copy())
  }

  /** Where (x, y) in `g` is in the body's own space. */
  private inBody(g: G, x: number, y: number): Pt { return new DOMPoint(x, y).matrixTransform(g.m).matrixTransform(this.space.inverse()) }

  private arm(g: G, x: number, y: number, deg: number) {
    if (!isFlat(this.look)) return this.reach(g, x, y)
    const own = OWN[this.look]
    // From its shoulder, however the prop it holds is turned.
    if (own) return own.arm(new G(g.c, DOMMatrix.fromMatrix(this.space), [...g.clips], g.alpha), { sway: 0, top: 1, warmth: 0 }, this.inBody(g, x, y))
    g.copy().translate(x, y).rotate((deg * PI) / 180).fill(ellipse(-12, -15, 24, 30), 0xffe6c6)
  }
  /** A pixel mascot's arm, from its shoulder to a hand at (x, y) in `g`, however that is turned. */
  private reach(g: G, x: number, y: number) {
    const hand = this.inBody(g, x, y)
    pixelArm(new G(g.c, DOMMatrix.fromMatrix(this.space), [...g.clips], g.alpha), this.look, { x: hand.x < 100 ? 38 : 162, y: 110 }, hand)
  }

  /** (x, y) is the middle, or with `corner` the bottom left. */
  private say(g: G, s: string, font: string, c: number, x: number, y: number, corner = false) {
    const rows = this.pixel ? WORDS[s] : undefined
    if (!rows) return g.text(s, x, y, font, c, corner)
    // On the cells of the picture it is made into, or its thin strokes fall between two and are lost.
    const wide = rows[0].length * CELL, high = rows.length * CELL, k = SAMPLES / CELL
    const at = new DOMPoint(corner ? x : x - wide / 2, corner ? y - high : y - high / 2).matrixTransform(g.m)
    pixelCells(new G(g.c, new DOMMatrix([k, 0, 0, k, Math.round(at.x / SAMPLES) * SAMPLES, Math.round(at.y / SAMPLES) * SAMPLES]), [...g.clips], g.alpha), rows, 0, 0, CELL, c)
  }

  // Props

  private book(g: G) {
    const b = g.copy().translate(100, 152)
    b.shape('M-50 -16L0 -8L50 -16L50 22L0 30L-50 22Z', 0xd93a46); b.shape('M-46 -20Q-22 -24 -2 -12L-2 22Q-22 12 -46 16Z', 0xffffff); b.shape('M46 -20Q22 -24 2 -12L2 22Q22 12 46 16Z', 0xf1f3f9)
    b.line('M-38 -10Q-22 -12 -10 -5M-38 -1Q-22 -3 -10 4M-38 8Q-24 6 -14 12M38 -10Q22 -12 10 -5M38 -1Q22 -3 10 4', 0xc5cbe0, 3)
    b.shape('M22 -16V2L28 -3L34 2V-17Z', 0xffc83d)
  }

  private hello(g: G) {
    if (this.pixel) {
      // Wide enough for 你好 at eleven pixels tall; lower and flatter than on iOS, clear of the button above it.
      for (const [x, y, w, h, c] of [[95, 10, 135, 55, 0xd9dee6], [100, 5, 125, 65, 0xd9dee6], [100, 10, 125, 55, 0xffffff], [110, 65, 10, 10, 0xffffff]]) g.box(x, y, w, h, 0, c)
      return this.say(g, '你好', '', 0x5b3a29, 162.5, 37.5)
    }
    const b = g.copy().translate(108, 14).scale(0.92), bubble = 'M8 0H72Q84 0 84 12V40Q84 52 72 52H34L20 64L22 52H8Q-4 52 -4 40V12Q-4 0 8 0Z'
    b.stroke(bubble, hex(0x5b3a29, 0.18), 6); b.fill(bubble, 0xffffff)
    b.text('你好', 40, 26, `26px ${HAN}`, 0x5b3a29)
    g.line('M178 80L188 74M180 94L192 94M176 108L186 114', 0xffffff, 5)
  }

  private brush(g: G) {
    const b = g.copy().translate(160, 150).rotate(PI / 6)
    b.box(-6, -70, 12, 62, 6, 0x9a4f2c); b.box(-7, -14, 14, 10, 3, 0xffc83d); b.shape('M-7 -4Q-9 14 0 26Q9 14 7 -4Z', 0x2b2321); b.stroke(circle(0, -74, 5), 0xc4423b, 3)
  }

  /** A magic wand, its gold star glowing, sparkles twinkling round it. */
  private wand(g: G) {
    const { t, w } = this
    ;[[146, 44, 13, 0xa560f8], [222, 40, 10, 0xff63b4], [116, 20, 8, 0x1cb0f6], [226, 116, 9, 0xa560f8]].forEach(([x, y, r, c], i) => sparkle(g, x, y, r * twinkle(t, i / 4), c))
    const m = g.about(154, 162, 10 * w)
    m.fill(circle(194, 80, 28 + 4 * w), 0xffd24a, 0.28)
    m.line('M156 164L188 100', 0x3d2a7a, 12); m.line('M155 161L187 97', 0x7352d6, 8); m.line('M161 144L176 114', 0xa58cff, 2.5); m.line('M182 108L186 100', 0xffffff, 8)
    const s = m.about(194, 80, 14 * w)
    starFill(s, 194, 84, 23, 0xe0a100); starFill(s, 194, 80, 23, 0xffc83d); starFill(s, 190, 76, 8, 0xfff3c4)
    this.arm(m, 156, 158, -20)
  }

  /** A bell it rings. */
  private bell(g: G) {
    const { w } = this, b = g.about(28, 104, 16 * w)
    b.line('M28 104V84', 0x8a4b2a, 8); b.dot(28 - 5 * w, 48, 6, 0xe0a100)
    b.shape('M8 54Q12 50 14 74Q16 88 28 88Q40 88 42 74Q44 50 48 54Q50 47 28 47Q6 47 8 54Z', 0xe0a100); b.shape('M8 52Q12 48 14 70Q16 84 28 84Q40 84 42 70Q44 48 48 52Q50 45 28 45Q6 45 8 52Z', 0xffc83d)
    b.line('M20 60V72', 0xfff3c4, 4)
    this.arm(b, 30, 108, 150)
    g.copy().opacity(abs(w)).line('M-6 40L-14 32M-10 58H-20', 0xffc83d, 5)
  }

  /** A target it holds up, hit in the middle each time round. */
  private target(g: G) {
    const { t } = this, hit = 0.2, k = min(1, t / hit), shake = t < hit ? 0 : 5 * Math.exp(-(t - hit) * 9) * sin((t - hit) * 60), c = g.about(162, 150, shake)
    c.line('M164 158L176 128', 0x8a4b2a, 8)
    c.dot(184, 100, 36, 0xc42a2a); c.dot(184, 96, 36, 0xef4136); c.dot(184, 96, 26, 0xffffff); c.dot(184, 96, 16.5, 0xef4136); c.dot(184, 96, 7, 0xffc83d)
    // The arrow comes from up right, and is gone before the next.
    const a = c.copy().opacity(min(1, (1 - t) / 0.08)).translate(60 * (1 - k), -60 * (1 - k))
    a.line('M185 95L212 68', 0x3a2418, 5); a.line('M206 74L208 60M206 74L220 72M212 68L215 54M212 68L226 65', 0x1cb0f6, 5)
    this.arm(g, 162, 154, -20)
  }

  /** A card that turns over and over, coming back round. */
  private returning(g: G) {
    const { t, pixel } = this, x = 184, y = 78, turn = cos(TAU * t)
    for (const i of [0, 1]) {
      const c = g.about(x, y, 180 * t + i * 180)
      c.line('M146 88Q144 52 176 40', 0x46b81f, 7); c.shape('M170 28L190 38L172 52Z', 0x46b81f)
    }
    // Never quite edge on, or it blinks out.
    const c = g.about(x, y, 0, turn < 0 ? min(-0.15, turn) : max(0.15, turn)), up = turn > 0
    c.box(x - 19, y - 21, 38, 48, 7, up ? 0xc42a2a : 0x1899d6); c.box(x - 19, y - 25, 38, 48, 7, up ? 0xffffff : 0x1cb0f6)
    if (up) {
      c.box(x - 19, y - 25, 38, 9, 4, 0xef4136)
      if (!pixel || turn > 0.7) this.say(c, pixel ? '大' : '学', `28px ${HAN}`, 0x3a2418, x, y + 4)
    } else c.line('M175 77L182 85L194 69', 0xffffff, 7)
    this.arm(g, 158, 122, -145)
  }

  /** The colours it has just painted, a new one with each stroke. */
  private rainbow(g: G) {
    const { t } = this
    ;[0xff5a52, 0xffc83d, 0x46b81f, 0x1cb0f6].forEach((n, i) => {
      const k = min(1, max(0, t * 5 - i * 0.75)), p = new Path2D(), from = (205 * PI) / 180
      if (k <= 0) return
      p.arc(152, 66, 74 - i * 13, from, from + (150 * k * PI) / 180)
      g.copy().opacity(min(1, (1 - t) / 0.12)).line(p, n, 11)
    })
  }

  /** A small robot at its side, thinking, its light going on and off. */
  private robot(g: G) {
    const { t, w } = this, c = g.about(192, 188, 3 * w)
    c.line('M192 92V74', 0x8a9bb0, 6); c.fill(circle(192, 68, 13), 0xffd24a, 0.4 * max(0, w)); c.dot(192, 68, 8, w > 0 ? 0xffc83d : 0xe0a100)
    c.box(176, 146, 32, 38, 8, 0x8a9bb0); c.box(176, 142, 32, 38, 8, 0xc9d6e4); c.box(182, 184, 8, 10, 3, 0x6b7c91); c.box(194, 184, 8, 10, 3, 0x6b7c91)
    c.line(moving(`M210 152L222 ${150 - 12 * w}`), 0x8a9bb0, 8)
    c.box(158, 92, 68, 54, 14, 0x8a9bb0); c.box(158, 88, 68, 54, 14, 0xdfe8f2); c.box(166, 97, 52, 36, 9, 0x24405a)
    if (t > 0.9) c.line('M176 114H184M200 114H208', 0x5fe0ff, 5); else { c.dot(180, 112, 5.5, 0x5fe0ff); c.dot(204, 112, 5.5, 0x5fe0ff) }
    c.line('M187 122Q192 127 197 122', 0x5fe0ff, 4); c.dot(192, 160, 5, 0xff5c93)
  }

  /** The key to Gemini. */
  private key(g: G) {
    const { t, w } = this;
    [[142, 34, 11, 0x1cb0f6], [226, 92, 10, 0xa560f8], [226, 22, 9, 0xff63b4]].forEach(([x, y, r, n], i) => sparkle(g, x, y, r * twinkle(t, i / 3), n))
    const k = g.about(162, 150, 14 + 8 * w)
    for (const [d, n] of [[4, 0xd98a00], [0, 0xffc83d]]) {
      k.line(`M168 ${88 + d}V${168 + d}`, n, 12); k.line(`M172 ${148 + d}H186M172 ${164 + d}H182`, n, 10); k.line(circle(168, 62 + d, 21), n, 14)
    }
    k.line('M152 56Q155 47 163 44', 0xfff3c4, 5)
    this.arm(k, 164, 126, -20)
  }

  /** Its phone, and what goes up to the cloud and comes down from it. */
  private cloud(g: G) {
    for (const [d, n] of [[5, 0x6db8ef], [0, 0xb8e2ff]]) { g.dot(158, 34 + d, 17, n); g.dot(186, 22 + d, 24, n); g.dot(210, 36 + d, 15, n); g.box(148, 32 + d, 72, 19, 9, n) }
    g.oval(178, 14, 8, 5, 0xffffff)
    for (const [x, up, n] of [[173, true, 0x46b81f], [199, false, 0xff9600]] as [number, boolean, number][]) {
      // Each goes across the gap, fading in and out at its ends.
      const k = (this.t + (up ? 0 : 0.5)) % 1, y = up ? 98 - 24 * k : 74 + 24 * k, s = up ? 1 : -1, a = g.copy().opacity(min(1, min(k, 1 - k) * 5)).translate(x, y)
      a.line(up ? 'M0 9V-6' : 'M0 -9V6', n, 7); a.shape(`M-11 ${-3 * s}H11L0 ${-15 * s}Z`, n)
    }
    const p = g.about(184, 150, 6)
    p.box(164, 116, 42, 70, 9, 0x26323a); p.box(168, 122, 34, 56, 5, 0x1cb0f6); p.box(173, 128, 24, 7, 3, 0xffffff); p.box(173, 139, 16, 7, 3, 0xbfe6fb); p.box(173, 160, 24, 12, 4, 0x58cc02)
    this.arm(g, 163, 158, -30)
  }

  /** Words dropping into a chest, to be kept. */
  private chest(g: G) {
    const { t, pixel } = this
    // The lid, open behind, and the dark inside.
    g.box(130, 108, 90, 26, 12, 0x8a4b2a); g.box(135, 113, 80, 20, 8, 0x5b3020); g.box(134, 130, 82, 24, 2, 0x3a2418)
    for (const i of [0, 1]) {
      const k = (t + i / 2) % 1, y = 22 + 122 * k * k, x = i === 0 ? 160 : 190
      const card = g.copy().opacity(min(1, k * 6)).clip('M100 -60H240V152H100Z').about(x, y, pixel ? 0 : (i === 0 ? -14 : 12) * (1 - k))
      card.box(x - 16, y - 14, 32, 34, 7, i === 0 ? 0x58a700 : 0x1899d6); card.box(x - 16, y - 18, 32, 34, 7, i === 0 ? 0x58cc02 : 0x1cb0f6)
      this.say(card, pixel ? ['中', '大'][i] : ['字', '词'][i], `21px ${HAN}`, 0xffffff, x, y - 1)
    }
    g.box(128, 146, 94, 50, 8, 0x8a4b2a); g.box(128, 146, 94, 45, 8, 0xb5652f)
    for (const x of [138, 204]) g.box(x, 146, 8, 45, 0, 0xffc83d)
    g.box(128, 146, 94, 8, 3, 0xffc83d); g.box(166, 148, 18, 20, 4, 0xe0a100); g.box(166, 146, 18, 19, 4, 0xffe08a); g.dot(175, 156, 3.5, 0x5b3020)
    // A pixel arm would come out of the chest itself: it stays behind.
    if (!pixel) this.arm(g, 131, 162, 20)
  }
}

function gear(g: G, x: number, y: number, r: number, teeth: number, turn: number, face: number, edge: number) {
  for (const [dy, n] of [[4, edge], [0, face]]) {
    for (let i = 0; i < teeth; i++) g.about(x, y + dy, turn + (i * 360) / teeth).box(x - r * 0.24, y + dy - r * 1.28, r * 0.48, r * 0.6, 3, n)
    g.dot(x, y + dy, r, n)
  }
  g.dot(x, y, r * 0.4, edge)
}

/** Flat art as pixel art: each cell takes the colour most of its samples have, so edges stay hard and no colours are mixed. */
function pixelated(draw: (g: G) => void): HTMLCanvasElement {
  const columns = FRAME.w / CELL, rows = FRAME.h / CELL, k = SAMPLES / CELL
  const big = document.createElement('canvas'), out = document.createElement('canvas')
  big.width = columns * SAMPLES; big.height = rows * SAMPLES; out.width = columns; out.height = rows
  const c = big.getContext('2d', { willReadFrequently: true })!
  draw(new G(c, new DOMMatrix().scale(k).translate(INSET.x, INSET.y)))
  const from = new Uint32Array(c.getImageData(0, 0, big.width, big.height).data.buffer), picture = new ImageData(columns, rows), to = new Uint32Array(picture.data.buffer)
  const count = new Map<number, number>()
  for (let row = 0; row < rows; row++) for (let col = 0; col < columns; col++) {
    count.clear()
    let best = 0, most = 0
    for (let a = 0; a < SAMPLES * SAMPLES; a++) {
      const v = from[(row * SAMPLES + Math.floor(a / SAMPLES)) * big.width + col * SAMPLES + (a % SAMPLES)], n = (count.get(v) ?? 0) + 1
      count.set(v, n)
      if (n > most) { most = n; best = v }
    }
    to[row * columns + col] = best
  }
  out.getContext('2d')!.putImageData(picture, 0, 0)
  return out
}

/** A pixel mascot's props, made once for each frame of an act; only the picked mascot's are kept. */
let kept: { look: MascotName | null; frames: Map<string, [HTMLCanvasElement, HTMLCanvasElement]> } = { look: null, frames: new Map() }

/** The act in its 260 × 230 picture. `t` should be one of a few steps of the loop: a pixel mascot's props are kept by it. */
export function paintPose(g: G, look: MascotName, name: PoseName, t: number, blink: boolean) {
  const at = g.copy().translate(INSET.x, INSET.y)
  if (isFlat(look)) return new Actor(look, t, blink, 'whole').draw(name, at)
  if (kept.look !== look) kept = { look, frames: new Map() }
  const id = `${name} ${t.toFixed(3)}`
  let props = kept.frames.get(id)
  if (!props) { props = [pixelated((c) => new Actor(look, t, false, 'back').draw(name, c)), pixelated((c) => new Actor(look, t, false, 'front').draw(name, c))]; kept.frames.set(id, props) }
  g.image(props[0], 0, 0, FRAME.w, FRAME.h)
  new Actor(look, t, blink, 'mascot').draw(name, at)
  g.image(props[1], 0, 0, FRAME.w, FRAME.h)
}
