ALTER TABLE emergency_packets
  ADD COLUMN IF NOT EXISTS needs_medical BOOLEAN DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS is_trapped    BOOLEAN DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS can_move      BOOLEAN DEFAULT TRUE,
  ADD COLUMN IF NOT EXISTS people_count  INT DEFAULT 1,
  ADD COLUMN IF NOT EXISTS severity      TEXT CHECK (severity IN ('low','medium','high','critical'));
