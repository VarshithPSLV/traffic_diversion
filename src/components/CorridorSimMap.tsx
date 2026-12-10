import React, { useEffect, useMemo, useState } from 'react';
import {
  CircleMarker,
  MapContainer,
  Polyline,
  Popup,
  TileLayer,
  Tooltip,
  useMap,
} from 'react-leaflet';
import type {
  CorridorGraphPayload,
  SimulatedLinkMetric,
  TimelineVehicleDot,
} from '../types/traffic';
import { getSimLinkColor } from '../utils/networkStats';
import {
  type GoogleBaseMapType,
  GoogleCorridorSimMap,
  type MapEngineMode,
  MapEngineControls,
} from './GoogleCorridorMaps';

export interface HighlightedDiversionOverlay {
  id: string;
  label: string;
  sharePct: number;
  coordinates: [number, number][];
  color?: string;
}

export interface CorridorSimMapProps {
  title: string;
  subtitle: string;
  corridor: CorridorGraphPayload | null;
  linkMetrics?: SimulatedLinkMetric[];
  closedLinkIds?: string[];
  vehicleDots?: TimelineVehicleDot[];
  diversionRoutes?: HighlightedDiversionOverlay[];
  selectedCorridorPair?: string | null;
  onSelectLink?: (linkId: string, corridorPair: string, bridgeGroup: string | null, name: string) => void;
  heightClass?: string;
}

const MapResizer: React.FC = () => {
  const map = useMap();
  useEffect(() => {
    map.invalidateSize();
  }, [map]);
  return null;
};

