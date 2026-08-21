import json
from typing import List, Optional, Dict, Any
from fastapi import APIRouter, Depends, HTTPException, Query
from db import execute_query
from cache import get_cached, set_cached, clear_rep_cache
from auth import get_current_user, check_rep_authorization, UserMe
from models import (
    RepListItem,
    RepDetailResponse,
    DimRepMaster,
    XGBoostPrediction,
    ShapResult,
    ShapResponse,
    ShapItem,
    SmartAlert,
    RepHcpMatrixItem,
    OptimizationResult,
    LLMCoaching,
    ChatRequest,
    ChatResponse,
)
from llm_helper import (
    FEATURE_FRIENDLY_NAMES,
    generate_shap_business_explanation,
    generate_rep_coaching_chat,
)

router = APIRouter(prefix="/reps", tags=["Reps"])


def compute_rep_diagnosis(
    compliance: float,
    rx_growth_pct: float,
    predicted_score: float,
    crit_alerts: int,
    avg_causal: float,
    hcp_coverage: float,
) -> tuple[str, str, str, list[str], list[str], list[str], str]:
    """
    Transparent, multi-signal deterministic diagnosis layer.
    The numbers are the source of truth.
    Evaluates:
      1. Call-plan compliance (Target: 90%)
      2. Rx volume growth (%)
      3. HCP panel coverage (Target: 90%)
      4. Causal impact (Rx lift / call)
      5. Critical Risk HCP count
      6. XGBoost predicted effectiveness score
    Returns:
      (diagnosis_label, priority_level, summary_assessment, why_reasons, key_strengths, attention_areas, recommended_focus)
    """
    strengths: list[str] = []
    attention_areas: list[str] = []
    why: list[str] = []

    # 1. Evaluate Compliance (Target: 90%)
    if compliance >= 80.0:
        strengths.append(f"Year-to-date average call-plan compliance: {compliance:.1f}% (meets target: 90%)")
        why.append(f"Year-to-date average call-plan compliance is strong at {compliance:.1f}% against the 90% target.")
    elif compliance >= 60.0:
        why.append(f"Year-to-date average call-plan compliance is moderate at {compliance:.1f}% (target: 90%).")
        attention_areas.append(f"Year-to-date average call-plan compliance: {compliance:.1f}% vs 90% target")
    else:
        why.append(f"Year-to-date average call-plan compliance is low at {compliance:.1f}% (target: 90%).")
        attention_areas.append(f"Year-to-date average call-plan compliance: {compliance:.1f}% vs 90% target")

    # 2. Evaluate Rx Growth
    if rx_growth_pct > 5.0:
        strengths.append(f"Rx growth: +{rx_growth_pct:.1f}%")
        why.append(f"Rx growth is strong at +{rx_growth_pct:.1f}%.")
    elif rx_growth_pct >= 0.0:
        strengths.append(f"Rx growth: +{rx_growth_pct:.1f}% (stable)")
        why.append(f"Rx growth is moderate at +{rx_growth_pct:.1f}%.")
    else:
        attention_areas.append(f"Rx growth: {rx_growth_pct:.1f}% (declining)")
        why.append(f"Rx trend is declining with negative growth of {rx_growth_pct:.1f}%.")

    # 3. Evaluate Causal Impact
    if avg_causal > 0.0:
        strengths.append(f"Estimated causal impact: +{avg_causal:.2f} Rx per additional call")
        why.append(f"Positive marginal causal impact of +{avg_causal:.2f} Rx units per call.")
    else:
        attention_areas.append(f"Marginal causal impact: {avg_causal:.2f} Rx/call (low/negative return)")
        why.append(f"Average causal impact per call is low or negative ({avg_causal:.2f} Rx/call).")

    # 4. Evaluate HCP Panel Coverage (Target: 90%)
    if hcp_coverage >= 80.0:
        strengths.append(f"HCP panel coverage: {hcp_coverage:.1f}% (aligned with 90% target)")
    elif hcp_coverage >= 60.0:
        why.append(f"HCP panel coverage is moderate at {hcp_coverage:.1f}% (target: 90%).")
        attention_areas.append(f"HCP panel coverage: {hcp_coverage:.1f}% vs 90% target")
    else:
        why.append(f"HCP panel coverage is below target at {hcp_coverage:.1f}%.")
        attention_areas.append(f"HCP panel coverage: {hcp_coverage:.1f}% vs 90% target")

    # 5. Evaluate Critical Risk Alerts
    if crit_alerts > 0:
        attention_areas.append(f"Critical Risk HCPs: {crit_alerts} accounts flagged")
        why.append(f"{crit_alerts} HCPs are flagged as Critical Risk requiring immediate reallocation.")

    # DETERMINISTIC MULTI-SIGNAL CLASSIFICATION
    is_high_compliance = compliance >= 75.0
    is_low_compliance = compliance < 55.0
    is_strong_growth = rx_growth_pct > 5.0
    is_negative_growth = rx_growth_pct < 0.0
    is_positive_causal = avg_causal > 0.0
    is_low_coverage = hcp_coverage < 65.0
    is_high_coverage = hcp_coverage >= 75.0
    has_high_crit = crit_alerts >= 12

    if is_high_compliance and is_strong_growth and is_positive_causal and is_high_coverage and crit_alerts <= 5:
        diagnosis = "High Performer"
        priority = "Low"
        summary = "Consistently exceeding targets with high compliance, broad panel coverage, and strong causal prescription lift."
        recommended_focus = "Maintain cadence on top-tier accounts while exploring incremental high-responsiveness HCP opportunities."

    elif is_low_compliance and (is_strong_growth or is_positive_causal):
        diagnosis = "Performance Needs Attention"
        priority = "High"
        summary = "Strong prescription growth and positive causal impact indicate good commercial potential, but execution metrics remain below target."
        recommended_focus = "Improve call-plan execution and HCP coverage, prioritizing the Critical Risk HCPs most likely to benefit from additional engagement."

    elif is_low_compliance and is_negative_growth:
        diagnosis = "At Risk"
        priority = "Critical"
        summary = "Severe call-plan compliance deficit combined with declining prescription growth requires urgent intervention."
        recommended_focus = "Conduct immediate field ride-along, reset weekly call targets, and triage deteriorating HCP accounts."

    elif not is_positive_causal and is_high_compliance:
        diagnosis = "Targeting Issue"
        priority = "High"
        summary = "High call-plan compliance but low or negative marginal causal returns indicate effort is misallocated to non-responsive accounts."
        recommended_focus = "Reallocate call capacity away from saturated HCPs toward high-responsiveness opportunities."

    elif is_low_coverage or has_high_crit or compliance < 60.0:
        diagnosis = "Performance Needs Attention"
        priority = "High"
        summary = "Suboptimal execution and unengaged priority accounts present territory vulnerability despite baseline activity."
        recommended_focus = "Expand HCP panel coverage and resolve critical risk account alerts through targeted knapsack call allocation."

    elif compliance >= 60.0 and rx_growth_pct >= 0.0 and crit_alerts <= 10:
        diagnosis = "Performing Well"
        priority = "Moderate"
        summary = "Stable performance aligned with call plans, with opportunities for incremental targeting optimization."
        recommended_focus = "Continue adhering to optimized call plans and fine-tune engagement timing for key prescribers."

    else:
        diagnosis = "Needs Coaching"
        priority = "Moderate"
        summary = "Mixed performance indicators suggest targeted coaching will help unlock higher sales productivity."
        recommended_focus = "Focus coaching sessions on call frequency optimization and overcoming prescriber engagement barriers."

    return diagnosis, priority, summary, why, strengths, attention_areas, recommended_focus



