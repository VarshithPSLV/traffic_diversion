import React, { useState } from 'react';
import { BarChart3, BookmarkPlus, FileText, Trash2 } from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip as RechartsTooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type {
  SavedScenarioRecord,
  ThreeWayComparisonResult,
} from '../types/traffic';
import { formatDeltaLabel } from '../utils/networkStats';

export interface ScenarioComparisonViewProps {
  comparison: ThreeWayComparisonResult | null;
  savedScenarios: SavedScenarioRecord[];
  isComparing: boolean;
  isSaving: boolean;
  compareError: string | null;
  onRunComparison: () => void;
  onSaveScenario: (name: string, notes: string) => void;
  onLoadScenario: (record: SavedScenarioRecord) => void;
  onDeleteScenario: (id: string) => void;
  onProceedToBriefing: () => void;
}

export const ScenarioComparisonView: React.FC<ScenarioComparisonViewProps> = ({
  comparison,
  savedScenarios,
  isComparing,
  isSaving,
  compareError,
  onRunComparison,
  onSaveScenario,
  onLoadScenario,
  onDeleteScenario,
  onProceedToBriefing,
}) => {
  const [scenarioName, setScenarioName] = useState('Gammon Bridge Closure — GA Diversion');
  const [scenarioNotes, setScenarioNotes] = useState(
    'Evening peak diversion balancing Road-cum-Rail Bridge and Dowleswaram Barrage.'
  );

  const chartData = comparison
    ? comparison.scenarios.map((s) => ({
        name:
          s.key === 'baseline'
            ? 'Baseline'
            : s.key === 'unoptimized_closure'
              ? 'Closure (Unopt)'
              : 'GA Optimized',
        avg_travel_time: s.metrics.avg_travel_time_min,
        total_delay: s.metrics.total_delay_veh_hr,
        max_queue_100m: Number((s.metrics.max_queue_length_m / 100).toFixed(1)),
      }))
    : [];

  return (
    <div className="space-y-6">
      <div className="rounded-lg border border-slate-800 bg-[#111827] p-5">
        <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-800 pb-4">
          <div>
            <h2 className="font-display text-sm font-semibold text-slate-100">
              Three-Way Scenario Comparison &amp; Plan Persistence
            </h2>
            <p className="mt-1 text-xs text-slate-400">
              Evaluates Normal Baseline vs. Unoptimized Bridge Closure (DUO) vs. GA-Optimized
              Diversion under identical synthetic demand conditions.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={onRunComparison}
              disabled={isComparing}
              className="inline-flex items-center gap-2 rounded-md bg-sky-500 px-4 py-2 text-xs font-semibold text-slate-950 hover:bg-sky-400 disabled:opacity-60 whitespace-nowrap shrink-0"
            >
              <BarChart3 className="h-3.5 w-3.5" aria-hidden="true" />
              {isComparing ? 'Running 3-Way Comparison...' : 'Run 3-Way UXsim Comparison'}
            </button>
            <button
              type="button"
              onClick={onProceedToBriefing}
              className="inline-flex items-center gap-1.5 rounded-md border border-slate-700 bg-slate-900 px-3 py-2 text-xs font-medium text-emerald-300 hover:bg-slate-800 whitespace-nowrap shrink-0"
            >
              <FileText className="h-3.5 w-3.5" aria-hidden="true" />
              Prepare Police Briefing PDF
            </button>
          </div>
        </div>

        {compareError && (
          <div className="mt-4 rounded-md border border-red-900/70 bg-red-950/30 px-3 py-2 text-xs text-red-200">
            Comparison failed: {compareError}
          </div>
        )}

        {comparison && (
          <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-3">
            {comparison.scenarios.map((sc) => (
              <div
                key={sc.key}
                className={`rounded-lg border p-4 ${
                  sc.key === 'ga_optimized'
                    ? 'border-emerald-800/80 bg-emerald-950/15'
                    : sc.key === 'unoptimized_closure'
                      ? 'border-amber-800/70 bg-amber-950/15'
                      : 'border-slate-800 bg-slate-900/50'
                }`}
              >
                <div className="font-display text-xs font-semibold text-slate-100">{sc.label}</div>
                <dl className="mt-3 space-y-2 text-xs font-mono tabular-nums">
                  <div className="flex justify-between">
                    <dt className="font-sans text-slate-400">Avg Travel Time</dt>
                    <dd className="text-slate-100">{sc.metrics.avg_travel_time_min} min</dd>
                  </div>
                  <div className="flex justify-between">
                    <dt className="font-sans text-slate-400">Total Delay</dt>
                    <dd className="text-slate-100">{sc.metrics.total_delay_veh_hr} veh-hr</dd>
                  </div>
                  <div className="flex justify-between">
                    <dt className="font-sans text-slate-400">Max Queue Length</dt>
                    <dd className="text-slate-100">
                      {sc.metrics.max_queue_length_m.toLocaleString()} m
                    </dd>
                  </div>
                  <div className="flex justify-between">
                    <dt className="font-sans text-slate-400">Completed / Demand</dt>
                    <dd className="text-slate-100">
                      {sc.metrics.completed_vehicles} / {sc.metrics.total_demand_vehicles}
                    </dd>
                  </div>
                  <div className="flex justify-between">
                    <dt className="font-sans text-slate-400">Congestion Rating</dt>
                    <dd className="text-sky-300">{sc.metrics.congestion_level}</dd>
                  </div>
                </dl>
              </div>
            ))}
          </div>
        )}
      </div>

      {comparison && (
        <>
          <div className="grid gap-6 lg:grid-cols-2">
            <div className="rounded-lg border border-slate-800 bg-[#111827] p-5">
              <h3 className="font-display text-sm font-semibold text-slate-100">
                Performance Comparison (Time, Delay &amp; Queue ×100m)
              </h3>
              <div className="mt-4 h-[260px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={chartData} margin={{ top: 10, right: 12, left: -12, bottom: 0 }}>
                    <CartesianGrid stroke="#1E293B" strokeDasharray="3 3" />
                    <XAxis dataKey="name" stroke="#94A3B8" fontSize={11} />
                    <YAxis stroke="#94A3B8" fontSize={11} />
                    <RechartsTooltip
                      contentStyle={{
                        backgroundColor: '#0F172A',
                        borderColor: '#334155',
                        borderRadius: '8px',
                        fontSize: '12px',
                      }}
                    />
                    <Legend wrapperStyle={{ fontSize: '11px' }} />
                    <Bar dataKey="avg_travel_time" name="Avg Travel Time (min)" fill="#38BDF8" />
                    <Bar dataKey="total_delay" name="Total Delay (veh-hr)" fill="#F59E0B" />
                    <Bar dataKey="max_queue_100m" name="Max Queue (×100m)" fill="#EF4444" />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="rounded-lg border border-slate-800 bg-[#111827] p-5">
              <h3 className="font-display text-sm font-semibold text-slate-100">
                GA Optimization Improvements vs. Unoptimized Closure
              </h3>
              <div className="mt-4 grid grid-cols-2 gap-3 text-xs">
                {[
                  {
                    label: 'Max Queue Reduction',
                    val: comparison.improvements_vs_unoptimized.queue_reduction_pct,
                  },
                  {
                    label: 'Total Delay Reduction',
                    val: comparison.improvements_vs_unoptimized.delay_reduction_pct,
                  },
                  {
                    label: 'Avg Travel Time Delta',
                    val: comparison.improvements_vs_unoptimized.travel_time_reduction_pct,
                  },
                  {
                    label: 'Throughput Gain',
                    val: comparison.improvements_vs_unoptimized.throughput_gain_pct,
                  },
                ].map((item) => {
                  const fmt = formatDeltaLabel(item.val, true);
                  return (
                    <div
                      key={item.label}
                      className="rounded-md border border-slate-800 bg-slate-900/60 p-3"
                    >
                      <div className="text-slate-400">{item.label}</div>
                      <div className={`mt-1 font-mono text-lg font-bold tabular-nums ${fmt.toneClass}`}>
                        {fmt.text}
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="mt-5 border-t border-slate-800 pt-4">
                <div className="text-xs font-medium text-slate-200">Save Current Scenario Plan</div>
                <div className="mt-2 flex flex-col gap-2 sm:flex-row">
                  <input
                    type="text"
                    value={scenarioName}
                    onChange={(e) => setScenarioName(e.target.value)}
                    placeholder="Scenario name"
                    aria-label="Scenario plan name"
                    className="flex-1 rounded-md border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs text-slate-100"
                  />
                  <button
                    type="button"
                    disabled={isSaving || !scenarioName.trim()}
                    onClick={() => onSaveScenario(scenarioName.trim(), scenarioNotes.trim())}
                    className="inline-flex items-center justify-center gap-1.5 rounded-md bg-emerald-500 px-3 py-1.5 text-xs font-semibold text-slate-950 hover:bg-emerald-400 disabled:opacity-60 whitespace-nowrap"
                  >
                    <BookmarkPlus className="h-3.5 w-3.5" aria-hidden="true" />
                    {isSaving ? 'Saving...' : 'Save Scenario'}
                  </button>
                </div>
                <input
                  type="text"
                  value={scenarioNotes}
                  onChange={(e) => setScenarioNotes(e.target.value)}
                  placeholder="Optional operational notes"
                  aria-label="Scenario notes"
                  className="mt-2 w-full rounded-md border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs text-slate-300"
                />
              </div>
            </div>
          </div>

          <div className="rounded-lg border border-slate-800 bg-[#111827] p-5">
            <h3 className="font-display text-sm font-semibold text-slate-100">
              Road-Level Congestion Heatmap Matrix
            </h3>
            <div className="mt-3 overflow-x-auto">
              <table className="w-full border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-800 text-[11px] uppercase tracking-wider text-slate-400">
                    <th className="py-2 pr-4">Corridor</th>
                    <th className="py-2 pr-4 text-right">Base Vol</th>
                    <th className="py-2 pr-4 text-right">Unopt Vol</th>
                    <th className="py-2 pr-4 text-right">GA Vol</th>
                    <th className="py-2 pr-4 text-right">Unopt Queue</th>
                    <th className="py-2 pr-4 text-right">GA Queue</th>
                    <th className="py-2 text-right">GA Delay Ratio</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/70 font-mono tabular-nums">
                  {comparison.road_comparison.map((row) => (
                    <tr key={row.link_id} className="hover:bg-slate-800/40">
                      <td className="py-2 pr-4 font-sans text-slate-200">{row.name}</td>
                      <td className="py-2 pr-4 text-right text-slate-400">{row.baseline_volume}</td>
                      <td className="py-2 pr-4 text-right text-amber-300">
                        {row.unoptimized_volume}
                      </td>
                      <td className="py-2 pr-4 text-right text-emerald-300">
                        {row.optimized_volume}
                      </td>
                      <td className="py-2 pr-4 text-right text-amber-300">
                        {row.unoptimized_queue_m} m
                      </td>
                      <td className="py-2 pr-4 text-right text-emerald-300">
                        {row.optimized_queue_m} m
                      </td>
                      <td className="py-2 text-right text-sky-300">
                        {row.optimized_delay_ratio.toFixed(2)}x
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}

      <div className="rounded-lg border border-slate-800 bg-[#111827] p-5">
        <h3 className="font-display text-sm font-semibold text-slate-100">
          Saved Scenarios Library ({savedScenarios.length})
        </h3>
        {savedScenarios.length === 0 ? (
          <p className="mt-2 text-xs text-slate-400">
            No saved plans yet. Run a 3-way comparison above and save it for instant reopening.
          </p>
        ) : (
          <div className="mt-3 grid gap-3 md:grid-cols-2">
            {savedScenarios.map((rec) => (
              <div
                key={rec.id}
                className="flex items-center justify-between gap-3 rounded-md border border-slate-800 bg-slate-900/60 p-3 text-xs"
              >
                <div className="min-w-0">
                  <div className="truncate font-medium text-slate-100">{rec.name}</div>
                  <div className="mt-0.5 truncate text-slate-400">{rec.notes || rec.id}</div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => onLoadScenario(rec)}
                    className="rounded border border-sky-500/40 bg-sky-500/15 px-2.5 py-1 text-sky-300 hover:bg-sky-500/25"
                  >
                    Reopen
                  </button>
                  <button
                    type="button"
                    onClick={() => onDeleteScenario(rec.id)}
                    aria-label={`Delete ${rec.name}`}
                    className="rounded p-1 text-slate-400 hover:bg-slate-800 hover:text-red-300"
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
