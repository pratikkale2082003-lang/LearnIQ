import { useEffect, useState } from "react";
import api from "../services/api";
import AdminLayout from "../components/AdminLayout";

function CreateTest() {
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [duration, setDuration] = useState("");
  const [totalmarks, setTotalmarks] = useState("");
  const [loading, setLoading] = useState(false);
  const [msg, setMsg] = useState({ type: "", text: "" });
  const [tests, setTests] = useState([]);
  const [pending, setPending] = useState(0);

  const loadTests = () =>
    api
      .get("/api/tests")
      .then((res) => setTests(res.data))
      .catch((err) => console.error(err));

  useEffect(() => {
    loadTests();
    api
      .get("/api/tests/admin/requests")
      .then((res) => setPending(res.data.length))
      .catch(() => {});
  }, []);

  const createTest = async () => {
    setMsg({ type: "", text: "" });

    if (!title.trim() || !description.trim() || !duration || !totalmarks) {
      setMsg({ type: "err", text: "Please fill all fields" });
      return;
    }
    if (Number(duration) <= 0 || Number(totalmarks) <= 0) {
      setMsg({ type: "err", text: "Duration and total marks must be greater than 0" });
      return;
    }

    setLoading(true);
    try {
      await api.post("/api/tests", {
        title: title.trim(),
        description: description.trim(),
        duration: Number(duration),
        totalMarks: Number(totalmarks), // backend field is "totalMarks"
      });
      setMsg({ type: "ok", text: "Test created successfully ✅" });
      setTitle("");
      setDescription("");
      setDuration("");
      setTotalmarks("");
      loadTests();
    } catch {
      setMsg({ type: "err", text: "Test creation failed. Please try again." });
    } finally {
      setLoading(false);
    }
  };

  const latest = [...tests].sort((a, b) => b.testid - a.testid).slice(0, 8);

  return (
    <AdminLayout active="create" pending={pending}>
      <div className="ad-panel">
        <div className="ad-panel-head">
          <h5>➕ Create Test</h5>
        </div>

        {msg.text && <div className={`ad-msg ${msg.type}`}>{msg.text}</div>}

        <div className="ad-form two">
          <div className="ad-field full">
            <label>Title</label>
            <input
              type="text"
              className="ad-input"
              placeholder="e.g. Java (Basic)"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
            />
          </div>

          <div className="ad-field full">
            <label>Description</label>
            <input
              type="text"
              className="ad-input"
              placeholder="Short description of the test"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
            />
          </div>

          <div className="ad-field">
            <label>Duration (minutes)</label>
            <input
              type="number"
              min="1"
              className="ad-input"
              placeholder="e.g. 60"
              value={duration}
              onChange={(e) => setDuration(e.target.value)}
            />
          </div>

          <div className="ad-field">
            <label>Total Marks</label>
            <input
              type="number"
              min="1"
              className="ad-input"
              placeholder="e.g. 20"
              value={totalmarks}
              onChange={(e) => setTotalmarks(e.target.value)}
            />
          </div>

          <div className="ad-field full">
            <button className="ad-btn ad-submit" onClick={createTest} disabled={loading}>
              {loading ? "Creating..." : "Create Test"}
            </button>
          </div>
        </div>
      </div>

      <div className="ad-panel" style={{ marginTop: 18 }}>
        <div className="ad-panel-head">
          <h5>📄 Recently Created Tests</h5>
        </div>

        {latest.length === 0 ? (
          <p className="ad-empty">No tests created yet</p>
        ) : (
          <div className="ad-table-wrap">
            <table className="ad-table">
              <thead>
                <tr>
                  <th>ID</th>
                  <th>Title</th>
                  <th>Description</th>
                  <th>Duration</th>
                  <th>Total Marks</th>
                </tr>
              </thead>
              <tbody>
                {latest.map((t) => (
                  <tr key={t.testid}>
                    <td>#{t.testid}</td>
                    <td>{t.title}</td>
                    <td title={t.description}>{t.description || "-"}</td>
                    <td>{t.duration} mins</td>
                    <td>{t.totalMarks ?? t.totalmarks}</td>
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

export default CreateTest;