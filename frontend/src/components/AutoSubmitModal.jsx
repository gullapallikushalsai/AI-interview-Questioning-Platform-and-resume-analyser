import { ShieldAlert } from "lucide-react";
import "./AutoSubmitModal.css";

export default function AutoSubmitModal({ reason }) {
  return (
    <div className="auto-submit-modal">
      <div className="auto-submit-modal__card panel">
        <div className="auto-submit-modal__icon">
          <ShieldAlert size={30} color="var(--danger)" />
        </div>
        <h2>Assessment auto-submitted</h2>
        <p>{reason || "A violation of the assessment rules was detected."}</p>
        <p className="mono auto-submit-modal__sub">Redirecting you to your results…</p>
        <div className="auto-submit-modal__bar"><span /></div>
      </div>
    </div>
  );
}
