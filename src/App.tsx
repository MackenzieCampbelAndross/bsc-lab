import { useEffect, useMemo, useState } from 'react';
import {
  Activity,
  Copy,
  Check,
  Plus,
  RefreshCw,
  RotateCcw,
  Trash2,
  SlidersHorizontal,
} from 'lucide-react';
import {
  blackScholes,
  type LegInstrument,
  type PositionSide,
} from './engine/blackScholes';
import {
  evaluateStrategy,
  STRATEGY_PRESETS,
  type MarketParams,
  type PresetKey,
  type StrategyLeg,
} from './engine/strategies';
import {
  loadPersistedState,
  savePersistedState,
} from './utils/persistence';
import { PayoffChart } from './components/PayoffChart';
import { GreeksCards } from './components/GreeksCards';
import { IVSolverPanel } from './components/IVSolverPanel';

const DEFAULT_MARKET: MarketParams = {
  spot: 150,
  volatility: 0.28,
  daysToExpiry: 30,
  rate: 0.045,
  dividend: 0.0,
};

function formatCurrency(val: number, showSign = false): string {
  const abs = Math.abs(val);
  const sign = val < 0 ? '-' : showSign && val > 0 ? '+' : '';
  return `${sign}$${abs.toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

export default function App() {
  const initial = useMemo(() => {
    const saved = loadPersistedState();
    if (saved) return saved;
    const preset = STRATEGY_PRESETS.find((p) => p.key === 'iron_condor')!;
    return {
      market: DEFAULT_MARKET,
      legs: preset.build(DEFAULT_MARKET),
      activePreset: 'iron_condor' as PresetKey,
    };
  }, []);

  const [market, setMarket] = useState<MarketParams>(initial.market);
  const [legs, setLegs] = useState<StrategyLeg[]>(initial.legs);
  const [activePreset, setActivePreset] = useState<PresetKey | 'custom'>(
    initial.activePreset
  );
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    savePersistedState({ market, legs, activePreset });
  }, [market, legs, activePreset]);

  const summary = useMemo(
    () => evaluateStrategy(legs, market),
    [legs, market]
  );

  const selectPreset = (key: PresetKey) => {
    const preset = STRATEGY_PRESETS.find((p) => p.key === key);
    if (!preset) return;
    setActivePreset(key);
    setLegs(preset.build(market));
  };

  const repriceLegsToModel = () => {
    setLegs((prev) =>
      prev.map((leg) => {
        if (leg.instrument === 'stock') {
          return { ...leg, entryPrice: Number(market.spot.toFixed(2)) };
        }
        const bs = blackScholes(leg.instrument, {
          spot: market.spot,
          strike: leg.strike,
          timeYears: market.daysToExpiry / 365,
          rate: market.rate,
          volatility: Math.max(0.005, market.volatility + (leg.ivOffset ?? 0)),
          dividend: market.dividend,
        });
        return { ...leg, entryPrice: Number(bs.price.toFixed(2)) };
      })
    );
  };

  const addLeg = (instrument: LegInstrument) => {
    const strike = Math.max(1, Math.round(market.spot / 5) * 5);
    const entryPrice =
      instrument === 'stock'
        ? Number(market.spot.toFixed(2))
        : Number(
            blackScholes(instrument, {
              spot: market.spot,
              strike,
              timeYears: market.daysToExpiry / 365,
              rate: market.rate,
              volatility: market.volatility,
              dividend: market.dividend,
            }).price.toFixed(2)
          );

    const newLeg: StrategyLeg = {
      id: `leg-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      instrument,
      side: 'long',
      strike,
      quantity: instrument === 'stock' ? 100 : 1,
      entryPrice,
    };
    setActivePreset('custom');
    setLegs((prev) => [...prev, newLeg]);
  };

  const updateLeg = (id: string, patch: Partial<StrategyLeg>) => {
    setActivePreset('custom');
    setLegs((prev) =>
      prev.map((l) => (l.id === id ? { ...l, ...patch } : l))
    );
  };

  const removeLeg = (id: string) => {
    setActivePreset('custom');
    setLegs((prev) => prev.filter((l) => l.id !== id));
  };

  const handleCopyShareUrl = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Fallback ignored
    }
  };

  const handleReset = () => {
    setMarket(DEFAULT_MARKET);
    const preset = STRATEGY_PRESETS.find((p) => p.key === 'iron_condor')!;
    setActivePreset('iron_condor');
    setLegs(preset.build(DEFAULT_MARKET));
  };

  return (
    <div className="min-h-screen bg-[#090d16] text-slate-100">
      {/* Top Bar */}
      <header className="sticky top-0 z-20 border-b border-slate-800/80 bg-[#090d16]/90 backdrop-blur-md">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg border border-cyan-500/30 bg-cyan-500/10 text-cyan-400">
              <Activity className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-base font-semibold tracking-tight text-white">
                Options Greeks Lab
              </h1>
              <p className="text-xs text-slate-400">
                Black-Scholes-Merton Pricing &amp; Multi-Leg Strategy Workbench
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleCopyShareUrl}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700/80 bg-slate-900 px-3 py-1.5 text-xs font-medium text-slate-200 transition hover:border-slate-600 hover:bg-slate-800"
            >
              {copied ? (
                <>
                  <Check className="h-3.5 w-3.5 text-emerald-400" />
                  <span className="text-emerald-300">Link Copied</span>
                </>
              ) : (
                <>
                  <Copy className="h-3.5 w-3.5 text-slate-400" />
                  <span>Share URL</span>
                </>
              )}
            </button>
            <button
              type="button"
              onClick={handleReset}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700/80 bg-slate-900 px-3 py-1.5 text-xs font-medium text-slate-300 transition hover:border-slate-600 hover:bg-slate-800"
            >
              <RotateCcw className="h-3.5 w-3.5 text-slate-400" />
              <span>Reset</span>
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-7xl space-y-5 px-4 py-5 sm:px-6">
        {/* Strategy Presets Bar */}
        <section className="flex flex-wrap items-center gap-2">
          <span className="mr-1 text-xs font-medium uppercase tracking-wider text-slate-500">
            Presets
          </span>
          {STRATEGY_PRESETS.map((preset) => {
            const active = activePreset === preset.key;
            return (
              <button
                key={preset.key}
                type="button"
                onClick={() => selectPreset(preset.key)}
                title={preset.description}
                className={`rounded-lg border px-3 py-1.5 text-xs font-medium transition ${
                  active
                    ? 'border-cyan-500/60 bg-cyan-500/15 text-cyan-200'
                    : 'border-slate-800 bg-slate-900/60 text-slate-300 hover:border-slate-700 hover:bg-slate-800/80'
                }`}
              >
                {preset.name}
              </button>
            );
          })}
          {activePreset === 'custom' && (
            <span className="rounded-lg border border-amber-500/40 bg-amber-500/10 px-2.5 py-1 text-xs font-medium text-amber-300">
              Custom Strategy
            </span>
          )}
        </section>

        {/* Main Grid */}
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
          {/* Left Column: Market Parameters & IV Solver */}
          <aside className="space-y-4 lg:col-span-4">
            <div className="rounded-xl border border-slate-800/90 bg-slate-900/60 p-4">
              <div className="mb-3 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <SlidersHorizontal className="h-4 w-4 text-cyan-400" />
                  <h2 className="text-sm font-semibold text-slate-100">
                    Market Parameters
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={repriceLegsToModel}
                  className="inline-flex items-center gap-1 rounded-md border border-slate-700/80 bg-slate-950 px-2 py-1 text-[11px] font-medium text-slate-300 transition hover:border-cyan-500/50 hover:text-cyan-300"
                  title="Sync all leg entry prices to current Black-Scholes theoretical values"
                >
                  <RefreshCw className="h-3 w-3" />
                  Sync Entry Prices
                </button>
              </div>

              <div className="space-y-4">
                {/* Spot Price */}
                <div>
                  <div className="mb-1 flex items-center justify-between text-xs">
                    <label className="text-slate-300">Spot Price (S)</label>
                    <span className="font-mono-num font-semibold text-white">
                      ${market.spot.toFixed(2)}
                    </span>
                  </div>
                  <input
                    type="range"
                    min={20}
                    max={400}
                    step={0.5}
                    value={market.spot}
                    onChange={(e) =>
                      setMarket((m) => ({ ...m, spot: Number(e.target.value) }))
                    }
                    className="h-1.5 w-full cursor-pointer accent-cyan-400"
                  />
                </div>

                {/* Volatility */}
                <div>
                  <div className="mb-1 flex items-center justify-between text-xs">
                    <label className="text-slate-300">Implied Volatility (σ)</label>
                    <span className="font-mono-num font-semibold text-cyan-300">
                      {(market.volatility * 100).toFixed(1)}%
                    </span>
                  </div>
                  <input
                    type="range"
                    min={5}
                    max={120}
                    step={0.5}
                    value={market.volatility * 100}
                    onChange={(e) =>
                      setMarket((m) => ({
                        ...m,
                        volatility: Number(e.target.value) / 100,
                      }))
                    }
                    className="h-1.5 w-full cursor-pointer accent-cyan-400"
                  />
                </div>

                {/* Days to Expiry */}
                <div>
                  <div className="mb-1 flex items-center justify-between text-xs">
                    <label className="text-slate-300">Days to Expiry (DTE)</label>
                    <span className="font-mono-num font-semibold text-amber-300">
                      {market.daysToExpiry}d
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={365}
                    step={1}
                    value={market.daysToExpiry}
                    onChange={(e) =>
                      setMarket((m) => ({
                        ...m,
                        daysToExpiry: Number(e.target.value),
                      }))
                    }
                    className="h-1.5 w-full cursor-pointer accent-amber-400"
                  />
                </div>

                {/* Rate & Dividend */}
                <div className="grid grid-cols-2 gap-3 pt-1">
                  <div>
                    <div className="mb-1 flex items-center justify-between text-[11px]">
                      <label className="text-slate-400">Risk-Free Rate</label>
                      <span className="font-mono-num text-slate-200">
                        {(market.rate * 100).toFixed(2)}%
                      </span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={12}
                      step={0.25}
                      value={market.rate * 100}
                      onChange={(e) =>
                        setMarket((m) => ({
                          ...m,
                          rate: Number(e.target.value) / 100,
                        }))
                      }
                      className="h-1.5 w-full cursor-pointer accent-slate-400"
                    />
                  </div>
                  <div>
                    <div className="mb-1 flex items-center justify-between text-[11px]">
                      <label className="text-slate-400">Dividend Yield</label>
                      <span className="font-mono-num text-slate-200">
                        {(market.dividend * 100).toFixed(2)}%
                      </span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={6}
                      step={0.25}
                      value={market.dividend * 100}
                      onChange={(e) =>
                        setMarket((m) => ({
                          ...m,
                          dividend: Number(e.target.value) / 100,
                        }))
                      }
                      className="h-1.5 w-full cursor-pointer accent-slate-400"
                    />
                  </div>
                </div>
              </div>
            </div>

            <IVSolverPanel
              market={market}
              onApplyVolatility={(iv) =>
                setMarket((m) => ({ ...m, volatility: iv }))
              }
            />
          </aside>

          {/* Right Column: Summary Strip, Payoff Chart, Greeks */}
          <div className="space-y-4 lg:col-span-8">
            {/* Key Strategy Metrics */}
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
              <div className="rounded-xl border border-slate-800/90 bg-slate-900/60 p-3">
                <div className="text-[11px] text-slate-400">
                  {summary.netDebitCredit >= 0 ? 'Net Debit' : 'Net Credit'}
                </div>
                <div className="font-mono-num mt-1 text-base font-semibold text-white">
                  {formatCurrency(Math.abs(summary.netDebitCredit))}
                </div>
              </div>

              <div className="rounded-xl border border-slate-800/90 bg-slate-900/60 p-3">
                <div className="text-[11px] text-slate-400">Current P&amp;L</div>
                <div
                  className={`font-mono-num mt-1 text-base font-semibold ${
                    summary.currentPnl >= 0 ? 'text-emerald-400' : 'text-rose-400'
                  }`}
                >
                  {formatCurrency(summary.currentPnl, true)}
                </div>
              </div>

              <div className="rounded-xl border border-slate-800/90 bg-slate-900/60 p-3">
                <div className="text-[11px] text-slate-400">Max Profit</div>
                <div className="font-mono-num mt-1 text-base font-semibold text-emerald-400">
                  {summary.maxProfit === 'Unlimited'
                    ? 'Unlimited'
                    : formatCurrency(summary.maxProfit, true)}
                </div>
              </div>

              <div className="rounded-xl border border-slate-800/90 bg-slate-900/60 p-3">
                <div className="text-[11px] text-slate-400">Max Loss</div>
                <div className="font-mono-num mt-1 text-base font-semibold text-rose-400">
                  {summary.maxLoss === 'Unlimited'
                    ? 'Unlimited'
                    : formatCurrency(summary.maxLoss, true)}
                </div>
              </div>

              <div className="col-span-2 rounded-xl border border-slate-800/90 bg-slate-900/60 p-3 sm:col-span-1">
                <div className="text-[11px] text-slate-400">Breakevens</div>
                <div className="font-mono-num mt-1 truncate text-sm font-semibold text-cyan-300">
                  {summary.breakevens.length > 0
                    ? summary.breakevens.map((b) => `$${b.toFixed(1)}`).join(', ')
                    : '—'}
                </div>
              </div>
            </div>

            {/* Payoff Diagram */}
            <div className="rounded-xl border border-slate-800/90 bg-slate-900/60 p-4">
              <PayoffChart
                curve={summary.curve}
                spot={market.spot}
                breakevens={summary.breakevens}
              />
            </div>

            {/* Portfolio Greeks */}
            <GreeksCards summary={summary} />
          </div>
        </div>

        {/* Multi-Leg Strategy Builder Table */}
        <section className="rounded-xl border border-slate-800/90 bg-slate-900/60 p-4">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-sm font-semibold text-slate-100">
                Strategy Legs ({legs.length})
              </h2>
              <p className="text-xs text-slate-400">
                Options use 100-share contract multipliers; stock legs use 1-share units.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => addLeg('call')}
                className="inline-flex items-center gap-1 rounded-lg border border-cyan-500/40 bg-cyan-500/10 px-2.5 py-1.5 text-xs font-medium text-cyan-300 transition hover:bg-cyan-500/20"
              >
                <Plus className="h-3.5 w-3.5" />
                Add Call
              </button>
              <button
                type="button"
                onClick={() => addLeg('put')}
                className="inline-flex items-center gap-1 rounded-lg border border-amber-500/40 bg-amber-500/10 px-2.5 py-1.5 text-xs font-medium text-amber-300 transition hover:bg-amber-500/20"
              >
                <Plus className="h-3.5 w-3.5" />
                Add Put
              </button>
              <button
                type="button"
                onClick={() => addLeg('stock')}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-800/80 px-2.5 py-1.5 text-xs font-medium text-slate-200 transition hover:bg-slate-700"
              >
                <Plus className="h-3.5 w-3.5" />
                Add Stock
              </button>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full min-w-[780px] text-left text-xs">
              <thead>
                <tr className="border-b border-slate-800 text-[11px] uppercase tracking-wider text-slate-400">
                  <th className="py-2 pr-3 font-medium">Side</th>
                  <th className="py-2 pr-3 font-medium">Type</th>
                  <th className="py-2 pr-3 font-medium">Strike ($)</th>
                  <th className="py-2 pr-3 font-medium">Qty</th>
                  <th className="py-2 pr-3 font-medium">Entry ($)</th>
                  <th className="py-2 pr-3 text-right font-medium">BS Theo</th>
                  <th className="py-2 pr-3 text-right font-medium">Delta</th>
                  <th className="py-2 pr-3 text-right font-medium">Theta</th>
                  <th className="py-2 pr-3 text-right font-medium">Vega</th>
                  <th className="py-2 pr-3 text-right font-medium">P&amp;L</th>
                  <th className="py-2 text-right font-medium">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60">
                {summary.legEvals.map(({ leg, currentPrice, pnl, delta, theta, vega }) => (
                  <tr key={leg.id} className="hover:bg-slate-800/30">
                    <td className="py-2 pr-3">
                      <select
                        value={leg.side}
                        onChange={(e) =>
                          updateLeg(leg.id, { side: e.target.value as PositionSide })
                        }
                        className={`rounded-md border px-2 py-1 text-xs font-medium focus:outline-none ${
                          leg.side === 'long'
                            ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-300'
                            : 'border-rose-500/40 bg-rose-500/10 text-rose-300'
                        }`}
                      >
                        <option value="long">Long</option>
                        <option value="short">Short</option>
                      </select>
                    </td>
                    <td className="py-2 pr-3">
                      <select
                        value={leg.instrument}
                        onChange={(e) =>
                          updateLeg(leg.id, {
                            instrument: e.target.value as LegInstrument,
                          })
                        }
                        className="rounded-md border border-slate-700 bg-slate-950 px-2 py-1 text-xs text-slate-200 focus:border-cyan-500 focus:outline-none"
                      >
                        <option value="call">Call</option>
                        <option value="put">Put</option>
                        <option value="stock">Stock</option>
                      </select>
                    </td>
                    <td className="py-2 pr-3">
                      {leg.instrument === 'stock' ? (
                        <span className="text-slate-500">—</span>
                      ) : (
                        <input
                          type="number"
                          min={1}
                          step={1}
                          value={leg.strike}
                          onChange={(e) =>
                            updateLeg(leg.id, {
                              strike: Math.max(1, Number(e.target.value) || 1),
                            })
                          }
                          className="font-mono-num w-20 rounded-md border border-slate-700 bg-slate-950 px-2 py-1 text-xs text-slate-100 focus:border-cyan-500 focus:outline-none"
                        />
                      )}
                    </td>
                    <td className="py-2 pr-3">
                      <input
                        type="number"
                        min={1}
                        step={leg.instrument === 'stock' ? 10 : 1}
                        value={leg.quantity}
                        onChange={(e) =>
                          updateLeg(leg.id, {
                            quantity: Math.max(1, Math.round(Number(e.target.value) || 1)),
                          })
                        }
                        className="font-mono-num w-16 rounded-md border border-slate-700 bg-slate-950 px-2 py-1 text-xs text-slate-100 focus:border-cyan-500 focus:outline-none"
                      />
                    </td>
                    <td className="py-2 pr-3">
                      <input
                        type="number"
                        min={0}
                        step={0.05}
                        value={leg.entryPrice}
                        onChange={(e) =>
                          updateLeg(leg.id, {
                            entryPrice: Math.max(0, Number(e.target.value) || 0),
                          })
                        }
                        className="font-mono-num w-20 rounded-md border border-slate-700 bg-slate-950 px-2 py-1 text-xs text-slate-100 focus:border-cyan-500 focus:outline-none"
                      />
                    </td>
                    <td className="font-mono-num py-2 pr-3 text-right text-slate-300">
                      ${currentPrice.toFixed(2)}
                    </td>
                    <td className="font-mono-num py-2 pr-3 text-right text-slate-300">
                      {delta.toFixed(2)}
                    </td>
                    <td className="font-mono-num py-2 pr-3 text-right text-slate-300">
                      ${theta.toFixed(2)}
                    </td>
                    <td className="font-mono-num py-2 pr-3 text-right text-slate-300">
                      ${vega.toFixed(2)}
                    </td>
                    <td
                      className={`font-mono-num py-2 pr-3 text-right font-medium ${
                        pnl >= 0 ? 'text-emerald-400' : 'text-rose-400'
                      }`}
                    >
                      {formatCurrency(pnl, true)}
                    </td>
                    <td className="py-2 text-right">
                      <button
                        type="button"
                        onClick={() => removeLeg(leg.id)}
                        disabled={legs.length <= 1}
                        className="rounded-md p-1 text-slate-500 transition hover:bg-rose-500/15 hover:text-rose-400 disabled:cursor-not-allowed disabled:opacity-30"
                        title="Remove leg"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </main>
    </div>
  );
}
