import React, { useState, useRef, useEffect } from "react";
import { Info, X, HelpCircle, ArrowUpRight, Target } from "lucide-react";

export default function InfoTooltip({ def, title, what, how, interpretation, direction, sourceTable }) {
  const [open, setOpen] = useState(false);
  const containerRef = useRef(null);

  const infoData = def?.tooltip || {
    title: title || def?.name || "Metric Definition",
    what: what || def?.description || "",
    how: how || "",
    interpretation: interpretation || "",
    direction: direction || (def?.direction === "higher_is_better" ? "Higher is better" : "Target-driven"),
    sourceTable: sourceTable || def?.targetVariable || "",
  };

  useEffect(() => {
    if (!open) return;
    const handleKeyDown = (e) => {
      if (e.key === "Escape") setOpen(false);
    };
    const handleClickOutside = (e) => {
      if (containerRef.current && !containerRef.current.contains(e.target)) {
        setOpen(false);
      }
    };
    document.addEventListener("keydown", handleKeyDown);
    document.addEventListener("mousedown", handleClickOutside);
    return () => {
      document.removeEventListener("keydown", handleKeyDown);
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, [open]);

  return (
    <div
      ref={containerRef}
      style={{ position: "relative", display: "inline-flex", alignItems: "center" }}
      className="infoTooltipContainer"
    >
      <button
        type="button"
        className="infoTooltipBtn"
        onClick={(e) => {
          e.stopPropagation();
          setOpen(!open);
        }}
        aria-label={`Info about ${infoData.title}`}
        title={`Click for details about ${infoData.title}`}
        style={{
          background: "none",
          border: "none",
          padding: "2px 4px",
          color: "var(--text-dim)",
          cursor: "pointer",
          display: "inline-flex",
          alignItems: "center",
          borderRadius: 4,
          transition: "color 0.15s ease, transform 0.15s ease",
        }}
      >
        <Info size={14} className="infoIcon" />
      </button>

      {open && (
        <div
          className="infoTooltipPopover"
          onClick={(e) => e.stopPropagation()}
          style={{
            position: "absolute",
            top: "calc(100% + 8px)",
            right: -20,
            width: 290,
            maxWidth: "85vw",
            background: "var(--panel)",
            border: "1px solid var(--panel-border-bright)",
            borderRadius: 12,
            padding: "14px 16px",
            boxShadow: "0 14px 34px rgba(0, 0, 0, 0.35)",
            zIndex: 1000,
            color: "var(--text)",
            fontSize: 12,
            lineHeight: 1.5,
            backdropFilter: "blur(16px)",
            WebkitBackdropFilter: "blur(16px)",
            animation: "tooltipFadeIn 0.15s ease-out",
          }}
        >
          {/* Header */}
          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              marginBottom: 10,
              paddingBottom: 8,
              borderBottom: "1px solid var(--line)",
            }}
          >
            <div style={{ display: "flex", alignItems: "center", gap: 6, fontWeight: 700, fontSize: 12, color: "var(--blue)" }}>
              <HelpCircle size={14} />
              <span>{infoData.title}</span>
            </div>
            <button
              type="button"
              onClick={() => setOpen(false)}
              style={{
                background: "none",
                border: "none",
                color: "var(--text-muted)",
                cursor: "pointer",
                padding: 2,
                display: "grid",
                placeItems: "center",
                borderRadius: 4,
              }}
            >
              <X size={14} />
            </button>
          </div>

          {/* Body */}
          <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
            {infoData.what && (
              <div>
                <span style={{ fontSize: 10, fontWeight: 700, color: "var(--text-muted)", textTransform: "uppercase", letterSpacing: "0.04em", display: "block" }}>
                  What is it?
                </span>
                <p style={{ margin: "2px 0 0", color: "var(--text)", fontSize: 11.5 }}>{infoData.what}</p>
              </div>
            )}

            {infoData.how && (
              <div>
                <span style={{ fontSize: 10, fontWeight: 700, color: "var(--text-muted)", textTransform: "uppercase", letterSpacing: "0.04em", display: "block" }}>
                  How is it calculated?
                </span>
                <p style={{ margin: "2px 0 0", color: "var(--text-muted)", fontSize: 11 }}>{infoData.how}</p>
              </div>
            )}

            {infoData.interpretation && (
              <div>
                <span style={{ fontSize: 10, fontWeight: 700, color: "var(--text-muted)", textTransform: "uppercase", letterSpacing: "0.04em", display: "block" }}>
                  Interpretation
                </span>
                <p style={{ margin: "2px 0 0", color: "var(--text)", fontSize: 11.5 }}>{infoData.interpretation}</p>
              </div>
            )}

            {/* Footer badges */}
            <div
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                marginTop: 6,
                paddingTop: 8,
                borderTop: "1px solid var(--line)",
                fontSize: 10,
                color: "var(--text-dim)",
              }}
            >
              {infoData.direction && (
                <span style={{ display: "inline-flex", alignItems: "center", gap: 3, color: "var(--green)", fontWeight: 600 }}>
                  <ArrowUpRight size={12} /> {infoData.direction}
                </span>
              )}
              {infoData.sourceTable && (
                <span style={{ fontFamily: "var(--mono)", fontSize: 9.5, opacity: 0.8 }} title={infoData.sourceTable}>
                  {infoData.sourceTable.split(".").pop()}
                </span>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