@router.get("", response_model=List[RepListItem])
def list_reps(current_user: UserMe = Depends(get_current_user)):
    cache_key = f"reps:list:{current_user.role}:{current_user.username}"
    cached = get_cached(cache_key)
    if cached is not None:
        return cached

    query = """
    WITH latest_month AS (
        SELECT MAX(month_year) AS max_m FROM pharma_sales.gold.gold_rep_month_summary
    ),
    latest_gold AS (
    SELECT 
        s.rep_id,
        SUM(s.total_recommended_calls) AS total_recommended_calls,
        SUM(s.total_actual_calls) AS total_actual_calls,
        AVG(s.avg_compliance_pct) AS compliance_pct,
        SUM(s.total_current_month_rx) AS total_current_month_rx,
        SUM(s.total_rx_growth) AS total_rx_growth,
        (SUM(s.total_rx_growth) * 100.0 / NULLIF(SUM(s.total_current_month_rx) - SUM(s.total_rx_growth), 0)) AS rx_growth_pct,
        AVG(s.hcp_coverage_pct) AS hcp_coverage_pct
    FROM pharma_sales.gold.gold_rep_month_summary s
    GROUP BY s.rep_id
    ),
    latest_pred AS (
        SELECT rep_id, predicted_effectiveness_score
        FROM (
            SELECT rep_id, predicted_effectiveness_score,
                    ROW_NUMBER() OVER(PARTITION BY rep_id ORDER BY month_year DESC, model_run_timestamp DESC) as rn
            FROM pharma_sales.ml.xgboost_predictions
        ) WHERE rn = 1
    ),
    alert_counts AS (
        SELECT 
            rep_id,
            COUNT(*) AS total_alerts,
            SUM(CASE WHEN LOWER(primary_alert_category) LIKE '%critical%' THEN 1 ELSE 0 END) AS critical_alerts
        FROM pharma_sales.ml.smart_alerts
        GROUP BY rep_id
    ),
    rep_territory AS (
        SELECT rep_id, territory
        FROM (
            SELECT rep_id, territory, COUNT(*) as cnt,
                    ROW_NUMBER() OVER(PARTITION BY rep_id ORDER BY COUNT(*) DESC) as rn
            FROM pharma_sales.gold.dim_hcp_profile
            WHERE is_current = true AND territory IS NOT NULL
            GROUP BY rep_id, territory
        ) WHERE rn = 1
    ),
    priority_cov AS (
        SELECT 
            rep_id,
            (SUM(CASE WHEN actual_calls > 0 THEN 1 ELSE 0 END) * 100.0 / NULLIF(COUNT(*), 0)) as priority_hcp_coverage_pct
        FROM pharma_sales.gold.gold_hcp_rep_month_features
        WHERE month_year = (SELECT MAX(month_year) FROM pharma_sales.gold.gold_hcp_rep_month_features)
          AND (priority_class IN ('High', 'Tier 1', 'Priority A') OR priority_score >= 50)
        GROUP BY rep_id
    ),
    recent_trend AS (
        SELECT 
            rep_id,
            AVG(CASE WHEN rn <= 3 THEN total_rx_growth END) as recent_avg_growth,
            AVG(CASE WHEN rn > 3 AND rn <= 6 THEN total_rx_growth END) as prior_avg_growth
        FROM (
            SELECT rep_id, total_rx_growth,
                    ROW_NUMBER() OVER(PARTITION BY rep_id ORDER BY year DESC, month DESC) as rn
            FROM pharma_sales.gold.gold_rep_month_summary
        )
        GROUP BY rep_id
    )
    SELECT 
        r.rep_id,
        r.rep_name,
        r.manager,
        t.territory,
        r.sales_team,
        r.experience_years,
        r.monthly_call_capacity,
        p.predicted_effectiveness_score,
        g.compliance_pct,
        g.total_recommended_calls,
        g.total_actual_calls,
        g.total_current_month_rx,
        g.total_rx_growth,
        g.rx_growth_pct,
        CASE 
            WHEN tr.recent_avg_growth > tr.prior_avg_growth + 50 THEN 'Improving'
            WHEN tr.recent_avg_growth < tr.prior_avg_growth - 50 THEN 'Declining'
            ELSE 'Stable'
        END AS rx_trend,
        g.hcp_coverage_pct,
        COALESCE(pc.priority_hcp_coverage_pct, g.hcp_coverage_pct) as priority_hcp_coverage_pct,
        COALESCE(a.total_alerts, 0) AS total_alerts,
        COALESCE(a.critical_alerts, 0) AS critical_alerts
    FROM pharma_sales.gold.dim_rep_master r
    LEFT JOIN rep_territory t ON r.rep_id = t.rep_id
    LEFT JOIN latest_gold g ON r.rep_id = g.rep_id
    LEFT JOIN latest_pred p ON r.rep_id = p.rep_id
    LEFT JOIN alert_counts a ON r.rep_id = a.rep_id
    LEFT JOIN priority_cov pc ON r.rep_id = pc.rep_id
    LEFT JOIN recent_trend tr ON r.rep_id = tr.rep_id
    WHERE r.is_current = true
    ORDER BY r.rep_id ASC
    """
    rows = execute_query(query)

    enriched_reps = []
    for r in rows:
        comp = float(r.get("compliance_pct") or 0.0)
        rx_g = float(r.get("rx_growth_pct") or 0.0)
        score = float(r.get("predicted_effectiveness_score") or 0.0)
        crit = int(r.get("critical_alerts") or 0)
        hcp_cov = float(r.get("priority_hcp_coverage_pct") or 0.0)

        diag, prio, _, _, _, _, _ = compute_rep_diagnosis(
            compliance=comp,
            rx_growth_pct=rx_g,
            predicted_score=score,
            crit_alerts=crit,
            avg_causal=0.0,
            hcp_coverage=hcp_cov,
        )

        item = dict(r)
        item["diagnosis"] = diag
        item["priority"] = prio
        enriched_reps.append(item)

    # Role-based filtering
    if current_user.role == "REP":
        clean_user_rep = (current_user.rep_id or "").strip().upper()
        enriched_reps = [r for r in enriched_reps if (r.get("rep_id") or "").strip().upper() == clean_user_rep]
        if not enriched_reps and clean_user_rep:
            enriched_reps = [{
                "rep_id": clean_user_rep,
                "rep_name": current_user.display_name or current_user.username or clean_user_rep,
                "manager": current_user.manager_id,
                "sales_team": "Unassigned",
                "experience_years": 0.0,
                "monthly_call_capacity": 100,
                "predicted_effectiveness_score": 0.0,
                "avg_actual_calls": 0,
                "avg_compliance_pct": 0.0,
                "actual_avg_rx_growth_pct": 0.0,
                "total_alerts": 0,
                "critical_alerts": 0,
                "priority_hcp_coverage_pct": 0.0,
                "diagnosis": "Onboarding",
                "priority": "Low",
            }]
    elif current_user.role == "MANAGER":
        from auth import get_manager_rep_ids
        mgr_reps = get_manager_rep_ids(current_user)
        mgr_name = (current_user.manager_id or "").strip().lower()
        mgr_display = (current_user.display_name or "").strip().lower()
        mgr_user = (current_user.username or "").strip().lower().replace(" ", "_")
        enriched_reps = [
            r for r in enriched_reps
            if (r.get("rep_id") or "").strip().upper() in mgr_reps
            or (r.get("manager") or "").strip().lower() == mgr_name
            or (r.get("manager") or "").strip().lower() == mgr_display
            or mgr_user in (r.get("manager") or "").strip().lower().replace(" ", "_")
        ]

    set_cached(cache_key, enriched_reps)
    return enriched_reps


