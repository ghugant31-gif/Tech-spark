import React, { useEffect, useMemo, useRef, useState } from 'react';
import L from 'leaflet';
import { Crosshair, MapPin, Search } from 'lucide-react';
import type { MapFeature, MapFeatureCategory } from '../types/disaster';

export const MAP_CATEGORY_META: Record<
  MapFeatureCategory,
  { label: string; color: string; shortLabel: string }
> = {
  affected_area: { label: 'Affected Areas', color: '#F97316', shortLabel: 'Zone' },
  detected_person: { label: 'Detected People', color: '#FBBF24', shortLabel: 'Person' },
  damaged_building: { label: 'Damaged Buildings', color: '#EF4444', shortLabel: 'Building' },
  blocked_road: { label: 'Blocked Roads', color: '#FB7185', shortLabel: 'Road' },
  hospital: { label: 'Hospitals', color: '#10B981', shortLabel: 'Hospital' },
  shelter: { label: 'Emergency Shelters', color: '#38BDF8', shortLabel: 'Shelter' },
  relief_centre: { label: 'Relief Centres', color: '#A78BFA', shortLabel: 'Relief' },
  emergency_resource: { label: 'Emergency Resources', color: '#F59E0B', shortLabel: 'Unit' },
};

interface TacticalMapViewProps {
  features: MapFeature[];
  centerLat: number;
  centerLon: number;
  heightClass?: string;
  compact?: boolean;
  dataOriginLabel: string;
}

