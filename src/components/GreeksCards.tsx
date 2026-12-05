import React from 'react';
import type { StrategySummary } from '../engine/strategies';

interface GreeksCardsProps {
  summary: StrategySummary;
}

export const GreeksCards: React.FC<GreeksCardsProps> = ({ summary }) => {
  const cards = [
    {
      label: 'Delta (Δ)',
      value: summary.netDelta,
      decimals: 2,
      unit: 'shares equiv.',
      hint: 'Spot directional exposure',
    },
    {
      label: 'Gamma (Γ)',
      value: summary.netGamma,
      decimals: 3,
      unit: 'Δ / $1 move',
      hint: 'Convexity / delta acceleration',
    },
    {
      label: 'Theta (Θ)',
      value: summary.netTheta,
      decimals: 2,
      prefix: '$',
      unit: '/ calendar day',
      hint: 'Daily time decay P&L',
    },
    {
      label: 'Vega (ν)',
      value: summary.netVega,
      decimals: 2,
      prefix: '$',
      unit: '/ 1% IV move',
      hint: 'Volatility sensitivity',
    },
    {
      label: 'Rho (ρ)',
      value: summary.netRho,
      decimals: 2,
      prefix: '$',
      unit: '/ 1% rate move',
      hint: 'Interest rate sensitivity',
    },
  ];

  return (
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
      {cards.map((c) => {
        const isPos = c.value > 1e-5;
        const isNeg = c.value < -1e-5;
        const colorClass = isPos
          ? 'text-emerald-400'
          : isNeg
            ? 'text-rose-400'
            : 'text-slate-200';
        const sign = isPos ? '+' : isNeg ? '-' : '';
        const formatted = `${sign}${c.prefix ?? ''}${Math.abs(c.value).toFixed(c.decimals)}`;

        return (
          <div
            key={c.label}
            className="rounded-xl border border-slate-800/90 bg-slate-900/60 p-3.5 transition-colors hover:border-slate-700"
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-slate-400">{c.label}</span>
              <span className="text-[10px] text-slate-500">{c.unit}</span>
            </div>
            <div className={`font-mono-num mt-1.5 text-xl font-semibold tracking-tight ${colorClass}`}>
              {formatted}
            </div>
            <p className="mt-1 text-[11px] text-slate-500">{c.hint}</p>
          </div>
        );
      })}
    </div>
  );
};
