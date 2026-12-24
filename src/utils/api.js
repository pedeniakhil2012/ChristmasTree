// API client: automatically uses Cloudflare Pages Functions (/api/*) or VITE_API_URL
// when D1 is bound, and falls back to localStorage demo mode when offline/unbound.

const API_BASE = import.meta.env.VITE_API_URL?.replace(/\/$/, '') || '';

const STORAGE_KEY = 'christmas_tree_demo_items_v3';
const REVEAL_KEY = 'christmas_tree_demo_revealed_v1';
const ADMIN_TOKEN_KEY = 'christmas_tree_admin_token';

const DEFAULT_CONFIG = {
  revealDate: '2026-12-25T00:00:00+05:30',
};

const SEED_ITEMS = [
  {
    id: 'seed-letter-1',
    type: 'letter',
    recipient_name: 'Pedeni Akhil',
    creator_name: 'Priya',
    message: 'Wishing you the warmest, brightest Christmas ever, Akhil! Hope your wishes come true.',
    amount_inr: 0,
    status: 'approved',
    created_at: '2026-12-23T08:00:00.000Z',
  },
  {
    id: 'seed-letter-2',
    type: 'letter',
    recipient_name: 'Pedeni Akhil',
    creator_name: 'Rohan',
    message: 'Merry Christmas Akhil! May this year bring you endless joy and success.',
    amount_inr: 0,
    status: 'approved',
    created_at: '2026-12-23T09:15:00.000Z',
  },
];

let remoteAvailable = null;

async function checkRemoteAvailable() {
  if (remoteAvailable !== null) return remoteAvailable;
  try {
    const res = await fetch(`${API_BASE}/api/config`);
    remoteAvailable = res.ok;
  } catch {
    remoteAvailable = false;
  }
  return remoteAvailable;
}

function getDemoItems() {
  const raw = localStorage.getItem(STORAGE_KEY);
  if (!raw) {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(SEED_ITEMS));
    return SEED_ITEMS;
  }
  return JSON.parse(raw);
}

function saveDemoItems(items) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
}

function isDemoRevealed() {
  if (localStorage.getItem(REVEAL_KEY) === 'true') return true;
  return Date.now() >= Date.parse(DEFAULT_CONFIG.revealDate);
}

function fileToDataUrl(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

export async function fetchConfig() {
  if (await checkRemoteAvailable()) {
    const res = await fetch(`${API_BASE}/api/config`);
    if (res.ok) return res.json();
  }
  return { ...DEFAULT_CONFIG, revealed: isDemoRevealed() };
}

export async function fetchPublicItems() {
  if (await checkRemoteAvailable()) {
    const res = await fetch(`${API_BASE}/api/items`);
    if (res.ok) {
      const data = await res.json();
      return {
        revealed: data.revealed,
        items: data.items.map((item) => ({
          ...item,
          audioUrl: item.audioUrl
            ? item.audioUrl.startsWith('data:')
              ? item.audioUrl
              : `${API_BASE}${item.audioUrl}`
            : null,
        })),
      };
    }
  }

  const revealed = isDemoRevealed();
  const items = getDemoItems()
    .filter((i) => i.status === 'approved')
    .map((item) =>
      revealed
        ? { ...item, locked: false }
        : {
            id: item.id,
            type: item.type,
            recipient_name: item.recipient_name,
            creator_name: item.creator_name,
            created_at: item.created_at,
            locked: true,
          }
    );
  return { revealed, items };
}

export async function createFreeLetter({ recipient_name, creator_name, message, audioFile }) {
  if (await checkRemoteAvailable()) {
    const formData = new FormData();
    formData.append('recipient_name', recipient_name || 'Pedeni Akhil');
    formData.append('creator_name', creator_name);
    formData.append('message', message);
    if (audioFile) formData.append('audio', audioFile);

    const res = await fetch(`${API_BASE}/api/letters`, {
      method: 'POST',
      body: formData,
    });
    const data = await res.json();
    if (!res.ok || !data.token) {
      throw new Error(data.error || 'Submission failed: confirmation token could not be generated.');
    }
    return data;
  }

  const items = getDemoItems();
  const audioUrl = audioFile ? await fileToDataUrl(audioFile) : null;
  const randomCode = Math.random().toString(36).substring(2, 10).toUpperCase();
  const token = `XMAS-${randomCode.slice(0, 4)}-${randomCode.slice(4, 8)}`;
  const newItem = {
    id: `letter-${Date.now()}`,
    type: 'letter',
    recipient_name: (recipient_name || 'Pedeni Akhil').trim(),
    creator_name: creator_name.trim(),
    confirmation_token: token,
    message: message.trim(),
    audioUrl,
    amount_inr: 0,
    status: 'approved',
    created_at: new Date().toISOString(),
  };
  saveDemoItems([newItem, ...items]);
  return { ok: true, id: newItem.id, token };
}

export function getSavedAdminToken() {
  return localStorage.getItem(ADMIN_TOKEN_KEY) || '';
}

export function clearAdminToken() {
  localStorage.removeItem(ADMIN_TOKEN_KEY);
}

export async function adminLogin(password) {
  if (await checkRemoteAvailable()) {
    const res = await fetch(`${API_BASE}/api/admin/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ password }),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Login failed');
    localStorage.setItem(ADMIN_TOKEN_KEY, data.token);
    return data;
  }

  if (password !== 'santa2026') {
    throw new Error('Invalid admin password (demo password: santa2026)');
  }
  const token = 'demo-admin-token';
  localStorage.setItem(ADMIN_TOKEN_KEY, token);
  return { token };
}

export async function fetchAdminItems() {
  const token = getSavedAdminToken();
  if (await checkRemoteAvailable()) {
    const res = await fetch(`${API_BASE}/api/admin/items`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Unauthorized');
    return {
      revealed: data.revealed,
      items: data.items.map((item) => ({
        ...item,
        audioUrl: item.audioUrl
          ? item.audioUrl.startsWith('data:')
            ? item.audioUrl
            : `${API_BASE}${item.audioUrl}`
          : null,
      })),
    };
  }

  if (token !== 'demo-admin-token') throw new Error('Unauthorized');
  return { revealed: isDemoRevealed(), items: getDemoItems() };
}

export async function deleteAdminItem(id) {
  const token = getSavedAdminToken();
  if (await checkRemoteAvailable()) {
    const res = await fetch(`${API_BASE}/api/admin/items/${id}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${token}` },
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Delete failed');
    return data;
  }

  const updated = getDemoItems().filter((item) => item.id !== id);
  saveDemoItems(updated);
  return { ok: true };
}

export async function toggleAdminReveal(revealed) {
  const token = getSavedAdminToken();
  if (await checkRemoteAvailable()) {
    const res = await fetch(`${API_BASE}/api/admin/reveal`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ revealed }),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Failed to update reveal state');
    return data;
  }

  localStorage.setItem(REVEAL_KEY, revealed ? 'true' : 'false');
  return { ok: true, revealed };
}
