import React, { useState } from 'react';
import { jsPDF } from 'jspdf';
import {
  CheckCircle2,
  Download,
  FileJson,
  FileSpreadsheet,
  FileText,
  History,
} from 'lucide-react';
import type { DisasterIncidentAssessment } from '../types/disaster';
import {
  buildDetectionsCsv,
  buildGeoJsonFeatureCollection,
} from '../utils/exportFormats';

interface ReportsPageProps {
  incidents: DisasterIncidentAssessment[];
  activeIncident: DisasterIncidentAssessment;
  onSelectIncident: (id: string) => void;
}

export const ReportsPage: React.FC<ReportsPageProps> = ({
  incidents,
  activeIncident,
  onSelectIncident,
}) => {
  const [exportStatus, setExportStatus] = useState<string>('');

  const triggerDownload = (blob: Blob, fileName: string) => {
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = fileName;
    link.click();
    URL.revokeObjectURL(url);
  };

  const handleExportPdf = () => {
    const doc = new jsPDF({ unit: 'pt', format: 'a4' });
    let y = 48;
    const margin = 44;
    const pageWidth = doc.internal.pageSize.getWidth();
    const maxW = pageWidth - margin * 2;

    const addLine = (text: string, size = 10, bold = false, gap = 15) => {
      if (y > 760) {
        doc.addPage();
        y = 48;
      }
      doc.setFont('helvetica', bold ? 'bold' : 'normal');
      doc.setFontSize(size);
      const wrapped = doc.splitTextToSize(text, maxW);
      doc.text(wrapped, margin, y);
      y += wrapped.length * (size + 3) + (gap - size);
    };

    addLine('DisasterX — Official Disaster Assessment Report', 16, true, 22);
    addLine(
      `Incident: ${activeIncident.title} (${activeIncident.id}) · Origin: ${activeIncident.dataOrigin}`,
      10,
      false,
      16
    );
    addLine(
      `Sector: ${activeIncident.sector} · Type: ${activeIncident.disasterType} · Severity: ${activeIncident.severity} · Timestamp: ${activeIncident.analyzedAt}`,
      10,
      false,
      20
    );

    addLine('1. Disaster Overview', 12, true, 16);
    addLine(activeIncident.executiveSummary, 10, false, 18);

    addLine('2. Georeferencing & Positional Accuracy', 12, true, 16);
    addLine(
      `Coordinates: ${activeIncident.georeferencing.latitude.toFixed(6)}, ${activeIncident.georeferencing.longitude.toFixed(6)} | Altitude: ${activeIncident.georeferencing.altitudeMeters}m | Mean Positional Error: ${activeIncident.georeferencing.meanPositionalErrorM}m (Target <= ${activeIncident.georeferencing.targetErrorThresholdM}m)`,
      10,
      false,
      18
    );

    addLine('3. Damage Assessment Breakdown', 12, true, 16);
    addLine(
      `Severe: ${activeIncident.damageBreakdown.severe} | Moderate: ${activeIncident.damageBreakdown.moderate} | Minor: ${activeIncident.damageBreakdown.minor} | No Visible Damage: ${activeIncident.damageBreakdown.noVisible}`,
      10,
      false,
      18
    );

    addLine('4. Detected Objects & Coordinates', 12, true, 16);
    for (const det of activeIncident.detections) {
      addLine(
        `- [${det.category}] ${det.label} | Conf: ${Math.round(det.confidence * 100)}% | Damage: ${det.damageLevel} | Geo: ${det.latitude?.toFixed(5) ?? 'N/A'}, ${det.longitude?.toFixed(5) ?? 'N/A'}`,
        9,
        false,
        13
      );
    }

    y += 6;
    addLine('5. Priority Emergency Response Recommendations (Decision Support)', 12, true, 16);
    for (const rec of activeIncident.recommendations) {
      addLine(
        `Priority #${rec.priorityRank} (${rec.zoneName}, Score ${rec.priorityScore}/100): ${rec.suggestedAction} | Facility: ${rec.nearestAccessibleFacility} (${rec.facilityDistanceKm} km) | Approval: ${rec.approvalStatus}`,
        9,
        false,
        14
      );
    }

    doc.save(`${activeIncident.id}_assessment_report.pdf`);
    setExportStatus(`Exported PDF report for ${activeIncident.id}`);
  };

  const handleExportCsv = () => {
    const csv = buildDetectionsCsv(activeIncident);
    triggerDownload(
      new Blob([csv], { type: 'text/csv;charset=utf-8' }),
      `${activeIncident.id}_detections.csv`
    );
    setExportStatus(`Exported CSV detection records for ${activeIncident.id}`);
  };

  const handleExportGeoJson = () => {
    const geojson = buildGeoJsonFeatureCollection(activeIncident);
    triggerDownload(
      new Blob([JSON.stringify(geojson, null, 2)], {
        type: 'application/geo+json',
      }),
      `${activeIncident.id}_geospatial.geojson`
    );
    setExportStatus(`Exported RFC 7946 GeoJSON for ${activeIncident.id}`);
  };

  return (
    <div className="space-y-6">
      {/* Export Toolbar */}
      <section className="bg-[#0B111E] border border-slate-800/80 rounded-xl p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-lg font-semibold text-white">
            Assessment Reports & Geospatial Exports
          </h2>
          <p className="text-sm text-slate-400 mt-0.5">
            Generate structured command briefings in PDF format or export georeferenced detections as CSV and GeoJSON.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={handleExportPdf}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-orange-600 hover:bg-orange-500 text-xs sm:text-sm font-medium text-white cursor-pointer"
          >
            <FileText className="w-4 h-4" />
            <span>Export PDF Report</span>
          </button>
          <button
            type="button"
            onClick={handleExportCsv}
            className="inline-flex items-center gap-2 px-3.5 py-2.5 rounded-lg bg-[#111827] hover:bg-slate-800 border border-slate-700 text-xs sm:text-sm font-medium text-slate-200 cursor-pointer"
          >
            <FileSpreadsheet className="w-4 h-4 text-emerald-400" />
            <span>Export CSV</span>
          </button>
          <button
            type="button"
            onClick={handleExportGeoJson}
            className="inline-flex items-center gap-2 px-3.5 py-2.5 rounded-lg bg-[#111827] hover:bg-slate-800 border border-slate-700 text-xs sm:text-sm font-medium text-slate-200 cursor-pointer"
          >
            <FileJson className="w-4 h-4 text-sky-400" />
            <span>Export GeoJSON</span>
          </button>
        </div>
      </section>

      {exportStatus && (
        <div className="bg-[#0B111E] border border-emerald-700/50 rounded-xl px-4 py-3 flex items-center gap-2 text-xs text-emerald-300">
          <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
          <span>{exportStatus}</span>
        </div>
      )}

      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
        {/* Left: Structured Report Preview */}
        <article className="xl:col-span-2 bg-[#0B111E] border border-slate-800/80 rounded-xl p-6 space-y-5">
          <div className="pb-4 border-b border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <p className="text-xs font-semibold text-orange-400">
                {activeIncident.dataOrigin} · {activeIncident.id}
              </p>
              <h3 className="font-display text-xl font-bold text-white mt-0.5">
                {activeIncident.title}
              </h3>
            </div>
            <span className="font-mono text-xs text-slate-400">
              {activeIncident.analyzedAt}
            </span>
          </div>

          <section className="space-y-1.5">
            <h4 className="font-display text-sm font-semibold text-white">
              1. Disaster Overview
            </h4>
            <p className="text-sm text-slate-300 leading-relaxed">
              {activeIncident.executiveSummary}
            </p>
          </section>

          <section className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-1">
            <div className="bg-[#111827] p-3 rounded-lg">
              <p className="text-[11px] text-slate-400">Affected Area</p>
              <p className="font-mono text-base font-semibold text-white tabular-nums mt-0.5">
                {activeIncident.affectedAreaSqKm} km²
              </p>
            </div>
            <div className="bg-[#111827] p-3 rounded-lg">
              <p className="text-[11px] text-slate-400">Detected Objects</p>
              <p className="font-mono text-base font-semibold text-white tabular-nums mt-0.5">
                {activeIncident.detections.length}
              </p>
            </div>
            <div className="bg-[#111827] p-3 rounded-lg">
              <p className="text-[11px] text-slate-400">Severe Damage</p>
              <p className="font-mono text-base font-semibold text-red-400 tabular-nums mt-0.5">
                {activeIncident.damageBreakdown.severe}
              </p>
            </div>
            <div className="bg-[#111827] p-3 rounded-lg">
              <p className="text-[11px] text-slate-400">Mean Geo Error</p>
              <p className="font-mono text-base font-semibold text-emerald-400 tabular-nums mt-0.5">
                {activeIncident.georeferencing.meanPositionalErrorM} m
              </p>
            </div>
          </section>

          <section className="space-y-2">
            <h4 className="font-display text-sm font-semibold text-white">
              2. Affected Geographical Locations & Detections
            </h4>
            <div className="overflow-x-auto border border-slate-800 rounded-lg">
              <table className="w-full text-left border-collapse text-xs">
                <thead className="bg-[#111827] text-slate-400">
                  <tr>
                    <th className="py-2 px-3 font-medium">Object</th>
                    <th className="py-2 px-3 font-medium">Category</th>
                    <th className="py-2 px-3 font-medium">Damage</th>
                    <th className="py-2 px-3 font-medium">Coordinates</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/70">
                  {activeIncident.detections.map((d) => (
                    <tr key={d.id}>
                      <td className="py-2 px-3 text-white font-medium">{d.label}</td>
                      <td className="py-2 px-3 text-slate-300">{d.category}</td>
                      <td className="py-2 px-3 text-orange-300">{d.damageLevel}</td>
                      <td className="py-2 px-3 font-mono text-slate-400 tabular-nums">
                        {d.latitude?.toFixed(5)}, {d.longitude?.toFixed(5)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          <section className="space-y-2">
            <h4 className="font-display text-sm font-semibold text-white">
              3. Priority Areas & Response Recommendations
            </h4>
            <div className="space-y-2">
              {activeIncident.recommendations.map((rec) => (
                <div
                  key={rec.id}
                  className="bg-[#111827] border border-slate-800 rounded-lg p-3 text-xs space-y-1"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-white">
                      #{rec.priorityRank} {rec.zoneName}
                    </span>
                    <span className="text-amber-300 font-medium">
                      {rec.approvalStatus}
                    </span>
                  </div>
                  <p className="text-slate-300">{rec.suggestedAction}</p>
                </div>
              ))}
            </div>
          </section>
        </article>

        {/* Right: Assessment History */}
        <aside className="bg-[#0B111E] border border-slate-800/80 rounded-xl p-5 flex flex-col gap-3">
          <div className="flex items-center gap-2 pb-3 border-b border-slate-800">
            <History className="w-4 h-4 text-orange-400" />
            <h3 className="font-display text-base font-semibold text-white">
              Assessment History
            </h3>
          </div>
          <div className="space-y-2.5">
            {incidents.map((inc) => {
              const active = inc.id === activeIncident.id;
              return (
                <button
                  key={inc.id}
                  type="button"
                  onClick={() => onSelectIncident(inc.id)}
                  className={`w-full text-left p-3 rounded-lg border transition-colors cursor-pointer ${
                    active
                      ? 'bg-slate-800/90 border-orange-500/70'
                      : 'bg-[#111827] border-slate-800 hover:border-slate-700'
                  }`}
                >
                  <div className="flex items-center justify-between text-[11px] mb-1">
                    <span className="font-mono text-orange-400">{inc.id}</span>
                    <span className="text-slate-400">{inc.dataOrigin}</span>
                  </div>
                  <p className="text-xs font-semibold text-white">{inc.title}</p>
                  <p className="text-[11px] text-slate-400 mt-0.5">
                    {inc.sector} · {inc.detections.length} objects · {inc.severity}
                  </p>
                </button>
              );
            })}
          </div>
          <div className="mt-auto pt-3 border-t border-slate-800 text-[11px] text-slate-400 flex items-center gap-1.5">
            <Download className="w-3.5 h-3.5 text-slate-500" />
            <span>Select any historical incident to preview or export.</span>
          </div>
        </aside>
      </div>
    </div>
  );
};
