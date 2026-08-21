import os
import time
import logging
from typing import Any, Dict, List, Optional
from databricks import sql
from dotenv import load_dotenv
from cache import get_cached, set_cached

load_dotenv()

logger = logging.getLogger("pharma_db")

SERVER_HOSTNAME = os.getenv("DATABRICKS_SERVER_HOSTNAME")
HTTP_PATH = os.getenv("DATABRICKS_HTTP_PATH")
ACCESS_TOKEN = os.getenv("DATABRICKS_ACCESS_TOKEN")
CATALOG = os.getenv("DATABRICKS_CATALOG", "pharma_sales")

# Circuit Breaker Configuration
CIRCUIT_BREAKER_COOLDOWN = int(os.getenv("DATABRICKS_COOLDOWN_SECONDS", "300"))  # 5 minutes
_circuit_breaker_active = False
_circuit_breaker_tripped_at: Optional[float] = None
_circuit_breaker_reason: str = ""


def is_circuit_breaker_active() -> bool:
    """Returns True if the circuit breaker is currently active and within cooldown window."""
    global _circuit_breaker_active, _circuit_breaker_tripped_at
    if not _circuit_breaker_active:
        return False
    if _circuit_breaker_tripped_at and (time.time() - _circuit_breaker_tripped_at) > CIRCUIT_BREAKER_COOLDOWN:
        # Cooldown period elapsed - allow 1 probe connection attempt
        return False
    return True


def trip_circuit_breaker(reason: str = "Free daily limit reached") -> None:
    """Trip circuit breaker to avoid hammering Databricks when resource limit is hit."""
    global _circuit_breaker_active, _circuit_breaker_tripped_at, _circuit_breaker_reason
    _circuit_breaker_active = True
    _circuit_breaker_tripped_at = time.time()
    _circuit_breaker_reason = reason
    logger.warning(
        "Databricks resource limit reached (%s). Circuit breaker active for %ds. Switching to cached/fallback data.",
        reason,
        CIRCUIT_BREAKER_COOLDOWN,
    )


def reset_circuit_breaker() -> None:
    """Reset circuit breaker when a connection or query succeeds."""
    global _circuit_breaker_active, _circuit_breaker_tripped_at, _circuit_breaker_reason
    if _circuit_breaker_active:
        logger.info("Databricks connection restored. Resetting circuit breaker to live mode.")
    _circuit_breaker_active = False
    _circuit_breaker_tripped_at = None
    _circuit_breaker_reason = ""


def is_daily_limit_error(error_str: str) -> bool:
    """Detect whether exception message represents a Databricks daily limit or throttling error."""
    lower_err = error_str.lower()
    return (
        "free daily limit" in lower_err
        or "daily limit" in lower_err
        or "hit your free" in lower_err
        or "resource_exhausted" in lower_err
        or "rate limit" in lower_err
        or "limit exceeded" in lower_err
    )


def get_connection():
    """Create a connection to Databricks if configured and not circuit-broken."""
    if not SERVER_HOSTNAME or not HTTP_PATH or not ACCESS_TOKEN:
        raise ConnectionError("Databricks environment variables missing.")

    if is_circuit_breaker_active():
        raise ConnectionError(f"Databricks circuit breaker active: {_circuit_breaker_reason}")

    host = SERVER_HOSTNAME.replace("https://", "").replace("http://", "").rstrip("/")
    try:
        conn = sql.connect(
            server_hostname=host,
            http_path=HTTP_PATH,
            access_token=ACCESS_TOKEN,
            catalog=CATALOG,
        )
        reset_circuit_breaker()
        return conn
    except Exception as e:
        err_msg = str(e)
        if is_daily_limit_error(err_msg):
            trip_circuit_breaker("Free daily limit reached")
        else:
            logger.warning("Databricks connection failed: %s", err_msg)
        raise


def execute_query(
    query: str,
    params: Optional[Dict[str, Any]] = None,
    use_cache: bool = True,
    fallback_default: Optional[List[Dict[str, Any]]] = None,
) -> List[Dict[str, Any]]:
    """
    Execute query against Databricks with safe query caching and graceful circuit breaker fallback.
    Never throws 503 for dashboard requests; returns cached data or valid empty list where appropriate.
    """
    cache_key = f"{query}_{sorted(params.items()) if params else 'None'}"
    if use_cache:
        cached_result = get_cached(cache_key)
        if cached_result is not None:
            return cached_result

    # If circuit breaker is active, don't make network calls
    if is_circuit_breaker_active():
        if fallback_default is not None:
            return fallback_default
        return []

    try:
        with get_connection() as connection:
            with connection.cursor() as cursor:
                cursor.execute(query, parameters=params)
                columns = [desc[0] for desc in cursor.description] if cursor.description else []
                rows = cursor.fetchall()
                result = [dict(zip(columns, row)) for row in rows]
                reset_circuit_breaker()

        if use_cache and result:
            set_cached(cache_key, result)

        return result
    except Exception as e:
        err_msg = str(e)
        if is_daily_limit_error(err_msg):
            trip_circuit_breaker("Free daily limit reached")
        else:
            logger.warning("Databricks query failed (%s). Returning fallback data.", err_msg)

        if fallback_default is not None:
            return fallback_default
        return []