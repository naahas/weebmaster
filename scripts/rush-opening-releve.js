// ═══════════════════════════════════════════════════════════════════════
// 🎵 RUSH OPENING — relevé des extraits Deezer de la sélection d'Adem
// ═══════════════════════════════════════════════════════════════════════
// Lit rush-opening-choix.json (les identifiants MAL des chansons retenues sur
// /prototypes/clash-openings-candidats) et clash-openings-releve.json (le
// catalogue), cherche chaque chanson sur Deezer et écrit rush-opening.json.
//
// ⚠️ On ne garde que l'IDENTIFIANT Deezer, jamais le lien de l'extrait : il
// expire au bout de quelques heures. Le serveur le redemande à chaque écoute.
//
//   node scripts/rush-opening-releve.js
//
// ⚠️ `trouver` est AUSSI celle de la page de sélection (route
// /prototypes/rush-opening/ecouter/:id) : ce qu'Adem écoute en choisissant est
// exactement ce qui passera en jeu. Deux recherches différentes ont donné « Hero
// -Kibou no Uta- » de Flow sur la page pour l'OP1 de Food Wars.
const fs = require('fs');
const path = require('path');
const racine = path.join(__dirname, '..');
const choix = require(path.join(racine, 'rush-opening-choix.json')).ids;
const releve = require(path.join(racine, 'clash-openings-releve.json'));

// ⚠️ « 原曲歌手 » (« chanteur original : ») et « ±nKey » sont la signature des
// karaokés japonais : ils sortaient en tête pour tout ce que Deezer n'a pas en
// original (Crazy Rainbow, Bocchi, Gintama…).
const MAUVAIS = /karaoke|instrumental|music box|orgel|piano|cover|remix|8-bit|lullaby|acoustic|off vocal|inst\.|tv size ver.*karaoke|原曲歌手|カラオケ|[+-]\d\s*key|lo-?fi|slowed|reverb|nightcore|originally performed|guitar|ギター|演奏|orgel|オルゴール|melody edition|オリジナルアーティスト|オリジナル・アーティスト|歌っちゃ王|クリスタルメロディー|crystal melody|\(\d{4}\s*ver\.?\)|\b(19|20)\d\d\s*ver\b|re-?record|new ver(sion)?\b|self[- ]cover|セルフカバー/i;
// ⚠️ Les RÉENREGISTREMENTS aussi (« CHA-LA HEAD-CHA-LA (2005 ver.) ») : même
// chanteur, mais pas le son de l'anime — signalé par Adem sur Dragon Ball, 12 déc. 2026.
const net = s => String(s || '').toLowerCase().replace(/[^a-z0-9\u3040-\u30ff\u4e00-\u9faf]/g, '');
const identifiant = nom => String(nom).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const attendre = ms => new Promise(r => setTimeout(r, ms));

async function chercher(q) {
    for (let i = 0; i < 3; i++) {
        try {
            const r = await fetch('https://api.deezer.com/search?q=' + encodeURIComponent(q));
            const d = await r.json();
            if (d && d.data) return d.data;
        } catch (e) { /* on réessaie */ }
        await attendre(800);
    }
    return [];
}

// 🍎 LE SECOURS : APPLE MUSIC (l'API de recherche iTunes, magasin JAPONAIS).
// Deezer n'a pas tout le catalogue japonais — Lantis en particulier (Yousei
// Teikoku, donc l'OP1 de Mirai Nikki), Avex pour une partie de One Piece. Le
// magasin JP d'iTunes range les originaux sous leur nom japonais, avec un
// extrait de trente secondes. On ne le consulte QUE quand Deezer n'a rien de
// sûr : son API tolère une vingtaine de requêtes par minute, d'où l'attente.
async function chercherItunes(q) {
    for (let i = 0; i < 3; i++) {
        try {
            const r = await fetch('https://itunes.apple.com/search?media=music&entity=song&country=JP&limit=25&term=' + encodeURIComponent(q));
            if (r.ok) {
                const d = await r.json();
                await attendre(3000);
                // Mis à la forme d'un résultat Deezer : les filtres ci-dessous
                // et la page de sélection n'ont qu'une forme à lire.
                return (d.results || []).filter(x => x.previewUrl).map(x => ({
                    source: 'itunes', id: x.trackId, title: x.trackName, preview: x.previewUrl,
                    artist: { name: x.artistName }, album: { title: x.collectionName || '' },
                }));
            }
        } catch (e) { /* on réessaie */ }
        await attendre(5000);
    }
    return [];
}

