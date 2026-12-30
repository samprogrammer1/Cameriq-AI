'use client';

import { AiModuleWorkspace } from '@/components/ai-modules/AiModuleWorkspace';

export default function HelmetGuardPage() {
  return (
    <AiModuleWorkspace
      title="HelmetGuard — Safety Helmet & PPE Detection"
      subtitle="Real-time hard-hat and worker PPE compliance monitoring with site-level alerts"
      modelSlug="ppe-safety-v1"
      eventPrefixes={['helmet', 'ppe', 'vest']}
    />
  );
}
