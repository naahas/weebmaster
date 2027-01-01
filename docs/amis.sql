-- 友 LES AMIS ET LE PARRAINAGE (1er janv. 2027) — server-amis.js
-- À passer une fois dans Supabase (SQL Editor). Rejouable sans risque.
--
-- `amis`              une ligne par paire, toujours a < b. accepte_le vide = une demande de `de`.
-- `codes_amis`        le code du lien de parrainage de chaque compte (shonenmaster.com/ami/XXXXX).
-- `parrainages`       qui a amené qui. valide_le : la première partie finie à 3 joueurs ou plus.
-- `parrainage_prises` les paliers déjà récupérés. Le palier 10 est le badge VIP.
-- ⚠️ RLS activé SANS politique : seul service_role lit et écrit (voir docs/fermer-rls.sql).

create table if not exists public.amis (
    a           uuid not null references public.comptes (id) on delete cascade,
    b           uuid not null references public.comptes (id) on delete cascade,
    de          uuid not null,
    cree_le     timestamptz not null default now(),
    accepte_le  timestamptz,
    primary key (a, b),
    check (a < b)
);
create index if not exists amis_b_idx on public.amis (b);

create table if not exists public.codes_amis (
    compte_id   uuid primary key references public.comptes (id) on delete cascade,
    code        text not null unique
);

create table if not exists public.parrainages (
    filleul     uuid primary key references public.comptes (id) on delete cascade,
    parrain     uuid not null references public.comptes (id) on delete cascade,
    cree_le     timestamptz not null default now(),
    valide_le   timestamptz,
    check (filleul <> parrain)
);
create index if not exists parrainages_parrain_idx on public.parrainages (parrain);

create table if not exists public.parrainage_prises (
    compte_id   uuid not null references public.comptes (id) on delete cascade,
    palier      integer not null,
    pris_le     timestamptz not null default now(),
    primary key (compte_id, palier)
);

alter table public.amis enable row level security;
alter table public.codes_amis enable row level security;
alter table public.parrainages enable row level security;
alter table public.parrainage_prises enable row level security;
