// 🎯 Bâtit la page des CANDIDATS AU RUSH : les personnages de Clash
// (clash-favoris.json) qui ne sont pas encore dans rushdata.json, triés par
// favoris MyAnimeList. On y coche ceux à faire entrer dans le Rush, puis
// « Copier la sélection » donne une liste à recoller dans la conversation.
//
// Usage : npm run rush:candidats
// Ouvrir : http://localhost:7000/prototypes-rush-candidats.html
//
// ⚠️ C'EST UN INSTANTANÉ, comme clash-personnages : les données sont écrites
// en dur à la génération. À relancer après un ajout dans l'un des deux
// fichiers. Le bandeau affiche la date de génération.
//
// ⚠️ LE RAPPROCHEMENT se fait sur trois clefs, et une seule suffit à écarter
// un candidat : le fichier image (Clash a repris les portraits du Rush tels
// quels), l'identifiant, et le couple forme + série normalisés. Le NOM SEUL ne
// suffit pas : « Stark » de Frieren n'est pas « Stark » de Bleach. Ces
// homonymes restent candidats, et portent un badge — dans le Rush, le nom
// tapé est la réponse, il faut donc savoir qu'il existe déjà ailleurs.
//
// ⚠️⚠️ « FORME », ET PAS « NOM » : le couple se construit sur le nom ET SES
// ALIAS. Il ne regardait que les noms, et c'est 17 FAUX CANDIDATS qu'il
// proposait sur 686 — des personnages DÉJÀ dans le Rush, sous leur autre nom,
// alors que l'alias qui les désigne y est déjà accepté. « Hitagi » est
// Senjougahara, « Tsubasa » est Hanekawa, « Tobi » est Obito, « Koushi » est
// Sugawara. MAL rend un `first_name`, le Rush retient le nom sous lequel on
// connaît le personnage, et l'alias fait déjà le pont entre les deux : ce sont
// donc les alias qui savent qu'il est là. Les accepter aurait mis DEUX
// portraits du même personnage dans le vivier, chacun validant le même mot —
// on verrait le même visage deux fois dans une manche, et rien ne le dirait.
// C'est le pendant exact de `clash-candidats-refuses.json` : une décision déjà
// prise (l'alias écrit) doit être relue par la passe suivante.
//
// Les portraits sont demandés en chemin ABSOLU (`/rushpic/…`) : c'est là
// qu'`express.static('src/img')` les sert.
const fs = require('fs');
const path = require('path');

const racine = path.join(__dirname, '..');
const sortie = path.join(racine, 'src', 'html', 'prototypes-rush-candidats.html');

const clash = JSON.parse(fs.readFileSync(path.join(racine, 'clash-favoris.json'), 'utf8')).personnages;
const rush = JSON.parse(fs.readFileSync(path.join(racine, 'rushdata.json'), 'utf8')).personnages;

const norm = (s) => String(s || '').toLowerCase().normalize('NFD').replace(/[^a-z0-9]/g, '');
const imgs = new Set(rush.map((p) => p.img));
const ids = new Set(rush.map((p) => p.id));
// Toutes les formes acceptées aujourd'hui — nom + alias —, comme `rushFormes`
// côté serveur. Une forme seule sert aux homonymes (badge), la forme AVEC sa
// série sert à écarter : voir l'en-tête.
const couples = new Set();
const nomsRush = new Map();
for (const p of rush) {
    for (const forme of [p.nom, ...(p.alias || [])]) {
        const k = norm(forme);
        couples.add(k + '|' + norm(p.anime));
        if (!nomsRush.has(k)) nomsRush.set(k, []);
        if (!nomsRush.get(k).includes(p.anime)) nomsRush.get(k).push(p.anime);
    }
}
const seriesRush = new Set(rush.map((p) => p.anime));
const surDisque = new Set(fs.readdirSync(path.join(racine, 'src', 'img', 'rushpic')));

// Le rang GLOBAL dans Clash (le tableau arrive trié par favoris décroissants).
const candidats = clash
    .map((p, i) => ({ ...p, rang: i + 1 }))
    .filter((p) => !imgs.has(p.img) && !ids.has(p.id) && !couples.has(norm(p.nom) + '|' + norm(p.anime)))
    .map((p) => ({
        id: p.id, nom: p.nom, anime: p.anime, img: p.img, malId: p.malId,
        favoris: p.favoris, rang: p.rang, principal: !!p.principal,
        serieNeuve: !seriesRush.has(p.anime),
        homonyme: nomsRush.get(norm(p.nom)) || null,
        manque: !surDisque.has(p.img),
    }));

const date = new Date().toISOString().slice(0, 10);
const json = JSON.stringify(candidats).replace(/</g, '\\u003c');

