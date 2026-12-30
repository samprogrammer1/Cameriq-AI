import { config as loadEnv } from 'dotenv';
loadEnv();

import { ModelCategory, PrismaClient, PermissionAction, PermissionResource } from '@prisma/client';

const prisma = new PrismaClient();

const SYSTEM_PERMISSIONS: Array<{
  resource: PermissionResource;
  action: PermissionAction;
  description: string;
}> = [
  { resource: PermissionResource.CAMERA, action: PermissionAction.VIEW_LIVE, description: 'View live camera streams' },
  { resource: PermissionResource.CAMERA, action: PermissionAction.VIEW_RECORDINGS, description: 'View recorded footage' },
  { resource: PermissionResource.CAMERA, action: PermissionAction.DOWNLOAD_RECORDINGS, description: 'Download video clips' },
  { resource: PermissionResource.CAMERA, action: PermissionAction.DELETE_RECORDINGS, description: 'Delete video recordings' },
  { resource: PermissionResource.CAMERA, action: PermissionAction.VIEW_EVENTS, description: 'View AI detection events' },
  { resource: PermissionResource.CAMERA, action: PermissionAction.CONFIGURE_AI, description: 'Configure per-camera AI models and zones' },
  { resource: PermissionResource.CAMERA, action: PermissionAction.CONFIGURE_CAMERA, description: 'Register or edit camera settings' },
  { resource: PermissionResource.CAMERA, action: PermissionAction.CONFIGURE_ALERTS, description: 'Configure notification rules' },
  { resource: PermissionResource.ORG, action: PermissionAction.MANAGE_USERS, description: 'Manage organization users and roles' },
  { resource: PermissionResource.CAMERA, action: PermissionAction.SHARE_CAMERA, description: 'Share camera access with users' },
  { resource: PermissionResource.FEATURE, action: PermissionAction.VIEW_ANALYTICS, description: 'View analytics dashboards' },
  { resource: PermissionResource.FEATURE, action: PermissionAction.EXPORT_REPORTS, description: 'Export AI and compliance reports' },
];

const SYSTEM_ROLES: Array<{
  slug: string;
  name: string;
  description: string;
  actions: PermissionAction[];
}> = [
  {
    slug: 'org_owner',
    name: 'Organization Owner',
    description: 'Full access across the entire organization',
    actions: Object.values(PermissionAction),
  },
  {
    slug: 'org_admin',
    name: 'Organization Admin',
    description: 'Administrative access across sites, cameras, and users',
    actions: Object.values(PermissionAction),
  },
  {
    slug: 'security_manager',
    name: 'Security Manager',
    description: 'Full surveillance, events, alerts, and camera configuration access',
    actions: [
      PermissionAction.VIEW_LIVE,
      PermissionAction.VIEW_RECORDINGS,
      PermissionAction.DOWNLOAD_RECORDINGS,
      PermissionAction.VIEW_EVENTS,
      PermissionAction.CONFIGURE_AI,
      PermissionAction.CONFIGURE_CAMERA,
      PermissionAction.CONFIGURE_ALERTS,
      PermissionAction.SHARE_CAMERA,
      PermissionAction.VIEW_ANALYTICS,
      PermissionAction.EXPORT_REPORTS,
    ],
  },
  {
    slug: 'hr_manager',
    name: 'HR Manager',
    description: 'Scoped access to safety events, analytics, and reports',
    actions: [PermissionAction.VIEW_EVENTS, PermissionAction.VIEW_ANALYTICS, PermissionAction.EXPORT_REPORTS],
  },
  {
    slug: 'production_manager',
    name: 'Production Manager',
    description: 'Monitor production lines, AI events, and operational analytics',
    actions: [
      PermissionAction.VIEW_LIVE,
      PermissionAction.VIEW_EVENTS,
      PermissionAction.VIEW_ANALYTICS,
      PermissionAction.EXPORT_REPORTS,
    ],
  },
  {
    slug: 'supervisor',
    name: 'Supervisor',
    description: 'Operational live view and event triage',
    actions: [PermissionAction.VIEW_LIVE, PermissionAction.VIEW_EVENTS, PermissionAction.VIEW_ANALYTICS],
  },
  {
    slug: 'safety_manager',
    name: 'Safety Manager',
    description: 'Manage safety AI modules, events, alerts, and compliance reports',
    actions: [
      PermissionAction.VIEW_LIVE,
      PermissionAction.VIEW_EVENTS,
      PermissionAction.CONFIGURE_AI,
      PermissionAction.CONFIGURE_ALERTS,
      PermissionAction.VIEW_ANALYTICS,
      PermissionAction.EXPORT_REPORTS,
    ],
  },
  {
    slug: 'safety_supervisor',
    name: 'Safety Supervisor',
    description: 'Monitor safety incidents, live feeds, and triage alerts',
    actions: [PermissionAction.VIEW_LIVE, PermissionAction.VIEW_EVENTS, PermissionAction.VIEW_ANALYTICS],
  },
  {
    slug: 'security_operator',
    name: 'Security Operator',
    description: 'Monitor live streams, recordings, and acknowledge security events',
    actions: [
      PermissionAction.VIEW_LIVE,
      PermissionAction.VIEW_RECORDINGS,
      PermissionAction.VIEW_EVENTS,
    ],
  },
  {
    slug: 'auditor',
    name: 'Auditor',
    description: 'Read-only access to events, analytics, and compliance reports',
    actions: [PermissionAction.VIEW_EVENTS, PermissionAction.VIEW_ANALYTICS, PermissionAction.EXPORT_REPORTS],
  },
  {
    slug: 'viewer',
    name: 'Viewer',
    description: 'Read-only live view for assigned cameras',
    actions: [PermissionAction.VIEW_LIVE],
  },
];

