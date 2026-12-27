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
    // Relevés et vérifiés titre par titre le 8 déc. 2026 (l API rend le titre).
    OnePiece: [21, 4155, 31490, 38234, 50410],             // série, Strong World, Gold, Stampede, Red
    Dbz: [223, 813, 225, 30694, 36946, 894, 896, 897, 898, 899, 900, 901, 902, 903, 904, 905, 906, 14837, 25389, 48903, 56894, 986],                    // DB, Z, GT, Super, Super Broly
    // + les films et spéciaux (8 déc. 2026) : Cooler, Bojack, Janemba, Slug, Turles,
    // C-13, Tapion, Gamma… n existent QUE là. Films 1 et 3 à 13, Kami to Kami,
    // Fukkatsu no F, Super Hero, Daima, et le spécial Bardock.
    //   894 896 897 898 899 900 901 902 903 904 905 906 14837 25389 48903 56894 986
    Hxh: [11061, 136],                                     // 2011, 1999
    Snk: [16498, 25777, 35760, 38524, 40028, 48583, 51535, 25781],
    BlackClover: [34572],
    Bleach: [269, 41467],                                  // série, Sennen Kessen-hen
    DemonSlayer: [38000, 40456, 47778, 51019, 55701],
    Reborn: [1604],
    DeathNote: [1535],
    FairyTail: [6702, 22043, 35972],
    JujutsuKaisen: [40748, 48561, 51009, 57658],
    ChainsawMan: [44511],
    Gintama: [918, 9969, 15417, 28977, 34096],
    Fma: [5114, 121],                                      // Brotherhood, 2003
    Mha: [31964, 33486, 36456, 38408, 41587, 49918, 54789],
    Jojo: [14719, 20899, 31933, 37991, 48661],
    // ⚠️ Pokemon n est PAS ici : ses noms sont les noms FRANÇAIS des Pokémon,
    // que MAL ne connaît pas. Voir scripts/bomb-images-pokemon.js.
    // Manganime, Studio et Prota restent écartés exprès (pas des personnages
    // d une seule œuvre).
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
    // ⚠️ Dragon Ball est écrit en VF dans bombdata (Freezer, Boo, Tortue
    // Géniale, C-18…) et MAL en japonais romanisé (Freeza, Majin Buu,
    // Muten-Roushi, Jinzouningen 18-gou). Sans cette table, 224 noms sur 431
    // restaient sans image — dont Freezer, Boo et Ginyu, que MAL range sous
    // « Captain Ginyuu » : son prénom MAL est le titre ENTIER, donc
    // « GINYU » seul n était la clé de personne (8 déc. 2026, relevé par Adem).
    Dbz: {
        'SONGOKU': 'Gokuu Son', 'SONGOHAN': 'Gohan Son', 'SONGOTEN': 'Goten Son',
        'TORTUE GENIAL': 'Muten-Roushi', 'MUTEN ROSHI': 'Muten-Roushi', 'ROSHI': 'Muten-Roushi',
        'CHI CHI': 'Chi-Chi', 'BABA': 'Uranai Baba', 'BACTERIE': 'Bacterian',
        'C18': 'Android 18', 'C 18': 'Android 18', 'C-18': 'Android 18',
        'C17': 'Android 17', 'C-17': 'Android 17', 'C 17': 'Android 17',
        'SUPER C17': 'Super 17-gou', 'SUPER C-17': 'Super 17-gou', 'SUPER C 17': 'Super 17-gou',
        'C16': 'Android 16', 'C 16': 'Android 16', 'C-16': 'Android 16',
        'C19': 'Android 19', 'C 19': 'Android 19', 'C-19': 'Android 19',
        'C 20': 'Dr. Gero', 'C-20': 'Dr. Gero', 'C20': 'Dr. Gero', 'GERO': 'Dr. Gero',
        'C8': 'Android 8', 'C-8': 'Android 8', 'C 8': 'Android 8',
        'FREEZER': 'Frieza', 'MISTER SATAN': 'Mr. Satan', 'SATAN': 'Mr. Satan',
        'BOO': 'Majin Buu', 'BUU': 'Majin Buu', 'MAJIN BOO': 'Majin Buu',
        'GARLIC': 'Garlic Junior', 'GARLIC JR': 'Garlic Junior',
        'PUIPUI': 'Pui Pui', 'TAOPAIPAI': 'Tao Pai Pai', 'KAMI SAMA': 'Kami',
        'PRESENTATEUR': 'Announcer',
        'GINYU': 'Captain Ginyuu', 'GINUE': 'Captain Ginyuu', 'GINYUU': 'Captain Ginyuu',
        'RECOOM': 'Recoome', 'REECOM': 'Recoome', 'REACUM': 'Recoome',
        'BARTA': 'Burter', 'JEESE': 'Jeice', 'JEECE': 'Jeice',
        'MISTER POPO': 'Mr. Popo', 'POPO': 'Mr. Popo',
        'SPOPOVICH': 'Spopovitch', 'CHEELY': 'Cheelai', 'ENMA': 'Great King Enma',
        // Les dragons maléfiques de GT : MAL les nomme par leur étoile en chinois.
        'LI SHENRON': 'Yi Xing Long', 'SU SHENRON': 'Si Xing Long', 'SAN SHENRON': 'San Xing Long',
        'RYU SHENRON': 'Liu Xing Long', 'U SHENRON': 'Wu Xing Long', 'CHI SHENRON': 'Qi Xing Long',
        'RYAN SHENRON': 'Er Xing Long',
        'ROI VEGETA': 'King Vegeta', 'BADDACK': 'Bardock', 'KAIO': 'King Kai',
        'ROI COLD': 'King Cold', 'COLD': 'King Cold', 'KAIOSHIN': 'Supreme Kai',
        'GRAND PRETRE': 'Great Priest', 'LE GRAND PRETRE': 'Great Priest', 'BRIEF': 'Dr. Brief',
        // L armée du Ruban Rouge
        'GENERAL RED': 'Commander Red', 'RED': 'Commander Red', 'BLUE': 'General Blue',
        'COLONEL BLACK': 'Staff Officer Black', 'BLACK': 'Staff Officer Black',
        'HUSKY': 'Hasky', 'VIOLET': 'Colonel Violet',
        'CAPITAINE YELLOW': 'Colonel Yellow', 'YELLOW': 'Colonel Yellow', 'SILVER': 'Colonel Silver',
        'MURASAKI': 'Sergeant Murasaki', 'SERGENT METALLIC': 'Sergeant Metallic', 'METALLIC': 'Sergeant Metallic',
        'WHITE': 'General White',
        'ROI PICCOLO': 'King Piccolo', 'BLACK GOKU': 'Gokuu Black',
        'CAULIFA': 'Caulifla', 'KAFLA': 'Kefla',
        // Les films
        'C13': 'Android 13', 'C 13': 'Android 13', 'C-13': 'Android 13',
        'C15': 'Android 15', 'C 15': 'Android 15', 'C-15': 'Android 15',
        'JANENBA': 'Janemba', 'HEDO': 'Dr. Hedo', 'DR HEDO': 'Dr. Hedo',
        'DEVILMAN': 'Devil Man', 'AMONDO': 'Almond',
        'GINGER': 'Ginger',   // homonyme de « Cynthia, alias Ginger » : on vise le sbire de Garlic Jr.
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
// ⚠️ TROIS ESSAIS. MAL rend des 504 au milieu des longues listes (One Piece,
// page 3) : sans nouvel essai, la liste s arrêtait là et l écriture
// retombait de 724 portraits à 253 — sans autre signe qu un compte plus bas.
async function get(u) {
    for (let essai = 1; essai <= 3; essai++) {
        const r = await fetch('https://api.myanimelist.net' + u, { headers: { 'X-MAL-CLIENT-ID': cle } });
        if (r.ok) return r.json();
        console.error('MAL', r.status, u, essai < 3 ? '— nouvel essai' : '— abandon');
        if (r.status === 404) return null;
        await pause(2000 * essai);
    }
    return null;
}

const norm = s => String(s || '').toUpperCase().normalize('NFD')
    .replace(/[^A-Z0-9 ]/g, '')
    .replace(/OU/g, 'O').replace(/UU/g, 'U').replace(/OO/g, 'O')
    .replace(/AA/g, 'A').replace(/II/g, 'I').replace(/EE/g, 'E')
    // Toute lettre doublée aussi : « Freecss » = « FREECS », « Zoldyck » ≠
    // « ZOLDIK » reste, mais « Iida » = « IDA » (vu sur HxH et MHA).
    .replace(/([A-Z])\1+/g, '$1')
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
