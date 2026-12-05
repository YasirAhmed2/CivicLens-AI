import {
  createPartFromFunctionResponse,
  GoogleGenAI,
  Type,
  type Content,
  type FunctionDeclaration,
  type Schema,
} from '@google/genai';
import { env, isGeminiConfigured } from '../config/env.js';
import {
  executeAuthorizedCopilotTool,
  generateDailyBriefingData,
} from './copilotToolsService.js';
import {
  RawGeminiAudioAnalysisSchema,
  RawGeminiAudioComplaintCombinedSchema,
  RawGeminiVisualAnalysisSchema,
  type RawGeminiAudioAnalysis,
} from '../schemas/aiSchemas.js';
import {
  CIVIC_CATEGORIES,
  DEPARTMENTS,
  SEVERITY_LEVELS,
  SUPPORTED_AUDIO_MIME_TYPES,
  SUPPORTED_IMAGE_MIME_TYPES,
  type CivicCategory,
  type StructuredCivicAnalysis,
} from '../types/civic.js';
import { computeProvisionalPriority } from './riskAssessment.js';

export class GeminiServiceError extends Error {
  statusCode: number;
  code: string;

  constructor(message: string, statusCode = 502, code = 'GEMINI_ERROR') {
    super(message);
    this.name = 'GeminiServiceError';
    this.statusCode = statusCode;
    this.code = code;
  }
}

export interface ImageRejectionDetails {
  is_civic_relevant: false;
  detected_subject: string;
  relevance_reason: string;
  confidence: number;
  model_used: string;
}

export class IrrelevantImageError extends GeminiServiceError {
  rejection: ImageRejectionDetails;

  constructor(rejection: ImageRejectionDetails) {
    super(
      `Complaint auto-declined: uploaded image (${rejection.detected_subject}) is not a relevant civic or public infrastructure issue. ${rejection.relevance_reason}`,
      422,
      'IRRELEVANT_IMAGE',
    );
    this.name = 'IrrelevantImageError';
    this.rejection = rejection;
  }
}

function getClient(): GoogleGenAI {
  if (!isGeminiConfigured()) {
    throw new GeminiServiceError(
      'GEMINI_API_KEY is not configured on the server. Add GEMINI_API_KEY in backend/.env to enable Gemini AI analysis.',
      503,
      'AI_NOT_CONFIGURED',
    );
  }
  return new GoogleGenAI({ apiKey: env.geminiApiKey });
}

