import { parseIsoDate } from './engine'

export type OcrSuggestions = { name: string; dob: string; warnings: string[] }
export function extractDocumentSuggestions(text: string, now = new Date()): OcrSuggestions {
  const lines = text.normalize('NFKC').slice(0, 50_000).split(/\r?\n/).map(line => line.trim()).filter(Boolean)
  const names = new Set<string>()
  const dates = new Set<string>()
  const warnings: string[] = []
  for (let index = 0; index < lines.length; index++) {
    const line = lines[index]
    const nameMatch = line.match(/^(?:(?:student|candidate|applicant|full)\s+)?name\s*[:\-]?\s*(.*)$/i)
    if (nameMatch) {
      const candidate = (nameMatch[1] || lines[index + 1] || '').replace(/\s+/g, ' ').trim()
      if (/^[\p{L}][\p{L}\p{M} .'-]{2,79}$/u.test(candidate) && !/date|birth|certificate|government|father|mother/i.test(candidate)) names.add(candidate)
    }
    const dateMatch = line.match(/^(?:date\s+of\s+birth|d\.?o\.?b\.?)\s*[:\-]?\s*(.*)$/i)
    if (dateMatch) {
      const raw = dateMatch[1] || lines[index + 1] || ''
      let iso = ''
      const standard = raw.match(/\b(\d{4})-(\d{2})-(\d{2})\b/)
      const numeric = raw.match(/\b(\d{1,2})[/.\-](\d{1,2})[/.\-](\d{4})\b/)
      if (standard) iso = `${standard[1]}-${standard[2]}-${standard[3]}`
      else if (numeric) {
        iso = `${numeric[3]}-${numeric[2].padStart(2, '0')}-${numeric[1].padStart(2, '0')}`
        if (Number(numeric[1]) <= 12 && Number(numeric[2]) <= 12) warnings.push(`Ambiguous numeric date ${numeric[0]}. The suggestion assumes day/month/year; compare the original.`)
      }
      if (iso && parseIsoDate(iso) && iso <= now.toISOString().slice(0, 10)) dates.add(iso)
      else warnings.push('A date-of-birth label was found, but its value could not be safely interpreted. Enter it manually.')
    }
  }
  if (names.size > 1) warnings.push('Multiple names were found. No name is preselected; enter the correct document holder name.')
  if (dates.size > 1) warnings.push('Multiple dates of birth were found. No date is preselected; enter the correct value.')
  if (!names.size) warnings.push('No clearly labeled document-holder name was found.')
  if (!dates.size) warnings.push('No unambiguous, valid date-of-birth value was found.')
  return { name: names.size === 1 ? [...names][0] : '', dob: dates.size === 1 ? [...dates][0] : '', warnings: [...new Set(warnings)] }
}
