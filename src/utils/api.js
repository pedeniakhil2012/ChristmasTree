// SmartCam AI API Client
// Connects to Cloudflare Pages Functions (/api/*) when D1 is bound,
// with automatic localStorage demo fallback for instant testing.

const TOKEN_KEY = 'smartcam_viewer_token';
const DEMO_FACES_KEY = 'smartcam_demo_faces_v1';
const DEMO_CAPTURES_KEY = 'smartcam_demo_captures_v1';
const DEMO_CAMERA_KEY = 'smartcam_demo_camera_v1';

let remoteAvailable = null;

export async function isRemoteReady() {
  if (remoteAvailable !== null) return remoteAvailable;
  try {
    const res = await fetch('/api/auth/status');
    remoteAvailable = res.ok;
  } catch {
    remoteAvailable = false;
  }
  return remoteAvailable;
}

export function getViewerToken() {
  return localStorage.getItem(TOKEN_KEY) || '';
}

export function clearViewerToken() {
  localStorage.removeItem(TOKEN_KEY);
}

function euclideanDistance(a, b) {
  let sum = 0;
  for (let i = 0; i < a.length; i++) {
    const d = a[i] - b[i];
    sum += d * d;
  }
  return Math.sqrt(sum);
}

export async function fetchAuthStatus() {
  if (await isRemoteReady()) {
    const res = await fetch('/api/auth/status');
    return res.json();
  }
  const faces = JSON.parse(localStorage.getItem(DEMO_FACES_KEY) || '[]');
  return { registeredCount: faces.length, hasFaces: faces.length > 0, demo: true };
}

export async function registerFace({ name, descriptor, setupPin }) {
  if (await isRemoteReady()) {
    const res = await fetch('/api/auth/register-face', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name, descriptor, setupPin }),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Face registration failed');
    return data;
  }

  if (setupPin !== '2026') throw new Error('Invalid Setup PIN (demo PIN: 2026)');
  const faces = JSON.parse(localStorage.getItem(DEMO_FACES_KEY) || '[]');
  const item = { id: `face-${Date.now()}`, name, descriptor, created_at: new Date().toISOString() };
  localStorage.setItem(DEMO_FACES_KEY, JSON.stringify([...faces, item]));
  return { ok: true, id: item.id };
}

export async function verifyFace(descriptor) {
  if (await isRemoteReady()) {
    const res = await fetch('/api/auth/verify-face', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ descriptor }),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Face not recognized');
    localStorage.setItem(TOKEN_KEY, data.token);
    return data;
  }

  const faces = JSON.parse(localStorage.getItem(DEMO_FACES_KEY) || '[]');
  let best = null;
  let bestDist = 999;
  for (const f of faces) {
    const d = euclideanDistance(descriptor, f.descriptor);
    if (d < bestDist) {
      bestDist = d;
      best = f;
    }
  }
  if (!best || bestDist > 0.52) {
    throw new Error('Face not recognized. Access denied.');
  }
  const token = `demo-token-${best.name}`;
  localStorage.setItem(TOKEN_KEY, token);
  return { ok: true, token, name: best.name, distance: bestDist };
}

export async function reportFailedLogin({ photoBlob, reason }) {
  if (await isRemoteReady()) {
    const formData = new FormData();
    formData.append('reason', reason || 'Unrecognized face');
    if (photoBlob) formData.append('file', photoBlob, 'failed-login.jpg');
    const res = await fetch('/api/auth/failed-login', {
      method: 'POST',
      body: formData,
    });
    return res.json().catch(() => ({}));
  }

  if (photoBlob) {
    const url = await blobToDataUrl(photoBlob);
    const items = JSON.parse(localStorage.getItem(DEMO_CAPTURES_KEY) || '[]');
    const now = new Date();
    const detected_at_ist = new Intl.DateTimeFormat('en-IN', {
      timeZone: 'Asia/Kolkata',
      dateStyle: 'medium',
      timeStyle: 'medium',
    }).format(now);
    const item = {
      id: `cap-${Date.now()}`,
      kind: 'photo',
      is_anomaly: true,
      detection_label: `Failed Login: ${reason || 'Unrecognized face'}`,
      detected_at_ist,
      created_at: now.toISOString(),
      email_sent: false,
      url,
    };
    localStorage.setItem(DEMO_CAPTURES_KEY, JSON.stringify([item, ...items].slice(0, 60)));
  }
  return { ok: true };
}

export async function pushCameraFrame({ frame, cameraKey }) {
  if (await isRemoteReady()) {
    const res = await fetch('/api/camera/frame', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Camera-Key': cameraKey || 'cam2026',
      },
      body: JSON.stringify({ frame }),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Camera push failed');
    return data;
  }

  const current = JSON.parse(
    localStorage.getItem(DEMO_CAMERA_KEY) ||
      '{"facing_mode":"environment","torch":0,"zoom":1,"pan_x":0,"pan_y":0}'
  );
  current.live_frame = frame;
  current.updated_at = new Date().toISOString();
  localStorage.setItem(DEMO_CAMERA_KEY, JSON.stringify(current));
  return { ok: true, command: current };
}

