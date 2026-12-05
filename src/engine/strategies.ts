import {
  blackScholes,
  type BSResult,
  type LegInstrument,
  type PositionSide,
} from './blackScholes';

export interface StrategyLeg {
  id: string;
  instrument: LegInstrument;
  side: PositionSide;
  strike: number;       // Ignored for stock, used as reference cost if entryPrice is null
  quantity: number;     // Contracts for options (x100), shares for stock (x1)
  entryPrice: number;   // Premium per share for options, or share price for stock
  ivOffset?: number;    // Optional per-leg IV skew offset (decimal)
}

export interface MarketParams {
  spot: number;
  volatility: number;   // Decimal (e.g. 0.25)
  daysToExpiry: number; // Calendar days (e.g. 30)
  rate: number;         // Risk-free rate (decimal, e.g. 0.045)
  dividend: number;     // Dividend yield (decimal, e.g. 0.0)
}

export interface LegEvaluation {
  leg: StrategyLeg;
  multiplier: number;
  sign: 1 | -1;
  bs: BSResult | null;
  currentPrice: number;
  pnl: number;
  delta: number;
  gamma: number;
  theta: number;
  vega: number;
  rho: number;
}

export interface PayoffPoint {
  spot: number;
  expirationPnl: number;
  theoreticalPnl: number;
}

export interface StrategySummary {
  legEvals: LegEvaluation[];
  netDebitCredit: number; // Positive = net debit paid, Negative = net credit received
  currentValue: number;
  currentPnl: number;
  netDelta: number;
  netGamma: number;
  netTheta: number;
  netVega: number;
  netRho: number;
  breakevens: number[];
  maxProfit: number | 'Unlimited';
  maxLoss: number | 'Unlimited';
  curve: PayoffPoint[];
}

export type PresetKey =
  | 'long_call'
  | 'covered_call'
  | 'bull_call_spread'
  | 'straddle'
  | 'iron_condor'
  | 'butterfly';

export interface StrategyPreset {
  key: PresetKey;
  name: string;
  outlook: string;
  description: string;
  build: (market: MarketParams) => StrategyLeg[];
}

function roundStrike(val: number, step = 5): number {
  return Math.max(1, Math.round(val / step) * step);
}

function modelPrice(
  instrument: LegInstrument,
  strike: number,
  market: MarketParams
): number {
  if (instrument === 'stock') return Number(market.spot.toFixed(2));
  const res = blackScholes(instrument, {
    spot: market.spot,
    strike,
    timeYears: market.daysToExpiry / 365,
    rate: market.rate,
    volatility: market.volatility,
    dividend: market.dividend,
  });
  return Number(res.price.toFixed(2));
}

