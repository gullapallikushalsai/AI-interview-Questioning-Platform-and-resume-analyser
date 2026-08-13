import "./AICore.css";

/**
 * The signature element of the product: a metallic orb representing the AI
 * interviewer. Its state reflects what the AI is doing right now.
 * states: idle | listening | thinking | speaking
 */
export default function AICore({ state = "idle", size = 120, label }) {
  return (
    <div className={`ai-core ai-core--${state}`} style={{ "--core-size": `${size}px` }}>
      <div className="ai-core__ring ai-core__ring--outer" />
      <div className="ai-core__ring ai-core__ring--mid" />
      <svg viewBox="0 0 100 100" className="ai-core__orb">
        <defs>
          <radialGradient id="coreGrad" cx="35%" cy="30%" r="70%">
            <stop offset="0%" stopColor="#ffffff" />
            <stop offset="45%" stopColor="#86d9a0" />
            <stop offset="100%" stopColor="#166534" />
          </radialGradient>
        </defs>
        <circle cx="50" cy="50" r="38" fill="url(#coreGrad)" />
        <circle cx="50" cy="50" r="38" fill="none" stroke="rgba(22,163,74,0.5)" strokeWidth="1" />
        <circle className="ai-core__pulse-dot" cx="50" cy="50" r="10" fill="#16a34a" />
      </svg>
      {label && <div className="ai-core__label mono">{label}</div>}
    </div>
  );
}
