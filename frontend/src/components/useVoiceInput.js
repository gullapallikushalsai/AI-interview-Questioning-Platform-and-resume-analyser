import { useCallback, useEffect, useRef, useState } from "react";

const SpeechRecognitionImpl =
  typeof window !== "undefined" ? window.SpeechRecognition || window.webkitSpeechRecognition : null;

export function useVoiceInput({ onFinalTranscript } = {}) {
  const [isListening, setIsListening] = useState(false);
  const [interimText, setInterimText] = useState("");
  const [supported] = useState(!!SpeechRecognitionImpl);
  const recognitionRef = useRef(null);
  const finalBufferRef = useRef("");

  useEffect(() => {
    if (!SpeechRecognitionImpl) return;
    const recognition = new SpeechRecognitionImpl();
    recognition.continuous = true;
    recognition.interimResults = true;
    recognition.lang = "en-US";

    recognition.onresult = (event) => {
      let interim = "";
      for (let i = event.resultIndex; i < event.results.length; i++) {
        const transcript = event.results[i][0].transcript;
        if (event.results[i].isFinal) {
          finalBufferRef.current += transcript + " ";
        } else {
          interim += transcript;
        }
      }
      setInterimText(interim);
      if (onFinalTranscript) onFinalTranscript(finalBufferRef.current, interim);
    };

    recognition.onerror = () => setIsListening(false);
    recognition.onend = () => setIsListening(false);

    recognitionRef.current = recognition;
    return () => recognition.stop();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const start = useCallback((existingText = "") => {
    if (!recognitionRef.current) return;
    finalBufferRef.current = existingText ? existingText + " " : "";
    setInterimText("");
    try {
      recognitionRef.current.start();
      setIsListening(true);
    } catch {
      /* already started */
    }
  }, []);

  const stop = useCallback(() => {
    recognitionRef.current?.stop();
    setIsListening(false);
  }, []);

  return { supported, isListening, interimText, start, stop, finalBuffer: finalBufferRef };
}
