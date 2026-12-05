# Options Greeks Lab

Interactive Black-Scholes-Merton options pricing, Greeks analytics, and multi-leg strategy workbench built with React, TypeScript, Vite, and Tailwind CSS v4.

## Features

- **Analytical Black-Scholes Engine (`src/engine/blackScholes.ts`)**: Computes Call & Put theoretical prices, intrinsic/time value, and all 5 Greeks (**Delta**, **Gamma**, **Theta**, **Vega**, **Rho**) with continuous dividend yield support.
- **Newton-Raphson IV Solver**: Hybrid Newton-Raphson + bisection Implied Volatility solver with arbitrage-bound validation and convergence diagnostics.
- **Multi-Leg Strategy Workbench (`src/engine/strategies.ts`)**: Includes 6 presets (**Long Call**, **Covered Call**, **Bull Call Spread**, **Long Straddle**, **Iron Condor**, **Long Call Butterfly**) plus arbitrary custom option & stock legs.
- **Interactive Payoff Diagram**: Responsive SVG chart comparing expiration P&L vs. T+0 theoretical curve, breakeven markers, current spot line, and hover crosshair.
- **State Persistence**: Automatic `localStorage` and shareable Base64 URL hash (`#s=...`) persistence.

## Development

```bash
npm install
npm run dev
npm run build
```
