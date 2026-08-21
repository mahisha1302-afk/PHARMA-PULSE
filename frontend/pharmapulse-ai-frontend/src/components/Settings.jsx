import React, { useState } from "react";
import fetchWithAuth from "../api/client";
import { Shield, Key, CheckCircle2, Lock, User, Eye, EyeOff, Building, Award, ShieldAlert, Palette, Moon, Sun, Laptop } from "lucide-react";
import { useTheme } from "../context/ThemeContext";

export default function Settings({ currentUser, notify }) {
  const { theme, setTheme } = useTheme();
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showCurrent, setShowCurrent] = useState(false);
  const [showNew, setShowNew] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [successMsg, setSuccessMsg] = useState(null);

  const handleThemeChange = (newTheme) => {
    setTheme(newTheme);
    if (notify) notify(`Appearance switched to ${newTheme.charAt(0).toUpperCase() + newTheme.slice(1)} Mode`);
  };

  const handleChangePassword = async (e) => {
    e.preventDefault();
    setError(null);
    setSuccessMsg(null);

    if (!currentPassword) {
      setError("Please enter your current password.");
      return;
    }

    if (!newPassword || newPassword.length < 6) {
      setError("New password must be at least 6 characters long.");
      return;
    }

    if (newPassword !== confirmPassword) {
      setError("New passwords do not match.");
      return;
    }

    setLoading(true);
    try {
      const res = await fetchWithAuth("/auth/change-password", {
        method: "POST",
        body: JSON.stringify({
          current_password: currentPassword,
          new_password: newPassword,
        }),
      });

      setSuccessMsg(res.message || "Password changed successfully.");
      if (notify) notify("Password updated successfully!");
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
    } catch (err) {
      setError(err.message || "Failed to update password. Please check your current password.");
    } finally {
      setLoading(false);
    }
  };

  const role = (currentUser?.role || "REP").toUpperCase();
  const roleColor = role === "ADMIN" ? "var(--blue)" : role === "MANAGER" ? "var(--purple)" : "var(--green)";

  return (
    <div className="contentWrapper" style={{ maxWidth: 860, margin: "0 auto", padding: "24px 20px" }}>
      {/* Header */}
      <div style={{ marginBottom: 28 }}>
        <h1 style={{ fontSize: 24, fontWeight: 800, color: "var(--text-heading)", margin: "0 0 6px 0", letterSpacing: "-0.02em" }}>
          Account Settings & Security
        </h1>
        <p style={{ color: "var(--text-muted)", fontSize: 14, margin: 0 }}>
          Manage your credentials, theme appearance, role privileges, and security settings.
        </p>
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "1fr", gap: 24 }}>
        {/* User Identity Overview Card */}
        <div
          className="panel"
          style={{
            padding: "24px",
            background: "var(--panel)",
            borderRadius: 16,
            border: "1px solid var(--panel-border)",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: 16, marginBottom: 20 }}>
            <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
              <div
                style={{
                  width: 48,
                  height: 48,
                  borderRadius: 14,
                  background: `linear-gradient(135deg, ${roleColor}, #1d4ed8)`,
                  display: "grid",
                  placeItems: "center",
                  color: "#ffffff",
                  fontWeight: 800,
                  fontSize: 20,
                  boxShadow: `0 4px 15px rgba(37, 99, 235, 0.25)`,
                }}
              >
                {(currentUser?.display_name || currentUser?.username || "U")[0].toUpperCase()}
              </div>
              <div>
                <h3 style={{ margin: 0, fontSize: 18, fontWeight: 700, color: "var(--text-heading)" }}>
                  {currentUser?.display_name || currentUser?.username || "Commercial User"}
                </h3>
                <div style={{ display: "flex", alignItems: "center", gap: 8, marginTop: 4 }}>
                  <span
                    style={{
                      fontSize: 11,
                      fontWeight: 700,
                      padding: "2px 8px",
                      borderRadius: 6,
                      background: "var(--blue-bg)",
                      color: roleColor,
                      border: `1px solid var(--blue-border)`,
                      textTransform: "uppercase",
                      letterSpacing: "0.05em",
                    }}
                  >
                    {role}
                  </span>
                  <span style={{ fontSize: 12, color: "var(--text-muted)" }}>
                    @{currentUser?.username}
                  </span>
                </div>
              </div>
            </div>

            <div style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 12, color: "var(--green)", background: "var(--green-bg)", padding: "6px 12px", borderRadius: 8, border: "1px solid var(--green-border)" }}>
              <CheckCircle2 size={15} /> Session Protected with JWT
            </div>
          </div>

          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))", gap: 14, paddingTop: 16, borderTop: "1px solid var(--line)" }}>
            <div style={{ background: "var(--bg2)", padding: "12px 14px", borderRadius: 10, border: "1px solid var(--line)" }}>
              <div style={{ fontSize: 11, color: "var(--text-dim)", marginBottom: 4 }}>Assigned Role Scope</div>
              <div style={{ fontSize: 13, fontWeight: 600, color: "var(--text-heading)" }}>
                {role === "ADMIN" ? "Global Operations (All Teams)" : role === "MANAGER" ? `Sales Manager (${currentUser?.manager_id || "Team Alfa"})` : `Representative (${currentUser?.rep_id || "REP_05"})`}
              </div>
            </div>

            <div style={{ background: "var(--bg2)", padding: "12px 14px", borderRadius: 10, border: "1px solid var(--line)" }}>
              <div style={{ fontSize: 11, color: "var(--text-dim)", marginBottom: 4 }}>Data Isolation Level</div>
              <div style={{ fontSize: 13, fontWeight: 600, color: "var(--text-heading)" }}>
                {role === "ADMIN" ? "Full Access" : role === "MANAGER" ? "Assigned Reps & Alerts Only" : "Individual Rep Portfolio Only"}
              </div>
            </div>
          </div>
        </div>

        {/* Appearance & Theme Section */}
        <div
          className="panel"
          style={{
            padding: "26px 24px",
            background: "var(--panel)",
            borderRadius: 16,
            border: "1px solid var(--panel-border)",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 16 }}>
            <div style={{ width: 34, height: 34, borderRadius: 10, background: "var(--blue-bg)", display: "grid", placeItems: "center", color: "var(--blue)" }}>
              <Palette size={18} />
            </div>
            <div>
              <h3 style={{ margin: 0, fontSize: 16, fontWeight: 700, color: "var(--text-heading)" }}>Appearance & Theme</h3>
              <p style={{ margin: 0, fontSize: 12, color: "var(--text-muted)" }}>Customize the PharmaPulse interface theme across all dashboards</p>
            </div>
          </div>

          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", gap: 14, marginTop: 18 }}>
            {/* Dark Theme Option */}
            <div
              className={`themeOptionCard ${theme === "dark" ? "active" : ""}`}
              onClick={() => handleThemeChange("dark")}
            >
              <div style={{ width: 38, height: 38, borderRadius: 10, background: "rgba(6, 11, 20, 0.9)", border: "1px solid rgba(56, 189, 248, 0.3)", display: "grid", placeItems: "center", color: "#38bdf8" }}>
                <Moon size={18} />
              </div>
              <div style={{ flex: 1 }}>
                <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
                  <b style={{ fontSize: 14, color: "var(--text-heading)" }}>Dark Theme</b>
                  <input type="radio" checked={theme === "dark"} readOnly style={{ accentColor: "var(--blue)", cursor: "pointer" }} />
                </div>
                <small style={{ color: "var(--text-muted)", fontSize: 11, display: "block", marginTop: 2 }}>
                  Deep navy & cyan cockpit styling (Default)
                </small>
              </div>
            </div>

            {/* Light Theme Option */}
            <div
              className={`themeOptionCard ${theme === "light" ? "active" : ""}`}
              onClick={() => handleThemeChange("light")}
            >
              <div style={{ width: 38, height: 38, borderRadius: 10, background: "#ffffff", border: "1px solid rgba(203, 213, 225, 0.8)", display: "grid", placeItems: "center", color: "#0284c7" }}>
                <Sun size={18} />
              </div>
              <div style={{ flex: 1 }}>
                <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
                  <b style={{ fontSize: 14, color: "var(--text-heading)" }}>Light Theme</b>
                  <input type="radio" checked={theme === "light"} readOnly style={{ accentColor: "var(--blue)", cursor: "pointer" }} />
                </div>
                <small style={{ color: "var(--text-muted)", fontSize: 11, display: "block", marginTop: 2 }}>
                  Clean clinical enterprise palette
                </small>
              </div>
            </div>

            {/* System Theme Option */}
            <div
              className={`themeOptionCard ${theme === "system" ? "active" : ""}`}
              onClick={() => handleThemeChange("system")}
            >
              <div style={{ width: 38, height: 38, borderRadius: 10, background: "var(--bg2)", border: "1px solid var(--line)", display: "grid", placeItems: "center", color: "var(--purple)" }}>
                <Laptop size={18} />
              </div>
              <div style={{ flex: 1 }}>
                <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
                  <b style={{ fontSize: 14, color: "var(--text-heading)" }}>System Sync</b>
                  <input type="radio" checked={theme === "system"} readOnly style={{ accentColor: "var(--blue)", cursor: "pointer" }} />
                </div>
                <small style={{ color: "var(--text-muted)", fontSize: 11, display: "block", marginTop: 2 }}>
                  Matches OS system preferences
                </small>
              </div>
            </div>
          </div>
        </div>


        {/* Change Password Card */}
        <div
          className="panel"
          style={{
            padding: "28px 24px",
            background: "rgba(10, 18, 32, 0.75)",
            borderRadius: 16,
            border: "1px solid rgba(255, 255, 255, 0.08)",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 20 }}>
            <div style={{ width: 34, height: 34, borderRadius: 10, background: "rgba(56, 189, 248, 0.15)", display: "grid", placeItems: "center", color: "#38bdf8" }}>
              <Key size={18} />
            </div>
            <div>
              <h3 style={{ margin: 0, fontSize: 16, fontWeight: 700, color: "#ffffff" }}>Change Password</h3>
              <p style={{ margin: 0, fontSize: 12, color: "#8da2be" }}>Ensure your account is using a secure, strong password</p>
            </div>
          </div>

          <form onSubmit={handleChangePassword} style={{ display: "flex", flexDirection: "column", gap: 16, maxWidth: 500 }}>
            <div>
              <label style={{ display: "block", color: "#8da2be", fontSize: 12, marginBottom: 6, fontWeight: 500 }}>
                Current Password
              </label>
              <div style={{ position: "relative", display: "flex", alignItems: "center" }}>
                <input
                  type={showCurrent ? "text" : "password"}
                  placeholder="Enter current password"
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  required
                  style={{
                    width: "100%",
                    padding: "11px 40px 11px 14px",
                    borderRadius: 10,
                    border: "1px solid rgba(70, 110, 165, 0.3)",
                    background: "#08101e",
                    color: "white",
                    fontSize: 14,
                    outline: "none",
                  }}
                />
                <button
                  type="button"
                  onClick={() => setShowCurrent(!showCurrent)}
                  style={{
                    position: "absolute",
                    right: 12,
                    background: "none",
                    border: "none",
                    color: "#8da2be",
                    cursor: "pointer",
                    padding: 4,
                  }}
                >
                  {showCurrent ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>
            </div>

            <div>
              <label style={{ display: "block", color: "#8da2be", fontSize: 12, marginBottom: 6, fontWeight: 500 }}>
                New Password (min 6 characters)
              </label>
              <div style={{ position: "relative", display: "flex", alignItems: "center" }}>
                <input
                  type={showNew ? "text" : "password"}
                  placeholder="Enter new password"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  required
                  style={{
                    width: "100%",
                    padding: "11px 40px 11px 14px",
                    borderRadius: 10,
                    border: "1px solid rgba(70, 110, 165, 0.3)",
                    background: "#08101e",
                    color: "white",
                    fontSize: 14,
                    outline: "none",
                  }}
                />
                <button
                  type="button"
                  onClick={() => setShowNew(!showNew)}
                  style={{
                    position: "absolute",
                    right: 12,
                    background: "none",
                    border: "none",
                    color: "#8da2be",
                    cursor: "pointer",
                    padding: 4,
                  }}
                >
                  {showNew ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>
            </div>

            <div>
              <label style={{ display: "block", color: "#8da2be", fontSize: 12, marginBottom: 6, fontWeight: 500 }}>
                Confirm New Password
              </label>
              <div style={{ position: "relative", display: "flex", alignItems: "center" }}>
                <input
                  type={showConfirm ? "text" : "password"}
                  placeholder="Re-enter new password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  required
                  style={{
                    width: "100%",
                    padding: "11px 40px 11px 14px",
                    borderRadius: 10,
                    border: "1px solid rgba(70, 110, 165, 0.3)",
                    background: "#08101e",
                    color: "white",
                    fontSize: 14,
                    outline: "none",
                  }}
                />
                <button
                  type="button"
                  onClick={() => setShowConfirm(!showConfirm)}
                  style={{
                    position: "absolute",
                    right: 12,
                    background: "none",
                    border: "none",
                    color: "#8da2be",
                    cursor: "pointer",
                    padding: 4,
                  }}
                >
                  {showConfirm ? <EyeOff size={16} /> : <Eye size={16} />}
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
                  display: "flex",
                  alignItems: "center",
                  gap: 8,
                }}
              >
                <ShieldAlert size={16} /> {error}
              </div>
            )}

            {successMsg && (
              <div
                style={{
                  color: "#34d399",
                  fontSize: 13,
                  background: "rgba(52, 211, 153, 0.1)",
                  padding: "10px 14px",
                  borderRadius: 8,
                  border: "1px solid rgba(52, 211, 153, 0.2)",
                  display: "flex",
                  alignItems: "center",
                  gap: 8,
                }}
              >
                <CheckCircle2 size={16} /> {successMsg}
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="primaryBtn"
              style={{
                marginTop: 6,
                padding: "12px 20px",
                borderRadius: 10,
                alignSelf: "flex-start",
                display: "inline-flex",
                alignItems: "center",
                gap: 8,
              }}
            >
              <Lock size={15} />
              {loading ? "Updating Password..." : "Change Password"}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
