import sqlite3
from passlib.context import CryptContext

pwd_context = CryptContext(schemes=["bcrypt"], deprecated="auto")

# Rep to Manager mapping from Databricks Gold dim_rep_master
REP_DATA = [
    {"rep_id": "REP_01", "rep_name": "Abigail Thompson", "manager": "Tracy Banks", "sales_team": "Bravo"},
    {"rep_id": "REP_02", "rep_name": "Alan Ray", "manager": "James Goodwill", "sales_team": "Alfa"},
    {"rep_id": "REP_03", "rep_name": "Anne Wu", "manager": "Britanny Bold", "sales_team": "Delta"},
    {"rep_id": "REP_04", "rep_name": "Daniel Gates", "manager": "Alisha Cordwell", "sales_team": "Charlie"},
    {"rep_id": "REP_05", "rep_name": "Erica Jones", "manager": "James Goodwill", "sales_team": "Alfa"},
    {"rep_id": "REP_06", "rep_name": "Jessica Smith", "manager": "Britanny Bold", "sales_team": "Delta"},
    {"rep_id": "REP_07", "rep_name": "Jimmy Grey", "manager": "Alisha Cordwell", "sales_team": "Charlie"},
    {"rep_id": "REP_08", "rep_name": "Mary Gerrard", "manager": "Britanny Bold", "sales_team": "Delta"},
    {"rep_id": "REP_09", "rep_name": "Morris Garcia", "manager": "Tracy Banks", "sales_team": "Bravo"},
    {"rep_id": "REP_10", "rep_name": "Sheila Stones", "manager": "Britanny Bold", "sales_team": "Delta"},
    {"rep_id": "REP_11", "rep_name": "Stella Given", "manager": "Alisha Cordwell", "sales_team": "Charlie"},
    {"rep_id": "REP_12", "rep_name": "Steve Pepple", "manager": "Tracy Banks", "sales_team": "Bravo"},
    {"rep_id": "REP_13", "rep_name": "Thompson Crawford", "manager": "James Goodwill", "sales_team": "Alfa"},
]

MANAGERS = [
    {"manager_id": "James Goodwill", "username": "manager_01", "name": "James Goodwill", "team": "Alfa"},
    {"manager_id": "Tracy Banks", "username": "manager_02", "name": "Tracy Banks", "team": "Bravo"},
    {"manager_id": "Alisha Cordwell", "username": "manager_03", "name": "Alisha Cordwell", "team": "Charlie"},
    {"manager_id": "Britanny Bold", "username": "manager_04", "name": "Britanny Bold", "team": "Delta"},
]

def seed_users():
    conn = sqlite3.connect("users.db")
    cursor = conn.cursor()
    
    # Recreate users table with role, rep_id, manager_id, display_name
    cursor.execute("DROP TABLE IF EXISTS users")
    cursor.execute('''
        CREATE TABLE users (
            username TEXT PRIMARY KEY,
            password_hash TEXT NOT NULL,
            role TEXT NOT NULL,
            rep_id TEXT,
            manager_id TEXT,
            display_name TEXT
        )
    ''')
    
    # 1. Seed Admin
    admin_pass = pwd_context.hash("SuperSecretPassword123")
    cursor.execute(
        "INSERT INTO users (username, password_hash, role, rep_id, manager_id, display_name) VALUES (?, ?, ?, ?, ?, ?)",
        ("admin_user", admin_pass, "ADMIN", None, None, "Regional Sales Ops")
    )
    print("[OK] Seeded ADMIN: admin_user / SuperSecretPassword123")
    
    # 2. Seed Managers (both manager_0X and name-based aliases)
    default_manager_pass = pwd_context.hash("ManagerPass123!")
    for mgr in MANAGERS:
        cursor.execute(
            "INSERT INTO users (username, password_hash, role, rep_id, manager_id, display_name) VALUES (?, ?, ?, ?, ?, ?)",
            (mgr["username"], default_manager_pass, "MANAGER", None, mgr["manager_id"], mgr["name"])
        )
        print(f"[OK] Seeded MANAGER: {mgr['username']} -> {mgr['name']} (Team {mgr['team']}) / ManagerPass123!")
        
        # Name alias e.g. james_goodwill
        alias_user = mgr["name"].lower().replace(" ", "_")
        cursor.execute(
            "INSERT INTO users (username, password_hash, role, rep_id, manager_id, display_name) VALUES (?, ?, ?, ?, ?, ?)",
            (alias_user, default_manager_pass, "MANAGER", None, mgr["manager_id"], mgr["name"])
        )

    # 3. Seed Reps (rep_01 through rep_13)
    default_rep_pass = pwd_context.hash("RepPass123!")
    for r in REP_DATA:
        rep_uname = r["rep_id"].lower() # rep_01
        cursor.execute(
            "INSERT INTO users (username, password_hash, role, rep_id, manager_id, display_name) VALUES (?, ?, ?, ?, ?, ?)",
            (rep_uname, default_rep_pass, "REP", r["rep_id"], r["manager"], r["rep_name"])
        )
        print(f"[OK] Seeded REP: {rep_uname} -> {r['rep_id']} ({r['rep_name']}) [Reports to: {r['manager']}] / RepPass123!")

    conn.commit()
    conn.close()
    print("\nUser database initialized and seeded successfully!")

if __name__ == "__main__":
    seed_users()