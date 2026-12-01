import test from 'node:test';
import assert from 'node:assert/strict';
import {
  attachGeoCoordinatesToDetections,
  computeGroundSwathMeters,
  evaluatePositionalAccuracy,
  haversineDistanceKm,
  projectNormalizedPixelToGeo,
} from './georeferencing';
import { parseJpegExifMetadata } from './exifParser';
import {
  buildDetectionsCsv,
  buildGeoJsonFeatureCollection,
  validateMediaFile,
} from './exportFormats';
import { createInitialDemoIncidents } from '../data/demoDataset';
import type { GeoreferenceTelemetry } from '../types/disaster';

const sampleTelemetry: GeoreferenceTelemetry = {
  origin: 'SIMULATED_DEMO',
  latitude: 13.0475,
  longitude: 80.2518,
  altitudeMeters: 120,
  gnssSystem: 'RTK-GNSS',
  satellitesLocked: 16,
  hdop: 0.8,
  cameraYawDeg: 0,
  cameraPitchDeg: 0,
  cameraRollDeg: 0,
  focalLengthMm: 24,
  sensorWidthMm: 23.5,
  sensorHeightMm: 15.6,
  imageWidthPx: 1920,
  imageHeightPx: 1080,
  gsdCmPerPx: 6.1,
  capturedAt: '2026-11-30T14:22:10Z',
  meanPositionalErrorM: 0,
  rmsePositionalErrorM: 0,
  maxPositionalErrorM: 0,
  targetErrorThresholdM: 10,
  accuracyNotes: 'Test telemetry',
};

test('center pixel projects accurately back to sensor nadir coordinate', () => {
  const projected = projectNormalizedPixelToGeo(0.5, 0.5, sampleTelemetry);
  assert.equal(projected.latitude, sampleTelemetry.latitude);
  assert.equal(projected.longitude, sampleTelemetry.longitude);
  assert.ok(projected.estimatedErrorM <= 10, 'Center error should be <= 10m');
});

test('ground swath and GSD compute positive finite dimensions', () => {
  const swath = computeGroundSwathMeters(sampleTelemetry);
  assert.ok(swath.widthM > 100);
  assert.ok(swath.heightM > 60);
  assert.ok(swath.gsdCmPerPx > 0);
});

test('positional accuracy evaluator validates <= 10m project target', () => {
  const passEval = evaluatePositionalAccuracy([3.2, 4.5, 5.1, 6.0], 10);
  assert.equal(passEval.meetsTarget, true);
  assert.equal(passEval.grade, 'High Precision');

  const failEval = evaluatePositionalAccuracy([11.2, 13.4, 15.0], 10);
  assert.equal(failEval.meetsTarget, false);
  assert.equal(failEval.grade, 'Needs Calibration');
});

test('haversine distance computes realistic km spacing', () => {
  const dist = haversineDistanceKm(13.0475, 80.2518, 13.056, 80.2426);
  assert.ok(dist > 1.0 && dist < 2.0);
});

test('EXIF parser safely returns null on non-JPEG buffers', () => {
  const buf = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]).buffer;
  assert.equal(parseJpegExifMetadata(buf), null);
});

test('media file validator enforces channel MIME types and size limits', () => {
  const validImg = validateMediaFile(
    { name: 'frame.jpg', type: 'image/jpeg', size: 1024 * 500 },
    'drone_image'
  );
  assert.equal(validImg.valid, true);

  const wrongChannel = validateMediaFile(
    { name: 'clip.mp4', type: 'video/mp4', size: 1024 * 500 },
    'satellite_image'
  );
  assert.equal(wrongChannel.valid, false);

  const validVideo = validateMediaFile(
    { name: 'flight.mp4', type: 'video/mp4', size: 1024 * 1024 * 10 },
    'drone_video'
  );
  assert.equal(validVideo.valid, true);
});

test('demo incidents integrate detections, georeferencing, 6 agents, and exports cleanly', () => {
  const incidents = createInitialDemoIncidents();
  assert.equal(incidents.length, 3);

  const flood = incidents[0];
  assert.equal(flood.agentPipeline.length, 6);
  assert.ok(flood.recommendations.length >= 2);
  assert.ok(flood.georeferencing.meanPositionalErrorM <= 10);

  const csv = buildDetectionsCsv(flood);
  assert.ok(csv.includes('detection_id,incident_id,data_origin'));
  assert.ok(csv.includes(flood.id));

  const geojson = buildGeoJsonFeatureCollection(flood) as {
    type: string;
    features: unknown[];
  };
  assert.equal(geojson.type, 'FeatureCollection');
  assert.ok(geojson.features.length >= flood.detections.length);

  const attached = attachGeoCoordinatesToDetections(flood.detections, sampleTelemetry);
  assert.equal(attached.length, flood.detections.length);
});