function extractJsonText(rawText: string | undefined): unknown {
  if (!rawText || !rawText.trim()) {
    throw new GeminiServiceError(
      'Gemini returned an empty response. Please retry.',
      502,
      'EMPTY_AI_RESPONSE',
    );
  }
  const cleaned = rawText
    .trim()
    .replace(/^```json\s*/i, '')
    .replace(/^```\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();
  try {
    return JSON.parse(cleaned);
  } catch {
    throw new GeminiServiceError(
      'Gemini returned malformed JSON that could not be parsed.',
      502,
      'INVALID_AI_JSON',
    );
  }
}

async function runWithTimeout<T>(
  operationName: string,
  fn: (signal: AbortSignal) => Promise<T>,
): Promise<T> {
  const controller = new AbortController();
  const startedAt = Date.now();
  const timer = setTimeout(() => controller.abort(), env.aiTimeoutMs);

  try {
    const maxAttempts = 3;
    for (let attempt = 1; attempt <= maxAttempts; attempt++) {
      try {
        const result = await fn(controller.signal);
        const elapsed = Date.now() - startedAt;
        console.info(
          `[GeminiService] ${operationName} completed model=${env.geminiModel} elapsedMs=${elapsed}`,
        );
        return result;
      } catch (err: unknown) {
        if (err instanceof GeminiServiceError) {
          throw err;
        }
        const message =
          err instanceof Error ? err.message : 'Unknown Gemini API error';
        const isTransient = /503|UNAVAILABLE|fetch failed|ECONNRESET/i.test(
          message,
        );
        const remainingMs = env.aiTimeoutMs - (Date.now() - startedAt);
        if (
          isTransient &&
          !controller.signal.aborted &&
          attempt < maxAttempts &&
          remainingMs > 2500
        ) {
          const delayMs = attempt * 900;
          console.warn(
            `[GeminiService] ${operationName} transient error (attempt ${attempt}/${maxAttempts}), retrying in ${delayMs}ms: ${message}`,
          );
          await new Promise((resolve) => setTimeout(resolve, delayMs));
          continue;
        }
        throw err;
      }
    }
    throw new Error('Exhausted Gemini retry attempts');
  } catch (err: unknown) {
    const elapsed = Date.now() - startedAt;
    if (err instanceof GeminiServiceError) {
      console.warn(
        `[GeminiService] ${operationName} failed code=${err.code} elapsedMs=${elapsed}`,
      );
      throw err;
    }

    const message =
      err instanceof Error ? err.message : 'Unknown Gemini API error';
    const isAbort =
      controller.signal.aborted ||
      (err instanceof Error && err.name === 'AbortError') ||
      /aborted|timeout/i.test(message);

    if (isAbort) {
      console.warn(
        `[GeminiService] ${operationName} timed out after ${elapsed}ms`,
      );
      throw new GeminiServiceError(
        `Gemini API request timed out after ${Math.round(env.aiTimeoutMs / 1000)}s. Please try again.`,
        504,
        'AI_TIMEOUT',
      );
    }

    console.error(
      `[GeminiService] ${operationName} error model=${env.geminiModel} elapsedMs=${elapsed} detail=${message}`,
    );
    throw new GeminiServiceError(
      'Gemini AI request failed. Verify GEMINI_API_KEY, model availability, and network access, then retry.',
      502,
      'AI_UPSTREAM_ERROR',
    );
  } finally {
    clearTimeout(timer);
  }
}

const RISK_SIGNALS_SCHEMA: Schema = {
  type: Type.OBJECT,
  properties: {
    visible_severity_indicators: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
    },
    public_danger_level: {
      type: Type.STRING,
      enum: ['Low', 'Moderate', 'Elevated', 'Severe'],
    },
    accessibility_impact: { type: Type.STRING },
    citizen_reported_impact: { type: Type.STRING },
    uncertainty_factors: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
    },
    rationale: { type: Type.STRING },
  },
  required: [
    'visible_severity_indicators',
    'public_danger_level',
    'accessibility_impact',
    'citizen_reported_impact',
    'uncertainty_factors',
  ],
};

const VISUAL_ANALYSIS_SCHEMA: Schema = {
  type: Type.OBJECT,
  properties: {
    is_civic_relevant: { type: Type.BOOLEAN },
    detected_subject: { type: Type.STRING },
    relevance_reason: { type: Type.STRING },
    issue_title: { type: Type.STRING },
    category: { type: Type.STRING, enum: [...CIVIC_CATEGORIES] },
    description: { type: Type.STRING },
    visual_evidence: { type: Type.ARRAY, items: { type: Type.STRING } },
    uncertain_observations: { type: Type.ARRAY, items: { type: Type.STRING } },
    severity: { type: Type.STRING, enum: [...SEVERITY_LEVELS] },
    confidence: { type: Type.NUMBER },
    potential_impact: { type: Type.STRING },
    recommended_action: { type: Type.STRING },
    department: { type: Type.STRING, enum: [...DEPARTMENTS] },
    requires_human_review: { type: Type.BOOLEAN },
    risk_signals: RISK_SIGNALS_SCHEMA,
  },
  required: [
    'is_civic_relevant',
    'detected_subject',
    'relevance_reason',
    'issue_title',
    'category',
    'description',
    'visual_evidence',
    'uncertain_observations',
    'severity',
    'confidence',
    'potential_impact',
    'recommended_action',
    'department',
    'requires_human_review',
    'risk_signals',
  ],
};

