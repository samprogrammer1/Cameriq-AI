export interface FriendlyActionMeta {
  action: string;
  label: string;
  description: string;
}

export const FRIENDLY_ACTIONS: FriendlyActionMeta[] = [
  { action: 'VIEW_LIVE', label: 'Watch Live Cameras', description: 'View real-time CCTV & NVR video feeds' },
  { action: 'VIEW_RECORDINGS', label: 'Watch Past Recordings', description: 'Play saved video clips and footage' },
  { action: 'DOWNLOAD_RECORDINGS', label: 'Download Video Clips', description: 'Save incident video clips to device' },
  { action: 'DELETE_RECORDINGS', label: 'Delete Recordings', description: 'Remove stored video footage' },
  { action: 'VIEW_EVENTS', label: 'View Safety Alerts', description: 'See fire, obstruction & safety incidents' },
  { action: 'CONFIGURE_AI', label: 'Turn AI Models On / Off', description: 'Enable AI & draw detection zones on cameras' },
  { action: 'CONFIGURE_CAMERA', label: 'Add & Edit Cameras', description: 'Connect new CCTV/NVR streams & sites' },
  { action: 'CONFIGURE_ALERTS', label: 'Set Alert Rules', description: 'Configure siren, email & notification rules' },
  { action: 'MANAGE_USERS', label: 'Manage Team Accounts', description: 'Create staff logins & assign roles' },
  { action: 'SHARE_CAMERA', label: 'Share Camera Access', description: 'Grant temporary camera access to staff' },
  { action: 'VIEW_ANALYTICS', label: 'View Analytics', description: 'See safety trends & camera charts' },
  { action: 'EXPORT_REPORTS', label: 'Download Reports', description: 'Export daily & weekly safety reports' },
];

export const ACTION_META_MAP = new Map(FRIENDLY_ACTIONS.map((a) => [a.action, a]));

export interface DashboardPageMeta {
  key: string;
  label: string;
  description: string;
}

export const FRIENDLY_DASHBOARD_PAGES: DashboardPageMeta[] = [
  { key: 'overview', label: 'Overview', description: 'Main summary cards & live status' },
  { key: 'live', label: 'Live Monitoring', description: 'Multi-camera live video wall' },
  { key: 'cameras', label: 'Cameras', description: 'Add, test & manage CCTV cameras' },
  { key: 'sites', label: 'Sites & Zones', description: 'Manage sites & monitoring zones' },
  { key: 'events', label: 'Events & Alerts', description: 'Incident feed & snapshot photos' },
  { key: 'fire-guard', label: 'FireGuard', description: 'Fire detection & alerts' },
  { key: 'smoke-guard', label: 'SmokeGuard', description: 'Smoke & haze detection' },
  { key: 'yellow-guard', label: 'YellowGuard', description: 'Yellow line & pathway obstruction' },
  { key: 'helmet-guard', label: 'HelmetGuard', description: 'Safety helmet & PPE detection' },
  { key: 'extinguishers', label: 'ExtinguisherGuard', description: 'Fire extinguisher visibility & access' },
  { key: 'models', label: 'AI Models', description: 'Catalog of permitted AI models' },
  { key: 'vehicles', label: 'Vehicle Intelligence', description: 'ANPR plates & vehicle entry/exit' },
  { key: 'safety', label: 'Worker Safety', description: 'Helmet, vest & PPE monitoring' },
  { key: 'assistant', label: 'AI Assistant', description: 'Natural language safety Q&A chat' },
  { key: 'reports', label: 'Reports', description: 'Daily & weekly AI safety reports' },
  { key: 'users', label: 'Users & Permissions', description: 'Team accounts, sites & custom roles' },
  { key: 'integrations', label: 'Integrations', description: 'Webhooks, API keys & external apps' },
  { key: 'billing', label: 'Subscription & Usage', description: 'Package limits & usage overview' },
  { key: 'support', label: 'Support', description: 'Submit & track support tickets' },
  { key: 'settings', label: 'Settings', description: 'Organization preferences' },
];
