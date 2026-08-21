
# PROJECT INTEGRATION AUDIT

## A. DATA INVENTORY
Based on the `bronze_layer_ingestion` configuration, the following datasets are ingested:

| File Name / Raw Table | Number of Rows | Important Columns / Primary Keys |
|---|---|---|
| `hcp_master.csv` | 500 | `hcp_id` (PK), `specialty`, `segment`, `rep_id` (FK), `territory` |
| `rep_master.csv` | 13 | `rep_id` (PK), `experience_years`, `monthly_call_capacity` |
| `hcp_rep_mapping.csv` | 500 | `hcp_id` (PK), `rep_id` (FK), `territory` |
| `territory_rep_mapping.csv` | 50 | `territory` (PK), `rep_id` (FK) |
| `hcp_rx_monthly.csv` | 6,000 | `hcp_id`, `ym` (PK), `current_month_rx`, `baseline_rx`, `rx_growth_pct` |
| `prescription_history.csv` | 26,000 | `hcp_id`, `KPI_date` (PK), `prescriptions_written` |
| `engagement_events.csv` | 11,036 | `engagement_id` (PK), `hcp_id`, `rep_id`, `engagement_date`, `outcome` |
| `call_plan(FINAL).csv` | 6,000 | `hcp_id`, `plan_period` (PK), `recommended_calls`, `priority_score` |
| `call_plan_rep_workload(final).csv` | 13 | `rep_id`, `plan_period` (PK), `total_recommended_calls` |

## B. DATABRICKS PIPELINE MAP
**Raw → Bronze**: 1:1 direct ingestion via `bronze_layer_ingestion.ipynb` to `pharma_sales.bronze.*`.
**Bronze → Silver**: Data cleaning, outlier capping, deduplication, imputation via `silver_layer.ipynb`.
**Silver → Gold**: Joins and aggregations to produce the dimensional and fact tables via `gold_layer.ipynb`.
- **Gold Tables Output**: 
  - `dim_hcp_profile`
  - `dim_rep_master`
  - `dim_territory`
  - `dim_month_calendar`
  - `fact_engagement_events`
  - `gold_hcp_rep_month_features` (Primary panel for ML)
  - `gold_rep_month_summary` (Dashboard rollup)

## C. ML INVENTORY (from `PharmaPulse_EffectivenessDNA`)
The primary analytical pipeline contains 9 sequential ML/Analytics stages:
1. **01_measure_engine**: Creates `pharma_sales.ml.measure_engine_features` from Gold tables.
2. **02_causal_forest_dml**: Causal effect estimation; outputs `pharma_sales.ml.causal_effects` (`hcp_avg_treatment_effect`).
3. **03_kmeans_hcp_clusters**: K-Means clustering; outputs `pharma_sales.ml.hcp_clusters` (`responsiveness_label`).
4. **04_xgboost_rep_effectiveness**: XGBoost rep-month model predicting Rx growth; outputs `pharma_sales.ml.xgboost_predictions`.
5. **05_shap_explainability**: Generates `pharma_sales.ml.shap_hcp_values` and `shap_rep_values`.
6. **06_what_if_analysis**: Computes scenarios; outputs `pharma_sales.ml.what_if_scenarios`.
7. **07_optimization**: Call allocation optimization; outputs `pharma_sales.ml.optimization_results`.
8. **08_smart_alerts**: Generates rule-based `pharma_sales.ml.smart_alerts`.
9. **09_llm_coaching**: Produces LLM text coaching summaries; outputs `pharma_sales.ml.llm_coaching`.

## D. STAGE 5 COMPATIBILITY CHECK
> [!WARNING]
> **Result: INCOMPATIBLE**

The `.pkl` models inside `stage5_models.zip` created by another teammate **DO NOT MATCH** the feature contracts of the primary `PharmaPulse_EffectivenessDNA` pipeline.
- Example mismatch: `rep_lens_features.pkl` expects `['hcp_count', 'planned_calls', 'actual_calls', 'previous_rx', 'rx_lift', 'compliance_pct', 'calls_per_hcp', 'rx_lift_per_hcp']`.
- The primary pipeline (`04_xgboost_rep_effectiveness`) expects: `['avg_actual_calls', 'avg_compliance_pct', 'avg_engagement_success_rate', 'avg_days_since_last_call', 'n_hcps', 'avg_priority_score', 'experience_years', 'monthly_call_capacity', 'month', 'pct_high_responsiveness', 'pct_low_responsiveness', 'pct_medium_responsiveness']`.
- **Conclusion**: These Stage 5 models cannot be safely integrated and should be kept isolated to prevent breaking the system. We will rely entirely on the primary Databricks pipeline outputs.

