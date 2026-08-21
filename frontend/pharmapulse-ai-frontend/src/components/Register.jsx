import React, { useState } from "react";
import { register, login } from "../api/auth";
import { UserPlus, ArrowLeft, CheckCircle2, Eye, EyeOff, Sparkles, Shield, User } from "lucide-react";

export default function Register({ onLogin, onNavigate, notify }) {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [role, setRole] = useState("REP");

  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [error, setError] = useState(null);
  const [loading, setLoading] = useState(false);
  const [createdUser, setCreatedUser] = useState(null);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError(null);

    const cleanUser = username.trim();
    if (!cleanUser || cleanUser.length < 3) {
      setError("Username / Name must be at least 3 characters long.");
      return;
    }

    if (!password || password.length < 6) {
      setError("Password must be at least 6 characters long.");
      return;
    }

    if (password !== confirmPassword) {
      setError("Passwords do not match.");
      return;
    }

    if (!role || (role !== "REP" && role !== "MANAGER")) {
      setError("Please select a valid role (Rep or Manager).");
      return;
    }

    setLoading(true);
    try {
      // Create new account with automatic ID generation
      const regResponse = await register(
        cleanUser,
        password,
        null,
        role,
        null
      );

      setCreatedUser({
        username: regResponse.username || cleanUser,
        role: regResponse.role || role,
        rep_id: regResponse.rep_id,
        manager_id: regResponse.manager_id,
        display_name: regResponse.display_name || cleanUser,
      });

      if (notify) {
        notify(`Account created successfully as ${regResponse.rep_id || regResponse.manager_id || role}!`);
      }
    } catch (err) {
      setError(err.message || "Registration failed. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  const handleSignInNow = async () => {
    if (!createdUser) return;
    setLoading(true);
    setError(null);
    try {
      const authData = await login(createdUser.username, password);
      if (onLogin) {
        onLogin(authData.access_token, authData.user);
      }
    } catch (err) {
      // If automatic login fails, navigate to standard login page
      onNavigate("login");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      className="register-container"
      style={{
        display: "flex",
        minHeight: "100vh",
        justifyContent: "center",
        alignItems: "center",
        backgroundColor: "#050816",
        backgroundImage:
          "radial-gradient(circle at 50% 10%, rgba(37, 99, 235, 0.15), transparent 70%), linear-gradient(rgba(59, 130, 246, 0.05) 1px, transparent 1px), linear-gradient(90deg, rgba(59, 130, 246, 0.05) 1px, transparent 1px)",
        backgroundSize: "100% 100%, 60px 60px, 60px 60px",
        padding: "24px",
      }}
    >
      <div
        className="panel"
        style={{
          width: "100%",
          maxWidth: 460,
          padding: "36px 32px",
          background: "rgba(10, 18, 32, 0.85)",
          backdropFilter: "blur(20px)",
          WebkitBackdropFilter: "blur(20px)",
          border: "1px solid rgba(59, 130, 246, 0.25)",
          borderRadius: 24,
          boxShadow: "0 25px 60px rgba(0, 0, 0, 0.5), 0 0 40px rgba(37, 99, 235, 0.1)",
        }}
      >
        {/* Back to Home button */}
        <button
          onClick={() => onNavigate("landing")}
          style={{
            display: "inline-flex",
            alignItems: "center",
            gap: 6,
            color: "#8da2be",
            fontSize: 13,
            marginBottom: 20,
            cursor: "pointer",
            background: "none",
            border: "none",
            padding: 0,
            transition: "color 0.2s",
          }}
          onMouseEnter={(e) => (e.currentTarget.style.color = "#38bdf8")}
          onMouseLeave={(e) => (e.currentTarget.style.color = "#8da2be")}
        >
          <ArrowLeft size={16} /> Back to PharmaPulse
        </button>

        {/* Brand Header */}
        <div style={{ textAlign: "center", marginBottom: 20 }}>
          <img
            src="/logo.png"
            alt="PharmaPulse"
            style={{ height: 44, width: "auto", objectFit: "contain", margin: "0 auto 8px", display: "block" }}
          />
          <h1
            style={{
              fontSize: 22,
              fontWeight: 800,
              color: "#f8fafc",
              letterSpacing: "-0.02em",
              margin: 0,
            }}
          >
            Create New Account
          </h1>
          <p style={{ color: "#8da2be", fontSize: 13, marginTop: 4 }}>
            Join the AI-Driven Commercial Pharma Intelligence Platform
          </p>
        </div>

        {/* SUCCESS CONFIRMATION STATE */}
        {createdUser ? (
          <div
            style={{
              background: "rgba(52, 211, 153, 0.08)",
              border: "1px solid rgba(52, 211, 153, 0.3)",
              borderRadius: 16,
              padding: "24px",
              textAlign: "center",
            }}
          >
            <CheckCircle2 size={44} color="#34d399" style={{ margin: "0 auto 12px", display: "block" }} />
            <h3 style={{ color: "#34d399", fontSize: 18, fontWeight: 700, margin: "0 0 6px" }}>
              Account created successfully.
            </h3>
            <p style={{ color: "#cbd5e1", fontSize: 13, marginBottom: 18 }}>
              Your new commercial identity has been generated and initialized.
            </p>

            <div
              style={{
                background: "rgba(15, 23, 42, 0.75)",
                border: "1px solid rgba(255, 255, 255, 0.08)",
                borderRadius: 12,
                padding: "16px",
                textAlign: "left",
                marginBottom: 20,
                fontSize: 13,
                lineHeight: "1.8",
              }}
            >
              <div style={{ display: "flex", justifyContent: "space-between" }}>
                <span style={{ color: "#8da2be" }}>Name:</span>
                <strong style={{ color: "#f8fafc" }}>{createdUser.username}</strong>
              </div>
              <div style={{ display: "flex", justifyContent: "space-between" }}>
                <span style={{ color: "#8da2be" }}>Role:</span>
                <span
                  style={{
                    color: createdUser.role === "MANAGER" ? "#a78bfa" : "#38bdf8",
                    fontWeight: 700,
                  }}
                >
                  {createdUser.role === "MANAGER" ? "Manager" : "Rep"}
                </span>
              </div>
              <div style={{ display: "flex", justifyContent: "space-between" }}>
                <span style={{ color: "#8da2be" }}>
                  {createdUser.role === "MANAGER" ? "Manager ID:" : "Rep ID:"}
                </span>
                <strong style={{ color: "#34d399", fontFamily: "monospace", fontSize: 14 }}>
                  {createdUser.role === "MANAGER" ? createdUser.manager_id : createdUser.rep_id}
                </strong>
              </div>
            </div>

            <p style={{ color: "#94a3b8", fontSize: 12, marginBottom: 16 }}>
              You can now sign in to access your personalized workspace.
            </p>

            <button
              onClick={handleSignInNow}
              disabled={loading}
              className="primaryBtn"
              style={{
                width: "100%",
                padding: "12px",
                fontSize: 14,
                fontWeight: 700,
                borderRadius: 10,
                background: "linear-gradient(135deg, #2563eb, #38bdf8)",
                color: "#ffffff",
                border: "none",
                cursor: "pointer",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                gap: 8,
              }}
            >
              {loading ? "Signing In..." : "Sign In Now"}
            </button>
          </div>
        ) : (
          /* REGISTRATION FORM */
          <form onSubmit={handleSubmit} style={{ display: "flex", flexDirection: "column", gap: 16 }}>
            {error && (
              <div
                style={{
                  background: "rgba(239, 68, 68, 0.12)",
                  border: "1px solid rgba(239, 68, 68, 0.3)",
                  borderRadius: 10,
                  padding: "10px 14px",
                  color: "#f87171",
                  fontSize: 12,
                  lineHeight: 1.4,
                }}
              >
                {error}
              </div>
            )}

            {/* Username / Name */}
            <div>
              <label
                style={{
                  display: "block",
                  fontSize: 12,
                  fontWeight: 600,
                  color: "#94a3b8",
                  marginBottom: 6,
                  textTransform: "uppercase",
                  letterSpacing: "0.05em",
                }}
              >
                Username / Name
              </label>
              <div style={{ position: "relative" }}>
                <input
                  type="text"
                  placeholder="e.g. Mehanth or Arun"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  required
                  style={{
                    width: "100%",
                    padding: "11px 14px",
                    paddingLeft: "38px",
                    background: "rgba(15, 23, 42, 0.6)",
                    border: "1px solid rgba(59, 130, 246, 0.2)",
                    borderRadius: 10,
                    color: "#f8fafc",
                    fontSize: 14,
                    outline: "none",
                    boxSizing: "border-box",
                  }}
                  onFocus={(e) => (e.target.style.borderColor = "#38bdf8")}
                  onBlur={(e) => (e.target.style.borderColor = "rgba(59, 130, 246, 0.2)")}
                />
                <User
                  size={16}
                  color="#5c708a"
                  style={{
                    position: "absolute",
                    left: 12,
                    top: "50%",
                    transform: "translateY(-50%)",
                  }}
                />
              </div>
            </div>

            {/* Role (Rep or Manager ONLY) */}
            <div>
              <label
                style={{
                  display: "block",
                  fontSize: 12,
                  fontWeight: 600,
                  color: "#94a3b8",
                  marginBottom: 6,
                  textTransform: "uppercase",
                  letterSpacing: "0.05em",
                }}
              >
                Role
              </label>
              <select
                value={role}
                onChange={(e) => setRole(e.target.value)}
                style={{
                  width: "100%",
                  padding: "11px 14px",
                  background: "rgba(15, 23, 42, 0.8)",
                  border: "1px solid rgba(59, 130, 246, 0.3)",
                  borderRadius: 10,
                  color: "#f8fafc",
                  fontSize: 14,
                  fontWeight: 600,
                  outline: "none",
                  boxSizing: "border-box",
                  cursor: "pointer",
                }}
                onFocus={(e) => (e.target.style.borderColor = "#38bdf8")}
                onBlur={(e) => (e.target.style.borderColor = "rgba(59, 130, 246, 0.3)")}
              >
                <option value="REP" style={{ background: "#0a1220", color: "#f8fafc" }}>
                  Rep
                </option>
                <option value="MANAGER" style={{ background: "#0a1220", color: "#f8fafc" }}>
                  Manager
                </option>
              </select>
            </div>

            {/* Password */}
            <div>
              <label
                style={{
                  display: "block",
                  fontSize: 12,
                  fontWeight: 600,
                  color: "#94a3b8",
                  marginBottom: 6,
                  textTransform: "uppercase",
                  letterSpacing: "0.05em",
                }}
              >
                Password
              </label>
              <div style={{ position: "relative" }}>
                <input
                  type={showPassword ? "text" : "password"}
                  placeholder="Min 6 characters"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                  style={{
                    width: "100%",
                    padding: "11px 14px",
                    paddingRight: "40px",
                    background: "rgba(15, 23, 42, 0.6)",
                    border: "1px solid rgba(59, 130, 246, 0.2)",
                    borderRadius: 10,
                    color: "#f8fafc",
                    fontSize: 14,
                    outline: "none",
                    boxSizing: "border-box",
                  }}
                  onFocus={(e) => (e.target.style.borderColor = "#38bdf8")}
                  onBlur={(e) => (e.target.style.borderColor = "rgba(59, 130, 246, 0.2)")}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  style={{
                    position: "absolute",
                    right: 12,
                    top: "50%",
                    transform: "translateY(-50%)",
                    background: "none",
                    border: "none",
                    color: "#64748b",
                    cursor: "pointer",
                    padding: 0,
                  }}
                >
                  {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>
            </div>

            {/* Confirm Password */}
            <div>
              <label
                style={{
                  display: "block",
                  fontSize: 12,
                  fontWeight: 600,
                  color: "#94a3b8",
                  marginBottom: 6,
                  textTransform: "uppercase",
                  letterSpacing: "0.05em",
                }}
              >
                Confirm Password
              </label>
              <div style={{ position: "relative" }}>
                <input
                  type={showConfirmPassword ? "text" : "password"}
                  placeholder="Re-enter password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  required
                  style={{
                    width: "100%",
                    padding: "11px 14px",
                    paddingRight: "40px",
                    background: "rgba(15, 23, 42, 0.6)",
                    border: "1px solid rgba(59, 130, 246, 0.2)",
                    borderRadius: 10,
                    color: "#f8fafc",
                    fontSize: 14,
                    outline: "none",
                    boxSizing: "border-box",
                  }}
                  onFocus={(e) => (e.target.style.borderColor = "#38bdf8")}
                  onBlur={(e) => (e.target.style.borderColor = "rgba(59, 130, 246, 0.2)")}
                />
                <button
                  type="button"
                  onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                  style={{
                    position: "absolute",
                    right: 12,
                    top: "50%",
                    transform: "translateY(-50%)",
                    background: "none",
                    border: "none",
                    color: "#64748b",
                    cursor: "pointer",
                    padding: 0,
                  }}
                >
                  {showConfirmPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>
            </div>

            {/* Submit Button */}
            <button
              type="submit"
              disabled={loading}
              className="primaryBtn"
              style={{
                marginTop: 8,
                padding: "13px",
                fontSize: 14,
                fontWeight: 700,
                borderRadius: 10,
                background: "linear-gradient(135deg, #2563eb, #38bdf8)",
                color: "#ffffff",
                border: "none",
                cursor: "pointer",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                gap: 8,
                transition: "opacity 0.2s, transform 0.1s",
              }}
            >
              {loading ? (
                <>
                  <Sparkles size={16} style={{ animation: "spin 1s linear infinite" }} />
                  Creating Account...
                </>
              ) : (
                <>
                  <UserPlus size={16} />
                  Create Account
                </>
              )}
            </button>
          </form>
        )}

        {/* Footer Link to Sign In */}
        <div
          style={{
            marginTop: 24,
            textAlign: "center",
            fontSize: 13,
            color: "#8da2be",
            borderTop: "1px solid rgba(255, 255, 255, 0.06)",
            paddingTop: 16,
          }}
        >
          Already have an account?{" "}
          <button
            onClick={() => onNavigate("login")}
            style={{
              color: "#38bdf8",
              fontWeight: 600,
              background: "none",
              border: "none",
              cursor: "pointer",
              padding: 0,
              fontSize: 13,
            }}
          >
            Sign In
          </button>
        </div>
      </div>
    </div>
  );
}
