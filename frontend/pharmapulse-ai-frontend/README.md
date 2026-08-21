# PharmaPulse AI Frontend

A React/Vite frontend prototype based on the provided manager and rep-performance references.

## Run
1. Install Node.js 18+.
2. In this folder run:
   npm install
   npm run dev

## Pages
- Team Performance Dashboard
- Rep Detail / Diagnosis
- HCP Opportunity Lens
- Call Plan Optimization
- AI Insights / SHAP preview

## Backend integration
The current app uses local mock data only. Replace the mock arrays and action handlers in `src/main.jsx` with your FastAPI service once the ML/API contract is finalized. The visual structure intentionally does not assume the final model output names.

## Design principles
- Enterprise dark UI with blue/green AI accents
- Manager-first workflow: Team -> Rep -> HCP -> Recommendation -> What-if
- Explicit explanation layer for model predictions
- Causal/RX impact and call-plan optimization surfaces
- Responsive layout
