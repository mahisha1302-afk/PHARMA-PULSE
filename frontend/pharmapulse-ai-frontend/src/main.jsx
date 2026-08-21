import React, { useState, useEffect } from "react";
import { createRoot } from "react-dom/client";
import {
  Activity,
  LayoutDashboard,
  UserCheck,
  Users,
  Target,
  Bell,
  Sparkles,
  LogOut,
  ChevronDown,
  Bot,
  Globe,
  Sliders,
  Award,
  Settings as SettingsIcon,
  Sun,
  Moon,
} from "lucide-react";
import "./styles/styles.css";
import { ThemeProvider, useTheme } from "./context/ThemeContext";

import { getCurrentUser, logout } from "./api/auth";
import LandingPage from "./components/LandingPage";
import Login from "./components/Login";
import Register from "./components/Register";
import Dashboard from "./components/Dashboard";
import RepDetail from "./components/RepDetail";
import HcpList from "./components/HcpList";
import WhatIfSimulation from "./components/WhatIfSimulation";
import CoachingPlan from "./components/CoachingPlan";
import SmartAlerts from "./components/SmartAlerts";
import Settings from "./components/Settings";

function getInitialState() {
  const token = sessionStorage.getItem("pharma_jwt");
  const user = getCurrentUser();
  const path = window.location.pathname.toLowerCase();

  if (path === "/login") return { page: "login", rep: user?.rep_id || "REP_02" };
  if (path === "/register") return { page: "register", rep: user?.rep_id || "REP_02" };

  if (token && user) {
    if (user.role === "REP") {
      return { page: "rep", rep: user.rep_id || "REP_01" };
    }
    if (path === "/dashboard") return { page: "dashboard", rep: "REP_02" };
    return { page: "dashboard", rep: "REP_02" };
  }

  return { page: "landing", rep: "REP_02" };
}

