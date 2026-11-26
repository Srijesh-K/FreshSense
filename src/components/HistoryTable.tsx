import {
  AlertTriangle,
  CheckCircle2,
  Download,
  Eye,
  Search,
  Sprout,
  Trash2,
  XCircle,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import type { FreshnessCategory, InspectionRecord } from '../types/freshness';
import { getCategoryPresentation } from '../utils/categoryStyles';

interface HistoryTableProps {
  records: InspectionRecord[];
  selectedId: string | null;
  onSelectRecord: (record: InspectionRecord) => void;
  onDeleteRecord: (id: string) => void;
  onClearHistory: () => void;
}

type CategoryFilter = 'All' | FreshnessCategory;

const FILTER_OPTIONS: CategoryFilter[] = ['All', 'Fresh', 'Moderately Fresh', 'Spoiled'];

function formatTimestamp(iso: string): string {
  try {
    const date = new Date(iso);
    return date.toLocaleString(undefined, {
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return iso;
  }
}

export function HistoryTable({
  records,
  selectedId,
  onSelectRecord,
  onDeleteRecord,
  onClearHistory,
}: HistoryTableProps) {
  const [filter, setFilter] = useState<CategoryFilter>('All');
  const [query, setQuery] = useState('');

  const filteredRecords = useMemo(() => {
    const q = query.trim().toLowerCase();
    return records.filter((rec) => {
      const matchesCategory = filter === 'All' || rec.category === filter;
      const matchesQuery =
        !q ||
        rec.foodName.toLowerCase().includes(q) ||
        rec.recommendation.toLowerCase().includes(q) ||
        rec.visualIndicators.some((ind) => ind.toLowerCase().includes(q));
      return matchesCategory && matchesQuery;
    });
  }, [records, filter, query]);

  const handleExportCsv = () => {
    if (records.length === 0) return;
    const headers = [
      'Timestamp',
      'Food Name',
      'Produce Type',
      'Category',
      'Confidence (%)',
      'Freshness Index',
      'Estimated Shelf Life',
      'Recommendation',
    ];
    const escapeCell = (val: string | number) =>
      `"${String(val).replace(/"/g, '""')}"`;

    const rows = filteredRecords.map((rec) =>
      [
        rec.timestamp,
        rec.foodName,
        rec.produceType,
        rec.category,
        rec.confidence.toFixed(1),
        rec.freshnessScore,
        rec.estimatedShelfLife,
        rec.recommendation,
      ]
        .map(escapeCell)
        .join(','),
    );

    const csv = [headers.join(','), ...rows].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `verdant-lens-history-${new Date().toISOString().slice(0, 10)}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <section id="history" aria-labelledby="history-heading" className="border-t border-slate-200 py-12">
      <div className="mb-6 flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <h2
            id="history-heading"
            className="font-display text-2xl font-bold tracking-tight text-slate-900"
          >
            Prediction History
          </h2>
          <p className="mt-1 text-sm text-slate-600">
            Search, filter, inspect, or export your previous produce freshness evaluations.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={handleExportCsv}
            disabled={filteredRecords.length === 0}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-40 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Download className="h-3.5 w-3.5" aria-hidden="true" />
            Export CSV
          </button>

          {records.length > 0 && (
            <button
              type="button"
              onClick={onClearHistory}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-rose-700 hover:bg-rose-50 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
              Clear History
            </button>
          )}
        </div>
      </div>

      {/* Filter & Search Toolbar */}
      <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div
          role="group"
          aria-label="Filter predictions by freshness category"
          className="inline-flex flex-wrap items-center gap-1 rounded-lg bg-slate-100 p-1"
        >
          {FILTER_OPTIONS.map((option) => {
            const active = filter === option;
            return (
              <button
                key={option}
                type="button"
                onClick={() => setFilter(option)}
                className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  active
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {option}
              </button>
            );
          })}
        </div>

        <div className="relative w-full sm:w-72">
          <Search
            className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400"
            aria-hidden="true"
          />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search produce or cues..."
            aria-label="Search prediction history"
            className="w-full rounded-lg border border-slate-200 bg-white py-2 pr-3 pl-9 text-xs text-slate-900 placeholder:text-slate-400 focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20"
          />
        </div>
      </div>

      {/* Table / Empty State */}
      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
        {records.length === 0 ? (
          <div className="px-6 py-12 text-center">
            <p className="text-sm font-medium text-slate-900">No inspection history stored</p>
            <p className="mt-1 text-xs text-slate-500">
              Every uploaded photo, camera capture, or sample run is saved locally in your browser
              for quick comparison.
            </p>
          </div>
        ) : filteredRecords.length === 0 ? (
          <div className="px-6 py-10 text-center">
            <p className="text-sm font-medium text-slate-900">No matching inspections</p>
            <p className="mt-1 text-xs text-slate-500">
              Try clearing your search query or selecting All categories.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-slate-500">
                  <th className="px-4 py-3 font-medium">Specimen</th>
                  <th className="px-4 py-3 font-medium">Category</th>
                  <th className="px-4 py-3 font-medium text-right">Confidence</th>
                  <th className="px-4 py-3 font-medium text-right">Freshness</th>
                  <th className="hidden px-4 py-3 font-medium md:table-cell">Recommendation</th>
                  <th className="hidden px-4 py-3 font-medium sm:table-cell">Inspected</th>
                  <th className="px-4 py-3 font-medium text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredRecords.map((rec) => {
                  const style = getCategoryPresentation(rec.category);
                  const isSelected = selectedId === rec.id;

                  return (
                    <tr
                      key={rec.id}
                      onClick={() => onSelectRecord(rec)}
                      className={`cursor-pointer transition-colors ${
                        isSelected ? 'bg-emerald-50/50' : 'hover:bg-slate-50'
                      }`}
                    >
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-3">
                          <div className="h-10 w-12 shrink-0 overflow-hidden rounded-md border border-slate-200 bg-slate-100">
                            {rec.thumbnailDataUrl ? (
                              <img
                                src={rec.thumbnailDataUrl}
                                alt={rec.foodName}
                                referrerPolicy="no-referrer"
                                className="h-full w-full object-cover"
                              />
                            ) : (
                              <div className="flex h-full w-full items-center justify-center text-slate-400">
                                <Sprout className="h-4 w-4" aria-hidden="true" />
                              </div>
                            )}
                          </div>
                          <div className="min-w-0">
                            <p className="truncate font-semibold text-slate-900 max-w-[160px]">
                              {rec.foodName}
                            </p>
                            <p className="capitalize text-[11px] text-slate-500">
                              {rec.produceType} · {rec.sourceType}
                            </p>
                          </div>
                        </div>
                      </td>

                      <td className="px-4 py-3 whitespace-nowrap">
                        <span className={`inline-flex items-center gap-1.5 font-medium ${style.textColor}`}>
                          {rec.category === 'Fresh' && (
                            <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" aria-hidden="true" />
                          )}
                          {rec.category === 'Moderately Fresh' && (
                            <AlertTriangle className="h-3.5 w-3.5 text-amber-600" aria-hidden="true" />
                          )}
                          {rec.category === 'Spoiled' && (
                            <XCircle className="h-3.5 w-3.5 text-rose-600" aria-hidden="true" />
                          )}
                          {rec.category}
                        </span>
                      </td>

                      <td className="px-4 py-3 text-right font-mono tabular-nums text-slate-800 whitespace-nowrap">
                        {rec.confidence.toFixed(1)}%
                      </td>

                      <td className="px-4 py-3 text-right font-mono tabular-nums text-slate-800 whitespace-nowrap">
                        {rec.freshnessScore} / 100
                      </td>

                      <td className="hidden px-4 py-3 text-slate-600 md:table-cell">
                        <p className="line-clamp-1 max-w-xs">{rec.recommendation}</p>
                      </td>

                      <td className="hidden px-4 py-3 font-mono tabular-nums text-slate-500 sm:table-cell whitespace-nowrap">
                        {formatTimestamp(rec.timestamp)}
                      </td>

                      <td
                        className="px-4 py-3 text-right whitespace-nowrap"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => onSelectRecord(rec)}
                            aria-label={`Inspect ${rec.foodName}`}
                            title="Load into viewer"
                            className="rounded-md p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900 cursor-pointer"
                          >
                            <Eye className="h-4 w-4" aria-hidden="true" />
                          </button>
                          <button
                            type="button"
                            onClick={() => onDeleteRecord(rec.id)}
                            aria-label={`Delete ${rec.foodName} record`}
                            title="Remove record"
                            className="rounded-md p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-700 cursor-pointer"
                          >
                            <Trash2 className="h-4 w-4" aria-hidden="true" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </section>
  );
}
