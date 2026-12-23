export type QuestionType = 'single_choice' | 'multiple_choice' | 'uncertain_choice' | 'judge' | 'fill_blank' | 'essay' | 'matching' | 'ordering'
export type QuestionStatus = 'draft' | 'published' | 'disabled'
export type StatsQuestionStatus = QuestionStatus | 'deleted'
export type CategoryStatus = 'active' | 'disabled'
export type ImportSourceType = 'csv' | 'json' | 'xlsx'
export type ImportStatus =
  | 'queued'
  | 'validating'
  | 'importing'
  | 'awaiting_category_confirmation'
  | 'succeeded'
  | 'validation_failed'
  | 'failed'
  | 'cancelled'
  | 'expired'
export type AnswerKey = 'A' | 'B' | 'C' | 'D' | 'E' | 'F'
/** fill_blank: 每空一组候选答案；essay: 参考答案文本 */
export type FillBlankAnswer = string[][]
export type Answer = AnswerKey | AnswerKey[] | FillBlankAnswer | string[] | string
export type ReviewVerdict = 'wrong' | 'partial' | 'correct'
export type ReviewStatus = 'none' | 'pending' | 'in_progress' | 'recalled' | 'completed'
export type CategoryImpactAction = 'disable' | 'move' | 'delete'
export type JsonPrimitive = string | number | boolean | null
export type JsonValue = JsonPrimitive | JsonValue[] | { [key: string]: JsonValue }

export type QuizLibraryStatus = 'draft' | 'published' | 'suspended' | 'archived' | 'deleted'
export type QuizLibraryAccessMode = 'access_mode_pending' | 'free' | 'course_entitlement' | 'paid' | 'activation_code'
export type QuizActivationCodeStatus = 'issued' | 'redeemed' | 'revoked'
export type QuizActivationValidityDays = 1 | 3 | 7 | 30 | 60 | 90 | 365
export type QuizVendorTag = 'h3c' | 'nisp' | 'sangfor' | 'none'
export type QuizContentStatus = 'active' | 'disabled' | 'deleted'
export type QuizLibraryLifecycleAction = 'publish' | 'suspend' | 'restore' | 'archive' | 'delete' | 'undo_delete' | 'reconcile_migration'

export interface QuizPracticeCounts {
  practicable: number
  unpublished: number
  disabled: number
  unavailable_ownership: number
  invalid_revision: number
}

export interface QuizLibrary {
  id: number
  library_code: string
  name: string
  normalized_name: string
  description: string | null
  cover_url: string | null
  details: string | null
  access_mode: QuizLibraryAccessMode
  vendor_tag: QuizVendorTag
  price_cents: number
  system_kind: 'none' | 'migration_quarantine'
  migration_state: 'pending_review' | 'needs_organization' | 'ready'
  status: QuizLibraryStatus
  v2_enabled: boolean
  sort_order: number
  lock_version: number
  published_at: string | null
  suspended_at: string | null
  archived_at: string | null
  deleted_at: string | null
  restore_until: string | null
  practice_counts?: QuizPracticeCounts
  open_migration_issue_count: number
  module_count: number
  knowledge_point_count: number
  question_count: number
  created_at: string
  updated_at: string
}

export interface QuizMigrationIssue {
  id: number
  library_id: number
  severity: 'warning' | 'blocking'
  status: 'open' | 'resolved'
  issue_code: string
  legacy_object_type: 'category' | 'question'
  legacy_id: number
  original_path: Array<Record<string, JsonValue>>
  resolution: string
  resolved_at: string | null
  created_at: string
}

export interface QuizMigrationReport {
  generated_at: string
  library_count: number
  ready_library_count: number
  pending_library_count: number
  open_blocking_issue_count: number
  mapped_category_count: number
  mapped_question_count: number
  issues: QuizMigrationIssue[]
}

export interface QuizAccessModeConvertResponse {
  library: QuizLibrary
  sessions_affected: number
}

export interface QuizLibraryCreate {
  name: string
  description?: string | null
  cover_url?: string | null
  details?: string | null
  access_mode?: QuizLibraryAccessMode
  price_cents?: number
  vendor_tag?: QuizVendorTag
  sort_order?: number
}

