import React, { useEffect } from "react";
import {
  Award,
  GraduationCap,
  Server,
  Layout,
  FlaskConical,
  Database,
  BrainCircuit,
  Cpu,
  ShieldCheck,
  Layers,
  Sparkles,
  ArrowRight,
  Workflow,
  Network,
  Lock,
} from "lucide-react";
import "../styles/landing.css";

const MENTORS = [
  {
    name: "Mrs.Jaya Sudha P",
    role: "CTS Mentor",
    badge: "Industry Mentor",
    icon: Award,
    color: "#38bdf8",
    bgGradient: "linear-gradient(135deg, rgba(56, 189, 248, 0.15), rgba(37, 99, 235, 0.15))",
    iconBg: "rgba(56, 189, 248, 0.12)",
    iconBorder: "rgba(56, 189, 248, 0.3)",
    badgeBg: "rgba(56, 189, 248, 0.1)",
    badgeBorder: "rgba(56, 189, 248, 0.3)",
    badgeColor: "#38bdf8",
  },
  {
    name: "Mr. Sachin Adith",
    role: "College Mentor",
    badge: "Academic Mentor",
    icon: GraduationCap,
    color: "#a78bfa",
    bgGradient: "linear-gradient(135deg, rgba(167, 139, 250, 0.15), rgba(139, 92, 246, 0.15))",
    iconBg: "rgba(167, 139, 250, 0.12)",
    iconBorder: "rgba(167, 139, 250, 0.3)",
    badgeBg: "rgba(167, 139, 250, 0.1)",
    badgeBorder: "rgba(167, 139, 250, 0.3)",
    badgeColor: "#c084fc",
  },
];

const TEAM_MEMBERS = [
  {
    id: 1,
    name: "MEENAKSI SS",
    role: "Team Lead & Backend Developer",
    icon: Server,
    color: "#38bdf8",
    iconBg: "rgba(56, 189, 248, 0.12)",
    iconBorder: "rgba(56, 189, 248, 0.3)",
    tech: "FastAPI · Architecture",
  },
  {
    id: 2,
    name: "MEHANT",
    role: "Frontend Developer & Data Collection",
    icon: Layout,
    color: "#60a5fa",
    iconBg: "rgba(96, 165, 250, 0.12)",
    iconBorder: "rgba(96, 165, 250, 0.3)",
    tech: "React · UI Systems",
  },
  {
    id: 3,
    name: "MANISHA",
    role: "Data Research & Synthetic Data Engineer",
    icon: FlaskConical,
    color: "#22d3ee",
    iconBg: "rgba(34, 211, 238, 0.12)",
    iconBorder: "rgba(34, 211, 238, 0.3)",
    tech: "Research · Synthetic Data",
  },
  {
    id: 4,
    name: "MOGHANAPRIYA",
    role: "Databricks Data Engineer",
    icon: Database,
    color: "#a78bfa",
    iconBg: "rgba(167, 139, 250, 0.12)",
    iconBorder: "rgba(167, 139, 250, 0.3)",
    tech: "Databricks · Delta Lake",
  },
  {
    id: 5,
    name: "MAHISHA",
    role: "ML Engineer",
    icon: BrainCircuit,
    color: "#f472b6",
    iconBg: "rgba(244, 114, 182, 0.12)",
    iconBorder: "rgba(244, 114, 182, 0.3)",
    tech: "Causal ML · What-If",
  },
  {
    id: 6,
    name: "MEENAKSHI G",
    role: "ML Engineer",
    icon: Cpu,
    color: "#818cf8",
    iconBg: "rgba(129, 140, 248, 0.12)",
    iconBorder: "rgba(129, 140, 248, 0.3)",
    tech: "XGBoost · SHAP DNA",
  },
  {
    id: 7,
    name: "MATHAN",
    role: "IAM Engineer (Backend)",
    icon: ShieldCheck,
    color: "#34d399",
    iconBg: "rgba(52, 211, 153, 0.12)",
    iconBorder: "rgba(52, 211, 153, 0.3)",
    tech: "RBAC · JWT Security",
  },
  {
    id: 8,
    name: "MALLU",
    role: "Full-Stack Integration Engineer",
    icon: Layers,
    color: "#fb923c",
    iconBg: "rgba(251, 146, 60, 0.12)",
    iconBorder: "rgba(251, 146, 60, 0.3)",
    tech: "E2E · Cloud Integration",
  },
];