const AUDIO_ANALYSIS_SCHEMA: Schema = {
  type: Type.OBJECT,
  properties: {
    original_language: {
      type: Type.STRING,
      enum: ['Urdu', 'English', 'Mixed (Urdu/English)', 'Other'],
    },
    transcript_or_summary: { type: Type.STRING },
    complaint_description: { type: Type.STRING },
    issue_category: { type: Type.STRING, enum: [...CIVIC_CATEGORIES] },
    mentioned_location: { type: Type.STRING, nullable: true },
    public_impact: { type: Type.STRING },
    additional_details: { type: Type.ARRAY, items: { type: Type.STRING } },
    confidence: { type: Type.NUMBER },
    uncertain_observations: { type: Type.ARRAY, items: { type: Type.STRING } },
    requires_human_review: { type: Type.BOOLEAN },
  },
  required: [
    'original_language',
    'transcript_or_summary',
    'complaint_description',
    'issue_category',
    'mentioned_location',
    'public_impact',
    'additional_details',
    'confidence',
    'uncertain_observations',
    'requires_human_review',
  ],
};

const COMBINED_ANALYSIS_SCHEMA: Schema = {
  type: Type.OBJECT,
  properties: {
    ...VISUAL_ANALYSIS_SCHEMA.properties,
    audio_extraction: {
      ...AUDIO_ANALYSIS_SCHEMA,
      nullable: true,
    },
  },
  required: [...(VISUAL_ANALYSIS_SCHEMA.required ?? [])],
};

const CIVIC_SYSTEM_INSTRUCTION = `You are CivicLens AI, an objective municipal evidence triage assistant.
Follow these strict rules:
1. CIVIC RELEVANCE FILTER (MANDATORY): When an image is provided, inspect what is actually depicted in the image BEFORE trusting any text description. Set is_civic_relevant to true ONLY if the photograph shows a genuine public/civic infrastructure, road, waste/sanitation, water supply, drainage, street lighting, sidewalk, traffic, or public facility issue. If the image shows an unrelated everyday object or random photo (such as a coffee cup, mug, food, bottle on a desk, laptop/phone screen, selfie, person, pet, indoor furniture, meme, or blank wall with no public civic issue), you MUST set is_civic_relevant to false, state the actual subject in detected_subject, and explain why it is not a valid civic complaint in relevance_reason (for the remaining schema fields when irrelevant, set category="Other", department="General Municipal Services", severity="Low", and brief placeholder strings).
2. Never invent visual evidence, hazards, or details not clearly observable in the submitted image, audio, or citizen text.
3. If an image is blurry, dark, cropped, or ambiguous—or if spoken Urdu/English audio is noisy or unclear—explicitly list those gaps in uncertain_observations and risk_signals.uncertainty_factors, lower confidence accordingly, and set requires_human_review to true.
4. Keep factual observations (what is directly visible or explicitly stated by the citizen) distinct from provisional recommendations.
5. Only classify into the exact allowed categories: ${CIVIC_CATEGORIES.join(', ')}.
6. Only assign departments from: ${DEPARTMENTS.join(', ')}.
7. Do not over-escalate to Critical unless severe immediate public danger (e.g., exposed live electrical hazard, major road collapse/sinkhole, active flooding threatening safety) is clearly evidenced.`;

export async function getAiHealthStatus(probe = false) {
  const configured = isGeminiConfigured();
  let liveReachable: boolean | null = null;
  let probeMessage: string | null = null;

  if (probe && configured) {
    try {
      const ai = getClient();
      await runWithTimeout('health-probe', async (signal) => {
        await ai.models.generateContent({
          model: env.geminiModel,
          contents: 'Reply with OK',
          config: { abortSignal: signal, maxOutputTokens: 8 },
        });
      });
      liveReachable = true;
      probeMessage = 'Gemini API responded normally.';
    } catch (err) {
      liveReachable = false;
      probeMessage =
        err instanceof Error ? err.message : 'Health probe failed.';
    }
  }

  return {
    configured,
    model: env.geminiModel,
    timeout_ms: env.aiTimeoutMs,
    max_file_size_mb: env.maxFileSizeMb,
    supported_image_types: [...SUPPORTED_IMAGE_MIME_TYPES],
    supported_audio_types: [...SUPPORTED_AUDIO_MIME_TYPES],
    live_reachable: liveReachable,
    probe_message: probeMessage,
  };
}

