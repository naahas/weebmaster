// 🎵 Les CANDIDATS au futur thème « Openings » de Clash (11 déc. 2026).
//
// 1. Le catalogue vient de MAL (`opening_themes` / `ending_themes`), série par
//    série de l'axe Épisodes (`clash-episodes.json`), en DESCENDANT la chaîne
//    des suites (`sequel`) — les openings de JJK saison 2 vivent sur une autre
//    fiche que ceux de la saison 1. On traverse films et OVA sans relever
//    leurs chansons : seules les séries (TV, ONA) comptent.
//    ⚠️ La chaîne peut DÉRIVER vers une autre série (Naruto → Boruto) : chaque
//    saison est affichée sous son propre titre, c'est à l'œil de ne pas la
//    cocher.
// 2. La page (`clash-openings-candidats.html`, servie sous
//    /prototypes/clash-openings-candidats) : on écoute l'extrait Deezer (▶,
//    cherché À LA DEMANDE en JSONP — Deezer n'ouvre pas le CORS), on coche, on
//    copie la sélection. L'identifiant copié est celui de MAL : stable.
//
// Usage : node scripts/clash-openings-candidats.js [--page]
//   --page : refait la page depuis le relevé déjà fait, sans MAL.
require('dotenv').config();
const fs = require('fs');
const path = require('path');

const RACINE = path.join(__dirname, '..');
const RELEVE = path.join(RACINE, 'clash-openings-releve.json');
const SORTIE = path.join(RACINE, 'clash-openings-candidats.html');
const pause = (ms) => new Promise((r) => setTimeout(r, ms));

async function mal(id) {
    for (let essai = 0; essai < 5; essai++) {
        try {
            const r = await fetch(`https://api.myanimelist.net/v2/anime/${id}?fields=title,alternative_titles,media_type,start_date,opening_themes,ending_themes,related_anime`,
                { headers: { 'X-MAL-CLIENT-ID': process.env.MAL_CLIENT_ID } });
            if (r.ok) return r.json();
        } catch (e) { /* on réessaie */ }
        await pause(2500);
    }
    return null;
}

