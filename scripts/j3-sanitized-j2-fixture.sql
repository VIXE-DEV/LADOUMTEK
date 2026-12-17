INSERT INTO accounts (
  id, username, password_hash, name, first_names, address, phone, email,
  professional_situation, breeder_status, status, created_at, updated_at
) VALUES
  (
    'f7000000-0000-4000-8000-000000000001',
    'sanitized-owner',
    'synthetic-hash-not-for-authentication',
    'Compte',
    'Eleveur test',
    'Adresse synthétique',
    '+10000000000',
    'owner@example.invalid',
    'Jeu de test',
    'AMATEUR',
    'ACTIVE',
    TIMESTAMP '2026-01-01 00:00:00',
    TIMESTAMP '2026-01-01 00:00:00'
  ),
  (
    'f7000000-0000-4000-8000-000000000002',
    'sanitized-moderator',
    'synthetic-hash-not-for-authentication',
    'Compte',
    'Moderateur test',
    'Adresse synthétique',
    '+10000000001',
    'moderator@example.invalid',
    'Jeu de test',
    'NON_BREEDER',
    'ACTIVE',
    TIMESTAMP '2026-01-01 00:00:00',
    TIMESTAMP '2026-01-01 00:00:00'
  );

INSERT INTO account_role_grants (
  id, account_id, role, scope_id, assigned_by_account_id, created_at
) VALUES (
  'f7000000-0000-4000-8000-000000000003',
  'f7000000-0000-4000-8000-000000000002',
  'ADMIN_LEVEL_2',
  NULL,
  'f7000000-0000-4000-8000-000000000002',
  TIMESTAMP '2026-01-01 00:00:00'
);

INSERT INTO animals (
  id, ear_tag, name, sex, birth_date, owner_account_id, created_at, updated_at
) VALUES
  (
    'c580bbbe-c067-4b2d-9354-f846a66435b1',
    'J2-LEGACY-KEEP',
    'J2 legacy record',
    'FEMALE',
    DATE '2021-01-01',
    'f7000000-0000-4000-8000-000000000001',
    TIMESTAMP '2026-01-01 00:00:00',
    TIMESTAMP '2026-01-01 00:00:00'
  ),
  (
    'a1000000-0000-4000-8000-000000000001',
    'J2-FATHER',
    'Synthetic father',
    'MALE',
    DATE '2018-01-01',
    'f7000000-0000-4000-8000-000000000001',
    TIMESTAMP '2026-01-01 00:00:00',
    TIMESTAMP '2026-01-01 00:00:00'
  ),
  (
    'a1000000-0000-4000-8000-000000000002',
    'J2-MOTHER',
    'Synthetic mother',
    'FEMALE',
    DATE '2019-01-01',
    'f7000000-0000-4000-8000-000000000001',
    TIMESTAMP '2026-01-01 00:00:00',
    TIMESTAMP '2026-01-01 00:00:00'
  );

INSERT INTO public_posts (
  id, author_account_id, content, status, moderator_account_id, created_at, updated_at
) VALUES (
  'a2000000-0000-4000-8000-000000000001',
  'f7000000-0000-4000-8000-000000000001',
  'Publication synthétique de validation J2',
  'PUBLISHED',
  'f7000000-0000-4000-8000-000000000002',
  TIMESTAMP '2026-01-01 00:00:00',
  TIMESTAMP '2026-01-01 00:00:00'
);