function App() {
  const [token, setToken] = useState(sessionStorage.getItem("pharma_jwt"));
  const [currentUser, setCurrentUser] = useState(getCurrentUser);
  const initialState = getInitialState();
  const [page, setPage] = useState(initialState.page);
  const [selectedRep, setSelectedRep] = useState(initialState.rep);
  const [selectedHcp, setSelectedHcp] = useState(null);
  const [toast, setToast] = useState("");

  const notify = (msg) => {
    setToast(msg);
    setTimeout(() => setToast(""), 3000);
  };

  const handleLogin = (newToken, user) => {
    setToken(newToken);
    const loggedInUser = user || getCurrentUser();
    setCurrentUser(loggedInUser);

    if (loggedInUser?.role === "REP") {
      const repId = loggedInUser.rep_id || "REP_01";
      setSelectedRep(repId);
      setPage("rep");
      window.history.pushState({}, "", "/rep");
    } else {
      setPage("dashboard");
      window.history.pushState({}, "", "/dashboard");
    }
    window.scrollTo({ top: 0, behavior: "smooth" });
    notify(`Welcome, ${loggedInUser?.display_name || loggedInUser?.username || "User"}!`);
  };

  const handleLogout = () => {
    logout();
    setToken(null);
    setCurrentUser(null);
    setPage("landing");
    window.history.pushState({}, "", "/");
    window.scrollTo({ top: 0, behavior: "smooth" });
    notify("Logged out successfully");
  };

  const navigateTo = (destPage, data = {}) => {
    // Restrict REP from accessing manager dashboard
    let targetPage = destPage;
    if (currentUser?.role === "REP") {
      if (destPage === "dashboard") {
        targetPage = "rep";
      }
      // Force selectedRep to be their own rep_id
      setSelectedRep(currentUser.rep_id || "REP_01");
    } else if (data.rep) {
      setSelectedRep(data.rep);
    }

    if (data.hcp) setSelectedHcp(data.hcp);

    setPage(targetPage);
    window.scrollTo({ top: 0, behavior: "smooth" });

    // Update browser URL cleanly
    if (targetPage === "dashboard") {
      window.history.pushState({}, "", "/dashboard");
    } else if (targetPage === "rep") {
      window.history.pushState({}, "", "/rep");
    } else if (targetPage === "login") {
      window.history.pushState({}, "", "/login");
    } else if (targetPage === "register") {
      window.history.pushState({}, "", "/register");
    } else if (targetPage === "landing") {
      window.history.pushState({}, "", "/");
    } else if (targetPage === "settings") {
      window.history.pushState({}, "", "/settings");
    }
  };

  // Sync back/forward button in browser
  useEffect(() => {
    const handlePopState = () => {
      const path = window.location.pathname.toLowerCase();
      const currentJwt = sessionStorage.getItem("pharma_jwt");
      const loggedUser = getCurrentUser();

      if (path === "/login") {
        setPage("login");
      } else if (path === "/register") {
        setPage("register");
      } else if (path === "/dashboard" && currentJwt && loggedUser?.role !== "REP") {
        setPage("dashboard");
      } else if (path === "/rep" && currentJwt) {
        setPage("rep");
      } else if (path === "/settings" && currentJwt) {
        setPage("settings");
      } else if (path === "/" || path === "") {
        setPage("landing");
      }
    };
    window.addEventListener("popstate", handlePopState);
    return () => window.removeEventListener("popstate", handlePopState);
  }, []);

  // 1. Landing Page View (Public Root /)
  if (page === "landing") {
    return (
      <LandingPage
        onNavigate={navigateTo}
        isLoggedIn={!!token}
        currentUser={currentUser}
        onLogout={handleLogout}
      />
    );
  }

  // 2. Login View
  if (page === "login") {
    return <Login onLogin={handleLogin} onNavigate={navigateTo} />;
  }

  // 3. Register View
  if (page === "register") {
    return <Register onLogin={handleLogin} onNavigate={navigateTo} notify={notify} />;
  }

  // 4. Protected Authenticated Dashboard Views
  if (!token) {
    return <Login onLogin={handleLogin} onNavigate={navigateTo} />;
  }

  const effectiveRep = currentUser?.role === "REP" ? (currentUser.rep_id || "REP_01") : (selectedRep || "REP_02");

  return (
    <div className="app">
      <Sidebar
        page={page}
        selectedRep={effectiveRep}
        currentUser={currentUser}
        navigateTo={navigateTo}
        onLogout={handleLogout}
      />
      <main className="main">
        <Topbar
          page={page}
          rep={effectiveRep}
          hcp={selectedHcp}
          currentUser={currentUser}
          onNavigate={navigateTo}
        />

        {page === "dashboard" && currentUser?.role !== "REP" && (
          <Dashboard navigateTo={navigateTo} notify={notify} currentUser={currentUser} />
        )}
        {page === "rep" && (
          <RepDetail repId={effectiveRep} navigateTo={navigateTo} notify={notify} currentUser={currentUser} />
        )}
        {page === "hcps" && (
          <HcpList repId={effectiveRep} navigateTo={navigateTo} notify={notify} currentUser={currentUser} />
        )}
        {page === "whatif" && selectedHcp && (
          <WhatIfSimulation hcpId={selectedHcp} repId={effectiveRep} navigateTo={navigateTo} notify={notify} />
        )}
        {page === "coaching" && (
          <CoachingPlan repId={effectiveRep} navigateTo={navigateTo} notify={notify} currentUser={currentUser} />
        )}
        {page === "alerts" && (
          <SmartAlerts navigateTo={navigateTo} currentUser={currentUser} />
        )}
        {page === "settings" && (
          <Settings currentUser={currentUser} notify={notify} />
        )}
      </main>

      {toast && (
        <div className="toast">
          <Sparkles size={18} color="#38bdf8" />
          <span>{toast}</span>
        </div>
      )}
    </div>
  );
}

