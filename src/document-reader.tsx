import { useEffect, useRef, useState } from 'react'
import type { Worker } from 'tesseract.js'
import { inspectImageFile } from './image-tools'
import { extractDocumentSuggestions } from './ocr-parser'
import { parseIsoDate } from './engine'

export default function DocumentReader({ onApply }: { onApply: (value: { name?: string; dob?: string }) => void }) {
  const [file, setFile] = useState<File | null>(null)
  const [preview, setPreview] = useState('')
  const [text, setText] = useState('')
  const [name, setName] = useState('')
  const [dob, setDob] = useState('')
  const [warnings, setWarnings] = useState<string[]>([])
  const [busy, setBusy] = useState(false)
  const [status, setStatus] = useState('')
  const [error, setError] = useState('')
  const [confirmName, setConfirmName] = useState(false)
  const [confirmDob, setConfirmDob] = useState(false)
  const operation = useRef(0)
  const worker = useRef<Worker | null>(null)
  useEffect(() => () => { operation.current++; void worker.current?.terminate() }, [])
  useEffect(() => {
    if (!file) { setPreview(''); return }
    const url = URL.createObjectURL(file); setPreview(url)
    return () => URL.revokeObjectURL(url)
  }, [file])
  function stop() { operation.current++; void worker.current?.terminate(); worker.current = null; setBusy(false); setStatus('Stopped. No extracted values were applied.') }
  function clear() { stop(); setFile(null); setText(''); setName(''); setDob(''); setWarnings([]); setError(''); setStatus(''); setConfirmName(false); setConfirmDob(false) }
  async function choose(candidate: File | undefined) {
    if (!candidate) return
    clear(); const id = ++operation.current
    try {
      const image = await inspectImageFile(candidate)
      if (image.width * image.height > 12_000_000) throw new Error('Crop the name/date area to 12 megapixels or less before reading it.')
      if (id === operation.current) setFile(candidate)
    } catch (problem) { if (id === operation.current) setError((problem as Error).message) }
  }
  async function read() {
    if (!file) return
    const id = ++operation.current
    setBusy(true); setError(''); setText(''); setName(''); setDob(''); setConfirmName(false); setConfirmDob(false); setStatus('Loading the local OCR engine…')
    let active: Worker | null = null
    try {
      const { createWorker, PSM } = await import('tesseract.js')
      active = await createWorker('eng', 1, { workerPath: '/ocr/worker.min.js', corePath: '/ocr/core', langPath: '/ocr/lang', workerBlobURL: false, cacheMethod: 'none', logger: message => { if (id === operation.current) setStatus(`${message.status}${typeof message.progress === 'number' ? ` · ${Math.round(message.progress * 100)}%` : ''}`) } })
      if (id !== operation.current) { await active.terminate(); return }
      worker.current = active
      await active.setParameters({ tessedit_pageseg_mode: PSM.AUTO })
      const { data } = await active.recognize(file)
      if (id !== operation.current) return
      const extracted = data.text.slice(0, 50_000)
      const suggestions = extractDocumentSuggestions(extracted)
      setText(extracted); setName(suggestions.name); setDob(suggestions.dob); setWarnings(suggestions.warnings)
      setStatus(extracted.trim() ? 'Text read locally. Nothing has been applied; compare every field with the original.' : 'No readable English text found. Try a clearer crop or enter details manually.')
    } catch (problem) { if (id === operation.current) { setError('The document could not be read. Try a clear, upright English text crop, or enter the details manually.'); setStatus('') } }
    finally { if (active) await active.terminate().catch(() => {}); if (id === operation.current) { worker.current = null; setBusy(false) } }
  }
  const validDob = Boolean(parseIsoDate(dob)) && dob <= new Date().toISOString().slice(0, 10)
  return <details className="document-reader"><summary>Read document text locally · optional OCR</summary><p>Choose a clear crop of the name and date-of-birth area. English printed text only; no PDF, handwriting or document-authenticity checks. Images and extracted text stay in this session. The engine downloads from this site when you start.</p><label className="file-picker"><span>Choose document image</span><input aria-label="Document image for local OCR" type="file" accept="image/jpeg,image/png,image/webp" disabled={busy} onChange={event => { void choose(event.target.files?.[0]); event.target.value = '' }} /></label>{file && <div className="ocr-original"><strong>{file.name}</strong><img src={preview} alt="Original document crop for comparison" /></div>}<div className="letter-actions"><button className="button button-secondary" disabled={!file || busy} onClick={() => void read()}>{busy ? 'Reading…' : 'Read text on this device'}</button>{busy && <button className="button button-quiet" onClick={stop}>Stop OCR</button>}<button className="button button-quiet" onClick={clear}>Clear document</button></div>{status && <p role="status">{status}</p>}{error && <p role="alert" className="image-error">{error}</p>}{text && <><label className="field"><span>Extracted text — may contain mistakes</span><textarea aria-label="Extracted document text" value={text} readOnly rows={7} /></label><ul className="file-issues">{warnings.map(warning => <li key={warning}>{warning}</li>)}</ul><div className="form-grid"><label className="field"><span>Suggested document name</span><input aria-label="Suggested document name" value={name} maxLength={100} onChange={event => { setName(event.target.value); setConfirmName(false) }} /></label><label className="field"><span>Suggested document date of birth</span><input aria-label="Suggested document date of birth" type="date" value={dob} onChange={event => { setDob(event.target.value); setConfirmDob(false) }} /></label></div><label className="ocr-confirm"><input type="checkbox" checked={confirmName} disabled={!name.trim()} onChange={event => setConfirmName(event.target.checked)} />I compared this name with the original and want to apply it.</label><label className="ocr-confirm"><input type="checkbox" checked={confirmDob} disabled={!validDob} onChange={event => setConfirmDob(event.target.checked)} />I compared this date with the original and want to apply it.</label><button className="button button-primary" disabled={busy || (!confirmName && !confirmDob)} onClick={() => { onApply({ name: confirmName ? name.trim() : undefined, dob: confirmDob && validDob ? dob : undefined }); setStatus('Only the fields you confirmed were applied to the document details.'); setConfirmName(false); setConfirmDob(false) }}>Apply confirmed document fields</button><p>Your applicant-entered name and DOB remain separate so you can compare them. OCR does not verify identity or eligibility.</p></>}</details>
}
