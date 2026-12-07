// 📺 Bâtit la page qui liste TOUTES les séries de l'axe « Épisodes » de Clash,
// avec le nombre que le duel compare.
// Usage : node scripts/clash-page-episodes.js <racine du projet> <sortie.html>
//         npm run clash:episodes
//
// ⚠️ ELLE S'OUVRE PAR LE SERVEUR, PLUS EN `file://` :
//     http://localhost:7000/prototypes/clash-episodes
// Les jaquettes sont demandées en chemin ABSOLU (`/animepic/…`), parce que
// c'est là qu'`express.static('src/img')` les sert. En relatif, servie depuis
// /prototypes/, la page les chercherait sous /prototypes/src/img/.
//
// ⚠️ LA PAGE EST UN INSTANTANÉ, comme celle du casting : les données y sont
// écrites en dur au moment de la génération. À relancer après chaque retouche
// de `clash-episodes.json`, sinon elle montre les nombres d'avant sans rien
// dire. Le bandeau affiche la date de génération pour qu'on s'en aperçoive.
//
// 🔍 ELLE EXISTE POUR RELIRE LES NOMBRES, pas pour faire joli — c'est la seule
// façon de voir d'un coup d'œil qu'une série annonce 36 épisodes quand elle en
// a 48. D'où trois choses qui ne sont pas décoratives :
//   · le nombre est posé SUR la jaquette, parce qu'on reconnaît la série à son
//     image et qu'on veut le chiffre au même endroit que l'œil ;
//   · chaque carte est un LIEN VERS SA FICHE MAL — on vérifie en un clic au
//     lieu d'aller chercher l'identifiant à la main ;
//   · le titre MAL s'affiche sous le nom QUAND ILS DIFFÈRENT : c'est ce qui
//     révèle qu'on a relevé la mauvaise œuvre (une chaîne partie au milieu, un
//     film pris pour une suite). Identiques, il ne dirait rien.
const fs = require('fs');
const path = require('path');

const [, , racine, sortie] = process.argv;
if (!racine || !sortie) {
    console.error('Usage : node scripts/clash-page-episodes.js <racine> <sortie.html>');
    process.exit(1);
}

const S = JSON.parse(fs.readFileSync(path.join(racine, 'clash-episodes.json'), 'utf8'));

// ⚠️ LA MÊME FONCTION QUE LE SERVEUR (`identifiant` dans server-clash.js) :
// le fichier ne porte pas d'identifiant, il se fabrique depuis le nom des deux
// côtés. Un écart ici rendrait une carte sans image, et seulement sur les
// séries dont le nom porte une ponctuation — donc sans que rien ne le signale.
const identifiant = (nom) => String(nom).toLowerCase().normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

const surDisque = new Set(fs.readdirSync(path.join(racine, 'src', 'img', 'animepic')));
const manquantes = S.filter((s) => !surDisque.has(identifiant(s.nom) + '.webp'));

// Le rang par nombre d'épisodes : c'est l'axe comparé, donc le classement qui
// compte. Il se calcule sur une COPIE triée — trier `S` en place changerait
// l'ordre du fichier d'origine pour tout le reste du script.
const parEpisodes = [...S].sort((a, b) => b.episodes - a.episodes);
parEpisodes.forEach((s, i) => { s.rang = i + 1; });

const ech = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
const nb = (n) => Number(n || 0).toLocaleString('fr-FR').replace(/ | /g, ' ');
const annee = (d) => (d ? String(d).slice(0, 4) : '—');
// ⚠️ La notoriété s'écrit en COURT (« 2,8 M »), et c'est une mesure : au long,
// « 2 752 327 MEMBRES » faisait passer la ligne de méta sur deux lignes, les
// cartes n'avaient plus la même hauteur et la grille devenait un escalier.
const court = (n) => {
    const v = Number(n || 0);
    if (v >= 1000000) return (v / 1000000).toFixed(1).replace('.', ',') + ' M';
    if (v >= 1000) return Math.round(v / 1000) + ' k';
    return String(v);
};

const total = S.reduce((n, s) => n + s.episodes, 0);
const retouchees = S.filter((s) => s.corrige || s.eclateDe);
const enCours = S.filter((s) => s.enCours);

