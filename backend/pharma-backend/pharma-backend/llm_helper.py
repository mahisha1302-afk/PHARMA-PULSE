import os
import json
import requests
from typing import Dict, Any, List, Optional
from dotenv import load_dotenv

load_dotenv()

GROQ_API_KEY = os.getenv("GROQ_API_KEY")
GROQ_MODEL = os.getenv("GROQ_MODEL", "openai/gpt-oss-120b")
GROQ_URL = "https://api.groq.com/openai/v1/chat/completions"

FEATURE_FRIENDLY_NAMES = {
    "avg_compliance_pct": "Call-Plan Compliance",
    "avg_actual_calls": "Average Call Volume",
    "avg_engagement_success_rate": "Engagement Success Rate",
    "avg_days_since_last_call": "Days Since Last Interaction",
    "n_hcps": "Assigned HCP Panel Size",
    "avg_priority_score": "HCP Panel Priority Score",
    "experience_years": "Rep Experience (Years)",
    "monthly_call_capacity": "Monthly Call Capacity",
    "pct_high_responsiveness": "High-Responsiveness HCP Ratio",
    "pct_medium_responsiveness": "Medium-Responsiveness HCP Ratio",
    "pct_low_responsiveness": "Low-Responsiveness HCP Ratio",
    "month": "Seasonal/Month Timing",
}

def call_groq_llm(system_prompt: str, user_prompt: str, temperature: float = 0.2, max_tokens: int = 400) -> Optional[str]:
    if not GROQ_API_KEY:
        return None
    try:
        headers = {
            "Authorization": f"Bearer {GROQ_API_KEY}",
            "Content-Type": "application/json",
        }
        payload = {
            "model": GROQ_MODEL,
            "messages": [
                {"role": "system", "content": system_prompt},
                {"role": "user", "content": user_prompt},
            ],
            "temperature": temperature,
            "max_tokens": max_tokens,
        }
        res = requests.post(GROQ_URL, headers=headers, json=payload, timeout=10)
        if res.status_code == 200:
            data = res.json()
            return data["choices"][0]["message"]["content"].strip()
        else:
            # Fallback to secondary model if model error
            payload["model"] = "openai/gpt-oss-20b"
            res2 = requests.post(GROQ_URL, headers=headers, json=payload, timeout=8)
            if res2.status_code == 200:
                return res2.json()["choices"][0]["message"]["content"].strip()
    except Exception as e:
        print(f"Groq LLM call error: {e}")
    return None


def generate_shap_business_explanation(rep_id: str, month_year: str, effectiveness_score: float, shap_rows: List[Dict[str, Any]], metrics_context: Dict[str, Any]) -> str:
    # Rule-based fallback summary first
    top_pos = [s for s in shap_rows if (s.get("shap_value") or 0) > 0][:2]
    top_neg = [s for s in shap_rows if (s.get("shap_value") or 0) < 0][:2]

    pos_names = [FEATURE_FRIENDLY_NAMES.get(s["feature_name"], s["feature_name"]) for s in top_pos]
    neg_names = [FEATURE_FRIENDLY_NAMES.get(s["feature_name"], s["feature_name"]) for s in top_neg]

    rule_explanation = []
    if pos_names:
        rule_explanation.append(f"Positive momentum is primarily driven by strong performance in {', '.join(pos_names)}.")
    if neg_names:
        rule_explanation.append(f"Score drag is currently caused by headwinds in {', '.join(neg_names)}.")
    if metrics_context.get("compliance_pct") is not None:
        rule_explanation.append(f"Overall plan compliance stands at {metrics_context['compliance_pct']:.1f}%.")

    default_text = " ".join(rule_explanation) if rule_explanation else "Model effectiveness is calculated from call compliance, panel responsiveness, and engagement success."

    system_prompt = (
        "You are an expert sales performance analyst in pharmaceutical commercial operations. "
        "Summarize the machine-learning SHAP model drivers into 3 concise, highly readable plain-English bullet points for a sales manager. "
        "Strict rules:\n"
        "1. Do NOT calculate, invent, or hallucinate numbers - ONLY explain the supplied facts.\n"
        "2. Explain *why* the rep received this score based on the positive and negative feature contributions.\n"
        "3. Keep tone objective, executive, and actionable. Max 3 bullet points, no markdown headers."
    )

    prompt_data = {
        "rep_id": rep_id,
        "period": month_year,
        "predicted_effectiveness_score": round(effectiveness_score, 2) if effectiveness_score else None,
        "key_metrics": metrics_context,
        "top_shap_features": [
            {
                "feature": FEATURE_FRIENDLY_NAMES.get(s["feature_name"], s["feature_name"]),
                "shap_impact": round(s.get("shap_value", 0), 3),
                "feature_value": s.get("feature_value"),
                "direction": "positive" if s.get("shap_value", 0) > 0 else "negative"
            }
            for s in shap_rows[:6]
        ]
    }

    llm_out = call_groq_llm(system_prompt, f"Context:\n{json.dumps(prompt_data, indent=2)}")
    return llm_out if llm_out else default_text