@router.get("/{rep_id}", response_model=RepDetailResponse)
def get_rep_detail(rep_id: str, current_user: UserMe = Depends(get_current_user)):
    check_rep_authorization(rep_id, current_user)

    cache_key = f"rep:{rep_id}:detail"
    cached = get_cached(cache_key)
    if cached is not None:
        return cached

    profile_query = """
    SELECT rep_sk, rep_id, rep_name, manager, sales_team, experience_years,
           monthly_call_capacity, valid_from, valid_to, is_current
    FROM pharma_sales.gold.dim_rep_master
    WHERE rep_id = :rep_id AND is_current = true
    """
    profiles = execute_query(profile_query, {"rep_id": rep_id})
    if profiles:
        rep_profile = profiles[0]
    else:
        # Check users.db for newly registered Rep identity
        import sqlite3
        from auth import DB_PATH
        conn = sqlite3.connect(DB_PATH)
        c = conn.cursor()
        c.execute("SELECT display_name, manager_id FROM users WHERE UPPER(rep_id) = ? LIMIT 1", (rep_id.strip().upper(),))
        user_row = c.fetchone()
        conn.close()
        
        rep_name = user_row[0] if user_row and user_row[0] else (current_user.display_name or rep_id)
        mgr_name = user_row[1] if user_row else None
        
        rep_profile = {
            "rep_sk": 0,
            "rep_id": rep_id,
            "rep_name": rep_name,
            "manager": mgr_name,
            "sales_team": "Unassigned",
            "experience_years": 0.0,
            "monthly_call_capacity": 100,
            "valid_from": "2026-01-01",
            "valid_to": None,
            "is_current": True,
        }

    # Get primary territory
    terr_query = """
    SELECT territory
    FROM pharma_sales.gold.dim_hcp_profile
    WHERE rep_id = :rep_id AND is_current = true AND territory IS NOT NULL
    GROUP BY territory
    ORDER BY COUNT(*) DESC
    LIMIT 1
    """
    terr_res = execute_query(terr_query, {"rep_id": rep_id})
    territory = terr_res[0].get("territory") if terr_res else "Unassigned Territory"

    # Latest XGBoost effectiveness
    pred_query = """
    SELECT rep_id, month_year, actual_avg_rx_growth_pct, predicted_effectiveness_score,
           avg_actual_calls, avg_compliance_pct, avg_engagement_success_rate,
           avg_days_since_last_call, n_hcps, avg_priority_score, experience_years,
           monthly_call_capacity, month, pct_high_responsiveness,
           pct_medium_responsiveness, pct_low_responsiveness, model_run_timestamp
    FROM pharma_sales.ml.xgboost_predictions
    WHERE rep_id = :rep_id
    ORDER BY month_year DESC, model_run_timestamp DESC
    LIMIT 1
    """
    preds = execute_query(pred_query, {"rep_id": rep_id})
    if preds:
        latest_pred = preds[0]
    else:
        latest_pred = {
            "rep_id": rep_id,
            "month_year": "2026-01",
            "actual_avg_rx_growth_pct": 0.0,
            "predicted_effectiveness_score": 0.0,
            "avg_actual_calls": 0,
            "avg_compliance_pct": 0.0,
            "avg_engagement_success_rate": 0.0,
            "avg_days_since_last_call": 0,
            "n_hcps": 0,
            "avg_priority_score": 0.0,
            "experience_years": 0.0,
            "monthly_call_capacity": 100,
            "month": 1,
            "pct_high_responsiveness": 0.0,
            "pct_medium_responsiveness": 0.0,
            "pct_low_responsiveness": 0.0,
            "model_run_timestamp": "2026-01-01T00:00:00",
        }

    # Full historical summary (all 12 months in ASC order for charts)
    history_query = """
    SELECT s.*,
           (s.total_rx_growth * 100.0 / NULLIF(s.total_current_month_rx - s.total_rx_growth, 0)) AS rx_growth_pct,
           GREATEST(0, s.total_recommended_calls - s.total_actual_calls) AS missed_calls
    FROM pharma_sales.gold.gold_rep_month_summary s
    WHERE s.rep_id = :rep_id
    ORDER BY s.year ASC, s.month ASC
    """
    history = execute_query(history_query, {"rep_id": rep_id})

    # Full XGBoost effectiveness history (all 12 months in ASC order)
    xgb_history_query = """
    SELECT rep_id, month_year, predicted_effectiveness_score, actual_avg_rx_growth_pct, avg_compliance_pct
    FROM pharma_sales.ml.xgboost_predictions
    WHERE rep_id = :rep_id
    ORDER BY month_year ASC
    """
    xgb_history = execute_query(xgb_history_query, {"rep_id": rep_id})

    # Causal average
    causal_query = """
    SELECT AVG(rep_avg_treatment_effect) AS rep_avg_effect
    FROM pharma_sales.ml.causal_effects
    WHERE rep_id = :rep_id
    """
    causal_res = execute_query(causal_query, {"rep_id": rep_id})
    avg_causal = causal_res[0].get("rep_avg_effect") if causal_res else 0.0

    # Top SHAP factors (latest month)
    shap_query = """
    SELECT rep_id, month_year, feature_name, feature_value, shap_value,
           abs_shap_value, rank_within_row, base_value, predicted_effectiveness_score,
           actual_avg_rx_growth_pct, model_run_timestamp
    FROM pharma_sales.ml.shap_results
    WHERE rep_id = :rep_id
      AND month_year = (SELECT MAX(month_year) FROM pharma_sales.ml.shap_results WHERE rep_id = :rep_id)
    ORDER BY rank_within_row ASC
    LIMIT 10
    """
    top_shap = execute_query(shap_query, {"rep_id": rep_id})

    # Smart Alerts
    alerts_query = """
    SELECT hcp_id, rep_id, territory, responsiveness_label, compliance_pct,
           compliance_missing_flag, marginal_effect_per_call, current_calls,
           recommended_calls, allocated_calls, recommendation,
           primary_alert_category, never_engaged_flag, capacity_constrained_flag,
           alert_rationale, model_run_timestamp
    FROM pharma_sales.ml.smart_alerts
    WHERE rep_id = :rep_id
    ORDER BY 
        CASE 
            WHEN primary_alert_category = 'Critical Risk' THEN 1
            WHEN primary_alert_category = 'Missed Opportunity' THEN 2
            WHEN primary_alert_category = 'Misallocated Effort' THEN 3
            ELSE 4
        END ASC,
        marginal_effect_per_call DESC
    """
    alerts = execute_query(alerts_query, {"rep_id": rep_id})

    # Priority HCP coverage
    priority_cov_query = """
    SELECT 
        (SUM(CASE WHEN actual_calls > 0 THEN 1 ELSE 0 END) * 100.0 / NULLIF(COUNT(*), 0)) as priority_hcp_coverage_pct
    FROM pharma_sales.gold.gold_hcp_rep_month_features
    WHERE rep_id = :rep_id
      AND month_year = (SELECT MAX(month_year) FROM pharma_sales.gold.gold_hcp_rep_month_features WHERE rep_id = :rep_id)
      AND (priority_class IN ('High', 'Tier 1', 'Priority A') OR priority_score >= 50)
    """
    pcov_res = execute_query(priority_cov_query, {"rep_id": rep_id})
    priority_cov = pcov_res[0].get("priority_hcp_coverage_pct") if pcov_res else 0.0

    # Available historical months
    avail_months_res = execute_query(
        "SELECT DISTINCT month_year FROM pharma_sales.gold.gold_rep_month_summary WHERE rep_id = :rep_id ORDER BY month_year DESC",
        {"rep_id": rep_id},
    )
    available_months = [r["month_year"] for r in avail_months_res]

    # Compute diagnosis & reasons
    if history:
        comp_val = sum(h.get("avg_compliance_pct") or 0 for h in history) / len(history)
        latest_hist = history[-1]
        rx_val = latest_hist.get("rx_growth_pct")
        score_val = latest_pred.get("predicted_effectiveness_score") if latest_pred else 0.0
        cov_val = latest_hist.get("hcp_coverage_pct")
        comp = float(comp_val or 0.0)
        rx_g = float(rx_val or 0.0)
        score = float(score_val or 0.0)
        crit_count = sum(1 for a in alerts if "critical" in (a.get("primary_alert_category") or "").lower())
        hcp_cov = float(cov_val or 0.0)
        diag, _, diag_summary, why_reasons, key_strengths, attention_areas, rec_focus = compute_rep_diagnosis(
            compliance=comp,
            rx_growth_pct=rx_g,
            predicted_score=score,
            crit_alerts=crit_count,
            avg_causal=float(avg_causal or 0.0),
            hcp_coverage=hcp_cov,
        )
    else:
        diag = "Onboarding"
        diag_summary = "Newly onboarded sales representative - baseline metrics will accumulate with active HCP engagements."
        why_reasons = ["Newly onboarded sales representative - baseline metrics will accumulate with active HCP engagements."]
        key_strengths = ["Newly onboarded profile established"]
        attention_areas = ["Awaiting initial activity cycle to populate territory analytics"]
        rec_focus = "Initiate contact with high-priority assigned HCP accounts."
        hcp_cov = 0.0

    res = {
        "profile": rep_profile,
        "territory": territory,
        "latest_effectiveness": latest_pred,
        "summary_history": history,
        "effectiveness_history": xgb_history,
        "avg_causal_impact": avg_causal,
        "priority_hcp_coverage_pct": priority_cov or hcp_cov,
        "top_shap_factors": top_shap,
        "alerts": alerts,
        "diagnosis": diag,
        "diagnosis_summary": diag_summary,
        "why_reasons": why_reasons,
        "key_strengths": key_strengths,
        "attention_areas": attention_areas,
        "recommended_focus": rec_focus,
        "performance_class": diag,
        "available_months": available_months,
    }
    set_cached(cache_key, res)
    return res