function Sidebar({ page, selectedRep, currentUser, navigateTo, onLogout }) {
  const role = currentUser?.role || "ADMIN";
  const displayName = currentUser?.display_name || currentUser?.username || "Regional Sales Ops";
  const initial = displayName[0]?.toUpperCase() || "M";

  return (
    <aside className="sidebar">
      <div className="brand" style={{ cursor: "pointer", padding: "12px 14px 18px" }} onClick={() => navigateTo("landing")} title="View Public Landing Page">
        <img
          src="/logo.png"
          alt="PharmaPulse"
          style={{ height: "30px", width: "auto", objectFit: "contain", display: "block" }}
        />
      </div>

      <div className="nav">
        {/* REP Navigation */}
        {role === "REP" && (
          <>
            <div className="navSection">My Sales Cockpit</div>

            <button
              className={`navItem ${page === "rep" ? "active" : ""}`}
              onClick={() => navigateTo("rep", { rep: currentUser.rep_id })}
            >
              <UserCheck size={17} />
              <span>My Performance</span>
            </button>

            <button
              className={`navItem ${page === "hcps" ? "active" : ""}`}
              onClick={() => navigateTo("hcps", { rep: currentUser.rep_id })}
            >
              <Users size={17} />
              <span>My HCP Portfolio</span>
            </button>

            <button
              className={`navItem ${page === "coaching" ? "active" : ""}`}
              onClick={() => navigateTo("coaching", { rep: currentUser.rep_id })}
            >
              <Target size={17} />
              <span>Plan Optimization</span>
            </button>

            <button
              className={`navItem ${page === "alerts" ? "active" : ""}`}
              onClick={() => navigateTo("alerts")}
            >
              <Bell size={17} />
              <span>Smart Alerts</span>
              <span className="badge">Active</span>
            </button>
          </>
        )}

        {/* MANAGER Navigation */}
        {role === "MANAGER" && (
          <>
            <div className="navSection">Team Operations</div>

            <button
              className={`navItem ${page === "dashboard" ? "active" : ""}`}
              onClick={() => navigateTo("dashboard")}
            >
              <LayoutDashboard size={17} />
              <span>Manager Dashboard</span>
            </button>

            <button
              className={`navItem ${page === "rep" ? "active" : ""}`}
              onClick={() => navigateTo("rep", { rep: selectedRep })}
            >
              <UserCheck size={17} />
              <span>Rep Performance</span>
            </button>

            <div className="navSection" style={{ marginTop: 12 }}>Analytics & Strategy</div>

            <button
              className={`navItem ${page === "hcps" ? "active" : ""}`}
              onClick={() => navigateTo("hcps", { rep: selectedRep })}
            >
              <Users size={17} />
              <span>Team HCP Analysis</span>
            </button>

            <button
              className={`navItem ${page === "coaching" ? "active" : ""}`}
              onClick={() => navigateTo("coaching", { rep: selectedRep })}
            >
              <Target size={17} />
              <span>Plan Optimization</span>
            </button>

            <button
              className={`navItem ${page === "alerts" ? "active" : ""}`}
              onClick={() => navigateTo("alerts")}
            >
              <Bell size={17} />
              <span>Smart Alerts</span>
              <span className="badge">Active</span>
            </button>
          </>
        )}

        {/* ADMIN Navigation */}
        {role === "ADMIN" && (
          <>
            <div className="navSection">Operations Views</div>

            <button
              className={`navItem ${page === "dashboard" ? "active" : ""}`}
              onClick={() => navigateTo("dashboard")}
            >
              <LayoutDashboard size={17} />
              <span>Admin Dashboard</span>
            </button>

            <button
              className={`navItem ${page === "rep" ? "active" : ""}`}
              onClick={() => navigateTo("rep", { rep: selectedRep || "REP_02" })}
            >
              <UserCheck size={17} />
              <span>Rep Performance</span>
            </button>

            <div className="navSection" style={{ marginTop: 12 }}>Analytics & Actions</div>

            <button
              className={`navItem ${page === "hcps" ? "active" : ""}`}
              onClick={() => navigateTo("hcps", { rep: selectedRep })}
            >
              <Users size={17} />
              <span>HCP Portfolio</span>
            </button>

            <button
              className={`navItem ${page === "coaching" ? "active" : ""}`}
              onClick={() => navigateTo("coaching", { rep: selectedRep || "REP_02" })}
            >
              <Target size={17} />
              <span>Plan Optimization</span>
            </button>

            <button
              className={`navItem ${page === "alerts" ? "active" : ""}`}
              onClick={() => navigateTo("alerts")}
            >
              <Bell size={17} />
              <span>Smart Alerts</span>
              <span className="badge">Active</span>
            </button>
          </>
        )}

        {/* Account & Preferences for all users */}
        <div className="navSection" style={{ marginTop: 12 }}>Account & Security</div>
        <button
          className={`navItem ${page === "settings" ? "active" : ""}`}
          onClick={() => navigateTo("settings")}
        >
          <SettingsIcon size={17} />
          <span>Settings</span>
        </button>

        {/* Public Portal link */}
        <div className="navSection" style={{ marginTop: 12 }}>Public Portal</div>
        <button
          className="navItem"
          onClick={() => navigateTo("landing")}
        >
          <Globe size={17} />
          <span>Landing Page</span>
        </button>
      </div>

      {/* Dynamic Profile Footer */}
      <div className="sideBottom">
        <div className="profile">
          <div className="avatar">{initial}</div>
          <div style={{ flex: 1, minWidth: 0, overflow: "hidden" }}>
            <b style={{ display: "block", textOverflow: "ellipsis", overflow: "hidden", whiteSpace: "nowrap" }}>
              {displayName}
            </b>
            <small style={{ color: "#38bdf8", fontWeight: 600 }}>
              {role === "ADMIN" && "Regional Sales Ops"}
              {role === "MANAGER" && `Manager · ${currentUser?.manager_id || currentUser?.username}`}
              {role === "REP" && `Sales Rep · ${currentUser?.rep_id || currentUser?.username}`}
            </small>
          </div>
          <button
            onClick={onLogout}
            title="Log Out"
            style={{ color: "#8da2be", padding: 4, display: "grid", placeItems: "center", cursor: "pointer", background: "none", border: "none" }}
          >
            <LogOut size={16} />
          </button>
        </div>
      </div>
    </aside>
  );
}

