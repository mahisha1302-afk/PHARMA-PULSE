import pytest
from unittest.mock import patch
from datetime import datetime

def test_dashboard_summary(client):
    with patch("routers.dashboard.execute_query") as mock_exec:
        mock_exec.return_value = [{
            "total_reps": 13,
            "total_hcps": 500,
            "total_recommended_calls": 1200,
            "total_actual_calls": 950,
            "avg_compliance_pct": 85.5,
            "total_current_month_rx": 50000.0,
            "total_rx_growth": 1200.5,
            "avg_estimated_causal_impact": 4.2
        }]
        
        response = client.get("/dashboard/summary")
        assert response.status_code == 200
        data = response.json()
        assert data["total_reps"] == 13
        assert data["avg_compliance_pct"] == 85.5

def test_list_reps(client):
    with patch("routers.reps.execute_query") as mock_exec:
        mock_exec.return_value = [{
            "rep_id": "REP_01",
            "rep_name": "Test Rep",
            "manager": "Mgr",
            "sales_team": "Team A",
            "experience_years": 5.0,
            "monthly_call_capacity": 100,
            "predicted_effectiveness_score": 88.5,
            "total_alerts": 2,
            "critical_alerts": 1
        }]
        
        response = client.get("/reps")
        assert response.status_code == 200
        data = response.json()
        assert len(data) == 1
        assert data[0]["rep_id"] == "REP_01"

def test_get_rep_detail(client):
    with patch("routers.reps.execute_query") as mock_exec:
        def mock_side_effect(query, params=None, use_cache=True):
            if "dim_rep_master" in query:
                return [{"rep_sk": 1, "rep_id": params["rep_id"], "rep_name": "Test", "is_current": True}]
            elif "xgboost_predictions" in query:
                return [{"rep_id": params["rep_id"], "actual_avg_rx_growth_pct": 5.0}]
            elif "gold_rep_month_summary" in query:
                return []
            elif "causal_effects" in query:
                return [{"rep_avg_effect": 3.1}]
            elif "shap_results" in query:
                return [{"rep_id": params["rep_id"], "feature_name": "x", "rank_within_row": 1}]
            elif "smart_alerts" in query:
                return []
            return []
            
        mock_exec.side_effect = mock_side_effect
        
        response = client.get("/reps/REP_01")
        assert response.status_code == 200
        data = response.json()
        assert data["profile"]["rep_id"] == "REP_01"
        assert data["avg_causal_impact"] == 3.1

def test_list_hcps(client):
    with patch("routers.hcps.execute_query") as mock_exec:
        mock_exec.return_value = [{
            "hcp_sk": 1,
            "hcp_id": 101,
            "first_name": "Test",
            "last_name": "HCP",
            "is_current": True
        }]
        
        response = client.get("/hcps")
        assert response.status_code == 200
        data = response.json()
        assert len(data) == 1
        assert data[0]["hcp_id"] == 101

def test_get_hcp_detail(client):
    with patch("routers.hcps.execute_query") as mock_exec:
        def mock_side_effect(query, params=None, use_cache=True):
            if "dim_hcp_profile" in query:
                return [{"hcp_id": params["hcp_id"], "first_name": "A", "is_current": True}]
            elif "hcp_clusters" in query:
                return [{"hcp_id": params["hcp_id"], "cluster_id": 2}]
            elif "causal_effects" in query:
                return [{"hcp_id": params["hcp_id"], "estimated_treatment_effect": 2.5}]
            elif "gold_hcp_rep_month_features" in query:
                return []
            return []
            
        mock_exec.side_effect = mock_side_effect
        
        response = client.get("/hcps/101")
        assert response.status_code == 200
        data = response.json()
        assert str(data["profile"]["hcp_id"]) == "101"
        assert data["cluster_info"]["cluster_id"] == 2

def test_list_call_plans(client):
    with patch("routers.call_plan.execute_query") as mock_exec:
        mock_exec.return_value = [{
            "hcp_id": 101,
            "rep_id": "REP_01",
            "recommended_calls": 3,
            "estimated_rx_impact": 15.5
        }]
        
        response = client.get("/call-plan")
        assert response.status_code == 200
        data = response.json()
        assert len(data) == 1
        assert data[0]["recommended_calls"] == 3

def test_get_rep_call_plan(client):
    with patch("routers.call_plan.execute_query") as mock_exec:
        mock_exec.return_value = [{
            "hcp_id": 101,
            "rep_id": "REP_02",
            "recommended_calls": 2,
            "estimated_rx_impact": 10.0
        }]
        
        response = client.get("/call-plan/REP_02")
        assert response.status_code == 200
        data = response.json()
        assert len(data) == 1
        assert data[0]["rep_id"] == "REP_02"

def test_get_alerts(client):
    with patch("routers.alerts.execute_query") as mock_exec:
        mock_exec.return_value = [{
            "hcp_id": 101,
            "primary_alert_category": "Compliance Risk"
        }]
        
        response = client.get("/alerts")
        assert response.status_code == 200
        data = response.json()
        assert len(data) == 1
        assert data[0]["primary_alert_category"] == "Compliance Risk"


