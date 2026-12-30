'use client';

import { useState } from 'react';
import { DemoRequestForm } from '@/components/landing/DemoRequestForm';
import { EnterpriseFeatures } from '@/components/landing/EnterpriseFeatures';
import { FAQAccordion } from '@/components/landing/FAQAccordion';
import { Footer } from '@/components/landing/Footer';
import { HeroSection } from '@/components/landing/HeroSection';
import { HowItWorks } from '@/components/landing/HowItWorks';
import { IndustriesGrid } from '@/components/landing/IndustriesGrid';
import { IntegrationSection } from '@/components/landing/IntegrationSection';
import { ModuleFeatureSection } from '@/components/landing/ModuleFeatureSection';
import { Navbar } from '@/components/landing/Navbar';
import { PricingSection } from '@/components/landing/PricingSection';
import { SolutionsSection } from '@/components/landing/SolutionsSection';
import { TrustSecuritySection } from '@/components/landing/TrustSecuritySection';

export default function HomePage() {
  const [selectedPlanCode, setSelectedPlanCode] = useState<string | undefined>(undefined);

  return (
    <div className="min-h-screen overflow-x-hidden bg-white text-[#101828] dark:bg-[#07152F] dark:text-white">
      <Navbar />
      <main>
        <HeroSection />
        <SolutionsSection />
        <ModuleFeatureSection />
        <IndustriesGrid />
        <IntegrationSection />
        <EnterpriseFeatures />
        <HowItWorks />
        <PricingSection onSelectPlan={(code) => setSelectedPlanCode(code)} />
        <TrustSecuritySection />
        <FAQAccordion />
        <DemoRequestForm initialPlanCode={selectedPlanCode} />
      </main>
      <Footer />
    </div>
  );
}
