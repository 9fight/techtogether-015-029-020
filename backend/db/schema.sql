-- KickMate database schema

CREATE TABLE IF NOT EXISTS users (
  id SERIAL PRIMARY KEY,
  name TEXT NOT NULL,
  student_id TEXT NOT NULL UNIQUE,
  email TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS activities (
  id SERIAL PRIMARY KEY,
  title TEXT NOT NULL,
  description TEXT NOT NULL,
  sport TEXT NOT NULL,
  place TEXT NOT NULL,
  date TEXT NOT NULL,
  time TEXT NOT NULL,
  level TEXT NOT NULL,
  host TEXT NOT NULL,
  host_info TEXT,
  total INTEGER NOT NULL CHECK (total >= 0),
  joined INTEGER NOT NULL DEFAULT 0 CHECK (joined >= 0),
  note TEXT NOT NULL DEFAULT '',
  approval BOOLEAN NOT NULL DEFAULT FALSE,
  owner_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS activity_participants (
  id SERIAL PRIMARY KEY,
  activity_id INTEGER NOT NULL REFERENCES activities(id) ON DELETE CASCADE,
  user_id INTEGER REFERENCES users(id) ON DELETE CASCADE,
  display_name TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'approved' CHECK (status IN ('pending', 'approved', 'rejected')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(activity_id, display_name)
);

CREATE TABLE IF NOT EXISTS messages (
  id SERIAL PRIMARY KEY,
  activity_id INTEGER NOT NULL REFERENCES activities(id) ON DELETE CASCADE,
  sender TEXT NOT NULL,
  body TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS activity_reports (
  id SERIAL PRIMARY KEY,
  activity_id INTEGER NOT NULL REFERENCES activities(id) ON DELETE CASCADE,
  reporter_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  reason TEXT NOT NULL,
  detail TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'reviewed', 'dismissed')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS message_attachments (
  id SERIAL PRIMARY KEY,
  message_id INTEGER NOT NULL REFERENCES messages(id) ON DELETE CASCADE,
  filename TEXT NOT NULL,
  mime_type TEXT NOT NULL,
  data BYTEA NOT NULL,
  size INTEGER NOT NULL CHECK (size >= 0),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS notifications (
  id SERIAL PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  activity_id INTEGER REFERENCES activities(id) ON DELETE CASCADE,
  type TEXT NOT NULL,
  title TEXT NOT NULL,
  body TEXT NOT NULL,
  read_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Backward-compatible migrations for existing databases
ALTER TABLE activities ADD COLUMN IF NOT EXISTS note TEXT NOT NULL DEFAULT '';
ALTER TABLE activities ADD COLUMN IF NOT EXISTS approval BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE activities ADD COLUMN IF NOT EXISTS owner_id INTEGER REFERENCES users(id) ON DELETE SET NULL;
ALTER TABLE activity_participants ADD COLUMN IF NOT EXISTS user_id INTEGER REFERENCES users(id) ON DELETE CASCADE;
ALTER TABLE activity_participants ADD COLUMN IF NOT EXISTS status TEXT NOT NULL DEFAULT 'approved';

CREATE UNIQUE INDEX IF NOT EXISTS activity_participants_activity_user_uidx
  ON activity_participants(activity_id, user_id)
  WHERE user_id IS NOT NULL;

-- Migrate legacy users table
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'users' AND column_name = 'username'
  ) THEN
    ALTER TABLE users ADD COLUMN IF NOT EXISTS name TEXT;
    ALTER TABLE users ADD COLUMN IF NOT EXISTS student_id TEXT;
    ALTER TABLE users ADD COLUMN IF NOT EXISTS password_hash TEXT;
    UPDATE users
      SET name = COALESCE(NULLIF(name, ''), display_name, username),
          student_id = COALESCE(NULLIF(student_id, ''), username),
          password_hash = COALESCE(NULLIF(password_hash, ''), password)
      WHERE name IS NULL OR student_id IS NULL OR password_hash IS NULL;
    ALTER TABLE users ALTER COLUMN name SET NOT NULL;
    ALTER TABLE users ALTER COLUMN student_id SET NOT NULL;
    ALTER TABLE users ALTER COLUMN password_hash SET NOT NULL;
    ALTER TABLE users DROP COLUMN IF EXISTS username;
    ALTER TABLE users DROP COLUMN IF EXISTS display_name;
    ALTER TABLE users DROP COLUMN IF EXISTS password;
    CREATE UNIQUE INDEX IF NOT EXISTS users_student_id_key ON users(student_id);
  END IF;
END $$;

-- Migrate legacy messages table
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'messages' AND column_name = 'content'
  ) AND NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'messages' AND column_name = 'sender'
  ) THEN
    ALTER TABLE messages ADD COLUMN IF NOT EXISTS sender TEXT;
    ALTER TABLE messages ADD COLUMN IF NOT EXISTS body TEXT;
    UPDATE messages
      SET sender = COALESCE(NULLIF(sender, ''), 'unknown'),
          body = COALESCE(NULLIF(body, ''), content)
      WHERE sender IS NULL OR body IS NULL;
    ALTER TABLE messages ALTER COLUMN sender SET NOT NULL;
    ALTER TABLE messages ALTER COLUMN body SET NOT NULL;
    ALTER TABLE messages DROP COLUMN IF EXISTS user_id;
    ALTER TABLE messages DROP COLUMN IF EXISTS content;
  END IF;
END $$;

-- Migrate legacy notifications table
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'notifications' AND column_name = 'message'
  ) AND NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'notifications' AND column_name = 'title'
  ) THEN
    ALTER TABLE notifications ADD COLUMN IF NOT EXISTS activity_id INTEGER REFERENCES activities(id) ON DELETE CASCADE;
    ALTER TABLE notifications ADD COLUMN IF NOT EXISTS title TEXT;
    ALTER TABLE notifications ADD COLUMN IF NOT EXISTS body TEXT;
    ALTER TABLE notifications ADD COLUMN IF NOT EXISTS read_at TIMESTAMPTZ;
    UPDATE notifications
      SET title = COALESCE(NULLIF(title, ''), type),
          body = COALESCE(NULLIF(body, ''), message),
          read_at = CASE WHEN read THEN COALESCE(read_at, NOW()) ELSE read_at END
      WHERE title IS NULL OR body IS NULL;
    ALTER TABLE notifications ALTER COLUMN title SET NOT NULL;
    ALTER TABLE notifications ALTER COLUMN body SET NOT NULL;
    ALTER TABLE notifications DROP COLUMN IF EXISTS message;
    ALTER TABLE notifications DROP COLUMN IF EXISTS read;
  END IF;
END $$;