export interface QuizLibraryUpdate {
  lock_version: number
  name?: string
  description?: string | null
  cover_url?: string | null
  details?: string | null
  access_mode?: QuizLibraryAccessMode
  price_cents?: number
  vendor_tag?: QuizVendorTag
  v2_enabled?: boolean
  sort_order?: number
}

export type QuizLibraryView = 'working' | 'archived' | 'trash'

export interface QuizLibraryFilter {
  count_schema?: 2
  view?: QuizLibraryView
  status?: QuizLibraryStatus
  access_mode?: QuizLibraryAccessMode
  keyword?: string
  include_deleted?: boolean
}

export interface QuizCourseBinding {
  id: number
  course_id: number
  library_id: number
  status: 'active' | 'inactive'
  lock_version: number
  created_by: number | null
  updated_by: number | null
  created_at: string
  updated_at: string
}

export interface QuizCourseOption {
  id: number
  title: string
  status: 'draft' | 'published' | 'offline' | 'archived'
}

export interface QuizActivationCode {
  id: number
  code: string
  status: QuizActivationCodeStatus
  note: string | null
  redeemed_by: number | null
  redeemed_by_phone: string | null
  redeemed_at: string | null
  /** quiz022：激活后有效天数（null = 激活后永久）。 */
  validity_days: number | null
  created_at: string
}

export interface QuizActivationCodeGenerateResponse {
  codes: string[]
  validity_days: number
}

/** 一个「批次」= 同库同一句激活码备注（note 为 null 表示历史上没写备注）。 */
export interface QuizActivationCodeBatch {
  note: string | null
  code_count: number
  redeemed_count: number
  revoked_count: number
  last_created_at: string
}

/** 激活码列表/导出的筛选条件（note 与 note_is_null 二选一）。 */
export interface QuizActivationCodeFilter {
  status?: QuizActivationCodeStatus
  note?: string
  note_is_null?: boolean
  page?: number
  page_size?: number
}

/** 「学生数据」筛选：题库必选；note/note_is_null 选了才切换为名册式。 */
export interface StudentStatsFilter {
  library_id: number
  date_from?: string
  date_to?: string
  note?: string
  note_is_null?: boolean
  page?: number
  page_size?: number
}

export interface QuizKnowledgePoint {
  is_import_default?: boolean
  id: number
  library_id: number
  module_id: number
  name: string
  normalized_name: string
  description: string | null
  status: QuizContentStatus
  system_kind: 'none' | 'uncategorized'
  sort_order: number
  lock_version: number
  question_count: number
  disabled_at: string | null
  deleted_at: string | null
  restore_until: string | null
  created_at: string
  updated_at: string
}

export interface QuizModule {
  is_import_default?: boolean
  id: number
  library_id: number
  name: string
  normalized_name: string
  description: string | null
  status: QuizContentStatus
  system_kind: 'none' | 'pending_organization'
  sort_order: number
  lock_version: number
  question_count: number
  /** quiz023：直挂模块（无知识点）的题目数。 */
  direct_question_count: number
  disabled_at: string | null
  deleted_at: string | null
  restore_until: string | null
  knowledge_points: QuizKnowledgePoint[]
  created_at: string
  updated_at: string
}

export interface QuizContentTree {
  library_id: number
  modules: QuizModule[]
}

export interface QuizModuleCreate {
  library_id: number
  name: string
  description?: string | null
  sort_order?: number
}

export interface QuizModuleUpdate {
  lock_version: number
  name?: string
  description?: string | null
  sort_order?: number
}

export interface QuizKnowledgePointCreate {
  module_id: number
  name: string
  description?: string | null
  sort_order?: number
}

export interface QuizKnowledgePointUpdate {
  lock_version: number
  module_id?: number
  name?: string
  description?: string | null
  sort_order?: number
}

export interface QuizV2Question {
  import_default_ownership?: boolean
  id: number
  category_id: number | null
  library_id: number
  /** quiz023：知识点可选（模块直挂题为 null）。 */
  knowledge_point_id: number | null
  module_id: number | null
  question_type: QuestionType
  status: QuestionStatus | 'deleted'
  question_text: string
  normalized_question_text: string
  options: Record<string, string> | null
  correct_answer: Answer | null
  explanation: string | null
  image_urls: string[]
  option_image_urls: Record<string, string>
  score: number | null
  tags: string[]
  ever_published: boolean
  published_at: string | null
  disabled_at: string | null
  deleted_at: string | null
  restore_until: string | null
  current_revision_id: number | null
  current_revision_no: number | null
  pending_revision_id: number | null
  pending_revision_no: number | null
  has_pending_revision: boolean
  lock_version: number
  created_by: number
  updated_by: number
  created_at: string
  updated_at: string
}

