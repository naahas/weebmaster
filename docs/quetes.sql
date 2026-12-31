-- 任 LES QUÊTES (30 déc. 2026) — les récompenses déjà prises, et rien d'autre.
-- À passer une fois dans Supabase (SQL Editor). Rejouable sans risque.
--
-- L'avancée d'une quête se lit dans `parties_jouees` : pas de compteur ici.
-- `cle` : « j2026-12-30:general.parties » (jour), « s2026-12-28:rush.serie » (semaine).
-- ⚠️ La clef primaire est le garde-fou du double clic : deux demandes, une seule ligne.
-- ⚠️ RLS activé SANS politique : seul service_role lit et écrit (voir docs/fermer-rls.sql).

create table if not exists public.quetes_prises (
    compte_id  uuid not null references public.comptes (id) on delete cascade,
    cle        text not null,
    pris_le    timestamptz not null default now(),
    primary key (compte_id, cle)
);

alter table public.quetes_prises enable row level security;
