import React from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type { RoadClassBreakdown } from '../types/traffic';

export interface RoadCapacityChartProps {
  data: RoadClassBreakdown[];
}

export const RoadCapacityChart: React.FC<RoadCapacityChartProps> = ({ data }) => {
  return (
    <div className="rounded-lg border border-slate-800 bg-[#111827] p-4">
      <div className="mb-4 flex flex-wrap items-baseline justify-between gap-2">
        <div>
          <h3 className="font-display text-sm font-semibold text-slate-100">
            Road Class Length &amp; Capacity Profile
          </h3>
          <p className="text-xs text-slate-400">
            OpenStreetMap + OSMnx Network · Length (km) vs. Mean Hourly Capacity (veh/hr)
          </p>
        </div>
        <span className="font-mono text-xs text-slate-400 tabular-nums">
          {data.length} road classes
        </span>
      </div>

      {data.length === 0 ? (
        <div className="flex h-56 items-center justify-center text-sm text-slate-400">
          No road class metrics available.
        </div>
      ) : (
        <div className="h-60 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={data} margin={{ top: 8, right: 16, left: 0, bottom: 4 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#1E293B" vertical={false} />
              <XAxis
                dataKey="road_class"
                stroke="#94A3B8"
                fontSize={12}
                tickLine={false}
                axisLine={{ stroke: '#334155' }}
              />
              <YAxis
                yAxisId="left"
                stroke="#38BDF8"
                fontSize={11}
                tickLine={false}
                axisLine={false}
                unit=" km"
              />
              <YAxis
                yAxisId="right"
                orientation="right"
                stroke="#10B981"
                fontSize={11}
                tickLine={false}
                axisLine={false}
              />
              <Tooltip
                contentStyle={{
                  backgroundColor: '#0F172A',
                  borderColor: '#334155',
                  borderRadius: '0.5rem',
                  fontSize: '12px',
                  color: '#F1F5F9',
                }}
              />
              <Bar
                yAxisId="left"
                dataKey="length_km"
                name="Total Length (km)"
                fill="#0EA5E9"
                radius={[4, 4, 0, 0]}
                maxBarSize={40}
              />
              <Bar
                yAxisId="right"
                dataKey="avg_capacity_veh_hr"
                name="Avg Capacity (veh/hr)"
                fill="#10B981"
                radius={[4, 4, 0, 0]}
                maxBarSize={40}
              />
            </BarChart>
          </ResponsiveContainer>
        </div>
      )}
    </div>
  );
};