function extractIrrelevantScreening(
  rawJson: unknown,
): ImageRejectionDetails | null {
  if (!rawJson || typeof rawJson !== 'object') return null;
  const obj = rawJson as Record<string, unknown>;
  if (obj.is_civic_relevant !== false) return null;

  const detected =
    typeof obj.detected_subject === 'string' &&
    obj.detected_subject.trim().length > 0
      ? obj.detected_subject.trim().slice(0, 200)
      : 'Irrelevant / non-civic photograph';
  const reason =
    typeof obj.relevance_reason === 'string' &&
    obj.relevance_reason.trim().length > 0
      ? obj.relevance_reason.trim().slice(0, 800)
      : 'The uploaded image does not show a public infrastructure or civic issue.';
  const rawConf =
    typeof obj.confidence === 'number' && Number.isFinite(obj.confidence)
      ? Math.min(1, Math.max(0, obj.confidence))
      : 0.9;

  return {
    is_civic_relevant: false,
    detected_subject: detected,
    relevance_reason: reason,
    confidence: Number(rawConf.toFixed(2)),
    model_used: env.geminiModel,
  };
}

export interface AnalyzeImageInput {
  buffer: Buffer;
  mimeType: string;
  description?: string;
  location?: string;
  categoryHint?: CivicCategory;
}

export async function analyzeImageEvidence(
  input: AnalyzeImageInput,
): Promise<StructuredCivicAnalysis> {
  const ai = getClient();

  const prompt = [
    'Analyze the attached civic complaint photograph alongside the citizen context.',
    `Citizen description: ${input.description?.trim() || 'None provided'}`,
    `Reported location: ${input.location?.trim() || 'Not specified'}`,
    input.categoryHint
      ? `Citizen-suggested category (verify against evidence): ${input.categoryHint}`
      : 'Citizen did not select a category; determine the best fit.',
    'Identify the visible civic issue, list concrete visual_evidence, note any uncertain_observations, determine category and department, assess provisional risk_signals, explain potential_impact, and recommend a corrective action.',
  ].join('\n');

  const rawJson = await runWithTimeout('analyze-image', async (signal) => {
    const response = await ai.models.generateContent({
      model: env.geminiModel,
      contents: [
        {
          role: 'user',
          parts: [
            {
              inlineData: {
                data: input.buffer.toString('base64'),
                mimeType: input.mimeType,
              },
            },
            { text: prompt },
          ],
        },
      ],
      config: {
        systemInstruction: CIVIC_SYSTEM_INSTRUCTION,
        responseMimeType: 'application/json',
        responseSchema: VISUAL_ANALYSIS_SCHEMA,
        temperature: 0.2,
        abortSignal: signal,
      },
    });
    return extractJsonText(response.text);
  });

  // Check image civic relevance BEFORE strict civic-field Zod validation,
  // because irrelevant images often contain short/empty civic fields.
  const irrelevantRejection = extractIrrelevantScreening(rawJson);
  if (irrelevantRejection) {
    throw new IrrelevantImageError(irrelevantRejection);
  }

  const validated = RawGeminiVisualAnalysisSchema.safeParse(rawJson);
  if (!validated.success) {
    console.warn(
      '[GeminiService] analyze-image schema mismatch:',
      JSON.stringify(validated.error.issues),
    );
    throw new GeminiServiceError(
      'Gemini response failed structured schema validation for image analysis.',
      502,
      'AI_SCHEMA_VALIDATION_FAILED',
    );
  }

  const data = validated.data;

  const risk = computeProvisionalPriority(data, true, input.description);

  return {
    is_civic_relevant: true,
    detected_subject: data.detected_subject,
    relevance_reason: data.relevance_reason,
    issue_title: data.issue_title,
    category: data.category,
    description: data.description,
    visual_evidence: data.visual_evidence,
    uncertain_observations: data.uncertain_observations,
    severity: risk.provisional_priority,
    confidence: Number(data.confidence.toFixed(2)),
    potential_impact: data.potential_impact,
    recommended_action: data.recommended_action,
    department: data.department,
    requires_human_review: risk.requires_human_review,
    risk_assessment: risk.risk_assessment,
    audio_extraction: null,
    model_used: env.geminiModel,
    analyzed_at: new Date().toISOString(),
  };
}