@router.get("/{rep_id}/shap", response_model=ShapResponse)
def get_rep_shap(
    rep_id: str,
    month_year: Optional[str] = Query(None),
    current_user: UserMe = Depends(get_current_user),
):
    check_rep_authorization(rep_id, current_user)

    cache_key = f"rep:{rep_id}:shap:{month_year or 'latest'}"
    cached = get_cached(cache_key)
    if cached is not None:
        return cached

    avail_months_res = execute_query(
        "SELECT DISTINCT month_year FROM pharma_sales.ml.shap_results WHERE rep_id = :rep_id ORDER BY month_year DESC",
        {"rep_id": rep_id},
    )
    available_months = [r["month_year"] for r in avail_months_res]

    target_month = month_year
    if not target_month or target_month not in available_months:
        target_month = available_months[0] if available_months else "2026-01"

    query = """
    SELECT rep_id, month_year, feature_name, feature_value, shap_value,
           abs_shap_value, rank_within_row, base_value, predicted_effectiveness_score,
           actual_avg_rx_growth_pct
    FROM pharma_sales.ml.shap_results
    WHERE rep_id = :rep_id
      AND month_year = :month_year
    ORDER BY ABS(shap_value) DESC
    """
    rows = execute_query(query, {"rep_id": rep_id, "month_year": target_month})
    if not rows:
        empty_shap = ShapResponse(
            rep_id=rep_id,
            month_year=target_month,
            base_value=0.0,
            predicted_score=0.0,
            business_explanation="No historical feature contribution data available yet. SHAP drivers will populate after initial model run.",
            key_drivers=[],
            features=[],
            available_months=available_months,
        )
        set_cached(cache_key, empty_shap)
        return empty_shap

    # Fetch context metrics for the same month
    context_query = """
    SELECT avg_compliance_pct, actual_avg_rx_growth_pct, predicted_effectiveness_score
    FROM pharma_sales.ml.xgboost_predictions
    WHERE rep_id = :rep_id AND month_year = :month_year
    LIMIT 1
    """
    ctx_res = execute_query(context_query, {"rep_id": rep_id, "month_year": target_month})
    ctx = ctx_res[0] if ctx_res else {}

    base_val = rows[0].get("base_value")
    pred_score = rows[0].get("predicted_effectiveness_score")

    # Build structured features
    features: List[ShapItem] = []
    for r in rows:
        val = float(r.get("shap_value") or 0.0)
        fname = r["feature_name"]
        features.append(
            ShapItem(
                feature_name=fname,
                feature_label=FEATURE_FRIENDLY_NAMES.get(fname, fname.replace("_", " ").title()),
                feature_value=r.get("feature_value"),
                shap_value=val,
                abs_shap_value=abs(val),
                rank_within_row=r.get("rank_within_row"),
                base_value=base_val,
                direction="positive" if val >= 0 else "negative",
            )
        )

    # Key drivers text
    key_drivers = [
        f"{f.feature_label} ({'+' if f.shap_value > 0 else ''}{f.shap_value:.2f})"
        for f in features[:3]
    ]

    # Generate business explanation narrative
    explanation = generate_shap_business_explanation(
        rep_id=rep_id,
        month_year=target_month,
        effectiveness_score=float(pred_score or 0.0),
        shap_rows=rows,
        metrics_context={
            "compliance_pct": ctx.get("avg_compliance_pct"),
            "rx_growth_pct": ctx.get("actual_avg_rx_growth_pct"),
        },
    )

    shap_response = ShapResponse(
        rep_id=rep_id,
        month_year=target_month,
        base_value=base_val,
        predicted_score=pred_score,
        business_explanation=explanation,
        key_drivers=key_drivers,
        features=features,
        available_months=available_months,
    )
    set_cached(cache_key, shap_response)
    return shap_response


