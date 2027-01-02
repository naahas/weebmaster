-- 🖼️ LE FOND D'ACCUEIL CHOISI PAR CHAQUE COMPTE (2 janv. 2027)
-- Il ne vivait que dans le navigateur ; l'onglet Comptes du panneau le montre.
-- Deux colonnes : l'ordinateur et le téléphone ont chacun leur fond.
-- `auto` = Aléatoire. Vide = pas revenu depuis. Le serveur tient sans elles.
alter table public.comptes add column if not exists fond_pc text;
alter table public.comptes add column if not exists fond_mob text;
