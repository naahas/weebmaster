// 📚 Les candidats de l'axe « Tomes » (11 déc. 2026) : les 200 mangas JAPONAIS
// les plus populaires d'AniList qui ne sont pas encore dans `clash-tomes.json`.
// Écrit `clash-tomes-candidats.html` (servi sous /prototypes/clash-tomes-candidats) :
// on clique les couvertures qu'on veut, on copie la sélection, on la colle.
//
// ⚠️ Ni webtoon ni manhwa (Adem) : `countryOfOrigin: JP` ET `format: MANGA`.
// Une suite au titre propre (Tokyo Ghoul:re) est un manga à part entière :
// elle est proposée comme les autres.
// ⚠️ Le compte de tomes affiché est celui d'AniList, VIDE pour un manga en
// cours : le vrai relevé (MAL puis MangaUpdates) se fait APRÈS la sélection.

const fs = require('fs');
const path = require('path');
const RACINE = path.join(__dirname, '..');
const attendre = (ms) => new Promise((r) => setTimeout(r, ms));
const VOULU = 200;

const Q = `query($p:Int){Page(page:$p,perPage:50){pageInfo{hasNextPage}
  media(type:MANGA,format:MANGA,countryOfOrigin:"JP",isAdult:false,sort:POPULARITY_DESC){
    id idMal title{romaji english} volumes status popularity startDate{year}
    coverImage{large} siteUrl}}}`;

(async () => {
    const deja = new Set(require('../clash-tomes.json').map((e) => e.malId));
    const pris = [];
    for (let p = 1; pris.length < VOULU && p <= 12; p++) {
        let j;
        for (let essai = 0; essai < 4; essai++) {
            const r = await fetch('https://graphql.anilist.co', {
                method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
                body: JSON.stringify({ query: Q, variables: { p } }),
            });
            if (r.status === 429) { await attendre(65000); continue; }
            j = await r.json(); break;
        }
        for (const m of j.data.Page.media) {
            if (!m.idMal || deja.has(m.idMal)) continue;
            // Un recueil d'un ou deux tomes ne pose pas de question.
            if (m.status === 'FINISHED' && m.volumes && m.volumes < 3) continue;
            pris.push(m);
            if (pris.length >= VOULU) break;
        }
        console.log(`page ${p} : ${pris.length} candidats`);
        await attendre(2100);
    }

    const esc = (t) => String(t || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');
    const cartes = pris.map((m, i) => `<button class="c" data-id="${m.idMal}">
  <span class="rg">${i + 1}</span>
  <img src="${m.coverImage.large}" loading="lazy" alt="">
  <span class="n">${m.volumes ? '<b>' + m.volumes + '</b> tomes' : (m.status === 'RELEASING' ? 'en cours' : '?')}</span>
  <b class="t">${esc(m.title.romaji)}</b>
  ${m.title.english && m.title.english !== m.title.romaji ? `<small>${esc(m.title.english)}</small>` : ''}
  <small class="an">${m.startDate.year || ''} · <a href="https://myanimelist.net/manga/${m.idMal}" target="_blank">MAL</a></small>
</button>`).join('\n');

    const html = `<!DOCTYPE html><html lang="fr"><head><meta charset="UTF-8">
<title>Clash · Tomes — ${pris.length} candidats</title>
<link rel="icon" type="image/png" sizes="192x192" href="/favicon-192.png">
<style>
body{margin:0;background:#0e0c09;color:#e9e1cf;font:14px/1.3 system-ui,sans-serif;padding:20px 20px 90px}
h1{font-size:20px;margin:0 0 4px;color:#ffc94a}.l{color:#a99d84;margin-bottom:16px}
.g{display:grid;grid-template-columns:repeat(auto-fill,minmax(140px,1fr));gap:12px}
.c{position:relative;display:block;text-align:left;cursor:pointer;color:inherit;background:#1a160f;border:2px solid #3a2f17;padding:6px;font:inherit}
.c:hover{border-color:#7a6430}.c.on{border-color:#ffc94a;background:#2c2410;box-shadow:0 0 0 2px #ffc94a}
.c.on::after{content:"✓";position:absolute;top:8px;left:8px;width:26px;height:26px;display:grid;place-items:center;background:#ffc94a;color:#111;font-weight:900}
.c img{display:block;width:100%;aspect-ratio:2/3;object-fit:cover;background:#000}
.rg{position:absolute;top:8px;right:8px;background:rgba(0,0,0,.75);font-size:11px;padding:1px 5px}
.n{display:block;margin-top:5px;color:#ffc94a;font-size:12px}.n b{font-size:16px}
.t{display:block;margin-top:3px}small{display:block;color:#8f8470;font-size:11px;margin-top:2px}small a{color:#7dd3fc}
.barre{position:fixed;left:0;right:0;bottom:0;display:flex;gap:12px;align-items:center;padding:12px 20px;background:#15120d;border-top:2px solid #ffc94a}
.barre button{padding:8px 14px;background:#ffc94a;color:#111;border:0;font-weight:800;cursor:pointer}
.barre .sec{background:#3a2f17;color:#e9e1cf}
</style></head><body>
<h1>📚 Clash · Tomes — ${pris.length} candidats</h1>
<div class="l">Les mangas japonais les plus populaires d'AniList absents de l'axe (ni webtoon ni manhwa), dans l'ordre de popularité.
Clique pour choisir ; le choix tient dans ce navigateur. « en cours » : le compte sera relevé après. Généré le ${new Date().toISOString().slice(0, 10)}.</div>
<div class="g">${cartes}</div>
<div class="barre"><b id="nb">0 choisi</b><button id="copier">Copier la sélection</button><button class="sec" id="vider">Tout décocher</button><span id="ok"></span></div>
<script>
const CLEF='clash-tomes-choix';let choix=new Set(JSON.parse(localStorage.getItem(CLEF)||'[]'));
const maj=()=>{document.querySelectorAll('.c').forEach(c=>c.classList.toggle('on',choix.has(c.dataset.id)));
 document.getElementById('nb').textContent=choix.size+' choisi'+(choix.size>1?'s':'');localStorage.setItem(CLEF,JSON.stringify([...choix]));};
document.querySelectorAll('.c').forEach(c=>c.onclick=(e)=>{if(e.target.tagName==='A')return;const id=c.dataset.id;choix.has(id)?choix.delete(id):choix.add(id);maj();});
document.getElementById('vider').onclick=()=>{choix.clear();maj();};
document.getElementById('copier').onclick=async()=>{const t='TOMES '+[...choix].join(',');await navigator.clipboard.writeText(t);document.getElementById('ok').textContent='copié : colle-le dans la conversation';};
maj();
</script></body></html>`;
    fs.writeFileSync(path.join(RACINE, 'clash-tomes-candidats.html'), html);
    console.log(`clash-tomes-candidats.html : ${pris.length} candidats`);
})();