def test_rep_caching_and_invalidation(client):
    from cache import clear_cache
    clear_cache()
    
    with patch("routers.reps.execute_query") as mock_exec:
        def mock_side_effect(query, params=None, use_cache=True):
            if "dim_rep_master" in query:
                return [{"rep_sk": 1, "rep_id": params["rep_id"], "rep_name": "Test", "is_current": True}]
            return []
            
        mock_exec.side_effect = mock_side_effect
        
        # 1. First call -> executes query and populates cache
        res1 = client.get("/reps/REP_01")
        assert res1.status_code == 200
        call_count_1 = mock_exec.call_count
        assert call_count_1 > 0
        
        # 2. Second call -> CACHE HIT, execute_query is NOT called again
        res2 = client.get("/reps/REP_01")
        assert res2.status_code == 200
        assert mock_exec.call_count == call_count_1
        assert res1.json() == res2.json()
        
        # 3. Invalidate cache for REP_01
        refresh_res = client.post("/reps/REP_01/refresh")
        assert refresh_res.status_code == 200
        
        # 4. Third call -> cache miss, executes query again
        res3 = client.get("/reps/REP_01")
        assert res3.status_code == 200
        assert mock_exec.call_count > call_count_1


def test_register_and_login_flow(client):
    import uuid
    new_username = f"user_{uuid.uuid4().hex[:8]}"
    new_password = "SecurePassword123!"

    # 1. Register new user
    reg_res = client.post("/auth/register", json={"username": new_username, "password": new_password})
    assert reg_res.status_code == 201
    assert reg_res.json()["username"] == new_username

    # 2. Duplicate registration should fail
    dup_res = client.post("/auth/register", json={"username": new_username, "password": new_password})
    assert dup_res.status_code == 400
    assert "already registered" in dup_res.json()["detail"]

    # 3. Short password should fail
    short_pw_res = client.post("/auth/register", json={"username": f"user2_{uuid.uuid4().hex[:6]}", "password": "123"})
    assert short_pw_res.status_code == 400

    # 4. Login with newly registered user
    login_res = client.post("/auth/login", json={"username": new_username, "password": new_password})
    assert login_res.status_code == 200
    assert "access_token" in login_res.json()
    assert login_res.json()["user"]["username"] == new_username


def test_role_based_access_control(client):
    from auth import get_current_user, UserMe
    from main import app
    from cache import clear_cache

    clear_cache()
    
    mock_rep_profile = [{"rep_sk": 1, "rep_id": "REP_05", "rep_name": "Erica Jones", "manager": "James Goodwill", "sales_team": "Alfa", "experience_years": 5, "monthly_call_capacity": 120, "valid_from": "2025-01-01", "valid_to": None, "is_current": True}]
    mock_terr = [{"territory": "Midwest"}]
    mock_pred = [{"rep_id": "REP_05", "month_year": "2025-12", "actual_avg_rx_growth_pct": 5.2, "predicted_effectiveness_score": 78.5, "avg_actual_calls": 80, "avg_compliance_pct": 85.0, "avg_engagement_success_rate": 0.7, "avg_days_since_last_call": 10, "n_hcps": 50, "avg_priority_score": 80, "experience_years": 5, "monthly_call_capacity": 120, "month": 12, "pct_high_responsiveness": 0.3, "pct_medium_responsiveness": 0.5, "pct_low_responsiveness": 0.2, "model_run_timestamp": "2025-12-01"}]

    def mock_query(sql, params=None):
        if "dim_rep_master" in sql:
            return mock_rep_profile
        if "dim_hcp_profile" in sql:
            return mock_terr
        if "xgboost_predictions" in sql:
            return mock_pred
        return []

    with patch("routers.reps.execute_query", side_effect=mock_query):
        # 1. REP_05 user accessing REP_05 -> 200 OK
        app.dependency_overrides[get_current_user] = lambda: UserMe(username="rep_05", role="REP", rep_id="REP_05")
        res_allowed = client.get("/reps/REP_05")
        assert res_allowed.status_code == 200

        # 2. REP_05 user accessing REP_01 -> 403 Forbidden
        res_denied = client.get("/reps/REP_01")
        assert res_denied.status_code == 403
        assert "Access forbidden" in res_denied.json()["detail"]

        # 3. Manager James Goodwill (manager_01) accessing assigned rep REP_05 -> 200 OK
        clear_cache()
        app.dependency_overrides[get_current_user] = lambda: UserMe(username="manager_01", role="MANAGER", manager_id="James Goodwill")
        res_mgr_ok = client.get("/reps/REP_05")
        assert res_mgr_ok.status_code == 200

        # 4. Manager James Goodwill accessing Tracy Banks' rep REP_01 -> 403 Forbidden
        res_mgr_denied = client.get("/reps/REP_01")
        assert res_mgr_denied.status_code == 403

        # 5. ADMIN accessing any rep -> 200 OK
        clear_cache()
        app.dependency_overrides[get_current_user] = lambda: UserMe(username="admin_user", role="ADMIN")
        res_admin = client.get("/reps/REP_01")
        assert res_admin.status_code == 200


