// 📚 Le relevé de l'axe « Tomes » de Clash (11 déc. 2026).
//
// Pour chaque série de `clash-episodes.json` : d'où vient l'anime (AniList,
// champ `source`), quel manga il adapte (AniList, relations ADAPTATION ou
// SOURCE de format MANGA), et combien de tomes ce manga compte (MAL,
// `num_volumes`). Écrit `clash-tomes-releve.json`, un RELEVÉ À RELIRE — pas
// le fichier du jeu.
//
// ⚠️ L'API MAL ne relie PAS un anime à son manga (`related_manga` revient
// vide partout) : c'est pour ça qu'AniList fait le lien.
// ⚠️ Un manga EN COURS a 0 tome chez MAL et `null` chez AniList. Il sort
// avec `tomes: null` et `aSaisir: true` : le chiffre se saisit à la main.
// ⚠️ Quand l'anime adapte plusieurs mangas (One Piece : le manga, un roman,
// un recueil d'histoires courtes), on garde le plus SUIVI sur MAL — c'est
// toujours l'œuvre principale, jamais le hors-série.
//
// Usage : node scripts/clash-tomes.js            (tout)
//         node scripts/clash-tomes.js 21 6702    (quelques malId, pour essayer)

require('dotenv').config();
const fs = require('fs');
const path = require('path');

const H = { 'X-MAL-CLIENT-ID': process.env.MAL_CLIENT_ID };
const attendre = (ms) => new Promise((r) => setTimeout(r, ms));
const SORTIE = path.join(__dirname, '..', 'clash-tomes-releve.json');

const Q = `query($id:Int){Media(idMal:$id,type:ANIME){source
  relations{edges{relationType node{type format status volumes idMal title{romaji english}}}}}}`;

async function anilist(idMal) {
    for (let essai = 0; essai < 5; essai++) {
        const r = await fetch('https://graphql.anilist.co', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
            body: JSON.stringify({ query: Q, variables: { id: idMal } }),
        });
        if (r.status === 429) { await attendre(65000); continue; }
        const j = await r.json();
        return j.data && j.data.Media;
    }
    return null;
}

async function mangaMal(id) {
    for (let essai = 0; essai < 3; essai++) {
        const r = await fetch(`https://api.myanimelist.net/v2/manga/${id}?fields=num_volumes,status,num_list_users,media_type`, { headers: H });
        if (r.ok) return r.json();
        await attendre(1500);
    }
    return null;
}

(async () => {
    const series = require('../clash-episodes.json');
    const vises = process.argv.slice(2).map(Number);
    const liste = vises.length ? series.filter((s) => vises.includes(s.malId)) : series;
    const sortie = [];
    let i = 0;
    for (const s of liste) {
        i++;
        const m = await anilist(s.malId);
        const ligne = { nom: s.nom, malIdAnime: s.malId, source: m ? m.source : null };
        const candidats = m ? m.relations.edges.filter((e) =>
            (e.relationType === 'ADAPTATION' || e.relationType === 'SOURCE')
            && e.node.type === 'MANGA' && e.node.format === 'MANGA' && e.node.idMal) : [];
        let meilleur = null;
        for (const e of candidats) {
            const k = await mangaMal(e.node.idMal);
            if (!k) continue;
            const c = {
                malId: e.node.idMal, titre: k.title, statut: k.status,
                tomesMal: k.num_volumes || 0, tomesAniList: e.node.volumes,
                suivis: k.num_list_users || 0,
            };
            if (!meilleur || c.suivis > meilleur.suivis) meilleur = c;
            await attendre(350);
        }
        if (meilleur) {
            ligne.manga = meilleur;
            ligne.tomes = meilleur.tomesMal || meilleur.tomesAniList || null;
            ligne.aSaisir = !ligne.tomes;
        } else {
            ligne.manga = null;
            ligne.tomes = null;
        }
        sortie.push(ligne);
        console.log(`${i}/${liste.length}  ${s.nom}  [${ligne.source}]  →  ${meilleur ? meilleur.titre + ' · ' + (ligne.tomes ?? 'EN COURS') : 'aucun manga'}`);
        // AniList : 90 requêtes par minute en théorie, 30 quand le service est
        // en mode dégradé. 2,1 s tient les deux.
        await attendre(2100);
    }
    if (!vises.length) fs.writeFileSync(SORTIE, JSON.stringify(sortie, null, 1));
    const avec = sortie.filter((l) => l.tomes).length;
    const enCours = sortie.filter((l) => l.aSaisir).length;
    console.log(`\n${avec} avec un nombre de tomes, ${enCours} en cours (à saisir), ${sortie.length - avec - enCours} sans manga.`);
})();
