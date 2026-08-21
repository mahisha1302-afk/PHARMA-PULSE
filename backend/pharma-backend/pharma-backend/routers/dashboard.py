import os
import threading
import time
import logging
from typing import List, Optional
from fastapi import APIRouter, BackgroundTasks, Depends, Query
from db import execute_query, is_circuit_breaker_active, is_daily_limit_error
from cache import get_cached, set_cached
from auth import get_current_user, get_manager_rep_ids, UserMe
from models import (
    DashboardSummaryResponse,
    DashboardTrendItem,
    DashboardDistributionResponse,
    DistributionBucket,
    DashboardFiltersResponse,
)

logger = logging.getLogger("pharma_dashboard")
router = APIRouter(prefix="/dashboard", tags=["Dashboard"])

_prefetch_lock = threading.Lock()
_prefetch_active = False


def background_prefetch_all_reps():
    """
    Controlled, sequential background prefetcher for all reps.
    Warms the cache for REP_01 through REP_13 gently without overloading Databricks.
    Catches all exceptions gracefully and stops immediately if circuit breaker is tripped.
    """
    global _prefetch_active
    with _prefetch_lock:
        if _prefetch_active or is_circuit_breaker_active():
            return
        _prefetch_active = True

    try:
        from routers.reps import get_rep_detail, get_rep_shap, get_rep_hcp_matrix, get_rep_coaching, list_reps
        from routers.call_plan import get_rep_call_plan

        # Prefetch as admin dummy
        admin_dummy = UserMe(username="admin_user", role="ADMIN", display_name="Admin")
        try:
            reps_data = list_reps(current_user=admin_dummy)
            rep_ids = [r["rep_id"] for r in reps_data] if reps_data else [f"REP_{i:02d}" for i in range(1, 14)]
        except Exception as e:
            logger.warning("Background prefetch rep listing paused: %s", str(e))
            return

        for rep_id in rep_ids:
            if is_circuit_breaker_active():
                logger.info("Circuit breaker active; pausing background prefetch.")
                break
            try:
                get_rep_detail(rep_id, current_user=admin_dummy)
                get_rep_hcp_matrix(rep_id, current_user=admin_dummy)
                get_rep_coaching(rep_id, current_user=admin_dummy)
                get_rep_shap(rep_id, current_user=admin_dummy)
                get_rep_call_plan(rep_id, current_user=admin_dummy)
                time.sleep(0.05)  # Gentle pacing
            except Exception:
                pass
    except Exception as e:
        logger.warning("Background prefetch completed or skipped: %s", str(e))
    finally:
        with _prefetch_lock:
            _prefetch_active = False


def trigger_background_prefetch():
    """Trigger sequential background prefetching in a detached daemon thread."""
    if os.getenv("TESTING") == "true" or is_circuit_breaker_active():
        return
    thread = threading.Thread(target=background_prefetch_all_reps, daemon=True)
    thread.start()


@router.get("/filters", response_model=DashboardFiltersResponse)
def get_dashboard_filters(current_user: UserMe = Depends(get_current_user)):
    cache_key = f"dashboard:filters:{current_user.role}:{current_user.username}"
    cached = get_cached(cache_key)
    if cached is not None:
        return cached

    months_res = execute_query(
        "SELECT DISTINCT month_year FROM pharma_sales.gold.gold_rep_month_summary ORDER BY month_year DESC"
    )

    if current_user.role == "MANAGER":
        mgr_name = current_user.manager_id or current_user.display_name or current_user.username
        managers = [mgr_name]
    else:
        managers_res = execute_query(
            "SELECT DISTINCT manager FROM pharma_sales.gold.dim_rep_master WHERE is_current = true AND manager IS NOT NULL ORDER BY manager"
        )
        managers = [r["manager"] for r in managers_res if r.get("manager")]

    territories_res = execute_query(
        "SELECT DISTINCT territory FROM pharma_sales.gold.dim_hcp_profile WHERE is_current = true AND territory IS NOT NULL ORDER BY territory"
    )
    teams_res = execute_query(
        "SELECT DISTINCT sales_team FROM pharma_sales.gold.dim_rep_master WHERE is_current = true AND sales_team IS NOT NULL ORDER BY sales_team"
    )

    months = [r["month_year"] for r in months_res] if months_res else ["2025-12"]
    territories = [r["territory"] for r in territories_res if r.get("territory")] or ["TERR_01", "TERR_02", "TERR_03", "TERR_04"]
    sales_teams = [r["sales_team"] for r in teams_res if r.get("sales_team")] or ["Alfa", "Beta"]
    if not managers:
        managers = ["manager_01", "manager_02"] if current_user.role != "MANAGER" else [current_user.manager_id or "My Team"]

    result = DashboardFiltersResponse(
        months=months,
        managers=managers,
        territories=territories,
        sales_teams=sales_teams,
    )
    set_cached(cache_key, result)
    return result


