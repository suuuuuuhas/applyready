import assert from 'node:assert/strict'
import test from 'node:test'
import { extractDocumentSuggestions } from './ocr-parser'
const now = new Date('2026-11-02T00:00:00Z')
test('OCR suggests only labeled holder name and DOB, not parent names or issue dates', () => {
  const result = extractDocumentSuggestions("Father's Name: Ravi Reddy\nName: Mira Reddy\nIssue Date: 01/02/2025\nDate of Birth: 17/08/2007", now)
  assert.equal(result.name, 'Mira Reddy'); assert.equal(result.dob, '2007-08-17')
})
test('ambiguous numeric DOB is explicitly flagged and conflicting values stay blank', () => {
  assert.match(extractDocumentSuggestions('DOB: 03/04/2007', now).warnings.join(), /Ambiguous/)
  const result = extractDocumentSuggestions('Name: Mira Reddy\nName: Arun Rao\nDOB: 17/08/2007\nDOB: 18/08/2007', now)
  assert.equal(result.name, ''); assert.equal(result.dob, ''); assert.match(result.warnings.join(), /Multiple/)
})
test('invalid dates, future dates, blank scans and unlabelled names cannot become suggestions', () => {
  for (const value of ['31/02/2007', '01/01/2030', '2007-13-01', 'unclear']) assert.equal(extractDocumentSuggestions(`DOB: ${value}`, now).dob, '')
  assert.equal(extractDocumentSuggestions('Mira Reddy\n17/08/2007', now).name, '')
  assert.equal(extractDocumentSuggestions('', now).dob, '')
})
test('OCR accepts labels on their own lines and strict ISO calendar dates', () => {
  assert.deepEqual(extractDocumentSuggestions('Student Name:\nMira Reddy\nDOB:\n2008-02-29', now), { name: 'Mira Reddy', dob: '2008-02-29', warnings: [] })
})
