-- ✉️ LA MESSAGERIE (27 déc. 2026) — l'enveloppe de la zone de profil.
-- À passer une fois dans Supabase (SQL Editor). Rejouable sans risque.
--
-- `courrier`      un message : à tous les comptes (compte_id null) ou à un seul.
-- `courrier_etat` ce que chaque compte en a fait : lu, récompense prise.
-- ⚠️ RLS activé SANS politique : seul service_role lit et écrit (voir docs/fermer-rls.sql).

create table if not exists public.courrier (
    id           bigint generated always as identity primary key,
    cree_le      timestamptz not null default now(),
    compte_id    uuid references public.comptes (id) on delete cascade,  -- null = tout le monde
    min_parties  integer not null default 0,    -- message à tous : réservé à qui avait joué autant À L'ENVOI (liste figée dans lot.pour)
    sorte        text not null default 'nouvelle',   -- nouvelle | cadeau | rang | reponse
    titre        text not null,
    texte        text not null default '',
    lot          jsonb                          -- null, {"rubis":1500} {"rayon":"bateaux","id":"dutchman"}, ou un paquet {"objets":[…]}
);

create table if not exists public.courrier_etat (
    courrier_id  bigint not null references public.courrier (id) on delete cascade,
    compte_id    uuid not null references public.comptes (id) on delete cascade,
    lu_le        timestamptz not null default now(),
    pris_le      timestamptz,
    primary key (courrier_id, compte_id)
);

create index if not exists courrier_cree_le_idx on public.courrier (cree_le desc);
create index if not exists courrier_compte_idx on public.courrier (compte_id);
create index if not exists courrier_etat_compte_idx on public.courrier_etat (compte_id);

alter table public.courrier enable row level security;
alter table public.courrier_etat enable row level security;
