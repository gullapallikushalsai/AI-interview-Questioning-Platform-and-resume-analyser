import { Link } from "react-router-dom";
import { motion } from "framer-motion";
import {
  ArrowRight, Mic, ShieldCheck, Code2, Users, BarChart3,
  Timer, Lock, Sparkles,
} from "lucide-react";
import AICore from "../components/AICore";
import "./Landing.css";

const FEATURES = [
  { icon: Code2, title: "Two real rounds", text: "Round 1 mixes coding and technical-knowledge questions. Round 2 covers personal fit and job-specific scenarios — just like an actual loop." },
  { icon: Mic, title: "Speak or type", text: "Answer out loud with live speech-to-text, or type. Coding questions get a distraction-free code area." },
  { icon: Sparkles, title: "Groq-powered grading", text: "Every answer is scored 0–10 with concise feedback the moment you submit it, generated live by an LLM on Groq." },
  { icon: ShieldCheck, title: "Exam-grade integrity", text: "Copy/paste, right-click, dev-tools shortcuts and tab-switching are blocked and logged into your final report." },
  { icon: BarChart3, title: "A real dashboard", text: "Track every attempt, your average score, your best run, and trends across roles over time." },
  { icon: Timer, title: "Built for momentum", text: "Per-question timers and a fullscreen focus mode keep the session moving like a live interview." },
];

const STEPS = [
  { n: "01", t: "Tell it the role", d: "Pick your job title and experience level — Frontend Engineer, Data Analyst, PM, anything." },
  { n: "02", t: "Round 1 — Technical", d: "10 questions: coding problems + role knowledge, graded instantly as you go." },
  { n: "03", t: "Round 2 — Fit & scenarios", d: "8 questions on personal fit and job-specific situations, answered by voice or text." },
  { n: "04", t: "Get your report", d: "An overall score, strengths, gaps to work on, and a hiring-style recommendation." },
];

export default function Landing() {
  return (
    <div className="landing no-select">
      {/* ---------------- HERO ---------------- */}
      <section className="landing__hero container">
        <div className="landing__hero-copy">
          <div className="eyebrow">AI INTERVIEWER · ONLINE</div>
          <motion.h1
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, ease: "easeOut" }}
            className="landing__title"
          >
            Practice the interview
            <br />
            before it counts.
          </motion.h1>
          <p className="landing__sub">
            A two-round mock interview built around your exact job role — coding and technical
            questions in round one, personal &amp; scenario questions in round two. Answer by voice
            or text and get AI-graded, role-specific feedback in seconds.
          </p>
          <div className="landing__cta">
            <Link to="/register" className="btn btn-primary">
              Start your first interview <ArrowRight size={16} />
            </Link>
            <Link to="/login" className="btn btn-ghost">I already have an account</Link>
          </div>
          <div className="landing__trustline mono">
            <Lock size={12} /> No cameras. No cloud recording. Your answers stay in your account.
          </div>
        </div>

        <motion.div
          className="landing__hero-panel panel"
          initial={{ opacity: 0, scale: 0.96 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.7, ease: "easeOut", delay: 0.15 }}
        >
          <div className="landing__panel-head">
            <span className="badge badge-glow">ROUND 1 · Q4 / 10</span>
            <span className="mono landing__panel-timer">01:42</span>
          </div>
          <div className="landing__panel-core">
            <AICore state="listening" size={92} />
          </div>
          <div className="landing__panel-question">
            <span className="badge">CODING</span>
            <p>
              &ldquo;Given an array of stock prices, how would you find the maximum profit from a
              single buy/sell? Walk me through your approach.&rdquo;
            </p>
          </div>
          <div className="landing__panel-waveform">
            {Array.from({ length: 28 }).map((_, i) => (
              <span key={i} style={{ animationDelay: `${i * 0.045}s` }} />
            ))}
          </div>
          <div className="landing__panel-foot mono">Listening for your answer…</div>
        </motion.div>
      </section>

      {/* ---------------- LOGOS / STAT STRIP ---------------- */}
      <section className="landing__stats container">
        {[
          ["18", "Questions across both rounds"],
          ["0–10", "AI-graded score, per question"],
          ["2 min", "Typical time to your report"],
          ["100%", "Role-specific, not generic"],
        ].map(([n, l]) => (
          <div key={l} className="landing__stat">
            <div className="mono landing__stat-n">{n}</div>
            <div className="landing__stat-l">{l}</div>
          </div>
        ))}
      </section>

      {/* ---------------- FEATURES ---------------- */}
      <section className="container landing__section">
        <div className="eyebrow">WHAT'S INSIDE</div>
        <h2 className="landing__h2">Everything a real interview loop has</h2>
        <div className="landing__grid">
          {FEATURES.map(({ icon: Icon, title, text }) => (
            <div key={title} className="panel landing__feature">
              <Icon size={20} color="var(--glow)" />
              <h3>{title}</h3>
              <p>{text}</p>
            </div>
          ))}
        </div>
      </section>

      {/* ---------------- HOW IT WORKS ---------------- */}
      <section className="container landing__section">
        <div className="eyebrow">THE FLOW</div>
        <h2 className="landing__h2">Four steps, one continuous session</h2>
        <div className="landing__steps">
          {STEPS.map((s) => (
            <div key={s.n} className="landing__step">
              <div className="mono landing__step-n">{s.n}</div>
              <div>
                <h4>{s.t}</h4>
                <p>{s.d}</p>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* ---------------- CTA ---------------- */}
      <section className="container landing__section">
        <div className="panel landing__final-cta">
          <AICore state="idle" size={72} />
          <div>
            <h2 className="landing__h2" style={{ marginBottom: 8 }}>Your next interview starts here.</h2>
            <p>Free to try. Uses your own Groq API key on the backend — no vendor lock-in.</p>
          </div>
          <Link to="/register" className="btn btn-primary">
            Begin interview <ArrowRight size={16} />
          </Link>
        </div>
      </section>

      <footer className="landing__footer mono">
        <Users size={13} /> Built for job seekers, by an AI interviewer that never gets tired of you.
      </footer>
    </div>
  );
}
