/**
 * PharmaPulse AI - Metric Definitions & Metadata Dictionary
 * Grounded directly in Databricks Gold tables, XGBoost regression, and EconML CausalForestDML models.
 */

export const METRIC_DEFINITIONS = {
  predictedRxGrowth: {
    id: "predictedRxGrowth",
    name: "PREDICTED RX GROWTH",
    shortName: "PREDICTED RX GROWTH",
    subtext: "XGBoost ML model score",
    modelName: "XGBRegressor",
    targetVariable: "avg_rx_growth_pct",
    unit: "%",
    direction: "higher_is_better",
    tooltip: {
      title: "XGBoost Predicted Rx Growth Score",
      what: "Rep-month predictive score output by an XGBoost regression model trained on commercial execution features.",
      how: "Calculated from call compliance, panel responsiveness mix (High/Medium/Low), priority scores, and call capacity to estimate expected prescription growth percentage (avg_rx_growth_pct).",
      interpretation: "Higher values indicate stronger predicted sales effectiveness and higher expected prescription yield. (e.g. +35.98% indicates an expected 35.98% Rx growth under current rep execution patterns).",
      direction: "Higher is better",
      sourceTable: "pharma_sales.ml.xgboost_predictions"
    }
  },

  causalImpact: {
    id: "causalImpact",
    name: "AVG CAUSAL IMPACT",
    shortName: "CAUSAL IMPACT",
    subtext: "Estimated incremental prescriptions per additional call",
    modelName: "CausalForestDML (EconML)",
    targetVariable: "estimated_treatment_effect",
    unit: "Rx/call",
    direction: "higher_is_better",
    tooltip: {
      title: "Average Marginal Causal Effect",
      what: "The true causal prescription lift estimated by Double Machine Learning (EconML CausalForestDML).",
      how: "Controls for confounding variables and baseline prescription momentum to isolate the exact incremental prescription lift produced per representative visit.",
      interpretation: "Positive values (e.g. +7.39 Rx) represent additional prescriptions generated per additional call. Values near zero or negative indicate call saturation or diminishing returns.",
      direction: "Higher is better",
      sourceTable: "pharma_sales.ml.causal_effects"
    }
  },

  compliance: {
    id: "compliance",
    name: "CALL-PLAN COMPLIANCE",
    shortName: "COMPLIANCE",
    subtext: "Adherence to knapsack optimization plan",
    unit: "%",
    target: 90,
    direction: "higher_is_better",
    tooltip: {
      title: "Call-Plan Compliance %",
      what: "Percentage of knapsack-recommended calls completed by the sales representative during the period.",
      how: "Actual completed calls divided by recommended calls in the optimization plan: (actual_calls / recommended_calls) * 100.",
      interpretation: "Corporate target is 90% adherence. Values above 90% mean full plan execution. Below 60% indicates execution gaps that reduce territory potential.",
      direction: "Higher is better (Target: 90%)",
      sourceTable: "pharma_sales.gold.gold_rep_month_summary"
    }
  },

  hcpCoverage: {
    id: "hcpCoverage",
    name: "HCP PANEL COVERAGE",
    shortName: "PANEL COVERAGE",
    subtext: "Assigned HCP interaction breadth",
    unit: "%",
    target: 90,
    direction: "higher_is_better",
    tooltip: {
      title: "HCP Panel Coverage %",
      what: "Percentage of assigned HCPs in the territory panel who received at least one commercial interaction.",
      how: "Count of unique HCPs visited divided by total assigned HCP panel size: (visited_hcps / total_panel_hcps) * 100.",
      interpretation: "Corporate benchmark is 90% panel coverage. Low coverage (<60%) leaves high-potential HCPs unengaged, triggering critical risk alerts.",
      direction: "Higher is better (Target: 90%)",
      sourceTable: "pharma_sales.gold.gold_rep_month_summary"
    }
  },

  rxGrowth: {
    id: "rxGrowth",
    name: "RX VOLUME GROWTH",
    shortName: "RX GROWTH",
    subtext: "Total territory prescription growth",
    unit: "%",
    direction: "higher_is_better",
    tooltip: {
      title: "Territory Prescription Growth",
      what: "Longitudinal percentage change in prescription volume across the representative's account panel.",
      how: "Calculated from total current month Rx volume vs previous month baseline: (total_rx_growth / (current_rx - rx_growth)) * 100.",
      interpretation: "Positive percentages indicate expanding market share and prescription uptake. Negative values indicate territory volume decay.",
      direction: "Higher is better",
      sourceTable: "pharma_sales.gold.gold_rep_month_summary"
    }
  },

  smartAlerts: {
    id: "smartAlerts",
    name: "SMART ALERTS & RISKS",
    shortName: "ALERTS",
    subtext: "Algorithmic account anomaly flags",
    unit: "Alerts",
    direction: "lower_is_better",
    tooltip: {
      title: "Smart Account Health Alerts",
      what: "Automated account alerts generated from Causal ML and compliance tracking.",
      how: "Identifies Critical Risk (high marginal potential but 0 calls), Missed Opportunity, and Misallocated Effort accounts.",
      interpretation: "Fewer critical alerts indicates well-allocated sales representative effort.",
      direction: "Lower is better",
      sourceTable: "pharma_sales.ml.smart_alerts"
    }
  }
};
