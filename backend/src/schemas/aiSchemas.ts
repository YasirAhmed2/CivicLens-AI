import { z } from 'zod';
import {
  CIVIC_CATEGORIES,
  COMPLAINT_STATUSES,
  DEPARTMENTS,
  SEVERITY_LEVELS,
} from '../types/civic.js';

export const CivicCategorySchema = z.enum(CIVIC_CATEGORIES);
export const SeverityLevelSchema = z.enum(SEVERITY_LEVELS);
export const ComplaintStatusSchema = z.enum(COMPLAINT_STATUSES);
export const DepartmentSchema = z.enum(DEPARTMENTS);

export const PublicDangerLevelSchema = z.enum([
  'Low',
  'Moderate',
  'Elevated',
  'Severe',
]);

export const RawGeminiVisualAnalysisSchema = z.object({
  is_civic_relevant: z.boolean(),
  detected_subject: z.string().trim().min(2).max(200),
  relevance_reason: z.string().trim().min(5).max(800),
  issue_title: z.string().trim().min(3).max(160),
  category: CivicCategorySchema,
  description: z.string().trim().min(10).max(2500),
  visual_evidence: z.array(z.string().trim().min(1)).default([]),
  uncertain_observations: z.array(z.string().trim().min(1)).default([]),
  severity: SeverityLevelSchema,
  confidence: z.number().min(0).max(1),
  potential_impact: z.string().trim().min(5).max(1000),
  recommended_action: z.string().trim().min(5).max(1000),
  department: DepartmentSchema,
  requires_human_review: z.boolean(),
  risk_signals: z.object({
    visible_severity_indicators: z.array(z.string().trim().min(1)).default([]),
    public_danger_level: PublicDangerLevelSchema,
    accessibility_impact: z.string().trim().min(3).max(500),
    citizen_reported_impact: z.string().trim().min(3).max(500),
    uncertainty_factors: z.array(z.string().trim().min(1)).default([]),
    rationale: z.string().trim().min(5).max(800).optional(),
  }),
});

export type RawGeminiVisualAnalysis = z.infer<typeof RawGeminiVisualAnalysisSchema>;

export const RawGeminiAudioAnalysisSchema = z.object({
  original_language: z.enum([
    'Urdu',
    'English',
    'Mixed (Urdu/English)',
    'Other',
  ]),
  transcript_or_summary: z.string().trim().min(3).max(3000),
  complaint_description: z.string().trim().min(5).max(2500),
  issue_category: CivicCategorySchema,
  mentioned_location: z.string().trim().max(300).nullable(),
  public_impact: z.string().trim().min(3).max(1000),
  additional_details: z.array(z.string().trim().min(1)).default([]),
  confidence: z.number().min(0).max(1),
  uncertain_observations: z.array(z.string().trim().min(1)).default([]),
  requires_human_review: z.boolean(),
});

export type RawGeminiAudioAnalysis = z.infer<typeof RawGeminiAudioAnalysisSchema>;

export const RawGeminiAudioComplaintCombinedSchema =
  RawGeminiVisualAnalysisSchema.extend({
    audio_extraction: RawGeminiAudioAnalysisSchema.optional().nullable(),
  });

export const StoredAiAnalysisSchema = z.object({
  is_civic_relevant: z.boolean().default(true),
  detected_subject: z.string().trim().max(200).optional().default(''),
  relevance_reason: z.string().trim().max(800).optional().default(''),
  issue_title: z.string().trim().min(3).max(160),
  category: CivicCategorySchema,
  description: z.string().trim().min(5).max(2500),
  visual_evidence: z.array(z.string()),
  uncertain_observations: z.array(z.string()),
  severity: SeverityLevelSchema,
  confidence: z.number().min(0).max(1),
  potential_impact: z.string().trim().min(3).max(1000),
  recommended_action: z.string().trim().min(3).max(1000),
  department: DepartmentSchema,
  requires_human_review: z.boolean(),
  risk_assessment: z.object({
    visible_severity_indicators: z.array(z.string()),
    public_danger_level: PublicDangerLevelSchema,
    accessibility_impact: z.string(),
    citizen_reported_impact: z.string(),
    uncertainty_factors: z.array(z.string()),
    confidence: z.number().min(0).max(1),
    provisional_priority: SeverityLevelSchema,
    raw_model_severity: SeverityLevelSchema,
    guardrail_applied: z.boolean(),
    guardrail_note: z.string().nullable(),
    score: z.number().min(0).max(100),
  }),
  audio_extraction: RawGeminiAudioAnalysisSchema.optional().nullable(),
  model_used: z.string(),
  analyzed_at: z.string(),
});

export const CreateComplaintSchema = z.object({
  title: z.string().trim().min(3, 'Issue title must be at least 3 characters').max(180),
  description: z.string().trim().min(10, 'Description must be at least 10 characters').max(4000),
  category: CivicCategorySchema.optional(),
  priority: SeverityLevelSchema.optional(),
  department: DepartmentSchema.optional(),
  location: z.string().trim().min(3, 'Location is required').max(300),
  latitude: z.coerce.number().min(-90).max(90).nullable().optional(),
  longitude: z.coerce.number().min(-180).max(180).nullable().optional(),
  ai_analysis: StoredAiAnalysisSchema.nullable().optional(),
});

export const UpdateComplaintSchema = z.object({
  title: z.string().trim().min(3).max(180).optional(),
  description: z.string().trim().min(5).max(4000).optional(),
  location: z.string().trim().min(3).max(300).optional(),
  category: CivicCategorySchema.optional(),
  priority: SeverityLevelSchema.optional(),
  department: DepartmentSchema.optional(),
  status: ComplaintStatusSchema.optional(),
  internal_notes: z.string().max(4000).optional(),
});

export const AssistantChatSchema = z.object({
  message: z.string().trim().min(1, 'Message cannot be empty').max(2000),
  includeSample: z.boolean().default(true),
  history: z
    .array(
      z.object({
        role: z.enum(['user', 'assistant']),
        content: z.string().min(1).max(4000),
      }),
    )
    .max(16)
    .default([]),
});