@router.get("/summary", response_model=DashboardSummaryResponse)
def get_dashboard_summary(
    month_year: Optional[str] = Query(None, description="Filter by Month/Year e.g. 2025-12"),
    manager: Optional[str] = Query(None, description="Filter by Manager"),
    territory: Optional[str] = Query(None, description="Filter by Territory"),
    sales_team: Optional[str] = Query(None, description="Filter by Sales Team"),
    current_user: UserMe = Depends(get_current_user),
):
    # Trigger non-blocking background prefetch for reps
    trigger_background_prefetch()

    # Determine target month_year
    target_month = month_year
    if not target_month:
        month_res = execute_query(
            "SELECT MAX(month_year) AS max_month FROM pharma_sales.gold.gold_rep_month_summary"
        )
        target_month = month_res[0]["max_month"] if month_res and month_res[0].get("max_month") else "2025-12"

    cache_key = f"dashboard:summary:{current_user.role}:{current_user.username}:{target_month}:{manager or 'all'}:{territory or 'all'}:{sales_team or 'all'}"
    cached = get_cached(cache_key)
    if cached is not None:
        return cached

    rep_filter_conds = ["r.is_current = true"]
    params = {"target_month": target_month}

    # Role-based backend security scoping
    if current_user.role == "MANAGER":
        mgr_reps = get_manager_rep_ids(current_user)
        if mgr_reps:
            rep_list_str = ", ".join(f"'{r}'" for r in mgr_reps)
            rep_filter_conds.append(f"r.rep_id IN ({rep_list_str})")
        else:
            effective_manager = current_user.manager_id or current_user.display_name
            if effective_manager:
                rep_filter_conds.append("r.manager = :manager")
                params["manager"] = effective_manager
            else:
                rep_filter_conds.append("1 = 0")
    elif current_user.role == "REP":
        clean_rep = (current_user.rep_id or "").strip().upper()
        rep_filter_conds.append("r.rep_id = :scoped_rep_id")
        params["scoped_rep_id"] = clean_rep
    else:
        if manager:
            rep_filter_conds.append("r.manager = :manager")
            params["manager"] = manager

    if sales_team:
        rep_filter_conds.append("r.sales_team = :sales_team")
        params["sales_team"] = sales_team

    rep_where = " AND ".join(rep_filter_conds)

    # 1. Aggregated Summary
    summary_query = f"""
    WITH filtered_reps AS (
        SELECT rep_id, manager, sales_team
        FROM pharma_sales.gold.dim_rep_master r
        WHERE {rep_where}
    ),
    rep_summary AS (
        SELECT 
            SUM(s.total_recommended_calls) AS total_recommended_calls,
            SUM(s.total_actual_calls) AS total_actual_calls,
            (
                SUM(s.total_actual_calls) * 100.0 
                / NULLIF(SUM(s.total_recommended_calls), 0)
            ) AS avg_compliance_pct,
            SUM(s.total_current_month_rx) AS total_current_month_rx,
            SUM(s.total_rx_growth) AS total_rx_growth,
            (
                SUM(s.total_rx_growth) * 100.0 
                / NULLIF(
                    SUM(s.total_current_month_rx) - SUM(s.total_rx_growth), 
                    0
                )
            ) AS total_rx_growth_pct
        FROM pharma_sales.gold.gold_rep_month_summary s
        JOIN filtered_reps r ON s.rep_id = r.rep_id
        WHERE s.month_year = :target_month
    ),
    causal_summary AS (
        SELECT AVG(c.estimated_treatment_effect) AS avg_estimated_causal_impact
        FROM pharma_sales.ml.causal_effects c
        JOIN filtered_reps r ON c.rep_id = r.rep_id
        WHERE c.month_year = :target_month
    ),
    counts AS (
        SELECT 
            (SELECT COUNT(DISTINCT rep_id) FROM filtered_reps) AS total_reps,
            (SELECT COUNT(DISTINCT p.hcp_id) 
             FROM pharma_sales.gold.dim_hcp_profile p 
             JOIN filtered_reps r ON p.rep_id = r.rep_id 
             WHERE p.is_current = true) AS total_hcps
    )
    SELECT 
        c.total_reps,
        c.total_hcps,
        rs.total_recommended_calls,
        rs.total_actual_calls,
        rs.avg_compliance_pct,
        rs.total_current_month_rx,
        rs.total_rx_growth,
        rs.total_rx_growth_pct,
        cs.avg_estimated_causal_impact
    FROM counts c
    CROSS JOIN rep_summary rs
    CROSS JOIN causal_summary cs
    """
    rows = execute_query(summary_query, params)

    # 2. Performance classification counts
    rep_diag_query = f"""
    SELECT 
        s.rep_id,
        s.avg_compliance_pct,
        (s.total_rx_growth * 100.0 / NULLIF(s.total_current_month_rx - s.total_rx_growth, 0)) AS rx_growth_pct,
        COALESCE(p.predicted_effectiveness_score, 0) as effectiveness_score,
        COALESCE(a.crit_count, 0) as critical_alerts
    FROM pharma_sales.gold.gold_rep_month_summary s
    JOIN pharma_sales.gold.dim_rep_master r ON s.rep_id = r.rep_id
    LEFT JOIN pharma_sales.ml.xgboost_predictions p ON s.rep_id = p.rep_id AND p.month_year = :target_month
    LEFT JOIN (
        SELECT rep_id, COUNT(*) as crit_count
        FROM pharma_sales.ml.smart_alerts
        WHERE LOWER(primary_alert_category) LIKE '%critical%'
        GROUP BY rep_id
    ) a ON s.rep_id = a.rep_id
    WHERE s.month_year = :target_month AND {rep_where}
    """
    rep_diags = execute_query(rep_diag_query, params)

    from routers.reps import compute_rep_diagnosis
    high_performers = 0
    reps_needing_attention = 0
    for r in rep_diags:
        comp = float(r.get("avg_compliance_pct") or 0.0)
        rx_g = float(r.get("rx_growth_pct") or 0.0)
        score = float(r.get("effectiveness_score") or 0.0)
        crit = int(r.get("critical_alerts") or 0)

        diag, _, _, _, _, _, _ = compute_rep_diagnosis(
            compliance=comp,
            rx_growth_pct=rx_g,
            predicted_score=score,
            crit_alerts=crit,
            avg_causal=1.0 if rx_g > 0 else -0.5,
            hcp_coverage=comp,
        )
        if diag == "High Performer":
            high_performers += 1
        elif "Attention" in diag or diag in ("At Risk", "Execution Problem", "Targeting Issue"):
            reps_needing_attention += 1

    if not rows:
        empty_res = DashboardSummaryResponse(total_reps=0, total_hcps=0, month_year=target_month)
        set_cached(cache_key, empty_res)
        return empty_res

    res = dict(rows[0])
    res["reps_needing_attention"] = reps_needing_attention
    res["high_performers"] = high_performers
    res["month_year"] = target_month
    final_res = DashboardSummaryResponse(**res)
    set_cached(cache_key, final_res)
    return final_res