export interface AnalyzeAudioInput {
  buffer: Buffer;
  mimeType: string;
  description?: string;
  location?: string;
}

export async function analyzeAudioEvidence(
  input: AnalyzeAudioInput,
): Promise<RawGeminiAudioAnalysis & { model_used: string; analyzed_at: string }> {
  const ai = getClient();

  const prompt = [
    'Listen carefully to this citizen voice complaint. The speaker may speak Urdu, English, or a mix of Urdu and English.',
    `Supplemental written text (if any): ${input.description?.trim() || 'None'}`,
    `Reported location context (if any): ${input.location?.trim() || 'None'}`,
    'Extract:',
    '1. original_language (Urdu, English, Mixed (Urdu/English), or Other)',
    '2. transcript_or_summary (accurate summary or transcription; translate Urdu cleanly into clear English in complaint_description while noting any ambiguous words in uncertain_observations)',
    '3. complaint_description (clear, structured English complaint statement for review and editing by the citizen)',
    '4. issue_category from the allowed civic categories',
    '5. mentioned_location (null if not mentioned)',
    '6. public_impact',
    '7. additional_details (array of supporting facts mentioned)',
    '8. confidence (0 to 1) and requires_human_review (true if Urdu phrasing/names/locations could be misheard or audio quality is noisy).',
  ].join('\n');

  const rawJson = await runWithTimeout('analyze-audio', async (signal) => {
    const response = await ai.models.generateContent({
      model: env.geminiModel,
      contents: [
        {
          role: 'user',
          parts: [
            {
              inlineData: {
                data: input.buffer.toString('base64'),
                mimeType: input.mimeType,
              },
            },
            { text: prompt },
          ],
        },
      ],
      config: {
        systemInstruction: CIVIC_SYSTEM_INSTRUCTION,
        responseMimeType: 'application/json',
        responseSchema: AUDIO_ANALYSIS_SCHEMA,
        temperature: 0.2,
        abortSignal: signal,
      },
    });
    return extractJsonText(response.text);
  });

  const validated = RawGeminiAudioAnalysisSchema.safeParse(rawJson);
  if (!validated.success) {
    throw new GeminiServiceError(
      'Gemini response failed structured schema validation for audio analysis.',
      502,
      'AI_SCHEMA_VALIDATION_FAILED',
    );
  }

  return {
    ...validated.data,
    confidence: Number(validated.data.confidence.toFixed(2)),
    requires_human_review:
      validated.data.requires_human_review ||
      validated.data.original_language !== 'English' ||
      validated.data.confidence < 0.8 ||
      validated.data.uncertain_observations.length > 0,
    model_used: env.geminiModel,
    analyzed_at: new Date().toISOString(),
  };
}

export interface AnalyzeComplaintInput {
  imageFile?: { buffer: Buffer; mimeType: string } | null;
  audioFile?: { buffer: Buffer; mimeType: string } | null;
  description?: string;
  location?: string;
  categoryHint?: CivicCategory;
}

