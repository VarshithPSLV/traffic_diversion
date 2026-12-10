import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Plus,
  ShieldAlert,
  Trash2,
} from 'lucide-react';
import type {
  AvailabilityAnalysis,
  CorridorGraphPayload,
  IncidentConfigPayload,
  IncidentType,
  SimulationResult,
} from '../types/traffic';
import { CorridorSimMap } from './CorridorSimMap';
import { StatCard } from './StatCard';

export interface IncidentManagementViewProps {
  corridor: CorridorGraphPayload | null;
  activeIncidents: IncidentConfigPayload[];
  baselineSim: SimulationResult | null;
  incidentSim: SimulationResult | null;
  availability: AvailabilityAnalysis | null;
  isSimulating: boolean;
  onSetIncidents: (incidents: IncidentConfigPayload[]) => void;
  onSimulateIncidentImpact: (incidents: IncidentConfigPayload[]) => void;
  onProceedToOptimizer: () => void;
}

export const IncidentManagementView: React.FC<IncidentManagementViewProps> = ({
  corridor,
  activeIncidents,
  baselineSim,
  incidentSim,
  availability,
  isSimulating,
  onSetIncidents,
  onSimulateIncidentImpact,
  onProceedToOptimizer,
}) => {
  const uniqueTargets = useMemo(() => {
    if (!corridor) return [];
    const seen = new Set<string>();
    const items: {
      corridor_pair: string;
      bridge_group: string | null;
      label: string;
      lanes: number;
    }[] = [];
    for (const l of corridor.links) {
      if (seen.has(l.corridor_pair)) continue;
      seen.add(l.corridor_pair);
      items.push({
        corridor_pair: l.corridor_pair,
        bridge_group: l.bridge_group,
        label: l.base_name,
        lanes: l.lanes,
      });
    }
    return items;
  }, [corridor]);

  const [selectedPair, setSelectedPair] = useState<string>('L_GAMMON_BR');
  const [incidentType, setIncidentType] = useState<IncidentType>('full_closure');
  const [lanesClosed, setLanesClosed] = useState<number>(1);
  const [allowedDirection, setAllowedDirection] = useState<string>('eastbound_or_forward');
  const [startMin, setStartMin] = useState<number>(0);
  const [durationChoice, setDurationChoice] = useState<'full' | '30'>('full');

  const closedLinkIds = useMemo(() => {
    if (availability) return availability.closed_link_ids;
    if (incidentSim) return incidentSim.availability.closed_link_ids;
    if (!corridor) return [];
    const ids: string[] = [];
    for (const inc of activeIncidents) {
      for (const l of corridor.links) {
        const match =
          (inc.target_type === 'bridge_group' && l.bridge_group === inc.target_id) ||
          (inc.target_type === 'corridor_pair' && l.corridor_pair === inc.target_id) ||
          l.id === inc.target_id;
        if (match && (inc.incident_type === 'full_closure' || (inc.incident_type === 'one_way' && l.direction !== inc.allowed_direction))) {
          ids.push(l.id);
        }
      }
    }
    return ids;
  }, [availability, incidentSim, corridor, activeIncidents]);

  const handleCloseGammonBridgePreset = () => {
    const preset: IncidentConfigPayload[] = [
      {
        id: 'INC-GAMMON-CLOSURE',
        target_type: 'bridge_group',
        target_id: 'gammon_bridge',
        incident_type: 'full_closure',
        lanes_closed: 2,
        allowed_direction: 'eastbound_or_forward',
        start_min: 0,
        duration_min: null,
        description: 'Gammon Bridge (NH-16 4th Godavari Bridge) closed in both directions.',
      },
    ];
    setSelectedPair('L_GAMMON_BR');
    setIncidentType('full_closure');
    onSetIncidents(preset);
    onSimulateIncidentImpact(preset);
  };

  const handleAddCustomIncident = () => {
    const meta = uniqueTargets.find((t) => t.corridor_pair === selectedPair);
    const useBridge = Boolean(meta?.bridge_group);
    const newInc: IncidentConfigPayload = {
      id: `INC-${Date.now().toString().slice(-4)}`,
      target_type: useBridge ? 'bridge_group' : 'corridor_pair',
      target_id: useBridge && meta?.bridge_group ? meta.bridge_group : selectedPair,
      incident_type: incidentType,
      lanes_closed: lanesClosed,
      allowed_direction: allowedDirection,
      start_min: startMin,
      duration_min: durationChoice === 'full' ? null : 30,
      description: `${meta?.label ?? selectedPair} (${incidentType.replace('_', ' ')})`,
    };
    const next = [...activeIncidents.filter((i) => i.target_id !== newInc.target_id), newInc];
    onSetIncidents(next);
  };

  const handleClearIncidents = () => {
    onSetIncidents([]);
  };

  const baseMetrics = baselineSim?.metrics;
  const incMetrics = incidentSim?.metrics;

  return (
    <div className="space-y-6">
      <div className="rounded-lg border border-slate-800 bg-[#111827] p-5">
        <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-800 pb-4">
          <div>
            <h2 className="font-display text-sm font-semibold text-slate-100">
              Incident &amp; Bridge Closure Workbench
            </h2>
            <p className="mt-1 text-xs text-slate-400">
              Click any corridor on the map or select a bridge below to enforce closures, lane drops,
              or temporary one-way arrangements and check NetworkX connectivity.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleCloseGammonBridgePreset}
              disabled={isSimulating}
              className="inline-flex items-center gap-2 rounded-md bg-red-500 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-red-400 disabled:opacity-60 whitespace-nowrap shrink-0"
            >
              <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
              {isSimulating ? 'Simulating Closure...' : 'Close Gammon Bridge (NH-16)'}
            </button>
            <button
              type="button"
              onClick={() => onSimulateIncidentImpact(activeIncidents)}
              disabled={isSimulating}
              className="inline-flex items-center gap-1.5 rounded-md bg-sky-500 px-4 py-2 text-xs font-semibold text-slate-950 hover:bg-sky-400 disabled:opacity-60 whitespace-nowrap shrink-0"
            >
              Simulate Incident Impact
            </button>
            <button
              type="button"
              onClick={onProceedToOptimizer}
              className="inline-flex items-center gap-1.5 rounded-md border border-slate-700 bg-slate-900 px-3 py-2 text-xs font-medium text-emerald-300 hover:bg-slate-800 whitespace-nowrap shrink-0"
            >
              Optimize Diversions (GA)
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>
        </div>

        <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
          <label className="block space-y-1 text-xs lg:col-span-2">
            <span className="font-medium text-slate-300">Target Bridge / Corridor</span>
            <select
              value={selectedPair}
              onChange={(e) => setSelectedPair(e.target.value)}
              className="w-full rounded-md border border-slate-700 bg-slate-900 px-3 py-2 text-xs text-slate-100"
            >
              {uniqueTargets.map((t) => (
                <option key={t.corridor_pair} value={t.corridor_pair}>
                  {t.label} ({t.lanes} lane/dir)
                </option>
              ))}
            </select>
          </label>

          <label className="block space-y-1 text-xs">
            <span className="font-medium text-slate-300">Restriction Type</span>
            <select
              value={incidentType}
              onChange={(e) => setIncidentType(e.target.value as IncidentType)}
              className="w-full rounded-md border border-slate-700 bg-slate-900 px-3 py-2 text-xs text-slate-100"
            >
              <option value="full_closure">Full Closure (Both Ways)</option>
              <option value="lane_closure">Partial Lane Closure</option>
              <option value="one_way">Temporary One-Way</option>
            </select>
          </label>

          {incidentType === 'one_way' ? (
            <label className="block space-y-1 text-xs">
              <span className="font-medium text-slate-300">Allowed Direction</span>
              <select
                value={allowedDirection}
                onChange={(e) => setAllowedDirection(e.target.value)}
                className="w-full rounded-md border border-slate-700 bg-slate-900 px-3 py-2 text-xs text-slate-100"
              >
                <option value="eastbound_or_forward">Eastbound / Forward Only</option>
                <option value="westbound_or_reverse">Westbound / Reverse Only</option>
              </select>
            </label>
          ) : (
            <label className="block space-y-1 text-xs">
              <span className="font-medium text-slate-300">Start / Duration</span>
              <div className="flex gap-2">
                <input
                  type="number"
                  min={0}
                  max={45}
                  value={startMin}
                  onChange={(e) => setStartMin(Number(e.target.value))}
                  aria-label="Incident start minute"
                  className="w-16 rounded-md border border-slate-700 bg-slate-900 px-2 py-2 font-mono text-xs text-slate-100"
                />
                <select
                  value={durationChoice}
                  onChange={(e) => setDurationChoice(e.target.value as 'full' | '30')}
                  aria-label="Incident duration"
                  className="flex-1 rounded-md border border-slate-700 bg-slate-900 px-2 py-2 text-xs text-slate-100"
                >
                  <option value="full">Full Horizon</option>
                  <option value="30">30 min Window</option>
                </select>
              </div>
            </label>
          )}

          <div className="flex items-end gap-2">
            {incidentType === 'lane_closure' && (
              <label className="block space-y-1 text-xs w-16">
                <span className="font-medium text-slate-300">Lanes</span>
                <input
                  type="number"
                  min={1}
                  max={2}
                  value={lanesClosed}
                  onChange={(e) => setLanesClosed(Number(e.target.value))}
                  className="w-full rounded-md border border-slate-700 bg-slate-900 px-2 py-2 font-mono text-xs text-slate-100"
                />
              </label>
            )}
            <button
              type="button"
              onClick={handleAddCustomIncident}
              className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-md border border-sky-500/50 bg-sky-500/15 px-3 py-2 text-xs font-medium text-sky-300 hover:bg-sky-500/25 whitespace-nowrap"
            >
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              Add Incident
            </button>
          </div>
        </div>
      </div>

      <div className="grid gap-6 xl:grid-cols-3">
        <div className="xl:col-span-2">
          <CorridorSimMap
            title="Incident Impact & Bridge Closure Network View"
            subtitle="Click any bridge or corridor on the map to target it for closure or lane restriction"
            corridor={corridor}
            linkMetrics={incidentSim?.link_metrics ?? []}
            closedLinkIds={closedLinkIds}
            selectedCorridorPair={selectedPair}
            onSelectLink={(_lid, pair) => setSelectedPair(pair)}
          />
        </div>

        <div className="space-y-4">
          <div className="rounded-lg border border-slate-800 bg-[#111827] p-4">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <h3 className="font-display text-sm font-semibold text-slate-100">
                Active Incidents ({activeIncidents.length})
              </h3>
              {activeIncidents.length > 0 && (
                <button
                  type="button"
                  onClick={handleClearIncidents}
                  className="text-xs text-slate-400 hover:text-slate-200"
                >
                  Clear All
                </button>
              )}
            </div>
            {activeIncidents.length === 0 ? (
              <p className="mt-3 text-xs text-slate-400">
                No closures active. Click &ldquo;Close Gammon Bridge (NH-16)&rdquo; or add a custom incident.
              </p>
            ) : (
              <ul className="mt-3 space-y-2">
                {activeIncidents.map((inc) => (
                  <li
                    key={inc.id}
                    className="flex items-start justify-between gap-2 rounded-md border border-slate-800 bg-slate-900/70 p-2.5 text-xs"
                  >
                    <div>
                      <div className="font-medium text-red-300">
                        {inc.target_id.replace(/_/g, ' ').toUpperCase()}
                      </div>
                      <div className="text-slate-300">{inc.description || inc.incident_type}</div>
                    </div>
                    <button
                      type="button"
                      onClick={() => onSetIncidents(activeIncidents.filter((x) => x.id !== inc.id))}
                      aria-label={`Remove ${inc.target_id}`}
                      className="rounded p-1 text-slate-400 hover:bg-slate-800 hover:text-red-300"
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div className="rounded-lg border border-slate-800 bg-[#111827] p-4">
            <h3 className="font-display text-sm font-semibold text-slate-100">
              NetworkX Graph Reachability Check
            </h3>
            {availability ? (
              availability.is_fully_connected ? (
                <div className="mt-3 flex items-start gap-2 rounded-md border border-emerald-900/60 bg-emerald-950/20 p-3 text-xs text-emerald-300">
                  <CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5" aria-hidden="true" />
                  <div>
                    All 6 strategic Rajamahendravaram OD pairs remain connected via alternative river
                    crossings ({availability.closed_link_ids.length} directional links closed).
                  </div>
                </div>
              ) : (
                <div className="mt-3 flex items-start gap-2 rounded-md border border-red-900/70 bg-red-950/30 p-3 text-xs text-red-200">
                  <ShieldAlert className="h-4 w-4 shrink-0 mt-0.5 text-red-400" aria-hidden="true" />
                  <div>
                    <div className="font-semibold">Network Disconnected!</div>
                    <div className="mt-1">
                      {availability.disconnected_od_pairs.length} OD corridor(s) unreachable:{' '}
                      {availability.disconnected_od_pairs.map((d) => d.name).join(', ')}.
                    </div>
                  </div>
                </div>
              )
            ) : (
              <p className="mt-2 text-xs text-slate-400">
                Run incident impact or add a closure to verify alternative cross-river connectivity.
              </p>
            )}
          </div>
        </div>
      </div>

      {incMetrics && (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <StatCard
            label="Incident Avg Travel Time"
            value={`${incMetrics.avg_travel_time_min} min`}
            sourceNote={
              baseMetrics
                ? `Baseline: ${baseMetrics.avg_travel_time_min} min (${(incMetrics.avg_travel_time_min - baseMetrics.avg_travel_time_min) >= 0 ? '+' : ''}${(incMetrics.avg_travel_time_min - baseMetrics.avg_travel_time_min).toFixed(1)} min)`
                : 'Unoptimized DUO incident response'
            }
            tone="amber"
          />
          <StatCard
            label="Total Network Delay"
            value={`${incMetrics.total_delay_veh_hr} veh-hr`}
            sourceNote={
              baseMetrics
                ? `Baseline: ${baseMetrics.total_delay_veh_hr} veh-hr`
                : `Avg delay: ${incMetrics.avg_delay_min} min`
            }
            tone="amber"
          />
          <StatCard
            label="Max Spillover Queue"
            value={`${incMetrics.max_queue_length_m.toLocaleString()} m`}
            sourceNote={`${incMetrics.max_queue_vehicles} queued veh · Rating: ${incMetrics.congestion_level}`}
            tone={incMetrics.max_queue_length_m > 500 ? 'amber' : 'cyan'}
          />
          <StatCard
            label="Unserved / Delayed Trips"
            value={`${incMetrics.unserved_vehicles} veh`}
            sourceNote={`Completed: ${incMetrics.completed_vehicles} / ${incMetrics.total_demand_vehicles}`}
            tone={incMetrics.unserved_vehicles > 0 ? 'amber' : 'emerald'}
          />
        </div>
      )}
    </div>
  );
};
