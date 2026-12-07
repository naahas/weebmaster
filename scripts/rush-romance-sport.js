// 💘⚽ Bâtit la page des CANDIDATS AUX FILTRES ROMANCE ET SPORT du Rush : les
// personnages les plus aimés d'AniList dont la série porte le genre Romance
// (ou Sports) et qui ne sont pas encore dans rushdata.json. On coche, on copie,
// on recolle la sélection dans la conversation.
//
// Usage : node scripts/rush-romance-sport.js [combien=100] [dossier-données]
//         npm run rush:romance-sport
// Ouvrir : http://localhost:7000/prototypes-rush-romance-sport.html
//
// ⚠️ LA SOURCE VIT HORS DU DÉPÔT : l'export AniList de
// ~/Documents/ShonenMaster/data (characters-full.jsonl, media-full.jsonl),
// le même que celui du Manganime. Sans lui, le script s'arrête.
//
// ⚠️ C'EST UN INSTANTANÉ, comme rush:candidats : à relancer après un ajout au
// Rush, sinon la page repropose ce qui vient d'entrer.
//
// ⚠️ LE RAPPROCHEMENT avec le Rush exige le NOM ET LA SÉRIE : « Kaori » de
// Your Lie in April est déjà là, une autre Kaori ailleurs ne l'est pas. Le nom
// seul écarterait des inconnus ; la série seule écarterait toute la série.
// Une correspondance de nom dans une AUTRE série sort avec un badge
// « Homonyme » : dans le Rush, le nom tapé est la réponse.
//
// ⚠️ PLAFOND PAR SÉRIE (6) : triés aux seuls favoris, les cent premiers de la
// romance tombaient presque tous dans cinq séries. Le plafond porte sur ce
// qu'on PROPOSE, pas sur ce qu'on peut ajouter.
//
// Les images sont celles d'AniList, demandées en direct : c'est une page de
// travail. Celles qu'on retient seront téléchargées et servies sous jeton.
const fs = require('fs');
const path = require('path');
const os = require('os');

const RACINE = path.join(__dirname, '..');
const COMBIEN = Number(process.argv[2]) || 100;
const DATA = process.argv[3] || path.join(os.homedir(), 'Documents', 'ShonenMaster', 'data');
const PAR_SERIE = 6;
const POPULARITE_MIN = 40000;

const sortie = path.join(RACINE, 'src', 'html', 'prototypes-rush-romance-sport.html');

for (const f of ['characters-full.jsonl', 'media-full.jsonl']) {
    if (!fs.existsSync(path.join(DATA, f))) { console.error('❌ Introuvable : ' + path.join(DATA, f)); process.exit(1); }
}
const lignes = (f) => fs.readFileSync(path.join(DATA, f), 'utf8').split('\n').filter(Boolean);
const norm = (s) => String(s || '').toLowerCase().normalize('NFD').replace(/[^a-z0-9]/g, '');

const rush = JSON.parse(fs.readFileSync(path.join(RACINE, 'rushdata.json'), 'utf8')).personnages;
// nom normalisé → séries du Rush qui le portent
const nomsRush = new Map();
for (const p of rush) for (const n of [p.nom, ...(p.alias || [])]) {
    const k = norm(n); if (!k) continue;
    if (!nomsRush.has(k)) nomsRush.set(k, []);
    nomsRush.get(k).push(p.anime);
}
const seriesFiltre = { romance: new Set(), sport: new Set() };
for (const p of rush) for (const f of p.filtres || []) if (seriesFiltre[f]) seriesFiltre[f].add(p.anime);

