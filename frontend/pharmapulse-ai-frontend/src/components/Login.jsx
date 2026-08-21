import React, { useState } from "react";
import { login } from "../api/auth";
import { Activity, LogIn, ArrowLeft, Eye, EyeOff, Shield, UserCheck, Users } from "lucide-react";

export default function Login({ onLogin, onNavigate }) {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState(null);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const data = await login(username.trim(), password);
      onLogin(data.access_token, data.user);
    } catch (err) {
      if (err.message && err.message.includes("Failed to fetch")) {
        setError("Cannot connect to backend server. Make sure FastAPI is running on port 8000.");
      } else {
        setError(err.message || "Failed to login. Please check credentials.");
      }
    } finally {
      setLoading(false);
    }
  };

  const handleQuickFill = (u, p) => {
    setUsername(u);
    setPassword(p);
    setError(null);
  };

  return (
    <div
      className="login-container"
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
          maxWidth: 440,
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
        {onNavigate && (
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
        )}

        {/* Brand Header */}
        <div style={{ textAlign: "center", marginBottom: 16 }}>
          <img
            src="/logo.png"
            alt="PharmaPulse"
            style={{ height: 44, width: "auto", objectFit: "contain", margin: "0 auto 8px", display: "block" }}
          />
        </div>

        <p style={{ textAlign: "center", color: "#8da2be", fontSize: 13, marginBottom: 20 }}>
          Sign in to Commercial Sales Operations
        </p>

        {/* Quick-fill Demo Accounts */}
        <div style={{ marginBottom: 20, background: "rgba(255, 255, 255, 0.03)", border: "1px solid rgba(255, 255, 255, 0.06)", borderRadius: 12, padding: "10px 12px" }}>
          <div style={{ fontSize: 11, color: "#8da2be", textTransform: "uppercase", fontWeight: 700, letterSpacing: "0.05em", marginBottom: 8 }}>
            Quick Role Demo
          </div>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
            <button
              type="button"
              onClick={() => handleQuickFill("admin_user", "SuperSecretPassword123")}
              style={{
                fontSize: 11,
                padding: "4px 8px",
                background: "rgba(59, 130, 246, 0.15)",
                border: "1px solid rgba(59, 130, 246, 0.3)",
                color: "#93c5fd",
                borderRadius: 6,
                cursor: "pointer",
                display: "inline-flex",
                alignItems: "center",
                gap: 4
              }}
            >
              <Shield size={12} /> Admin
            </button>
            <button
              type="button"
              onClick={() => handleQuickFill("manager_01", "ManagerPass123!")}
              style={{
                fontSize: 11,
                padding: "4px 8px",
                background: "rgba(168, 85, 247, 0.15)",
                border: "1px solid rgba(168, 85, 247, 0.3)",
                color: "#d8b4fe",
                borderRadius: 6,
                cursor: "pointer",
                display: "inline-flex",
                alignItems: "center",
                gap: 4
              }}
            >
              <Users size={12} /> Manager (James)
            </button>
            <button
              type="button"
              onClick={() => handleQuickFill("rep_05", "RepPass123!")}
              style={{
                fontSize: 11,
                padding: "4px 8px",
                background: "rgba(34, 197, 94, 0.15)",
                border: "1px solid rgba(34, 197, 94, 0.3)",
                color: "#86efac",
                borderRadius: 6,
                cursor: "pointer",
                display: "inline-flex",
                alignItems: "center",
                gap: 4
              }}
            >
              <UserCheck size={12} /> Rep (REP_05)
            </button>
          </div>
        </div>

        <form onSubmit={handleSubmit} style={{ display: "flex", flexDirection: "column", gap: 16 }}>
          <div>
            <label style={{ display: "block", color: "#8da2be", fontSize: 12, marginBottom: 6, fontWeight: 500 }}>
              Username
            </label>
            <input
              type="text"
              placeholder="e.g. admin_user, manager_01, rep_05"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              required
              style={{
                width: "100%",
                padding: "12px 14px",
                borderRadius: 10,
                border: "1px solid rgba(70, 110, 165, 0.3)",
                background: "#08101e",
                color: "white",
                fontSize: 14,
                outline: "none",
                transition: "border-color 0.2s",
              }}
              onFocus={(e) => (e.target.style.borderColor = "#38bdf8")}
              onBlur={(e) => (e.target.style.borderColor = "rgba(70, 110, 165, 0.3)")}
            />
          </div>

          <div>
            <label style={{ display: "block", color: "#8da2be", fontSize: 12, marginBottom: 6, fontWeight: 500 }}>
              Password
            </label>
            <div style={{ position: "relative", display: "flex", alignItems: "center" }}>
              <input
                type={showPassword ? "text" : "password"}
                placeholder="••••••••"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                style={{
                  width: "100%",
                  padding: "12px 42px 12px 14px",
                  borderRadius: 10,
                  border: "1px solid rgba(70, 110, 165, 0.3)",
                  background: "#08101e",
                  color: "white",
                  fontSize: 14,
                  outline: "none",
                  transition: "border-color 0.2s",
                }}
                onFocus={(e) => (e.target.style.borderColor = "#38bdf8")}
                onBlur={(e) => (e.target.style.borderColor = "rgba(70, 110, 165, 0.3)")}
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                title={showPassword ? "Hide password" : "Show password"}
                style={{
                  position: "absolute",
                  right: 12,
                  background: "none",
                  border: "none",
                  color: "#8da2be",
                  cursor: "pointer",
                  display: "grid",
                  placeItems: "center",
                  padding: 4,
                  transition: "color 0.2s",
                }}
                onMouseEnter={(e) => (e.currentTarget.style.color = "#38bdf8")}
                onMouseLeave={(e) => (e.currentTarget.style.color = "#8da2be")}
              >
                {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
              </button>
            </div>
          </div>

          {error && (
            <div
              style={{
                color: "#f87171",
                fontSize: 13,
                background: "rgba(248, 113, 113, 0.1)",
                padding: "10px 14px",
                borderRadius: 8,
                border: "1px solid rgba(248, 113, 113, 0.2)",
              }}
            >
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            style={{
              marginTop: 8,
              padding: "13px 20px",
              borderRadius: 10,
              background: loading ? "#1e40af" : "linear-gradient(135deg, #2563eb, #1d4ed8)",
              color: "white",
              fontWeight: 600,
              fontSize: 14,
              cursor: loading ? "not-allowed" : "pointer",
              border: "none",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              gap: 8,
              boxShadow: "0 10px 25px rgba(37, 99, 235, 0.3)",
              transition: "all 0.2s",
            }}
          >
            <LogIn size={16} />
            {loading ? "Signing in..." : "Sign In"}
          </button>
        </form>

        {/* Switch to Register */}
        {onNavigate && (
          <div style={{ marginTop: 24, textAlign: "center", borderTop: "1px solid rgba(255, 255, 255, 0.08)", paddingTop: 18 }}>
            <span style={{ color: "#8da2be", fontSize: 13 }}>Need an account? </span>
            <button
              onClick={() => onNavigate("register")}
              style={{
                color: "#38bdf8",
                fontWeight: 600,
                fontSize: 13,
                background: "none",
                border: "none",
                cursor: "pointer",
                padding: 0,
                textDecoration: "underline",
              }}
            >
              Register
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
