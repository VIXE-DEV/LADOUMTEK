#!/usr/bin/env bash
set -euo pipefail

repository_root="$(cd "$(dirname "$0")/.." && pwd)"
container_name="ladoumtek-j3-postgres-$$"
database_password="$(openssl rand -hex 32)"
source_database="ladoumtek_j2_fixture"
target_database="ladoumtek_j3_test"
restore_database="ladoumtek_j3_restore"
temporary_directory="$(mktemp -d)"
photo_storage="$temporary_directory/photo-storage"
backup_directory="$temporary_directory/backup"
restored_storage="$temporary_directory/restored-photo-storage"

cleanup() {
  docker stop "$container_name" >/dev/null 2>&1 || true
  rm -rf -- "$temporary_directory"
}
trap cleanup EXIT

docker run \
  --detach \
  --rm \
  --name "$container_name" \
  --env "POSTGRES_PASSWORD=$database_password" \
  --publish 127.0.0.1::5432 \
  --volume "$repository_root/apps/api/prisma/migrations:/migrations:ro" \
  postgis/postgis:16-3.4 >/dev/null

ready=0
for _ in $(seq 1 60); do
  if docker exec "$container_name" pg_isready -h 127.0.0.1 -U postgres >/dev/null 2>&1; then
    ready=1
    break
  fi
  sleep 1
done
if [ "$ready" -ne 1 ]; then
  printf 'Disposable PostgreSQL did not become ready.\n' >&2
  exit 1
fi

port="$(docker port "$container_name" 5432/tcp | sed 's/.*://' | head -n 1)"
source_url="postgresql://postgres:${database_password}@127.0.0.1:${port}/${source_database}?schema=public"
target_url="postgresql://postgres:${database_password}@127.0.0.1:${port}/${target_database}?schema=public"
restore_url="postgresql://postgres:${database_password}@127.0.0.1:${port}/${restore_database}?schema=public"

ready=0
for _ in $(seq 1 30); do
  if TEST_PORT="$port" node -e '
    const net = require("node:net");
    const socket = net.connect(Number(process.env.TEST_PORT), "127.0.0.1");
    socket.setTimeout(1000);
    socket.on("connect", () => { socket.end(); process.exit(0); });
    socket.on("error", () => process.exit(1));
    socket.on("timeout", () => { socket.destroy(); process.exit(1); });
  ' >/dev/null 2>&1; then
    ready=1
    break
  fi
  sleep 1
done
if [ "$ready" -ne 1 ]; then
  printf 'Disposable PostgreSQL port did not become reachable.\n' >&2
  exit 1
fi

docker exec "$container_name" psql -U postgres -d postgres \
  -v ON_ERROR_STOP=1 -c "CREATE DATABASE ${source_database};" >/dev/null

cd "$repository_root"
for migration in \
  20261128000000_enable_postgis \
  20261129120000_create_animals \
  20261130120000_accounts_sessions_authorization
do
  docker exec "$container_name" psql -U postgres -d "$source_database" \
    -v ON_ERROR_STOP=1 -f "/migrations/${migration}/migration.sql" >/dev/null
  DATABASE_URL="$source_url" npm exec --workspace=@ladoumtek/api -- \
    prisma migrate resolve --schema prisma/schema.prisma \
    --applied "$migration" >/dev/null
done

docker exec -i "$container_name" psql -U postgres -d "$source_database" \
  -v ON_ERROR_STOP=1 < scripts/j3-sanitized-j2-fixture.sql >/dev/null

mkdir -p "$backup_directory"
docker exec "$container_name" pg_dump -U postgres -d "$source_database" \
  --format=custom --no-owner --no-acl > "$backup_directory/j2-fixture.dump"
docker exec "$container_name" psql -U postgres -d postgres \
  -v ON_ERROR_STOP=1 -c "CREATE DATABASE ${target_database};" >/dev/null
docker exec -i "$container_name" pg_restore -U postgres -d "$target_database" \
  --no-owner --no-acl < "$backup_directory/j2-fixture.dump"

export DATABASE_URL="$target_url"
export ANIMAL_PHOTO_DIR="$photo_storage"
npm exec --workspace=@ladoumtek/api -- prisma migrate deploy \
  --schema prisma/schema.prisma

J3_TEST_DATABASE_URL="$target_url" \
  J2_TEST_DATABASE_URL="$target_url" \
  J3_TEST_DATABASE_DISPOSABLE=true \
  ANIMAL_PHOTO_DIR="$photo_storage" \
  npm test -- --runTestsByPath \
    apps/api/src/auth/auth.postgres.integration.spec.ts \
    apps/api/src/j3.postgres.integration.spec.ts