// Le vivier de séries. ⚠️ UN PERSONNAGE EST RATTACHÉ À SA SÉRIE LA PLUS CONNUE,
// TOUS GENRES CONFONDUS, et c'est elle qui doit porter le genre. Au premier jet
// il suffisait qu'UNE de ses œuvres le porte : Kurisu entrait par le film de
// Steins;Gate, Pochita par celui de Chainsaw Man — des films classés Romance
// dont la série ne l'est pas. Puis on REMONTE AUX PRÉQUELLES : sans ça, Haikyuu
// comptait comme quatre séries (saison 2, 3, « To the Top »…) et le plafond
// par série ne plafonnait rien.
const tous = new Map();
for (const l of lignes('media-full.jsonl')) {
    const m = JSON.parse(l);
    if (m.type !== 'ANIME') continue;
    tous.set(m.id, m);
}
const racine = (m) => {
    const vus = new Set();
    let r = m;
    for (;;) {
        vus.add(r.id);
        const p = (r.prequels || []).map((x) => tous.get(typeof x === 'object' ? x.id : x)).filter((x) => x && !vus.has(x.id));
        if (!p.length) return r;
        r = p.sort((x, y) => (x.year || 9999) - (y.year || 9999))[0];
    }
};
const genreDe = (m) => {
    const g = m.genres || [];
    if (g.includes('Hentai')) return null;
    return g.includes('Sports') ? 'sport' : g.includes('Romance') ? 'romance' : null;
};
const fiche = (m) => ({ titre: m.title || m.romaji, romaji: m.romaji,
    cles: [m.title, m.romaji, ...(m.aliases || [])].map(norm).filter(Boolean) });

const parGenre = { romance: [], sport: [] };
for (const l of lignes('characters-full.jsonl')) {
    if (!l.includes('"role":"MAIN"') && !l.includes('"role":"SUPPORTING"')) continue;
    const c = JSON.parse(l);
    if (!c.image || /default.jpg$/.test(c.image) || !c.favourites) continue;
    const ms = (c.media || []).filter((x) => x.role !== 'BACKGROUND' && tous.has(x.id)).map((x) => tous.get(x.id));
    if (!ms.length) continue;
    const top = ms.sort((a, b) => (b.popularity || 0) - (a.popularity || 0))[0];
    if ((top.popularity || 0) < POPULARITE_MIN) continue;
    const genre = genreDe(top);
    if (!genre) continue;
    // ⚠️ La racine ne sert qu'à REGROUPER : affichée, elle donnait parfois un
    // film d'avant-série (« Kizumonogatari » pour Senjougahara). On montre la
    // série la plus connue, on compte par franchise.
    const serie = fiche(top), groupe = racine(top).id;
    const toutes = ms.map(fiche).concat([serie]);
    const noms = [c.name, c.first, c.last, ...(c.aliases || [])].map(norm).filter(Boolean);
    // Déjà au Rush ? Même nom ET une de ses séries qui correspond.
    let present = false; const homonymes = new Set();
    for (const n of noms) for (const a of nomsRush.get(n) || []) {
        const ka = norm(a);
        if (toutes.some((m) => m.cles.some((k) => k.includes(ka) || ka.includes(k)))) present = true;
        else homonymes.add(a);
    }
    if (present) continue;
    parGenre[genre].push({
        id: c.id, nom: c.name, natif: c.native || '', favoris: c.favourites,
        serie: serie.titre, groupe, romaji: serie.romaji !== serie.titre ? serie.romaji : '', cles: serie.cles,
        img: c.image.replace('/medium/', '/large/'),
        homonyme: [...homonymes],
    });
}

const choisir = (L, genre) => {
    const pris = [], parSerie = {};
    for (const p of L.sort((a, b) => b.favoris - a.favoris)) {
        if ((parSerie[p.groupe] || 0) >= PAR_SERIE) continue;
        parSerie[p.groupe] = (parSerie[p.groupe] || 0) + 1;
        pris.push({ ...p, genre, rang: pris.length + 1, serieNeuve: ![...seriesFiltre[genre]].some((s) => p.cles.some((k) => k.includes(norm(s)) || norm(s).includes(k))) });
        if (pris.length >= COMBIEN) break;
    }
    return pris;
};
const C = [...choisir(parGenre.romance, 'romance'), ...choisir(parGenre.sport, 'sport')];
console.log('💘 Romance : ' + C.filter((p) => p.genre === 'romance').length + ' · ⚽ Sport : ' + C.filter((p) => p.genre === 'sport').length);

const date = new Date().toISOString().slice(0, 10);
const json = JSON.stringify(C.map(({ cles, groupe, ...p }) => p)).replace(/</g, '\\u003c');

