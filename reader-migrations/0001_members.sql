CREATE TABLE reader_members (
 id TEXT PRIMARY KEY,
 email TEXT NOT NULL UNIQUE COLLATE NOCASE,
 active INTEGER NOT NULL DEFAULT 0 CHECK(active IN (0,1)),
 access_until INTEGER NOT NULL DEFAULT 0
);
CREATE TABLE reader_sessions (
 token_hash TEXT PRIMARY KEY,
 member_id TEXT NOT NULL REFERENCES reader_members(id),
 expires_at INTEGER NOT NULL,
 revoked_at INTEGER
);
CREATE INDEX reader_sessions_member ON reader_sessions(member_id);
