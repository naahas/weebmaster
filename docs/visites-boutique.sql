-- 👁 LES VISITES DE LA BOUTIQUE (22 déc. 2026)
-- Une ligne par ouverture de /boutique (au plus une par visiteur et par
-- demi-heure), écrite par le serveur depuis /api/boutique/moi. Lue par
-- l'onglet « Achats » du panneau, vue « Visites ».
-- Question à laquelle elle répond : qui va voir la boutique sans acheter ?
-- ⚠️ RLS activé SANS politique : seul service_role lit et écrit.

create table if not exists public.visites_boutique (
    id         bigint generated always as identity primary key,
    compte_id  uuid references public.comptes (id) on delete set null,
    joueur     text,                   -- playerId invité (localStorage), pour les non-connectés
    pseudo     text,
    connecte   boolean not null default false,
    rubis      integer,                -- le solde au moment de la visite
    cree_le    timestamptz not null default now()
);

create index if not exists visites_boutique_cree_le_idx on public.visites_boutique (cree_le desc);

alter table public.visites_boutique enable row level security;
