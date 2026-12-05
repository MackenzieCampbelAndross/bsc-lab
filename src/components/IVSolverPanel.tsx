import React, { useMemo, useState } from 'react';
import { Calculator, CheckCircle2, AlertTriangle } from 'lucide-react';
import {
  solveImpliedVolatility,
  type OptionType,
} from '../engine/blackScholes';
import type { MarketParams } from '../engine/strategies';

interface IVSolverPanelProps {
  market: MarketParams;
  onApplyVolatility: (ivDecimal: number) => void;
}

export const IVSolverPanel: React.FC<IVSolverPanelProps> = ({
  market,
  onApplyVolatility,
}) => {
  const [optionType, setOptionType] = useState<OptionType>('call');
  const [strike, setStrike] = useState<number>(Math.round(market.spot));
  const [marketPrice, setMarketPrice] = useState<number>(5.25);

  const result = useMemo(
    () =>
      solveImpliedVolatility(
        optionType,
        marketPrice,
        market.spot,
        strike,
        market.daysToExpiry / 365,
        market.rate,
        market.dividend
      ),
    [optionType, marketPrice, market.spot, strike, market.daysToExpiry, market.rate, market.dividend]
  );

  return (
    <div className="rounded-xl border border-slate-800/90 bg-slate-900/60 p-4">
      <div className="mb-3 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Calculator className="h-4 w-4 text-cyan-400" />
          <h3 className="text-sm font-semibold text-slate-100">
            Newton-Raphson IV Solver
          </h3>
        </div>
        <span className="text-[11px] text-slate-500">tol = 1e-7</span>
      </div>

      <div className="grid grid-cols-3 gap-2.5">
        <div>
          <label className="mb-1 block text-[11px] text-slate-400">Type</label>
          <select
            value={optionType}
            onChange={(e) => setOptionType(e.target.value as OptionType)}
            className="w-full rounded-lg border border-slate-700/80 bg-slate-950 px-2.5 py-1.5 text-xs text-slate-100 focus:border-cyan-500 focus:outline-none"
          >
            <option value="call">Call</option>
            <option value="put">Put</option>
          </select>
        </div>

        <div>
          <label className="mb-1 block text-[11px] text-slate-400">Strike ($)</label>
          <input
            type="number"
            min={1}
            step={1}
            value={strike}
            onChange={(e) => setStrike(Math.max(1, Number(e.target.value) || 1))}
            className="font-mono-num w-full rounded-lg border border-slate-700/80 bg-slate-950 px-2.5 py-1.5 text-xs text-slate-100 focus:border-cyan-500 focus:outline-none"
          />
        </div>

        <div>
          <label className="mb-1 block text-[11px] text-slate-400">Mkt Price ($)</label>
          <input
            type="number"
            min={0.01}
            step={0.05}
            value={marketPrice}
            onChange={(e) => setMarketPrice(Math.max(0.01, Number(e.target.value) || 0.01))}
            className="font-mono-num w-full rounded-lg border border-slate-700/80 bg-slate-950 px-2.5 py-1.5 text-xs text-slate-100 focus:border-cyan-500 focus:outline-none"
          />
        </div>
      </div>

      <div className="mt-3 flex items-center justify-between rounded-lg border border-slate-800 bg-slate-950/70 px-3 py-2">
        {result.converged && result.iv !== null ? (
          <>
            <div className="flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4 text-emerald-400" />
              <div>
                <div className="font-mono-num text-sm font-semibold text-emerald-400">
                  {(result.iv * 100).toFixed(2)}% IV
                </div>
                <div className="text-[11px] text-slate-500">
                  Converged in {result.iterations} iterations
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={() => onApplyVolatility(Number(result.iv!.toFixed(4)))}
              className="rounded-md bg-cyan-500/15 px-2.5 py-1 text-xs font-medium text-cyan-300 transition hover:bg-cyan-500/25"
            >
              Apply IV
            </button>
          </>
        ) : (
          <div className="flex items-center gap-2 text-xs text-amber-400">
            <AlertTriangle className="h-4 w-4 shrink-0" />
            <span>{result.message ?? 'Could not converge'}</span>
          </div>
        )}
      </div>
    </div>
  );
};
