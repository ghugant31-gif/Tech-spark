import React, { useState } from 'react';
import { Eye, Filter, MapPin, Radio } from 'lucide-react';
import type {
  DisasterIncidentAssessment,
  DisasterType,
  PageId,
} from '../types/disaster';

interface MonitoringPageProps {
  incidents: DisasterIncidentAssessment[];
  activeIncidentId: string;
  onSelectIncident: (id: string) => void;
  onNavigate: (page: PageId) => void;
}

export const MonitoringPage: React.FC<MonitoringPageProps> = ({
  incidents,
  activeIncidentId,
  onSelectIncident,
  onNavigate,
}) => {
  const [typeFilter, setTypeFilter] = useState<'All' | DisasterType>('All');

  const filtered = incidents.filter(
    (inc) => typeFilter === 'All' || inc.disasterType === typeFilter
  );

  return (
    <div className="space-y-6">
      <section className="bg-[#0B111E] border border-slate-800/80 rounded-xl p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-lg font-semibold text-white">
            Multi-Sector Disaster Monitoring
          </h2>
          <p className="text-sm text-slate-400 mt-1">
            Monitor active assessment feeds across flood, earthquake, and cyclone corridors. Demo datasets are explicitly labeled; real satellite or drone frames appear only after upload.
          </p>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <Filter className="w-4 h-4 text-slate-400" />
          {(['All', 'Flood', 'Earthquake', 'Cyclone', 'Landslide', 'Urban Fire'] as const).map(
            (dtype) => (
              <button
                key={dtype}
                type="button"
                onClick={() => setTypeFilter(dtype)}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors whitespace-nowrap cursor-pointer ${
                  typeFilter === dtype
                    ? 'bg-orange-600 text-white border-orange-500'
                    : 'bg-[#111827] text-slate-300 border-slate-800 hover:border-slate-700'
                }`}
              >
                {dtype}
              </button>
            )
          )}
        </div>
      </section>

      {filtered.length === 0 ? (
        <div className="bg-[#0B111E] border border-slate-800/80 rounded-xl p-10 text-center space-y-3">
          <p className="text-sm text-slate-300">
            No active monitoring feeds match the "{typeFilter}" disaster filter.
          </p>
          <button
            type="button"
            onClick={() => onNavigate('upload')}
            className="px-4 py-2 rounded-lg bg-orange-600 hover:bg-orange-500 text-xs font-medium text-white cursor-pointer"
          >
            Upload New Imagery for {typeFilter}
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
          {filtered.map((inc) => {
            const isSelected = inc.id === activeIncidentId;
            return (
              <article
                key={inc.id}
                className={`bg-[#0B111E] border rounded-xl overflow-hidden flex flex-col transition-colors ${
                  isSelected ? 'border-orange-500/70' : 'border-slate-800/80'
                }`}
              >
                <div className="relative aspect-video bg-[#070B14] overflow-hidden">
                  {inc.mediaType === 'drone_video' ? (
                    <video
                      src={inc.mediaUrl}
                      muted
                      playsInline
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <img
                      src={inc.mediaUrl}
                      alt={inc.title}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                  )}
                  <div className="absolute inset-x-0 bottom-0 h-20 bg-gradient-to-t from-black/90 via-black/45 to-transparent" />
                  <div className="absolute bottom-3 left-3 right-3 flex items-center justify-between gap-2 text-xs">
                    <span className="font-semibold text-orange-300">
                      {inc.dataOrigin}
                    </span>
                    <span className="font-mono text-slate-200 tabular-nums">
                      {inc.georeferencing.latitude.toFixed(4)}, {inc.georeferencing.longitude.toFixed(4)}
                    </span>
                  </div>
                </div>

                <div className="p-4 flex-1 flex flex-col justify-between gap-4">
                  <div className="space-y-2">
                    <div className="flex items-center justify-between gap-2 text-xs text-slate-400">
                      <span className="inline-flex items-center gap-1">
                        <Radio className="w-3.5 h-3.5 text-orange-400" />
                        <span>{inc.sector}</span>
                      </span>
                      <span className="font-semibold text-red-400">{inc.severity}</span>
                    </div>
                    <h3 className="font-display text-base font-semibold text-white">
                      {inc.title}
                    </h3>
                    <p className="text-xs text-slate-400 leading-relaxed line-clamp-3">
                      {inc.executiveSummary}
                    </p>
                  </div>

                  <div className="space-y-3 pt-3 border-t border-slate-800/80">
                    <div className="grid grid-cols-3 gap-2 text-center">
                      <div className="bg-[#111827] rounded-lg py-2 px-1">
                        <p className="text-[11px] text-slate-400">People</p>
                        <p className="font-mono text-sm font-semibold text-white tabular-nums">
                          {inc.detectedPeopleCount}
                        </p>
                      </div>
                      <div className="bg-[#111827] rounded-lg py-2 px-1">
                        <p className="text-[11px] text-slate-400">Damaged</p>
                        <p className="font-mono text-sm font-semibold text-red-400 tabular-nums">
                          {inc.damagedBuildingsCount}
                        </p>
                      </div>
                      <div className="bg-[#111827] rounded-lg py-2 px-1">
                        <p className="text-[11px] text-slate-400">Geo Err</p>
                        <p className="font-mono text-sm font-semibold text-emerald-400 tabular-nums">
                          {inc.georeferencing.meanPositionalErrorM}m
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          onSelectIncident(inc.id);
                          onNavigate('detection');
                        }}
                        className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-orange-600 hover:bg-orange-500 text-xs font-medium text-white transition-colors cursor-pointer"
                      >
                        <Eye className="w-3.5 h-3.5" />
                        <span>Inspect Pipeline</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          onSelectIncident(inc.id);
                          onNavigate('map');
                        }}
                        className="px-3 py-2 rounded-lg bg-[#111827] hover:bg-slate-800 border border-slate-700 text-xs font-medium text-slate-200 cursor-pointer"
                        aria-label={`Locate ${inc.sector} on map`}
                      >
                        <MapPin className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
};