@router.get("/{rep_id}/hcp-matrix", response_model=List[RepHcpMatrixItem])
def get_rep_hcp_matrix(rep_id: str, current_user: UserMe = Depends(get_current_user)):
    check_rep_authorization(rep_id, current_user)

    cache_key = f"rep:{rep_id}:hcp-matrix"
    cached = get_cached(cache_key)
    if cached is not None:
        return cached

    query = """
    SELECT 
        p.hcp_id,
        CONCAT(p.first_name, ' ', p.last_name) AS hcp_name,
        p.specialty,
        p.segment,
        p.territory,
        COALESCE(c.responsiveness_label, 'Medium responsiveness') AS responsiveness_label,
        COALESCE(a.compliance_pct, o.current_calls * 100.0 / NULLIF(o.recommended_calls, 0), 50.0) AS compliance_pct,
        COALESCE(o.marginal_effect_per_call, a.marginal_effect_per_call, 0.0) AS marginal_effect_per_call,
        COALESCE(o.current_calls, a.current_calls, 0) AS current_calls,
        COALESCE(o.allocated_calls, a.allocated_calls, 0) AS allocated_calls,
        COALESCE(o.recommended_calls, a.recommended_calls, 0) AS recommended_calls,
        COALESCE(o.recommendation, a.recommendation, 'maintain') AS recommendation,
        COALESCE(a.primary_alert_category, 'On Track') AS primary_alert_category,
        a.alert_rationale,
        o.current_rx,
        o.estimated_rx_impact
    FROM pharma_sales.gold.dim_hcp_profile p
    LEFT JOIN pharma_sales.ml.hcp_clusters c ON p.hcp_id = c.hcp_id
    LEFT JOIN pharma_sales.ml.optimization_results o ON p.hcp_id = o.hcp_id
    LEFT JOIN pharma_sales.ml.smart_alerts a ON p.hcp_id = a.hcp_id
    WHERE p.rep_id = :rep_id AND p.is_current = true
    ORDER BY o.estimated_rx_impact DESC
    """
    rows = execute_query(query, {"rep_id": rep_id})

    items = []
    for r in rows:
        comp = float(r.get("compliance_pct") or 0.0)
        effect = float(r.get("marginal_effect_per_call") or 0.0)

        # Determine quadrant strictly from 08_smart_alerts logic
        if comp < 50.0 and effect <= 0.0:
            quadrant = "Critical Risk"
        elif comp >= 50.0 and effect <= 0.0:
            quadrant = "Misallocated Effort"
        elif comp < 50.0 and effect > 0.0:
            quadrant = "Missed Opportunity"
        else:
            quadrant = "On Track"

        # Use alert category if available, otherwise quadrant
        alert_cat = r.get("primary_alert_category") or quadrant

        item = dict(r)
        item["quadrant"] = quadrant
        item["primary_alert_category"] = alert_cat
        items.append(RepHcpMatrixItem(**item))

    set_cached(cache_key, items)
    return items


