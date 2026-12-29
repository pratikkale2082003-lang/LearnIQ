import { useEffect, useState } from "react";
import api from "../services/api";
import AdminNavbar from "../components/AdminNavbar";

const fullName = (s) =>
  `${s.firstname ?? ""} ${s.lastname ?? ""}`.trim() || "-";

function AdminStudents() {
  const [students, setStudents] = useState([]);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [selected, setSelected] = useState(null); // student whose details are open

  useEffect(() => {
    api
      .get("/api/admin/students")
      .then((res) => setStudents(res.data))
      .catch((err) => {
        console.error(err);
        setError("Students load karta aale nahit ❌");
      })
      .finally(() => setLoading(false));
  }, []);

  const q = search.toLowerCase();
  const filtered = students.filter(
    (s) =>
      fullName(s).toLowerCase().includes(q) ||
      (s.email || "").toLowerCase().includes(q) ||
      String(s.rollNo || "").toLowerCase().includes(q) ||
      String(s.college || "").toLowerCase().includes(q)
  );

  const avatar = (s, size = 40) =>
    s.profileImage ? (
      <img
        src={s.profileImage}
        alt={fullName(s)}
        style={{ width: size, height: size, borderRadius: "50%", objectFit: "cover" }}
      />
    ) : (
      <span
        className="d-inline-flex align-items-center justify-content-center bg-primary text-white fw-bold"
        style={{ width: size, height: size, borderRadius: "50%" }}
      >
        {fullName(s).charAt(0).toUpperCase()}
      </span>
    );

  return (
    <>
      <AdminNavbar />
      <div
  className="container-fluid mt-4"
  style={{ width: "100%", maxWidth: "100%" }}
>
        <div
    className="card shadow p-4"
    style={{ width: "100%", maxWidth: "100%" }}
  >
          <div className="d-flex justify-content-between align-items-center flex-wrap gap-2 mb-3">
            <h4 className="mb-0">
              👨‍🎓 All Students{" "}
              <span className="badge bg-secondary">{filtered.length}</span>
            </h4>
            <input
              className="form-control w-auto"
              style={{ minWidth: 280 }}
              placeholder="🔍 Search name / email / roll no / college"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>

          {error && <div className="alert alert-danger">{error}</div>}

          {loading ? (
            <div className="text-center py-4">
              <div className="spinner-border text-primary" role="status" />
            </div>
          ) : filtered.length === 0 ? (
            <p className="text-muted text-center py-4">🔎 No students found</p>
          ) : (
            <div className="table-responsive">
              <table className="table table-bordered table-hover align-middle">
                <thead className="table-light">
                  <tr>
                    <th>#</th>
                    <th>Photo</th>
                    <th>ID</th>
                    <th>Name</th>
                    <th>Email</th>
                    <th>Roll No</th>
                    <th>Mobile</th>
                    <th>College</th>
                    <th>Branch</th>
                    <th>Details</th>
                  </tr>
                </thead>
                <tbody>
                  {filtered.map((s, i) => (
                    <tr key={s.userId}>
                      <td>{i + 1}</td>
                      <td>{avatar(s)}</td>
                      <td>{s.userId}</td>
                      <td>{fullName(s)}</td>
                      <td>{s.email || "-"}</td>
                      <td>{s.rollNo || "-"}</td>
                      <td>{s.mobile || "-"}</td>
                      <td>{s.college || "-"}</td>
                      <td>{s.branch || "-"}</td>
                      <td>
                        <button
                          className="btn btn-sm btn-primary"
                          onClick={() => setSelected(s)}
                        >
                          View
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      {/* ===== Details modal ===== */}
      {selected && (
        <div
          onClick={() => setSelected(null)}
          style={{
            position: "fixed",
            inset: 0,
            background: "rgba(0,0,0,.5)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            zIndex: 2000,
          }}
        >
          <div
            className="card p-4 shadow"
            style={{ width: 460, maxWidth: "92%" }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="d-flex align-items-center gap-3 mb-3">
              {avatar(selected, 70)}
              <div>
                <h5 className="mb-0">{fullName(selected)}</h5>
                <small className="text-muted">{selected.email}</small>
              </div>
              <button
                className="btn-close ms-auto"
                onClick={() => setSelected(null)}
              />
            </div>

            <table className="table table-sm mb-0">
              <tbody>
                <tr><th>Student ID</th><td>{selected.userId}</td></tr>
                <tr><th>Roll No</th><td>{selected.rollNo || "-"}</td></tr>
                <tr><th>Gender</th><td>{selected.gender || "-"}</td></tr>
                <tr><th>Mobile</th><td>{selected.mobile || "-"}</td></tr>
                <tr><th>DOB</th><td>{selected.dob || "-"}</td></tr>
                <tr><th>College</th><td>{selected.college || "-"}</td></tr>
                <tr><th>Branch</th><td>{selected.branch || "-"}</td></tr>
                <tr>
                  <th>Registered</th>
                  <td>
                    {selected.createdAt
                      ? new Date(selected.createdAt).toLocaleString()
                      : "-"}
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      )}
    </>
  );
}

export default AdminStudents;