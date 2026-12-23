import { lazy, type ComponentType, type LazyExoticComponent } from 'react'
import type { CertType } from './type-registry'

export interface VendorTab {
  key: string
  label: string
  permission: string
  component: LazyExoticComponent<ComponentType<{ type: CertType }>>
}

export interface VendorProfile {
  type: CertType
  /** H3C 等按批次办理的业务默认进入批次列表，产品配置后置。 */
  batchFirst?: boolean
  batchPermission?: string
  productPermission?: string
  productTabLabel?: string
  productComponent?: LazyExoticComponent<ComponentType<{ type: CertType }>>
  batchOverrides?: LazyExoticComponent<ComponentType<any>>
  batchFormExtra?: LazyExoticComponent<ComponentType<any>>
  tabs: VendorTab[]
}

const vendorRegistry: VendorProfile[] = [
  {
    type: 'h3c',
    batchFirst: true,
    productTabLabel: '产品设置',
    productPermission: 'content:manage',
    batchPermission: 'h3c:info_review',
    batchOverrides: lazy(() => import('./h3c/BatchOverrides')),
    batchFormExtra: lazy(() => import('./h3c/BatchFormExtra')),
    tabs: [
      {
        key: 'exam-schedule',
        label: '考场管理',
        permission: 'h3c:info_review',
        component: lazy(() => import('./h3c/ExamSchedule')),
      },
      {
        key: 'refund',
        label: '退款管理',
        permission: 'h3c:payment_review',
        component: lazy(() => import('./h3c/RefundTab')),
      },
      {
        key: 'attachments',
        label: '附件管理',
        permission: 'h3c:info_review',
        component: lazy(() => import('../shared/CertAttachmentManager')),
      },
      {
        key: 'holidays',
        label: '假期管理',
        permission: 'h3c:info_review',
        component: lazy(() => import('../shared/HolidayManager')),
      },
    ],
  },
  {
    type: 'nisp',
    batchFirst: true,
    productTabLabel: '产品设置',
    productPermission: 'content:manage',
    batchPermission: 'nisp:info_review',
    batchOverrides: lazy(() => import('./nisp/BatchOverrides')),
    tabs: [
      {
        key: 'review',
        label: '报名审核',
        permission: 'nisp:info_review',
        component: lazy(() => import('./nisp/ReviewTab')),
      },
      {
        key: 'refund',
        label: '退款管理',
        permission: 'nisp:payment_review',
        component: lazy(() => import('./nisp/RefundTab')),
      },
      {
        key: 'attachments',
        label: '附件管理',
        permission: 'nisp:info_review',
        component: lazy(() => import('../shared/CertAttachmentManager')),
      },
    ],
  },
  {
    type: 'renshe',
    batchFirst: true,
    productTabLabel: '产品设置',
    productPermission: 'renshe:info_review',
    batchPermission: 'renshe:info_review',
    productComponent: lazy(() => import('./renshe/ProjectTable')),
    batchOverrides: lazy(() => import('./renshe/BatchOverrides')),
    tabs: [
      {
        key: 'occupations',
        label: '职业工种目录',
        permission: 'renshe:info_review',
        component: lazy(() => import('./renshe/OccupationTable')),
      },
      {
        key: 'refund',
        label: '退款管理',
        permission: 'renshe:payment_review',
        component: lazy(() => import('./renshe/RefundTab')),
      },
      {
        key: 'attachments',
        label: '附件管理',
        permission: 'renshe:info_review',
        component: lazy(() => import('../shared/CertAttachmentManager')),
      },
      {
        key: 'holidays',
        label: '假期管理',
        permission: 'renshe:info_review',
        component: lazy(() => import('../shared/HolidayManager')),
      },
    ],
  },
  {
    type: 'sangfor',
    batchFirst: true,
    batchPermission: 'sangfor:info_review',
    productPermission: 'sangfor:info_review',
    productTabLabel: '产品设置',
    batchOverrides: lazy(() => import('./sangfor/BatchOverrides')),
    tabs: [
      {
        key: 'exam-schedule',
        label: '考场管理',
        permission: 'sangfor:info_review',
        component: lazy(() => import('./h3c/ExamSchedule')),
      },
      {
        key: 'refund',
        label: '退款管理',
        permission: 'sangfor:payment_review',
        component: lazy(() => import('./sangfor/RefundTab')),
      },
      {
        key: 'attachments',
        label: '附件管理',
        permission: 'sangfor:info_review',
        component: lazy(() => import('../shared/CertAttachmentManager')),
      },
      {
        key: 'holidays',
        label: '假期管理',
        permission: 'sangfor:info_review',
        component: lazy(() => import('../shared/HolidayManager')),
      },
    ],
  },
]

export function getVendorProfile(type: CertType): VendorProfile | undefined {
  return vendorRegistry.find((v) => v.type === type)
}