export const CorridorSimMap: React.FC<CorridorSimMapProps> = ({
  title,
  subtitle,
  corridor,
  linkMetrics = [],
  closedLinkIds = [],
  vehicleDots = [],
  diversionRoutes = [],
  selectedCorridorPair = null,
  onSelectLink,
  heightClass = 'h-[450px]',
}) => {
  const hasGoogleMapsKey = Boolean(
    (import.meta.env.VITE_GOOGLE_MAPS_API_KEY as string | undefined)?.trim()
  );
  const [engine, setEngine] = useState<MapEngineMode>(hasGoogleMapsKey ? 'google' : 'leaflet');
  const [googleMapType, setGoogleMapType] = useState<GoogleBaseMapType>('roadmap');
  const [showLiveTraffic, setShowLiveTraffic] = useState<boolean>(true);

  const metricMap = useMemo(() => {
    const map = new Map<string, SimulatedLinkMetric>();
    for (const m of linkMetrics) {
      map.set(m.id, m);
    }
    return map;
  }, [linkMetrics]);

  const closedSet = useMemo(() => new Set(closedLinkIds), [closedLinkIds]);

  const orderedLinks = useMemo(() => {
    if (!corridor) return [];
    return [...corridor.links].sort((a, b) => {
      const aClosed = closedSet.has(a.id) ? 1 : 0;
      const bClosed = closedSet.has(b.id) ? 1 : 0;
      return aClosed - bClosed;
    });
  }, [corridor, closedSet]);

  return (
    <div
      data-testid="corridor-sim-map"
      className="flex flex-col overflow-hidden rounded-lg border border-slate-800 bg-[#111827]"
    >
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 px-4 py-3">
        <div>
          <h2 className="font-display text-sm font-semibold text-slate-100">{title}</h2>
          <p className="text-xs text-slate-400">{subtitle}</p>
        </div>
        <div className="flex flex-wrap items-center gap-3 text-[11px] text-slate-300">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-0.5 w-3.5 bg-cyan-400" aria-hidden="true" />
            Free Flow
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-0.5 w-3.5 bg-amber-400" aria-hidden="true" />
            Moderate
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-0.5 w-3.5 bg-orange-500" aria-hidden="true" />
            Heavy / Queue
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-0.5 w-3.5 bg-red-500" aria-hidden="true" />
            Closed
          </span>
          {vehicleDots.length > 0 && (
            <span className="inline-flex items-center gap-1.5 text-sky-300">
              <span className="h-2 w-2 rounded-full bg-sky-400" aria-hidden="true" />
              UXsim Vehicles
            </span>
          )}
        </div>
      </div>

      <MapEngineControls
        hasGoogleMapsKey={hasGoogleMapsKey}
        engine={engine}
        googleMapType={googleMapType}
        showLiveTraffic={showLiveTraffic}
        onChangeEngine={setEngine}
        onChangeGoogleMapType={setGoogleMapType}
        onToggleLiveTraffic={() => setShowLiveTraffic((prev) => !prev)}
      />

      <div className={`relative w-full ${heightClass}`}>
        {engine === 'google' && hasGoogleMapsKey ? (
          <GoogleCorridorSimMap
            corridor={corridor}
            linkMetrics={linkMetrics}
            closedLinkIds={closedLinkIds}
            vehicleDots={vehicleDots}
            diversionRoutes={diversionRoutes}
            selectedCorridorPair={selectedCorridorPair}
            mapTypeId={googleMapType}
            showLiveTraffic={showLiveTraffic}
            onSelectLink={onSelectLink}
          />
        ) : (
          <MapContainer
            center={[16.998, 81.768]}
            zoom={12}
            preferCanvas={true}
            scrollWheelZoom={true}
            className="h-full w-full"
          >
            <MapResizer />
            <TileLayer
              attribution='&copy; Esri, HERE, Garmin, OpenStreetMap contributors'
              url="https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Dark_Gray_Base/MapServer/tile/{z}/{y}/{x}"
            />

          {orderedLinks.map((link) => {
            const metric = metricMap.get(link.id);
            const isClosed = closedSet.has(link.id) || metric?.status === 'closed';
            const isSelected = selectedCorridorPair === link.corridor_pair;
            const color = isSelected
              ? '#F59E0B'
              : metric
                ? getSimLinkColor(metric)
                : isClosed
                  ? '#EF4444'
                  : link.is_bridge
                    ? '#22D3EE'
                    : '#38BDF8';

            const weight = isSelected ? 6 : link.is_bridge || isClosed ? 4.5 : 3;

            return (
              <Polyline
                key={link.id}
                positions={link.coordinates}
                pathOptions={{
                  color,
                  weight,
                  opacity: isClosed ? 0.95 : 0.82,
                  dashArray: isClosed ? '7 6' : undefined,
                }}
                eventHandlers={
                  onSelectLink
                    ? {
                        click: () =>
                          onSelectLink(
                            link.id,
                            link.corridor_pair,
                            link.bridge_group,
                            link.base_name
                          ),
                      }
                    : undefined
                }
              >
                <Popup>
                  <div className="min-w-[205px] space-y-1 text-xs">
                    <div className="font-semibold text-slate-100">{link.name}</div>
                    <div className="text-slate-400">
                      {link.road_class.toUpperCase()} · {(link.length_m / 1000).toFixed(2)} km ·{' '}
                      {link.lanes} lane(s)/dir
                    </div>
                    {metric ? (
                      <div className="space-y-0.5 text-slate-200 font-mono text-[11px]">
                        <div>
                          Status: {metric.status.toUpperCase()} · Vol: {metric.traffic_volume} veh
                        </div>
                        <div>
                          Queue: {metric.queue_length_m} m ({metric.peak_queue_vehicles} veh)
                        </div>
                        <div>
                          Delay ratio: {metric.delay_ratio}x · Util: {metric.utilization_pct}%
                        </div>
                      </div>
                    ) : (
                      <div className="text-slate-300">
                        Capacity: {link.capacity_veh_hr.toLocaleString()} veh/hr ·{' '}
                        {link.free_flow_speed_kmh} km/h
                      </div>
                    )}
                  </div>
                </Popup>
              </Polyline>
            );
          })}

          {diversionRoutes.map((route, idx) => (
            <Polyline
              key={route.id}
              positions={route.coordinates}
              pathOptions={{
                color: route.color ?? (idx === 0 ? '#10B981' : '#F59E0B'),
                weight: 5,
                opacity: 0.92,
              }}
            >
              <Popup>
                <div className="space-y-1 text-xs">
                  <div className="font-semibold text-emerald-300">{route.label}</div>
                  <div className="font-mono text-slate-200">GA Allocation: {route.sharePct}%</div>
                </div>
              </Popup>
            </Polyline>
          ))}

          {corridor?.nodes.map((node) => (
            <CircleMarker
              key={node.id}
              center={[node.lat, node.lng]}
              radius={node.node_type === 'highway_interchange' ? 5.5 : 4.5}
              pathOptions={{
                color: node.node_type === 'bridge_approach' ? '#22D3EE' : '#CBD5E1',
                weight: 1.5,
                fillColor: '#0F172A',
                fillOpacity: 0.95,
              }}
            >
              <Tooltip direction="top" offset={[0, -4]}>
                {node.name}
              </Tooltip>
            </CircleMarker>
          ))}

          {vehicleDots.map((dot, idx) => (
            <CircleMarker
              key={`${dot.link_id}-${idx}`}
              center={[dot.lat, dot.lng]}
              radius={dot.state === 'queued' ? 4 : 3}
              pathOptions={{
                color: dot.state === 'queued' ? '#EF4444' : '#38BDF8',
                weight: 1,
                fillColor: dot.state === 'queued' ? '#F59E0B' : '#E0F2FE',
                fillOpacity: 0.95,
              }}
            />
          ))}
          </MapContainer>
        )}
      </div>
    </div>
  );
};
