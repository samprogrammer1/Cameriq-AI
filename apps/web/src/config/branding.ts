export interface PartnerConfig {
  id: 'sbc' | 'novyx';
  name: string;
  role: string;
  logoPath: string;
}

export const BRANDING = {
  productName: 'SBC × NOVYX',
  productShortName: 'SBC × NOVYX',
  productSubtitle: 'AI-Powered CCTV Monitoring Platform',
  providerTitle: 'SBC × NOVYX — Super Admin Console',
  customerTitle: 'SBC × NOVYX — Client Dashboard',
  partnershipLine: 'A Technology Partnership between SBC and NOVYX Solutions',
  footerText: 'A Technology Partnership between SBC and NOVYX Solutions',
  reportAttribution:
    'SBC × NOVYX — AI-Powered CCTV Monitoring Platform | SBC (Business / Solution Partner) · NOVYX Solutions (Technology Partner)',
  partners: {
    business: {
      id: 'sbc',
      name: 'SBC',
      role: 'Business / Solution Partner',
      logoPath: '/images/brand/sbc-logo.png',
    } satisfies PartnerConfig,
    technology: {
      id: 'novyx',
      name: 'NOVYX Solutions',
      role: 'Technology Partner',
      logoPath: '/images/brand/novyx-logo.png',
    } satisfies PartnerConfig,
  },
} as const;