const html = `<!DOCTYPE html>
<html lang="fr">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Candidats au Rush</title>
<style>
:root{--nuit:#0b0d12;--carte:#151821;--trait:#2a2f3c;--or:#ffc94a;--texte:#ece6d6;--pale:#8b8fa0;--vert:#4ade80;--rouge:#ff7a85;--bleu:#60a5fa}
*{box-sizing:border-box}
body{margin:0;background:var(--nuit);color:var(--texte);font:14px/1.4 system-ui,sans-serif;padding-bottom:90px}
header{position:sticky;top:0;z-index:5;background:rgba(11,13,18,.96);backdrop-filter:blur(6px);border-bottom:1px solid var(--trait);padding:14px 20px}
h1{margin:0 0 4px;font-size:20px;letter-spacing:.02em}
h1 span{color:var(--or)}
.sous{color:var(--pale);font-size:12px}
.outils{display:flex;flex-wrap:wrap;gap:10px;margin-top:12px;align-items:center}
input[type=search],select{background:#1c2029;border:1px solid var(--trait);color:var(--texte);padding:8px 10px;border-radius:6px;font:inherit}
input[type=search]{width:240px}
label.bascule{display:flex;gap:6px;align-items:center;color:var(--pale);cursor:pointer;user-select:none}
.compte{margin-left:auto;color:var(--pale)}
main{display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:14px;padding:18px 20px}
.c{position:relative;background:var(--carte);border:2px solid var(--trait);border-radius:8px;overflow:hidden;cursor:pointer;transition:border-color .12s,transform .12s}
.c:hover{transform:translateY(-2px);border-color:#4a5162}
.c.on{border-color:var(--or);box-shadow:0 0 0 2px rgba(255,201,74,.25)}
.ph{position:relative;aspect-ratio:225/350;background:#0e1016}
.ph img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover}
.coche{position:absolute;top:6px;right:6px;width:24px;height:24px;border-radius:50%;background:rgba(0,0,0,.6);border:2px solid #fff6;display:grid;place-items:center;font-weight:800;color:#111}
.c.on .coche{background:var(--or);border-color:var(--or)}
.c.on .coche::after{content:"✓"}
.rg{position:absolute;top:6px;left:6px;background:rgba(0,0,0,.72);color:var(--or);font-size:11px;font-weight:700;padding:2px 6px;border-radius:4px}
.badges{position:absolute;left:6px;bottom:6px;display:flex;flex-direction:column;gap:3px;align-items:flex-start}
.b{font-size:10px;font-weight:700;padding:2px 6px;border-radius:4px;background:rgba(0,0,0,.78)}
.b.neuve{color:var(--vert)}
.b.homo{color:var(--bleu)}
.b.sec{color:var(--pale)}
.b.manque{color:var(--rouge)}
.txt{padding:8px 9px 9px}
.nom{font-weight:700;font-size:14px}
.an{color:var(--pale);font-size:12px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.fav{display:flex;justify-content:space-between;align-items:center;margin-top:4px;font-size:12px}
.fav b{color:var(--or)}
.fav a{color:var(--pale);text-decoration:none;font-size:11px}
.fav a:hover{color:var(--texte)}
.vide{grid-column:1/-1;text-align:center;color:var(--pale);padding:60px 0}
footer{position:fixed;left:0;right:0;bottom:0;z-index:6;background:rgba(11,13,18,.97);border-top:1px solid var(--trait);padding:12px 20px;display:flex;gap:12px;align-items:center}
footer .n{font-weight:700}
footer .n b{color:var(--or);font-size:18px}
button{font:inherit;font-weight:700;border-radius:6px;padding:9px 14px;cursor:pointer;border:1px solid var(--trait);background:#1c2029;color:var(--texte)}
button.or{background:var(--or);color:#111;border-color:var(--or)}
button:disabled{opacity:.4;cursor:default}
.ok{color:var(--vert);font-size:12px}
</style>
</head>
<body>
<header>
  <h1>Candidats au <span>Rush</span></h1>
  <div class="sous">Personnages de Clash absents du Rush, triés par favoris MyAnimeList · ${candidats.length} candidats · généré le ${date} (<code>npm run rush:candidats</code>)</div>
  <div class="outils">
    <input type="search" id="q" placeholder="Chercher un nom ou une série…">
    <select id="serie"><option value="">Toutes les séries</option></select>
    <select id="tri">
      <option value="fav">Tri : popularité</option>
      <option value="serie">Tri : série</option>
      <option value="nom">Tri : nom</option>
    </select>
    <label class="bascule"><input type="checkbox" id="neuves"> Séries absentes du Rush</label>
    <label class="bascule"><input type="checkbox" id="principaux"> Rôles principaux</label>
    <label class="bascule"><input type="checkbox" id="choisis"> Ma sélection</label>
    <span class="compte" id="compte"></span>
  </div>
</header>
<main id="grille"></main>
<footer>
  <span class="n"><b id="nsel">0</b> sélectionné(s)</span>
  <button class="or" id="copier" disabled>Copier la sélection</button>
  <button id="vider" disabled>Tout décocher</button>
  <span class="ok" id="ok"></span>
</footer>
<script>
const C = ${json};
const CLEF = 'sm-rush-candidats';
let choisis = new Set();
try { choisis = new Set(JSON.parse(localStorage.getItem(CLEF) || '[]')); } catch (e) {}
const ech = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const fmt = (n) => n.toLocaleString('fr-FR');
const $ = (id) => document.getElementById(id);

const series = [...new Set(C.map((p) => p.anime))].sort((a, b) => a.localeCompare(b));
const nb = {}; C.forEach((p) => nb[p.anime] = (nb[p.anime] || 0) + 1);
$('serie').innerHTML += series.map((s) => '<option value="' + ech(s) + '">' + ech(s) + ' (' + nb[s] + ')</option>').join('');

function carte(p) {
  const badges = [];
  if (p.serieNeuve) badges.push('<span class="b neuve">Série neuve</span>');
  if (p.homonyme) badges.push('<span class="b homo" title="Déjà dans le Rush : ' + ech(p.homonyme.join(', ')) + '">Homonyme</span>');
  if (!p.principal) badges.push('<span class="b sec">Secondaire</span>');
  if (p.manque) badges.push('<span class="b manque">Image absente</span>');
  return '<div class="c' + (choisis.has(p.id) ? ' on' : '') + '" data-id="' + ech(p.id) + '">'
    + '<div class="ph"><img src="/rushpic/' + ech(p.img) + '" alt="" loading="lazy">'
    + '<span class="rg">#' + p.rang + '</span><span class="coche"></span>'
    + '<div class="badges">' + badges.join('') + '</div></div>'
    + '<div class="txt"><div class="nom">' + ech(p.nom) + '</div><div class="an">' + ech(p.anime) + '</div>'
    + '<div class="fav"><span><b>' + fmt(p.favoris) + '</b> ♥</span>'
    + (p.malId ? '<a href="https://myanimelist.net/character/' + p.malId + '" target="_blank" rel="noopener" onclick="event.stopPropagation()">MAL ↗</a>' : '')
    + '</div></div></div>';
}

function rendre() {
  const q = $('q').value.trim().toLowerCase();
  const s = $('serie').value, tri = $('tri').value;
  let L = C.filter((p) =>
    (!q || p.nom.toLowerCase().includes(q) || p.anime.toLowerCase().includes(q)) &&
    (!s || p.anime === s) &&
    (!$('neuves').checked || p.serieNeuve) &&
    (!$('principaux').checked || p.principal) &&
    (!$('choisis').checked || choisis.has(p.id)));
  if (tri === 'serie') L = L.slice().sort((a, b) => a.anime.localeCompare(b.anime) || b.favoris - a.favoris);
  else if (tri === 'nom') L = L.slice().sort((a, b) => a.nom.localeCompare(b.nom));
  $('grille').innerHTML = L.length ? L.map(carte).join('') : '<div class="vide">Aucun personnage ne correspond.</div>';
  $('compte').textContent = L.length + ' / ' + C.length + ' affichés';
  majPied();
}

function majPied() {
  $('nsel').textContent = choisis.size;
  $('copier').disabled = $('vider').disabled = !choisis.size;
  try { localStorage.setItem(CLEF, JSON.stringify([...choisis])); } catch (e) {}
}

$('grille').addEventListener('click', (e) => {
  const el = e.target.closest('.c'); if (!el) return;
  const id = el.dataset.id;
  if (choisis.has(id)) choisis.delete(id); else choisis.add(id);
  el.classList.toggle('on', choisis.has(id));
  majPied();
});
['q', 'serie', 'tri', 'neuves', 'principaux', 'choisis'].forEach((id) => $(id).addEventListener('input', rendre));

$('copier').addEventListener('click', async () => {
  const L = C.filter((p) => choisis.has(p.id));
  const txt = 'Nouveaux persos Rush (' + L.length + ') :\\n' + L.map((p) => '- ' + p.id + ' | ' + p.nom + ' | ' + p.anime + ' | ' + p.img).join('\\n');
  try { await navigator.clipboard.writeText(txt); $('ok').textContent = 'Copié — colle-le dans la conversation.'; }
  catch (e) { prompt('Copie ce texte :', txt); }
  setTimeout(() => $('ok').textContent = '', 3000);
});
$('vider').addEventListener('click', () => {
  if (!confirm('Décocher les ' + choisis.size + ' personnages ?')) return;
  choisis.clear(); rendre();
});
rendre();
</script>
</body>
</html>
`;

fs.writeFileSync(sortie, html);
console.log('✅ ' + candidats.length + ' candidats → ' + path.relative(racine, sortie));
console.log('   dont ' + candidats.filter((p) => p.serieNeuve).length + ' de séries absentes du Rush, '
    + candidats.filter((p) => p.homonyme).length + ' homonymes, '
    + candidats.filter((p) => p.manque).length + ' sans image.');
