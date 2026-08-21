from typing import List, Optional
from fastapi import APIRouter, Depends, HTTPException, Query, status
from db import execute_query
from cache import get_cached, set_cached
from auth import get_current_user, get_manager_rep_ids, UserMe
from models import (
    DimHcpProfile,
    HcpDetailResponse,
    CausalEffect,
    WhatIfResult,
    HcpCluster,
    CustomCallSimulationRequest,
    CustomCallSimulationResponse,
    HcpClusterResponse,
)

router = APIRouter(prefix="/hcps", tags=["HCPs"])


def check_hcp_authorization(hcp_id: str, current_user: UserMe):
    """Ensures current_user is authorized to access data for this HCP."""
    if not current_user:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Authentication required")

    if current_user.role == "ADMIN":
        return True

    profile_query = """
    SELECT rep_id, manager
    FROM pharma_sales.gold.dim_hcp_profile
    WHERE hcp_id = :hcp_id AND is_current = true
    LIMIT 1
    """
    profiles = execute_query(profile_query, {"hcp_id": hcp_id})
    if not profiles:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=f"HCP '{hcp_id}' not found")

    hcp_rep = (profiles[0].get("rep_id") or "").strip().upper()
    hcp_mgr = (profiles[0].get("manager") or "").strip().lower()

    if current_user.role == "REP":
        clean_user_rep = (current_user.rep_id or "").strip().upper()
        if hcp_rep and hcp_rep == clean_user_rep:
            return True
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail=f"Access forbidden: REP '{current_user.username}' is not assigned to HCP '{hcp_id}'.",
        )

    if current_user.role == "MANAGER":
        mgr_reps = get_manager_rep_ids(current_user)
        if hcp_rep and hcp_rep in mgr_reps:
            return True
        mgr_id = (current_user.manager_id or "").strip().lower()
        mgr_name = (current_user.display_name or "").strip().lower()
        mgr_user = (current_user.username or "").strip().lower().replace(" ", "_")

        if hcp_mgr and (
            hcp_mgr == mgr_id
            or hcp_mgr == mgr_name
            or hcp_mgr.replace(" ", "_") == mgr_user
            or mgr_user in hcp_mgr.replace(" ", "_")
            or (mgr_id and (mgr_id == hcp_mgr or mgr_id in hcp_mgr or hcp_mgr in mgr_id))
            or (mgr_name and (mgr_name == hcp_mgr or mgr_name in hcp_mgr or hcp_mgr in mgr_name))
        ):
            return True
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail=f"Access forbidden: HCP '{hcp_id}' is not in your team's assigned portfolio.",
        )

    raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Access forbidden")


@router.get("", response_model=List[DimHcpProfile])
def list_hcps(
    rep_id: Optional[str] = Query(None, description="Filter by Representative ID"),
    territory: Optional[str] = Query(None, description="Filter by Territory"),
    cluster: Optional[str] = Query(None, description="Filter by responsiveness cluster label"),
    alert_category: Optional[str] = Query(None, description="Filter by smart alert category"),
    limit: int = Query(100, ge=1, le=1000, description="Page limit"),
    current_user: UserMe = Depends(get_current_user),
):
    cache_key = f"hcps:list:{current_user.role}:{current_user.username}:{rep_id or 'all'}:{territory or 'all'}:{cluster or 'all'}:{alert_category or 'all'}:{limit}"
    cached = get_cached(cache_key)
    if cached is not None:
        return cached

    conditions = ["p.is_current = true"]
    params = {}

    # Role-based backend security scoping
    if current_user.role == "REP":
        clean_rep = (current_user.rep_id or "").strip().upper()
        conditions.append("p.rep_id = :scoped_rep_id")
        params["scoped_rep_id"] = clean_rep
    elif current_user.role == "MANAGER":
        mgr_reps = get_manager_rep_ids(current_user)
        if rep_id:
            clean_filter_rep = rep_id.strip().upper()
            if clean_filter_rep in mgr_reps:
                conditions.append("p.rep_id = :rep_id")
                params["rep_id"] = clean_filter_rep
            else:
                conditions.append("1 = 0")
        else:
            if mgr_reps:
                rep_list_str = ", ".join(f"'{r}'" for r in mgr_reps)
                conditions.append(f"p.rep_id IN ({rep_list_str})")
            else:
                conditions.append("1 = 0")
    else:
        if rep_id:
            conditions.append("p.rep_id = :rep_id")
            params["rep_id"] = rep_id

    if territory:
        conditions.append("p.territory = :territory")
        params["territory"] = territory
    if cluster:
        conditions.append("c.responsiveness_label = :cluster")
        params["cluster"] = cluster
    if alert_category:
        conditions.append("a.primary_alert_category = :alert_category")
        params["alert_category"] = alert_category

    where_clause = " AND ".join(conditions)

    query = f"""
    SELECT DISTINCT
        p.hcp_sk, p.hcp_id, p.first_name, p.last_name, p.specialty, p.segment,
        p.territory, p.city, p.state, p.practice_type, p.account_tenure,
        p.opt_out_flag, p.channel_preference, p.rep_id, p.rep_name,
        p.manager, p.sales_team, p.valid_from, p.valid_to, p.is_current
    FROM pharma_sales.gold.dim_hcp_profile p
    LEFT JOIN pharma_sales.ml.hcp_clusters c ON p.hcp_id = c.hcp_id
    LEFT JOIN pharma_sales.ml.smart_alerts a ON p.hcp_id = a.hcp_id
    WHERE {where_clause}
    LIMIT {limit}
    """
    rows = execute_query(query, params)
    set_cached(cache_key, rows)
    return rows


