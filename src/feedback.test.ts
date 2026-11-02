import assert from 'node:assert/strict'
import test from 'node:test'
import { validateFeedback } from './feedback'
const valid = { requestId: '12345678-1234-4123-8123-123456789012', packId: 'telangana-epass-fresh-2026-27', targetId: 'epass-photo-max-30kb', packVersion: '1.0.0', reason: 'source_broken', consent: true }
test('feedback accepts only explicit consent and exact sourced rule metadata', () => {
  assert.deepEqual(validateFeedback(valid), valid)
  for (const patch of [{ consent: false }, { targetId: 'eapcet-photo' }, { packId: 'unknown' }, { reason: 'private text' }, { packVersion: '2.0.0' }, { requestId: 'not-a-uuid' }]) assert.equal(validateFeedback({ ...valid, ...patch }), null)
})
test('feedback rejects images, filenames, document text and other unexpected fields', () => {
  for (const key of ['image', 'name', 'filename', 'documentText', 'email', 'ip', 'errorText']) assert.equal(validateFeedback({ ...valid, [key]: 'private data' }), null)
  assert.equal(validateFeedback(null), null); assert.equal(validateFeedback([]), null)
})