def generate_rep_coaching_chat(rep_id: str, rep_context: Dict[str, Any], user_message: str, chat_history: Optional[List[Dict[str, str]]] = None) -> str:
    # Check if this rep has performance data available
    has_history = any([
        (rep_context.get("effectiveness_score") or 0) > 0,
        (rep_context.get("compliance_pct") or 0) > 0,
        len(rep_context.get("top_call_allocations") or []) > 0,
        len(rep_context.get("smart_alerts") or []) > 0,
    ])

    if not has_history:
        return f"I don't have enough performance history for {rep_id} yet. Once activity data is available, I can help analyze call performance, HCP priorities, and trends."

    system_prompt = (
        f"You are the PharmaPulse Rep Assistant assisting sales representative {rep_id}. "
        "You have direct access to this representative's real Databricks ML metrics, Smart Alerts, and Knapsack-Optimized Call Plan.\n\n"
        "Authorized Facts for this Representative:\n"
        f"{json.dumps(rep_context, indent=2)}\n\n"
        "Strict Guidelines:\n"
        "1. ONLY discuss data and HCPs belonging to this rep. Never invent or hallucinate metrics or discuss unauthorized reps.\n"
        "2. When discussing call plans, always reference 'allocated_calls' as the final target/optimized call allocation (distinct from 'recommended_calls').\n"
        "3. Format structured information (such as top HCP priorities, action plans, and comparisons) using Markdown tables (e.g. | Rank | HCP ID | Current Calls | Target Allocated Calls | Estimated Rx Impact | Action |) and clean bullet points.\n"
        "4. Provide complete, fully finished answers without cutting off. Ensure all lists and tables are fully completed and closed."
    )

    messages = [{"role": "system", "content": system_prompt}]
    if chat_history:
        for msg in chat_history[-6:]:
            messages.append({"role": msg.get("role", "user"), "content": msg.get("content", "")})
    messages.append({"role": "user", "content": user_message})

    if GROQ_API_KEY:
        try:
            headers = {
                "Authorization": f"Bearer {GROQ_API_KEY}",
                "Content-Type": "application/json",
            }
            payload = {
                "model": GROQ_MODEL,
                "messages": messages,
                "temperature": 0.2,
                "max_tokens": 2048,
            }
            res = requests.post(GROQ_URL, headers=headers, json=payload, timeout=15)
            if res.status_code == 200:
                content = res.json()["choices"][0]["message"]["content"].strip()
                if content:
                    return content
        except Exception as e:
            print(f"Rep Assistant LLM error: {e}")

    # Rich, structured fallback response generated directly from authorized rep_context facts
    msg_lower = user_message.lower()

    if "priorit" in msg_lower or "call" in msg_lower or "allocat" in msg_lower:
        top_alloc = rep_context.get("top_call_allocations") or []
        rows_md = []
        for idx, row in enumerate(top_alloc[:5], start=1):
            hcp = row.get("hcp_id")
            curr = row.get("current_calls", 0)
            alloc = row.get("allocated_calls", 0)
            impact = row.get("estimated_rx_impact", 0.0)
            rec = row.get("recommendation", "maintain").capitalize()
            rows_md.append(f"| {idx} | HCP {hcp} | {curr} | {alloc} | +{impact:.1f} units | {rec} |")

        table_str = "\n".join(rows_md) if rows_md else "| 1 | None | 0 | 0 | 0 | Maintain |"

        return (
            f"### Top Call-Allocation Priorities for {rep_id}\n\n"
            f"Based on your knapsack-optimized call plan, here are your top allocated call priorities to maximize prescription yield:\n\n"
            f"| Rank | HCP ID | Current Calls | Target Allocated Calls | Estimated Rx Impact | Recommendation |\n"
            f"| :--- | :--- | :--- | :--- | :--- | :--- |\n"
            f"{table_str}\n\n"
            f"**Key Recommendation:** Focus your call capacity on accounts with positive marginal treatment effects to capture maximum Rx lift while adhering to your `{rep_context.get('compliance_pct', 0):.1f}%` compliance target."
        )

    if "risk" in msg_lower or "alert" in msg_lower or "critical" in msg_lower:
        alerts = rep_context.get("smart_alerts") or []
        crit_alerts = [a for a in alerts if "critical" in (a.get("primary_alert_category") or "").lower()]
        target_alerts = crit_alerts if crit_alerts else alerts[:5]

        rows_md = []
        for idx, row in enumerate(target_alerts[:5], start=1):
            hcp = row.get("hcp_id")
            cat = row.get("primary_alert_category", "On Track")
            curr = row.get("current_calls", 0)
            alloc = row.get("allocated_calls", 0)
            rat = row.get("alert_rationale", "Review call frequency.")
            rows_md.append(f"| {idx} | HCP {hcp} | {cat} | {curr} | {alloc} | {rat} |")

        table_str = "\n".join(rows_md) if rows_md else "| 1 | None | On Track | 0 | 0 | All accounts on track |"

        return (
            f"### Smart Alert Breakdown for {rep_id}\n\n"
            f"Here is your authorized account health summary for flagged HCPs:\n\n"
            f"| Rank | HCP ID | Alert Category | Current Calls | Target Allocated Calls | Action Rationale |\n"
            f"| :--- | :--- | :--- | :--- | :--- | :--- |\n"
            f"{table_str}\n\n"
            f"**Action Step:** Align your visits with the knapsack `allocated_calls` target to mitigate non-responsive account drag and resolve critical risks."
        )

    # General coaching fallback
    return (
        f"### PharmaPulse Rep Assistant for {rep_id}\n\n"
        f"Here is your real-time performance summary:\n\n"
        f"* **Call-Plan Compliance**: `{rep_context.get('compliance_pct', 0):.1f}%`\n"
        f"* **Predicted Effectiveness Score**: `{rep_context.get('effectiveness_score', 0):.1f}`\n"
        f"* **Prescription Growth**: `{rep_context.get('rx_growth_pct', 0):.1f}%`\n\n"
        f"**Summary Guidance:** {rep_context.get('coaching_summary') or 'Prioritize high-marginal-effect HCPs and adjust your call frequency according to your knapsack allocated call targets.'}"
    )