async function trouver(t, { deezer = true } = {}) {
    const dz = deezer ? await trouverSur(t, chercher) : null;
    if (dz && !dz._doute) return dz;
    // Deezer n'a rien de sûr : un original sûr sur iTunes vaut mieux qu'un
    // repli douteux de Deezer (souvent une reprise ou une autre chanson).
    const it = await trouverSur(t, chercherItunes, true);
    if (it && !it._doute) return it;
    return dz || it;
}

async function trouverSur(t, chercher, itunes) {
    const artiste = t.artiste.split(/,| feat\.? | x /i)[0].trim();
    // ⚠️ LE TITRE JAPONAIS (`jp`, donné par MAL pour près de la moitié des
    // chansons) est souvent le SEUL nom sous lequel Deezer range l'original :
    // « ガムシャラ » de みゆな, « ココロのちず » de BOYSTYLE ne sortaient qu'ainsi.
    // iTunes ne connaît pas la syntaxe `artist:"…"`, et son magasin JP range
    // l'original sous son titre JAPONAIS : on commence donc par lui.
    const qs = itunes ? [] : [`artist:"${artiste}" track:"${t.titre}"`];
    if (itunes && t.jp) qs.push(`${t.jp} ${artiste}`, t.jp);
    qs.push(`${t.titre} ${artiste}`);
    if (!itunes && t.jp) qs.push(`${t.jp} ${artiste}`, t.jp);
    qs.push(t.titre);
    const a = net(artiste);
    const memeArtiste = x => { const b = net(x.artist.name); return b && a && (b.includes(a.slice(0, 5)) || a.includes(b.slice(0, 5))); };
    const titres = [t.titre, t.jp].filter(Boolean).map(net).filter(x => x.length >= 2);
    const memeTitre = x => { const n = net(x.title); return titres.some(v => n.includes(v.slice(0, 6)) || (n.length >= 3 && v.includes(n.slice(0, 6)))); };
    const ecrit = x => /[぀-ヿ一-龯가-힯]/.test(x.artist.name);
    // ⚠️ L'ARTISTE SEUL NE SUFFIT PAS : il a donné « Mirotic » pour « Share The
    // World » (TVXQ) et « START » pour « Aoi Honoo » (Itowokashi). Ordre de
    // préférence, sur TOUTES les requêtes avant de se rabattre :
    //   1. titre ET artiste ;
    //   2. titre, artiste écrit en japonais ou coréen (« みゆな » pour Miyuna) ;
    //   3. artiste seul — les titres traduits (« Ao no Sumika » → « Where Our
    //      Blue Is ») n'ont pas d'autre chemin.
    // 2 et 3 sont marqués À VÉRIFIER.
    let repli2 = null, repli3 = null;
    for (const q of qs) {
        const l = (await chercher(q)).filter(x => x.preview && !MAUVAIS.test(x.title + ' ' + (x.album && x.album.title || '') + ' ' + x.artist.name));
        const bon = l.find(x => memeArtiste(x) && memeTitre(x));
        if (bon) return bon;
        repli2 = repli2 || l.find(x => memeTitre(x) && ecrit(x));
        repli3 = repli3 || l.find(memeArtiste);
        await attendre(150);
    }
    if (repli2) return Object.assign(repli2, { _doute: 'artiste' });
    if (repli3) return Object.assign(repli3, { _doute: 'titre' });
    return null;
}

