from pydantic import BaseModel, Field, ConfigDict
from typing import Optional, List, Any, Dict

# --- Base Entities ---

class DimHcpProfile(BaseModel):
    hcp_sk: Optional[Any] = None
    hcp_id: Any
    first_name: Optional[str] = None
    last_name: Optional[str] = None
    specialty: Optional[str] = None
    segment: Optional[str] = None
    territory: Optional[str] = None
    city: Optional[str] = None
    state: Optional[str] = None
    practice_type: Optional[str] = None
    account_tenure: Optional[float] = None
    opt_out_flag: Optional[bool] = None
    channel_preference: Optional[str] = None
    rep_id: Optional[str] = None
    rep_name: Optional[str] = None
    manager: Optional[str] = None
    sales_team: Optional[str] = None
    valid_from: Optional[Any] = None
    valid_to: Optional[Any] = None
    is_current: Optional[bool] = None

class DimRepMaster(BaseModel):
    rep_sk: Optional[Any] = None  # Updated to Any to handle hashes
    rep_id: str
    rep_name: Optional[str] = None
    manager: Optional[str] = None
    sales_team: Optional[str] = None
    experience_years: Optional[float] = None
    monthly_call_capacity: Optional[int] = None
    valid_from: Optional[Any] = None
    valid_to: Optional[Any] = None
    is_current: Optional[bool] = None

class GoldHcpRepMonthFeatures(BaseModel):
    hcp_sk: Optional[Any] = None
    rep_sk: Optional[Any] = None
    hcp_id: Any
    rep_id: Optional[str] = None
    territory: Optional[str] = None
    month_year: Optional[str] = None
    year: Optional[int] = None
    month: Optional[int] = None
    quarter: Optional[int] = None
    specialty: Optional[str] = None
    segment: Optional[str] = None
    practice_type: Optional[str] = None
    city: Optional[str] = None
    state: Optional[str] = None
    account_tenure: Optional[float] = None
    opt_out_flag: Optional[bool] = None
    channel_preference: Optional[str] = None
    experience_years: Optional[float] = None
    monthly_call_capacity: Optional[int] = None
    recommended_calls: Optional[int] = None
    recommended_channel: Optional[str] = None
    priority_score: Optional[float] = None
    priority_class: Optional[str] = None
    field_calls: Optional[int] = None
    phone_calls: Optional[int] = None
    digital_engagements: Optional[int] = None
    total_engagements: Optional[int] = None
    actual_calls: Optional[int] = None
    compliance_pct: Optional[float] = None
    compliance_pct_capped: Optional[float] = None
    rolling_3m_avg_actual_calls: Optional[float] = None
    rolling_3m_avg_total_engagements: Optional[float] = None
    cumulative_calls_to_date: Optional[int] = None
    cumulative_engagements_to_date: Optional[int] = None
    active_months_to_date: Optional[int] = None
    days_since_last_call: Optional[int] = None
    days_since_last_engagement: Optional[int] = None
    engagement_success_rate_pct: Optional[float] = None
    baseline_rx: Optional[float] = None
    previous_month_rx: Optional[float] = None
    current_month_rx: Optional[float] = None
    rx_growth: Optional[float] = None
    rx_growth_pct: Optional[float] = None
    is_first_month: Optional[bool] = None

class CausalEffect(BaseModel):
    model_config = ConfigDict(protected_namespaces=())
    hcp_id: Any
    rep_id: Optional[str] = None
    territory: Optional[str] = None
    month_year: Optional[str] = None
    actual_calls: Optional[int] = None
    current_month_rx: Optional[float] = None
    estimated_treatment_effect: Optional[float] = None
    effect_ci_lower_90: Optional[float] = None
    effect_ci_upper_90: Optional[float] = None
    model_run_timestamp: Optional[Any] = None
    hcp_avg_treatment_effect: Optional[float] = None
    rep_avg_treatment_effect: Optional[float] = None

class HcpCluster(BaseModel):
    model_config = ConfigDict(protected_namespaces=())
    hcp_id: Any
    cluster_id: Optional[int] = None
    responsiveness_label: Optional[str] = None
    avg_actual_calls: Optional[float] = None
    avg_total_engagements: Optional[float] = None
    avg_compliance_pct: Optional[float] = None
    avg_engagement_success_rate: Optional[float] = None
    latest_days_since_last_call: Optional[int] = None
    never_called_flag: Optional[bool] = None
    total_rx_growth: Optional[float] = None
    avg_rx_growth_pct: Optional[float] = None
    hcp_avg_treatment_effect: Optional[float] = None
    no_causal_effect_flag: Optional[bool] = None
    model_run_timestamp: Optional[Any] = None

