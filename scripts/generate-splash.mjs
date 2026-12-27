#!/usr/bin/env node
/**
 * Draws the iOS launch images (apple-touch-startup-image) into public/splash/, light and dark,
 * for every screen in splash-sizes.json.
 *
 * As the iOS app's launch screen (LaunchBackground): just the page colour, light or dark. The opening
 * (src/components/mascot/Splash.tsx) then plays on the same colour, so the hand-off is seamless.
 *
 * Run it again after changing the page colours:  node scripts/generate-splash.mjs
 * Needs ImageMagick 7 (macOS: brew install imagemagick).
 */
import { execFileSync } from 'node:child_process'
import { mkdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = fileURLToPath(new URL('..', import.meta.url))
const sizes = JSON.parse(readFileSync(join(root, 'scripts/splash-sizes.json'), 'utf8'))
const out = join(root, 'public/splash')
mkdirSync(out, { recursive: true })

// The same colours as index.html's first frame and the iOS LaunchBackground.
const THEMES = { light: '#ffffff', dark: '#131f24' }

/** Splash image file name for one screen, given in pixels; vite.config.ts builds the same name. */
const splashName = (theme, W, H) => `apple-splash-${theme}-${W}x${H}.png`

// iPads also get a landscape image, the portrait size turned on its side.
const screens = sizes.flatMap((s) => [{ ...s, W: s.width * s.ratio, H: s.height * s.ratio },
  ...(s.landscape ? [{ ...s, device: `${s.device} (landscape)`, W: s.height * s.ratio, H: s.width * s.ratio }] : [])])

for (const { W, H, device } of screens) {
  for (const [theme, bg] of Object.entries(THEMES)) {
    execFileSync('magick', ['-size', `${W}x${H}`, `xc:${bg}`, '-strip', '-define', 'png:compression-level=9', '-define', 'png:color-type=2', join(out, splashName(theme, W, H))])
  }
  console.log(`${device}: ${W}×${H}`)
}
