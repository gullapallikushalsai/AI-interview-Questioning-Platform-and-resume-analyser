import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Plus, Trophy, Target, ListChecks, ChevronRight, AlertTriangle, FileSearch, ArrowRight } from "lucide-react";
import { LineChart, Line, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid } from "recharts";
import api from "../api";
import { useAuth } from "../context/AuthContext";
import Loader from "../components/Loader";
import "./Dashboard.css";

export default function Dashboard() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const [starting, setStarting] = useState(false);
  const [form, setForm] = useState({
    job_role: user?.job_role || "",
    experience_level: user?.experience_level || "Mid-level",
    num_coding_questions: 2,
    language: "python",
  });
  const [error, setError] = useState("");

  const load = async () => {
    setLoading(true);
    try {
      const res = await api.get("/results/dashboard");
      setStats(res.data);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const startInterview = async (e) => {
    e.preventDefault();
    if (!form.job_role.trim()) {
      setError("Please enter a job role to interview for.");
      return;
    }
    setError("");
    setStarting(true);
    try {
      const res = await api.post("/interview/start", form);
      navigate(`/interview/${res.data.session_id}`);
    } catch (err) {
      setError(err?.response?.data?.detail || "Couldn't start the interview. Try again.");
      setStarting(false);
    }
  };

  if (loading) return <Loader text="Loading your dashboard" />;

  const chartData = [...(stats?.sessions || [])]
    .filter((s) => s.overall_score !== null)
    .reverse()
    .map((s, i) => ({ name: `#${i + 1}`, score: s.overall_score, role: s.job_role }));

  return (
    <div className="container dashboard">
      <div className="dashboard__head">
        <div>
          <div className="eyebrow">DASHBOARD</div>
          <h1>Welcome back, {user?.full_name?.split(" ")[0]}.</h1>
        </div>
      </div>

      <div className="dashboard__stats">
        <StatCard icon={ListChecks} label="Interviews taken" value={stats.total_interviews} />
        <StatCard icon={Target} label="Average score" value={`${stats.average_score.toFixed(1)} / 10`} />
        <StatCard icon={Trophy} label="Best score" value={`${stats.best_score.toFixed(1)} / 10`} />
      </div>

      <div className="panel dashboard__resume-cta">
        <div className="dashboard__resume-cta-copy">
          <div className="badge badge-glow"><FileSearch size={12} /> NEW</div>
          <h2>Not sure what's missing from your resume?</h2>
          <p>Upload it and get a role-matched skill-gap analysis, a learning path, and concrete resume tips.</p>
        </div>
        <button className="btn btn-glow" onClick={() => navigate("/resume-analyzer")}>
          Analyze my resume <ArrowRight size={15} />
        </button>
      </div>

      <div className="dashboard__grid">
        <div className="panel dashboard__start">
          <h2>Start a new interview</h2>
          <p style={{ marginBottom: 18 }}>Round 1 is technical (coding + knowledge). Round 2 covers fit &amp; scenarios.</p>
          {error && <div className="auth__error" style={{ marginBottom: 14 }}>{error}</div>}
          <form onSubmit={startInterview} className="dashboard__form">
            <div>
              <label className="label">Job role</label>
              <input
                className="input"
                value={form.job_role}
                onChange={(e) => setForm({ ...form, job_role: e.target.value })}
                placeholder="e.g. Backend Developer, Data Analyst, PM…"
              />
            </div>
            <div>
              <label className="label">Experience level</label>
              <select
                className="input"
                value={form.experience_level}
                onChange={(e) => setForm({ ...form, experience_level: e.target.value })}
              >
                <option>Fresher</option>
                <option>Mid-level</option>
                <option>Senior</option>
              </select>
            </div>
            <div className="dashboard__form-row">
              <div>
                <label className="label">Coding questions</label>
                <select
                  className="input"
                  value={form.num_coding_questions}
                  onChange={(e) => setForm({ ...form, num_coding_questions: Number(e.target.value) })}
                >
                  <option value={0}>None</option>
                  <option value={1}>1</option>
                  <option value={2}>2</option>
                  <option value={3}>3</option>
                  <option value={4}>4</option>
                  <option value={5}>5</option>
                </select>
              </div>
              <div>
                <label className="label">Language</label>
                <select
                  className="input"
                  value={form.language}
                  onChange={(e) => setForm({ ...form, language: e.target.value })}
                  disabled={form.num_coding_questions === 0}
                >
                  <option value="python">Python</option>
                  <option value="javascript">JavaScript</option>
                  <option value="java">Java</option>
                  <option value="cpp">C++</option>
                  <option value="c">C</option>
                </select>
              </div>
            </div>
            <button className="btn btn-primary" disabled={starting}>
              <Plus size={16} /> {starting ? "Preparing questions…" : "Begin interview"}
            </button>
          </form>
        </div>

        <div className="panel dashboard__chart">
          <h2>Score trend</h2>
          {chartData.length > 1 ? (
            <ResponsiveContainer width="100%" height={220}>
              <LineChart data={chartData}>
                <CartesianGrid stroke="var(--line)" vertical={false} />
                <XAxis dataKey="name" stroke="var(--chrome-700)" fontSize={11} tickLine={false} axisLine={false} />
                <YAxis domain={[0, 10]} stroke="var(--chrome-700)" fontSize={11} tickLine={false} axisLine={false} />
                <Tooltip
                  contentStyle={{ background: "var(--panel-2)", border: "1px solid var(--line-bright)", borderRadius: 10, fontSize: 12 }}
                  labelStyle={{ color: "var(--chrome-500)" }}
                />
                <Line type="monotone" dataKey="score" stroke="#16a34a" strokeWidth={2.5} dot={{ r: 4, fill: "#16a34a" }} />
              </LineChart>
            </ResponsiveContainer>
          ) : (
            <div className="dashboard__empty-chart mono">Complete two or more interviews to see your trend.</div>
          )}
        </div>
      </div>

      <div className="panel dashboard__history">
        <h2>Interview history</h2>
        {stats.sessions.length === 0 ? (
          <p className="dashboard__empty mono">No interviews yet — start your first one above.</p>
        ) : (
          <div className="dashboard__list">
            {stats.sessions.map((s) => (
              <button
                key={s.id}
                className="dashboard__row"
                onClick={() => navigate(s.status === "completed" ? `/results/${s.id}` : `/interview/${s.id}`)}
              >
                <div className="dashboard__row-main">
                  <span className="dashboard__row-role">{s.job_role}</span>
                  <span className="badge">{s.experience_level || "—"}</span>
                  {s.status !== "completed" && <span className="badge badge-warn"><AlertTriangle size={11} /> In progress</span>}
                </div>
                <div className="dashboard__row-meta mono">
                  <span>{new Date(s.started_at).toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" })}</span>
                  {s.overall_score !== null && (
                    <span className={`badge ${s.overall_score >= 7 ? "badge-success" : s.overall_score >= 4 ? "badge-warn" : "badge-danger"}`}>
                      {s.overall_score.toFixed(1)} / 10
                    </span>
                  )}
                  <ChevronRight size={16} />
                </div>
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

function StatCard({ icon: Icon, label, value }) {
  return (
    <div className="panel dashboard__stat">
      <Icon size={18} color="var(--glow)" />
      <div>
        <div className="dashboard__stat-v mono">{value}</div>
        <div className="dashboard__stat-l">{label}</div>
      </div>
    </div>
  );
}
