// REST client for the application tier. Base URL is relative so the same build works behind any host.
const API_BASE = import.meta.env.VITE_API_BASE_URL || '/api';

async function request(path, options = {}) {
  const res = await fetch(`${API_BASE}${path}`, {
    headers: { 'Content-Type': 'application/json' },
    ...options,
  });
  if (res.status === 204) return null;
  let body = null;
  try {
    body = await res.json();
  } catch {
    body = null;
  }
  if (!res.ok) {
    const details = body?.details?.length ? `: ${body.details.join('; ')}` : '';
    throw new Error(`${body?.error || `Request failed (${res.status})`}${details}`);
  }
  return body;
}

export const api = {
  listTasks: (status) => request(`/tasks${status && status !== 'all' ? `?status=${status}` : ''}`),
  getStats: () => request('/tasks/stats'),
  createTask: (task) => request('/tasks', { method: 'POST', body: JSON.stringify(task) }),
  updateTask: (id, changes) => request(`/tasks/${id}`, { method: 'PUT', body: JSON.stringify(changes) }),
  deleteTask: (id) => request(`/tasks/${id}`, { method: 'DELETE' }),
};
