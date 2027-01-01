// ════════════════════════════════════════════════════════════════
// 🎨 LE CATALOGUE DES COSMETIQUES — cadres, fonds, bombes, bateaux
// ════════════════════════════════════════════════════════════════
//
// ⚠️ Lu des DEUX COTES, comme `titres.js` : le navigateur le charge en
// `<script>` (accueil, boutique), le serveur le `require` pour vendre et
// equiper. Ni `import` ni `export` — la balise n est pas un module. Il doit
// donc etre charge APRES `titres.js`, dont il lit les RARETES (les prix).
//
// ⚠️ LE PRIX NE VIENT JAMAIS DU NAVIGATEUR : le serveur relit ce fichier.
// Recopier les prix dans la page les ferait diverger au premier reglage.
//
// ⚠️ L `id` est ce qui est STOCKE en base (`comptes.cosmetiques`) : il ne
// change jamais. Pour les FONDS, c est la `teinte` du decor de l accueil
// (`DECORS` dans app.js), celle que la preference `sm-fond` retient deja.
//
// Les objets GRATUITS (`gratuit: true`) sont possedes par tout le monde, y
// compris les invites : on ne les stocke pas.

(function () {
    const RAR = (typeof RARETES_PAR_ID !== 'undefined') ? RARETES_PAR_ID
        : (typeof require !== 'undefined' ? require('./titres.js').RARETES_PAR_ID : {});
    const prixDe = (r, k = 1) => (RAR[r] ? RAR[r].prix * k : null);

    // ── Cadres d avatar ── ×2 : un cadre se voit en partie, de tous.
    const CADRES = [
        { id: 'divin',   nom: 'Divin',      rarete: 'mythique',   desc: 'L’holo qui tourne, les rayons, les étincelles. Se voit de l’autre bout du salon.' },
        { id: 'eclipse', nom: 'Éclipse',    rarete: 'legendaire', desc: 'Un anneau noir, et la couronne rouge qui brûle autour.' },
        { id: 'neon',    nom: 'Néon',       rarete: 'legendaire', desc: 'Deux anneaux, magenta et cyan, qui se croisent sans jamais s’arrêter.' },
        { id: 'flamme',  nom: 'Flamme',     rarete: 'epique',     desc: 'Les langues de feu montent derrière ton portrait.' },
        { id: 'foudre',  nom: 'Foudre',     rarete: 'epique',     desc: 'Des arcs qui crépitent et tournent à contresens.' },
        { id: 'sakura',  nom: 'Sakura',     rarete: 'rare',       desc: 'Six pétales en orbite.' },
        { id: 'abysse',  nom: 'Abysse',     rarete: 'rare',       desc: 'Des ondes qui s’éloignent, comme une goutte dans l’eau.' },
        { id: 'or',      nom: 'Sceau d’or', rarete: 'commun',     desc: 'Un reflet qui fait le tour de la bague.' },
        { id: 'encre',   nom: 'Encre',      rarete: 'commun',     desc: 'Un trait de pinceau qui tourne lentement.' },
    ].map((o) => ({ ...o, prix: prixDe(o.rarete, 2) }));

    // ── Fonds d accueil ── l id est la TEINTE du decor (voir DECORS, app.js).
    // 💎 Depuis le 18 dec. 2026, les fonds `gratuit: true` sont offerts, les autres s achetent
    // (prix par rarete). Un fond non possede ne sort plus au tirage de l accueil (fondsLibres, app.js).
    const FONDS = [
        { id: 'a-lavis',   nom: 'Fang Yuan', serie: 'Reverend Insanity',      mini: 'minifond13.webp', rarete: 'legendaire', prix: 40000 },
        { id: 'a-violet',  nom: 'Violet',    serie: 'Violet Evergarden',      mini: 'minifond27.webp', grand: 'neofond27g.webp', rarete: 'epique', gratuit: true },
        { id: 'a-frieren', nom: 'Frieren',   serie: 'Frieren',                mini: 'minifond28.webp', rarete: 'epique', gratuit: true },
        { id: 'a-yor',     nom: 'Yor',       serie: 'Spy x Family',           mini: 'minifond29.webp', rarete: 'epique', gratuit: true },
        { id: 'a-sabo',    nom: 'Sabo',      serie: 'One Piece',              mini: 'minifond30.webp', rarete: 'epique', prix: 25000 },
        { id: 'a-maomao',  nom: 'Maomao',    serie: 'Les Carnets de l’Apothicaire', mini: 'minifond31.webp', rarete: 'epique', prix: 25000 },
        { id: 'a-boruto',  nom: 'Boruto',    serie: 'Boruto',                 mini: 'minifond32.webp', rarete: 'epique', prix: 25000 },
        { id: 'a-saber',   nom: 'Saber',     serie: 'Fate',                   mini: 'minifond14.webp', rarete: 'epique', prix: 30000 },
        { id: 'a-sinbad',  nom: 'Sinbad',    serie: 'Magi',                   mini: 'minifond12.webp', rarete: 'epique', prix: 75000 },
        { id: 'a-atelier', nom: 'Coco',      serie: 'L’Atelier des Sorciers', mini: 'minifond15.webp', rarete: 'rare', prix: 15000 },
        { id: 'a-fma',     nom: 'Edward',    serie: 'Fullmetal Alchemist',    mini: 'minifond17.webp', rarete: 'rare', prix: 7500 },
        { id: 'a-snk',     nom: 'Mikasa',    serie: 'Attack on Titan',        mini: 'minifond20.webp', rarete: 'rare', prix: 15000 },
        { id: 'a-asuka',   nom: 'Asuka',     serie: 'Evangelion',             mini: 'minifond21.webp', rarete: 'rare', gratuit: true },
        { id: 'a-reze',    nom: 'Reze',      serie: 'Chainsaw Man',           mini: 'minifond22.webp', rarete: 'rare', prix: 15000 },
        { id: 'a-noel',    nom: 'Goku de Noël', serie: 'Dragon Ball',         mini: 'minifond23.webp', rarete: 'legendaire', prix: 40000 },
        { id: 'a-pikachu', nom: 'Pikachu de Noël', serie: 'Pokémon',          mini: 'minifond26.webp', rarete: 'legendaire', exclusif: true },
        { id: 'a-naruto',  nom: 'Naruto',    serie: 'Naruto',                 mini: 'minifond19.webp', rarete: 'rare', prix: 42000 },
        { id: 'a-itachi',  nom: 'Itachi',    serie: 'Naruto',                 mini: 'minifond7.webp',  rarete: 'commun', prix: 25000 },
        { id: 'a-giyu',    nom: 'Giyû',      serie: 'Demon Slayer',           mini: 'minifond8.webp',  rarete: 'commun', prix: 30000 },
        { id: 'a-toga',    nom: 'Toga',      serie: 'My Hero Academia',       mini: 'minifond6.webp',  rarete: 'commun', prix: 18000 },
        { id: 'a-rem',     nom: 'Rem',       serie: 'Re:Zero',                mini: 'minifond9.webp',  rarete: 'commun', prix: 50000 },
        // 📱 Les fonds du FIL MOBILE (portrait, `mobile: true`) : meme rayon, meme achat, mais la boutique ne
        // les montre que sur telephone et l accueil ne les tire que la (FONDS_MOBILE, app.js). Erza est offerte,
        // Rem s achete (Adem, 18 dec. 2026). `grand` = l image pleine, pour l apercu.
        { id: 'm-erza',    nom: 'Erza',      serie: 'Fairy Tail',             mini: 'minifondmob.webp',  grand: 'mobilefond3.webp', mobile: true, rarete: 'rare', gratuit: true },
        { id: 'm-rem',     nom: 'Rem',       serie: 'Re:Zero',                mini: 'minifondmob5.webp', grand: 'mobilefond5.webp', mobile: true, rarete: 'commun', prix: 10000 },
    // ⚠️ Prix POSES A LA MAIN (Adem, 18 dec. 2026) : ils priment sur celui de la rarete.
    ].map((o) => ({ ...o, desc: o.serie, prix: o.exclusif ? null : o.gratuit ? 0 : (o.prix != null ? o.prix : prixDe(o.rarete)) }));

    // ── Bombes de BombAnime ── une peau ne change que le REMPLISSAGE du corps,
    // la couleur de la corde et de l etincelle, plus un motif dessine DANS le
    // cercle (en coordonnees du jeu : corps de rayon 38 centre en 0,0). La
    // silhouette reste celle qu on reconnait en partie.
    const BOMBES = [
        { id: 'classique', nom: 'Classique',  rarete: 'commun',     gratuit: true, desc: 'La bombe de toujours.' },
        { id: 'carbone', nom: 'Carbone', rarete: 'commun', desc: 'Fibre tissée sous vernis.',
          c: { bombe: '#131416', corde: '#8b8f96', ch: ['#ffe39a', '#f28c28', '#0c0d0f'], cr: ['#ff9a6a', '#e0301e', '#2a0402'] } },
        { id: 'jade', nom: 'Jade', rarete: 'epique', desc: 'La lumière la traverse.',
          c: { bombe: '#16704a', corde: '#c9a24a', fl1: '#9cf0c4', fl2: '#16704a', ch: ['#e8fff2', '#3ff0a0', '#063a22'], cr: ['#a8ffd8', '#0fd47e', '#04402a'] } },
        { id: 'damas', nom: 'Damas', rarete: 'epique', desc: 'Acier plié cent fois.',
          c: { bombe: '#515862', corde: '#c3c9d0', fl1: '#9fc3ff', fl2: '#2c3137', ch: ['#fff4c8', '#d8a44a', '#2c3137'], cr: ['#9aa2ae', '#2e333a', '#0b0c0e'] } },
        { id: 'perle', nom: 'Perle noire', rarete: 'legendaire', prix: 30000, desc: 'Noire au centre, irisée au bord.',
          c: { bombe: '#262a40', corde: '#c9b8e8', fl1: '#e8c76a', fl2: '#5fd3b8', ch: ['#f4e6ff', '#b57bff', '#15172c'], cr: ['#a8fff0', '#10c8a8', '#0a2a4a'] } },
        { id: 'obsidienne', nom: 'Obsidienne', rarete: 'mythique', prix: 60000, desc: 'Taillée dans le verre du volcan.',
          c: { bombe: '#17121f', corde: '#9d7fe8', fl1: '#c3a7ff', fl2: '#6845b0', ch: ['#f0e6ff', '#9d7fe8', '#0d0916'], cr: ['#d8b8ff', '#8a3cff', '#1a0b45'] } },
        { id: 'rubis', nom: 'Rubis', rarete: 'mythique', prix: 50000, desc: 'Taillée comme une gemme, et le feu dedans.',
          c: { bombe: '#6a0918', corde: '#ffc2cc', fl1: '#ff9aac', fl2: '#ff2a4a', ch: ['#ffd0d8', '#ff4a66', '#4c0511'], cr: ['#ff9aac', '#ff0a3a', '#5c0614'] } },
        { id: 'or',        nom: 'Lingot',     rarete: 'epique',     desc: 'De l’or massif, qui accroche la lumière.',
          c: { bombe: '#e0a92a', corde: '#f2d27a', ch: ['#fffbe8', '#ffc93a', '#8a5a0a'], cr: ['#fff6b0', '#ff9a1f', '#b3260b'] } },
        { id: 'daruma',    nom: 'Daruma',     rarete: 'rare',       desc: 'Il te regarde pendant que tu cherches un nom.',
          c: { bombe: '#c8102e', ch: ['#fff0c4', '#ffb02a', '#7a0618'], cr: ['#fff8e0', '#ffd23c', '#e0301e'] } },
        { id: 'givre',     nom: 'Givre',      rarete: 'rare',       desc: 'Glacée, et pourtant elle explose quand même.',
          c: { bombe: '#9fdcf5', corde: '#e6f6ff', fl1: '#bff1ff', fl2: '#2a9fd6', ch: ['#ffffff', '#3fb6ff', '#0b4f8a'], cr: ['#e9fbff', '#18d4ff', '#0a3fa0'] } },
        { id: 'sakura',    nom: 'Sakura',     rarete: 'commun',     desc: 'Rose, avec sa fleur qui tourne.',
          c: { bombe: '#ff9cbf', ch: ['#ffe1ee', '#ff4f9a', '#8a1446'], cr: ['#ffd0e0', '#ff1a5e', '#5c0626'] } },
        // 🎄 Noel (27 dec. 2026). `exclusif` : offert, JAMAIS vendu (prix null) — ni achetable, ni montre en
        // boutique, ni repris par « Tout rendre ». Donne par le courrier (/admin).
        { id: 'neige', nom: 'Boule à neige', rarete: 'legendaire', exclusif: true, desc: 'La tempête se lève quand elle chauffe.',
          c: { bombe: '#23477f', corde: '#cfe3f6', fl1: '#ffe08a', fl2: '#4a9be8', ch: ['#fff4d8', '#ff9f4a', '#4a2060'], cr: ['#ffd0c0', '#ff3d3d', '#4a0a30'] } },
        { id: 'sapin', nom: 'Sapin', rarete: 'epique', exclusif: true, desc: 'Les ampoules s’affolent à la fin.',
          c: { bombe: '#0f4c2a', corde: '#e6b13c', fl1: '#ffd84a', fl2: '#ff3b46', ch: ['#f0ffc8', '#b8c83a', '#1c4a1c'], cr: ['#ffd8b0', '#f0401e', '#4a0a0a'] } },
        { id: 'sucre', nom: 'Sucre d’orge', rarete: 'epique', prix: 15000, desc: 'La spirale s’emballe à la fin.',
          c: { bombe: '#c8102e', corde: '#fff2ea', fl1: '#ffd84a', fl2: '#c8102e', ch: ['#fff6dc', '#ffc27a', '#b0601e'], cr: ['#fffbe0', '#ffd23c', '#e06a1e'] } },
        // 友 Le parrainage (1er janv. 2027) : « Quatre étoiles » à 3 amis (server-amis.js). Les autres
        // sont prêtes et n attendent qu un prix ou une occasion : retirer `exclusif` les met en vente.
        { id: 'fil', nom: 'Fil du destin', rarete: 'legendaire', exclusif: true, desc: 'Le fil rouge ne casse jamais.',
          c: { bombe: '#8c0a16', corde: '#e8323a', fl1: '#ffb0a0', fl2: '#e01e2a', ch: ['#ffd0c0', '#ff5a3c', '#4a0408'], cr: ['#ffe0a0', '#ff1e1e', '#3a0004'] } },
        { id: 'etoiles', nom: 'Quatre étoiles', rarete: 'mythique', exclusif: true, desc: 'La boule à quatre étoiles.',
          c: { bombe: '#f58a12', corde: '#ffd27a', fl1: '#fff0a0', fl2: '#ff5a1a', ch: ['#fff6c8', '#ff9a1a', '#8a2c04'], cr: ['#ffe48a', '#ff4a10', '#6a0a02'] } },
        { id: 'tourbillon', nom: 'Tourbillon', rarete: 'epique', exclusif: true, desc: 'Le tourbillon s’emballe quand elle chauffe.',
          c: { bombe: '#1a56b8', corde: '#bfe6ff', fl1: '#e8f9ff', fl2: '#3f9cf0', ch: ['#ffffff', '#2f8cff', '#0a2a7a'], cr: ['#e8fdff', '#18c8ff', '#06206a'] } },
        { id: 'oeil', nom: 'Œil rouge', rarete: 'legendaire', exclusif: true, desc: 'Les trois virgules tournent.',
          c: { bombe: '#a00812', corde: '#d8b0a8', fl1: '#ff9a8a', fl2: '#c40d18', ch: ['#ff8a70', '#e81420', '#3a0006'], cr: ['#ffb090', '#ff0a14', '#4a0008'] } },
        { id: 'magma', nom: 'Magma', rarete: 'legendaire', exclusif: true, desc: 'La lave respire sous la roche.',
          c: { bombe: '#e23a08', corde: '#8a7068', fl1: '#ffe27a', fl2: '#ff5a10', ch: ['#fff0a0', '#ffa01e', '#a02004'], cr: ['#fffbe0', '#ffd23a', '#e04a08'] } },
        { id: 'kintsugi', nom: 'Kintsugi', rarete: 'epique', exclusif: true, desc: 'Porcelaine recollée à l’or.',
          c: { bombe: '#efe6d2', corde: '#d9a12c', fl1: '#fff0bd', fl2: '#d9a12c', ch: ['#fff8e0', '#ffc98a', '#b06a2a'], cr: ['#fff0d0', '#ff7a5a', '#8a1e14'] } },
        { id: 'trou', nom: 'Trou noir', rarete: 'mythique', exclusif: true, desc: 'Rien n’en ressort.',
          c: { bombe: '#0a0820', corde: '#ffb45a', fl1: '#fff3d0', fl2: '#ff8a2a', ch: ['#7a4ad8', '#4a1e8c', '#0a0418'], cr: ['#ff9a4a', '#b8240a', '#1a0204'] } },
        { id: 'orage', nom: 'Orage', rarete: 'epique', exclusif: true, desc: 'La foudre tombe de plus en plus souvent.',
          c: { bombe: '#2c3358', corde: '#aab4d8', fl1: '#f0ecff', fl2: '#8a6bff', ch: ['#b0a8ff', '#5a48c8', '#140f3a'], cr: ['#e8e0ff', '#8a4aff', '#22085a'] } },
    ].map((o) => ({ ...o, prix: o.exclusif ? null : o.gratuit ? 0 : (o.prix != null ? o.prix : prixDe(o.rarete)) }));

    // ── Bateaux de Dive ── ×2 comme les cadres : la flotte se voit de tous.
    const BATEAUX = [
        { id: 'maxim',    nom: 'Ark Maxim',         rarete: 'mythique',   prix: 50000,   img: '/bateau/maxim.webp',    desc: 'L’arche céleste. Visible par tous les plongeurs.' },
        // ⛵ Le Merry est le bateau de TOUS depuis le 18 dec. 2026 (Adem) ; le Sunny s achete.
        { id: 'merry',    nom: 'Vogue Merry',       rarete: 'commun',     img: '/bateau/merry.webp',    gratuit: true, desc: 'Le premier navire, celui de tout le monde.' },
        { id: 'sunny',    nom: 'Thousand Sunny',    rarete: 'rare',       prix: 7000, img: '/bateau/sunny.webp',    desc: 'Le navire de Franky. Visible par tous les plongeurs.' },
        { id: 'dutchman', nom: 'Hollandais Volant', rarete: 'epique',     prix: 15000,     img: '/bateau/dutchman.webp', desc: 'Le vaisseau fantôme. Visible par tous les plongeurs.' },
        { id: 'bigmom',   nom: 'Queen Mama',         rarete: 'epique',     prix: 20000,     img: '/bateau/bigmom.webp',   desc: 'Le navire de Big Mom. Visible par tous les plongeurs.' },
        { id: 'flamingo', nom: 'Numancia Flamingo', rarete: 'epique', prix: 30000,     img: '/bateau/flamingo.webp', desc: 'Le navire de Doflamingo. Visible par tous les plongeurs.' },
        // 任 Se gagne aux quêtes (dix dans la semaine, server-quetes.js), ne se vend jamais.
        { id: 'nelson',   nom: 'Nelson',            rarete: 'epique', exclusif: true,  img: '/bateau/nelson.webp',   desc: 'Le navire de la 8e branche. Visible par tous les plongeurs.' },
    ].map((o) => ({ ...o, prix: o.exclusif ? null : o.gratuit ? 0 : (o.prix != null ? o.prix : prixDe(o.rarete, 2)) }));

    // ── Les decors de Dive (18 dec. 2026, Adem) : ils etaient un REGLAGE DU SALON, ils deviennent des
    // articles. Chacun plonge dans le sien : ecrans differents, memes profondeurs et memes paliers.
    // `g` : le degrade des sept strates (relu sur DECORS de dive-monde.js), `s` : leurs couleurs.
    // L Ocean est a tout le monde. ⚠️ Les ids sont ceux de dive-monde.js : ne pas les traduire.
    const DECORS_DIVE = [
        { id: 'ocean',   nom: 'Océan',   rarete: 'commun',     gratuit: true, desc: 'Du soleil de la surface au Challenger Deep.',
          img: '/decors/dive-ocean.webp', g: ['#0e4a64', '#0a3454', '#071e3c', '#040e26', '#030818', '#02040d', '#010207'], s: ['#7fe3ff', '#3fd6c0', '#3fa9ff', '#6b7bff', '#a46bff', '#ff5fa2', '#f2b705'] },
        { id: 'gouffre', nom: 'Gouffre', rarete: 'rare',       prix: 12000, desc: 'Des galeries jusqu’au noyau de la Terre.',
          img: '/decors/dive-gouffre.webp', g: ['#2e2418', '#201912', '#12161c', '#160e26', '#1e0c16', '#300c06', '#4a1604'], s: ['#e8c27a', '#c9a36b', '#45b8d6', '#b07bff', '#ff7a3d', '#ff4d2e', '#ffd34d'] },
        { id: 'abime',   nom: 'Abîme',   rarete: 'epique',     prix: 18000, desc: 'La lumière s’éteint, puis plus personne ne te suit.',
          img: '/decors/dive-abime.webp', g: ['#261b09', '#22130a', '#240c10', '#1c0a20', '#0e0b26', '#060714', '#030a12'], s: ['#f2b705', '#f0a23a', '#ff6a4a', '#e0508f', '#a46bff', '#6f7bff', '#45d0ff'] },
        { id: 'cosmos',  nom: 'Cosmos',  rarete: 'legendaire', prix: 25000, desc: 'De l’atmosphère jusqu’au trou noir.',
          img: '/decors/dive-cosmos.webp', g: ['#1c285c', '#0e1436', '#090a20', '#0c081e', '#10061e', '#05040e', '#020206'], s: ['#8fc7ff', '#45d0ff', '#c9d2e0', '#e0a46b', '#ff6fb5', '#a46bff', '#f2b705'] },
    ].map((o) => ({ ...o, prix: o.gratuit ? 0 : o.prix }));

    // ── Les bulles de BombAnime (18 dec. 2026, Adem) : la reponse en cours, sous le portrait.
    // ⚠️ VISIBLES PAR TOUS, contrairement a la bombe : chacun porte la sienne et le salon la
    // voit se remplir lettre par lettre. Retenues au banc /prototypes/bomb-bulles.
    // `fx` : la particule lachee a chaque lettre (et `nb` combien), `tic` : la bulle reagit
    // elle-meme, `anim: 'decode'` : la lettre se decode (Terminal). Styles dans cosmetiques.css.
    const BULLES = [
        { id: 'papier',   nom: 'Papier',           rarete: 'commun',     gratuit: true, desc: 'La bulle de toujours.' },
        { id: 'ecrire',   nom: 'Machine à écrire', rarete: 'commun',     prix: 4000,  tic: true, desc: 'Chaque lettre frappe la feuille.' },
        { id: 'origami',  nom: 'Origami',          rarete: 'commun',     prix: 4000,  desc: 'Chaque lettre se déplie.' },
        { id: 'craie',    nom: 'Craie',            rarete: 'commun',     prix: 5000,  fx: 'poudre', nb: 2, desc: 'Au tableau, et la poussière vole.' },
        { id: 'sable',    nom: 'Sable',            rarete: 'rare',       prix: 8000,  fx: 'grain', nb: 4, desc: 'Les lettres se forment de grains.' },
        { id: 'encre',    nom: 'Encre',            rarete: 'rare',       prix: 9000,  fx: 'goutte', nb: 3, desc: 'Chaque lettre tombe et éclabousse.' },
        { id: 'aqua',     nom: 'Aqua',             rarete: 'rare',       prix: 10000, fx: 'bulle', nb: 2, desc: 'Une bulle d’air monte à chaque lettre.' },
        { id: 'amour',    nom: 'Amour',            rarete: 'rare',       prix: 10000, fx: 'coeur', nb: 1, desc: 'Un cœur saute à chaque lettre.' },
        { id: 'sakura',   nom: 'Sakura',           rarete: 'rare',       prix: 12000, fx: 'petale', nb: 1, desc: 'Un pétale tombe à chaque lettre.' },
        { id: 'givre',    nom: 'Givre',            rarete: 'epique',     prix: 15000, fx: 'cristal', nb: 1, desc: 'Les lettres cristallisent.' },
        { id: 'brasier',  nom: 'Brasier',          rarete: 'epique',     prix: 15000, fx: 'braise', nb: 2, desc: 'Chaque lettre lâche une braise.' },
        { id: 'slime',    nom: 'Slime',            rarete: 'epique',     prix: 16000, fx: 'bave', nb: 1, desc: 'Une goutte coule à chaque lettre.' },
        { id: 'pixel',    nom: 'Pixel',            rarete: 'epique',     prix: 18000, fx: 'pix', nb: 3, desc: '8 bits, et les pixels giclent.' },
        { id: 'terminal', nom: 'Terminal',         rarete: 'epique',     prix: 20000, anim: 'decode', desc: 'Chaque lettre se décode.' },
        { id: 'glitch',   nom: 'Glitch',           rarete: 'legendaire', prix: 25000, tic: true, desc: 'L’écran se casse à chaque lettre.' },
        { id: 'galaxie',  nom: 'Galaxie',          rarete: 'legendaire', prix: 30000, fx: 'etoile', nb: 2, desc: 'Une étoile scintille à chaque lettre.' },
        // 18 dec. 2026, second tour du banc : Fantome, Diamant, Vortex, Chewing-gum.
        { id: 'gum',      nom: 'Chewing-gum',      rarete: 'rare',       prix: 10000, tic: true, desc: 'La bulle se gonfle à chaque lettre.' },
        { id: 'fantome',  nom: 'Fantôme',          rarete: 'epique',     prix: 15000, fx: 'follet', nb: 1, desc: 'Un feu follet s’échappe à chaque lettre.' },
        { id: 'diamant',  nom: 'Diamant',          rarete: 'epique',     prix: 20000, fx: 'prisme', nb: 3, desc: 'Un éclat de prisme à chaque lettre.' },
        { id: 'vortex',   nom: 'Vortex',           rarete: 'legendaire', prix: 35000, fx: 'aspire', nb: 5, desc: 'Chaque lettre aspire la lumière.' },
        { id: 'ombre',    nom: 'Ombre',            rarete: 'mythique',   prix: 40000, fx: 'fumee', nb: 1, desc: 'Les lettres sortent de la brume.' },
        // 🎄 Noel (27 dec. 2026) : deux offertes (`exclusif`, voir les bombes), trois en vente.
        { id: 'cadeau',    nom: 'Papier cadeau', rarete: 'legendaire', exclusif: true, fx: 'bolduc', nb: 3, tic: true, desc: 'Le paquet gigote, le ruban vole.' },
        { id: 'guirlande', nom: 'Guirlande',     rarete: 'epique',     exclusif: true, tic: true, desc: 'Chaque lettre s’allume comme une ampoule.' },
        { id: 'congere',   nom: 'Sous la neige', rarete: 'epique',     prix: 15000, fx: 'flocon', nb: 2, desc: 'Des flocons tombent à chaque lettre.' },
        { id: 'orge',      nom: 'Sucre d’orge',  rarete: 'rare',       prix: 10000, fx: 'berlingot', nb: 2, desc: 'Des bonbons sautent à chaque lettre.' },
        { id: 'epices',    nom: 'Pain d’épices', rarete: 'rare',       prix: 10000, fx: 'miette', nb: 4, desc: 'Écrit au glaçage, et ça fait des miettes.' },
        // 任 Les bulles des quetes : une par semaine au palier de dix (BULLES, server-quetes.js), jamais vendues.
        { id: 'lanterne', nom: 'Lanterne', rarete: 'epique', exclusif: true, fx: 'luciole', nb: 2, tic: true, desc: 'Le papier s’éclaire, des lucioles montent.' },
        { id: 'tresor', nom: 'Trésor', rarete: 'epique', exclusif: true, fx: 'piece', nb: 2, tic: true, desc: 'Une plaque d’or. Des pièces sautent.' },
        { id: 'foudre', nom: 'Foudre', rarete: 'epique', exclusif: true, fx: 'zeb', nb: 2, tic: true, desc: 'Un éclair la traverse à chaque lettre.' },
        { id: 'papillon', nom: 'Papillon', rarete: 'epique', exclusif: true, fx: 'papi', nb: 1, desc: 'Un papillon s’envole à chaque lettre.' },
        { id: 'neon', nom: 'Néon', rarete: 'epique', exclusif: true, desc: 'Chaque lettre grésille puis s’allume.' },
        { id: 'kintsugi', nom: 'Kintsugi', rarete: 'epique', exclusif: true, fx: 'feuille', nb: 2, tic: true, desc: 'Laque noire réparée à l’or.' },
        { id: 'planche', nom: 'Planche', rarete: 'epique', exclusif: true, fx: 'trait', nb: 4, tic: true, desc: 'Le cri de manga, lettre par lettre.' },
        { id: 'nuage', nom: 'Nuage', rarete: 'epique', exclusif: true, fx: 'pluie', nb: 3, tic: true, desc: 'Tout doux. Il pleut des couleurs.' },
        { id: 'lune', nom: 'Lune rouge', rarete: 'epique', exclusif: true, fx: 'chauve', nb: 1, tic: true, desc: 'Une chauve-souris file à chaque lettre.' },
        { id: 'prime', nom: 'Prime', rarete: 'epique', exclusif: true, fx: 'berry', nb: 1, tic: true, desc: 'L’avis de recherche. Des billets s’envolent.' },
        { id: 'vitrail', nom: 'Vitrail', rarete: 'epique', exclusif: true, fx: 'eclatv', nb: 2, tic: true, desc: 'Des éclats de verre de toutes les couleurs.' },
        { id: 'holo', nom: 'Holo', rarete: 'epique', exclusif: true, fx: 'lustre', nb: 2, desc: 'La carte rare, ses reflets défilent.' },
    ].map((o) => ({ ...o, prix: o.exclusif ? null : o.gratuit ? 0 : o.prix }));

    const RAYONS_COSMETIQUES = { cadres: CADRES, fonds: FONDS, bombes: BOMBES, bateaux: BATEAUX, decors: DECORS_DIVE, bulles: BULLES };
    // Le nom de l emplacement equipe, par rayon (une seule piece portee a la fois).
    const EMPLACEMENT = { cadres: 'cadre', fonds: 'fond', bombes: 'bombe', bateaux: 'bateau', decors: 'decor', bulles: 'bulle' };
    // Ce que porte quelqu un qui n a rien choisi. `fond: null` = l accueil tire au hasard.
    const COSMETIQUES_DEFAUT = { cadre: null, fond: null, bombe: 'classique', bateau: 'merry', decor: 'ocean', bulle: 'papier' };

    const PAR_ID = {};
    for (const [r, l] of Object.entries(RAYONS_COSMETIQUES)) { PAR_ID[r] = {}; for (const o of l) PAR_ID[r][o.id] = o; }
    const objetCosmetique = (rayon, id) => (PAR_ID[rayon] && PAR_ID[rayon][id]) || null;

    // Normalise ce qui vient de la base : `{ possede: { cadres: [] … }, equipe: { cadre … } }`.
    // ⚠️ Une ligne ancienne vaut `{}` ou `null` : rien ne doit lever.
    function normaliserCosmetiques(c) {
        const possede = {}, equipe = { ...COSMETIQUES_DEFAUT };
        for (const r of Object.keys(RAYONS_COSMETIQUES)) {
            const l = c && c.possede && Array.isArray(c.possede[r]) ? c.possede[r] : [];
            possede[r] = l.filter((id) => objetCosmetique(r, id));
        }
        const e = (c && c.equipe) || {};
        for (const [r, slot] of Object.entries(EMPLACEMENT)) {
            const id = e[slot];
            if (id === null && slot !== 'bombe' && slot !== 'bateau' && slot !== 'decor' && slot !== 'bulle') equipe[slot] = null;
            else if (id && objetCosmetique(r, id) && (objetCosmetique(r, id).gratuit || possede[r].includes(id))) equipe[slot] = id;
        }
        return { possede, equipe };
    }
    const possedeCosmetique = (c, rayon, id) => {
        const o = objetCosmetique(rayon, id);
        return !!o && (!!o.gratuit || !!(c && c.possede && c.possede[rayon] && c.possede[rayon].includes(id)));
    };

    // Les variables CSS d une peau, a poser en style sur le conteneur de la bombe.
    function styleBombe(id) {
        const o = objetCosmetique('bombes', id);
        if (!o || !o.c) return '';
        const c = o.c, v = [];
        if (c.bombe) v.push('--bombe:' + c.bombe);
        if (c.corde) v.push('--corde:' + c.corde);
        if (c.fl1) v.push('--or:' + c.fl1, '--fl1:' + c.fl1);
        if (c.fl2) v.push('--accent:' + c.fl2, '--fl2:' + c.fl2);
        // 🔥 La chauffe PROPRE a la peau (18 dec. 2026) : une bombe verte ne
        // vire pas a l orange. Lue par le jeu, la boutique et le banc.
        if (c.ch) v.push('--ch1:' + c.ch[0], '--ch:' + c.ch[1], '--ch3:' + c.ch[2]);
        if (c.cr) v.push('--cr1:' + c.cr[0], '--cr:' + c.cr[1], '--cr3:' + c.cr[2]);
        return v.join(';');
    }

    const api = {
        CADRES, FONDS, BOMBES, BATEAUX, DECORS_DIVE, BULLES, RAYONS_COSMETIQUES, EMPLACEMENT, COSMETIQUES_DEFAUT,
        objetCosmetique, normaliserCosmetiques, possedeCosmetique, styleBombe,
    };
    if (typeof module !== 'undefined' && module.exports) module.exports = api;
    else Object.assign(window, { Cosmetiques: api });
})();
