export const USER_ROLES = ['CITIZEN', 'ADMIN'] as const;
export type UserRole = (typeof USER_ROLES)[number];

export const ACCOUNT_STATUSES = ['active', 'suspended'] as const;
export type AccountStatus = (typeof ACCOUNT_STATUSES)[number];

export interface AuthUser {
  id: number;
  full_name: string;
  email: string;
  role: UserRole;
  account_status: AccountStatus;
  created_at: string;
  updated_at: string;
}

export const CIVIC_CATEGORIES = [
  'Road Infrastructure',
  'Waste Management',
  'Water Supply',
  'Drainage',
  'Street Lighting',
  'Public Infrastructure',
  'Other',
] as const;

export type CivicCategory = (typeof CIVIC_CATEGORIES)[number];

export const SEVERITY_LEVELS = ['Critical', 'High', 'Medium', 'Low'] as const;
export type SeverityLevel = (typeof SEVERITY_LEVELS)[number];

export const COMPLAINT_STATUSES = [
  'Submitted',
  'Under Review',
  'Assigned',
  'In Progress',
  'Resolved',
  'Rejected',
] as const;
export type ComplaintStatus = (typeof COMPLAINT_STATUSES)[number];

export const DEPARTMENTS = [
  'Road Maintenance',
  'Sanitation Department',
  'Water Management',
  'Drainage Department',
  'Electrical Maintenance',
  'General Maintenance',
  'General Municipal Services',
] as const;
export type Department = (typeof DEPARTMENTS)[number];

export type AiStatus = 'analyzed' | 'pending_review' | 'not_analyzed';
export type AiDecisionStatus = 'pending' | 'confirmed' | 'overridden';
export type DuplicateLinkStatus =
  | 'pending'
  | 'confirmed_duplicate'
  | 'linked_related'
  | 'dismissed';

export interface RiskFactorBreakdown {
  visible_severity_indicators: string[];
  public_danger_level: 'Low' | 'Moderate' | 'Elevated' | 'Severe';
  accessibility_impact: string;
  citizen_reported_impact: string;
  uncertainty_factors: string[];
  confidence: number;
  provisional_priority: SeverityLevel;
  raw_model_severity: SeverityLevel;
  guardrail_applied: boolean;
  guardrail_note: string | null;
  score: number;
}

export interface AudioExtraction {
  original_language: 'Urdu' | 'English' | 'Mixed (Urdu/English)' | 'Other';
  transcript_or_summary: string;
  complaint_description: string;
  issue_category: CivicCategory;
  mentioned_location: string | null;
  public_impact: string;
  additional_details: string[];
  confidence: number;
  uncertain_observations: string[];
  requires_human_review: boolean;
  model_used?: string;
  analyzed_at?: string;
}

export interface ImageRejectionDetails {
  is_civic_relevant: boolean;
  detected_subject: string;
  relevance_reason: string;
  confidence: number;
  model_used?: string;
}

export interface StructuredCivicAnalysis {
  is_civic_relevant: boolean;
  detected_subject: string;
  relevance_reason: string;
  issue_title: string;
  category: CivicCategory;
  description: string;
  visual_evidence: string[];
  uncertain_observations: string[];
  severity: SeverityLevel;
  confidence: number;
  potential_impact: string;
  recommended_action: string;
  department: Department;
  requires_human_review: boolean;
  risk_assessment: RiskFactorBreakdown;
  audio_extraction?: AudioExtraction | null;
  model_used: string;
  analyzed_at: string;
}

export interface IntelligentPriorityResult {
  priority_level: SeverityLevel;
  score: number;
  explanation: string;
  supporting_evidence: string[];
  recommended_next_action: string;
  factors: {
    physical_danger: number;
    related_reports_count: number;
    related_reports_points: number;
    accessibility_impact: number;
    infrastructure_damage: number;
    citizen_urgency: number;
    visual_confidence: number;
  };
  guardrail_applied: boolean;
  guardrail_note: string | null;
}