export interface QuizQuestionRevision {
  id: number
  question_id: number
  revision_no: number
  status: 'draft' | 'published' | 'superseded' | 'discarded'
  question_type: QuestionType
  question_text: string
  normalized_question_text: string
  options: Record<string, string> | null
  correct_answer: Answer | null
  explanation: string | null
  image_urls: string[]
  option_image_urls: Record<string, string>
  published_at: string | null
  created_by: number | null
  created_at: string
}

export interface QuizV2QuestionCreate {
  /** quiz023：知识点或模块二选一（模块直挂）。 */
  knowledge_point_id?: number
  module_id?: number
  question_type: QuestionType
  question_text: string
  options?: Record<string, string> | null
  correct_answer?: Answer | null
  explanation?: string | null
  image_urls?: string[]
  option_image_urls?: Record<string, string>
  score?: number | null
  tags?: string[]
}

export interface QuizV2QuestionUpdate {
  lock_version: number
  knowledge_point_id?: number
  module_id?: number
  question_type?: QuestionType
  question_text?: string
  options?: Record<string, string> | null
  correct_answer?: Answer | null
  explanation?: string | null
  image_urls?: string[]
  option_image_urls?: Record<string, string>
  score?: number | null
  tags?: string[] | null
}

export interface QuizV2QuestionFilter {
  import_default_ownership?: boolean
  unavailable_ownership?: boolean
  library_id?: number
  module_id?: number
  knowledge_point_id?: number
  question_id?: number
  question_type?: QuestionType
  status?: QuestionStatus | 'deleted'
  keyword?: string
  include_deleted?: boolean
  page?: number
  page_size?: number
}

export interface Category {
  id: number
  name: string
  normalized_name: string
  parent_id: number | null
  depth: number
  description: string | null
  status: CategoryStatus
  sort_order: number
  ever_had_question: boolean
  lock_version: number
  created_by: number
  updated_by: number
  created_at: string
  updated_at: string
  children?: Category[]
}

export interface CategoryCreate {
  name: string
  parent_id?: number | null
  description?: string | null
  sort_order?: number
}

export interface CategoryUpdate {
  lock_version: number
  name?: string
  parent_id?: number | null
  description?: string | null
  sort_order?: number
}

export interface CategoryStatusUpdate {
  status: CategoryStatus
  lock_version: number
}

export interface CategoryImpactQuery {
  action: CategoryImpactAction
  target_parent_id?: number | null
}

export interface CategoryImpact {
  category_id: number
  action: CategoryImpactAction
  target_parent_id: number | null
  descendant_category_count: number
  draft_question_count: number
  published_question_count: number
  disabled_question_count: number
  affected_new_pool_question_count: number
  history_snapshot_affected: false
  can_execute: boolean
  blocking_reasons: string[]
  calculated_at: string
}

export interface Question {
  id: number
  category_id: number
  question_type: QuestionType
  status: QuestionStatus
  question_text: string
  normalized_question_text: string
  options: Record<string, string> | null
  correct_answer: Answer | null
  explanation: string | null
  image_urls: string[]
  option_image_urls: Record<string, string>
  ever_published: boolean
  published_at: string | null
  disabled_at: string | null
  lock_version: number
  created_by: number
  updated_by: number
  created_at: string
  updated_at: string
}

export interface QuestionCreate {
  category_id: number
  question_type: QuestionType
  question_text: string
  options?: Record<string, string> | null
  correct_answer?: Answer | null
  explanation?: string | null
  image_urls?: string[]
  option_image_urls?: Record<string, string>
}

export interface QuestionUpdate {
  lock_version: number
  category_id?: number
  question_type?: QuestionType
  question_text?: string
  options?: Record<string, string> | null
  correct_answer?: Answer | null
  explanation?: string | null
  image_urls?: string[]
  option_image_urls?: Record<string, string>
}

export interface VersionRequest {
  lock_version: number
}

export interface BatchTarget {
  question_id: number
  lock_version: number
}

export interface BatchRequest {
  items: BatchTarget[]
}

