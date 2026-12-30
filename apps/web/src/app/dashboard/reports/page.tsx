'use client';

import { useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import { Download, FileBarChart, Printer } from 'lucide-react';
import { PartnerLogosStrip } from '@/components/branding/PartnerBranding';
import { BRANDING } from '@/config/branding';
import { apiFetch } from '@/lib/api-client';

interface GeneratedReport {
  reportType: string;
  generatedAt: string;
  verifiedMetrics: {
    totalEvents: number;
    criticalIncidents: number;
    authorizedCamerasCount: number;
    cameraBreakdown: Array<{ cameraName: string; count: number }>;
  };
  aiSummary: { isAiGenerated: boolean; text: string };
}

const REPORT_TYPES = [
  'DAILY',
  'WEEKLY',
  'MONTHLY',
  'VEHICLE',
  'SECURITY',
  'FIRE',
  'WORKER_SAFETY',
  'CAMERA_HEALTH',
  'PRODUCTION',
];

export default function ReportsPage() {
  const [reportType, setReportType] = useState('DAILY');

  const generateMutation = useMutation({
    mutationFn: () =>
      apiFetch<GeneratedReport>('/reports/generate', {
        method: 'POST',
        body: JSON.stringify({ reportType }),
      }),
  });

  const report = generateMutation.data;

  const exportCsv = () => {
    if (!report) return;
    const rows = [
      ['Report Attribution', BRANDING.reportAttribution],
      ['Report Type', report.reportType],
      ['Generated At', new Date(report.generatedAt).toISOString()],
      ['Verified Events', String(report.verifiedMetrics.totalEvents)],
      ['Critical Incidents', String(report.verifiedMetrics.criticalIncidents)],
      ['Authorized Cameras', String(report.verifiedMetrics.authorizedCamerasCount)],
      [],
      ['Camera Name', 'Event Count'],
      ...(report.verifiedMetrics.cameraBreakdown ?? []).map((c) => [c.cameraName, String(c.count)]),
    ];
    const csv = rows
      .map((r) => r.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(','))
      .join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `sbc-novyx-${report.reportType.toLowerCase()}-report.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">AI Reports</h1>
          <p className="text-sm text-[var(--muted)]">
            Operational reports separating verified detections from AI-generated summaries
          </p>
        </div>

        <div className="flex items-center gap-2">
          <select
            value={reportType}
            onChange={(e) => setReportType(e.target.value)}
            className="rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-sm"
          >
            {REPORT_TYPES.map((t) => (
              <option key={t} value={t}>
                {t}
              </option>
            ))}
          </select>
          <button
            onClick={() => generateMutation.mutate()}
            disabled={generateMutation.isPending}
            className="flex items-center gap-1.5 rounded-lg bg-[var(--accent)] px-4 py-2 text-sm font-medium text-white"
          >
            <FileBarChart className="h-4 w-4" />
            {generateMutation.isPending ? 'Generating...' : 'Generate Report'}
          </button>
        </div>
      </div>

      {report && (
        <div className="space-y-4 rounded-xl border border-[var(--border)] bg-[var(--surface)] p-6">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border)] pb-4">
            <div>
              <h2 className="font-semibold">
                {BRANDING.productName} — {report.reportType} Report
              </h2>
              <p className="text-xs text-[var(--muted)]">
                {BRANDING.reportAttribution} · {new Date(report.generatedAt).toLocaleString()}
              </p>
            </div>
            <div className="flex items-center gap-2 print:hidden">
              <button
                type="button"
                onClick={exportCsv}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border)] px-3 py-1.5 text-xs font-medium hover:bg-[var(--border)]/40"
              >
                <Download className="h-3.5 w-3.5" />
                Export CSV
              </button>
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border)] px-3 py-1.5 text-xs font-medium hover:bg-[var(--border)]/40"
              >
                <Printer className="h-3.5 w-3.5" />
                Export PDF / Print
              </button>
            </div>
          </div>

          <div className="flex justify-start">
            <PartnerLogosStrip compact />
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div className="rounded-lg border border-[var(--border)] p-4">
              <p className="text-xs text-[var(--muted)]">Verified Events</p>
              <p className="mt-1 text-2xl font-semibold">{report.verifiedMetrics.totalEvents}</p>
            </div>
            <div className="rounded-lg border border-[var(--border)] p-4">
              <p className="text-xs text-[var(--muted)]">Critical Incidents</p>
              <p className="mt-1 text-2xl font-semibold">{report.verifiedMetrics.criticalIncidents}</p>
            </div>
            <div className="rounded-lg border border-[var(--border)] p-4">
              <p className="text-xs text-[var(--muted)]">Authorized Cameras</p>
              <p className="mt-1 text-2xl font-semibold">
                {report.verifiedMetrics.authorizedCamerasCount}
              </p>
            </div>
          </div>

          <div className="rounded-lg border border-[var(--accent)]/30 bg-[var(--accent)]/10 p-4 text-sm">
            <p className="mb-1 text-xs font-semibold uppercase tracking-wider text-[var(--accent)]">
              AI-Generated Summary
            </p>
            <p>{report.aiSummary.text}</p>
          </div>
        </div>
      )}
    </div>
  );
}
