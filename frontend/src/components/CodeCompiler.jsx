import { useState } from "react";
import { Play, CheckCircle2, XCircle, Loader2, Terminal } from "lucide-react";
import api from "../api";
import "./CodeCompiler.css";

const LANGUAGE_LABELS = {
  python: "Python 3",
  javascript: "JavaScript (Node)",
  java: "Java",
  cpp: "C++",
  c: "C",
};

export default function CodeCompiler({ question, code, onChange, disabled }) {
  const [running, setRunning] = useState(false);
  const [runResult, setRunResult] = useState(null); // {results, passed_count, total_count}
  const [runError, setRunError] = useState("");

  const handleTab = (e) => {
    if (e.key === "Tab") {
      e.preventDefault();
      const el = e.target;
      const start = el.selectionStart;
      const end = el.selectionEnd;
      const next = code.slice(0, start) + "    " + code.slice(end);
      onChange(next);
      requestAnimationFrame(() => {
        el.selectionStart = el.selectionEnd = start + 4;
      });
    }
  };

  const runCode = async () => {
    setRunning(true);
    setRunError("");
    setRunResult(null);
    try {
      const res = await api.post("/interview/code/run", {
        question_id: question.id,
        code: code || "",
        language: question.language,
      });
      setRunResult(res.data);
    } catch (err) {
      setRunError(err?.response?.data?.detail || "Couldn't run your code. Try again.");
    } finally {
      setRunning(false);
    }
  };

  return (
    <div className="code-compiler">
      {question.constraints && (
        <div className="code-compiler__constraints mono">
          <span className="label" style={{ display: "inline", marginRight: 8 }}>Constraints</span>
          {question.constraints}
        </div>
      )}

      {question.examples && question.examples.length > 0 && (
        <div className="code-compiler__examples">
          {question.examples.map((ex, i) => (
            <div key={i} className="code-compiler__example">
              <div className="code-compiler__example-col">
                <span className="label">Input</span>
                <pre className="mono">{ex.input}</pre>
              </div>
              <div className="code-compiler__example-col">
                <span className="label">Output</span>
                <pre className="mono">{ex.output}</pre>
              </div>
              {ex.explanation && <div className="code-compiler__example-note">{ex.explanation}</div>}
            </div>
          ))}
        </div>
      )}

      <div className="code-compiler__editor-head">
        <span className="badge badge-glow">
          <Terminal size={12} /> {LANGUAGE_LABELS[question.language] || question.language}
        </span>
        <button className="btn btn-glow" onClick={runCode} disabled={running || disabled}>
          {running ? <Loader2 size={15} className="code-compiler__spin" /> : <Play size={15} />}
          {running ? "Running…" : "Run code"}
        </button>
      </div>

      <textarea
        className="code-compiler__editor mono"
        value={code}
        onChange={(e) => onChange(e.target.value)}
        onKeyDown={handleTab}
        onPaste={(e) => e.preventDefault()}
        onCopy={(e) => e.preventDefault()}
        onCut={(e) => e.preventDefault()}
        spellCheck={false}
        disabled={disabled}
        rows={14}
      />

      {runError && <div className="auth__error">{runError}</div>}

      {runResult && (
        <div className="code-compiler__console">
          <div className="code-compiler__console-head">
            <span className={`badge ${runResult.passed_count === runResult.total_count ? "badge-success" : "badge-warn"}`}>
              {runResult.passed_count} / {runResult.total_count} sample tests passed
            </span>
          </div>
          <div className="code-compiler__cases">
            {runResult.results.map((r, i) => (
              <div key={i} className={`code-compiler__case ${r.passed ? "code-compiler__case--pass" : "code-compiler__case--fail"}`}>
                <div className="code-compiler__case-head">
                  {r.passed ? <CheckCircle2 size={14} color="var(--success)" /> : <XCircle size={14} color="var(--danger)" />}
                  <span>Test case {i + 1}</span>
                </div>
                <div className="code-compiler__case-grid mono">
                  <div><span className="label">Input</span><pre>{r.input}</pre></div>
                  <div><span className="label">Expected</span><pre>{r.expected_output}</pre></div>
                  <div><span className="label">Got</span><pre>{r.actual_output || "(no output)"}</pre></div>
                </div>
                {r.stderr && <div className="code-compiler__stderr mono">{r.stderr}</div>}
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="code-compiler__hint mono">
        Only sample test cases run here — hidden test cases are checked when you submit &amp; move on.
      </div>
    </div>
  );
}