function Topbar({ page, rep, hcp, currentUser, onNavigate }) {
  const role = currentUser?.role || "ADMIN";
  let title = "Team Performance & Call-Plan Adherence Overview";
  let subtitle = "Manager View · Databricks Unity Catalog Connected";

  if (page === "settings") {
    title = "Account Settings & Security";
    subtitle = "Manage Credentials, Role Privileges & Session Security";
  } else if (role === "REP") {
    if (page === "rep") {
      title = `My Performance Cockpit: ${rep}`;
      subtitle = "Longitudinal Effectiveness, SHAP Drivers & Assigned HCP Matrix";
    } else if (page === "hcps") {
      title = `My HCP Panel: ${rep}`;
      subtitle = "Responsiveness Clusters & Priority Accounts";
    } else if (page === "whatif") {
      title = `Causal What-If Simulation: HCP ${hcp}`;
      subtitle = "Dynamic Call Pacing & Marginal Rx Yield Modeling";
    } else if (page === "coaching") {
      title = `My Optimized Plan & Rep Assistant Center: ${rep}`;
      subtitle = "Knapsack-Optimized Call Targets & Groq-Powered AI Guidance";
    } else if (page === "alerts") {
      title = "Smart Alerts · Account Health Flags";
      subtitle = "Prescription Risk & Opportunity Identification";
    }
  } else if (role === "MANAGER") {
    if (page === "dashboard") {
      title = `Manager Dashboard · ${currentUser?.display_name || currentUser?.username}`;
      subtitle = "Supervised Sales Rep Compliance, Rx Lift & Risk Diagnostics";
    } else if (page === "rep") {
      title = `Rep Performance Deep-Dive: ${rep}`;
      subtitle = "Longitudinal Effectiveness, SHAP Drivers & HCP Matrix";
    } else if (page === "hcps") {
      title = `HCP Portfolio Lens: ${rep ? `Assigned to ${rep}` : "Team HCPs"}`;
      subtitle = "Targeting & Responsiveness Cluster Profiles";
    } else if (page === "whatif") {
      title = `Causal What-If Simulation: HCP ${hcp}`;
      subtitle = "Dynamic Call Pacing & Marginal Rx Yield Modeling";
    } else if (page === "coaching") {
      title = `Plan Optimization & Rep Assistant Center: ${rep}`;
      subtitle = "Knapsack-Optimized Call Targets & Groq-Powered AI Assistant";
    } else if (page === "alerts") {
      title = "Smart Alerts · EffectivenessDNA Quadrants";
      subtitle = "4-Quadrant Portfolio Risk & Opportunity Flagging";
    }
  } else {
    if (page === "rep") {
      title = `Rep Performance Dashboard: ${rep}`;
      subtitle = "Longitudinal Effectiveness, SHAP Drivers & HCP Matrix";
    } else if (page === "hcps") {
      title = `HCP Portfolio Lens: ${rep ? `Assigned to ${rep}` : "All Providers"}`;
      subtitle = "Targeting & Responsiveness Cluster Profiles";
    } else if (page === "whatif") {
      title = `Causal What-If Simulation: HCP ${hcp}`;
      subtitle = "Dynamic Call Pacing & Marginal Rx Yield Modeling";
    } else if (page === "coaching") {
      title = `Plan Optimization & Rep Assistant Center: ${rep}`;
      subtitle = "Knapsack-Optimized Call Targets & Groq-Powered AI Assistant";
    } else if (page === "alerts") {
      title = "Smart Alerts · EffectivenessDNA Quadrants";
      subtitle = "4-Quadrant Portfolio Risk & Opportunity Flagging";
    }
  }

  const { theme, toggleTheme, isDark } = useTheme();

  return (
    <header className="topbar">
      <div className="crumb">
        <span style={{ color: "var(--blue)", cursor: "pointer" }} onClick={() => onNavigate("landing")}>
          PHARMAPULSE AI
        </span>
        <span>/</span>
        <span>{role === "REP" ? "FIELD REPRESENTATIVE COCKPIT" : role === "MANAGER" ? "TERRITORY SALES MANAGEMENT" : "COMMERCIAL SALES OPERATIONS"}</span>
      </div>
      <div className="titleRow">
        <div>
          <h1>{title}</h1>
          <p style={{ color: "var(--text-muted)", fontSize: 12, marginTop: 2 }}>{subtitle}</p>
        </div>

        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
          {/* Quick Theme Toggle */}
          <button
            className="themeToggleBtn"
            onClick={toggleTheme}
            title={`Switch to ${isDark ? "Light" : "Dark"} Mode (or customize in Settings)`}
            aria-label="Toggle Theme"
          >
            {isDark ? (
              <>
                <Sun size={14} color="var(--amber)" />
                <span>Light</span>
              </>
            ) : (
              <>
                <Moon size={14} color="var(--blue)" />
                <span>Dark</span>
              </>
            )}
          </button>

          {/* Settings Shortcut */}
          <button
            className="ghostBtn"
            onClick={() => onNavigate("settings")}
            title="Settings & Appearance"
            style={{ padding: "6px 12px", fontSize: 12 }}
          >
            <SettingsIcon size={14} />
            <span>Settings</span>
          </button>
        </div>
      </div>
    </header>
  );
}

createRoot(document.getElementById("root")).render(
  <ThemeProvider>
    <App />
  </ThemeProvider>
);
