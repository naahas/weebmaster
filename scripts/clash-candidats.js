// 🆕 Bâtit la page des SÉRIES CANDIDATES à l'axe « Épisodes » de Clash : les
// plus connues de MyAnimeList qui n'y sont pas encore, avec des cases à
// cocher et un bouton qui recopie la sélection.
//
// Usage : node scripts/clash-candidats.js [combien]
//         npm run clash:candidats
//         npm run clash:candidats -- --page   ← refait la PAGE seule, sans MAL
//
//   http://localhost:7000/prototypes/clash-candidats
//
// ⚠️ IL INTERROGE MAL, DONC IL EST LENT (quelques minutes) — à l'inverse de
// `clash:page` et `clash:episodes`, qui lisent des fichiers. C'est le prix de
// la seule chose qui compte ici : le nombre d'épisodes affiché est celui de
// TOUTE LA FRANCHISE, pas de la saison 1, donc il faut descendre la chaîne de
// chaque candidate. Un classement de popularité seul aurait proposé
// « Shingeki no Kyojin Season 2 » à côté de « Shingeki no Kyojin ».
//
// ⚠️ TROIS FILTRES, ET LE TROISIÈME EST LE MOINS ÉVIDENT :
//   1. TV seulement — les films et les ONA sont hors de l'axe ;
//   2. rien dont un maillon est DÉJÀ dans `clash-episodes.json` : une saison
//      d'une franchise présente n'est pas une candidate, c'est un doublon ;
//   3. une franchise ne sort QU'UNE FOIS, et sous le nom de sa RACINE. Le
//      classement de popularité liste les saisons séparément — sans ce
//      regroupement, la page aurait propose cinq fois la même série.
const fs = require('fs');
const path = require('path');

const RACINE = path.join(__dirname, '..');
const ARGS = process.argv.slice(2);
// ⚠️ `--page` REFAIT LA PAGE SANS INTERROGER MAL, depuis le JSON déjà récolté.
// Sans lui, régler une ligne de CSS ou corriger un `[].slice.call` coûtait les
// dix minutes de la récolte entière — on règle alors ce qu on n a pas envie de
// relancer, c est-à-dire qu on ne règle rien. La récolte, elle, ne se relance
// que quand on veut de nouvelles candidates.
const SEULE_PAGE = ARGS.includes('--page');
// 🕰️ `--avant 2005` ne garde que les franchises dont la PREMIÈRE SÉRIE TV est
// antérieure à l'année donnée. Demandé par Adem le 7 déc. 2026 : « des animes
// un peu anciens (avant 2005) donc yaura des longs possiblements c cool ».
//
// ⚠️ LA DATE QUI DÉCIDE EST CELLE DE LA TÊTE DE CHAÎNE, pas celle de l'entrée
// qui l'a fait remonter au classement : une franchise se qualifie par son
// origine. C'est ce qui fait entrer Hajime no Ippo par sa saison de 2013, et
// c'est aussi ce qui interdit de filtrer AVANT de descendre la chaîne — on ne
// connaît la tête qu'après. La récolte est donc plus longue qu'une passe
// normale : elle ne peut plus s'arrêter au cinquantième examiné.
// ⚠️ Et une tête SANS DATE est écartée, pas gardée : on ne peut pas honorer
// « avant 2005 » avec une année qu'on n'a pas. Le compte le dit à la fin.
const AVANT = (() => {
    const i = ARGS.indexOf('--avant');
    return i >= 0 ? Number(ARGS[i + 1]) || 0 : 0;
})();
// ⚠️ ET ON LIT PLUS LOIN DANS LE CLASSEMENT QUAND ON FILTRE PAR DATE : il est
// trié par popularité, donc dominé par le moderne. À six pages, la passe
// pré-2005 rendait une poignée de titres et s'arrêtait sur un vivier épuisé
// sans rien dire d'autre qu'un compte trop court — exactement le défaut que
// le passage de trois à six pages avait déjà corrigé une fois.
const PAGES = AVANT ? 12 : 6;
// ⚠️ Un nombre nu est le COMBIEN, mais `--avant 2005` en pose un juste après
// le drapeau : sans ce retrait, « 2005 » devenait un plafond de 2 005
// candidates et la récolte lisait le classement entier.
const NUS = ARGS.filter((a, i) => /^\d+$/.test(a) && ARGS[i - 1] !== '--avant');
const COMBIEN = Number(NUS[0]) || 50;