const html = `<!DOCTYPE html>
<html lang="fr">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Rush — candidats Romance et Sport</title>
<style>
:root{--nuit:#0b0d12;--carte:#151821;--trait:#2a2f3c;--or:#ffc94a;--texte:#ece6d6;--pale:#8b8fa0;--vert:#4ade80;--rose:#ff7ab6;--bleu:#60a5fa}
*{box-sizing:border-box}
body{margin:0;background:var(--nuit);color:var(--texte);font:14px/1.4 system-ui,sans-serif;padding-bottom:90px}
header{position:sticky;top:0;z-index:5;background:rgba(11,13,18,.96);backdrop-filter:blur(6px);border-bottom:1px solid var(--trait);padding:14px 20px}
h1{margin:0 0 4px;font-size:20px}
h1 span{color:var(--or)}
.sous{color:var(--pale);font-size:12px}
.outils{display:flex;flex-wrap:wrap;gap:10px;margin-top:12px;align-items:center}
.onglet{background:#1c2029;border:1px solid var(--trait);color:var(--pale);padding:8px 14px;border-radius:6px;font:inherit;font-weight:700;cursor:pointer}
.onglet.on{color:#111;background:var(--or);border-color:var(--or)}
.onglet small{font-weight:600;opacity:.75}
input[type=search]{background:#1c2029;border:1px solid var(--trait);color:var(--texte);padding:8px 10px;border-radius:6px;font:inherit;width:240px}
label.bascule{display:flex;gap:6px;align-items:center;color:var(--pale);cursor:pointer;user-select:none}
.compte{margin-left:auto;color:var(--pale)}
main{display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:14px;padding:18px 20px}
.c{position:relative;background:var(--carte);border:2px solid var(--trait);border-radius:8px;overflow:hidden;cursor:pointer;transition:border-color .12s,transform .12s}
.c:hover{transform:translateY(-2px);border-color:#4a5162}
.c.on{border-color:var(--or);box-shadow:0 0 0 2px rgba(255,201,74,.25)}
.ph{position:relative;aspect-ratio:230/345;background:#0e1016}
.ph img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover}
.coche{position:absolute;top:6px;right:6px;width:24px;height:24px;border-radius:50%;background:rgba(0,0,0,.6);border:2px solid #fff6;display:grid;place-items:center;font-weight:800;color:#111}
.c.on .coche{background:var(--or);border-color:var(--or)}
.c.on .coche::after{content:"✓"}
.rg{position:absolute;top:6px;left:6px;background:rgba(0,0,0,.72);color:var(--or);font-size:11px;font-weight:700;padding:2px 6px;border-radius:4px}
.badges{position:absolute;left:6px;bottom:6px;display:flex;flex-direction:column;gap:3px;align-items:flex-start}
.b{font-size:10px;font-weight:700;padding:2px 6px;border-radius:4px;background:rgba(0,0,0,.78)}
.b.neuve{color:var(--vert)}
.b.homo{color:var(--bleu)}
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
  <h1>Rush — candidats <span>Romance</span> et <span>Sport</span></h1>
  <div class="sous">Les plus aimés d'AniList absents du Rush, ${PAR_SERIE} par série au plus · généré le ${date} (<code>npm run rush:romance-sport</code>)</div>
  <div class="outils">
    <button class="onglet on" data-g="romance">💘 Romance <small id="n-romance"></small></button>
    <button class="onglet" data-g="sport">⚽ Sport <small id="n-sport"></small></button>
    <input type="search" id="q" placeholder="Chercher un nom ou une série…">
    <label class="bascule"><input type="checkbox" id="neuves"> Séries absentes du filtre</label>
    <label class="bascule"><input type="checkbox" id="choisis"> Ma sélection</label>
    <span class="compte" id="compte"></span>
  </div>
</header>
<main id="grille"></main>
<footer>
  <span class="n"><b id="nsel">0</b> sélectionné(s) <small id="detail" style="color:var(--pale);font-weight:600"></small></span>
  <button class="or" id="copier" disabled>Copier la sélection</button>
  <button id="vider" disabled>Tout décocher</button>
  <span class="ok" id="ok"></span>
</footer>
<script>
const C = ${json};
const CLEF = 'sm-rush-romance-sport';
let choisis = new Set(), genre = 'romance';
try { choisis = new Set(JSON.parse(localStorage.getItem(CLEF) || '[]')); } catch (e) {}
const ech = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const fmt = (n) => n.toLocaleString('fr-FR');
const $ = (id) => document.getElementById(id);
const cle = (p) => p.genre + ':' + p.id;

function carte(p) {
  const badges = [];
  if (p.serieNeuve) badges.push('<span class="b neuve">Série neuve</span>');
  if (p.homonyme.length) badges.push('<span class="b homo" title="Même nom déjà au Rush : ' + ech(p.homonyme.join(', ')) + '">Homonyme</span>');
  return '<div class="c' + (choisis.has(cle(p)) ? ' on' : '') + '" data-k="' + ech(cle(p)) + '">'
    + '<div class="ph"><img src="' + ech(p.img) + '" alt="" loading="lazy" referrerpolicy="no-referrer">'
    + '<span class="rg">#' + p.rang + '</span><span class="coche"></span>'
    + '<div class="badges">' + badges.join('') + '</div></div>'
    + '<div class="txt"><div class="nom">' + ech(p.nom) + '</div><div class="an" title="' + ech(p.romaji) + '">' + ech(p.serie) + '</div>'
    + '<div class="fav"><span><b>' + fmt(p.favoris) + '</b> ♥</span>'
    + '<a href="https://anilist.co/character/' + p.id + '" target="_blank" rel="noopener" onclick="event.stopPropagation()">AniList ↗</a>'
    + '</div></div></div>';
}

function rendre() {
  const q = $('q').value.trim().toLowerCase();
  const G = C.filter((p) => p.genre === genre);
  const L = G.filter((p) =>
    (!q || p.nom.toLowerCase().includes(q) || p.serie.toLowerCase().includes(q) || p.romaji.toLowerCase().includes(q)) &&
    (!$('neuves').checked || p.serieNeuve) &&
    (!$('choisis').checked || choisis.has(cle(p))));
  $('grille').innerHTML = L.length ? L.map(carte).join('') : '<div class="vide">Aucun personnage ne correspond.</div>';
  $('compte').textContent = L.length + ' / ' + G.length + ' affichés';
  majPied();
}

function majPied() {
  const r = C.filter((p) => p.genre === 'romance' && choisis.has(cle(p))).length;
  const s = C.filter((p) => p.genre === 'sport' && choisis.has(cle(p))).length;
  $('nsel').textContent = r + s;
  $('detail').textContent = '(' + r + ' romance · ' + s + ' sport)';
  $('n-romance').textContent = r ? '· ' + r : '';
  $('n-sport').textContent = s ? '· ' + s : '';
  $('copier').disabled = $('vider').disabled = !(r + s);
  try { localStorage.setItem(CLEF, JSON.stringify([...choisis])); } catch (e) {}
}

document.querySelectorAll('.onglet').forEach((b) => b.addEventListener('click', () => {
  genre = b.dataset.g;
  document.querySelectorAll('.onglet').forEach((x) => x.classList.toggle('on', x === b));
  rendre();
}));
$('grille').addEventListener('click', (e) => {
  const el = e.target.closest('.c'); if (!el) return;
  const k = el.dataset.k;
  if (choisis.has(k)) choisis.delete(k); else choisis.add(k);
  el.classList.toggle('on', choisis.has(k));
  majPied();
});
['q', 'neuves', 'choisis'].forEach((id) => $(id).addEventListener('input', rendre));

$('copier').addEventListener('click', async () => {
  const L = C.filter((p) => choisis.has(cle(p)));
  const txt = 'Rush, nouveaux persos Romance/Sport (' + L.length + ') :\\n'
    + L.map((p) => '- ' + p.genre + ' | ' + p.nom + ' | ' + p.serie + ' | anilist ' + p.id).join('\\n');
  try { await navigator.clipboard.writeText(txt); $('ok').textContent = 'Copié — colle-le dans la conversation.'; }
  catch (e) { prompt('Copie ce texte :', txt); }
  setTimeout(() => $('ok').textContent = '', 4000);
});
$('vider').addEventListener('click', () => {
  if (!confirm('Tout décocher (romance et sport) ?')) return;
  choisis.clear(); rendre();
});
rendre();
</script>
</body>
</html>
`;
fs.writeFileSync(sortie, html);
console.log('✅ ' + path.relative(RACINE, sortie) + ' — http://localhost:7000/prototypes-rush-romance-sport.html');
