# Project memory

## Product intent & audience

- Interactive world-map documentary explorer: users browse documentaries by clicking continents/regions on a map or via search; Turkish-language UI for Turkish-speaking viewers.
- This is a school assignment ("hocanın isteği"): deliver a **relational/normalized Supabase schema** with many-to-many relationships, plus a polished full-featured UI.
- Core features: map-based region filtering, search (title, description, country, region, and now category names), detail modal with 1–5 star rating, watchlist ("İzleme Listesi"), and a stats summary popover.
- Catalog requirement: at least 3–4 realistic documentaries per continent including North America.

## Brand personality & voice

- Educational, exploratory, world-discovery tone; Turkish UI copy throughout.

## Visual design & UX direction

- Detail modal: large image, full description, country/continent info, multiple category badges, interactive 1–5 star rating (persists to DB), "İzleme Listesine Ekle" button; closes via backdrop, X, ESC.
- Search bar at top; on typing, page smoothly auto-scrolls to the documentary list.
- Cards are clickable and open the modal.
- New: clicking the documentary count (top right) opens a stats popover with bar-chart distributions by continent and category, plus region coordinates.
- Map click → selects region; region names must come from the `regions` table (prior bug: inconsistent country codes across continent lists).

## Decisions, constraints & rationale

- **Schema was rebuilt into a normalized relational structure** (replacing the older flat schema) via a single clean SQL script the user can show to their instructor:
  - Tables: `regions(id, name, continent, latitude, longitude)`, `documentaries(id, title, description, release_year, duration_minutes, image_url, country)`, `categories(id, name)`, `documentary_categories(documentary_id, category_id)`, `documentary_regions(documentary_id, region_id)`, `watchlist(id, documentary_id, created_at)`, `user_ratings(id, documentary_id, rating, created_at)`.
  - Script starts with `DROP TABLE IF EXISTS ... CASCADE` on all tables to avoid conflicts with prior tables.
  - Regions seeded with correct lat/long coordinates; joins by name with `ON CONFLICT DO NOTHING`.
- Verified applied DB state: 7 regions, 5 categories (Tarih, Kültür, Coğrafya, Doğa, Bilim), 36 documentaries, 43 category links, 36 region links. Documentary IDs kept as string seed IDs ('1'–'36') for continuity; images are Pexels-hosted.
- All mock data removed; data fetched from Supabase with JOIN queries. Watchlist additions and star ratings write directly to Supabase. `@supabase/supabase-js` is the only added dependency (per `.bolt/prompt` constraints; not restated here).
- Stack: Vite + React, Tailwind, lucide-react, `@/` path alias.

## Open questions & assumptions

- No authentication: watchlist/ratings are anonymous and effectively shared across users; user has not decided whether to add auth for per-user lists (instructor requirements may or may not cover this).
- User has not yet visually confirmed in the live app: fixed map-region matching, stats popover behavior, and overall content quality of the seeded documentaries.
- New schema's RLS policies were not explicitly re-confirmed in this turn — may need checking if any permission errors appear.