export interface BatchItemError {
  question_id: number
  code: number
  field: string | null
  message: string
}

export interface BatchResponse {
  succeeded: boolean
  updated_count: number
  errors: BatchItemError[]
}

export interface QuestionStats {
  question_id: number
  practice_first_attempts: number
  practice_first_correct: number
  practice_first_accuracy: number
  exam_answers: number
  exam_correct: number
  exam_accuracy: number
  aggregated_through: string | null
}

export interface StatsOverview {
  calculated_at: string
  aggregated_through: string | null
  library_count: number
  draft_library_count: number
  published_library_count: number
  suspended_library_count: number
  archived_library_count: number
  module_count: number
  active_module_count: number
  disabled_module_count: number
  knowledge_point_count: number
  active_knowledge_point_count: number
  disabled_knowledge_point_count: number
  question_count: number
  draft_question_count: number
  published_question_count: number
  disabled_question_count: number
  practice_session_count: number
  practice_first_attempts: number
  practice_first_correct: number
  practice_first_accuracy: number
  completed_exam_count: number
  timed_out_exam_count: number
  exam_answers: number
  exam_correct: number
  exam_accuracy: number
}

export interface QuestionStatsListItem extends QuestionStats {
  question_text: string
  library_id: number
  library_name: string
  module_id: number
  module_name: string
  /** quiz023：模块直挂题无知识点。 */
  knowledge_point_id: number | null
  knowledge_point_name: string | null
  question_type: QuestionType
  status: StatsQuestionStatus
}

export interface StatsQuestionFilter {
  library_id?: number
  module_id?: number
  knowledge_point_id?: number
  question_type?: QuestionType
  status?: StatsQuestionStatus
  include_deleted?: boolean
  keyword?: string
  sort?: 'updated_at' | 'practice_first_attempts' | 'practice_wrong_count'
  order?: 'asc' | 'desc'
  page?: number
  page_size?: number
}

export interface DailyStatsItem {
  date: string
  practice_attempts: number
  active_users: number
}

export interface UserStatsListItem {
  user_id: number
  nickname: string | null
  name?: string | null
  name_source?: 'declared' | 'realname' | 'none'
  phone: string | null
  practice_total_attempts: number
  practice_first_attempts: number
  practice_first_correct: number
  practice_answered_questions: number
  checkin_days: number
  consecutive_days: number
}

export interface StudentStatsItem {
  user_id: number
  name: string | null
  name_source: 'declared' | 'realname' | 'none'
  phone: string | null
  practice_total_attempts: number
  practice_first_attempts: number
  practice_first_correct: number
  practice_first_accuracy: number
  practice_answered_questions: number
  practice_active_days: number
  practice_last_at: string | null
  exam_count: number
  exam_average_score: number | null
  exam_high_score: number | null
  exam_low_score: number | null
  exam_pass_count: number
  exam_pass_rate: number | null
  exam_last_at: string | null
  /** 选批次（激活码备注）时才有值：该生在本批使用的码与兑换时间。 */
  activation_code?: string | null
  redeemed_at?: string | null
}

export interface UserPracticeDay {
  date: string
  attempts: number
  correct: number
  accuracy: number
}

export interface UserExamRound {
  exam_id: number
  status: 'in_progress' | 'completed' | 'timed_out' | 'abandoned'
  started_at: string
  settled_at: string | null
  question_count: number
  correct_count: number | null
  wrong_count: number | null
  unanswered_count: number | null
  score: number | null
}

export interface UserPracticeStats {
  user_id: number
  library_id: number
  date_from: string
  date_to: string
  total_attempts: number
  answered_questions: number
  first_attempts: number
  first_correct: number
  first_accuracy: number
  active_days: number
  daily: UserPracticeDay[]
  exam_rounds: UserExamRound[]
  exam_settled_count: number
  exam_average_score: number | null
  exam_highest_score: number | null
  exam_latest_score: number | null
}

export interface QuizImageUpload {
  object_key: string
  upload_url: string
  public_url: string
  content_type: string
  expires_at: string
}

export interface QuestionFilter {
  category_id?: number
  include_descendants?: boolean
  question_type?: QuestionType
  status?: QuestionStatus
  keyword?: string
  page?: number
  page_size?: number
}

export interface CsvImportMetadata {
  filename: string
  size_bytes: number
}

