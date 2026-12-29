import { useEffect, useState } from "react";
import api from "../services/api";
import AdminLayout from "../components/AdminLayout";
import { formatSchedule, getScheduleParts, getScheduleStatus } from "../services/schedule";

function ScheduleTest() {
  const [tests, setTests] = useState([]);
  const [testId, setTestId] = useState("");
  const [scheduleDate, setScheduleDate] = useState("");
  const [scheduleTime, setScheduleTime] = useState("");
  const [loading, setLoading] = useState(false);
  const [msg, setMsg] = useState({ type: "", text: "" });
  const [pending, setPending] = useState(0);

  // local today's date (YYYY-MM-DD) - past dates are not allowed
  const today = new Date().toLocaleDateString("en-CA");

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

  // Selecting a test pre-fills its current schedule (so it can be edited)
  const pickTest = (id) => {
    setTestId(id);
    setMsg({ type: "", text: "" });
    const t = tests.find((x) => String(x.testid) === String(id));
    const { date, time } = t ? getScheduleParts(t) : {};
    setScheduleDate(date && date >= today ? date : "");
    setScheduleTime(time ? time.slice(0, 5) : "");
  };

  const scheduleTest = async () => {
    setMsg({ type: "", text: "" });

    if (!testId || !scheduleDate || !scheduleTime) {
      setMsg({ type: "err", text: "Please fill all fields" });
      return;
    }
    if (scheduleDate < today) {
      setMsg({ type: "err", text: "Please select today or a future date" });
      return;
    }
    if (scheduleDate === today) {
      const now = new Date().toTimeString().slice(0, 5);
      if (scheduleTime < now) {
        setMsg({ type: "err", text: "Please select a future time" });
        return;
      }
    }

    setLoading(true);
    try {
      await api.post("/api/tests/schedule", {
        testId: Number(testId),
        scheduleDate,
        scheduleTime,
      });
      setMsg({ type: "ok", text: "Test scheduled successfully ✅" });
      setTestId("");
      setScheduleDate("");
      setScheduleTime("");
      loadTests();
    } catch {
      setMsg({ type: "err", text: "Schedule failed. Please try again." });
    } finally {
      setLoading(false);
    }
  };

  const selected = tests.find((t) => String(t.testid) === String(testId));
  const isExpired = selected && getScheduleStatus(selected).status === "expired";

  const scheduled = tests
    .map((t) => ({ t, s: getScheduleStatus(t) }))
    .filter((x) => x.s.status !== "unscheduled")
    .sort((a, b) => (b.s.startsAt || 0) - (a.s.startsAt || 0));

  const badge = { upcoming: "scheduled", open: "live", expired: "expired" };
  const badgeText = { upcoming: "Scheduled", open: "Live", expired: "Expired" };

  return (
    <AdminLayout active="schedule" pending={pending}>
      <div className="ad-panel">
        <div className="ad-panel-head">
          <h5>🗓 Schedule Test</h5>
        </div>

        {msg.text && <div className={`ad-msg ${msg.type}`}>{msg.text}</div>}

        {isExpired && (
          <div className="ad-msg warn">
            ⚠ This test has expired. If you schedule it again, all old approvals are removed:
            students must send a new request and you must approve it again.
          </div>
        )}

        <div className="ad-form">
          <div className="ad-field">
            <label>Test</label>
            <select className="ad-input" value={testId} onChange={(e) => pickTest(e.target.value)}>
              <option value="">-- Select Test --</option>
              {tests.map((t) => (
                <option key={t.testid} value={t.testid}>
                  {t.title}
                </option>
              ))}
            </select>
          </div>

          <div className="ad-field">
            <label>Date</label>
            <input
              type="date"
              className="ad-input"
              min={today}
              value={scheduleDate}
              onChange={(e) => setScheduleDate(e.target.value)}
            />
          </div>

          <div className="ad-field">
            <label>Time</label>
            <input
              type="time"
              className="ad-input"
              value={scheduleTime}
              onChange={(e) => setScheduleTime(e.target.value)}
            />
          </div>

          <button className="ad-btn ad-submit" onClick={scheduleTest} disabled={loading}>
            {loading ? "Scheduling..." : "Schedule Test"}
          </button>
        </div>
      </div>

      <div className="ad-panel" style={{ marginTop: 18 }}>
        <div className="ad-panel-head">
          <h5>📋 Scheduled Tests</h5>
        </div>

        {scheduled.length === 0 ? (
          <p className="ad-empty">No tests scheduled yet</p>
        ) : (
          <div className="ad-table-wrap">
            <table className="ad-table">
              <thead>
                <tr>
                  <th>ID</th>
                  <th>Test</th>
                  <th>Date &amp; Time</th>
                  <th>Duration</th>
                  <th>Status</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                {scheduled.map(({ t, s }) => (
                  <tr key={t.testid}>
                    <td>#{t.testid}</td>
                    <td>{t.title}</td>
                    <td>{formatSchedule(t)}</td>
                    <td>{t.duration} mins</td>
                    <td>
                      <span className={`ad-badge ${badge[s.status]}`}>{badgeText[s.status]}</span>
                    </td>
                    <td>
                      <button
                        className="ad-btn"
                        onClick={() => {
                          pickTest(String(t.testid));
                          window.scrollTo({ top: 0, behavior: "smooth" });
                        }}
                      >
                        Edit
                      </button>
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

export default ScheduleTest;