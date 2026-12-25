import { deflateSync } from 'node:zlib'

// Generate fixtures without personal images or network dependencies.
function crc32(data: Buffer) {
  let crc = 0xffffffff
  for (const byte of data) { crc ^= byte; for (let k = 0; k < 8; k++) crc = (crc >>> 1) ^ ((crc & 1) ? 0xedb88320 : 0) }
  return (crc ^ 0xffffffff) >>> 0
}
function chunk(type: string, data: Buffer) {
  const length = Buffer.alloc(4); length.writeUInt32BE(data.length)
  const body = Buffer.concat([Buffer.from(type), data]); const crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(body))
  return Buffer.concat([length, body, crc])
}
export function png(width = 500, height = 350, noise = true) {
  const header = Buffer.alloc(13); header.writeUInt32BE(width, 0); header.writeUInt32BE(height, 4); header[8] = 8; header[9] = 2
  const pixels = Buffer.alloc((width * 3 + 1) * height)
  let seed = 47
  for (let y = 0; y < height; y++) for (let x = 0; x < width * 3; x++) { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; pixels[y * (width * 3 + 1) + 1 + x] = noise ? (seed >>> 24) : 240 }
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', header), chunk('IDAT', deflateSync(pixels)), chunk('IEND', Buffer.alloc(0))])
}
export const noisePng = png()
export const input = (name = 'student-test.png', buffer = noisePng, mimeType = 'image/png') => ({ name, mimeType, buffer })
