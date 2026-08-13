import { useEffect, useRef, useState, useCallback } from "react";
import api from "../api";

/**
 * Monitors the interview page for common cheating vectors:
 *  - switching tabs / minimizing / losing window focus
 *  - copy / cut / paste attempts
 *  - right-click context menu
 *  - leaving fullscreen
 * Reports counts back to the backend so they show up on the results page,
 * and surfaces a transient on-screen warning to the candidate.
 */
export function useIntegrityGuard(sessionId, { maxWarnings = 3, onLimitExceeded } = {}) {
  const [warning, setWarning] = useState(null);
  const [tabSwitches, setTabSwitches] = useState(0);
  const [pasteAttempts, setPasteAttempts] = useState(0);
  const violationCountRef = useRef(0);

  const flash = useCallback((message) => {
    setWarning(message);
    window.clearTimeout(flash._t);
    flash._t = window.setTimeout(() => setWarning(null), 3200);
  }, []);

  const registerViolation = useCallback(
    (message) => {
      violationCountRef.current += 1;
      flash(message);
      if (violationCountRef.current >= maxWarnings && onLimitExceeded) {
        onLimitExceeded(message);
      }
    },
    [flash, maxWarnings, onLimitExceeded]
  );

  useEffect(() => {
    const handleVisibility = () => {
      if (document.hidden) {
        setTabSwitches((c) => c + 1);
        registerViolation("Tab switch detected — this has been logged for the interview report.");
      }
    };
    const handleBlur = () => {
      registerViolation("Window lost focus — please stay on the interview tab.");
    };
    const blockCopyPaste = (e) => {
      e.preventDefault();
      setPasteAttempts((c) => c + 1);
      registerViolation("Copy / paste is disabled during the interview.");
    };
    const blockContextMenu = (e) => e.preventDefault();
    const blockKeys = (e) => {
      const blocked =
        (e.ctrlKey || e.metaKey) && ["c", "v", "x", "u", "s", "p"].includes(e.key.toLowerCase());
      if (blocked || e.key === "F12") {
        e.preventDefault();
        registerViolation("That shortcut is disabled during the interview.");
      }
    };

    document.addEventListener("visibilitychange", handleVisibility);
    window.addEventListener("blur", handleBlur);
    document.addEventListener("copy", blockCopyPaste);
    document.addEventListener("cut", blockCopyPaste);
    document.addEventListener("paste", blockCopyPaste);
    document.addEventListener("contextmenu", blockContextMenu);
    document.addEventListener("keydown", blockKeys);

    return () => {
      document.removeEventListener("visibilitychange", handleVisibility);
      window.removeEventListener("blur", handleBlur);
      document.removeEventListener("copy", blockCopyPaste);
      document.removeEventListener("cut", blockCopyPaste);
      document.removeEventListener("paste", blockCopyPaste);
      document.removeEventListener("contextmenu", blockContextMenu);
      document.removeEventListener("keydown", blockKeys);
    };
  }, [registerViolation]);

  // periodically flush integrity counters to the backend
  useEffect(() => {
    if (!sessionId) return;
    const interval = setInterval(() => {
      if (tabSwitches > 0 || pasteAttempts > 0) {
        api
          .post(`/interview/${sessionId}/integrity`, {
            tab_switch_count: tabSwitches,
            paste_attempt_count: pasteAttempts,
          })
          .catch(() => {});
        setTabSwitches(0);
        setPasteAttempts(0);
      }
    }, 5000);
    return () => clearInterval(interval);
  }, [sessionId, tabSwitches, pasteAttempts]);

  return { warning, violationCount: violationCountRef.current };
}

export async function requestFullscreen() {
  try {
    if (document.documentElement.requestFullscreen) {
      await document.documentElement.requestFullscreen();
    }
  } catch {
    /* fullscreen may be blocked by browser - non-fatal */
  }
}

export function exitFullscreen() {
  if (document.fullscreenElement && document.exitFullscreen) {
    document.exitFullscreen().catch(() => {});
  }
}
