import os
import threading
from typing import Any, Dict, List, Optional
from cachetools import TTLCache

CACHE_TTL = int(os.getenv("CACHE_TTL_SECONDS", "86400"))
_cache_lock = threading.Lock()
_cache: TTLCache = TTLCache(maxsize=5000, ttl=CACHE_TTL)


def get_cached(key: str) -> Optional[Any]:
    """Retrieve an item from the cache if present and not expired."""
    with _cache_lock:
        return _cache.get(key)


def set_cached(key: str, value: Any) -> None:
    """Store an item in the cache with the global TTL."""
    with _cache_lock:
        _cache[key] = value


def delete_cached(key: str) -> bool:
    """Delete a specific cache key."""
    with _cache_lock:
        if key in _cache:
            del _cache[key]
            return True
        return False


def clear_rep_cache(rep_id: str) -> int:
    """
    Safely invalidate all cached entries belonging to a specific representative.
    Matches keys starting with or containing the rep_id namespace (e.g. rep:REP_01:...).
    """
    with _cache_lock:
        target_keys = [k for k in _cache.keys() if f"rep:{rep_id}" in k or f":{rep_id}:" in k or k.endswith(f":{rep_id}")]
        for k in target_keys:
            del _cache[k]
        return len(target_keys)


def clear_cache() -> None:
    """Clear the entire in-memory cache."""
    with _cache_lock:
        _cache.clear()


def get_cache_stats() -> Dict[str, Any]:
    """Return cache utilization statistics."""
    with _cache_lock:
        return {
            "current_size": len(_cache),
            "max_size": _cache.maxsize,
            "ttl_seconds": _cache.ttl,
        }