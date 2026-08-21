from typing import List, Optional
from fastapi import APIRouter, Depends, HTTPException, Query
from db import execute_query
from cache import get_cached, set_cached
from auth import get_current_user, check_rep_authorization, UserMe
from models import OptimizationResult

router = APIRouter(prefix="/call-plan", tags=["Call Plan"])


@router.get("", response_model=List[OptimizationResult])
def list_call_plans(
    limit: int = Query(200, ge=1, le=1000, description="Page limit"),
    current_user: UserMe = Depends(get_current_user),
):
    from auth import get_manager_rep_ids

    cache_key = f"call-plan:list:{current_user.role}:{current_user.username}:{limit}"
    cached = get_cached(cache_key)
    if cached is not None:
        return cached

    conditions = []
    params = {}

    if current_user.role == "REP":
        clean_rep = (current_user.rep_id or "").strip().upper()
        conditions.append("rep_id = :scoped_rep_id")
        params["scoped_rep_id"] = clean_rep
    elif current_user.role == "MANAGER":
        mgr_reps = get_manager_rep_ids(current_user)
        if mgr_reps:
            rep_list_str = ", ".join(f"'{r}'" for r in mgr_reps)
            conditions.append(f"rep_id IN ({rep_list_str})")
        else:
            conditions.append("1 = 0")

    where_clause = f"WHERE {' AND '.join(conditions)}" if conditions else ""

    query = f"""
    SELECT hcp_id, rep_id, territory, responsiveness_label, current_calls,
           current_rx, marginal_effect_per_call, recommended_calls, max_cap_per_hcp,
           monthly_call_capacity, allocated_calls, unused_capacity,
           estimated_rx_impact, recommendation, model_run_timestamp
    FROM pharma_sales.ml.optimization_results
    {where_clause}
    ORDER BY estimated_rx_impact DESC
    LIMIT {limit}
    """
    rows = execute_query(query, params)
    set_cached(cache_key, rows)
    return rows


@router.get("/{rep_id}", response_model=List[OptimizationResult])
def get_rep_call_plan(rep_id: str, current_user: UserMe = Depends(get_current_user)):
    check_rep_authorization(rep_id, current_user)

    cache_key = f"rep:{rep_id}:call-plan"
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


