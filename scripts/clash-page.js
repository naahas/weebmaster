// ⚔️ Bâtit la page qui liste TOUS les personnages de Clash, par série.
// Usage : node scripts/clash-page.js <racine du projet> <sortie.html>
//         npm run clash:page
//
// ⚠️ ELLE S'OUVRE PAR LE SERVEUR, PLUS EN `file://` :
//     http://localhost:7000/prototypes/clash-personnages
// Les portraits sont demandés en chemin ABSOLU (`/rushpic/…`), parce que
// c'est là qu'`express.static('src/img')` les sert. En relatif, servie depuis
// /prototypes/, la page les chercherait sous /prototypes/src/img/.
//
// ⚠️ LA PAGE EST UN INSTANTANÉ : les données y sont écrites en dur au moment
// de la génération. À relancer après chaque ajout de personnages, sinon elle
// montre le casting d'avant sans rien dire. Le bandeau affiche la date de
// génération pour qu'on s'en aperçoive.
//
// 🦸 DEUX VUES, ET LA SECONDE S'OUVRE PAR L'ADRESSE : `#heros` donne
//     http://localhost:7000/prototypes/clash-personnages#heros
// c'est-à-dire le vivier du filtre « Protagonistes », et rien d'autre.
// ⚠️ La vue par défaut reste le casting ENTIER : c'est ce que la page
// annonce depuis toujours, et c'est aussi la seule qui permette de JUGER le
// filtre — on y voit le héros retenu À CÔTÉ de ceux qu'il a écartés, ce que
// la liste des 180 seule ne montre pas.
const fs = require('fs');
const path = require('path');

const [, , racine, sortie] = process.argv;
if (!racine || !sortie) {
    console.error('Usage : node scripts/clash-page.js <racine> <sortie.html>');
    process.exit(1);
}

const data = JSON.parse(fs.readFileSync(path.join(racine, 'clash-favoris.json'), 'utf8'));
const P = data.personnages;

// Les fichiers réellement présents : on veut voir tout de suite si une entrée
// pointe vers une image absente.
const surDisque = new Set(fs.readdirSync(path.join(racine, 'src', 'img', 'rushpic')));
const manquantes = P.filter((p) => !surDisque.has(p.img));

// Le rang GLOBAL de chaque personnage : c'est lui qui dit s'il sortira
// souvent. Le tableau arrive déjà trié par favoris décroissants.
P.forEach((p, i) => { p.rang = i + 1; });

const parSerie = new Map();
for (const p of P) {
    if (!parSerie.has(p.anime)) parSerie.set(p.anime, []);
    parSerie.get(p.anime).push(p);
}
// Les séries les mieux fournies d'abord ; à égalité, celle dont le plus aimé
// l'est le plus. ⚠️ Trier par nom mettrait « 86 » et « Akame ga Kill » en
// tête de page, c'est-à-dire ce qu'on consulte le moins.
const series = [...parSerie.entries()].sort((a, b) =>
    b[1].length - a[1].length || a[1][0].favoris - b[1][0].favoris * -1);

const ech = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
const nb = (n) => n.toLocaleString('fr-FR').replace(/ | /g, ' ');

// 🦸 Le vivier du filtre « Protagonistes » : `principal` ne vaut JAMAIS
// `false`, il est absent. Un `=== true` plutôt qu'un test de vérité, pour que
// l'absence et le faux ne se mettent pas à vouloir dire deux choses.
const heros = P.filter((p) => p.principal === true);

const vignettes = (l) => l.map((p) => `
      <figure class="p${p.principal === true ? ' hero' : ''}"
              data-n="${ech((p.nom + ' ' + p.anime).toLowerCase())}">
        <div class="ph"><img src="/rushpic/${ech(p.img)}" alt="" loading="lazy"
             onerror="this.closest('.p').classList.add('casse')">
          ${p.principal === true ? '<b class="ht" title="Protagoniste">★</b>' : ''}</div>
        <figcaption><b>${ech(p.nom)}</b><u class="se">${ech(p.anime)}</u>
          <i>${nb(p.favoris)} fav</i><small>#${p.rang}</small></figcaption>
      </figure>`).join('');

const blocs = series.map(([nom, l]) => {
    const h = l.filter((p) => p.principal === true);
    return `
    <section class="s" data-s="${ech(nom.toLowerCase())}" data-h="${h.length}">
      <h2>${ech(nom)}<span>${l.length} perso${l.length > 1 ? 's' : ''}</span>
        <em>le plus aimé : ${nb(l[0].favoris)}</em>
        <u>${h.length ? '★ ' + h.map((p) => ech(p.nom)).join(', ') : 'aucun protagoniste'}</u></h2>
      <div class="g">${vignettes(l)}</div>
    </section>`;
}).join('');

