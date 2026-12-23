// API client supporting Cloudflare Worker backend (via VITE_API_URL)
// with automatic localStorage demo fallback for instant local preview.

const API_BASE = import.meta.env.VITE_API_URL?.replace(/\/$/, '') || '';

const STORAGE_KEY = 'christmas_tree_demo_items_v2';
const REVEAL_KEY = 'christmas_tree_demo_revealed_v1';
const ADMIN_TOKEN_KEY = 'christmas_tree_admin_token';

const DEFAULT_CONFIG = {
  upiId: import.meta.env.VITE_UPI_ID || 'santa.workshop@okaxis',
  merchantName: 'Christmas Tree Santa',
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
    id: 'seed-gift-1',
    type: 'gift',
    recipient_name: 'Pedeni Akhil',
    creator_name: 'Rohan',
    email: 'rohan@example.com',
    message: 'A special wrapped gift box for Pedeni Akhil — open on Christmas Day!',
    utr_number: '435812904512',
    amount_inr: 10,
    status: 'approved',
    created_at: '2026-12-23T09:15:00.000Z',
  },
  {
    id: 'seed-gift-pending-1',
    type: 'gift',
    recipient_name: 'Pedeni Akhil',
    creator_name: 'Ananya',
    email: 'ananya@example.com',
    message: 'Paid ₹10 for Pedeni Akhil! Hope Santa puts this in the bag soon.',
    utr_number: '435899112233',
    amount_inr: 10,
    status: 'pending',
    created_at: '2026-12-23T10:30:00.000Z',
  },
];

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

export function isRemoteBackend() {
  return Boolean(API_BASE);
}

export async function fetchConfig() {
  if (!API_BASE) {
    return { ...DEFAULT_CONFIG, revealed: isDemoRevealed() };
  }
  const res = await fetch(`${API_BASE}/api/config`);
  if (!res.ok) throw new Error('Failed to load config');
  return res.json();
}

export async function fetchPublicItems() {
  if (!API_BASE) {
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
              created_at: item.created_at,
              locked: true,
            }
      );
    return { revealed, items };
  }
  const res = await fetch(`${API_BASE}/api/items`);
  if (!res.ok) throw new Error('Failed to fetch items');
  const data = await res.json();
  return {
    revealed: data.revealed,
    items: data.items.map((item) => ({
      ...item,
      photoUrl: item.photoUrl ? `${API_BASE}${item.photoUrl}` : null,
      audioUrl: item.audioUrl ? `${API_BASE}${item.audioUrl}` : null,
    })),
  };
}

export async function createFreeLetter({ recipient_name, creator_name, message }) {
  if (!API_BASE) {
    const items = getDemoItems();
    const newItem = {
      id: `letter-${Date.now()}`,
      type: 'letter',
      recipient_name: recipient_name.trim(),
      creator_name: creator_name.trim(),
      message: message.trim(),
      amount_inr: 0,
      status: 'approved',
      created_at: new Date().toISOString(),
    };
    saveDemoItems([newItem, ...items]);
    return { ok: true, id: newItem.id };
  }
  const res = await fetch(`${API_BASE}/api/letters`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ recipient_name, creator_name, message }),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Failed to save letter');
  return data;
}

