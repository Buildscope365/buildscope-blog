-- Apply after 0001_members.sql. All dates are Unix seconds in UTC.
ALTER TABLE reader_members ADD COLUMN membership_type TEXT NOT NULL DEFAULT 'standard';
ALTER TABLE reader_members ADD COLUMN starts_at INTEGER NOT NULL DEFAULT 0;
ALTER TABLE reader_members ADD COLUMN created_at INTEGER NOT NULL DEFAULT 0;
ALTER TABLE reader_members ADD COLUMN updated_at INTEGER NOT NULL DEFAULT 0;
CREATE TABLE reader_entitlements (member_id TEXT NOT NULL REFERENCES reader_members(id), book_slug TEXT NOT NULL, PRIMARY KEY(member_id,book_slug));
CREATE TABLE reader_books (slug TEXT PRIMARY KEY, episode TEXT NOT NULL, title TEXT NOT NULL, subtitle TEXT NOT NULL, category TEXT NOT NULL, page_count INTEGER NOT NULL CHECK(page_count BETWEEN 1 AND 100), published INTEGER NOT NULL DEFAULT 0 CHECK(published IN (0,1)));
INSERT INTO reader_books(slug,episode,title,subtitle,category,page_count,published) VALUES ('nec-006','NEC-006','講互信，就要放棄合約權利？','Does trust mean giving up your rights?','NEC Contract Stories',10,0);
CREATE TABLE reader_progress (member_id TEXT NOT NULL REFERENCES reader_members(id), book_slug TEXT NOT NULL REFERENCES reader_books(slug), page INTEGER NOT NULL CHECK(page BETWEEN 1 AND 100), updated_at INTEGER NOT NULL DEFAULT (unixepoch()), PRIMARY KEY(member_id,book_slug));
CREATE INDEX reader_member_email ON reader_members(email);
CREATE INDEX reader_sessions_expires ON reader_sessions(expires_at);
CREATE TABLE reader_rate_limits (member_id TEXT NOT NULL, scope TEXT NOT NULL, window_id INTEGER NOT NULL, hits INTEGER NOT NULL, PRIMARY KEY(member_id,scope,window_id));
