import fetchWithAuth from './client';

export function getApiBaseUrl() {
  if (import.meta.env.VITE_API_BASE_URL) {
    return import.meta.env.VITE_API_BASE_URL;
  }
  const hostname = typeof window !== 'undefined' && window.location.hostname ? window.location.hostname : 'localhost';
  return `http://${hostname}:8000`;
}

export async function register(username, password, repId = null, role = "REP", managerId = null) {
  const API_BASE_URL = getApiBaseUrl();
  
  let response;
  try {
    response = await fetch(`${API_BASE_URL}/auth/register`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        username,
        password,
        role: role,
        rep_id: role === 'REP' ? (repId || null) : null,
        manager_id: role === 'MANAGER' ? (managerId || null) : null
      })
    });
  } catch (err) {
    throw new Error("Unable to connect to backend server. Please make sure the FastAPI server is running on port 8000.");
  }

  if (!response.ok) {
    const errData = await response.json().catch(() => ({}));
    throw new Error(errData.detail || 'Registration failed. Please try again.');
  }

  return response.json();
}

export async function getAuthManagers() {
  const API_BASE_URL = getApiBaseUrl();
  try {
    const response = await fetch(`${API_BASE_URL}/auth/managers`);
    if (!response.ok) return [];
    const data = await response.json();
    return Array.isArray(data) ? data : (data?.managers ?? []);
  } catch (err) {
    console.warn("Unable to fetch managers list:", err);
    return null;
  }
}

export async function getAuthReps() {
  const API_BASE_URL = getApiBaseUrl();
  try {
    const response = await fetch(`${API_BASE_URL}/auth/reps`);
    if (!response.ok) return [];
    const data = await response.json();
    return Array.isArray(data) ? data : (data?.reps ?? []);
  } catch (err) {
    console.warn("Unable to fetch reps list:", err);
    return null;
  }
}

export async function login(username, password) {
  const API_BASE_URL = getApiBaseUrl();
  
  let response;
  try {
    response = await fetch(`${API_BASE_URL}/auth/login`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({ username, password })
    });
  } catch (err) {
    throw new Error("Unable to connect to backend server. Please make sure the FastAPI server is running on port 8000.");
  }

  if (!response.ok) {
    const errData = await response.json().catch(() => ({}));
    throw new Error(errData.detail || 'Invalid credentials or service unavailable');
  }

  const data = await response.json();
  if (data.access_token) {
    sessionStorage.setItem('pharma_jwt', data.access_token);
    if (data.user) {
      sessionStorage.setItem('pharma_user', JSON.stringify(data.user));
    }
  }
  return data;
}

export function getCurrentUser() {
  const raw = sessionStorage.getItem('pharma_user');
  if (!raw) return null;
  try {
    return JSON.parse(raw);
  } catch (e) {
    return null;
  }
}

export function logout() {
  sessionStorage.removeItem('pharma_jwt');
  sessionStorage.removeItem('pharma_user');
}
