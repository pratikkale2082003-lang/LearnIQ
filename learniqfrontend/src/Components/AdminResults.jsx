import { Fragment, useEffect, useState } from "react";
import api from "../services/api";
import AdminNavbar from "../components/AdminNavbar";
import ResultReview from "../components/ResultReview";
import { downloadResultPdf } from "../services/resultPdf";
import "../CSS/AdminResults.css";

const percent = (r) => (r.totalMarks > 0 ? Math.round((r.score / r.totalMarks) * 100) : 0);
const initial = (r) => (r.studentEmail || String(r.studentId) || "?").charAt(0).toUpperCase();

function AdminResults() {
  const [results, setResults] = useState([]);
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState("ALL"); // ALL | PASS | FAIL
  const [openId, setOpenId] = useState(null);
  const [titles, setTitles] = useState({}); // testid -> title
  const [deletingId, setDeletingId] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([api.get("/api/results"), api.get("/api/tests")])
      .then(([resRes, testsRes]) => {
        const map = {};
        testsRes.data.forEach((t) => (map[t.testid] = t.title));
        setTitles(map);
        setResults(resRes.data);
      })
      .catch((err) => console.error(err))
      .finally(() => setLoading(false));
  }, []);

  const titleOf = (r) => titles[r.testId] || `Test ${r.testId}`;

  // Removes the result from the admin list only.
  // The student can still see it in "My Results".
  const deleteResult = async (r) => {
    const ok = window.confirm(
      `Delete this result?\n\nStudent: ${r.studentEmail || r.studentId}\nTest: ${titleOf(r)}\n\n` +
        "It will be removed from the admin list only. The student will still see it in My Results."
    );
    if (!ok) return;

    setDeletingId(r.id);
    try {
      await api.delete(`/api/results/${r.id}/admin`);
      setResults((prev) => prev.filter((x) => x.id !== r.id));
      if (openId === r.id) setOpenId(null);
    } catch (err) {
      console.error(err);
      alert("Delete failed ❌");
    } finally {
      setDeletingId(null);
    }
  };

  const q = search.toLowerCase();
  const searched = results.filter(
    (r) =>
      (r.studentEmail || "").toLowerCase().includes(q) ||
      titleOf(r).toLowerCase().includes(q) ||
      String(r.testId) === search.trim()
  );
  const passed = searched.filter((r) => r.status === "PASS").length;
  const failed = searched.length - passed;
  const filtered = filter === "ALL" ? searched : searched.filter((r) => r.status === filter);
  const avg = searched.length
    ? Math.round(searched.reduce((s, r) => s + percent(r), 0) / searched.length)
    : 0;

  return (
    <>
      <AdminNavbar />
      <div className="admin-results-page">
        <div className="container-fluid ar-wrap pt-4 pb-5">
          <div className="card shadow p-3 ar-card">
            <div className="d-flex justify-content-between align-items-center mb-3">
              <div>
                <h4 className="mb-2">📈 All Student Results</h4>
                <div className="ar-chips">
                  <button className={`ar-chip ${filter === "ALL" ? "active" : ""}`} onClick={() => setFilter("ALL")}>
                    All {searched.length}
                  </button>
                  <button className={`ar-chip ar-pass ${filter === "PASS" ? "active" : ""}`} onClick={() => setFilter("PASS")}>
                    Passed {passed}
                  </button>
                  <button className={`ar-chip ar-fail ${filter === "FAIL" ? "active" : ""}`} onClick={() => setFilter("FAIL")}>
                    Failed {failed}
                  </button>
                  <span className="ar-chip ar-avg">Avg {avg}%</span>
                </div>
              </div>
              <input
                className="form-control w-auto"
                placeholder="🔍 Search email / test name / ID"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>

            {loading ? (
              <div className="ar-spinner" role="status" aria-label="Loading results" />
            ) : filtered.length === 0 ? (
              <p className="text-muted text-center py-4">🔎 No results found</p>
            ) : (
              <div className="table-responsive">
                <table className="table table-bordered table-hover align-middle">
                  <thead className="table-light">
                    <tr>
                      <th>#</th>
                      <th>Student</th>
                      <th>Test</th>
                      <th>Score</th>
                      <th>Status</th>
                      <th>Date</th>
                      <th>Action</th>
                      <th>Delete</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filtered.map((r, i) => {
                      const isPass = r.status === "PASS";
                      const cls = `${isPass ? "ar-row-pass" : "ar-row-fail"} ${openId === r.id ? "ar-open" : ""}`;
                      return (
                        <Fragment key={r.id}>
                          <tr className={cls} style={{ animationDelay: `${Math.min(i, 12) * 40}ms` }}>
                            <td>{i + 1}</td>
                            <td>
                              <div className="ar-student">
                                <span className="ar-avatar">{initial(r)}</span>
                                <span>{r.studentEmail || `ID ${r.studentId}`}</span>
                              </div>
                            </td>
                            <td>
                              {titleOf(r)} <small className="text-muted">(ID {r.testId})</small>
                            </td>
                            <td>
                              {r.score} / {r.totalMarks} <small className="text-muted">({percent(r)}%)</small>
                              <div className={`ar-bar ${isPass ? "" : "ar-bar-fail"}`}>
                                <i style={{ width: `${percent(r)}%` }} />
                              </div>
                            </td>
                            <td>
                              <span className={`badge ${isPass ? "bg-success" : "bg-danger"}`}>{r.status}</span>
                            </td>
                            <td>{r.submittedAt ? new Date(r.submittedAt).toLocaleString() : "-"}</td>
                            <td>
                              <div className="d-flex gap-2">
                                <button
                                  className="btn btn-sm btn-primary"
                                  onClick={() => setOpenId(openId === r.id ? null : r.id)}
                                >
                                  {openId === r.id ? "Hide" : "Details"}
                                </button>
                                <button
                                  className="btn btn-sm btn-danger"
                                  onClick={() => downloadResultPdf({ ...r, testTitle: titleOf(r) })}
                                >
                                  PDF
                                </button>
                              </div>
                            </td>
                            <td>
                              <button
                                className="btn btn-sm btn-outline-danger"
                                disabled={deletingId === r.id}
                                onClick={() => deleteResult(r)}
                              >
                                {deletingId === r.id ? "Deleting..." : "🗑 Delete"}
                              </button>
                            </td>
                          </tr>
                          {openId === r.id && (
                            <tr>
                              <td colSpan="8" className="bg-light">
                                <ResultReview details={r.details} />
                              </td>
                            </tr>
                          )}
                        </Fragment>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      </div>
    </>
  );
}

export default AdminResults;