// « #2: "Kaikai Kitan (廻廻奇譚)" by Eve (eps 1-13) »
function lire(texte) {
    const m = /^(?:#(\d+):\s*)?"(.+?)"\s+by\s+(.+?)(?:\s+\((?:eps?\.?|episodes?)\s*[^)]*\))?\s*$/i.exec(texte.trim());
    if (!m) return { num: null, titre: texte.trim(), jp: '', artiste: '', eps: '' };
    let titre = m[2], jp = '';
    const p = /^(.*?)\s*\(([^()]*[぀-ヿ一-龯][^()]*)\)\s*$/.exec(titre);
    if (p) { titre = p[1]; jp = p[2]; }
    const e = /\((eps?\.?\s*[^)]*)\)\s*$/i.exec(texte);
    return { num: m[1] ? +m[1] : 1, titre, jp, artiste: m[3].replace(/\s*\(.*$/, '').trim(), eps: e ? e[1] : '' };
}

async function recolter() {
    const series = require('../clash-episodes.json');
    const vus = new Set();
    const sortie = [];
    let n = 0;
    for (const s of series) {
        n++;
        const saisons = [];
        const file = [s.malId];
        while (file.length && saisons.length < 20) {
            const id = file.shift();
            if (vus.has(id)) continue;
            vus.add(id);
            const a = await mal(id);
            await pause(350);
            if (!a) continue;
            if (['tv', 'ona'].includes(a.media_type)) {
                const themes = [];
                for (const [type, liste] of [['OP', a.opening_themes], ['ED', a.ending_themes]]) {
                    for (const t of liste || []) themes.push({ id: t.id, type, ...lire(t.text), brut: t.text });
                }
                saisons.push({ malId: a.id, titre: a.alternative_titles && a.alternative_titles.en || a.title, debut: a.start_date || '', themes });
            }
            for (const r of a.related_anime || []) if (r.relation_type === 'sequel') file.push(r.node.id);
        }
        sortie.push({ nom: s.nom, malId: s.malId, img: s.img, membres: s.membres || 0, saisons });
        process.stdout.write(`\r${n}/${series.length} ${s.nom.padEnd(40).slice(0, 40)}`);
    }
    fs.writeFileSync(RELEVE, JSON.stringify(sortie));
    return sortie;
}

const esc = (s) => String(s || '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

function page(data) {
    data = data.slice().sort((a, b) => b.membres - a.membres);
    let nOp = 0, nEd = 0;
    const sections = data.map((s) => {
        const blocs = s.saisons.filter((sa) => sa.themes.length).map((sa) => {
            const lignes = sa.themes.map((t) => {
                if (t.type === 'OP') nOp++; else nEd++;
                return `<div class="t ${t.type.toLowerCase()}" data-id="${t.id}" data-q="${esc(t.artiste + ' ' + t.titre)}" data-a="${esc(t.artiste)}" data-ti="${esc(t.titre)}">
<button class="pl" title="Écouter l'extrait Deezer">▶</button>
<b class="tag">${t.type}${t.num || ''}</b>
<span class="ti">${esc(t.titre)}${t.jp ? ` <i>${esc(t.jp)}</i>` : ''}</span>
<span class="ar">${esc(t.artiste)}</span>
<span class="ep">${esc(t.eps)}</span>
<span class="dz"></span></div>`;
            }).join('');
            return `<div class="sa"><h3>${esc(sa.titre)} <small>${esc(sa.debut.slice(0, 4))}</small></h3>${lignes}</div>`;
        }).join('');
        if (!blocs) return '';
        return `<section data-nom="${esc(s.nom.toLowerCase())}"><header><img src="${esc(s.img)}" loading="lazy" alt=""><h2>${esc(s.nom)}</h2></header>${blocs}</section>`;
    }).join('');

    return `<!DOCTYPE html><html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Clash · candidats Openings</title>
<style>
body{margin:0;background:#0e0c09;color:#efe6d4;font:14px/1.4 system-ui,sans-serif}
.barre{position:sticky;top:0;z-index:5;background:#17130d;border-bottom:1px solid #3a2f1e;padding:10px 18px;display:flex;gap:12px;align-items:center;flex-wrap:wrap}
.barre h1{font-size:16px;margin:0 8px 0 0;color:#ffc94a}
.barre input{background:#0e0c09;border:1px solid #3a2f1e;color:#efe6d4;padding:6px 10px;border-radius:4px;width:220px}
.barre button,.barre label{background:#2a2217;border:1px solid #4a3c26;color:#efe6d4;padding:6px 12px;border-radius:4px;cursor:pointer;font:inherit}
.barre #nb{color:#ffc94a;font-weight:700}
main{padding:12px 18px 80px;max-width:1100px;margin:auto}
section{margin:22px 0}
header{display:flex;align-items:center;gap:12px}
header img{width:44px;height:62px;object-fit:cover;border-radius:3px}
header h2{margin:0;font-size:20px}
.sa{margin:8px 0 0 56px}
.sa h3{margin:10px 0 4px;font-size:13px;color:#b9a888;font-weight:600}
.sa h3 small{color:#7d705a}
.t{display:grid;grid-template-columns:30px 44px 1fr 220px 110px;gap:10px;align-items:center;padding:6px 8px;border:1px solid transparent;border-radius:4px;cursor:pointer}
.t:hover{background:#1b1610}
.t.on{background:#2b2312;border-color:#ffc94a}
.t .pl{width:28px;height:28px;border-radius:50%;border:1px solid #4a3c26;background:#221b11;color:#ffc94a;cursor:pointer;font-size:11px}
.t .pl.joue{background:#ffc94a;color:#0e0c09}
.tag{font-size:11px;padding:2px 6px;border-radius:3px;background:#3b2c10;color:#ffc94a;text-align:center}
.ed .tag{background:#1d2a33;color:#8cc8ef}
.ti i{color:#8d806a;font-style:normal;font-size:12px}
.ar{color:#cdbb98}.ep{color:#7d705a;font-size:12px}
.dz{grid-column:3/-1;font-size:11px;color:#8d806a}
.dz:empty{display:none}
.dz.ko{color:#ff7a85}
body.sans-ed .t.ed{display:none}
@media (max-width:700px){.t{grid-template-columns:30px 40px 1fr}.ar,.ep{grid-column:3}.sa{margin-left:0}}
</style></head><body>
<div class="barre"><h1>Openings · candidats</h1>
<input id="cherche" placeholder="Filtrer une série…">
<label><input type="checkbox" id="eds" checked> Endings</label>
<span id="nb">0 choisi</span>
<button id="copier">Copier la sélection</button>
<button id="vider">Tout décocher</button>
<span style="color:#7d705a">${data.length} séries · ${nOp} openings · ${nEd} endings</span></div>
<main>${sections}</main>
<script>
var CLE='clash-openings-choix';
var choix=new Set(JSON.parse(localStorage.getItem(CLE)||'[]'));
// Ce qui est DÉJÀ en jeu (rush-opening-choix.json) part coché : une nouvelle
// sélection s'ajoute à l'ancienne au lieu de la remplacer.
fetch('/prototypes/rush-opening/choix').then(function(r){return r.ok?r.json():[];}).then(function(ids){ids.forEach(function(i){choix.add(String(i));});maj();}).catch(function(){});
function maj(){document.querySelectorAll('.t').forEach(function(t){t.classList.toggle('on',choix.has(t.dataset.id));});
 document.getElementById('nb').textContent=choix.size+' choisi'+(choix.size>1?'s':'');localStorage.setItem(CLE,JSON.stringify([...choix]));}
var audio=new Audio();audio.volume=.6;var joueBtn=null;
var MAUVAIS=/karaoke|instrumental|music box|orgel|piano|cover|remix|8-bit|lullaby|acoustic|off vocal|tv size ver.*karaoke/i;
var n=0;
function jsonp(url){return new Promise(function(ok){var cb='dz'+(n++);window[cb]=function(d){ok(d);delete window[cb];s.remove();};var s=document.createElement('script');s.src=url+'&output=jsonp&callback='+cb;s.onerror=function(){ok(null)};document.body.appendChild(s);});}
var net=function(s){return String(s||'').toLowerCase().replace(/[^a-z0-9\\u3040-\\u30ff\\u4e00-\\u9faf]/g,'');};
// ⚠️ La recherche se fait CÔTÉ SERVEUR, avec la fonction du relevé : ce qu'on
// écoute ici est ce qui passera en jeu (une chanson déjà relevée joue son
// extrait retenu, corrections à la main comprises).
async function trouver(t){
 if(t._dz!==undefined)return t._dz;
 var d=null;try{d=await (await fetch('/prototypes/rush-opening/ecouter/'+t.dataset.id)).json();}catch(e){}
 t._dz=d&&!d.rien?{title:d.titre,artist:{name:d.artiste},preview:d.preview,_doute:d.doute,_retenu:d.retenu}:(d&&d.note?{_note:d.note}:null);
 return t._dz;}
document.querySelector('main').addEventListener('click',async function(e){
 var t=e.target.closest('.t');if(!t)return;
 if(e.target.classList.contains('pl')){
  var b=e.target;
  if(joueBtn===b){audio.pause();b.classList.remove('joue');b.textContent='▶';joueBtn=null;return;}
  if(joueBtn){joueBtn.classList.remove('joue');joueBtn.textContent='▶';}
  b.textContent='…';var dz=await trouver(t);var info=t.querySelector('.dz');
  if(!dz||dz._note){b.textContent='▶';info.textContent=dz&&dz._note?'Écartée : '+dz._note:'Rien trouvé sur Deezer';info.classList.add('ko');return;}
  info.textContent=(dz._retenu?'✓ en jeu — ':dz._doute?'⚠️ '+dz._doute+' différent, à vérifier — ':'')+'Deezer : '+dz.title+' — '+dz.artist.name;
  audio.src=dz.preview;audio.play();b.classList.add('joue');b.textContent='■';joueBtn=b;return;}
 var id=t.dataset.id;choix.has(id)?choix.delete(id):choix.add(id);maj();});
audio.addEventListener('ended',function(){if(joueBtn){joueBtn.classList.remove('joue');joueBtn.textContent='▶';joueBtn=null;}});
document.getElementById('cherche').addEventListener('input',function(e){var q=e.target.value.toLowerCase();document.querySelectorAll('section').forEach(function(s){s.style.display=!q||s.dataset.nom.indexOf(q)>=0?'':'none';});});
document.getElementById('eds').addEventListener('change',function(e){document.body.classList.toggle('sans-ed',!e.target.checked);});
document.getElementById('copier').addEventListener('click',function(){navigator.clipboard.writeText('OPENINGS '+[...choix].join(','));this.textContent='Copié ('+choix.size+')';var b=this;setTimeout(function(){b.textContent='Copier la sélection';},1500);});
document.getElementById('vider').addEventListener('click',function(){if(confirm('Tout décocher ?')){choix.clear();maj();}});
maj();
</script></body></html>`;
}

(async () => {
    const data = process.argv.includes('--page') ? require(RELEVE) : await recolter();
    fs.writeFileSync(SORTIE, page(data));
    const nb = data.reduce((a, s) => a + s.saisons.reduce((b, sa) => b + sa.themes.length, 0), 0);
    console.log(`\n✅ ${data.length} séries, ${nb} chansons → ${path.basename(SORTIE)}  (/prototypes/clash-openings-candidats)`);
})();
