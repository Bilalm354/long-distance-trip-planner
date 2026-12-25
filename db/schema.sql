-- One row per real fare lookup. price_gbp is null when no direct flight was on sale.
-- Applied on every build, so each statement must be safe to run again.
create table if not exists fare_checks (
  id bigint generated always as identity primary key,
  origin text not null,
  destination text not null,
  depart_date date not null,
  return_date date not null,
  direct_only boolean not null,
  price_gbp integer check (price_gbp > 0),
  airline text,
  flight_code text,
  depart_local text,
  arrive_local text,
  duration_mins integer,
  stops integer,
  checked_at timestamptz not null,
  unique (origin, destination, depart_date, return_date, direct_only, checked_at)
);
