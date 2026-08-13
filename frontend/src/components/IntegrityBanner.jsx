import "./IntegrityBanner.css";
import { ShieldAlert } from "lucide-react";

export default function IntegrityBanner({ message }) {
  if (!message) return null;
  return (
    <div className="integrity-banner mono">
      <ShieldAlert size={16} />
      {message}
    </div>
  );
}
