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
    // 🎁 Boutique refermee le 13 dec. 2026 : les quatre fonds payants redeviennent
    // GRATUITS (on ne vend pas ce qu on ne peut pas acheter).
    const FONDS = [
        { id: 'a-lavis',   nom: 'Fang Yuan', serie: 'Reverend Insanity',      mini: 'minifond13.webp', rarete: 'legendaire', gratuit: true },
        { id: 'a-saber',   nom: 'Saber',     serie: 'Fate',                   mini: 'minifond14.webp', rarete: 'epique', gratuit: true },
        { id: 'a-sinbad',  nom: 'Sinbad',    serie: 'Magi',                   mini: 'minifond12.webp', rarete: 'epique', gratuit: true },
        { id: 'a-atelier', nom: 'Coco',      serie: 'L’Atelier des Sorciers', mini: 'minifond15.webp', rarete: 'rare', gratuit: true },
        { id: 'a-fma',     nom: 'Edward',    serie: 'Fullmetal Alchemist',    mini: 'minifond17.webp', rarete: 'rare', gratuit: true },
        { id: 'a-naruto',  nom: 'Naruto',    serie: 'Naruto',                 mini: 'minifond19.webp', rarete: 'rare', gratuit: true },
        { id: 'a-itachi',  nom: 'Itachi',    serie: 'Naruto',                 mini: 'minifond7.webp',  rarete: 'commun', gratuit: true },
        { id: 'a-giyu',    nom: 'Giyû',      serie: 'Demon Slayer',           mini: 'minifond8.webp',  rarete: 'commun', gratuit: true },
        { id: 'a-toga',    nom: 'Toga',      serie: 'My Hero Academia',       mini: 'minifond6.webp',  rarete: 'commun', gratuit: true },
        { id: 'a-rem',     nom: 'Rem',       serie: 'Re:Zero',                mini: 'minifond9.webp',  rarete: 'commun', gratuit: true },
    ].map((o) => ({ ...o, desc: o.serie, prix: o.gratuit ? 0 : prixDe(o.rarete) }));

    // ── Bombes de BombAnime ── une peau ne change que le REMPLISSAGE du corps,
    // la couleur de la corde et de l etincelle, plus un motif dessine DANS le
    // cercle (en coordonnees du jeu : corps de rayon 38 centre en 0,0). La
    // silhouette reste celle qu on reconnait en partie.
    const BOMBES = [
        { id: 'classique', nom: 'Classique',  rarete: 'commun',     gratuit: true, desc: 'La bombe de toujours.' },
        { id: 'lune',      nom: 'Lune noire', rarete: 'mythique',   desc: 'Une galaxie dans le corps, et l’anneau d’or qui l’entoure.',
          c: { bombe: '#2a1660', corde: '#ffd700' } },
        { id: 'lave',      nom: 'Lave',       rarete: 'legendaire', desc: 'Les fissures rougeoient à chaque battement.',
          c: { bombe: '#2a120c', corde: '#d9a066', fl1: '#ffb02a' } },
        { id: 'neon',      nom: 'Néon',       rarete: 'epique',     desc: 'Un contour cyan, une mèche magenta.',
          c: { bombe: '#120f18', corde: '#ff2bd6', fl1: '#ff8ff0', fl2: '#27f3ff' } },
        { id: 'or',        nom: 'Lingot',     rarete: 'epique',     desc: 'De l’or massif, qui accroche la lumière.',
          c: { bombe: '#e0a92a', corde: '#f2d27a' } },
        { id: 'daruma',    nom: 'Daruma',     rarete: 'rare',       desc: 'Il te regarde pendant que tu cherches un nom.',
          c: { bombe: '#c8102e' } },
        { id: 'givre',     nom: 'Givre',      rarete: 'rare',       desc: 'Glacée, et pourtant elle explose quand même.',
          c: { bombe: '#9fdcf5', corde: '#e6f6ff', fl1: '#bff1ff', fl2: '#2a9fd6' } },
        { id: 'sakura',    nom: 'Sakura',     rarete: 'commun',     desc: 'Rose, avec sa fleur qui tourne.',
          c: { bombe: '#ff9cbf' } },
    ].map((o) => ({ ...o, prix: o.gratuit ? 0 : prixDe(o.rarete) }));

    // ── Bateaux de Dive ── ×2 comme les cadres : la flotte se voit de tous.
    const BATEAUX = [
        { id: 'sunny',    nom: 'Sunny Go',          rarete: 'commun',     img: '/sunny.webp',    gratuit: true, desc: 'Le bateau de toujours.' },
        { id: 'maxim',    nom: 'Ark Maxim',         rarete: 'mythique',   img: '/maxim.webp',    desc: 'L’arche céleste. Visible par tous les plongeurs.' },
        { id: 'merry',    nom: 'Vogue Merry',       rarete: 'legendaire', img: '/merry.webp',    desc: 'Le premier navire. Visible par tous les plongeurs.' },
        { id: 'dutchman', nom: 'Hollandais Volant', rarete: 'epique',     img: '/dutchman.webp', desc: 'Le vaisseau fantôme. Visible par tous les plongeurs.' },
    ].map((o) => ({ ...o, prix: o.gratuit ? 0 : prixDe(o.rarete, 2) }));

    const RAYONS_COSMETIQUES = { cadres: CADRES, fonds: FONDS, bombes: BOMBES, bateaux: BATEAUX };
    // Le nom de l emplacement equipe, par rayon (une seule piece portee a la fois).
    const EMPLACEMENT = { cadres: 'cadre', fonds: 'fond', bombes: 'bombe', bateaux: 'bateau' };
    // Ce que porte quelqu un qui n a rien choisi. `fond: null` = l accueil tire au hasard.
    const COSMETIQUES_DEFAUT = { cadre: null, fond: null, bombe: 'classique', bateau: 'sunny' };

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
            if (id === null && slot !== 'bombe' && slot !== 'bateau') equipe[slot] = null;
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
        return v.join(';');
    }

    const api = {
        CADRES, FONDS, BOMBES, BATEAUX, RAYONS_COSMETIQUES, EMPLACEMENT, COSMETIQUES_DEFAUT,
        objetCosmetique, normaliserCosmetiques, possedeCosmetique, styleBombe,
    };
    if (typeof module !== 'undefined' && module.exports) module.exports = api;
    else Object.assign(window, { Cosmetiques: api });
})();