const CHEMIN_JSON = path.join(RACINE, 'clash-candidats.json');
let CLE = '';
if (!SEULE_PAGE) {
    const ID = (fs.readFileSync(path.join(RACINE, '.env'), 'utf8')
        .split(/\r?\n/).find((l) => l.startsWith('MAL_CLIENT_ID=')) || '').split('=')[1];
    if (!ID) { console.error('MAL_CLIENT_ID absent du .env'); process.exit(1); }
    CLE = ID.trim();
} else if (!fs.existsSync(CHEMIN_JSON)) {
    console.error('--page veut clash-candidats.json, qui n existe pas encore. '
                + 'Lance la récolte une fois sans le drapeau.');
    process.exit(1);
}

const dort = (ms) => new Promise((r) => setTimeout(r, ms));
const CHAMPS = 'id,title,alternative_titles,media_type,num_episodes,start_date,'
             + 'num_list_users,mean,main_picture,related_anime,genres';

// Pour comparer deux titres sans se soucier de la ponctuation ni des accents.
const norm = (s) => String(s || '').toLowerCase().normalize('NFD')
    .replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, ' ').trim();
const cache = new Map();
let requetes = 0;

async function mal(chemin) {
    for (let essai = 0; essai < 3; essai++) {
        await dort(essai ? 2500 * essai : 380);
        requetes++;
        try {
            const r = await fetch('https://api.myanimelist.net/v2' + chemin,
                { headers: { 'X-MAL-CLIENT-ID': CLE, 'User-Agent': 'clash-candidats/1.0' } });
            if (!r.ok) continue;
            return await r.json();
        } catch (e) { /* on réessaie */ }
    }
    return null;
}

async function fiche(id) {
    if (cache.has(id)) return cache.get(id);
    const j = await mal(`/anime/${id}?fields=${CHAMPS}`);
    cache.set(id, j);
    return j;
}

// La chaîne : on remonte aux `prequel` puis on redescend TOUS les `sequel`.
// ⚠️ C'est le parcours en FILE, pas le `.find()` d'un seul successeur : un
// `tv_special` au milieu coupait la chaîne de High School DxD et lui faisait
// annoncer 36 épisodes au lieu de 48.
async function racine(id, vus = new Set()) {
    const f = await fiche(id);
    if (!f || vus.has(id)) return id;
    vus.add(id);
    for (const x of (f.related_anime || []).filter((x) => x.relation_type === 'prequel')) {
        const g = await fiche(x.node.id);
        if (g && !vus.has(g.id)) return racine(g.id, vus);
    }
    return id;
}

async function chaine(depart) {
    const r = await racine(depart);
    const vus = new Set();
    const file = [r, depart];
    const dedans = [];
    while (file.length) {
        const id = file.shift();
        if (vus.has(id)) continue;
        vus.add(id);
        const f = await fiche(id);
        if (!f) continue;
        dedans.push(f);
        for (const x of (f.related_anime || [])) {
            if (x.relation_type === 'sequel') file.push(x.node.id);
        }
    }
    return { ids: vus, membres: dedans, racine: r };
}