@router.get("/{hcp_id}", response_model=HcpDetailResponse)
def get_hcp_detail(hcp_id: str, current_user: UserMe = Depends(get_current_user)):
    check_hcp_authorization(hcp_id, current_user)

    cache_key = f"hcp:{hcp_id}:detail"
    cached = get_cached(cache_key)
    if cached is not None:
        return cached

    profile_query = """
    SELECT hcp_sk, hcp_id, first_name, last_name, specialty, segment, territory,
           city, state, practice_type, account_tenure, opt_out_flag,
           channel_preference, rep_id, rep_name, manager, sales_team,
           valid_from, valid_to, is_current
    FROM pharma_sales.gold.dim_hcp_profile
    WHERE hcp_id = :hcp_id AND is_current = true
    """
    profiles = execute_query(profile_query, {"hcp_id": hcp_id})
    if not profiles:
        raise HTTPException(status_code=404, detail=f"HCP '{hcp_id}' not found")

    cluster_query = """
    SELECT hcp_id, cluster_id, responsiveness_label, avg_actual_calls,
           avg_total_engagements, avg_compliance_pct, avg_engagement_success_rate,
           latest_days_since_last_call, never_called_flag, total_rx_growth,
           avg_rx_growth_pct, hcp_avg_treatment_effect, no_causal_effect_flag,
           model_run_timestamp
    FROM pharma_sales.ml.hcp_clusters
    WHERE hcp_id = :hcp_id
    LIMIT 1
    """
    clusters = execute_query(cluster_query, {"hcp_id": hcp_id})

    causal_query = """
    SELECT hcp_id, rep_id, territory, month_year, actual_calls, current_month_rx,
           estimated_treatment_effect, effect_ci_lower_90, effect_ci_upper_90,
           model_run_timestamp, hcp_avg_treatment_effect, rep_avg_treatment_effect
    FROM pharma_sales.ml.causal_effects
    WHERE hcp_id = :hcp_id
    ORDER BY month_year DESC, model_run_timestamp DESC
    LIMIT 1
    """
    causals = execute_query(causal_query, {"hcp_id": hcp_id})

    history_query = """
    SELECT *
    FROM pharma_sales.gold.gold_hcp_rep_month_features
    WHERE hcp_id = :hcp_id
    ORDER BY year DESC, month DESC
    """
    history = execute_query(history_query, {"hcp_id": hcp_id})

    res = {
        "profile": profiles[0],
        "cluster_info": clusters[0] if clusters else None,
        "latest_causal_effect": causals[0] if causals else None,
        "activity_history": history,
    }
    set_cached(cache_key, res)
    return res


@router.get("/{hcp_id}/causal-effect", response_model=List[CausalEffect])
def get_hcp_causal_effect(hcp_id: str, current_user: UserMe = Depends(get_current_user)):
    check_hcp_authorization(hcp_id, current_user)

    cache_key = f"hcp:{hcp_id}:causal-effect"
    cached = get_cached(cache_key)
    if cached is not None:
        return cached

    query = """
    SELECT hcp_id, rep_id, territory, month_year, actual_calls, current_month_rx,
           estimated_treatment_effect, effect_ci_lower_90, effect_ci_upper_90,
           model_run_timestamp, hcp_avg_treatment_effect, rep_avg_treatment_effect
    FROM pharma_sales.ml.causal_effects
    WHERE hcp_id = :hcp_id
    ORDER BY month_year DESC
    """
    rows = execute_query(query, {"hcp_id": hcp_id})
    if not rows:
        raise HTTPException(status_code=404, detail=f"No causal effect records found for HCP '{hcp_id}'")
    set_cached(cache_key, rows)
    return rows


