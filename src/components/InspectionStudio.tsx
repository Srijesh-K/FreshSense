import {
  AlertTriangle,
  Camera,
  CheckCircle2,
  Clock,
  ImagePlus,
  Info,
  RefreshCw,
  RotateCcw,
  ShieldAlert,
  Sprout,
  Thermometer,
  Upload,
  VideoOff,
  XCircle,
} from 'lucide-react';
import { motion } from 'motion/react';
import { useCallback, useEffect, useRef, useState, type ChangeEvent, type DragEvent } from 'react';
import { SAMPLE_PRESETS } from '../data/samples';
import { analyzeProduceImage } from '../services/freshnessApi';
import type { FreshnessCategory, InspectionRecord } from '../types/freshness';
import { getCategoryPresentation } from '../utils/categoryStyles';
import {
  processImageFile,
  processImageUrl,
  processVideoFrame,
  type ProcessedImagePayload,
} from '../utils/imageUtils';

interface InspectionStudioProps {
  selectedRecord: InspectionRecord | null;
  onInspectionComplete: (record: InspectionRecord) => void;
  fileInputRef: React.RefObject<HTMLInputElement | null>;
}

type InputMode = 'upload' | 'camera';

function CategoryIcon({ category, className }: { category: FreshnessCategory; className?: string }) {
  if (category === 'Fresh') {
    return <CheckCircle2 className={className} aria-hidden="true" />;
  }
  if (category === 'Moderately Fresh') {
    return <AlertTriangle className={className} aria-hidden="true" />;
  }
  return <XCircle className={className} aria-hidden="true" />;
}

