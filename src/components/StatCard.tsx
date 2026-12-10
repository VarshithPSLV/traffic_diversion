import React from 'react';

export interface StatCardProps {
  label: string;
  value: string;
  sourceNote: string;
  tone?: 'default' | 'cyan' | 'emerald' | 'amber' | 'muted';
}

const VALUE_TONE_CLASSES: Record<NonNullable<StatCardProps['tone']>, string> = {
  default: 'text-slate-100',
  cyan: 'text-sky-300',
  emerald: 'text-emerald-400',
  amber: 'text-amber-300',
  muted: 'text-slate-400',
};

export const StatCard: React.FC<StatCardProps> = ({
  label,
  value,
  sourceNote,
  tone = 'default',
}) => {
  return (
    <div className="rounded-lg border border-slate-800 bg-[#111827] px-4 py-3.5">
      <div className="text-xs font-medium text-slate-400">{label}</div>
      <div
        className={`mt-1.5 font-mono text-xl font-semibold tracking-tight tabular-nums ${VALUE_TONE_CLASSES[tone]}`}
      >
        {value}
      </div>
      <div className="mt-1.5 text-[11px] text-slate-500">{sourceNote}</div>
    </div>
  );
};
