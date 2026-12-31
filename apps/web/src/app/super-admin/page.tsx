'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Activity,
  ArrowLeft,
  Bell,
  Building2,
  Camera,
  Check,
  Copy,
  Cpu,
  CreditCard,
  ExternalLink,
  FileText,
  LayoutDashboard,
  LogOut,
  Mail,
  Menu,
  Moon,
  Package,
  Palette,
  Plus,
  Receipt,
  Server,
  Shield,
  SlidersHorizontal,
  Sun,
  Terminal,
  Ticket,
  TrendingUp,
  Users,
  Video,
  X,
} from 'lucide-react';
import { PartnerLogosStrip } from '@/components/branding/PartnerBranding';
import { ProvisionWizard } from '@/components/super-admin/ProvisionWizard';
import { SuperAdminPanels } from '@/components/super-admin/SuperAdminPanels';
import { ConfirmModal } from '@/components/ui/ConfirmModal';
import { BRANDING } from '@/config/branding';
import { ACTION_META_MAP, FRIENDLY_DASHBOARD_PAGES } from '@/lib/permission-labels';
import { useAuthStore } from '@/stores/auth-store';

const API_BASE = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:4000/api/v1';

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

const ALL_MODELS = [
  { slug: 'fire-detector-v1', label: 'Fire Detection' },
  { slug: 'smoke-detector-v1', label: 'Smoke Detection' },
  { slug: 'yellow-guard-v1', label: 'YellowGuard AI' },
  { slug: 'extinguisher-guard-v1', label: 'ExtinguisherGuard AI' },
  { slug: 'person-detector-v1', label: 'Person Detection' },
  { slug: 'vehicle-detector-v1', label: 'Vehicle Detection' },
  { slug: 'anpr-plate-v1', label: 'Number Plate OCR' },
  { slug: 'ppe-safety-v1', label: 'Worker Safety PPE' },
];

const ALL_DASHBOARD_PAGES = [
  { key: 'overview', label: 'Overview' },
  { key: 'live', label: 'Live Monitoring' },
  { key: 'cameras', label: 'Cameras' },
  { key: 'events', label: 'Events & Alerts' },
  { key: 'models', label: 'AI Models' },
  { key: 'yellow-guard', label: 'YellowGuard AI' },
  { key: 'extinguishers', label: 'ExtinguisherGuard' },
  { key: 'vehicles', label: 'Vehicle Intelligence' },
  { key: 'safety', label: 'Worker Safety' },
  { key: 'assistant', label: 'AI Assistant' },
  { key: 'reports', label: 'Reports' },
  { key: 'users', label: 'Users & Permissions' },
  { key: 'integrations', label: 'Integrations' },
  { key: 'billing', label: 'Billing' },
  { key: 'settings', label: 'Settings' },
];

interface PlanItem {
  id: string;
  code: string;
  name: string;
  tagline: string | null;
  monthlyPrice: number;
  yearlyPrice: number;
  currency: string;
  maxCameras: number;
  maxUsers: number;
  maxAiModelsPerCam: number;
  storageGbLimit: number;
  allowedModelSlugs: string[];
  allowedActions: string[];
  features: string[];
  isPopular: boolean;
  isActive: boolean;
  sortOrder: number;
}

interface OrgItem {
  id: string;
  name: string;
  slug: string;
  industryType: string;
  allowedPages?: string[];
  subscriptions: Array<{
    planCode: string;
    maxCameras: number;
    maxUsers: number;
    storageGbLimit: number;
    status: string;
  }>;
  modelEntitlements?: Array<{ model: { slug: string; name: string }; enabled: boolean }>;
  actionEntitlements?: Array<{ action: string; enabled: boolean }>;
  _count: { users: number; cameras: number; events: number; sites: number };
}

function ToggleSwitch({
  checked,
  onChange,
  label,
}: {
  checked: boolean;
  onChange: () => void;
  label: string;
}) {
  return (
    <button
      type="button"
      onClick={onChange}
      className="flex items-center justify-between rounded-xl border border-[var(--border)] px-3 py-2 text-left text-xs transition hover:bg-[var(--border)]/30"
    >
      <span className="truncate pr-2">{label}</span>
      <span
        className={`relative inline-flex h-4 w-7 shrink-0 items-center rounded-full transition ${
          checked ? 'bg-[var(--accent)]' : 'bg-slate-500'
        }`}
      >
        <span
          className={`inline-block h-3 w-3 transform rounded-full bg-white transition ${
            checked ? 'translate-x-3.5' : 'translate-x-0.5'
          }`}
        />
      </span>
    </button>
  );
}

interface InquiryItem {
  id: string;
  fullName: string;
  email: string;
  message: string;
  planCode: string | null;
  status: string;
  createdAt: string;
}

type AdminTab =
  | 'overview'
  | 'organizations'
  | 'inquiries'
  | 'provision'
  | 'packages'
  | 'subscriptions'
  | 'invoices'
  | 'revenue'
  | 'ai-registry'
  | 'camera-health'
  | 'infrastructure'
  | 'notifications'
  | 'support'
  | 'admin-roles'
  | 'audit-logs'
  | 'branding'
  | 'platform-settings'
  | 'org-access';

