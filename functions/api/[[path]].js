// Cloudflare Pages Function: handles all /api/* routes on the same domain (christmastree-59f.pages.dev/api/...)
// Automatically initializes D1 tables on first request so no manual SQL setup is needed.

import { connect } from 'cloudflare:sockets';

const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, DELETE, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization',
};

function json(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'Content-Type': 'application/json', ...CORS_HEADERS },
  });
}

let schemaInitialized = false;

async function ensureSchema(db) {
  if (schemaInitialized) return;
  await db
    .prepare(
      `CREATE TABLE IF NOT EXISTS items (
        id TEXT PRIMARY KEY,
        type TEXT NOT NULL DEFAULT 'letter',
        recipient_name TEXT NOT NULL,
        creator_name TEXT NOT NULL,
        email TEXT,
        message TEXT NOT NULL,
        photo_key TEXT,
        audio_key TEXT,
        audio_data TEXT,
        utr_number TEXT,
        amount_inr INTEGER NOT NULL DEFAULT 0,
        status TEXT NOT NULL DEFAULT 'approved',
        created_at TEXT NOT NULL,
        approved_at TEXT
      )`
    )
    .run();

  await db
    .prepare(
      `CREATE TABLE IF NOT EXISTS settings (
        key TEXT PRIMARY KEY,
        value TEXT NOT NULL
      )`
    )
    .run();

  await db
    .prepare(`INSERT OR IGNORE INTO settings (key, value) VALUES ('revealed_override', 'false')`)
    .run();

  schemaInitialized = true;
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
  const sigBuffer = await crypto.subtle.sign('HMAC', key, encoder.encode(data));
  const sig = btoa(String.fromCharCode(...new Uint8Array(sigBuffer)));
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
  const valid = await crypto.subtle.verify('HMAC', key, sigBytes, encoder.encode(data));
  if (!valid) return null;
  const parsed = JSON.parse(atob(data));
  if (parsed.exp && Date.now() > parsed.exp) return null;
  return parsed;
}

async function requireAdmin(request, env) {
  const auth = request.headers.get('Authorization') || '';
  const token = auth.replace(/^Bearer\s+/i, '');
  const secret = env.ADMIN_TOKEN_SECRET || env.ADMIN_PASSWORD || 'santa2026';
  return await verifyToken(token, secret);
}

async function isRevealed(env) {
  const row = await env.DB.prepare(
    "SELECT value FROM settings WHERE key = 'revealed_override'"
  ).first();
  if (row?.value === 'true') return true;
  const revealDate = Date.parse(env.REVEAL_DATE || '2026-12-25T00:00:00+05:30');
  return Date.now() >= revealDate;
}

function arrayBufferToBase64(buffer) {
  const bytes = new Uint8Array(buffer);
  let binary = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
  }
  return btoa(binary);
}

async function sendSmtpEmail(env, { to, subject, html }) {
  const host = env.SMTP_HOST || 'smtp.mx.cloudflare.net';
  const port = Number(env.SMTP_PORT || 465);
  const user = env.SMTP_USER || 'api_token';
  const pass = env.SMTP_PASS;
  const fromEmail = env.FROM_EMAIL || 'santa@christmastree.pages.dev';

  if (!pass || !to) {
    return { sent: false, reason: 'SMTP_PASS not configured or recipient missing' };
  }

  const socket = connect({ hostname: host, port }, { secureTransport: 'on' });
  const writer = socket.writable.getWriter();
  const reader = socket.readable.getReader();
  const encoder = new TextEncoder();
  const decoder = new TextDecoder();

  const readReply = async () => {
    let text = '';
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      text += decoder.decode(value, { stream: true });
      const lines = text.trimEnd().split('\r\n');
      const last = lines[lines.length - 1] || '';
      if (/^\d{3}\s/.test(last)) break;
    }
    return text;
  };

  const cmd = async (line) => {
    await writer.write(encoder.encode(line + '\r\n'));
    return await readReply();
  };

  try {
    await readReply(); // 220 greeting
    await cmd('EHLO christmastree.pages.dev');
    const authToken = btoa(`\0${user}\0${pass}`);
    const authRes = await cmd(`AUTH PLAIN ${authToken}`);
    if (!authRes.startsWith('235')) {
      throw new Error(`SMTP AUTH failed: ${authRes}`);
    }
    await cmd(`MAIL FROM:<${fromEmail}>`);
    await cmd(`RCPT TO:<${to}>`);
    await cmd('DATA');

    const body = [
      `From: Santa Workshop <${fromEmail}>`,
      `To: <${to}>`,
      `Subject: ${subject}`,
      'MIME-Version: 1.0',
      'Content-Type: text/html; charset=UTF-8',
      '',
      html,
      '.',
    ].join('\r\n');

    const dataRes = await cmd(body);
    await cmd('QUIT');
    return { sent: dataRes.startsWith('250'), response: dataRes.trim() };
  } finally {
    try {
      writer.releaseLock();
      reader.releaseLock();
      await socket.close();
    } catch {
      // ignore close errors
    }
  }
}