export async function fetchLiveCamera() {
  const token = getViewerToken();
  if (await isRemoteReady()) {
    const res = await fetch('/api/camera/live', {
      headers: { Authorization: `Bearer ${token}` },
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Unauthorized');
    return data;
  }
  const state = JSON.parse(localStorage.getItem(DEMO_CAMERA_KEY) || 'null');
  return { state };
}

export async function sendCameraCommand(cmd) {
  const token = getViewerToken();
  if (await isRemoteReady()) {
    const res = await fetch('/api/camera/command', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(cmd),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Command failed');
    return data;
  }

  const current = JSON.parse(
    localStorage.getItem(DEMO_CAMERA_KEY) ||
      '{"facing_mode":"environment","torch":0,"zoom":1,"pan_x":0,"pan_y":0}'
  );
  const updated = {
    ...current,
    ...cmd,
    torch: cmd.torch !== undefined ? (cmd.torch ? 1 : 0) : current.torch,
    updated_at: new Date().toISOString(),
  };
  localStorage.setItem(DEMO_CAMERA_KEY, JSON.stringify(updated));
  return { ok: true, ...updated };
}

function blobToDataUrl(blob) {
  return new Promise((resolve) => {
    const r = new FileReader();
    r.onload = () => resolve(r.result);
    r.readAsDataURL(blob);
  });
}

export async function uploadCapture({ blob, kind, isAnomaly, detectionLabel, cameraKey }) {
  if (await isRemoteReady()) {
    const formData = new FormData();
    formData.append('kind', kind);
    formData.append('is_anomaly', isAnomaly ? 'true' : 'false');
    formData.append('detection_label', detectionLabel);
    formData.append('file', blob, `capture.${kind === 'video' ? 'webm' : 'jpg'}`);

    const res = await fetch('/api/captures', {
      method: 'POST',
      headers: { 'X-Camera-Key': cameraKey || 'cam2026' },
      body: formData,
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Upload failed');
    return data;
  }

  const url = await blobToDataUrl(blob);
  const items = JSON.parse(localStorage.getItem(DEMO_CAPTURES_KEY) || '[]');
  const now = new Date();
  const detected_at_ist = new Intl.DateTimeFormat('en-IN', {
    timeZone: 'Asia/Kolkata',
    dateStyle: 'medium',
    timeStyle: 'medium',
  }).format(now);
  const item = {
    id: `cap-${Date.now()}`,
    kind,
    is_anomaly: !!isAnomaly,
    detection_label: detectionLabel,
    detected_at_ist,
    created_at: now.toISOString(),
    email_sent: false,
    url,
  };
  localStorage.setItem(DEMO_CAPTURES_KEY, JSON.stringify([item, ...items].slice(0, 60)));
  return { ok: true, ...item };
}

export async function fetchCaptures({ range = '2h', anomalyOnly = false } = {}) {
  const token = getViewerToken();
  if (await isRemoteReady()) {
    const res = await fetch(
      `/api/captures?range=${encodeURIComponent(range)}&anomalyOnly=${anomalyOnly}`,
      { headers: { Authorization: `Bearer ${token}` } }
    );
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Failed to load captures');
    return {
      items: data.items.map((item) => ({
        ...item,
        url: item.url?.startsWith('data:')
          ? item.url
          : `${item.url}?token=${encodeURIComponent(token)}`,
      })),
    };
  }

  const items = JSON.parse(localStorage.getItem(DEMO_CAPTURES_KEY) || '[]');
  const cutoff = Date.now() - 2 * 3600 * 1000;
  const filtered = items.filter((i) => {
    if (range === '2h' && Date.parse(i.created_at) < cutoff) return false;
    if (anomalyOnly && !i.is_anomaly) return false;
    return true;
  });
  return { items: filtered };
}

export async function deleteCapture(id) {
  const token = getViewerToken();
  if (await isRemoteReady()) {
    const res = await fetch(`/api/captures/${encodeURIComponent(id)}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${token}` },
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Delete failed');
    return data;
  }

  const items = JSON.parse(localStorage.getItem(DEMO_CAPTURES_KEY) || '[]');
  localStorage.setItem(DEMO_CAPTURES_KEY, JSON.stringify(items.filter((i) => i.id !== id)));
  return { ok: true };
}

export async function testSmtpEmail() {
  const token = getViewerToken();
  if (!(await isRemoteReady())) {
    throw new Error('Cloudflare D1 database (DB) is not bound yet, so backend email cannot run.');
  }
  const res = await fetch('/api/test-email', {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}` },
  });
  const data = await res.json();
  if (!res.ok || !data.ok) {
    throw new Error(data.error || data.reason || 'SMTP test failed');
  }
  return data;
}
