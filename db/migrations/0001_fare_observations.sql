-- One row per live return fare we have seen. No visitor or traveller data.
create table fare_observations (
  id bigint generated always as identity primary key,
  origin_code char(3) not null,
  dest_code char(3) not null,
  depart_date date not null,
  return_date date not null check (return_date > depart_date),
  direct_only boolean not null,
  price_gbp integer not null check (price_gbp > 0),
  source text not null check (source in ('flight', 'calendar')),
  seen_at timestamptz not null,
  -- The same cached fare can be served many times; it is only saved once.
  unique (origin_code, dest_code, depart_date, return_date, direct_only, source, seen_at)
);
