import { useEffect, useRef, useState } from "react";
import type { ChangeEvent } from "react";
import { fmtManwon } from "../engine";

// Critically damped Apple spring (damping ratio = 1.0, interruptible)
export function useSpringNumber(target: number, response = 0.34): number {
  const [val, setVal] = useState(target);
  const stRef = useRef({ current: target, velocity: 0, target });

  useEffect(() => {
    if (typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) {
      stRef.current.current = target;
      stRef.current.velocity = 0;
      setVal(target);
      return;
    }
    stRef.current.target = target;
    let raf = 0;
    let prev = performance.now();
    const omega = (2 * Math.PI) / Math.max(0.15, response);

    const step = (now: number) => {
      const dt = Math.min(0.05, (now - prev) / 1000);
      prev = now;
      const st = stRef.current;
      const x = st.current - st.target;
      const v = st.velocity;
      const exp = Math.exp(-omega * dt);
      const nx = (x + (v + omega * x) * dt) * exp;
      const nv = (v - omega * (v + omega * x) * dt) * exp;
      st.current = st.target + nx;
      st.velocity = nv;
      setVal(st.current);
      if (Math.abs(nx) > 0.05 || Math.abs(nv) > 0.1) {
        raf = requestAnimationFrame(step);
      } else {
        st.current = st.target;
        st.velocity = 0;
        setVal(st.target);
      }
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [target, response]);

  return val;
}

export function AppleSegmented<T extends string>({
  options,
  value,
  onChange,
  compact = false,
}: {
  options: { value: T; label: string }[];
  value: T;
  onChange: (v: T) => void;
  compact?: boolean;
}) {
  const idx = Math.max(0, options.findIndex((o) => o.value === value));
  const pct = 100 / options.length;

  return (
    <div
      style={{
        position: "relative",
        display: "grid",
        gridTemplateColumns: `repeat(${options.length}, minmax(0, 1fr))`,
        padding: 3,
        borderRadius: compact ? 10 : 12,
        background: "rgba(118, 118, 128, 0.12)",
        userSelect: "none",
      }}
    >
      <div
        style={{
          position: "absolute",
          top: 3,
          bottom: 3,
          left: `calc(${idx * pct}% + 3px)`,
          width: `calc(${pct}% - 6px)`,
          borderRadius: compact ? 7.5 : 9.5,
          background: "#FFFFFF",
          boxShadow: "0 1px 4px rgba(0,0,0,0.08), 0 0.5px 1px rgba(0,0,0,0.05)",
          transition: "left 280ms cubic-bezier(0.22, 1, 0.36, 1)",
          pointerEvents: "none",
        }}
      />
      {options.map((opt) => {
        const active = opt.value === value;
        return (
          <button
            key={opt.value}
            type="button"
            className="apple-press"
            onClick={() => onChange(opt.value)}
            style={{
              position: "relative",
              zIndex: 1,
              minHeight: compact ? 34 : 40,
              padding: compact ? "5px 4px" : "8px 6px",
              border: "none",
              background: "transparent",
              color: active ? "#1D1D1F" : "#6E6E73",
              fontWeight: active ? 600 : 500,
              fontSize: compact ? "0.8rem" : "0.86rem",
              letterSpacing: "-0.01em",
              cursor: "pointer",
              borderRadius: compact ? 7.5 : 9.5,
              whiteSpace: "nowrap",
              overflow: "hidden",
              textOverflow: "ellipsis",
            }}
          >
            {opt.label}
          </button>
        );
      })}
    </div>
  );
}

export function AppleSlider({
  label,
  sub,
  value,
  min,
  max,
  step,
  display,
  onChange,
}: {
  label: string;
  sub?: string;
  value: number;
  min: number;
  max: number;
  step: number;
  display: string;
  onChange: (v: number) => void;
}) {
  const pct = Math.max(0, Math.min(100, ((value - min) / Math.max(1e-6, max - min)) * 100));
  return (
    <div className="ios-row" style={{ display: "flex", flexDirection: "column", gap: 6 }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", gap: 12 }}>
        <div>
          <div style={{ fontSize: "0.92rem", fontWeight: 500, color: "#1D1D1F" }}>{label}</div>
          {sub && <div style={{ fontSize: "0.78rem", color: "#86868B" }}>{sub}</div>}
        </div>
        <span className="apple-num" style={{ fontSize: "0.94rem", fontWeight: 600, color: "#0071E3", whiteSpace: "nowrap" }}>
          {display}
        </span>
      </div>
      <div style={{ position: "relative", height: 32, display: "flex", alignItems: "center" }}>
        <div
          style={{
            position: "absolute",
            left: 0,
            right: 0,
            height: 4,
            borderRadius: 999,
            background: "rgba(0, 0, 0, 0.09)",
            overflow: "hidden",
            pointerEvents: "none",
          }}
        >
          <div style={{ width: `${pct}%`, height: "100%", background: "#0071E3", borderRadius: 999 }} />
        </div>
        <input
          type="range"
          min={min}
          max={max}
          step={step}
          value={value}
          onChange={(e: ChangeEvent<HTMLInputElement>) => onChange(Number(e.target.value))}
          className="apple-range"
        />
      </div>
    </div>
  );
}

export function AppleToggle({
  label,
  sub,
  checked,
  onChange,
}: {
  label: string;
  sub?: string;
  checked: boolean;
  onChange: (v: boolean) => void;
}) {
  return (
    <div className="ios-row" style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 16 }}>
      <div>
        <div style={{ fontSize: "0.92rem", fontWeight: 500, color: "#1D1D1F" }}>{label}</div>
        {sub && <div style={{ fontSize: "0.78rem", color: "#86868B", marginTop: 2 }}>{sub}</div>}
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        className="apple-press"
        onClick={() => onChange(!checked)}
        style={{
          width: 51,
          height: 31,
          borderRadius: 999,
          border: "none",
          padding: 2,
          background: checked ? "#34C759" : "rgba(120, 120, 128, 0.24)",
          cursor: "pointer",
          flexShrink: 0,
          transition: "background 220ms ease",
          display: "flex",
          alignItems: "center",
        }}
      >
        <span
          style={{
            width: 27,
            height: 27,
            borderRadius: "50%",
            background: "#FFFFFF",
            boxShadow: "0 2px 5px rgba(0,0,0,0.18)",
            transform: checked ? "translateX(20px)" : "translateX(0px)",
            transition: "transform 240ms cubic-bezier(0.22, 1, 0.36, 1)",
            display: "block",
          }}
        />
      </button>
    </div>
  );
}

// Apple Stocks / Health style minimal 36M area chart
export function AppleAreaChart({
  values,
  compareValues,
  compareLabel,
  depletionMonth,
  height = 220,
}: {
  values: number[];
  compareValues?: number[];
  compareLabel?: string;
  depletionMonth?: number | null;
  height?: number;
}) {
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);
  const w = 640;
  const h = height;
  const padL = 56;
  const padR = 16;
  const padT = 18;
  const padB = 28;
  const innerW = w - padL - padR;
  const innerH = h - padT - padB;

  const allVals = [...values, ...(compareValues ?? []), 0];
  const rawMin = Math.min(...allVals);
  const rawMax = Math.max(...allVals);
  const span = Math.max(2000, rawMax - rawMin);
  const yMin = rawMin - span * 0.08;
  const yMax = rawMax + span * 0.08;

  const xOf = (i: number) => padL + (i / Math.max(1, values.length - 1)) * innerW;
  const yOf = (v: number) => padT + ((yMax - v) / (yMax - yMin)) * innerH;

  const linePath = (arr: number[]) =>
    arr.map((v, i) => `${i === 0 ? "M" : "L"} ${xOf(i).toFixed(1)} ${yOf(v).toFixed(1)}`).join(" ");

  const mainLine = linePath(values);
  const zeroY = yOf(0);
  const areaPath = `${mainLine} L ${xOf(values.length - 1).toFixed(1)} ${(padT + innerH).toFixed(1)} L ${xOf(0).toFixed(1)} ${(padT + innerH).toFixed(1)} Z`;
  const isPositiveEnd = (values[values.length - 1] ?? 0) >= 0;
  const strokeColor = isPositiveEnd ? "#0071E3" : "#FF3B30";

  const activeIdx = hoverIdx ?? values.length - 1;
  const activeVal = values[activeIdx] ?? 0;
  const activeCmp = compareValues?.[activeIdx];

  return (
    <div style={{ width: "100%" }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", marginBottom: 8, flexWrap: "wrap", gap: 8 }}>
        <div style={{ fontSize: "0.82rem", color: "#6E6E73" }}>
          {activeIdx + 1}개월차 누적현금{" "}
          <strong className="apple-num" style={{ color: activeVal >= 0 ? "#1D1D1F" : "#FF3B30", fontSize: "1rem", marginLeft: 4 }}>
            {fmtManwon(activeVal)}
          </strong>
        </div>
        {compareValues && activeCmp !== undefined && (
          <div style={{ fontSize: "0.8rem", color: "#FF3B30" }}>
            {compareLabel}: <strong className="apple-num">{fmtManwon(activeCmp)}</strong>
          </div>
        )}
      </div>

      <svg
        viewBox={`0 0 ${w} ${h}`}
        style={{ width: "100%", height: "auto", display: "block", touchAction: "pan-y" }}
        onMouseLeave={() => setHoverIdx(null)}
        onMouseMove={(e) => {
          const rect = e.currentTarget.getBoundingClientRect();
          const rx = ((e.clientX - rect.left) / rect.width) * w;
          const idx = Math.round(((rx - padL) / innerW) * (values.length - 1));
          setHoverIdx(Math.max(0, Math.min(values.length - 1, idx)));
        }}
      >
        <defs>
          <linearGradient id="appleAreaGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={strokeColor} stopOpacity="0.18" />
            <stop offset="100%" stopColor={strokeColor} stopOpacity="0.0" />
          </linearGradient>
        </defs>

        {/* Zero line */}
        <line x1={padL} y1={zeroY} x2={w - padR} y2={zeroY} stroke="rgba(0,0,0,0.16)" strokeDasharray="4 4" strokeWidth="1" />
        <text x={padL - 8} y={zeroY + 4} textAnchor="end" fontSize="11" fill="#86868B">0원</text>
        <text x={padL - 8} y={padT + 8} textAnchor="end" fontSize="11" fill="#86868B">{fmtManwon(yMax)}</text>
        <text x={padL - 8} y={padT + innerH} textAnchor="end" fontSize="11" fill="#86868B">{fmtManwon(yMin)}</text>

        {/* X axis ticks */}
        {[0, 11, 23, 35].map((i) => (
          <text key={i} x={xOf(i)} y={h - 6} textAnchor="middle" fontSize="11" fill="#86868B">
            {i + 1}개월
          </text>
        ))}

        {/* Area & main line */}
        <path d={areaPath} fill="url(#appleAreaGrad)" />
        <path d={mainLine} fill="none" stroke={strokeColor} strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />

        {/* Optional crisis compare line */}
        {compareValues && (
          <path d={linePath(compareValues)} fill="none" stroke="#FF3B30" strokeWidth="2" strokeDasharray="5 4" strokeLinecap="round" />
        )}

        {/* Depletion month marker */}
        {depletionMonth && depletionMonth <= values.length && (
          <g>
            <circle cx={xOf(depletionMonth - 1)} cy={yOf(values[depletionMonth - 1])} r="5" fill="#FF3B30" stroke="#FFFFFF" strokeWidth="2" />
            <text x={xOf(depletionMonth - 1)} y={yOf(values[depletionMonth - 1]) - 10} textAnchor="middle" fontSize="11" fontWeight="600" fill="#FF3B30">
              {depletionMonth}M 소진
            </text>
          </g>
        )}

        {/* Scrub guide */}
        <line x1={xOf(activeIdx)} y1={padT} x2={xOf(activeIdx)} y2={padT + innerH} stroke="rgba(0,0,0,0.12)" strokeWidth="1" />
        <circle cx={xOf(activeIdx)} cy={yOf(activeVal)} r="4.5" fill={strokeColor} stroke="#FFFFFF" strokeWidth="2" />
      </svg>
    </div>
  );
}