export function InspectionStudio({
  selectedRecord,
  onInspectionComplete,
  fileInputRef,
}: InspectionStudioProps) {
  const [inputMode, setInputMode] = useState<InputMode>('upload');
  const [stagedImage, setStagedImage] = useState<ProcessedImagePayload | null>(null);
  const [stagedSource, setStagedSource] = useState<'upload' | 'camera' | 'sample'>('upload');
  const [stagedLabel, setStagedLabel] = useState<string>('');
  const [activeResult, setActiveResult] = useState<InspectionRecord | null>(null);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [isDragOver, setIsDragOver] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [failedSampleImages, setFailedSampleImages] = useState<Record<string, boolean>>({});

  // Camera state
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const [cameraActive, setCameraActive] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);

  const stopCamera = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setCameraActive(false);
  }, []);

  useEffect(() => {
    return () => {
      stopCamera();
    };
  }, [stopCamera]);

  // Sync when a record is selected from History table
  useEffect(() => {
    if (selectedRecord) {
      stopCamera();
      setInputMode('upload');
      setActiveResult(selectedRecord);
      setStagedImage({
        base64: selectedRecord.imageDataUrl.split(',')[1] || '',
        mimeType: 'image/jpeg',
        previewDataUrl: selectedRecord.imageDataUrl,
        thumbnailDataUrl: selectedRecord.thumbnailDataUrl,
        width: selectedRecord.dimensions?.width || 0,
        height: selectedRecord.dimensions?.height || 0,
      });
      setStagedSource(selectedRecord.sourceType);
      setStagedLabel(selectedRecord.foodName);
      setErrorMessage(null);
    }
  }, [selectedRecord, stopCamera]);

  const startCamera = async () => {
    setCameraError(null);
    setErrorMessage(null);
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      setCameraError('Camera access is not supported in this browser.');
      return;
    }

    try {
      stopCamera();
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'environment', width: { ideal: 1280 }, height: { ideal: 960 } },
        audio: false,
      });
      streamRef.current = stream;
      setCameraActive(true);
      requestAnimationFrame(() => {
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          videoRef.current.play().catch(() => {});
        }
      });
    } catch {
      setCameraError(
        'Camera permission was denied or no camera was detected. You can upload an image file or select a sample produce photo instead.',
      );
      setCameraActive(false);
    }
  };

  const runAnalysis = useCallback(
    async (
      payload: ProcessedImagePayload,
      sourceType: 'upload' | 'camera' | 'sample',
      label: string,
    ) => {
      setIsAnalyzing(true);
      setErrorMessage(null);
      setStagedImage(payload);
      setStagedSource(sourceType);
      setStagedLabel(label);

      try {
        const { result, latencyMs } = await analyzeProduceImage(
          payload.base64,
          payload.mimeType,
        );

        const record: InspectionRecord = {
          ...result,
          id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
          timestamp: new Date().toISOString(),
          imageDataUrl: payload.previewDataUrl,
          thumbnailDataUrl: payload.thumbnailDataUrl,
          sourceType,
          dimensions: {
            width: payload.width,
            height: payload.height,
          },
          latencyMs,
        };

        setActiveResult(record);
        onInspectionComplete(record);
      } catch (err: unknown) {
        const message =
          err instanceof Error ? err.message : 'Unable to analyze this image right now.';
        setErrorMessage(message);
      } finally {
        setIsAnalyzing(false);
      }
    },
    [onInspectionComplete],
  );

  const handleFile = async (file: File) => {
    if (!file.type.startsWith('image/')) {
      setErrorMessage('Please choose an image file (JPG, PNG, or WebP).');
      return;
    }
    try {
      setErrorMessage(null);
      const processed = await processImageFile(file);
      await runAnalysis(processed, 'upload', file.name);
    } catch (err: unknown) {
      setErrorMessage(err instanceof Error ? err.message : 'Could not read image file.');
    }
  };

  const handleFileInputChange = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file) {
      void handleFile(file);
    }
    event.target.value = '';
  };

  const handleDrop = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    setIsDragOver(false);
    const file = event.dataTransfer.files?.[0];
    if (file) {
      void handleFile(file);
    }
  };

  const handleCaptureFrame = async () => {
    if (!videoRef.current) return;
    try {
      const captured = processVideoFrame(videoRef.current);
      stopCamera();
      setInputMode('upload');
      await runAnalysis(captured, 'camera', 'Camera snapshot');
    } catch (err: unknown) {
      setErrorMessage(
        err instanceof Error ? err.message : 'Failed to capture camera frame.',
      );
    }
  };

  const handleSampleClick = async (imageUrl: string, label: string) => {
    stopCamera();
    setInputMode('upload');
    setErrorMessage(null);
    try {
      const payload = await processImageUrl(imageUrl);
      await runAnalysis(payload, 'sample', label);
    } catch (err: unknown) {
      setErrorMessage(err instanceof Error ? err.message : 'Could not load sample image.');
    }
  };

  const handleModeSwitch = (mode: InputMode) => {
    setInputMode(mode);
    setErrorMessage(null);
    if (mode === 'camera') {
      void startCamera();
    } else {
      stopCamera();
    }
  };

  const handleReset = () => {
    stopCamera();
    setStagedImage(null);
    setActiveResult(null);
    setErrorMessage(null);
    setStagedLabel('');
  };

  const categoryStyle = activeResult ? getCategoryPresentation(activeResult.category) : null;

  return (
    <section id="inspect" aria-labelledby="inspect-heading" className="pt-8 pb-12">
      <div className="mb-8 flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
        <div>
          <p className="text-xs font-medium tracking-wide text-emerald-700 uppercase">
            Visual Quality Inspection
          </p>
          <h1
            id="inspect-heading"
            className="mt-1 font-display text-3xl font-bold tracking-tight text-slate-900 sm:text-4xl [text-wrap:balance]"
          >
            Produce Freshness Detection Studio
          </h1>
          <p className="mt-2 max-w-2xl text-sm leading-relaxed text-slate-600 sm:text-base">
            Upload a fruit or vegetable photograph, capture a live camera frame, or test a sample
            specimen to classify ripeness and surface spoilage in real time.
          </p>
        </div>

        <div className="flex items-center gap-2 text-xs text-slate-500 whitespace-nowrap shrink-0">
          <span>3-Class Classifier</span>
          <span aria-hidden="true">·</span>
          <span>Fresh / Moderately Fresh / Spoiled</span>
        </div>
      </div>

      <div className="grid grid-cols-1 items-stretch gap-6 lg:grid-cols-12">
        {/* Left Column: Capture & Preview Stage */}
        <div className="flex flex-col rounded-xl border border-slate-200 bg-white p-5 sm:p-6 lg:col-span-6">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <div
              role="tablist"
              aria-label="Image input method"
              className="inline-flex items-center gap-1 rounded-lg bg-slate-100 p-1"
            >
              <button
                type="button"
                role="tab"
                aria-selected={inputMode === 'upload'}
                onClick={() => handleModeSwitch('upload')}
                className={`inline-flex items-center gap-2 rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 ${
                  inputMode === 'upload'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                Upload Photo
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={inputMode === 'camera'}
                onClick={() => handleModeSwitch('camera')}
                className={`inline-flex items-center gap-2 rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 ${
                  inputMode === 'camera'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <Camera className="h-3.5 w-3.5" aria-hidden="true" />
                Live Camera
              </button>
            </div>

            {stagedImage && (
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  disabled={isAnalyzing}
                  className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <ImagePlus className="h-3.5 w-3.5" aria-hidden="true" />
                  Replace
                </button>
                <button
                  type="button"
                  onClick={handleReset}
                  disabled={isAnalyzing}
                  className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                  Clear
                </button>
              </div>
            )}
          </div>

          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            onChange={handleFileInputChange}
            className="sr-only"
            aria-label="Upload produce image"
          />

          {/* Viewport Stage */}
          <div className="relative flex-1 min-h-[320px] overflow-hidden rounded-lg border border-slate-200 bg-slate-50">
            {inputMode === 'camera' ? (
              <div className="flex h-full min-h-[320px] flex-col items-center justify-center bg-slate-900 text-white">
                {cameraError ? (
                  <div className="max-w-sm px-6 text-center">
                    <VideoOff className="mx-auto mb-3 h-8 w-8 text-slate-400" aria-hidden="true" />
                    <p className="text-sm font-medium text-slate-100">Camera Unavailable</p>
                    <p className="mt-1.5 text-xs leading-relaxed text-slate-300">{cameraError}</p>
                    <button
                      type="button"
                      onClick={() => handleModeSwitch('upload')}
                      className="mt-4 rounded-lg bg-white px-4 py-2 text-xs font-semibold text-slate-900 hover:bg-slate-100 cursor-pointer"
                    >
                      Switch to Upload
                    </button>
                  </div>
                ) : (
                  <>
                    <video
                      ref={videoRef}
                      playsInline
                      muted
                      autoPlay
                      className="h-full max-h-[400px] w-full object-cover"
                    />
                    <div className="absolute inset-x-0 bottom-4 flex items-center justify-center gap-3 px-4">
                      <button
                        type="button"
                        onClick={handleCaptureFrame}
                        disabled={!cameraActive || isAnalyzing}
                        className="inline-flex items-center gap-2 rounded-lg bg-emerald-600 px-5 py-2.5 text-xs font-semibold text-white shadow-sm hover:bg-emerald-700 disabled:opacity-50 whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        <Camera className="h-4 w-4" aria-hidden="true" />
                        Capture & Analyze
                      </button>
                    </div>
                  </>
                )}
              </div>
            ) : stagedImage ? (
              <div className="relative flex h-full min-h-[320px] flex-col justify-between bg-slate-100">
                <img
                  src={stagedImage.previewDataUrl}
                  alt={stagedLabel || 'Uploaded produce preview'}
                  referrerPolicy="no-referrer"
                  className="h-full max-h-[380px] w-full object-cover"
                />

                {isAnalyzing && (
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-0 bg-slate-950/25"
                  >
                    <motion.div
                      initial={{ y: '-10%' }}
                      animate={{ y: '105%' }}
                      transition={{
                        duration: 1.4,
                        repeat: Infinity,
                        ease: 'easeInOut',
                      }}
                      className="h-1 w-full bg-emerald-400 shadow-[0_0_16px_rgba(52,211,153,0.9)]"
                    />
                  </div>
                )}

                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 bg-white px-3.5 py-2.5 text-xs text-slate-600">
                  <span className="truncate font-medium text-slate-800 max-w-[220px]">
                    {stagedLabel || 'Produce specimen'}
                  </span>
                  <div className="flex items-center gap-2 font-mono tabular-nums text-slate-500">
                    {stagedImage.width > 0 && (
                      <>
                        <span>
                          {stagedImage.width} × {stagedImage.height}
                        </span>
                        <span aria-hidden="true">·</span>
                      </>
                    )}
                    <span className="capitalize">{stagedSource}</span>
                    {!isAnalyzing && (
                      <>
                        <span aria-hidden="true">·</span>
                        <button
                          type="button"
                          onClick={() =>
                            void runAnalysis(
                              stagedImage,
                              stagedSource,
                              stagedLabel || 'Produce specimen',
                            )
                          }
                          className="inline-flex items-center gap-1 font-sans font-medium text-emerald-700 hover:text-emerald-800 cursor-pointer"
                        >
                          <RefreshCw className="h-3 w-3" aria-hidden="true" />
                          Re-run
                        </button>
                      </>
                    )}
                  </div>
                </div>
              </div>
            ) : (
              <div
                onDragOver={(e) => {
                  e.preventDefault();
                  setIsDragOver(true);
                }}
                onDragLeave={() => setIsDragOver(false)}
                onDrop={handleDrop}
                onClick={() => fileInputRef.current?.click()}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    fileInputRef.current?.click();
                  }
                }}
                className={`flex h-full min-h-[320px] cursor-pointer flex-col items-center justify-center px-6 py-10 text-center transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 ${
                  isDragOver ? 'bg-emerald-50/70' : 'hover:bg-slate-100/70'
                }`}
              >
                <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-lg border border-slate-200 bg-white text-emerald-700">
                  <Upload className="h-5 w-5" aria-hidden="true" />
                </div>
                <p className="font-display text-base font-semibold text-slate-900">
                  Drop a fruit or vegetable photo here
                </p>
                <p className="mt-1.5 max-w-xs text-xs leading-relaxed text-slate-500">
                  Supports JPG, PNG, and WebP. Images are scaled automatically before visual
                  freshness analysis.
                </p>
                <span className="mt-4 inline-flex items-center justify-center rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50">
                  Browse Files
                </span>
              </div>
            )}
          </div>

          {/* Sample Presets Strip */}
          <div className="mt-5 border-t border-slate-100 pt-4">
            <div className="mb-2.5 flex items-center justify-between text-xs">
              <span className="font-medium text-slate-700">Quick Specimen Presets</span>
              <span className="text-slate-500">Click to run live AI prediction</span>
            </div>
            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
              {SAMPLE_PRESETS.map((sample) => {
                const imgFailed = failedSampleImages[sample.id];
                return (
                  <button
                    key={sample.id}
                    type="button"
                    disabled={isAnalyzing}
                    onClick={() => void handleSampleClick(sample.imageUrl, sample.label)}
                    className="group flex flex-col overflow-hidden rounded-lg border border-slate-200 bg-white text-left transition-colors hover:border-emerald-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 disabled:opacity-50 cursor-pointer"
                  >
                    <div className="aspect-[4/3] w-full overflow-hidden bg-slate-100">
                      {imgFailed ? (
                        <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-slate-100 to-slate-200 text-slate-500">
                          <Sprout className="h-5 w-5" aria-hidden="true" />
                        </div>
                      ) : (
                        <img
                          src={sample.imageUrl}
                          alt={sample.label}
                          referrerPolicy="no-referrer"
                          onError={() =>
                            setFailedSampleImages((prev) => ({ ...prev, [sample.id]: true }))
                          }
                          className="h-full w-full object-cover transition-transform duration-200 group-hover:scale-105"
                        />
                      )}
                    </div>
                    <div className="px-2.5 py-2">
                      <p className="truncate text-xs font-semibold text-slate-900">{sample.label}</p>
                      <p className="truncate text-[11px] text-slate-500">{sample.subtitle}</p>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Right Column: Real-Time Prediction Readout */}
        <div className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-5 sm:p-6 lg:col-span-6">
          <div>
            <div className="mb-4 flex items-center justify-between gap-4 border-b border-slate-100 pb-3.5">
              <div>
                <h2 className="font-display text-base font-semibold text-slate-900">
                  Prediction Output
                </h2>
                <p className="text-xs text-slate-500">
                  Real-time classification, confidence telemetry, and handling guidance
                </p>
              </div>

              {activeResult && !isAnalyzing && (
                <span className="font-mono tabular-nums text-xs text-slate-500 whitespace-nowrap shrink-0">
                  {activeResult.latencyMs} ms
                </span>
              )}
            </div>

            {errorMessage && (
              <div
                role="alert"
                className="mb-4 flex items-start gap-3 rounded-lg border border-rose-200 bg-rose-50/70 p-4 text-sm text-rose-900"
              >
                <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" aria-hidden="true" />
                <div>
                  <p className="font-medium">Analysis Error</p>
                  <p className="mt-0.5 text-xs leading-relaxed text-rose-800">{errorMessage}</p>
                </div>
              </div>
            )}

            {isAnalyzing ? (
              <div className="space-y-5 py-2" aria-live="polite" aria-busy="true">
                <div className="flex items-center justify-between">
                  <div className="space-y-2">
                    <div className="h-3 w-24 animate-pulse rounded bg-slate-200" />
                    <div className="h-7 w-48 animate-pulse rounded bg-slate-200" />
                  </div>
                  <div className="h-12 w-28 animate-pulse rounded-lg bg-slate-200" />
                </div>
                <div className="grid grid-cols-3 gap-3 border-y border-slate-100 py-4">
                  <div className="h-12 animate-pulse rounded bg-slate-100" />
                  <div className="h-12 animate-pulse rounded bg-slate-100" />
                  <div className="h-12 animate-pulse rounded bg-slate-100" />
                </div>
                <div className="space-y-2.5">
                  <div className="h-3 w-40 animate-pulse rounded bg-slate-200" />
                  <div className="h-3 w-full animate-pulse rounded bg-slate-100" />
                  <div className="h-3 w-5/6 animate-pulse rounded bg-slate-100" />
                  <div className="h-3 w-4/6 animate-pulse rounded bg-slate-100" />
                </div>
                <p className="text-xs text-slate-500">
                  Evaluating surface coloration, skin turgor, and blemish distribution...
                </p>
              </div>
            ) : activeResult && categoryStyle ? (
              <motion.div
                key={activeResult.id}
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
                className="space-y-5"
              >
                {!activeResult.isProduce && (
                  <div className="flex items-start gap-2.5 rounded-lg border border-amber-200 bg-amber-50/70 p-3.5 text-xs text-amber-900">
                    <AlertTriangle
                      className="mt-0.5 h-4 w-4 shrink-0 text-amber-600"
                      aria-hidden="true"
                    />
                    <p>
                      This image may not depict a fruit or vegetable ({activeResult.foodName}). For
                      accurate freshness grading, upload a clear produce photograph.
                    </p>
                  </div>
                )}

                {/* Primary Classification Header */}
                <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                  <div>
                    <div className="flex items-center gap-2 text-xs text-slate-500">
                      <span className="capitalize">{activeResult.produceType}</span>
                      <span aria-hidden="true">·</span>
                      <span>Detected Produce</span>
                    </div>
                    <h3 className="mt-1 font-display text-2xl font-bold tracking-tight text-slate-900">
                      {activeResult.foodName}
                    </h3>
                  </div>

                  <div
                    className={`inline-flex items-center gap-2 rounded-lg border px-3.5 py-2 shrink-0 ${categoryStyle.surfaceClass} ${categoryStyle.borderClass}`}
                  >
                    <CategoryIcon
                      category={activeResult.category}
                      className={`h-4 w-4 ${categoryStyle.accentColor}`}
                    />
                    <span className={`text-sm font-semibold whitespace-nowrap ${categoryStyle.textColor}`}>
                      {activeResult.category}
                    </span>
                  </div>
                </div>

                {/* Calibrated Telemetry Strip */}
                <div className="grid grid-cols-3 gap-4 border-y border-slate-100 py-4">
                  <div>
                    <p className="text-xs text-slate-500">Confidence</p>
                    <p className="mt-1 font-mono text-2xl font-semibold tabular-nums text-slate-900">
                      {activeResult.confidence.toFixed(1)}
                      <span className="ml-0.5 text-xs font-normal text-slate-500">%</span>
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-slate-500">Freshness Index</p>
                    <p className="mt-1 font-mono text-2xl font-semibold tabular-nums text-slate-900">
                      {activeResult.freshnessScore}
                      <span className="ml-1 text-xs font-normal text-slate-500">/ 100</span>
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-slate-500">Est. Window</p>
                    <p className="mt-1.5 flex items-center gap-1.5 text-sm font-medium text-slate-800">
                      <Clock className="h-3.5 w-3.5 shrink-0 text-slate-400" aria-hidden="true" />
                      <span className="truncate">{activeResult.estimatedShelfLife}</span>
                    </p>
                  </div>
                </div>

                {/* Class Probability Distribution */}
                <div>
                  <div className="mb-2 flex items-center justify-between text-xs">
                    <span className="font-medium text-slate-700">
                      Class Probability Distribution
                    </span>
                    <span className="font-mono tabular-nums text-slate-500">
                      Sum 100.0%
                    </span>
                  </div>
                  <div className="flex h-2.5 w-full overflow-hidden rounded-full bg-slate-100">
                    <div
                      style={{ width: `${activeResult.classProbabilities.fresh}%` }}
                      className="bg-emerald-600 transition-all duration-300"
                      title={`Fresh: ${activeResult.classProbabilities.fresh}%`}
                    />
                    <div
                      style={{ width: `${activeResult.classProbabilities.moderatelyFresh}%` }}
                      className="bg-amber-500 transition-all duration-300"
                      title={`Moderately Fresh: ${activeResult.classProbabilities.moderatelyFresh}%`}
                    />
                    <div
                      style={{ width: `${activeResult.classProbabilities.spoiled}%` }}
                      className="bg-rose-600 transition-all duration-300"
                      title={`Spoiled: ${activeResult.classProbabilities.spoiled}%`}
                    />
                  </div>
                  <div className="mt-2.5 grid grid-cols-3 gap-2 text-xs">
                    <div className="flex items-center justify-between text-slate-700">
                      <span className="text-emerald-700 font-medium">Fresh</span>
                      <span className="font-mono tabular-nums text-slate-600">
                        {activeResult.classProbabilities.fresh.toFixed(1)}%
                      </span>
                    </div>
                    <div className="flex items-center justify-between text-slate-700">
                      <span className="text-amber-700 font-medium">Moderate</span>
                      <span className="font-mono tabular-nums text-slate-600">
                        {activeResult.classProbabilities.moderatelyFresh.toFixed(1)}%
                      </span>
                    </div>
                    <div className="flex items-center justify-between text-slate-700">
                      <span className="text-rose-700 font-medium">Spoiled</span>
                      <span className="font-mono tabular-nums text-slate-600">
                        {activeResult.classProbabilities.spoiled.toFixed(1)}%
                      </span>
                    </div>
                  </div>
                </div>

                {/* Recommendation & Storage Guidance */}
                <div className="space-y-3 border-t border-slate-100 pt-4">
                  <div>
                    <p className="text-xs font-medium text-slate-500">Recommended Action</p>
                    <p className="mt-1 text-sm leading-relaxed text-slate-800">
                      {activeResult.recommendation}
                    </p>
                  </div>

                  <div className="flex items-start gap-2.5 text-xs text-slate-600">
                    <Thermometer
                      className="mt-0.5 h-4 w-4 shrink-0 text-slate-400"
                      aria-hidden="true"
                    />
                    <div>
                      <span className="font-medium text-slate-700">Storage note: </span>
                      <span>{activeResult.storageTip}</span>
                    </div>
                  </div>
                </div>

                {/* Observed Visual Indicators */}
                {activeResult.visualIndicators.length > 0 && (
                  <div className="border-t border-slate-100 pt-4">
                    <p className="mb-2 text-xs font-medium text-slate-500">
                      Observed Visual Indicators
                    </p>
                    <ul className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
                      {activeResult.visualIndicators.map((indicator, index) => (
                        <li
                          key={index}
                          className="text-xs leading-relaxed text-slate-700"
                        >
                          {index + 1}. {indicator}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </motion.div>
            ) : (
              <div className="flex min-h-[300px] flex-col items-center justify-center py-8 text-center">
                <div className="mb-3 flex h-11 w-11 items-center justify-center rounded-lg border border-slate-200 bg-slate-50 text-slate-500">
                  <Sprout className="h-5 w-5" aria-hidden="true" />
                </div>
                <p className="font-display text-sm font-semibold text-slate-900">
                  Ready for Freshness Analysis
                </p>
                <p className="mt-1.5 max-w-sm text-xs leading-relaxed text-slate-500">
                  Select a specimen preset on the left, upload a produce photo, or capture a frame
                  from your camera to view category classification, confidence, and guidance.
                </p>
              </div>
            )}
          </div>

          {/* Mandatory Visual Estimate Disclaimer */}
          <div className="mt-5 flex items-start gap-2.5 rounded-lg border border-slate-200 bg-slate-50 p-3.5 text-xs text-slate-600">
            <Info className="mt-0.5 h-4 w-4 shrink-0 text-slate-500" aria-hidden="true" />
            <p className="leading-relaxed">
              <span className="font-semibold text-slate-800">Visual Estimate Notice: </span>
              {activeResult?.visualEstimateNotice ||
                'Predictions are visual AI estimates based solely on exterior appearance and are not food-safety guarantees. Always verify smell, firmness, and safe handling guidelines before consuming produce.'}
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}
