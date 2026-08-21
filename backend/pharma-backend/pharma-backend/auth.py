import os
import re
import sqlite3
from datetime import datetime, timedelta
from typing import Optional, List
from fastapi import APIRouter, Depends, HTTPException, status
from fastapi.security import OAuth2PasswordBearer
from jose import JWTError, jwt
from passlib.context import CryptContext
from pydantic import BaseModel

# Environment configs
SECRET_KEY = os.getenv("JWT_SECRET_KEY", "local_dev_secret_key_change_in_production_123!")
ALGORITHM = "HS256"
ACCESS_TOKEN_EXPIRE_HOURS = int(os.getenv("JWT_EXPIRY_HOURS", "24"))
DB_PATH = os.path.join(os.path.dirname(os.path.abspath(__file__)), "users.db")

pwd_context = CryptContext(schemes=["bcrypt"], deprecated="auto")
oauth2_scheme = OAuth2PasswordBearer(tokenUrl="/auth/login")

router = APIRouter(prefix="/auth", tags=["Authentication"])


def generate_next_rep_id(cursor) -> str:
    """
    Scans existing rep_ids in users.db and dim_rep_master and generates the next unique REP_xx ID.
    """
    cursor.execute("SELECT rep_id FROM users WHERE rep_id IS NOT NULL")
    existing_rep_ids = [r[0] for r in cursor.fetchall()]
    
    max_num = 13  # Baseline for existing 13 reps REP_01 .. REP_13
    for rid in existing_rep_ids:
        if rid:
            match = re.search(r"REP_?(\d+)", rid.strip(), re.IGNORECASE)
            if match:
                try:
                    num = int(match.group(1))
                    if num > max_num:
                        max_num = num
                except ValueError:
                    pass

    next_num = max_num + 1
    while True:
        candidate = f"REP_{next_num:02d}"
        cursor.execute("SELECT 1 FROM users WHERE UPPER(rep_id) = ?", (candidate.upper(),))
        if not cursor.fetchone():
            return candidate
        next_num += 1


def generate_next_manager_id(cursor) -> str:
    """
    Scans existing manager_ids in users.db and generates the next unique manager_xx ID.
    """
    cursor.execute("SELECT manager_id, username FROM users WHERE role = 'MANAGER'")
    existing_mgr_ids = []
    for m_id, u_name in cursor.fetchall():
        if m_id:
            existing_mgr_ids.append(m_id)
        if u_name:
            existing_mgr_ids.append(u_name)
    
    max_num = 4  # Baseline for existing 4 managers manager_01 .. manager_04
    for mid in existing_mgr_ids:
        if mid:
            match = re.search(r"manager_?(\d+)", mid.strip(), re.IGNORECASE)
            if match:
                try:
                    num = int(match.group(1))
                    if num > max_num:
                        max_num = num
                except ValueError:
                    pass

    next_num = max_num + 1
    while True:
        candidate = f"manager_{next_num:02d}"
        cursor.execute("SELECT 1 FROM users WHERE LOWER(manager_id) = ? OR LOWER(username) = ?", (candidate.lower(), candidate.lower()))
        if not cursor.fetchone():
            return candidate
        next_num += 1


class LoginRequest(BaseModel):
    username: str
    password: str


class RegisterRequest(BaseModel):
    username: str
    password: str
    role: Optional[str] = "REP"
    rep_id: Optional[str] = None
    manager_id: Optional[str] = None


class RegisterResponse(BaseModel):
    message: str
    username: str
    role: str
    rep_id: Optional[str] = None
    manager_id: Optional[str] = None
    display_name: Optional[str] = None


class ManagerOption(BaseModel):
    manager_id: str
    manager_name: str
    sales_team: Optional[str] = None


class RepOption(BaseModel):
    rep_id: str
    rep_name: str
    manager: Optional[str] = None
    sales_team: Optional[str] = None


class UserMe(BaseModel):
    username: str
    role: str
    rep_id: Optional[str] = None
    manager_id: Optional[str] = None
    display_name: Optional[str] = None