export const TacticalMapView: React.FC<TacticalMapViewProps> = ({
  features,
  centerLat,
  centerLon,
  heightClass = 'h-[520px]',
  compact = false,
  dataOriginLabel,
}) => {
  const mapContainerRef = useRef<HTMLDivElement | null>(null);
  const mapInstanceRef = useRef<L.Map | null>(null);
  const layerGroupRef = useRef<L.LayerGroup | null>(null);
  const tileLayerRef = useRef<L.TileLayer | null>(null);

  const [basemapMode, setBasemapMode] = useState<'tactical' | 'satellite'>('tactical');
  const [searchQuery, setSearchQuery] = useState('');
  const [activeCategories, setActiveCategories] = useState<Set<MapFeatureCategory>>(
    () => new Set(Object.keys(MAP_CATEGORY_META) as MapFeatureCategory[])
  );
  const [selectedFeatureId, setSelectedFeatureId] = useState<string | null>(null);

  const filteredFeatures = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return features.filter((f) => {
      if (!activeCategories.has(f.category)) return false;
      if (!q) return true;
      return (
        f.name.toLowerCase().includes(q) ||
        f.description.toLowerCase().includes(q) ||
        f.status.toLowerCase().includes(q) ||
        MAP_CATEGORY_META[f.category].label.toLowerCase().includes(q)
      );
    });
  }, [features, activeCategories, searchQuery]);

  const toggleCategory = (cat: MapFeatureCategory) => {
    setActiveCategories((prev) => {
      const next = new Set(prev);
      if (next.has(cat)) next.delete(cat);
      else next.add(cat);
      return next;
    });
  };

  useEffect(() => {
    if (!mapContainerRef.current || mapInstanceRef.current) return;

    const map = L.map(mapContainerRef.current, {
      center: [centerLat, centerLon],
      zoom: compact ? 14 : 15,
      zoomControl: true,
      attributionControl: true,
    });

    const osmLayer = L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors',
      maxZoom: 19,
    }).addTo(map);

    const group = L.layerGroup().addTo(map);
    mapInstanceRef.current = map;
    layerGroupRef.current = group;
    tileLayerRef.current = osmLayer;

    return () => {
      map.remove();
      mapInstanceRef.current = null;
      layerGroupRef.current = null;
      tileLayerRef.current = null;
    };
  }, []);

  useEffect(() => {
    const map = mapInstanceRef.current;
    if (!map) return;
    if (tileLayerRef.current) {
      map.removeLayer(tileLayerRef.current);
    }
    const nextLayer =
      basemapMode === 'satellite'
        ? L.tileLayer(
            'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
            {
              attribution: 'Tiles &copy; Esri',
              maxZoom: 19,
            }
          )
        : L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
            attribution: '&copy; OpenStreetMap contributors',
            maxZoom: 19,
          });
    nextLayer.addTo(map);
    tileLayerRef.current = nextLayer;
  }, [basemapMode]);

  useEffect(() => {
    const map = mapInstanceRef.current;
    if (!map) return;
    map.setView([centerLat, centerLon], compact ? 14 : 15, { animate: true });
  }, [centerLat, centerLon, compact]);

  useEffect(() => {
    const group = layerGroupRef.current;
    const map = mapInstanceRef.current;
    if (!group || !map) return;

    group.clearLayers();

    for (const f of filteredFeatures) {
      const meta = MAP_CATEGORY_META[f.category];
      const popupHtml = `
        <div style="min-width:200px;font-family:DM Sans,sans-serif;">
          <div style="font-size:11px;font-weight:600;color:${meta.color};margin-bottom:2px;">
            ${meta.label} · ${f.isDemoData ? 'DEMO DATA' : 'ANALYZED'}
          </div>
          <div style="font-size:13px;font-weight:700;color:#ffffff;margin-bottom:4px;">
            ${f.name}
          </div>
          <div style="font-size:12px;color:#cbd5e1;margin-bottom:6px;">
            ${f.description}
          </div>
          <div style="font-size:11px;color:#94a3b8;font-family:JetBrains Mono,monospace;">
            ${f.latitude.toFixed(5)}, ${f.longitude.toFixed(5)}<br/>
            Status: ${f.status}
          </div>
        </div>
      `;

      if (f.polygon && f.polygon.length >= 3) {
        const poly = L.polygon(f.polygon, {
          color: meta.color,
          weight: 2,
          dashArray: '6 4',
          fillColor: meta.color,
          fillOpacity: 0.18,
        }).bindPopup(popupHtml);
        group.addLayer(poly);
      }

      const marker = L.circleMarker([f.latitude, f.longitude], {
        radius: f.category === 'hospital' || f.category === 'shelter' ? 9 : 7,
        color: '#060911',
        weight: 2,
        fillColor: meta.color,
        fillOpacity: 0.95,
      }).bindPopup(popupHtml);

      marker.on('click', () => setSelectedFeatureId(f.id));
      group.addLayer(marker);
    }
  }, [filteredFeatures]);

  const handleFlyTo = (f: MapFeature) => {
    setSelectedFeatureId(f.id);
    const map = mapInstanceRef.current;
    if (map) {
      map.flyTo([f.latitude, f.longitude], 16, { duration: 0.6 });
    }
  };

  return (
    <div className="space-y-3">
      {!compact && (
        <div className="bg-[#0B111E] border border-slate-800/80 rounded-xl p-3.5 space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            {/* Location / Entity Search */}
            <div className="relative flex-1 max-w-md">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search shelters, hospitals, roads, coordinates..."
                aria-label="Search map locations and facilities"
                className="w-full pl-9 pr-3 py-2 bg-[#111827] border border-slate-700/80 rounded-lg text-sm text-white placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-orange-500"
              />
            </div>

            <div className="flex items-center gap-1 p-1 rounded-lg bg-[#111827] border border-slate-800 self-start sm:self-auto">
              <button
                type="button"
                onClick={() => setBasemapMode('tactical')}
                className={`px-3 py-1.5 rounded-md text-xs font-medium whitespace-nowrap cursor-pointer ${
                  basemapMode === 'tactical'
                    ? 'bg-orange-600 text-white'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                Tactical Dark
              </button>
              <button
                type="button"
                onClick={() => setBasemapMode('satellite')}
                className={`px-3 py-1.5 rounded-md text-xs font-medium whitespace-nowrap cursor-pointer ${
                  basemapMode === 'satellite'
                    ? 'bg-orange-600 text-white'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                Satellite Basemap
              </button>
            </div>
          </div>

          {/* Interactive Category Filter Buttons */}
          <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Map layer filters">
            {(Object.keys(MAP_CATEGORY_META) as MapFeatureCategory[]).map((cat) => {
              const meta = MAP_CATEGORY_META[cat];
              const active = activeCategories.has(cat);
              const count = features.filter((f) => f.category === cat).length;
              return (
                <button
                  key={cat}
                  type="button"
                  onClick={() => toggleCategory(cat)}
                  aria-pressed={active}
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium border transition-colors whitespace-nowrap cursor-pointer ${
                    active
                      ? 'bg-slate-800/90 text-white border-slate-600'
                      : 'bg-transparent text-slate-500 border-slate-800 hover:text-slate-300'
                  }`}
                >
                  <span
                    className="w-2.5 h-2.5 rounded-xs shrink-0"
                    style={{ backgroundColor: active ? meta.color : '#475569' }}
                    aria-hidden="true"
                  />
                  <span>{meta.label}</span>
                  <span className="font-mono text-[11px] text-slate-400 tabular-nums">
                    {count}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Map + Side Entity List on Full Page */}
      <div className={`grid gap-4 ${compact ? 'grid-cols-1' : 'grid-cols-1 xl:grid-cols-4'}`}>
        <div
          className={`relative rounded-xl overflow-hidden border border-slate-800/90 bg-[#070B14] ${
            basemapMode === 'tactical' ? 'dark-tactical-tiles' : ''
          } ${compact ? '' : 'xl:col-span-3'}`}
        >
          {/* Subtle coordinate grid backdrop in case offline tile CDN is unreachable */}
          <div
            className="absolute inset-0 pointer-events-none opacity-25"
            style={{
              backgroundImage:
                'linear-gradient(to right, rgba(56,189,248,0.12) 1px, transparent 1px), linear-gradient(to bottom, rgba(56,189,248,0.12) 1px, transparent 1px)',
              backgroundSize: '48px 48px',
            }}
          />

          <div
            ref={mapContainerRef}
            data-testid="tactical-leaflet-map"
            className={`w-full ${heightClass} relative z-10`}
          />

          {/* Top-right Map Source Overlay */}
          <div className="absolute top-3 right-3 z-20 bg-[#060911]/90 backdrop-blur-xs border border-slate-700/80 rounded-lg px-3 py-1.5 flex items-center gap-2 text-xs">
            <Crosshair className="w-3.5 h-3.5 text-orange-400" />
            <span className="font-mono text-slate-200 tabular-nums">
              {centerLat.toFixed(4)}, {centerLon.toFixed(4)}
            </span>
            <span className="text-slate-500">·</span>
            <span className="font-semibold text-orange-400">{dataOriginLabel}</span>
          </div>
        </div>

        {!compact && (
          <div className="bg-[#0B111E] border border-slate-800/80 rounded-xl p-3 flex flex-col max-h-[520px]">
            <div className="flex items-center justify-between pb-2.5 mb-2.5 border-b border-slate-800">
              <h3 className="font-display text-sm font-semibold text-white">
                Plotted Features
              </h3>
              <span className="font-mono text-xs text-slate-400 tabular-nums">
                {filteredFeatures.length} visible
              </span>
            </div>
            <div className="flex-1 overflow-y-auto space-y-2 pr-1">
              {filteredFeatures.length === 0 ? (
                <p className="text-xs text-slate-400 py-8 text-center">
                  No features match the active filters or search query.
                </p>
              ) : (
                filteredFeatures.map((f) => {
                  const meta = MAP_CATEGORY_META[f.category];
                  const isSelected = selectedFeatureId === f.id;
                  return (
                    <button
                      key={f.id}
                      type="button"
                      onClick={() => handleFlyTo(f)}
                      className={`w-full text-left p-2.5 rounded-lg border transition-colors cursor-pointer ${
                        isSelected
                          ? 'bg-slate-800/90 border-orange-500/60'
                          : 'bg-[#111827]/70 border-slate-800/80 hover:border-slate-700'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2 mb-1">
                        <span
                          className="text-[11px] font-semibold"
                          style={{ color: meta.color }}
                        >
                          {meta.shortLabel}
                        </span>
                        <span className="font-mono text-[10px] text-slate-400 tabular-nums">
                          {f.latitude.toFixed(4)}, {f.longitude.toFixed(4)}
                        </span>
                      </div>
                      <p className="text-xs font-medium text-white truncate">
                        {f.name}
                      </p>
                      <p className="text-[11px] text-slate-400 truncate mt-0.5">
                        {f.status}
                      </p>
                    </button>
                  );
                })
              )}
            </div>
          </div>
        )}
      </div>

      {/* Compact legend below preview map */}
      {compact && (
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-slate-400">
          {(['affected_area', 'detected_person', 'damaged_building', 'blocked_road', 'hospital', 'shelter'] as MapFeatureCategory[]).map(
            (cat) => (
              <span key={cat} className="inline-flex items-center gap-1.5">
                <MapPin className="w-3 h-3" style={{ color: MAP_CATEGORY_META[cat].color }} />
                <span>{MAP_CATEGORY_META[cat].label}</span>
              </span>
            )
          )}
        </div>
      )}
    </div>
  );
};
