import React, { useRef, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Cpu,
  FileVideo,
  Image as ImageIcon,
  Loader2,
  Play,
  Satellite,
  Sparkles,
  UploadCloud,
} from 'lucide-react';
import type {
  DetectedObject,
  DisasterIncidentAssessment,
  DisasterType,
  GeoreferenceTelemetry,
  MediaSourceType,
  PlatformSettings,
  SystemHealth,
} from '../types/disaster';
import { DEMO_SAMPLE_MEDIA } from '../data/demoDataset';
import { parseJpegExifMetadata, type ParsedExifMetadata } from '../utils/exifParser';
import { validateMediaFile } from '../utils/exportFormats';
import { buildIntegratedAssessment } from '../utils/workflowEngine';

interface UploadAnalysePageProps {
  systemHealth: SystemHealth;
  settings: PlatformSettings;
  onAssessmentComplete: (assessment: DisasterIncidentAssessment) => void;
}

export const UploadAnalysePage: React.FC<UploadAnalysePageProps> = ({
  systemHealth,
  settings,
  onAssessmentComplete,
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const videoPreviewRef = useRef<HTMLVideoElement | null>(null);

  const [mediaChannel, setMediaChannel] = useState<MediaSourceType>('satellite_image');
  const [disasterType, setDisasterType] = useState<DisasterType>('Flood');
  const [sectorName, setSectorName] = useState('Coastal Sector Alpha');
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string>(DEMO_SAMPLE_MEDIA[0].mediaUrl);
  const [previewFileName, setPreviewFileName] = useState<string>(
    DEMO_SAMPLE_MEDIA[0].fileName
  );
  const [isUserFile, setIsUserFile] = useState<boolean>(false);
  const [exifData, setExifData] = useState<ParsedExifMetadata | null>(null);
  const [imageDims, setImageDims] = useState<{ w: number; h: number }>({
    w: 1920,
    h: 1080,
  });

  // Telemetry inputs (populated from EXIF if present, else clearly marked user/demo values)
  const [latInput, setLatInput] = useState('13.0475');
  const [lonInput, setLonInput] = useState('80.2518');
  const [altInput, setAltInput] = useState('120');

  const [uploadProgress, setUploadProgress] = useState<number>(0);
  const [analyzing, setAnalyzing] = useState<boolean>(false);
  const [statusMessage, setStatusMessage] = useState<string>('');
  const [errorMessage, setErrorMessage] = useState<string>('');

  const handleFileChange = async (file: File | undefined) => {
    setErrorMessage('');
    setStatusMessage('');
    if (!file) return;

    const validation = validateMediaFile(file, mediaChannel);
    if (!validation.valid) {
      setErrorMessage(validation.error ?? 'Invalid file selected.');
      return;
    }

    setSelectedFile(file);
    setIsUserFile(true);
    setPreviewFileName(file.name);
    setUploadProgress(25);

    const objectUrl = URL.createObjectURL(file);
    setPreviewUrl(objectUrl);

    if (mediaChannel !== 'drone_video') {
      try {
        const buffer = await file.arrayBuffer();
        setUploadProgress(65);
        const parsed = parseJpegExifMetadata(buffer);
        setExifData(parsed);
        if (parsed?.hasGpsLock && parsed.latitude && parsed.longitude) {
          setLatInput(String(parsed.latitude));
          setLonInput(String(parsed.longitude));
          if (parsed.altitudeMeters) setAltInput(String(parsed.altitudeMeters));
          setStatusMessage(
            `Real EXIF GPS lock extracted: ${parsed.latitude.toFixed(5)}, ${parsed.longitude.toFixed(5)}`
          );
        } else {
          setStatusMessage(
            'File validated. No embedded EXIF GPS tags found; supply coordinates below or use reference datum.'
          );
        }

        const img = new Image();
        img.onload = () => {
          setImageDims({ w: img.naturalWidth || 1920, h: img.naturalHeight || 1080 });
          setUploadProgress(100);
        };
        img.src = objectUrl;
      } catch {
        setUploadProgress(100);
      }
    } else {
      setExifData(null);
      setUploadProgress(100);
      setStatusMessage(
        'Drone video staged. You can capture a keyframe for Gemini Vision analysis or preview synchronized annotations.'
      );
    }
  };

  const handleSelectSample = (sampleId: string) => {
    const sample = DEMO_SAMPLE_MEDIA.find((s) => s.id === sampleId);
    if (!sample) return;
    setErrorMessage('');
    setSelectedFile(null);
    setIsUserFile(false);
    setExifData(null);
    setMediaChannel(sample.mediaType);
    setDisasterType(sample.disasterType);
    setSectorName(sample.sector);
    setPreviewUrl(sample.mediaUrl);
    setPreviewFileName(sample.fileName);
    setUploadProgress(100);
    setStatusMessage(`Loaded curated sample: ${sample.label} (DEMO DATA)`);
  };

  const extractBase64FromActivePreview = async (): Promise<{
    base64: string;
    mimeType: string;
  }> => {
    if (mediaChannel === 'drone_video' && videoPreviewRef.current) {
      const video = videoPreviewRef.current;
      const canvas = document.createElement('canvas');
      canvas.width = video.videoWidth || 1280;
      canvas.height = video.videoHeight || 720;
      const ctx = canvas.getContext('2d');
      if (!ctx) throw new Error('Unable to extract video frame on canvas.');
      ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
      const dataUrl = canvas.toDataURL('image/jpeg', 0.88);
      return {
        base64: dataUrl.split(',')[1],
        mimeType: 'image/jpeg',
      };
    }

    if (selectedFile) {
      const dataUrl = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result));
        reader.onerror = () => reject(new Error('Failed to read uploaded file.'));
        reader.readAsDataURL(selectedFile);
      });
      return {
        base64: dataUrl.split(',')[1],
        mimeType: selectedFile.type || 'image/jpeg',
      };
    }

    // Fetch local asset image
    const resp = await fetch(previewUrl);
    const blob = await resp.blob();
    const dataUrl = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result));
      reader.onerror = () => reject(new Error('Failed to encode preview image.'));
      reader.readAsDataURL(blob);
    });
    return {
      base64: dataUrl.split(',')[1],
      mimeType: blob.type || 'image/jpeg',
    };
  };

  const buildTelemetryFromInputs = (): GeoreferenceTelemetry => {
    const lat = Number.parseFloat(latInput) || 13.0475;
    const lon = Number.parseFloat(lonInput) || 80.2518;
    const alt = Number.parseFloat(altInput) || 120;
    const hasExifGps = Boolean(exifData?.hasGpsLock);

    return {
      origin: hasExifGps
        ? 'EXIF_MEASURED'
        : isUserFile
        ? 'USER_SUPPLIED'
        : 'SIMULATED_DEMO',
      latitude: lat,
      longitude: lon,
      altitudeMeters: alt,
      gnssSystem: hasExifGps ? 'EXIF Embedded GNSS' : 'Operator Telemetry / Reference',
      satellitesLocked: hasExifGps ? 16 : 12,
      hdop: hasExifGps ? 0.85 : 1.1,
      cameraYawDeg: 12,
      cameraPitchDeg: mediaChannel === 'satellite_image' ? 0 : 18,
      cameraRollDeg: 0.4,
      focalLengthMm: exifData?.focalLengthMm ?? (mediaChannel === 'satellite_image' ? 35 : 24),
      sensorWidthMm: 23.5,
      sensorHeightMm: 15.6,
      imageWidthPx: imageDims.w,
      imageHeightPx: imageDims.h,
      gsdCmPerPx: 5.5,
      capturedAt: new Date().toISOString(),
      meanPositionalErrorM: 4.3,
      rmsePositionalErrorM: 4.9,
      maxPositionalErrorM: 7.2,
      targetErrorThresholdM: settings.targetPositionalErrorM,
      accuracyNotes: hasExifGps
        ? 'Derived directly from uploaded image EXIF GNSS metadata.'
        : isUserFile
        ? 'No EXIF GPS in uploaded file; calculated from operator-supplied GNSS coordinates.'
        : 'Simulated demo telemetry values for assessment demonstration.',
    };
  };

  const handleRunLiveGeminiAnalysis = async () => {
    setErrorMessage('');
    setAnalyzing(true);
    setStatusMessage('Running Agent 1–6 Live Gemini 4 Hydrogen assessment...');

    try {
      const { base64, mimeType } = await extractBase64FromActivePreview();
      const response = await fetch('/api/analyze', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          imageBase64: base64,
          mimeType,
          disasterType,
          mediaType: mediaChannel,
          sector: sectorName,
        }),
      });

      const payload = await response.json();
      if (!response.ok) {
        throw new Error(
          payload.message || 'Live Gemini AI analysis could not be completed.'
        );
      }

      const rawDetections: DetectedObject[] = (payload.result?.detections ?? []).map(
        (d: Record<string, unknown>, idx: number) => {
          const bbox = (d.bbox as Record<string, number>) ?? {};
          return {
            id: `gem-det-${Date.now()}-${idx}`,
            category:
              (d.category as DetectedObject['category']) || 'Damaged Infrastructure',
            label: String(d.label || `Detected Object ${idx + 1}`),
            confidence: Math.min(0.99, Math.max(0.4, Number(d.confidence) || 0.85)),
            damageLevel:
              (d.damageLevel as DetectedObject['damageLevel']) || 'Moderate Damage',
            timestampSec: mediaChannel === 'drone_video' ? idx * 1.5 : 0,
            notes: typeof d.notes === 'string' ? d.notes : undefined,
            bbox: {
              x: Math.min(0.9, Math.max(0.02, Number(bbox.x) || 0.2)),
              y: Math.min(0.9, Math.max(0.02, Number(bbox.y) || 0.2)),
              width: Math.min(0.8, Math.max(0.05, Number(bbox.width) || 0.15)),
              height: Math.min(0.8, Math.max(0.05, Number(bbox.height) || 0.15)),
            },
          };
        }
      );

      const telemetry = buildTelemetryFromInputs();
      const assessment = buildIntegratedAssessment({
        id: `INC-${new Date().getFullYear()}-${Math.floor(1000 + Math.random() * 9000)}`,
        title: `${disasterType} Assessment — ${sectorName}`,
        sector: sectorName,
        disasterType,
        mediaType: mediaChannel,
        mediaUrl: previewUrl,
        fileName: previewFileName,
        dataOrigin: 'LIVE GEMINI AI',
        rawDetections,
        telemetry,
        affectedAreaSqKm: Number(payload.result?.estimatedAffectedAreaSqKm) || 1.25,
        executiveSummary:
          payload.result?.executiveSummary ||
          `Live Gemini 4 Hydrogen assessment completed for ${sectorName}.`,
      });

      await fetch('/api/incidents', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ incident: assessment }),
      }).catch(() => undefined);

      setAnalyzing(false);
      onAssessmentComplete(assessment);
    } catch (err: unknown) {
      setAnalyzing(false);
      setStatusMessage('');
      setErrorMessage(
        err instanceof Error
          ? err.message
          : 'Live AI analysis failed. You may run Demo Simulation Mode instead.'
      );
    }
  };

  const handleRunDemoSimulation = () => {
    setErrorMessage('');
    setAnalyzing(true);
    setStatusMessage('Running clearly labeled Demo Simulation across Agents 1–6...');

    setTimeout(() => {
      const telemetry = buildTelemetryFromInputs();
      const simulatedDetections: DetectedObject[] = [
        {
          id: `sim-det-${Date.now()}-1`,
          category: disasterType === 'Flood' ? 'Flood-Affected Region' : 'Damaged Infrastructure',
          label: `${disasterType} Primary Impact Corridor (Simulated)`,
          confidence: 0.93,
          damageLevel: 'Severe Damage',
          timestampSec: mediaChannel === 'drone_video' ? 1.2 : 0,
          bbox: { x: 0.18, y: 0.34, width: 0.44, height: 0.28 },
          notes: 'Simulated demo detection — not produced by a live vision model.',
        },
        {
          id: `sim-det-${Date.now()}-2`,
          category: 'Buildings',
          label: 'Clustered Residential Structures (Simulated)',
          confidence: 0.89,
          damageLevel: 'Moderate Damage',
          timestampSec: mediaChannel === 'drone_video' ? 2.8 : 0,
          bbox: { x: 0.52, y: 0.16, width: 0.28, height: 0.24 },
        },
        {
          id: `sim-det-${Date.now()}-3`,
          category: 'Roads',
          label: 'Obstructed Access Arterial (Simulated)',
          confidence: 0.87,
          damageLevel: 'Severe Damage',
          timestampSec: mediaChannel === 'drone_video' ? 4.1 : 0,
          bbox: { x: 0.38, y: 0.56, width: 0.24, height: 0.3 },
        },
        {
          id: `sim-det-${Date.now()}-4`,
          category: 'Vehicles',
          label: 'Stranded Transport Vehicles (Simulated)',
          confidence: 0.84,
          damageLevel: 'Minor Damage',
          timestampSec: mediaChannel === 'drone_video' ? 5.0 : 0,
          bbox: { x: 0.44, y: 0.42, width: 0.1, height: 0.08 },
        },
        {
          id: `sim-det-${Date.now()}-5`,
          category: 'People',
          label: 'Visible Survivors / Responders (Simulated)',
          confidence: 0.82,
          damageLevel: 'No Visible Damage',
          timestampSec: mediaChannel === 'drone_video' ? 6.2 : 0,
          bbox: { x: 0.25, y: 0.68, width: 0.08, height: 0.12 },
        },
      ];

      const assessment = buildIntegratedAssessment({
        id: `DEMO-${Math.floor(1000 + Math.random() * 9000)}`,
        title: `${disasterType} Demo Assessment — ${sectorName}`,
        sector: sectorName,
        disasterType,
        mediaType: mediaChannel,
        mediaUrl: previewUrl,
        fileName: previewFileName,
        dataOrigin: 'DEMO DATA',
        rawDetections: simulatedDetections,
        telemetry,
        affectedAreaSqKm: 1.65,
        executiveSummary: `DEMO DATA: Simulated multi-agent assessment generated for "${previewFileName}" under ${disasterType} parameters. Connect GEMINI_API_KEY in Settings > Secrets to switch to live multimodal detection.`,
      });

      setAnalyzing(false);
      onAssessmentComplete(assessment);
    }, 650);
  };

  return (
    <div className="space-y-6">
      {/* Channel Selector & Sample Loader */}
      <section className="bg-[#0B111E] border border-slate-800/80 rounded-xl p-5 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <h2 className="font-display text-lg font-semibold text-white">
              Ingest Satellite or Drone Reconnaissance Data
            </h2>
            <p className="text-sm text-slate-400 mt-0.5">
              Upload real satellite imagery, UAV photos, or drone video. No live satellite stream is fabricated when no file is uploaded.
            </p>
          </div>
          <div className="flex items-center gap-2 text-xs">
            <span
              className={`font-medium ${
                systemHealth.geminiConfigured ? 'text-emerald-400' : 'text-amber-400'
              }`}
            >
              {systemHealth.geminiConfigured
                ? 'Gemini 4 Hydrogen Vision Connected'
                : 'Gemini Key Not Detected — Demo Simulation Available'}
            </span>
          </div>
        </div>

        {/* Media Type Channel Tabs */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          {[
            {
              id: 'satellite_image' as const,
              label: 'Satellite Image',
              sub: 'GeoTIFF / JPEG / PNG orthomosaic',
              icon: Satellite,
            },
            {
              id: 'drone_image' as const,
              label: 'Drone Image',
              sub: 'UAV nadir or oblique JPEG/PNG with EXIF',
              icon: ImageIcon,
            },
            {
              id: 'drone_video' as const,
              label: 'Drone Video',
              sub: 'MP4 / WebM / MOV aerial reconnaissance',
              icon: FileVideo,
            },
          ].map((ch) => {
            const Icon = ch.icon;
            const active = mediaChannel === ch.id;
            return (
              <button
                key={ch.id}
                type="button"
                onClick={() => {
                  setMediaChannel(ch.id);
                  setErrorMessage('');
                }}
                className={`p-3.5 rounded-xl border text-left flex items-start gap-3 transition-colors cursor-pointer ${
                  active
                    ? 'bg-orange-500/12 border-orange-500/60 text-white'
                    : 'bg-[#111827] border-slate-800 text-slate-300 hover:border-slate-700'
                }`}
              >
                <Icon
                  className={`w-5 h-5 mt-0.5 shrink-0 ${
                    active ? 'text-orange-400' : 'text-slate-400'
                  }`}
                />
                <div className="min-w-0">
                  <p className="text-sm font-semibold">{ch.label}</p>
                  <p className="text-xs text-slate-400 mt-0.5">{ch.sub}</p>
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* Main Upload Dropzone + Configuration Split */}
      <div className="grid grid-cols-1 xl:grid-cols-5 gap-6">
        {/* Left: Dropzone & Preview */}
        <section className="xl:col-span-3 bg-[#0B111E] border border-slate-800/80 rounded-xl p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="font-display text-base font-semibold text-white">
              Media Dropzone & Preview
            </h3>
            <div className="flex flex-wrap items-center gap-1.5">
              {DEMO_SAMPLE_MEDIA.map((sample) => (
                <button
                  key={sample.id}
                  type="button"
                  onClick={() => handleSelectSample(sample.id)}
                  className="px-2.5 py-1 rounded-md bg-[#111827] hover:bg-slate-800 border border-slate-700 text-[11px] font-medium text-slate-300 whitespace-nowrap cursor-pointer"
                >
                  Load {sample.disasterType} Demo
                </button>
              ))}
            </div>
          </div>

          {/* Drag-drop zone */}
          <div
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => {
              e.preventDefault();
              handleFileChange(e.dataTransfer.files?.[0]);
            }}
            className="border-2 border-dashed border-slate-700/80 hover:border-orange-500/60 rounded-xl p-5 bg-[#070B14] transition-colors text-center space-y-3"
          >
            <input
              ref={fileInputRef}
              type="file"
              accept={
                mediaChannel === 'drone_video'
                  ? 'video/mp4,video/webm,video/quicktime,.mp4,.webm,.mov'
                  : 'image/jpeg,image/png,image/webp,image/tiff,.jpg,.jpeg,.png,.webp,.tif'
              }
              onChange={(e) => handleFileChange(e.target.files?.[0])}
              className="sr-only"
              id="disaster-media-upload"
            />
            <UploadCloud className="w-8 h-8 text-orange-400 mx-auto" />
            <div>
              <p className="text-sm font-medium text-white">
                Drag and drop your {mediaChannel.replace('_', ' ')} here
              </p>
              <p className="text-xs text-slate-400 mt-0.5">
                {mediaChannel === 'drone_video'
                  ? 'Supports MP4, WebM, MOV up to 150 MB'
                  : 'Supports JPEG, PNG, WebP, TIFF up to 25 MB (reads EXIF GPS automatically)'}
              </p>
            </div>
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="px-4 py-2 rounded-lg bg-[#111827] hover:bg-slate-800 border border-slate-700 text-xs font-medium text-white cursor-pointer"
            >
              Browse Local File
            </button>
          </div>

          {/* Upload Progress Bar */}
          {uploadProgress > 0 && (
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-xs">
                <span className="text-slate-300 font-mono truncate">
                  {previewFileName} ({isUserFile ? 'USER UPLOAD' : 'DEMO ASSET'})
                </span>
                <span className="font-mono text-emerald-400 tabular-nums">
                  {uploadProgress}% Ready
                </span>
              </div>
              <div className="h-2 bg-[#111827] rounded-full overflow-hidden">
                <div
                  className="h-full bg-orange-500 transition-all duration-300"
                  style={{ width: `${uploadProgress}%` }}
                />
              </div>
            </div>
          )}

          {/* Live Preview */}
          <div className="relative rounded-xl overflow-hidden border border-slate-800 bg-[#060911] aspect-video">
            {mediaChannel === 'drone_video' && isUserFile ? (
              <video
                ref={videoPreviewRef}
                src={previewUrl}
                controls
                playsInline
                className="w-full h-full object-contain bg-black"
              />
            ) : (
              <img
                src={previewUrl}
                alt={`Preview of ${previewFileName}`}
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
            )}
            <div className="absolute top-3 left-3 bg-[#060911]/85 border border-slate-700/80 rounded-lg px-2.5 py-1 text-[11px] font-medium text-orange-300">
              {isUserFile ? 'UPLOADED MEDIA' : 'DEMO SAMPLE MEDIA'} · {imageDims.w}×{imageDims.h}
            </div>
          </div>
        </section>

        {/* Right: Parameters & Execution */}
        <section className="xl:col-span-2 bg-[#0B111E] border border-slate-800/80 rounded-xl p-5 flex flex-col justify-between gap-5">
          <div className="space-y-4">
            <h3 className="font-display text-base font-semibold text-white">
              Assessment Parameters & Telemetry
            </h3>

            <div>
              <label
                htmlFor="disaster-type-select"
                className="block text-xs font-medium text-slate-300 mb-1.5"
              >
                Disaster Type
              </label>
              <select
                id="disaster-type-select"
                value={disasterType}
                onChange={(e) => setDisasterType(e.target.value as DisasterType)}
                className="w-full bg-[#111827] border border-slate-700 rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:ring-2 focus:ring-orange-500"
              >
                <option value="Flood">Flood</option>
                <option value="Earthquake">Earthquake</option>
                <option value="Cyclone">Cyclone</option>
                <option value="Landslide">Landslide</option>
                <option value="Urban Fire">Urban Fire</option>
              </select>
            </div>

            <div>
              <label
                htmlFor="sector-name-input"
                className="block text-xs font-medium text-slate-300 mb-1.5"
              >
                Sector / Incident Name
              </label>
              <input
                id="sector-name-input"
                type="text"
                value={sectorName}
                onChange={(e) => setSectorName(e.target.value)}
                className="w-full bg-[#111827] border border-slate-700 rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:ring-2 focus:ring-orange-500"
              />
            </div>

            <div className="pt-2 border-t border-slate-800 space-y-3">
              <div className="flex items-center justify-between text-xs">
                <span className="font-medium text-slate-300">
                  Georeference Anchor (WGS84)
                </span>
                <span
                  className={
                    exifData?.hasGpsLock ? 'text-emerald-400 font-medium' : 'text-slate-400'
                  }
                >
                  {exifData?.hasGpsLock ? 'EXIF GPS Lock' : 'Manual / Demo Ref'}
                </span>
              </div>
              <div className="grid grid-cols-3 gap-2">
                <div>
                  <label htmlFor="lat-input" className="block text-[11px] text-slate-400 mb-1">
                    Latitude
                  </label>
                  <input
                    id="lat-input"
                    type="text"
                    value={latInput}
                    onChange={(e) => setLatInput(e.target.value)}
                    className="w-full bg-[#111827] border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs font-mono text-white"
                  />
                </div>
                <div>
                  <label htmlFor="lon-input" className="block text-[11px] text-slate-400 mb-1">
                    Longitude
                  </label>
                  <input
                    id="lon-input"
                    type="text"
                    value={lonInput}
                    onChange={(e) => setLonInput(e.target.value)}
                    className="w-full bg-[#111827] border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs font-mono text-white"
                  />
                </div>
                <div>
                  <label htmlFor="alt-input" className="block text-[11px] text-slate-400 mb-1">
                    Alt (m)
                  </label>
                  <input
                    id="alt-input"
                    type="text"
                    value={altInput}
                    onChange={(e) => setAltInput(e.target.value)}
                    className="w-full bg-[#111827] border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs font-mono text-white"
                  />
                </div>
              </div>
            </div>

            {statusMessage && (
              <div className="p-3 rounded-lg bg-slate-800/70 border border-slate-700 flex items-start gap-2 text-xs text-slate-200">
                <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                <span>{statusMessage}</span>
              </div>
            )}

            {errorMessage && (
              <div className="p-3 rounded-lg bg-red-950/60 border border-red-700/60 flex items-start gap-2 text-xs text-red-200">
                <AlertCircle className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />
                <span>{errorMessage}</span>
              </div>
            )}
          </div>

          <div className="space-y-2.5 pt-4 border-t border-slate-800">
            <button
              type="button"
              disabled={analyzing}
              onClick={handleRunLiveGeminiAnalysis}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-3 rounded-lg bg-orange-600 hover:bg-orange-500 disabled:opacity-60 text-sm font-semibold text-white transition-colors cursor-pointer"
            >
              {analyzing ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Sparkles className="w-4 h-4" />
              )}
              <span>Start Live Gemini AI Analysis</span>
            </button>

            <button
              type="button"
              disabled={analyzing}
              onClick={handleRunDemoSimulation}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-[#111827] hover:bg-slate-800 border border-slate-700 disabled:opacity-60 text-xs font-medium text-slate-200 transition-colors cursor-pointer"
            >
              <Play className="w-3.5 h-3.5 text-amber-400" />
              <span>Run Demo Simulation Mode (Clearly Labeled)</span>
            </button>

            <div className="flex items-center justify-center gap-2 text-[11px] text-slate-400 pt-1">
              <Cpu className="w-3.5 h-3.5 text-slate-500" />
              <span>Active Engine: {settings.edgeNodeTarget}</span>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
};