class Token(BaseModel):
    access_token: str
    token_type: str
    expires_in: int
    user: UserMe


def verify_password(plain_password, hashed_password):
    return pwd_context.verify(plain_password, hashed_password)


def get_user(username: str):
    conn = sqlite3.connect(DB_PATH)
    cursor = conn.cursor()
    cursor.execute(
        "SELECT username, password_hash, role, rep_id, manager_id, display_name FROM users WHERE username = ?",
        (username,),
    )
    row = cursor.fetchone()
    conn.close()
    if row:
        return {
            "username": row[0],
            "password_hash": row[1],
            "role": row[2] or "REP",
            "rep_id": row[3],
            "manager_id": row[4],
            "display_name": row[5] or row[0],
        }
    return None


def create_access_token(data: dict, expires_delta: Optional[timedelta] = None):
    to_encode = data.copy()
    if expires_delta:
        expire = datetime.utcnow() + expires_delta
    else:
        expire = datetime.utcnow() + timedelta(hours=ACCESS_TOKEN_EXPIRE_HOURS)
    to_encode.update({"exp": expire})
    encoded_jwt = jwt.encode(to_encode, SECRET_KEY, algorithm=ALGORITHM)
    return encoded_jwt


@router.get("/managers", response_model=List[ManagerOption])
def get_auth_managers():
    """
    Returns available sales managers from existing data for registration dropdown.
    """
    managers = []
    try:
        from db import execute_query
        rows = execute_query(
            "SELECT DISTINCT manager, sales_team FROM pharma_sales.gold.dim_rep_master WHERE manager IS NOT NULL ORDER BY manager"
        )
        for r in rows:
            if r.get("manager"):
                managers.append({
                    "manager_id": r["manager"],
                    "manager_name": r["manager"],
                    "sales_team": r.get("sales_team")
                })
    except Exception:
        pass

    if not managers:
        conn = sqlite3.connect(DB_PATH)
        c = conn.cursor()
        c.execute("SELECT DISTINCT manager_id, display_name FROM users WHERE role = 'MANAGER' AND manager_id IS NOT NULL ORDER BY manager_id")
        for m_id, d_name in c.fetchall():
            managers.append({
                "manager_id": m_id,
                "manager_name": d_name or m_id,
                "sales_team": None
            })
        conn.close()

    return managers


@router.get("/reps", response_model=List[RepOption])
def get_auth_reps():
    """
    Returns the 13 sales representatives from existing data for registration dropdown.
    """
    reps = []
    try:
        from db import execute_query
        rows = execute_query(
            "SELECT rep_id, rep_name, manager, sales_team FROM pharma_sales.gold.dim_rep_master WHERE is_current = true ORDER BY rep_id"
        )
        for r in rows:
            if r.get("rep_id"):
                reps.append({
                    "rep_id": r["rep_id"],
                    "rep_name": r.get("rep_name") or r["rep_id"],
                    "manager": r.get("manager"),
                    "sales_team": r.get("sales_team")
                })
    except Exception:
        pass

    if not reps:
        conn = sqlite3.connect(DB_PATH)
        c = conn.cursor()
        c.execute("SELECT rep_id, display_name, manager_id FROM users WHERE role = 'REP' AND rep_id IS NOT NULL ORDER BY rep_id")
        for r_id, d_name, m_id in c.fetchall():
            reps.append({
                "rep_id": r_id,
                "rep_name": d_name or r_id,
                "manager": m_id,
                "sales_team": None
            })
        conn.close()

    return reps


