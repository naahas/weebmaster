// 📚 La seconde passe de l'axe « Tomes » (11 déc. 2026) : du relevé
// (`clash-tomes-releve.json`, fait par `clash-tomes.js`) au fichier du jeu
// (`clash-tomes.json`), plus les COUVERTURES des mangas.
//
// 1. On ne garde que les animes tirés d'un MANGA (source AniList MANGA ou
//    WEB_MANGA). Pokémon adapte un jeu vidéo, Oreimo un light novel : leur
//    « nombre de tomes » serait celui d'un manga dérivé, que personne n'a en
//    tête.
// 2. Une ligne par MANGA, pas par anime : Dragon Ball et Dragon Ball Z, les
//    deux Hunter x Hunter, les deux FMA adaptent le même manga. On garde le
//    nom le plus court, sans la mention d'année (« Hunter x Hunter (2011) »).
// 3. Les mangas EN COURS (0 tome chez MAL) prennent leur compte sur
//    MangaUpdates (« 116 Volumes (Ongoing) »). ⚠️ Le titre trouvé est écrit
//    à côté (`muTitre`) : une recherche peut tomber sur la mauvaise œuvre,
//    ça se relit.
// 4. La couverture vient d'AniList (format extraLarge), passée en WebP de
//    400 px de large dans `src/img/mangapic/`, sous `identifiant(nom)` —
//    le même calcul que les jaquettes de `animepic`.
//
// Usage : node scripts/clash-tomes-finir.js [--sans-images]

require('dotenv').config();
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');

const RACINE = path.join(__dirname, '..');
const DOSSIER = path.join(RACINE, 'src', 'img', 'mangapic');
const attendre = (ms) => new Promise((r) => setTimeout(r, ms));
const SANS_IMAGES = process.argv.includes('--sans-images');

function identifiant(nom) {
    return String(nom).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '')
        .replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
}
const sansAnnee = (nom) => nom.replace(/\s*\((19|20)\d\d\)\s*$/, '');

async function mangaUpdates(titre) {
    try {
        const r = await fetch('https://api.mangaupdates.com/v1/series/search', {
            method: 'POST', headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ search: titre, perpage: 5 }),
        });
        const j = await r.json();
        // On préfère le résultat dont le titre est EXACTEMENT celui cherché.
        const res = (j.results || []).map((x) => x.record);
        const net = (t) => String(t).toLowerCase().replace(/[^a-z0-9]/g, '');
        const h = res.find((x) => net(x.title) === net(titre)) || res[0];
        if (!h) return null;
        const d = await (await fetch('https://api.mangaupdates.com/v1/series/' + h.series_id)).json();
        const m = /(\d+)\s+Volumes?/i.exec(d.status || '');
        return { titre: d.title, tomes: m ? +m[1] : null, statut: (d.status || '').split('\n')[0].trim() };
    } catch (e) { return null; }
}

async function couverture(idMal) {
    const q = `query($id:Int){Media(idMal:$id,type:MANGA){coverImage{extraLarge}}}`;
    for (let essai = 0; essai < 4; essai++) {
        const r = await fetch('https://graphql.anilist.co', {
            method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
            body: JSON.stringify({ query: q, variables: { id: idMal } }),
        });
        if (r.status === 429) { await attendre(65000); continue; }
        const j = await r.json();
        return j.data && j.data.Media && j.data.Media.coverImage.extraLarge;
    }
    return null;
}

(async () => {
    const releve = require('../clash-tomes-releve.json');
    const episodes = require('../clash-episodes.json');
    const membres = Object.fromEntries(episodes.map((s) => [s.malId, s.membres || 0]));

    const parManga = new Map();
    for (const l of releve) {
        if (!['MANGA', 'WEB_MANGA'].includes(l.source) || !l.manga) continue;
        const nom = sansAnnee(l.nom);
        const deja = parManga.get(l.manga.malId);
        const m = membres[l.malIdAnime] || 0;
        if (!deja) parManga.set(l.manga.malId, { ...l, nom, membres: m, animes: [l.nom] });
        else {
            deja.animes.push(l.nom);
            deja.membres = Math.max(deja.membres, m);
            if (nom.length < deja.nom.length) deja.nom = nom;
        }
    }

    const sortie = [];
    fs.mkdirSync(DOSSIER, { recursive: true });
    for (const l of parManga.values()) {
        const e = {
            nom: l.nom, malId: l.manga.malId, titre: l.manga.titre,
            tomes: l.tomes, enCours: l.manga.statut !== 'finished',
            membres: l.membres,
        };
        if (l.animes.length > 1) e.animes = l.animes;
        if (!e.tomes) {
            const mu = await mangaUpdates(l.manga.titre);
            if (mu) { e.tomes = mu.tomes; e.muTitre = mu.titre; e.muStatut = mu.statut; }
            await attendre(600);
        }
        if (!SANS_IMAGES) {
            const fichier = path.join(DOSSIER, identifiant(e.nom) + '.webp');
            if (!fs.existsSync(fichier)) {
                const url = await couverture(e.malId);
                if (url) {
                    const brut = path.join(DOSSIER, '_tmp' + path.extname(url));
                    fs.writeFileSync(brut, Buffer.from(await (await fetch(url)).arrayBuffer()));
                    execFileSync('ffmpeg', ['-y', '-v', 'error', '-i', brut, '-vf', 'scale=400:-2',
                        '-c:v', 'libwebp', '-quality', '80', fichier]);
                    fs.unlinkSync(brut);
                } else console.log('  ⚠️ pas de couverture :', e.nom);
                await attendre(2100);
            }
        }
        sortie.push(e);
        console.log(`${e.nom} — ${e.tomes ?? '??'} tomes${e.enCours ? ' (en cours' + (e.muTitre ? ', MU : ' + e.muTitre : '') + ')' : ''}`);
    }
    sortie.sort((a, b) => b.membres - a.membres);
    fs.writeFileSync(path.join(RACINE, 'clash-tomes.json'), JSON.stringify(sortie, null, 1));
    const trous = sortie.filter((e) => !e.tomes);
    console.log(`\n${sortie.length} mangas, ${sortie.filter((e) => e.enCours).length} en cours, ${trous.length} sans compte : ${trous.map((e) => e.nom).join(', ')}`);
})();
