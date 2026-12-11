// 📚 La page de relecture de l'axe « Tomes » de Clash.
// Usage : npm run clash:tomes   →   http://localhost:7000/prototypes/clash-tomes
//
// Même rôle que `clash:episodes` : RELIRE les nombres à l'œil. Le nombre est
// posé SUR la couverture (on reconnaît le manga à son image), chaque carte
// ouvre sa fiche MAL, et un manga EN COURS montre le titre trouvé sur
// MangaUpdates — c'est là qu'une recherche peut tomber sur la mauvaise œuvre.
// ⚠️ C'est un INSTANTANÉ : à relancer après chaque retouche de
// `clash-tomes.json`.

const fs = require('fs');
const path = require('path');
const racine = path.join(__dirname, '..');
const S = JSON.parse(fs.readFileSync(path.join(racine, 'clash-tomes.json'), 'utf8'));
const surDisque = new Set(fs.readdirSync(path.join(racine, 'src', 'img', 'mangapic')));
const identifiant = (nom) => String(nom).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const esc = (t) => String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');

const tri = [...S].sort((a, b) => (b.tomes || 0) - (a.tomes || 0));
const cartes = tri.map((s) => {
    const f = identifiant(s.nom) + '.webp';
    const net = (t) => String(t || '').toLowerCase().replace(/[^a-z0-9]/g, '');
    const douteux = s.enCours && s.muTitre && net(s.muTitre) !== net(s.titre);
    return `<a class="c${s.tomes ? '' : ' trou'}${douteux ? ' doute' : ''}" href="https://myanimelist.net/manga/${s.malId}" target="_blank">
  <div class="im">${surDisque.has(f) ? `<img src="/mangapic/${f}" loading="lazy" alt="">` : '<span class="sans">pas d\'image</span>'}
    <span class="n"><b>${s.tomes ?? '??'}</b><i>tomes</i></span>
    ${s.enCours ? '<span class="ec">en cours</span>' : ''}</div>
  <b class="nom">${esc(s.nom)}</b>
  ${net(s.titre) !== net(s.nom) ? `<small>MAL : ${esc(s.titre)}</small>` : ''}
  ${s.muTitre ? `<small class="mu">MangaUpdates : ${esc(s.muTitre)}</small>` : ''}
  ${s.animes ? `<small>regroupe : ${esc(s.animes.join(' · '))}</small>` : ''}
</a>`;
}).join('\n');

const html = `<!DOCTYPE html><html lang="fr"><head><meta charset="UTF-8">
<title>Clash · Tomes — ${S.length} mangas</title>
<link rel="icon" type="image/png" sizes="192x192" href="/favicon-192.png">
<style>
body{margin:0;background:#0e0c09;color:#e9e1cf;font:14px/1.3 system-ui,sans-serif;padding:20px}
h1{font-size:20px;margin:0 0 4px;color:#ffc94a}.l{color:#a99d84;margin-bottom:16px}
.g{display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:14px}
.c{display:block;color:inherit;text-decoration:none;background:#1a160f;border:1px solid #3a2f17;padding:6px}
.c:hover{border-color:#ffc94a}.c.trou{border-color:#c8102e}.c.doute{border-color:#ff8a00;box-shadow:0 0 0 2px #ff8a00}
.im{position:relative;aspect-ratio:2/3;background:#000;overflow:hidden}
.im img{width:100%;height:100%;object-fit:cover;display:block}
.sans{position:absolute;inset:0;display:grid;place-items:center;color:#c8102e}
.n{position:absolute;left:0;right:0;bottom:0;padding:16px 6px 5px;background:linear-gradient(transparent,rgba(0,0,0,.9));display:flex;align-items:baseline;gap:4px}
.n b{font-size:26px;color:#ffc94a}.n i{font-style:normal;color:#ccc;font-size:11px}
.ec{position:absolute;top:5px;right:5px;background:#c8102e;color:#fff;font-size:10px;padding:2px 5px;text-transform:uppercase}
.nom{display:block;margin-top:6px}small{display:block;color:#8f8470;font-size:11px;margin-top:2px}small.mu{color:#ff8a00}
</style></head><body>
<h1>📚 Clash · Tomes — ${S.length} mangas</h1>
<div class="l">${S.filter((s) => s.enCours).length} en cours · liseré orange : le titre MangaUpdates diffère de celui de MAL, à vérifier · liseré rouge : pas de compte ·
de ${tri[tri.length - 1].tomes} à ${tri[0].tomes} tomes · généré le ${new Date().toISOString().slice(0, 10)}</div>
<div class="g">${cartes}</div></body></html>`;
fs.writeFileSync(path.join(racine, 'clash-tomes.html'), html);
console.log(`clash-tomes.html : ${S.length} mangas`);
