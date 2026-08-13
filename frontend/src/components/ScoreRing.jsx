export default function ScoreRing({ score = 0, max = 10, size = 96, label }) {
  const pct = Math.max(0, Math.min(1, score / max));
  const stroke = 8;
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const offset = c * (1 - pct);

  const color = pct >= 0.7 ? "var(--success)" : pct >= 0.4 ? "var(--warn)" : "var(--danger)";

  return (
    <div style={{ position: "relative", width: size, height: size, display: "inline-flex", alignItems: "center", justifyContent: "center" }}>
      <svg width={size} height={size} style={{ transform: "rotate(-90deg)" }}>
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--line)" strokeWidth={stroke} />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke={color}
          strokeWidth={stroke}
          strokeDasharray={c}
          strokeDashoffset={offset}
          strokeLinecap="round"
          style={{ transition: "stroke-dashoffset 1s ease" }}
        />
      </svg>
      <div style={{ position: "absolute", textAlign: "center" }}>
        <div className="mono" style={{ fontSize: size * 0.22, fontWeight: 700, color: "var(--chrome-100)" }}>
          {score.toFixed(1)}
        </div>
        {label && <div className="mono" style={{ fontSize: 9, color: "var(--chrome-500)", letterSpacing: "0.08em" }}>{label}</div>}
      </div>
    </div>
  );
}
