import type { AdminCreatableRole, AdminRole } from '@/types/admin'

export function checkPermission(permissions: string[], code: string): boolean {
  return permissions.includes('*') || permissions.includes(code)
}

export function checkPermissionOneOf(permissions: string[], codes: string[]): boolean {
  return permissions.includes('*') || codes.some((code) => permissions.includes(code))
}

const CERT_INFO_ROUTES = [
  ['h3c', 'h3c:info_review'],
  ['nisp', 'nisp:info_review'],
  ['renshe', 'renshe:info_review'],
  ['sangfor', 'sangfor:info_review'],
] as const
const CERT_PAYMENT_ROUTES = [
  'h3c:payment_review',
  'nisp:payment_review',
  'renshe:payment_review',
  'sangfor:payment_review',
] as const

export function getAdminLandingPath(
  role: AdminRole | string | undefined,
  permissions?: readonly string[],
): string {
  if (role === 'super_admin') return '/admin/dashboard'
  if (role === 'cert_admin' && permissions) {
    const has = (code: string) => permissions.includes('*') || permissions.includes(code)
    // 总览页依赖内容权限；只有信息审核权限时直接落到有权限的厂商工作台。
    if (has('content:list')) return '/admin/certification'
    const vendor = CERT_INFO_ROUTES.find(([, code]) => has(code))
    if (vendor) return `/admin/certification/${vendor[0]}`
    if (CERT_PAYMENT_ROUTES.some(has)) return '/admin/orders/payment-review'
    return '/admin/certification'
  }
  if (role === 'quiz_admin') return '/admin/quiz/questions'
  if (role === 'cert_admin') return '/admin/certification'
  if (role === 'course_admin') return '/admin/courses'
  if (role === 'teacher') return '/admin/classrooms'
  if (role === 'operations_admin') return '/admin/points-mall'
  return '/admin/dashboard'
}

export const ADMIN_ROLE_LABELS: Record<AdminRole, string> = {
  super_admin: '超级管理员',
  quiz_admin: '题库管理员',
  cert_admin: '认证管理员',
  course_admin: '课程管理员',
  teacher: '老师',
  operations_admin: '运营管理员',
}

export const ADMIN_CREATABLE_ROLE_OPTIONS = [
  { label: ADMIN_ROLE_LABELS.quiz_admin, value: 'quiz_admin' },
  { label: ADMIN_ROLE_LABELS.cert_admin, value: 'cert_admin' },
  { label: ADMIN_ROLE_LABELS.course_admin, value: 'course_admin' },
  { label: ADMIN_ROLE_LABELS.teacher, value: 'teacher' },
  { label: ADMIN_ROLE_LABELS.operations_admin, value: 'operations_admin' },
] as const satisfies ReadonlyArray<{ label: string; value: AdminCreatableRole }>

export function getAdminRoleLabel(role: AdminRole | string | undefined): string {
  if (!role) return '-'
  return ADMIN_ROLE_LABELS[role as AdminRole] ?? role
}
