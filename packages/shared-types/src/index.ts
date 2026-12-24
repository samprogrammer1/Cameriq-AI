export enum PermissionResource {
  ORG = 'ORG',
  SITE = 'SITE',
  CAMERA = 'CAMERA',
  FEATURE = 'FEATURE',
}

export enum PermissionAction {
  VIEW_LIVE = 'VIEW_LIVE',
  VIEW_RECORDINGS = 'VIEW_RECORDINGS',
  DOWNLOAD_RECORDINGS = 'DOWNLOAD_RECORDINGS',
  DELETE_RECORDINGS = 'DELETE_RECORDINGS',
  VIEW_EVENTS = 'VIEW_EVENTS',
  CONFIGURE_AI = 'CONFIGURE_AI',
  CONFIGURE_CAMERA = 'CONFIGURE_CAMERA',
  CONFIGURE_ALERTS = 'CONFIGURE_ALERTS',
  MANAGE_USERS = 'MANAGE_USERS',
  SHARE_CAMERA = 'SHARE_CAMERA',
  VIEW_ANALYTICS = 'VIEW_ANALYTICS',
  EXPORT_REPORTS = 'EXPORT_REPORTS',
}

export enum SystemRoleSlug {
  ORG_OWNER = 'org_owner',
  ORG_ADMIN = 'org_admin',
  SECURITY_MANAGER = 'security_manager',
  HR_MANAGER = 'hr_manager',
  PRODUCTION_MANAGER = 'production_manager',
  SUPERVISOR = 'supervisor',
  VIEWER = 'viewer',
}

export enum DeploymentMode {
  CLOUD = 'CLOUD',
  SELF_HOSTED = 'SELF_HOSTED',
  HYBRID = 'HYBRID',
}

export enum CameraStreamStatus {
  ONLINE = 'ONLINE',
  OFFLINE = 'OFFLINE',
  DEGRADED = 'DEGRADED',
  CONNECTING = 'CONNECTING',
}

export enum EventSeverity {
  LOW = 'LOW',
  MEDIUM = 'MEDIUM',
  HIGH = 'HIGH',
  CRITICAL = 'CRITICAL',
}

export enum EventStatus {
  NEW = 'NEW',
  ACKNOWLEDGED = 'ACKNOWLEDGED',
  UNDER_REVIEW = 'UNDER_REVIEW',
  RESOLVED = 'RESOLVED',
  FALSE_POSITIVE = 'FALSE_POSITIVE',
}

export interface JwtUserPayload {
  sub: string;
  organizationId: string;
  email: string;
  roles: string[];
}

export interface AuthTokensResponse {
  accessToken: string;
  refreshToken: string;
  user: {
    id: string;
    email: string;
    fullName: string;
    organizationId: string;
    organizationName: string;
    roles: string[];
  };
}
