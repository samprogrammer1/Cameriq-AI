'use client';

import { useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import { Check, ChevronLeft, ChevronRight, ShieldCheck } from 'lucide-react';
import { ACTION_META_MAP, FRIENDLY_DASHBOARD_PAGES } from '@/lib/permission-labels';

const API_BASE = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:4000/api/v1';

const STEPS = [
  'Organization Details',
  'Organization Branding',
  'Subscription Package',
  'Camera Capacity',
  'AI Module Entitlements',
  'Dashboard Pages',
  'Users & Permissions',
  'Review & Activate',
];

const ALL_MODELS = [
  { slug: 'fire-detector-v1', label: 'FireGuard — Fire Detection' },
  { slug: 'smoke-detector-v1', label: 'SmokeGuard — Smoke Detection' },
  { slug: 'yellow-guard-v1', label: 'YellowGuard — Line & Zone Obstruction' },
  { slug: 'ppe-safety-v1', label: 'HelmetGuard — Safety Helmet & PPE' },
  { slug: 'extinguisher-guard-v1', label: 'ExtinguisherGuard — Visibility & Access' },
  { slug: 'person-detector-v1', label: 'Person Detection' },
  { slug: 'vehicle-detector-v1', label: 'Vehicle Detection' },
  { slug: 'anpr-plate-v1', label: 'Number Plate OCR (ANPR)' },
];

const ALL_ACTIONS = [
  'VIEW_LIVE',
  'VIEW_RECORDINGS',
  'DOWNLOAD_RECORDINGS',
  'DELETE_RECORDINGS',
  'VIEW_EVENTS',
  'CONFIGURE_AI',
  'CONFIGURE_CAMERA',
  'CONFIGURE_ALERTS',
  'MANAGE_USERS',
  'SHARE_CAMERA',
  'VIEW_ANALYTICS',
  'EXPORT_REPORTS',
];

export interface WizardPlanItem {
  id: string;
  code: string;
  name: string;
  monthlyPrice: number;
  currency: string;
  maxCameras: number;
  maxUsers: number;
  maxAiModelsPerCam: number;
  storageGbLimit: number;
  allowedModelSlugs: string[];
  allowedActions: string[];
}

export function ProvisionWizard({
  token,
  plans,
  onSuccess,
}: {
  token: string;
  plans: WizardPlanItem[];
  onSuccess: (msg: string) => void;
}) {
  const [step, setStep] = useState(0);
  const [orgName, setOrgName] = useState('');
  const [industryType, setIndustryType] = useState('manufacturing');
  const [accountStatus, setAccountStatus] = useState('ACTIVE');
  const [workspaceCode, setWorkspaceCode] = useState('');
  const [brandDisplayName, setBrandDisplayName] = useState('');
  const [brandShortName, setBrandShortName] = useState('');
  const [logoDataUrl, setLogoDataUrl] = useState('');
  const [faviconDataUrl, setFaviconDataUrl] = useState('');
  const [primaryColor, setPrimaryColor] = useState('#1E3A8A');
  const [accentColor, setAccentColor] = useState('#2563EB');
  const [planCode, setPlanCode] = useState(plans[0]?.code ?? 'starter');
  const [trialDays, setTrialDays] = useState(14);
  const [maxCameras, setMaxCameras] = useState(25);
  const [maxStreams, setMaxStreams] = useState(25);
  const [maxUsers, setMaxUsers] = useState(20);
  const [maxSites, setMaxSites] = useState(5);
  const [maxViewers, setMaxViewers] = useState(10);
  const [storageGbLimit, setStorageGbLimit] = useState(250);
  const [aiCapacityFps, setAiCapacityFps] = useState(30);
  const [maxAiModelsPerCam, setMaxAiModelsPerCam] = useState(5);
  const [allowedModels, setAllowedModels] = useState<string[]>(ALL_MODELS.map((m) => m.slug));
  const [allowedPages, setAllowedPages] = useState<string[]>(
    FRIENDLY_DASHBOARD_PAGES.map((p) => p.key),
  );
  const [ownerFullName, setOwnerFullName] = useState('');
  const [ownerEmail, setOwnerEmail] = useState('');
  const [ownerPassword, setOwnerPassword] = useState('');
  const [allowedActions, setAllowedActions] = useState<string[]>(ALL_ACTIONS);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleImageUpload = (
    file: File | undefined,
    setter: (val: string) => void,
    label: string,
  ) => {
    if (!file) return;
    if (file.type === 'image/svg+xml' || file.name.toLowerCase().endsWith('.svg')) {
      setErrorMsg(`${label}: SVG uploads are blocked for security. Use PNG, JPEG, or WebP.`);
      return;
    }
    if (!/^image\/(png|jpeg|webp|x-icon|vnd\.microsoft\.icon)$/.test(file.type)) {
      setErrorMsg(`${label}: Unsupported format. Please upload PNG, JPEG, WebP, or ICO.`);
      return;
    }
    if (file.size > 1024 * 1024) {
      setErrorMsg(`${label}: Image must be 1 MB or smaller.`);
      return;
    }
    setErrorMsg(null);
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') setter(reader.result);
    };
    reader.readAsDataURL(file);
  };

  const toggleItem = (list: string[], setList: (v: string[]) => void, item: string) => {
    setList(list.includes(item) ? list.filter((x) => x !== item) : [...list, item]);
  };

  const applyPlanDefaults = (code: string) => {
    setPlanCode(code);
    const p = plans.find((x) => x.code === code);
    if (!p) return;
    setMaxCameras(p.maxCameras);
    setMaxStreams(p.maxCameras);
    setMaxUsers(p.maxUsers);
    setMaxAiModelsPerCam(p.maxAiModelsPerCam);
    setStorageGbLimit(p.storageGbLimit);
    if (p.allowedModelSlugs?.length) setAllowedModels(p.allowedModelSlugs);
    if (p.allowedActions?.length) setAllowedActions(p.allowedActions);
  };

  const submitMutation = useMutation({
    mutationFn: async () => {
      setErrorMsg(null);
      const res = await fetch(`${API_BASE}/super-admin/organizations`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          organizationName: orgName,
          industryType,
          accountStatus,
          workspaceCode: workspaceCode || undefined,
          brandingJson: {
            brandDisplayName: brandDisplayName.trim() || orgName.trim(),
            brandShortName: brandShortName.trim() || (brandDisplayName || orgName).trim().slice(0, 14),
            logoDataUrl: logoDataUrl || undefined,
            faviconDataUrl: faviconDataUrl || undefined,
            primaryColor,
            accentColor,
          },
          planCode,
          trialDays,
          maxCameras,
          maxStreams,
          maxUsers,
          maxSites,
          maxViewers,
          storageGbLimit,
          aiCapacityFps,
          maxAiModelsPerCam,
          allowedModelSlugs: allowedModels,
          allowedPages,
          allowedActions,
          ownerFullName,
          ownerEmail,
          ownerPassword,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.message || 'Provisioning failed');
      return data;
    },
    onSuccess: () => {
      onSuccess(`Provisioned organization "${orgName}" (${accountStatus}) successfully.`);
    },
    onError: (err) => {
      setErrorMsg(err instanceof Error ? err.message : 'Provisioning failed');
    },
  });

  const canNext =
    (step === 0 && orgName.trim().length >= 2) ||
    (step === 1 && (brandDisplayName.trim().length >= 2 || orgName.trim().length >= 2)) ||
    (step === 6 &&
      ownerFullName.trim().length >= 2 &&
      ownerEmail.includes('@') &&
      ownerPassword.length >= 8) ||
    (step !== 0 && step !== 1 && step !== 6);

  return (
    <div className="space-y-6 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-6 shadow-theme-sm">
      <div>
        <h2 className="text-lg font-bold">8-Step Client Provisioning Wizard</h2>
        <p className="text-xs text-[var(--muted)]">
          Guided enterprise onboarding with isolated workspace, capacity limits, and entitlements
        </p>
      </div>

      {/* Stepper */}
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 lg:grid-cols-8">
        {STEPS.map((label, idx) => {
          const active = idx === step;
          const done = idx < step;
          return (
            <button
              key={label}
              type="button"
              onClick={() => idx <= step && setStep(idx)}
              className={`flex flex-col items-start rounded-xl border p-2.5 text-left transition ${
                active
                  ? 'border-[var(--accent)] bg-[var(--accent)]/10 text-[var(--accent)]'
                  : done
                    ? 'border-emerald-500/40 bg-emerald-500/5 text-emerald-500'
                    : 'border-[var(--border)] text-[var(--muted)]'
              }`}
            >
              <span className="text-[10px] font-bold uppercase">
                {done ? '✓ Done' : `Step ${idx + 1}`}
              </span>
              <span className="mt-0.5 line-clamp-1 text-xs font-medium">{label}</span>
            </button>
          );
        })}
      </div>

      {errorMsg && (
        <div className="rounded-xl border border-red-500/40 bg-red-500/10 px-4 py-2.5 text-sm text-red-400">
          {errorMsg}
        </div>
      )}

      {/* Step Content */}
      <div className="min-h-[240px] rounded-xl border border-[var(--border)] bg-[var(--bg)]/40 p-5">
        {step === 0 && (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-medium">Organization Name *</label>
              <input
                value={orgName}
                onChange={(e) => setOrgName(e.target.value)}
                placeholder="Sunrise Logistics Pvt Ltd"
                className="w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3.5 py-2.5 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">Industry Sector</label>
              <select
                value={industryType}
                onChange={(e) => setIndustryType(e.target.value)}
                className="w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3.5 py-2.5 text-sm"
              >
                <option value="manufacturing">Manufacturing &amp; Factory</option>
                <option value="logistics">Warehouse &amp; Logistics</option>
                <option value="retail">Retail &amp; Commercial</option>
                <option value="healthcare">Hospital &amp; Healthcare</option>
                <option value="construction">Construction &amp; Mining</option>
                <option value="general">Enterprise General</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">Account Lifecycle Status</label>
              <select
                value={accountStatus}
                onChange={(e) => setAccountStatus(e.target.value)}
                className="w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3.5 py-2.5 text-sm"
              >
                <option value="ACTIVE">Active Account</option>
                <option value="TRIAL">Trial Account</option>
                <option value="DRAFT">Draft Provisioning</option>
                <option value="PENDING_PAYMENT">Pending Payment</option>
                <option value="SUSPENDED">Suspended Account</option>
              </select>
            </div>
            {accountStatus === 'TRIAL' && (
              <div>
                <label className="mb-1 block text-xs font-medium">Trial Duration (Days)</label>
                <input
                  type="number"
                  min={1}
                  max={90}
                  value={trialDays}
                  onChange={(e) => setTrialDays(Number(e.target.value))}
                  className="w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3.5 py-2.5 text-sm"
                />
              </div>
            )}
          </div>
        )}

        {step === 1 && (
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            <div className="space-y-4">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-medium">Company Display Name *</label>
                  <input
                    value={brandDisplayName}
                    onChange={(e) => setBrandDisplayName(e.target.value)}
                    placeholder={orgName || 'Client Company Name'}
                    className="w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium">Short Brand Name</label>
                  <input
                    value={brandShortName}
                    onChange={(e) => setBrandShortName(e.target.value)}
                    placeholder="e.g. APEX"
                    className="w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-sm"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium">Workspace Code (auto if blank)</label>
                <input
                  value={workspaceCode}
                  onChange={(e) => setWorkspaceCode(e.target.value)}
                  placeholder="WS-CLIENT-01"
                  className="w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 py-2 font-mono text-sm"
                />
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-medium">Main Logo (PNG/JPG/WebP, ≤1MB)</label>
                  <input
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    onChange={(e) => handleImageUpload(e.target.files?.[0], setLogoDataUrl, 'Main Logo')}
                    className="w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-2.5 py-1.5 text-xs"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium">Favicon (PNG/ICO/WebP)</label>
                  <input
                    type="file"
                    accept="image/png,image/x-icon,image/webp"
                    onChange={(e) => handleImageUpload(e.target.files?.[0], setFaviconDataUrl, 'Favicon')}
                    className="w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-2.5 py-1.5 text-xs"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-medium">Primary Color</label>
                  <div className="flex items-center gap-2">
                    <input
                      type="color"
                      value={primaryColor}
                      onChange={(e) => setPrimaryColor(e.target.value)}
                      className="h-9 w-12 cursor-pointer rounded border border-[var(--border)] bg-transparent"
                    />
                    <span className="font-mono text-xs">{primaryColor}</span>
                  </div>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium">Accent Color</label>
                  <div className="flex items-center gap-2">
                    <input
                      type="color"
                      value={accentColor}
                      onChange={(e) => setAccentColor(e.target.value)}
                      className="h-9 w-12 cursor-pointer rounded border border-[var(--border)] bg-transparent"
                    />
                    <span className="font-mono text-xs">{accentColor}</span>
                  </div>
                </div>
              </div>
            </div>

            {/* Live Customer Dashboard & Header Preview */}
            <div className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-4">
              <p className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-[var(--muted)]">
                Live Client Workspace Preview
              </p>
              <div className="overflow-hidden rounded-lg border border-[var(--border)] bg-[var(--bg)]">
                <div
                  className="flex items-center justify-between px-4 py-2.5 text-white"
                  style={{ backgroundColor: primaryColor }}
                >
                  <div className="flex items-center gap-2.5">
                    {logoDataUrl ? (
                      <img
                        src={logoDataUrl}
                        alt="Client Logo Preview"
                        className="h-6 w-auto rounded bg-white/95 px-1.5 py-0.5 object-contain"
                      />
                    ) : (
                      <span
                        className="flex h-6 w-6 items-center justify-center rounded text-xs font-bold"
                        style={{ backgroundColor: accentColor }}
                      >
                        {(brandDisplayName || orgName || 'C')[0].toUpperCase()}
                      </span>
                    )}
                    <span className="text-xs font-semibold">
                      {brandDisplayName || orgName || 'Client Company Name'}
                    </span>
                  </div>
                  <span className="text-[10px] opacity-80">AI-Powered CCTV Monitoring</span>
                </div>
                <div className="p-4 text-xs text-[var(--muted)]">
                  Sidebar, header, and reports will display{' '}
                  <strong>{brandDisplayName || orgName || 'Client Company'}</strong> branding with
                  discreet footer: <em>&ldquo;Powered by SBC × NOVYX Solutions&rdquo;</em>.
                </div>
              </div>
            </div>
          </div>
        )}

        {step === 2 && (
          <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
            {plans.map((p) => {
              const selected = planCode === p.code;
              return (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => applyPlanDefaults(p.code)}
                  className={`rounded-xl border p-4 text-left transition ${
                    selected
                      ? 'border-[var(--accent)] bg-[var(--accent)]/10'
                      : 'border-[var(--border)] bg-[var(--surface)]'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="font-bold">{p.name}</span>
                    {selected && <Check className="h-4 w-4 text-[var(--accent)]" />}
                  </div>
                  <p className="mt-1 text-lg font-bold">
                    {p.currency} {p.monthlyPrice.toLocaleString()}/mo
                  </p>
                  <p className="mt-1 text-xs text-[var(--muted)]">
                    Up to {p.maxCameras} cameras · {p.maxUsers} users · {p.storageGbLimit} GB
                  </p>
                </button>
              );
            })}
          </div>
        )}

        {step === 3 && (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {[
              ['Registered Cameras', maxCameras, setMaxCameras],
              ['Active Streams', maxStreams, setMaxStreams],
              ['Team Users', maxUsers, setMaxUsers],
              ['Sites', maxSites, setMaxSites],
              ['Concurrent Viewers', maxViewers, setMaxViewers],
              ['Storage Limit (GB)', storageGbLimit, setStorageGbLimit],
              ['AI Capacity (FPS)', aiCapacityFps, setAiCapacityFps],
              ['AI Models / Camera', maxAiModelsPerCam, setMaxAiModelsPerCam],
            ].map(([label, val, setter]) => (
              <div key={String(label)}>
                <label className="mb-1 block text-xs font-medium">{String(label)}</label>
                <input
                  type="number"
                  min={1}
                  value={Number(val)}
                  onChange={(e) => (setter as (n: number) => void)(Number(e.target.value))}
                  className="w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-sm"
                />
              </div>
            ))}
          </div>
        )}

        {step === 4 && (
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            {ALL_MODELS.map((m) => (
              <label
                key={m.slug}
                className="flex cursor-pointer items-center gap-3 rounded-xl border border-[var(--border)] bg-[var(--surface)] p-3 text-sm"
              >
                <input
                  type="checkbox"
                  checked={allowedModels.includes(m.slug)}
                  onChange={() => toggleItem(allowedModels, setAllowedModels, m.slug)}
                />
                <span>{m.label}</span>
              </label>
            ))}
          </div>
        )}

        {step === 5 && (
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-4">
            {FRIENDLY_DASHBOARD_PAGES.map((p) => (
              <label
                key={p.key}
                className="flex cursor-pointer items-center gap-2.5 rounded-xl border border-[var(--border)] bg-[var(--surface)] p-3 text-xs font-medium"
              >
                <input
                  type="checkbox"
                  checked={allowedPages.includes(p.key)}
                  onChange={() => toggleItem(allowedPages, setAllowedPages, p.key)}
                />
                <span>{p.label}</span>
              </label>
            ))}
          </div>
        )}

        {step === 6 && (
          <div className="space-y-4">
            <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
              <div>
                <label className="mb-1 block text-xs font-medium">Owner Full Name *</label>
                <input
                  value={ownerFullName}
                  onChange={(e) => setOwnerFullName(e.target.value)}
                  placeholder="Rahul Sharma"
                  className="w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3.5 py-2.5 text-sm"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium">Owner Email *</label>
                <input
                  type="email"
                  value={ownerEmail}
                  onChange={(e) => setOwnerEmail(e.target.value)}
                  placeholder="rahul@company.com"
                  className="w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3.5 py-2.5 text-sm"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium">Initial Password (min 8 chars) *</label>
                <input
                  type="password"
                  value={ownerPassword}
                  onChange={(e) => setOwnerPassword(e.target.value)}
                  className="w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3.5 py-2.5 text-sm"
                />
              </div>
            </div>
            <div>
              <p className="mb-2 text-xs font-semibold uppercase text-[var(--muted)]">
                Organization Capabilities
              </p>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4">
                {ALL_ACTIONS.map((act) => (
                  <label
                    key={act}
                    className="flex cursor-pointer items-center gap-2 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-xs"
                  >
                    <input
                      type="checkbox"
                      checked={allowedActions.includes(act)}
                      onChange={() => toggleItem(allowedActions, setAllowedActions, act)}
                    />
                    <span>{ACTION_META_MAP.get(act)?.label ?? act}</span>
                  </label>
                ))}
              </div>
            </div>
          </div>
        )}

        {step === 7 && (
          <div className="space-y-3 text-sm">
            <div className="flex items-center gap-2 text-emerald-500">
              <ShieldCheck className="h-5 w-5" />
              <span className="font-semibold">Ready to Provision Client Workspace</span>
            </div>
            <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
              <div className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-4">
                <p className="text-xs font-semibold uppercase text-[var(--muted)]">Organization</p>
                <p className="mt-1 font-bold">{orgName}</p>
                <p className="text-xs text-[var(--muted)]">
                  Status: {accountStatus} · Industry: {industryType} · Package: {planCode}
                </p>
              </div>
              <div className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-4">
                <p className="text-xs font-semibold uppercase text-[var(--muted)]">Owner &amp; Capacity</p>
                <p className="mt-1 font-bold">
                  {ownerFullName} ({ownerEmail})
                </p>
                <p className="text-xs text-[var(--muted)]">
                  {maxCameras} cams · {maxStreams} streams · {maxUsers} users · {maxSites} sites ·{' '}
                  {storageGbLimit} GB
                </p>
              </div>
            </div>
            <p className="text-xs text-[var(--muted)]">
              AI Modules: {allowedModels.length} enabled · Dashboard Pages: {allowedPages.length}{' '}
              enabled · Capabilities: {allowedActions.length} enabled
            </p>
          </div>
        )}
      </div>

      {/* Navigation Footer */}
      <div className="flex items-center justify-between">
        <button
          type="button"
          onClick={() => setStep((s) => Math.max(0, s - 1))}
          disabled={step === 0}
          className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--border)] px-4 py-2 text-xs font-semibold disabled:opacity-40"
        >
          <ChevronLeft className="h-4 w-4" />
          Previous
        </button>

        {step < STEPS.length - 1 ? (
          <button
            type="button"
            onClick={() => setStep((s) => Math.min(STEPS.length - 1, s + 1))}
            disabled={!canNext}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--accent)] px-5 py-2 text-xs font-semibold text-white disabled:opacity-40"
          >
            Next Step
            <ChevronRight className="h-4 w-4" />
          </button>
        ) : (
          <button
            type="button"
            onClick={() => submitMutation.mutate()}
            disabled={submitMutation.isPending}
            className="rounded-xl bg-emerald-600 px-6 py-2.5 text-xs font-semibold text-white hover:bg-emerald-500 disabled:opacity-50"
          >
            {submitMutation.isPending ? 'Provisioning...' : 'Activate & Provision Workspace'}
          </button>
        )}
      </div>
    </div>
  );
}