export async function analyzeFullComplaint(
  input: AnalyzeComplaintInput,
): Promise<StructuredCivicAnalysis> {
  const ai = getClient();
  const hasImage = Boolean(input.imageFile);
  const hasAudio = Boolean(input.audioFile);

  if (!hasImage && !hasAudio && (!input.description || input.description.trim().length < 10)) {
    throw new GeminiServiceError(
      'Provide an image, an audio recording, or at least 10 characters of text description to analyze.',
      400,
      'INSUFFICIENT_EVIDENCE',
    );
  }

  const parts: Array<
    { text: string } | { inlineData: { data: string; mimeType: string } }
  > = [];

  if (input.imageFile) {
    parts.push({
      inlineData: {
        data: input.imageFile.buffer.toString('base64'),
        mimeType: input.imageFile.mimeType,
      },
    });
  }
  if (input.audioFile) {
    parts.push({
      inlineData: {
        data: input.audioFile.buffer.toString('base64'),
        mimeType: input.audioFile.mimeType,
      },
    });
  }

  const promptLines = [
    'Perform a unified multimodal civic complaint analysis using all attached evidence.',
    `Citizen written description: ${input.description?.trim() || 'None provided'}`,
    `Citizen location input: ${input.location?.trim() || 'Not specified'}`,
    input.categoryHint
      ? `Citizen-selected category hint: ${input.categoryHint}`
      : 'Citizen left category unselected; infer the most accurate category.',
    hasImage
      ? 'An image is attached: extract visual_evidence strictly from what is observable and list unclear aspects in uncertain_observations.'
      : 'No image was attached: leave visual_evidence as an empty array [] and note in uncertain_observations that visual verification is unavailable.',
    hasAudio
      ? 'An audio recording is attached (may be Urdu, English, or mixed): populate audio_extraction with language, transcript_or_summary, complaint_description, mentioned_location, public_impact, and any transcription uncertainties.'
      : 'No audio was attached: set audio_extraction to null.',
  ];
  parts.push({ text: promptLines.join('\n') });

  const rawJson = await runWithTimeout('analyze-complaint', async (signal) => {
    const response = await ai.models.generateContent({
      model: env.geminiModel,
      contents: [{ role: 'user', parts }],
      config: {
        systemInstruction: CIVIC_SYSTEM_INSTRUCTION,
        responseMimeType: 'application/json',
        responseSchema: COMBINED_ANALYSIS_SCHEMA,
        temperature: 0.2,
        abortSignal: signal,
      },
    });
    return extractJsonText(response.text);
  });

  if (hasImage) {
    const irrelevantRejection = extractIrrelevantScreening(rawJson);
    if (irrelevantRejection) {
      throw new IrrelevantImageError(irrelevantRejection);
    }
  }

  const validated = RawGeminiAudioComplaintCombinedSchema.safeParse(rawJson);
  if (!validated.success) {
    console.warn(
      '[GeminiService] analyze-complaint schema mismatch:',
      JSON.stringify(validated.error.issues),
    );
    throw new GeminiServiceError(
      'Gemini response failed structured schema validation for complaint analysis.',
      502,
      'AI_SCHEMA_VALIDATION_FAILED',
    );
  }

  const data = validated.data;

  const combinedText = [
    input.description ?? '',
    data.audio_extraction?.complaint_description ?? '',
  ]
    .filter(Boolean)
    .join(' ');

  const risk = computeProvisionalPriority(data, hasImage, combinedText);

  return {
    is_civic_relevant: data.is_civic_relevant,
    detected_subject: data.detected_subject,
    relevance_reason: data.relevance_reason,
    issue_title: data.issue_title,
    category: data.category,
    description: data.description,
    visual_evidence: hasImage ? data.visual_evidence : [],
    uncertain_observations: data.uncertain_observations,
    severity: risk.provisional_priority,
    confidence: Number(data.confidence.toFixed(2)),
    potential_impact: data.potential_impact,
    recommended_action: data.recommended_action,
    department: data.department,
    requires_human_review: risk.requires_human_review,
    risk_assessment: risk.risk_assessment,
    audio_extraction: hasAudio ? (data.audio_extraction ?? null) : null,
    model_used: env.geminiModel,
    analyzed_at: new Date().toISOString(),
  };
}

export async function generateCivicIntelligenceBrief(
  contextSummary: string,
): Promise<{ brief: string; model_used: string; generated_at: string }> {
  const ai = getClient();

  const text = await runWithTimeout('intelligence-brief', async (signal) => {
    const response = await ai.models.generateContent({
      model: env.geminiModel,
      contents: [
        {
          role: 'user',
          parts: [
            {
              text: `You are a municipal operations analyst. Based strictly on the complaint dataset summary below (explicitly distinguishing [SAMPLE DATA] from [REAL CITIZEN SUBMISSION] records), write a concise, structured executive briefing covering:\n1. Priority Risks & Immediate Field Dispatch\n2. Category & Geographic Hotspots\n3. Department Workload Bottlenecks\n4. Data Caveats (sample vs verified real records)\n\nDataset summary:\n${contextSummary}`,
            },
          ],
        },
      ],
      config: {
        temperature: 0.3,
        abortSignal: signal,
      },
    });
    return response.text?.trim() ?? '';
  });

  if (!text) {
    throw new GeminiServiceError(
      'Gemini returned an empty intelligence briefing.',
      502,
      'EMPTY_AI_RESPONSE',
    );
  }

  return {
    brief: text,
    model_used: env.geminiModel,
    generated_at: new Date().toISOString(),
  };
}

