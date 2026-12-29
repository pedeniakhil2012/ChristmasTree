// Cloudflare Pages Function for SmartCam AI Security System
// Handles: Face Registration & Verification, Live Camera Stream & Remote Turn/Zoom/Torch Controls,
// Last 2 Hours & Anomalous Photo/Video Storage (D1 + R2), and Cloudflare Email Sending REST API Alerts.

const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, DELETE, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization, X-Camera-Key',
};

function json(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'Content-Type': 'application/json', ...CORS_HEADERS },
  });
}

let schemaReady = false;

async function ensureSchema(db) {
  if (schemaReady) return;
  await db
    .prepare(
      `CREATE TABLE IF NOT EXISTS faces (
        id TEXT PRIMARY KEY,
        name TEXT NOT NULL,
        descriptor TEXT NOT NULL,
        created_at TEXT NOT NULL
      )`
    )
    .run();

  await db
    .prepare(
      `CREATE TABLE IF NOT EXISTS captures (
        id TEXT PRIMARY KEY,
        kind TEXT NOT NULL CHECK(kind IN ('photo', 'video')),
        is_anomaly INTEGER NOT NULL DEFAULT 0,
        detection_label TEXT NOT NULL,
        r2_key TEXT,
        inline_data TEXT,
        mime_type TEXT NOT NULL,
        detected_at_ist TEXT NOT NULL,
        created_at TEXT NOT NULL,
        email_sent INTEGER NOT NULL DEFAULT 0
      )`
    )
    .run();

  await db
    .prepare(
      `CREATE TABLE IF NOT EXISTS camera_state (
        id TEXT PRIMARY KEY,
        facing_mode TEXT NOT NULL DEFAULT 'environment',
        torch INTEGER NOT NULL DEFAULT 0,
        zoom REAL NOT NULL DEFAULT 1.0,
        pan_x REAL NOT NULL DEFAULT 0,
        pan_y REAL NOT NULL DEFAULT 0,
        take_photo INTEGER NOT NULL DEFAULT 0,
        live_frame TEXT,
        updated_at TEXT NOT NULL
      )`
    )
    .run();

  try {
    await db.prepare(`ALTER TABLE camera_state ADD COLUMN take_photo INTEGER NOT NULL DEFAULT 0`).run();
  } catch {
    // Column already exists
  }

  await db
    .prepare(
      `INSERT OR IGNORE INTO camera_state (id, facing_mode, torch, zoom, pan_x, pan_y, updated_at)
       VALUES ('main', 'environment', 0, 1.0, 0, 0, ?)`
    )
    .bind(new Date().toISOString())
    .run();

  schemaReady = true;
}

function euclideanDistance(a, b) {
  if (!Array.isArray(a) || !Array.isArray(b) || a.length !== b.length) return 999;
  let sum = 0;
  for (let i = 0; i < a.length; i++) {
    const d = a[i] - b[i];
    sum += d * d;
  }
  return Math.sqrt(sum);
}

async function signToken(payload, secret) {
  const encoder = new TextEncoder();
  const key = await crypto.subtle.importKey(
    'raw',
    encoder.encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign']
  );
  const data = btoa(JSON.stringify(payload));
  const sigBuf = await crypto.subtle.sign('HMAC', key, encoder.encode(data));
  const sig = btoa(String.fromCharCode(...new Uint8Array(sigBuf)));
  return `${data}.${sig}`;
}

async function verifyToken(token, secret) {
  if (!token || !token.includes('.')) return null;
  const [data, sig] = token.split('.');
  const encoder = new TextEncoder();
  const key = await crypto.subtle.importKey(
    'raw',
    encoder.encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['verify']
  );
  const sigBytes = Uint8Array.from(atob(sig), (c) => c.charCodeAt(0));
  const ok = await crypto.subtle.verify('HMAC', key, sigBytes, encoder.encode(data));
  if (!ok) return null;
  const parsed = JSON.parse(atob(data));
  if (parsed.exp && Date.now() > parsed.exp) return null;
  return parsed;
}