async function recolter() {
    const S = JSON.parse(fs.readFileSync(path.join(RACINE, 'clash-episodes.json'), 'utf8'));
    const DEDANS = new Set(S.map((s) => s.malId));
    // ⚠️ ET UN SECOND GARDE, PAR LE TITRE. Le premier jet a proposé
    // « Steins;Gate 0 » comme série neuve alors que ses 23 épisodes sont déjà
    // comptés dans Steins;Gate — justement parce que MAL ne la déclare PAS
    // comme une suite, ce qui est le défaut qu'on venait de corriger à la
    // main. Un garde par la chaîne ne pouvait donc pas la voir : il faut
    // aussi refuser tout titre qui COMMENCE par celui d'une entrée du
    // fichier, sous son nom affiché comme sous son titre MAL.
    const SOUCHES = [];
    for (const s of S) {
        for (const t of [s.nom, s.titre]) {
            const n = norm(t);
            if (n && !SOUCHES.includes(n)) SOUCHES.push(n);
        }
    }
    const dejaCouvert = (titre) => {
        const n = norm(titre);
        return SOUCHES.some((s) => n === s || n.startsWith(s + ' '));
    };

    // ⚠️ LES REFUS SONT UNE DONNÉE, PAS UN SOUVENIR. Sans ce fichier, chaque
    // récolte repropose les mêmes séries écartées la fois d'avant, et l'on
    // relit dix fois les mêmes noms pour redire non. Même raison d'être que
    // le `corrige` d'une entrée de `clash-episodes.json`.
    const REFUSES = new Set(
        (JSON.parse(fs.readFileSync(path.join(RACINE, 'clash-candidats-refuses.json'), 'utf8'))
            .refuses || []).map((r) => r.malId));

    console.log(`${S.length} séries déjà dans l'axe, ${REFUSES.size} refusée(s). `
              + `On cherche les ${COMBIEN} plus connues qui ne sont ni l'un ni l'autre`
              + (AVANT ? `, dont la PREMIÈRE série TV est antérieure à ${AVANT}.\n` : '.\n'));

    // Le classement par POPULARITÉ, et pas par note : on veut ce que les
    // joueurs connaissent, pas ce que MAL juge bon. Un duel entre deux séries
    // que personne n'a vues ne pose pas de question.
    // ⚠️ SIX PAGES ET PLUS TROIS : l'axe en couvre déjà 196, et chaque passe
    // en retire d'autant. À trois pages (600 séries) la deuxième récolte
    // rendait moins de cinquante candidates et s'arrêtait sur un vivier
    // épuisé, sans le dire autrement que par un compte trop court.
    const classement = [];
    for (let page = 0; page < PAGES; page++) {
        const j = await mal(`/anime/ranking?ranking_type=bypopularity&limit=200`
                          + `&offset=${page * 200}&fields=id,title,media_type,num_list_users`);
        if (!j || !j.data) break;
        classement.push(...j.data.map((x) => x.node));
    }
    console.log(`${classement.length} séries lues au classement de popularité.`);

    const vus = new Set(DEDANS);   // tout maillon déjà rencontré
    const candidats = [];
    let examinees = 0;
    let sansDate = 0;

    for (const a of classement) {
        if (candidats.length >= COMBIEN) break;
        if (a.media_type !== 'tv') continue;
        if (vus.has(a.id)) continue;
        if (REFUSES.has(a.id)) continue;
        examinees++;

        const ch = await chaine(a.id);
        for (const id of ch.ids) vus.add(id);
        // Un maillon déjà dans le fichier : c'est une saison d'une franchise
        // présente, pas une candidate.
        if ([...ch.ids].some((id) => DEDANS.has(id))) continue;
        // ⚠️ Et un maillon REFUSÉ : on a écarté la franchise, pas un numéro.
        // Le refus porte sur la tête de chaîne, mais c'est une saison 2 qui
        // peut remonter dans le classement — sans ce contrôle elle revient
        // sous un autre identifiant.
        if ([...ch.ids].some((id) => REFUSES.has(id))) continue;

        const tv = ch.membres.filter((f) => f.media_type === 'tv' && f.num_episodes > 0);
        if (!tv.length) continue;
        const total = tv.reduce((n, f) => n + f.num_episodes, 0);

        // ⚠️ L'IDENTITÉ DE L'ENTRÉE EST LA PLUS ANCIENNE SÉRIE **TV**, PAS LA
        // RACINE DU GRAPHE. Le fichier dit « Naruto » et non « Shippuuden »,
        // soit : la première. Mais la remontée des `prequel` ne s'arrête pas
        // au TV — elle tombe volontiers sur un OVA ou un film antérieur, et
        // le premier jet a proposé « Guilty Crown: Lost Christmas - An
        // Episode of Port Town », « Kyoukai no Kanata: Shinonome » et
        // « High☆Speed! Movie: Free! Starting Days » comme NOMS DE SÉRIE.
        // Le nombre, lui, était juste : seule l'étiquette était absurde.
        const parDate = tv.slice().sort((a, b) =>
            String(a.start_date || '9999').localeCompare(String(b.start_date || '9999')));
        const tete = parDate[0];
        if (dejaCouvert(tete.title)) continue;
        if (AVANT) {
            const an = Number(String(tete.start_date || '').slice(0, 4));
            if (!an) { sansDate++; continue; }
            if (an >= AVANT) continue;
        }

        // ℹ️ LE TITRE ANGLAIS EST AFFICHÉ À CÔTÉ quand il existe et qu'il
        // diffère : c'est très souvent celui sous lequel on reconnaît la
        // série (« Jigokuraku » ne dit rien, « Hell's Paradise » si). On ne
        // CHOISIT pas encore le nom affiché en jeu — ça se tranche au moment
        // d'insérer, avec lui, comme pour « Tensura » ou « Saiki K ».
        const anglais = ((tete.alternative_titles || {}).en || '').trim();
        candidats.push({
            malId: tete.id,
            nom: tete.title,
            anglais: norm(anglais) && norm(anglais) !== norm(tete.title) ? anglais : '',
            titre: tete.title,
            episodes: total,
            saisons: tv.length,
            debut: tete.start_date || '',
            // ℹ️ La notoriété affichée est celle de la TÊTE, pas celle du
            // maillon le plus suivi — Shippuuden pèse plus que Naruto, et
            // Brotherhood plus que la série de 2003. C'est volontaire : la
            // page sert à décider si on connaît la série par son titre, et
            // c'est ce titre-là qui s'affiche.
            membres: tete.num_list_users || 0,
            pic: (tete.main_picture || {}).large || (tete.main_picture || {}).medium || '',
            note: tete.mean || null,
            maillons: tv.map((f) => f.title + ' (' + f.num_episodes + ')'),
            genres: (tete.genres || []).map((g) => g.name).slice(0, 3),
        });
        console.log(`  ${String(candidats.length).padStart(2)}. ${tete.title} — ${total} ép. `
                  + `en ${tv.length} saison(s)`);
    }

    console.log(`\n${candidats.length} candidates, ${examinees} chaînes descendues, `
              + `${requetes} requêtes MAL.`);
    if (sansDate) console.log(`⚠️ ${sansDate} chaîne(s) écartée(s) faute de date sur leur tête.`);
    fs.writeFileSync(CHEMIN_JSON, JSON.stringify(candidats, null, 1));
    return candidats;
}

