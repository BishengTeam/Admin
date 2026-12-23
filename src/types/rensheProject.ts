export interface RensheCommitmentTemplate {
  filename: string
  sha256: string
  original_filename?: string
  size_bytes?: number
  content_type?: string
}

export interface RensheProjectConfig {
  selection_id?: string | null
  rule_profile?: Partial<RensheCombination>
  occupation_name: string
  occupation_code: string
  skill_level: string
  export_skill_level: string
  exam_types: string[]
  application_types: string[]
  qualification_rule: string
  education_levels: string[]
  form_fields: string[]
  materials: Array<{ kind: string; name: string; required: boolean; extensions: string[]; max_count: number }>
  export_template: string
  field_mapping: Record<string, string>
  attachment_layout: string
  institution_types?: string[]
  reporting_policy?: {
    contract_version?: number
    version?: string
    confirmed_by_client?: boolean
    commitment_template?: RensheCommitmentTemplate
    attachment_names?: Record<string, string>
    export_values?: Record<string, string>
    employment_reporting?: { confirmed?: boolean; date_rule?: string | null; years_rule?: string | null; allow_zero_years?: boolean | null }
  }
  commitment_template?: RensheCommitmentTemplate | null
}

export interface RensheExportInstructions {
  registration_template: string
  work_template: string
  work_description: string
  directory_note: string
  portrait_note: string
  file_tree: string
  example_paths: string[]
  columns: Array<{ column: number; header: string; source: string }>
}

export interface RensheAdmissionRequirements {
  rule_profile?: Partial<RensheCombination>
  review_checks?: Record<string, string>
  scope: {
    occupation_name: string
    occupation_code: string
    skill_level: string
    export_skill_level: string
    application_types: string[]
    exam_types: string[]
    qualification_rule: string
  }
  form_sections: string[]
  education_options: Array<{ value: string; label: string }>
  institution_types: Array<{ value: string; label: string }>
  materials: Array<{
    kind: string
    name: string
    required: boolean
    extensions: string[]
    max_count: number
    max_size_bytes: number
  }>
  notes: string[]
}

export interface RensheProject {
  commitment_template?: RensheCommitmentTemplate | null
  commitment_template_error?: string | null
  id: number
  code: string
  chinese_name: string
  description: string | null
  home_cover_url: string | null
  status: 'draft' | 'available' | 'disabled' | 'archived'
  config_id: number | null
  version: number
  config: RensheProjectConfig
  admission_requirements?: RensheAdmissionRequirements
  export_instructions?: RensheExportInstructions | null
  validation_errors: string[]
  batch_count: number
  review_notices?: string[]
  options?: RensheProjectOption[]
}

export interface RensheProjectOption {
  config_id: number | null
  selection_id?: string | null
  skill_level: string
  export_skill_level: string
  application_types: string[]
  exam_types: string[]
  config: RensheProjectConfig
  admission_requirements: RensheAdmissionRequirements
  export_instructions?: RensheExportInstructions | null
  validation_errors: string[]
}

export interface RensheProjectWrite {
  selection_id?: string
  selection_ids?: string[]
  chinese_name: string
  description?: string | null
  home_cover_url?: string | null
  status: RensheProject['status']
  occupation_code?: string
  skill_level?: string
  commitment_template?: RensheProjectConfig['commitment_template']
  config?: RensheProjectConfig | null
  expected_version?: number
}

export interface RensheCapabilities {
  combinations?: RensheCombination[]
  supported_programs?: Array<{
    occupation_name: string
    occupation_code: string
    skill_level: string
    export_skill_level: string
    config: RensheProjectConfig
    admission_requirements: RensheAdmissionRequirements
  }>
  default_config: RensheProjectConfig
  templates: Record<string, { label: string; columns: string[] }>
  material_names: Record<string, string>
  form_fields: string[]
  qualification_rules: Record<string, string>
  institution_types?: Record<string, string>
  review_checks?: Record<string, string>
  reporting_contract?: { education_labels: Record<string, string>; application_condition: string }
  admission_requirements?: RensheAdmissionRequirements
  export_instructions?: RensheExportInstructions
}

export interface RensheOccupationMaterial {
  kind: string
  name: string
  required: boolean
  extensions: string[]
  max_bytes: number
  max_count: number
}

export interface RensheOccupationCheck {
  key: string
  label: string
  description: string
}

export interface RensheOccupationPath {
  id?: number
  grade: number
  application_type: string
  path_key: string
  label?: string
  qualification_rule?: string
  condition_text: string
  export_condition_text?: string | null
  materials: RensheOccupationMaterial[]
  review_checks: RensheOccupationCheck[]
  enabled: boolean
}

export interface RensheOccupation {
  id: number
  key: string
  occupation_title: string
  occupation_name: string
  official_code: string
  related_majors: string
  related_occupations: string
  institution_types: string[]
  status: 'draft' | 'available' | 'disabled'
  ever_available: boolean
  identity_locked: boolean
  sort_order: number
  paths: RensheOccupationPath[]
}

export interface RensheOccupationTemplatePath extends RensheOccupationPath {
  grade: number
  application_type: string
  path_key: string
  label: string
  qualification_rule: string
}

export interface RensheOccupationTemplates {
  grades: Array<{ value: number; label: string }>
  application_types: string[]
  paths: RensheOccupationTemplatePath[]
  material_specs: Array<{ kind: string; name: string; extensions: string[]; max_bytes: number }>
  institution_types: Array<{ value: string; label: string }>
}

export interface RensheCombination {
  admission_paths?: Array<{ id: string; type?: string; condition_index?: number; condition: string; material_kinds: string[]; work?: boolean; skill?: boolean; title?: boolean; education?: boolean; years: number }>
  review_checks?: Record<string, string>
  export_instructions?: RensheExportInstructions | null
  adaptation_status?: '已适配' | '待开发' | '待业务确认' | '待联调'
  institution_types?: string[]
  official_code?: string
  level_label?: string
  status?: string
  selection_id: string
  occupation_key: string
  occupation_title: string
  occupation_name: string
  occupation_code: string
  grade: number
  skill_level: string
  export_skill_level: string
  application_type: string
  implementation_ready?: boolean
  reporting_confirmed?: boolean
  adapted: boolean
  missing: string[]
  source_conditions: string[]
  sources: string[]
  related_majors: string
  related_occupations: string
  project_limits: string[]
  config: RensheProjectConfig
  admission_requirements: RensheAdmissionRequirements
}