export interface DuplicateCandidate {
  id: number;
  source_complaint_id: number;
  target_complaint_id: number;
  target_ticket_id: string;
  target_title: string;
  target_category: string;
  target_priority: SeverityLevel;
  target_status: ComplaintStatus;
  target_location: string;
  target_is_sample: boolean;
  similarity_score: number;
  text_similarity: number;
  geo_distance_km: number | null;
  category_match: boolean;
  embedding_method: 'gemini_embedding' | 'lexical_fallback';
  status: DuplicateLinkStatus;
  decided_by: string | null;
  decision_note: string | null;
  created_at: string;
  updated_at: string;
}

export interface DepartmentRule {
  id: number;
  name: string;
  category_rule: CivicCategory | null;
  description: string;
  sla_hours: number;
  active: boolean;
  created_at: string;
  updated_at: string;
}

export interface RoutingRecommendation {
  recommended_department: string;
  rule_matched: DepartmentRule | null;
  rationale: string;
  sla_hours: number;
}

export interface StatusHistoryRecord {
  id: number;
  complaint_id: number;
  from_status: string | null;
  to_status: string;
  changed_by: string;
  note: string;
  created_at: string;
}

export interface AuditLogRecord {
  id: number;
  complaint_id: number | null;
  action_type: string;
  actor_type: 'ai' | 'admin' | 'citizen' | 'system';
  summary: string;
  details: Record<string, unknown> | null;
  created_at: string;
}

export interface ComplaintEvidenceRecord {
  id: number;
  complaint_id: number;
  evidence_type: 'image' | 'audio' | 'text';
  file_url: string | null;
  mime_type: string | null;
  original_name: string | null;
  extracted_text: string | null;
  created_at: string;
}

export interface ComplaintRecord {
  id: number;
  user_id: number | null;
  ticket_id: string;
  title: string;
  description: string;
  category: CivicCategory;
  priority: SeverityLevel;
  department: Department;
  status: ComplaintStatus;
  location: string;
  latitude: number | null;
  longitude: number | null;
  image_url: string | null;
  audio_url: string | null;
  ai_status: AiStatus;
  ai_analysis: StructuredCivicAnalysis | null;
  ai_recommended_department: string | null;
  ai_decision_status: AiDecisionStatus;
  priority_explanation: string | null;
  priority_supporting_evidence: string[];
  recommended_action: string | null;
  rejection_reason: string | null;
  resolved_at: string | null;
  parent_complaint_id: number | null;
  is_duplicate: boolean;
  internal_notes: string;
  is_sample: boolean;
  created_at: string;
  updated_at: string;
}

export interface ComplaintDetailPayload {
  complaint: ComplaintRecord;
  evidence: ComplaintEvidenceRecord[];
  duplicate_candidates: DuplicateCandidate[];
  routing_recommendation: RoutingRecommendation;
  status_history: StatusHistoryRecord[];
  audit_logs: AuditLogRecord[];
}

export interface IntelligenceClusterSummary {
  real_records_only: true;
  real_records_count: number;
  most_reported_categories: Array<{
    category: string;
    count: number;
    open_count: number;
  }>;
  repeated_areas: Array<{
    area_label: string;
    complaint_count: number;
    open_count: number;
    categories: string[];
    ticket_ids: string[];
    latitude: number | null;
    longitude: number | null;
  }>;
  similar_issue_groups: Array<{
    group_id: string;
    category: string;
    area_hint: string;
    reason: string;
    tickets: Array<{
      id: number;
      ticket_id: string;
      title: string;
      priority: SeverityLevel;
      status: string;
      location: string;
    }>;
  }>;
  top_departments: Array<{
    department: string;
    total_count: number;
    open_count: number;
    critical_high_count: number;
  }>;
  duplicate_links_summary: {
    pending: number;
    confirmed_duplicate: number;
    linked_related: number;
    dismissed: number;
  };
  department_rules: DepartmentRule[];
  duplicate_similarity_threshold: number;
}