@router.get("/{rep_id}/optimization", response_model=List[OptimizationResult])
def get_rep_optimization(rep_id: str, current_user: UserMe = Depends(get_current_user)):
    check_rep_authorization(rep_id, current_user)

    cache_key = f"rep:{rep_id}:optimization"
    cached = get_cached(cache_key)
    if cached is not None:
        return cached

    query = """
    SELECT hcp_id, rep_id, territory, responsiveness_label, current_calls,
           current_rx, marginal_effect_per_call, recommended_calls, max_cap_per_hcp,
           monthly_call_capacity, allocated_calls, unused_capacity,
           estimated_rx_impact, recommendation, model_run_timestamp
    FROM pharma_sales.ml.optimization_results
    WHERE rep_id = :rep_id
    ORDER BY estimated_rx_impact DESC
    """
    rows = execute_query(query, {"rep_id": rep_id})
    set_cached(cache_key, rows)
    return rows


@router.get("/{rep_id}/coaching", response_model=LLMCoaching)
def get_rep_coaching(rep_id: str, current_user: UserMe = Depends(get_current_user)):
    check_rep_authorization(rep_id, current_user)

    cache_key = f"rep:{rep_id}:coaching"
    cached = get_cached(cache_key)
    if cached is not None:
        return cached

    query = """
    SELECT rep_id, month_year, effectiveness_score, n_critical_risk,
           n_missed_opportunity, n_misallocated_effort, n_on_track, top_factors_json,
           recommend_increase_json, recommend_reduce_json, coaching_text, used_llm,
           llm_error, model_used, generated_at
    FROM pharma_sales.ml.llm_coaching
    WHERE rep_id = :rep_id
    ORDER BY month_year DESC, generated_at DESC
    LIMIT 1
    """
    rows = execute_query(query, {"rep_id": rep_id})
    if not rows:
        empty_coaching = {
            "rep_id": rep_id,
            "month_year": "2026-01",
            "effectiveness_score": 0.0,
            "n_critical_risk": 0,
            "n_missed_opportunity": 0,
            "n_misallocated_effort": 0,
            "n_on_track": 0,
            "top_factors_json": "[]",
            "recommend_increase_json": "[]",
            "recommend_reduce_json": "[]",
            "coaching_text": "No performance data available yet. Actionable AI coaching insights will be generated after initial field interactions.",
            "used_llm": False,
            "llm_error": None,
            "model_used": "system-default",
            "generated_at": "2026-01-01T00:00:00",
        }
        set_cached(cache_key, empty_coaching)
        return empty_coaching

    set_cached(cache_key, rows[0])
    return rows[0]


