import React from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Building2,
  Car,
  Compass,
  Map as MapIcon,
  ShieldCheck,
  Users,
} from 'lucide-react';
import type {
  DisasterIncidentAssessment,
  PageId,
  SeverityRating,
} from '../types/disaster';
import { TacticalMapView } from './TacticalMapView';

interface DashboardPageProps {
  incidents: DisasterIncidentAssessment[];
  activeIncident: DisasterIncidentAssessment;
  onSelectIncident: (id: string) => void;
  onNavigate: (page: PageId) => void;
}

const SEVERITY_TEXT_COLORS: Record<SeverityRating, string> = {
  Low: 'text-emerald-400',
  Moderate: 'text-amber-400',
  High: 'text-orange-400',
  Critical: 'text-red-400',
};

export const DashboardPage: React.FC<DashboardPageProps> = ({
  incidents,
  activeIncident,
  onSelectIncident,
  onNavigate,
}) => {
  const totalAffectedArea = incidents.reduce((sum, i) => sum + i.affectedAreaSqKm, 0);
  const totalPeople = incidents.reduce((sum, i) => sum + i.detectedPeopleCount, 0);
  const totalBuildings = incidents.reduce((sum, i) => sum + i.damagedBuildingsCount, 0);
  const totalVehicles = incidents.reduce((sum, i) => sum + i.affectedVehiclesCount, 0);
  const totalResources = incidents.reduce((sum, i) => sum + i.availableResourcesCount, 0);
  const totalAlerts = incidents.reduce((sum, i) => sum + i.activeAlertsCount, 0);

  const severityCounts = {
    Critical: incidents.filter((i) => i.severity === 'Critical').length,
    High: incidents.filter((i) => i.severity === 'High').length,
    Moderate: incidents.filter((i) => i.severity === 'Moderate').length,
    Low: incidents.filter((i) => i.severity === 'Low').length,
  };

  const damageTotals = incidents.reduce(
    (acc, inc) => ({
      severe: acc.severe + inc.damageBreakdown.severe,
      moderate: acc.moderate + inc.damageBreakdown.moderate,
      minor: acc.minor + inc.damageBreakdown.minor,
      noVisible: acc.noVisible + inc.damageBreakdown.noVisible,
    }),
    { severe: 0, moderate: 0, minor: 0, noVisible: 0 }
  );
  const maxDamageCount = Math.max(
    1,
    damageTotals.severe,
    damageTotals.moderate,
    damageTotals.minor,
    damageTotals.noVisible
  );

  const kpis = [
    {
      label: 'Affected Areas',
      value: `${totalAffectedArea.toFixed(2)} km²`,
      sub: `${incidents.length} monitored sectors`,
      icon: Compass,
      accent: 'text-orange-400',
    },
    {
      label: 'Detected People',
      value: String(totalPeople),
      sub: 'Localized across imagery',
      icon: Users,
      accent: 'text-amber-400',
    },
    {
      label: 'Damaged Buildings',
      value: String(totalBuildings),
      sub: `${damageTotals.severe} severe structural`,
      icon: Building2,
      accent: 'text-red-400',
    },
    {
      label: 'Affected Vehicles',
      value: String(totalVehicles),
      sub: 'Stranded or obstructed',
      icon: Car,
      accent: 'text-orange-300',
    },
    {
      label: 'Emergency Resources',
      value: String(totalResources),
      sub: 'Staged units & relief kits',
      icon: ShieldCheck,
      accent: 'text-emerald-400',
    },
    {
      label: 'Active Disaster Alerts',
      value: String(totalAlerts),
      sub: `${severityCounts.Critical} critical sector(s)`,
      icon: AlertTriangle,
      accent: 'text-red-400',
    },
  ];

  return (
    <div className="space-y-6">
      {/* Operational Overview Banner */}
      <section className="bg-[#0B111E] border border-slate-800/80 rounded-xl p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="space-y-1 max-w-2xl">
          <div className="flex flex-wrap items-center gap-2 text-xs text-slate-400">
            <span className="font-semibold text-orange-400">
              {activeIncident.dataOrigin}
            </span>
            <span aria-hidden="true">·</span>
            <span>Active Sector: {activeIncident.sector}</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono tabular-nums">
              Mean Error: {activeIncident.georeferencing.meanPositionalErrorM}m (Target ≤ 10m)
            </span>
          </div>
          <h2 className="font-display text-xl sm:text-2xl font-semibold text-white text-balance">
            Integrated Satellite & Drone Emergency Assessment
          </h2>
          <p className="text-sm text-slate-300 leading-relaxed">
            {activeIncident.executiveSummary}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={() => onNavigate('agents')}
            className="px-4 py-2.5 rounded-lg bg-[#111827] hover:bg-slate-800 border border-slate-700 text-xs sm:text-sm font-medium text-white transition-colors whitespace-nowrap cursor-pointer"
          >
            Inspect 6-Agent Workflow
          </button>
          <button
            type="button"
            onClick={() => onNavigate('response')}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-lg bg-red-600 hover:bg-red-500 text-xs sm:text-sm font-medium text-white transition-colors whitespace-nowrap cursor-pointer"
          >
            <span>Review Response Plans</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      </section>

      {/* 6 KPI Metric Strip */}
      <section aria-label="Key Disaster Indicators" className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-3.5">
        {kpis.map((kpi) => {
          const Icon = kpi.icon;
          return (
            <div
              key={kpi.label}
              className="bg-[#0B111E] border border-slate-800/80 rounded-xl p-4 flex flex-col justify-between gap-2"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-medium text-slate-400">
                  {kpi.label}
                </span>
                <Icon className={`w-4 h-4 ${kpi.accent} shrink-0`} />
              </div>
              <div>
                <p className="font-display text-2xl font-bold text-white tabular-nums">
                  {kpi.value}
                </p>
                <p className="text-xs text-slate-400 mt-0.5 truncate">{kpi.sub}</p>
              </div>
            </div>
          );
        })}
      </section>

      {/* Map Preview + Severity & Infrastructure Breakdown */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6 items-stretch">
        {/* Live-Style Monitoring Map Preview */}
        <section className="xl:col-span-2 bg-[#0B111E] border border-slate-800/80 rounded-xl p-4 flex flex-col gap-3">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h3 className="font-display text-base font-semibold text-white">
                Disaster Monitoring Map Preview
              </h3>
              <p className="text-xs text-slate-400">
                {activeIncident.dataOrigin} · {activeIncident.sector} · Click any marker for telemetry
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('map')}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#111827] hover:bg-slate-800 border border-slate-700 text-xs font-medium text-slate-200 whitespace-nowrap cursor-pointer"
            >
              <MapIcon className="w-3.5 h-3.5 text-orange-400" />
              <span>Full Map</span>
            </button>
          </div>

          <TacticalMapView
            features={activeIncident.mapFeatures}
            centerLat={activeIncident.georeferencing.latitude}
            centerLon={activeIncident.georeferencing.longitude}
            heightClass="h-[340px]"
            compact
            dataOriginLabel={activeIncident.dataOrigin}
          />
        </section>

        {/* Severity Levels & Damage Distribution */}
        <section className="bg-[#0B111E] border border-slate-800/80 rounded-xl p-4 flex flex-col justify-between gap-5">
          <div>
            <h3 className="font-display text-base font-semibold text-white">
              Disaster Severity & Damage Levels
            </h3>
            <p className="text-xs text-slate-400 mt-0.5">
              Aggregated infrastructure classifications across {incidents.length} sector(s)
            </p>

            {/* Custom SVG Bar Breakdown */}
            <div className="mt-5 space-y-3.5">
              {[
                { label: 'Severe Damage', count: damageTotals.severe, color: '#EF4444' },
                { label: 'Moderate Damage', count: damageTotals.moderate, color: '#F97316' },
                { label: 'Minor Damage', count: damageTotals.minor, color: '#F59E0B' },
                { label: 'No Visible Damage', count: damageTotals.noVisible, color: '#10B981' },
              ].map((tier) => {
                const widthPct = Math.round((tier.count / maxDamageCount) * 100);
                return (
                  <div key={tier.label} className="space-y-1.5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-slate-300 font-medium">{tier.label}</span>
                      <span className="font-mono text-white tabular-nums">
                        {tier.count} objects
                      </span>
                    </div>
                    <div className="h-2.5 w-full bg-[#111827] rounded-full overflow-hidden border border-slate-800">
                      <div
                        className="h-full rounded-full transition-all duration-300"
                        style={{ width: `${widthPct}%`, backgroundColor: tier.color }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Sector Severity Summary */}
          <div className="pt-4 border-t border-slate-800 space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-300">
                Active Sector Severity Levels
              </span>
              <button
                type="button"
                onClick={() => onNavigate('damage')}
                className="text-xs text-orange-400 hover:text-orange-300 font-medium cursor-pointer"
              >
                Damage Breakdown →
              </button>
            </div>
            <div className="divide-y divide-slate-800/70">
              {incidents.map((inc) => (
                <button
                  key={inc.id}
                  type="button"
                  onClick={() => onSelectIncident(inc.id)}
                  className="w-full py-2 flex items-center justify-between gap-2 text-left hover:bg-slate-800/30 rounded px-1.5 transition-colors cursor-pointer"
                >
                  <div className="min-w-0">
                    <p className="text-xs font-medium text-white truncate">
                      {inc.sector}
                    </p>
                    <p className="text-[11px] text-slate-400">
                      {inc.disasterType} · {inc.dataOrigin}
                    </p>
                  </div>
                  <span
                    className={`text-xs font-semibold whitespace-nowrap ${
                      SEVERITY_TEXT_COLORS[inc.severity]
                    }`}
                  >
                    {inc.severity}
                  </span>
                </button>
              ))}
            </div>
          </div>
        </section>
      </div>

      {/* Recent AI Analysis Activities & Active Alerts */}
      <section className="bg-[#0B111E] border border-slate-800/80 rounded-xl p-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 mb-3 border-b border-slate-800">
          <div>
            <h3 className="font-display text-base font-semibold text-white">
              Recent AI Analysis Activities
            </h3>
            <p className="text-xs text-slate-400">
              End-to-end assessments linking imagery, georeferencing, and response planning
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('reports')}
            className="text-xs font-medium text-orange-400 hover:text-orange-300 whitespace-nowrap cursor-pointer"
          >
            View Reports & Exports →
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="border-b border-slate-800 text-xs text-slate-400">
                <th className="py-2.5 pr-4 font-medium">Incident</th>
                <th className="py-2.5 pr-4 font-medium">Disaster</th>
                <th className="py-2.5 pr-4 font-medium">Data Origin</th>
                <th className="py-2.5 pr-4 font-medium text-right">Detections</th>
                <th className="py-2.5 pr-4 font-medium text-right">Mean Error</th>
                <th className="py-2.5 pr-4 font-medium">Severity</th>
                <th className="py-2.5 font-medium text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/60">
              {incidents.map((inc) => (
                <tr key={inc.id} className="hover:bg-slate-800/25">
                  <td className="py-3 pr-4">
                    <p className="font-medium text-white">{inc.title}</p>
                    <p className="text-xs text-slate-400 font-mono">
                      {inc.id} · {inc.fileName}
                    </p>
                  </td>
                  <td className="py-3 pr-4 text-slate-300">{inc.disasterType}</td>
                  <td className="py-3 pr-4 text-xs font-medium text-orange-400">
                    {inc.dataOrigin}
                  </td>
                  <td className="py-3 pr-4 text-right font-mono tabular-nums text-slate-200">
                    {inc.detections.length}
                  </td>
                  <td className="py-3 pr-4 text-right font-mono tabular-nums text-emerald-400">
                    {inc.georeferencing.meanPositionalErrorM}m
                  </td>
                  <td className={`py-3 pr-4 font-semibold ${SEVERITY_TEXT_COLORS[inc.severity]}`}>
                    {inc.severity}
                  </td>
                  <td className="py-3 text-right">
                    <button
                      type="button"
                      onClick={() => {
                        onSelectIncident(inc.id);
                        onNavigate('detection');
                      }}
                      className="px-3 py-1.5 rounded-lg bg-[#111827] hover:bg-slate-800 border border-slate-700 text-xs font-medium text-white whitespace-nowrap cursor-pointer"
                    >
                      Open Detections
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
};
