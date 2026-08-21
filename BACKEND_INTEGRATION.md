# Backend Integration Documentation

This document describes the Phase 2 backend integration of the PharmaPulse AI project, mapping the FastAPI endpoints to the Databricks ML pipelines.

## Endpoints Implemented

### 1. Dashboard
- **GET `/dashboard/summary`**
  - **Description**: Returns the overall team metrics, including compliance and average causal effect.
  - **Databricks Tables Used**: `pharma_sales.gold.gold_rep_month_summary`, `pharma_sales.ml.causal_effects`, `pharma_sales.gold.dim_rep_master`, `pharma_sales.gold.dim_hcp_profile`
  - **Response Schema**: `DashboardSummaryResponse`
  - **Example JSON**:
    ```json
    {
      "total_reps": 13,
      "total_hcps": 500,
      "total_recommended_calls": 1200,
      "total_actual_calls": 950,
      "avg_compliance_pct": 85.5,
      "total_current_month_rx": 50000.0,
      "total_rx_growth": 1200.5,
      "avg_estimated_causal_impact": 4.2
    }
    ```

### 2. Rep Performance
- **GET `/reps`**
  - **Description**: Lists all active sales reps alongside their XGBoost effectiveness scores and active alert counts.
  - **Databricks Tables Used**: `pharma_sales.gold.dim_rep_master`, `pharma_sales.ml.xgboost_predictions`, `pharma_sales.ml.smart_alerts`
  - **Response Schema**: `List[RepListItem]`

- **GET `/reps/{rep_id}`**
  - **Description**: Fetches a single rep's profile, historical summary, causal average impact, top SHAP factors, and smart alerts.
  - **Databricks Tables Used**: `pharma_sales.gold.dim_rep_master`, `pharma_sales.ml.xgboost_predictions`, `pharma_sales.gold.gold_rep_month_summary`, `pharma_sales.ml.causal_effects`, `pharma_sales.ml.shap_results`, `pharma_sales.ml.smart_alerts`
  - **Response Schema**: `RepDetailResponse`
  - **Errors**: `404 Not Found` if rep ID does not exist.

### 3. HCP Analysis
- **GET `/hcps`**
  - **Description**: Lists HCP profiles, optionally filtered by cluster label, territory, or alerts.
  - **Databricks Tables Used**: `pharma_sales.gold.dim_hcp_profile`, `pharma_sales.ml.hcp_clusters`, `pharma_sales.ml.smart_alerts`
  - **Response Schema**: `List[DimHcpProfile]`

- **GET `/hcps/{hcp_id}`**
  - **Description**: Detailed HCP view containing demographic info, assigned cluster (`hcp_clusters`), latest causal effect, and historical engagement.
  - **Databricks Tables Used**: `pharma_sales.gold.dim_hcp_profile`, `pharma_sales.ml.hcp_clusters`, `pharma_sales.ml.causal_effects`, `pharma_sales.gold.gold_hcp_rep_month_features`
  - **Response Schema**: `HcpDetailResponse`
  - **Errors**: `404 Not Found` if HCP ID does not exist.

### 4. Call Plan (Optimization)
- **GET `/call-plan`**
  - **Description**: Returns all AI-optimized call plan results.
  - **Databricks Tables Used**: `pharma_sales.ml.optimization_results`
  - **Response Schema**: `List[OptimizationResult]`

- **GET `/call-plan/{rep_id}`**
  - **Description**: Returns optimized allocations for a specific rep.
  - **Databricks Tables Used**: `pharma_sales.ml.optimization_results`
  - **Response Schema**: `List[OptimizationResult]`

### 5. SHAP / Explanation
- **GET `/reps/{rep_id}/shap`**
  - **Description**: Returns the pre-calculated XGBoost SHAP values (feature importance) for a rep.
  - **Databricks Tables Used**: `pharma_sales.ml.shap_results`
  - **Response Schema**: `List[ShapResult]`

### 6. What-If Simulation
- **GET `/hcps/{hcp_id}/what-if`**
  - **Description**: Returns the array of pre-computed what-if scenarios (marginal effect per call) for an HCP.
  - **Databricks Tables Used**: `pharma_sales.ml.what_if_results`
  - **Response Schema**: `List[WhatIfResult]`

- **POST `/hcps/{hcp_id}/what-if/simulate`**
  - **Description**: Dynamically calculates estimated Rx given a custom call count using the ML-provided `marginal_effect_per_call`.
  - **Databricks Tables Used**: `pharma_sales.ml.what_if_results`
  - **Response Schema**: `CustomCallSimulationResponse`

### 7. Alerts
- **GET `/alerts`**
  - **Description**: Retrieves rule-based proactive insights and smart alerts.
  - **Databricks Tables Used**: `pharma_sales.ml.smart_alerts`
  - **Response Schema**: `List[SmartAlert]`

### 8. AI Coaching
- **GET `/reps/{rep_id}/coaching`**
  - **Description**: Retrieves the LLM-generated rep coaching summary.
  - **Databricks Tables Used**: `pharma_sales.ml.llm_coaching`
  - **Response Schema**: `LLMCoaching`

---

## Error Handling Updates
In `db.py`, `get_connection()` was modified to handle scenarios where Databricks credentials (`DATABRICKS_SERVER_HOSTNAME`, etc.) are missing or invalid by throwing a structured `HTTPException(status_code=503)` rather than a raw Python `ValueError`. This ensures the React frontend will receive standard JSON error responses.

## Testing Setup
A complete test suite was added under `tests/test_api.py`.
- Run with: `python -m pytest tests/`
- **Integration/Mock Mode**: As requested, test responses are generated locally using `unittest.mock.patch("routers.<router>.execute_query")`. This fulfills the requirement of testing the backend logic heavily without injecting fake data into the actual production logic or database models.

---

## Execution Summary

1. **Files Modified**:
   - `pharma-backend/db.py` (Improved error handling)
   - `pharma-backend/main.py` (Added missing router registration)
2. **Files Created**:
   - `pharma-backend/routers/call_plan.py` (New endpoints)
   - `pharma-backend/tests/conftest.py` (Test setup)
   - `pharma-backend/tests/test_api.py` (Endpoint tests)
3. **Endpoints Implemented**:
   - `/call-plan` and `/call-plan/{rep_id}`
   - (Verified `/dashboard`, `/reps`, `/hcps`, `/alerts` were already fully implemented using Databricks SQL queries in the existing repo)
4. **Databricks Tables Used**:
   - `gold.gold_rep_month_summary`, `gold.dim_rep_master`, `gold.dim_hcp_profile`, `gold.gold_hcp_rep_month_features`
   - `ml.xgboost_predictions`, `ml.causal_effects`, `ml.shap_results`, `ml.what_if_results`, `ml.optimization_results`, `ml.smart_alerts`, `ml.llm_coaching`, `ml.hcp_clusters`
5. **Tests Passed**:
   - 8 tests passing locally (`test_dashboard_summary`, `test_list_reps`, `test_get_rep_detail`, `test_list_hcps`, `test_get_hcp_detail`, `test_list_call_plans`, `test_get_rep_call_plan`, `test_get_alerts`)
6. **Blocked/Missing**:
   - Live endpoints currently return 503 until the environment variables are injected with a valid Databricks Access Token.
