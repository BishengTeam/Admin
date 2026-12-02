export function hasConfiguredContent(
  description?: string | null,
  registrationNotice?: string | null,
): boolean {
  return Boolean(description?.trim() || registrationNotice?.trim())
}
