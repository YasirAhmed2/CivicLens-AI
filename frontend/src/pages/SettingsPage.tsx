import {
  Building2,
  CheckCircle2,
  Database,
  Loader2,
  RefreshCw,
  Save,
  ShieldCheck,
  Trash2,
} from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import { AppLayout } from '../components/layout/AppLayout';
import { Card, CardHeader } from '../components/ui/Card';
import { civicApi } from '../services/api';
import type {
  AiHealthStatus,
  AppSettings,
  DepartmentRule,
} from '../types/civic';

export function SettingsPage() {
  const [settings, setSettings] = useState<AppSettings | null>(null);
  const [departmentRules, setDepartmentRules] = useState<DepartmentRule[]>([]);
  const [aiProbe, setAiProbe] = useState<AiHealthStatus | null>(null);
  const [probing, setProbing] = useState(false);

  const [municipalityName, setMunicipalityName] = useState('');
  const [showSampleDefault, setShowSampleDefault] = useState(true);
  const [slaCritical, setSlaCritical] = useState(6);
  const [slaHigh, setSlaHigh] = useState(24);
  const [slaMedium, setSlaMedium] = useState(72);
  const [similarityThreshold, setSimilarityThreshold] = useState(0.75);

  const [saving, setSaving] = useState(false);
  const [savingRuleId, setSavingRuleId] = useState<number | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const loadSettings = () => {
    civicApi
      .getSettings()
      .then((s) => {
        setSettings(s);
        setMunicipalityName(s.municipality_name);
        setShowSampleDefault(s.show_sample_data);
        setSlaCritical(s.sla_critical_hours);
        setSlaHigh(s.sla_high_hours);
        setSlaMedium(s.sla_medium_hours);
        setSimilarityThreshold(s.duplicate_similarity_threshold ?? 0.75);
      })
      .catch((err: unknown) => {
        setError(
          err instanceof Error ? err.message : 'Failed to load settings.',
        );
      });

    civicApi
      .getIntelligenceSummary()
      .then((summary) => setDepartmentRules(summary.department_rules))
      .catch(() => {
        // Ignore if summary fails initially
      });
  };

  useEffect(() => {
    loadSettings();
  }, []);

  const handleSaveSettings = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setMessage(null);
    setError(null);
    try {
      const updated = await civicApi.updateSettings({
        municipality_name: municipalityName,
        show_sample_data: showSampleDefault,
        sla_critical_hours: slaCritical,
        sla_high_hours: slaHigh,
        sla_medium_hours: slaMedium,
        duplicate_similarity_threshold: similarityThreshold,
      });
      setSettings(updated);
      setMessage('Operational settings & similarity threshold saved.');
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to save settings.');
    } finally {
      setSaving(false);
    }
  };

  const handleUpdateRule = async (
    rule: DepartmentRule,
    patch: Partial<DepartmentRule>,
  ) => {
    setSavingRuleId(rule.id);
    setMessage(null);
    setError(null);
    try {
      const res = await civicApi.updateDepartmentRule(rule.id, patch);
      setDepartmentRules(res.departments);
      setMessage(`Updated routing rule for ${rule.category_rule ?? rule.name}.`);
    } catch (err: unknown) {
      setError(
        err instanceof Error ? err.message : 'Failed to update department rule.',
      );
    } finally {
      setSavingRuleId(null);
    }
  };

  const handleProbeGemini = async () => {
    setProbing(true);
    setError(null);
    try {
      const health = await civicApi.getAiHealth(true);
      setAiProbe(health);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Probe failed.');
    } finally {
      setProbing(false);
    }
  };

  const handleResetSample = async () => {
    setMessage(null);
    setError(null);
    try {
      const res = await civicApi.resetSampleData();
      setSettings(res.settings);
      setMessage(
        `Restored ${res.restored_count} labeled sample demonstration records.`,
      );
    } catch (err: unknown) {
      setError(
        err instanceof Error ? err.message : 'Failed to reset sample data.',
      );
    }
  };

  const handleClearSample = async () => {
    setMessage(null);
    setError(null);
    try {
      const res = await civicApi.clearSampleData();
      setSettings(res.settings);
      setMessage(
        `Removed ${res.deleted_count} sample record(s). Citizen submissions preserved.`,
      );
    } catch (err: unknown) {
      setError(
        err instanceof Error ? err.message : 'Failed to clear sample data.',
      );
    }
  };

  return (
    <AppLayout
      title="Settings"
      subtitle="Gemini AI runtime diagnostics, duplicate threshold, department routing rules, and SLA targets"
    >
      <div className="space-y-6">
        {message ? (
          <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 p-3.5 text-xs font-medium text-emerald-800">
            <CheckCircle2 className="h-4 w-4 shrink-0" />
            <span>{message}</span>
          </div>
        ) : null}

        {error ? (
          <div className="rounded-xl border border-rose-200 bg-rose-50 p-3.5 text-xs text-rose-800">
            {error}
          </div>
        ) : null}

        <div className="grid gap-6 lg:grid-cols-2">
          {/* Gemini AI Server Configuration Status */}
          <Card>
            <CardHeader
              title="Gemini AI Engine Status"
              subtitle="Configured strictly via backend environment variables (no API keys stored in DB)"
              action={
                <button
                  type="button"
                  onClick={handleProbeGemini}
                  disabled={probing}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-60"
                >
                  {probing ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <ShieldCheck className="h-3.5 w-3.5 text-teal-700" />
                  )}
                  Test Live Connection
                </button>
              }
            />
            <div className="space-y-3 p-5 text-xs">
              <div className="flex items-center justify-between rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2.5">
                <span className="font-medium text-slate-600">
                  GEMINI_API_KEY Status
                </span>
                <span
                  className={`font-semibold ${
                    settings?.ai_runtime.gemini_configured
                      ? 'text-emerald-700'
                      : 'text-amber-700'
                  }`}
                >
                  {settings?.ai_runtime.gemini_configured
                    ? 'Configured on Server'
                    : 'Not Configured (Set in backend/.env)'}
                </span>
              </div>

              <div className="flex items-center justify-between rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2.5">
                <span className="font-medium text-slate-600">
                  Multimodal / Embedding Models
                </span>
                <span className="font-mono font-semibold text-slate-900">
                  {settings?.ai_runtime.gemini_model ?? '—'} ·{' '}
                  {settings?.ai_runtime.gemini_embedding_model ??
                    'gemini-embedding-001'}
                </span>
              </div>

              <div className="flex items-center justify-between rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2.5">
                <span className="font-medium text-slate-600">
                  API Timeout / Max Upload Size
                </span>
                <span className="font-medium text-slate-900">
                  {settings
                    ? `${Math.round(settings.ai_runtime.ai_timeout_ms / 1000)}s / ${settings.ai_runtime.max_file_size_mb} MB`
                    : '—'}
                </span>
              </div>

              {aiProbe ? (
                <div
                  className={`rounded-lg border p-3 ${
                    aiProbe.live_reachable
                      ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
                      : 'border-rose-200 bg-rose-50 text-rose-900'
                  }`}
                >
                  <p className="font-semibold">
                    Live Probe:{' '}
                    {aiProbe.live_reachable ? 'Connected' : 'Failed'}
                  </p>
                  {aiProbe.probe_message ? (
                    <p className="mt-0.5">{aiProbe.probe_message}</p>
                  ) : null}
                </div>
              ) : null}
            </div>
          </Card>

          {/* Sample vs Real Data Management */}
          <Card>
            <CardHeader
              title="Dataset & Sample Data Management"
              subtitle="Clearly separate demonstration data from actual citizen reports"
            />
            <div className="space-y-4 p-5 text-xs">
              <div className="grid grid-cols-3 gap-3 text-center">
                <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
                  <div className="text-lg font-bold text-slate-900">
                    {settings?.database_stats.total_records ?? 0}
                  </div>
                  <div className="text-[11px] text-slate-500">Total</div>
                </div>
                <div className="rounded-lg border border-teal-200 bg-teal-50/60 p-3">
                  <div className="text-lg font-bold text-teal-800">
                    {settings?.database_stats.real_records ?? 0}
                  </div>
                  <div className="text-[11px] text-teal-700">
                    Citizen Reports
                  </div>
                </div>
                <div className="rounded-lg border border-violet-200 bg-violet-50/60 p-3">
                  <div className="text-lg font-bold text-violet-800">
                    {settings?.database_stats.sample_records ?? 0}
                  </div>
                  <div className="text-[11px] text-violet-700">Sample Data</div>
                </div>
              </div>

              <div className="flex flex-wrap gap-2.5 pt-1">
                <button
                  type="button"
                  onClick={handleResetSample}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  <RefreshCw className="h-3.5 w-3.5 text-teal-700" />
                  Restore Sample Dataset
                </button>
                <button
                  type="button"
                  onClick={handleClearSample}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-700 hover:bg-rose-100"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  Clear Sample Data Only
                </button>
              </div>
            </div>
          </Card>
        </div>

        {/* Operational Preferences & Duplicate Similarity Threshold */}
        <Card>
          <CardHeader
            title="Municipal Operations, Similarity Threshold & SLA Targets"
            subtitle="Persisted in SQLite app_settings"
          />
          <form onSubmit={handleSaveSettings} className="space-y-4 p-5">
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="muni-name"
                  className="block text-xs font-semibold text-slate-700"
                >
                  Municipality / Operations Center Name
                </label>
                <input
                  id="muni-name"
                  type="text"
                  value={municipalityName}
                  onChange={(e) => setMunicipalityName(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-teal-600 focus:outline-none"
                />
              </div>

              <div>
                <label
                  htmlFor="dup-threshold"
                  className="block text-xs font-semibold text-slate-700"
                >
                  Duplicate Detection Similarity Threshold (
                  {Math.round(similarityThreshold * 100)}%)
                </label>
                <div className="mt-2 flex items-center gap-3">
                  <input
                    id="dup-threshold"
                    type="range"
                    min={0.5}
                    max={0.95}
                    step={0.01}
                    value={similarityThreshold}
                    onChange={(e) =>
                      setSimilarityThreshold(Number(e.target.value))
                    }
                    className="flex-1 accent-teal-600"
                  />
                  <span className="w-14 rounded border border-slate-200 bg-slate-50 px-2 py-1 text-center font-mono text-xs font-semibold text-slate-800">
                    {similarityThreshold.toFixed(2)}
                  </span>
                </div>
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-4">
              <div>
                <label
                  htmlFor="sla-critical"
                  className="block text-xs font-semibold text-slate-700"
                >
                  Critical SLA (hours)
                </label>
                <input
                  id="sla-critical"
                  type="number"
                  min={1}
                  max={72}
                  value={slaCritical}
                  onChange={(e) => setSlaCritical(Number(e.target.value))}
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-teal-600 focus:outline-none"
                />
              </div>
              <div>
                <label
                  htmlFor="sla-high"
                  className="block text-xs font-semibold text-slate-700"
                >
                  High SLA (hours)
                </label>
                <input
                  id="sla-high"
                  type="number"
                  min={1}
                  max={168}
                  value={slaHigh}
                  onChange={(e) => setSlaHigh(Number(e.target.value))}
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-teal-600 focus:outline-none"
                />
              </div>
              <div>
                <label
                  htmlFor="sla-medium"
                  className="block text-xs font-semibold text-slate-700"
                >
                  Medium SLA (hours)
                </label>
                <input
                  id="sla-medium"
                  type="number"
                  min={1}
                  max={720}
                  value={slaMedium}
                  onChange={(e) => setSlaMedium(Number(e.target.value))}
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-teal-600 focus:outline-none"
                />
              </div>

              <div className="flex items-end">
                <label className="flex w-full items-center justify-between gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-medium text-slate-700">
                  <span className="inline-flex items-center gap-1.5">
                    <Database className="h-3.5 w-3.5 text-violet-700" />
                    Default Sample View
                  </span>
                  <input
                    type="checkbox"
                    checked={showSampleDefault}
                    onChange={(e) => setShowSampleDefault(e.target.checked)}
                    className="rounded border-slate-300 text-teal-600 focus:ring-teal-600"
                  />
                </label>
              </div>
            </div>

            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-2 rounded-lg bg-teal-600 px-4 py-2 text-xs font-semibold text-white hover:bg-teal-700 disabled:opacity-60"
            >
              {saving ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Save className="h-3.5 w-3.5" />
              )}
              Save Operational Settings
            </button>
          </form>
        </Card>

        {/* Configurable Department Routing Rules */}
        <Card>
          <CardHeader
            title="Configurable Department Routing Rules"
            subtitle="Category-to-department mapping and SLA hours used by the routing engine"
          />
          <div className="divide-y divide-slate-100">
            {departmentRules.map((rule) => (
              <div
                key={rule.id}
                className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5 text-xs"
              >
                <div className="min-w-[220px] flex-1">
                  <div className="flex items-center gap-2 font-semibold text-slate-900">
                    <Building2 className="h-4 w-4 text-teal-700" />
                    <span>{rule.category_rule ?? 'Unassigned'}</span>
                    <span className="text-slate-400">&rarr;</span>
                    <span className="text-teal-800">{rule.name}</span>
                  </div>
                  <p className="mt-0.5 text-slate-500">{rule.description}</p>
                </div>

                <div className="flex items-center gap-3">
                  <label className="flex items-center gap-1.5 text-slate-600">
                    <span>SLA (h):</span>
                    <input
                      type="number"
                      min={1}
                      max={720}
                      defaultValue={rule.sla_hours}
                      onBlur={(e) => {
                        const val = Number(e.target.value);
                        if (val > 0 && val !== rule.sla_hours) {
                          void handleUpdateRule(rule, { sla_hours: val });
                        }
                      }}
                      className="w-16 rounded border border-slate-300 px-2 py-1 text-xs text-slate-900"
                    />
                  </label>

                  <label className="inline-flex items-center gap-1.5 font-medium text-slate-700">
                    <input
                      type="checkbox"
                      checked={rule.active}
                      disabled={savingRuleId === rule.id}
                      onChange={(e) =>
                        void handleUpdateRule(rule, {
                          active: e.target.checked,
                        })
                      }
                      className="rounded border-slate-300 text-teal-600 focus:ring-teal-600"
                    />
                    Active
                  </label>
                </div>
              </div>
            ))}
          </div>
        </Card>
      </div>
    </AppLayout>
  );
}
