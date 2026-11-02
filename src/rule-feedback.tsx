import { useEffect, useRef, useState } from 'react'
import type { ImageConstraint, RulePack } from './rules'
import { feedbackReasons } from './feedback'
import type { FeedbackReason } from './feedback'
import { feedbackUrl } from './upload-engine'

export default function RuleFeedback({ pack, target }: { pack: RulePack; target: ImageConstraint }) {
  const [reason, setReason] = useState<FeedbackReason>('portal_rejected')
  const [reviewed, setReviewed] = useState(false)
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  const id = useRef('')
  const request = useRef<AbortController | null>(null)
  useEffect(() => () => request.current?.abort(), [])
  async function send() {
    if (!reviewed || busy) return
    if (!id.current) id.current = crypto.randomUUID()
    request.current = new AbortController()
    setBusy(true); setMessage(''); setError('')
    try {
      const response = await fetch('/api/feedback', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ requestId: id.current, packId: pack.id, targetId: target.id, packVersion: pack.version, reason, consent: true }), signal: request.current.signal })
      const result = await response.json()
      if (!response.ok || result.saved !== true) throw new Error(result.error || 'The report could not be confirmed.')
      setMessage(`Report saved. Reference: ${result.reference}. Thank you for flagging the rule for review.`)
    } catch (problem) { if (!request.current?.signal.aborted) setError(problem instanceof Error ? problem.message : 'The report could not be confirmed.') }
    finally { if (!request.current?.signal.aborted) setBusy(false) }
  }
  return <details className="rule-feedback"><summary>Rejected anyway? Report a rule problem.</summary><p>Send a private rule report to ApplyReady. Only the metadata previewed below is stored in Supabase. Nothing is sent until you review it and click Send. Reports do not automatically change the official rules.</p><label className="field"><span>What happened?</span><select disabled={busy || Boolean(message)} value={reason} onChange={event => { setReason(event.target.value as FeedbackReason); setReviewed(false); setMessage(''); setError(''); id.current = '' }}>{Object.entries(feedbackReasons).map(([key, label]) => <option value={key} key={key}>{label}</option>)}</select></label><div className="feedback-preview"><strong>Report contains only:</strong><p>Pack: {pack.id} · v{pack.version}<br />Cycle: {pack.cycle}<br />Rule: {target.id}<br />Category: {feedbackReasons[reason]}<br />App version and a random report reference. The server records the report time.</p></div><label className="feedback-consent"><input disabled={busy} type="checkbox" checked={reviewed} onChange={event => setReviewed(event.target.checked)} /><span>I reviewed this metadata and agree to send it to ApplyReady’s Supabase feedback storage. Images, filenames, extracted document text and student details are excluded.</span></label><div className="letter-actions"><button className="button button-primary" disabled={!reviewed || busy || Boolean(message)} onClick={() => void send()}>{busy ? 'Sending…' : message ? 'Report saved' : 'Send rule report'}</button>{reviewed && <a className="button button-secondary" href={feedbackUrl(pack, target, feedbackReasons[reason])} target="_blank" rel="noreferrer">Open issue draft on GitHub ↗</a>}</div>{message && <p role="status">{message}</p>}{error && <p role="alert">{error} You can retry or use the GitHub draft.</p>}<p>The optional GitHub link opens a public draft for you to review and submit there; it requires a GitHub account. Do not add personal documents to public issues.</p></details>
}
