import React, { useEffect, useMemo, useState } from 'react';
import {
  FastForward,
  Pause,
  Play,
  RotateCcw,
  SlidersHorizontal,
} from 'lucide-react';
import {
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip as RechartsTooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type {
  CorridorGraphPayload,
  DayType,
  IncidentConfigPayload,
  SimulationResult,
  TimePeriod,
} from '../types/traffic';
import { CorridorSimMap } from './CorridorSimMap';
import { StatCard } from './StatCard';

export interface LiveSimulationViewProps {
  corridor: CorridorGraphPayload | null;
  simulationResult: SimulationResult | null;
  activeIncidents: IncidentConfigPayload[];
  dayType: DayType;
  timePeriod: TimePeriod;
  demandScalePct: number;
  durationMin: number;
  isSimulating: boolean;
  simError: string | null;
  onChangeDayType: (d: DayType) => void;
  onChangeTimePeriod: (p: TimePeriod) => void;
  onChangeDemandScalePct: (v: number) => void;
  onChangeDurationMin: (v: number) => void;
  onRunSimulation: () => void;
  onProceedToIncidents: () => void;
}

export const LiveSimulationView: React.FC<LiveSimulationViewProps> = ({
  corridor,
  simulationResult,
  activeIncidents,
  dayType,
  timePeriod,
  demandScalePct,
  durationMin,
  isSimulating,
  simError,
  onChangeDayType,
  onChangeTimePeriod,
  onChangeDemandScalePct,
  onChangeDurationMin,
  onRunSimulation,
  onProceedToIncidents,
}) => {
  const [frameIndex, setFrameIndex] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [playbackSpeed, setPlaybackSpeed] = useState<1 | 2 | 4>(2);

  const timeline = simulationResult?.timeline ?? [];

  useEffect(() => {
    if (timeline.length > 0) {
      setFrameIndex(Math.min(Math.floor(timeline.length * 0.25), timeline.length - 1));
      setIsPlaying(true);
    } else {
      setFrameIndex(0);
      setIsPlaying(false);
    }
  }, [simulationResult]);

  useEffect(() => {
    if (!isPlaying || timeline.length <= 1) return;
    const intervalMs = Math.max(120, Math.round(700 / playbackSpeed));
    const timer = window.setInterval(() => {
      setFrameIndex((prev) => {
        if (prev >= timeline.length - 1) {
          setIsPlaying(false);
          return prev;
        }
        return prev + 1;
      });
    }, intervalMs);
    return () => window.clearInterval(timer);
  }, [isPlaying, playbackSpeed, timeline.length]);

  const currentFrame = timeline[frameIndex] ?? null;

  const sortedLinks = useMemo(() => {
    if (!simulationResult) return [];
    return [...simulationResult.link_metrics]
      .filter((l) => l.traffic_volume > 0 || l.status !== 'open')
      .sort((a, b) => b.queue_length_m - a.queue_length_m || b.traffic_volume - a.traffic_volume)
      .slice(0, 12);
  }, [simulationResult]);

  return (
    <div className="space-y-6">
      <div className="rounded-lg border border-slate-800 bg-[#111827] p-5">
        <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-800 pb-4">
          <div>
            <h2 className="font-display text-sm font-semibold text-slate-100">
              UXsim Synthetic Traffic Demand &amp; Simulation Controls
            </h2>
            <p className="mt-1 text-xs text-slate-400">
              Configure Rajamahendravaram demand profile and execute time-stepped kinematic wave simulation.
              {activeIncidents.length > 0
                ? ` Currently applying ${activeIncidents.length} active incident restriction(s).`
                : ' Baseline open-bridge network.'}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={onRunSimulation}
              disabled={isSimulating}
              className="inline-flex items-center gap-2 rounded-md bg-sky-500 px-4 py-2 text-xs font-semibold text-slate-950 transition-colors hover:bg-sky-400 disabled:opacity-60 whitespace-nowrap shrink-0"
            >
              <Play className="h-3.5 w-3.5" aria-hidden="true" />
              {isSimulating ? 'Running UXsim...' : 'Run Baseline / Active Simulation'}
            </button>
            <button
              type="button"
              onClick={onProceedToIncidents}
              className="inline-flex items-center gap-1.5 rounded-md border border-slate-700 bg-slate-900 px-3 py-2 text-xs font-medium text-slate-200 hover:bg-slate-800 whitespace-nowrap shrink-0"
            >
              Configure Bridge Closures
            </button>
          </div>
        </div>

        <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <label className="block space-y-1.5 text-xs">
            <span className="font-medium text-slate-300">Day Type (Synthetic Profile)</span>
            <select
              value={dayType}
              onChange={(e) => onChangeDayType(e.target.value as DayType)}
              className="w-full rounded-md border border-slate-700 bg-slate-900 px-3 py-2 text-xs text-slate-100 focus:border-sky-500 focus:outline-none"
            >
              <option value="weekday">Weekday (1.0x)</option>
              <option value="weekend">Weekend (0.85x)</option>
              <option value="public_holiday">Public Holiday (0.75x)</option>
              <option value="festival">Godavari Pushkaram / Festival (1.45x)</option>
              <option value="special_event">Special Event Surge (1.30x)</option>
            </select>
          </label>

          <label className="block space-y-1.5 text-xs">
            <span className="font-medium text-slate-300">Time Period</span>
            <select
              value={timePeriod}
              onChange={(e) => onChangeTimePeriod(e.target.value as TimePeriod)}
              className="w-full rounded-md border border-slate-700 bg-slate-900 px-3 py-2 text-xs text-slate-100 focus:border-sky-500 focus:outline-none"
            >
              <option value="morning">Morning Peak (1.15x)</option>
              <option value="afternoon">Afternoon Off-Peak (0.90x)</option>
              <option value="evening">Evening Peak (1.25x)</option>
              <option value="night">Night Corridor (0.55x)</option>
            </select>
          </label>

          <label className="block space-y-1.5 text-xs">
            <span className="font-medium text-slate-300">Demand Surge Scale</span>
            <select
              value={demandScalePct}
              onChange={(e) => onChangeDemandScalePct(Number(e.target.value))}
              className="w-full rounded-md border border-slate-700 bg-slate-900 px-3 py-2 text-xs text-slate-100 focus:border-sky-500 focus:outline-none"
            >
              <option value={0}>Base Synthetic Demand (+0%)</option>
              <option value={20}>Elevated Demand (+20%)</option>
              <option value={40}>Heavy Peak Surge (+40%)</option>
              <option value={60}>Extreme Peak (+60%)</option>
            </select>
          </label>

          <label className="block space-y-1.5 text-xs">
            <span className="font-medium text-slate-300">Simulation Horizon</span>
            <select
              value={durationMin}
              onChange={(e) => onChangeDurationMin(Number(e.target.value))}
              className="w-full rounded-md border border-slate-700 bg-slate-900 px-3 py-2 text-xs text-slate-100 focus:border-sky-500 focus:outline-none"
            >
              <option value={45}>45 Minutes</option>
              <option value={60}>60 Minutes (Standard)</option>
              <option value={75}>75 Minutes (Clearance Tail)</option>
              <option value={90}>90 Minutes</option>
            </select>
          </label>
        </div>

        {simError && (
          <div className="mt-4 rounded-md border border-red-900/70 bg-red-950/30 px-3 py-2 text-xs text-red-200">
            Simulation failed: {simError}
          </div>
        )}
      </div>

      {simulationResult ? (
        <>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <StatCard
              label="Simulated Vehicles"
              value={`${simulationResult.metrics.completed_vehicles.toLocaleString()} / ${simulationResult.metrics.total_demand_vehicles.toLocaleString()}`}
              sourceNote={`UXsim (${simulationResult.demand_source.replace(/_/g, ' ')}) · ${simulationResult.metrics.unserved_vehicles} unserved`}
              tone="cyan"
            />
            <StatCard
              label="Average Travel Time"
              value={`${simulationResult.metrics.avg_travel_time_min} min`}
              sourceNote={`Avg delay: ${simulationResult.metrics.avg_delay_min} min · Total: ${simulationResult.metrics.total_delay_veh_hr} veh-hr`}
              tone="default"
            />
            <StatCard
              label="Congestion Level"
              value={simulationResult.metrics.congestion_level}
              sourceNote={`Throughput: ${simulationResult.metrics.throughput_veh_hr.toLocaleString()} veh/hr`}
              tone={
                simulationResult.metrics.congestion_level === 'Free Flow'
                  ? 'emerald'
                  : simulationResult.metrics.congestion_level === 'Severe'
                    ? 'amber'
                    : 'cyan'
              }
            />
            <StatCard
              label="Maximum Queue Length"
              value={`${simulationResult.metrics.max_queue_length_m.toLocaleString()} m`}
              sourceNote={`Peak queued: ${simulationResult.metrics.max_queue_vehicles} veh · ${simulationResult.parameters.runtime_ms ?? 0} ms`}
              tone={simulationResult.metrics.max_queue_length_m > 400 ? 'amber' : 'emerald'}
            />
          </div>

          <div className="rounded-lg border border-slate-800 bg-[#111827] px-4 py-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setIsPlaying((p) => !p)}
                  disabled={timeline.length === 0}
                  className="inline-flex items-center gap-1.5 rounded-md border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs font-medium text-slate-100 hover:bg-slate-800 whitespace-nowrap shrink-0"
                >
                  {isPlaying ? (
                    <>
                      <Pause className="h-3.5 w-3.5 text-amber-300" aria-hidden="true" />
                      Pause
                    </>
                  ) : (
                    <>
                      <Play className="h-3.5 w-3.5 text-emerald-400" aria-hidden="true" />
                      {frameIndex >= timeline.length - 1 ? 'Replay' : 'Resume'}
                    </>
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setIsPlaying(false);
                    setFrameIndex(0);
                  }}
                  className="inline-flex items-center gap-1.5 rounded-md border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs font-medium text-slate-200 hover:bg-slate-800 whitespace-nowrap shrink-0"
                >
                  <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                  Reset
                </button>
                <button
                  type="button"
                  onClick={() => setPlaybackSpeed((s) => (s === 1 ? 2 : s === 2 ? 4 : 1))}
                  className="inline-flex items-center gap-1.5 rounded-md border border-slate-700 bg-slate-900 px-3 py-1.5 font-mono text-xs text-sky-300 hover:bg-slate-800 whitespace-nowrap shrink-0"
                >
                  <FastForward className="h-3.5 w-3.5" aria-hidden="true" />
                  {playbackSpeed}x Speed
                </button>
              </div>

              <div className="flex flex-1 items-center gap-3 min-w-[220px] max-w-md">
                <label htmlFor="sim-time-scrubber" className="text-xs text-slate-400 whitespace-nowrap">
                  Sim Time:
                </label>
                <input
                  id="sim-time-scrubber"
                  type="range"
                  min={0}
                  max={Math.max(0, timeline.length - 1)}
                  value={frameIndex}
                  onChange={(e) => {
                    setIsPlaying(false);
                    setFrameIndex(Number(e.target.value));
                  }}
                  className="w-full accent-sky-400"
                />
                <span className="font-mono text-xs text-slate-100 tabular-nums whitespace-nowrap">
                  {currentFrame ? `${currentFrame.t_min} min` : '0 min'}
                </span>
              </div>

              {currentFrame && (
                <div className="flex items-center gap-4 font-mono text-xs text-slate-300 tabular-nums">
                  <span>Running: {currentFrame.running_vehicles}</span>
                  <span>Completed: {currentFrame.completed_vehicles}</span>
                  <span className="text-sky-300">Avg Speed: {currentFrame.avg_speed_kmh} km/h</span>
                </div>
              )}
            </div>
          </div>

          <div className="grid gap-6 xl:grid-cols-3">
            <div className="xl:col-span-2">
              <CorridorSimMap
                title="Live UXsim Corridor Traffic Playback"
                subtitle={simulationResult.disclaimer}
                corridor={corridor}
                linkMetrics={simulationResult.link_metrics}
                closedLinkIds={simulationResult.availability.closed_link_ids}
                vehicleDots={currentFrame?.vehicles ?? []}
              />
            </div>

            <div className="flex flex-col rounded-lg border border-slate-800 bg-[#111827] p-4">
              <div className="border-b border-slate-800 pb-3">
                <h3 className="font-display text-sm font-semibold text-slate-100">
                  Time-Series Flow &amp; Speed (UXsim)
                </h3>
                <p className="text-xs text-slate-400">
                  Simulated active vehicles &amp; network mean speed every 60s
                </p>
              </div>
              <div className="mt-4 h-[230px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={timeline} margin={{ top: 5, right: 12, left: -12, bottom: 0 }}>
                    <CartesianGrid stroke="#1E293B" strokeDasharray="3 3" />
                    <XAxis dataKey="t_min" stroke="#94A3B8" fontSize={11} unit="m" />
                    <YAxis yAxisId="left" stroke="#94A3B8" fontSize={11} />
                    <YAxis yAxisId="right" orientation="right" stroke="#22D3EE" fontSize={11} />
                    <RechartsTooltip
                      contentStyle={{
                        backgroundColor: '#0F172A',
                        borderColor: '#334155',
                        borderRadius: '8px',
                        fontSize: '12px',
                      }}
                    />
                    <Legend wrapperStyle={{ fontSize: '11px' }} />
                    <Line
                      yAxisId="left"
                      type="monotone"
                      dataKey="running_vehicles"
                      name="Active Vehicles"
                      stroke="#38BDF8"
                      strokeWidth={2}
                      dot={false}
                    />
                    <Line
                      yAxisId="right"
                      type="monotone"
                      dataKey="avg_speed_kmh"
                      name="Avg Speed (km/h)"
                      stroke="#34D399"
                      strokeWidth={2}
                      dot={false}
                    />
                  </LineChart>
                </ResponsiveContainer>
              </div>

              <div className="mt-4 border-t border-slate-800 pt-3">
                <div className="text-xs font-medium text-slate-300">Injected Synthetic OD Demand</div>
                <div className="mt-2 max-h-[145px] overflow-y-auto space-y-1.5 text-xs">
                  {simulationResult.demands.map((d) => (
                    <div
                      key={d.id}
                      className="flex items-center justify-between gap-2 border-b border-slate-800/70 pb-1"
                    >
                      <span className="truncate text-slate-300">{d.name}</span>
                      <span className="font-mono text-sky-300 tabular-nums shrink-0">
                        {d.total_vehicles_window} veh ({d.flow_veh_hr}/hr)
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>

          <div className="rounded-lg border border-slate-800 bg-[#111827] p-5">
            <h3 className="font-display text-sm font-semibold text-slate-100">
              Corridor Link Performance (UXsim Output)
            </h3>
            <div className="mt-3 overflow-x-auto">
              <table className="w-full border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-800 text-[11px] uppercase tracking-wider text-slate-400">
                    <th className="py-2 pr-4">Corridor Link</th>
                    <th className="py-2 pr-4">Status</th>
                    <th className="py-2 pr-4 text-right">Volume (veh)</th>
                    <th className="py-2 pr-4 text-right">Avg Time (min)</th>
                    <th className="py-2 pr-4 text-right">Delay Ratio</th>
                    <th className="py-2 pr-4 text-right">Peak Queue (m)</th>
                    <th className="py-2 text-right">Utilization</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/70 font-mono tabular-nums">
                  {sortedLinks.map((lm) => (
                    <tr key={lm.id} className="hover:bg-slate-800/40">
                      <td className="py-2 pr-4 font-sans text-slate-200">{lm.name}</td>
                      <td className="py-2 pr-4">
                        <span
                          className={
                            lm.status === 'closed'
                              ? 'text-red-400'
                              : lm.status === 'restricted'
                                ? 'text-amber-300'
                                : 'text-emerald-400'
                          }
                        >
                          {lm.status}
                        </span>
                      </td>
                      <td className="py-2 pr-4 text-right text-slate-200">{lm.traffic_volume}</td>
                      <td className="py-2 pr-4 text-right text-slate-200">
                        {lm.avg_travel_time_min}
                      </td>
                      <td
                        className={`py-2 pr-4 text-right ${
                          lm.delay_ratio >= 1.3
                            ? 'text-red-400'
                            : lm.delay_ratio >= 1.08
                              ? 'text-amber-300'
                              : 'text-slate-300'
                        }`}
                      >
                        {lm.delay_ratio.toFixed(2)}x
                      </td>
                      <td className="py-2 pr-4 text-right text-slate-200">
                        {lm.queue_length_m.toLocaleString()} m
                      </td>
                      <td className="py-2 text-right text-sky-300">{lm.utilization_pct}%</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </>
      ) : (
        <div className="flex flex-col items-center justify-center rounded-lg border border-slate-800 bg-[#111827] px-6 py-16 text-center">
          <SlidersHorizontal className="h-8 w-8 text-sky-400" aria-hidden="true" />
          <h3 className="mt-3 font-display text-sm font-semibold text-slate-100">
            Ready to Simulate Rajamahendravaram Corridor Traffic
          </h3>
          <p className="mt-1 max-w-md text-xs text-slate-400">
            Click &ldquo;Run Baseline / Active Simulation&rdquo; above to execute the UXsim kinematic wave model
            and inspect real-time vehicle movements across the three Godavari bridges.
          </p>
        </div>
      )}
    </div>
  );
};