@router.get("/{hcp_id}/what-if", response_model=List[WhatIfResult])
def get_hcp_what_if(hcp_id: str, current_user: UserMe = Depends(get_current_user)):
    check_hcp_authorization(hcp_id, current_user)

    cache_key = f"hcp:{hcp_id}:what-if"
    cached = get_cached(cache_key)
    if cached is not None:
        return cached

    query = """
    SELECT hcp_id, rep_id, territory, current_state_month, current_calls, current_rx,
           marginal_effect_per_call, recommended_calls, scenario_label,
           scenario_calls, scenario_was_capped, estimated_rx_outcome,
           estimated_rx_change, model_run_timestamp
    FROM pharma_sales.ml.what_if_results
    WHERE hcp_id = :hcp_id
    ORDER BY model_run_timestamp DESC, scenario_calls ASC
    """
    rows = execute_query(query, {"hcp_id": hcp_id})
    if not rows:
        raise HTTPException(status_code=404, detail=f"No what-if scenario rows found for HCP '{hcp_id}'")
    set_cached(cache_key, rows)
    return rows


@router.post("/{hcp_id}/what-if/simulate", response_model=CustomCallSimulationResponse)
def simulate_what_if(
    hcp_id: str,
    payload: CustomCallSimulationRequest,
    current_user: UserMe = Depends(get_current_user),
):
    check_hcp_authorization(hcp_id, current_user)

    query = """
    SELECT current_calls, current_rx, marginal_effect_per_call
    FROM pharma_sales.ml.what_if_results
    WHERE hcp_id = :hcp_id
    ORDER BY model_run_timestamp DESC
    LIMIT 1
    """
    rows = execute_query(query, {"hcp_id": hcp_id})
    if not rows:
        raise HTTPException(status_code=404, detail="HCP not found in what-if results.")

    row = rows[0]
    curr_calls = row["current_calls"]
    curr_rx = row["current_rx"]
    marg_effect = row["marginal_effect_per_call"]

    # Calculate live estimate
    est_rx = curr_rx + (marg_effect * (payload.custom_calls - curr_calls))

    return {
        "hcp_id": hcp_id,
        "current_calls": curr_calls,
        "custom_calls": payload.custom_calls,
        "current_rx": curr_rx,
        "marginal_effect_per_call": marg_effect,
        "estimated_rx": est_rx,
    }


@router.get("/clusters", response_model=List[HcpClusterResponse])
def get_hcp_clusters(
    cluster_id: Optional[int] = Query(None, description="Filter by integer cluster ID"),
    responsiveness_label: Optional[str] = Query(None, description="Filter by responsiveness label"),
    limit: int = Query(200, ge=1, le=1000, description="Page limit"),
    current_user: UserMe = Depends(get_current_user),
):
    cache_key = f"hcps:clusters:{current_user.role}:{current_user.username}:{cluster_id if cluster_id is not None else 'all'}:{responsiveness_label or 'all'}:{limit}"
    cached = get_cached(cache_key)
    if cached is not None:
        return cached

    conditions = []
    params = {}

    if cluster_id is not None:
        conditions.append("cluster_id = :cluster_id")
        params["cluster_id"] = cluster_id
    if responsiveness_label:
        conditions.append("responsiveness_label = :responsiveness_label")
        params["responsiveness_label"] = responsiveness_label

    where_clause = f"WHERE {' AND '.join(conditions)}" if conditions else ""

    query = f"""
    SELECT hcp_id, cluster_id, responsiveness_label, avg_actual_calls,
           avg_total_engagements, avg_compliance_pct, avg_engagement_success_rate,
           latest_days_since_last_call, never_called_flag, total_rx_growth,
           avg_rx_growth_pct, hcp_avg_treatment_effect, no_causal_effect_flag,
           model_run_timestamp
    FROM pharma_sales.ml.hcp_clusters
    {where_clause}
    ORDER BY model_run_timestamp DESC
    LIMIT {limit}
    """
    rows = execute_query(query, params)
    set_cached(cache_key, rows)
    return rows


@router.get("/{hcp_id}/cluster", response_model=HcpClusterResponse)
def get_single_cluster(hcp_id: str, current_user: UserMe = Depends(get_current_user)):
    check_hcp_authorization(hcp_id, current_user)

    cache_key = f"hcp:{hcp_id}:cluster"
    cached = get_cached(cache_key)
    if cached is not None:
        return cached

    query = """
    SELECT hcp_id, cluster_id, responsiveness_label, avg_actual_calls,
           avg_total_engagements, avg_compliance_pct, avg_engagement_success_rate,
           latest_days_since_last_call, never_called_flag, total_rx_growth,
           avg_rx_growth_pct, hcp_avg_treatment_effect, no_causal_effect_flag,
           model_run_timestamp
    FROM pharma_sales.ml.hcp_clusters
    WHERE hcp_id = :hcp_id
    ORDER BY model_run_timestamp DESC
    LIMIT 1
    """
    rows = execute_query(query, {"hcp_id": hcp_id})
    if not rows:
        raise HTTPException(status_code=404, detail=f"HCP '{hcp_id}' not found in cluster records.")
    set_cached(cache_key, rows[0])
    return rows[0]