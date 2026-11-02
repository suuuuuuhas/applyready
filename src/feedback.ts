import { getRulePack } from './rules.js'
export const feedbackReasons = {
  portal_rejected: 'Portal rejected a file that passed checks',
  requirements_changed: 'Official requirements changed',
  source_broken: 'Source link is broken',
  other: 'Other rule question',
} as const
export type FeedbackReason = keyof typeof feedbackReasons
export type FeedbackSubmission = { requestId: string; packId: string; targetId: string; packVersion: string; reason: FeedbackReason; consent: true }
export function validateFeedback(value: unknown): FeedbackSubmission | null {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null
  const record = value as Record<string, unknown>
  const keys = ['requestId', 'packId', 'targetId', 'packVersion', 'reason', 'consent']
  if (Object.keys(record).length !== keys.length || Object.keys(record).some(key => !keys.includes(key))) return null
  if (record.consent !== true || typeof record.requestId !== 'string' || !/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i.test(record.requestId)) return null
  if (typeof record.packId !== 'string' || typeof record.targetId !== 'string' || typeof record.reason !== 'string' || !Object.hasOwn(feedbackReasons, record.reason)) return null
  const pack = getRulePack(record.packId)
  if (pack.id !== record.packId || pack.availability !== 'verified-limited' || record.packVersion !== pack.version || !pack.imageConstraints.some(target => target.id === record.targetId)) return null
  return record as FeedbackSubmission
}