export const STRATEGY_PRESETS: StrategyPreset[] = [
  {
    key: 'long_call',
    name: 'Long Call',
    outlook: 'Bullish',
    description: 'Unlimited upside with defined premium risk.',
    build: (m) => {
      const k = roundStrike(m.spot);
      return [
        {
          id: 'leg-1',
          instrument: 'call',
          side: 'long',
          strike: k,
          quantity: 1,
          entryPrice: modelPrice('call', k, m),
        },
      ];
    },
  },
  {
    key: 'covered_call',
    name: 'Covered Call',
    outlook: 'Neutral-Bullish',
    description: 'Long 100 shares paired with a short OTM call for yield.',
    build: (m) => {
      const k = roundStrike(m.spot * 1.05);
      return [
        {
          id: 'leg-1',
          instrument: 'stock',
          side: 'long',
          strike: roundStrike(m.spot),
          quantity: 100,
          entryPrice: Number(m.spot.toFixed(2)),
        },
        {
          id: 'leg-2',
          instrument: 'call',
          side: 'short',
          strike: k,
          quantity: 1,
          entryPrice: modelPrice('call', k, m),
        },
      ];
    },
  },
  {
    key: 'bull_call_spread',
    name: 'Bull Call Spread',
    outlook: 'Moderately Bullish',
    description: 'Long ATM call financed by shorting a higher-strike call.',
    build: (m) => {
      const k1 = roundStrike(m.spot);
      const k2 = roundStrike(m.spot * 1.1);
      return [
        {
          id: 'leg-1',
          instrument: 'call',
          side: 'long',
          strike: k1,
          quantity: 1,
          entryPrice: modelPrice('call', k1, m),
        },
        {
          id: 'leg-2',
          instrument: 'call',
          side: 'short',
          strike: k2,
          quantity: 1,
          entryPrice: modelPrice('call', k2, m),
        },
      ];
    },
  },
  {
    key: 'straddle',
    name: 'Long Straddle',
    outlook: 'High Volatility',
    description: 'Long ATM call and ATM put profiting from large moves either way.',
    build: (m) => {
      const k = roundStrike(m.spot);
      return [
        {
          id: 'leg-1',
          instrument: 'call',
          side: 'long',
          strike: k,
          quantity: 1,
          entryPrice: modelPrice('call', k, m),
        },
        {
          id: 'leg-2',
          instrument: 'put',
          side: 'long',
          strike: k,
          quantity: 1,
          entryPrice: modelPrice('put', k, m),
        },
      ];
    },
  },
  {
    key: 'iron_condor',
    name: 'Iron Condor',
    outlook: 'Range-Bound',
    description: 'Short OTM put spread + short OTM call spread collecting theta.',
    build: (m) => {
      const kPutLong = roundStrike(m.spot * 0.85);
      const kPutShort = roundStrike(m.spot * 0.92);
      const kCallShort = roundStrike(m.spot * 1.08);
      const kCallLong = roundStrike(m.spot * 1.15);
      return [
        {
          id: 'leg-1',
          instrument: 'put',
          side: 'long',
          strike: kPutLong,
          quantity: 1,
          entryPrice: modelPrice('put', kPutLong, m),
        },
        {
          id: 'leg-2',
          instrument: 'put',
          side: 'short',
          strike: kPutShort,
          quantity: 1,
          entryPrice: modelPrice('put', kPutShort, m),
        },
        {
          id: 'leg-3',
          instrument: 'call',
          side: 'short',
          strike: kCallShort,
          quantity: 1,
          entryPrice: modelPrice('call', kCallShort, m),
        },
        {
          id: 'leg-4',
          instrument: 'call',
          side: 'long',
          strike: kCallLong,
          quantity: 1,
          entryPrice: modelPrice('call', kCallLong, m),
        },
      ];
    },
  },
  {
    key: 'butterfly',
    name: 'Long Call Butterfly',
    outlook: 'Low Volatility / Pin',
    description: 'Long 1 lower call, short 2 ATM calls, long 1 upper call.',
    build: (m) => {
      const kLow = roundStrike(m.spot * 0.9);
      const kMid = roundStrike(m.spot);
      const kHigh = roundStrike(m.spot * 1.1);
      return [
        {
          id: 'leg-1',
          instrument: 'call',
          side: 'long',
          strike: kLow,
          quantity: 1,
          entryPrice: modelPrice('call', kLow, m),
        },
        {
          id: 'leg-2',
          instrument: 'call',
          side: 'short',
          strike: kMid,
          quantity: 2,
          entryPrice: modelPrice('call', kMid, m),
        },
        {
          id: 'leg-3',
          instrument: 'call',
          side: 'long',
          strike: kHigh,
          quantity: 1,
          entryPrice: modelPrice('call', kHigh, m),
        },
      ];
    },
  },
];

export function legExpirationPayoff(leg: StrategyLeg, spotAtExpiry: number): number {
  const mult = leg.instrument === 'stock' ? 1 : 100;
  const sign = leg.side === 'long' ? 1 : -1;
  let intrinsic = spotAtExpiry;
  if (leg.instrument === 'call') {
    intrinsic = Math.max(0, spotAtExpiry - leg.strike);
  } else if (leg.instrument === 'put') {
    intrinsic = Math.max(0, leg.strike - spotAtExpiry);
  }
  return sign * (intrinsic - leg.entryPrice) * leg.quantity * mult;
}

export function legTheoreticalPnl(
  leg: StrategyLeg,
  spot: number,
  market: MarketParams
): number {
  const mult = leg.instrument === 'stock' ? 1 : 100;
  const sign = leg.side === 'long' ? 1 : -1;
  if (leg.instrument === 'stock') {
    return sign * (spot - leg.entryPrice) * leg.quantity * mult;
  }
  const sigma = Math.max(0.005, market.volatility + (leg.ivOffset ?? 0));
  const res = blackScholes(leg.instrument, {
    spot,
    strike: leg.strike,
    timeYears: market.daysToExpiry / 365,
    rate: market.rate,
    volatility: sigma,
    dividend: market.dividend,
  });
  return sign * (res.price - leg.entryPrice) * leg.quantity * mult;
}

