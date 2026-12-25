import postgres from 'postgres'

/**
 * One pooled client per server instance. On Vercel each function instance keeps a small pool;
 * Railway's public proxy uses a self-signed certificate, so TLS is required but not verified.
 */
let client: postgres.Sql | null = null
let ready: Promise<void> | null = null

function connect(): postgres.Sql {
  const url = process.env.DATABASE_URL
  if (!url) throw new Error('DATABASE_URL n’est pas configurée.')
  const local = /@(localhost|127\.0\.0\.1)[:/]/.test(url)
  return postgres(url, {
    max: 3,
    idle_timeout: 20,
    connect_timeout: 10,
    ssl: local ? false : 'require',
    onnotice: () => {},
  })
}

const SCHEMA = /* sql */ `
-- Several server instances can start together: update the schema one at a time (released at commit).
select pg_advisory_xact_lock(727401);
create table if not exists users (
  id uuid primary key default gen_random_uuid(),
  email text not null unique,
  name text not null,
  password_hash text not null,
  credits integer not null default 0 check (credits >= 0),
  plan text not null default 'free',
  stripe_customer_id text,
  created_at timestamptz not null default now()
);
create table if not exists sessions (
  token_hash text primary key,
  user_id uuid not null references users(id) on delete cascade,
  expires_at timestamptz not null
);
create index if not exists sessions_user_idx on sessions(user_id);
create table if not exists jobs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references users(id) on delete cascade,
  kind text not null,
  tool text not null,
  provider text not null,
  endpoint text not null,
  status text not null,
  prompt text not null default '',
  model_name text not null default '',
  ratio text,
  count integer not null default 1,
  tags text[] not null default '{}',
  cost integer not null,
  request_id text,
  status_url text,
  response_url text,
  outputs jsonb not null default '[]',
  error text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists jobs_user_idx on jobs(user_id, created_at desc);
-- ALTER takes an exclusive lock even when there is nothing to add: only run it when needed.
do $$ begin
  if not exists (select 1 from information_schema.columns where table_schema = current_schema() and table_name = 'jobs' and column_name = 'lease_until') then
    alter table jobs add column if not exists pipeline jsonb, add column if not exists lease_until timestamptz;
  end if;
  if not exists (select 1 from information_schema.columns where table_schema = current_schema() and table_name = 'users' and column_name = 'unlimited') then
    alter table users add column if not exists unlimited boolean not null default false;
  end if;
end $$;
create table if not exists used_codes (
  code_hash text primary key,
  user_id uuid references users(id) on delete set null,
  used_at timestamptz not null default now()
);
create table if not exists credit_ledger (
  id bigserial primary key,
  user_id uuid not null references users(id) on delete cascade,
  delta integer not null,
  reason text not null,
  ref text,
  created_at timestamptz not null default now()
);
create unique index if not exists credit_ledger_ref_idx on credit_ledger(reason, ref) where ref is not null;
create index if not exists credit_ledger_user_idx on credit_ledger(user_id, created_at desc);
`

/** Returns the client after making sure the schema exists (idempotent, once per instance). */
export async function db(): Promise<postgres.Sql> {
  client ??= connect()
  ready ??= client.unsafe(SCHEMA).then(
    () => undefined,
    (err) => {
      ready = null
      throw err
    },
  )
  await ready
  return client
}
