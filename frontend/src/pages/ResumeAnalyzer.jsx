import { useEffect, useRef, useState } from "react";
import {
  UploadCloud, FileText, Sparkles, TrendingUp, GraduationCap,
  Wrench, Compass, History, X, ArrowRight,
} from "lucide-react";
import api from "../api";
import { useAuth } from "../context/AuthContext";
import AICore from "../components/AICore";
import ScoreRing from "../components/ScoreRing";
import Loader from "../components/Loader";
import "./ResumeAnalyzer.css";

export default function ResumeAnalyzer() {
  const { user } = useAuth();
  const [targetRole, setTargetRole] = useState(user?.job_role || "");
  const [file, setFile] = useState(null);
  const [dragActive, setDragActive] = useState(false);
  const [analyzing, setAnalyzing] = useState(false);
  const [result, setResult] = useState(null);
  const [error, setError] = useState("");
  const [history, setHistory] = useState([]);
  const [loadingHistory, setLoadingHistory] = useState(true);
  const inputRef = useRef(null);

  const loadHistory = async () => {
    setLoadingHistory(true);
    try {
      const res = await api.get("/resume/history");
      setHistory(res.data);
    } finally {
      setLoadingHistory(false);
    }
  };

  useEffect(() => {
    loadHistory();
  }, []);

  const pickFile = (f) => {
    if (!f) return;
    const ext = f.name.split(".").pop().toLowerCase();
    if (!["pdf", "docx", "txt"].includes(ext)) {
      setError("Please upload a .pdf, .docx, or .txt file.");
      return;
    }
    if (f.size > 8 * 1024 * 1024) {
      setError("File is too large — max size is 8MB.");
      return;
    }
    setError("");
    setFile(f);
  };

  const onDrop = (e) => {
    e.preventDefault();
    setDragActive(false);
    pickFile(e.dataTransfer.files?.[0]);
  };

  const analyze = async () => {
    if (!file) {
      setError("Please select a resume file first.");
      return;
    }
    if (!targetRole.trim()) {
      setError("Please enter the job role you're targeting.");
      return;
    }
    setError("");
    setAnalyzing(true);
    setResult(null);
    try {
      const formData = new FormData();
      formData.append("target_role", targetRole);
      formData.append("file", file);
      const res = await api.post("/resume/analyze", formData);
      setResult(res.data);
      loadHistory();
    } catch (err) {
      setError(err?.response?.data?.detail || "Couldn't analyze this resume. Please try again.");
    } finally {
      setAnalyzing(false);
    }
  };

  const openPast = async (id) => {
    setError("");
    setAnalyzing(true);
    try {
      const res = await api.get(`/resume/${id}`);
      setResult(res.data);
      window.scrollTo({ top: 0, behavior: "smooth" });
    } finally {
      setAnalyzing(false);
    }
  };

  return (
    <div className="container resume-page">
      <div className="resume-page__head">
        <div className="eyebrow">RESUME ANALYZER</div>
        <h1>How career-ready is your resume?</h1>
        <p>
          Upload your resume and tell us the role you're targeting. We'll score the match, flag the
          skills you're missing, and lay out exactly how to close the gap.
        </p>
      </div>

      <div className="panel resume-page__uploader">
        <div className="resume-page__field">
          <label className="label">Target job role</label>
          <input
            className="input"
            value={targetRole}
            onChange={(e) => setTargetRole(e.target.value)}
            placeholder="e.g. Backend Developer, Product Manager, Data Analyst…"
          />
        </div>

        <div
          className={`resume-page__dropzone ${dragActive ? "resume-page__dropzone--active" : ""} ${file ? "resume-page__dropzone--filled" : ""}`}
          onDragOver={(e) => { e.preventDefault(); setDragActive(true); }}
          onDragLeave={() => setDragActive(false)}
          onDrop={onDrop}
          onClick={() => inputRef.current?.click()}
        >
          <input
            ref={inputRef}
            type="file"
            accept=".pdf,.docx,.txt"
            hidden
            onChange={(e) => pickFile(e.target.files?.[0])}
          />
          {file ? (
            <div className="resume-page__file">
              <FileText size={22} color="var(--glow)" />
              <div>
                <div className="resume-page__file-name">{file.name}</div>
                <div className="mono resume-page__file-size">{(file.size / 1024).toFixed(0)} KB</div>
              </div>
              <button
                className="btn btn-ghost"
                onClick={(e) => { e.stopPropagation(); setFile(null); }}
                title="Remove file"
              >
                <X size={15} />
              </button>
            </div>
          ) : (
            <>
              <UploadCloud size={28} color="var(--chrome-500)" />
              <div className="resume-page__dropzone-title">Drop your resume here, or click to browse</div>
              <div className="mono resume-page__dropzone-sub">PDF, DOCX, or TXT · up to 8MB</div>
            </>
          )}
        </div>

        {error && <div className="auth__error">{error}</div>}

        <button className="btn btn-primary" onClick={analyze} disabled={analyzing}>
          <Sparkles size={16} /> {analyzing ? "Analyzing your resume…" : "Analyze my resume"}
        </button>
      </div>

      {analyzing && (
        <div className="resume-page__thinking panel">
          <AICore state="thinking" size={90} label="analyzing" />
          <p className="mono">Reading your resume and mapping it against the role…</p>
        </div>
      )}

      {result && !analyzing && <ResultView result={result} />}

      <div className="panel resume-page__history">
        <h2><History size={16} /> Past analyses</h2>
        {loadingHistory ? (
          <Loader text="Loading history" />
        ) : history.length === 0 ? (
          <p className="mono resume-page__empty">No resumes analyzed yet.</p>
        ) : (
          <div className="resume-page__history-list">
            {history.map((h) => (
              <button key={h.id} className="resume-page__history-row" onClick={() => openPast(h.id)}>
                <div className="resume-page__history-main">
                  <FileText size={15} />
                  <span>{h.file_name || "Resume"}</span>
                  <span className="badge">{h.target_role}</span>
                </div>
                <div className="resume-page__history-meta mono">
                  {h.match_score !== null && (
                    <span className={`badge ${h.match_score >= 70 ? "badge-success" : h.match_score >= 40 ? "badge-warn" : "badge-danger"}`}>
                      {Math.round(h.match_score)}% match
                    </span>
                  )}
                  <span>{new Date(h.created_at).toLocaleDateString()}</span>
                  <ArrowRight size={14} />
                </div>
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

function ResultView({ result }) {
  return (
    <div className="resume-page__results">
      <div className="panel resume-page__score-card">
        <ScoreRing score={result.match_score / 10} max={10} size={130} label="MATCH" />
        <div>
          <div className="eyebrow">MATCH SCORE FOR "{result.target_role.toUpperCase()}"</div>
          <h2 className="resume-page__score-headline">{Math.round(result.match_score)}% aligned to this role</h2>
          <p>{result.career_advice}</p>
        </div>
      </div>

      <div className="resume-page__grid">
        <div className="panel resume-page__skill-card">
          <h3><TrendingUp size={16} color="var(--success)" /> Skills you already have</h3>
          <div className="resume-page__chips">
            {result.matched_skills.map((s, i) => <span key={i} className="badge badge-success">{s}</span>)}
          </div>
        </div>
        <div className="panel resume-page__skill-card">
          <h3><Wrench size={16} color="var(--warn)" /> Skills to build</h3>
          <div className="resume-page__chips">
            {result.missing_skills.map((s, i) => <span key={i} className="badge badge-warn">{s}</span>)}
          </div>
        </div>
      </div>

      <div className="panel resume-page__learning">
        <h3><GraduationCap size={16} color="var(--glow)" /> Your learning path</h3>
        <div className="resume-page__learning-list">
          {result.learning_path.map((item, i) => (
            <div key={i} className="resume-page__learning-item">
              <div className="resume-page__learning-num mono">{String(i + 1).padStart(2, "0")}</div>
              <div>
                <div className="resume-page__learning-skill">{item.skill}</div>
                <p className="resume-page__learning-why">{item.why_it_matters}</p>
                <p className="resume-page__learning-how"><span className="label" style={{ display: "inline", marginRight: 6 }}>How:</span>{item.how_to_learn}</p>
              </div>
            </div>
          ))}
        </div>
      </div>

      <div className="resume-page__grid">
        <div className="panel resume-page__skill-card">
          <h3><FileText size={16} color="var(--glow)" /> Resume improvement tips</h3>
          <ul className="resume-page__tips">
            {result.resume_tips.map((t, i) => <li key={i}>{t}</li>)}
          </ul>
        </div>
        <div className="panel resume-page__skill-card">
          <h3><Compass size={16} color="var(--glow)" /> Where this can lead</h3>
          <div className="resume-page__chips">
            {result.suggested_next_roles.map((r, i) => <span key={i} className="badge badge-glow">{r}</span>)}
          </div>
        </div>
      </div>
    </div>
  );
}
