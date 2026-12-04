// Tiny wrapper around fetch() for talking to our backend.
// Adds the login token, turns errors into readable messages, and
// logs the user out when the token has expired.
//
// Usage: await api.get('/interviews/history'), await api.post('/auth/login', { email, password })

// Backend URL from VITE_API_URL (always ends in /api), default http://localhost:5000/api
export const BASE = (() => {
  const envUrl = (import.meta.env.VITE_API_URL || 'http://localhost:5000/api').trim().replace(/\/+$/, '');
  return envUrl.endsWith('/api') ? envUrl : `${envUrl}/api`;
})();

// isFormData = true for file uploads (the browser sets the Content-Type itself)
async function request(method, path, body, isFormData = false) {
  const token = localStorage.getItem('token');
  const headers = {};
  if (token) headers['Authorization'] = `Bearer ${token}`;
  if (!isFormData && body) headers['Content-Type'] = 'application/json';

  let res;
  try {
    res = await fetch(`${BASE}${path}`, {
      method,
      headers,
      body: isFormData ? body : (body ? JSON.stringify(body) : undefined)
    });
  } catch {
    throw Object.assign(new Error('Cannot reach the server. Make sure the backend is running and try again.'), { status: 0 });
  }

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    // Session expired or invalid: clear it and send the user back to login
    if (res.status === 401 && token && !path.startsWith('/auth/')) {
      localStorage.removeItem('token');
      window.dispatchEvent(new Event('auth:expired'));
    }
    const detail = typeof data.detail === 'string' ? data.detail : '';
    const msg = data.message || data.error || detail || `Request failed with status ${res.status}`;
    throw Object.assign(new Error(msg), { status: res.status, data });
  }
  return data;
}

const api = {
  get: (path) => request('GET', path),
  post: (path, body) => request('POST', path, body),
  put: (path, body) => request('PUT', path, body),
  delete: (path) => request('DELETE', path),
  upload: (path, form) => request('POST', path, form, true)
};

export default api;
