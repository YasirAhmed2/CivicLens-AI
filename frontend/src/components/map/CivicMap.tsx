import L from 'leaflet';
import { useEffect, useRef } from 'react';
import type { SeverityLevel } from '../../types/civic';

export interface MapMarkerPoint {
  id: number;
  ticket_id: string;
  title: string;
  category: string;
  priority: SeverityLevel;
  status: string;
  location: string;
  latitude: number;
  longitude: number;
  is_sample?: boolean;
}

interface CivicMapProps {
  points: MapMarkerPoint[];
  heightClass?: string;
  selectable?: boolean;
  showLegend?: boolean;
  selectedCoords?: { lat: number; lng: number } | null;
  onSelectCoords?: (lat: number, lng: number) => void;
  onSelectMarker?: (id: number) => void;
}

// Marker colors per specification: Critical Red, High Orange, Medium Yellow, Low Green
const PRIORITY_COLORS: Record<SeverityLevel, string> = {
  Critical: '#dc2626',
  High: '#f97316',
  Medium: '#eab308',
  Low: '#16a34a',
};

const DEFAULT_CENTER: [number, number] = [33.7077, 73.0598];

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function CivicMap({
  points,
  heightClass = 'h-80',
  selectable = false,
  showLegend = true,
  selectedCoords = null,
  onSelectCoords,
  onSelectMarker,
}: CivicMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const layerGroupRef = useRef<L.LayerGroup | null>(null);

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const initialCenter: [number, number] =
      selectedCoords !== null
        ? [selectedCoords.lat, selectedCoords.lng]
        : points.length > 0
          ? [points[0].latitude, points[0].longitude]
          : DEFAULT_CENTER;

    const map = L.map(containerRef.current, {
      center: initialCenter,
      zoom: 12,
      scrollWheelZoom: false,
    });

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors',
      maxZoom: 19,
    }).addTo(map);

    const group = L.layerGroup().addTo(map);
    mapRef.current = map;
    layerGroupRef.current = group;

    return () => {
      map.remove();
      mapRef.current = null;
      layerGroupRef.current = null;
    };
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !selectable || !onSelectCoords) return;

    const handler = (e: L.LeafletMouseEvent) => {
      onSelectCoords(
        Number(e.latlng.lat.toFixed(6)),
        Number(e.latlng.lng.toFixed(6)),
      );
    };

    map.on('click', handler);
    return () => {
      map.off('click', handler);
    };
  }, [selectable, onSelectCoords]);

  useEffect(() => {
    const map = mapRef.current;
    const group = layerGroupRef.current;
    if (!map || !group) return;

    group.clearLayers();

    if (selectedCoords) {
      L.circleMarker([selectedCoords.lat, selectedCoords.lng], {
        radius: 9,
        color: '#0f766e',
        weight: 3,
        fillColor: '#14b8a6',
        fillOpacity: 0.75,
      })
        .bindPopup('Selected incident coordinates')
        .addTo(group);
      map.setView(
        [selectedCoords.lat, selectedCoords.lng],
        Math.max(map.getZoom(), 13),
      );
    }

    for (const pt of points) {
      const color = PRIORITY_COLORS[pt.priority] ?? '#eab308';
      const marker = L.circleMarker([pt.latitude, pt.longitude], {
        radius: pt.priority === 'Critical' ? 10 : 8,
        color: '#ffffff',
        weight: 2,
        fillColor: color,
        fillOpacity: 0.92,
      });

      const originLabel = pt.is_sample ? 'Sample Data' : 'Citizen Report';
      const popupHtml = `
        <div style="min-width:210px;font-family:Inter,sans-serif;line-height:1.4;">
          <div style="font-size:11px;font-weight:600;color:#475569;">${escapeHtml(pt.ticket_id)} &middot; ${originLabel}</div>
          <div style="font-size:13px;font-weight:600;color:#0f172a;margin:4px 0;">${escapeHtml(pt.title)}</div>
          <div style="font-size:11px;color:#334155;"><strong>Category:</strong> ${escapeHtml(pt.category)}</div>
          <div style="font-size:11px;color:#334155;"><strong>Priority:</strong> <span style="color:${color};font-weight:700;">${escapeHtml(pt.priority)}</span> &middot; <strong>Status:</strong> ${escapeHtml(pt.status)}</div>
          <div style="font-size:11px;color:#64748b;margin-top:3px;"><strong>Location:</strong> ${escapeHtml(pt.location)}</div>
        </div>
      `;

      marker.bindPopup(popupHtml);

      if (onSelectMarker) {
        marker.on('dblclick', () => onSelectMarker(pt.id));
      }

      marker.addTo(group);
    }

    if (!selectedCoords && points.length > 1) {
      const bounds = L.latLngBounds(
        points.map((p) => [p.latitude, p.longitude] as [number, number]),
      );
      map.fitBounds(bounds, { padding: [32, 32], maxZoom: 14 });
    } else if (!selectedCoords && points.length === 1) {
      map.setView([points[0].latitude, points[0].longitude], 14);
    }
  }, [points, selectedCoords, onSelectMarker]);

  return (
    <div className="space-y-2">
      <div
        ref={containerRef}
        className={`w-full overflow-hidden rounded-xl border border-white/15 bg-slate-900/60 shadow-inner ${heightClass}`}
      />
      {showLegend && !selectable ? (
        <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-300">
          <div className="flex flex-wrap items-center gap-3">
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-red-600" />
              Critical
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-orange-500" />
              High
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-yellow-500" />
              Medium
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-green-600" />
              Low
            </span>
          </div>
          <span className="text-slate-400">
            Click marker for details · Double-click to open ticket
          </span>
        </div>
      ) : null}
    </div>
  );
}