const COPILOT_FUNCTION_DECLARATIONS: FunctionDeclaration[] = [
  {
    name: 'getComplaintStatistics',
    description:
      'Retrieve authorized SQLite complaint statistics including total, pending, resolved, rejected, missing GPS counts, and breakdowns by category, status, priority, and department.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        category: { type: Type.STRING, enum: [...CIVIC_CATEGORIES] },
        status: {
          type: Type.STRING,
          enum: [
            'Submitted',
            'Under Review',
            'Assigned',
            'In Progress',
            'Resolved',
            'Rejected',
          ],
        },
        priority: { type: Type.STRING, enum: [...SEVERITY_LEVELS] },
        department: { type: Type.STRING },
        includeSample: { type: Type.BOOLEAN },
      },
    },
  },
  {
    name: 'getHighPriorityComplaints',
    description:
      'Retrieve active Critical and High priority complaints awaiting resolution or human review.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        includeSample: { type: Type.BOOLEAN },
        limit: { type: Type.INTEGER },
      },
    },
  },
  {
    name: 'getDepartmentWorkload',
    description:
      'Retrieve workload metrics for every municipal department including pending counts, critical/high counts, items awaiting human routing approval, resolved counts, and SLA targets.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        includeSample: { type: Type.BOOLEAN },
      },
    },
  },
  {
    name: 'getRecurringIssues',
    description:
      'Identify areas with repeated complaints and similarity-linked duplicate or related issue clusters.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        location: { type: Type.STRING },
        category: { type: Type.STRING, enum: [...CIVIC_CATEGORIES] },
        includeSample: { type: Type.BOOLEAN },
      },
    },
  },
  {
    name: 'getUnresolvedComplaints',
    description:
      'Retrieve unresolved complaints (Submitted, Under Review, Assigned, In Progress) optionally filtered by department or priority.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        department: { type: Type.STRING },
        priority: { type: Type.STRING, enum: [...SEVERITY_LEVELS] },
        limit: { type: Type.INTEGER },
        includeSample: { type: Type.BOOLEAN },
      },
    },
  },
  {
    name: 'generateDailyBriefing',
    description:
      'Retrieve comprehensive 24-hour complaint activity, unresolved backlog, high-priority queue, pending notifications, pending duplicate reviews, and department workload for a daily civic operations briefing.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        includeSample: { type: Type.BOOLEAN },
      },
    },
  },
];

const COPILOT_SYSTEM_INSTRUCTION = `You are CivicLens Copilot, a grounded municipal operations assistant.
Strict safety and accuracy rules:
1. ALWAYS call the authorized backend functions to inspect complaint records, statistics, workload, or recurring issues before answering data questions.
2. NEVER invent complaint statistics, ticket IDs, locations, or completed actions. Use ONLY records returned by the backend tool functions.
3. Explicitly identify missing data (for example, if real citizen submissions are 0, if GPS coordinates are unavailable, or if AI routing is pending approval).
4. Clearly distinguish AI recommendations (e.g., ai_recommended_department, pending priority review) from human-confirmed database operations.
5. NEVER claim workers were automatically dispatched; state clearly that official assignment and dispatch require human administrator approval.
6. When sample records are included, clearly distinguish [SAMPLE_DATA] from [REAL_CITIZEN_SUBMISSION] records.`;

export interface CopilotToolTrace {
  name: string;
  args: Record<string, unknown>;
}

