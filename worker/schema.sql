CREATE TABLE IF NOT EXISTS items (
  id TEXT PRIMARY KEY,
  type TEXT NOT NULL CHECK(type IN ('letter', 'gift')),
  recipient_name TEXT NOT NULL,
  creator_name TEXT NOT NULL,
  email TEXT,
  message TEXT NOT NULL,
  photo_key TEXT,
  audio_key TEXT,
  utr_number TEXT UNIQUE,
  amount_inr INTEGER NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN ('pending', 'approved', 'rejected')),
  created_at TEXT NOT NULL,
  approved_at TEXT
);

CREATE TABLE IF NOT EXISTS settings (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL
);

INSERT OR IGNORE INTO settings (key, value) VALUES ('revealed_override', 'false');