@router.get("/trends", response_model=List[DashboardTrendItem])
def get_dashboard_trends(
    manager: Optional[str] = Query(None, description="Filter by Manager"),
    sales_team: Optional[str] = Query(None, description="Filter by Sales Team"),
    current_user: UserMe = Depends(get_current_user),
):
    cache_key = f"dashboard:trends:{current_user.role}:{current_user.username}:{manager or 'all'}:{sales_team or 'all'}"
    cached = get_cached(cache_key)
    if cached is not None:
        return cached

    rep_filter_conds = ["r.is_current = true"]
    params = {}

    if current_user.role == "MANAGER":
        mgr_reps = get_manager_rep_ids(current_user)
        if mgr_reps:
            rep_list_str = ", ".join(f"'{r}'" for r in mgr_reps)
            rep_filter_conds.append(f"r.rep_id IN ({rep_list_str})")
        else:
            effective_manager = current_user.manager_id or current_user.display_name
            if effective_manager:
                rep_filter_conds.append("r.manager = :manager")
                params["manager"] = effective_manager
            else:
                rep_filter_conds.append("1 = 0")
    elif current_user.role == "REP":
        clean_rep = (current_user.rep_id or "").strip().upper()
        rep_filter_conds.append("r.rep_id = :scoped_rep_id")
        params["scoped_rep_id"] = clean_rep
    else:
        if manager:
            rep_filter_conds.append("r.manager = :manager")
            params["manager"] = manager

    if sales_team:
        rep_filter_conds.append("r.sales_team = :sales_team")
        params["sales_team"] = sales_team

    rep_where = " AND ".join(rep_filter_conds)

    query = f"""
    SELECT 
        s.month_year,
        SUM(s.total_recommended_calls) AS total_recommended_calls,
        SUM(s.total_actual_calls) AS total_actual_calls,
        (
            SUM(s.total_actual_calls) * 100.0 
            / NULLIF(SUM(s.total_recommended_calls), 0)
        ) AS compliance_pct,
        SUM(s.total_current_month_rx) AS total_current_month_rx,
        SUM(s.total_rx_growth) AS total_rx_growth,
        (
            SUM(s.total_rx_growth) * 100.0 
            / NULLIF(
                SUM(s.total_current_month_rx) - SUM(s.total_rx_growth), 
                0
            )
        ) AS total_rx_growth_pct
    FROM pharma_sales.gold.gold_rep_month_summary s
    JOIN pharma_sales.gold.dim_rep_master r ON s.rep_id = r.rep_id
    WHERE {rep_where}
    GROUP BY s.month_year
    ORDER BY s.month_year ASC
    """
    rows = execute_query(query, params)
    set_cached(cache_key, rows)
    return rows


