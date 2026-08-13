import "./Loader.css";

export default function Loader({ text = "Loading" }) {
  return (
    <div className="loader">
      <div className="loader__spin" />
      <span className="mono">{text}&hellip;</span>
    </div>
  );
}
