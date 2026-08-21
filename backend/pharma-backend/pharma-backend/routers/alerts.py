from typing import List, Optional
from fastapi import APIRouter, Depends, HTTPException, Query
from db import execute_query
from cache import get_cached, set_cached
from auth import get_current_user, get_manager_rep_ids, UserMe
from models import SmartAlert

router = APIRouter(prefix="/alerts", tags=["Alerts"])


@router.get("", response_model=List[SmartAlert])
def get_alerts(
    category: Optional[str] = Query(None, description="Filter by primary_alert_category"),
    rep_id: Optional[str] = Query(None, description="Filter by rep_id"),
    territory: Optional[str] = Query(None, description="Filter by territory"),
    limit: int = Query(200, ge=1, le=1000, description="Page limit"),
    current_user: UserMe = Depends(get_current_user),
):
    print(f"[ALERTS CALL] user={current_user.username}, role={current_user.role}, mgr_reps={get_manager_rep_ids(current_user)}")
    cache_key = f"alerts:list:{current_user.role}:{current_user.username}:{category or 'all'}:{rep_id or 'all'}:{territory or 'all'}:{limit}"
    cached = get_cached(cache_key)
    if cached is not None:
        return cached

    conditions = []
    params = {}

    # 1. Role-based backend security scoping
    if current_user.role == "REP":
        clean_rep = (current_user.rep_id or "").strip().upper()
        conditions.append("rep_id = :scoped_rep_id")
        params["scoped_rep_id"] = clean_rep
    elif current_user.role == "MANAGER":
        mgr_reps = get_manager_rep_ids(current_user)
        if rep_id:
            clean_filter_rep = rep_id.strip().upper()
            if clean_filter_rep in mgr_reps:
                conditions.append("rep_id = :rep_id")
                params["rep_id"] = clean_filter_rep
            else:
                conditions.append("1 = 0")
        else:
            if mgr_reps:
                rep_list_str = ", ".join(f"'{r}'" for r in mgr_reps)
                conditions.append(f"rep_id IN ({rep_list_str})")
            else:
                conditions.append("1 = 0")
    else:
        # ADMIN can optionally filter by rep_id
        if rep_id:
            conditions.append("rep_id = :rep_id")
            params["rep_id"] = rep_id

    # 2. General filters
    if category:
        conditions.append("primary_alert_category = :category")
        params["category"] = category
    if territory:
        conditions.append("territory = :territory")
        params["territory"] = territory

    where_clause = f"WHERE {' AND '.join(conditions)}" if conditions else ""

    query = f"""
    SELECT hcp_id, rep_id, territory, responsiveness_label, compliance_pct,
           compliance_missing_flag, marginal_effect_per_call, current_calls,
           recommended_calls, allocated_calls, recommendation,
           primary_alert_category, never_engaged_flag, capacity_constrained_flag,
           alert_rationale, model_run_timestamp
    FROM pharma_sales.ml.smart_alerts
    {where_clause}
    ORDER BY model_run_timestamp DESC
    LIMIT {limit}
    """
    rows = execute_query(query, params)
    set_cached(cache_key, rows)
    return rows