async function requireViewer(request, env) {
  const url = new URL(request.url);
  const auth = request.headers.get('Authorization') || '';
  const token = auth.replace(/^Bearer\s+/i, '') || url.searchParams.get('token') || '';
  const secret = env.AUTH_SECRET || env.SETUP_PIN || 'smartcam-secret-2026';
  return await verifyToken(token, secret);
}

function requireCamera(request, env) {
  const key = request.headers.get('X-Camera-Key') || '';
  const expected = env.CAMERA_KEY || 'cam2026';
  return key === expected;
}

function formatIST(date = new Date()) {
  return new Intl.DateTimeFormat('en-IN', {
    timeZone: 'Asia/Kolkata',
    dateStyle: 'medium',
    timeStyle: 'medium',
  }).format(date);
}

function arrayBufferToBase64(buffer) {
  const bytes = new Uint8Array(buffer);
  let binary = '';
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return btoa(binary);
}

let cachedAccountId = '';

async function resolveCloudflareAccountId(env, token, fromEmail) {
  if (env.CF_ACCOUNT_ID) return env.CF_ACCOUNT_ID.trim();
  if (cachedAccountId) return cachedAccountId;

  const accRes = await fetch('https://api.cloudflare.com/client/v4/accounts?per_page=5', {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (accRes.ok) {
    const accData = await accRes.json();
    const id = accData?.result?.[0]?.id;
    if (id) {
      cachedAccountId = id;
      return id;
    }
  }

  const domain = fromEmail.split('@')[1];
  if (domain) {
    const zoneRes = await fetch(
      `https://api.cloudflare.com/client/v4/zones?name=${encodeURIComponent(domain)}`,
      { headers: { Authorization: `Bearer ${token}` } }
    );
    if (zoneRes.ok) {
      const zoneData = await zoneRes.json();
      const id = zoneData?.result?.[0]?.account?.id;
      if (id) {
        cachedAccountId = id;
        return id;
      }
    }
  }

  throw new Error(
    'Could not auto-detect Cloudflare Account ID. Please add CF_ACCOUNT_ID in Cloudflare Pages Environment variables.'
  );
}

async function sendSmtpAlert(env, { subject, html, attachments }) {
  const token = (env.SMTP_PASS || '').trim();
  const fromEmail = (env.FROM_EMAIL || '').trim();
  const rawRecipients =
    env.OWNER_EMAIL ||
    'kavitapedeni@gmail.com,pedeniakhil@gmail.com,pedenilokesam1980@gmail.com';
  const recipients = rawRecipients
    .split(',')
    .map((e) => e.trim())
    .filter(Boolean);

  if (!token || !fromEmail || !recipients.length) {
    return { sent: false, reason: 'SMTP_PASS, FROM_EMAIL, or OWNER_EMAIL not configured' };
  }

  const accountId = await resolveCloudflareAccountId(env, token, fromEmail);
  const endpoint = `https://api.cloudflare.com/client/v4/accounts/${accountId}/email/sending/send`;

  const payload = {
    from: { address: fromEmail, name: 'SmartCam AI Security' },
    to: recipients,
    subject,
    html,
    text: subject,
  };
  if (attachments?.length) {
    payload.attachments = attachments;
  }

  const res = await fetch(endpoint, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(payload),
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok || data?.success === false) {
    const errMsg =
      data?.errors?.map((e) => e.message).join('; ') || `Cloudflare Email API HTTP ${res.status}`;
    throw new Error(errMsg);
  }

  return { sent: true, messageId: data?.result?.message_id };
}

export async function onRequest(context) {
  const { request, env } = context;

  if (request.method === 'OPTIONS') {
    return new Response(null, { headers: CORS_HEADERS });
  }

  if (!env.DB) {
    return json({ error: 'D1 database binding (DB) not configured.' }, 503);
  }

  const url = new URL(request.url);
  const path = url.pathname;

  try {
    await ensureSchema(env.DB);

    // 1. Auth Status (public)
    if (path === '/api/auth/status' && request.method === 'GET') {
      const row = await env.DB.prepare('SELECT COUNT(*) as cnt FROM faces').first();
      return json({ registeredCount: row?.cnt || 0, hasFaces: (row?.cnt || 0) > 0 });
    }

    // 2. Register Face (protected by SETUP_PIN)
    if (path === '/api/auth/register-face' && request.method === 'POST') {
      const { name, descriptor, setupPin } = await request.json();
      const expectedPin = env.SETUP_PIN || '2026';
      if (setupPin !== expectedPin) {
        return json({ error: 'Invalid Setup PIN.' }, 401);
      }
      if (!name?.trim() || !Array.isArray(descriptor) || descriptor.length !== 128) {
        return json({ error: 'Valid name and 128-D face descriptor required.' }, 400);
      }
      const id = crypto.randomUUID();
      await env.DB.prepare(
        'INSERT INTO faces (id, name, descriptor, created_at) VALUES (?, ?, ?, ?)'
      )
        .bind(id, name.trim(), JSON.stringify(descriptor), new Date().toISOString())
        .run();
      return json({ ok: true, id }, 201);
    }

    // 3. Face Login Verification
    if (path === '/api/auth/verify-face' && request.method === 'POST') {
      const { descriptor } = await request.json();
      if (!Array.isArray(descriptor) || descriptor.length !== 128) {
        return json({ error: 'Valid 128-D face descriptor required.' }, 400);
      }
      const { results } = await env.DB.prepare('SELECT * FROM faces').all();
      if (!results.length) {
        return json({ error: 'No faces registered yet.' }, 404);
      }

      let bestMatch = null;
      let bestDist = 999;
      for (const row of results) {
        const saved = JSON.parse(row.descriptor);
        const dist = euclideanDistance(descriptor, saved);
        if (dist < bestDist) {
          bestDist = dist;
          bestMatch = row;
        }
      }

      if (!bestMatch || bestDist > 0.52) {
        return json({ error: 'Face not recognized. Access denied.', distance: bestDist }, 401);
      }

      const secret = env.AUTH_SECRET || env.SETUP_PIN || 'smartcam-secret-2026';
      const token = await signToken(
        { sub: bestMatch.id, name: bestMatch.name, exp: Date.now() + 12 * 3600 * 1000 },
        secret
      );
      return json({ ok: true, token, name: bestMatch.name, distance: bestDist });
    }

    // 3b. Failed Face Login Alert: Save photo & send immediate SMTP email with intruder photo
    if (path === '/api/auth/failed-login' && request.method === 'POST') {
      const formData = await request.formData();
      const reason = String(formData.get('reason') || 'Unrecognized face tried to log in');
      const file = formData.get('file');
      const now = new Date();
      const detected_at_ist = formatIST(now);
      const id = crypto.randomUUID();

      let r2_key = null;
      let inline_data = null;
      let photoBase64 = '';

      if (file && typeof file === 'object') {
        const buf = await file.arrayBuffer();
        photoBase64 = arrayBufferToBase64(buf);
        if (env.MEDIA_BUCKET) {
          r2_key = `captures/${id}.jpg`;
          await env.MEDIA_BUCKET.put(r2_key, buf, {
            httpMetadata: { contentType: 'image/jpeg' },
          });
        } else if (buf.byteLength <= 1_500_000) {
          inline_data = `data:image/jpeg;base64,${photoBase64}`;
        }
      }

      let email_sent = 0;
      try {
        const emailRes = await sendSmtpAlert(env, {
          subject: `⚠️ Failed Face Login Attempt at ${detected_at_ist}`,
          html: `
            <div style="font-family:sans-serif;max-width:560px;margin:auto;padding:24px;background:#ffffff;color:#0f172a;border:1px solid #e2e8f0;border-radius:16px;">
              <h2 style="color:#dc2626;margin-top:0;">⚠️ Unauthorized / Failed Login Attempt</h2>
              <p><strong>Reason:</strong> ${reason}</p>
              <p><strong>Date &amp; Time (IST):</strong> ${detected_at_ist}</p>
              ${
                photoBase64
                  ? `<div style="margin-top:16px;"><p style="font-size:12px;color:#475569;">Photo of person trying to log in:</p><img src="cid:alertimg" alt="Failed login face" style="max-width:100%;border-radius:12px;border:1px solid #cbd5e1;" /></div>`
                  : ''
              }
              <p style="margin-top:16px;">
                <a href="${url.origin}" style="display:inline-block;padding:10px 18px;background:#0f172a;color:#fff;text-decoration:none;border-radius:8px;font-weight:bold;">
                  Open SmartCam Security
                </a>
              </p>
            </div>
          `,
          attachments: photoBase64
            ? [
                {
                  filename: 'failed-login.jpg',
                  content: photoBase64,
                  type: 'image/jpeg',
                  disposition: 'inline',
                  content_id: 'alertimg',
                },
              ]
            : undefined,
        });
        if (emailRes.sent) email_sent = 1;
      } catch {
        // ignore email errors
      }

      await env.DB.prepare(
        `INSERT INTO captures (id, kind, is_anomaly, detection_label, r2_key, inline_data, mime_type, detected_at_ist, created_at, email_sent)
         VALUES (?, 'photo', 1, ?, ?, ?, 'image/jpeg', ?, ?, ?)`
      )
        .bind(
          id,
          `Failed Login: ${reason}`,
          r2_key,
          inline_data,
          detected_at_ist,
          now.toISOString(),
          email_sent
        )
        .run();

      return json({ ok: true, id, email_sent: !!email_sent });
    }

    // 4. Phone Camera APK: Push live frame + pull remote camera commands
    if (path === '/api/camera/frame' && request.method === 'POST') {
      if (!requireCamera(request, env)) {
        return json({ error: 'Invalid camera key.' }, 401);
      }
      const { frame } = await request.json();
      const now = new Date().toISOString();
      await env.DB.prepare(
        "UPDATE camera_state SET live_frame = ?, updated_at = ? WHERE id = 'main'"
      )
        .bind(frame || null, now)
        .run();

      const state = await env.DB.prepare(
        "SELECT facing_mode, torch, zoom, pan_x, pan_y, take_photo FROM camera_state WHERE id = 'main'"
      ).first();

      if (state?.take_photo) {
        await env.DB.prepare("UPDATE camera_state SET take_photo = 0 WHERE id = 'main'").run();
      }
      return json({ ok: true, command: state });
    }

    // 5. Viewer: Get live camera frame + state
    if (path === '/api/camera/live' && request.method === 'GET') {
      if (!(await requireViewer(request, env))) {
        return json({ error: 'Unauthorized. Please log in with Face ID.' }, 401);
      }
      const state = await env.DB.prepare("SELECT * FROM camera_state WHERE id = 'main'").first();
      return json({ state });
    }

    // 6. Viewer: Send remote Turn / Torch / Zoom / Take Photo command to Phone Camera
    if (path === '/api/camera/command' && request.method === 'POST') {
      if (!(await requireViewer(request, env))) {
        return json({ error: 'Unauthorized.' }, 401);
      }
      const body = await request.json();
      const current = await env.DB.prepare("SELECT * FROM camera_state WHERE id = 'main'").first();
      const facing_mode = body.facing_mode || current?.facing_mode || 'environment';
      const torch = body.torch !== undefined ? (body.torch ? 1 : 0) : current?.torch || 0;
      const zoom = body.zoom !== undefined ? Number(body.zoom) : current?.zoom || 1.0;
      const pan_x = body.pan_x !== undefined ? Number(body.pan_x) : current?.pan_x || 0;
      const pan_y = body.pan_y !== undefined ? Number(body.pan_y) : current?.pan_y || 0;
      const take_photo = body.take_photo ? 1 : current?.take_photo || 0;

      await env.DB.prepare(
        "UPDATE camera_state SET facing_mode = ?, torch = ?, zoom = ?, pan_x = ?, pan_y = ?, take_photo = ?, updated_at = ? WHERE id = 'main'"
      )
        .bind(facing_mode, torch, zoom, pan_x, pan_y, take_photo, new Date().toISOString())
        .run();

      return json({ ok: true, facing_mode, torch: !!torch, zoom, pan_x, pan_y, take_photo: !!take_photo });
    }

    // 7. Phone Camera APK: Upload photo or video capture + send Cloudflare SMTP alert on anomaly/person
    if (path === '/api/captures' && request.method === 'POST') {
      if (!requireCamera(request, env)) {
        return json({ error: 'Invalid camera key.' }, 401);
      }
      const formData = await request.formData();
      const kind = String(formData.get('kind') || 'photo');
      const is_anomaly = formData.get('is_anomaly') === 'true' ? 1 : 0;
      const detection_label = String(formData.get('detection_label') || 'motion');
      const file = formData.get('file');

      if (!file || typeof file !== 'object') {
        return json({ error: 'Media file is required.' }, 400);
      }

      const id = crypto.randomUUID();
      const buf = await file.arrayBuffer();
      const mime_type = file.type || (kind === 'video' ? 'video/webm' : 'image/jpeg');
      let r2_key = null;
      let inline_data = null;

      if (env.MEDIA_BUCKET) {
        const ext = kind === 'video' ? 'webm' : 'jpg';
        r2_key = `captures/${id}.${ext}`;
        await env.MEDIA_BUCKET.put(r2_key, buf, { httpMetadata: { contentType: mime_type } });
      } else {
        if (buf.byteLength > 1_500_000) {
          return json({ error: 'Bind MEDIA_BUCKET (R2) for files over 1.5 MB.' }, 400);
        }
        inline_data = `data:${mime_type};base64,${arrayBufferToBase64(buf)}`;
      }

      const now = new Date();
      const detected_at_ist = formatIST(now);
      let email_sent = 0;

      if (is_anomaly) {
        const mediaLink = `${url.origin}/api/media/${id}`;
        const photoB64 = kind === 'photo' ? arrayBufferToBase64(buf) : '';
        try {
          const emailRes = await sendSmtpAlert(env, {
            subject: `🚨 Security Alert: ${detection_label} at ${detected_at_ist}`,
            html: `
              <div style="font-family:sans-serif;max-width:560px;margin:auto;padding:24px;background:#ffffff;color:#0f172a;border:1px solid #e2e8f0;border-radius:16px;">
                <h2 style="color:#dc2626;margin-top:0;">🚨 Person / Anomaly Detected</h2>
                <p><strong>Event:</strong> ${detection_label}</p>
                <p><strong>Date &amp; Time (IST):</strong> ${detected_at_ist}</p>
                <p><strong>Type:</strong> ${kind.toUpperCase()}</p>
                ${
                  photoB64
                    ? `<div style="margin-top:16px;"><img src="cid:alertimg" alt="Detected person" style="max-width:100%;border-radius:12px;border:1px solid #cbd5e1;" /></div>`
                    : ''
                }
                <p style="margin-top:16px;">
                  <a href="${url.origin}" style="display:inline-block;padding:10px 18px;background:#0f172a;color:#fff;text-decoration:none;border-radius:8px;font-weight:bold;">
                    Open Face-Locked Security Dashboard
                  </a>
                </p>
                <p style="margin-top:12px;font-size:12px;color:#64748b;">Saved Capture ID: ${id} (${mediaLink})</p>
              </div>
            `,
            attachments: photoB64
              ? [
                  {
                    filename: 'detection.jpg',
                    content: photoB64,
                    type: 'image/jpeg',
                    disposition: 'inline',
                    content_id: 'alertimg',
                  },
                ]
              : undefined,
          });
          if (emailRes.sent) email_sent = 1;
        } catch {
          // Do not fail capture save if email fails
        }
      }

      await env.DB.prepare(
        `INSERT INTO captures (id, kind, is_anomaly, detection_label, r2_key, inline_data, mime_type, detected_at_ist, created_at, email_sent)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
        .bind(
          id,
          kind,
          is_anomaly,
          detection_label,
          r2_key,
          inline_data,
          mime_type,
          detected_at_ist,
          now.toISOString(),
          email_sent
        )
        .run();

      return json({ ok: true, id, detected_at_ist, email_sent: !!email_sent }, 201);
    }

    // 8. Viewer: List Last 2 Hours & Anomalous Photos/Videos
    if (path === '/api/captures' && request.method === 'GET') {
      if (!(await requireViewer(request, env))) {
        return json({ error: 'Unauthorized.' }, 401);
      }
      const range = url.searchParams.get('range') || '2h';
      const anomalyOnly = url.searchParams.get('anomalyOnly') === 'true';

      let query = 'SELECT id, kind, is_anomaly, detection_label, r2_key, inline_data, mime_type, detected_at_ist, created_at, email_sent FROM captures';
      const conditions = [];
      const params = [];

      if (range === '2h') {
        const twoHoursAgo = new Date(Date.now() - 2 * 3600 * 1000).toISOString();
        conditions.push('created_at >= ?');
        params.push(twoHoursAgo);
      }
      if (anomalyOnly) {
        conditions.push('is_anomaly = 1');
      }
      if (conditions.length) {
        query += ' WHERE ' + conditions.join(' AND ');
      }
      query += ' ORDER BY created_at DESC LIMIT 100';

      const stmt = env.DB.prepare(query);
      const { results } = params.length ? await stmt.bind(...params).all() : await stmt.all();

      return json({
        items: results.map((r) => ({
          id: r.id,
          kind: r.kind,
          is_anomaly: !!r.is_anomaly,
          detection_label: r.detection_label,
          mime_type: r.mime_type,
          detected_at_ist: r.detected_at_ist,
          created_at: r.created_at,
          email_sent: !!r.email_sent,
          url: r.r2_key ? `/api/media/${r.id}` : r.inline_data,
        })),
      });
    }

    // 9. Viewer: Stream saved photo or video from R2
    const mediaMatch = path.match(/^\/api\/media\/([^/]+)$/);
    if (mediaMatch && request.method === 'GET') {
      if (!(await requireViewer(request, env))) {
        return json({ error: 'Unauthorized.' }, 401);
      }
      const id = mediaMatch[1];
      const row = await env.DB.prepare('SELECT r2_key, mime_type FROM captures WHERE id = ?')
        .bind(id)
        .first();
      if (!row?.r2_key || !env.MEDIA_BUCKET) {
        return new Response('Not found', { status: 404 });
      }
      const obj = await env.MEDIA_BUCKET.get(row.r2_key);
      if (!obj) return new Response('Not found', { status: 404 });
      const headers = new Headers(CORS_HEADERS);
      obj.writeHttpMetadata(headers);
      headers.set('Content-Type', row.mime_type);
      return new Response(obj.body, { headers });
    }

    // 10. Viewer: Delete unwanted photo or video capture
    const deleteCaptureMatch = path.match(/^\/api\/captures\/([^/]+)$/);
    if (deleteCaptureMatch && request.method === 'DELETE') {
      if (!(await requireViewer(request, env))) {
        return json({ error: 'Unauthorized.' }, 401);
      }
      const id = deleteCaptureMatch[1];
      const row = await env.DB.prepare('SELECT r2_key FROM captures WHERE id = ?')
        .bind(id)
        .first();
      if (row?.r2_key && env.MEDIA_BUCKET) {
        await env.MEDIA_BUCKET.delete(row.r2_key);
      }
      await env.DB.prepare('DELETE FROM captures WHERE id = ?').bind(id).run();
      return json({ ok: true });
    }

    // 11. Viewer: Diagnostic Test Email endpoint to verify SMTP_PASS, FROM_EMAIL & DB
    if (path === '/api/test-email' && request.method === 'POST') {
      if (!(await requireViewer(request, env))) {
        return json({ error: 'Unauthorized.' }, 401);
      }
      if (!env.SMTP_PASS) {
        return json({ ok: false, error: 'SMTP_PASS is not set in Cloudflare Pages Environment variables.' }, 400);
      }
      if (!env.FROM_EMAIL) {
        return json({ ok: false, error: 'FROM_EMAIL is not set (must be an email on your verified Cloudflare domain).' }, 400);
      }
      try {
        const res = await sendSmtpAlert(env, {
          subject: `✅ SmartCam Test Email (${formatIST(new Date())})`,
          html: `<p>Your Cloudflare SMTP settings are working! Alerts will be delivered to all 3 Gmail addresses.</p>`,
        });
        return json({ ok: res.sent, ...res });
      } catch (err) {
        return json({ ok: false, error: err.message || 'SMTP connection failed' }, 500);
      }
    }

    return json({ error: 'Not found' }, 404);
  } catch (err) {
    return json({ error: err.message || 'Internal error' }, 500);
  }
}
