// Stage the full 720px prints and lighter inline loops outside the site.
import { execFileSync } from 'node:child_process'
import { copyFileSync, mkdirSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

const input = process.env.MEADOW_DIR || fileURLToPath(new URL('../../../wurld/shots/meadow/', import.meta.url))
const stage = join(input, 'online/cdn/v1')
mkdirSync(stage, { recursive: true })

function check(file) {
  const { streams } = JSON.parse(execFileSync('ffprobe', ['-v', 'error', '-of', 'json', '-show_streams', file]))
  const [video] = streams
  if (streams.length !== 1 || video.codec_name !== 'h264' || video.pix_fmt !== 'yuv420p' ||
      video.width !== 720 || video.height !== 720 || video.avg_frame_rate !== '30/1' ||
      Number(video.nb_frames) !== 360 || Number(video.duration) !== 12) throw Error('Unexpected print ' + file)
}

for (const subject of ['trees', 'barn', 'grass', 'mountains']) {
  const print = join(input, 'turntables', subject + '.mp4')
  const stem = join(stage, 'turn-' + subject)
  check(print)
  copyFileSync(print, stem + '-hq.mp4')
  copyFileSync(join(input, 'turntables', subject + '.jpg'), stem + '.jpg')
  execFileSync('ffmpeg', [
    '-nostdin', '-v', 'error', '-y', '-xerror', '-i', print, '-an', '-c:v', 'libx264',
    '-pix_fmt', 'yuv420p', '-preset', 'slow', '-crf', '23', '-g', '60', '-movflags', '+faststart', stem + '.mp4',
  ])
  check(stem + '.mp4')
  console.log(subject, statSync(print).size, 'bytes, preview', statSync(stem + '.mp4').size)
}