const cartes = parEpisodes.map((s) => {
    // Les trois drapeaux du fichier. Ils disent « ce nombre a été décidé », et
    // c'est exactement ce qu'on veut voir quand on relit : une valeur retouchée
    // à la main ne se vérifie pas de la même façon qu'un relevé brut.
    const puces = [];
    if (s.corrige) puces.push(`<b class="pu main" title="${ech(s.corrige)}">main</b>`);
    if (s.eclateDe) puces.push(`<b class="pu part" title="Éclatée de ${ech(s.eclateDe)}">à part</b>`);
    if (s.enCours) puces.push('<b class="pu cours" title="Encore en diffusion">en cours</b>');
    const titreDiff = s.titre && s.titre !== s.nom
        ? `<u class="ti">${ech(s.titre)}</u>` : '';
    return `
      <article class="c" data-n="${ech(s.nom.toLowerCase() + ' ' + (s.titre || '').toLowerCase())}"
               data-ep="${s.episodes}" data-me="${s.membres || 0}"
               data-no="${ech(s.nom.toLowerCase())}">
        <a class="lien" href="https://myanimelist.net/anime/${s.malId}" target="_blank"
           rel="noopener" title="Ouvrir la fiche MyAnimeList">
          <div class="ja"><img src="/animepic/${identifiant(s.nom)}.webp" alt="" loading="lazy"
               onerror="this.closest('.c').classList.add('casse')">
            <span class="ep"><b>${nb(s.episodes)}</b><i>ép.</i></span>
            <small class="rg">#${s.rang}</small></div>
          <h3>${ech(s.nom)}</h3></a>
        ${titreDiff}
        <div class="me">${s.saisons ? nb(s.saisons) + ' saison' + (s.saisons > 1 ? 's' : '') : 'saisons ?'}
          · ${annee(s.debut)} · ${court(s.membres)} membres</div>
        ${puces.length ? `<div class="pus">${puces.join('')}</div>` : ''}
      </article>`;
}).join('');

