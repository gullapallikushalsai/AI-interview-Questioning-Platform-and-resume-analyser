import { useEffect, useMemo, useRef, useState, useCallback } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { motion, AnimatePresence } from "framer-motion";
import { ChevronRight, Maximize, ShieldCheck, Send, SkipForward, Flag, Code2 } from "lucide-react";
import api from "../api";
import AICore from "../components/AICore";
import AnswerBox from "../components/AnswerBox";
import CodeCompiler from "../components/CodeCompiler";
import IntegrityBanner from "../components/IntegrityBanner";
import AutoSubmitModal from "../components/AutoSubmitModal";
import Loader from "../components/Loader";
import { useIntegrityGuard, requestFullscreen, exitFullscreen } from "../components/useIntegrityGuard";
import "./Interview.css";

const ROUND_META = {
  1: { label: "Round 1 · Technical", sub: "Coding & role knowledge" },
  2: { label: "Round 2 · Fit & scenarios", sub: "Personal & job-related" },
};

export default function Interview() {
  const { sessionId } = useParams();
  const navigate = useNavigate();

  const [loading, setLoading] = useState(true);
  const [round, setRound] = useState(1);
  const [questions, setQuestions] = useState([]);
  const [index, setIndex] = useState(0);
  const [answers, setAnswers] = useState({}); // question_id -> {text, mode}
  const [aiState, setAiState] = useState("speaking");
  const [submitting, setSubmitting] = useState(false);
  const [lastFeedback, setLastFeedback] = useState(null);
  const [secondsLeft, setSecondsLeft] = useState(150);
  const [finishing, setFinishing] = useState(false);
  const [autoSubmit, setAutoSubmit] = useState(null); // {reason} | null

  const timerRef = useRef(null);
  const sessionIdNum = Number(sessionId);

  const currentQuestion = questions[index];
  const isCoding = currentQuestion?.question_type === "coding";

  // ---- submit the current question's answer (text, voice, or code) ----
  const submitCurrentAnswer = async () => {
    if (!currentQuestion) return null;
    const entry = answers[currentQuestion.id] || { text: "", mode: "text" };
    setSubmitting(true);
    setAiState("thinking");
    try {
      if (currentQuestion.question_type === "coding") {
        const res = await api.post("/interview/code/submit", {
          question_id: currentQuestion.id,
          code: entry.text || "",
          language: currentQuestion.language,
        });
        const normalized = {
          question_id: res.data.question_id,
          score: res.data.score,
          feedback: res.data.feedback,
          passed_tests: res.data.passed_tests,
          total_tests: res.data.total_tests,
        };
        setLastFeedback(normalized);
        return normalized;
      }
      const res = await api.post("/interview/answer", {
        question_id: currentQuestion.id,
        answer_text: entry.text || "",
        input_mode: entry.mode || "text",
      });
      setLastFeedback(res.data);
      return res.data;
    } finally {
      setSubmitting(false);
    }
  };

  // keep a ref to the latest submitCurrentAnswer so callbacks defined once (via useCallback)
  // can still call the freshest version without becoming stale closures
  const submitCurrentAnswerRef = useRef(submitCurrentAnswer);
  submitCurrentAnswerRef.current = submitCurrentAnswer;

  const finishInterview = useCallback(
    async (early) => {
      setFinishing(true);
      try {
        if (!early) {
          await submitCurrentAnswerRef.current().catch(() => {});
        }
        await api.post(`/interview/${sessionId}/finish`);
        exitFullscreen();
        navigate(`/results/${sessionId}`);
      } finally {
        setFinishing(false);
      }
    },
    [sessionId, navigate]
  );

  const handleLimitExceeded = useCallback(
    (message) => {
      setAutoSubmit({ reason: message });
      api
        .post(`/interview/${sessionIdNum}/integrity`, { tab_switch_count: 1, paste_attempt_count: 0 })
        .catch(() => {});
      setTimeout(() => finishInterview(true), 2500);
    },
    [finishInterview, sessionIdNum]
  );

  const { warning } = useIntegrityGuard(sessionIdNum, { maxWarnings: 1, onLimitExceeded: handleLimitExceeded });

  // ---- load session state ----
  useEffect(() => {
    (async () => {
      setLoading(true);
      try {
        const res = await api.get(`/interview/${sessionId}`);
        const data = res.data;
        if (data.status === "completed") {
          navigate(`/results/${sessionId}`);
          return;
        }
        const activeRound = data.round2_questions.length > 0 ? 2 : 1;
        setRound(activeRound);
        const qs = activeRound === 2 ? data.round2_questions : data.round1_questions;
        setQuestions(qs);
        const preloaded = {};
        qs.forEach((q) => {
          if (q.answer_text) {
            preloaded[q.id] = { text: q.answer_text, mode: q.question_type === "coding" ? "code" : "text" };
          }
        });
        setAnswers(preloaded);
        const firstUnanswered = qs.findIndex((q) => !q.answer_text);
        setIndex(firstUnanswered === -1 ? 0 : firstUnanswered);
      } finally {
        setLoading(false);
      }
    })();
    requestFullscreen();
    return () => exitFullscreen();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sessionId]);

  // ---- AI state choreography: speak the question, then wait for input ----
  useEffect(() => {
    if (!currentQuestion) return;
    setAiState("speaking");
    setLastFeedback(null);
    setSecondsLeft(isCoding ? 420 : 150);
    const t = setTimeout(() => setAiState("listening"), 1400);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentQuestion?.id]);

  // ---- countdown timer per question ----
  useEffect(() => {
    if (!currentQuestion) return;
    clearInterval(timerRef.current);
    timerRef.current = setInterval(() => {
      setSecondsLeft((s) => (s > 0 ? s - 1 : 0));
    }, 1000);
    return () => clearInterval(timerRef.current);
  }, [currentQuestion?.id]);

  // pre-fill starter code the first time a coding question is opened
  useEffect(() => {
    if (currentQuestion?.question_type === "coding" && !answers[currentQuestion.id] && currentQuestion.starter_code) {
      setAnswers((prev) => ({ ...prev, [currentQuestion.id]: { text: currentQuestion.starter_code, mode: "code" } }));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentQuestion?.id]);

  const setAnswerFor = (text, mode) => {
    setAnswers((prev) => ({ ...prev, [currentQuestion.id]: { text, mode } }));
  };

  const goNext = async () => {
    await submitCurrentAnswer();
    if (index < questions.length - 1) {
      setIndex((i) => i + 1);
    } else if (round === 1) {
      await startRound2();
    } else {
      await finishInterview(false);
    }
  };

  const startRound2 = async () => {
    setLoading(true);
    try {
      const res = await api.post(`/interview/${sessionId}/round2`);
      setRound(2);
      setQuestions(res.data.questions);
      setIndex(0);
      setAnswers({});
    } finally {
      setLoading(false);
    }
  };

  const progress = useMemo(() => {
    const total = questions.length || 1;
    return Math.round(((index + 1) / total) * 100);
  }, [index, questions.length]);

  if (autoSubmit) return <AutoSubmitModal reason={autoSubmit.reason} />;
  if (loading) return <Loader text={round === 2 && questions.length === 0 ? "Preparing round 2" : "Preparing your interview"} />;
  if (!currentQuestion) return <Loader text="Wrapping up" />;

  const mins = String(Math.floor(secondsLeft / 60)).padStart(2, "0");
  const secs = String(secondsLeft % 60).padStart(2, "0");
  const meta = ROUND_META[round];

  return (
    <div className="interview no-select">
      <IntegrityBanner message={warning} />

      <div className="interview__topbar">
        <div className="interview__topbar-left">
          <span className="badge badge-glow">{meta.label}</span>
          <span className="interview__topbar-sub mono">{meta.sub}</span>
        </div>
        <div className="interview__topbar-right mono">
          <ShieldCheck size={14} /> <span className="interview__topbar-right-text">Integrity monitoring active</span>
          <button className="btn btn-ghost" onClick={requestFullscreen} title="Re-enter fullscreen">
            <Maximize size={14} />
          </button>
        </div>
      </div>

      <div className="interview__progress-track">
        <div className="interview__progress-fill" style={{ width: `${progress}%` }} />
      </div>

      <div className="container interview__body">
        <div className="interview__left">
          <AICore state={aiState} size={120} label={aiState} />
          <div className="interview__qcount mono">
            Question {index + 1} / {questions.length}
          </div>
          <div className={`interview__timer mono ${secondsLeft < 20 ? "interview__timer--low" : ""}`}>
            {mins}:{secs}
          </div>
        </div>

        <div className="interview__right">
          <AnimatePresence mode="wait">
            <motion.div
              key={currentQuestion.id}
              initial={{ opacity: 0, x: 14 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -14 }}
              transition={{ duration: 0.28 }}
              className="panel interview__card"
            >
              <div className="interview__card-head">
                <span className="badge">
                  {isCoding && <Code2 size={11} />} {currentQuestion.question_type.replace("_", " ")}
                </span>
                {currentQuestion.difficulty && <span className="badge">{currentQuestion.difficulty}</span>}
              </div>
              <h2 className="interview__question">{currentQuestion.question_text}</h2>

              {isCoding ? (
                <CodeCompiler
                  question={currentQuestion}
                  code={answers[currentQuestion.id]?.text || currentQuestion.starter_code || ""}
                  onChange={(text) => setAnswerFor(text, "code")}
                  disabled={submitting || finishing}
                />
              ) : (
                <AnswerBox
                  question={currentQuestion}
                  value={answers[currentQuestion.id]?.text || ""}
                  onChange={setAnswerFor}
                  disabled={submitting || finishing}
                />
              )}

              {lastFeedback && lastFeedback.question_id === currentQuestion.id && (
                <div className="interview__feedback">
                  <span className={`badge ${lastFeedback.score >= 7 ? "badge-success" : lastFeedback.score >= 4 ? "badge-warn" : "badge-danger"}`}>
                    {lastFeedback.score.toFixed(1)} / 10
                    {typeof lastFeedback.passed_tests === "number" && ` · ${lastFeedback.passed_tests}/${lastFeedback.total_tests} tests`}
                  </span>
                  <p>{lastFeedback.feedback}</p>
                </div>
              )}

              <div className="interview__actions">
                <button className="btn btn-ghost" onClick={goNext} disabled={submitting || finishing}>
                  <SkipForward size={15} /> Skip
                </button>
                <button className="btn btn-primary" onClick={goNext} disabled={submitting || finishing}>
                  {index === questions.length - 1 ? (
                    round === 1 ? (
                      <>Continue to Round 2 <ChevronRight size={16} /></>
                    ) : (
                      <>Finish interview <Flag size={16} /></>
                    )
                  ) : (
                    <>Submit &amp; next <Send size={15} /></>
                  )}
                </button>
              </div>
            </motion.div>
          </AnimatePresence>
        </div>
      </div>
    </div>
  );
}
