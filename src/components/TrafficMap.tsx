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
  AlternativeRoute,
  RoadClass,
  SampleNode,
  SampleRoadSegment,
} from '../types/traffic';
import {
  type GoogleBaseMapType,
  GoogleTrafficMap,
  type MapEngineMode,
  MapEngineControls,
} from './GoogleCorridorMaps';

export interface TrafficMapProps {
  center: { lat: number; lng: number; zoom: number };
  segments: SampleRoadSegment[];
  nodes: SampleNode[];
  selectedSegmentId: string | null;
  selectedNodeId: string | null;
  highlightedRoute?: AlternativeRoute | null;
  isSampleData?: boolean;
  showJunctions: boolean;
  showLabels: boolean;
  onSelectSegment: (segment: SampleRoadSegment) => void;
  onSelectNode: (node: SampleNode) => void;
}

const ROAD_COLORS: Record<RoadClass, string> = {
  bridge: '#22D3EE',
  highway: '#38BDF8',
  arterial: '#34D399',
  connector: '#64748B',
};

const ROAD_WEIGHTS: Record<RoadClass, number> = {
  bridge: 5,
  highway: 3.5,
  arterial: 2.5,
  connector: 1.75,
};

const DRAW_ORDER: Record<RoadClass, number> = {
  connector: 0,
  arterial: 1,
  highway: 2,
  bridge: 3,
};

const MapViewportSync: React.FC<{ center: { lat: number; lng: number; zoom: number } }> = ({
  center,
}) => {
  const map = useMap();
  useEffect(() => {
    map.invalidateSize();
  }, [map, center.lat, center.lng, center.zoom]);
  return null;
};