def test_change_password(client):
    import uuid
    from auth import get_current_user, UserMe
    from main import app

    test_user = f"pw_user_{uuid.uuid4().hex[:6]}"
    client.post("/auth/register", json={"username": test_user, "password": "OriginalPassword123!"})

    app.dependency_overrides[get_current_user] = lambda: UserMe(username=test_user, role="REP")

    # 1. Wrong current password -> 400 Bad Request
    bad_res = client.post("/auth/change-password", json={
        "current_password": "WrongPassword!",
        "new_password": "NewValidPassword123!"
    })
    assert bad_res.status_code == 400
    assert "Current password is incorrect" in bad_res.json()["detail"]

    # 2. Too short new password -> 400 Bad Request
    short_res = client.post("/auth/change-password", json={
        "current_password": "OriginalPassword123!",
        "new_password": "123"
    })
    assert short_res.status_code == 400

    # 3. Successful change password -> 200 OK
    ok_res = client.post("/auth/change-password", json={
        "current_password": "OriginalPassword123!",
        "new_password": "BrandNewPassword123!"
    })
    assert ok_res.status_code == 200
    assert "Password changed successfully" in ok_res.json()["message"]

    # 4. Login with new password works
    app.dependency_overrides.pop(get_current_user, None)
    new_login = client.post("/auth/login", json={"username": test_user, "password": "BrandNewPassword123!"})
    assert new_login.status_code == 200


def test_role_scoped_alerts_and_hcps(client):
    from auth import get_current_user, UserMe
    from main import app
    from cache import clear_cache

    clear_cache()
    # 1. Alerts query for REP_05
    with patch("routers.alerts.execute_query") as mock_alert_exec:
        mock_alert_exec.return_value = [{"hcp_id": 426, "rep_id": "REP_05", "primary_alert_category": "Critical Risk"}]
        app.dependency_overrides[get_current_user] = lambda: UserMe(username="rep_05", role="REP", rep_id="REP_05")
        
        res = client.get("/alerts")
        assert res.status_code == 200
        # Verify execute_query was called with rep_id scoping in params
        assert mock_alert_exec.called
        call_args = mock_alert_exec.call_args[0]
        sql_query, params = call_args[0], call_args[1]
        assert "rep_id = :scoped_rep_id" in sql_query
        assert params["scoped_rep_id"] == "REP_05"

    # 2. HCP detail authorization for REP_05
    clear_cache()
    with patch("routers.hcps.execute_query") as mock_hcp_exec:
        def mock_hcp_side_effect(sql, params=None):
            if "dim_hcp_profile" in sql and params.get("hcp_id") == "999":
                return [{"hcp_id": "999", "rep_id": "REP_01", "manager": "Tracy Banks", "is_current": True}]
            elif "dim_hcp_profile" in sql and params.get("hcp_id") == "426":
                return [{"hcp_id": "426", "rep_id": "REP_05", "manager": "James Goodwill", "is_current": True}]
            return []
            
        mock_hcp_exec.side_effect = mock_hcp_side_effect
        
