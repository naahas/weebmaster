-- 🎨 Les cosmetiques de la boutique : cadres, fonds, bombes, bateaux.
-- Une seule colonne jsonb :
--   { "possede": { "cadres": [], "fonds": [], "bombes": [], "bateaux": [] },
--     "equipe":  { "cadre": null, "fond": null, "bombe": "classique", "bateau": "sunny" } }
-- Les objets gratuits ne sont pas stockes. Le serveur tient sans la colonne
-- (les cosmetiques s eteignent, les titres restent en vente).
alter table comptes add column if not exists cosmetiques jsonb not null default '{}'::jsonb;
