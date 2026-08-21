function getApiBaseUrl() {
  if (import.meta.env.VITE_API_BASE_URL) {
    return import.meta.env.VITE_API_BASE_URL;
  }
  const hostname = typeof window !== 'undefined' && window.location.hostname ? window.location.hostname : 'localhost';
  return `http://${hostname}:8000`;
}

class ApiError extends Error {
  constructor(status, message, data) {
    super(message);
    this.status = status;
    this.data = data;
  }
}

async function fetchWithAuth(endpoint, options = {}) {
  const token = sessionStorage.getItem("pharma_jwt");
  const API_BASE_URL = getApiBaseUrl();
  
  const headers = {
    "Content-Type": "application/json",
    ...options.headers,
  };

  if (token) {
    headers["Authorization"] = `Bearer ${token}`;
  }

  let response;
  try {
    response = await fetch(`${API_BASE_URL}${endpoint}`, {
      ...options,
      headers,
    });
  } catch (error) {
    // Network error (e.g. server completely unreachable)
    throw new ApiError(503, "Data service is currently unreachable. Make sure FastAPI server is running on port 8000.", null);
  }

  if (response.status === 503) {
    throw new ApiError(503, "Live data is temporarily unavailable. Showing the latest available data.", await response.json().catch(() => ({})));
  }

  if (response.status === 401) {
    sessionStorage.removeItem("pharma_jwt");
    throw new ApiError(401, "Your session has expired. Please sign in again.", null);
  }

  if (response.status === 403) {
    const errData = await response.json().catch(() => ({}));
    throw new ApiError(403, errData.detail || "You don't have permission to view this data.", errData);
  }

  if (response.status === 404) {
    throw new ApiError(404, "Requested resource not found.", null);
  }

  if (response.status === 422) {
    throw new ApiError(422, "Invalid request data.", await response.json().catch(() => ({})));
  }

  if (!response.ok) {
    throw new ApiError(response.status, "An unexpected error occurred.", await response.json().catch(() => ({})));
  }

  return response.json();
}

export default fetchWithAuth;