@router.get("/distribution", response_model=DashboardDistributionResponse)
def get_dashboard_distribution(
    month_year: Optional[str] = Query(None, description="Filter by Month/Year e.g. 2025-12"),
    manager: Optional[str] = Query(None, description="Filter by Manager"),
    sales_team: Optional[str] = Query(None, description="Filter by Sales Team"),
    current_user: UserMe = Depends(get_current_user),
):
    target_month = month_year
    if not target_month:
        month_res = execute_query(
            "SELECT MAX(month_year) AS max_month FROM pharma_sales.gold.gold_rep_month_summary"
        )
        target_month = month_res[0]["max_month"] if month_res and month_res[0].get("max_month") else "2025-12"

    cache_key = f"dashboard:distribution:{current_user.role}:{current_user.username}:{target_month}:{manager or 'all'}:{sales_team or 'all'}"
    cached = get_cached(cache_key)
    if cached is not None:
        return cached

    rep_filter_conds = ["r.is_current = true"]
    params = {"target_month": target_month}

    if current_user.role == "MANAGER":
        mgr_reps = get_manager_rep_ids(current_user)
        if mgr_reps:
            rep_list_str = ", ".join(f"'{r}'" for r in mgr_reps)
            rep_filter_conds.append(f"r.rep_id IN ({rep_list_str})")
        else:
            effective_manager = current_user.manager_id or current_user.display_name
            if effective_manager:
                rep_filter_conds.append("r.manager = :manager")
                params["manager"] = effective_manager
            else:
                rep_filter_conds.append("1 = 0")
    elif current_user.role == "REP":
        clean_rep = (current_user.rep_id or "").strip().upper()
        rep_filter_conds.append("r.rep_id = :scoped_rep_id")
        params["scoped_rep_id"] = clean_rep
    else:
        if manager:
            rep_filter_conds.append("r.manager = :manager")
            params["manager"] = manager

    if sales_team:
        rep_filter_conds.append("r.sales_team = :sales_team")
        params["sales_team"] = sales_team

    rep_where = " AND ".join(rep_filter_conds)

    query = f"""
    SELECT 
        s.rep_id,
        s.avg_compliance_pct,
        (s.total_rx_growth * 100.0 / NULLIF(s.total_current_month_rx - s.total_rx_growth, 0)) AS rx_growth_pct,
        COALESCE(p.predicted_effectiveness_score, 0) as effectiveness_score,
        COALESCE(a.crit_count, 0) as critical_alerts
    FROM pharma_sales.gold.gold_rep_month_summary s
    JOIN pharma_sales.gold.dim_rep_master r ON s.rep_id = r.rep_id
    LEFT JOIN pharma_sales.ml.xgboost_predictions p ON s.rep_id = p.rep_id AND p.month_year = :target_month
    LEFT JOIN (
        SELECT rep_id, COUNT(*) as crit_count
        FROM pharma_sales.ml.smart_alerts
        WHERE LOWER(primary_alert_category) LIKE '%critical%'
        GROUP BY rep_id
    ) a ON s.rep_id = a.rep_id
    WHERE s.month_year = :target_month AND {rep_where}
    """
    rows = execute_query(query, params)
    total = len(rows) or 1

    # Classify Performance Categories
    perf_counts = {"High Performer": 0, "Performing Well": 0, "Needs Coaching": 0, "At Risk": 0}
    # Classify Rx Growth Buckets
    growth_counts = {"< -5%": 0, "-5% to 0%": 0, "0% to +5%": 0, "+5% to +15%": 0, "> +15%": 0}

    for r in rows:
        comp = r.get("avg_compliance_pct") or 0
        rx_g = r.get("rx_growth_pct") or 0
        score = r.get("effectiveness_score") or 0
        crit = r.get("critical_alerts") or 0

        # Performance category
        if score >= 35 or (comp >= 60 and rx_g > 5):
            perf_counts["High Performer"] += 1
        elif comp >= 50 and rx_g >= 0 and crit < 10:
            perf_counts["Performing Well"] += 1
        elif comp < 35 or rx_g < -5 or crit >= 15:
            perf_counts["At Risk"] += 1
        else:
            perf_counts["Needs Coaching"] += 1

        # Rx Growth bracket
        if rx_g < -5:
            growth_counts["< -5%"] += 1
        elif -5 <= rx_g < 0:
            growth_counts["-5% to 0%"] += 1
        elif 0 <= rx_g < 5:
            growth_counts["0% to +5%"] += 1
        elif 5 <= rx_g <= 15:
            growth_counts["+5% to +15%"] += 1
        else:
            growth_counts["> +15%"] += 1

    dist_res = DashboardDistributionResponse(
        performance_categories=[
            DistributionBucket(label=k, count=v, percentage=round(v * 100.0 / total, 1))
            for k, v in perf_counts.items()
        ],
        rx_growth_distribution=[
            DistributionBucket(label=k, count=v, percentage=round(v * 100.0 / total, 1))
            for k, v in growth_counts.items()
        ],
    )
    set_cached(cache_key, dist_res)
    return dist_res