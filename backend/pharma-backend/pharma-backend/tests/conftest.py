import os
import pytest
from fastapi.testclient import TestClient
from unittest.mock import patch

os.environ["TESTING"] = "true"

from main import app
from auth import get_current_user, UserMe

def override_get_current_user():
    return UserMe(username="admin_user", role="ADMIN", display_name="Regional Sales Ops")

app.dependency_overrides[get_current_user] = override_get_current_user

@pytest.fixture
def client():
    with TestClient(app) as c:
        yield c

@pytest.fixture(autouse=True)
def mock_execute_query():
    """
    Mock execute_query universally across all tests to prevent
    tests from hitting the real Databricks environment without credentials,
    and clear in-memory cache before and after each test.
    """
    from cache import clear_cache
    clear_cache()
    with patch("db.execute_query") as mock_exec:
        yield mock_exec
    clear_cache()
