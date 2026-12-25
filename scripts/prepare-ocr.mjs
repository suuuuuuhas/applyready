import fs from 'node:fs/promises'
import path from 'node:path'
const root = process.cwd()
const output = path.join(root, 'public/ocr')
// Start clean so files dropped from this list don't linger in the build.
await fs.rm(output, { recursive: true, force: true })
await fs.mkdir(path.join(output, 'core'), { recursive: true })
await fs.mkdir(path.join(output, 'lang'), { recursive: true })
await fs.copyFile('node_modules/tesseract.js/dist/worker.min.js', path.join(output, 'worker.min.js'))
// document-reader.tsx uses the LSTM engine only, so skip the cores and data that also carry the legacy engine.
for (const file of await fs.readdir('node_modules/tesseract.js-core')) {
  if (file.endsWith('-lstm.wasm.js')) await fs.copyFile(path.join('node_modules/tesseract.js-core', file), path.join(output, 'core', file))
}
await fs.copyFile('node_modules/@tesseract.js-data/eng/4.0.0_best_int/eng.traineddata.gz', path.join(output, 'lang/eng.traineddata.gz'))
await fs.copyFile('node_modules/tesseract.js-core/LICENSE', path.join(output, 'TESSERACT-LICENSE.txt'))
console.log('Prepared same-origin OCR worker, WASM builds and English language data.')
