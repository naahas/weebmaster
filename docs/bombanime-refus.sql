-- 🔎 BombAnime : les noms refusés comme inconnus, relevés par le serveur
-- (13 déc. 2026). Une ligne par série et par nom tapé ; le panneau /admin
-- (onglet « Noms refusés ») ne montre que ceux tapés par deux joueurs ou plus.
create table if not exists bombanime_refus (
    serie       text not null,
    nom         text not null,
    fois        integer not null default 0,
    joueurs     text[] not null default '{}',
    nb_joueurs  integer not null default 0,
    statut      text not null default 'nouveau',   -- nouveau | retenu | ecarte
    premier     timestamptz not null default now(),
    dernier     timestamptz not null default now(),
    primary key (serie, nom)
);
create index if not exists bombanime_refus_nb on bombanime_refus (nb_joueurs desc);

-- ⚠️ Toute table du schéma public part ouverte à la clef anon : RLS sans
-- politique, seul le serveur (service_role) la lit et l'écrit.
alter table bombanime_refus enable row level security;