## E. BACKEND AUDIT
- **Framework**: FastAPI with standard structure (`main.py`, `routers/`, `models.py`, `db.py`, `auth.py`).
- **Data Models**: Pydantic models (`models.py`) perfectly match the primary Databricks Gold and ML table schemas.
- **Databricks Connector**: `db.py` uses `databricks-sql-connector` expecting ENV vars (`DATABRICKS_SERVER_HOSTNAME`, etc.).
- **Missing**: The route implementations in `routers/` need to execute the actual Databricks SQL queries to fetch from `pharma_sales.gold.*` and `pharma_sales.ml.*` instead of returning mock/empty data.

## F. FRONTEND AUDIT
- **Framework**: React with Vite.
- **State**: The entire UI is built within a single `main.jsx` file utilizing `lucide-react` and `recharts`.
- **Components**: Excellent UI coverage including Dashboard, Rep Detail, HCP Analysis, Plan Optimization, and AI Insights.
- **Missing**: All data is completely hardcoded (e.g., `const reps = [...]`, `const hcpRows = [...]`). It lacks API fetching logic to connect to the FastAPI backend.

## G. END-TO-END DATA FLOW
| Business Question | Dataset / Table | Model / Analytics | Output Table | Backend Endpoint | Frontend Page |
|---|---|---|---|---|---|
| Actual call-plan compliance? | `call_plan`, `engagement_events` | Measure Engine | `gold_rep_month_summary` | `GET /dashboard/summary` | Manager Dashboard |
| Which reps are effective? | `gold_hcp_rep_month_features` | XGBoost Effectiveness | `ml.xgboost_predictions` | `GET /reps/` | Rep Performance |
| Why is a rep effective? | `ml.xgboost_predictions` | SHAP Explainability | `ml.shap_rep_values` | `GET /reps/{id}/shap` | Rep Detail / Insights |
| Which HCPs are opportunities? | `causal_effects`, `hcp_master` | K-Means Clustering | `ml.hcp_clusters` | `GET /hcps/` | HCP Lens |
| Capacity constraint optimization? | `ml.measure_engine_features` | Optimization Logic | `ml.optimization_results` | `POST /plan/optimize` | Plan Optimization |

## H. IDENTIFY GAPS
- **ALREADY COMPLETE**: Databricks analytical pipeline (Bronze/Silver/Gold/ML), FastAPI scaffolding and Pydantic schemas, React UI components and layouts.
- **NEEDS INTEGRATION**: React frontend needs to fetch data from FastAPI instead of using hardcoded mock data.
- **NEEDS IMPLEMENTATION**: FastAPI routes need fully functioning Databricks SQL queries implemented via `db.py`.
- **OPTIONAL**: Moving the React app from a single `main.jsx` to a structured component folder hierarchy (for maintainability).
- **INCOMPATIBLE**: The `stage5_models.zip` artifacts.

## I. FINAL RECOMMENDATION (Implementation Plan)
To achieve the safest implementation, I recommend a phased approach:

**Phase 1: Backend Databricks Integration**
- Implement the required SQL queries inside the FastAPI routers (`dashboard.py`, `reps.py`, `hcps.py`, `alerts.py`).
- Verify queries successfully pull data from the `pharma_sales.gold` and `pharma_sales.ml` tables.

**Phase 2: Frontend API Wiring**
- Replace the hardcoded `const` arrays in `main.jsx` with React `useEffect` hooks that call the FastAPI endpoints.
- Ensure the loading states and API error handling are graceful.

**Phase 3: Validation**
- Confirm the UI reflects the actual Databricks outputs for Rep-level compliance, effectiveness scores, and SHAP explainability.

> [!IMPORTANT]
> Please review this audit and implementation plan. If approved, we will proceed with **Phase 1** (Backend integration) immediately.
