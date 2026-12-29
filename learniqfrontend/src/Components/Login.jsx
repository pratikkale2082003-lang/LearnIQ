import { useEffect, useState } from "react";
import api from "../services/api";
import { useNavigate, Link } from "react-router-dom";
import "../CSS/Login.css";

const MIN_PASSWORD_LENGTH = 4;
const RESEND_SECONDS = 60; // keep same as app.otp.resend-seconds on the server

function Login() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPass, setShowPass] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  // Forgot password
  const [showForgot, setShowForgot] = useState(false);
  const [fp, setFp] = useState({
    email: "",
    otp: "",
    newPassword: "",
    confirm: "",
  });
  const [fpStep, setFpStep] = useState(1); // 1 = enter email, 2 = enter OTP + new password
  const [cooldown, setCooldown] = useState(0);
  const [fpShow, setFpShow] = useState(false);
  const [fpLoading, setFpLoading] = useState(false);
  const [fpMsg, setFpMsg] = useState({ type: "", text: "" });

  const navigate = useNavigate();

  // "Resend OTP" countdown
  useEffect(() => {
    if (cooldown <= 0) return;
    const id = setTimeout(() => setCooldown((c) => c - 1), 1000);
    return () => clearTimeout(id);
  }, [cooldown]);

  const login = async () => {
    setError("");
    if (!email || !password) {
      setError("Please enter your email and password");
      return;
    }

    setLoading(true);

    try {
      const res = await api.post("/api/auth/login", { email, password });

      const data = res.data;
      const role = data.role;
      const studentId = data.userId ?? data.id ?? data.userid ?? data.user_id;

      if (studentId === undefined || studentId === null) {
        setError("User ID not found in the server response (check the console)");
        return;
      }

      const token = data.token;
      if (!token) {
        setError("Token not received from the server");
        return;
      }

      // clear previous user data, then store the new session
      localStorage.clear();
      localStorage.setItem("token", token);
      localStorage.setItem("isLoggedIn", "true");
      localStorage.setItem("role", role.toLowerCase());
      localStorage.setItem("email", email);
      localStorage.setItem("studentId", String(studentId));

      navigate(role.toLowerCase() === "admin" ? "/admin" : "/student");
    } catch (err) {
      console.error(err);
      setError("Invalid email or password");
    } finally {
      setLoading(false);
    }
  };

  const openForgot = () => {
    setFp({ email, otp: "", newPassword: "", confirm: "" });
    setFpMsg({ type: "", text: "" });
    setFpStep(1);
    setCooldown(0);
    setShowForgot(true);
  };

  const handleFp = (e) => {
    const { name, value } = e.target;
    setFp({ ...fp, [name]: name === "otp" ? value.replace(/\D/g, "").slice(0, 6) : value });
  };

  // Step 1: send the OTP to the email
  const sendOtp = async () => {
    setFpMsg({ type: "", text: "" });
    if (!fp.email) {
      setFpMsg({ type: "err", text: "Please enter your email" });
      return;
    }

    setFpLoading(true);
    try {
      await api.post("/api/auth/forgot-password/request", { email: fp.email });
      setFpStep(2);
      setCooldown(RESEND_SECONDS);
      setFpMsg({
        type: "ok",
        text: "If this email is registered, an OTP has been sent. It is valid for 10 minutes.",
      });
    } catch (err) {
      console.error(err);
      setFpMsg({ type: "err", text: "Could not send the OTP. Please try again." });
    } finally {
      setFpLoading(false);
    }
  };

  // Step 2: verify the OTP and set the new password
  const resetPassword = async () => {
    setFpMsg({ type: "", text: "" });

    if (!fp.otp || !fp.newPassword || !fp.confirm) {
      setFpMsg({ type: "err", text: "Please fill in all fields" });
      return;
    }
    if (fp.otp.length !== 6) {
      setFpMsg({ type: "err", text: "OTP must be 6 digits" });
      return;
    }
    if (fp.newPassword.length < MIN_PASSWORD_LENGTH) {
      setFpMsg({
        type: "err",
        text: `Password must be at least ${MIN_PASSWORD_LENGTH} characters`,
      });
      return;
    }
    if (fp.newPassword !== fp.confirm) {
      setFpMsg({ type: "err", text: "Passwords do not match" });
      return;
    }

    setFpLoading(true);
    try {
      await api.post("/api/auth/forgot-password/reset", {
        email: fp.email,
        otp: fp.otp,
        newPassword: fp.newPassword,
      });
      setFpMsg({
        type: "ok",
        text: "Password reset successfully. Please login with your new password.",
      });
      setEmail(fp.email);
      setPassword("");
      setTimeout(() => setShowForgot(false), 1800);
    } catch (err) {
      console.error(err);
      setFpMsg({
        type: "err",
        text: err.response?.data?.message || "Could not reset the password. Please try again.",
      });
    } finally {
      setFpLoading(false);
    }
  };

  return (
    <div className="lg-wrap">
      {/* ===== LEFT: BRAND ===== */}
      <div className="lg-brand">
        <div className="lg-logo">🎓 Learni<span>Q</span></div>
        <div className="lg-tag">Learn • Practice • Grow</div>

        <h2>
          Online Aptitude Tests,
          <br />
          made simple.
        </h2>

        <ul className="lg-points">
          <li><span className="dot">📝</span> Practice & scheduled tests</li>
          <li><span className="dot">⚡</span> Instant results with answer review</li>
          <li><span className="dot">📄</span> Download your result as PDF</li>
        </ul>
      </div>

      {/* ===== RIGHT: FORM ===== */}
      <div className="lg-form-side">
        <div className="lg-card">
          <h3>Welcome Back 👋</h3>
          <p className="lg-sub">Login to access your dashboard</p>

          {error && <div className="lg-alert err">{error}</div>}

          <div className="lg-field">
            <label>Email</label>
            <div className="lg-input">
              <span className="ico">✉️</span>
              <input
                type="email"
                placeholder="you@example.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && login()}
              />
            </div>
          </div>

          <div className="lg-field">
            <label>Password</label>
            <div className="lg-input">
              <span className="ico">🔒</span>
              <input
                type={showPass ? "text" : "password"}
                placeholder="Enter your password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && login()}
              />
              <button
                type="button"
                className="lg-eye"
                onClick={() => setShowPass(!showPass)}
                title={showPass ? "Hide password" : "Show password"}
              >
                {showPass ? "🙈" : "👁️"}
              </button>
            </div>
          </div>

          <div className="lg-row">
            <button type="button" className="lg-link" onClick={openForgot}>
              Forgot password?
            </button>
          </div>

          <button className="lg-btn" onClick={login} disabled={loading}>
            {loading ? "Logging in..." : "Login →"}
          </button>

          <p className="lg-foot">
            Don't have an account?{" "}
            <Link to="/register" className="lg-link">Register</Link>
          </p>
          <Link to="/" className="lg-link lg-home">← Back to Home</Link>
        </div>
      </div>

      {/* ===== FORGOT PASSWORD MODAL ===== */}
      {showForgot && (
        <div className="lg-overlay" onClick={() => setShowForgot(false)}>
          <div className="lg-modal" onClick={(e) => e.stopPropagation()}>
            <button className="lg-close" onClick={() => setShowForgot(false)}>✕</button>

            <h4>🔑 Reset Password</h4>
            <p className="lg-sub">
              {fpStep === 1
                ? "Enter your registered email. We will send you a 6-digit OTP."
                : "Enter the OTP sent to your email and set a new password."}
            </p>

            {fpMsg.text && <div className={`lg-alert ${fpMsg.type}`}>{fpMsg.text}</div>}

            <div className="lg-field">
              <label>Email</label>
              <div className="lg-input">
                <span className="ico">✉️</span>
                <input
                  type="email"
                  name="email"
                  placeholder="you@example.com"
                  value={fp.email}
                  onChange={handleFp}
                  disabled={fpStep === 2}
                  onKeyDown={(e) => fpStep === 1 && e.key === "Enter" && sendOtp()}
                />
              </div>
            </div>

            {fpStep === 1 && (
              <button className="lg-btn" onClick={sendOtp} disabled={fpLoading}>
                {fpLoading ? "Sending..." : "Send OTP"}
              </button>
            )}

            {fpStep === 2 && (
              <>
                <div className="lg-field">
                  <label>OTP</label>
                  <div className="lg-input">
                    <span className="ico">🔢</span>
                    <input
                      type="text"
                      name="otp"
                      inputMode="numeric"
                      autoComplete="one-time-code"
                      placeholder="6-digit OTP"
                      value={fp.otp}
                      onChange={handleFp}
                    />
                  </div>
                </div>

                <div className="lg-field">
                  <label>New Password</label>
                  <div className="lg-input">
                    <span className="ico">🔒</span>
                    <input
                      type={fpShow ? "text" : "password"}
                      name="newPassword"
                      placeholder={`Minimum ${MIN_PASSWORD_LENGTH} characters`}
                      value={fp.newPassword}
                      onChange={handleFp}
                    />
                    <button type="button" className="lg-eye" onClick={() => setFpShow(!fpShow)}>
                      {fpShow ? "🙈" : "👁️"}
                    </button>
                  </div>
                </div>

                <div className="lg-field">
                  <label>Confirm Password</label>
                  <div className="lg-input">
                    <span className="ico">🔒</span>
                    <input
                      type={fpShow ? "text" : "password"}
                      name="confirm"
                      placeholder="Re-enter your new password"
                      value={fp.confirm}
                      onChange={handleFp}
                      onKeyDown={(e) => e.key === "Enter" && resetPassword()}
                    />
                  </div>
                </div>

                <button className="lg-btn" onClick={resetPassword} disabled={fpLoading}>
                  {fpLoading ? "Resetting..." : "Reset Password"}
                </button>

                <div className="lg-row" style={{ marginTop: 10, justifyContent: "space-between" }}>
                  <button
                    type="button"
                    className="lg-link"
                    onClick={sendOtp}
                    disabled={fpLoading || cooldown > 0}
                  >
                    {cooldown > 0 ? `Resend OTP in ${cooldown}s` : "Resend OTP"}
                  </button>
                  <button
                    type="button"
                    className="lg-link"
                    onClick={() => {
                      setFpStep(1);
                      setFpMsg({ type: "", text: "" });
                    }}
                  >
                    Change email
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

export default Login;