docker exec -i "$container_name" psql -U postgres -d "$target_database" \
  -v ON_ERROR_STOP=1 <<'SQL' >/dev/null
INSERT INTO sheepfolds (
  id, name, address, owner_account_id, duplicate_warning, status,
  moderator_account_id, moderated_at, moderation_reason, created_at, updated_at
) VALUES
  (
    'b1000000-0000-4000-8000-000000000001',
    'Sanitized source farm',
    'Synthetic address',
    'f7000000-0000-4000-8000-000000000001',
    false,
    'APPROVED',
    'f7000000-0000-4000-8000-000000000002',
    TIMESTAMP '2026-01-02 00:00:00',
    'Synthetic validation fixture',
    TIMESTAMP '2026-01-01 00:00:00',
    TIMESTAMP '2026-01-02 00:00:00'
  ),
  (
    'b1000000-0000-4000-8000-000000000002',
    'Sanitized destination farm',
    'Synthetic destination',
    'f7000000-0000-4000-8000-000000000001',
    false,
    'APPROVED',
    'f7000000-0000-4000-8000-000000000002',
    TIMESTAMP '2026-01-02 00:00:00',
    'Synthetic validation fixture',
    TIMESTAMP '2026-01-01 00:00:00',
    TIMESTAMP '2026-01-02 00:00:00'
  );

INSERT INTO account_role_grants (
  id, account_id, role, scope_id, assigned_by_account_id, created_at
) VALUES (
  'b2000000-0000-4000-8000-000000000001',
  'f7000000-0000-4000-8000-000000000001',
  'SHEEPFOLD_ADMIN',
  'b1000000-0000-4000-8000-000000000001',
  'f7000000-0000-4000-8000-000000000001',
  TIMESTAMP '2026-01-02 00:00:00'
);

UPDATE animals
SET sheepfold_id = 'b1000000-0000-4000-8000-000000000001',
    father_id = 'a1000000-0000-4000-8000-000000000001',
    mother_id = 'a1000000-0000-4000-8000-000000000002'
WHERE id = 'c580bbbe-c067-4b2d-9354-f846a66435b1';

INSERT INTO sheepfold_drafts (
  id, sheepfold_id, author_account_id, name, address, status, created_at
) VALUES (
  'b3000000-0000-4000-8000-000000000001',
  'b1000000-0000-4000-8000-000000000001',
  'f7000000-0000-4000-8000-000000000001',
  'Sanitized source farm draft',
  'Synthetic updated address',
  'PENDING',
  TIMESTAMP '2026-01-03 00:00:00'
);

INSERT INTO sheepfold_audits (
  id, sheepfold_id, actor_account_id, draft_id, action, changes, created_at
) VALUES (
  'b4000000-0000-4000-8000-000000000001',
  'b1000000-0000-4000-8000-000000000001',
  'f7000000-0000-4000-8000-000000000001',
  'b3000000-0000-4000-8000-000000000001',
  'CHANGE_SUBMITTED',
  '{"name":"Sanitized source farm draft","address":"Synthetic updated address"}',
  TIMESTAMP '2026-01-03 00:00:00'
);

INSERT INTO animal_transfers (
  id, animal_id, from_sheepfold_id, to_sheepfold_id, performed_by_id, created_at
) VALUES (
  'b5000000-0000-4000-8000-000000000001',
  'c580bbbe-c067-4b2d-9354-f846a66435b1',
  'b1000000-0000-4000-8000-000000000002',
  'b1000000-0000-4000-8000-000000000001',
  'f7000000-0000-4000-8000-000000000001',
  TIMESTAMP '2026-01-04 00:00:00'
);

INSERT INTO animal_audits (
  id, animal_id, account_id, action, changes, created_at
) VALUES (
  'b6000000-0000-4000-8000-000000000001',
  'c580bbbe-c067-4b2d-9354-f846a66435b1',
  'f7000000-0000-4000-8000-000000000001',
  'TRANSFER',
  '{"fromSheepfoldId":"b1000000-0000-4000-8000-000000000002","toSheepfoldId":"b1000000-0000-4000-8000-000000000001"}',
  TIMESTAMP '2026-01-04 00:00:00'
);

