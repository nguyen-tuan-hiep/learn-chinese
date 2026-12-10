#!/usr/bin/env node
/**
 * The app icons, sized from the iOS app's icon (scripts/app-icon.png, a copy of Baobao/Assets.xcassets/AppIcon):
 * apple-touch-icon.png, icon-192.png, icon-512.png, icon-maskable-512.png, favicon-64.png.
 * Run: node scripts/generate-icons.mjs   (needs ImageMagick 7)
 * Then regenerate the iOS launch images: node scripts/generate-splash.mjs
 */
import { execFileSync } from 'node:child_process'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = fileURLToPath(new URL('..', import.meta.url))
const src = join(root, 'scripts/app-icon.png')
const sizes = { 'apple-touch-icon.png': 180, 'icon-192.png': 192, 'icon-512.png': 512, 'favicon-64.png': 64 }
for (const [file, size] of Object.entries(sizes)) execFileSync('magick', [src, '-resize', `${size}x${size}`, '-strip', join(root, 'public', file)])
// Maskable: the full-bleed square, shrunk a little inside the safe zone on its own background so round masks keep Baobao whole.
execFileSync('magick', [src, '-resize', '440x440', '-background', '#fefdfe', '-gravity', 'center', '-extent', '512x512', '-strip', join(root, 'public/icon-maskable-512.png')])
