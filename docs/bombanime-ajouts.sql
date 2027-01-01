-- 💣 LES PERSONNAGES AJOUTÉS DEPUIS LE PANNEAU (1er janv. 2027) — server-bomb-ajouts.js
-- À passer une fois dans Supabase (SQL Editor). Rejouable sans risque.
-- Une ligne par personnage : sa série (clef de bombdata.json), puis son nom et ses surnoms.
-- ⚠️ RLS activé SANS politique : seul service_role lit et écrit (voir docs/fermer-rls.sql).

create table if not exists public.bombanime_ajouts (
    id       bigint generated always as identity primary key,
    serie    text not null,
    noms     text[] not null,
    cree_le  timestamptz not null default now()
);

alter table public.bombanime_ajouts enable row level security;