export async function askCivicAssistant(params: {
  message: string;
  history: Array<{ role: 'user' | 'assistant'; content: string }>;
  includeSample?: boolean;
  contextSummary?: string;
}): Promise<{
  reply: string;
  model_used: string;
  tools_used: CopilotToolTrace[];
}> {
  const ai = getClient();
  const defaultIncludeSample = params.includeSample ?? true;
  const toolsUsed: CopilotToolTrace[] = [];

  const contents: Content[] = [
    ...params.history.map((item) => ({
      role: item.role === 'assistant' ? 'model' : 'user',
      parts: [{ text: item.content }],
    })),
    {
      role: 'user',
      parts: [
        {
          text: `${params.message}\n\n[Active UI Dataset Scope: ${
            defaultIncludeSample
              ? 'Real citizen records + Sample demonstration data'
              : 'Real citizen records only (exclude sample data)'
          }]`,
        },
      ],
    },
  ];

  const reply = await runWithTimeout('copilot-chat', async (signal) => {
    const maxTurns = 5;

    for (let turn = 0; turn < maxTurns; turn += 1) {
      const response = await ai.models.generateContent({
        model: env.geminiModel,
        contents,
        config: {
          systemInstruction: COPILOT_SYSTEM_INSTRUCTION,
          tools: [{ functionDeclarations: COPILOT_FUNCTION_DECLARATIONS }],
          temperature: 0.2,
          abortSignal: signal,
        },
      });

      const functionCalls = response.functionCalls;
      if (!functionCalls || functionCalls.length === 0) {
        return response.text?.trim() ?? '';
      }

      const modelContent = response.candidates?.[0]?.content;
      if (modelContent) {
        contents.push(modelContent);
      }

      const responseParts = functionCalls.map((call, idx) => {
        const fnName = call.name ?? 'unknown';
        const fnArgs =
          call.args && typeof call.args === 'object'
            ? (call.args as Record<string, unknown>)
            : {};
        toolsUsed.push({ name: fnName, args: fnArgs });

        const result = executeAuthorizedCopilotTool(
          fnName,
          fnArgs,
          defaultIncludeSample,
        );

        return createPartFromFunctionResponse(
          call.id ?? `${fnName}-${turn}-${idx}`,
          fnName,
          result,
        );
      });

      contents.push({
        role: 'user',
        parts: responseParts,
      });
    }

    return 'CivicLens Copilot reached the maximum tool-lookup steps. Please narrow your query and try again.';
  });

  if (!reply) {
    throw new GeminiServiceError(
      'Gemini Copilot returned an empty reply.',
      502,
      'EMPTY_AI_RESPONSE',
    );
  }

  return {
    reply,
    model_used: env.geminiModel,
    tools_used: toolsUsed,
  };
}

export async function generateDailyCopilotBriefing(
  includeSample: boolean,
): Promise<{
  briefing: string;
  snapshot: Record<string, unknown>;
  model_used: string;
  generated_at: string;
}> {
  const ai = getClient();
  const snapshot = generateDailyBriefingData({ includeSample }, includeSample);

  const briefing = await runWithTimeout('daily-briefing', async (signal) => {
    const response = await ai.models.generateContent({
      model: env.geminiModel,
      contents: [
        {
          role: 'user',
          parts: [
            {
              text: `Generate a clear, structured Daily Civic Operations Briefing for municipal administrators based STRICTLY on this authorized database snapshot.\n\nRequirements:\n- Summarize 24-hour intake, total unresolved backlog, Critical/High priority items awaiting human review, pending duplicate warnings, department workload bottlenecks, and recurring geographic issues.\n- Clearly separate verified database facts from AI recommendations (human approval required before official dispatch).\n- Explicitly note missing data (e.g., records lacking GPS coordinates or 0 real submissions).\n- Clearly distinguish REAL_CITIZEN_SUBMISSION from SAMPLE_DATA.\n\nAuthorized Snapshot JSON:\n${JSON.stringify(snapshot, null, 2)}`,
            },
          ],
        },
      ],
      config: {
        systemInstruction: COPILOT_SYSTEM_INSTRUCTION,
        temperature: 0.2,
        abortSignal: signal,
      },
    });
    return response.text?.trim() ?? '';
  });

  if (!briefing) {
    throw new GeminiServiceError(
      'Gemini returned an empty daily briefing.',
      502,
      'EMPTY_AI_RESPONSE',
    );
  }

  return {
    briefing,
    snapshot,
    model_used: env.geminiModel,
    generated_at: new Date().toISOString(),
  };
}
