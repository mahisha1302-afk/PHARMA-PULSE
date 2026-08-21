# Frontend Data Flow

This document maps the exact data flow for the cohesive Manager Journey in Phase 3.

## 1. Authentication
Login 
 ↓
`POST /auth/login` (User credentials)
 ↓
FastAPI (sqlite `users.db` auth check)
 ↓
JWT Bearer Token returned
 ↓
React (`sessionStorage.setItem('pharma_jwt')`)

## 2. Manager Dashboard
Dashboard
 ↓
`GET /dashboard/summary` & `GET /reps`
 ↓
FastAPI
 ↓
Databricks Gold (`dim_rep_master`) / ML (`causal_effects`, `xgboost_predictions`)
 ↓
React (Renders high-level KPIs and interactive Rep List)

## 3. Rep Deep Dive & Explanation
RepDetail
 ↓
`GET /reps/{rep_id}` 
 ↓
FastAPI
 ↓
Databricks Gold & ML
 ↓
React (Displays specific RX growth, AI effectiveness score, alerts)

*User clicks "Why this score?"*
 ↓
`GET /reps/{rep_id}/shap`
 ↓
FastAPI
 ↓
Databricks ML (`shap_results`)
 ↓
React (Renders SHAP bar chart)

## 4. Affected HCPs
HcpList (Filtered by rep)
 ↓
`GET /hcps?rep_id={rep_id}`
 ↓
FastAPI
 ↓
Databricks Gold (`dim_hcp_profile`) & ML (`hcp_clusters`)
 ↓
React (Table of filtered HCPs)

## 5. What-If Simulation
WhatIfSimulation
 ↓
`GET /hcps/{hcp_id}/what-if`
 ↓
FastAPI
 ↓
Databricks ML (`what_if_results` baseline)
 ↓
React (Renders slider)

*User drags slider and clicks Run Simulation*
 ↓
`POST /hcps/{hcp_id}/what-if/simulate`
 ↓
FastAPI (Calculates live `estimated_rx = current_rx + (marginal_effect * diff)`)
 ↓
React (Updates Estimated RX Impact UI)

## 6. AI Coaching & Call Plan
CoachingPlan
 ↓
`GET /call-plan/{rep_id}` & `GET /reps/{rep_id}/coaching`
 ↓
FastAPI
 ↓
Databricks ML (`optimization_results`, `llm_coaching`)
 ↓
React (Displays LLM-generated text and optimized call targets)
