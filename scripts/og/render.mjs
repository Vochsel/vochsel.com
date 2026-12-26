// Renders every card in cards.html to public/og/<id>.jpg.
// Playwright isn't a site dependency: `npm i --no-save playwright && npx playwright install chromium` first.
import { readFile } from 'node:fs/promises'
import { createRequire } from 'node:module'
import { fileURLToPath } from 'node:url'

const { chromium } = createRequire(import.meta.url)('playwright')
const file = (path) => fileURLToPath(new URL(path, import.meta.url))

const browser = await chromium.launch()
const page = await browser.newPage({ viewport: { width: 1200, height: 630 } })

// Serve the page and the images it uses from public/ without needing a dev server.
await page.route('http://og.local/**', async (route) => {
  const { pathname } = new URL(route.request().url())
  const path = pathname === '/' ? file('./cards.html') : file(`../../public${pathname}`)
  await route.fulfill({
    body: await readFile(path),
    contentType: pathname === '/' ? 'text/html' : undefined,
  })
})
await page.goto('http://og.local/', { waitUntil: 'networkidle' })
await page.evaluate(() => document.fonts.ready)

const missing = await page.evaluate(() => [
  ...['DM Serif Display', 'Inter', 'JetBrains Mono'].filter(
    (name) => ![...document.fonts].some((font) => font.family.includes(name) && font.status === 'loaded'),
  ),
  ...[...document.images].filter((image) => !image.naturalWidth).map((image) => image.src),
])
if (missing.length) throw new Error(`Did not load: ${missing.join(', ')}`)

for (const card of await page.locator('.card').all()) {
  const id = await card.getAttribute('id')
  await card.screenshot({ path: file(`../../public/og/${id}.jpg`), type: 'jpeg', quality: 88 })
  console.log(`public/og/${id}.jpg`)
}
await browser.close()
