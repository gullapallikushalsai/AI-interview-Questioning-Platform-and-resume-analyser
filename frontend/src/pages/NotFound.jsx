import { Link } from "react-router-dom";

export default function NotFound() {
  return (
    <div style={{ minHeight: "70vh", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 16 }}>
      <div className="eyebrow">404</div>
      <h1>This page didn't make the cut.</h1>
      <Link to="/" className="btn btn-primary">Back home</Link>
    </div>
  );
}
