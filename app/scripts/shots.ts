import { fileURLToPath } from 'node:url'
import puppeteer, { type Page, type Viewport } from 'puppeteer-core'
import { createServer } from 'vite'

const images = fileURLToPath(new URL('../../docs/images/', import.meta.url))
const phone: Viewport = { width: 390, height: 844, deviceScaleFactor: 2, isMobile: true, hasTouch: true }
const desktop: Viewport = { width: 1280, height: 800, deviceScaleFactor: 1 }

const server = await createServer({
  root: fileURLToPath(new URL('..', import.meta.url)),
  logLevel: 'warn',
})
await server.listen()
const base = server.resolvedUrls?.local[0]
const browser = await puppeteer.launch({ channel: 'chrome' })

async function open(state: string, viewport: Viewport, ready: string) {
  const page = await browser.newPage()
  await page.setViewport(viewport)
  await page.emulateMediaFeatures([
    { name: 'prefers-color-scheme', value: 'light' },
    { name: 'prefers-reduced-motion', value: 'reduce' },
  ])
  await page.evaluateOnNewDocument(() => localStorage.setItem('openchef.swipeHint', 'seen'))
  await page.goto(`${base}demo.html?state=${state}`)
  await page.waitForSelector(ready)
  await page.evaluate(() => document.fonts.ready.then(() => true))
  return page
}

async function tab(page: Page, name: string) {
  await page.evaluate((name) => {
    const tabs = [...document.querySelectorAll<HTMLButtonElement>('.tabbar__tab')]
    tabs.find((button) => button.textContent?.includes(name))?.click()
  }, name)
}

async function save(page: Page, name: string) {
  await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur())
  await page.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))))
  await page.screenshot({ path: `${images}${name}.webp`, type: 'webp', quality: 90 })
  console.log(`docs/images/${name}.webp`)
}

try {
  const ideas = await open('ideas', phone, '.idea')
  await save(ideas, 'cook-ideas')

  const recipe = await open('recipe', phone, '.recipe__title')
  await save(recipe, 'recipe')

  await tab(recipe, 'Pantry')
  await recipe.waitForFunction(() => document.querySelector<HTMLTextAreaElement>('.pantry-text')?.value)
  await save(recipe, 'pantry')

  await recipe.type('input[aria-label="What changed"]', 'Bought rice vinegar and mushrooms, used the lemon')
  await recipe.click('button[aria-label="Propose changes"]')
  await recipe.waitForSelector('.proposal')
  await save(recipe, 'pantry-update')

  await tab(recipe, 'Settings')
  await recipe.waitForSelector('.equipment')
  await save(recipe, 'settings')

  const cook = await open('cook', phone, '.cook-mode')
  await save(cook, 'cook-view')

  const wide = await open('recipe', desktop, '.recipe__title')
  await save(wide, 'cook-desktop')
} finally {
  await browser.close()
  await server.close()
}