class XGBoostPrediction(BaseModel):
    model_config = ConfigDict(protected_namespaces=())
    rep_id: str
    month_year: Optional[str] = None
    actual_avg_rx_growth_pct: Optional[float] = None
    predicted_effectiveness_score: Optional[float] = None
    avg_actual_calls: Optional[float] = None
    avg_compliance_pct: Optional[float] = None
    avg_engagement_success_rate: Optional[float] = None
    avg_days_since_last_call: Optional[float] = None
    n_hcps: Optional[int] = None
    avg_priority_score: Optional[float] = None
    experience_years: Optional[float] = None
    monthly_call_capacity: Optional[int] = None
    month: Optional[int] = None
    pct_high_responsiveness: Optional[float] = None
    pct_medium_responsiveness: Optional[float] = None
    pct_low_responsiveness: Optional[float] = None
    model_run_timestamp: Optional[Any] = None

class ShapResult(BaseModel):
    model_config = ConfigDict(protected_namespaces=())
    rep_id: str
    month_year: Optional[str] = None
    feature_name: str
    shap_value: Optional[float] = None
    base_value: Optional[float] = None

class WhatIfResult(BaseModel):
    model_config = ConfigDict(protected_namespaces=())
    hcp_id: Any
    rep_id: Optional[str] = None
    territory: Optional[str] = None
    current_state_month: Optional[str] = None
    current_calls: Optional[int] = None
    current_rx: Optional[float] = None
    marginal_effect_per_call: Optional[float] = None
    recommended_calls: Optional[int] = None
    scenario_label: Optional[str] = None
    scenario_calls: Optional[int] = None
    scenario_was_capped: Optional[bool] = None
    estimated_rx_outcome: Optional[float] = None
    estimated_rx_change: Optional[float] = None
    model_run_timestamp: Optional[Any] = None

class OptimizationResult(BaseModel):
    model_config = ConfigDict(protected_namespaces=())
    hcp_id: Any
    rep_id: Optional[str] = None
    territory: Optional[str] = None
    responsiveness_label: Optional[str] = None
    current_calls: Optional[int] = None
    current_rx: Optional[float] = None
    marginal_effect_per_call: Optional[float] = None
    recommended_calls: Optional[int] = None
    max_cap_per_hcp: Optional[int] = None
    monthly_call_capacity: Optional[int] = None
    allocated_calls: Optional[int] = None
    unused_capacity: Optional[int] = None
    estimated_rx_impact: Optional[float] = None
    recommendation: Optional[str] = None
    model_run_timestamp: Optional[Any] = None

class SmartAlert(BaseModel):
    model_config = ConfigDict(protected_namespaces=())
    hcp_id: Any  # Updated to Any to handle numeric IDs
    rep_id: Optional[str] = None
    territory: Optional[str] = None
    responsiveness_label: Optional[str] = None
    compliance_pct: Optional[float] = None
    compliance_missing_flag: Optional[bool] = None
    marginal_effect_per_call: Optional[float] = None
    current_calls: Optional[int] = None
    recommended_calls: Optional[int] = None
    allocated_calls: Optional[int] = None
    recommendation: Optional[str] = None
    primary_alert_category: Optional[str] = None
    never_engaged_flag: Optional[bool] = None
    capacity_constrained_flag: Optional[bool] = None
    alert_rationale: Optional[str] = None
    model_run_timestamp: Optional[Any] = None

class LLMCoaching(BaseModel):
    model_config = ConfigDict(protected_namespaces=())
    rep_id: str
    month_year: Optional[str] = None
    effectiveness_score: Optional[float] = None
    n_critical_risk: Optional[int] = None
    n_missed_opportunity: Optional[int] = None
    n_misallocated_effort: Optional[int] = None
    n_on_track: Optional[int] = None
    top_factors_json: Optional[str] = None
    recommend_increase_json: Optional[str] = None
    recommend_reduce_json: Optional[str] = None
    coaching_text: Optional[str] = None
    used_llm: Optional[bool] = None
    llm_error: Optional[str] = None
    model_used: Optional[str] = None
    generated_at: Optional[Any] = None


# --- Composite Endpoint Models ---

class DashboardTrendItem(BaseModel):
    month_year: str
    total_recommended_calls: Optional[int] = None
    total_actual_calls: Optional[int] = None
    compliance_pct: Optional[float] = None
    total_current_month_rx: Optional[float] = None
    total_rx_growth: Optional[float] = None
    total_rx_growth_pct: Optional[float] = None

class DistributionBucket(BaseModel):
    label: str
    count: int
    percentage: float

class DashboardDistributionResponse(BaseModel):
    performance_categories: List[DistributionBucket] = []
    rx_growth_distribution: List[DistributionBucket] = []

class DashboardFiltersResponse(BaseModel):
    months: List[str] = []
    managers: List[str] = []
    territories: List[str] = []
    sales_teams: List[str] = []

class DashboardSummaryResponse(BaseModel):
    total_reps: int
    total_hcps: int
    total_recommended_calls: Optional[int] = None
    total_actual_calls: Optional[int] = None
    avg_compliance_pct: Optional[float] = None
    total_current_month_rx: Optional[float] = None
    total_rx_growth: Optional[float] = None
    total_rx_growth_pct: Optional[float] = None
    avg_estimated_causal_impact: Optional[float] = None
    reps_needing_attention: int = 0
    high_performers: int = 0
    month_year: Optional[str] = None

