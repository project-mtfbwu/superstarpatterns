-- Block-start notifications (Web Push). One row per subscribed device, one per scheduled block.
CREATE TABLE IF NOT EXISTS push_subs (id TEXT PRIMARY KEY, email TEXT NOT NULL, endpoint TEXT NOT NULL, p256dh TEXT NOT NULL, auth TEXT NOT NULL, created_at INTEGER NOT NULL);
CREATE INDEX IF NOT EXISTS push_subs_email ON push_subs (email);
CREATE TABLE IF NOT EXISTS push_times (email TEXT NOT NULL, rid TEXT NOT NULL, minute INTEGER NOT NULL, tz TEXT NOT NULL, title TEXT NOT NULL, body TEXT NOT NULL, url TEXT NOT NULL, PRIMARY KEY (email, rid));
CREATE INDEX IF NOT EXISTS push_times_due ON push_times (tz, minute);
