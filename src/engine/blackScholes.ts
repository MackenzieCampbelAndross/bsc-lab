export type OptionType = 'call' | 'put';
export type LegInstrument = OptionType | 'stock';
export type PositionSide = 'long' | 'short';

export interface BSInputs {
  spot: number;        // Underlying price S
  strike: number;      // Strike price K
  timeYears: number;   // Time to expiration T in years
  rate: number;        // Risk-free rate r (decimal, e.g. 0.045)
  volatility: number;  // Implied volatility sigma (decimal, e.g. 0.25)
  dividend?: number;   // Continuous dividend yield q (decimal, default 0)
}

export interface BSResult {
  price: number;
  intrinsic: number;
  timeValue: number;
  delta: number;
  gamma: number;
  theta: number; // Daily theta (annual / 365)
  vega: number;  // Per 1% volatility change (raw vega / 100)
  rho: number;   // Per 1% interest rate change (raw rho / 100)
  d1: number;
  d2: number;
}

export interface IVSolveResult {
  iv: number | null;
  iterations: number;
  converged: boolean;
  message?: string;
}

const INV_SQRT_2PI = 1 / Math.sqrt(2 * Math.PI);

/**
 * Standard normal probability density function n(x).
 */
export function normPdf(x: number): number {
  return INV_SQRT_2PI * Math.exp(-0.5 * x * x);
}

/**
 * Standard normal cumulative distribution function N(x)
 * using Abramowitz & Stegun (7.1.26) approximation (max error < 1.5e-7).
 */
export function normCdf(x: number): number {
  if (x === Infinity) return 1;
  if (x === -Infinity) return 0;
  const sign = x < 0 ? -1 : 1;
  const absX = Math.abs(x) / Math.SQRT2;

  const t = 1 / (1 + 0.3275911 * absX);
  const a1 = 0.254829592;
  const a2 = -0.284496736;
  const a3 = 1.421413741;
  const a4 = -1.453152027;
  const a5 = 1.061405429;

  const erf =
    1 -
    (((((a5 * t + a4) * t + a3) * t + a2) * t + a1) * t) *
      Math.exp(-absX * absX);

  return 0.5 * (1 + sign * erf);
}

/**
 * Analytical Black-Scholes-Merton option pricing and all 5 first/second-order Greeks.
 */
export function blackScholes(type: OptionType, inputs: BSInputs): BSResult {
  const S = Math.max(1e-8, inputs.spot);
  const K = Math.max(1e-8, inputs.strike);
  const T = Math.max(0, inputs.timeYears);
  const r = inputs.rate;
  const q = inputs.dividend ?? 0;
  const sigma = Math.max(0, inputs.volatility);

  const intrinsic =
    type === 'call' ? Math.max(0, S - K) : Math.max(0, K - S);

  // At expiration or zero volatility: return intrinsic value and boundary Greeks
  if (T <= 1e-7 || sigma <= 1e-7) {
    const itm = type === 'call' ? S > K : S < K;
    const atStrike = Math.abs(S - K) < 1e-6;
    const delta =
      type === 'call'
        ? itm
          ? 1
          : atStrike
            ? 0.5
            : 0
        : itm
          ? -1
          : atStrike
            ? -0.5
            : 0;

    return {
      price: intrinsic,
      intrinsic,
      timeValue: 0,
      delta,
      gamma: 0,
      theta: 0,
      vega: 0,
      rho: 0,
      d1: 0,
      d2: 0,
    };
  }

  const sqrtT = Math.sqrt(T);
  const sigSqrtT = sigma * sqrtT;
  const d1 = (Math.log(S / K) + (r - q + 0.5 * sigma * sigma) * T) / sigSqrtT;
  const d2 = d1 - sigSqrtT;

  const expQT = Math.exp(-q * T);
  const expRT = Math.exp(-r * T);
  const pdfD1 = normPdf(d1);

  if (type === 'call') {
    const cdfD1 = normCdf(d1);
    const cdfD2 = normCdf(d2);
    const price = S * expQT * cdfD1 - K * expRT * cdfD2;
    const delta = expQT * cdfD1;
    const gamma = (expQT * pdfD1) / (S * sigSqrtT);
    const rawVega = S * expQT * pdfD1 * sqrtT;
    const annualTheta =
      -(S * expQT * pdfD1 * sigma) / (2 * sqrtT) -
      r * K * expRT * cdfD2 +
      q * S * expQT * cdfD1;
    const rawRho = K * T * expRT * cdfD2;

    return {
      price,
      intrinsic,
      timeValue: Math.max(0, price - intrinsic),
      delta,
      gamma,
      theta: annualTheta / 365,
      vega: rawVega / 100,
      rho: rawRho / 100,
      d1,
      d2,
    };
  } else {
    const cdfNegD1 = normCdf(-d1);
    const cdfNegD2 = normCdf(-d2);
    const price = K * expRT * cdfNegD2 - S * expQT * cdfNegD1;
    const delta = expQT * (normCdf(d1) - 1);
    const gamma = (expQT * pdfD1) / (S * sigSqrtT);
    const rawVega = S * expQT * pdfD1 * sqrtT;
    const annualTheta =
      -(S * expQT * pdfD1 * sigma) / (2 * sqrtT) +
      r * K * expRT * cdfNegD2 -
      q * S * expQT * cdfNegD1;
    const rawRho = -K * T * expRT * cdfNegD2;

    return {
      price,
      intrinsic,
      timeValue: Math.max(0, price - intrinsic),
      delta,
      gamma,
      theta: annualTheta / 365,
      vega: rawVega / 100,
      rho: rawRho / 100,
      d1,
      d2,
    };
  }
}