export async function submitPaidGift({
  recipient_name,
  creator_name,
  email,
  message,
  utr_number,
  photoFile,
  audioFile,
}) {
  if (!API_BASE) {
    const items = getDemoItems();
    const photoUrl = photoFile ? await fileToDataUrl(photoFile) : null;
    const audioUrl = audioFile ? await fileToDataUrl(audioFile) : null;
    const newItem = {
      id: `gift-${Date.now()}`,
      type: 'gift',
      recipient_name: recipient_name.trim(),
      creator_name: creator_name.trim(),
      email: email.trim(),
      message: message.trim(),
      utr_number: utr_number.trim().toUpperCase(),
      photoUrl,
      audioUrl,
      amount_inr: 10,
      status: 'pending',
      created_at: new Date().toISOString(),
    };
    saveDemoItems([newItem, ...items]);
    return { ok: true, id: newItem.id, status: 'pending' };
  }

  const formData = new FormData();
  formData.append('recipient_name', recipient_name);
  formData.append('creator_name', creator_name);
  formData.append('email', email);
  formData.append('message', message);
  formData.append('utr_number', utr_number);
  if (photoFile) formData.append('photo', photoFile);
  if (audioFile) formData.append('audio', audioFile);

  const res = await fetch(`${API_BASE}/api/gifts`, {
    method: 'POST',
    body: formData,
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Failed to submit gift');
  return data;
}

export function getSavedAdminToken() {
  return localStorage.getItem(ADMIN_TOKEN_KEY) || '';
}

export function clearAdminToken() {
  localStorage.removeItem(ADMIN_TOKEN_KEY);
}

export async function adminLogin(password) {
  if (!API_BASE) {
    if (password !== 'santa2026') {
      throw new Error('Invalid admin password (demo password: santa2026)');
    }
    const token = 'demo-admin-token';
    localStorage.setItem(ADMIN_TOKEN_KEY, token);
    return { token };
  }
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

export async function fetchAdminItems() {
  const token = getSavedAdminToken();
  if (!API_BASE) {
    if (token !== 'demo-admin-token') throw new Error('Unauthorized');
    return { revealed: isDemoRevealed(), items: getDemoItems() };
  }
  const res = await fetch(`${API_BASE}/api/admin/items`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Unauthorized');
  return {
    revealed: data.revealed,
    items: data.items.map((item) => ({
      ...item,
      photoUrl: item.photo_key ? `${API_BASE}/api/media/${encodeURIComponent(item.photo_key)}` : null,
      audioUrl: item.audio_key ? `${API_BASE}/api/media/${encodeURIComponent(item.audio_key)}` : null,
    })),
  };
}

export async function approveAdminItem(id) {
  const token = getSavedAdminToken();
  if (!API_BASE) {
    const items = getDemoItems();
    let approvedItem = null;
    const updated = items.map((item) => {
      if (item.id === id) {
        approvedItem = { ...item, status: 'approved', approved_at: new Date().toISOString() };
        return approvedItem;
      }
      return item;
    });
    saveDemoItems(updated);
    return {
      ok: true,
      demoEmailPreview: approvedItem
        ? `Email queued to ${approvedItem.email}: "Your ₹10 payment (UTR: ${approvedItem.utr_number}) is received! We have added your gift for ${approvedItem.recipient_name} in Santa's bag!"`
        : null,
    };
  }
  const res = await fetch(`${API_BASE}/api/admin/items/${id}/approve`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}` },
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Approval failed');
  return data;
}

export async function rejectAdminItem(id) {
  const token = getSavedAdminToken();
  if (!API_BASE) {
    const updated = getDemoItems().map((item) =>
      item.id === id ? { ...item, status: 'rejected' } : item
    );
    saveDemoItems(updated);
    return { ok: true };
  }
  const res = await fetch(`${API_BASE}/api/admin/items/${id}/reject`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}` },
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Rejection failed');
  return data;
}

export async function deleteAdminItem(id) {
  const token = getSavedAdminToken();
  if (!API_BASE) {
    const updated = getDemoItems().filter((item) => item.id !== id);
    saveDemoItems(updated);
    return { ok: true };
  }
  const res = await fetch(`${API_BASE}/api/admin/items/${id}`, {
    method: 'DELETE',
    headers: { Authorization: `Bearer ${token}` },
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Delete failed');
  return data;
}

export async function toggleAdminReveal(revealed) {
  const token = getSavedAdminToken();
  if (!API_BASE) {
    localStorage.setItem(REVEAL_KEY, revealed ? 'true' : 'false');
    return { ok: true, revealed };
  }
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
