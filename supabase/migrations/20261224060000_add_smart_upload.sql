-- MVP 3: smart upload. All optional: garments added before don't have them.

alter table public.garments
  -- What the garment looks like, in 128 numbers, to notice repeated garments.
  -- It is made on the phone: see lib/photo/similarity.ts.
  add column embedding real[] check (
    cardinality(embedding) = 128 and array_position(embedding, null) is null
  ),
  -- What the AI suggested, to compare it with what the user confirmed.
  add column ai_details jsonb check (jsonb_typeof(ai_details) = 'object'),
  -- Warnings about the photo that the user dismissed.
  add column photo_warnings text[];

-- ai_accuracy ---------------------------------------------------------------

-- The goals of the MVP: 80% of the details right, and under 10% of good photos
-- with a warning. Only for the dashboard; the app can't read it. A name counts
-- as right only if it wasn't touched, so it is the strictest of all.
create view public.ai_accuracy
with (security_invoker = true)
as
with compared as (
  select
    photo_warnings,
    ai_details is not null as has_ai,
    (ai_details ->> 'name') is not distinct from name as name_ok,
    (ai_details ->> 'category') is not distinct from category as category_ok,
    (ai_details ->> 'color_name') is not distinct from color_name as color_ok,
    coalesce(ai_details -> 'seasons', 'null') = coalesce(to_jsonb(seasons), 'null') as seasons_ok,
    (ai_details ->> 'formality') is not distinct from formality::text as formality_ok
  from public.garments
  -- Garments added before this migration have no list of warnings.
  where photo_warnings is not null
)
select
  count(*) as garments,
  count(*) filter (where has_ai) as with_ai,
  round(100 * avg(name_ok::int) filter (where has_ai), 1) as name_percent,
  round(100 * avg(category_ok::int) filter (where has_ai), 1) as category_percent,
  round(100 * avg(color_ok::int) filter (where has_ai), 1) as color_percent,
  round(100 * avg(seasons_ok::int) filter (where has_ai), 1) as seasons_percent,
  round(100 * avg(formality_ok::int) filter (where has_ai), 1) as formality_percent,
  round(100 * avg((cardinality(photo_warnings) > 0)::int), 1) as warned_percent
from compared;

revoke all on public.ai_accuracy from anon, authenticated;
