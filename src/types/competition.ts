export interface CompetitionTrack {
  id: number
  name: string
  max_participants: number
  enrolled: number
  remaining: number | null
  sort_order: number
}

/** 在线查阅附件（后端已把 PDF 转成页图，仅可见不可下载） */
export interface CompetitionAttachment {
  title: string
  pages: string[]
}

export interface Competition {
  id: number
  name: string
  description: string | null
  cover_url: string | null
  poster_url?: string | null
  start_time: string | null
  end_time: string | null
  registration_deadline: string | null
  is_active: boolean
  /** 详情页展示开关：关闭后小程序不渲染对应区块 */
  show_schedule?: boolean
  show_signup?: boolean
  /** 详情页「我要换证」入口开关（开启后底栏展示外部登记表入口） */
  show_cert_exchange?: boolean
  /** 换证登记表链接；空则小程序回退内置默认链接 */
  cert_exchange_url?: string | null
  tracks: CompetitionTrack[]
  total_enrolled?: number
  created_at: string
  custom_fields?: unknown[] | null
  attachments?: CompetitionAttachment[] | null
  /** 绑定的练习题库（小程序详情页底部练习入口） */
  quiz_library_id?: number | null
  quiz_library_name?: string | null
}


export interface CompetitionTrackInput {
  /** 更新时携带原赛道 id，保留已有报名关联 */
  id?: number | null
  name: string
  max_participants: number
  sort_order: number
}

export interface CompetitionPayload {
  name: string
  description?: string | null
  cover_url?: string | null
  poster_url?: string | null
  start_time?: string | null
  end_time?: string | null
  registration_deadline?: string | null
  is_active?: boolean
  show_schedule?: boolean
  show_signup?: boolean
  show_cert_exchange?: boolean
  cert_exchange_url?: string | null
  tracks?: CompetitionTrackInput[]
  custom_fields?: unknown[] | null
  attachments?: CompetitionAttachment[] | null
  quiz_library_id?: number | null
}

export interface CompetitionRegistration {
  id: number
  user_id: number
  competition_name: string
  track: string | null
  track_id: number | null
  school: string
  real_name: string | null
  phone: string | null
  created_at: string | null
}

export interface CompetitionSchoolStat {
  school: string
  count: number
}
