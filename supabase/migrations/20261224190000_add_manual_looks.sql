-- Outfits the user puts together herself. Nobody asked for an occasion or the
-- weather, so those looks don't have them.

alter table public.looks
  alter column occasion drop not null,
  alter column weather drop not null,
  drop constraint looks_source_check,
  add constraint looks_source_check check (source in ('rules', 'ai', 'manual')),
  -- The other ones still need both.
  add constraint looks_request_check check (
    source = 'manual' or (occasion is not null and weather is not null)
  );
