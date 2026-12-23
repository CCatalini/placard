-- Adding a garment only requires its type. null means the user left it blank;
-- the checks on each column still apply to the values she does fill in.
alter table public.garments
  alter column name drop not null,
  alter column seasons drop not null,
  alter column formality drop not null;
