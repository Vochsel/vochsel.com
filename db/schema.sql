create table if not exists waitlist_signups (
  id bigint generated always as identity primary key,
  email text not null,
  country text,
  variant text check (variant in ('art', 'object', 'music')),
  source text,
  created_at timestamptz not null default now(),
  constraint waitlist_signups_email_variant_key unique nulls not distinct (email, variant)
);