@router.post("/register", response_model=RegisterResponse, status_code=status.HTTP_201_CREATED)
def register(credentials: RegisterRequest):
    username = credentials.username.strip()
    if not username or len(username) < 3:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Username must be at least 3 characters long.",
        )
    if not credentials.password or len(credentials.password) < 6:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Password must be at least 6 characters long.",
        )

    # Security: Public registration NEVER allows self-promotion to ADMIN
    if credentials.role and credentials.role.strip().upper() == "ADMIN":
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Administrator registration is not permitted through the public portal.",
        )

    requested_role = (credentials.role or "REP").strip().upper()
    role = "MANAGER" if requested_role == "MANAGER" else "REP"

    conn = sqlite3.connect(DB_PATH)
    cursor = conn.cursor()
    cursor.execute("""
        CREATE TABLE IF NOT EXISTS users (
            username TEXT PRIMARY KEY,
            password_hash TEXT NOT NULL,
            role TEXT NOT NULL,
            rep_id TEXT,
            manager_id TEXT,
            display_name TEXT
        )
    """)
    cursor.execute("SELECT username FROM users WHERE username = ?", (username,))
    if cursor.fetchone():
        conn.close()
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Username already registered.",
        )

    rep_id = None
    manager_id = None
    display_name = username

    if role == "REP":
        if credentials.rep_id:
            rep_id = credentials.rep_id.strip().upper()
            cursor.execute(
                "SELECT display_name, manager_id FROM users WHERE UPPER(rep_id) = ? AND role = 'REP' LIMIT 1",
                (rep_id,),
            )
            rep_row = cursor.fetchone()
            if rep_row:
                display_name = rep_row[0] or username
                manager_id = rep_row[1]
        else:
            rep_id = generate_next_rep_id(cursor)
            display_name = username
            manager_id = None
    elif role == "MANAGER":
        if credentials.manager_id:
            manager_id = credentials.manager_id.strip()
            cursor.execute(
                "SELECT display_name FROM users WHERE role = 'MANAGER' AND (manager_id = ? OR display_name = ?) LIMIT 1",
                (manager_id, manager_id),
            )
            mgr_row = cursor.fetchone()
            if mgr_row and mgr_row[0]:
                display_name = mgr_row[0]
            else:
                display_name = username
        else:
            manager_id = generate_next_manager_id(cursor)
            display_name = username
            rep_id = None

    hashed = pwd_context.hash(credentials.password)
    cursor.execute(
        "INSERT INTO users (username, password_hash, role, rep_id, manager_id, display_name) VALUES (?, ?, ?, ?, ?, ?)",
        (username, hashed, role, rep_id, manager_id, display_name),
    )
    conn.commit()
    conn.close()

    return {
        "message": "User registered successfully",
        "username": username,
        "role": role,
        "rep_id": rep_id,
        "manager_id": manager_id,
        "display_name": display_name,
    }


@router.post("/login", response_model=Token)
def login(credentials: LoginRequest):
    user = get_user(credentials.username.strip())
    if not user or not verify_password(credentials.password, user["password_hash"]):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid credentials",
            headers={"WWW-Authenticate": "Bearer"},
        )

    access_token_expires = timedelta(hours=ACCESS_TOKEN_EXPIRE_HOURS)
    user_payload = {
        "sub": user["username"],
        "role": user["role"],
        "rep_id": user["rep_id"],
        "manager_id": user["manager_id"],
        "display_name": user["display_name"],
    }
    access_token = create_access_token(
        data=user_payload, expires_delta=access_token_expires
    )

    user_me = UserMe(
        username=user["username"],
        role=user["role"],
        rep_id=user["rep_id"],
        manager_id=user["manager_id"],
        display_name=user["display_name"],
    )

    return {
        "access_token": access_token,
        "token_type": "bearer",
        "expires_in": ACCESS_TOKEN_EXPIRE_HOURS * 3600,
        "user": user_me,
    }