export default function SuperAdminPage() {
  const queryClient = useQueryClient();
  const theme = useAuthStore((s) => s.theme);
  const toggleTheme = useAuthStore((s) => s.toggleTheme);
  const [token, setToken] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<AdminTab>('overview');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [confirmLogout, setConfirmLogout] = useState(false);

  useEffect(() => {
    const saved = window.sessionStorage.getItem('cameriq_super_admin_token');
    if (saved) setToken(saved);
  }, []);

  const [loginEmail, setLoginEmail] = useState('superadmin@cameriq.ai');
  const [loginPassword, setLoginPassword] = useState('');
  const [loginError, setLoginError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  // Provision Org State
  const [orgName, setOrgName] = useState('');
  const [industry, setIndustry] = useState('manufacturing');
  const [ownerName, setOwnerName] = useState('');
  const [ownerEmail, setOwnerEmail] = useState('');
  const [ownerPassword, setOwnerPassword] = useState('');
  const [planCode, setPlanCode] = useState('growth');
  const [maxCameras, setMaxCameras] = useState(35);
  const [maxUsers, setMaxUsers] = useState(30);
  const [storageGbLimit, setStorageGbLimit] = useState(500);
  const [selectedActions, setSelectedActions] = useState<string[]>(ALL_ACTIONS);
  const [selectedModels, setSelectedModels] = useState<string[]>([
    'fire-detector-v1',
    'smoke-detector-v1',
    'yellow-guard-v1',
    'extinguisher-guard-v1',
    'person-detector-v1',
  ]);
  const [selectedPages, setSelectedPages] = useState<string[]>(ALL_DASHBOARD_PAGES.map((p) => p.key));

  // Edit Org Drawer State
  const [editingOrg, setEditingOrg] = useState<OrgItem | null>(null);
  const [editPlan, setEditPlan] = useState('growth');
  const [editMaxCameras, setEditMaxCameras] = useState(35);
  const [editMaxUsers, setEditMaxUsers] = useState(30);
  const [editStorageGb, setEditStorageGb] = useState(500);
  const [editStatus, setEditStatus] = useState('active');
  const [editModels, setEditModels] = useState<string[]>([]);
  const [editActions, setEditActions] = useState<string[]>([]);
  const [editPages, setEditPages] = useState<string[]>([]);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const copyText = (key: string, value: string) => {
    navigator.clipboard?.writeText(value);
    setCopiedKey(key);
    setTimeout(() => setCopiedKey((prev) => (prev === key ? null : prev)), 2000);
  };

  // Create / Edit Package Modal State
  const [planModalOpen, setPlanModalOpen] = useState(false);
  const [editingPlan, setEditingPlan] = useState<PlanItem | null>(null);
  const [pCode, setPCode] = useState('');
  const [pName, setPName] = useState('');
  const [pTagline, setPTagline] = useState('');
  const [pMonthly, setPMonthly] = useState(9999);
  const [pYearly, setPYearly] = useState(99990);
  const [pCurrency, setPCurrency] = useState('INR');
  const [pMaxCam, setPMaxCam] = useState(20);
  const [pMaxUsers, setPMaxUsers] = useState(20);
  const [pMaxAiPerCam, setPMaxAiPerCam] = useState(4);
  const [pStorage, setPStorage] = useState(250);
  const [pModels, setPModels] = useState<string[]>(['fire-detector-v1', 'person-detector-v1']);
  const [pActions, setPActions] = useState<string[]>(ALL_ACTIONS);
  const [pFeatures, setPFeatures] = useState('');
  const [pPopular, setPPopular] = useState(false);
  const [pActive, setPActive] = useState(true);

  const loginMutation = useMutation({
    mutationFn: async () => {
      const res = await fetch(`${API_BASE}/super-admin/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: loginEmail, password: loginPassword }),
      });
      if (!res.ok) throw new Error('Invalid Super Admin email or password');
      return res.json() as Promise<{ accessToken: string; email: string }>;
    },
    onSuccess: (data) => {
      window.sessionStorage.setItem('cameriq_super_admin_token', data.accessToken);
      setToken(data.accessToken);
      setLoginError(null);
    },
    onError: (err: Error) => setLoginError(err.message),
  });

  const { data: orgs = [], isLoading: orgsLoading } = useQuery({
    queryKey: ['super-admin-orgs', token],
    enabled: Boolean(token),
    queryFn: async () => {
      const res = await fetch(`${API_BASE}/super-admin/organizations`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) throw new Error('Failed to load organizations');
      return res.json() as Promise<OrgItem[]>;
    },
  });

  const { data: plans = [], isLoading: plansLoading } = useQuery({
    queryKey: ['super-admin-plans', token],
    enabled: Boolean(token),
    queryFn: async () => {
      const res = await fetch(`${API_BASE}/super-admin/plans`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) throw new Error('Failed to load packages');
      return res.json() as Promise<PlanItem[]>;
    },
  });

  const { data: inquiries = [], isLoading: inquiriesLoading } = useQuery({
    queryKey: ['super-admin-inquiries', token],
    enabled: Boolean(token),
    queryFn: async () => {
      const res = await fetch(`${API_BASE}/super-admin/inquiries`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) throw new Error('Failed to load inquiries');
      return res.json() as Promise<InquiryItem[]>;
    },
  });

  const { data: saOverview } = useQuery({
    queryKey: ['super-admin-overview', token],
    enabled: Boolean(token),
    queryFn: async () => {
      const res = await fetch(`${API_BASE}/super-admin/overview`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) return null;
      return res.json();
    },
  });

  const updateInquiryMutation = useMutation({
    mutationFn: async ({ id, status }: { id: string; status: string }) => {
      const res = await fetch(`${API_BASE}/super-admin/inquiries/${id}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ status }),
      });
      if (!res.ok) throw new Error('Failed to update inquiry');
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['super-admin-inquiries'] });
    },
  });

  const applyPlanToProvision = (code: string) => {
    setPlanCode(code);
    const found = plans.find((p) => p.code === code);
    if (found) {
      setMaxCameras(found.maxCameras);
      setMaxUsers(found.maxUsers);
      setStorageGbLimit(found.storageGbLimit);
      setSelectedModels(found.allowedModelSlugs);
      setSelectedActions(found.allowedActions.length > 0 ? found.allowedActions : ALL_ACTIONS);
    }
  };

  const provisionMutation = useMutation({
    mutationFn: async () => {
      const res = await fetch(`${API_BASE}/super-admin/organizations`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          organizationName: orgName,
          industryType: industry,
          ownerFullName: ownerName,
          ownerEmail,
          ownerPassword,
          planCode,
          maxCameras: Number(maxCameras),
          maxUsers: Number(maxUsers),
          storageGbLimit: Number(storageGbLimit),
          allowedActions: selectedActions,
          allowedModelSlugs: selectedModels,
          allowedPages: selectedPages,
        }),
      });
      if (!res.ok) {
        const text = await res.text();
        throw new Error(text || 'Provisioning failed');
      }
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['super-admin-orgs'] });
      setOrgName('');
      setOwnerName('');
      setOwnerEmail('');
      setOwnerPassword('');
      setMessage('Client organization provisioned with selected package, camera limits & AI models!');
      setActiveTab('organizations');
    },
    onError: (err: Error) => setMessage(`Error: ${err.message}`),
  });

  const updateOrgMutation = useMutation({
    mutationFn: async () => {
      if (!editingOrg) return;
      const res = await fetch(`${API_BASE}/super-admin/organizations/${editingOrg.id}/entitlements`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          planCode: editPlan,
          maxCameras: Number(editMaxCameras),
          maxUsers: Number(editMaxUsers),
          storageGbLimit: Number(editStorageGb),
          status: editStatus,
          allowedModelSlugs: editModels,
          allowedActions: editActions,
          allowedPages: editPages,
        }),
      });
      if (!res.ok) throw new Error('Failed to update organization');
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['super-admin-orgs'] });
      setEditingOrg(null);
      setActiveTab('organizations');
      setMessage('Organization limits, AI models, pages & permissions updated!');
    },
    onError: (err: Error) => setMessage(`Error: ${err.message}`),
  });

  const savePlanMutation = useMutation({
    mutationFn: async () => {
      const payload = {
        ...(editingPlan ? {} : { code: pCode }),
        name: pName,
        tagline: pTagline || undefined,
        monthlyPrice: Number(pMonthly),
        yearlyPrice: Number(pYearly),
        currency: pCurrency,
        maxCameras: Number(pMaxCam),
        maxUsers: Number(pMaxUsers),
        maxAiModelsPerCam: Number(pMaxAiPerCam),
        storageGbLimit: Number(pStorage),
        allowedModelSlugs: pModels,
        allowedActions: pActions,
        features: pFeatures
          .split('\n')
          .map((s) => s.trim())
          .filter(Boolean),
        isPopular: pPopular,
        isActive: pActive,
      };
      const url = editingPlan
        ? `${API_BASE}/super-admin/plans/${editingPlan.id}`
        : `${API_BASE}/super-admin/plans`;
      const res = await fetch(url, {
        method: editingPlan ? 'PATCH' : 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(payload),
      });
      if (!res.ok) {
        const txt = await res.text();
        throw new Error(txt || 'Failed to save package');
      }
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['super-admin-plans'] });
      queryClient.invalidateQueries({ queryKey: ['public-plans'] });
      setPlanModalOpen(false);
      setEditingPlan(null);
      setMessage('Package saved! Changes are live on the Landing Page.');
    },
    onError: (err: Error) => setMessage(`Error: ${err.message}`),
  });

  const openCreatePlan = () => {
    setEditingPlan(null);
    setPCode('');
    setPName('');
    setPTagline('');
    setPMonthly(9999);
    setPYearly(99990);
    setPCurrency('INR');
    setPMaxCam(20);
    setPMaxUsers(15);
    setPMaxAiPerCam(4);
    setPStorage(250);
    setPModels(['fire-detector-v1', 'person-detector-v1']);
    setPActions(ALL_ACTIONS);
    setPFeatures('Up to 20 CCTV cameras\nReal-time alerts');
    setPPopular(false);
    setPActive(true);
    setPlanModalOpen(true);
  };

  const openEditPlan = (plan: PlanItem) => {
    setEditingPlan(plan);
    setPCode(plan.code);
    setPName(plan.name);
    setPTagline(plan.tagline ?? '');
    setPMonthly(plan.monthlyPrice);
    setPYearly(plan.yearlyPrice);
    setPCurrency(plan.currency);
    setPMaxCam(plan.maxCameras);
    setPMaxUsers(plan.maxUsers);
    setPMaxAiPerCam(plan.maxAiModelsPerCam);
    setPStorage(plan.storageGbLimit);
    setPModels(plan.allowedModelSlugs);
    setPActions(plan.allowedActions.length > 0 ? plan.allowedActions : ALL_ACTIONS);
    setPFeatures(plan.features.join('\n'));
    setPPopular(plan.isPopular);
    setPActive(plan.isActive);
    setPlanModalOpen(true);
  };

  const openEditOrgDrawer = (org: OrgItem) => {
    const sub = org.subscriptions[0];
    setEditingOrg(org);
    setEditPlan(sub?.planCode ?? 'growth');
    setEditMaxCameras(sub?.maxCameras ?? 25);
    setEditMaxUsers(sub?.maxUsers ?? 20);
    setEditStorageGb(sub?.storageGbLimit ?? 100);
    setEditStatus(sub?.status ?? 'active');
    setEditModels(
      org.modelEntitlements && org.modelEntitlements.length > 0
        ? org.modelEntitlements.filter((m) => m.enabled).map((m) => m.model.slug)
        : ALL_MODELS.map((m) => m.slug),
    );
    setEditActions(
      org.actionEntitlements && org.actionEntitlements.length > 0
        ? org.actionEntitlements.filter((a) => a.enabled).map((a) => a.action)
        : ALL_ACTIONS,
    );
    setEditPages(org.allowedPages ?? ALL_DASHBOARD_PAGES.map((p) => p.key));
    setActiveTab('org-access');
  };

  if (!token) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[var(--bg)] p-4">
        <div className="w-full max-w-md rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-8 shadow-theme-md">
          <div className="mb-6 flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[var(--accent)]/15 text-[var(--accent)]">
              <Shield className="h-6 w-6" />
            </div>
            <div>
              <h1 className="text-xl font-bold tracking-tight">SBC × NOVYX — Super Admin Console</h1>
              <p className="text-xs text-[var(--muted)]">
                Provider Console for Packages, Clients &amp; AI Permissions
              </p>
            </div>
          </div>

          {loginError && (
            <div className="mb-4 rounded-xl border border-red-500/40 bg-red-500/10 px-3 py-2 text-xs text-red-400">
              {loginError}
            </div>
          )}

          <form
            onSubmit={(e) => {
              e.preventDefault();
              loginMutation.mutate();
            }}
            className="space-y-4"
          >
            <div>
              <label className="mb-1 block text-xs font-medium">Super Admin Email</label>
              <input
                type="email"
                value={loginEmail}
                onChange={(e) => setLoginEmail(e.target.value)}
                className="w-full rounded-xl border border-[var(--border)] bg-transparent px-3.5 py-2.5 text-sm outline-none focus:border-[var(--accent)]"
                required
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">Password</label>
              <input
                type="password"
                value={loginPassword}
                onChange={(e) => setLoginPassword(e.target.value)}
                placeholder="Default: SuperAdmin@123!"
                className="w-full rounded-xl border border-[var(--border)] bg-transparent px-3.5 py-2.5 text-sm outline-none focus:border-[var(--accent)]"
                required
              />
            </div>
            <button
              type="submit"
              disabled={loginMutation.isPending}
              className="w-full rounded-xl bg-[var(--accent)] px-4 py-2.5 text-sm font-semibold text-white hover:opacity-90"
            >
              {loginMutation.isPending ? 'Authenticating...' : 'Sign In as Super Admin'}
            </button>
          </form>

          <div className="mt-5 space-y-3 text-center text-xs text-[var(--muted)]">
            <PartnerLogosStrip compact />
            <div>
              <Link href="/" className="text-[var(--accent)] hover:underline">
                Back to {BRANDING.productName} Landing Page
              </Link>
            </div>
          </div>
        </div>
      </div>
    );
  }

  const totalCamerasUsed = orgs.reduce((acc, o) => acc + o._count.cameras, 0);
  const totalUsersUsed = orgs.reduce((acc, o) => acc + o._count.users, 0);
  const newInquiriesCount = inquiries.filter((i) => i.status === 'NEW').length;

  const navGroups: Array<{
    title: string;
    items: Array<{
      id: AdminTab;
      label: string;
      icon: React.ComponentType<{ className?: string }>;
      badge?: number;
    }>;
  }> = [
    {
      title: 'Main',
      items: [
        { id: 'overview', label: 'Overview', icon: LayoutDashboard },
        { id: 'organizations', label: 'Client Organizations', icon: Building2 },
        { id: 'inquiries', label: 'Demo Inquiries', icon: Mail, badge: newInquiriesCount },
        { id: 'provision', label: 'Provision Client', icon: Plus },
      ],
    },
    {
      title: 'Commercial',
      items: [
        { id: 'packages', label: 'Packages & Pricing', icon: Package },
        { id: 'subscriptions', label: 'Subscriptions & Renewals', icon: CreditCard },
        { id: 'invoices', label: 'Invoices & Payments', icon: Receipt },
        { id: 'revenue', label: 'Revenue Analytics', icon: TrendingUp },
      ],
    },
    {
      title: 'Platform',
      items: [
        { id: 'ai-registry', label: 'AI Model Registry', icon: Cpu },
        { id: 'camera-health', label: 'Camera & Stream Health', icon: Video },
        { id: 'infrastructure', label: 'Infrastructure Monitoring', icon: Server },
        { id: 'notifications', label: 'Notification Center', icon: Bell },
        { id: 'support', label: 'Support Center', icon: Ticket },
      ],
    },
    {
      title: 'Security',
      items: [
        { id: 'admin-roles', label: 'Admin Roles & Permissions', icon: Shield },
        { id: 'audit-logs', label: 'Audit Logs', icon: FileText },
        { id: 'branding', label: 'Branding & White Label', icon: Palette },
        { id: 'platform-settings', label: 'Platform Settings', icon: SlidersHorizontal },
      ],
    },
  ];
  const navItems = navGroups.flatMap((g) => g.items);

  return (
    <div className="min-h-screen bg-[var(--bg)] text-[var(--text)]">
      {/* TailAdmin-style Sidebar */}
      <aside
        className={`fixed inset-y-0 left-0 z-50 flex w-[264px] flex-col border-r border-[var(--border)] bg-[var(--surface)] transition-transform duration-200 lg:translate-x-0 ${
          mobileMenuOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="flex h-16 items-center justify-between border-b border-[var(--border)] px-5">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[var(--accent)] text-white">
              <Shield className="h-5 w-5" />
            </div>
            <div>
              <p className="text-sm font-bold leading-tight">{BRANDING.productName}</p>
              <p className="text-[11px] font-medium text-[var(--accent)]">Super Admin Console</p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setMobileMenuOpen(false)}
            className="rounded-lg p-1 text-[var(--muted)] lg:hidden"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <nav className="flex-1 space-y-4 overflow-y-auto px-3 py-4">
          {navGroups.map((group) => (
            <div key={group.title} className="space-y-1">
              <p className="px-3 pb-1 text-[10px] font-semibold uppercase tracking-wider text-[var(--muted)]">
                {group.title}
              </p>
              {group.items.map((item) => {
                const Icon = item.icon;
                const active = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setActiveTab(item.id);
                      setMobileMenuOpen(false);
                    }}
                    className={`flex w-full items-center gap-3 rounded-xl px-3 py-2 text-xs font-medium transition ${
                      active
                        ? 'bg-[var(--accent)]/10 text-[var(--accent)]'
                        : 'text-[var(--muted)] hover:bg-[var(--border)]/30 hover:text-[var(--text)]'
                    }`}
                  >
                    <Icon className="h-4 w-4 shrink-0" />
                    <span className="flex-1 truncate text-left">{item.label}</span>
                    {item.badge !== undefined && item.badge > 0 && (
                      <span className="rounded-full bg-[var(--accent)] px-2 py-0.5 text-[10px] font-bold text-white">
                        {item.badge}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          ))}
        </nav>

        <div className="border-t border-[var(--border)] p-3 space-y-1.5">
          <Link
            href="/"
            className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-medium text-[var(--muted)] hover:bg-[var(--border)]/30 hover:text-[var(--text)]"
          >
            <ExternalLink className="h-4 w-4" />
            View Public Landing Page
          </Link>
          <button
            type="button"
            onClick={() => setConfirmLogout(true)}
            className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-medium text-red-400 hover:bg-red-500/10"
          >
            <LogOut className="h-4 w-4" />
            Sign Out
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <div className="lg:pl-[264px]">
        {/* Sticky TailAdmin Header */}
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between border-b border-[var(--border)] bg-[var(--surface)]/95 px-4 backdrop-blur sm:px-6">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="rounded-lg border border-[var(--border)] p-2 lg:hidden"
            >
              <Menu className="h-4 w-4" />
            </button>
            <h1 className="text-base font-semibold capitalize">
              {navItems.find((n) => n.id === activeTab)?.label}
            </h1>
          </div>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={toggleTheme}
              className="flex h-9 w-9 items-center justify-center rounded-xl border border-[var(--border)] text-[var(--muted)] hover:text-[var(--text)]"
            >
              {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('provision')}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--accent)] px-3.5 py-2 text-xs font-semibold text-white hover:opacity-90"
            >
              <Plus className="h-3.5 w-3.5" />
              Provision Client
            </button>
          </div>
        </header>

        <main className="mx-auto max-w-7xl space-y-6 p-4 sm:p-6">
          {message && (
            <div className="flex items-center justify-between rounded-xl border border-[var(--accent)]/40 bg-[var(--accent)]/10 px-4 py-2.5 text-sm">
              <span>{message}</span>
              <button type="button" onClick={() => setMessage(null)} className="text-xs opacity-75">
                Dismiss
              </button>
            </div>
          )}

          <div key={activeTab} className="tab-transition space-y-6">
          {/* OVERVIEW TAB */}
          {activeTab === 'overview' && (
            <div className="space-y-6">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
                <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5 shadow-theme-sm">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-medium text-[var(--muted)]">Client Organizations</span>
                    <div className="rounded-xl bg-blue-500/10 p-2 text-blue-500">
                      <Building2 className="h-4 w-4" />
                    </div>
                  </div>
                  <p className="mt-3 text-2xl font-bold">{saOverview?.organizations?.total ?? orgs.length}</p>
                  <p className="mt-1 text-[11px] text-[var(--muted)]">
                    Active: {saOverview?.organizations?.active ?? orgs.length} · Trial: {saOverview?.organizations?.trial ?? 0} · Suspended: {saOverview?.organizations?.suspended ?? 0}
                  </p>
                </div>

                <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5 shadow-theme-sm">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-medium text-[var(--muted)]">Monthly Recurring Revenue</span>
                    <div className="rounded-xl bg-purple-500/10 p-2 text-purple-500">
                      <Package className="h-4 w-4" />
                    </div>
                  </div>
                  <p className="mt-3 text-2xl font-bold">
                    {saOverview?.subscriptions?.currency ?? 'INR'}{' '}
                    {Number(saOverview?.subscriptions?.mrr ?? 0).toLocaleString()}
                  </p>
                  <p className="mt-1 text-[11px] text-[var(--muted)]">
                    {saOverview?.subscriptions?.active ?? 0} active subs · {saOverview?.subscriptions?.upcomingRenewals ?? 0} renewals (30d)
                  </p>
                </div>

                <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5 shadow-theme-sm">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-medium text-[var(--muted)]">Cameras &amp; Streams</span>
                    <div className="rounded-xl bg-emerald-500/10 p-2 text-emerald-500">
                      <Camera className="h-4 w-4" />
                    </div>
                  </div>
                  <p className="mt-3 text-2xl font-bold">{saOverview?.cameras?.total ?? totalCamerasUsed}</p>
                  <p className="mt-1 text-[11px] text-[var(--muted)]">
                    Online: {saOverview?.cameras?.online ?? 0} · Offline: {saOverview?.cameras?.offline ?? 0} · AI Active: {saOverview?.cameras?.activeStreams ?? 0}
                  </p>
                </div>

                <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5 shadow-theme-sm">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-medium text-[var(--muted)]">AI Events (24h)</span>
                    <div className="rounded-xl bg-amber-500/10 p-2 text-amber-500">
                      <Activity className="h-4 w-4" />
                    </div>
                  </div>
                  <p className="mt-3 text-2xl font-bold">{saOverview?.events?.last24h ?? 0}</p>
                  <p className="mt-1 text-[11px] text-[var(--muted)]">
                    Critical (24h): {saOverview?.events?.critical24h ?? 0} · Total: {saOverview?.events?.total ?? 0}
                  </p>
                </div>
              </div>

              {/* Quick Package Summary */}
              <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-6 shadow-theme-sm">
                <div className="mb-4 flex items-center justify-between">
                  <div>
                    <h2 className="text-base font-semibold">Live Packages (Displayed on Landing Page)</h2>
                    <p className="text-xs text-[var(--muted)]">
                      Prices, camera limits, and AI models shown to prospective customers
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setActiveTab('packages')}
                    className="rounded-xl border border-[var(--border)] px-3 py-1.5 text-xs font-medium hover:bg-[var(--border)]/30"
                  >
                    Manage Packages
                  </button>
                </div>

                <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
                  {plans.map((p) => (
                    <div key={p.id} className="rounded-xl border border-[var(--border)] p-4">
                      <div className="flex items-center justify-between">
                        <span className="font-semibold">{p.name}</span>
                        <span className="text-sm font-bold text-[var(--accent)]">
                          {p.currency === 'INR' ? '₹' : '$'}
                          {p.monthlyPrice.toLocaleString()}/mo
                        </span>
                      </div>
                      <p className="mt-1 text-xs text-[var(--muted)]">
                        {p.maxCameras} Cameras · {p.maxUsers} Users · {p.allowedModelSlugs.length} AI Models
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* PACKAGES & PRICING TAB */}
          {activeTab === 'packages' && (
            <div className="space-y-5">
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="text-lg font-bold">Packages &amp; Pricing Plans</h2>
                  <p className="text-xs text-[var(--muted)]">
                    Configure pricing, camera limits, user limits, and exact AI models for the public landing page.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={openCreatePlan}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--accent)] px-4 py-2 text-xs font-semibold text-white hover:opacity-90"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Create Package
                </button>
              </div>

              {plansLoading ? (
                <div className="text-sm text-[var(--muted)]">Loading packages...</div>
              ) : (
                <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
                  {plans.map((plan) => (
                    <div
                      key={plan.id}
                      className="flex flex-col rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5 shadow-theme-sm"
                    >
                      <div className="flex items-start justify-between">
                        <div>
                          <div className="flex items-center gap-2">
                            <h3 className="text-lg font-bold">{plan.name}</h3>
                            {plan.isPopular && (
                              <span className="rounded-full bg-[var(--accent)]/15 px-2 py-0.5 text-[10px] font-semibold text-[var(--accent)]">
                                Popular
                              </span>
                            )}
                          </div>
                          <p className="text-xs text-[var(--muted)]">Code: {plan.code}</p>
                        </div>
                        <span
                          className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                            plan.isActive
                              ? 'bg-emerald-500/15 text-emerald-500'
                              : 'bg-slate-500/20 text-slate-400'
                          }`}
                        >
                          {plan.isActive ? 'Active' : 'Hidden'}
                        </span>
                      </div>

                      <div className="mt-4 flex items-baseline gap-2 border-b border-[var(--border)] pb-3">
                        <span className="text-2xl font-bold">
                          {plan.currency === 'INR' ? '₹' : '$'}
                          {plan.monthlyPrice.toLocaleString()}
                        </span>
                        <span className="text-xs text-[var(--muted)]">/ month</span>
                        <span className="ml-auto text-xs text-[var(--muted)]">
                          Yearly: {plan.currency === 'INR' ? '₹' : '$'}
                          {plan.yearlyPrice.toLocaleString()}
                        </span>
                      </div>

                      <div className="mt-3 grid grid-cols-2 gap-2 text-xs">
                        <div className="rounded-lg bg-[var(--bg)] px-2.5 py-1.5">
                          Cameras: <strong>{plan.maxCameras}</strong>
                        </div>
                        <div className="rounded-lg bg-[var(--bg)] px-2.5 py-1.5">
                          Users: <strong>{plan.maxUsers}</strong>
                        </div>
                        <div className="rounded-lg bg-[var(--bg)] px-2.5 py-1.5">
                          AI / Cam: <strong>{plan.maxAiModelsPerCam}</strong>
                        </div>
                        <div className="rounded-lg bg-[var(--bg)] px-2.5 py-1.5">
                          Storage: <strong>{plan.storageGbLimit} GB</strong>
                        </div>
                      </div>

                      <div className="mt-3 flex-1">
                        <p className="mb-1.5 text-[10px] font-semibold uppercase text-[var(--muted)]">
                          Included AI Models ({plan.allowedModelSlugs.length})
                        </p>
                        <div className="flex flex-wrap gap-1">
                          {plan.allowedModelSlugs.map((slug) => (
                            <span
                              key={slug}
                              className="rounded bg-[var(--accent)]/10 px-2 py-0.5 text-[10px] font-medium text-[var(--accent)]"
                            >
                              {ALL_MODELS.find((m) => m.slug === slug)?.label ?? slug}
                            </span>
                          ))}
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => openEditPlan(plan)}
                        className="mt-4 w-full rounded-xl border border-[var(--border)] py-2 text-xs font-semibold hover:bg-[var(--border)]/30"
                      >
                        Edit Package &amp; Models
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* CLIENT ORGANIZATIONS TAB */}
          {activeTab === 'organizations' && (
            <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] shadow-theme-sm">
              <div className="border-b border-[var(--border)] px-5 py-4">
                <h2 className="text-base font-semibold">Client Organizations ({orgs.length})</h2>
              </div>
              {orgsLoading ? (
                <div className="p-6 text-sm text-[var(--muted)]">Loading organizations...</div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead className="border-b border-[var(--border)] bg-[var(--bg)]/50 text-xs uppercase text-[var(--muted)]">
                      <tr>
                        <th className="px-5 py-3">Organization</th>
                        <th className="px-5 py-3">Package</th>
                        <th className="px-5 py-3">Cameras / Users</th>
                        <th className="px-5 py-3">Granted AI Models</th>
                        <th className="px-5 py-3 text-right">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[var(--border)]">
                      {orgs.map((o) => {
                        const sub = o.subscriptions[0];
                        const activeModels = o.modelEntitlements?.filter((m) => m.enabled) ?? [];
                        const edgeCmd = [
                          `$env:API_BASE_URL="${API_BASE}"`,
                          `$env:SUPER_ADMIN_SECRET="cameriq_super_admin_dev_key"`,
                          `$env:ORGANIZATION_ID="${o.id}"`,
                          `services\\ai-engine\\.venv\\Scripts\\uvicorn.exe app.main:app --app-dir services\\ai-engine --host 0.0.0.0 --port 8000`,
                        ].join('\n');
                        const curlCmd = `curl.exe -H "x-super-admin-key: cameriq_super_admin_dev_key" "${API_BASE}/ai-models/active-streams?organizationId=${o.id}"`;
                        return (
                          <tr key={o.id} className="hover:bg-[var(--bg)]/40">
                            <td className="px-5 py-3.5">
                              <p className="font-semibold">{o.name}</p>
                              <p className="text-xs capitalize text-[var(--muted)]">{o.industryType}</p>
                              <div className="mt-1 flex items-center gap-1.5">
                                <code className="rounded bg-[var(--bg)] px-1.5 py-0.5 font-mono text-[10px] text-[var(--muted)]">
                                  {o.id}
                                </code>
                                <button
                                  type="button"
                                  onClick={() => copyText(`id-${o.id}`, o.id)}
                                  className="inline-flex items-center gap-1 rounded border border-[var(--border)] px-1.5 py-0.5 text-[10px] hover:bg-[var(--border)]/40"
                                  title="Copy Organization ID"
                                >
                                  {copiedKey === `id-${o.id}` ? (
                                    <Check className="h-2.5 w-2.5 text-emerald-500" />
                                  ) : (
                                    <Copy className="h-2.5 w-2.5" />
                                  )}
                                  {copiedKey === `id-${o.id}` ? 'Copied' : 'ID'}
                                </button>
                              </div>
                            </td>
                            <td className="px-5 py-3.5">
                              <span className="rounded-lg bg-[var(--accent)]/15 px-2.5 py-1 text-xs font-semibold uppercase text-[var(--accent)]">
                                {sub?.planCode ?? 'standard'}
                              </span>
                            </td>
                            <td className="px-5 py-3.5 text-xs">
                              <div>
                                Cameras: <strong>{o._count.cameras}</strong> / {sub?.maxCameras ?? '-'}
                              </div>
                              <div className="text-[var(--muted)]">
                                Users: <strong>{o._count.users}</strong> / {sub?.maxUsers ?? '-'}
                              </div>
                            </td>
                            <td className="px-5 py-3.5">
                              <div className="flex flex-wrap gap-1">
                                {activeModels.slice(0, 4).map((m) => (
                                  <span
                                    key={m.model.slug}
                                    className="rounded bg-emerald-500/15 px-2 py-0.5 text-[10px] font-medium text-emerald-500"
                                  >
                                    {m.model.name.split(' (')[0]}
                                  </span>
                                ))}
                                {activeModels.length > 4 && (
                                  <span className="text-[10px] text-[var(--muted)]">
                                    +{activeModels.length - 4} more
                                  </span>
                                )}
                              </div>
                            </td>
                            <td className="px-5 py-3.5 text-right">
                              <div className="inline-flex flex-wrap items-center justify-end gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => copyText(`cmd-${o.id}`, edgeCmd)}
                                  className="inline-flex items-center gap-1 rounded-xl border border-[var(--border)] px-2.5 py-1.5 text-xs font-medium hover:bg-[var(--border)]/40"
                                  title="Copy Factory PC PowerShell Start Command"
                                >
                                  {copiedKey === `cmd-${o.id}` ? (
                                    <Check className="h-3.5 w-3.5 text-emerald-500" />
                                  ) : (
                                    <Terminal className="h-3.5 w-3.5" />
                                  )}
                                  {copiedKey === `cmd-${o.id}` ? 'Copied CMD' : 'Copy CMD'}
                                </button>
                                <button
                                  type="button"
                                  onClick={() => copyText(`curl-${o.id}`, curlCmd)}
                                  className="inline-flex items-center gap-1 rounded-xl border border-[var(--border)] px-2.5 py-1.5 text-xs font-medium hover:bg-[var(--border)]/40"
                                  title="Copy Active Streams Curl Command"
                                >
                                  {copiedKey === `curl-${o.id}` ? (
                                    <Check className="h-3.5 w-3.5 text-emerald-500" />
                                  ) : (
                                    <Copy className="h-3.5 w-3.5" />
                                  )}
                                  {copiedKey === `curl-${o.id}` ? 'Copied Curl' : 'Curl'}
                                </button>
                                <button
                                  type="button"
                                  onClick={() => openEditOrgDrawer(o)}
                                  className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--border)] px-3 py-1.5 text-xs font-medium hover:bg-[var(--border)]/40"
                                >
                                  <SlidersHorizontal className="h-3.5 w-3.5" />
                                  Manage Access
                                </button>
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}

          {/* DEMO INQUIRIES TAB */}
          {activeTab === 'inquiries' && (
            <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] shadow-theme-sm">
              <div className="border-b border-[var(--border)] px-5 py-4">
                <h2 className="text-base font-semibold">
                  Landing Page Demo &amp; Onboarding Inquiries ({inquiries.length})
                </h2>
                <p className="text-xs text-[var(--muted)]">
                  Requests submitted by prospective customers from the public landing page
                </p>
              </div>
              {inquiriesLoading ? (
                <div className="p-6 text-sm text-[var(--muted)]">Loading inquiries...</div>
              ) : inquiries.length === 0 ? (
                <div className="p-10 text-center text-sm text-[var(--muted)]">
                  No demo requests submitted yet.
                </div>
              ) : (
                <div className="divide-y divide-[var(--border)]">
                  {inquiries.map((inq) => (
                    <div
                      key={inq.id}
                      className="flex flex-wrap items-center justify-between gap-4 px-5 py-4 hover:bg-[var(--bg)]/40"
                    >
                      <div className="max-w-2xl">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-semibold">{inq.fullName}</span>
                          <span className="text-xs text-[var(--muted)]">({inq.email})</span>
                          <span
                            className={`rounded-full px-2.5 py-0.5 text-[10px] font-semibold ${
                              inq.status === 'NEW'
                                ? 'bg-amber-500/15 text-amber-500'
                                : inq.status === 'PROVISIONED'
                                  ? 'bg-emerald-500/15 text-emerald-500'
                                  : 'bg-slate-500/15 text-slate-400'
                            }`}
                          >
                            {inq.status}
                          </span>
                        </div>
                        <p className="mt-1 text-sm text-[var(--text)]">{inq.message}</p>
                        <p className="mt-1 text-[11px] text-[var(--muted)]">
                          Submitted: {new Date(inq.createdAt).toLocaleString()}
                        </p>
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        {inq.status === 'NEW' && (
                          <button
                            type="button"
                            onClick={() =>
                              updateInquiryMutation.mutate({ id: inq.id, status: 'CONTACTED' })
                            }
                            className="rounded-xl border border-[var(--border)] px-3 py-1.5 text-xs font-medium hover:bg-[var(--border)]/40"
                          >
                            Mark Contacted
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => {
                            setOwnerName(inq.fullName);
                            setOwnerEmail(inq.email);
                            setActiveTab('provision');
                            updateInquiryMutation.mutate({ id: inq.id, status: 'PROVISIONED' });
                          }}
                          className="rounded-xl bg-[var(--accent)] px-3.5 py-1.5 text-xs font-semibold text-white hover:opacity-90"
                        >
                          Provision Client
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* PROVISION CLIENT WIZARD (8-STEP) */}
          {activeTab === 'provision' && token && (
            <ProvisionWizard
              token={token}
              plans={plans}
              onSuccess={(msg) => {
                queryClient.invalidateQueries({ queryKey: ['super-admin-orgs'] });
                queryClient.invalidateQueries({ queryKey: ['super-admin-overview'] });
                setMessage(msg);
                setActiveTab('organizations');
              }}
            />
          )}

          {/* COMMERCIAL, PLATFORM & SECURITY PANELS */}
          {[
            'subscriptions',
            'invoices',
            'revenue',
            'ai-registry',
            'camera-health',
            'infrastructure',
            'notifications',
            'support',
            'admin-roles',
            'audit-logs',
            'branding',
            'platform-settings',
          ].includes(activeTab) &&
            token && <SuperAdminPanels tab={activeTab} token={token} orgs={orgs} />}

          {/* LEGACY PROVISION FORM REPLACED BY 8-STEP WIZARD */}
          {false && activeTab === 'provision' && (
            <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-6 shadow-theme-sm">
              <h2 className="mb-1 text-lg font-bold">Provision New Client Organization</h2>
              <p className="mb-5 text-xs text-[var(--muted)]">
                Only Super Admin creates client organizations. The client owner can then log in and create site users.
              </p>

              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  provisionMutation.mutate();
                }}
                className="space-y-5"
              >
                <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
                  <div>
                    <label className="mb-1 block text-xs font-medium">Organization Name</label>
                    <input
                      required
                      value={orgName}
                      onChange={(e) => setOrgName(e.target.value)}
                      placeholder="Apex Textiles Pvt Ltd"
                      className="w-full rounded-xl border border-[var(--border)] bg-transparent px-3 py-2 text-sm"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-medium">Industry</label>
                    <select
                      value={industry}
                      onChange={(e) => setIndustry(e.target.value)}
                      className="w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-sm"
                    >
                      <option value="manufacturing">Manufacturing</option>
                      <option value="warehouse">Warehouse</option>
                      <option value="logistics">Logistics</option>
                      <option value="retail">Retail</option>
                      <option value="hospital">Hospital</option>
                    </select>
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-medium">Select Package</label>
                    <select
                      value={planCode}
                      onChange={(e) => applyPlanToProvision(e.target.value)}
                      className="w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-sm"
                    >
                      {plans.map((p) => (
                        <option key={p.id} value={p.code}>
                          {p.name} ({p.maxCameras} Cams · {p.currency === 'INR' ? '₹' : '$'}
                          {p.monthlyPrice}/mo)
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
                  <div>
                    <label className="mb-1 block text-xs font-medium">Owner Full Name</label>
                    <input
                      required
                      value={ownerName}
                      onChange={(e) => setOwnerName(e.target.value)}
                      className="w-full rounded-xl border border-[var(--border)] bg-transparent px-3 py-2 text-sm"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-medium">Owner Email</label>
                    <input
                      required
                      type="email"
                      value={ownerEmail}
                      onChange={(e) => setOwnerEmail(e.target.value)}
                      className="w-full rounded-xl border border-[var(--border)] bg-transparent px-3 py-2 text-sm"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-medium">Owner Password</label>
                    <input
                      required
                      minLength={8}
                      type="password"
                      value={ownerPassword}
                      onChange={(e) => setOwnerPassword(e.target.value)}
                      className="w-full rounded-xl border border-[var(--border)] bg-transparent px-3 py-2 text-sm"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-4">
                  <div>
                    <label className="mb-1 block text-xs font-medium">Max Cameras</label>
                    <input
                      type="number"
                      min={1}
                      value={maxCameras}
                      onChange={(e) => setMaxCameras(Number(e.target.value))}
                      className="w-full rounded-xl border border-[var(--border)] bg-transparent px-3 py-2 text-sm"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-medium">Max Users</label>
                    <input
                      type="number"
                      min={1}
                      value={maxUsers}
                      onChange={(e) => setMaxUsers(Number(e.target.value))}
                      className="w-full rounded-xl border border-[var(--border)] bg-transparent px-3 py-2 text-sm"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-medium">Storage Limit (GB)</label>
                    <input
                      type="number"
                      min={10}
                      value={storageGbLimit}
                      onChange={(e) => setStorageGbLimit(Number(e.target.value))}
                      className="w-full rounded-xl border border-[var(--border)] bg-transparent px-3 py-2 text-sm"
                    />
                  </div>
                </div>

                <div>
                  <label className="mb-2 block text-xs font-semibold">
                    Permitted AI Models (Organization cannot exceed these)
                  </label>
                  <div className="grid grid-cols-2 gap-2 md:grid-cols-4">
                    {ALL_MODELS.map((m) => (
                      <ToggleSwitch
                        key={m.slug}
                        label={m.label}
                        checked={selectedModels.includes(m.slug)}
                        onChange={() =>
                          setSelectedModels((prev) =>
                            prev.includes(m.slug) ? prev.filter((x) => x !== m.slug) : [...prev, m.slug],
                          )
                        }
                      />
                    ))}
                  </div>
                </div>

                <div>
                  <label className="mb-2 block text-xs font-semibold">Permitted Feature Actions</label>
                  <div className="grid grid-cols-2 gap-2 md:grid-cols-4">
                    {ALL_ACTIONS.map((a) => (
                      <ToggleSwitch
                        key={a}
                        label={a}
                        checked={selectedActions.includes(a)}
                        onChange={() =>
                          setSelectedActions((prev) =>
                            prev.includes(a) ? prev.filter((x) => x !== a) : [...prev, a],
                          )
                        }
                      />
                    ))}
                  </div>
                </div>

                <div>
                  <label className="mb-2 block text-xs font-semibold">
                    Permitted Dashboard Pages (Disable any page to block access)
                  </label>
                  <div className="grid grid-cols-2 gap-2 md:grid-cols-3">
                    {ALL_DASHBOARD_PAGES.map((p) => (
                      <ToggleSwitch
                        key={p.key}
                        label={p.label}
                        checked={selectedPages.includes(p.key)}
                        onChange={() =>
                          setSelectedPages((prev) =>
                            prev.includes(p.key) ? prev.filter((x) => x !== p.key) : [...prev, p.key],
                          )
                        }
                      />
                    ))}
                  </div>
                </div>

                <div className="flex justify-end">
                  <button
                    type="submit"
                    disabled={provisionMutation.isPending}
                    className="rounded-xl bg-[var(--accent)] px-6 py-2.5 text-sm font-semibold text-white hover:opacity-90"
                  >
                    {provisionMutation.isPending ? 'Provisioning...' : 'Provision Client Organization'}
                  </button>
                </div>
              </form>
            </div>
          )}

          {/* FULL-PAGE ORGANIZATION ACCESS & LIMITS WORKSPACE */}
          {activeTab === 'org-access' && editingOrg && (
            <div className="space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={() => {
                      setEditingOrg(null);
                      setActiveTab('organizations');
                    }}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3.5 py-2 text-xs font-semibold hover:bg-[var(--border)]/30"
                  >
                    <ArrowLeft className="h-3.5 w-3.5" />
                    Back to Organizations
                  </button>
                  <div>
                    <h2 className="text-xl font-bold">{editingOrg.name} — Access &amp; Limits</h2>
                    <p className="text-xs text-[var(--muted)]">
                      Turn individual AI models, dashboard pages, and team capabilities on or off for this client
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => updateOrgMutation.mutate()}
                  disabled={updateOrgMutation.isPending}
                  className="rounded-xl bg-[var(--accent)] px-6 py-2.5 text-sm font-semibold text-white shadow-theme-sm hover:opacity-90 disabled:opacity-50"
                >
                  {updateOrgMutation.isPending ? 'Saving...' : 'Save All Changes'}
                </button>
              </div>

              {/* Section 1: Plan & Capacity Limits */}
              <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-6 shadow-theme-sm">
                <h3 className="mb-1 text-base font-bold">1. Package &amp; Capacity Limits</h3>
                <p className="mb-4 text-xs text-[var(--muted)]">
                  Set how many cameras and staff accounts this organization can add
                </p>
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
                  <div>
                    <label className="mb-1 block text-xs font-medium">Assigned Package</label>
                    <select
                      value={editPlan}
                      onChange={(e) => setEditPlan(e.target.value)}
                      className="w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-sm"
                    >
                      {plans.map((p) => (
                        <option key={p.id} value={p.code}>
                          {p.name}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-medium">Maximum Cameras</label>
                    <input
                      type="number"
                      min={1}
                      value={editMaxCameras}
                      onChange={(e) => setEditMaxCameras(Number(e.target.value))}
                      className="w-full rounded-xl border border-[var(--border)] bg-transparent px-3 py-2 text-sm"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-medium">Maximum Team Users</label>
                    <input
                      type="number"
                      min={1}
                      value={editMaxUsers}
                      onChange={(e) => setEditMaxUsers(Number(e.target.value))}
                      className="w-full rounded-xl border border-[var(--border)] bg-transparent px-3 py-2 text-sm"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-medium">Account Status</label>
                    <select
                      value={editStatus}
                      onChange={(e) => setEditStatus(e.target.value)}
                      className="w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-sm"
                    >
                      <option value="active">Active</option>
                      <option value="suspended">Suspended</option>
                    </select>
                  </div>
                </div>
              </div>

              {/* Section 2: Permitted AI Models */}
              <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-6 shadow-theme-sm">
                <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="flex items-center gap-2 text-base font-bold">
                      <Cpu className="h-4 w-4 text-[var(--accent)]" />
                      2. Permitted AI Models ({editModels.length} / {ALL_MODELS.length} enabled)
                    </h3>
                    <p className="text-xs text-[var(--muted)]">
                      Disabled AI models will NOT appear anywhere on this client&apos;s dashboard
                    </p>
                  </div>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => setEditModels(ALL_MODELS.map((m) => m.slug))}
                      className="rounded-lg border border-[var(--border)] px-3 py-1 text-xs font-medium hover:bg-[var(--border)]/30"
                    >
                      Enable All
                    </button>
                    <button
                      type="button"
                      onClick={() => setEditModels([])}
                      className="rounded-lg border border-[var(--border)] px-3 py-1 text-xs font-medium hover:bg-[var(--border)]/30"
                    >
                      Disable All
                    </button>
                  </div>
                </div>
                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
                  {ALL_MODELS.map((m) => (
                    <ToggleSwitch
                      key={m.slug}
                      label={m.label}
                      checked={editModels.includes(m.slug)}
                      onChange={() =>
                        setEditModels((prev) =>
                          prev.includes(m.slug) ? prev.filter((x) => x !== m.slug) : [...prev, m.slug],
                        )
                      }
                    />
                  ))}
                </div>
              </div>

              {/* Section 3: Permitted Dashboard Pages */}
              <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-6 shadow-theme-sm">
                <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="text-base font-bold">
                      3. Permitted Dashboard Pages ({editPages.length} / {FRIENDLY_DASHBOARD_PAGES.length} enabled)
                    </h3>
                    <p className="text-xs text-[var(--muted)]">
                      Turn off any page you do not want this organization to open or see in their menu
                    </p>
                  </div>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => setEditPages(FRIENDLY_DASHBOARD_PAGES.map((p) => p.key))}
                      className="rounded-lg border border-[var(--border)] px-3 py-1 text-xs font-medium hover:bg-[var(--border)]/30"
                    >
                      Enable All
                    </button>
                    <button
                      type="button"
                      onClick={() => setEditPages(['overview'])}
                      className="rounded-lg border border-[var(--border)] px-3 py-1 text-xs font-medium hover:bg-[var(--border)]/30"
                    >
                      Overview Only
                    </button>
                  </div>
                </div>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  {FRIENDLY_DASHBOARD_PAGES.map((p) => {
                    const checked = editPages.includes(p.key);
                    return (
                      <button
                        key={p.key}
                        type="button"
                        onClick={() =>
                          setEditPages((prev) =>
                            prev.includes(p.key) ? prev.filter((x) => x !== p.key) : [...prev, p.key],
                          )
                        }
                        className={`flex items-start justify-between rounded-xl border p-3.5 text-left transition ${
                          checked
                            ? 'border-[var(--accent)] bg-[var(--accent)]/10'
                            : 'border-[var(--border)] hover:bg-[var(--border)]/20'
                        }`}
                      >
                        <div className="pr-3">
                          <p className="text-xs font-bold">{p.label}</p>
                          <p className="mt-0.5 text-[11px] text-[var(--muted)]">{p.description}</p>
                        </div>
                        <span
                          className={`relative mt-0.5 inline-flex h-4 w-7 shrink-0 items-center rounded-full transition ${
                            checked ? 'bg-[var(--accent)]' : 'bg-slate-500'
                          }`}
                        >
                          <span
                            className={`inline-block h-3 w-3 transform rounded-full bg-white transition ${
                              checked ? 'translate-x-3.5' : 'translate-x-0.5'
                            }`}
                          />
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Section 4: Team Capabilities */}
              <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-6 shadow-theme-sm">
                <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="text-base font-bold">
                      4. Allowed Capabilities ({editActions.length} / {ALL_ACTIONS.length} enabled)
                    </h3>
                    <p className="text-xs text-[var(--muted)]">
                      Maximum actions this organization&apos;s users and custom roles are permitted to perform
                    </p>
                  </div>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => setEditActions(ALL_ACTIONS)}
                      className="rounded-lg border border-[var(--border)] px-3 py-1 text-xs font-medium hover:bg-[var(--border)]/30"
                    >
                      Enable All
                    </button>
                    <button
                      type="button"
                      onClick={() => setEditActions([])}
                      className="rounded-lg border border-[var(--border)] px-3 py-1 text-xs font-medium hover:bg-[var(--border)]/30"
                    >
                      Disable All
                    </button>
                  </div>
                </div>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  {ALL_ACTIONS.map((a) => {
                    const checked = editActions.includes(a);
                    const meta = ACTION_META_MAP.get(a);
                    return (
                      <button
                        key={a}
                        type="button"
                        onClick={() =>
                          setEditActions((prev) =>
                            prev.includes(a) ? prev.filter((x) => x !== a) : [...prev, a],
                          )
                        }
                        className={`flex items-start justify-between rounded-xl border p-3.5 text-left transition ${
                          checked
                            ? 'border-[var(--accent)] bg-[var(--accent)]/10'
                            : 'border-[var(--border)] hover:bg-[var(--border)]/20'
                        }`}
                      >
                        <div className="pr-3">
                          <p className="text-xs font-bold">{meta?.label ?? a}</p>
                          {meta?.description && (
                            <p className="mt-0.5 text-[11px] text-[var(--muted)]">{meta.description}</p>
                          )}
                        </div>
                        <span
                          className={`relative mt-0.5 inline-flex h-4 w-7 shrink-0 items-center rounded-full transition ${
                            checked ? 'bg-[var(--accent)]' : 'bg-slate-500'
                          }`}
                        >
                          <span
                            className={`inline-block h-3 w-3 transform rounded-full bg-white transition ${
                              checked ? 'translate-x-3.5' : 'translate-x-0.5'
                            }`}
                          />
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          )}
          </div>
        </main>
      </div>

      {/* Create / Edit Package Modal */}
      {planModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm">
          <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-6 shadow-theme-md">
            <div className="mb-4 flex items-center justify-between">
              <h3 className="text-lg font-bold">
                {editingPlan ? `Edit Package: ${editingPlan.name}` : 'Create New Package'}
              </h3>
              <button type="button" onClick={() => setPlanModalOpen(false)}>
                <X className="h-4 w-4 text-[var(--muted)]" />
              </button>
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                savePlanMutation.mutate();
              }}
              className="space-y-4"
            >
              <div className="grid grid-cols-2 gap-3">
                {!editingPlan && (
                  <div>
                    <label className="mb-1 block text-xs font-medium">Plan Code (slug)</label>
                    <input
                      required
                      value={pCode}
                      onChange={(e) => setPCode(e.target.value)}
                      placeholder="pro-factory"
                      className="w-full rounded-xl border border-[var(--border)] bg-transparent px-3 py-2 text-sm"
                    />
                  </div>
                )}
                <div className={editingPlan ? 'col-span-2' : ''}>
                  <label className="mb-1 block text-xs font-medium">Display Name</label>
                  <input
                    required
                    value={pName}
                    onChange={(e) => setPName(e.target.value)}
                    placeholder="Growth"
                    className="w-full rounded-xl border border-[var(--border)] bg-transparent px-3 py-2 text-sm"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium">Tagline</label>
                <input
                  value={pTagline}
                  onChange={(e) => setPTagline(e.target.value)}
                  className="w-full rounded-xl border border-[var(--border)] bg-transparent px-3 py-2 text-sm"
                />
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-medium">Monthly Price</label>
                  <input
                    type="number"
                    min={0}
                    value={pMonthly}
                    onChange={(e) => setPMonthly(Number(e.target.value))}
                    className="w-full rounded-xl border border-[var(--border)] bg-transparent px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium">Yearly Price</label>
                  <input
                    type="number"
                    min={0}
                    value={pYearly}
                    onChange={(e) => setPYearly(Number(e.target.value))}
                    className="w-full rounded-xl border border-[var(--border)] bg-transparent px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium">Currency</label>
                  <select
                    value={pCurrency}
                    onChange={(e) => setPCurrency(e.target.value)}
                    className="w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-sm"
                  >
                    <option value="INR">INR (₹)</option>
                    <option value="USD">USD ($)</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-4 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-medium">Max Cameras</label>
                  <input
                    type="number"
                    min={1}
                    value={pMaxCam}
                    onChange={(e) => setPMaxCam(Number(e.target.value))}
                    className="w-full rounded-xl border border-[var(--border)] bg-transparent px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium">Max Users</label>
                  <input
                    type="number"
                    min={1}
                    value={pMaxUsers}
                    onChange={(e) => setPMaxUsers(Number(e.target.value))}
                    className="w-full rounded-xl border border-[var(--border)] bg-transparent px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium">AI / Cam</label>
                  <input
                    type="number"
                    min={1}
                    value={pMaxAiPerCam}
                    onChange={(e) => setPMaxAiPerCam(Number(e.target.value))}
                    className="w-full rounded-xl border border-[var(--border)] bg-transparent px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium">Storage (GB)</label>
                  <input
                    type="number"
                    min={10}
                    value={pStorage}
                    onChange={(e) => setPStorage(Number(e.target.value))}
                    className="w-full rounded-xl border border-[var(--border)] bg-transparent px-3 py-2 text-sm"
                  />
                </div>
              </div>

              <div>
                <label className="mb-2 block text-xs font-semibold">Included AI Models</label>
                <div className="grid grid-cols-2 gap-2">
                  {ALL_MODELS.map((m) => (
                    <ToggleSwitch
                      key={m.slug}
                      label={m.label}
                      checked={pModels.includes(m.slug)}
                      onChange={() =>
                        setPModels((prev) =>
                          prev.includes(m.slug) ? prev.filter((x) => x !== m.slug) : [...prev, m.slug],
                        )
                      }
                    />
                  ))}
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium">
                  Landing Page Feature Bullets (one per line)
                </label>
                <textarea
                  rows={3}
                  value={pFeatures}
                  onChange={(e) => setPFeatures(e.target.value)}
                  className="w-full rounded-xl border border-[var(--border)] bg-transparent px-3 py-2 text-xs"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <ToggleSwitch
                  label="Highlight as Most Popular"
                  checked={pPopular}
                  onChange={() => setPPopular((v) => !v)}
                />
                <ToggleSwitch
                  label="Visible on Landing Page (Active)"
                  checked={pActive}
                  onChange={() => setPActive((v) => !v)}
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setPlanModalOpen(false)}
                  className="rounded-xl border border-[var(--border)] px-4 py-2 text-xs font-medium"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savePlanMutation.isPending}
                  className="rounded-xl bg-[var(--accent)] px-5 py-2 text-xs font-semibold text-white"
                >
                  {savePlanMutation.isPending ? 'Saving...' : 'Save Package'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Confirm Super Admin Sign Out */}
      <ConfirmModal
        open={confirmLogout}
        title="Sign out of Super Admin Console?"
        description="You will be signed out of the SBC × NOVYX — Super Admin Console."
        confirmLabel="Yes, Sign Out"
        variant="danger"
        onCancel={() => setConfirmLogout(false)}
        onConfirm={() => {
          setConfirmLogout(false);
          window.sessionStorage.removeItem('cameriq_super_admin_token');
          setToken(null);
        }}
      />
    </div>
  );
}
