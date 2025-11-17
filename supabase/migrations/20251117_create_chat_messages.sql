CREATE TABLE IF NOT EXISTS chat_messages (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  content TEXT NOT NULL,
  sender_id TEXT NOT NULL,
  sender_name TEXT,
  sender_avatar TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

alter publication supabase_realtime add table chat_messages;