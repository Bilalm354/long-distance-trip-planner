-- A shared vote on where to meet. No names, trips or visitor data: a voter is
-- only a position (0 to 3) in the traveller list, which stays in the link.
create table trip_rooms (
  id text primary key check (id ~ '^[a-z2-9]{10}$'),
  created_at timestamptz not null default now()
);

create index trip_rooms_created_at on trip_rooms (created_at);

-- One row per liked city. Taking a like back deletes the row.
create table room_votes (
  room_id text not null references trip_rooms (id) on delete cascade,
  voter smallint not null check (voter between 0 and 3),
  city_slug text not null check (length(city_slug) <= 40),
  primary key (room_id, voter, city_slug)
);