@router.post("/{rep_id}/refresh")
def refresh_rep_cache(rep_id: str, current_user: UserMe = Depends(get_current_user)):
    check_rep_authorization(rep_id, current_user)
    cleared = clear_rep_cache(rep_id)
    return {"rep_id": rep_id, "cleared_keys": cleared, "status": "cache_cleared"}


@router.post("/{rep_id}/chat", response_model=ChatResponse)
def chat_with_rep_coach(
    rep_id: str,
    payload: ChatRequest,
    current_user: UserMe = Depends(get_current_user),
):
    check_rep_authorization(rep_id, current_user)
    """
    Interactive Rep Coaching Chatbot grounded in this rep's real ML metrics and call plan.
    """
    # Fetch real rep summary and alert context
    pred_query = """
    SELECT predicted_effectiveness_score, avg_compliance_pct, actual_avg_rx_growth_pct
    FROM pharma_sales.ml.xgboost_predictions
    WHERE rep_id = :rep_id
    ORDER BY month_year DESC
    LIMIT 1
    """
    pred_res = execute_query(pred_query, {"rep_id": rep_id})
    pred = pred_res[0] if pred_res else {}

    coach_query = """
    SELECT coaching_text, recommend_increase_json, recommend_reduce_json
    FROM pharma_sales.ml.llm_coaching
    WHERE rep_id = :rep_id
    LIMIT 1
    """
    coach_res = execute_query(coach_query, {"rep_id": rep_id})
    coach = coach_res[0] if coach_res else {}

    top_increase = json.loads(coach.get("recommend_increase_json") or "[]")
    top_reduce = json.loads(coach.get("recommend_reduce_json") or "[]")

    # Fetch real alerts for this rep ONLY
    alerts_query = """
    SELECT hcp_id, primary_alert_category, current_calls, allocated_calls, recommended_calls, alert_rationale
    FROM pharma_sales.ml.smart_alerts
    WHERE rep_id = :rep_id
    ORDER BY model_run_timestamp DESC
    LIMIT 10
    """
    rep_alerts = execute_query(alerts_query, {"rep_id": rep_id})

    # Fetch top allocated call priorities from optimization results for this rep ONLY
    call_plan_query = """
    SELECT hcp_id, current_calls, allocated_calls, marginal_effect_per_call, estimated_rx_impact, recommendation
    FROM pharma_sales.ml.optimization_results
    WHERE rep_id = :rep_id
    ORDER BY estimated_rx_impact DESC
    LIMIT 10
    """
    call_plan_rows = execute_query(call_plan_query, {"rep_id": rep_id})

    rep_context = {
        "rep_id": rep_id,
        "effectiveness_score": pred.get("predicted_effectiveness_score"),
        "compliance_pct": pred.get("avg_compliance_pct"),
        "rx_growth_pct": pred.get("actual_avg_rx_growth_pct"),
        "coaching_summary": coach.get("coaching_text"),
        "top_call_allocations": call_plan_rows,
        "smart_alerts": rep_alerts,
        "recommended_call_increases": top_increase[:5],
        "recommended_call_reductions": top_reduce[:5],
    }

    reply = generate_rep_coaching_chat(
        rep_id=rep_id,
        rep_context=rep_context,
        user_message=payload.message,
        chat_history=payload.history,
    )

    return ChatResponse(
        reply=reply,
        rep_id=rep_id,
        context_used=rep_context,
    )