/**
 * Hybrid Newton-Raphson + Bisection Implied Volatility solver.
 * Guarantees convergence within arbitrage bounds even for deep ITM/OTM options.
 */
export function solveImpliedVolatility(
  type: OptionType,
  marketPrice: number,
  spot: number,
  strike: number,
  timeYears: number,
  rate: number,
  dividend = 0,
  tolerance = 1e-7,
  maxIterations = 100
): IVSolveResult {
  if (timeYears <= 0 || spot <= 0 || strike <= 0) {
    return {
      iv: null,
      iterations: 0,
      converged: false,
      message: 'Spot, strike, and time to expiry must be positive.',
    };
  }

  const expQT = Math.exp(-dividend * timeYears);
  const expRT = Math.exp(-rate * timeYears);
  const lowerBound =
    type === 'call'
      ? Math.max(0, spot * expQT - strike * expRT)
      : Math.max(0, strike * expRT - spot * expQT);
  const upperBound =
    type === 'call' ? spot * expQT : strike * expRT;

  if (marketPrice < lowerBound - 1e-6) {
    return {
      iv: null,
      iterations: 0,
      converged: false,
      message: `Price below arbitrage lower bound (${lowerBound.toFixed(2)}).`,
    };
  }
  if (marketPrice >= upperBound) {
    return {
      iv: null,
      iterations: 0,
      converged: false,
      message: `Price exceeds arbitrage upper bound (${upperBound.toFixed(2)}).`,
    };
  }

  let low = 1e-4;
  let high = 5.0;

  // Brenner-Subrahmanyam approximation for initial guess
  let sigma = Math.sqrt((2 * Math.PI) / timeYears) * (marketPrice / spot);
  if (!Number.isFinite(sigma) || sigma <= low || sigma >= high) {
    sigma = 0.3;
  }

  for (let i = 1; i <= maxIterations; i++) {
    const res = blackScholes(type, {
      spot,
      strike,
      timeYears,
      rate,
      dividend,
      volatility: sigma,
    });

    const diff = res.price - marketPrice;
    if (Math.abs(diff) < tolerance) {
      return { iv: sigma, iterations: i, converged: true };
    }

    if (diff < 0) {
      low = Math.max(low, sigma);
    } else {
      high = Math.min(high, sigma);
    }

    const rawVega = res.vega * 100;
    if (rawVega > 1e-8) {
      const nextSigma = sigma - diff / rawVega;
      if (nextSigma > low && nextSigma < high) {
        sigma = nextSigma;
        continue;
      }
    }

    // Bisection fallback when vega is flat or Newton step overshoots
    sigma = 0.5 * (low + high);
    if (high - low < tolerance) {
      return { iv: sigma, iterations: i, converged: true };
    }
  }

  return {
    iv: sigma,
    iterations: maxIterations,
    converged: false,
    message: 'Reached max iterations without full tolerance convergence.',
  };
}
