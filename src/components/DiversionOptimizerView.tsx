import React, { useMemo, useState } from 'react';
import { ArrowRight, GitBranch, Play, ShieldCheck } from 'lucide-react';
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
  GAOptimizationResult,
  GAOptionsPayload,
  IncidentConfigPayload,
} from '../types/traffic';
import { formatDeltaLabel, verifyAllocationConservation } from '../utils/networkStats';
import { CorridorSimMap, type HighlightedDiversionOverlay } from './CorridorSimMap';
import { StatCard } from './StatCard';

export interface DiversionOptimizerViewProps {
  corridor: CorridorGraphPayload | null;
  activeIncidents: IncidentConfigPayload[];
  gaOptions: GAOptionsPayload;
  gaResult: GAOptimizationResult | null;
  isOptimizing: boolean;
  optimizerError: string | null;
  onChangeGAOptions: (next: GAOptionsPayload) => void;
  onRunOptimizer: () => void;
  onProceedToComparison: () => void;
}

export const DiversionOptimizerView: React.FC<DiversionOptimizerViewProps> = ({
  corridor,
  activeIncidents,
  gaOptions,
  gaResult,
  isOptimizing,
  optimizerError,
  onChangeGAOptions,
  onRunOptimizer,
  onProceedToComparison,
}) => {
  const [selectedOdFilter, setSelectedOdFilter] = useState<string>('ALL');

  const diversionOverlays: HighlightedDiversionOverlay[] = useMemo(() => {
    if (!gaResult) return [];
    const items: HighlightedDiversionOverlay[] = [];
    const palette = ['#10B981', '#F59E0B', '#38BDF8'];
    let colorIdx = 0;

    for (const od of gaResult.best_plan.od_allocations) {
      if (selectedOdFilter !== 'ALL' && od.od_id !== selectedOdFilter) continue;
      for (const r of od.routes) {
        if (r.share_pct >= 12) {
          items.push({
            id: r.route_id,
            label: `${od.od_id}: ${r.bridges_crossed}`,
            sharePct: r.share_pct,
            coordinates: r.coordinates,
            color: palette[colorIdx % palette.length],
          });
          colorIdx += 1;
        }
      }
    }
    return items.slice(0, 8);
  }, [gaResult, selectedOdFilter]);

  const conservationValid = gaResult
    ? verifyAllocationConservation(gaResult.best_plan.od_allocations)
    : false;

  const delayDelta = gaResult
    ? formatDeltaLabel(gaResult.improvements_vs_unoptimized.delay_reduction_pct, true)
    : null;
  const queueDelta = gaResult
    ? formatDeltaLabel(gaResult.improvements_vs_unoptimized.queue_reduction_pct, true)
    : null;

  return (
    <div className="space-y-6">
      <div className="rounded-lg border border-slate-800 bg-[#111827] p-5">
        <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-800 pb-4">
          <div>
            <h2 className="font-display text-sm font-semibold text-slate-100">
              Custom Genetic Algorithm Diversion Optimizer (UXsim-in-the-Loop)
            </h2>
            <p className="mt-1 text-xs text-slate-400">
              Evolves multi-OD route allocations using tournament selection, arithmetic crossover,
              perturbation mutation, elitism, and UXsim kinematic wave fitness evaluation.
              {activeIncidents.length === 0 &&
                ' Defaults to Gammon Bridge (NH-16) full closure if no incidents are queued.'}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={onRunOptimizer}
              disabled={isOptimizing}
              className="inline-flex items-center gap-2 rounded-md bg-emerald-500 px-4 py-2 text-xs font-semibold text-slate-950 transition-colors hover:bg-emerald-400 disabled:opacity-60 whitespace-nowrap shrink-0"
            >
              <Play className="h-3.5 w-3.5" aria-hidden="true" />
              {isOptimizing ? 'Evolving Diversions (UXsim)...' : 'Run Genetic Algorithm'}
            </button>
            <button
              type="button"
              onClick={onProceedToComparison}
              className="inline-flex items-center gap-1.5 rounded-md border border-slate-700 bg-slate-900 px-3 py-2 text-xs font-medium text-sky-300 hover:bg-slate-800 whitespace-nowrap shrink-0"
            >
              3-Way Scenario Comparison
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>
        </div>

        <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <label className="block space-y-1 text-xs">
            <span className="font-medium text-slate-300">
              Population Size ({gaOptions.population_size})
            </span>
            <input
              type="range"
              min={6}
              max={20}
              step={2}
              value={gaOptions.population_size}
              onChange={(e) =>
                onChangeGAOptions({ ...gaOptions, population_size: Number(e.target.value) })
              }
              className="w-full accent-emerald-400"
            />
          </label>

          <label className="block space-y-1 text-xs">
            <span className="font-medium text-slate-300">
              Generations ({gaOptions.generations})
            </span>
            <input
              type="range"
              min={4}
              max={16}
              step={2}
              value={gaOptions.generations}
              onChange={(e) =>
                onChangeGAOptions({ ...gaOptions, generations: Number(e.target.value) })
              }
              className="w-full accent-emerald-400"
            />
          </label>

          <label className="block space-y-1 text-xs">
            <span className="font-medium text-slate-300">
              Mutation Rate ({Math.round(gaOptions.mutation_rate * 100)}%)
            </span>
            <input
              type="range"
              min={0.1}
              max={0.6}
              step={0.05}
              value={gaOptions.mutation_rate}
              onChange={(e) =>
                onChangeGAOptions({ ...gaOptions, mutation_rate: Number(e.target.value) })
              }
              className="w-full accent-sky-400"
            />
          </label>

          <label className="block space-y-1 text-xs">
            <span className="font-medium text-slate-300">
              Candidate Routes / OD ({gaOptions.k_routes})
            </span>
            <select
              value={gaOptions.k_routes}
              onChange={(e) =>
                onChangeGAOptions({ ...gaOptions, k_routes: Number(e.target.value) })
              }
              className="w-full rounded-md border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs text-slate-100"
            >
              <option value={2}>2 Distinct Corridors</option>
              <option value={3}>3 Bridge-Diverse Corridors</option>
              <option value={4}>4 Candidate Routes</option>
            </select>
          </label>
        </div>

        <div className="mt-4 flex flex-wrap items-center gap-6 border-t border-slate-800 pt-3 text-xs">
          <label className="inline-flex items-center gap-2 text-slate-300 cursor-pointer">
            <input
              type="checkbox"
              checked={gaOptions.avoid_pedestrian_zones}
              onChange={(e) =>
                onChangeGAOptions({ ...gaOptions, avoid_pedestrian_zones: e.target.checked })
              }
              className="rounded border-slate-700 bg-slate-900 accent-emerald-400"
            />
            Avoid Pedestrian-Sensitive Core Streets (Market Road)
          </label>
          <label className="inline-flex items-center gap-2 text-slate-300 cursor-pointer">
            <input
              type="checkbox"
              checked={gaOptions.protect_emergency_corridors}
              onChange={(e) =>
                onChangeGAOptions({ ...gaOptions, protect_emergency_corridors: e.target.checked })
              }
              className="rounded border-slate-700 bg-slate-900 accent-emerald-400"
            />
            Protect Hospital / Emergency Access Corridors
          </label>
        </div>

        {optimizerError && (
          <div className="mt-4 rounded-md border border-red-900/70 bg-red-950/30 px-3 py-2 text-xs text-red-200">
            Optimizer error: {optimizerError}
          </div>
        )}
      </div>

      {gaResult ? (
        <>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <StatCard
              label="GA Fitness Improvement"
              value={`${gaResult.execution_stats.fitness_improvement_pct}%`}
              sourceNote={`${gaResult.execution_stats.uxsim_evaluations} UXsim runs (${gaResult.execution_stats.cache_hits} cached) in ${gaResult.execution_stats.execution_time_sec}s`}
              tone="emerald"
            />
            <StatCard
              label="Peak Queue Reduction"
              value={`${gaResult.optimized_simulation.metrics.max_queue_length_m.toLocaleString()} m`}
              sourceNote={`Unoptimized: ${gaResult.unoptimized_closure_metrics.max_queue_length_m.toLocaleString()} m (${queueDelta?.text})`}
              tone="cyan"
            />
            <StatCard
              label="Delay Delta vs. Unoptimized"
              value={`${gaResult.optimized_simulation.metrics.total_delay_veh_hr} veh-hr`}
              sourceNote={`Unoptimized: ${gaResult.unoptimized_closure_metrics.total_delay_veh_hr} veh-hr (${delayDelta?.text})`}
              tone="cyan"
            />
            <StatCard
              label="Demand Conservation Check"
              value={conservationValid ? '100% Conserved' : 'Warning'}
              sourceNote={`Closed links excluded: ${gaResult.availability.length} · All OD sums = 100%`}
              tone={conservationValid ? 'emerald' : 'amber'}
            />
          </div>

          <div className="grid gap-6 xl:grid-cols-3">
            <div className="xl:col-span-2">
              <CorridorSimMap
                title="GA-Optimized Diversion Corridors"
                subtitle="Green/amber lines show optimal traffic splits avoiding closed bridges"
                corridor={corridor}
                linkMetrics={gaResult.optimized_simulation.link_metrics}
                closedLinkIds={gaResult.availability}
                diversionRoutes={diversionOverlays}
              />
            </div>

            <div className="flex flex-col rounded-lg border border-slate-800 bg-[#111827] p-4">
              <div className="border-b border-slate-800 pb-3">
                <h3 className="font-display text-sm font-semibold text-slate-100">
                  Genetic Algorithm Convergence
                </h3>
                <p className="text-xs text-slate-400">
                  Multi-objective cost progression across {gaResult.convergence_history.length} generations
                </p>
              </div>
              <div className="mt-4 h-[250px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart
                    data={gaResult.convergence_history}
                    margin={{ top: 5, right: 12, left: -12, bottom: 0 }}
                  >
                    <CartesianGrid stroke="#1E293B" strokeDasharray="3 3" />
                    <XAxis dataKey="generation" stroke="#94A3B8" fontSize={11} />
                    <YAxis stroke="#94A3B8" fontSize={11} domain={['auto', 'auto']} />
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
                      type="monotone"
                      dataKey="best_cost"
                      name="Best Chromosome Cost"
                      stroke="#10B981"
                      strokeWidth={2.5}
                    />
                    <Line
                      type="monotone"
                      dataKey="mean_cost"
                      name="Population Mean Cost"
                      stroke="#38BDF8"
                      strokeWidth={1.75}
                      strokeDasharray="4 4"
                    />
                  </LineChart>
                </ResponsiveContainer>
              </div>

              <div className="mt-4 border-t border-slate-800 pt-3 text-xs">
                <div className="flex items-center gap-1.5 font-medium text-emerald-300">
                  <ShieldCheck className="h-4 w-4" aria-hidden="true" />
                  Top Alternative GA Candidates
                </div>
                <div className="mt-2 space-y-2">
                  {gaResult.alternative_plans.map((plan) => (
                    <div
                      key={plan.rank}
                      className="flex items-center justify-between rounded border border-slate-800 bg-slate-900/60 px-2.5 py-1.5"
                    >
                      <span className="text-slate-200">{plan.label}</span>
                      <span className="font-mono text-sky-300 tabular-nums">
                        Cost {plan.fitness_cost} · Q {plan.metrics.max_queue_length_m}m
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>

          <div className="rounded-lg border border-slate-800 bg-[#111827] p-5">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 pb-3">
              <div>
                <h3 className="font-display text-sm font-semibold text-slate-100">
                  Recommended OD Route Allocations (%)
                </h3>
                <p className="text-xs text-slate-400">
                  Filter by corridor pair to highlight specific diversion paths on the map
                </p>
              </div>
              <select
                aria-label="Filter OD corridor allocations"
                value={selectedOdFilter}
                onChange={(e) => setSelectedOdFilter(e.target.value)}
                className="rounded-md border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs text-slate-100"
              >
                <option value="ALL">All OD Corridors</option>
                {gaResult.best_plan.od_allocations.map((od) => (
                  <option key={od.od_id} value={od.od_id}>
                    {od.od_name}
                  </option>
                ))}
              </select>
            </div>

            <div className="mt-4 grid gap-4 md:grid-cols-2">
              {gaResult.best_plan.od_allocations
                .filter((od) => selectedOdFilter === 'ALL' || od.od_id === selectedOdFilter)
                .map((od) => (
                  <div
                    key={od.od_id}
                    className="rounded-md border border-slate-800 bg-slate-900/50 p-3.5 text-xs"
                  >
                    <div className="flex items-center justify-between gap-2 font-medium text-slate-100">
                      <span>{od.od_name}</span>
                      <span className="font-mono text-sky-300 tabular-nums">
                        {od.total_vehicles} veh
                      </span>
                    </div>
                    <div className="mt-2.5 space-y-2">
                      {od.routes.map((r) => (
                        <div key={r.route_id} className="space-y-1">
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-slate-300 truncate">{r.bridges_crossed}</span>
                            <span className="font-mono text-emerald-300 tabular-nums shrink-0">
                              {r.share_pct}% ({r.assigned_vehicles} veh · {r.length_km} km)
                            </span>
                          </div>
                          <div className="h-1.5 w-full overflow-hidden rounded bg-slate-800">
                            <div
                              className="h-full bg-emerald-400"
                              style={{ width: `${Math.min(100, r.share_pct)}%` }}
                            />
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
            </div>
          </div>
        </>
      ) : (
        <div className="flex flex-col items-center justify-center rounded-lg border border-slate-800 bg-[#111827] px-6 py-16 text-center">
          <GitBranch className="h-8 w-8 text-emerald-400" aria-hidden="true" />
          <h3 className="mt-3 font-display text-sm font-semibold text-slate-100">
            Genetic Algorithm Diversion Engine Ready
          </h3>
          <p className="mt-1 max-w-md text-xs text-slate-400">
            Click &ldquo;Run Genetic Algorithm&rdquo; to evaluate candidate cross-river diversion
            allocations in UXsim and minimize travel time, delays, and bridge spillover queues.
          </p>
        </div>
      )}
    </div>
  );
};
