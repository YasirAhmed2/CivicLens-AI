import type {
  AdminNotificationRecord,
  AiHealthStatus,
  AppSettings,
  AudioExtraction,
  AuditLogRecord,
  AuthUser,
  CivicCategory,
  ComplaintDetailPayload,
  ComplaintRecord,
  ComplaintStatus,
  CopilotToolTrace,
  DailyBriefingResponse,
  DashboardAnalyticsPayload,
  DashboardMapPayload,
  DashboardStats,
  Department,
  DepartmentRule,
  DuplicateCandidate,
  DuplicateLinkStatus,
  ImageRejectionDetails,
  IntelligenceClusterSummary,
  IntelligentPriorityResult,
  PaginationMeta,
  RoutingRecommendation,
  SeverityLevel,
  StatusHistoryRecord,
  StructuredCivicAnalysis,
} from '../types/civic';

const API_BASE = (import.meta.env.VITE_API_BASE_URL as string | undefined) || '';

export class ApiError extends Error {
  status: number;
  code?: string;
  rejection?: ImageRejectionDetails;

  constructor(
    message: string,
    status: number,
    code?: string,
    rejection?: ImageRejectionDetails,
  ) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.rejection = rejection;
  }
}

export function resolveMediaUrl(relativePath: string | null): string | null {
  if (!relativePath) return null;
  if (relativePath.startsWith('http://') || relativePath.startsWith('https://')) {
    return relativePath;
  }
  return `${API_BASE}${relativePath}`;
}

async function requestJson<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(`${API_BASE}${path}`, {
    ...init,
    credentials: 'include',
  });
  let payload: unknown = null;
  try {
    payload = await response.json();
  } catch {
    payload = null;
  }

  if (!response.ok) {
    const errObj =
      payload && typeof payload === 'object'
        ? (payload as {
            error?: string;
            code?: string;
            rejection?: ImageRejectionDetails;
          })
        : {};
    throw new ApiError(
      errObj.error || `Request failed with status ${response.status}`,
      response.status,
      errObj.code,
      errObj.rejection,
    );
  }

  return payload as T;
}

