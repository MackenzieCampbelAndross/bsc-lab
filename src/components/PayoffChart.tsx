import React, { useMemo, useRef, useState } from 'react';
import type { PayoffPoint } from '../engine/strategies';

interface PayoffChartProps {
  curve: PayoffPoint[];
  spot: number;
  breakevens: number[];
}

export const PayoffChart: React.FC<PayoffChartProps> = ({
  curve,
  spot,
  breakevens,
}) => {
  const svgRef = useRef<SVGSVGElement | null>(null);
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);

  const width = 820;
  const height = 360;
  const pad = { top: 24, right: 24, bottom: 40, left: 68 };
  const plotW = width - pad.left - pad.right;
  const plotH = height - pad.top - pad.bottom;

  const {
    minX,
    maxX,
    minY,
    maxY,
    expPath,
    theoPath,
    posAreaPath,
    negAreaPath,
    zeroY,
    spotX,
    yTicks,
    xTicks,
  } = useMemo(() => {
    if (curve.length === 0) {
      return {
        minX: 0,
        maxX: 100,
        minY: -100,
        maxY: 100,
        expPath: '',
        theoPath: '',
        posAreaPath: '',
        negAreaPath: '',
        zeroY: pad.top + plotH / 2,
        spotX: pad.left + plotW / 2,
        yTicks: [0],
        xTicks: [50],
      };
    }

    const xs = curve.map((p) => p.spot);
    const ys = curve.flatMap((p) => [p.expirationPnl, p.theoreticalPnl, 0]);
    const minXVal = xs[0];
    const maxXVal = xs[xs.length - 1];
    let minYVal = Math.min(...ys);
    let maxYVal = Math.max(...ys);

    if (Math.abs(maxYVal - minYVal) < 1e-3) {
      minYVal -= 100;
      maxYVal += 100;
    } else {
      const margin = (maxYVal - minYVal) * 0.12;
      minYVal -= margin;
      maxYVal += margin;
    }

    const toX = (x: number) =>
      pad.left + ((x - minXVal) / (maxXVal - minXVal || 1)) * plotW;
    const toY = (y: number) =>
      pad.top + ((maxYVal - y) / (maxYVal - minYVal || 1)) * plotH;

    const zeroYVal = toY(0);
    const spotXVal = toX(spot);

    const expPts = curve.map((p) => `${toX(p.spot).toFixed(1)},${toY(p.expirationPnl).toFixed(1)}`);
    const theoPts = curve.map((p) => `${toX(p.spot).toFixed(1)},${toY(p.theoreticalPnl).toFixed(1)}`);

    const expPathStr = `M ${expPts.join(' L ')}`;
    const theoPathStr = `M ${theoPts.join(' L ')}`;

    // Clamped positive & negative area polygons relative to zeroY
    const posPts = curve.map((p) => {
      const y = toY(Math.max(0, p.expirationPnl));
      return `${toX(p.spot).toFixed(1)},${y.toFixed(1)}`;
    });
    const negPts = curve.map((p) => {
      const y = toY(Math.min(0, p.expirationPnl));
      return `${toX(p.spot).toFixed(1)},${y.toFixed(1)}`;
    });

    const firstX = toX(minXVal).toFixed(1);
    const lastX = toX(maxXVal).toFixed(1);
    const zY = zeroYVal.toFixed(1);

    const posArea = `M ${firstX},${zY} L ${posPts.join(' L ')} L ${lastX},${zY} Z`;
    const negArea = `M ${firstX},${zY} L ${negPts.join(' L ')} L ${lastX},${zY} Z`;

    const yTickCount = 5;
    const yTickVals: number[] = [];
    for (let i = 0; i <= yTickCount; i++) {
      yTickVals.push(minYVal + (i / yTickCount) * (maxYVal - minYVal));
    }

    const xTickCount = 6;
    const xTickVals: number[] = [];
    for (let i = 0; i <= xTickCount; i++) {
      xTickVals.push(minXVal + (i / xTickCount) * (maxXVal - minXVal));
    }

    return {
      minX: minXVal,
      maxX: maxXVal,
      minY: minYVal,
      maxY: maxYVal,
      expPath: expPathStr,
      theoPath: theoPathStr,
      posAreaPath: posArea,
      negAreaPath: negArea,
      zeroY: zeroYVal,
      spotX: spotXVal,
      yTicks: yTickVals,
      xTicks: xTickVals,
    };
  }, [curve, spot, plotW, plotH]);

  const toX = (x: number) =>
    pad.left + ((x - minX) / (maxX - minX || 1)) * plotW;
  const toY = (y: number) =>
    pad.top + ((maxY - y) / (maxY - minY || 1)) * plotH;

  const handleMouseMove = (e: React.MouseEvent<SVGSVGElement>) => {
    if (!svgRef.current || curve.length === 0) return;
    const rect = svgRef.current.getBoundingClientRect();
    const scaleX = width / rect.width;
    const mouseX = (e.clientX - rect.left) * scaleX;
    const ratio = (mouseX - pad.left) / plotW;
    if (ratio < 0 || ratio > 1) {
      setHoverIdx(null);
      return;
    }
    const idx = Math.min(
      curve.length - 1,
      Math.max(0, Math.round(ratio * (curve.length - 1)))
    );
    setHoverIdx(idx);
  };

  const hovered = hoverIdx !== null ? curve[hoverIdx] : null;

  const formatDollar = (v: number) => {
    const abs = Math.abs(v);
    const sign = v < 0 ? '-' : v > 0 ? '+' : '';
    if (abs >= 1000) return `${sign}$${(abs / 1000).toFixed(1)}k`;
    return `${sign}$${abs.toFixed(0)}`;
  };

  return (
    <div className="relative w-full select-none">
      <div className="mb-2 flex flex-wrap items-center justify-between gap-3 text-xs text-slate-400">
        <div className="flex items-center gap-4">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-0.5 w-4 rounded bg-cyan-400" />
            Expiration P&amp;L
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-0.5 w-4 border-t-2 border-dashed border-amber-400" />
            T+0 Theoretical
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-3 w-0.5 bg-slate-400/70" />
            Spot (${spot.toFixed(2)})
          </span>
        </div>
        {hovered && (
          <div className="font-mono-num flex items-center gap-3 rounded-md border border-slate-700/80 bg-slate-900/90 px-2.5 py-1 text-xs">
            <span className="text-slate-300">
              Spot: <strong className="text-white">${hovered.spot.toFixed(2)}</strong>
            </span>
            <span className={hovered.expirationPnl >= 0 ? 'text-emerald-400' : 'text-rose-400'}>
              Exp: <strong>{hovered.expirationPnl >= 0 ? '+' : ''}${hovered.expirationPnl.toFixed(2)}</strong>
            </span>
            <span className={hovered.theoreticalPnl >= 0 ? 'text-amber-300' : 'text-amber-500'}>
              T+0: <strong>{hovered.theoreticalPnl >= 0 ? '+' : ''}${hovered.theoreticalPnl.toFixed(2)}</strong>
            </span>
          </div>
        )}
      </div>

      <svg
        ref={svgRef}
        viewBox={`0 0 ${width} ${height}`}
        onMouseMove={handleMouseMove}
        onMouseLeave={() => setHoverIdx(null)}
        className="w-full overflow-visible rounded-lg border border-slate-800/80 bg-[#0b101b]"
      >
        <defs>
          <linearGradient id="posPayoffGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#10b981" stopOpacity="0.28" />
            <stop offset="100%" stopColor="#10b981" stopOpacity="0.02" />
          </linearGradient>
          <linearGradient id="negPayoffGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#f43f5e" stopOpacity="0.02" />
            <stop offset="100%" stopColor="#f43f5e" stopOpacity="0.28" />
          </linearGradient>
        </defs>

        {/* Horizontal gridlines */}
        {yTicks.map((tick, idx) => {
          const y = toY(tick);
          return (
            <g key={`y-${idx}`}>
              <line
                x1={pad.left}
                y1={y}
                x2={width - pad.right}
                y2={y}
                stroke="#1e293b"
                strokeWidth="1"
              />
              <text
                x={pad.left - 8}
                y={y + 4}
                textAnchor="end"
                className="font-mono-num fill-slate-500 text-[11px]"
              >
                {formatDollar(tick)}
              </text>
            </g>
          );
        })}

        {/* Vertical gridlines */}
        {xTicks.map((tick, idx) => {
          const x = toX(tick);
          return (
            <g key={`x-${idx}`}>
              <line
                x1={x}
                y1={pad.top}
                x2={x}
                y2={height - pad.bottom}
                stroke="#162032"
                strokeWidth="1"
              />
              <text
                x={x}
                y={height - pad.bottom + 18}
                textAnchor="middle"
                className="font-mono-num fill-slate-500 text-[11px]"
              >
                ${tick.toFixed(0)}
              </text>
            </g>
          );
        })}

        {/* Shaded profit / loss areas */}
        {posAreaPath && <path d={posAreaPath} fill="url(#posPayoffGrad)" />}
        {negAreaPath && <path d={negAreaPath} fill="url(#negPayoffGrad)" />}

        {/* Zero P&L baseline */}
        <line
          x1={pad.left}
          y1={zeroY}
          x2={width - pad.right}
          y2={zeroY}
          stroke="#475569"
          strokeWidth="1.2"
        />

        {/* Current Spot vertical line */}
        {spotX >= pad.left && spotX <= width - pad.right && (
          <line
            x1={spotX}
            y1={pad.top}
            x2={spotX}
            y2={height - pad.bottom}
            stroke="#94a3b8"
            strokeWidth="1"
            strokeDasharray="4 4"
          />
        )}

        {/* Expiration & T+0 curves */}
        {expPath && (
          <path
            d={expPath}
            fill="none"
            stroke="#22d3ee"
            strokeWidth="2.2"
            strokeLinejoin="round"
          />
        )}
        {theoPath && (
          <path
            d={theoPath}
            fill="none"
            stroke="#fbbf24"
            strokeWidth="1.8"
            strokeDasharray="6 4"
            strokeLinejoin="round"
          />
        )}

        {/* Breakeven markers */}
        {breakevens.map((be, idx) => {
          const bx = toX(be);
          if (bx < pad.left || bx > width - pad.right) return null;
          return (
            <g key={`be-${idx}`}>
              <circle
                cx={bx}
                cy={zeroY}
                r={4.5}
                fill="#0b101b"
                stroke="#22d3ee"
                strokeWidth="2"
              />
              <text
                x={bx}
                y={zeroY - 10}
                textAnchor="middle"
                className="font-mono-num fill-cyan-300 text-[10px] font-medium"
              >
                BE ${be.toFixed(1)}
              </text>
            </g>
          );
        })}

        {/* Interactive crosshair */}
        {hovered && (
          <g>
            <line
              x1={toX(hovered.spot)}
              y1={pad.top}
              x2={toX(hovered.spot)}
              y2={height - pad.bottom}
              stroke="#38bdf8"
              strokeWidth="1"
              strokeOpacity="0.6"
            />
            <circle
              cx={toX(hovered.spot)}
              cy={toY(hovered.expirationPnl)}
              r={4.5}
              fill="#22d3ee"
              stroke="#090d16"
              strokeWidth="1.5"
            />
            <circle
              cx={toX(hovered.spot)}
              cy={toY(hovered.theoreticalPnl)}
              r={4}
              fill="#fbbf24"
              stroke="#090d16"
              strokeWidth="1.5"
            />
          </g>
        )}
      </svg>
    </div>
  );
};
