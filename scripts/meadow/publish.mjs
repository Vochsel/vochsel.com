// Run after prepare.mjs. Existing keys are immutable. If an asset changes,
// choose a new key and update its consumer, leaving old posts functional.
import { execFileSync } from 'node:child_process'
import { readFileSync, readdirSync } from 'node:fs'
import { join, extname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { createHash } from 'node:crypto'

const bucket = 'vochsel-site'
const host = 'https://pub-70227b4b6ec941678ce6c123dfa917a6.r2.dev'
const prefix = 'blog/walking-into-a-photo/v1/'
const source = process.env.MEADOW_DIR || fileURLToPath(new URL('../../../wurld/shots/meadow/', import.meta.url))
const media = join(source, 'online/cdn/v1')
const types = {
  '.jpg': 'image/jpeg', '.webp': 'image/webp', '.mp4': 'video/mp4',
  '.html': 'text/html; charset=utf-8', '.bin': 'application/octet-stream', '.json': 'application/json',
}
const digest = bytes => createHash('sha256').update(bytes).digest('hex')
const request = (url, ...args) => execFileSync('curl', ['--silent', '--show-error', '--max-time', '180', '--retry', '2', ...args, url], { maxBuffer: 128 * 1024 * 1024 })
const only = process.argv.slice(2)
for (const name of readdirSync(media).sort()) {
  const type = types[extname(name)]
  if (!type || !/^[a-z0-9.-]+$/.test(name) || (only.length && !only.includes(name))) continue
  const file = join(media, name)
  const key = prefix + name
  const url = host + '/' + key
  const attachment = name === 'meadow-linkedin-share.mp4' || name.endsWith('.html') || name.endsWith('-hq.mp4')
  const headers = () => request(url, '-I', '-H', 'Origin: https://www.vochsel.com').toString()
  let info = headers()
  if (/^HTTP\/\S+ 404/.test(info)) {
    const args = ['r2', 'object', 'put', bucket + '/' + key, '--remote', '--file', file, '--content-type', type,
      '--cache-control', 'public, max-age=31536000, immutable']
    if (attachment) args.push('--content-disposition', 'attachment; filename="' + name + '"')
    execFileSync(process.env.WRANGLER || 'wrangler', args, { stdio: 'inherit', env: { ...process.env, WRANGLER_SEND_METRICS: 'false' } })
    info = headers()
  }
  if (!/^HTTP\/\S+ 200/.test(info) || !info.toLowerCase().includes('content-type: ' + type.split(';')[0]) ||
      !/access-control-allow-origin: https:\/\/www.vochsel.com/i.test(info) ||
      (attachment && !/content-disposition: attachment/i.test(info))) throw Error('Check R2 metadata for ' + name)
  const data = readFileSync(file)
  if (digest(request(url, '-f', '--compressed')) !== digest(data)) {
    throw Error('Different object already at ' + url + '. Publish with a new name.')
  }
  console.log('Verified', key, data.length)
}