def test_manager_and_rep_cross_role_isolation(client):
    from auth import get_current_user, UserMe
    from main import app
    from cache import clear_cache

    clear_cache()
    # 1. Manager James Goodwill querying /reps -> should only return James Goodwill's reps
    mock_all_reps = [
        {"rep_id": "REP_01", "rep_name": "Abigail", "manager": "Tracy Banks", "sales_team": "Bravo", "is_current": True},
        {"rep_id": "REP_02", "rep_name": "Alan", "manager": "James Goodwill", "sales_team": "Alfa", "is_current": True},
        {"rep_id": "REP_05", "rep_name": "Erica", "manager": "James Goodwill", "sales_team": "Alfa", "is_current": True},
        {"rep_id": "REP_13", "rep_name": "Thompson", "manager": "James Goodwill", "sales_team": "Alfa", "is_current": True},
    ]

    with patch("routers.reps.execute_query", return_value=mock_all_reps):
        app.dependency_overrides[get_current_user] = lambda: UserMe(username="manager_01", role="MANAGER", manager_id="James Goodwill", display_name="James Goodwill")
        res_mgr_reps = client.get("/reps")
        assert res_mgr_reps.status_code == 200
        rep_ids = [r["rep_id"] for r in res_mgr_reps.json()]
        assert "REP_01" not in rep_ids
        assert "REP_02" in rep_ids
        assert "REP_05" in rep_ids
        assert "REP_13" in rep_ids

    # 2. Manager James Goodwill querying /alerts -> query includes rep_id IN ('REP_02', 'REP_05', 'REP_13')
    clear_cache()
    with patch("routers.alerts.execute_query") as mock_alert_exec:
        mock_alert_exec.return_value = []
        app.dependency_overrides[get_current_user] = lambda: UserMe(username="manager_01", role="MANAGER", manager_id="James Goodwill", display_name="James Goodwill")
        res = client.get("/alerts")
        assert res.status_code == 200
        assert mock_alert_exec.called
        sql_query = mock_alert_exec.call_args[0][0]
        assert "rep_id IN" in sql_query
        assert "'REP_05'" in sql_query

    # 3. Manager Tracy Banks accessing James Goodwill's rep REP_05 -> 403 Forbidden
    clear_cache()
    app.dependency_overrides[get_current_user] = lambda: UserMe(username="manager_02", role="MANAGER", manager_id="Tracy Banks", display_name="Tracy Banks")
    res_forbidden = client.get("/reps/REP_05")
    assert res_forbidden.status_code == 403

    # 4. REP_05 chatting with Rep Assistant -> returns markdown response
    clear_cache()
    with patch("routers.reps.execute_query") as mock_chat_query:
        def chat_side_effect(sql, params=None, use_cache=True):
            if "xgboost_predictions" in sql:
                return [{"predicted_effectiveness_score": 82.0, "avg_compliance_pct": 88.0, "actual_avg_rx_growth_pct": 6.5}]
            elif "llm_coaching" in sql:
                return [{"coaching_text": "Focus on high-yield accounts."}]
            elif "smart_alerts" in sql:
                return [{"hcp_id": 426, "primary_alert_category": "Critical Risk", "current_calls": 1, "allocated_calls": 3, "alert_rationale": "High potential"}]
            elif "optimization_results" in sql:
                return [{"hcp_id": 426, "current_calls": 1, "allocated_calls": 3, "estimated_rx_impact": 12.4, "recommendation": "increase"}]
            return []
        mock_chat_query.side_effect = chat_side_effect

        app.dependency_overrides[get_current_user] = lambda: UserMe(username="rep_05", role="REP", rep_id="REP_05")
        chat_res = client.post("/reps/REP_05/chat", json={"message": "What are my top 3 call allocation priorities?"})
        assert chat_res.status_code == 200
        reply = chat_res.json()["reply"]
        assert "426" in reply
        assert "|" in reply  # Contains markdown table


def test_auth_managers_and_reps_endpoints(client):
    # 1. Test GET /auth/managers
    res_mgrs = client.get("/auth/managers")
    assert res_mgrs.status_code == 200
    mgrs = res_mgrs.json()
    assert isinstance(mgrs, list)
    assert len(mgrs) >= 4
    mgr_names = [m["manager_name"] for m in mgrs]
    assert "James Goodwill" in mgr_names
    assert "Tracy Banks" in mgr_names

    # 2. Test GET /auth/reps
    res_reps = client.get("/auth/reps")
    assert res_reps.status_code == 200
    reps = res_reps.json()
    assert isinstance(reps, list)
    assert len(reps) >= 13
    rep_ids = [r["rep_id"] for r in reps]
    assert "REP_01" in rep_ids
    assert "REP_05" in rep_ids
    assert "REP_13" in rep_ids