async function sendLetterNotifications(env, { creator_name, senderEmail, hasAudio }) {
  const ownerEmail = env.OWNER_EMAIL || 'pedeniakhil@gmail.com';
  const results = {};

  if (senderEmail) {
    try {
      results.sender = await sendSmtpEmail(env, {
        to: senderEmail,
        subject: 'Your Christmas Letter is on Pedeni Akhil’s Tree! 🎄',
        html: `
          <div style="font-family:sans-serif;max-width:520px;margin:auto;padding:24px;background:#0d2d22;color:#f8fafc;border-radius:16px;">
            <h2 style="color:#fde68a;">Merry Christmas, ${creator_name}! 🎄</h2>
            <p>Your Christmas letter${hasAudio ? ' and voice message' : ''} for <strong>Pedeni Akhil</strong> has been hung on the 3D Christmas Tree.</p>
            <p>Your name and message will stay sealed until <strong>December 25</strong>.</p>
          </div>
        `,
      });
    } catch (err) {
      results.sender = { sent: false, error: err.message };
    }
  }

  try {
    results.owner = await sendSmtpEmail(env, {
      to: ownerEmail,
      subject: 'New Secret Letter on Your Christmas Tree! ✉️🎄',
      html: `
        <div style="font-family:sans-serif;max-width:520px;margin:auto;padding:24px;background:#0d2d22;color:#f8fafc;border-radius:16px;">
          <h2 style="color:#fde68a;">Ho Ho Ho, Pedeni Akhil! 🎅</h2>
          <p>Someone just hung a new secret Christmas letter${hasAudio ? ' (with an audio message)' : ''} on your 3D Christmas Tree!</p>
          <p>The sender and message will unlock on <strong>December 25</strong>.</p>
        </div>
      `,
    });
  } catch (err) {
    results.owner = { sent: false, error: err.message };
  }

  return results;
}

