CREATE TABLE emergency_packets (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id TEXT NOT NULL,
  display_name TEXT,
  status TEXT NOT NULL CHECK (status IN ('SAFE', 'DANGER', 'UNKNOWN')),
  lat FLOAT,
  lng FLOAT,
  connectivity_tier TEXT CHECK (connectivity_tier IN ('direct','queued','satellite','mesh')),
  delivery_attempts INT DEFAULT 0,
  queued_at TIMESTAMPTZ,
  delivered_at TIMESTAMPTZ,
  relayed_by TEXT,
  note TEXT,
  created_at TIMESTAMPTZ DEFAULT now()
);

ALTER TABLE emergency_packets ENABLE ROW LEVEL SECURITY;
CREATE POLICY "allow all" ON emergency_packets FOR ALL USING (true);

ALTER PUBLICATION supabase_realtime ADD TABLE emergency_packets;
