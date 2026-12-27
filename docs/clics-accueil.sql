-- 🖱️ QUI OUVRE LE MÉGAPHONE ET LE COURRIER (27 déc. 2026)
-- À passer une fois dans Supabase (SQL Editor). Rejouable sans risque.
-- Une ligne par ouverture (au plus une par personne, par icône et par dix
-- minutes), écrite par /api/clic. Lue par l'onglet « Courrier » du panneau,
-- vue « Clics ».
-- ⚠️ RLS activé SANS politique : seul service_role lit et écrit.

create table if not exists public.clics_accueil (
    id         bigint generated always as identity primary key,
    icone      text not null,          -- notes | courrier
    compte_id  uuid references public.comptes (id) on delete cascade,
    joueur     text,                   -- playerId invité (localStorage), pour les non-connectés
    pseudo     text,
    cree_le    timestamptz not null default now()
);

create index if not exists clics_accueil_cree_le_idx on public.clics_accueil (cree_le desc);

alter table public.clics_accueil enable row level security;
