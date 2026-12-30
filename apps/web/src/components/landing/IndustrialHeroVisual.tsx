'use client';

export function IndustrialHeroVisual() {
  return (
    <div className="relative overflow-hidden rounded-2xl border border-white/15 bg-[#060F24] shadow-2xl">
      {/* Top CCTV HUD Bar */}
      <div className="flex items-center justify-between border-b border-white/10 bg-[#0B1E42]/90 px-4 py-2 text-[11px] font-mono text-slate-300">
        <div className="flex items-center gap-2">
          <span className="h-2 w-2 rounded-full bg-[#16A36A]" />
          <span>CAM-PLANT-04 · BAY 2 OVERHEAD</span>
        </div>
        <span className="text-[#39C7F4]">RTSP · AI MONITOR ACTIVE</span>
      </div>

      {/* Industrial Scene + Detection Overlays */}
      <div className="relative aspect-[16/10] w-full overflow-hidden bg-[#08152E]">
        <img
          src="/images/hero-dashboard.png"
          alt="Industrial CCTV Monitoring Interface with AI Safety Overlays"
          className="h-full w-full object-cover opacity-90"
        />
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-tr from-[#07152F]/60 via-transparent to-[#2463EB]/10" />

        {/* SVG Industrial AI Overlays */}
        <svg
          viewBox="0 0 100 62"
          className="pointer-events-none absolute inset-0 h-full w-full"
          aria-label="Sample AI safety detection overlays"
        >
          {/* Green Clear Safety Zone Polygon */}
          <polygon
            points="8,48 44,44 50,58 6,59"
            fill="rgba(22, 163, 106, 0.16)"
            stroke="#16A36A"
            strokeWidth="0.45"
          />
          <rect x="8" y="40.5" width="24" height="3.8" fill="#16A36A" rx="0.6" />
          <text x="9.2" y="43.2" fill="#FFFFFF" fontSize="2.2" fontWeight="600">
            ZONE CLEAR · PATHWAY
          </text>

          {/* Red Fire Detection Bounding Box */}
          <rect
            x="64"
            y="18"
            width="15"
            height="17"
            fill="rgba(227, 76, 76, 0.16)"
            stroke="#E34C4C"
            strokeWidth="0.55"
          />
          <rect x="64" y="13.8" width="21" height="4" fill="#E34C4C" rx="0.6" />
          <text x="65" y="16.6" fill="#FFFFFF" fontSize="2.2" fontWeight="700">
            FIRE DETECTED · ALERT
          </text>

          {/* Amber Helmet Detection Bounding Box */}
          <rect
            x="38"
            y="22"
            width="12"
            height="18"
            fill="rgba(234, 163, 40, 0.14)"
            stroke="#EAA328"
            strokeWidth="0.5"
          />
          <rect x="38" y="17.8" width="21" height="4" fill="#EAA328" rx="0.6" />
          <text x="39" y="20.6" fill="#07152F" fontSize="2.1" fontWeight="700">
            HELMET CHECK · ZONE A
          </text>
        </svg>
      </div>

      {/* Bottom Telemetry Strip */}
      <div className="grid grid-cols-3 divide-x divide-white/10 border-t border-white/10 bg-[#0B1E42]/90 px-3 py-2 text-[11px] text-slate-300">
        <div className="px-2">
          <span className="block text-[10px] text-slate-400">FIRE / SMOKE</span>
          <span className="font-semibold text-[#E34C4C]">Active Gating</span>
        </div>
        <div className="px-2">
          <span className="block text-[10px] text-slate-400">PPE / HELMET</span>
          <span className="font-semibold text-[#EAA328]">Zone Monitored</span>
        </div>
        <div className="px-2">
          <span className="block text-[10px] text-slate-400">YELLOW ZONE</span>
          <span className="font-semibold text-[#16A36A]">Clearance Tracked</span>
        </div>
      </div>
    </div>
  );
}
