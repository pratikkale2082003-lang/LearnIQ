import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import "../CSS/AdminDashboard.css";

// Shared admin shell: sidebar + top bar. `active` = "dashboard" | "results" | "students" | "create" | "schedule" | "requests" | "profile"
function AdminLayout({ active, pending = 0, children }) {
  const navigate = useNavigate();
  const [menuOpen, setMenuOpen] = useState(false);
  const email = localStorage.getItem("email") || "admin";

  const logout = () => {
    localStorage.clear();
    navigate("/login");
  };

  const cls = (key) => `ad-link ${active === key ? "active" : ""}`;

  return (
    <div className="ad-layout">
      <aside className={`ad-sidebar ${menuOpen ? "open" : ""}`}>
        <div className="ad-logo">
          <span>🎓</span> Learn<b>IQ</b>
        </div>

        <nav className="ad-menu">
          <Link to="/admin" className={cls("dashboard")}><span>🏠</span> Dashboard</Link>
          <Link to="/results" className={cls("results")}><span>📊</span> View Results</Link>
          <Link to="/admin/students" className={cls("students")}><span>👥</span> View Students</Link>
          <Link to="/create-test" className={cls("create")}><span>➕</span> Create Test</Link>
          <Link to="/schedule-test" className={cls("schedule")}><span>🗓</span> Schedule Test</Link>
          <Link to="/test-requests" className={cls("requests")}>
            <span>📩</span> Test Requests
            {pending > 0 && <em className="ad-pill">{pending}</em>}
          </Link>
          <Link to="/admin/profile" className={cls("profile")}><span>👤</span> My Profile</Link>
          <button className="ad-link ad-logout" onClick={logout}><span>🚪</span> Logout</button>
        </nav>
      </aside>

      <div className="ad-main">
        <header className="ad-topbar">
          <button className="ad-burger" onClick={() => setMenuOpen(!menuOpen)}>☰</button>
          <div className="ad-top-right">
            <Link to="/test-requests" className="ad-bell" title="Test requests">
              🔔{pending > 0 && <i>{pending}</i>}
            </Link>
            <Link
              to="/admin/profile"
              className="ad-user"
              title="My profile"
              style={{ textDecoration: "none", color: "inherit" }}
            >
              <span className="ad-user-avatar">{email.charAt(0).toUpperCase()}</span>
              <span className="ad-user-name">Admin</span>
            </Link>
          </div>
        </header>

        <div className="ad-content">{children}</div>
      </div>
    </div>
  );
}

export default AdminLayout;