async def get_current_user(token: str = Depends(oauth2_scheme)) -> UserMe:
    credentials_exception = HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail="Could not validate credentials",
        headers={"WWW-Authenticate": "Bearer"},
    )
    try:
        payload = jwt.decode(token, SECRET_KEY, algorithms=[ALGORITHM])
        username: str = payload.get("sub")
        if username is None:
            raise credentials_exception
        role: str = payload.get("role", "REP")
        rep_id: Optional[str] = payload.get("rep_id")
        manager_id: Optional[str] = payload.get("manager_id")
        display_name: Optional[str] = payload.get("display_name", username)
    except JWTError:
        raise credentials_exception

    user = get_user(username)
    if user is None:
        return UserMe(
            username=username,
            role=role,
            rep_id=rep_id,
            manager_id=manager_id,
            display_name=display_name,
        )
    return UserMe(
        username=user["username"],
        role=user["role"],
        rep_id=user["rep_id"],
        manager_id=user["manager_id"],
        display_name=user["display_name"],
    )


def get_manager_rep_ids(current_user: UserMe) -> list[str]:
    """
    Dynamically returns list of rep_ids assigned to this manager from users.db without hardcoding.
    """
    if not current_user or current_user.role != "MANAGER":
        return []
    conn = sqlite3.connect(DB_PATH)
    cursor = conn.cursor()
    mgr_id = (current_user.manager_id or "").strip().lower()
    mgr_name = (current_user.display_name or "").strip().lower()
    mgr_user = (current_user.username or "").strip().lower().replace(" ", "_")

    cursor.execute("SELECT rep_id, manager_id FROM users WHERE role = 'REP' AND rep_id IS NOT NULL")
    rows = cursor.fetchall()
    conn.close()

    assigned = set()
    for r_id, m_id in rows:
        if not r_id:
            continue
        m_lower = (m_id or "").strip().lower()
        if not m_lower:
            continue
        if (
            m_lower == mgr_id
            or m_lower == mgr_name
            or m_lower.replace(" ", "_") == mgr_user
            or mgr_user in m_lower.replace(" ", "_")
            or (mgr_id and (mgr_id == m_lower or mgr_id in m_lower or m_lower in mgr_id))
            or (mgr_name and (mgr_name == m_lower or mgr_name in m_lower or m_lower in mgr_name))
        ):
            assigned.add(r_id.strip().upper())
    return sorted(list(assigned))


def check_rep_authorization(rep_id: str, current_user: UserMe):
    """
    Validates that current_user has access to view/modify rep_id data:
    - ADMIN: full access
    - REP: can ONLY access their own rep_id
    - MANAGER: can ONLY access reps dynamically assigned to them
    """
    if not current_user:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Authentication required")

    if current_user.role == "ADMIN":
        return True

    clean_target_rep = (rep_id or "").strip().upper()

    if current_user.role == "REP":
        clean_user_rep = (current_user.rep_id or "").strip().upper()
        if clean_user_rep and clean_user_rep == clean_target_rep:
            return True
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail=f"Access forbidden: REP '{current_user.username}' is not authorized to access '{rep_id}' data.",
        )

    if current_user.role == "MANAGER":
        mgr_reps = get_manager_rep_ids(current_user)
        if clean_target_rep in mgr_reps:
            return True

        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail=f"Access forbidden: Representative '{rep_id}' does not report to manager '{current_user.username}'.",
        )

    raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Access forbidden")


class ChangePasswordRequest(BaseModel):
    current_password: str
    new_password: str


class MessageResponse(BaseModel):
    message: str


@router.post("/change-password", response_model=MessageResponse)
def change_password(payload: ChangePasswordRequest, current_user: UserMe = Depends(get_current_user)):
    user = get_user(current_user.username)
    if not user or not verify_password(payload.current_password, user["password_hash"]):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Current password is incorrect.",
        )

    if len(payload.new_password) < 6:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="New password must be at least 6 characters long.",
        )

    hashed = pwd_context.hash(payload.new_password)
    conn = sqlite3.connect(DB_PATH)
    cursor = conn.cursor()
    cursor.execute("UPDATE users SET password_hash = ? WHERE username = ?", (hashed, current_user.username))
    conn.commit()
    conn.close()

    return {"message": "Password changed successfully."}


@router.get("/me", response_model=UserMe)
def read_users_me(current_user: UserMe = Depends(get_current_user)):
    return current_user