class RepListItem(BaseModel):
    rep_id: str
    rep_name: Optional[str] = None
    manager: Optional[str] = None
    territory: Optional[str] = None
    sales_team: Optional[str] = None
    experience_years: Optional[float] = None
    monthly_call_capacity: Optional[int] = None
    predicted_effectiveness_score: Optional[float] = None
    compliance_pct: Optional[float] = None
    total_recommended_calls: Optional[int] = None
    total_actual_calls: Optional[int] = None
    total_current_month_rx: Optional[float] = None
    total_rx_growth: Optional[float] = None
    rx_growth_pct: Optional[float] = None
    rx_trend: Optional[str] = "Stable"
    hcp_coverage_pct: Optional[float] = None
    priority_hcp_coverage_pct: Optional[float] = None
    diagnosis: Optional[str] = "Performing Well"
    priority: Optional[str] = "Moderate"
    total_alerts: int = 0
    critical_alerts: int = 0

class ShapItem(BaseModel):
    feature_name: str
    feature_label: Optional[str] = None
    feature_value: Optional[float] = None
    shap_value: float
    abs_shap_value: Optional[float] = None
    rank_within_row: Optional[int] = None
    base_value: Optional[float] = None
    direction: str = "positive"

class ShapResponse(BaseModel):
    rep_id: str
    month_year: str
    base_value: Optional[float] = None
    predicted_score: Optional[float] = None
    business_explanation: str
    key_drivers: List[str] = []
    features: List[ShapItem] = []
    available_months: List[str] = []

class RepHcpMatrixItem(BaseModel):
    hcp_id: Any
    hcp_name: Optional[str] = None
    specialty: Optional[str] = None
    segment: Optional[str] = None
    territory: Optional[str] = None
    responsiveness_label: Optional[str] = None
    compliance_pct: Optional[float] = None
    marginal_effect_per_call: Optional[float] = None
    current_calls: Optional[int] = None
    allocated_calls: Optional[int] = None
    recommended_calls: Optional[int] = None
    recommendation: Optional[str] = None
    primary_alert_category: Optional[str] = None
    alert_rationale: Optional[str] = None
    current_rx: Optional[float] = None
    estimated_rx_impact: Optional[float] = None
    quadrant: str

class RepDetailResponse(BaseModel):
    profile: DimRepMaster
    territory: Optional[str] = None
    latest_effectiveness: Optional[XGBoostPrediction] = None
    summary_history: List[Any] = []
    effectiveness_history: List[Any] = []
    avg_causal_impact: Optional[float] = None
    priority_hcp_coverage_pct: Optional[float] = None
    top_shap_factors: List[ShapResult] = []
    alerts: List[SmartAlert] = []
    diagnosis: Optional[str] = "Performing Well"
    diagnosis_summary: Optional[str] = None
    why_reasons: List[str] = []
    key_strengths: List[str] = []
    attention_areas: List[str] = []
    recommended_focus: Optional[str] = None
    performance_class: Optional[str] = None
    available_months: List[str] = []

class HcpDetailResponse(BaseModel):
    profile: DimHcpProfile
    cluster_info: Optional[HcpCluster] = None
    latest_causal_effect: Optional[CausalEffect] = None
    activity_history: List[GoldHcpRepMonthFeatures] = []

# --- What-If & Clusters Models ---

class CustomCallSimulationRequest(BaseModel):
    custom_calls: int = Field(..., ge=0, le=15, description="Proposed call count (Max 15)")

class CustomCallSimulationResponse(BaseModel):
    hcp_id: Any
    current_calls: int
    custom_calls: int
    current_rx: float
    marginal_effect_per_call: float
    estimated_rx: float

class HcpClusterResponse(BaseModel):
    model_config = ConfigDict(protected_namespaces=())
    hcp_id: Any
    cluster_id: Optional[int] = None
    responsiveness_label: Optional[str] = None
    avg_actual_calls: Optional[float] = None
    avg_total_engagements: Optional[float] = None
    avg_compliance_pct: Optional[float] = None
    avg_engagement_success_rate: Optional[float] = None
    latest_days_since_last_call: Optional[int] = None
    never_called_flag: Optional[bool] = None
    total_rx_growth: Optional[float] = None
    avg_rx_growth_pct: Optional[float] = None
    hcp_avg_treatment_effect: Optional[float] = None
    no_causal_effect_flag: Optional[bool] = None
    model_run_timestamp: Optional[Any] = None

# --- Chatbot Models ---

class ChatRequest(BaseModel):
    message: str
    history: Optional[List[Dict[str, str]]] = None

class ChatResponse(BaseModel):
    reply: str
    rep_id: str
    context_used: Optional[Dict[str, Any]] = None