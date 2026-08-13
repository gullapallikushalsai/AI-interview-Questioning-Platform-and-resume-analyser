import { useEffect, useState } from "react";
import { useNavigate, useParams, Link } from "react-router-dom";
import { Printer, ArrowLeft, CheckCircle2, AlertCircle, ShieldAlert, RotateCcw } from "lucide-react";
import api from "../api";
import ScoreRing from "../components/ScoreRing";
import Loader from "../components/Loader";
import "./Results.css";

export default function Results() {
  const { sessionId } = useParams();
  const navigate = useNavigate();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    (async () => {
      setLoading(true);
      try {
        const res = await api.get(`/results/${sessionId}`);
        setData(res.data);
      } finally {
        setLoading(false);
      }
    })();
  }, [sessionId]);

  if (loading) return <Loader text="Building your report" />;
  if (!data) return null;

  const strengths = (data.strengths || "").split("\n").filter(Boolean);
  const weaknesses = (data.weaknesses || "").split("\n").filter(Boolean);
  const round1 = data.qa.filter((q) => q.round_number === 1);
  const round2 = data.qa.filter((q) => q.round_number === 2);

  return (
    <div className="container results">
      <div className="results__head">
        <Link to="/dashboard" className="btn btn-ghost"><ArrowLeft size={15} /> Dashboard</Link>
        <button className="btn btn-ghost" onClick={() => window.print()}><Printer size={15} /> Export / Print</button>
      </div>

      <div className="panel results__hero">
        <ScoreRing score={data.overall_score || 0} size={140} label="OVERALL" />
        <div className="results__hero-copy">
          <div className="eyebrow">INTERVIEW REPORT</div>
          <h1>{data.job_role}</h1>
          <p>
            {data.experience_level || "Mid-level"} · Completed{" "}
            {data.completed_at ? new Date(data.completed_at).toLocaleString() : "—"}
          </p>
          {data.integrity_flag && (
            <div className="badge badge-danger" style={{ marginTop: 10 }}>
              <ShieldAlert size={12} /> Integrity flags raised during this session
            </div>
          )}
        </div>
        <div className="results__hero-rounds">
          <RoundScore label="Round 1 · Technical" score={data.round1_score} />
          <RoundScore label="Round 2 · Fit & scenarios" score={data.round2_score} />
        </div>
      </div>

      <div className="results__grid">
        <div className="panel results__summary-card">
          <h3><CheckCircle2 size={16} color="var(--success)" /> Strengths</h3>
          <ul>{strengths.map((s, i) => <li key={i}>{s}</li>)}</ul>
        </div>
        <div className="panel results__summary-card">
          <h3><AlertCircle size={16} color="var(--warn)" /> Areas to improve</h3>
          <ul>{weaknesses.map((s, i) => <li key={i}>{s}</li>)}</ul>
        </div>
      </div>

      <div className="panel results__recommendation">
        <div className="eyebrow">HIRING PANEL VERDICT</div>
        <p>{data.recommendation}</p>
      </div>

      <QASection title="Round 1 — Technical" items={round1} />
      <QASection title="Round 2 — Fit & scenarios" items={round2} />

      <div className="results__integrity panel">
        <h3>Session integrity</h3>
        <div className="results__integrity-grid mono">
          <div><span>{data.tab_switch_count}</span> tab switches</div>
          <div><span>{data.paste_attempt_count}</span> copy/paste attempts</div>
          <div><span className={data.integrity_flag ? "results__flag-bad" : "results__flag-good"}>{data.integrity_flag ? "FLAGGED" : "CLEAN"}</span> status</div>
        </div>
      </div>

      <div className="results__cta">
        <button className="btn btn-primary" onClick={() => navigate("/dashboard")}>
          <RotateCcw size={16} /> Take another interview
        </button>
      </div>
    </div>
  );
}

function RoundScore({ label, score }) {
  return (
    <div className="results__round-score">
      <div className="mono results__round-score-v">{(score || 0).toFixed(1)}</div>
      <div className="results__round-score-l">{label}</div>
    </div>
  );
}

function QASection({ title, items }) {
  if (items.length === 0) return null;
  return (
    <div className="results__qa-section">
      <h2>{title}</h2>
      <div className="results__qa-list">
        {items.map((qa, i) => (
          <div key={i} className="panel results__qa-item">
            <div className="results__qa-item-head">
              <span className="badge">{qa.question_type.replace("_", " ")}</span>
              {qa.score !== null && (
                <span className={`badge ${qa.score >= 7 ? "badge-success" : qa.score >= 4 ? "badge-warn" : "badge-danger"}`}>
                  {qa.score.toFixed(1)} / 10
                </span>
              )}
            </div>
            <p className="results__qa-q">{qa.question_text}</p>
            <div className="results__qa-a">
              <span className="label">Your answer</span>
              <p>{qa.answer_text || "— No answer submitted —"}</p>
            </div>
            {qa.feedback && (
              <div className="results__qa-fb">
                <span className="label">AI feedback</span>
                <p>{qa.feedback}</p>
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
