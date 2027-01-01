// Refresh the article from an existing WURLD shoot. Only the exported
// assets live in the public tree. The site builds without WURLD or FFmpeg.
// First follow the viewer build in README.md, then run
// "node scripts/meadow/prepare.mjs --capture" from the site root.
// Omit --capture on subsequent runs to reuse the camera renders.
import { execFileSync } from 'node:child_process'
import { copyFileSync, mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { join, resolve } from 'node:path'

const site = fileURLToPath(new URL('../../', import.meta.url))
const input = resolve(process.env.MEADOW_DIR || join(site, '../wurld/shots/meadow'))
const output = join(input, 'online/cdn/v1')
const viewer = join(site, 'public/blog/walking-into-a-photo')
const media = name => join(output, name)
const source = name => join(input, name)
const read = name => JSON.parse(readFileSync(source(name + '.json'), 'utf8'))
const ffmpeg = (...args) => execFileSync('ffmpeg', ['-nostdin', '-y', '-v', 'error', '-xerror', ...args], { stdio: 'inherit' })
const film = read('meadow-linkedin')
const share = read('meadow-linkedin-share')
if (film.revision !== share.revision || film.promptSource !== 'reference.png' || film.frames !== 900 ||
    film.rebuild.length !== 121 || read('full-frame').source !== film.source) {
  throw new Error('Expected the 30 second photograph edit and its 121 matching renders.')
}
const captions = film.rebuild.map((id, index) => {
  const item = read('checks/' + id)
  const frame = read('checks-4k/' + id)
  if (Number(id) !== index + 1 || item.captured !== frame.source ||
      statSync(source('checks-4k/' + id + '.png')).size !== frame.bytes) throw new Error('Check ' + id + ' is incomplete')
  return item.label
})
// Re-open the saved source at the original revision. Moving the camera
// only in a later build would give a misleading account of the changes.
if (process.argv.includes('--capture')) {
  const web = resolve(process.env.WURLD_WEB || join(site, '../wurld/web'))
  process.env.MEADOW_DIR = input
  const { withMeadow } = await import(pathToFileURL(join(web, 'scripts/meadow-browser.mjs')).href)
  mkdirSync(source('online'), { recursive: true })
  await withMeadow(async (capture, page, load) => {
    const barn = { east: -6, north: 25, pan: -8.95, tilt: 2.52, zoom: 6.76, focus: 115 }
    const canopy = { east: 15, north: 84, elevation: 3.1, tilt: 7.4, pan: 21, zoom: 1.68, focus: 49 }
    const save = async (name, pose) => writeFileSync(source('online/' + name + '.png'), (await capture(pose)).data)
    // The travelling wireframe was added for the film after check 121.
    await save('cover', { scan: 0.864 })
    await load('121')
    await save('barn', barn)
    await save('canopy', canopy)
    await load('100')
    await save('barn-100', barn)
    await load('064')
    await save('canopy-064', canopy)
  })
}
mkdirSync(output, { recursive: true })
writeFileSync(join(site, 'src/data/meadowChecks.json'), JSON.stringify(captions, null, 2) + '\n')
copyFileSync(source('meadow-linkedin-share.mp4'), media('meadow-linkedin-share.mp4'))
const colour = ['-color_primaries', 'bt709', '-color_trc', 'bt709', '-colorspace', 'bt709', '-movflags', '+faststart+write_colr']
ffmpeg('-i', source('meadow-linkedin.mp4'), '-map', '0:v:0', '-map_metadata', '0', '-map_chapters', '0', '-an',
  '-vf', 'scale=1280:720:flags=lanczos:in_color_matrix=bt709:out_color_matrix=bt709,format=yuv420p',
  '-c:v', 'libx264', '-profile:v', 'high', '-level:v', '3.1', '-preset', 'slow', '-crf', '22', '-maxrate', '3650k',
  '-bufsize', '5500k', '-g', '60', '-force_key_frames', 'chapters', ...colour, media('meadow-720.mp4'))
// Exactly one frame per check. Seek to the middle of each 1/8 second
// interval. Short groups of pictures keep scrubbing responsive.
ffmpeg('-framerate', '8', '-start_number', '1', '-i', source('checks-4k/%03d.png'), '-frames:v', String(captions.length),
  '-vf', 'scale=1056:594:flags=lanczos:in_range=pc:out_range=tv:out_color_matrix=bt709,format=yuv420p',
  '-c:v', 'libx264', '-preset', 'slow', '-crf', '22', '-g', '12', '-bf', '0', ...colour, media('checks.mp4'))
function webp(name, target, width, quality) {
  ffmpeg('-i', source(name + '.png'), '-frames:v', '1', '-vf', 'scale=' + width + ':-2:flags=lanczos',
    '-c:v', 'libwebp', '-compression_level', '6', '-quality', String(quality), media(target + '.webp'))
}
webp('checks-4k/001', 'start', 1280, 90)
webp('reference', 'photo', 1688, 95)
webp('full-frame', 'render', 3376, 92)
for (const name of ['barn', 'barn-100', 'canopy', 'canopy-064']) webp('online/' + name, name, 960, 88)
for (const [name, w, h] of [['og', 1200, 630], ['thumb', 600, 338], ['poster', 1680, 945]]) {
  ffmpeg('-i', source('online/cover.png'), '-frames:v', '1',
    '-vf', 'scale=' + w + ':' + h + ':force_original_aspect_ratio=increase:flags=lanczos,crop=' + w + ':' + h,
    '-pix_fmt', 'yuvj444p', '-q:v', '4', media(name + '.jpg'))
}
if (!process.argv.includes('--media-only')) {
  mkdirSync(viewer, { recursive: true })
  const html = readFileSync(source('online/hosted.html'), 'utf8')
  if (!html.includes('data-assets="https://pub-70227b4b6ec941678ce6c123dfa917a6.r2.dev/blog/walking-into-a-photo/v1/"')) {
    throw Error('Build the online viewer with MEADOW_CDN as described in README.md')
  }
  copyFileSync(source('online/hosted.html'), join(viewer, 'meadow.html'))
  copyFileSync(source('online/meadow.html'), media('meadow.html'))
  for (const layer of ['lighting','valley','east','west','foot','lookout','trees','hill','ridge','farm','flowers']) {
    copyFileSync(source('online/points/' + layer + '.bin'), media(layer + '.bin'))
  }
}
console.log('Prepared', captions.length, 'checks, scene, film and comparisons in', output)