export function evaluateStrategy(
  legs: StrategyLeg[],
  market: MarketParams,
  curvePoints = 180
): StrategySummary {
  const T = market.daysToExpiry / 365;
  let netDebitCredit = 0;
  let currentValue = 0;
  let currentPnl = 0;
  let netDelta = 0;
  let netGamma = 0;
  let netTheta = 0;
  let netVega = 0;
  let netRho = 0;

  const legEvals: LegEvaluation[] = legs.map((leg) => {
    const multiplier = leg.instrument === 'stock' ? 1 : 100;
    const sign: 1 | -1 = leg.side === 'long' ? 1 : -1;
    const cost = sign * leg.entryPrice * leg.quantity * multiplier;
    netDebitCredit += cost;

    if (leg.instrument === 'stock') {
      const val = sign * market.spot * leg.quantity * multiplier;
      const pnl = val - cost;
      const delta = sign * leg.quantity * multiplier;
      currentValue += val;
      currentPnl += pnl;
      netDelta += delta;

      return {
        leg,
        multiplier,
        sign,
        bs: null,
        currentPrice: market.spot,
        pnl,
        delta,
        gamma: 0,
        theta: 0,
        vega: 0,
        rho: 0,
      };
    }

    const sigma = Math.max(0.005, market.volatility + (leg.ivOffset ?? 0));
    const bs = blackScholes(leg.instrument, {
      spot: market.spot,
      strike: leg.strike,
      timeYears: T,
      rate: market.rate,
      volatility: sigma,
      dividend: market.dividend,
    });

    const scale = sign * leg.quantity * multiplier;
    const val = scale * bs.price;
    const pnl = val - cost;
    const delta = scale * bs.delta;
    const gamma = scale * bs.gamma;
    const theta = scale * bs.theta;
    const vega = scale * bs.vega;
    const rho = scale * bs.rho;

    currentValue += val;
    currentPnl += pnl;
    netDelta += delta;
    netGamma += gamma;
    netTheta += theta;
    netVega += vega;
    netRho += rho;

    return {
      leg,
      multiplier,
      sign,
      bs,
      currentPrice: bs.price,
      pnl,
      delta,
      gamma,
      theta,
      vega,
      rho,
    };
  });

  // Determine chart spot range covering all strikes and current spot
  const strikes = legs
    .filter((l) => l.instrument !== 'stock')
    .map((l) => l.strike);
  const center =
    strikes.length > 0
      ? (Math.min(...strikes, market.spot) + Math.max(...strikes, market.spot)) / 2
      : market.spot;
  const spread = Math.max(
    center * 0.4,
    strikes.length > 0
      ? (Math.max(...strikes, market.spot) - Math.min(...strikes, market.spot)) * 1.3
      : market.spot * 0.4
  );
  const minSpot = Math.max(1, Math.floor(center - spread));
  const maxSpot = Math.ceil(center + spread);
  const step = (maxSpot - minSpot) / (curvePoints - 1);

  const curve: PayoffPoint[] = [];
  for (let i = 0; i < curvePoints; i++) {
    const s = minSpot + i * step;
    let expPnl = 0;
    let theoPnl = 0;
    for (const leg of legs) {
      expPnl += legExpirationPayoff(leg, s);
      theoPnl += legTheoreticalPnl(leg, s, market);
    }
    curve.push({
      spot: s,
      expirationPnl: expPnl,
      theoreticalPnl: theoPnl,
    });
  }

  // Breakeven detection (linear interpolation on expiration curve)
  const breakevens: number[] = [];
  for (let i = 1; i < curve.length; i++) {
    const prev = curve[i - 1];
    const curr = curve[i];
    if (
      (prev.expirationPnl < 0 && curr.expirationPnl >= 0) ||
      (prev.expirationPnl > 0 && curr.expirationPnl <= 0)
    ) {
      const denom = curr.expirationPnl - prev.expirationPnl;
      if (Math.abs(denom) > 1e-9) {
        const t = -prev.expirationPnl / denom;
        const be = prev.spot + t * (curr.spot - prev.spot);
        breakevens.push(Number(be.toFixed(2)));
      }
    }
  }

  // Tail slope check for Unlimited Max Profit / Max Loss
  // Net right-tail slope = sum of (sign * qty * mult) for calls and stocks
  let rightTailSlope = 0;
  // Net left-tail slope (as S -> 0, puts gain if long, stocks lose if long)
  let leftTailSlope = 0; // d(Payoff)/d(-S) as S decreases toward 0
  for (const leg of legs) {
    const mult = leg.instrument === 'stock' ? 1 : 100;
    const sign = leg.side === 'long' ? 1 : -1;
    if (leg.instrument === 'call' || leg.instrument === 'stock') {
      rightTailSlope += sign * leg.quantity * mult;
    }
    if (leg.instrument === 'put') {
      leftTailSlope += sign * leg.quantity * mult;
    } else if (leg.instrument === 'stock') {
      leftTailSlope -= sign * leg.quantity * mult;
    }
  }

  const expValues = curve.map((p) => p.expirationPnl);
  const rawMax = legs.length > 0 ? Math.max(...expValues) : 0;
  const rawMin = legs.length > 0 ? Math.min(...expValues) : 0;

  // Also check payoff at S = 0 for bounded left tail
  let pnlAtZero = 0;
  for (const leg of legs) {
    pnlAtZero += legExpirationPayoff(leg, 0);
  }

  const maxProfit: number | 'Unlimited' =
    rightTailSlope > 1e-6 ? 'Unlimited' : Math.max(rawMax, pnlAtZero);
  const maxLoss: number | 'Unlimited' =
    rightTailSlope < -1e-6 ? 'Unlimited' : Math.min(rawMin, pnlAtZero);

  return {
    legEvals,
    netDebitCredit,
    currentValue,
    currentPnl,
    netDelta,
    netGamma,
    netTheta,
    netVega,
    netRho,
    breakevens,
    maxProfit,
    maxLoss,
    curve,
  };
}