export const civicApi = {
  register(payload: {
    full_name: string;
    email: string;
    password: string;
    confirm_password: string;
  }): Promise<{ user: AuthUser }> {
    return requestJson<{ user: AuthUser }>('/api/auth/register', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
  },

  login(payload: {
    email: string;
    password: string;
    remember_me?: boolean;
  }): Promise<{ user: AuthUser }> {
    return requestJson<{ user: AuthUser }>('/api/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
  },

  logout(): Promise<{ logged_out: boolean }> {
    return requestJson<{ logged_out: boolean }>('/api/auth/logout', {
      method: 'POST',
    });
  },

  getCurrentUser(): Promise<{ user: AuthUser }> {
    return requestJson<{ user: AuthUser }>('/api/auth/me');
  },

  getAiHealth(probe = false): Promise<AiHealthStatus> {
    return requestJson<AiHealthStatus>(
      `/api/ai/health${probe ? '?probe=true' : ''}`,
    );
  },

  analyzeImage(formData: FormData): Promise<{ analysis: StructuredCivicAnalysis }> {
    return requestJson<{ analysis: StructuredCivicAnalysis }>(
      '/api/ai/analyze-image',
      {
        method: 'POST',
        body: formData,
      },
    );
  },

  analyzeAudio(
    formData: FormData,
  ): Promise<{ audio_extraction: AudioExtraction }> {
    return requestJson<{ audio_extraction: AudioExtraction }>(
      '/api/ai/analyze-audio',
      {
        method: 'POST',
        body: formData,
      },
    );
  },

  analyzeComplaint(
    formData: FormData,
  ): Promise<{ analysis: StructuredCivicAnalysis }> {
    return requestJson<{ analysis: StructuredCivicAnalysis }>(
      '/api/ai/analyze-complaint',
      {
        method: 'POST',
        body: formData,
      },
    );
  },

  generateIntelligenceBrief(includeSample: boolean): Promise<{
    brief: string;
    model_used: string;
    generated_at: string;
  }> {
    return requestJson('/api/ai/intelligence-brief', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ includeSample }),
    });
  },

  sendAssistantMessage(params: {
    message: string;
    includeSample: boolean;
    history: Array<{ role: 'user' | 'assistant'; content: string }>;
  }): Promise<{
    reply: string;
    model_used: string;
    tools_used?: CopilotToolTrace[];
  }> {
    return requestJson('/api/ai/assistant', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(params),
    });
  },

  getNotifications(includeAcknowledged = false): Promise<{
    notifications: AdminNotificationRecord[];
    unacknowledged_count: number;
  }> {
    return requestJson(
      `/api/automation/notifications?includeAcknowledged=${includeAcknowledged ? 'true' : 'false'}`,
    );
  },

  acknowledgeNotification(
    id: number,
    acknowledgedBy?: string,
  ): Promise<{ notification: AdminNotificationRecord }> {
    return requestJson(`/api/automation/notifications/${id}/acknowledge`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ acknowledged_by: acknowledgedBy }),
    });
  },

  generateDailyBriefing(includeSample: boolean): Promise<DailyBriefingResponse> {
    return requestJson('/api/automation/daily-briefing', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ includeSample }),
    });
  },

  getDashboardAnalytics(includeSample = false): Promise<DashboardAnalyticsPayload> {
    return requestJson<DashboardAnalyticsPayload>(
      `/api/dashboard/analytics?includeSample=${includeSample ? 'true' : 'false'}`,
    );
  },

  getDashboardMap(includeSample = false): Promise<DashboardMapPayload> {
    return requestJson<DashboardMapPayload>(
      `/api/dashboard/map?includeSample=${includeSample ? 'true' : 'false'}`,
    );
  },

  getDashboardStats(includeSample = true): Promise<DashboardStats> {
    return requestJson<DashboardStats>(
      `/api/complaints/stats?includeSample=${includeSample ? 'true' : 'false'}`,
    );
  },

  listComplaints(filters?: {
    search?: string;
    category?: string;
    priority?: string;
    status?: string;
    department?: string;
    origin?: 'all' | 'real' | 'sample';
    sortBy?: string;
    sortOrder?: 'asc' | 'desc';
    page?: number;
    pageSize?: number;
  }): Promise<{ complaints: ComplaintRecord[]; pagination: PaginationMeta }> {
    const params = new URLSearchParams();
    if (filters?.search) params.set('search', filters.search);
    if (filters?.category && filters.category !== 'All') {
      params.set('category', filters.category);
    }
    if (filters?.priority && filters.priority !== 'All') {
      params.set('priority', filters.priority);
    }
    if (filters?.status && filters.status !== 'All') {
      params.set('status', filters.status);
    }
    if (filters?.department && filters.department !== 'All') {
      params.set('department', filters.department);
    }
    if (filters?.origin) params.set('origin', filters.origin);
    if (filters?.sortBy) params.set('sortBy', filters.sortBy);
    if (filters?.sortOrder) params.set('sortOrder', filters.sortOrder);
    if (filters?.page) params.set('page', String(filters.page));
    if (filters?.pageSize) params.set('pageSize', String(filters.pageSize));
    const qs = params.toString();
    return requestJson<{
      complaints: ComplaintRecord[];
      pagination: PaginationMeta;
    }>(`/api/complaints${qs ? `?${qs}` : ''}`);
  },

  updateComplaintStatus(
    id: number,
    payload: {
      status: ComplaintStatus;
      reason?: string;
      note?: string;
      changed_by?: string;
    },
  ): Promise<{
    complaint: ComplaintRecord;
    status_history: StatusHistoryRecord[];
    audit_logs: AuditLogRecord[];
  }> {
    return requestJson(`/api/complaints/${id}/status`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
  },

  getComplaint(id: string | number): Promise<ComplaintDetailPayload> {
    return requestJson<ComplaintDetailPayload>(`/api/complaints/${id}`);
  },

  createComplaint(formData: FormData): Promise<{
    complaint: ComplaintRecord;
    duplicate_candidates?: DuplicateCandidate[];
  }> {
    return requestJson('/api/complaints', {
      method: 'POST',
      body: formData,
    });
  },

  updateComplaint(
    id: number,
    updates: {
      title?: string;
      description?: string;
      location?: string;
      category?: CivicCategory;
      priority?: SeverityLevel;
      department?: Department;
      status?: ComplaintStatus;
      internal_notes?: string;
    },
  ): Promise<{
    complaint: ComplaintRecord;
    status_history?: StatusHistoryRecord[];
    audit_logs?: AuditLogRecord[];
  }> {
    return requestJson(`/api/complaints/${id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(updates),
    });
  },

  reanalyzeComplaint(id: number): Promise<{
    complaint: ComplaintRecord;
    audit_logs?: AuditLogRecord[];
  }> {
    return requestJson(`/api/complaints/${id}/reanalyze`, { method: 'POST' });
  },

  deleteComplaint(
    id: number,
    reason?: string,
  ): Promise<{ deleted: boolean; ticket_id?: string; reason?: string | null }> {
    return requestJson(`/api/complaints/${id}`, {
      method: 'DELETE',
      ...(reason
        ? {
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ reason }),
          }
        : {}),
    });
  },

  // Intelligence Engine endpoints
  scanDuplicates(payload: {
    complaint_id?: number;
    title?: string;
    description?: string;
    category?: CivicCategory;
    threshold?: number;
    includeSample?: boolean;
  }): Promise<{
    threshold: number;
    method: 'gemini_embedding' | 'lexical_fallback';
    matches: DuplicateCandidate[];
  }> {
    return requestJson('/api/intelligence/duplicates', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
  },

  resolveDuplicateLink(
    linkId: number,
    payload: {
      status: Exclude<DuplicateLinkStatus, 'pending'>;
      decision_note?: string;
    },
  ): Promise<{ duplicate_link: DuplicateCandidate }> {
    return requestJson(`/api/intelligence/duplicates/${linkId}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
  },

  evaluatePriority(payload: {
    complaint_id: number;
    persist?: boolean;
  }): Promise<{
    priority_assessment: IntelligentPriorityResult;
    audit_logs?: AuditLogRecord[];
  }> {
    return requestJson('/api/intelligence/priority', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
  },

  routeComplaint(payload: {
    complaint_id: number;
    action: 'recommend' | 'confirm' | 'override';
    department?: string;
    note?: string;
  }): Promise<{
    recommendation: RoutingRecommendation;
    complaint: ComplaintRecord;
    audit_logs?: AuditLogRecord[];
  }> {
    return requestJson('/api/intelligence/route', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
  },

  getIntelligenceSummary(): Promise<IntelligenceClusterSummary> {
    return requestJson<IntelligenceClusterSummary>('/api/intelligence/summary');
  },

  updateDepartmentRule(
    id: number,
    patch: Partial<{
      name: string;
      category_rule: CivicCategory | null;
      description: string;
      sla_hours: number;
      active: boolean;
    }>,
  ): Promise<{ departments: DepartmentRule[] }> {
    return requestJson(`/api/intelligence/departments/${id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(patch),
    });
  },

  getSettings(): Promise<AppSettings> {
    return requestJson<AppSettings>('/api/settings');
  },

  updateSettings(
    patch: Partial<{
      show_sample_data: boolean;
      municipality_name: string;
      sla_critical_hours: number;
      sla_high_hours: number;
      sla_medium_hours: number;
      duplicate_similarity_threshold: number;
    }>,
  ): Promise<AppSettings> {
    return requestJson<AppSettings>('/api/settings', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(patch),
    });
  },

  resetSampleData(): Promise<{
    restored_count: number;
    settings: AppSettings;
  }> {
    return requestJson('/api/settings/sample-data/reset', { method: 'POST' });
  },

  clearSampleData(): Promise<{
    deleted_count: number;
    settings: AppSettings;
  }> {
    return requestJson('/api/settings/sample-data', { method: 'DELETE' });
  },
};
