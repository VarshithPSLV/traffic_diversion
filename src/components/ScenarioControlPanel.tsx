import React from 'react';
import { Search } from 'lucide-react';
import type { RoadFilterClass } from '../types/traffic';
import type { FilteredSummary } from '../utils/networkStats';

export interface ScenarioControlPanelProps {
  roadFilter: RoadFilterClass;
  searchQuery: string;
  showJunctions: boolean;
  showLabels: boolean;
  filteredSummary: FilteredSummary;
  onChangeRoadFilter: (filter: RoadFilterClass) => void;
  onChangeSearchQuery: (query: string) => void;
  onToggleJunctions: () => void;
  onToggleLabels: () => void;
  onResetFilters: () => void;
}

const FILTER_OPTIONS: { value: RoadFilterClass; label: string }[] = [
  { value: 'all', label: 'All' },
  { value: 'bridge', label: 'Bridges' },
  { value: 'highway', label: 'Highways' },
  { value: 'arterial', label: 'Arterials' },
  { value: 'connector', label: 'Local' },
];

export const ScenarioControlPanel: React.FC<ScenarioControlPanelProps> = ({
  roadFilter,
  searchQuery,
  showJunctions,
  showLabels,
  filteredSummary,
  onChangeRoadFilter,
  onChangeSearchQuery,
  onToggleJunctions,
  onToggleLabels,
  onResetFilters,
}) => {
  return (
    <div className="rounded-lg border border-slate-800 bg-[#111827] p-4">
      <div className="flex items-center justify-between gap-2 border-b border-slate-800 pb-3">
        <div>
          <h3 className="font-display text-sm font-semibold text-slate-100">
            Corridor Filter &amp; Layer Controls
          </h3>
          <p className="text-xs text-slate-400">
            Filter Rajamahendravaram OSM links and junction layers
          </p>
        </div>
        {(roadFilter !== 'all' || searchQuery !== '') && (
          <button
            type="button"
            onClick={onResetFilters}
            className="text-xs font-medium text-sky-400 transition-colors hover:text-sky-300 whitespace-nowrap shrink-0"
          >
            Reset
          </button>
        )}
      </div>

      <div className="mt-4 space-y-4">
        <div>
          <span className="mb-2 block text-xs font-medium text-slate-300">Road Class Filter</span>
          <div className="flex flex-wrap gap-1.5" role="group" aria-label="Filter by road class">
            {FILTER_OPTIONS.map((opt) => {
              const active = roadFilter === opt.value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => onChangeRoadFilter(opt.value)}
                  className={`rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                    active
                      ? 'bg-sky-500 text-slate-950'
                      : 'border border-slate-700 bg-slate-900/70 text-slate-300 hover:bg-slate-800'
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
        </div>

        <div>
          <label htmlFor="corridor-search" className="mb-1.5 block text-xs font-medium text-slate-300">
            Search Segments
          </label>
          <div className="relative">
            <Search
              className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-slate-400"
              aria-hidden="true"
            />
            <input
              id="corridor-search"
              type="text"
              value={searchQuery}
              onChange={(e) => onChangeSearchQuery(e.target.value)}
              placeholder="Search Gammon, NH-16, Kovvur..."
              className="w-full rounded-md border border-slate-700 bg-[#0B1120] py-2 pr-3 pl-9 text-xs text-slate-100 placeholder:text-slate-500 focus:border-sky-500 focus:outline-none"
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-4 pt-1">
          <label className="flex cursor-pointer items-center gap-2 text-xs text-slate-300">
            <input
              type="checkbox"
              checked={showJunctions}
              onChange={onToggleJunctions}
              className="h-3.5 w-3.5 rounded border-slate-600 bg-slate-900 text-sky-500 focus:ring-sky-500"
            />
            Show Junctions
          </label>
          <label className="flex cursor-pointer items-center gap-2 text-xs text-slate-300">
            <input
              type="checkbox"
              checked={showLabels}
              onChange={onToggleLabels}
              className="h-3.5 w-3.5 rounded border-slate-600 bg-slate-900 text-sky-500 focus:ring-sky-500"
            />
            Show Map Tooltips
          </label>
        </div>

        <div className="grid grid-cols-3 gap-3 border-t border-slate-800 pt-3 text-xs">
          <div>
            <div className="text-slate-400">Visible Links</div>
            <div className="mt-0.5 font-mono font-semibold text-slate-100 tabular-nums">
              {filteredSummary.segmentCount}
            </div>
          </div>
          <div>
            <div className="text-slate-400">Visible Length</div>
            <div className="mt-0.5 font-mono font-semibold text-slate-100 tabular-nums">
              {filteredSummary.totalLengthKm} km
            </div>
          </div>
          <div>
            <div className="text-slate-400">Mean Speed</div>
            <div className="mt-0.5 font-mono font-semibold text-slate-100 tabular-nums">
              {filteredSummary.avgSpeedKmh} km/h
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
