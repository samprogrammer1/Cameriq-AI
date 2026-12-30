'use client';

import { AiModuleWorkspace } from '@/components/ai-modules/AiModuleWorkspace';

export default function SmokeGuardPage() {
  return (
    <AiModuleWorkspace
      title="SmokeGuard — Smoke Detection"
      subtitle="Early-stage industrial smoke & haze detection across warehouses, electrical rooms, and plant floors"
      modelSlug="smoke-detector-v1"
      eventPrefixes={['smoke']}
    />
  );
}
