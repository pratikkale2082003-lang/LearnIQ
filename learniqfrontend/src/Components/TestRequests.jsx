import { useEffect, useMemo, useState } from "react";
import api from "../services/api";
import AdminLayout from "../components/AdminLayout";

const fmtDate = (v) => {
  if (!v) return "-";
  const d = Array.isArray(v) ? new Date(v[0], v[1] - 1, v[2]) : new Date(v);
  if (Number.isNaN(d.getTime())) return "-";
  const p = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
};

function TestRequests() {
  const [requests, setRequests] = useState([]); // pending + approved
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState(null);
  const [tab, setTab] = useState("PENDING"); // PENDING | APPROVED | ALL
  const [search, setSearch] = useState("");

  const fetchRequests = async () => {
    try {
      const res = await api.get("/api/tests/admin/requests/all");
      setRequests(res.data);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchRequests();
  }, []);

  const decide = async (r, action) => {
    if (action === "reject" && !window.confirm(`Reject request from ${r.studentEmail}?`)) return;
    if (
      action === "delete" &&
      !window.confirm(
        `Delete this approved test?\n\nStudent: ${r.studentEmail}\nTest: ${r.title}\n\n` +
          "The student will lose access and must send a new request."
      )
    )
      return;

    setBusyId(r.requestId);
    try {
      if (action === "delete") {
        await api.delete(`/api/tests/admin/requests/${r.requestId}`);
      } else {
        await api.post(`/api/tests/admin/${action}`, { requestId: r.requestId });
      }
      await fetchRequests();
    } catch (err) {
      console.error(err);
      const name = { approve: "Approval", reject: "Reject", delete: "Delete" }[action];
      alert(`${name} failed ❌`);
    } finally {
      setBusyId(null);
    }
  };

  const pending = requests.filter((r) => !r.approved).length;
  const approved = requests.length - pending;

  const rows = useMemo(() => {
    const q = search.trim().toLowerCase();
    return [...requests]
      .sort((a, b) => b.requestId - a.requestId)
      .filter((r) => (tab === "ALL" ? true : tab === "PENDING" ? !r.approved : r.approved))
      .filter(
        (r) =>
          !q ||
          (r.studentName || "").toLowerCase().includes(q) ||
          (r.studentEmail || "").toLowerCase().includes(q) ||
          (r.title || "").toLowerCase().includes(q) ||
          String(r.testid) === search.trim()
      );
  }, [requests, tab, search]);

  return (
    <AdminLayout active="requests" pending={pending}>
      <div className="ad-panel">
        <div className="ad-panel-head">
          <h5>📩 Student Test Requests</h5>
          <input
            className="ad-select"
            style={{ minWidth: 260 }}
            placeholder="🔍 Search student / email / test"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>

        <div className="ad-tabs" style={{ width: "fit-content", marginBottom: 14 }}>
          <button className={tab === "PENDING" ? "on" : ""} onClick={() => setTab("PENDING")}>
            Pending {pending}
          </button>
          <button className={tab === "APPROVED" ? "on" : ""} onClick={() => setTab("APPROVED")}>
            Approved {approved}
          </button>
          <button className={tab === "ALL" ? "on" : ""} onClick={() => setTab("ALL")}>
            All {requests.length}
          </button>
        </div>

        {loading ? (
          <p className="ad-empty">Loading...</p>
        ) : rows.length === 0 ? (
          <p className="ad-empty">
            {tab === "PENDING" ? "No pending requests 🎉" : "No requests found"}
          </p>
        ) : (
          <div className="ad-table-wrap">
            <table className="ad-table">
              <thead>
                <tr>
                  <th>Request ID</th>
                  <th>Student</th>
                  <th>Email</th>
                  <th>Test</th>
                  <th>Date</th>
                  <th>Status</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.requestId}>
                    <td>#{r.requestId}</td>
                    <td>
                      {r.studentName && r.studentName !== "-" ? r.studentName : `ID ${r.studentId}`}
                    </td>
                    <td>{r.studentEmail || "-"}</td>
                    <td>
                      {r.title} <small className="text-muted">(ID {r.testid})</small>
                    </td>
                    <td>{fmtDate(r.requestedAt)}</td>
                    <td>
                      <span className={`ad-badge ${r.approved ? "approved" : "pending"}`}>
                        {r.approved ? "Approved" : "Pending"}
                      </span>
                    </td>
                    <td>
                      {r.approved ? (
                        <button
                          className="ad-btn red"
                          disabled={busyId === r.requestId}
                          onClick={() => decide(r, "delete")}
                        >
                          🗑 Delete
                        </button>
                      ) : (
                        <div className="ad-actions">
                          <button
                            className="ad-btn green"
                            disabled={busyId === r.requestId}
                            onClick={() => decide(r, "approve")}
                          >
                            Approve
                          </button>
                          <button
                            className="ad-btn red"
                            disabled={busyId === r.requestId}
                            onClick={() => decide(r, "reject")}
                          >
                            Reject
                          </button>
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
    </AdminLayout>
  );
}

export default TestRequests;