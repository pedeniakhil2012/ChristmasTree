// Cloudflare Pages Function: handles all /api/* routes on the same domain (christmastree-59f.pages.dev/api/...)
// Automatically initializes D1 tables on first request and generates a confirmation token per letter.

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
        confirmation_token TEXT,
        message TEXT NOT NULL,
        audio_key TEXT,
        audio_data TEXT,
        status TEXT NOT NULL DEFAULT 'approved',
        created_at TEXT NOT NULL,
        approved_at TEXT
      )`
    )
    .run();

  // Ensure confirmation_token exists if table was created by an earlier schema
  try {
    await db.prepare(`ALTER TABLE items ADD COLUMN confirmation_token TEXT`).run();
  } catch {
    // Column already exists
  }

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

function generateConfirmationToken() {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const bytes = new Uint8Array(8);
  crypto.getRandomValues(bytes);
  const part1 = Array.from(bytes.slice(0, 4), (b) => chars[b % chars.length]).join('');
  const part2 = Array.from(bytes.slice(4, 8), (b) => chars[b % chars.length]).join('');
  return `XMAS-${part1}-${part2}`;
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
            creator_name: item.creator_name,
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
      let message = '';
      let audio = null;

      if (contentType.includes('multipart/form-data')) {
        const formData = await request.formData();
        creator_name = String(formData.get('creator_name') || '').trim();
        message = String(formData.get('message') || '').trim();
        audio = formData.get('audio');
      } else {
        const body = await request.json();
        creator_name = String(body.creator_name || '').trim();
        message = String(body.message || '').trim();
      }

      if (!creator_name || !message) {
        return json({ error: 'Your name and message are required.' }, 400);
      }

      const id = crypto.randomUUID();
      const token = generateConfirmationToken();
      let audio_key = null;
      let audio_data = null;

      if (audio && typeof audio === 'object' && audio.size > 0) {
        if (audio.size > 10 * 1024 * 1024) {
          return json({ error: 'Audio file must be less than 10 MB.' }, 400);
        }
        const buf = await audio.arrayBuffer();
        if (env.GIFTS_BUCKET) {
          audio_key = `audio/${id}-${audio.name || 'audio.mp3'}`;
          await env.GIFTS_BUCKET.put(audio_key, buf, {
            httpMetadata: { contentType: audio.type || 'audio/mpeg' },
          });
        } else {
          if (buf.byteLength > 1_500_000) {
            return json(
              { error: 'Files over 1.5 MB require R2 storage (GIFTS_BUCKET) bound in Cloudflare Pages.' },
              400
            );
          }
          const mime = audio.type || 'audio/mpeg';
          audio_data = `data:${mime};base64,${arrayBufferToBase64(buf)}`;
        }
      }

      const now = new Date().toISOString();
      await env.DB.prepare(
        `INSERT INTO items (id, type, recipient_name, creator_name, confirmation_token, message, audio_key, audio_data, status, created_at, approved_at)
         VALUES (?, 'letter', ?, ?, ?, ?, ?, ?, 'approved', ?, ?)`
      )
        .bind(id, recipient_name, creator_name, token, message, audio_key, audio_data, now, now)
        .run();

      return json({ ok: true, id, token }, 201);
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