(async () => {
    const brutes = SEULE_PAGE
        ? JSON.parse(fs.readFileSync(CHEMIN_JSON, 'utf8'))
        : await recolter();
    if (SEULE_PAGE) {
        console.log(`${brutes.length} candidates relues dans clash-candidats.json `
                  + `(sans toucher à MAL).`);
    }

    // ⚠️ ON REPASSE LE FILTRE DE L AXE À L AFFICHAGE, et pas seulement à la
    // récolte. La récolte coûte dix minutes, donc entre deux passes on corrige
    // le fichier à la main — et c est précisément ce qui s est produit : la
    // récolte a proposé DanMachi parce que l axe pointait sur Sword Oratoria,
    // le gaiden ; on a corrigé l axe, et la page proposait encore une série
    // qui y était désormais. Une page de relecture qui propose ce qu on vient
    // d ajouter se relit deux fois pour rien.
    const AXE = JSON.parse(fs.readFileSync(path.join(RACINE, 'clash-episodes.json'), 'utf8'));
    const DEJA = AXE.length;
    const IDS = new Set(AXE.map((s) => s.malId));
    const NOMS = [];
    for (const s of AXE) {
        for (const t of [s.nom, s.titre]) {
            const n = norm(t);
            if (n && !NOMS.includes(n)) NOMS.push(n);
        }
    }
    const couvert = (c) => IDS.has(c.malId) || [norm(c.nom), norm(c.titre)].some(
        (n) => n && NOMS.some((s) => n === s || n.startsWith(s + ' ')));
    const candidats = brutes.filter((c) => !couvert(c));
    if (candidats.length !== brutes.length) {
        for (const c of brutes.filter(couvert)) {
            console.log(`  — ${c.nom} est entrée dans l'axe depuis la récolte, elle sort.`);
        }
    }

    // ── La page ─────────────────────────────────────────────────────────
    const ech = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;')
        .replace(/>/g, '&gt;').replace(/"/g, '&quot;');
    const nb = (n) => Number(n || 0).toLocaleString('fr-FR').replace(/ | /g, ' ');
    const court = (n) => {
        const v = Number(n || 0);
        if (v >= 1000000) return (v / 1000000).toFixed(1).replace('.', ',') + ' M';
        if (v >= 1000) return Math.round(v / 1000) + ' k';
        return String(v);
    };
    const annee = (d) => (d ? String(d).slice(0, 4) : '—');

    const cartes = candidats.map((c, i) => `
      <article class="c" data-id="${c.malId}"
               data-n="${ech((c.nom + ' ' + c.anglais + ' ' + c.genres.join(' ')).toLowerCase())}"
               data-ep="${c.episodes}" data-me="${c.membres}">
        <div class="ja"><img src="${ech(c.pic)}" alt="" loading="lazy">
          <span class="ep"><b>${nb(c.episodes)}</b><i>ép.</i></span>
          <small class="rg">#${i + 1}</small>
          <b class="coche" aria-hidden="true">✓</b></div>
        <h3>${ech(c.nom)}</h3>
        ${c.anglais ? `<u class="en">${ech(c.anglais)}</u>` : ''}
        <div class="me">${c.saisons} saison${c.saisons > 1 ? 's' : ''} ·
          ${annee(c.debut)} · ${court(c.membres)} membres</div>
        <a class="mal" href="https://myanimelist.net/anime/${c.malId}" target="_blank"
           rel="noopener" title="${ech(c.maillons.join(' + '))}">fiche MAL ›</a>
      </article>`).join('');

    const html = `<!doctype html>
<html lang="fr"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Séries à ajouter à Clash</title>
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Bebas+Neue&family=Poppins:wght@400;600;700&family=Yuji+Syuku&display=swap" rel="stylesheet">
<style>
/* ⚠️ Aucun accent grave dans ce bloc : il est ecrit DANS un gabarit de chaine
   du generateur, un seul en sortirait et casserait le script. */
:root{--fond:#0e0d0c;--encre:#d8342a;--vif:#ff6a3d;--papier:#f4eee1;--sourd:#8d857a;
      --cadre:rgba(244,238,225,.08);--or:#ffb43c;--vert:#4ade80}
*{box-sizing:border-box}
html,body{margin:0}
body{background:var(--fond);color:var(--papier);font:14px/1.5 Poppins,system-ui,sans-serif;
  background-image:radial-gradient(rgba(255,240,220,.035) 1px,transparent 1px);background-size:3px 3px;
  padding:0 20px 120px}
header{max-width:1400px;margin:0 auto;padding:40px 0 18px;display:flex;align-items:flex-end;
  gap:18px;flex-wrap:wrap}
.kj{font:54px/1 "Yuji Syuku",serif;color:var(--encre);opacity:.9}
h1{font:clamp(30px,4vw,46px)/1 "Bebas Neue",sans-serif;letter-spacing:.07em;margin:0}
.chif{color:var(--sourd);font-size:12px;letter-spacing:.14em;text-transform:uppercase}
.chif b{color:var(--papier)}
.note{width:100%;margin-top:6px;color:var(--sourd);font-size:12px;max-width:820px;
  letter-spacing:.01em;text-transform:none}
.barre{position:sticky;top:0;z-index:5;background:linear-gradient(180deg,var(--fond) 72%,transparent);
  padding:14px 0 16px;max-width:1400px;margin:0 auto;
  display:flex;gap:12px;align-items:center;flex-wrap:wrap}
input[type=search]{flex:1 1 240px;max-width:380px;background:rgba(255,255,255,.04);
  border:1px solid var(--cadre);color:var(--papier);font:14px Poppins;padding:11px 15px;
  border-radius:3px;outline:none}
input[type=search]:focus{border-color:var(--encre)}
.vues{display:flex;border:1px solid var(--cadre);border-radius:3px;overflow:hidden}
.vues button{background:none;border:0;color:var(--sourd);cursor:pointer;
  font:600 11px Poppins;letter-spacing:.14em;text-transform:uppercase;padding:11px 15px}
.vues button+button{border-left:1px solid var(--cadre)}
.vues button[aria-pressed="true"]{background:rgba(255,180,60,.14);color:#ffd089}
main{max-width:1400px;margin:0 auto;
  display:grid;grid-template-columns:repeat(auto-fill,minmax(168px,1fr));gap:26px 16px}
.c{margin:0;min-width:0;cursor:pointer}
.c.off{display:none}
.ja{position:relative;aspect-ratio:400/600;background:#1a1613;overflow:hidden;border-radius:2px;
  box-shadow:0 2px 14px rgba(0,0,0,.5);transition:box-shadow .16s ease}
.ja img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;
  filter:saturate(1.06) contrast(1.04);transition:filter .16s ease,opacity .16s ease}
.ep{position:absolute;right:0;bottom:0;left:0;z-index:2;padding:26px 9px 7px;
  display:flex;align-items:baseline;justify-content:flex-end;gap:4px;
  background:linear-gradient(0deg,rgba(8,7,6,.94) 12%,rgba(8,7,6,.68) 55%,transparent)}
.ep b{font:34px/.82 "Bebas Neue",sans-serif;color:#fff;font-variant-numeric:tabular-nums;
  text-shadow:0 2px 8px rgba(0,0,0,.8)}
.ep i{font:600 10px Poppins;font-style:normal;letter-spacing:.12em;text-transform:uppercase;
  color:var(--or)}
.rg{position:absolute;left:6px;top:5px;z-index:2;font:600 9px Poppins;letter-spacing:.08em;
  color:rgba(244,238,225,.72);background:rgba(8,7,6,.6);padding:2px 5px;border-radius:2px}
/* ✓ LA COCHE — elle vit SUR la jaquette, a l oppose du rang. Posee sous la
   carte, elle aurait demande de viser une case de douze pixels ; ici toute
   l image est la cible. */
.coche{position:absolute;right:6px;top:5px;z-index:3;width:1.45rem;height:1.45rem;
  display:flex;align-items:center;justify-content:center;border-radius:50%;
  font:700 .78rem Poppins;color:#14100a;background:var(--vert);
  opacity:0;transform:scale(.5);transition:opacity .16s ease,transform .16s ease}
.c.on .coche{opacity:1;transform:scale(1)}
.c.on .ja{box-shadow:0 0 0 3px var(--vert),0 2px 18px rgba(74,222,128,.3)}
.c:not(.on):hover .ja{box-shadow:0 0 0 2px rgba(255,180,60,.55),0 2px 16px rgba(0,0,0,.6)}
.c:not(.on) img{opacity:.78}
.c.on img{opacity:1}
h3{font:19px/1.1 "Bebas Neue",sans-serif;letter-spacing:.03em;margin:8px 0 0;
  overflow-wrap:anywhere}
.c.on h3{color:var(--vert)}
/* Le titre anglais, quand il differe : c est souvent sous celui-la qu on
   reconnait la serie. */
.en{display:block;font:400 10px Poppins;text-decoration:none;color:var(--sourd);
  margin-top:1px;overflow-wrap:anywhere}
.me{font:600 9px Poppins;letter-spacing:.07em;text-transform:uppercase;color:#5d564e;
  margin-top:3px}
.mal{display:inline-block;margin-top:3px;font:600 9px Poppins;letter-spacing:.08em;
  text-transform:uppercase;color:var(--sourd);text-decoration:none}
.mal:hover{color:var(--or)}
.vide{color:var(--sourd);padding:30px 0;grid-column:1/-1}
/* Le pied colle en bas : la selection se fait en defilant, le bouton ne doit
   pas obliger a remonter. */
.pied{position:fixed;left:0;right:0;bottom:0;z-index:9;
  background:linear-gradient(0deg,#0e0d0c 70%,rgba(14,13,12,.92));
  border-top:1px solid var(--cadre);padding:14px 20px;
  display:flex;gap:14px;align-items:center;justify-content:center;flex-wrap:wrap}
.pied b{font:700 15px Poppins;color:var(--vert);font-variant-numeric:tabular-nums}
.pied button{font:600 11px Poppins;letter-spacing:.14em;text-transform:uppercase;
  padding:11px 20px;border-radius:3px;border:1px solid var(--cadre);cursor:pointer;
  background:rgba(255,255,255,.05);color:var(--papier)}
.pied button:disabled{opacity:.35;cursor:default}
.pied button.or:not(:disabled){background:linear-gradient(135deg,#ffe066,var(--or));
  color:#14100a;border-color:transparent}
#ok{color:var(--vert);font-size:12px}
@media (max-width:620px){
  /* ⚠️ 150 et pas 120 : au telephone le pied passe sur DEUX lignes et mesure
     125 px — mesure, pas calcul. A 120 la derniere rangee finissait 5 px SOUS
     lui, c est-a-dire que sa ligne « fiche MAL » etait recouverte. */
  body{padding:0 12px 150px}
  main{grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:20px 12px}
  header{padding:26px 0 14px;gap:12px}
  .kj{font-size:40px}
  .ep b{font-size:30px}
}
@media (prefers-reduced-motion:reduce){*{animation:none!important;transition:none!important}}
</style></head>
<body>
<header>
  <div class="kj" aria-hidden="true">新</div>
  <h1>Séries à ajouter</h1>
  <div class="chif"><b>${candidats.length}</b> candidates · l'axe en compte déjà
    <b>${DEJA}</b> · généré le ${new Date().toISOString().slice(0, 10)}</div>
  <div class="note">Les plus connues de MyAnimeList qui ne sont pas encore dans l'axe, les
    plus populaires d'abord. Le nombre est celui de <b>toute la franchise</b> — saisons et
    suites TV, jamais les films ni les OVA. <b>Clique une jaquette pour la retenir</b>, puis
    copie la sélection en bas. Survole « fiche MAL » pour voir le détail des saisons comptées.</div>
</header>
<div class="barre"><input id="q" type="search" placeholder="Filtrer par nom ou par genre…"
  autocomplete="off" aria-label="Filtrer">
  <div class="vues" role="group" aria-label="Tri">
    <button id="t-me" aria-pressed="true">Notoriété</button>
    <button id="t-ep" aria-pressed="false">Épisodes</button>
    <button id="t-sel" aria-pressed="false">Retenues</button>
  </div></div>
<main id="m">${cartes}
  <p class="vide" id="vide" hidden>Rien ne correspond.</p>
</main>
<div class="pied">
  <span><b id="combien">0</b> série(s) retenue(s)</span>
  <button class="or" id="copier" disabled>Copier la sélection</button>
  <button id="vider" disabled>Tout décocher</button>
  <span id="ok"></span>
</div>
<script>
// ⚠️ Pas d accent grave dans ce bloc : il est ecrit DANS un gabarit de chaine
// du generateur, un seul en sortirait et casserait le script.
var C = ${JSON.stringify(candidats.map((c) => ({ malId: c.malId, nom: c.nom,
        episodes: c.episodes, saisons: c.saisons })))
        .replace(/</g, '\\u003c')};
var CLEF = 'clash-candidats-choisis';
var choisis = new Set();
try { (JSON.parse(localStorage.getItem(CLEF)) || []).forEach(function (x) { choisis.add(x); }); }
catch (e) {}

var q = document.getElementById('q'), vide = document.getElementById('vide');
var main = document.getElementById('m');
var cartes = [].slice.call(document.querySelectorAll('.c'));
var boutons = { me: document.getElementById('t-me'), ep: document.getElementById('t-ep'),
                sel: document.getElementById('t-sel') };
var triCourant = 'me', seulesRetenues = false;

function majPied() {
  document.getElementById('combien').textContent = choisis.size;
  document.getElementById('copier').disabled = !choisis.size;
  document.getElementById('vider').disabled = !choisis.size;
  // ⚠️ Array.from et PAS [].slice.call : un Set n est pas « array-like », il
  // n a pas de .length, donc slice y lisait undefined et rangeait un tableau
  // VIDE. Le pied comptait juste, les jaquettes s allumaient, et un
  // rafraichissement perdait tout — releve au rendu, pas a la lecture.
  try { localStorage.setItem(CLEF, JSON.stringify(Array.from(choisis))); } catch (e) {}
}

function filtrer() {
  var t = q.value.trim().toLowerCase(), rien = true;
  cartes.forEach(function (c) {
    var va = (!t || c.dataset.n.indexOf(t) !== -1)
          && (!seulesRetenues || choisis.has(+c.dataset.id));
    c.classList.toggle('off', !va);
    if (va) rien = false;
  });
  vide.hidden = !rien;
}

function trier(clef) {
  // « Retenues » n est pas un tri mais un FILTRE : il garde l ordre courant
  // et ne montre que ce qui est coche. Le melanger aux deux autres aurait
  // demande un second groupe de boutons pour trois etats.
  if (clef === 'sel') { seulesRetenues = !seulesRetenues; }
  else { triCourant = clef; seulesRetenues = false; }
  var ordre = cartes.slice().sort(function (a, b) {
    if (triCourant === 'ep') return (+b.dataset.ep) - (+a.dataset.ep);
    return (+b.dataset.me) - (+a.dataset.me);
  });
  var f = document.createDocumentFragment();
  ordre.forEach(function (c) { f.appendChild(c); });
  main.insertBefore(f, vide);
  boutons.me.setAttribute('aria-pressed', String(triCourant === 'me' && !seulesRetenues));
  boutons.ep.setAttribute('aria-pressed', String(triCourant === 'ep' && !seulesRetenues));
  boutons.sel.setAttribute('aria-pressed', String(seulesRetenues));
  filtrer();
}

main.addEventListener('click', function (e) {
  // ⚠️ Le lien MAL ne doit PAS cocher : on ouvre un onglet ET l on retient la
  // serie, en se demandant ensuite pourquoi elle est verte.
  if (e.target.closest('.mal')) return;
  var el = e.target.closest('.c');
  if (!el) return;
  var id = +el.dataset.id;
  if (choisis.has(id)) choisis.delete(id); else choisis.add(id);
  el.classList.toggle('on', choisis.has(id));
  majPied();
  if (seulesRetenues) filtrer();
});

q.addEventListener('input', filtrer);
Object.keys(boutons).forEach(function (k) {
  boutons[k].addEventListener('click', function () { trier(k); });
});

document.getElementById('copier').addEventListener('click', function () {
  var L = C.filter(function (c) { return choisis.has(c.malId); });
  var txt = 'Series a ajouter a l axe Episodes (' + L.length + ') :\\n'
    + L.map(function (c) {
        return '- ' + c.malId + ' | ' + c.nom + ' | ' + c.episodes + ' ep | '
             + c.saisons + ' saison(s)';
      }).join('\\n');
  var fini = function () {
    document.getElementById('ok').textContent = 'Copie — colle-le dans la conversation.';
    setTimeout(function () { document.getElementById('ok').textContent = ''; }, 4000);
  };
  if (navigator.clipboard) navigator.clipboard.writeText(txt).then(fini, function () {
    window.prompt('Copie ce texte :', txt);
  });
  else window.prompt('Copie ce texte :', txt);
});

document.getElementById('vider').addEventListener('click', function () {
  if (!window.confirm('Decocher les ' + choisis.size + ' series ?')) return;
  choisis.clear();
  cartes.forEach(function (c) { c.classList.remove('on'); });
  majPied(); filtrer();
});

// Les choix survivent a une regeneration de la page : on les repose au
// chargement. Une serie disparue de la liste est simplement oubliee.
cartes.forEach(function (c) { if (choisis.has(+c.dataset.id)) c.classList.add('on'); });
majPied();
</script>
</body></html>
`;

    fs.writeFileSync(path.join(RACINE, 'clash-candidats.html'), html);
    console.log(`→ clash-candidats.html  (/prototypes/clash-candidats)`);
})();