const html = `<!doctype html>
<html lang="fr"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Le casting de Clash</title>
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Bebas+Neue&family=Poppins:wght@400;600;700&family=Yuji+Syuku&display=swap" rel="stylesheet">
<style>
:root{--fond:#0e0d0c;--encre:#d8342a;--vif:#ff6a3d;--papier:#f4eee1;--sourd:#8d857a;
      --cadre:rgba(244,238,225,.08)}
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
.alerte{width:100%;margin-top:8px;color:#ff6b6b;font-size:12px}
.barre{position:sticky;top:0;z-index:5;background:linear-gradient(180deg,var(--fond) 72%,transparent);
  padding:14px 0 16px;max-width:1400px;margin:0 auto}
.barre{display:flex;gap:12px;align-items:center;flex-wrap:wrap}
input{flex:1 1 280px;max-width:460px;background:rgba(255,255,255,.04);border:1px solid var(--cadre);
  color:var(--papier);font:14px Poppins;padding:11px 15px;border-radius:3px;outline:none}
input:focus{border-color:var(--encre)}
.vues{display:flex;border:1px solid var(--cadre);border-radius:3px;overflow:hidden}
.vues button{background:none;border:0;color:var(--sourd);cursor:pointer;
  font:600 11px Poppins;letter-spacing:.14em;text-transform:uppercase;padding:11px 16px}
.vues button+button{border-left:1px solid var(--cadre)}
.vues button[aria-pressed="true"]{background:rgba(255,180,60,.14);color:#ffd089}
main{max-width:1400px;margin:0 auto}
.s{margin:0 0 34px;border-top:1px solid var(--cadre);padding-top:16px}
.s.off{display:none}
h2{font:26px/1 "Bebas Neue",sans-serif;letter-spacing:.05em;margin:0 0 14px;
  display:flex;align-items:baseline;gap:12px;flex-wrap:wrap}
h2 span{font:600 10px Poppins;letter-spacing:.2em;text-transform:uppercase;color:var(--encre)}
h2 em{font:400 10px Poppins;font-style:normal;letter-spacing:.14em;text-transform:uppercase;color:var(--sourd)}
h2 u{font:600 10px Poppins;text-decoration:none;letter-spacing:.1em;text-transform:uppercase;
  color:#ffd089;margin-left:auto}
/* ⚠️ En vue « protagonistes » ce rappel ne sert plus à rien : il répète
   exactement les vignettes restées à l'écran. */
main.heros h2 u{display:none}
.g{display:grid;grid-template-columns:repeat(auto-fill,minmax(118px,1fr));gap:16px 14px}
.p{margin:0}
.p.off{display:none}
.ph{position:relative;aspect-ratio:225/350;background:#1a1613;overflow:hidden;
  clip-path:polygon(2% 1%,20% 0,45% 1.6%,70% 0,98% 1.2%,100% 20%,98.8% 45%,100% 70%,
    98.4% 99%,75% 100%,50% 98.4%,25% 100%,1.2% 99%,0 75%,1.6% 50%,0 25%)}
.ph img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;
  filter:saturate(1.1) contrast(1.06)}
.p.casse .ph{box-shadow:inset 0 0 0 2px #ff6b6b}
/* 🦸 Le protagoniste : un liseré doré et une étoile au coin.
   ⚠️ Le liseré est une ombre INTÉRIEURE, pas une bordure : la vignette porte
   un clip-path aux bords déchirés, et une bordure serait découpée avec. */
.p.hero .ph{box-shadow:inset 0 0 0 3px #ffb43c,0 0 18px rgba(255,180,60,.35)}
.ht{position:absolute;right:5px;top:3px;z-index:2;font:13px/1 Poppins;color:#ffb43c;
  text-shadow:0 1px 3px #000,0 0 8px rgba(0,0,0,.9)}
main.heros .p:not(.hero){display:none}
/* ⚠️ EN VUE PROTAGONISTES, LES SECTIONS S'EFFACENT ET TOUT RETOMBE DANS UNE
   SEULE GRILLE. Gardées, elles donnaient 154 rangées d'UNE vignette, soit
   cinquante mille pixels de défilement pour 180 cartes — vu au rendu. Le
   « display: contents » fait remonter les figures jusqu'à « main », qui
   devient la grille : une seule écriture du DOM, deux mises en page.
   ⚠️ Aucun accent grave dans ce bloc : il est écrit DANS un gabarit de
   chaîne du générateur, un seul en sortirait et casserait le script.
   ⚠️ Et la série repasse alors DANS la légende : sans son titre de section,
   plus rien ne dirait d'où sort le personnage. */
main.heros{display:grid;grid-template-columns:repeat(auto-fill,minmax(118px,1fr));gap:20px 14px}
main.heros .s,main.heros .g{display:contents}
main.heros .s>h2{display:none}
main.heros .s.off,main.heros .s[data-h="0"]{display:none}
main.heros #vide{grid-column:1/-1}
figcaption .se{display:none}
main.heros figcaption .se{display:block;font:600 9px Poppins;text-decoration:none;
  letter-spacing:.09em;text-transform:uppercase;color:var(--sourd)}
figcaption{margin-top:6px;text-align:center;display:flex;flex-direction:column;gap:1px}
figcaption b{font:17px/1.1 "Bebas Neue",sans-serif;letter-spacing:.02em;color:var(--papier)}
figcaption i{font:600 10px Poppins;font-style:normal;color:var(--vif);font-variant-numeric:tabular-nums}
figcaption small{font:600 9px Poppins;letter-spacing:.1em;color:#5d564e}
.vide{color:var(--sourd);padding:30px 0}
@media (prefers-reduced-motion:reduce){*{animation:none!important;transition:none!important}}
</style></head>
<body>
<header>
  <div class="kj" aria-hidden="true">比</div>
  <h1>Le casting de Clash</h1>
  <div class="chif"><b>${P.length}</b> personnages · <b>${series.length}</b> séries ·
    <b>${heros.length}</b> protagonistes · généré le ${new Date().toISOString().slice(0, 10)}</div>
  ${manquantes.length ? `<div class="alerte">⚠️ ${manquantes.length} portrait(s) manquant(s) sur le disque : ${manquantes.slice(0, 6).map((p) => ech(p.nom)).join(', ')}</div>` : ''}
</header>
<div class="barre"><input id="q" type="search" placeholder="Filtrer par série ou par personnage…"
  autocomplete="off" aria-label="Filtrer">
  <div class="vues" role="group" aria-label="Vue">
    <button id="v-tout" aria-pressed="true">Tout le casting</button>
    <button id="v-heros" aria-pressed="false">★ Protagonistes</button>
  </div></div>
<main id="m">${blocs}
  <p class="vide" id="vide" hidden>Rien ne correspond.</p>
</main>
<script>
// Un filtre qui cache les vignettes ET les sections devenues vides : laisser
// un titre de serie sans personne dessous se lit comme un bug d affichage.
// ⚠️ LA RECHERCHE ET LA VUE SE COMBINENT, elles ne se remplacent pas : en vue
// « protagonistes », chercher « naruto » doit rendre Naruto seul, pas les
// cinquante-six entrees de la serie. D ou UNE fonction qui applique les deux,
// et jamais deux ecouteurs qui se marcheraient dessus.
var q = document.getElementById('q'), vide = document.getElementById('vide');
var main = document.getElementById('m');
var bTout = document.getElementById('v-tout'), bHeros = document.getElementById('v-heros');
var sections = [].slice.call(document.querySelectorAll('.s'));
var seulsHeros = false;

function appliquer() {
  var t = q.value.trim().toLowerCase(), rien = true;
  sections.forEach(function (s) {
    var serieVa = !t || s.dataset.s.indexOf(t) !== -1, un = false;
    [].slice.call(s.querySelectorAll('.p')).forEach(function (p) {
      var va = (serieVa || p.dataset.n.indexOf(t) !== -1)
            && (!seulsHeros || p.classList.contains('hero'));
      p.classList.toggle('off', !va);
      if (va) un = true;
    });
    s.classList.toggle('off', !un);
    if (un) rien = false;
  });
  vide.hidden = !rien;
}

function vue(h) {
  seulsHeros = h;
  main.classList.toggle('heros', h);
  bTout.setAttribute('aria-pressed', String(!h));
  bHeros.setAttribute('aria-pressed', String(h));
  // ⚠️ L adresse suit la vue : c est ce qui rend « #heros » partageable, et
  // ce qui fait qu un rechargement ne ramene pas le casting entier.
  // ⚠️ Pas d accent grave dans ce bloc : il est ecrit DANS un gabarit de
  // chaine du generateur, un seul en sortirait et casserait le script.
  if (history.replaceState) history.replaceState(null, '', h ? '#heros' : location.pathname);
  appliquer();
}

q.addEventListener('input', appliquer);
bTout.addEventListener('click', function () { vue(false); });
bHeros.addEventListener('click', function () { vue(true); });
if (location.hash === '#heros') vue(true);
</script>
</body></html>
`;

fs.writeFileSync(path.join(racine, sortie), html);
console.log(`${P.length} personnages, ${series.length} séries → ${sortie}`);
if (manquantes.length) {
    console.log(`⚠️ ${manquantes.length} portrait(s) absent(s) du disque :`);
    manquantes.forEach((p) => console.log(`   ${p.nom} → ${p.img}`));
}
const orphelines = [...surDisque].filter((n) => /\.webp$/i.test(n))
    .filter((n) => !P.some((p) => p.img === n));
console.log(`${orphelines.length} portraits de rushpic que Clash ne cite pas `
          + `(normal : le Rush et Codanime ont les leurs).`);