if (require.main === module) (async () => {
    const index = new Map();
    for (const s of releve) for (const sa of s.saisons) for (const t of sa.themes) index.set(t.id, { serie: s.nom, saison: sa.titre, ...t });
    const sortie = [], manquants = [], doublons = [], douteux = [];
    // ⚠️ Ce qui est déjà relevé est REPRIS tel quel : une correction faite à
    // la main (`corrige`) ne doit pas être écrasée par une nouvelle recherche,
    // et une chanson trouvée n'a pas à être recherchée deux fois.
    const avant = new Map();
    try { for (const e of JSON.parse(fs.readFileSync(path.join(racine, 'rush-opening.json'), 'utf8'))) if (e.deezerId || e.itunesId || e.corrige) avant.set(e.id, e); } catch (e) {}
    // ⚠️ UNE MÊME CHANSON PEUT ÊTRE LISTÉE DEUX FOIS par MAL : « BLOODY STREAM »
    // est l'OP2 de JoJo (2012) ET l'ED de son épisode 26. Choisies toutes les
    // deux, elles donnaient deux fois la même question, l'une étiquetée ED. On
    // garde l'OP. Passe préalable : on note les titres déjà portés par un OP.
    const cleChanson = t => t.serie + '|' + net(t.titre);
    const opDe = new Set(choix.map(id => index.get(id)).filter(t => t && t.type === 'OP').map(cleChanson));
    const vus = new Set();
    for (const id of choix) {
        const t = index.get(id);
        if (!t) { manquants.push(id + ' (absent du catalogue)'); continue; }
        const cle = cleChanson(t);
        if ((t.type === 'ED' && opDe.has(cle)) || vus.has(cle)) { doublons.push(`${t.serie} ${t.type}${t.num} « ${t.titre} »`); continue; }
        vus.add(cle);
        // ⚠️ Une entrée SANS extrait mais avec un `corrige` (« introuvable sur
        // Deezer ») est retentée sur iTunes SEULEMENT : sa note dit que Deezer
        // a déjà été fouillé à la main. Trouvée, elle garde sa note.
        const ancien = avant.get(id);
        // `itunesNon` : iTunes aussi a été écouté et n'a que des reprises —
        // la décision est notée là où la prochaine passe la relira.
        if (ancien && (ancien.deezerId || ancien.itunesId || ancien.itunesNon)) { sortie.push(ancien); continue; }
        const dz = await trouver(t, { deezer: !ancien });
        const e = ancien ? { ...ancien } : { id, serie: t.serie, saison: t.saison, type: t.type, num: t.num, titre: t.titre, artiste: t.artiste, img: 'animepic/' + identifiant(t.serie) + '.webp' };
        if (dz && dz.source === 'itunes') Object.assign(e, { itunesId: dz.id, dzTitre: dz.title, dzArtiste: dz.artist.name });
        else if (dz) Object.assign(e, { deezerId: dz.id, dzTitre: dz.title, dzArtiste: dz.artist.name });
        if (!dz) manquants.push(`${t.serie} ${t.type}${t.num} « ${t.titre} »`);
        if (dz && dz._doute) douteux.push(`[${dz._doute} différent] ${t.serie} ${t.type}${t.num} « ${t.titre} » (${t.artiste}) → « ${dz.title} » (${dz.artist.name})`);
        if (!fs.existsSync(path.join(racine, 'src/img', e.img))) manquants.push(`jaquette absente : ${e.img}`);
        sortie.push(e);
        console.log(dz ? (dz.source === 'itunes' ? '🍎' : '✅') : '❌', `${t.serie} ${t.type}${t.num}`.padEnd(32), t.titre, dz ? `→ ${dz.title} — ${dz.artist.name}` : '');
        await attendre(150);
    }
    fs.writeFileSync(path.join(racine, 'rush-opening.json'), JSON.stringify(sortie, null, 1));
    console.log(`\n${sortie.filter(e => e.deezerId).length} sur Deezer + ${sortie.filter(e => e.itunesId).length} sur iTunes, sur ${sortie.length} → rush-opening.json`);
    if (douteux.length) console.log('🔎 titre différent, À ÉCOUTER (souvent un titre traduit, parfois une autre chanson) :\n   ' + douteux.join('\n   '));
    if (doublons.length) console.log('♻️  doublons écartés (la même chanson en OP et en ED) :\n   ' + doublons.join('\n   '));
    if (manquants.length) console.log('⚠️  ' + manquants.join('\n⚠️  '));
})();

module.exports = { trouver, trouverSur, chercher, chercherItunes, MAUVAIS };