export const TrafficMap: React.FC<TrafficMapProps> = ({
  center,
  segments,
  nodes,
  selectedSegmentId,
  selectedNodeId,
  highlightedRoute = null,
  isSampleData = false,
  showJunctions,
  showLabels,
  onSelectSegment,
  onSelectNode,
}) => {
  const hasGoogleMapsKey = Boolean(
    (import.meta.env.VITE_GOOGLE_MAPS_API_KEY as string | undefined)?.trim()
  );
  const [engine, setEngine] = useState<MapEngineMode>(hasGoogleMapsKey ? 'google' : 'leaflet');
  const [googleMapType, setGoogleMapType] = useState<GoogleBaseMapType>('roadmap');
  const [showLiveTraffic, setShowLiveTraffic] = useState<boolean>(true);

  const orderedSegments = useMemo(() => {
    return [...segments].sort(
      (a, b) => DRAW_ORDER[a.road_class] - DRAW_ORDER[b.road_class]
    );
  }, [segments]);

  return (
    <div
      data-testid="traffic-map-container"
      className="flex flex-col overflow-hidden rounded-lg border border-slate-800 bg-[#111827]"
    >
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 px-4 py-3">
        <div>
          <h2 className="font-display text-sm font-semibold text-slate-100">
            Rajamahendravaram Geographical Road Network
          </h2>
          <p className="text-xs text-slate-400">
            {engine === 'google' && hasGoogleMapsKey
              ? `Google Maps (${googleMapType})${showLiveTraffic ? ' + Live Real-World Traffic' : ''} · OSMnx Corridor Overlays`
              : isSampleData
                ? 'DEMO DATA FALLBACK · Sample Corridor Geometry'
                : 'OpenStreetMap + OSMnx Network · Real Road Geometry & Crossings'}{' '}
            · Click any road or junction to inspect
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-4 text-xs text-slate-300">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-0.5 w-4 bg-cyan-400" aria-hidden="true" />
            Bridge
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-0.5 w-4 bg-sky-400" aria-hidden="true" />
            Highway
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-0.5 w-4 bg-emerald-400" aria-hidden="true" />
            Arterial
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-0.5 w-4 bg-slate-500" aria-hidden="true" />
            Local/Connector
          </span>
          {highlightedRoute && (
            <span className="inline-flex items-center gap-1.5 text-amber-300">
              <span className="h-0.5 w-4 bg-amber-400" aria-hidden="true" />
              Active Route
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

      <div className="relative h-[480px] w-full">
        {engine === 'google' && hasGoogleMapsKey ? (
          <GoogleTrafficMap
            center={center}
            segments={segments}
            nodes={nodes}
            selectedSegmentId={selectedSegmentId}
            selectedNodeId={selectedNodeId}
            highlightedRoute={highlightedRoute}
            showJunctions={showJunctions}
            showLabels={showLabels}
            mapTypeId={googleMapType}
            showLiveTraffic={showLiveTraffic}
            onSelectSegment={onSelectSegment}
            onSelectNode={onSelectNode}
          />
        ) : (
          <MapContainer
            center={[center.lat, center.lng]}
            zoom={center.zoom}
            preferCanvas={true}
            scrollWheelZoom={true}
            className="h-full w-full"
          >
            <MapViewportSync center={center} />
            <TileLayer
              attribution='&copy; Esri, HERE, Garmin, OpenStreetMap contributors'
              url="https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Dark_Gray_Base/MapServer/tile/{z}/{y}/{x}"
            />

          {orderedSegments.map((segment) => {
            const isSelected = segment.id === selectedSegmentId;
            const baseColor = ROAD_COLORS[segment.road_class];
            const baseWeight = ROAD_WEIGHTS[segment.road_class];

            return (
              <Polyline
                key={segment.id}
                positions={segment.coordinates}
                pathOptions={{
                  color: isSelected ? '#F59E0B' : baseColor,
                  weight: isSelected ? baseWeight + 3 : baseWeight,
                  opacity: isSelected ? 1 : segment.road_class === 'connector' ? 0.55 : 0.85,
                }}
                eventHandlers={{
                  click: () => onSelectSegment(segment),
                }}
              >
                {showLabels && segment.road_class !== 'connector' && (
                  <Tooltip sticky direction="top" opacity={0.95}>
                    <span className="font-medium">{segment.name}</span> · {segment.length_km} km
                  </Tooltip>
                )}
                <Popup>
                  <div className="min-w-[210px] space-y-1 text-xs">
                    <div className="font-semibold text-slate-100">{segment.name}</div>
                    <div className="text-slate-400">
                      {segment.road_class.toUpperCase()} · {segment.lanes} lanes ·{' '}
                      {segment.length_km} km
                    </div>
                    <div className="text-slate-300">
                      Speed: {segment.assumed_speed_kmh} km/h · Capacity:{' '}
                      {segment.capacity_veh_hr.toLocaleString()} veh/hr
                    </div>
                  </div>
                </Popup>
              </Polyline>
            );
          })}

          {highlightedRoute && highlightedRoute.coordinates.length > 1 && (
            <Polyline
              positions={highlightedRoute.coordinates}
              pathOptions={{
                color: '#F59E0B',
                weight: 6,
                opacity: 0.95,
              }}
            >
              <Popup>
                <div className="space-y-1 text-xs">
                  <div className="font-semibold text-amber-300">{highlightedRoute.name}</div>
                  <div className="text-slate-300">
                    {highlightedRoute.length_km} km · Est. {highlightedRoute.free_flow_min} min
                  </div>
                </div>
              </Popup>
            </Polyline>
          )}

          {showJunctions &&
            nodes.map((node) => {
              const isSelected = node.id === selectedNodeId;
              const isBridgeNode = node.node_type === 'bridge_approach';
              const isInterchange = node.node_type === 'highway_interchange';
              return (
                <CircleMarker
                  key={node.id}
                  center={[node.lat, node.lng]}
                  radius={isSelected ? 8 : isBridgeNode || isInterchange ? 6 : 4.5}
                  pathOptions={{
                    color: isSelected
                      ? '#F59E0B'
                      : isBridgeNode
                        ? '#22D3EE'
                        : isInterchange
                          ? '#38BDF8'
                          : '#CBD5E1',
                    weight: isSelected ? 2.5 : 1.5,
                    fillColor: isSelected
                      ? '#F59E0B'
                      : isBridgeNode
                        ? '#0891B2'
                        : '#0F172A',
                    fillOpacity: 0.95,
                  }}
                  eventHandlers={{
                    click: () => onSelectNode(node),
                  }}
                >
                  {showLabels && (
                    <Tooltip direction="right" offset={[6, 0]}>
                      {node.name}
                    </Tooltip>
                  )}
                  <Popup>
                    <div className="space-y-1 text-xs">
                      <div className="font-semibold text-slate-100">{node.name}</div>
                      <div className="text-slate-400">
                        {node.corridor} · Degree {node.degree ?? '—'}
                      </div>
                      <div className="font-mono text-[11px] text-slate-300">
                        {node.lat.toFixed(5)}, {node.lng.toFixed(5)}
                      </div>
                    </div>
                  </Popup>
                </CircleMarker>
              );
            })}
          </MapContainer>
        )}
      </div>
    </div>
  );
};
