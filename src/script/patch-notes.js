// ════════════════════════════════════════════════════════════════
// 📣 LES PATCH NOTES — ce que le mégaphone de l'accueil ouvre
// ════════════════════════════════════════════════════════════════
// Chargé avant app.js. La plus récente EN PREMIER : c'est elle qui s'ouvre
// dépliée, et son numéro fait paraître le point rouge du mégaphone tant que le
// joueur ne l'a pas lue (`sm-notes`).
//
// COURT : une ligne = ['Mode ou page', 'la nouveauté en quelques mots'], et une
// seule liste par version, sans description de mode ni détail (Adem, 27 déc. 2026).
// 🎮 `mode: true` : la version apporte un mode, sa ligne repliée porte l'étiquette « Nouveau mode ».
// 📏 Numéros : 1.x pour une grosse mise à jour, 1.x.y pour une petite.
// ⚠️ N'écrire que ce qui est VRAIMENT en ligne : une note publiée avant sa
// nouveauté fait chercher un bouton qui n'existe pas.
// ℹ️ `affiche: true` met l'icône qui rouvre l'affiche : à laisser sur la SEULE version dont
// home.html porte encore l'affiche.
// ⚠️ Renumérotées le 27 déc. 2026 (la 1.5 des affiches est devenue 1.4.1, tout a
// reculé d'un cran) : les commentaires du code gardent les anciens numéros.
const PATCH_NOTES = [
    { v: '1.7.3', le: '2026-12-30', titre: 'Nouvel An', neuf: [
        ['Accueil', 'Feux d’artifice du Nouvel An'],
        ['BombAnime', 'One Piece : 100 persos de plus'],
        ['BombAnime', 'Plein d’autres noms acceptés dans tous les filtres'],
        ['BombAnime', 'Manganime : une faute d’une lettre est corrigée sur tous les titres'],
    ] },
    { v: '1.7.2', le: '2026-12-27', titre: 'Spécial Noël', neuf: [
        ['Cadeau', '7 objets de Noël exclusifs pour les joueurs actuels'],
        ['Boutique', '1 fond, 1 bombe et 3 bulles de Noël'],
        ['Fonds', 'Violet Evergarden, offert à tous'],
        ['Rush', '100 openings et endings de plus'],
        ['BombAnime', 'JoJo, Demon Slayer, Black Clover et My Hero Academia complétés'],
        ['BombAnime', 'Recherche dans la liste des séries'],
        ['BombAnime', '75 protagonistes de plus'],
        ['Dive', 'Questions bien plus variées, et 2 nouvelles'],
    ] },
    { v: '1.7.1', le: '2026-12-27', titre: 'Shiritori et chat', neuf: [
        ['BombAnime', 'Mode Shiritori'],
        ['BombAnime', 'Filtres de séries plus complets'],
        ['Chat', 'Dans le salon et en partie'],
    ] },
    { v: '1.7', affiche: true, le: '2026-12-22', titre: 'Merci, Fondateurs', neuf: [
        ['Salons publics', 'Trouve une partie ouverte'],
        ['Cadeau', '7 objets offerts aux joueurs inscrits'],
        ['Boutique', '+30 titres et +3 fonds d’accueil'],
    ] },
    { v: '1.6', le: '2026-12-18', titre: 'La boutique ouvre', neuf: [
        ['Boutique', 'Plus de 200 articles'],
        ['Accueil', '+5 fonds dans la boutique'],
        ['Dive', '+10 questions'],
    ] },
    { v: '1.5', le: '2026-12-13', titre: 'Le Rush en pixels', neuf: [
        ['Rush', 'Mode Pixel'],
    ] },
    { v: '1.4.1', le: '2026-12-12', titre: 'Openings et endings', neuf: [
        ['Rush', 'Mode Sons'],
        ['Clash', 'Thème Tomes'],
        ['Site', 'Page FAQ'],
    ] },
    { v: '1.4', le: '2026-12-10', titre: 'Clash', mode: true, neuf: [
        ['Nouveau mode', 'Clash'],
    ] },
    { v: '1.3', le: '2026-12-06', titre: 'Dive', mode: true, neuf: [
        ['Nouveau mode', 'Dive'],
        ['Rush', 'Filtres Romance et Sport'],
    ] },
];
