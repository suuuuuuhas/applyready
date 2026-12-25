import { test, expect } from '@playwright/test'
import fs from 'node:fs/promises'
import JSZip from 'jszip'
import { noisePng } from './fixtures'

// In its own file, which sorts first: this is by far the longest test, so CI should start it at once.
test('100-image batch completes under CPU throttling and every output is represented', async ({ page }, info) => {
  test.setTimeout(600_000)
  const cdp = await page.context().newCDPSession(page)
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 })
  await page.goto('/')
  await page.getByRole('button', { name: 'Batch · up to 100' }).click()
  const started = Date.now()
  await fs.mkdir(info.outputPath('fixtures'), { recursive: true })
  const fixturePaths = await Promise.all(Array.from({ length: 100 }, async (_, i) => {
    const path = info.outputPath('fixtures', `fixture-${i}.png`)
    await fs.writeFile(path, noisePng)
    return path
  }))
  await page.getByLabel('Choose batch files').setInputFiles(fixturePaths)
  await expect(page.getByText('Checked 100 images', { exact: false })).toBeVisible({ timeout: 240_000 })
  const inspectedMs = Date.now() - started
  await page.getByRole('button', { name: 'Fix correctable files' }).click()
  await expect(page.getByRole('heading', { name: '100 of 100 pass file checks' })).toBeVisible({ timeout: 240_000 })
  const correctedMs = Date.now() - started - inspectedMs
  await expect(page.locator('.batch-table tbody tr')).toHaveCount(100)
  const download = page.waitForEvent('download')
  await page.getByRole('button', { name: /Download ZIP/ }).click()
  const zip = await JSZip.loadAsync(await fs.readFile((await (await download).path())!))
  expect(Object.keys(zip.files).filter(name => name.endsWith('.jpg'))).toHaveLength(100)
  await fs.writeFile(info.outputPath('benchmark.json'), JSON.stringify({ files: 100, fixture: '100 synthetic 500x350 seeded-noise PNGs, identical pixel content, distinct names', inputBytes: noisePng.length * 100, cpuThrottle: 4, inspectedMs, correctedMs, note: 'Synthetic CPU-throttled browser test, not a real low-end-PC or student pilot.' }, null, 2))
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: 1 })
})