async function main() {
  const permMap = new Map<PermissionAction, string>();

  for (const perm of SYSTEM_PERMISSIONS) {
    const record = await prisma.permission.upsert({
      where: { resource_action: { resource: perm.resource, action: perm.action } },
      update: { description: perm.description },
      create: perm,
    });
    permMap.set(perm.action, record.id);
  }

  for (const roleDef of SYSTEM_ROLES) {
    let role = await prisma.role.findFirst({
      where: { organizationId: null, slug: roleDef.slug },
    });

    if (!role) {
      role = await prisma.role.create({
        data: {
          organizationId: null,
          slug: roleDef.slug,
          name: roleDef.name,
          isSystem: true,
          description: roleDef.description,
        },
      });
    }

    for (const action of roleDef.actions) {
      const permissionId = permMap.get(action);
      if (!permissionId) continue;
      await prisma.rolePermission.upsert({
        where: { roleId_permissionId: { roleId: role.id, permissionId } },
        update: {},
        create: {
          roleId: role.id,
          permissionId,
          scopeLevel: PermissionResource.ORG,
        },
      });
    }
  }

  const coreModels: Array<{
    slug: string;
    name: string;
    category: ModelCategory;
    description: string;
    defaultConfidence: number;
  }> = [
    {
      slug: 'person-detector-v1',
      name: 'Person Detection',
      category: ModelCategory.HUMAN,
      description: 'Detects and tracks people across indoor and outdoor camera feeds.',
      defaultConfidence: 0.5,
    },
    {
      slug: 'vehicle-detector-v1',
      name: 'Vehicle Detection',
      category: ModelCategory.VEHICLE,
      description: 'Detects cars, trucks, buses, and motorcycles.',
      defaultConfidence: 0.5,
    },
    {
      slug: 'fire-detector-v1',
      name: 'Fire Detection',
      category: ModelCategory.FIRE_SAFETY,
      description: 'Visual flame detection for early fire warning (RGB visual only; not thermal temperature).',
      defaultConfidence: 0.45,
    },
    {
      slug: 'smoke-detector-v1',
      name: 'Smoke Detection',
      category: ModelCategory.FIRE_SAFETY,
      description: 'Detects visible smoke plumes in warehouses, factories, and open yards.',
      defaultConfidence: 0.45,
    },
    {
      slug: 'anpr-plate-v1',
      name: 'Number Plate Recognition',
      category: ModelCategory.VEHICLE,
      description: 'Detects vehicle license plates and extracts characters via OCR.',
      defaultConfidence: 0.6,
    },
    {
      slug: 'yellow-guard-v1',
      name: 'YellowGuard AI (Yellow Line & Obstruction)',
      category: ModelCategory.SECURITY,
      description: 'Monitors yellow floor markings, factory roads, emergency exits, and unattended objects over duration.',
      defaultConfidence: 0.5,
    },
    {
      slug: 'extinguisher-guard-v1',
      name: 'ExtinguisherGuard AI (Presence, Visibility & Access)',
      category: ModelCategory.FIRE_SAFETY,
      description: 'Monitors fire extinguisher visual presence, obstruction, and front clearance (visual only; not pressure/charge).',
      defaultConfidence: 0.5,
    },
    {
      slug: 'ppe-safety-v1',
      name: 'Worker Safety PPE Detection',
      category: ModelCategory.PPE,
      description: 'Detects helmets, safety vests, gloves, and safety glasses.',
      defaultConfidence: 0.5,
    },
  ];

  for (const m of coreModels) {
    const model = await prisma.aiModel.upsert({
      where: { slug: m.slug },
      update: { name: m.name, category: m.category, description: m.description },
      create: {
        slug: m.slug,
        name: m.name,
        category: m.category,
        description: m.description,
      },
    });

    await prisma.modelVersion.upsert({
      where: { modelId_version: { modelId: model.id, version: '1.0.0' } },
      update: { defaultConfidence: m.defaultConfidence },
      create: {
        modelId: model.id,
        version: '1.0.0',
        runtime: 'onnx',
        hardwareReq: { minVramMb: 512, supportsCpu: true, supportsTensorrt: true },
        defaultConfidence: m.defaultConfidence,
        manifestJson: { modelId: m.slug, version: '1.0.0' },
      },
    });
  }

  const defaultPlans = [
    {
      code: 'starter',
      name: 'Starter',
      tagline: 'Essential AI surveillance for small shops, offices & single-site facilities',
      monthlyPrice: 4999,
      yearlyPrice: 49990,
      currency: 'INR',
      maxCameras: 10,
      maxUsers: 10,
      maxAiModelsPerCam: 2,
      storageGbLimit: 100,
      allowedModelSlugs: ['fire-detector-v1', 'person-detector-v1'],
      allowedActions: [
        'VIEW_LIVE',
        'VIEW_RECORDINGS',
        'VIEW_EVENTS',
        'CONFIGURE_AI',
        'CONFIGURE_CAMERA',
        'CONFIGURE_ALERTS',
        'MANAGE_USERS',
        'VIEW_ANALYTICS',
      ],
      features: [
        'Up to 10 existing CCTV / IP cameras',
        'Up to 10 team users with role access',
        'Fire & Person Detection AI models',
        '100 GB cloud / MinIO event storage',
        'Real-time WebSocket & Siren Alerts',
      ],
      isPopular: false,
      isActive: true,
      sortOrder: 1,
    },
    {
      code: 'growth',
      name: 'Growth',
      tagline: 'Complete industrial safety & pathway monitoring for factories & warehouses',
      monthlyPrice: 14999,
      yearlyPrice: 149990,
      currency: 'INR',
      maxCameras: 35,
      maxUsers: 30,
      maxAiModelsPerCam: 4,
      storageGbLimit: 500,
      allowedModelSlugs: [
        'fire-detector-v1',
        'smoke-detector-v1',
        'yellow-guard-v1',
        'extinguisher-guard-v1',
        'person-detector-v1',
      ],
      allowedActions: Object.values(PermissionAction),
      features: [
        'Up to 35 existing CCTV / NVR cameras',
        'Up to 30 multi-site users & custom roles',
        'Fire, Smoke, YellowGuard AI & ExtinguisherGuard AI',
        '500 GB video & snapshot evidence storage',
        'Multi-site RBAC + AI Reports & Analytics',
      ],
      isPopular: true,
      isActive: true,
      sortOrder: 2,
    },
    {
      code: 'enterprise',
      name: 'Enterprise',
      tagline: 'Full-scale multi-factory AI ecosystem with ANPR, PPE & Developer APIs',
      monthlyPrice: 44999,
      yearlyPrice: 449990,
      currency: 'INR',
      maxCameras: 200,
      maxUsers: 150,
      maxAiModelsPerCam: 8,
      storageGbLimit: 2000,
      allowedModelSlugs: coreModels.map((m) => m.slug),
      allowedActions: Object.values(PermissionAction),
      features: [
        'Up to 200 cameras across unlimited sites',
        'Up to 150 users with granular camera permissions',
        'All 8 AI Models (Fire, Smoke, YellowGuard, ExtinguisherGuard, ANPR, PPE, Vehicle, Person)',
        '2 TB storage + Natural Language AI Assistant',
        'REST APIs, Webhooks, MCP Server & Priority Support',
      ],
      isPopular: false,
      isActive: true,
      sortOrder: 3,
    },
  ];

  for (const plan of defaultPlans) {
    await prisma.subscriptionPlan.upsert({
      where: { code: plan.code },
      update: {
        name: plan.name,
        tagline: plan.tagline,
        monthlyPrice: plan.monthlyPrice,
        yearlyPrice: plan.yearlyPrice,
        currency: plan.currency,
        maxCameras: plan.maxCameras,
        maxUsers: plan.maxUsers,
        maxAiModelsPerCam: plan.maxAiModelsPerCam,
        storageGbLimit: plan.storageGbLimit,
        allowedModelSlugs: plan.allowedModelSlugs,
        allowedActions: plan.allowedActions,
        features: plan.features,
        isPopular: plan.isPopular,
        isActive: plan.isActive,
        sortOrder: plan.sortOrder,
      },
      create: plan,
    });
  }

  console.log('Seeded Cameriq AI system permissions, roles, core AI models, and subscription plans.');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