const html = `<!doctype html>
<html lang="fr"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>L'axe des épisodes</title>
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Bebas+Neue&family=Poppins:wght@400;600;700&family=Yuji+Syuku&display=swap" rel="stylesheet">
<style>
/* ⚠️ Aucun accent grave dans ce bloc : il est écrit DANS un gabarit de chaîne
   du générateur, un seul en sortirait et casserait le script. C'est arrivé
   deux fois sur la page du casting. */
:root{--fond:#0e0d0c;--encre:#d8342a;--vif:#ff6a3d;--papier:#f4eee1;--sourd:#8d857a;
      --cadre:rgba(244,238,225,.08);--or:#ffb43c}
*{box-sizing:border-box}
html,body{margin:0}
body{background:var(--fond);color:var(--papier);font:14px/1.5 Poppins,system-ui,sans-serif;
  background-image:radial-gradient(rgba(255,240,220,.035) 1px,transparent 1px);background-size:3px 3px;
  padding:0 20px 80px}
header{max-width:1400px;margin:0 auto;padding:40px 0 20px;display:flex;align-items:flex-end;
  gap:18px;flex-wrap:wrap}
.kj{font:54px/1 "Yuji Syuku",serif;color:var(--encre);opacity:.9}
h1{font:clamp(30px,4vw,46px)/1 "Bebas Neue",sans-serif;letter-spacing:.07em;margin:0}
.chif{color:var(--sourd);font-size:12px;letter-spacing:.14em;text-transform:uppercase}
.chif b{color:var(--papier)}
.note{width:100%;margin-top:6px;color:var(--sourd);font-size:12px;max-width:760px;
  letter-spacing:.01em;text-transform:none}
.alerte{width:100%;margin-top:8px;color:#ff6b6b;font-size:12px}
.barre{position:sticky;top:0;z-index:5;background:linear-gradient(180deg,var(--fond) 72%,transparent);
  padding:14px 0 16px;max-width:1400px;margin:0 auto;
  display:flex;gap:12px;align-items:center;flex-wrap:wrap}
input{flex:1 1 260px;max-width:420px;background:rgba(255,255,255,.04);border:1px solid var(--cadre);
  color:var(--papier);font:14px Poppins;padding:11px 15px;border-radius:3px;outline:none}
input:focus{border-color:var(--encre)}
.vues{display:flex;border:1px solid var(--cadre);border-radius:3px;overflow:hidden}
.vues button{background:none;border:0;color:var(--sourd);cursor:pointer;
  font:600 11px Poppins;letter-spacing:.14em;text-transform:uppercase;padding:11px 15px}
.vues button+button{border-left:1px solid var(--cadre)}
.vues button[aria-pressed="true"]{background:rgba(255,180,60,.14);color:#ffd089}
main{max-width:1400px;margin:0 auto;
  display:grid;grid-template-columns:repeat(auto-fill,minmax(168px,1fr));gap:26px 16px}
.c{margin:0;min-width:0}
.c.off{display:none}
.lien{text-decoration:none;color:inherit;display:block}
.ja{position:relative;aspect-ratio:400/600;background:#1a1613;overflow:hidden;border-radius:2px;
  box-shadow:0 2px 14px rgba(0,0,0,.5)}
.ja img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;
  filter:saturate(1.06) contrast(1.04)}
.c.casse .ja{box-shadow:inset 0 0 0 2px #ff6b6b}
/* 📺 LE NOMBRE EST POSÉ SUR LA JAQUETTE, et c'est tout l'objet de la page :
   on reconnaît la série à son image, le chiffre doit tomber sous le même
   regard. Le voile part du bas pour qu'il reste lisible sur un dessin clair ;
   les jaquettes portent leur logo en bas, d'où le coin DROIT. */
.ep{position:absolute;right:0;bottom:0;left:0;z-index:2;padding:26px 9px 7px;
  display:flex;align-items:baseline;justify-content:flex-end;gap:4px;
  background:linear-gradient(0deg,rgba(8,7,6,.94) 12%,rgba(8,7,6,.68) 55%,transparent)}
.ep b{font:34px/.82 "Bebas Neue",sans-serif;letter-spacing:.01em;color:#fff;
  font-variant-numeric:tabular-nums;text-shadow:0 2px 8px rgba(0,0,0,.8)}
.ep i{font:600 10px Poppins;font-style:normal;letter-spacing:.12em;text-transform:uppercase;
  color:var(--or)}
.rg{position:absolute;left:6px;top:5px;z-index:2;font:600 9px Poppins;letter-spacing:.08em;
  color:rgba(244,238,225,.72);background:rgba(8,7,6,.6);padding:2px 5px;border-radius:2px}
h3{font:19px/1.1 "Bebas Neue",sans-serif;letter-spacing:.03em;margin:8px 0 0;
  color:var(--papier);overflow-wrap:anywhere}
.lien:hover h3{color:var(--or)}
.lien:focus-visible{outline:2px solid var(--or);outline-offset:3px}
/* 🔍 Le titre MAL, et SEULEMENT quand il differe du nom affiche : c'est le
   signal qui dit qu'on a peut-etre releve la mauvaise oeuvre. */
.ti{display:block;font:400 10px Poppins;text-decoration:none;color:var(--sourd);
  margin-top:1px;overflow-wrap:anywhere}
.me{font:600 9px Poppins;letter-spacing:.07em;text-transform:uppercase;color:#5d564e;
  margin-top:3px}
.pus{display:flex;gap:4px;flex-wrap:wrap;margin-top:5px}
.pu{font:600 8px Poppins;letter-spacing:.11em;text-transform:uppercase;padding:2px 5px;
  border-radius:2px;cursor:help}
.pu.main{background:rgba(255,180,60,.16);color:#ffd089}
.pu.part{background:rgba(216,52,42,.2);color:#ff9a8f}
.pu.cours{background:rgba(120,200,255,.14);color:#9fd4ff}
.vide{color:var(--sourd);padding:30px 0;grid-column:1/-1}
/* 📱 ⚠️ DEUX COLONNES SUR TELEPHONE, ET IL S EN FALLAIT DE DEUX PIXELS.
   A 390 px, le rembourrage de 20 px laissait 350 px utiles ; deux colonnes de
   168 plus 16 de jour en demandent 352. La grille retombait donc a UNE
   colonne, c est-a-dire une jaquette plein ecran par serie — inutilisable
   pour relire cent cinquante et un nombres. Le rembourrage descend a 12 px et
   le pas a 150 : deux colonnes de 176, et le nombre reste lisible. */
@media (max-width:620px){
  body{padding:0 12px 60px}
  main{grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:20px 12px}
  header{padding:26px 0 14px;gap:12px}
  .kj{font-size:40px}
  .note{font-size:11.5px}
  .ep b{font-size:30px}
}
@media (prefers-reduced-motion:reduce){*{animation:none!important;transition:none!important}}
</style></head>
<body>
<header>
  <div class="kj" aria-hidden="true">話</div>
  <h1>L'axe des épisodes</h1>
  <div class="chif"><b>${S.length}</b> séries · <b>${nb(total)}</b> épisodes en tout ·
    de <b>${nb(parEpisodes[parEpisodes.length - 1].episodes)}</b> à
    <b>${nb(parEpisodes[0].episodes)}</b> · généré le ${new Date().toISOString().slice(0, 10)}</div>
  <div class="note">Le nombre compte <b>toute la franchise</b> — saisons et suites TV, jamais les
    films ni les OVA. C'est le chiffre qu'un joueur a en tête. Chaque carte ouvre sa fiche
    MyAnimeList : <b>${retouchees.length}</b> entrée(s) ont été tranchées à la main,
    <b>${enCours.length}</b> série(s) sont encore en diffusion.</div>
  ${manquantes.length ? `<div class="alerte">⚠️ ${manquantes.length} jaquette(s) manquante(s) sur le disque : ${manquantes.slice(0, 6).map((s) => ech(s.nom)).join(', ')}</div>` : ''}
</header>
<div class="barre"><input id="q" type="search" placeholder="Filtrer par série…"
  autocomplete="off" aria-label="Filtrer">
  <div class="vues" role="group" aria-label="Tri">
    <button id="t-ep" aria-pressed="true">Épisodes</button>
    <button id="t-nom" aria-pressed="false">A → Z</button>
    <button id="t-me" aria-pressed="false">Notoriété</button>
  </div></div>
<main id="m">${cartes}
  <p class="vide" id="vide" hidden>Rien ne correspond.</p>
</main>
<script>
// ⚠️ Pas d accent grave dans ce bloc : il est ecrit DANS un gabarit de chaine
// du generateur, un seul en sortirait et casserait le script.
//
// Le tri REORDONNE les noeuds, il ne les recree pas : les jaquettes sont deja
// dans la page, les refabriquer les retelechargerait a chaque clic.
var q = document.getElementById('q'), vide = document.getElementById('vide');
var main = document.getElementById('m');
var cartes = [].slice.call(document.querySelectorAll('.c'));
var boutons = { ep: document.getElementById('t-ep'), nom: document.getElementById('t-nom'),
                me: document.getElementById('t-me') };

function filtrer() {
  var t = q.value.trim().toLowerCase(), rien = true;
  cartes.forEach(function (c) {
    var va = !t || c.dataset.n.indexOf(t) !== -1;
    c.classList.toggle('off', !va);
    if (va) rien = false;
  });
  vide.hidden = !rien;
}

function trier(clef) {
  var ordre = cartes.slice().sort(function (a, b) {
    if (clef === 'nom') return a.dataset.no < b.dataset.no ? -1 : 1;
    if (clef === 'me') return (+b.dataset.me) - (+a.dataset.me);
    return (+b.dataset.ep) - (+a.dataset.ep);
  });
  // Un seul fragment : cent-cinquante appendChild de suite font autant de
  // recalculs de mise en page.
  var f = document.createDocumentFragment();
  ordre.forEach(function (c) { f.appendChild(c); });
  main.insertBefore(f, vide);
  Object.keys(boutons).forEach(function (k) {
    boutons[k].setAttribute('aria-pressed', String(k === clef));
  });
  // ⚠️ L adresse suit le tri : c est ce qui le rend partageable, et ce qui
  // fait qu un rechargement ne ramene pas l ordre par defaut.
  if (history.replaceState) {
    history.replaceState(null, '', clef === 'ep' ? location.pathname : '#' + clef);
  }
}

q.addEventListener('input', filtrer);
Object.keys(boutons).forEach(function (k) {
  boutons[k].addEventListener('click', function () { trier(k); });
});
if (location.hash === '#nom' || location.hash === '#me') trier(location.hash.slice(1));
</script>
</body></html>
`;

fs.writeFileSync(path.join(racine, sortie), html);
console.log(`${S.length} séries, ${nb(total)} épisodes → ${sortie}`);
console.log(`   la plus longue : ${parEpisodes[0].nom} (${nb(parEpisodes[0].episodes)})`);
console.log(`   la plus courte : ${parEpisodes[parEpisodes.length - 1].nom} `
          + `(${nb(parEpisodes[parEpisodes.length - 1].episodes)})`);
if (manquantes.length) {
    console.log(`⚠️ ${manquantes.length} jaquette(s) absente(s) du disque :`);
    manquantes.forEach((s) => console.log(`   ${s.nom} → ${identifiant(s.nom)}.webp`));
}
const orphelines = [...surDisque].filter((n) => /\.webp$/i.test(n))
    .filter((n) => !S.some((s) => identifiant(s.nom) + '.webp' === n));
if (orphelines.length) {
    console.log(`⚠️ ${orphelines.length} jaquette(s) que le fichier ne cite pas : `
              + orphelines.join(', '));
}
