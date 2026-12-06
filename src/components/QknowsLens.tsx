'use client';

/* eslint-disable @next/next/no-img-element */
import React, { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import {
  Camera,
  Check,
  Code2,
  Copy,
  Crop,
  ExternalLink,
  FlipHorizontal2,
  Languages,
  Loader2,
  Palette,
  QrCode,
  RefreshCw,
  ScanSearch,
  Send,
  ShoppingBag,
  Sigma,
  Sparkles,
  Type,
  Upload,
  Volume2,
  X,
} from 'lucide-react';
import {
  buildLensSearchPrompt,
  detectCodeOrError,
  extractEntitiesFromText,
  LENS_LANGUAGES,
  readableTextOnRgb,
  rgbToHex,
  rgbToHsl,
  trySolveMathExpression,
  type ColorSwatch,
  type LensEntity,
  type LensMode,
} from '@/lib/lens';

type OcrLineBox = {
  text: string;
  translated?: string;
  x: number; // percent 0..100
  y: number;
  w: number;
  h: number;
};

type CropRect = {
  x: number; // percent 0..100
  y: number;
  w: number;
  h: number;
};

type LensAnalysisResult = {
  engine: 'vision-ai' | 'local-ocr';
  subject: string;
  category: string;
  summary: string;
  details: string[];
  extractedText: string;
  mathSolution?: {
    expression: string;
    result: string;
    steps: string[];
  } | null;
  searchQueries: string[];
  sectorSlug?: string;
  entities?: LensEntity[];
};

const MODES: { id: LensMode; label: string; icon: React.ComponentType<{ size?: number | string }> }[] = [
  { id: 'translate', label: 'Translate', icon: Languages },
  { id: 'search', label: 'Visual Search', icon: ScanSearch },
  { id: 'text', label: 'Text & OCR', icon: Type },
  { id: 'math', label: 'Math Solver', icon: Sigma },
  { id: 'shopping', label: 'Shop & QR', icon: ShoppingBag },
  { id: 'code', label: 'Code & UI', icon: Code2 },
  { id: 'colors', label: 'Colors', icon: Palette },
];

function extractDominantColors(canvas: HTMLCanvasElement): ColorSwatch[] {
  const sample = document.createElement('canvas');
  const maxDim = 64;
  const scale = Math.min(1, maxDim / Math.max(canvas.width || 1, canvas.height || 1));
  sample.width = Math.max(1, Math.round(canvas.width * scale));
  sample.height = Math.max(1, Math.round(canvas.height * scale));
  const ctx = sample.getContext('2d');
  if (!ctx) return [];
  ctx.drawImage(canvas, 0, 0, sample.width, sample.height);
  const { data } = ctx.getImageData(0, 0, sample.width, sample.height);

  const buckets = new Map<string, { r: number; g: number; b: number; count: number }>();
  let total = 0;
  for (let i = 0; i < data.length; i += 4) {
    if (data[i + 3] < 128) continue;
    const r = data[i];
    const g = data[i + 1];
    const b = data[i + 2];
    const key = `${r >> 5}-${g >> 5}-${b >> 5}`;
    const cur = buckets.get(key);
    if (cur) {
      cur.r += r;
      cur.g += g;
      cur.b += b;
      cur.count++;
    } else {
      buckets.set(key, { r, g, b, count: 1 });
    }
    total++;
  }

  if (!total) return [];
  return [...buckets.values()]
    .sort((a, b) => b.count - a.count)
    .slice(0, 6)
    .map((b) => {
      const r = Math.round(b.r / b.count);
      const g = Math.round(b.g / b.count);
      const bl = Math.round(b.b / b.count);
      return {
        hex: rgbToHex(r, g, bl),
        rgb: `rgb(${r}, ${g}, ${bl})`,
        hsl: rgbToHsl(r, g, bl),
        ratio: Math.round((b.count / total) * 100),
        textOnColor: readableTextOnRgb(r, g, bl),
      };
    });
}

async function detectBarcodeFromSource(
  source: CanvasImageSource,
): Promise<{ rawValue: string; format: string } | null> {
  const Detector = (window as unknown as { BarcodeDetector?: new (opts?: unknown) => { detect: (s: CanvasImageSource) => Promise<{ rawValue: string; format: string }[]> } }).BarcodeDetector;
  if (!Detector) return null;
  try {
    const detector = new Detector({
      formats: [
        'qr_code',
        'ean_13',
        'ean_8',
        'upc_a',
        'upc_e',
        'code_128',
        'code_39',
        'pdf417',
        'data_matrix',
      ],
    });
    const found = await detector.detect(source);
    if (found?.length && found[0].rawValue) {
      return { rawValue: found[0].rawValue, format: found[0].format || 'code' };
    }
  } catch {
    // BarcodeDetector unsupported or failed cleanly
  }
  return null;
}

async function runBrowserOcr(
  canvas: HTMLCanvasElement,
  onProgress: (msg: string) => void,
): Promise<{ text: string; lines: OcrLineBox[] }> {
  onProgress('Scanning text with on-device OCR…');
  const { createWorker } = await import('tesseract.js');
  const worker = await createWorker('eng', 1, {
    workerPath: new URL('tesseract.js/dist/worker.min.js', import.meta.url).href,
    corePath: new URL(
      'tesseract.js-core/tesseract-core-lstm.wasm.js',
      import.meta.url,
    ).href,
    langPath: new URL('/ocr/', window.location.origin).href,
  });
  try {
    const res = await worker.recognize(canvas);
    const data = res.data as unknown as {
      text?: string;
      lines?: { text: string; bbox: { x0: number; y0: number; x1: number; y1: number } }[];
      blocks?: {
        paragraphs?: {
          lines?: { text: string; bbox: { x0: number; y0: number; x1: number; y1: number } }[];
        }[];
      }[];
    };
    const rawLines =
      data.lines ||
      (data.blocks || []).flatMap((b) =>
        (b.paragraphs || []).flatMap((p) => p.lines || []),
      );
    const w = canvas.width || 1;
    const h = canvas.height || 1;
    const boxes: OcrLineBox[] = rawLines
      .map((line) => ({
        text: (line.text || '').replace(/\s+/g, ' ').trim(),
        x: Math.max(0, Math.min(100, (line.bbox.x0 / w) * 100)),
        y: Math.max(0, Math.min(100, (line.bbox.y0 / h) * 100)),
        w: Math.max(4, Math.min(100, ((line.bbox.x1 - line.bbox.x0) / w) * 100)),
        h: Math.max(3, Math.min(100, ((line.bbox.y1 - line.bbox.y0) / h) * 100)),
      }))
      .filter((b) => b.text.length >= 2)
      .slice(0, 36);

    return {
      text: (data.text || '').trim(),
      lines: boxes,
    };
  } finally {
    await worker.terminate();
  }
}

export default function QknowsLens({
  open,
  onClose,
  onAskQknows,
  initialMode = 'translate',
}: {
  open: boolean;
  onClose: () => void;
  onAskQknows: (prompt: string) => void;
  initialMode?: LensMode;
}) {
  const [mode, setMode] = useState<LensMode>(initialMode);
  const [sourceLang, setSourceLang] = useState('auto');
  const [targetLang, setTargetLang] = useState('en');
  const [showArOverlay, setShowArOverlay] = useState(true);

  const [imageUrl, setImageUrl] = useState<string>('');
  const [cameraActive, setCameraActive] = useState(false);
  const [facingMode, setFacingMode] = useState<'environment' | 'user'>('environment');
  const [liveAutoTranslate, setLiveAutoTranslate] = useState(false);
  const [cameraError, setCameraError] = useState('');

  const [crop, setCrop] = useState<CropRect | null>(null);
  const [dragStart, setDragStart] = useState<{ x: number; y: number } | null>(null);

  const [busy, setBusy] = useState(false);
  const [statusMsg, setStatusMsg] = useState('');
  const [ocrText, setOcrText] = useState('');
  const [ocrLines, setOcrLines] = useState<OcrLineBox[]>([]);
  const [translatedText, setTranslatedText] = useState('');
  const [detectedLang, setDetectedLang] = useState('');
  const [analysis, setAnalysis] = useState<LensAnalysisResult | null>(null);
  const [barcode, setBarcode] = useState<{ rawValue: string; format: string } | null>(null);
  const [colors, setColors] = useState<ColorSwatch[]>([]);
  const [copiedId, setCopiedId] = useState('');

  const fileInputRef = useRef<HTMLInputElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const imgRef = useRef<HTMLImageElement>(null);
  const liveTimerRef = useRef<number | null>(null);
  const busyRef = useRef(false);

  useEffect(() => {
    busyRef.current = busy;
  }, [busy]);

  useEffect(() => {
    if (open) setMode(initialMode);
  }, [open, initialMode]);

  const stopCamera = useCallback(() => {
    setLiveAutoTranslate(false);
    if (liveTimerRef.current) {
      window.clearInterval(liveTimerRef.current);
      liveTimerRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    setCameraActive(false);
  }, []);

  useEffect(() => {
    if (!open) {
      stopCamera();
      return;
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    const onPaste = (e: ClipboardEvent) => {
      const items = e.clipboardData?.items;
      if (!items) return;
      for (const item of Array.from(items)) {
        if (item.type.startsWith('image/')) {
          const blob = item.getAsFile();
          if (blob) {
            e.preventDefault();
            loadImageFile(blob);
            break;
          }
        }
      }
    };
    window.addEventListener('keydown', onKey);
    window.addEventListener('paste', onPaste);
    return () => {
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('paste', onPaste);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, onClose, stopCamera]);

  async function startCamera(nextFacing: 'environment' | 'user' = facingMode) {
    stopCamera();
    setCameraError('');
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: { ideal: nextFacing },
          width: { ideal: 1280 },
          height: { ideal: 720 },
        },
        audio: false,
      });
      streamRef.current = stream;
      setImageUrl('');
      setCrop(null);
      setCameraActive(true);
      requestAnimationFrame(() => {
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          void videoRef.current.play().catch(() => undefined);
        }
      });
    } catch {
      setCameraError(
        'Camera permission denied or no camera available. Upload or paste (Ctrl+V) any image instead.',
      );
    }
  }

  function loadImageFile(file: File) {
    stopCamera();
    setCameraError('');
    setCrop(null);
    setOcrLines([]);
    setTranslatedText('');
    setAnalysis(null);
    setBarcode(null);
    const reader = new FileReader();
    reader.onload = () => {
      const url = typeof reader.result === 'string' ? reader.result : '';
      if (url) {
        setImageUrl(url);
      }
    };
    reader.readAsDataURL(file);
  }

  function buildCanvasFromCurrent(activeCrop: CropRect | null): HTMLCanvasElement | null {
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;

    if (cameraActive && videoRef.current && videoRef.current.videoWidth > 0) {
      const vw = videoRef.current.videoWidth;
      const vh = videoRef.current.videoHeight;
      const scale = Math.min(1, 1280 / Math.max(vw, vh));
      canvas.width = Math.round(vw * scale);
      canvas.height = Math.round(vh * scale);
      ctx.drawImage(videoRef.current, 0, 0, canvas.width, canvas.height);
      return canvas;
    }

    const img = imgRef.current;
    if (!img || !img.naturalWidth) return null;

    const sx = activeCrop ? (activeCrop.x / 100) * img.naturalWidth : 0;
    const sy = activeCrop ? (activeCrop.y / 100) * img.naturalHeight : 0;
    const sw = activeCrop
      ? Math.max(16, (activeCrop.w / 100) * img.naturalWidth)
      : img.naturalWidth;
    const sh = activeCrop
      ? Math.max(16, (activeCrop.h / 100) * img.naturalHeight)
      : img.naturalHeight;

    const scale = Math.min(1, 1280 / Math.max(sw, sh));
    canvas.width = Math.max(1, Math.round(sw * scale));
    canvas.height = Math.max(1, Math.round(sh * scale));
    ctx.drawImage(img, sx, sy, sw, sh, 0, 0, canvas.width, canvas.height);
    return canvas;
  }

  const runScan = useCallback(
    async (
      targetMode: LensMode = mode,
      activeCrop: CropRect | null = crop,
      silent = false,
    ) => {
      if (busyRef.current) return;
      const canvas = buildCanvasFromCurrent(activeCrop);
      if (!canvas) return;

      setBusy(true);
      if (!silent) setStatusMsg('Inspecting visual frame…');

      try {
        // 1. Always compute live colors & check QR/barcodes immediately
        const swatches = extractDominantColors(canvas);
        setColors(swatches);

        const code = await detectBarcodeFromSource(canvas);
        if (code) setBarcode(code);

        if (targetMode === 'colors') {
          setStatusMsg(`Extracted ${swatches.length} dominant color swatches.`);
          return;
        }

        // 2. Run on-device OCR with bounding boxes
        const ocr = await runBrowserOcr(canvas, (m) => {
          if (!silent) setStatusMsg(m);
        });

        // Adjust bounding boxes if cropped so AR overlays align with full displayed image
        const mappedLines: OcrLineBox[] = ocr.lines.map((line) =>
          activeCrop
            ? {
                ...line,
                x: activeCrop.x + (line.x / 100) * activeCrop.w,
                y: activeCrop.y + (line.y / 100) * activeCrop.h,
                w: (line.w / 100) * activeCrop.w,
                h: (line.h / 100) * activeCrop.h,
              }
            : line,
        );

        setOcrText(ocr.text);
        setOcrLines(mappedLines);

        const dataUrl = canvas.toDataURL('image/jpeg', 0.82);

        // 3. Call /api/lens for real-time translation OR visual intelligence analysis
        if (targetMode === 'translate') {
          if (!silent) setStatusMsg('Translating in real time…');
          const res = await fetch('/api/lens', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              action: 'translate',
              mode: 'translate',
              text: ocr.text,
              lines: mappedLines.map((l) => l.text),
              sourceLang,
              targetLang,
              imageDataUrl: !ocr.text ? dataUrl : undefined,
            }),
          });
          if (res.ok) {
            const payload = await res.json();
            if (payload.extractedText && !ocr.text) setOcrText(payload.extractedText);
            setTranslatedText(payload.translatedText || '');
            setDetectedLang(payload.detectedLang || sourceLang);
            if (Array.isArray(payload.translatedLines) && mappedLines.length) {
              setOcrLines(
                mappedLines.map((l, idx) => ({
                  ...l,
                  translated: payload.translatedLines[idx] || l.text,
                })),
              );
            }
          }
          if (!silent) setStatusMsg('');
          return;
        }

        if (!silent) setStatusMsg('Analyzing visual content…');
        const res = await fetch('/api/lens', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            action: 'analyze',
            mode: targetMode,
            text: ocr.text,
            sourceLang,
            targetLang,
            imageDataUrl: dataUrl,
            barcode: code?.rawValue || barcode?.rawValue,
          }),
        });
        if (res.ok) {
          const payload = (await res.json()) as LensAnalysisResult;
          setAnalysis(payload);
          if (payload.extractedText && !ocr.text) {
            setOcrText(payload.extractedText);
          }
        }
        if (!silent) setStatusMsg('');
      } catch {
        if (!silent) setStatusMsg('Scan encountered an issue. Try cropping a clearer region.');
      } finally {
        setBusy(false);
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [mode, crop, sourceLang, targetLang, cameraActive, barcode],
  );

  // Auto-run scan when a new image finishes loading
  const handleImageLoaded = () => {
    void runScan(mode, null);
  };

  // Re-translate immediately when target language changes and we already have text
  async function translateManualOrOcr(nextTarget = targetLang, nextSource = sourceLang) {
    if (!ocrText.trim()) return;
    setBusy(true);
    setStatusMsg('Translating…');
    try {
      const res = await fetch('/api/lens', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'translate',
          mode: 'translate',
          text: ocrText,
          lines: ocrLines.map((l) => l.text),
          sourceLang: nextSource,
          targetLang: nextTarget,
        }),
      });
      if (res.ok) {
        const payload = await res.json();
        setTranslatedText(payload.translatedText || '');
        setDetectedLang(payload.detectedLang || nextSource);
        if (Array.isArray(payload.translatedLines) && ocrLines.length) {
          setOcrLines(
            ocrLines.map((l, idx) => ({
              ...l,
              translated: payload.translatedLines[idx] || l.text,
            })),
          );
        }
      }
    } finally {
      setBusy(false);
      setStatusMsg('');
    }
  }

  // Live Camera Continuous Auto-Translate loop
  useEffect(() => {
    if (!cameraActive || !liveAutoTranslate) {
      if (liveTimerRef.current) {
        window.clearInterval(liveTimerRef.current);
        liveTimerRef.current = null;
      }
      return;
    }
    void runScan('translate', null, true);
    liveTimerRef.current = window.setInterval(() => {
      if (!busyRef.current) {
        void runScan('translate', null, true);
      }
    }, 3500);
    return () => {
      if (liveTimerRef.current) {
        window.clearInterval(liveTimerRef.current);
        liveTimerRef.current = null;
      }
    };
  }, [cameraActive, liveAutoTranslate, runScan]);

  function freezeCameraFrame() {
    const canvas = buildCanvasFromCurrent(null);
    if (!canvas) return;
    const url = canvas.toDataURL('image/jpeg', 0.9);
    stopCamera();
    setImageUrl(url);
  }

  function copyValue(id: string, value: string) {
    navigator.clipboard.writeText(value).catch(() => undefined);
    setCopiedId(id);
    setTimeout(() => setCopiedId(''), 1600);
  }

  function speakText(content: string, langCode: string) {
    if (typeof window === 'undefined' || !('speechSynthesis' in window) || !content.trim()) {
      return;
    }
    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(content);
    const meta = LENS_LANGUAGES.find((l) => l.code === langCode);
    if (meta) utter.lang = meta.speechTag;
    window.speechSynthesis.speak(utter);
  }

  // Interactive drag-to-crop handlers on uploaded image
  function pointerPercent(e: React.PointerEvent<HTMLDivElement>) {
    const rect = stageRef.current?.getBoundingClientRect();
    if (!rect || !rect.width || !rect.height) return { x: 0, y: 0 };
    return {
      x: Math.max(0, Math.min(100, ((e.clientX - rect.left) / rect.width) * 100)),
      y: Math.max(0, Math.min(100, ((e.clientY - rect.top) / rect.height) * 100)),
    };
  }

  function onStagePointerDown(e: React.PointerEvent<HTMLDivElement>) {
    if (!imageUrl || cameraActive) return;
    const p = pointerPercent(e);
    setDragStart(p);
    setCrop({ x: p.x, y: p.y, w: 0, h: 0 });
  }

  function onStagePointerMove(e: React.PointerEvent<HTMLDivElement>) {
    if (!dragStart) return;
    const p = pointerPercent(e);
    setCrop({
      x: Math.min(dragStart.x, p.x),
      y: Math.min(dragStart.y, p.y),
      w: Math.abs(p.x - dragStart.x),
      h: Math.abs(p.y - dragStart.y),
    });
  }

  function onStagePointerUp() {
    if (!dragStart) return;
    setDragStart(null);
    if (crop && crop.w >= 5 && crop.h >= 5) {
      void runScan(mode, crop);
    } else {
      setCrop(null);
    }
  }

  if (!open) return null;

  const entities = analysis?.entities?.length
    ? analysis.entities
    : extractEntitiesFromText(ocrText);
  const localMath = trySolveMathExpression(ocrText);
  const codeInfo = detectCodeOrError(ocrText);

  function sendToQknows(customPrompt?: string) {
    const prompt =
      customPrompt ||
      buildLensSearchPrompt({
        mode,
        subject: analysis?.subject,
        extractedText: ocrText,
        translatedText,
        targetLang,
        barcode: barcode?.rawValue,
      });
    stopCamera();
    onClose();
    onAskQknows(prompt);
  }

  return (
    <div
      className="q-lens-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label="Qknows Lens — Visual Search and Real-Time Translation"
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          stopCamera();
          onClose();
        }
      }}
    >
      <div className="q-lens-modal">
        {/* Header */}
        <header className="q-lens-header">
          <div className="q-lens-brand">
            <span className="q-lens-logo">
              <ScanSearch size={18} />
            </span>
            <div>
              <h2>Qknows Lens</h2>
              <p>Real-time translate, visual search, OCR, QR, math, code &amp; color inspector</p>
            </div>
          </div>
          <div className="q-lens-head-actions">
            <button
              type="button"
              className="q-lens-btn"
              onClick={() => fileInputRef.current?.click()}
            >
              <Upload size={14} />
              Upload image
            </button>
            <button
              type="button"
              className={`q-lens-btn ${cameraActive ? 'q-lens-btn-active' : ''}`}
              onClick={() => (cameraActive ? stopCamera() : void startCamera())}
            >
              <Camera size={14} />
              {cameraActive ? 'Stop camera' : 'Live camera'}
            </button>
            <button
              type="button"
              className="q-lens-close"
              aria-label="Close Qknows Lens"
              onClick={() => {
                stopCamera();
                onClose();
              }}
            >
              <X size={18} />
            </button>
          </div>
        </header>

        {/* 7 Lens Mode Tabs */}
        <nav className="q-lens-modes" role="tablist" aria-label="Lens modes">
          {MODES.map((m) => {
            const Icon = m.icon;
            const active = mode === m.id;
            return (
              <button
                key={m.id}
                type="button"
                role="tab"
                aria-selected={active}
                className={active ? 'q-lens-mode-active' : ''}
                onClick={() => {
                  setMode(m.id);
                  if (imageUrl || cameraActive) {
                    void runScan(m.id, crop);
                  }
                }}
              >
                <Icon size={14} />
                <span>{m.label}</span>
              </button>
            );
          })}
        </nav>

        {/* Main 2-Column Interactive Workspace */}
        <div className="q-lens-body">
          {/* Left: Visual Stage (Dropzone / Image + Crop + AR Overlays / Live Camera) */}
          <div className="q-lens-stage-col">
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              hidden
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) loadImageFile(file);
                e.target.value = '';
              }}
            />

            {!imageUrl && !cameraActive ? (
              <div
                className="q-lens-dropzone"
                onDragOver={(e) => e.preventDefault()}
                onDrop={(e) => {
                  e.preventDefault();
                  const file = e.dataTransfer.files?.[0];
                  if (file && file.type.startsWith('image/')) loadImageFile(file);
                }}
              >
                <div className="q-lens-drop-icon">
                  <ScanSearch size={30} />
                </div>
                <h3>Drop an image, paste a screenshot (Ctrl+V), or open live camera</h3>
                <p>
                  Point at signs, menus, documents, equations, QR codes, products, or code screenshots for instant on-device OCR, live translation, and Qknows search.
                </p>
                <div className="q-lens-drop-actions">
                  <button
                    type="button"
                    className="q-lens-primary"
                    onClick={() => void startCamera()}
                  >
                    <Camera size={15} />
                    Open Live Camera
                  </button>
                  <button
                    type="button"
                    className="q-lens-btn"
                    onClick={() => fileInputRef.current?.click()}
                  >
                    <Upload size={15} />
                    Choose Image
                  </button>
                </div>
                {cameraError && <p className="q-lens-err">{cameraError}</p>}
              </div>
            ) : (
              <div className="q-lens-canvas-wrap">
                <div
                  ref={stageRef}
                  className="q-lens-stage"
                  onPointerDown={onStagePointerDown}
                  onPointerMove={onStagePointerMove}
                  onPointerUp={onStagePointerUp}
                >
                  {cameraActive ? (
                    <video
                      ref={videoRef}
                      playsInline
                      muted
                      autoPlay
                      className="q-lens-media"
                    />
                  ) : (
                    <img
                      ref={imgRef}
                      src={imageUrl}
                      alt="Captured for Qknows Lens"
                      className="q-lens-media"
                      onLoad={handleImageLoaded}
                      draggable={false}
                    />
                  )}

                  {/* Interactive Crop Selection Box */}
                  {crop && crop.w > 1 && crop.h > 1 && (
                    <div
                      className="q-lens-crop-box"
                      style={{
                        left: `${crop.x}%`,
                        top: `${crop.y}%`,
                        width: `${crop.w}%`,
                        height: `${crop.h}%`,
                      }}
                    />
                  )}

                  {/* AR Translated Text Overlay (Google Lens Style) */}
                  {mode === 'translate' && showArOverlay && ocrLines.length > 0 && (
                    <div className="q-lens-ar-layer" aria-label="Translated text overlay">
                      {ocrLines.map((line, i) => (
                        <button
                          key={i}
                          type="button"
                          className="q-lens-ar-chip"
                          style={{
                            left: `${line.x}%`,
                            top: `${line.y}%`,
                            maxWidth: `${Math.max(24, Math.min(96 - line.x, line.w + 14))}%`,
                          }}
                          title={`Original: ${line.text} (Click to copy translation)`}
                          onClick={(e) => {
                            e.stopPropagation();
                            copyValue(`ar-${i}`, line.translated || line.text);
                          }}
                        >
                          {line.translated || line.text}
                        </button>
                      ))}
                    </div>
                  )}

                  {/* Interactive Click-to-Copy OCR Text Boxes */}
                  {mode === 'text' && ocrLines.length > 0 && (
                    <div className="q-lens-ar-layer" aria-label="Detected text blocks">
                      {ocrLines.map((line, i) => (
                        <button
                          key={i}
                          type="button"
                          className="q-lens-ocr-box"
                          style={{
                            left: `${line.x}%`,
                            top: `${line.y}%`,
                            width: `${line.w}%`,
                            height: `${line.h}%`,
                          }}
                          title={`Click to copy: ${line.text}`}
                          onClick={(e) => {
                            e.stopPropagation();
                            copyValue(`ocr-${i}`, line.text);
                          }}
                        />
                      ))}
                    </div>
                  )}
                </div>

                {/* Stage Controls Bar */}
                <div className="q-lens-stage-bar">
                  {cameraActive ? (
                    <>
                      <button
                        type="button"
                        className="q-lens-primary"
                        onClick={freezeCameraFrame}
                      >
                        <Camera size={14} />
                        Snap &amp; Analyze
                      </button>
                      <button
                        type="button"
                        className={`q-lens-btn ${liveAutoTranslate ? 'q-lens-btn-active' : ''}`}
                        onClick={() => {
                          setMode('translate');
                          setLiveAutoTranslate((v) => !v);
                        }}
                      >
                        <Languages size={14} />
                        {liveAutoTranslate ? 'Live AR Translate: ON' : 'Live AR Translate'}
                      </button>
                      <button
                        type="button"
                        className="q-lens-btn"
                        onClick={() => {
                          const next = facingMode === 'environment' ? 'user' : 'environment';
                          setFacingMode(next);
                          void startCamera(next);
                        }}
                      >
                        <FlipHorizontal2 size={14} />
                        Flip
                      </button>
                    </>
                  ) : (
                    <>
                      <span className="q-lens-hint">
                        <Crop size={13} /> Drag on image to focus a region
                      </span>
                      {crop && (
                        <button
                          type="button"
                          className="q-lens-btn"
                          onClick={() => {
                            setCrop(null);
                            void runScan(mode, null);
                          }}
                        >
                          Full image
                        </button>
                      )}
                      {mode === 'translate' && (
                        <button
                          type="button"
                          className={`q-lens-btn ${showArOverlay ? 'q-lens-btn-active' : ''}`}
                          onClick={() => setShowArOverlay((v) => !v)}
                        >
                          AR Overlay: {showArOverlay ? 'On' : 'Off'}
                        </button>
                      )}
                      <button
                        type="button"
                        className="q-lens-btn"
                        disabled={busy}
                        onClick={() => void runScan(mode, crop)}
                      >
                        <RefreshCw size={13} />
                        Rescan
                      </button>
                    </>
                  )}
                </div>
              </div>
            )}
          </div>

          {/* Right: Live Results, Real-Time Translation & Action Panel */}
          <div className="q-lens-results-col">
            {busy && (
              <div className="q-lens-status" role="status">
                <Loader2 size={15} className="animate-spin" />
                <span>{statusMsg || 'Processing with Qknows Lens…'}</span>
              </div>
            )}

            {/* Barcode / QR Banner whenever detected */}
            {barcode && (
              <div className="q-lens-card q-lens-qr-card">
                <div className="q-lens-card-head">
                  <QrCode size={15} />
                  <strong>Detected {barcode.format.toUpperCase()}</strong>
                </div>
                <p className="q-lens-mono">{barcode.rawValue}</p>
                <div className="q-lens-inline-actions">
                  {/^https?:\/\//i.test(barcode.rawValue) && (
                    <a
                      href={barcode.rawValue}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="q-lens-btn"
                    >
                      Open link <ExternalLink size={12} />
                    </a>
                  )}
                  <button
                    type="button"
                    className="q-lens-btn"
                    onClick={() => copyValue('barcode', barcode.rawValue)}
                  >
                    {copiedId === 'barcode' ? <Check size={12} /> : <Copy size={12} />}
                    {copiedId === 'barcode' ? 'Copied' : 'Copy'}
                  </button>
                  <button
                    type="button"
                    className="q-lens-btn"
                    onClick={() =>
                      sendToQknows(
                        `Look up this scanned barcode or QR value and summarize product details, safety notices, or destination info: ${barcode.rawValue}`,
                      )
                    }
                  >
                    Search code in Qknows
                  </button>
                </div>
              </div>
            )}

            {/* MODE 1: REAL-TIME TRANSLATE */}
            {mode === 'translate' && (
              <div className="q-lens-panel">
                <div className="q-lens-lang-row">
                  <select
                    aria-label="Source language"
                    value={sourceLang}
                    onChange={(e) => {
                      setSourceLang(e.target.value);
                      if (ocrText.trim()) void translateManualOrOcr(targetLang, e.target.value);
                    }}
                  >
                    <option value="auto">
                      Auto-detect{detectedLang && detectedLang !== 'auto' ? ` (${detectedLang})` : ''}
                    </option>
                    {LENS_LANGUAGES.map((l) => (
                      <option key={l.code} value={l.code}>
                        {l.name} ({l.nativeName})
                      </option>
                    ))}
                  </select>
                  <span className="q-lens-arrow">→</span>
                  <select
                    aria-label="Target language"
                    value={targetLang}
                    onChange={(e) => {
                      setTargetLang(e.target.value);
                      if (ocrText.trim()) void translateManualOrOcr(e.target.value, sourceLang);
                    }}
                  >
                    {LENS_LANGUAGES.map((l) => (
                      <option key={l.code} value={l.code}>
                        {l.name} ({l.nativeName})
                      </option>
                    ))}
                  </select>
                </div>

                <label className="q-lens-field">
                  <span>Captured / Live Text (editable)</span>
                  <textarea
                    rows={4}
                    value={ocrText}
                    placeholder="Capture an image or type/paste text here for instant real-time translation…"
                    onChange={(e) => setOcrText(e.target.value)}
                  />
                </label>

                <div className="q-lens-inline-actions">
                  <button
                    type="button"
                    className="q-lens-primary"
                    disabled={busy || !ocrText.trim()}
                    onClick={() => void translateManualOrOcr()}
                  >
                    <Languages size={14} />
                    Translate now
                  </button>
                  {translatedText && (
                    <>
                      <button
                        type="button"
                        className="q-lens-btn"
                        onClick={() => speakText(translatedText, targetLang)}
                      >
                        <Volume2 size={14} />
                        Listen
                      </button>
                      <button
                        type="button"
                        className="q-lens-btn"
                        onClick={() => copyValue('translated', translatedText)}
                      >
                        {copiedId === 'translated' ? <Check size={13} /> : <Copy size={13} />}
                        {copiedId === 'translated' ? 'Copied' : 'Copy'}
                      </button>
                    </>
                  )}
                </div>

                {translatedText && (
                  <div className="q-lens-card q-lens-translation-out">
                    <div className="q-lens-card-head">
                      <strong>
                        {LENS_LANGUAGES.find((l) => l.code === targetLang)?.name || targetLang}{' '}
                        Translation
                      </strong>
                    </div>
                    <p className="whitespace-pre-wrap">{translatedText}</p>
                  </div>
                )}
              </div>
            )}

            {/* MODE 2: VISUAL SEARCH */}
            {mode === 'search' && (
              <div className="q-lens-panel">
                {analysis ? (
                  <div className="q-lens-card">
                    <div className="q-lens-card-head">
                      <Sparkles size={15} />
                      <strong>{analysis.subject}</strong>
                      <span className="q-lens-badge">{analysis.category}</span>
                    </div>
                    <p>{analysis.summary}</p>
                    {analysis.details.length > 0 && (
                      <ul className="q-lens-list">
                        {analysis.details.map((d, i) => (
                          <li key={i}>{d}</li>
                        ))}
                      </ul>
                    )}
                    {analysis.searchQueries.length > 0 && (
                      <div className="q-lens-queries">
                        <span>Suggested Qknows searches</span>
                        {analysis.searchQueries.map((q) => (
                          <button
                            key={q}
                            type="button"
                            className="q-lens-query-pill"
                            onClick={() => sendToQknows(q)}
                          >
                            <ScanSearch size={12} />
                            {q}
                          </button>
                        ))}
                      </div>
                    )}
                    {analysis.sectorSlug && (
                      <Link
                        href={`/sectors/${analysis.sectorSlug}`}
                        className="q-lens-sector-link"
                        onClick={() => {
                          stopCamera();
                          onClose();
                        }}
                      >
                        Open live primary data in Qknows {analysis.sectorSlug} sector →
                      </Link>
                    )}
                  </div>
                ) : (
                  <p className="q-lens-empty-note">
                    Upload, paste, or snap any photo to identify objects, products, landmarks, documents, plants, or diagrams and search them in Qknows.
                  </p>
                )}
              </div>
            )}

            {/* MODE 3: TEXT & OCR + SMART ENTITIES */}
            {mode === 'text' && (
              <div className="q-lens-panel">
                <label className="q-lens-field">
                  <span>Extracted Text ({ocrLines.length} lines detected — click boxes on image to copy)</span>
                  <textarea
                    rows={6}
                    value={ocrText}
                    onChange={(e) => setOcrText(e.target.value)}
                    placeholder="Extracted text appears here…"
                  />
                </label>
                <div className="q-lens-inline-actions">
                  <button
                    type="button"
                    className="q-lens-btn"
                    disabled={!ocrText.trim()}
                    onClick={() => copyValue('ocr-all', ocrText)}
                  >
                    {copiedId === 'ocr-all' ? <Check size={13} /> : <Copy size={13} />}
                    {copiedId === 'ocr-all' ? 'Copied all' : 'Copy all text'}
                  </button>
                  <button
                    type="button"
                    className="q-lens-btn"
                    disabled={!ocrText.trim()}
                    onClick={() => speakText(ocrText, 'en')}
                  >
                    <Volume2 size={13} />
                    Read aloud
                  </button>
                  <button
                    type="button"
                    className="q-lens-btn"
                    disabled={!ocrText.trim()}
                    onClick={() => {
                      setMode('translate');
                      void translateManualOrOcr();
                    }}
                  >
                    <Languages size={13} />
                    Translate text
                  </button>
                </div>
                {entities.length > 0 && (
                  <div className="q-lens-card">
                    <div className="q-lens-card-head">
                      <strong>Smart Detected Actions ({entities.length})</strong>
                    </div>
                    <div className="q-lens-entity-list">
                      {entities.map((ent, idx) => (
                        <div key={idx} className="q-lens-entity-row">
                          <span className="q-lens-badge">{ent.label}</span>
                          <span className="q-lens-mono truncate">{ent.value}</span>
                          {ent.actionHref ? (
                            ent.actionHref.startsWith('/') ? (
                              <Link
                                href={ent.actionHref}
                                className="q-lens-btn"
                                onClick={() => {
                                  stopCamera();
                                  onClose();
                                }}
                              >
                                Inspect
                              </Link>
                            ) : (
                              <a
                                href={ent.actionHref}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="q-lens-btn"
                              >
                                Open
                              </a>
                            )
                          ) : (
                            <button
                              type="button"
                              className="q-lens-btn"
                              onClick={() => copyValue(`ent-${idx}`, ent.value)}
                            >
                              {copiedId === `ent-${idx}` ? 'Copied' : 'Copy'}
                            </button>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* MODE 4: MATH & HOMEWORK SOLVER */}
            {mode === 'math' && (
              <div className="q-lens-panel">
                {(analysis?.mathSolution || localMath) ? (
                  <div className="q-lens-card q-lens-math-card">
                    <div className="q-lens-card-head">
                      <Sigma size={15} />
                      <strong>Solved Expression</strong>
                    </div>
                    <p className="q-lens-mono">
                      {analysis?.mathSolution?.expression || localMath?.expression}
                    </p>
                    <div className="q-lens-math-answer">
                      = {analysis?.mathSolution?.result || localMath?.result}
                    </div>
                    {analysis?.mathSolution?.steps?.length ? (
                      <ol className="q-lens-list">
                        {analysis.mathSolution.steps.map((s, i) => (
                          <li key={i}>{s}</li>
                        ))}
                      </ol>
                    ) : null}
                  </div>
                ) : (
                  <p className="q-lens-empty-note">
                    Snap or crop a math expression or equation (e.g. `245 × 18 + √144`). Or type one below to solve instantly:
                  </p>
                )}
                <label className="q-lens-field">
                  <span>Equation / Problem</span>
                  <textarea
                    rows={3}
                    value={ocrText}
                    onChange={(e) => setOcrText(e.target.value)}
                    placeholder="e.g. (245 * 18) + sqrt(144)"
                  />
                </label>
              </div>
            )}

            {/* MODE 5: SHOPPING & PRODUCT SAFETY */}
            {mode === 'shopping' && (
              <div className="q-lens-panel">
                <div className="q-lens-card">
                  <div className="q-lens-card-head">
                    <ShoppingBag size={15} />
                    <strong>{analysis?.subject || 'Product & Barcode Inspector'}</strong>
                  </div>
                  <p>
                    {analysis?.summary ||
                      'Capture a product label, packaging, or barcode to compare offers, check CPSC safety recalls, or verify nutrition facts.'}
                  </p>
                  <div className="q-lens-inline-actions">
                    <Link
                      href={`/sectors/shopping?tool=product-recalls&q=${encodeURIComponent((analysis?.subject || ocrText).slice(0, 60))}`}
                      className="q-lens-btn"
                      onClick={() => {
                        stopCamera();
                        onClose();
                      }}
                    >
                      Check CPSC Safety Recalls
                    </Link>
                    <Link
                      href={`/sectors/food?tool=food-recalls&q=${encodeURIComponent((analysis?.subject || ocrText).slice(0, 60))}`}
                      className="q-lens-btn"
                      onClick={() => {
                        stopCamera();
                        onClose();
                      }}
                    >
                      Check FDA Food Recalls
                    </Link>
                  </div>
                </div>
              </div>
            )}

            {/* MODE 6: CODE & UI DEVELOPER LENS */}
            {mode === 'code' && (
              <div className="q-lens-panel">
                <div className="q-lens-card">
                  <div className="q-lens-card-head">
                    <Code2 size={15} />
                    <strong>{codeInfo.language}</strong>
                    {codeInfo.hasError && (
                      <span className="q-lens-badge">Error detected</span>
                    )}
                  </div>
                  {codeInfo.errorHeadline && (
                    <p className="q-lens-mono">{codeInfo.errorHeadline}</p>
                  )}
                  <textarea
                    rows={5}
                    value={ocrText}
                    onChange={(e) => setOcrText(e.target.value)}
                    placeholder="Captured code, terminal log, or stack trace…"
                    className="q-lens-code-area"
                  />
                  <div className="q-lens-inline-actions">
                    <button
                      type="button"
                      className="q-lens-btn"
                      disabled={!ocrText.trim()}
                      onClick={() => copyValue('code', ocrText)}
                    >
                      {copiedId === 'code' ? <Check size={13} /> : <Copy size={13} />}
                      {copiedId === 'code' ? 'Copied' : 'Copy snippet'}
                    </button>
                    <button
                      type="button"
                      className="q-lens-btn"
                      disabled={!ocrText.trim()}
                      onClick={() =>
                        sendToQknows(
                          `Debug this ${codeInfo.language} error and explain the exact root cause and fix:\n\n\`\`\`\n${ocrText.slice(0, 1200)}\n\`\`\``,
                        )
                      }
                    >
                      Debug in Qknows
                    </button>
                  </div>
                </div>
              </div>
            )}

            {/* MODE 7: COLORS & DESIGN PALETTE */}
            {mode === 'colors' && (
              <div className="q-lens-panel">
                {colors.length > 0 ? (
                  <>
                    <div className="q-lens-palette-grid">
                      {colors.map((c) => (
                        <button
                          key={c.hex}
                          type="button"
                          className="q-lens-swatch"
                          style={{ backgroundColor: c.hex, color: c.textOnColor }}
                          onClick={() => copyValue(c.hex, c.hex)}
                          title={`Click to copy ${c.hex}`}
                        >
                          <strong>{copiedId === c.hex ? 'Copied!' : c.hex}</strong>
                          <span>{c.rgb}</span>
                          <small>{c.ratio}% area</small>
                        </button>
                      ))}
                    </div>
                    <button
                      type="button"
                      className="q-lens-btn"
                      onClick={() =>
                        copyValue(
                          'css-vars',
                          `:root {\n${colors.map((c, i) => `  --palette-${i + 1}: ${c.hex}; /* ${c.hsl} */`).join('\n')}\n}`,
                        )
                      }
                    >
                      {copiedId === 'css-vars' ? <Check size={13} /> : <Copy size={13} />}
                      {copiedId === 'css-vars' ? 'Copied CSS variables' : 'Copy CSS variables'}
                    </button>
                  </>
                ) : (
                  <p className="q-lens-empty-note">
                    Upload or snap any image to extract its dominant color palette, HEX/RGB/HSL values, and CSS variables.
                  </p>
                )}
              </div>
            )}

            {/* Footer CTA: Send directly to Qknows Grounded Search */}
            <div className="q-lens-footer-cta">
              <button
                type="button"
                className="q-lens-primary w-full justify-center"
                disabled={!ocrText.trim() && !analysis?.subject && !barcode?.rawValue}
                onClick={() => sendToQknows()}
              >
                <Send size={14} />
                Ask Qknows Search with Lens findings
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
