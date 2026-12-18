-- 🧾 LE JOURNAL DES ACHATS DE LA BOUTIQUE (17 déc. 2026)
-- Une ligne par achat réussi, écrite par le serveur (service_role) après
-- l'achat. Lue par l'onglet « Achats » du panneau /admin.
-- ⚠️ RLS activé SANS politique : seul service_role lit et écrit (voir docs/fermer-rls.sql).

create table if not exists public.achats (
    id         bigint generated always as identity primary key,
    compte_id  uuid references public.comptes (id) on delete set null,
    pseudo     text,
    rayon      text not null,          -- titres | fonds | bombes | bateaux | cadres
    objet      text not null,          -- l'identifiant du catalogue
    prix       integer not null default 0,
    cree_le    timestamptz not null default now()
);

create index if not exists achats_cree_le_idx on public.achats (cree_le desc);
create index if not exists achats_compte_idx on public.achats (compte_id);

alter table public.achats enable row level security;
