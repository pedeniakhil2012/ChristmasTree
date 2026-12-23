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
  const secret = env.ADMIN_TOKEN_SECRET || env.ADMIN_PASSWORD || 'dev-secret';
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

async function sendApprovalEmail(env, item) {
  if (!env.RESEND_API_KEY || !item.email) {
    return { sent: false, reason: 'RESEND_API_KEY or recipient email not configured' };
  }

  const res = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${env.RESEND_API_KEY}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      from: env.FROM_EMAIL || 'Santa <onboarding@resend.dev>',
      to: [item.email],
      subject: "Your Payment Received! Gift Added to Santa's Bag",
      html: `
        <div style="font-family: sans-serif; max-width: 520px; margin: auto; padding: 24px; background: #0f172a; color: #f8fafc; border-radius: 16px;">
          <h2 style="color: #fbbf24;">Ho Ho Ho, ${item.creator_name}!</h2>
          <p>Your ₹10 payment (UTR: <strong>${item.utr_number}</strong>) has been verified and received.</p>
          <p>We have added your special wrapped gift for <strong>${item.recipient_name}</strong> into <strong>Santa's Bag</strong>!</p>
          <p>The real sender and your surprise message, photo, and audio will be revealed on <strong>December 25</strong>.</p>
          <p style="margin-top: 24px; color: #94a3b8; font-size: 13px;">Merry Christmas from the Christmas Tree Workshop</p>
        </div>
      `,
    }),
  });

  return { sent: res.ok, status: res.status };
}

