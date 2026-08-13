import { useState, useEffect } from "react";
import { Mic, MicOff, Code2, Type } from "lucide-react";
import { useVoiceInput } from "./useVoiceInput";
import "./AnswerBox.css";

export default function AnswerBox({ question, value, onChange, disabled }) {
  const isCoding = question.question_type === "coding";
  const [mode, setMode] = useState("text"); // text | voice

  const { supported, isListening, interimText, start, stop } = useVoiceInput({
    onFinalTranscript: (finalText) => onChange(finalText.trim(), "voice"),
  });

  useEffect(() => {
    // stop mic if question changes
    if (isListening) stop();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [question.id]);

  const toggleMic = () => {
    if (isListening) {
      stop();
    } else {
      start(value || "");
      setMode("voice");
    }
  };

  const handleTab = (e) => {
    if (!isCoding) return;
    if (e.key === "Tab") {
      e.preventDefault();
      const el = e.target;
      const start_ = el.selectionStart;
      const end = el.selectionEnd;
      const next = value.slice(0, start_) + "  " + value.slice(end);
      onChange(next, "text");
      requestAnimationFrame(() => {
        el.selectionStart = el.selectionEnd = start_ + 2;
      });
    }
  };

  return (
    <div className="answer-box">
      <div className="answer-box__toolbar">
        <div className="answer-box__type badge">
          {isCoding ? <Code2 size={12} /> : <Type size={12} />}
          {isCoding ? "Coding answer" : "Written answer"}
        </div>

        {supported && (
          <button
            type="button"
            className={`answer-box__mic ${isListening ? "answer-box__mic--live" : ""}`}
            onClick={toggleMic}
            disabled={disabled}
            title={isListening ? "Stop voice input" : "Answer with your voice"}
          >
            {isListening ? <MicOff size={15} /> : <Mic size={15} />}
            <span className="mono">{isListening ? "Listening… tap to stop" : "Speak your answer"}</span>
          </button>
        )}
      </div>

      <textarea
        className={`answer-box__area ${isCoding ? "answer-box__area--code mono" : ""}`}
        placeholder={
          isCoding
            ? "// Type your approach, pseudocode, or code here…"
            : "Type your answer here, or use the mic to speak it…"
        }
        value={isListening ? `${value || ""} ${interimText}`.trim() : value}
        onChange={(e) => onChange(e.target.value, "text")}
        onKeyDown={handleTab}
        onPaste={(e) => e.preventDefault()}
        onCopy={(e) => e.preventDefault()}
        onCut={(e) => e.preventDefault()}
        disabled={disabled || isListening}
        spellCheck={!isCoding}
        rows={isCoding ? 10 : 7}
      />

      <div className="answer-box__footer mono">
        {(value || "").trim().split(/\s+/).filter(Boolean).length} words
        {!supported && <span> · Voice input isn't supported in this browser, use Chrome or Edge.</span>}
      </div>
    </div>
  );
}