export default function LandingPage({ onNavigate, isAuthenticated }) {
  useEffect(() => {
    // 1. Intersection Observer for Scroll Reveal Animations
    const revealElements = document.querySelectorAll(".reveal");
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add("active");
          }
        });
      },
      { threshold: 0.15 }
    );

    revealElements.forEach((el) => observer.observe(el));

    // 2. Navbar on-scroll background transition
    const navbar = document.getElementById("navbar");
    const handleScroll = () => {
      if (navbar) {
        if (window.scrollY > 50) {
          navbar.classList.add("scrolled");
        } else {
          navbar.classList.remove("scrolled");
        }
      }
    };

    window.addEventListener("scroll", handleScroll);

    return () => {
      observer.disconnect();
      window.removeEventListener("scroll", handleScroll);
    };
  }, []);

  const scrollToSection = (id) => {
    const el = document.getElementById(id);
    if (el) {
      el.scrollIntoView({ behavior: "smooth" });
    }
  };

  const handleCtaClick = () => {
    if (isAuthenticated) {
      onNavigate("dashboard");
    } else {
      onNavigate("login");
    }
  };

  return (
    <div className="landing-wrapper">
      {/* ================= NAVBAR ================= */}
      <nav id="navbar" className="fixed top-0 left-0 w-full z-50">
        <div className="max-w-7xl mx-auto px-6 py-5 flex items-center justify-between">
          {/* Logo */}
          <a
            href="#"
            onClick={(e) => {
              e.preventDefault();
              window.scrollTo({ top: 0, behavior: "smooth" });
            }}
            style={{ textDecoration: "none", display: "flex", alignItems: "center" }}
          >
            <img src="/logo.png" alt="PharmaPulse" style={{ height: "40px", width: "auto", objectFit: "contain" }} />
          </a>

          {/* Navigation Links */}
          <div className="hidden md:flex items-center gap-8">
            <button
              onClick={() => scrollToSection("about")}
              className="nav-link"
            >
              About
            </button>

            <button
              onClick={() => scrollToSection("how-it-works")}
              className="nav-link"
            >
              How It Works
            </button>

            <button
              onClick={() => scrollToSection("solutions")}
              className="nav-link"
            >
              Solutions
            </button>

            <button
              onClick={() => scrollToSection("team")}
              className="nav-link"
            >
              Team
            </button>
          </div>

          {/* Login / Register */}
          <div className="flex items-center gap-4">
            {isAuthenticated ? (
              <button
                onClick={() => onNavigate("dashboard")}
                className="register-btn"
              >
                Go to Dashboard →
              </button>
            ) : (
              <>
                <button
                  onClick={() => onNavigate("login")}
                  className="login-link"
                >
                  Login
                </button>

                <button
                  onClick={() => onNavigate("register")}
                  className="register-btn"
                >
                  Register
                </button>
              </>
            )}
          </div>
        </div>
      </nav>

      {/* ================= HERO ================= */}
      <section className="hero min-h-screen relative overflow-hidden flex items-center">
        {/* Background */}
        <div className="hero-grid absolute inset-0"></div>
        <div className="hero-glow"></div>

        <div className="relative max-w-7xl mx-auto px-6 pt-40 pb-24 grid lg:grid-cols-2 gap-16 items-center w-full">
          {/* Hero Text */}
          <div className="reveal">
            <div className="hero-badge">
              <span className="status-dot"></span>
              AI-Powered Sales Effectiveness
            </div>

            <h1 className="hero-title">
              Turn Sales Data
              <br />
              Into{" "}
              <span className="gradient-text">
                Smarter Action.
              </span>
            </h1>

            <p className="hero-description">
              PharmaPulse connects sales activity, HCP behavior and prescription outcomes
              to help pharmaceutical teams make smarter, data-driven decisions.
            </p>

            <div className="flex flex-wrap gap-4 mt-10">
              <button onClick={handleCtaClick} className="primary-btn">
                Explore PharmaPulse →
              </button>
              <button
                onClick={() => scrollToSection("how-it-works")}
                className="secondary-btn"
              >
                See How It Works
              </button>
            </div>
          </div>

          {/* Hero Visual */}
          <div className="hero-visual reveal">
            <div className="central-orb">
              <div className="inner-orb">
                <span>AI</span>
                <small>INSIGHT ENGINE</small>
              </div>
            </div>

            {/* Floating cards */}
            <div className="floating-card card-one">
              <p>Call Impact</p>
              <strong>+18.6%</strong>
              <span>↑ Estimated Rx impact</span>
            </div>

            <div className="floating-card card-two">
              <p>HCP Response</p>
              <strong>87%</strong>
              <span>High responsiveness</span>
            </div>

            <div className="floating-card card-three">
              <p>Rep Effectiveness</p>
              <strong>
                92<span>/100</span>
              </strong>
              <div className="progress">
                <div></div>
              </div>
            </div>

            <div className="floating-card card-four">
              <p>Smart Alert</p>
              <strong>Critical Risk</strong>
              <span>Manager attention required</span>
            </div>
          </div>
        </div>

        {/* Scroll indicator */}
        <div className="scroll-indicator">
          <span>Scroll to explore</span>
          <div className="scroll-line"></div>
        </div>
      </section>

      {/* ================= ABOUT ================= */}
      <section id="about" className="section bg-card-pattern">
        <div className="max-w-7xl mx-auto px-6">
          <div className="text-center max-w-3xl mx-auto reveal">
            <p className="section-label">ABOUT PHARMAPULSE</p>
            <h2 className="section-title">
              Smarter targeting. Higher conversion.
            </h2>
            <p className="section-description mx-auto">
              Pharma commercial teams waste thousands of hours on misallocated
              field visits. PharmaPulse AI combines causal inference with
              prescriptive optimization to identify where each extra call creates
              true incremental prescription growth.
            </p>
          </div>

          <div className="grid md:grid-cols-3 gap-8 mt-16">
            <div className="info-card reveal">
              <div className="info-icon">01</div>
              <h3>Causal Inference</h3>
              <p>
                Estimate true incremental treatment effects per healthcare
                provider rather than relying on misleading historical
                correlations.
              </p>
            </div>

            <div className="info-card reveal">
              <div className="info-icon">02</div>
              <h3>Knapsack Optimization</h3>
              <p>
                Maximize territory-level prescription lift under strict monthly
                representative call capacity and physician access limits.
              </p>
            </div>

            <div className="info-card reveal">
              <div className="info-icon">03</div>
              <h3>LLM Field Coaching</h3>
              <p>
                Generate contextual Next-Best-Action guidance and objection
                playbooks grounded strictly in real ML drivers.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* ================= HOW IT WORKS ================= */}
      <section id="how-it-works" className="section">
        <div className="max-w-7xl mx-auto px-6">
          <div className="text-center max-w-2xl mx-auto reveal">
            <p className="section-label">HOW IT WORKS</p>
            <h2 className="section-title">From Data to Field Decisions</h2>
            <p className="section-description mx-auto">
              A continuous loop of measurement, modeling, and guided execution.
            </p>
          </div>

          <div className="workflow reveal">
            <div className="workflow-item">
              <div className="workflow-number">1</div>
              <h3>Ingest & Unify</h3>
              <p>Databricks Gold tables unify HCP profiles, Rx sales, and call history.</p>
            </div>

            <div className="workflow-line hidden md:block"></div>

            <div className="workflow-item">
              <div className="workflow-number">2</div>
              <h3>Estimate & Explain</h3>
              <p>XGBoost and SHAP model rep effectiveness and HCP responsiveness curves.</p>
            </div>

            <div className="workflow-line hidden md:block"></div>

            <div className="workflow-item">
              <div className="workflow-number">3</div>
              <h3>Optimize & Prescribe</h3>
              <p>Bounded knapsack generates mathematical call allocations.</p>
            </div>

            <div className="workflow-line hidden md:block"></div>

            <div className="workflow-item">
              <div className="workflow-number">4</div>
              <h3>Coach & Execute</h3>
              <p>LLM Rep Assistant delivers instant actionable field strategy.</p>
            </div>
          </div>
        </div>
      </section>

      {/* ================= SOLUTIONS ================= */}
      <section id="solutions" className="section bg-card-pattern">
        <div className="max-w-7xl mx-auto px-6">
          <div className="text-center max-w-2xl mx-auto reveal">
            <p className="section-label">SOLUTIONS</p>
            <h2 className="section-title">Built for Modern Commercial Teams</h2>
            <p className="section-description mx-auto">
              Tailored capabilities for operations leaders, managers, and field reps.
            </p>
          </div>

          <div className="grid md:grid-cols-3 gap-8 mt-16">
            <div className="solution-card reveal">
              <div className="icon-box purple">◈</div>
              <h3>Rep Cockpit</h3>
              <p>
                Longitudinal effectiveness tracking, SHAP performance drivers,
                and assigned provider matrix for sales representatives.
              </p>
            </div>

            <div className="solution-card reveal">
              <div className="icon-box cyan">◉</div>
              <h3>Causal What-If</h3>
              <p>
                Simulate marginal prescription yield per additional visit before
                finalizing territory call schedules.
              </p>
            </div>

            <div className="solution-card reveal">
              <div className="icon-box green">◎</div>
              <h3>Manager Oversight</h3>
              <p>
                Territory-level compliance monitoring, risk diagnostics, and
                supervised representative performance matrices.
              </p>
            </div>

            <div className="solution-card reveal">
              <div className="icon-box orange">≈</div>
              <h3>Call Optimization</h3>
              <p>
                Support smarter allocation of sales representative effort with
                bounded knapsack optimization.
              </p>
            </div>

            <div className="solution-card reveal">
              <div className="icon-box pink">!</div>
              <h3>Smart Alerts</h3>
              <p>
                Surface critical compliance risks and misallocated effort that
                require immediate manager attention.
              </p>
            </div>

            <div className="solution-card reveal">
              <div className="icon-box purple">✦</div>
              <h3>Rep Assistant</h3>
              <p>
                Groq-powered conversational AI coach delivering formatted
                Markdown priorities, action matrices, and HCP objection guidance.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* ================= TEAM & MENTORS ================= */}
      <section id="team" className="section">
        <div className="max-w-7xl mx-auto px-6">
          {/* Main Section Heading */}
          <div className="text-center max-w-3xl mx-auto reveal">
            <p className="section-label">TEAM & MENTORS</p>
            <h2 className="section-title">The people behind PharmaPulse AI.</h2>
            <p className="section-description mx-auto">
              A multidisciplinary team combining product design, data engineering, machine learning, backend systems, IAM, and full-stack integration to build PharmaPulse AI.
            </p>
          </div>

          {/* Mentors Subsection */}
          <div className="subsection-divider reveal">
            <div className="subsection-line"></div>
            <h3 className="subsection-heading">Mentors</h3>
            <div className="subsection-line"></div>
          </div>

          <div className="mentor-grid reveal">
            {MENTORS.map((mentor, idx) => {
              const IconComp = mentor.icon;
              return (
                <div key={idx} className="mentor-card">
                  <div
                    className="mentor-badge"
                    style={{
                      background: mentor.badgeBg,
                      border: `1px solid ${mentor.badgeBorder}`,
                      color: mentor.badgeColor,
                    }}
                  >
                    <Sparkles size={12} />
                    <span>{mentor.badge}</span>
                  </div>

                  <div
                    className="mentor-avatar-icon"
                    style={{
                      background: mentor.iconBg,
                      border: `1px solid ${mentor.iconBorder}`,
                      color: mentor.color,
                    }}
                  >
                    <IconComp size={36} />
                  </div>

                  <h3 className="mentor-name">{mentor.name}</h3>
                  <p className="mentor-role">{mentor.role}</p>
                </div>
              );
            })}
          </div>

          {/* Team Subsection */}
          <div className="subsection-divider reveal" style={{ marginTop: "70px" }}>
            <div className="subsection-line"></div>
            <h3 className="subsection-heading">Our Team</h3>
            <div className="subsection-line"></div>
          </div>

          <div className="team-grid">
            {TEAM_MEMBERS.map((member) => {
              const IconComp = member.icon;
              return (
                <div key={member.id} className="team-card reveal">
                  <div
                    className="team-icon-box"
                    style={{
                      background: member.iconBg,
                      border: `1px solid ${member.iconBorder}`,
                      color: member.color,
                    }}
                  >
                    <IconComp size={28} />
                  </div>

                  <div>
                    <h4 className="team-name">{member.name}</h4>
                    <p className="team-role">{member.role}</p>
                  </div>

                  <div className="team-tech-tag">{member.tech}</div>
                </div>
              );
            })}
          </div>

          {/* Work Visual Section: How the team builds PharmaPulse AI */}
          <div className="work-visual-box reveal">
            <div className="text-center max-w-2xl mx-auto">
              <p className="text-xs font-bold uppercase tracking-widest text-cyan-400 mb-2">
                SYSTEM ARCHITECTURE & PIPELINE
              </p>
              <h3 className="text-2xl md:text-3xl font-extrabold text-white">
                How the team builds PharmaPulse AI
              </h3>
              <p className="text-sm text-gray-400 mt-2">
                An integrated data-to-decision pipeline connecting Databricks Lakehouse to prescriptive AI field insights.
              </p>
            </div>

            <div className="arch-flow">
              {/* Node 1: Databricks */}
              <div className="arch-node">
                <div
                  className="arch-node-icon"
                  style={{
                    background: "rgba(167, 139, 250, 0.12)",
                    border: "1px solid rgba(167, 139, 250, 0.3)",
                    color: "#a78bfa",
                  }}
                >
                  <Database size={24} />
                </div>
                <h4 className="arch-node-title">Databricks</h4>
                <p className="arch-node-desc">Data Engineering & Medallion Tables</p>
              </div>

              {/* Node 2: ML & Analytics */}
              <div className="arch-node">
                <div
                  className="arch-node-icon"
                  style={{
                    background: "rgba(244, 114, 182, 0.12)",
                    border: "1px solid rgba(244, 114, 182, 0.3)",
                    color: "#f472b6",
                  }}
                >
                  <BrainCircuit size={24} />
                </div>
                <h4 className="arch-node-title">ML & Analytics</h4>
                <p className="arch-node-desc">Causal Yield, XGBoost & Knapsack</p>
              </div>

              {/* Node 3: FastAPI Backend + IAM */}
              <div className="arch-node">
                <div
                  className="arch-node-icon"
                  style={{
                    background: "rgba(56, 189, 248, 0.12)",
                    border: "1px solid rgba(56, 189, 248, 0.3)",
                    color: "#38bdf8",
                  }}
                >
                  <Server size={24} />
                </div>
                <h4 className="arch-node-title">FastAPI + IAM</h4>
                <p className="arch-node-desc">Role-Based Access Control & APIs</p>
              </div>

              {/* Node 4: React Frontend */}
              <div className="arch-node">
                <div
                  className="arch-node-icon"
                  style={{
                    background: "rgba(96, 165, 250, 0.12)",
                    border: "1px solid rgba(96, 165, 250, 0.3)",
                    color: "#60a5fa",
                  }}
                >
                  <Layout size={24} />
                </div>
                <h4 className="arch-node-title">React Frontend</h4>
                <p className="arch-node-desc">Vite, SWR Caching & Responsive UI</p>
              </div>

              {/* Node 5: PharmaPulse AI */}
              <div className="arch-node highlight">
                <div
                  className="arch-node-icon"
                  style={{
                    background: "rgba(34, 211, 238, 0.2)",
                    border: "1px solid #22d3ee",
                    color: "#22d3ee",
                  }}
                >
                  <Sparkles size={24} />
                </div>
                <h4 className="arch-node-title" style={{ color: "#38bdf8" }}>
                  PharmaPulse AI
                </h4>
                <p className="arch-node-desc" style={{ color: "#cbd5e1" }}>
                  Sales Insights & Rep Assistant
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ================= CTA ================= */}
      <section className="cta-section">
        <div className="max-w-4xl mx-auto px-6 text-center reveal">
          <p className="section-label">READY TO MAKE BETTER DECISIONS?</p>
          <h2 className="cta-title">
            Make every call <span className="gradient-text">count.</span>
          </h2>
          <p className="section-description mx-auto">
            Turn sales intelligence into meaningful action with PharmaPulse.
          </p>

          <button
            onClick={handleCtaClick}
            className="primary-btn inline-block mt-10"
          >
            Get Started →
          </button>
        </div>
      </section>

      {/* ================= FOOTER ================= */}
      <footer>
        <div className="max-w-7xl mx-auto px-6 py-10 flex flex-col md:flex-row justify-between gap-5 items-center">
          <div>
            <img src="/logo.png" alt="PharmaPulse" style={{ height: "30px", width: "auto", objectFit: "contain" }} />
            <p className="text-sm text-gray-500 mt-2">
              Intelligent sales effectiveness.
            </p>
          </div>

          <p className="text-sm text-gray-500">
            © 2026 PharmaPulse. All rights reserved.
          </p>
        </div>
      </footer>
    </div>
  );
}
