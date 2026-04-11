CREATE TABLE profiles (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  device_id     TEXT NOT NULL UNIQUE,
  auth_user_id  UUID,
  user_type     TEXT NOT NULL DEFAULT 'user' CHECK (user_type IN ('user','admin')),
  display_name  TEXT,
  email         TEXT,
  phone         TEXT,
  full_name     TEXT,
  blood_type    TEXT CHECK (blood_type IN ('A+','A-','B+','B-','AB+','AB-','O+','O-','unknown')),
  medical_notes TEXT,
  organization  TEXT,
  jurisdiction  TEXT,
  badge_number  TEXT,
  created_at    TIMESTAMPTZ DEFAULT now(),
  updated_at    TIMESTAMPTZ DEFAULT now()
);

ALTER TABLE profiles ENABLE ROW LEVEL SECURITY;
CREATE POLICY "allow all" ON profiles FOR ALL USING (true);

ALTER PUBLICATION supabase_realtime ADD TABLE profiles;

CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER profiles_updated_at
  BEFORE UPDATE ON profiles
  FOR EACH ROW
  EXECUTE FUNCTION update_updated_at_column();

CREATE TABLE user_contacts (
  id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id   UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  contact_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  nickname   TEXT,
  created_at TIMESTAMPTZ DEFAULT now(),
  UNIQUE (owner_id, contact_id)
);

ALTER TABLE user_contacts ENABLE ROW LEVEL SECURITY;
CREATE POLICY "allow all" ON user_contacts FOR ALL USING (true);
