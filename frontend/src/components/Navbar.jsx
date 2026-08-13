import { Link, useNavigate, useLocation } from "react-router-dom";
import { LogOut, LayoutDashboard, Radio, FileSearch } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import "./Navbar.css";

export default function Navbar() {
  const { user, logout, isAuthed } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  if (location.pathname.startsWith("/interview/")) return null; // no distractions mid-interview

  return (
    <header className="navbar">
      <div className="container navbar__inner">
        <Link to="/" className="navbar__brand">
          <span className="navbar__brand-mark" />
          <span className="mono">SAINTERVIEW</span>
        </Link>

        <nav className="navbar__links">
          {isAuthed ? (
            <>
              <Link to="/dashboard" className="navbar__link">
                <LayoutDashboard size={15} /> <span>Dashboard</span>
              </Link>
              <Link to="/resume-analyzer" className="navbar__link">
                <FileSearch size={15} /> <span>Resume Analyzer</span>
              </Link>
              <span className="navbar__user mono">{user?.full_name?.split(" ")[0]}</span>
              <button
                className="btn btn-ghost"
                onClick={() => {
                  logout();
                  navigate("/");
                }}
              >
                <LogOut size={14} /> <span>Sign out</span>
              </button>
            </>
          ) : (
            <>
              <Link to="/login" className="navbar__link">Sign in</Link>
              <Link to="/register" className="btn btn-glow">
                <Radio size={14} /> <span>Start free interview</span>
              </Link>
            </>
          )}
        </nav>
      </div>
    </header>
  );
}
