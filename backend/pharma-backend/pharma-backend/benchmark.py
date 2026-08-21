import time
import os
import sys

# Ensure clean imports
sys.path.append(os.path.dirname(os.path.abspath(__file__)))
import db
db.SERVER_HOSTNAME = db.SERVER_HOSTNAME.replace('https://', '').replace('http://', '').rstrip('/')

from fastapi.testclient import TestClient
from main import app
from auth import get_current_user
from cache import clear_cache, get_cache_stats

app.dependency_overrides[get_current_user] = lambda: {'sub': 'admin_user', 'role': 'manager'}
client = TestClient(app)

test_reps = ['REP_01', 'REP_02', 'REP_03', 'REP_13']
endpoints_template = [
    '/reps/{rep}',
    '/reps/{rep}/shap',
    '/reps/{rep}/hcp-matrix',
    '/reps/{rep}/coaching',
    '/call-plan/{rep}',
]

print("=" * 72)
print("                 PHARMAPULSE AI PERFORMANCE BENCHMARK                   ")
print("=" * 72 + "\n")

results = []

for rep in test_reps:
    print(f">>> Testing Representative: {rep}")
    
    clear_cache()
    cold_times = {}
    warm_times = {}
    data_identical = True
    
    for ep_temp in endpoints_template:
        ep = ep_temp.format(rep=rep)
        
        # Cold Request
        t0 = time.perf_counter()
        res_cold = client.get(ep)
        t1 = time.perf_counter()
        cold_ms = (t1 - t0) * 1000
        cold_times[ep] = cold_ms
        
        # Warm Request (Cache Hit)
        t2 = time.perf_counter()
        res_warm = client.get(ep)
        t3 = time.perf_counter()
        warm_ms = (t3 - t2) * 1000
        warm_times[ep] = warm_ms
        
        if res_cold.json() != res_warm.json():
            data_identical = False
            print(f"   [WARNING] Data mismatch on {ep}!")
            
        speedup = cold_ms / max(warm_ms, 0.001)
        print(f"   {ep:<28} | Cold: {cold_ms:8.2f} ms | Warm: {warm_ms:6.2f} ms | Speedup: {speedup:6.1f}x")

    total_cold = sum(cold_times.values())
    total_warm = sum(warm_times.values())
    speedup = total_cold / max(total_warm, 0.001)
    status_str = "PASSED (100% Identical)" if data_identical else "FAILED"
    
    print(f"   --> Total Rep Load Time: Cold = {total_cold/1000:6.2f} s | Warm = {total_warm:6.2f} ms | Overall Speedup: {speedup:6.1f}x")
    print(f"   --> Data Integrity Verified: {status_str}\n")
    
    results.append({
        'rep': rep,
        'cold_total_s': total_cold / 1000,
        'warm_total_ms': total_warm,
        'speedup': speedup,
        'data_identical': data_identical
    })

print("=" * 72)
print("FINAL SUMMARY MATRIX")
print("=" * 72)
print(f"{'Representative':<16} | {'Cold Load (s)':<14} | {'Warm Load (ms)':<14} | {'Speedup Factor':<15} | {'Integrity'}")
print("-" * 72)
for r in results:
    int_str = "MATCH" if r['data_identical'] else "MISMATCH"
    print(f"{r['rep']:<16} | {r['cold_total_s']:>10.2f} s   | {r['warm_total_ms']:>10.2f} ms  | {r['speedup']:>11.1f}x     | {int_str}")

print("\nCache Utilization:", get_cache_stats())
