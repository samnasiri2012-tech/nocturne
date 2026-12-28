// Uses an isolated browser context, including a fresh localStorage.
import assert from 'node:assert/strict'
import { chromium } from 'playwright'
import { preview } from 'vite'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { readFile } from 'node:fs/promises'

const offline = process.argv.includes('--offline')
const server = offline ? null : await preview({ preview: { host: '127.0.0.1', port: 0, open: false } })
const url = offline ? pathToFileURL(resolve('offline/NOCTURNE.html')).href : server.resolvedUrls.local[0]
let browser
try {
  browser = await chromium.launch({ channel: process.env.BROWSER_CHANNEL || 'chrome', headless: true })
  const page = await browser.newPage({ viewport: { width: 1366, height: 768 }, reducedMotion: 'reduce' })
  const errors = []
  page.on('pageerror', (error) => errors.push(error.message))
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text())
  })
  page.on('response', (r) => {
    if (r.status() >= 400) errors.push([r.status(), r.url()])
  })
  page.setDefaultTimeout(20000)
  const button = (name, scope = page) => scope.getByRole('button', { name, exact: true })
  const click = (name, scope) => button(name, scope).first().click()
  const key = (k) => page.keyboard.press(k)
  const wait = (ms) => page.waitForTimeout(ms)
  const slider = (name) => page.getByRole('slider', { name, exact: true }).last()
  const current = () => page.locator('.track > span').innerText()
  const library = () =>
    page.evaluate(
      () =>
        JSON.parse(localStorage.getItem('nocturne.library')) || { favorites: [], recent: [], presets: [] },
    )
  const focus = () => page.evaluate(() => JSON.parse(localStorage.getItem('nocturne.focus')))
  const confirm = (label) => click(label, page.locator('dialog.modal'))
  await page.addInitScript(() => {
    const connect = AudioNode.prototype.connect
    // An unconnected analyser is a read-only tap on the final output.
    AudioNode.prototype.connect = function (destination, ...rest) {
      if (destination === this.context.destination) {
        window.meter = this.context.createAnalyser()
        connect.call(this, window.meter)
      }
      return connect.call(this, destination, ...rest)
    }
  })
  const peak = () =>
    page.evaluate(() => {
      const data = new Float32Array(window.meter.fftSize)
      window.meter.getFloatTimeDomainData(data)
      return Math.max(...data.map(Math.abs))
    })
  await page.goto(url)
  await page.waitForSelector('h1')
  assert.equal(await page.locator('h1').textContent(), 'Find your quiet.')
  assert.equal(await page.evaluate(() => !!window.meter), false)
  const names = [
    'Rainy Tokyo',
    'Midnight Library',
    'Forest Cabin',
    'Deep Space',
    'Ocean Retreat',
    'Winter Lodge',
    'Kyoto Garden',
    'Cloud Sanctuary',
  ]
  for (let i = 0; i < 8; i++) {
    await page.waitForFunction(() =>
      document.querySelector('.nt-scene__art')?.style.backgroundImage.startsWith('url('),
    )
    assert.equal(await page.locator('.currentName span').textContent(), names[i])
    await click('Next environment')
    await wait(110)
  }
  await click('Previous environment')
  await click('Next environment')
  await click('Favorite Rainy Tokyo')
  await page.reload()
  await button('Remove Rainy Tokyo from favorites').first().waitFor()
  assert.deepEqual((await library()).favorites, [0])
  await click('Explore Worlds')
  for (const f of ['Beyond', 'Indoors', 'Nature', 'All worlds']) await click(f)
  assert.equal(await page.locator('.world').count(), 8)
  for (let i = 0; i < 8; i++) {
    await click('Enter ' + names[i])
    assert.equal(await current(), names[i])
    await page.waitForSelector('.nt-scene__art')
    await click('Back')
  }
  assert.equal((await library()).recent.length, 8)
  console.log('All 8 worlds, navigation, favorites, recents')
  await click('Discover')
  await click('Next environment')
  await click('Preview Rainy Tokyo')
  await click('Enter Experience')
  await wait(1000)
  assert.ok((await peak()) > 0.001)
  await click('Pause audio')
  await wait(900)
  assert.ok((await peak()) < 0.0001)
  await click('Play audio')
  await key('m')
  await wait(800)
  assert.ok((await peak()) < 0.0001)
  await key('m')
  await wait(900)
  assert.ok((await peak()) > 0.001)
  await key('s')
  await click('Randomize mix')
  assert.equal(await page.locator('.channel.enabled').count(), 3)
  await click('Reset mixer')
  assert.equal(await page.locator('.channel.enabled').count(), 4)
  assert.equal(await page.locator('.channel').count(), 12)
  await click('Enable Fireplace')
  await click('Disable Brown noise')
  await slider('Fireplace volume').press('End')
  await slider('Fireplace volume').press('ArrowLeft')
  assert.equal(await slider('Fireplace volume').inputValue(), '99')
  await slider('Master volume').press('Home')
  await slider('Master volume').press('PageUp')
  assert.equal(await slider('Master volume').inputValue(), '10')
  await click('Save mix')
  await page.getByRole('textbox').fill('Reading')
  await confirm('Save')
  await key('Escape')
  await click('Weather and light')
  await slider('Rain intensity').press('End')
  await slider('Brightness').press('Home')
  await click('Restore defaults')
  assert.equal(await slider('Brightness').inputValue(), '50')
  await slider('Snow intensity').press('End')
  await click('Save preset', page.locator('dialog'))
  await page.getByRole('textbox').fill('Reading in Tokyo')
  await confirm('Save')
  await click('Close')
  assert.equal((await library()).presets.length, 2)
  await key('ArrowRight')
  assert.equal(await current(), names[1])
  await key('ArrowLeft')
  assert.equal(await current(), names[0])
  await key('z')
  assert.equal(await page.locator('.player.zen').count(), 1)
  await key('z')
  await key('f')
  await button('Exit fullscreen').waitFor()
  await key('f')
  await button('Fullscreen').waitFor()
  await key('?')
  await page.getByRole('dialog', { name: 'Keyboard shortcuts' }).waitFor()
  await key('Escape')
  await click('Sleep timer')
  await click('15 min')
  await click('Start sleep timer')
  await click('Sleep timer')
  await click('Cancel sleep timer')
  await click('Back')
  console.log('Audio signal, 12 channels, sliders, weather, sleep, shortcuts, Zen, fullscreen')
  await click('My Library')
  await click('Duplicate Reading in Tokyo')
  await click('Rename Reading in Tokyo copy')
  await page.getByRole('textbox').fill('Duplicate')
  await confirm('Save')
  const download = page.waitForEvent('download')
  await click('Export JSON')
  const bytes = await readFile(await (await download).path())
  assert.equal(JSON.parse(bytes).presets.length, 3)
  await click('Delete Duplicate')
  await confirm('Delete')
  assert.equal((await library()).presets.length, 2)
  await page
    .locator('input[type=file]')
    .setInputFiles({ name: 'nocturne.json', mimeType: 'application/json', buffer: bytes })
  await button('Load Duplicate').waitFor()
  await page.reload()
  await click('Load Reading in Tokyo')
  assert.equal(await current(), names[0])
  assert.equal(await slider('Master volume').inputValue(), '10')
  await click('Sound mixer')
  assert.equal(await slider('Fireplace volume').inputValue(), '99')
  assert.equal(await page.locator('.channel.enabled').count(), 4)
  await click('Close')
  await click('Weather and light')
  assert.equal(await slider('Snow intensity').inputValue(), '100')
  await click('Close')
  await click('Next environment')
  await click('Sound mixer')
  await click('Open saved mixes')
  await click('Load Reading')
  assert.equal(await current(), names[1])
  console.log('Saved mix and full preset restore, import, export and editing')
  await key('t')
  await click('Custom')
  await page.getByLabel('Custom duration in minutes').fill('1')
  for (const text of ['Write', 'Review']) {
    await page.getByLabel('New task').fill(text)
    await click('Add task')
  }
  await click('Options for Review')
  await click('Move up')
  assert.equal((await focus()).tasks[0].text, 'Review')
  await click('Edit task')
  await page.getByLabel('Task name').fill('Revise')
  await click('Save task')
  await page.getByRole('checkbox', { name: 'Complete Revise' }).click()
  await click('Options for Revise')
  await click('Delete task')
  await confirm('Delete')
  assert.equal((await focus()).tasks.length, 1)
  await click('Start session')
  await wait(1250)
  await click('Pause')
  await click('Resume')
  const until = (await focus()).endsAt
  await page.reload()
  await page.waitForFunction(() => document.title.includes('Custom'))
  assert.equal((await focus()).endsAt, until)
  await page.evaluate((now) => {
    Date.now = () => now
    document.dispatchEvent(new Event('visibilitychange'))
  }, until + 1100)
  await page.waitForFunction(() => JSON.parse(localStorage.getItem('nocturne.focus')).history.length === 1)
  assert.equal((await focus()).history[0].task, 'Write')
  console.log('Task management, timer controls, reload and simulated inactive deadline')
  await page.reload()
  await click('Back')
  await click('Settings', page.locator('.siteHeader'))
  await page.getByRole('switch', { name: 'Low power mode' }).click()
  await page.reload()
  await page.waitForSelector('.preferences')
  assert.ok((await library()).preferences.lowPower)
  await click('Reset all data')
  await confirm('Reset all data')
  await button('Enter Experience').waitFor()
  assert.deepEqual((await library()).presets, [])
  assert.equal(await focus(), null)
  for (const [width, height] of [
    [320, 640],
    [390, 844],
    [768, 1024],
    [844, 390],
    [1280, 720],
    [2560, 1080],
  ]) {
    await page.setViewportSize({ width, height })
    await wait(150)
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
    await click('Enter Experience')
    await click('Sound mixer')
    assert.ok(await page.evaluate(() => document.querySelector('.sheetBody').scrollWidth <= innerWidth))
    await click('Close')
    await click('Back')
  }
  assert.deepEqual(errors, [])
  console.log('Settings, reset, six viewport sizes, zero page or console errors')
} finally {
  await browser?.close()
  await server?.close()
}