def test_registration_role_selection_and_rbac(client):
    import uuid
    from auth import get_current_user, UserMe
    from main import app
    from cache import clear_cache

    clear_cache()
    app.dependency_overrides.pop(get_current_user, None)

    # 1. Admin self-registration rejection
    admin_reg_attempt = client.post("/auth/register", json={
        "username": f"bad_admin_{uuid.uuid4().hex[:6]}",
        "password": "Password123!",
        "role": "ADMIN"
    })
    assert admin_reg_attempt.status_code == 400
    assert "Administrator registration is not permitted" in admin_reg_attempt.json()["detail"]

    # 2. Register new REP account (e.g. rep_05 identity)
    rep_username = f"new_rep_{uuid.uuid4().hex[:6]}"
    rep_reg = client.post("/auth/register", json={
        "username": rep_username,
        "password": "RepPassword123!",
        "role": "REP",
        "rep_id": "REP_05"
    })
    assert rep_reg.status_code == 201
    reg_data = rep_reg.json()
    assert reg_data["role"] == "REP"
    assert reg_data["rep_id"] == "REP_05"
    assert reg_data["display_name"] == "Erica Jones"

    # Login with new REP
    rep_login = client.post("/auth/login", json={"username": rep_username, "password": "RepPassword123!"})
    assert rep_login.status_code == 200
    rep_token = rep_login.json()["access_token"]
    rep_headers = {"Authorization": f"Bearer {rep_token}"}

    # Verify new REP can access own data, but 403 on other rep
    mock_all_reps = [
        {"rep_id": "REP_01", "rep_name": "Abigail", "manager": "Tracy Banks", "is_current": True},
        {"rep_id": "REP_05", "rep_name": "Erica", "manager": "James Goodwill", "is_current": True},
    ]
    with patch("routers.reps.execute_query", return_value=mock_all_reps):
        clear_cache()
        # Rep list only contains own rep
        res_list = client.get("/reps", headers=rep_headers)
        assert res_list.status_code == 200
        assert len(res_list.json()) == 1
        assert res_list.json()[0]["rep_id"] == "REP_05"

    # Cross-rep access -> 403
    res_cross = client.get("/reps/REP_01", headers=rep_headers)
    assert res_cross.status_code == 403

    # 3. Register new MANAGER account (James Goodwill)
    mgr_username = f"new_mgr_{uuid.uuid4().hex[:6]}"
    mgr_reg = client.post("/auth/register", json={
        "username": mgr_username,
        "password": "MgrPassword123!",
        "role": "MANAGER",
        "manager_id": "James Goodwill"
    })
    assert mgr_reg.status_code == 201
    mgr_data = mgr_reg.json()
    assert mgr_data["role"] == "MANAGER"
    assert mgr_data["manager_id"] == "James Goodwill"

    # Login with new MANAGER
    mgr_login = client.post("/auth/login", json={"username": mgr_username, "password": "MgrPassword123!"})
    assert mgr_login.status_code == 200
    mgr_token = mgr_login.json()["access_token"]
    mgr_headers = {"Authorization": f"Bearer {mgr_token}"}

    # Verify new MANAGER can access assigned rep REP_05, but 403 on Tracy's rep REP_01
    def mock_rep_side_effect(query, params=None, use_cache=True):
        if "dim_rep_master" in query:
            return [{"rep_sk": 1, "rep_id": "REP_05", "rep_name": "Erica", "is_current": True}]
        elif "xgboost_predictions" in query:
            return [{"rep_id": "REP_05", "actual_avg_rx_growth_pct": 5.0, "month_year": "2025-12"}]
        elif "gold_rep_month_summary" in query:
            return [{"month_year": "2025-12"}]
        return []

    with patch("routers.reps.execute_query", side_effect=mock_rep_side_effect):
        res_mgr_rep5 = client.get("/reps/REP_05", headers=mgr_headers)
        assert res_mgr_rep5.status_code == 200

    res_mgr_rep1 = client.get("/reps/REP_01", headers=mgr_headers)
    assert res_mgr_rep1.status_code == 403


def test_auto_id_generation_and_zero_data_handling(client):
    import uuid
    from auth import get_current_user, UserMe
    from main import app
    from cache import clear_cache

    clear_cache()
    app.dependency_overrides.pop(get_current_user, None)

    # 1. Register new Rep without providing rep_id (e.g. Mehanth) -> Auto-generates REP_xx
    rep_user = f"Mehanth_{uuid.uuid4().hex[:4]}"
    rep_res = client.post("/auth/register", json={
        "username": rep_user,
        "password": "Password123!",
        "role": "REP"
    })
    assert rep_res.status_code == 201
    rep_data = rep_res.json()
    assert rep_data["role"] == "REP"
    assert rep_data["rep_id"].startswith("REP_")
    generated_rep_id = rep_data["rep_id"]

    # Login with new Rep
    rep_login = client.post("/auth/login", json={"username": rep_user, "password": "Password123!"})
    assert rep_login.status_code == 200
    rep_token = rep_login.json()["access_token"]
    rep_headers = {"Authorization": f"Bearer {rep_token}"}

    # Verify Rep profile endpoint returns 200 with zero-data default for newly created rep
    with patch("routers.reps.execute_query", return_value=[]), \
         patch("routers.call_plan.execute_query", return_value=[]):
        clear_cache()
        profile_res = client.get(f"/reps/{generated_rep_id}", headers=rep_headers)
        assert profile_res.status_code == 200
        p_json = profile_res.json()
        assert p_json["profile"]["rep_id"] == generated_rep_id
        assert p_json["latest_effectiveness"]["predicted_effectiveness_score"] == 0.0
        assert p_json["summary_history"] == []
        assert p_json["diagnosis"] == "Onboarding"

        # Verify call plan returns 200 empty list
        cp_res = client.get(f"/call-plan/{generated_rep_id}", headers=rep_headers)
        assert cp_res.status_code == 200
        assert cp_res.json() == []

        # Verify SHAP returns 200 empty features
        shap_res = client.get(f"/reps/{generated_rep_id}/shap", headers=rep_headers)
        assert shap_res.status_code == 200
        assert shap_res.json()["features"] == []

        # Verify Rep cannot access other rep
        cross_res = client.get("/reps/REP_01", headers=rep_headers)
        assert cross_res.status_code == 403

    # 2. Register new Manager without providing manager_id (e.g. Arun) -> Auto-generates manager_xx
    mgr_user = f"Arun_{uuid.uuid4().hex[:4]}"
    mgr_res = client.post("/auth/register", json={
        "username": mgr_user,
        "password": "Password123!",
        "role": "MANAGER"
    })
    assert mgr_res.status_code == 201
    mgr_data = mgr_res.json()
    assert mgr_data["role"] == "MANAGER"
    assert mgr_data["manager_id"].startswith("manager_")
    generated_mgr_id = mgr_data["manager_id"]

    # Login with new Manager
    mgr_login = client.post("/auth/login", json={"username": mgr_user, "password": "Password123!"})
    assert mgr_login.status_code == 200
    mgr_token = mgr_login.json()["access_token"]
    mgr_headers = {"Authorization": f"Bearer {mgr_token}"}

    # Verify Manager Dashboard loads with 0 reps/0 hcps
    with patch("routers.dashboard.execute_query", return_value=[]), \
         patch("routers.reps.execute_query", return_value=[]):
        clear_cache()
        dash_res = client.get("/dashboard/summary", headers=mgr_headers)
        assert dash_res.status_code == 200
        d_json = dash_res.json()
        assert d_json["total_reps"] == 0

        # Verify Rep list for new manager is empty list
        reps_res = client.get("/reps", headers=mgr_headers)
        assert reps_res.status_code == 200
        assert reps_res.json() == []

        # Verify Manager cannot access REP_01 without assignment
        mgr_cross = client.get("/reps/REP_01", headers=mgr_headers)
        assert mgr_cross.status_code == 403