export interface ImportQuestion {
  category_path?: string[]
  module_name?: string | null
  knowledge_point_name?: string | null
  question_type: QuestionType
  question_text: string
  options?: Record<string, string> | null
  correct_answer?: Answer | null
  explanation?: string | null
  image_urls?: string[]
  option_image_urls?: Record<string, string>
}

export interface JsonImportRequest {
  library_id?: number
  questions: ImportQuestion[]
}

export interface ImportFilter {
  library_id?: number
  status?: ImportStatus
  source_type?: ImportSourceType
  page?: number
  page_size?: number
}

export interface ImportJob {
  source_filename?: string | null
  id: number
  admin_id: number | null
  library_id?: number | null
  source_type: ImportSourceType
  status: ImportStatus
  source_size_bytes: number
  total_rows: number
  validated_rows: number
  created_count: number
  error_count: number
  heartbeat_at: string | null
  started_at: string | null
  finished_at: string | null
  retry_count: number
  error_message: string | null
  report_available: boolean
  lock_version: number
  validation_version: number
  impact_version: string | null
  missing_category_count: number
  affected_question_count: number
  confirmed_by: number | null
  confirmed_at: string | null
  execution_protected_until: string | null
  expires_at: string
  created_at: string
  updated_at: string
}

export interface ImportErrorItem {
  row: number | null
  question_index: number | null
  field: string | null
  error_code: string | null
  message: string
}

export interface ImportErrorFilter {
  field?: string
  page?: number
}

export interface ImportErrorPage {
  items: ImportErrorItem[]
  total: number
  page: number
  page_size: 50
  available_fields: string[]
  validation_version: number
}

export type ImportCategoryImpactNodeStatus = 'existing' | 'will_create' | 'blocked'

export interface ImportCategoryImpactNode {
  is_import_default?: boolean
  entity_status?: string | null
  entity_version?: number | null
  name: string
  path: string[]
  depth: number
  status: ImportCategoryImpactNodeStatus
  category_id: number | null
  direct_question_count: number
  subtree_question_count: number
  blocking_reasons: string[]
  children: ImportCategoryImpactNode[]
}

export interface ImportCategoryImpact {
  job_id: number
  status: ImportStatus
  tree: ImportCategoryImpactNode[]
  new_category_count: number
  reused_category_count: number
  affected_question_count: number
  blocking_reasons: string[]
  lock_version: number
  impact_version: string
  calculated_at: string
}

export interface ImportConfirmCategoriesRequest {
  lock_version: number
  impact_version: string
}

export interface ImportCancelRequest {
  lock_version: number
}

export interface SignedUrl {
  url: string
  expires_at: string
}

export interface AuditFilter {
  admin_id?: number
  action?: string
  object_type?: string
  object_id?: number
  result?: 'succeeded' | 'failed'
  request_id?: string
  start_at?: string
  end_at?: string
  page?: number
  page_size?: number
}

export interface AuditFieldChange {
  before: JsonValue
  after: JsonValue
}

export interface AuditLog {
  id: number
  actor_type: 'admin' | 'system'
  admin_id: number | null
  admin_name: string | null
  permission: string | null
  request_id: string | null
  ip_address: string | null
  action: string
  object_type: string
  object_id: number | null
  result: 'succeeded' | 'failed'
  changed_fields: Record<string, AuditFieldChange> | null
  target_ids: number[] | null
  error_summary: string | null
  created_at: string
}

export interface QuizTaskMetric {
  name: string
  runs: number
  successes: number
  failures: number
  failure_count: number
  retries: number
  retry_count: number
  total_runtime_seconds: number
  runtime_seconds: number
  last_runtime_seconds: number | null
  last_started_at: string | null
  last_finished_at: string | null
  last_heartbeat_at: string | null
  last_error: string | null
  last_error_type: string | null
  queue_depth: number
  did_work: boolean
}

export interface QuizTaskSnapshot {
  source: 'process' | 'redis' | 'disabled' | 'unavailable'
  heartbeat_at: string | null
  processors: Record<string, QuizTaskMetric>
  signals: {
    ready: boolean
    stale: boolean
    heartbeat_age_seconds: number | null
    total_queue_depth: number
    total_failures: number
    stuck_processors: string[]
    stats_lag_seconds: number | null
    stats_lagging: boolean
    exam_timeout_queue_depth: number
    oss_cleanup_queue_depth: number
  }
}

