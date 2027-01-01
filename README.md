# Atlas Keşif — Interactive World Map Documentary & Culture Platform

**[🌍 Live Demo → atlas-kesif-belgesel-platformu.vercel.app](https://atlas-kesif-belgesel-platformu.vercel.app/)**

![React](https://img.shields.io/badge/React-18-61DAFB?logo=react&logoColor=black)
![TypeScript](https://img.shields.io/badge/TypeScript-5-3178C6?logo=typescript&logoColor=white)
![Vite](https://img.shields.io/badge/Vite-5-646CFF?logo=vite&logoColor=white)
![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-3-06B6D4?logo=tailwindcss&logoColor=white)
![Supabase](https://img.shields.io/badge/Supabase-Auth_%26_PostgREST-3FCF8E?logo=supabase&logoColor=white)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL-RLS-4169E1?logo=postgresql&logoColor=white)
![d3-geo](https://img.shields.io/badge/d3--geo-Natural_Earth-F9A03C?logo=d3dotjs&logoColor=white)
![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)

Atlas Keşif is a full-stack web application for exploring documentaries about world history, culture, geography, nature and science through an interactive vector world map. It pairs a React + TypeScript single-page frontend with a normalized PostgreSQL schema on Supabase. Authentication and Row-Level Security keep each user's watchlist and ratings private.

> The application UI, seed data and SQL comments are in Turkish.

---

## Key Features

- **Interactive geographical discovery**: A continent-level world map built with `d3-geo` (Natural Earth projection) and `world-atlas` TopoJSON. It covers all 7 continents; hovering shows per-continent documentary counts, and clicking filters the catalog.
- **Cultural & historical documentary mapping**: Documentaries link to one or more regions and categories (*Tarih / History, Kültür / Culture, Coğrafya / Geography, Doğa / Nature, Bilim / Science*) through many-to-many relations.
- **Intersecting (AND) filters & sorting**: The map region, multiple category toggles, a personal *Watchlist* tab and a live search field combine with AND logic. Search covers title, description, region, category and release year. You can sort by rating, newest or duration, and reset all filters in one click.
- **Secure authentication**: Sign-up, sign-in and sign-out use Supabase Auth, so no passwords are stored in application tables. Guests can browse freely. Protected actions (watchlist, rating) open the auth modal, and the queued action completes automatically after sign-in.
- **Rich documentary detail modal**: Shows the community average rating next to the user's own 1–5 star rating, with a watchlist toggle and an embedded YouTube player (falling back to a trailer search link). It also suggests similar documentaries from the same region or category. It closes via backdrop, close button or `Esc`.
- **Collection statistics dashboard**: Shows the distribution by continent (with centroid coordinates) and by category, plus a leaderboard of top-rated documentaries.
- **Optimistic UI updates**: Watchlist and rating changes update instantly and roll back on server errors.
- **Responsive CSS Grid layout**: A Tailwind-based card grid that scales from 1 to 4 columns (`grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4`).

---

## Tech Stack

| Layer | Technology |
| :--- | :--- |
| **Frontend** | React 18, TypeScript 5, Vite 5 |
| **Styling & Icons** | Tailwind CSS 3, PostCSS, Autoprefixer, Lucide React |
| **Maps & Geodata** | `d3-geo`, `topojson-client`, `world-atlas` |
| **Backend & Database** | Supabase (PostgreSQL, PostgREST, RPC functions) via `@supabase/supabase-js` |
| **Auth & Security** | Supabase Auth, PostgreSQL Row-Level Security (RLS) |
| **Tooling** | ESLint 9, `typescript-eslint` |
| **Hosting** | Vercel |

---

## Database Architecture & Normalized SQL Schema

The full schema lives in [`database/schema.sql`](database/schema.sql): a single, re-runnable PostgreSQL script for the Supabase SQL Editor. It contains:

1. **Normalized core tables**: `regions`, `documentaries`, `categories`, with `CHECK` constraints (`release_year BETWEEN 1900 AND 2100`, `duration_minutes > 0`) and `UNIQUE` names.
2. **Many-to-many junction tables**: `documentary_categories` and `documentary_regions`, with composite primary keys and `ON DELETE CASCADE` foreign keys.
3. **User-scoped tables**: `profiles`, `watchlist` and `user_ratings` reference `auth.users`. `UNIQUE (user_id, documentary_id)` prevents duplicates, and `rating` is constrained to 1–5.
4. **Indexes** on every foreign key used for filtering.
5. **Auth trigger**: `on_auth_user_created` calls `handle_new_user()` to create a `profiles` row automatically on sign-up.
6. **Aggregate RPC**: `get_documentary_rating_stats()` (`SECURITY DEFINER`) returns only the average rating and rating count per documentary, never individual users' ratings.
7. **Row-Level Security**: Enabled on all 8 public tables. Catalog tables are read-only for `anon`/`authenticated`; `profiles`, `watchlist` and `user_ratings` are restricted to the owner via `auth.uid()`.
8. **Seed data**: 7 regions (with centroid coordinates), 5 categories, 36 documentaries and their category/region links.
9. **Analytical queries**: 4 reporting queries using `JOIN`, `GROUP BY`, `HAVING`, `COUNT(DISTINCT)`, `AVG` and `STRING_AGG`.

[`database/migration_add_video_url.sql`](database/migration_add_video_url.sql) is a non-destructive upgrade script. It adds the `video_url` column and backfills the 36 YouTube links on databases created before that column existed; new installs get the column from `schema.sql` directly.

```mermaid
erDiagram
    AUTH_USERS ||--|| PROFILES : "creates (trigger)"
    AUTH_USERS ||--o{ WATCHLIST : "owns"
    AUTH_USERS ||--o{ USER_RATINGS : "submits"
    DOCUMENTARIES ||--o{ DOCUMENTARY_CATEGORIES : "tagged with"
    CATEGORIES ||--o{ DOCUMENTARY_CATEGORIES : "groups"
    DOCUMENTARIES ||--o{ DOCUMENTARY_REGIONS : "located in"
    REGIONS ||--o{ DOCUMENTARY_REGIONS : "contains"
    DOCUMENTARIES ||--o{ WATCHLIST : "saved in"
    DOCUMENTARIES ||--o{ USER_RATINGS : "rated in"

    AUTH_USERS {
        uuid id PK "managed by Supabase Auth"
    }
    PROFILES {
        uuid id PK, FK
        text username UK
        timestamptz created_at
    }
    REGIONS {
        serial id PK
        text name UK
        text continent
        numeric latitude
        numeric longitude
    }
    DOCUMENTARIES {
        serial id PK
        text title
        text description
        integer release_year "CHECK 1900-2100"
        integer duration_minutes "CHECK > 0"
        text image_url
        text video_url "nullable"
    }
    CATEGORIES {
        serial id PK
        text name UK
    }
    DOCUMENTARY_CATEGORIES {
        integer documentary_id PK, FK
        integer category_id PK, FK
    }
    DOCUMENTARY_REGIONS {
        integer documentary_id PK, FK
        integer region_id PK, FK
    }
    WATCHLIST {
        serial id PK
        uuid user_id FK
        integer documentary_id FK
        timestamptz created_at
    }
    USER_RATINGS {
        serial id PK
        uuid user_id FK
        integer documentary_id FK
        integer rating "CHECK 1-5"
        timestamptz created_at
    }
```

### RLS Policy Summary

| Table | `anon` | `authenticated` |
| :--- | :--- | :--- |
| `regions`, `documentaries`, `categories`, `documentary_categories`, `documentary_regions` | `SELECT` | `SELECT` |
| `profiles` | — | `SELECT` / `INSERT` / `UPDATE` own row (`auth.uid() = id`) |
| `watchlist`, `user_ratings` | — | `SELECT` / `INSERT` / `UPDATE` / `DELETE` own rows (`auth.uid() = user_id`) |
| `get_documentary_rating_stats()` | `EXECUTE` | `EXECUTE` |

---

## Project Structure

```text
atlas-kesif-belgesel-platformu/
├── database/
│   ├── schema.sql                  # DDL, indexes, trigger, RPC, RLS policies, seed data, analytical queries
│   └── migration_add_video_url.sql # Non-destructive video_url upgrade for existing databases
├── docs/
│   └── PROJE_RAPORU_VE_SUNUM.md    # Project report & presentation notes (Turkish)
├── src/
│   ├── components/
│   │   ├── AuthModal.tsx           # Sign-in / sign-up modal (Supabase Auth)
│   │   ├── CategoryFilter.tsx      # Category toggles + personal watchlist filter
│   │   ├── DocumentaryCard.tsx     # Catalog card
│   │   ├── DocumentaryModal.tsx    # Detail view: ratings, YouTube embed, similar documentaries
│   │   ├── StatsModal.tsx          # Continent/category distribution & top-rated leaderboard
│   │   └── WorldMap.tsx            # d3-geo Natural Earth interactive continent map
│   ├── lib/
│   │   ├── api.ts                  # Relational queries, RPC stats, watchlist & rating CRUD
│   │   └── supabase.ts             # Supabase client configuration
│   ├── App.tsx                     # App shell, session lifecycle, intersecting filters & sorting
│   ├── index.css                   # Tailwind entry point
│   ├── main.tsx                    # React entry point
│   ├── types.ts                    # Strict TypeScript domain models
│   └── vite-env.d.ts
├── .env.example                    # Required environment variable names
├── .gitignore
├── eslint.config.js
├── index.html
├── LICENSE
├── package.json
├── package-lock.json
├── postcss.config.js
├── tailwind.config.js
├── tsconfig.json
├── tsconfig.app.json
├── tsconfig.node.json
├── vite.config.ts                  # Vite config with the @/ → src/ path alias
└── README.md
```

---

## Getting Started

### Prerequisites

- Node.js 18+ and npm
- A [Supabase](https://supabase.com/) project

### 1. Clone and install

```bash
git clone https://github.com/Zeynepsmsek/atlas-kesif-belgesel-platformu.git
cd atlas-kesif-belgesel-platformu
npm install
```

### 2. Configure environment variables

```bash
cp .env.example .env        # Windows (cmd): copy .env.example .env
```

Fill in your Supabase project values (**Project Settings → API**):

```env
VITE_SUPABASE_URL=https://<your-project-ref>.supabase.co
VITE_SUPABASE_ANON_KEY=<your-anon-public-key>
```

> [!IMPORTANT]
> Only the public **anon** key belongs here. Never commit `.env` or expose the `service_role` key in the frontend. `.env` is already git-ignored.

### 3. Set up the database

1. Open your project in the [Supabase Dashboard](https://supabase.com/dashboard) → **SQL Editor**.
2. Paste the contents of [`database/schema.sql`](database/schema.sql) and click **Run**.
3. *(Optional, for local testing)* Adjust **Authentication → Providers → Email → Confirm email** as needed.

### 4. Run, type-check and build

```bash
npm run dev         # Start the Vite dev server (http://localhost:5173)
npm run typecheck   # tsc --noEmit -p tsconfig.app.json
npm run lint        # ESLint
npm run build       # Production build → dist/
npm run preview     # Serve the production build locally
```

### Deploying to Vercel

Import the repository into Vercel (framework preset: **Vite**, output directory: `dist`). Then add `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` under **Project Settings → Environment Variables** before building. Vite inlines these values at build time, so redeploy after changing them.

---

## License

This project is licensed under the [MIT License](LICENSE). © 2027 Zeynep Şimşek.
