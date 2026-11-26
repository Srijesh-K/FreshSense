import {
  AlertTriangle,
  BarChart3,
  CheckCircle2,
  Play,
  XCircle,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import type { FreshnessCategory, InspectionRecord } from '../types/freshness';

interface AnalyticsDashboardProps {
  records: InspectionRecord[];
  isRunningBatch: boolean;
  batchProgress: string | null;
  onRunSampleBatch: () => void;
}

const CATEGORY_ORDER: FreshnessCategory[] = ['Fresh', 'Moderately Fresh', 'Spoiled'];

export function AnalyticsDashboard({
  records,
  isRunningBatch,
  batchProgress,
  onRunSampleBatch,
}: AnalyticsDashboardProps) {
  const [hoveredCategory, setHoveredCategory] = useState<FreshnessCategory | null>(null);
  const [hoveredIndex, setHoveredIndex] = useState<number | null>(null);

  const stats = useMemo(() => {
    const total = records.length;
    const freshCount = records.filter((r) => r.category === 'Fresh').length;
    const moderateCount = records.filter((r) => r.category === 'Moderately Fresh').length;
    const spoiledCount = records.filter((r) => r.category === 'Spoiled').length;

    const avgConfidence =
      total > 0 ? records.reduce((sum, r) => sum + r.confidence, 0) / total : 0;
    const avgFreshness =
      total > 0 ? records.reduce((sum, r) => sum + r.freshnessScore, 0) / total : 0;

    return {
      total,
      freshCount,
      moderateCount,
      spoiledCount,
      freshRate: total > 0 ? (freshCount / total) * 100 : 0,
      avgConfidence,
      avgFreshness,
    };
  }, [records]);

  const timelineRecords = useMemo(() => {
    return [...records].slice(0, 14).reverse();
  }, [records]);

  // Donut math
  const radius = 56;
  const circumference = 2 * Math.PI * radius;
  const donutSegments = useMemo(() => {
    if (stats.total === 0) return [];
    const items: {
      category: FreshnessCategory;
      count: number;
      pct: number;
      color: string;
      dashArray: string;
      dashOffset: number;
    }[] = [];

    const defs: { category: FreshnessCategory; count: number; color: string }[] = [
      { category: 'Fresh', count: stats.freshCount, color: '#16A34A' },
      { category: 'Moderately Fresh', count: stats.moderateCount, color: '#D97706' },
      { category: 'Spoiled', count: stats.spoiledCount, color: '#DC2626' },
    ];

    let cumulativeLength = 0;
    for (const def of defs) {
      if (def.count === 0) continue;
      const fraction = def.count / stats.total;
      const segmentLength = fraction * circumference;
      items.push({
        category: def.category,
        count: def.count,
        pct: fraction * 100,
        color: def.color,
        dashArray: `${segmentLength} ${circumference - segmentLength}`,
        dashOffset: -cumulativeLength,
      });
      cumulativeLength += segmentLength;
    }
    return items;
  }, [stats, circumference]);

  // Line chart geometry
  const chartWidth = 560;
  const chartHeight = 200;
  const padX = 36;
  const padY = 20;
  const innerWidth = chartWidth - padX * 2;
  const innerHeight = chartHeight - padY * 2;

  const getPointCoords = (index: number, value: number, total: number) => {
    const x =
      total <= 1
        ? padX + innerWidth / 2
        : padX + (index / (total - 1)) * innerWidth;
    const clamped = Math.max(0, Math.min(100, value));
    const y = padY + innerHeight - (clamped / 100) * innerHeight;
    return { x, y };
  };

  const freshnessPath = useMemo(() => {
    if (timelineRecords.length === 0) return '';
    return timelineRecords
      .map((rec, idx) => {
        const { x, y } = getPointCoords(idx, rec.freshnessScore, timelineRecords.length);
        return `${idx === 0 ? 'M' : 'L'} ${x.toFixed(1)} ${y.toFixed(1)}`;
      })
      .join(' ');
  }, [timelineRecords]);

  const confidencePath = useMemo(() => {
    if (timelineRecords.length === 0) return '';
    return timelineRecords
      .map((rec, idx) => {
        const { x, y } = getPointCoords(idx, rec.confidence, timelineRecords.length);
        return `${idx === 0 ? 'M' : 'L'} ${x.toFixed(1)} ${y.toFixed(1)}`;
      })
      .join(' ');
  }, [timelineRecords]);

  const activePoint =
    hoveredIndex !== null && timelineRecords[hoveredIndex]
      ? timelineRecords[hoveredIndex]
      : timelineRecords[timelineRecords.length - 1] || null;
  const activePointIndex =
    hoveredIndex !== null && timelineRecords[hoveredIndex]
      ? hoveredIndex
      : timelineRecords.length - 1;

  return (
    <section id="analytics" aria-labelledby="analytics-heading" className="border-t border-slate-200 py-12">
      <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h2
            id="analytics-heading"
            className="font-display text-2xl font-bold tracking-tight text-slate-900"
          >
            Quality Analytics Dashboard
          </h2>
          <p className="mt-1 text-sm text-slate-600">
            Aggregated freshness distribution, model confidence, and visual inspection trends across
            your recorded batches.
          </p>
        </div>

        <button
          type="button"
          onClick={onRunSampleBatch}
          disabled={isRunningBatch}
          className="inline-flex items-center justify-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-800 transition-colors hover:bg-slate-50 disabled:opacity-50 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600"
        >
          <Play className="h-3.5 w-3.5 text-emerald-700" aria-hidden="true" />
          {isRunningBatch ? batchProgress || 'Running Samples...' : 'Analyze All 4 Samples'}
        </button>
      </div>

      {/* 4-Column KPI Summary Strip */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <p className="text-xs font-medium text-slate-500">Total Inspections</p>
          <p className="mt-2 font-mono text-2xl font-semibold tabular-nums text-slate-900">
            {stats.total}
          </p>
          <p className="mt-1 text-xs text-slate-500">Recorded produce scans</p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <p className="text-xs font-medium text-slate-500">Fresh Batch Rate</p>
          <p className="mt-2 font-mono text-2xl font-semibold tabular-nums text-emerald-700">
            {stats.freshRate.toFixed(1)}
            <span className="ml-0.5 text-xs font-normal text-slate-500">%</span>
          </p>
          <p className="mt-1 text-xs text-slate-500">
            {stats.freshCount} of {stats.total} classified Fresh
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <p className="text-xs font-medium text-slate-500">Mean Confidence</p>
          <p className="mt-2 font-mono text-2xl font-semibold tabular-nums text-slate-900">
            {stats.avgConfidence.toFixed(1)}
            <span className="ml-0.5 text-xs font-normal text-slate-500">%</span>
          </p>
          <p className="mt-1 text-xs text-slate-500">Visual model certainty</p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <p className="text-xs font-medium text-slate-500">Spoilage Flagged</p>
          <p className="mt-2 font-mono text-2xl font-semibold tabular-nums text-rose-700">
            {stats.spoiledCount}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            {stats.moderateCount} moderately fresh
          </p>
        </div>
      </div>

      {records.length === 0 ? (
        <div className="mt-6 flex flex-col items-center justify-center rounded-xl border border-slate-200 bg-white px-6 py-12 text-center">
          <div className="mb-3 flex h-11 w-11 items-center justify-center rounded-lg border border-slate-200 bg-slate-50 text-slate-500">
            <BarChart3 className="h-5 w-5" aria-hidden="true" />
          </div>
          <h3 className="font-display text-base font-semibold text-slate-900">
            No Inspection Data Yet
          </h3>
          <p className="mt-1.5 max-w-md text-xs leading-relaxed text-slate-500">
            Charts and batch metrics update automatically as you inspect produce photos. Run a
            single specimen above or analyze all 4 sample presets to populate real AI metrics.
          </p>
          <button
            type="button"
            onClick={onRunSampleBatch}
            disabled={isRunningBatch}
            className="mt-5 inline-flex items-center gap-2 rounded-lg bg-emerald-700 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-800 disabled:opacity-50 cursor-pointer"
          >
            <Play className="h-3.5 w-3.5" aria-hidden="true" />
            {isRunningBatch ? batchProgress || 'Analyzing Samples...' : 'Run All 4 Samples'}
          </button>
        </div>
      ) : (
        <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Chart 1: Category Breakdown Donut */}
          <div className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-5 sm:p-6 lg:col-span-5">
            <div>
              <h3 className="font-display text-base font-semibold text-slate-900">
                Freshness Category Split
              </h3>
              <p className="mt-0.5 text-xs text-slate-500">
                Hover a tier to isolate distribution counts
              </p>
            </div>

            <div className="my-6 flex flex-col items-center gap-6 sm:flex-row">
              <div className="relative flex h-40 w-40 shrink-0 items-center justify-center">
                <svg viewBox="0 0 144 144" className="h-full w-full -rotate-90" aria-label="Category split donut chart">
                  <circle
                    cx="72"
                    cy="72"
                    r={radius}
                    fill="none"
                    stroke="#F1F5F9"
                    strokeWidth="16"
                  />
                  {donutSegments.map((seg) => {
                    const dimmed =
                      hoveredCategory !== null && hoveredCategory !== seg.category;
                    return (
                      <circle
                        key={seg.category}
                        cx="72"
                        cy="72"
                        r={radius}
                        fill="none"
                        stroke={seg.color}
                        strokeWidth={hoveredCategory === seg.category ? 19 : 16}
                        strokeDasharray={seg.dashArray}
                        strokeDashoffset={seg.dashOffset}
                        className="transition-all duration-200 cursor-pointer"
                        opacity={dimmed ? 0.3 : 1}
                        onMouseEnter={() => setHoveredCategory(seg.category)}
                        onMouseLeave={() => setHoveredCategory(null)}
                      />
                    );
                  })}
                </svg>
                <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
                  <span className="font-mono text-2xl font-bold tabular-nums text-slate-900">
                    {hoveredCategory
                      ? records.filter((r) => r.category === hoveredCategory).length
                      : stats.total}
                  </span>
                  <span className="text-[11px] font-medium text-slate-500">
                    {hoveredCategory || 'Total Scans'}
                  </span>
                </div>
              </div>

              <div className="w-full space-y-3">
                {CATEGORY_ORDER.map((category) => {
                  const count =
                    category === 'Fresh'
                      ? stats.freshCount
                      : category === 'Moderately Fresh'
                        ? stats.moderateCount
                        : stats.spoiledCount;
                  const pct = stats.total > 0 ? (count / stats.total) * 100 : 0;
                  const isHighlighted = hoveredCategory === category;

                  return (
                    <div
                      key={category}
                      onMouseEnter={() => setHoveredCategory(category)}
                      onMouseLeave={() => setHoveredCategory(null)}
                      className={`rounded-lg border p-2.5 transition-colors cursor-default ${
                        isHighlighted
                          ? 'border-slate-300 bg-slate-50'
                          : 'border-slate-100 bg-white'
                      }`}
                    >
                      <div className="flex items-center justify-between text-xs">
                        <span className="inline-flex items-center gap-1.5 font-medium text-slate-800">
                          {category === 'Fresh' && (
                            <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" aria-hidden="true" />
                          )}
                          {category === 'Moderately Fresh' && (
                            <AlertTriangle className="h-3.5 w-3.5 text-amber-600" aria-hidden="true" />
                          )}
                          {category === 'Spoiled' && (
                            <XCircle className="h-3.5 w-3.5 text-rose-600" aria-hidden="true" />
                          )}
                          {category}
                        </span>
                        <span className="font-mono tabular-nums text-slate-700">
                          {count} ({pct.toFixed(0)}%)
                        </span>
                      </div>
                      <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
                        <div
                          style={{ width: `${pct}%` }}
                          className={`h-full transition-all duration-300 ${
                            category === 'Fresh'
                              ? 'bg-emerald-600'
                              : category === 'Moderately Fresh'
                                ? 'bg-amber-500'
                                : 'bg-rose-600'
                          }`}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="border-t border-slate-100 pt-3 text-xs text-slate-500">
              Mean Visual Freshness Index:{' '}
              <span className="font-mono font-semibold tabular-nums text-slate-800">
                {stats.avgFreshness.toFixed(1)} / 100
              </span>
            </div>
          </div>

          {/* Chart 2: Freshness & Confidence Trajectory */}
          <div className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-5 sm:p-6 lg:col-span-7">
            <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h3 className="font-display text-base font-semibold text-slate-900">
                  Freshness & Confidence Trajectory
                </h3>
                <p className="mt-0.5 text-xs text-slate-500">
                  Recent {timelineRecords.length} inspection{timelineRecords.length === 1 ? '' : 's'}
                </p>
              </div>

              <div className="flex items-center gap-4 text-xs text-slate-600">
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-0.5 w-4 bg-emerald-600" aria-hidden="true" />
                  Freshness Index
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span
                    className="h-0.5 w-4 border-t-2 border-dashed border-slate-500"
                    aria-hidden="true"
                  />
                  Confidence %
                </span>
              </div>
            </div>

            <div className="my-4 w-full overflow-x-auto">
              <svg
                viewBox={`0 0 ${chartWidth} ${chartHeight}`}
                className="h-52 w-full min-w-[380px]"
                aria-label="Freshness score and confidence line chart"
              >
                {[0, 25, 50, 75, 100].map((tick) => {
                  const y = padY + innerHeight - (tick / 100) * innerHeight;
                  return (
                    <g key={tick}>
                      <line
                        x1={padX}
                        y1={y}
                        x2={chartWidth - padX}
                        y2={y}
                        stroke="#E2E8F0"
                        strokeWidth="1"
                      />
                      <text
                        x={padX - 8}
                        y={y + 3}
                        textAnchor="end"
                        className="fill-slate-400 font-mono text-[10px]"
                      >
                        {tick}
                      </text>
                    </g>
                  );
                })}

                {timelineRecords.length > 1 && (
                  <>
                    <path
                      d={confidencePath}
                      fill="none"
                      stroke="#64748B"
                      strokeWidth="1.75"
                      strokeDasharray="4 3"
                    />
                    <path
                      d={freshnessPath}
                      fill="none"
                      stroke="#16A34A"
                      strokeWidth="2.25"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </>
                )}

                {timelineRecords.map((rec, idx) => {
                  const fCoord = getPointCoords(idx, rec.freshnessScore, timelineRecords.length);
                  const cCoord = getPointCoords(idx, rec.confidence, timelineRecords.length);
                  const isActive = idx === activePointIndex;

                  return (
                    <g
                      key={rec.id}
                      onMouseEnter={() => setHoveredIndex(idx)}
                      onMouseLeave={() => setHoveredIndex(null)}
                      className="cursor-pointer"
                    >
                      {isActive && (
                        <line
                          x1={fCoord.x}
                          y1={padY}
                          x2={fCoord.x}
                          y2={chartHeight - padY}
                          stroke="#CBD5E1"
                          strokeWidth="1"
                        />
                      )}
                      <circle
                        cx={cCoord.x}
                        cy={cCoord.y}
                        r={isActive ? 4.5 : 3}
                        fill="#FFFFFF"
                        stroke="#64748B"
                        strokeWidth="1.75"
                      />
                      <circle
                        cx={fCoord.x}
                        cy={fCoord.y}
                        r={isActive ? 5.5 : 3.5}
                        fill="#16A34A"
                        stroke="#FFFFFF"
                        strokeWidth="1.5"
                      />
                      {/* Invisible wider hit target */}
                      <rect
                        x={fCoord.x - 14}
                        y={padY}
                        width={28}
                        height={innerHeight}
                        fill="transparent"
                      />
                    </g>
                  );
                })}
              </svg>
            </div>

            {activePoint && (
              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3 text-xs">
                <div className="flex items-center gap-2 text-slate-700">
                  <span className="font-semibold text-slate-900">{activePoint.foodName}</span>
                  <span aria-hidden="true">·</span>
                  <span>{activePoint.category}</span>
                </div>
                <div className="flex items-center gap-4 font-mono tabular-nums text-slate-600">
                  <span>
                    Freshness:{' '}
                    <strong className="text-emerald-700">{activePoint.freshnessScore}/100</strong>
                  </span>
                  <span>
                    Confidence:{' '}
                    <strong className="text-slate-900">{activePoint.confidence.toFixed(1)}%</strong>
                  </span>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </section>
  );
}