INSERT INTO animal_photos (
  id, animal_id, importer_id, status, caption, storage_path, mime_type,
  is_primary, created_at
) VALUES (
  'b7000000-0000-4000-8000-000000000001',
  'c580bbbe-c067-4b2d-9354-f846a66435b1',
  'f7000000-0000-4000-8000-000000000001',
  'ACTIVE',
  'Sanitized recovery photo',
  'animal-photos/recovery-check.webp',
  'image/webp',
  true,
  TIMESTAMP '2026-01-05 00:00:00'
);
SQL

mkdir -p "$photo_storage/animal-photos"
PHOTO_FILE="$photo_storage/animal-photos/recovery-check.webp" node -e '
  const sharp = require("sharp");
  sharp({
    create: {
      width: 2,
      height: 2,
      channels: 3,
      background: { r: 12, g: 88, b: 45 },
    },
  })
    .webp()
    .toFile(process.env.PHOTO_FILE)
    .catch((error) => {
      console.error(error);
      process.exitCode = 1;
    });
'

verification_query="
SELECT
  (SELECT count(*) FROM accounts WHERE id = 'f7000000-0000-4000-8000-000000000001') || '|' ||
  (SELECT count(*) FROM public_posts WHERE id = 'a2000000-0000-4000-8000-000000000001') || '|' ||
  (SELECT COALESCE(sheepfold_id::text, '') || ':' || COALESCE(father_id::text, '') || ':' || COALESCE(mother_id::text, '')
   FROM animals WHERE id = 'c580bbbe-c067-4b2d-9354-f846a66435b1') || '|' ||
  (SELECT count(*) FROM sheepfold_drafts WHERE id = 'b3000000-0000-4000-8000-000000000001' AND status = 'PENDING') || '|' ||
  (SELECT count(*) FROM sheepfold_audits WHERE id = 'b4000000-0000-4000-8000-000000000001') || '|' ||
  (SELECT count(*) FROM animal_transfers WHERE id = 'b5000000-0000-4000-8000-000000000001') || '|' ||
  (SELECT count(*) FROM animal_audits WHERE id = 'b6000000-0000-4000-8000-000000000001') || '|' ||
  (SELECT count(*) FROM animal_photos WHERE id = 'b7000000-0000-4000-8000-000000000001' AND storage_path = 'animal-photos/recovery-check.webp')
"

expected_state="$(docker exec "$container_name" psql -U postgres -d "$target_database" -At -c "$verification_query")"
if [ ! -s "$photo_storage/animal-photos/recovery-check.webp" ]; then
  printf 'The representative photo file is missing before backup.\n' >&2
  exit 1
fi

docker exec "$container_name" pg_dump -U postgres -d "$target_database" \
  --format=custom --no-owner --no-acl > "$backup_directory/j3-database.dump"
tar -C "$photo_storage" -czf "$backup_directory/photo-storage.tar.gz" .
docker exec "$container_name" psql -U postgres -d postgres \
  -v ON_ERROR_STOP=1 -c "CREATE DATABASE ${restore_database};" >/dev/null
docker exec -i "$container_name" pg_restore -U postgres -d "$restore_database" \
  --no-owner --no-acl < "$backup_directory/j3-database.dump"
DATABASE_URL="$restore_url" npm exec --workspace=@ladoumtek/api -- \
  prisma migrate status --schema prisma/schema.prisma
mkdir -p "$restored_storage"
tar -xzf "$backup_directory/photo-storage.tar.gz" -C "$restored_storage"

restored_state="$(docker exec "$container_name" psql -U postgres -d "$restore_database" -At -c "$verification_query")"
if [ "$expected_state" != "$restored_state" ]; then
  printf 'The restored database does not match the J3 backup.\n' >&2
  printf 'Before: %s\nAfter:  %s\n' "$expected_state" "$restored_state" >&2
  exit 1
fi

source_photo_hash="$(sha256sum "$photo_storage/animal-photos/recovery-check.webp" | cut -d ' ' -f 1)"
restored_photo_hash="$(sha256sum "$restored_storage/animal-photos/recovery-check.webp" | cut -d ' ' -f 1)"
if [ "$source_photo_hash" != "$restored_photo_hash" ]; then
  printf 'The restored photo checksum does not match the backup.\n' >&2
  exit 1
fi

printf 'J2 sanitized fixture dump restored, J3 migrations applied, and J2/J3 tests passed.\n'
printf 'J3 PostgreSQL and photo-storage backups restored into separate disposable targets.\n'
printf 'Verified account/post, animal ownership/pedigree/sheepfold, draft, audit, transfer, photo metadata and photo SHA-256.\n'