export interface PaginationMeta {
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
}

export interface DashboardAnalyticsPayload {
  include_sample: boolean;
  dataset_counts: {
    real_count: number;
    sample_count: number;
  };
  kpis: {
    total_complaints: number;
    pending_complaints: number;
    high_and_critical_complaints: number;
    resolved_complaints: number;
    rejected_complaints: number;
    average_resolution_hours: number | null;
    resolved_timestamp_samples: number;
    resolution_time_note: string;
  };
  by_category: Array<{ category: CivicCategory; count: number }>;
  by_department: Array<{
    department: Department;
    total: number;
    pending: number;
    resolved: number;
    rejected: number;
  }>;
  by_status: Array<{ status: ComplaintStatus; count: number }>;
  by_priority: Array<{ priority: SeverityLevel; count: number }>;
  recent_complaints: ComplaintRecord[];
}

export interface DashboardMapPayload {
  include_sample: boolean;
  markers: Array<{
    id: number;
    ticket_id: string;
    title: string;
    category: CivicCategory;
    priority: SeverityLevel;
    status: ComplaintStatus;
    location: string;
    latitude: number;
    longitude: number;
    is_sample: boolean;
    created_at: string;
  }>;
  unlocated_complaints: Array<{
    id: number;
    ticket_id: string;
    title: string;
    category: CivicCategory;
    priority: SeverityLevel;
    status: ComplaintStatus;
    location: string;
    location_label: 'Location unavailable';
    is_sample: boolean;
    created_at: string;
  }>;
}

export interface DashboardStats {
  summary: {
    total: number;
    real_count: number;
    sample_count: number;
    open: number;
    critical_and_high: number;
    resolved: number;
  };
  by_category: Array<{ category: CivicCategory; count: number }>;
  by_priority: Array<{ priority: SeverityLevel; count: number }>;
  by_department: Array<{
    department: Department;
    total: number;
    open: number;
    resolved: number;
  }>;
  recent_complaints: ComplaintRecord[];
  geo_points: Array<{
    id: number;
    ticket_id: string;
    title: string;
    category: CivicCategory;
    priority: SeverityLevel;
    status: ComplaintStatus;
    location: string;
    latitude: number;
    longitude: number;
    is_sample: boolean;
  }>;
}

export interface AiHealthStatus {
  configured: boolean;
  model: string;
  timeout_ms: number;
  max_file_size_mb: number;
  supported_image_types: string[];
  supported_audio_types: string[];
  live_reachable: boolean | null;
  probe_message: string | null;
}

export interface AppSettings {
  show_sample_data: boolean;
  municipality_name: string;
  sla_critical_hours: number;
  sla_high_hours: number;
  sla_medium_hours: number;
  duplicate_similarity_threshold: number;
  ai_runtime: {
    gemini_configured: boolean;
    gemini_model: string;
    gemini_embedding_model?: string;
    ai_timeout_ms: number;
    max_file_size_mb: number;
  };
  database_stats: {
    total_records: number;
    sample_records: number;
    real_records: number;
  };
}

export interface CopilotToolTrace {
  name: string;
  args: Record<string, unknown>;
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: string;
  model_used?: string;
  tools_used?: CopilotToolTrace[];
}

export interface AdminNotificationRecord {
  id: number;
  complaint_id: number | null;
  ticket_id: string | null;
  notification_type:
    | 'priority_review'
    | 'duplicate_warning'
    | 'department_recommendation';
  severity: 'critical' | 'high' | 'info';
  title: string;
  message: string;
  acknowledged: boolean;
  acknowledged_by: string | null;
  acknowledged_at: string | null;
  created_at: string;
}

export interface DailyBriefingResponse {
  briefing: string;
  snapshot: Record<string, unknown>;
  model_used: string;
  generated_at: string;
}
