DELETE FROM user_contacts
WHERE owner_id IN (
  '00000000-0000-4000-8000-000000000101',
  '00000000-0000-4000-8000-000000000102',
  '00000000-0000-4000-8000-000000000103',
  '00000000-0000-4000-8000-000000000104',
  '00000000-0000-4000-8000-000000000105',
  '00000000-0000-4000-8000-000000000106'
)
OR contact_id IN (
  '00000000-0000-4000-8000-000000000101',
  '00000000-0000-4000-8000-000000000102',
  '00000000-0000-4000-8000-000000000103',
  '00000000-0000-4000-8000-000000000104',
  '00000000-0000-4000-8000-000000000105',
  '00000000-0000-4000-8000-000000000106'
);

DELETE FROM emergency_packets
WHERE user_id IN (
  'demo-alex-001',
  'demo-sam-002',
  'demo-priya-003',
  'demo-maya-004',
  'demo-liam-005',
  'demo-noah-006'
);

DELETE FROM profiles
WHERE device_id IN (
  'demo-alex-001',
  'demo-sam-002',
  'demo-priya-003',
  'demo-maya-004',
  'demo-liam-005',
  'demo-noah-006'
);

INSERT INTO profiles (
  id,
  device_id,
  user_type,
  display_name,
  phone,
  full_name,
  blood_type,
  medical_notes,
  organization,
  jurisdiction,
  badge_number
)
VALUES
  (
    '00000000-0000-4000-8000-000000000101',
    'demo-alex-001',
    'user',
    'Alex Chen',
    '+1 415 555 0101',
    'Alex Chen',
    'O+',
    'Asthma. Inhaler in backpack.',
    NULL,
    NULL,
    NULL
  ),
  (
    '00000000-0000-4000-8000-000000000102',
    'demo-sam-002',
    'user',
    'Sam Rivera',
    '+1 415 555 0102',
    'Samuel Rivera',
    'A-',
    'Left ankle fracture from debris impact.',
    NULL,
    NULL,
    NULL
  ),
  (
    '00000000-0000-4000-8000-000000000103',
    'demo-priya-003',
    'user',
    'Priya Patel',
    '+1 415 555 0103',
    'Priya Patel',
    'B+',
    'No known conditions.',
    NULL,
    NULL,
    NULL
  ),
  (
    '00000000-0000-4000-8000-000000000104',
    'demo-maya-004',
    'user',
    'Maya Thompson',
    '+1 415 555 0104',
    'Maya Thompson',
    'AB+',
    'Pregnant, second trimester.',
    NULL,
    NULL,
    NULL
  ),
  (
    '00000000-0000-4000-8000-000000000105',
    'demo-liam-005',
    'user',
    'Liam Brooks',
    '+1 415 555 0105',
    'Liam Brooks',
    'O-',
    'Diabetic, insulin in jacket pocket.',
    NULL,
    NULL,
    NULL
  ),
  (
    '00000000-0000-4000-8000-000000000106',
    'demo-noah-006',
    'admin',
    'Noah Ruiz',
    '+1 415 555 0106',
    'Noah Ruiz',
    'unknown',
    NULL,
    'MACATHON Command',
    'Downtown Response Sector',
    'CMD-204'
  );

INSERT INTO user_contacts (id, owner_id, contact_id, nickname)
VALUES
  (
    '10000000-0000-4000-8000-000000000001',
    '00000000-0000-4000-8000-000000000101',
    '00000000-0000-4000-8000-000000000102',
    'Sam'
  ),
  (
    '10000000-0000-4000-8000-000000000002',
    '00000000-0000-4000-8000-000000000101',
    '00000000-0000-4000-8000-000000000103',
    'Priya'
  ),
  (
    '10000000-0000-4000-8000-000000000003',
    '00000000-0000-4000-8000-000000000101',
    '00000000-0000-4000-8000-000000000104',
    'Maya'
  ),
  (
    '10000000-0000-4000-8000-000000000004',
    '00000000-0000-4000-8000-000000000103',
    '00000000-0000-4000-8000-000000000101',
    'Alex'
  );

INSERT INTO emergency_packets (
  id,
  user_id,
  display_name,
  status,
  lat,
  lng,
  connectivity_tier,
  delivery_attempts,
  queued_at,
  delivered_at,
  relayed_by,
  note,
  created_at,
  needs_medical,
  is_trapped,
  can_move,
  people_count,
  severity
)
VALUES
  (
    'a1111111-1111-4111-8111-111111111111',
    'demo-sam-002',
    'Sam Rivera',
    'DANGER',
    28.9714,
    50.8203,
    'direct',
    1,
    now() - interval '18 minutes',
    now() - interval '17 minutes',
    NULL,
    'Pinned under a light shelf in the lobby. Bleeding from lower leg.',
    now() - interval '18 minutes',
    TRUE,
    TRUE,
    FALSE,
    1,
    'critical'
  ),
  (
    'b2222222-2222-4222-8222-222222222222',
    'demo-priya-003',
    'Priya Patel',
    'DANGER',
    30.5819,
    50.2294,
    'mesh',
    2,
    now() - interval '14 minutes',
    now() - interval '11 minutes',
    'relay-west-01',
    'Smoke in the stairwell. Escorting two coworkers to the roof access door.',
    now() - interval '14 minutes',
    FALSE,
    FALSE,
    TRUE,
    3,
    'high'
  ),
  (
    'c3333333-3333-4333-8333-333333333333',
    'demo-maya-004',
    'Maya Thompson',
    'DANGER',
    29.1646,
    50.9058,
    'satellite',
    1,
    now() - interval '9 minutes',
    now() - interval '8 minutes',
    NULL,
    'Sheltering in parking garage with limited air flow. Requesting priority extraction.',
    now() - interval '9 minutes',
    TRUE,
    FALSE,
    TRUE,
    2,
    'high'
  ),
  (
    'd4444444-4444-4444-8444-444444444444',
    'demo-liam-005',
    'Liam Brooks',
    'SAFE',
    30.5968,
    50.2584,
    'queued',
    3,
    now() - interval '6 minutes',
    now() - interval '4 minutes',
    NULL,
    'Evacuated to the south assembly point with first aid supplies.',
    now() - interval '6 minutes',
    FALSE,
    FALSE,
    TRUE,
    4,
    'low'
  ),
  (
    'e5555555-5555-4555-8555-555555555555',
    'demo-alex-001',
    'Alex Chen',
    'SAFE',
    28.9184,
    50.8385,
    'direct',
    1,
    now() - interval '3 minutes',
    now() - interval '2 minutes',
    NULL,
    'Checked in before heading to assist nearby coworkers.',
    now() - interval '3 minutes',
    FALSE,
    FALSE,
    TRUE,
    1,
    'low'
  );
