import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import api from "../services/api";
import AdminLayout from "../components/AdminLayout";
import StudentNavbar from "../components/StudentNavbar";
import "../CSS/Profile.css";

const MAX_IMAGE_BYTES = 2 * 1024 * 1024; // 2 MB

/* ---------- helpers ---------- */
// Backend LocalDate can arrive as "2004-05-12" or [2004,5,12]
const toDobInput = (v) => {
  if (!v) return "";
  if (Array.isArray(v)) {
    return `${v[0]}-${String(v[1]).padStart(2, "0")}-${String(v[2]).padStart(2, "0")}`;
  }
  const m = String(v).match(/^(\d{4})-(\d{2})-(\d{2})/);
  return m ? `${m[1]}-${m[2]}-${m[3]}` : "";
};
const showDob = (v) => {
  const s = toDobInput(v);
  if (!s) return "";
  const [y, m, d] = s.split("-");
  return `${d}-${m}-${y}`;
};
const initialsOf = (name) =>
  name.split(" ").filter(Boolean).slice(0, 2).map((w) => w[0].toUpperCase()).join("") || "U";

// Field list used for both the view mode and the edit mode
const FIELDS = [
  { name: "fullName", label: "Full Name", placeholder: "Enter your full name" },
  { name: "email", label: "Email", type: "email", placeholder: "Enter your email address" },
  { name: "gender", label: "Gender", options: ["Male", "Female", "Other"] },
  { name: "mobile", label: "Mobile No", placeholder: "10-digit mobile number" },
  { name: "dob", label: "Date of Birth", type: "date" },
  { name: "rollNo", label: "Roll No", placeholder: "Enter your roll number" },
  { name: "college", label: "College", placeholder: "Enter your college name" },
  { name: "branch", label: "Branch", placeholder: "Enter your branch name" },
];

// Student -> top navbar page, Admin -> admin sidebar layout
function Shell({ isAdmin, pending, children }) {
  if (isAdmin) {
    return (
      <AdminLayout active="profile" pending={pending}>
        {children}
      </AdminLayout>
    );
  }
  return (
    <div className="pf-student-page">
      <StudentNavbar />
      <div className="pf-student-wrap">{children}</div>
    </div>
  );
}

