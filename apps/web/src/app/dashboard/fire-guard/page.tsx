'use client';

import { AiModuleWorkspace } from '@/components/ai-modules/AiModuleWorkspace';

export default function FireGuardPage() {
  return (
    <AiModuleWorkspace
      title="FireGuard — Fire Detection"
      subtitle="Multi-frame flame chromaticity, halo, and YOLO ONNX fire detection with instant siren & snapshot evidence"
      modelSlug="fire-detector-v1"
      eventPrefixes={['fire']}
    />
  );
}
