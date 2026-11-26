import { useCallback, useEffect, useRef, useState } from 'react';
import { AnalyticsDashboard } from './components/AnalyticsDashboard';
import { Footer } from './components/Footer';
import { HistoryTable } from './components/HistoryTable';
import { InspectionStudio } from './components/InspectionStudio';
import { MethodologySection } from './components/MethodologySection';
import { TopBar, type NavTarget } from './components/TopBar';
import { SAMPLE_PRESETS } from './data/samples';
import { analyzeProduceImage } from './services/freshnessApi';
import type { InspectionRecord } from './types/freshness';
import { processImageUrl } from './utils/imageUtils';

const STORAGE_KEY = 'verdant-lens-history-v1';
const MAX_STORED_RECORDS = 40;

function loadStoredHistory(): InspectionRecord[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function saveStoredHistory(records: InspectionRecord[]) {
  try {
    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify(records.slice(0, MAX_STORED_RECORDS)),
    );
  } catch {
    // If localStorage quota is exceeded by large images, store a trimmed list
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(records.slice(0, 10)));
    } catch {
      // Ignore storage quota errors gracefully
    }
  }
}

export default function App() {
  const [history, setHistory] = useState<InspectionRecord[]>(() => loadStoredHistory());
  const [selectedRecord, setSelectedRecord] = useState<InspectionRecord | null>(null);
  const [activeSection, setActiveSection] = useState<NavTarget>('inspect');
  const [isRunningBatch, setIsRunningBatch] = useState(false);
  const [batchProgress, setBatchProgress] = useState<string | null>(null);
  const [batchError, setBatchError] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    saveStoredHistory(history);
  }, [history]);

  const handleNavigate = useCallback((target: NavTarget) => {
    setActiveSection(target);
    const el = document.getElementById(target);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }, []);

  const handleStartUpload = useCallback(() => {
    handleNavigate('inspect');
    requestAnimationFrame(() => {
      fileInputRef.current?.click();
    });
  }, [handleNavigate]);

  const handleInspectionComplete = useCallback((record: InspectionRecord) => {
    setHistory((prev) => [record, ...prev].slice(0, MAX_STORED_RECORDS));
    setSelectedRecord(record);
  }, []);

  const handleSelectRecord = useCallback(
    (record: InspectionRecord) => {
      setSelectedRecord(record);
      handleNavigate('inspect');
    },
    [handleNavigate],
  );

  const handleDeleteRecord = useCallback((id: string) => {
    setHistory((prev) => prev.filter((item) => item.id !== id));
    setSelectedRecord((prev) => (prev?.id === id ? null : prev));
  }, []);

  const handleClearHistory = useCallback(() => {
    setHistory([]);
    setSelectedRecord(null);
  }, []);

  const handleRunSampleBatch = useCallback(async () => {
    if (isRunningBatch) return;
    setIsRunningBatch(true);
    setBatchError(null);

    try {
      for (let i = 0; i < SAMPLE_PRESETS.length; i++) {
        const sample = SAMPLE_PRESETS[i];
        setBatchProgress(`Analyzing ${i + 1}/${SAMPLE_PRESETS.length}...`);
        const payload = await processImageUrl(sample.imageUrl);
        const { result, latencyMs } = await analyzeProduceImage(
          payload.base64,
          payload.mimeType,
        );

        const record: InspectionRecord = {
          ...result,
          id: `${Date.now()}-${i}-${Math.random().toString(36).slice(2, 6)}`,
          timestamp: new Date().toISOString(),
          imageDataUrl: payload.previewDataUrl,
          thumbnailDataUrl: payload.thumbnailDataUrl,
          sourceType: 'sample',
          dimensions: {
            width: payload.width,
            height: payload.height,
          },
          latencyMs,
        };

        setHistory((prev) => [record, ...prev].slice(0, MAX_STORED_RECORDS));
        setSelectedRecord(record);
      }
    } catch (err: unknown) {
      setBatchError(
        err instanceof Error ? err.message : 'Unable to complete batch sample analysis.',
      );
    } finally {
      setIsRunningBatch(false);
      setBatchProgress(null);
    }
  }, [isRunningBatch]);

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <TopBar
        activeSection={activeSection}
        onNavigate={handleNavigate}
        onStartUpload={handleStartUpload}
      />

      <main className="mx-auto max-w-[1280px] px-4 sm:px-6 lg:px-8">
        <InspectionStudio
          selectedRecord={selectedRecord}
          onInspectionComplete={handleInspectionComplete}
          fileInputRef={fileInputRef}
        />

        {batchError && (
          <div
            role="alert"
            className="mb-4 rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-900"
          >
            {batchError}
          </div>
        )}

        <AnalyticsDashboard
          records={history}
          isRunningBatch={isRunningBatch}
          batchProgress={batchProgress}
          onRunSampleBatch={() => void handleRunSampleBatch()}
        />

        <HistoryTable
          records={history}
          selectedId={selectedRecord?.id ?? null}
          onSelectRecord={handleSelectRecord}
          onDeleteRecord={handleDeleteRecord}
          onClearHistory={handleClearHistory}
        />

        <MethodologySection />
      </main>

      <Footer onNavigate={handleNavigate} />
    </div>
  );
}