export async function onRequest(context) {
  const { request, env } = context;

  if (request.method === 'OPTIONS') {
    return new Response(null, { headers: CORS_HEADERS });
  }

  if (!env.DB) {
    return json({ error: 'D1 database binding (DB) is not configured yet.' }, 503);
  }

  const url = new URL(request.url);
  const path = url.pathname;

  try {
    await ensureSchema(env.DB);

    if (path === '/api/config' && request.method === 'GET') {
      const revealed = await isRevealed(env);
      return json({
        revealDate: env.REVEAL_DATE || '2026-12-25T00:00:00+05:30',
        revealed,
      });
    }

    if (path === '/api/items' && request.method === 'GET') {
      const revealed = await isRevealed(env);
      const { results } = await env.DB.prepare(
        "SELECT * FROM items WHERE status = 'approved' ORDER BY created_at DESC"
      ).all();

      const items = results.map((item) => {
        if (!revealed) {
          return {
            id: item.id,
            type: item.type,
            recipient_name: item.recipient_name,
            created_at: item.created_at,
            locked: true,
          };
        }
        return {
          id: item.id,
          type: item.type,
          recipient_name: item.recipient_name,
          creator_name: item.creator_name,
          message: item.message,
          audioUrl: item.audio_key
            ? `/api/media/${encodeURIComponent(item.audio_key)}`
            : item.audio_data || null,
          created_at: item.created_at,
          locked: false,
        };
      });

      return json({ revealed, items });
    }

    if (path === '/api/letters' && request.method === 'POST') {
      const contentType = request.headers.get('content-type') || '';
      const recipient_name = 'Pedeni Akhil';
      let creator_name = '';
      let email = '';
      let message = '';
      let audio = null;

      if (contentType.includes('multipart/form-data')) {
        const formData = await request.formData();
        creator_name = String(formData.get('creator_name') || '').trim();
        email = String(formData.get('email') || '').trim();
        message = String(formData.get('message') || '').trim();
        audio = formData.get('audio');
      } else {
        const body = await request.json();
        creator_name = String(body.creator_name || '').trim();
        email = String(body.email || '').trim();
        message = String(body.message || '').trim();
      }

      if (!creator_name || !message) {
        return json({ error: 'Your name and message are required.' }, 400);
      }

      const id = crypto.randomUUID();
      let audio_key = null;
      let audio_data = null;

      if (audio && typeof audio === 'object' && audio.size > 0) {
        const buf = await audio.arrayBuffer();
        if (env.GIFTS_BUCKET) {
          audio_key = `audio/${id}-${audio.name || 'audio.mp3'}`;
          await env.GIFTS_BUCKET.put(audio_key, buf, {
            httpMetadata: { contentType: audio.type || 'audio/mpeg' },
          });
        } else {
          // Store inline in D1 if R2 is not bound (limit ~1.5MB)
          if (buf.byteLength > 1_500_000) {
            return json({ error: 'Audio file must be under 1.5 MB.' }, 400);
          }
          const mime = audio.type || 'audio/mpeg';
          audio_data = `data:${mime};base64,${arrayBufferToBase64(buf)}`;
        }
      }

      const now = new Date().toISOString();
      await env.DB.prepare(
        `INSERT INTO items (id, type, recipient_name, creator_name, email, message, audio_key, audio_data, amount_inr, status, created_at, approved_at)
         VALUES (?, 'letter', ?, ?, ?, ?, ?, ?, 0, 'approved', ?, ?)`
      )
        .bind(id, recipient_name, creator_name, email || null, message, audio_key, audio_data, now, now)
        .run();

      const emailResults = await sendLetterNotifications(env, {
        creator_name,
        senderEmail: email,
        hasAudio: Boolean(audio_key || audio_data),
      });

      return json({ ok: true, id, emailResults }, 201);
    }

    if (path.startsWith('/api/media/') && request.method === 'GET') {
      const revealed = await isRevealed(env);
      const admin = await requireAdmin(request, env);
      if (!revealed && !admin) {
        return json({ error: 'Media is locked until December 25.' }, 403);
      }
      if (!env.GIFTS_BUCKET) return new Response('Not found', { status: 404 });
      const key = decodeURIComponent(path.replace('/api/media/', ''));
      const object = await env.GIFTS_BUCKET.get(key);
      if (!object) return new Response('Not found', { status: 404 });
      const headers = new Headers(CORS_HEADERS);
      object.writeHttpMetadata(headers);
      return new Response(object.body, { headers });
    }

    if (path === '/api/admin/login' && request.method === 'POST') {
      const { password } = await request.json();
      const expected = env.ADMIN_PASSWORD || 'santa2026';
      if (password !== expected) {
        return json({ error: 'Invalid admin password.' }, 401);
      }
      const secret = env.ADMIN_TOKEN_SECRET || expected;
      const token = await signToken({ role: 'admin', exp: Date.now() + 86400 * 1000 }, secret);
      return json({ token });
    }

    if (path === '/api/admin/items' && request.method === 'GET') {
      if (!(await requireAdmin(request, env))) {
        return json({ error: 'Unauthorized' }, 401);
      }
      const revealed = await isRevealed(env);
      const { results } = await env.DB.prepare(
        'SELECT * FROM items ORDER BY created_at DESC'
      ).all();
      return json({
        revealed,
        items: results.map((item) => ({
          ...item,
          audioUrl: item.audio_key
            ? `/api/media/${encodeURIComponent(item.audio_key)}`
            : item.audio_data || null,
        })),
      });
    }

    if (path === '/api/admin/reveal' && request.method === 'POST') {
      if (!(await requireAdmin(request, env))) {
        return json({ error: 'Unauthorized' }, 401);
      }
      const { revealed } = await request.json();
      await env.DB.prepare(
        "INSERT OR REPLACE INTO settings (key, value) VALUES ('revealed_override', ?)"
      )
        .bind(revealed ? 'true' : 'false')
        .run();
      return json({ ok: true, revealed: !!revealed });
    }

    const deleteMatch = path.match(/^\/api\/admin\/items\/([^/]+)$/);
    if (deleteMatch && request.method === 'DELETE') {
      if (!(await requireAdmin(request, env))) {
        return json({ error: 'Unauthorized' }, 401);
      }
      const id = deleteMatch[1];
      const item = await env.DB.prepare('SELECT audio_key FROM items WHERE id = ?')
        .bind(id)
        .first();
      if (item?.audio_key && env.GIFTS_BUCKET) {
        await env.GIFTS_BUCKET.delete(item.audio_key);
      }
      await env.DB.prepare('DELETE FROM items WHERE id = ?').bind(id).run();
      return json({ ok: true });
    }

    return json({ error: 'Not found' }, 404);
  } catch (err) {
    return json({ error: err.message || 'Internal error' }, 500);
  }
}
