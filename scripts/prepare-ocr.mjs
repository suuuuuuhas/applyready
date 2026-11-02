import fs from 'node:fs/promises'
import path from 'node:path'
const root = process.cwd()
const output = path.join(root, 'public/ocr')
await fs.mkdir(path.join(output, 'core'), { recursive: true })
await fs.mkdir(path.join(output, 'lang'), { recursive: true })
await fs.copyFile('node_modules/tesseract.js/dist/worker.min.js', path.join(output, 'worker.min.js'))
for (const file of await fs.readdir('node_modules/tesseract.js-core')) {
  if (file.endsWith('.wasm.js')) await fs.copyFile(path.join('node_modules/tesseract.js-core', file), path.join(output, 'core', file))
}
await fs.copyFile('node_modules/@tesseract.js-data/eng/4.0.0/eng.traineddata.gz', path.join(output, 'lang/eng.traineddata.gz'))
await fs.copyFile('node_modules/tesseract.js-core/LICENSE', path.join(output, 'TESSERACT-LICENSE.txt'))
console.log('Prepared same-origin OCR worker, WASM builds and English language data.')