def test_diagnosis_contradiction_avoidance():
    """
    Test the senior-review contradiction case:
    Compliance = 38.4% (target 90%)
    Rx Growth = +18.2%
    Critical Risk HCPs = 20
    Causal Impact = +7.39 Rx/call
    HCP Coverage = 59.5% (target 90%)
    Predicted Score = 35.98%
    
    MUST NOT return 'High Performer' or claim high compliance.
    MUST return 'Performance Needs Attention' with clear identification of strengths vs attention areas.
    """
    from routers.reps import compute_rep_diagnosis

    diag, prio, summary, why, strengths, attention, rec = compute_rep_diagnosis(
        compliance=38.4,
        rx_growth_pct=18.2,
        predicted_score=35.98,
        crit_alerts=20,
        avg_causal=7.39,
        hcp_coverage=59.5,
    )

    # 1. Classification check
    assert diag != "High Performer", "Contradictory classification: cannot be High Performer with 38.4% compliance"
    assert "Attention" in diag or diag == "Execution Problem"
    assert prio in ("High", "Critical")

    # 2. Summary must not claim high compliance
    assert "high compliance" not in summary.lower()
    assert "exceeding targets with high compliance" not in summary.lower()

    # 3. Strengths must include positive signals
    assert any("18.2" in s for s in strengths)
    assert any("7.39" in s for s in strengths)

    # 4. Attention areas must identify below-target metrics
    assert any("38.4" in a for a in attention)
    assert any("59.5" in a for a in attention)
    assert any("20" in a for a in attention)

    # 5. Recommendation focus should target execution/coverage
    assert "execution" in rec.lower() or "coverage" in rec.lower() or "critical" in rec.lower()


def test_diagnosis_true_high_performer():
    """
    Test synthetic true high performer:
    Compliance = 88.0% (target 90%)
    Rx Growth = +12.5%
    Critical Risk HCPs = 1
    Causal Impact = +5.20 Rx/call
    HCP Coverage = 91.0% (target 90%)
    Predicted Score = 48.50%
    """
    from routers.reps import compute_rep_diagnosis

    diag, prio, summary, why, strengths, attention, rec = compute_rep_diagnosis(
        compliance=88.0,
        rx_growth_pct=12.5,
        predicted_score=48.50,
        crit_alerts=1,
        avg_causal=5.20,
        hcp_coverage=91.0,
    )

    assert diag == "High Performer"
    assert prio == "Low"
    assert "high compliance" in summary.lower() or "exceeding targets" in summary.lower()
    assert len(strengths) >= 3


def test_diagnosis_low_performer():
    """
    Test synthetic low performer:
    Compliance = 28.0%
    Rx Growth = -9.5%
    Critical Risk HCPs = 18
    Causal Impact = -0.80 Rx/call
    HCP Coverage = 35.0%
    """
    from routers.reps import compute_rep_diagnosis

    diag, prio, summary, why, strengths, attention, rec = compute_rep_diagnosis(
        compliance=28.0,
        rx_growth_pct=-9.5,
        predicted_score=15.0,
        crit_alerts=18,
        avg_causal=-0.80,
        hcp_coverage=35.0,
    )

    assert diag in ("At Risk", "Performance Needs Attention", "Execution Problem")
    assert prio == "Critical"
    assert len(attention) >= 3


# ==============================================================================
# DATABRICKS RESOURCE LIMIT & CIRCUIT BREAKER / CACHING / RBAC TESTS
# ==============================================================================

