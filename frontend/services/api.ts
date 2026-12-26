import type { DocumentDetail, DocumentListItem, DocumentShare, ShareRole, User } from '../types';

const API_BASE = (import.meta.env.VITE_API_URL as string | undefined)?.replace(/\/$/, '') || '';

async function request<T>(
  url: string,
  options: RequestInit = {},
  retryOnUnauthorized = true
): Promise<T> {
  const isFormData = options.body instanceof FormData;
  const headers: Record<string, string> = isFormData
    ? {}
    : { 'Content-Type': 'application/json' };

  const fullUrl = url.startsWith('http') ? url : `${API_BASE}${url}`;
  const res = await fetch(fullUrl, {
    credentials: 'include',
    ...options,
    headers: {
      ...headers,
      ...(options.headers as Record<string, string> | undefined),
    },
  });

  if (res.status === 401 && retryOnUnauthorized && !url.startsWith('/api/auth/refresh')) {
    const refreshRes = await fetch(`${API_BASE}/api/auth/refresh`, {
      method: 'POST',
      credentials: 'include',
    });
    if (refreshRes.ok) {
      return request<T>(url, options, false);
    }
  }

  if (!res.ok) {
    let message = `Request failed (${res.status})`;
    try {
      const data = (await res.json()) as { error?: string };
      if (data?.error) message = data.error;
    } catch {
      // ignore non-json error body
    }
    throw new Error(message);
  }

  return res.json() as Promise<T>;
}

export const api = {
  auth: {
    me: () => request<{ user: User }>('/api/auth/me'),
    login: (email: string, password: string) =>
      request<{ user: User }>('/api/auth/login', {
        method: 'POST',
        body: JSON.stringify({ email, password }),
      }),
    register: (name: string, email: string, password: string) =>
      request<{ user: User }>('/api/auth/register', {
        method: 'POST',
        body: JSON.stringify({ name, email, password }),
      }),
    demoSwitch: (email: string) =>
      request<{ user: User }>('/api/auth/demo-switch', {
        method: 'POST',
        body: JSON.stringify({ email }),
      }),
    logout: () => request<{ ok: boolean }>('/api/auth/logout', { method: 'POST' }),
    users: () => request<{ users: User[] }>('/api/auth/users'),
  },
  documents: {
    list: (filter: 'all' | 'owned' | 'shared' = 'all', q = '') => {
      const params = new URLSearchParams();
      if (filter !== 'all') params.set('filter', filter);
      if (q.trim()) params.set('q', q.trim());
      const qs = params.toString();
      return request<{ documents: DocumentListItem[] }>(`/api/documents${qs ? `?${qs}` : ''}`);
    },
    get: (id: string) => request<{ document: DocumentDetail }>(`/api/documents/${id}`),
    create: (title?: string) =>
      request<{ document: DocumentDetail }>('/api/documents', {
        method: 'POST',
        body: JSON.stringify({ title }),
      }),
    update: (id: string, payload: { title?: string; contentHtml?: string }) =>
      request<{ document: DocumentDetail }>(`/api/documents/${id}`, {
        method: 'PATCH',
        body: JSON.stringify(payload),
      }),
    remove: (id: string) =>
      request<{ ok: boolean }>(`/api/documents/${id}`, { method: 'DELETE' }),
    importFile: (file: File) => {
      const formData = new FormData();
      formData.append('file', file);
      return request<{ document: DocumentDetail }>('/api/documents/import', {
        method: 'POST',
        body: formData,
      });
    },
    listShares: (id: string) =>
      request<{ shares: DocumentShare[] }>(`/api/documents/${id}/shares`),
    addShare: (id: string, email: string, role: ShareRole) =>
      request<{ share: DocumentShare }>(`/api/documents/${id}/shares`, {
        method: 'POST',
        body: JSON.stringify({ email, role }),
      }),
    updateShareRole: (id: string, userId: string, role: ShareRole) =>
      request<{ ok: boolean }>(`/api/documents/${id}/shares/${userId}`, {
        method: 'PATCH',
        body: JSON.stringify({ role }),
      }),
    revokeShare: (id: string, userId: string) =>
      request<{ ok: boolean }>(`/api/documents/${id}/shares/${userId}`, {
        method: 'DELETE',
      }),
    exportMarkdown: async (id: string, fallbackTitle: string) => {
      const url = `${API_BASE}/api/documents/${id}/export`;
      let res = await fetch(url, { credentials: 'include' });
      if (res.status === 401) {
        const refreshRes = await fetch(`${API_BASE}/api/auth/refresh`, {
          method: 'POST',
          credentials: 'include',
        });
        if (refreshRes.ok) {
          res = await fetch(url, { credentials: 'include' });
        }
      }
      if (!res.ok) {
        throw new Error('Failed to export document');
      }
      const blob = await res.blob();
      const blobUrl = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = blobUrl;
      const safeName = fallbackTitle.replace(/[^a-z0-9-_ ]/gi, '').trim() || 'document';
      a.download = `${safeName}.md`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.URL.revokeObjectURL(blobUrl);
    },
  },
};
