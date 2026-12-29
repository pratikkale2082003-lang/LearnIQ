import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import api from "../services/api";
import { formatSchedule, getScheduleStatus } from "../services/schedule";
import "../CSS/AdminDashboard.css";

const pad = (n) => String(n).padStart(2, "0");
const dayKey = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const monthKey = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}`;
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

// Backend LocalDateTime can arrive as "2026-10-06T14:20:11" or [2026,10,6,14,20,11]
const toDate = (v) => {
  if (!v) return null;
  if (Array.isArray(v)) {
    const [y, mo, d, h = 0, mi = 0, s = 0] = v;
    return new Date(y, mo - 1, d, h, mi, s);
  }
  const d = new Date(v);
  return Number.isNaN(d.getTime()) ? null : d;
};
const fmtDate = (v) => {
  const d = toDate(v);
  return d ? dayKey(d) : "-";
};
const isPass = (r) => String(r.status).toUpperCase() === "PASS";
const fullName = (s) => `${s.firstname ?? ""} ${s.lastname ?? ""}`.trim() || "-";

// Last 7 days (daily) or last 6 months (monthly), newest first
const buildBuckets = (mode) => {
  const now = new Date();
  const out = [];
  if (mode === "daily") {
    for (let i = 0; i < 7; i++) {
      const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() - i);
      out.push({ key: dayKey(d), label: i === 0 ? `Today (${dayKey(d)})` : dayKey(d) });
    }
  } else {
    for (let i = 0; i < 6; i++) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      out.push({
        key: monthKey(d),
        label: `${MONTHS[d.getMonth()]} ${d.getFullYear()}${i === 0 ? " (this month)" : ""}`,
      });
    }
  }
  return out;
};

function AdminDashboard() {
  const navigate = useNavigate();
  const email = localStorage.getItem("email") || "admin";
  const adminId = localStorage.getItem("studentId"); // admin's id is stored under the same key

  const [tests, setTests] = useState([]);
  const [students, setStudents] = useState([]);
  const [results, setResults] = useState([]);
  const [requests, setRequests] = useState([]); // ALL requests (pending + approved)
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [menuOpen, setMenuOpen] = useState(false);
  const [busyId, setBusyId] = useState(null);
  const [viewReq, setViewReq] = useState(null);
  const [adminProfile, setAdminProfile] = useState(null);

  const [mode, setMode] = useState("daily"); // daily | monthly
  const [period, setPeriod] = useState("month"); // today | month | all
  const [perfTest, setPerfTest] = useState("ALL");

  // Admin's real full name (firstname + lastname), fallback = "Admin"
  const adminName =
    `${adminProfile?.firstname ?? ""} ${adminProfile?.lastname ?? ""}`.trim() || "Admin";

  // Load the admin's own profile
  useEffect(() => {
    if (!adminId) return;
    api
      .get(`/api/auth/profile/${adminId}`)
      .then((res) => setAdminProfile(res.data))
      .catch((err) => console.log("Admin profile load error:", err));
  }, [adminId]);

  useEffect(() => {
    const safe = (p) => p.then((r) => r.data).catch(() => []);
    Promise.all([
      safe(api.get("/api/tests")),
      safe(api.get("/api/admin/students")),
      safe(api.get("/api/results")),
      safe(api.get("/api/tests/admin/requests/all")),
    ])
      .then(([t, s, r, q]) => {
        setTests(t);
        setStudents(s);
        setResults(r);
        setRequests(q);
      })
      .finally(() => setLoading(false));
  }, []);

  const logout = () => {
    localStorage.clear();
    navigate("/login");
  };

  const titles = useMemo(() => {
    const map = {};
    tests.forEach((t) => (map[t.testid] = t.title));
    return map;
  }, [tests]);

  const q = search.trim().toLowerCase();

  // ---------- requests ----------
  const pendingCount = requests.filter((r) => !r.approved).length;

  const recentRequests = useMemo(
    () =>
      [...requests]
        .sort((a, b) => b.requestId - a.requestId)
        .filter(
          (r) =>
            !q ||
            (r.studentName || "").toLowerCase().includes(q) ||
            (r.studentEmail || "").toLowerCase().includes(q) ||
            (r.title || "").toLowerCase().includes(q)
        )
        .slice(0, 5),
    [requests, q]
  );

  const decide = async (r, action) => {
    if (action === "reject" && !window.confirm(`Reject request from ${r.studentEmail}?`)) return;
    setBusyId(r.requestId);
    try {
      await api.post(`/api/tests/admin/${action}`, { requestId: r.requestId });
      setRequests((prev) =>
        action === "approve"
          ? prev.map((x) => (x.requestId === r.requestId ? { ...x, approved: true } : x))
          : prev.filter((x) => x.requestId !== r.requestId)
      );
    } catch (err) {
      console.error(err);
      alert(`${action === "approve" ? "Approve" : "Reject"} failed ❌`);
    } finally {
      setBusyId(null);
    }
  };

  // ---------- upcoming / live scheduled tests ----------
  const approvedByTest = useMemo(() => {
    const map = {};
    requests.filter((r) => r.approved).forEach((r) => (map[r.testid] = (map[r.testid] || 0) + 1));
    return map;
  }, [requests]);

  const upcoming = useMemo(
    () =>
      tests
        .map((t) => ({ t, s: getScheduleStatus(t) }))
        .filter((x) => x.s.status === "upcoming" || x.s.status === "open")
        .sort((a, b) => (a.s.startsAt || 0) - (b.s.startsAt || 0)),
    [tests]
  );

  // ---------- recent results ----------
  const recentResults = useMemo(
    () =>
      [...results]
        .sort((a, b) => new Date(b.submittedAt || 0) - new Date(a.submittedAt || 0))
        .filter(
          (r) =>
            !q ||
            (r.studentEmail || "").toLowerCase().includes(q) ||
            (titles[r.testId] || "").toLowerCase().includes(q)
        )
        .slice(0, 5),
    [results, titles, q]
  );

  // ---------- daily / monthly report ----------
  const report = useMemo(() => {
    const keyOf = mode === "daily" ? dayKey : monthKey;
    const rows = buildBuckets(mode).map((b) => ({ ...b, students: 0, tests: 0, passed: 0, failed: 0 }));
    const idx = Object.fromEntries(rows.map((r) => [r.key, r]));
    const rowOf = (v) => {
      const d = toDate(v);
      return d ? idx[keyOf(d)] : null;
    };
    students.forEach((s) => { const r = rowOf(s.createdAt); if (r) r.students++; });
    tests.forEach((t) => { const r = rowOf(t.createdAt); if (r) r.tests++; });
    results.forEach((x) => {
      const r = rowOf(x.submittedAt);
      if (r) (isPass(x) ? r.passed++ : r.failed++);
    });
    return rows;
  }, [mode, students, tests, results]);

  const cur = report[0];
  const total = report.reduce(
    (a, r) => ({
      students: a.students + r.students,
      tests: a.tests + r.tests,
      passed: a.passed + r.passed,
      failed: a.failed + r.failed,
    }),
    { students: 0, tests: 0, passed: 0, failed: 0 }
  );

  // ---------- test performance chart ----------
  const perf = useMemo(() => {
    const now = new Date();
    const inPeriod = (d) => {
      if (period === "all") return true;
      if (!d) return false;
      return period === "today" ? dayKey(d) === dayKey(now) : monthKey(d) === monthKey(now);
    };
    const map = {};
    results.forEach((r) => {
      if (perfTest !== "ALL" && String(r.testId) !== perfTest) return;
      if (!inPeriod(toDate(r.submittedAt))) return;
      const m = (map[r.testId] ||= { id: r.testId, title: titles[r.testId] || `Test ${r.testId}`, appeared: 0, passed: 0 });
      m.appeared++;
      if (isPass(r)) m.passed++;
    });
    return Object.values(map);
  }, [results, titles, period, perfTest]);

  const niceMax = Math.max(4, Math.ceil(Math.max(0, ...perf.map((p) => p.appeared)) / 4) * 4);
  const ticks = [4, 3, 2, 1, 0].map((i) => (niceMax * i) / 4);

  const stats = [
    { label: "Total Tests", value: tests.length, icon: "📄", tone: "blue" },
    { label: "Total Students", value: students.length, icon: "👥", tone: "green" },
    { label: "Pending Requests", value: pendingCount, icon: "⏳", tone: "purple" },
    { label: "Completed Tests", value: results.length, icon: "✅", tone: "orange" },
    { label: "Scheduled Tests", value: upcoming.length, icon: "🗓", tone: "teal" },
  ];

  const who = (r) => (r.studentName && r.studentName !== "-" ? r.studentName : r.studentEmail || `ID ${r.studentId}`);

  return (
    <div className="ad-layout">
      {/* ================= SIDEBAR ================= */}
      <aside className={`ad-sidebar ${menuOpen ? "open" : ""}`}>
        <div className="ad-logo">
          <span>🎓</span> Learn<b>IQ</b>
        </div>

        <nav className="ad-menu">
          <Link to="/admin" className="ad-link active"><span>🏠</span> Dashboard</Link>
          <Link to="/results" className="ad-link"><span>📊</span> View Results</Link>
          <Link to="/admin/students" className="ad-link"><span>👥</span> View Students</Link>
          <Link to="/create-test" className="ad-link"><span>➕</span> Create Test</Link>
          <Link to="/schedule-test" className="ad-link"><span>🗓</span> Schedule Test</Link>
          <Link to="/test-requests" className="ad-link">
            <span>📩</span> Test Requests
            {pendingCount > 0 && <em className="ad-pill">{pendingCount}</em>}
          </Link>
          <Link to="/admin/profile" className="ad-link"><span>👤</span> My Profile</Link>
          <button className="ad-link ad-logout" onClick={logout}><span>🚪</span> Logout</button>
        </nav>
      </aside>

      {/* ================= MAIN ================= */}
      <div className="ad-main">
        <header className="ad-topbar">
          <button className="ad-burger" onClick={() => setMenuOpen(!menuOpen)}>☰</button>

          <div className="ad-search">
            <span>🔍</span>
            <input
              placeholder="Search students, tests, results..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>

          <div className="ad-top-right">
            <Link to="/test-requests" className="ad-bell" title="Test requests">
              🔔{pendingCount > 0 && <i>{pendingCount}</i>}
            </Link>
            <Link to="/admin/profile" className="ad-user" title="My profile" style={{ textDecoration: "none", color: "inherit" }}>
              <span className="ad-user-avatar">{email.charAt(0).toUpperCase()}</span>
              <span className="ad-user-name">Admin</span>
            </Link>
          </div>
        </header>

        <div className="ad-content">
          <section className="ad-banner">
            <div>
              <h2>Welcome, {adminName}!</h2>
              <p>Manage tests, students and results all in one place.</p>
            </div>
          </section>

          {/* ===== Stat cards ===== */}
          <section className="ad-stats">
            {stats.map((s) => (
              <div key={s.label} className={`ad-stat ${s.tone}`}>
                <div className="ad-stat-icon">{s.icon}</div>
                <div>
                  <small>{s.label}</small>
                  <strong>{loading ? "…" : s.value}</strong>
                </div>
              </div>
            ))}
          </section>

          <section className="ad-grid">
            {/* ===== Daily / Monthly report ===== */}
            <div className="ad-panel ad-full">
              <div className="ad-panel-head">
                <h5>📅 {mode === "daily" ? "Daily" : "Monthly"} Report</h5>
                <div className="ad-tabs">
                  <button className={mode === "daily" ? "on" : ""} onClick={() => setMode("daily")}>Daily</button>
                  <button className={mode === "monthly" ? "on" : ""} onClick={() => setMode("monthly")}>Monthly</button>
                </div>
              </div>

              <div className="ad-mini-row">
                <div className="ad-mini blue"><small>Students registered {mode === "daily" ? "today" : "this month"}</small><strong>{cur.students}</strong></div>
                <div className="ad-mini purple"><small>Tests created {mode === "daily" ? "today" : "this month"}</small><strong>{cur.tests}</strong></div>
                <div className="ad-mini green"><small>Results passed</small><strong>{cur.passed}</strong></div>
                <div className="ad-mini red"><small>Results failed</small><strong>{cur.failed}</strong></div>
              </div>

              <div className="ad-table-wrap">
                <table className="ad-table">
                  <thead>
                    <tr>
                      <th>{mode === "daily" ? "Date" : "Month"}</th>
                      <th>Students Registered</th>
                      <th>Tests Created</th>
                      <th>Passed</th>
                      <th>Failed</th>
                      <th>Total Results</th>
                    </tr>
                  </thead>
                  <tbody>
                    {report.map((r) => (
                      <tr key={r.key}>
                        <td>{r.label}</td>
                        <td>{r.students}</td>
                        <td>{r.tests}</td>
                        <td><span className="ad-score pass">{r.passed}</span></td>
                        <td><span className="ad-score fail">{r.failed}</span></td>
                        <td>{r.passed + r.failed}</td>
                      </tr>
                    ))}
                    <tr className="ad-total">
                      <td>Total ({mode === "daily" ? "last 7 days" : "last 6 months"})</td>
                      <td>{total.students}</td>
                      <td>{total.tests}</td>
                      <td>{total.passed}</td>
                      <td>{total.failed}</td>
                      <td>{total.passed + total.failed}</td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>

            {/* ===== Recent Test Requests ===== */}
            <div className="ad-panel">
              <div className="ad-panel-head">
                <h5>📩 Recent Test Requests</h5>
                <Link to="/test-requests">View All →</Link>
              </div>
              {loading ? (
                <p className="ad-empty">Loading...</p>
              ) : recentRequests.length === 0 ? (
                <p className="ad-empty">No requests found</p>
              ) : (
                <div className="ad-table-wrap">
                  <table className="ad-table">
                    <thead>
                      <tr>
                        <th>ID</th><th>Student</th><th>Test</th><th>Date</th><th>Status</th><th>Action</th>
                      </tr>
                    </thead>
                    <tbody>
                      {recentRequests.map((r) => (
                        <tr key={r.requestId}>
                          <td>#{r.requestId}</td>
                          <td>{who(r)}</td>
                          <td>{r.title}</td>
                          <td>{fmtDate(r.requestedAt)}</td>
                          <td>
                            <span className={`ad-badge ${r.approved ? "approved" : "pending"}`}>
                              {r.approved ? "Approved" : "Pending"}
                            </span>
                          </td>
                          <td>
                            {r.approved ? (
                              <button className="ad-btn" onClick={() => setViewReq(r)}>View</button>
                            ) : (
                              <div className="ad-actions">
                                <button className="ad-btn green" disabled={busyId === r.requestId} onClick={() => decide(r, "approve")}>Approve</button>
                                <button className="ad-btn red" disabled={busyId === r.requestId} onClick={() => decide(r, "reject")}>Reject</button>
                              </div>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            {/* ===== Upcoming Scheduled Tests ===== */}
            <div className="ad-panel">
              <div className="ad-panel-head">
                <h5>🗓 Upcoming Scheduled Tests</h5>
                <Link to="/schedule-test">View All →</Link>
              </div>
              {loading ? (
                <p className="ad-empty">Loading...</p>
              ) : upcoming.length === 0 ? (
                <p className="ad-empty">No scheduled tests</p>
              ) : (
                <div className="ad-table-wrap">
                  <table className="ad-table">
                    <thead>
                      <tr>
                        <th>ID</th><th>Test</th><th>Date &amp; Time</th><th>Duration</th><th>Students</th><th>Status</th><th>Action</th>
                      </tr>
                    </thead>
                    <tbody>
                      {upcoming.slice(0, 5).map(({ t, s }) => (
                        <tr key={t.testid}>
                          <td>#{t.testid}</td>
                          <td>{t.title}</td>
                          <td>{formatSchedule(t)}</td>
                          <td>{t.duration} mins</td>
                          <td>{approvedByTest[t.testid] || 0}</td>
                          <td>
                            <span className={`ad-badge ${s.status === "open" ? "live" : "scheduled"}`}>
                              {s.status === "open" ? "Live" : "Scheduled"}
                            </span>
                          </td>
                          <td>
                            <button className="ad-btn" onClick={() => navigate("/schedule-test")}>Edit</button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            {/* ===== Test Performance Overview ===== */}
            <div className="ad-panel">
              <div className="ad-panel-head">
                <h5>📊 Test Performance Overview</h5>
                <div className="ad-filters">
                  <select className="ad-select" value={period} onChange={(e) => setPeriod(e.target.value)}>
                    <option value="today">Today</option>
                    <option value="month">This Month</option>
                    <option value="all">All Time</option>
                  </select>
                  <select className="ad-select" value={perfTest} onChange={(e) => setPerfTest(e.target.value)}>
                    <option value="ALL">All Tests</option>
                    {tests.map((t) => (
                      <option key={t.testid} value={String(t.testid)}>{t.title}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="ad-legend">
                <span><i className="app" /> Appeared</span>
                <span><i className="pas" /> Passed</span>
              </div>

              {perf.length === 0 ? (
                <p className="ad-empty">No results for this filter</p>
              ) : (
                <div className="ad-chart">
                  <div className="ad-chart-y">{ticks.map((t) => <span key={t}>{t}</span>)}</div>
                  <div className="ad-chart-plot">
                    {perf.map((p) => (
                      <div className="ad-chart-group" key={p.id}>
                        <div className="ad-bars">
                          <i className="app" style={{ height: `${(p.appeared / niceMax) * 100}%` }} title={`Appeared: ${p.appeared}`} />
                          <i className="pas" style={{ height: `${(p.passed / niceMax) * 100}%` }} title={`Passed: ${p.passed}`} />
                        </div>
                        <span className="ad-chart-label" title={p.title}>{p.title}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* ===== Recent Results ===== */}
            <div className="ad-panel">
              <div className="ad-panel-head">
                <h5>📈 Recent Results</h5>
                <Link to="/results">View All →</Link>
              </div>
              {loading ? (
                <p className="ad-empty">Loading...</p>
              ) : recentResults.length === 0 ? (
                <p className="ad-empty">No results found</p>
              ) : (
                <div className="ad-table-wrap">
                  <table className="ad-table">
                    <thead>
                      <tr><th>ID</th><th>Student</th><th>Test</th><th>Score</th><th>Date</th><th>Action</th></tr>
                    </thead>
                    <tbody>
                      {recentResults.map((r) => (
                        <tr key={r.id}>
                          <td>{r.id}</td>
                          <td>{r.studentEmail || `ID ${r.studentId}`}</td>
                          <td>{titles[r.testId] || `Test ${r.testId}`}</td>
                          <td>
                            <span className={`ad-score ${isPass(r) ? "pass" : "fail"}`}>{r.score} / {r.totalMarks}</span>
                          </td>
                          <td>{fmtDate(r.submittedAt)}</td>
                          <td><button className="ad-btn" onClick={() => navigate("/results")}>View Result</button></td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </section>
        </div>
      </div>

      {/* ===== Request details modal ===== */}
      {viewReq && (
        <div className="ad-overlay" onClick={() => setViewReq(null)}>
          <div className="ad-modal" onClick={(e) => e.stopPropagation()}>
            <button className="ad-modal-x" onClick={() => setViewReq(null)}>✕</button>
            <h5>Request #{viewReq.requestId}</h5>
            <table className="table table-sm mb-0">
              <tbody>
                <tr><th>Student</th><td>{who(viewReq)}</td></tr>
                <tr><th>Email</th><td>{viewReq.studentEmail || "-"}</td></tr>
                <tr><th>Test</th><td>{viewReq.title} (ID {viewReq.testid})</td></tr>
                <tr><th>Requested on</th><td>{fmtDate(viewReq.requestedAt)}</td></tr>
                <tr><th>Status</th><td>{viewReq.approved ? "Approved" : "Pending"}</td></tr>
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}

export default AdminDashboard;