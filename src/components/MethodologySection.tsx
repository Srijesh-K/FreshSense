import { AlertTriangle, CheckCircle2, Info, XCircle } from 'lucide-react';

export function MethodologySection() {
  return (
    <section
      id="methodology"
      aria-labelledby="methodology-heading"
      className="border-t border-slate-200 py-12"
    >
      <div className="mb-8 max-w-2xl">
        <h2
          id="methodology-heading"
          className="font-display text-2xl font-bold tracking-tight text-slate-900"
        >
          Classification Criteria & Limitations
        </h2>
        <p className="mt-1.5 text-sm leading-relaxed text-slate-600">
          Our vision model assesses external chromatic uniformity, skin turgor, bruising, and
          surface decay markers to assign one of three operational freshness tiers.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-5 md:grid-cols-3">
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="flex items-center gap-2 text-emerald-700">
            <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
            <h3 className="font-display text-sm font-semibold">Fresh</h3>
          </div>
          <p className="mt-2.5 text-xs leading-relaxed text-slate-600">
            Vibrant, cultivar-typical pigmentation with firm, smooth, or naturally textured skin,
            intact green stems or calyxes, and zero visible bruising, soft spots, or dehydration.
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="flex items-center gap-2 text-amber-700">
            <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
            <h3 className="font-display text-sm font-semibold">Moderately Fresh</h3>
          </div>
          <p className="mt-2.5 text-xs leading-relaxed text-slate-600">
            Early ripening freckles, minor surface scuffing, slight stem darkening, or gentle
            softening without active mold or liquid rot. Best prioritized for immediate use or
            cooking.
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="flex items-center gap-2 text-rose-700">
            <XCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
            <h3 className="font-display text-sm font-semibold">Spoiled</h3>
          </div>
          <p className="mt-2.5 text-xs leading-relaxed text-slate-600">
            Dark sunken necrotic lesions, visible fungal mycelium or mold fuzz, severe skin
            wrinkling from moisture loss, or breakdown of structural integrity. Recommended for
            disposal or composting.
          </p>
        </div>
      </div>

      <div className="mt-6 flex items-start gap-3 rounded-xl border border-slate-200 bg-white p-5">
        <Info className="mt-0.5 h-4 w-4 shrink-0 text-slate-500" aria-hidden="true" />
        <div className="text-xs leading-relaxed text-slate-600">
          <p className="font-semibold text-slate-900">
            Important Boundary: Visual Estimate, Not a Food-Safety Guarantee
          </p>
          <p className="mt-1">
            Computer vision can only inspect light reflected from visible exterior surfaces. Internal
            bruising, hidden core rot, temperature abuse, chemical contamination, and invisible
            foodborne pathogens cannot be detected from photographs. Always rely on smell, touch,
            cross-section inspection, and standard food-safety practices before consuming produce.
          </p>
        </div>
      </div>
    </section>
  );
}
