import { Link, useNavigate } from "react-router-dom";

function StudentNavbar() {
  const navigate = useNavigate();

  // Student email OR name
  const email = localStorage.getItem("email") || "student@gmail.com";

  const logout = () => {
    localStorage.clear();
    navigate("/login");
  };

  return (
    <nav className="navbar navbar-expand-lg navbar-dark bg-primary px-4 sticky-top">
      <Link to="/student" className="navbar-brand fw-bold">
        🎓 Student Panel
      </Link>

      <div className="ms-auto">
        <span className="text-white">
          <Link to="/student/profile" className="text-white me-2" title="My profile">{email}</Link>|{" "}
          <span
            style={{ cursor: "pointer", textDecoration: "underline" }}
            onClick={logout}
          >
            Logout
          </span>
        </span>
      </div>
    </nav>
  );
}

export default StudentNavbar;