def test_databricks_daily_limit_circuit_breaker_activated():
    """
    Test that when Databricks raises a free daily limit error,
    the circuit breaker is tripped and subsequent calls are protected.
    """
    import db
    from cache import clear_cache
    from unittest.mock import patch

    clear_cache()
    db.reset_circuit_breaker()
    assert not db.is_circuit_breaker_active()

    # Call db.get_connection directly to test circuit breaker tripping
    with patch("db.sql.connect", side_effect=Exception("BAD_REQUEST: Sorry, cannot run the resource because you have hit your free daily limit.")):
        try:
            db.get_connection()
        except Exception:
            pass
        assert db.is_circuit_breaker_active(), "Circuit breaker should be active after daily limit error"

    db.reset_circuit_breaker()


def test_circuit_breaker_active_prevents_repeated_calls():
    """
    Test that when circuit breaker is active, no repeated network connections are attempted.
    """
    import db
    from cache import clear_cache
    from unittest.mock import MagicMock, patch

    clear_cache()
    db.trip_circuit_breaker("Simulated Daily Limit")

    connect_mock = MagicMock()
    with patch("db.sql.connect", connect_mock):
        try:
            db.get_connection()
        except Exception:
            pass
        connect_mock.assert_not_called()

    db.reset_circuit_breaker()


def test_databricks_failure_cache_available(client):
    """
    Test that when Databricks fails or is circuit-broken, cached responses are gracefully returned.
    """
    from cache import set_cached, clear_cache
    from db import trip_circuit_breaker, reset_circuit_breaker
    from auth import create_access_token

    clear_cache()
    token = create_access_token({"sub": "rep_test", "role": "REP", "rep_id": "REP_01", "display_name": "Test Rep"})
    headers = {"Authorization": f"Bearer {token}"}

    # Populate cache
    cached_profile = {
        "profile": {"rep_id": "REP_01", "rep_name": "Test Rep", "monthly_call_capacity": 100},
        "territory": "TERR_01",
        "latest_effectiveness": {"rep_id": "REP_01", "predicted_effectiveness_score": 38.5},
        "summary_history": [{"avg_compliance_pct": 85.0}],
        "effectiveness_history": [],
        "avg_causal_impact": 4.2,
        "priority_hcp_coverage_pct": 90.0,
        "top_shap_factors": [],
        "alerts": [],
        "diagnosis": "Performing Well",
        "diagnosis_summary": "Strong performance across accounts.",
        "why_reasons": [],
        "key_strengths": ["Compliance 85%"],
        "attention_areas": [],
        "recommended_focus": "Maintain pace.",
        "performance_class": "Performing Well",
        "available_months": ["2025-12"],
    }
    set_cached("rep:REP_01:detail", cached_profile)

    # Trip circuit breaker
    trip_circuit_breaker("Daily limit reached")

    res = client.get("/reps/REP_01", headers=headers)
    assert res.status_code == 200
    data = res.json()
    assert data["profile"]["rep_id"] == "REP_01"
    assert data["diagnosis"] == "Performing Well"

    reset_circuit_breaker()


def test_databricks_failure_no_cache_valid_empty_response(client):
    """
    Test that when Databricks fails and no cache exists, endpoints return valid empty HTTP 200 responses.
    """
    from cache import clear_cache
    from db import trip_circuit_breaker, reset_circuit_breaker
    from auth import create_access_token

    clear_cache()
    token = create_access_token({"sub": "admin_test", "role": "ADMIN", "display_name": "Admin"})
    headers = {"Authorization": f"Bearer {token}"}
    trip_circuit_breaker("Databricks offline")

    # Dashboard Summary
    with patch("routers.dashboard.execute_query", return_value=[]):
        dash_res = client.get("/dashboard/summary", headers=headers)
        assert dash_res.status_code == 200
        d_data = dash_res.json()
        assert d_data["total_reps"] == 0
        assert d_data["total_hcps"] == 0

    # Dashboard Filters
    with patch("routers.dashboard.execute_query", return_value=[]):
        filter_res = client.get("/dashboard/filters", headers=headers)
        assert filter_res.status_code == 200
        f_data = filter_res.json()
        assert "months" in f_data

    # Trends
    with patch("routers.dashboard.execute_query", return_value=[]):
        trend_res = client.get("/dashboard/trends", headers=headers)
        assert trend_res.status_code == 200
        assert trend_res.json() == []

    # Distribution
    with patch("routers.dashboard.execute_query", return_value=[]):
        dist_res = client.get("/dashboard/distribution", headers=headers)
        assert dist_res.status_code == 200

    # Alerts
    with patch("routers.alerts.execute_query", return_value=[]):
        alerts_res = client.get("/alerts", headers=headers)
        assert alerts_res.status_code == 200
        assert alerts_res.json() == []

    reset_circuit_breaker()


