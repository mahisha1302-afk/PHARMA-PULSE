import os
from fastapi import FastAPI, Depends
from fastapi.middleware.cors import CORSMiddleware
from routers import dashboard, reps, hcps, alerts, call_plan

# +++ 1. Ensure this import is here +++
from auth import router as auth_router, get_current_user 

app = FastAPI(
    title="Pharma Sales Intelligence API",
    description="REST API serving data from Databricks Unity Catalog with JWT Auth",
    version="1.1.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:5173",
        "http://127.0.0.1:5173",
        "http://localhost:5174",
        "http://127.0.0.1:5174",
        "http://localhost:3000",
        "http://127.0.0.1:3000",
        "https://pharma-pulse-production-d1da.up.railway.app",
    ],
    allow_origin_regex=r"https?://(localhost|127\.0\.0\.1)(:\d+)?|https://.*\.up\.railway\.app",
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# +++ 2. Ensure this line is here to register the /auth endpoints +++
app.include_router(auth_router)

@app.get("/", tags=["Health"])
def health_check():
    return {"status": "ok", "message": "Pharma Sales Intelligence API is running securely."}

# Protected routes (requires valid Bearer token)
app.include_router(dashboard.router, dependencies=[Depends(get_current_user)])
app.include_router(reps.router, dependencies=[Depends(get_current_user)])
app.include_router(hcps.router, dependencies=[Depends(get_current_user)])
app.include_router(alerts.router, dependencies=[Depends(get_current_user)])
app.include_router(call_plan.router, dependencies=[Depends(get_current_user)])