export default {
  async fetch(request, env) {
    if (request.method === 'OPTIONS') {
      return new Response(null, { headers: CORS_HEADERS });
    }

    const url = new URL(request.url);
    const path = url.pathname;

    try {
      // Public: Get config (UPI ID, reveal status)
      if (path === '/api/config' && request.method === 'GET') {
        const revealed = await isRevealed(env);
        return json({
          upiId: env.UPI_ID || 'yourupi@okaxis',
          merchantName: env.UPI_MERCHANT_NAME || 'Christmas Tree Santa',
          revealDate: env.REVEAL_DATE || '2026-12-25T00:00:00+05:30',
          revealed,
        });
      }

      // Public: List approved envelopes & gifts (hides creator & content until Dec 25 / reveal)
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
            photoUrl: item.photo_key ? `/api/media/${encodeURIComponent(item.photo_key)}` : null,
            audioUrl: item.audio_key ? `/api/media/${encodeURIComponent(item.audio_key)}` : null,
            created_at: item.created_at,
            locked: false,
          };
        });

        return json({ revealed, items });
      }

      // Public: Create a free letter (with optional audio message)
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
        let audio_key = null;
        if (audio && typeof audio === 'object' && audio.size > 0) {
          audio_key = `audio/${id}-${audio.name || 'audio.mp3'}`;
          await env.GIFTS_BUCKET.put(audio_key, await audio.arrayBuffer(), {
            httpMetadata: { contentType: audio.type || 'audio/mpeg' },
          });
        }

        const now = new Date().toISOString();
        await env.DB.prepare(
          `INSERT INTO items (id, type, recipient_name, creator_name, message, audio_key, amount_inr, status, created_at, approved_at)
           VALUES (?, 'letter', ?, ?, ?, ?, 0, 'approved', ?, ?)`
        )
          .bind(id, recipient_name, creator_name, message, audio_key, now, now)
          .run();

        return json({ ok: true, id }, 201);
      }

      // Public: Submit a ₹10 special gift box with UTR + optional photo & audio
      if (path === '/api/gifts' && request.method === 'POST') {
        const formData = await request.formData();
        const recipient_name = 'Pedeni Akhil';
        const creator_name = String(formData.get('creator_name') || '').trim();
        const email = String(formData.get('email') || '').trim();
        const message = String(formData.get('message') || '').trim();
        const utr_number = String(formData.get('utr_number') || '').trim().toUpperCase();
        const photo = formData.get('photo');
        const audio = formData.get('audio');

        if (!recipient_name || !creator_name || !email || !message || !utr_number) {
          return json({ error: 'All fields including email and UTR number are required.' }, 400);
        }
        if (utr_number.length < 8) {
          return json({ error: 'Please enter a valid UTR / transaction reference number.' }, 400);
        }

        const id = crypto.randomUUID();
        let photo_key = null;
        let audio_key = null;

        if (photo && typeof photo === 'object' && photo.size > 0) {
          photo_key = `photos/${id}-${photo.name || 'photo.jpg'}`;
          await env.GIFTS_BUCKET.put(photo_key, await photo.arrayBuffer(), {
            httpMetadata: { contentType: photo.type || 'image/jpeg' },
          });
        }

        if (audio && typeof audio === 'object' && audio.size > 0) {
          audio_key = `audio/${id}-${audio.name || 'audio.mp3'}`;
          await env.GIFTS_BUCKET.put(audio_key, await audio.arrayBuffer(), {
            httpMetadata: { contentType: audio.type || 'audio/mpeg' },
          });
        }

        const now = new Date().toISOString();
        await env.DB.prepare(
          `INSERT INTO items (id, type, recipient_name, creator_name, email, message, photo_key, audio_key, utr_number, amount_inr, status, created_at)
           VALUES (?, 'gift', ?, ?, ?, ?, ?, ?, ?, 10, 'pending', ?)`
        )
          .bind(id, recipient_name, creator_name, email, message, photo_key, audio_key, utr_number, now)
          .run();

        return json({ ok: true, id, status: 'pending' }, 201);
      }

      // Media proxy from R2
      if (path.startsWith('/api/media/') && request.method === 'GET') {
        const revealed = await isRevealed(env);
        const admin = await requireAdmin(request, env);
        if (!revealed && !admin) {
          return json({ error: 'Gift media is locked until December 25.' }, 403);
        }
        const key = decodeURIComponent(path.replace('/api/media/', ''));
        const object = await env.GIFTS_BUCKET.get(key);
        if (!object) return new Response('Not found', { status: 404, headers: CORS_HEADERS });

        const headers = new Headers(CORS_HEADERS);
        object.writeHttpMetadata(headers);
        return new Response(object.body, { headers });
      }

      // Admin: Login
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

      // Admin: List all items including pending UTRs
      if (path === '/api/admin/items' && request.method === 'GET') {
        if (!(await requireAdmin(request, env))) {
          return json({ error: 'Unauthorized' }, 401);
        }
        const revealed = await isRevealed(env);
        const { results } = await env.DB.prepare(
          'SELECT * FROM items ORDER BY created_at DESC'
        ).all();
        return json({ revealed, items: results });
      }

      // Admin: Approve ₹10 payment & send confirmation email
      const approveMatch = path.match(/^\/api\/admin\/items\/([^/]+)\/approve$/);
      if (approveMatch && request.method === 'POST') {
        if (!(await requireAdmin(request, env))) {
          return json({ error: 'Unauthorized' }, 401);
        }
        const id = approveMatch[1];
        const item = await env.DB.prepare('SELECT * FROM items WHERE id = ?').bind(id).first();
        if (!item) return json({ error: 'Item not found' }, 404);

        const now = new Date().toISOString();
        await env.DB.prepare(
          "UPDATE items SET status = 'approved', approved_at = ? WHERE id = ?"
        )
          .bind(now, id)
          .run();

        const emailResult = await sendApprovalEmail(env, item);
        return json({ ok: true, emailResult });
      }

      // Admin: Reject payment
      const rejectMatch = path.match(/^\/api\/admin\/items\/([^/]+)\/reject$/);
      if (rejectMatch && request.method === 'POST') {
        if (!(await requireAdmin(request, env))) {
          return json({ error: 'Unauthorized' }, 401);
        }
        const id = rejectMatch[1];
        await env.DB.prepare("UPDATE items SET status = 'rejected' WHERE id = ?").bind(id).run();
        return json({ ok: true });
      }

      // Admin: Toggle Dec 25 Reveal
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

      // Admin: Delete any letter or payment
      const deleteMatch = path.match(/^\/api\/admin\/items\/([^/]+)$/);
      if (deleteMatch && request.method === 'DELETE') {
        if (!(await requireAdmin(request, env))) {
          return json({ error: 'Unauthorized' }, 401);
        }
        const id = deleteMatch[1];
        const item = await env.DB.prepare('SELECT photo_key, audio_key FROM items WHERE id = ?')
          .bind(id)
          .first();
        if (item?.photo_key) await env.GIFTS_BUCKET.delete(item.photo_key);
        if (item?.audio_key) await env.GIFTS_BUCKET.delete(item.audio_key);
        await env.DB.prepare('DELETE FROM items WHERE id = ?').bind(id).run();
        return json({ ok: true });
      }

      return json({ error: 'Not found' }, 404);
    } catch (err) {
      return json({ error: err.message || 'Internal error' }, 500);
    }
  },
};
