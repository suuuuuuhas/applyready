import { test, expect } from '@playwright/test'
import fs from 'node:fs/promises'

test('real local OCR reads a synthetic crop, requires confirmation and never transmits document data', async ({ page }, info) => {
  test.setTimeout(180_000)
  const outside: string[] = []; const errors: string[] = []
  page.on('request', request => { if (/^https?:/.test(request.url()) && !request.url().startsWith(info.project.use.baseURL as string)) outside.push(request.url()); if (request.method() !== 'GET') outside.push(`${request.method()} ${request.url()}`) })
  page.on('pageerror', error => errors.push(error.message))
  await page.goto('/')
  const data = await page.evaluate(() => {
    const canvas = document.createElement('canvas'); canvas.width = 1400; canvas.height = 600
    const ctx = canvas.getContext('2d')!; ctx.fillStyle = 'white'; ctx.fillRect(0, 0, 1400, 600); ctx.fillStyle = 'black'; ctx.font = '48px Arial'
    ctx.fillText('SYNTHETIC TEST CERTIFICATE', 60, 90); ctx.fillText('Name: Mira Reddy', 60, 220); ctx.fillText('Date of Birth: 17/08/2007', 60, 330); ctx.fillText('Not a real student document', 60, 465)
    return canvas.toDataURL('image/png').split(',')[1]
  })
  await page.getByRole('button', { name: 'Details checklist & FeeSafe' }).click()
  await page.getByRole('button', { name: 'Continue to details' }).click()
  await page.getByText('Read document text locally · optional OCR', { exact: true }).click()
  await page.getByLabel('Document image for local OCR').setInputFiles({ name: 'synthetic-certificate.png', mimeType: 'image/png', buffer: Buffer.from(data, 'base64') })
  await page.getByRole('button', { name: 'Read text on this device' }).click()
  await expect(page.getByLabel('Extracted document text', { exact: true })).toBeVisible({ timeout: 120_000 })
  const raw = await page.getByLabel('Extracted document text', { exact: true }).inputValue()
  await fs.writeFile(info.outputPath('ocr-observation.json'), JSON.stringify({ fixture: 'Synthetic clean printed English certificate crop; not a real document accuracy study', rawText: raw, expectedName: 'Mira Reddy', expectedDob: '2007-08-17' }, null, 2))
  await expect(page.getByLabel('Suggested document name', { exact: true })).toHaveValue('Mira Reddy')
  await expect(page.getByLabel('Suggested document date of birth')).toHaveValue('2007-08-17')
  await expect(page.getByLabel('Name on document', { exact: true })).toHaveValue('')
  await expect(page.getByRole('button', { name: 'Apply confirmed document fields' })).toBeDisabled()
  await page.getByRole('checkbox', { name: 'I compared this name with the original and want to apply it.' }).check()
  await page.getByRole('button', { name: 'Apply confirmed document fields' }).click()
  await expect(page.getByLabel('Name on document', { exact: true })).toHaveValue('Mira Reddy')
  await expect(page.getByLabel('Date on document', { exact: true })).toHaveValue('')
  await page.getByRole('checkbox', { name: 'I compared this date with the original and want to apply it.' }).check()
  await page.getByRole('button', { name: 'Apply confirmed document fields' }).click()
  await expect(page.getByLabel('Date on document', { exact: true })).toHaveValue('2007-08-17')
  await expect(page.getByLabel('Applicant name', { exact: true })).toHaveValue('')
  await page.screenshot({ path: info.outputPath('local-ocr.png'), fullPage: true })
  expect(outside).toEqual([]); expect(errors).toEqual([])
  await page.getByRole('button', { name: 'Clear session', exact: true }).click()
  await page.getByRole('button', { name: 'Continue to details' }).click()
  await expect(page.getByLabel('Name on document', { exact: true })).toHaveValue('')
  await expect(page.getByLabel('Extracted document text', { exact: true })).toHaveCount(0)
})

test('clearing a document during worker startup prevents late OCR state returning', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('button', { name: 'Details checklist & FeeSafe' }).click()
  await page.getByRole('button', { name: 'Continue to details' }).click()
  await page.getByText('Read document text locally · optional OCR', { exact: true }).click()
  const data = await page.evaluate(() => { const c = document.createElement('canvas'); c.width = 500; c.height = 200; const x = c.getContext('2d')!; x.fillStyle = 'white'; x.fillRect(0,0,500,200); x.fillStyle = 'black'; x.font='30px Arial'; x.fillText('Name: Mira Reddy',20,80); return c.toDataURL().split(',')[1] })
  await page.getByLabel('Document image for local OCR').setInputFiles({ name: 'synthetic.png', mimeType: 'image/png', buffer: Buffer.from(data, 'base64') })
  await page.getByRole('button', { name: 'Read text on this device' }).click()
  await page.getByRole('button', { name: 'Clear document', exact: true }).click()
  await expect(page.getByLabel('Extracted document text', { exact: true })).toHaveCount(0)
  await expect(page.getByRole('button', { name: 'Read text on this device' })).toBeDisabled()
})
