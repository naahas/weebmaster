// 🖼️ BombAnime — les portraits des personnages, pris chez MyAnimeList.
//
//   npm run bomb:images -- Naruto            essai à blanc : le rapport, rien d écrit
//   npm run bomb:images -- Naruto --ecrire   écrit dans bombimages.json
//
// Pour chaque nom de `bombdata.json` (série donnée), on cherche le personnage
// MAL du même nom parmi ceux des titres listés dans SERIES, et l on retient
// l adresse de son portrait (cdn.myanimelist.net, 225×350). Rien n est
// téléchargé : le jeu lie l image directement (décision d Adem, 7 déc. 2026).
//
// ⚠️ Le rapprochement se fait sur le NOM, et c est fragile — d où l essai à
// blanc par défaut, et un rapport à relire avant d écrire :
//   · les voyelles longues sont écrasées des deux côtés (« Chouji » = « Choji »,
//     « Hyuuga » = « Hyuga ») : sans ça, Naruto tombait de 391 à 328 noms ;
//   · un nom qui désigne PLUSIEURS personnages MAL (Kurama ×5) prend le plus
//     aimé (`num_favorites`) — le rapport les liste, MANUEL corrige ;
//   · un nom sans correspondant n a pas d image ici, mais le serveur la
//     cherche AUSSI chez les autres noms du même personnage
//     (`getCharacterImage`, via `getAllNamesToBlock`) : « JIRAYA » profite
//     de « JIRAIYA ». Le rapport sépare donc ces deux cas.
//
// ⚠️ Les entrées déjà présentes et que MAL ne couvre pas sont GARDÉES : les
// 53 images imgur de Naruto ont été choisies à la main.
//
// La clé est `MAL_CLIENT_ID` dans `.env` (en-tête X-MAL-CLIENT-ID, sans OAuth).

const fs = require('fs');
const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '..', '.env') });

// Les titres MAL de chaque série de BombAnime. Des ids écrits à la main plutôt
// qu une traversée des suites : une franchise MAL entraîne films, spéciaux et
// crossovers, et chaque crossover amène ses homonymes.
const SERIES = {
    Naruto: [20, 1735, 34566, 16870, 13667], // Naruto, Shippuden, Boruto, The Last, Road to Ninja
};

// Nom de bombdata → nom MAL, quand les graphies divergent. Le côté droit est
// cherché comme le reste (prénom, nom, les deux, dans les deux ordres).
const MANUEL = {
    Naruto: {
        'KABUTO YAKUSHO': 'Kabuto Yakushi',
        'GAI MAITO': 'Might Guy',
        'GAI': 'Might Guy',
        'DAI MAITO': 'Might Duy',
        'KILLER B': 'Killer Bee',
        'BEE': 'Killer Bee',
        'JIRAYA': 'Jiraiya',
        'JIRAIA': 'Jiraiya',
        'KARIN UZUMAKI': 'Karin',
        'NAGATO UZUMAKI': 'Nagato',
        'TSUNADE SENJU': 'Tsunade',
        'ZETSU BLANC': 'White Zetsu',
        'KURAMA': 'Kurama',
    },
};

const serie = process.argv[2];
const ecrire = process.argv.includes('--ecrire');
if (!serie || !SERIES[serie]) {
    console.error('Série inconnue. Disponibles :', Object.keys(SERIES).join(', '));
    process.exit(1);
}
const cle = process.env.MAL_CLIENT_ID;
if (!cle) { console.error('MAL_CLIENT_ID manque dans .env'); process.exit(1); }

const pause = ms => new Promise(r => setTimeout(r, ms));
async function get(u) {
    const r = await fetch('https://api.myanimelist.net' + u, { headers: { 'X-MAL-CLIENT-ID': cle } });
    if (!r.ok) { console.error('MAL', r.status, u); return null; }
    return r.json();
}

const norm = s => String(s || '').toUpperCase().normalize('NFD')
    .replace(/[^A-Z0-9 ]/g, '')
    .replace(/OU/g, 'O').replace(/UU/g, 'U').replace(/OO/g, 'O')
    .replace(/AA/g, 'A').replace(/II/g, 'I').replace(/EE/g, 'E')
    .replace(/\s+/g, ' ').trim();

(async () => {
    const persos = new Map();
    for (const id of SERIES[serie]) {
        for (let off = 0; off < 2000; off += 100) {
            const d = await get(`/v2/anime/${id}/characters?limit=100&offset=${off}`
                + '&fields=first_name,last_name,alternative_name,num_favorites,main_picture');
            await pause(300);
            if (!d || !d.data) break;
            for (const { node } of d.data) if (node.main_picture && node.main_picture.medium) persos.set(node.id, node);
            if (!d.paging || !d.paging.next) break;
        }
    }
    console.log(`MAL : ${persos.size} personnages avec portrait sur ${SERIES[serie].length} titres`);

    const idx = new Map();
    const pose = (k, p) => {
        k = norm(k);
        if (k.length < 2) return;
        if (!idx.has(k)) idx.set(k, new Map());
        idx.get(k).set(p.id, p);
    };
    for (const p of persos.values()) {
        const f = p.first_name || '', l = p.last_name || '';
        pose(f, p); pose(l, p); pose(`${f} ${l}`, p); pose(`${l} ${f}`, p);
        String(p.alternative_name || '').split(/[,;]/).forEach(a => pose(a, p));
    }

    const noms = (require('../bombdata.json').Character || {})[serie] || [];
    const manuel = MANUEL[serie] || {};
    const trouve = {}, ambigus = [], manque = [];
    for (const nom of noms) {
        const cands = idx.get(norm(manuel[nom] || nom));
        if (!cands) { manque.push(nom); continue; }
        const liste = [...cands.values()].sort((a, b) => (b.num_favorites || 0) - (a.num_favorites || 0));
        if (liste.length > 1) ambigus.push(`${nom} → ${liste[0].first_name} ${liste[0].last_name || ''} (sur ${liste.length})`.trim());
        trouve[nom] = liste[0].main_picture.medium;
    }

    const cheminImages = path.join(__dirname, '..', 'bombimages.json');
    const toutes = JSON.parse(fs.readFileSync(cheminImages, 'utf8'));
    const avant = toutes[serie] || {};
    const gardees = Object.keys(avant).filter(k => !trouve[k]);

    console.log(`\n${serie} : ${noms.length} noms dans bombdata`);
    console.log(`  ✅ portrait MAL      ${Object.keys(trouve).length}`);
    console.log(`  ⚖️  dont ambigus      ${ambigus.length} (le plus aimé est pris)`);
    console.log(`  ❌ sans portrait     ${manque.length}`);
    console.log(`  📌 images gardées    ${gardees.length} (déjà là, que MAL ne couvre pas)`);
    if (ambigus.length) console.log('\nAmbigus :\n  ' + ambigus.join('\n  '));
    if (manque.length) console.log('\nSans portrait (un autre nom du même personnage peut en avoir un) :\n  ' + manque.join(', '));

    if (!ecrire) { console.log('\nEssai à blanc — rien n est écrit. Ajouter --ecrire.'); return; }
    const sortie = {};
    for (const k of gardees) sortie[k] = avant[k];
    Object.assign(sortie, trouve);
    toutes[serie] = sortie;
    fs.writeFileSync(cheminImages, JSON.stringify(toutes, null, 2) + '\n');
    console.log(`\n✍️  bombimages.json : ${serie} porte ${Object.keys(sortie).length} images.`);
})();