function Profile() {
  const fileRef = useRef(null);

  const userId = localStorage.getItem("studentId"); // login stores the id here for both roles
  const isAdmin = localStorage.getItem("role") === "admin";
  const homePath = isAdmin ? "/admin" : "/student";

  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [editing, setEditing] = useState(false);
  const [form, setForm] = useState({});
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState({ type: "", text: "" });
  const [pending, setPending] = useState(0);

  useEffect(() => {
    if (!userId) {
      setLoadError("User not found. Please login again.");
      setLoading(false);
      return;
    }
    api
      .get(`/api/auth/profile/${userId}`)
      .then((res) => setProfile(res.data))
      .catch((err) => {
        console.error(err);
        setLoadError("Could not load your profile. Please try again later.");
      })
      .finally(() => setLoading(false));
  }, [userId]);

  // pending request count for the admin sidebar badge
  useEffect(() => {
    if (!isAdmin) return;
    api
      .get("/api/tests/admin/requests")
      .then((res) => setPending(res.data.length))
      .catch(() => {});
  }, [isAdmin]);

  const fullNameOf = (p) =>
    p ? `${p.firstname ?? ""} ${p.lastname ?? ""}`.trim() : "";
  const displayName =
    fullNameOf(profile) || (localStorage.getItem("email") || "User").split("@")[0];

  /* ---------- edit mode ---------- */
  const startEdit = () => {
    setForm({
      fullName: fullNameOf(profile),
      email: profile.email || "",
      gender: profile.gender || "",
      mobile: profile.mobile || "",
      dob: toDobInput(profile.dob),
      rollNo: profile.rollNo || "",
      college: profile.college || "",
      branch: profile.branch || "",
      profileImage: profile.profileImage || null,
    });
    setErrors({});
    setMsg({ type: "", text: "" });
    setEditing(true);
  };

  const cancelEdit = () => {
    setEditing(false);
    setErrors({});
  };

  const handleChange = (name, value) => {
    setForm((f) => ({ ...f, [name]: value }));
    if (errors[name]) setErrors((e) => ({ ...e, [name]: "" }));
  };

  const handleFile = (file) => {
    if (!file) return;
    if (!["image/jpeg", "image/png"].includes(file.type)) {
      setErrors((e) => ({ ...e, image: "Only JPG and PNG images are allowed" }));
      return;
    }
    if (file.size > MAX_IMAGE_BYTES) {
      setErrors((e) => ({ ...e, image: "Image must be 2MB or smaller" }));
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      setForm((f) => ({ ...f, profileImage: reader.result }));
      setErrors((e) => ({ ...e, image: "" }));
    };
    reader.readAsDataURL(file);
  };

  const removeImage = () => {
    setForm((f) => ({ ...f, profileImage: null }));
    if (fileRef.current) fileRef.current.value = "";
  };

  const validate = () => {
    const e = {};
    if (!form.fullName.trim()) e.fullName = "Full name is required";
    if (!form.email.trim()) e.email = "Email is required";
    else if (!/^\S+@\S+\.\S+$/.test(form.email.trim())) e.email = "Enter a valid email address";
    if (form.mobile && !/^[0-9]{10}$/.test(form.mobile)) e.mobile = "Enter a valid 10-digit mobile number";
    if (form.dob && new Date(form.dob) > new Date()) e.dob = "Date of birth cannot be in the future";
    return e;
  };

  const save = async () => {
    setMsg({ type: "", text: "" });
    const e = validate();
    setErrors(e);
    if (Object.keys(e).length > 0) return;

    const parts = form.fullName.trim().split(/\s+/);
    const payload = {
      firstname: parts[0],
      lastname: parts.slice(1).join(" "),
      email: form.email.trim(),
      gender: form.gender || null,
      mobile: form.mobile.trim() || null,
      dob: form.dob || null,
      rollNo: form.rollNo.trim() || null,
      college: form.college.trim() || null,
      branch: form.branch.trim() || null,
      profileImage: form.profileImage || null,
    };

    setSaving(true);
    try {
      const res = await api.put(`/api/auth/profile/${userId}`, payload);
      setProfile(res.data);
      localStorage.setItem("email", res.data.email); // navbars read the email from here
      setEditing(false);
      setMsg({ type: "ok", text: "Profile updated successfully ✅" });
    } catch (err) {
      console.error(err);
      if (err.response?.status === 409) {
        setErrors({ email: "This email is already registered" });
        setMsg({ type: "err", text: "This email is already used by another account." });
      } else {
        setMsg({ type: "err", text: "Profile update failed. Please try again." });
      }
    } finally {
      setSaving(false);
    }
  };

  /* ---------- render ---------- */
  if (loading) {
    return (
      <Shell isAdmin={isAdmin} pending={pending}>
        <div className="pf-card pf-center">Loading profile...</div>
      </Shell>
    );
  }

  if (loadError || !profile) {
    return (
      <Shell isAdmin={isAdmin} pending={pending}>
        <div className="pf-card pf-center">
          <p>{loadError || "Profile not available."}</p>
          <Link to={homePath} className="pf-btn ghost">← Back to Dashboard</Link>
        </div>
      </Shell>
    );
  }

  const avatarSrc = editing ? form.profileImage : profile.profileImage;
  const viewValue = (name) => {
    if (name === "fullName") return fullNameOf(profile);
    if (name === "dob") return showDob(profile.dob);
    return profile[name];
  };

  return (
    <Shell isAdmin={isAdmin} pending={pending}>
      <div className="pf-top">
        <Link to={homePath} className="pf-back">← Back to Dashboard</Link>
      </div>

      {msg.text && <div className={`pf-alert ${msg.type}`}>{msg.text}</div>}

      <div className="pf-card">
        {/* ===== header ===== */}
        <div className="pf-head">
          <div className="pf-avatar-box">
            {avatarSrc ? (
              <img className="pf-avatar" src={avatarSrc} alt="Profile" />
            ) : (
              <div className="pf-avatar ph">{initialsOf(editing ? form.fullName || displayName : displayName)}</div>
            )}
          </div>

          <div className="pf-head-info">
            <h2>{editing ? form.fullName || "Your name" : displayName}</h2>
            <p>{editing ? form.email : profile.email}</p>
            <span className={`pf-role ${isAdmin ? "admin" : "student"}`}>
              {isAdmin ? "Admin" : "Student"}
            </span>

            {editing && (
              <div className="pf-photo-actions">
                <input
                  ref={fileRef}
                  type="file"
                  accept="image/png,image/jpeg"
                  hidden
                  onChange={(e) => handleFile(e.target.files?.[0])}
                />
                <button type="button" className="pf-btn ghost sm" onClick={() => fileRef.current?.click()}>
                  📷 Change photo
                </button>
                {form.profileImage && (
                  <button type="button" className="pf-btn danger sm" onClick={removeImage}>
                    Remove
                  </button>
                )}
                <small>JPG, PNG (Max 2MB)</small>
                {errors.image && <div className="pf-error">{errors.image}</div>}
              </div>
            )}
          </div>

          {!editing && (
            <button className="pf-btn primary pf-edit-btn" onClick={startEdit}>
              ✏️ Edit Profile
            </button>
          )}
        </div>

        {/* ===== fields ===== */}
        <div className="pf-grid">
          {FIELDS.map((f) => (
            <div key={f.name} className="pf-item">
              <label>{f.label}</label>

              {!editing ? (
                <b>{viewValue(f.name) || "-"}</b>
              ) : f.options ? (
                <select
                  className={`pf-input ${errors[f.name] ? "has-error" : ""}`}
                  value={form[f.name]}
                  onChange={(e) => handleChange(f.name, e.target.value)}
                >
                  <option value="">Select {f.label.toLowerCase()}</option>
                  {f.options.map((o) => (
                    <option key={o} value={o}>{o}</option>
                  ))}
                </select>
              ) : (
                <input
                  className={`pf-input ${errors[f.name] ? "has-error" : ""}`}
                  type={f.type || "text"}
                  placeholder={f.placeholder}
                  value={form[f.name]}
                  max={f.type === "date" ? new Date().toLocaleDateString("en-CA") : undefined}
                  maxLength={f.name === "mobile" ? 10 : undefined}
                  inputMode={f.name === "mobile" ? "numeric" : undefined}
                  onChange={(e) =>
                    handleChange(
                      f.name,
                      f.name === "mobile" ? e.target.value.replace(/\D/g, "") : e.target.value
                    )
                  }
                />
              )}

              {editing && errors[f.name] && <div className="pf-error">{errors[f.name]}</div>}
            </div>
          ))}
        </div>

        {/* ===== actions ===== */}
        {editing && (
          <div className="pf-actions">
            <button className="pf-btn ghost" onClick={cancelEdit} disabled={saving}>
              Cancel
            </button>
            <button className="pf-btn primary" onClick={save} disabled={saving}>
              {saving ? "Saving..." : "Save Changes"}
            </button>
          </div>
        )}
      </div>
    </Shell>
  );
}

export default Profile;