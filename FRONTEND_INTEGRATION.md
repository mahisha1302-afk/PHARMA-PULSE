# Frontend Integration Documentation

This document describes the Phase 3 frontend integration of the PharmaPulse AI project, fulfilling the user journey mapping outlined in the integration plan.

## Component Flow & API Mapping

### 1. Manager Dashboard (`src/components/Dashboard.jsx`)
- **API Endpoint**: `GET /dashboard/summary`
- **Databricks Source**: `pharma_sales.gold.gold_rep_month_summary`, `pharma_sales.ml.causal_effects`
- **Displayed Metrics**: Total Reps, AVG Compliance, Total RX Growth, Avg Causal Impact
- **User Action**: Views high-level KPI, clicks a Rep in the `RepList.jsx` table.
- **Next Step**: Navigates to Rep Analysis (`/reps/{rep_id}`).

### 2. Rep Analysis (`src/components/RepDetail.jsx`)
- **API Endpoint**: `GET /reps/{rep_id}`
- **Databricks Source**: `pharma_sales.gold.dim_rep_master`, `pharma_sales.ml.xgboost_predictions`, `pharma_sales.ml.smart_alerts`
- **Displayed Metrics**: Effectiveness Score, Compliance, RX Growth, Alerts.
- **User Action**: Clicks "Why this score?" or "Inspect Affected HCPs" or "View Optimized Plan & Coaching".
- **Next Step**: Navigates to SHAP explanation or HCP list or Coaching.

### 3. SHAP Explanation (`src/components/ShapExplanation.jsx`)
- **API Endpoint**: `GET /reps/{rep_id}/shap`
- **Databricks Source**: `pharma_sales.ml.shap_results`
- **Displayed Metrics**: Factor Name, SHAP Value, Rank
- **User Action**: Views factors impacting the effectiveness score.

### 4. Affected HCPs (`src/components/HcpList.jsx`)
- **API Endpoint**: `GET /hcps?rep_id={rep_id}`
- **Databricks Source**: `pharma_sales.gold.dim_hcp_profile`
- **Displayed Metrics**: HCP identity, Territory, Segment, Cluster Label.
- **User Action**: Clicks on a specific HCP.
- **Next Step**: Navigates to What-If Simulation for that HCP.

### 5. What-If Simulation (`src/components/WhatIfSimulation.jsx`)
- **API Endpoint (Baseline)**: `GET /hcps/{hcp_id}/what-if`
- **Databricks Source**: `pharma_sales.ml.what_if_results`
- **API Endpoint (Live)**: `POST /hcps/{hcp_id}/what-if/simulate`
- **Displayed Metrics**: Current Calls, Current RX, Marginal Effect Per Call, Estimated RX Impact
- **User Action**: Uses the slider to simulate custom call volume and calculates estimated RX.

### 6. AI Coaching & Call Plan (`src/components/CoachingPlan.jsx`)
- **API Endpoint**: `GET /call-plan/{rep_id}` and `GET /reps/{rep_id}/coaching`
- **Databricks Source**: `pharma_sales.ml.optimization_results`, `pharma_sales.ml.llm_coaching`
- **Displayed Metrics**: Coaching summary, Target HCPs, Recommended Calls, Est. Impact.
- **User Action**: Reads the recommended plan.

## Handling Mock Data & Errors
- The frontend no longer uses hardcoded arrays or fake KPIs.
- The `useApi.js` custom hook strictly catches 503 (Data Unavailable) errors and displays a clear `ErrorState` ("Data temporarily unavailable") without falling back to mock UI.
- All requests go through `fetchWithAuth` in `client.js` which automatically attaches JWT tokens stored upon login.