export interface QuizTaskProbe {
  endpoint: 'health' | 'ready'
  http_status: number
  code: number
  status: string
  checks: Record<string, string>
  quiz_tasks: QuizTaskSnapshot
}

export const QUESTION_OPTION_KEYS = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H'] as const
export type QuestionOptionKey = (typeof QUESTION_OPTION_KEYS)[number]

export function answerToArray(answer: Answer | null | undefined): string[] {
  // Multiple-choice answers in the frozen admin contract are arrays.  Do not
  // split a legacy "AC" string here: accepting that shape would hide an old
  // runtime response instead of exposing the contract mismatch.
  if (Array.isArray(answer) && answer.every((item) => typeof item === 'string')) return answer
  return []
}

export function answerToPayload(answer: unknown, type: QuestionType): Answer | null {
  if (answer == null || answer === '') return null
  if (type === 'multiple_choice' || type === 'uncertain_choice') {
    if (!Array.isArray(answer)) return null
    if (answer.length === 0) return null
    return Array.from(new Set(answer.map(String))).sort() as AnswerKey[]
  }
  if (type === 'fill_blank') {
    if (!Array.isArray(answer)) return null
    return (answer as unknown[]).map((group) => {
      if (!Array.isArray(group)) return [String(group)]
      const seen = new Set<string>()
      const candidates: string[] = []
      for (const candidate of group) {
        const text = String(candidate)
        if (text.trim() && !seen.has(text)) {
          seen.add(text)
          candidates.push(text)
        }
      }
      return candidates
    }).filter((group) => group.length > 0)
  }
  if (type === 'essay') {
    return String(answer).trim() || null
  }
  return (Array.isArray(answer) ? answer[0] ?? null : String(answer)) as AnswerKey | null
}

export function isFillBlankAnswer(answer: Answer | null | undefined): answer is FillBlankAnswer {
  return Array.isArray(answer) && answer.length > 0 && answer.every(
    (group) => Array.isArray(group) && group.every((item) => typeof item === 'string'),
  )
}

export function formatAnswerForDisplay(answer: Answer | null | undefined): string {
  if (answer == null) return '-'
  if (isFillBlankAnswer(answer)) {
    return answer
      .map((group, index) => `空${index + 1}: ${group.join(' / ')}`)
      .join('；')
  }
  if (Array.isArray(answer)) return answer.join(', ')
  return String(answer)
}

export const QUESTION_TYPE_LABELS: Record<QuestionType, string> = {
  single_choice: '单选题',
  multiple_choice: '多选题',
  uncertain_choice: '不定项选择题',
  judge: '判断题',
  fill_blank: '填空题',
  essay: '问答题',
  matching: '配对题',
  ordering: '排序题',
}

export function countFillBlankPlaceholders(questionText: string): number {
  const matches = questionText.match(/_{4,}/g)
  return matches ? matches.length : 0
}

export interface AdminQuizReviewListItem {
  exam_id: number
  user_id: number
  status: 'completed' | 'timed_out'
  review_status: 'pending' | 'in_progress' | 'recalled'
  review_locked_by: number | null
  question_count: number
  submitted_at: string | null
  timed_out_at: string | null
}

export interface AdminQuizReviewQuestion {
  exam_question_id: number
  position: number
  question_text: string
  reference_answer: string
  explanation: string
  image_urls: string[]
  user_answer: string | null
  answered: boolean
  verdict: ReviewVerdict | null
  comment: string | null
}

export interface AdminQuizReviewDetail {
  exam_id: number
  user_id: number
  status: 'completed' | 'timed_out'
  review_status: 'pending' | 'in_progress' | 'recalled'
  question_count: number
  submitted_at: string | null
  timed_out_at: string | null
  questions: AdminQuizReviewQuestion[]
}

export interface AdminQuizReviewClaimResponse {
  exam_id: number
  review_status: ReviewStatus
  review_locked_by: number | null
}

export interface AdminQuizReviewCompleteResponse {
  exam_id: number
  review_status: 'completed'
  score: number
  correct_count: number
  partial_count: number
  wrong_count: number
  unanswered_count: number
}

export interface AdminQuizReviewVerdictItem {
  exam_question_id: number
  verdict: ReviewVerdict
  comment?: string | null
}
