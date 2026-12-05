import {
  AlertCircle,
  Ban,
  CheckCircle2,
  FileAudio,
  ImagePlus,
  Loader2,
  MapPin,
  Mic,
  Navigation,
  RefreshCw,
  Send,
  Sparkles,
  Square,
  Trash2,
} from 'lucide-react';
import { useEffect, useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { AppLayout } from '../components/layout/AppLayout';
import { CivicMap } from '../components/map/CivicMap';
import { AiAssessmentPanel } from '../components/report/AiAssessmentPanel';
import { Card, CardHeader } from '../components/ui/Card';
import { useAuth } from '../context/AuthContext';
import { ApiError, civicApi } from '../services/api';
import {
  CIVIC_CATEGORIES,
  DEPARTMENTS,
  SEVERITY_LEVELS,
  type AudioExtraction,
  type CivicCategory,
  type Department,
  type ImageRejectionDetails,
  type SeverityLevel,
  type StructuredCivicAnalysis,
} from '../types/civic';

const MAX_SIZE_BYTES = 10 * 1024 * 1024;

export function ReportIssuePage() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const isAdmin = user?.role === 'ADMIN';

  // Evidence inputs
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [imagePreviewUrl, setImagePreviewUrl] = useState<string | null>(null);
  const [audioFile, setAudioFile] = useState<File | null>(null);
  const [audioPreviewUrl, setAudioPreviewUrl] = useState<string | null>(null);
  const [rawDescription, setRawDescription] = useState('');
  const [locationInput, setLocationInput] = useState('');
  const [selectedCategoryHint, setSelectedCategoryHint] = useState<
    CivicCategory | ''
  >('');
  const [coords, setCoords] = useState<{ lat: number; lng: number } | null>(
    null,
  );

  // Voice recording state
  const [isRecording, setIsRecording] = useState(false);
  const [recordingSeconds, setRecordingSeconds] = useState(0);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<number | null>(null);

  // Gemini AI analysis state
  const [analyzing, setAnalyzing] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);
  const [aiAnalysis, setAiAnalysis] = useState<StructuredCivicAnalysis | null>(
    null,
  );
  const [audioOnlyExtraction, setAudioOnlyExtraction] =
    useState<AudioExtraction | null>(null);
  const [imageRejected, setImageRejected] =
    useState<ImageRejectionDetails | null>(null);

  // Citizen review & editable fields prior to final submission
  const [finalTitle, setFinalTitle] = useState('');
  const [finalDescription, setFinalDescription] = useState('');
  const [finalCategory, setFinalCategory] = useState<CivicCategory | ''>('');
  const [finalPriority, setFinalPriority] = useState<SeverityLevel>('Medium');
  const [finalDepartment, setFinalDepartment] = useState<Department>(
    'General Municipal Services',
  );

  // Submission state
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  useEffect(() => {
    return () => {
      if (imagePreviewUrl) URL.revokeObjectURL(imagePreviewUrl);
      if (audioPreviewUrl) URL.revokeObjectURL(audioPreviewUrl);
      if (timerRef.current) window.clearInterval(timerRef.current);
    };
  }, [imagePreviewUrl, audioPreviewUrl]);

  const handleImageChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > MAX_SIZE_BYTES) {
      setAiError('Image file exceeds 10 MB size limit.');
      return;
    }
    if (imagePreviewUrl) URL.revokeObjectURL(imagePreviewUrl);
    setImageFile(file);
    setImagePreviewUrl(URL.createObjectURL(file));
    setAiError(null);
    setAiAnalysis(null);
    setImageRejected(null);
    setSubmitError(null);
  };

  const clearImage = () => {
    if (imagePreviewUrl) URL.revokeObjectURL(imagePreviewUrl);
    setImageFile(null);
    setImagePreviewUrl(null);
    setAiAnalysis(null);
    setImageRejected(null);
    setAiError(null);
    setSubmitError(null);
  };

  const handleAudioUpload = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > MAX_SIZE_BYTES) {
      setAiError('Audio file exceeds 10 MB size limit.');
      return;
    }
    if (audioPreviewUrl) URL.revokeObjectURL(audioPreviewUrl);
    setAudioFile(file);
    setAudioPreviewUrl(URL.createObjectURL(file));
    setAiError(null);
    setAiAnalysis(null);
    setAudioOnlyExtraction(null);
  };

  const clearAudio = () => {
    if (audioPreviewUrl) URL.revokeObjectURL(audioPreviewUrl);
    setAudioFile(null);
    setAudioPreviewUrl(null);
    setAudioOnlyExtraction(null);
    setAiAnalysis(null);
  };

  const startRecording = async () => {
    setAiError(null);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mimeType = MediaRecorder.isTypeSupported('audio/webm')
        ? 'audio/webm'
        : 'audio/mp4';
      const recorder = new MediaRecorder(stream, { mimeType });
      audioChunksRef.current = [];

      recorder.ondataavailable = (ev) => {
        if (ev.data.size > 0) audioChunksRef.current.push(ev.data);
      };

      recorder.onstop = () => {
        stream.getTracks().forEach((t) => t.stop());
        const blob = new Blob(audioChunksRef.current, { type: mimeType });
        const ext = mimeType.includes('mp4') ? 'm4a' : 'webm';
        const recordedFile = new File([blob], `voice-report.${ext}`, {
          type: mimeType,
        });
        if (audioPreviewUrl) URL.revokeObjectURL(audioPreviewUrl);
        setAudioFile(recordedFile);
        setAudioPreviewUrl(URL.createObjectURL(recordedFile));
        setAiAnalysis(null);
        setAudioOnlyExtraction(null);
      };

      recorder.start();
      mediaRecorderRef.current = recorder;
      setIsRecording(true);
      setRecordingSeconds(0);
      timerRef.current = window.setInterval(() => {
        setRecordingSeconds((s) => s + 1);
      }, 1000);
    } catch {
      setAiError(
        'Microphone access was denied or unavailable. You can upload an audio file instead.',
      );
    }
  };

  const stopRecording = () => {
    if (mediaRecorderRef.current && isRecording) {
      mediaRecorderRef.current.stop();
      setIsRecording(false);
      if (timerRef.current) {
        window.clearInterval(timerRef.current);
        timerRef.current = null;
      }
    }
  };

  const handleUseCurrentLocation = () => {
    if (!navigator.geolocation) {
      setSubmitError('Geolocation is not supported by this browser.');
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const lat = Number(pos.coords.latitude.toFixed(6));
        const lng = Number(pos.coords.longitude.toFixed(6));
        setCoords({ lat, lng });
        if (!locationInput.trim()) {
          setLocationInput(`GPS Coordinates: ${lat}, ${lng}`);
        }
      },
      () => {
        setSubmitError(
          'Could not retrieve device location. Please enter address or click the map.',
        );
      },
    );
  };

  const runGeminiAnalysis = async () => {
    setAiError(null);
    setSubmitError(null);
    setImageRejected(null);

    if (!imageFile && !audioFile && rawDescription.trim().length < 10) {
      setAiError(
        'Attach an image, record/upload audio, or write at least 10 characters of description before running AI analysis.',
      );
      return;
    }

    setAnalyzing(true);
    try {
      if (imageFile && !audioFile) {
        const fd = new FormData();
        fd.append('image', imageFile);
        if (rawDescription.trim()) fd.append('description', rawDescription.trim());
        if (locationInput.trim()) fd.append('location', locationInput.trim());
        if (selectedCategoryHint) fd.append('category', selectedCategoryHint);

        const res = await civicApi.analyzeImage(fd);
        applyAiResultToReviewForm(res.analysis);
      } else if (audioFile && !imageFile && rawDescription.trim().length < 10) {
        const fd = new FormData();
        fd.append('audio', audioFile);
        if (rawDescription.trim()) fd.append('description', rawDescription.trim());
        if (locationInput.trim()) fd.append('location', locationInput.trim());

        const res = await civicApi.analyzeAudio(fd);
        setAudioOnlyExtraction(res.audio_extraction);
        setAiAnalysis(null);
        setFinalTitle(
          `${res.audio_extraction.issue_category} Complaint${
            res.audio_extraction.mentioned_location
              ? ` — ${res.audio_extraction.mentioned_location}`
              : ''
          }`,
        );
        setFinalDescription(res.audio_extraction.complaint_description);
        setFinalCategory(
          selectedCategoryHint || res.audio_extraction.issue_category,
        );
        if (!locationInput.trim() && res.audio_extraction.mentioned_location) {
          setLocationInput(res.audio_extraction.mentioned_location);
        }
      } else {
        const fd = new FormData();
        if (imageFile) fd.append('image', imageFile);
        if (audioFile) fd.append('audio', audioFile);
        if (rawDescription.trim()) fd.append('description', rawDescription.trim());
        if (locationInput.trim()) fd.append('location', locationInput.trim());
        if (selectedCategoryHint) fd.append('category', selectedCategoryHint);

        const res = await civicApi.analyzeComplaint(fd);
        applyAiResultToReviewForm(res.analysis);
      }
    } catch (err: unknown) {
      if (err instanceof ApiError && err.code === 'IRRELEVANT_IMAGE') {
        setAiAnalysis(null);
        setAiError(null);
        setImageRejected(
          err.rejection ?? {
            is_civic_relevant: false,
            detected_subject: 'Irrelevant / non-civic photograph',
            relevance_reason: err.message,
            confidence: 0.9,
          },
        );
      } else if (err instanceof ApiError) {
        setAiError(err.message);
      } else {
        setAiError('Failed to contact Gemini AI service. Please retry.');
      }
    } finally {
      setAnalyzing(false);
    }
  };

  const applyAiResultToReviewForm = (analysis: StructuredCivicAnalysis) => {
    setAiAnalysis(analysis);
    setAudioOnlyExtraction(null);
    setFinalTitle(analysis.issue_title);
    setFinalDescription(
      rawDescription.trim()
        ? `${rawDescription.trim()}\n\n[AI Summary]: ${analysis.description}`
        : analysis.description,
    );
    setFinalCategory(selectedCategoryHint || analysis.category);
    setFinalPriority(analysis.severity);
    setFinalDepartment(analysis.department);
    if (
      !locationInput.trim() &&
      analysis.audio_extraction?.mentioned_location
    ) {
      setLocationInput(analysis.audio_extraction.mentioned_location);
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setSubmitError(null);

    if (imageRejected) {
      setSubmitError(
        `Complaint auto-declined: remove or replace the irrelevant photo (${imageRejected.detected_subject}) before submitting.`,
      );
      return;
    }
    if (imageFile && aiError) {
      setSubmitError(
        'Uploaded photograph failed AI relevance screening. Click Retry on Gemini AI analysis or remove the photo before submitting.',
      );
      return;
    }

    const effectiveTitle =
      finalTitle.trim() ||
      (selectedCategoryHint
        ? `${selectedCategoryHint} Issue at ${locationInput.trim() || 'Reported Site'}`
        : `Civic Issue at ${locationInput.trim() || 'Reported Site'}`);
    const effectiveDescription =
      finalDescription.trim() || rawDescription.trim();

    if (effectiveDescription.length < 10) {
      setSubmitError(
        'Please provide a complaint description (at least 10 characters), or run Gemini AI analysis on your image/audio first.',
      );
      return;
    }
    if (locationInput.trim().length < 3) {
      setSubmitError('Please specify the incident location or landmark.');
      return;
    }

    setSubmitting(true);
    try {
      const fd = new FormData();
      fd.append('title', effectiveTitle);
      fd.append('description', effectiveDescription);
      fd.append('location', locationInput.trim());
      if (finalCategory || selectedCategoryHint) {
        fd.append('category', finalCategory || selectedCategoryHint);
      }
      if (aiAnalysis) {
        if (isAdmin) {
          fd.append('priority', finalPriority);
          fd.append('department', finalDepartment);
        }
        fd.append('ai_analysis', JSON.stringify(aiAnalysis));
      }
      if (coords) {
        fd.append('latitude', String(coords.lat));
        fd.append('longitude', String(coords.lng));
      }
      if (imageFile) fd.append('image', imageFile);
      if (audioFile) fd.append('audio', audioFile);

      const res = await civicApi.createComplaint(fd);
      navigate(`/issues/${res.complaint.id}`);
    } catch (err: unknown) {
      if (err instanceof ApiError && err.code === 'IRRELEVANT_IMAGE') {
        setAiAnalysis(null);
        setImageRejected(
          err.rejection ?? {
            is_civic_relevant: false,
            detected_subject: 'Irrelevant / non-civic photograph',
            relevance_reason: err.message,
            confidence: 0.9,
          },
        );
      }
      setSubmitError(
        err instanceof Error ? err.message : 'Failed to submit complaint.',
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AppLayout
      title="Report a Civic Issue"
      subtitle="Upload photo or voice evidence (Urdu or English) for Gemini AI triage, review findings, and submit"
    >
      <form onSubmit={handleSubmit} className="space-y-6">
        <div className="grid gap-6 lg:grid-cols-5">
          {/* Left column: Evidence inputs */}
          <div className="space-y-6 lg:col-span-3">
            <Card>
              <CardHeader
                title="1. Citizen Evidence & Description"
                subtitle="Category is optional — Gemini AI can classify automatically from your evidence"
              />
              <div className="space-y-5 p-5">
                {/* Image Upload */}
                <div>
                  <label className="block text-xs font-semibold text-slate-700">
                    Photograph Evidence (JPEG, PNG, WebP · max 10 MB)
                  </label>
                  {imagePreviewUrl ? (
                    <div className="mt-2 overflow-hidden rounded-lg border border-slate-200 bg-slate-50">
                      <img
                        src={imagePreviewUrl}
                        alt="Uploaded civic issue preview"
                        className="max-h-64 w-full object-contain bg-slate-900/5"
                      />
                      <div className="flex items-center justify-between border-t border-slate-200 bg-white px-3 py-2 text-xs text-slate-600">
                        <span className="truncate font-medium">
                          {imageFile?.name}
                        </span>
                        <button
                          type="button"
                          onClick={clearImage}
                          className="inline-flex items-center gap-1 font-medium text-rose-600 hover:text-rose-700"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                          Remove
                        </button>
                      </div>
                    </div>
                  ) : (
                    <label className="mt-2 flex cursor-pointer flex-col items-center justify-center rounded-lg border-2 border-dashed border-slate-300 bg-slate-50/70 px-4 py-7 text-center transition-colors hover:border-teal-400 hover:bg-teal-50/30">
                      <ImagePlus className="h-7 w-7 text-slate-400" />
                      <span className="mt-2 text-xs font-semibold text-slate-700">
                        Click to upload a civic issue photo
                      </span>
                      <span className="mt-0.5 text-[11px] text-slate-500">
                        Potholes, garbage overflow, broken streetlights, water
                        leaks, blocked drains
                      </span>
                      <input
                        type="file"
                        accept="image/jpeg,image/png,image/webp"
                        onChange={handleImageChange}
                        className="hidden"
                      />
                    </label>
                  )}
                </div>

                {/* Audio Recording / Upload */}
                <div>
                  <label className="block text-xs font-semibold text-slate-700">
                    Voice Complaint (Urdu or English · record live or upload
                    audio)
                  </label>
                  <div className="mt-2 flex flex-wrap items-center gap-2.5">
                    {!isRecording ? (
                      <button
                        type="button"
                        onClick={startRecording}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
                      >
                        <Mic className="h-4 w-4 text-rose-600" />
                        Record Voice Note
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={stopRecording}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-rose-600 px-3 py-2 text-xs font-semibold text-white hover:bg-rose-700"
                      >
                        <Square className="h-3.5 w-3.5 fill-current" />
                        Stop Recording ({recordingSeconds}s)
                      </button>
                    )}

                    <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50">
                      <FileAudio className="h-4 w-4 text-teal-700" />
                      Upload Audio File
                      <input
                        type="file"
                        accept="audio/*"
                        onChange={handleAudioUpload}
                        className="hidden"
                      />
                    </label>

                    {audioFile ? (
                      <button
                        type="button"
                        onClick={clearAudio}
                        className="inline-flex items-center gap-1 text-xs font-medium text-rose-600 hover:text-rose-700"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        Clear Audio
                      </button>
                    ) : null}
                  </div>

                  {audioPreviewUrl ? (
                    <div className="mt-2.5 rounded-lg border border-slate-200 bg-slate-50 p-3">
                      <audio
                        controls
                        src={audioPreviewUrl}
                        className="w-full h-9"
                      />
                      <p className="mt-1 text-[11px] text-slate-500">
                        Attached: {audioFile?.name}
                      </p>
                    </div>
                  ) : null}
                </div>

                {/* Text Description */}
                <div>
                  <label
                    htmlFor="raw-description"
                    className="block text-xs font-semibold text-slate-700"
                  >
                    Text Description
                  </label>
                  <textarea
                    id="raw-description"
                    rows={4}
                    value={rawDescription}
                    onChange={(e) => setRawDescription(e.target.value)}
                    placeholder="Describe what happened, how long it has persisted, and who is affected..."
                    className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-teal-600 focus:outline-none"
                  />
                </div>

                {/* Optional Category */}
                <div>
                  <label
                    htmlFor="category-hint"
                    className="block text-xs font-semibold text-slate-700"
                  >
                    Category (Optional — leave blank for Gemini AI classification)
                  </label>
                  <select
                    id="category-hint"
                    value={selectedCategoryHint}
                    onChange={(e) =>
                      setSelectedCategoryHint(
                        e.target.value as CivicCategory | '',
                      )
                    }
                    className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-teal-600 focus:outline-none"
                  >
                    <option value="">Let Gemini AI determine category</option>
                    {CIVIC_CATEGORIES.map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                  </select>
                </div>

                {/* Analyze Button */}
                <div className="pt-1">
                  <button
                    type="button"
                    disabled={analyzing}
                    onClick={runGeminiAnalysis}
                    className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white shadow-xs transition-colors hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    {analyzing ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin" />
                        <span>Analyzing evidence with Gemini AI...</span>
                      </>
                    ) : (
                      <>
                        <Sparkles className="h-4 w-4 text-teal-400" />
                        <span>Analyze Evidence with Gemini AI</span>
                      </>
                    )}
                  </button>
                </div>

                {imageRejected ? (
                  <div className="rounded-lg border border-rose-300 bg-rose-50 p-4 text-xs text-rose-900">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="flex items-start gap-2.5">
                        <Ban className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
                        <div className="space-y-1">
                          <p className="font-semibold text-rose-900">
                            Complaint Auto-Declined — Irrelevant Image Detected
                          </p>
                          <p>
                            <span className="font-medium">Detected subject:</span>{' '}
                            {imageRejected.detected_subject}
                          </p>
                          <p className="text-rose-800">
                            {imageRejected.relevance_reason}
                          </p>
                          <p className="text-rose-700">
                            Only photographs of public infrastructure or civic
                            issues (e.g., potholes, garbage, damaged streetlights,
                            water leaks, blocked drains) can be submitted. Remove
                            or replace this photo to continue.
                          </p>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={clearImage}
                        className="inline-flex items-center gap-1.5 rounded-md border border-rose-300 bg-white px-2.5 py-1.5 font-semibold text-rose-700 hover:bg-rose-100"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        Remove Irrelevant Photo
                      </button>
                    </div>
                  </div>
                ) : null}

                {aiError ? (
                  <div className="flex flex-wrap items-start justify-between gap-3 rounded-lg border border-rose-200 bg-rose-50 p-3.5 text-xs text-rose-800">
                    <div className="flex items-start gap-2">
                      <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
                      <div>
                        <p className="font-semibold">AI Analysis Unavailable</p>
                        <p className="mt-0.5">{aiError}</p>
                        <p className="mt-1 text-rose-700">
                          {imageFile
                            ? 'Uploaded photographs must pass Gemini AI civic-relevance screening before submitting. Retry analysis or remove the photo to submit text/audio only.'
                            : 'You can retry AI analysis or fill in the review fields manually to submit your report.'}
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={runGeminiAnalysis}
                      disabled={analyzing}
                      className="inline-flex items-center gap-1 rounded-md border border-rose-300 bg-white px-2.5 py-1 font-semibold text-rose-700 hover:bg-rose-100"
                    >
                      <RefreshCw className="h-3.5 w-3.5" />
                      Retry
                    </button>
                  </div>
                ) : null}
              </div>
            </Card>

            {/* Real Gemini Output */}
            {aiAnalysis ? <AiAssessmentPanel analysis={aiAnalysis} /> : null}

            {audioOnlyExtraction ? (
              <Card className="border-teal-200">
                <CardHeader
                  title="Voice Complaint Extracted (Review & Edit Recommended)"
                  subtitle={`Detected Language: ${audioOnlyExtraction.original_language} · Confidence: ${Math.round(audioOnlyExtraction.confidence * 100)}%`}
                />
                <div className="space-y-3 p-5 text-xs text-slate-700">
                  <p>
                    <span className="font-semibold">Transcript / Summary: </span>
                    {audioOnlyExtraction.transcript_or_summary}
                  </p>
                  <p>
                    <span className="font-semibold">Public Impact: </span>
                    {audioOnlyExtraction.public_impact}
                  </p>
                  {audioOnlyExtraction.uncertain_observations.length > 0 ? (
                    <div className="rounded-md bg-amber-50 p-2.5 text-amber-900">
                      <span className="font-semibold">
                        Uncertainties to Verify:{' '}
                      </span>
                      {audioOnlyExtraction.uncertain_observations.join('; ')}
                    </div>
                  ) : null}
                </div>
              </Card>
            ) : null}
          </div>

          {/* Right column: Location & Final Review/Submit */}
          <div className="space-y-6 lg:col-span-2">
            <Card>
              <CardHeader
                title="2. Location & Map Pin"
                subtitle="Enter street/landmark or click on the map"
              />
              <div className="space-y-3.5 p-5">
                <div>
                  <label
                    htmlFor="location-input"
                    className="block text-xs font-semibold text-slate-700"
                  >
                    Street Address / Landmark *
                  </label>
                  <div className="mt-1.5 flex gap-2">
                    <div className="relative flex-1">
                      <MapPin className="pointer-events-none absolute top-2.5 left-3 h-4 w-4 text-slate-400" />
                      <input
                        id="location-input"
                        type="text"
                        value={locationInput}
                        onChange={(e) => setLocationInput(e.target.value)}
                        placeholder="e.g., Jinnah Avenue near Sector G-9"
                        className="w-full rounded-lg border border-slate-300 bg-white py-2 pr-3 pl-9 text-sm text-slate-900 placeholder:text-slate-400 focus:border-teal-600 focus:outline-none"
                      />
                    </div>
                    <button
                      type="button"
                      onClick={handleUseCurrentLocation}
                      title="Use browser geolocation"
                      className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
                    >
                      <Navigation className="h-3.5 w-3.5 text-teal-700" />
                      GPS
                    </button>
                  </div>
                </div>

                <CivicMap
                  points={[]}
                  heightClass="h-56"
                  selectable
                  selectedCoords={coords}
                  onSelectCoords={(lat, lng) => setCoords({ lat, lng })}
                />
                {coords ? (
                  <p className="text-[11px] font-medium text-teal-700">
                    Pinned coordinates: {coords.lat.toFixed(5)},{' '}
                    {coords.lng.toFixed(5)}
                  </p>
                ) : (
                  <p className="text-[11px] text-slate-500">
                    Click anywhere on the map to pin exact incident coordinates.
                  </p>
                )}
              </div>
            </Card>

            <Card>
              <CardHeader
                title="3. Review & Finalize Submission"
                subtitle="Verify or edit AI-extracted fields before saving"
              />
              <div className="space-y-4 p-5">
                {aiAnalysis || audioOnlyExtraction ? (
                  <div className="flex items-center gap-2 rounded-lg border border-teal-200 bg-teal-50 px-3 py-2 text-xs font-medium text-teal-800">
                    <CheckCircle2 className="h-4 w-4 shrink-0" />
                    <span>
                      Fields pre-filled from Gemini AI. Edit any detail below if
                      needed.
                    </span>
                  </div>
                ) : null}

                <div>
                  <label
                    htmlFor="final-title"
                    className="block text-xs font-semibold text-slate-700"
                  >
                    Complaint Title
                  </label>
                  <input
                    id="final-title"
                    type="text"
                    value={finalTitle}
                    onChange={(e) => setFinalTitle(e.target.value)}
                    placeholder="Concise summary title (auto-filled by AI)"
                    className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-teal-600 focus:outline-none"
                  />
                </div>

                <div>
                  <label
                    htmlFor="final-description"
                    className="block text-xs font-semibold text-slate-700"
                  >
                    Verified Description
                  </label>
                  <textarea
                    id="final-description"
                    rows={4}
                    value={finalDescription}
                    onChange={(e) => setFinalDescription(e.target.value)}
                    placeholder="Uses your text description above if left unchanged"
                    className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-teal-600 focus:outline-none"
                  />
                </div>

                {isAdmin ? (
                  <>
                    <div className="grid gap-3 sm:grid-cols-2">
                      <div>
                        <label
                          htmlFor="final-category"
                          className="block text-xs font-semibold text-slate-700"
                        >
                          Final Category
                        </label>
                        <select
                          id="final-category"
                          value={finalCategory || selectedCategoryHint}
                          onChange={(e) =>
                            setFinalCategory(
                              e.target.value as CivicCategory | '',
                            )
                          }
                          className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs text-slate-900 focus:border-teal-600 focus:outline-none"
                        >
                          <option value="">Other / Unclassified</option>
                          {CIVIC_CATEGORIES.map((c) => (
                            <option key={c} value={c}>
                              {c}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div>
                        <label
                          htmlFor="final-priority"
                          className="block text-xs font-semibold text-slate-700"
                        >
                          Provisional Severity
                        </label>
                        <select
                          id="final-priority"
                          value={finalPriority}
                          onChange={(e) =>
                            setFinalPriority(e.target.value as SeverityLevel)
                          }
                          className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs text-slate-900 focus:border-teal-600 focus:outline-none"
                        >
                          {SEVERITY_LEVELS.map((s) => (
                            <option key={s} value={s}>
                              {s}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>

                    <div>
                      <label
                        htmlFor="final-dept"
                        className="block text-xs font-semibold text-slate-700"
                      >
                        Assigned Department
                      </label>
                      <select
                        id="final-dept"
                        value={finalDepartment}
                        onChange={(e) =>
                          setFinalDepartment(e.target.value as Department)
                        }
                        className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs text-slate-900 focus:border-teal-600 focus:outline-none"
                      >
                        {DEPARTMENTS.map((d) => (
                          <option key={d} value={d}>
                            {d}
                          </option>
                        ))}
                      </select>
                    </div>
                  </>
                ) : (
                  <div className="space-y-3">
                    <div>
                      <label
                        htmlFor="final-category"
                        className="block text-xs font-semibold text-slate-700"
                      >
                        Suggested Category
                      </label>
                      <select
                        id="final-category"
                        value={finalCategory || selectedCategoryHint}
                        onChange={(e) =>
                          setFinalCategory(e.target.value as CivicCategory | '')
                        }
                        className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs text-slate-900 focus:border-teal-600 focus:outline-none"
                      >
                        <option value="">Let Gemini AI / Admin classify</option>
                        {CIVIC_CATEGORIES.map((c) => (
                          <option key={c} value={c}>
                            {c}
                          </option>
                        ))}
                      </select>
                    </div>
                    {aiAnalysis ? (
                      <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs text-slate-600">
                        <div>
                          <span className="font-semibold text-slate-800">
                            Provisional AI Severity:{' '}
                          </span>
                          {finalPriority}
                        </div>
                        <div className="mt-0.5">
                          <span className="font-semibold text-slate-800">
                            Recommended Department:{' '}
                          </span>
                          {finalDepartment} (pending administrator review)
                        </div>
                      </div>
                    ) : null}
                  </div>
                )}

                {submitError ? (
                  <div className="rounded-lg border border-rose-200 bg-rose-50 p-3 text-xs text-rose-800">
                    {submitError}
                  </div>
                ) : null}

                {imageRejected ? (
                  <div className="rounded-lg border border-rose-300 bg-rose-50 p-3 text-xs text-rose-800">
                    Submission blocked: remove or replace the auto-declined
                    photograph above ({imageRejected.detected_subject}) before
                    submitting.
                  </div>
                ) : imageFile && aiError ? (
                  <div className="rounded-lg border border-rose-300 bg-rose-50 p-3 text-xs text-rose-800">
                    Submission blocked: retry Gemini AI verification on your
                    uploaded photograph or remove the photo before submitting.
                  </div>
                ) : null}

                <button
                  type="submit"
                  disabled={
                    submitting ||
                    Boolean(imageRejected) ||
                    Boolean(imageFile && aiError)
                  }
                  className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-teal-600 px-4 py-2.5 text-sm font-semibold text-white shadow-xs transition-colors hover:bg-teal-700 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {submitting ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      <span>Submitting Report...</span>
                    </>
                  ) : (
                    <>
                      <Send className="h-4 w-4" />
                      <span>Submit Finalized Complaint</span>
                    </>
                  )}
                </button>
              </div>
            </Card>
          </div>
        </div>
      </form>
    </AppLayout>
  );
}
