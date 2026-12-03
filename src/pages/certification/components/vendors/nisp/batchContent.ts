import dayjs from 'dayjs'

export function hasConfiguredContent(
  description?: string | null,
  registrationNotice?: string | null,
): boolean {
  return Boolean(description?.trim() || registrationNotice?.trim())
}

export function timestampChanged(
  next: string | null | undefined,
  current: string | null | undefined,
): boolean {
  if (!next && !current) return false
  if (!next || !current) return true
  return !dayjs(next).isSame(dayjs(current))
}