def test_rep_cache_isolation_rep05_cannot_receive_rep01(client):
    """
    Test strict RBAC isolation with cache: REP_05 can never receive REP_01 cached data.
    """
    from cache import set_cached, clear_cache
    import uuid

    clear_cache()

    # Pre-cache REP_01
    set_cached("rep:REP_01:detail", {
        "profile": {"rep_id": "REP_01", "rep_name": "Rep One Secret", "monthly_call_capacity": 100},
        "territory": "TERR_01",
        "latest_effectiveness": {},
        "summary_history": [],
        "effectiveness_history": [],
        "avg_causal_impact": 0.0,
        "priority_hcp_coverage_pct": 0.0,
        "top_shap_factors": [],
        "alerts": [],
        "diagnosis": "Onboarding",
        "diagnosis_summary": "Secret",
        "why_reasons": [],
        "key_strengths": [],
        "attention_areas": [],
        "recommended_focus": "",
        "performance_class": "Onboarding",
        "available_months": [],
    })

    # Register & login as REP_05
    rep5_user = f"rep5_{uuid.uuid4().hex[:4]}"
    client.post("/auth/register", json={"username": rep5_user, "password": "Password123!", "role": "REP", "rep_id": "REP_05"})
    l_res = client.post("/auth/login", json={"username": rep5_user, "password": "Password123!"})
    token = l_res.json()["access_token"]
    headers = {"Authorization": f"Bearer {token}"}

    # REP_05 attempts to access REP_01 -> MUST BE 403 Forbidden even with warm cache!
    cross_res = client.get("/reps/REP_01", headers=headers)
    assert cross_res.status_code == 403


def test_manager_cache_isolation_manager01_cannot_receive_manager02(client):
    """
    Test manager RBAC isolation: Manager Alpha cannot access Reps assigned to Manager Beta.
    """
    import uuid

    mgr_alpha = f"mgrA_{uuid.uuid4().hex[:4]}"
    client.post("/auth/register", json={"username": mgr_alpha, "password": "Password123!", "role": "MANAGER", "manager_id": "manager_01"})
    l_res = client.post("/auth/login", json={"username": mgr_alpha, "password": "Password123!"})
    token = l_res.json()["access_token"]
    headers = {"Authorization": f"Bearer {token}"}

    # REP_01 is assigned to manager_02, NOT manager_01
    cross_res = client.get("/reps/REP_01", headers=headers)
    assert cross_res.status_code == 403


def test_invalid_jwt_returns_401(client):
    """
    Test that invalid/missing JWT returns HTTP 401 Unauthorized.
    """
    from auth import get_current_user
    from main import app

    app.dependency_overrides.pop(get_current_user, None)
    res = client.get("/dashboard/summary", headers={"Authorization": "Bearer invalid_garbage_token"})
    assert res.status_code == 401


def test_unauthorized_rep_access_returns_403(client):
    """
    Test that authenticated rep attempting to access another rep returns HTTP 403 Forbidden.
    """
    from auth import create_access_token

    token = create_access_token({"sub": "rep1_user", "role": "REP", "rep_id": "REP_01", "display_name": "Rep One"})
    headers = {"Authorization": f"Bearer {token}"}
    res = client.get("/reps/REP_05", headers=headers)
    assert res.status_code == 403


def test_valid_new_rep_zero_analytics_returns_200(client):
    """
    Test that a valid new Rep with no historical analytics returns a clean HTTP 200 empty profile.
    """
    import uuid
    from db import trip_circuit_breaker, reset_circuit_breaker
    from cache import clear_cache
    from auth import get_current_user
    from main import app

    clear_cache()
    app.dependency_overrides.pop(get_current_user, None)
    trip_circuit_breaker("Simulate offline")

    new_user = f"Mehanth_{uuid.uuid4().hex[:4]}"
    client.post("/auth/register", json={"username": new_user, "password": "Password123!", "role": "REP"})
    l_res = client.post("/auth/login", json={"username": new_user, "password": "Password123!"})
    token = l_res.json()["access_token"]
    rep_id = l_res.json()["user"]["rep_id"]
    headers = {"Authorization": f"Bearer {token}"}

    with patch("routers.reps.execute_query", return_value=[]), \
         patch("routers.call_plan.execute_query", return_value=[]):
        # Fetch profile
        prof_res = client.get(f"/reps/{rep_id}", headers=headers)
        assert prof_res.status_code == 200
        p_data = prof_res.json()
        assert p_data["profile"]["rep_id"] == rep_id
        assert p_data["diagnosis"] == "Onboarding"
        assert p_data["summary_history"] == []

        # Fetch call plan
        cp_res = client.get(f"/call-plan/{rep_id}", headers=headers)
        assert cp_res.status_code == 200
        assert cp_res.json() == []

        # Chatbot test for new rep
        chat_res = client.post(f"/reps/{rep_id}/chat", json={"message": "What are my priorities?"}, headers=headers)
        assert chat_res.status_code == 200
        chat_data = chat_res.json()
        assert "not have enough performance history" in chat_data["reply"].lower() or "once activity data is available" in chat_data["reply"].lower()

    reset_circuit_breaker()










