// ════════════════════════════════════════════════════════════════
// 🎬 MANGANIME × ANILIST — LA FABRIQUE (et son rapport)
// ════════════════════════════════════════════════════════════════
// npm run bomb:anilist -- "<dossier de l'export AniList>"
//   (par défaut ~/Documents/ShonenMaster/data, qui porte media-full.jsonl)
//
// Écrit DEUX fichiers :
//   · bomb-anilist.json — ce que le jeu lit au démarrage (voir bomb-anilist.js) ;
//   · src/html/bomb-anilist-rapport.html — le rapport, servi sous
//     /prototypes/bomb-anilist, pour relire ce que la fabrique a décidé.
//
// ⚠️ À RELANCER APRÈS CHAQUE AJOUT AU MANGANIME (bombdata.json ou ses groupes
// dans character-variants.js). Une entrée ajoutée sans relance marche quand
// même — la liste passe d'abord —, mais elle n'est rattachée à aucune œuvre :
// on pourrait la citer, puis citer son titre AniList, et compter deux fois.
// Le serveur compte les entrées au démarrage et le dit.
//
// ⚠️ UNE ŒUVRE = L'ŒUVRE D'ORIGINE (Adem, 7 déc. 2026). DB et DBZ adaptent
// le même manga : une seule. Yu-Gi-Oh GX raconte autre chose : une autre.
// L'export n'a pas de lien « adapte » ; on l'approche par trois voies :
//   · les SUITES (`prequels`) entre titres qui commencent pareil ;
//   · les FILMS et OVA rattachés à leur série (« The Last: Naruto the Movie ») ;
//   · le MÊME TITRE entre un anime et un manga.
// ⚠️ ET TES GROUPES GAGNENT : deux groupes distincts de character-variants
// ne sont JAMAIS réunis par une chaîne de suites — sinon DB Super, dont la
// chaîne remonte à DBZ, avalerait DB. Ces refus sont listés dans le rapport.
// ════════════════════════════════════════════════════════════════
const fs = require('fs');
const path = require('path');
const os = require('os');
const readline = require('readline');
const { cle, cleSouple } = require('../bomb-anilist.js');

const DOSSIER = process.argv[2] || path.join(os.homedir(), 'Documents', 'ShonenMaster', 'data');
const RACINE = path.join(__dirname, '..');
const SORTIE_JEU = path.join(RACINE, 'bomb-anilist.json');
const SORTIE_RAPPORT = path.join(RACINE, 'src', 'html', 'bomb-anilist-rapport.html');

// Un titre « latin » : au moins les trois quarts de ses lettres en ASCII.
// Les titres coréens, russes ou japonais ne s'écrivent pas au clavier d'ici.
function latin(s) {
    const l = String(s || '').replace(/[\s\d\p{P}\p{S}]/gu, '');
    if (!l) return false;
    const a = l.replace(/[^\x00-\x7f]/g, '').length;
    return a / l.length >= 0.75;
}
const FORMATS = new Set(['TV', 'TV_SHORT', 'MOVIE', 'OVA', 'ONA', 'SPECIAL', 'MANGA', 'ONE_SHOT', 'NOVEL']);
const ANNEXES = new Set(['MOVIE', 'OVA', 'ONA', 'SPECIAL', 'TV_SHORT']);

// ── Les écritures d'un titre ──
// ⚠️ LE JOUEUR TAPE LE TITRE COURT. AniList écrit « Code Geass: Lelouch of
// the Rebellion », « Attack on Titan Season 2 », « Hellsing Ultimate (OVA) » ;
// personne ne tape ça. On prend donc, en plus du titre entier :
//   · la RACINE — avant les deux-points ou un tiret détaché, sans parenthèses
//     ni mention de saison ;
//   · CHAQUE MORCEAU, pas seulement le premier : « JoJo's Bizarre Adventure:
//     Golden Wind » se tape « Golden Wind », « Ijiranaide, Nagatoro-san » se
//     tape « Nagatoro-san » ;
//   · le morceau SANS son article : « The Quintessential Quintuplets » ;
//   · le nom à HONORIFIQUE qui ouvre ou ferme un titre : « Uzaki-chan wa
//     Asobitai! » → « Uzaki-chan », « Gekkan Shoujo Nozaki-kun » →
//     « Nozaki-kun ». ⚠️ Avec son honorifique : « Yamada » seul désignerait
//     n'importe quoi.
// Les morceaux génériques (« Movie », « Season 2 », « OVA ») sont écartés.
const SAISON = /\s+(?:(?:season|saison|part|partie|cour)\s*\d+\b.*|\d+(?:st|nd|rd|th)\s+season.*|(?:the\s+)?final\s+(?:season|chapters?).*)$/i;
const GENERIQUE = /^(?:the\s+)?(?:movie|the movie|film|animation|anime|season|saison|ova|oav|ona|special|specials|tv|part|partie|cour|recap|prologue|epilogue|final|zero|\d|\d+(?:st|nd|rd|th))$/i;
const HONO = '(?:san|kun|chan|sama|senpai|sensei)';
const racine = t => String(t).replace(/\s*\([^)]*\)\s*$/, '').split(/\s*:\s|\s+-\s+|\s+–\s+/)[0].replace(SAISON, '').trim();
function variantes(t) {
    const s = String(t).replace(/\s*\([^)]*\)\s*/g, ' ').replace(/\s*\[[^\]]*\]\s*/g, ' ').trim();
    const r = racine(t);
    const out = new Set([r]);
    const morceaux = s.split(/\s*[:,]\s*|\s+-\s+|\s+–\s+|\s+~\s*/);
    for (const seg of morceaux) {
        const p = seg.replace(SAISON, '').replace(/[~]+$/, '').trim();
        if (!p || GENERIQUE.test(p)) continue;
        out.add(p);
        const sansArticle = p.replace(/^(?:the|a|an)\s+/i, '');
        if (sansArticle !== p) out.add(sansArticle);
        const debut = p.match(new RegExp('^(.*?\\S[\\s-]' + HONO + ')\\s', 'i'));
        if (debut) out.add(debut[1]);
        const fin = p.match(new RegExp('\\s(\\S+[\\s-]' + HONO + ')$', 'i'));
        if (fin) out.add(fin[1]);
    }
    // ⚠️ DEUX CARACTÈRES SEULEMENT POUR LA RACINE (« 86 », « K ») : un
    // morceau de deux lettres arraché au milieu d'un titre ne désigne rien.
    return [...out].filter(v => {
        const k = cle(v);
        if (!k || GENERIQUE.test(v.trim())) return false;
        return k.length >= 3 || (k.length >= 2 && v === r);
    });
}

(async () => {
    const fichier = path.join(DOSSIER, 'media-full.jsonl');
    if (!fs.existsSync(fichier)) { console.error('❌ Introuvable : ' + fichier); process.exit(1); }

    // ── 1. L'export ──
    // 🖼️ La jaquette : on ne garde que « anime/<fichier> » — l'adresse entière
    // pèserait 8 Mo de plus sur 100 000 œuvres. Toutes les fiches de l'export
    // suivent le même motif (vérifié sur les 118 455), le jeu le recompose.
    const jaquette = (u) => { const x = /\/media\/(anime|manga)\/cover\/medium\/([^/]+)$/.exec(u || ''); return x ? x[1] + '/' + x[2] : null; };
    const medias = new Map();
    const rl = readline.createInterface({ input: fs.createReadStream(fichier), crlfDelay: Infinity });
    for await (const ligne of rl) {
        if (!ligne.trim()) continue;
        const m = JSON.parse(ligne);
        if (!FORMATS.has(m.format)) continue;
        const titres = [...new Set([m.title, m.romaji, ...(m.aliases || [])].filter(t => t && latin(t)))];
        if (!titres.length) continue;
        medias.set(m.id, { id: m.id, type: m.type, format: m.format, titre: m.title || m.romaji, romaji: m.romaji,
            annee: m.year, pop: m.popularity || 0, titres, cov: jaquette(m.cover), prequels: (m.prequels || []).map(p => (typeof p === 'object' ? p.id : p)) });
    }
    console.log('📚 ' + medias.size + ' fiches AniList lues');

    // ── 2. Tes listes ──
    const liste = require(path.join(RACINE, 'bombdata.json')).Character.Manganime.map(e => e.toUpperCase());
    const groupes = require(path.join(RACINE, 'character-variants.js')).CHARACTER_VARIANTS.Manganime;
    const groupeDe = new Map();      // entrée → n° de groupe manuel
    liste.forEach((e, i) => groupeDe.set(e, 'e' + i));
    groupes.forEach((g, i) => g.forEach(e => groupeDe.set(e.toUpperCase(), 'g' + i)));
    const membres = new Map();       // n° de groupe → ses entrées présentes dans la liste
    for (const e of liste) { const g = groupeDe.get(e); if (!membres.has(g)) membres.set(g, []); membres.get(g).push(e); }

    // ── 3. Les index de titres ──
    // `entier` : le titre complet ; `morceau` : ses écritures courtes.
    // Chacun en clé stricte et en clé souple.
    const entier = new Map(), entierS = new Map(), morceau = new Map(), morceauS = new Map();
    const poser = (idx, k, id) => { if (!k) return; if (!idx.has(k)) idx.set(k, new Set()); idx.get(k).add(id); };
    for (const m of medias.values()) {
        m.cles = new Set();
        for (const t of m.titres) {
            poser(entier, cle(t), m.id); poser(entierS, cleSouple(t), m.id);
            m.cles.add(cle(t));
            for (const v of variantes(t)) {
                poser(morceau, cle(v), m.id); poser(morceauS, cleSouple(v), m.id);
                m.cles.add(cle(v));
            }
        }
        m.tete = cleSouple(racine(m.titre)).slice(0, 5);
        m.rac = cleSouple(racine(m.titre));
        m.souples = m.titres.map(cleSouple);
    }
    // Les fiches que désigne un nom : titre entier d'abord, morceau ensuite.
    const candidats = e => {
        for (const [idx, k, par] of [[entier, cle(e), 'titre'], [entierS, cleSouple(e), 'titre'], [morceau, cle(e), 'morceau'], [morceauS, cleSouple(e), 'morceau']]) {
            const x = idx.get(k);
            if (x && x.size) return { ids: [...x], par };
        }
        return { ids: [], par: null };
    };

    // ── 4. Les composantes : union-find, avec des groupes manuels GELÉS ──
    const parent = new Map();
    const gel = new Map();           // racine → ensemble des groupes manuels qu'elle porte
    const trouve = x => { while (parent.get(x) !== x) { parent.set(x, parent.get(parent.get(x))); x = parent.get(x); } return x; };
    const refus = [];
    const unir = (a, b, pourquoi) => {
        const ra = trouve(a), rb = trouve(b);
        if (ra === rb) return true;
        const ga = gel.get(ra), gb = gel.get(rb);
        if (ga && gb && ga.size && gb.size && ![...ga].some(x => gb.has(x))) { refus.push([a, b, pourquoi]); return false; }
        parent.set(rb, ra);
        if (gb) { const s = gel.get(ra) || new Set(); gb.forEach(x => s.add(x)); gel.set(ra, s); }
        return true;
    };
    for (const id of medias.keys()) parent.set(id, id);

    // 4a. Rattacher chaque entrée à LA fiche la plus populaire qui porte ce nom,
    // et geler sa composante au nom de ton groupe.
    // ⚠️ La fiche, pas le plus gros paquet : « FAIRY TAIL » partait sinon sur
    // Seven Deadly Sins, via une fiche croisée « Fairy Tail × Nanatsu no Taizai ».
    // ⚠️ LES ENTRÉES QU'ON NE RATTACHE PAS, et pourquoi chacune. Le rapport
    // (« réunies ») est ce qui les a trouvées : relu le 7 déc. 2026, une seule
    // réunion sur quinze était fausse.
    //   · PHANTOM BLOOD, BATTLE TENDENCY — la série TV de 2012 couvre les
    //     parties 1 et 2, et AniList lui donne leurs noms : rattachées, elles
    //     se seraient fondues dans JOJO. Ta liste fait de chaque partie une
    //     œuvre (GOLDEN WIND, STONE OCEAN…) ; celles-ci gardent leur œuvre à
    //     elles, et leurs noms restent réservés.
    const NE_PAS_RATTACHER = new Set(['PHANTOM BLOOD', 'BATTLE TENDENCY']);
    const rattache = new Map(), choisi = new Map();
    for (const e of liste) {
        const cand = NE_PAS_RATTACHER.has(e) ? { ids: [], par: null } : candidats(e);
        rattache.set(e, cand);
        if (!cand.ids.length) continue;
        const top = cand.ids.map(i => medias.get(i)).sort((x, y) => y.pop - x.pop)[0];
        choisi.set(e, top.id);
        const r = trouve(top.id);
        const g = gel.get(r) || new Set(); g.add(groupeDe.get(e)); gel.set(r, g);
    }
    const parGroupe = new Map();
    for (const [e, id] of choisi) { const g = groupeDe.get(e); if (!parGroupe.has(g)) parGroupe.set(g, []); parGroupe.get(g).push(id); }
    for (const ids of parGroupe.values()) for (let i = 1; i < ids.length; i++) unir(ids[0], ids[i], 'groupe manuel');

    // 4b. Les suites — SEULEMENT entre titres qui commencent pareil.
    // ⚠️ Sans cette garde, un crossover déclaré « suite » soudait deux
    // franchises, et des paquets de quarante fiches se formaient.
    // ⚠️ Sauf pour un film ou une OVA dont un titre CONTIENT celui de la
    // série : « The Last: Naruto the Movie » ne commence pas par « Naruto ».
    // ⚠️ JOJO : UNE PARTIE EST UNE ŒUVRE (23 déc. 2026). AniList déclare l anime
    // Steel Ball Run comme la SUITE de Stone Ocean, et la règle des suites les
    // fondait : « SBR » validait Stone Ocean, et Steel Ball Run restait citable
    // à côté. Deux fiches qui nomment deux parties différentes ne s unissent
    // jamais ; et une fiche qui nomme une partie rejoint l œuvre de TON entrée (4d).
    const PARTIES_JOJO = ['PHANTOM BLOOD', 'BATTLE TENDENCY', 'STARDUST CRUSADERS', 'DIAMOND IS UNBREAKABLE', 'GOLDEN WIND', 'STONE OCEAN', 'STEEL BALL RUN', 'JOJOLION', 'JOJOLANDS'];
    const partieDe = (md) => {
        // ⚠️ Seulement une fiche JoJo : « Golden Wind » ou « Stone Ocean » peuvent titrer autre chose
        if (!md.souples.some(x => x.includes('jojo'))) return null;
        for (const p of PARTIES_JOJO) { const k = cleSouple(p); if (md.souples.some(x => x.includes(k))) return p; }
        return null;
    };
    // ⚠️ AVANT les suites : chaque partie est déjà soudée à ton entrée, donc GELÉE à
    // son groupe — une chaîne de suites (romans, mangas parties 3→8) ne peut plus
    // en souder deux, `unir` refuse.
    for (const p of PARTIES_JOJO) {
        if (!choisi.has(p)) continue;
        for (const md of medias.values()) if (partieDe(md) === p) unir(choisi.get(p), md.id, 'partie de JoJo');
    }
    const ordre = [...medias.values()].sort((x, y) => y.pop - x.pop);
    for (const m of ordre) for (const p of m.prequels) {
        const q = medias.get(p);
        if (!q || !q.tete) continue;
        const pm = partieDe(m), pq = partieDe(q);
        if (pm && pq && pm !== pq) continue;
        if (q.tete === m.tete) { unir(p, m.id, 'suite'); continue; }
        if (ANNEXES.has(m.format) && q.rac.length >= 5 && m.souples.some(s => s.includes(q.rac))) unir(p, m.id, 'film de la série');
    }
    // 4c. L'anime et le manga qui portent le même titre entier.
    for (const ids of entier.values()) {
        const l = [...ids].map(i => medias.get(i));
        const anim = l.filter(x => x.type === 'ANIME').sort((x, y) => y.pop - x.pop)[0];
        const mang = l.filter(x => x.type === 'MANGA').sort((x, y) => y.pop - x.pop)[0];
        if (anim && mang) unir(anim.id, mang.id, 'même titre');
    }

    // ── 5. Les œuvres ──
    const oeuvres = [];               // [titre, popularité, jaquette?] — la jaquette est celle de la tête
    const oeuvreDe = new Map();       // racine union-find → indice
    for (const m of ordre) {          // par popularité : la tête d'une œuvre est sa fiche la plus vue
        const r = trouve(m.id);
        if (!oeuvreDe.has(r)) { oeuvreDe.set(r, oeuvres.length); oeuvres.push(m.cov ? [m.titre, m.pop, m.cov] : [m.titre, m.pop]); }
    }
    const w = id => oeuvreDe.get(trouve(id));

    // Tes entrées. ⚠️ UN GROUPE SUIT SON MEMBRE RATTACHÉ : « HIGH SCHOOL OF
    // THE DEAD » trouvé, « HIGHSCHOOL OF THE DEAD » vient avec. Un groupe dont
    // aucun membre n'est sur AniList reçoit une œuvre à lui, qui ne sert qu'à
    // réserver ses clés.
    const manuel = new Map();         // ENTRÉE → indice
    for (const e of liste) if (choisi.has(e)) manuel.set(e, w(choisi.get(e)));
    for (const ms of membres.values()) {
        const lie = ms.find(e => manuel.has(e));
        const idx = lie ? manuel.get(lie) : (oeuvres.push([ms[0], 0]) - 1);
        for (const e of ms) if (!manuel.has(e)) manuel.set(e, idx);
    }

    // ── 6. Les clés ──
    // Rang 0 : le nom d'une de tes entrées — il lui appartient, toujours.
    // Rang 1 : un titre AniList entier.   Rang 2 : un morceau de titre.
    // À rang égal, la fiche la plus populaire qui porte la clé.
    const meilleur = new Map(), meilleurS = new Map();
    const proposer = (idx, k, oe, rang, pop) => {
        if (!k || k.length < 2) return;
        const c = idx.get(k);
        if (!c || rang < c.rang || (rang === c.rang && pop > c.pop)) idx.set(k, { w: oe, rang, pop });
    };
    for (const [e, oe] of manuel) { proposer(meilleur, cle(e), oe, 0, Infinity); proposer(meilleurS, cleSouple(e), oe, 0, Infinity); }
    for (const m of medias.values()) {
        const oe = w(m.id);
        for (const t of m.titres) {
            proposer(meilleur, cle(t), oe, 1, m.pop);
            // ⚠️ La clé souple d'un titre À SIGNES passe après celle d'un titre
            // qui n'en a pas : « blood » est à « Blood », pas à « Blood+ ».
            proposer(meilleurS, cleSouple(t), oe, cle(t) === cleSouple(t) ? 1 : 1.5, m.pop);
            for (const v of variantes(t)) {
                proposer(meilleur, cle(v), oe, 2, m.pop);
                proposer(meilleurS, cleSouple(v), oe, cle(v) === cleSouple(v) ? 2 : 2.5, m.pop);
            }
        }
    }
    const s = {}, l = {};
    for (const [k, c] of meilleur) s[k] = c.w;
    // `l` ne garde que ce que `s` ne sait pas déjà dire (voir `chercher`).
    for (const [k, c] of meilleurS) if (!(k in s)) l[k] = c.w;
    const m = {};
    for (const [e, oe] of manuel) m[e] = oe;
    const sortie = { fabrique: new Date().toISOString().slice(0, 10), n: liste.length, o: oeuvres, s, l, m };
    fs.writeFileSync(SORTIE_JEU, JSON.stringify(sortie));
    const taille = fs.statSync(SORTIE_JEU).size;
    console.log('💾 bomb-anilist.json — ' + oeuvres.length + ' œuvres, ' + (Object.keys(s).length + Object.keys(l).length) + ' clés, ' + (taille / 1048576).toFixed(1) + ' Mo');

    // ── 7. Le rapport ──
    const comp = new Map();
    for (const md of medias.values()) {
        const r = trouve(md.id);
        if (!comp.has(r)) comp.set(r, { pop: 0, meilleur: md, fiches: 0, atteinte: false });
        const c = comp.get(r); c.fiches++;
        if (md.pop > c.pop) { c.pop = md.pop; c.meilleur = md; }
    }
    // « ATTEINTE » = une de tes entrées la désigne déjà.
    const atteintes = new Set(manuel.values());
    for (const md of medias.values()) if (atteintes.has(w(md.id))) comp.get(trouve(md.id)).atteinte = true;
    const surs = [], douteux = [], introuvables = [];
    for (const e of liste) {
        const { ids, par } = rattache.get(e);
        if (!ids.length) { introuvables.push(e); continue; }
        const top = medias.get(choisi.get(e));
        const rTop = trouve(top.id);
        const rival = ids.map(i => medias.get(i)).filter(x => trouve(x.id) !== rTop).sort((x, y) => y.pop - x.pop)[0];
        if (rival && rival.pop > top.pop * 0.2) douteux.push({ e, par, top, rival });
        else surs.push({ e, par, top });
    }
    // Tes entrées que la fabrique RÉUNIT alors qu'aucun groupe ne le disait :
    // citer l'une bloquera désormais l'autre. C'est le but (« ASSASSINATION
    // CLASSROOM » et « ANSATSU KYOSHITSU » comptaient deux fois), mais c'est
    // aussi là qu'une erreur se verrait.
    const parOeuvre = new Map();
    for (const [e, oe] of manuel) { if (!parOeuvre.has(oe)) parOeuvre.set(oe, []); parOeuvre.get(oe).push(e); }
    const reunies = [...parOeuvre.entries()].filter(([, es]) => new Set(es.map(e => groupeDe.get(e))).size > 1)
        .map(([oe, es]) => ({ titre: oeuvres[oe][0], es }));
    const absents = [...comp.values()].filter(c => !c.atteinte && c.pop >= 15000).sort((x, y) => y.pop - x.pop);
    const vus = new Set();
    const conflits = refus.map(([a, b, why]) => [medias.get(a), medias.get(b), why])
        .filter(([a, b]) => { if (!a || !b || Math.min(a.pop, b.pop) < 5000) return false; const k = [trouve(a.id), trouve(b.id)].sort().join('-'); if (vus.has(k)) return false; vus.add(k); return true; })
        .sort((x, y) => Math.max(y[0].pop, y[1].pop) - Math.max(x[0].pop, x[1].pop));

    console.log('✅ sûres : ' + surs.length + ' · ❓ douteuses : ' + douteux.length + ' · ∅ hors AniList : ' + introuvables.length
        + ' · 🔗 œuvres qui réunissent plusieurs de tes groupes : ' + reunies.length
        + ' · ⚔️ fusions refusées : ' + conflits.length + ' · 📭 populaires absentes (≥ 15 000) : ' + absents.length);

    const h = x => String(x).replace(/&/g, '&amp;').replace(/</g, '&lt;');
    const fiche = md => '<a href="https://anilist.co/' + md.type.toLowerCase() + '/' + md.id + '" target="_blank">' + h(md.titre) + '</a> <small>' + md.format + ' · ' + (md.annee || '?') + ' · ' + md.pop.toLocaleString('fr-FR') + '</small>';
    const autres = md => md.titres.filter(t => t !== md.titre).slice(0, 4).map(h).join(' · ');
    const html = `<!DOCTYPE html><html lang="fr"><head><meta charset="UTF-8"><title>Manganime × AniList — rapport</title>
<style>body{background:#0b0a09;color:#f2ece0;font:15px/1.5 system-ui,sans-serif;padding:30px 40px;max-width:1200px}h1{font-size:28px}h2{margin-top:40px;color:#ffc94a}
small{color:#a39b8c}a{color:#9ecbff}table{border-collapse:collapse;width:100%}td{border-bottom:1px solid #ffffff14;padding:6px 8px;vertical-align:top}
td:first-child{font-weight:700;white-space:nowrap}.n{color:#a39b8c}details{margin:8px 0}summary{cursor:pointer;color:#ffc94a}</style></head><body>
<h1>Manganime × AniList — rapport de fabrication</h1>
<p class="n">Instantané du ${new Date().toLocaleString('fr-FR')} · ${liste.length} entrées, ${groupes.length} groupes · ${medias.size} fiches AniList · ${oeuvres.length} œuvres dans bomb-anilist.json.</p>
<p>✅ <b>${surs.length}</b> sûres · ❓ <b>${douteux.length}</b> douteuses · ∅ <b>${introuvables.length}</b> hors AniList · 🔗 <b>${reunies.length}</b> réunions de tes entrées · ⚔️ <b>${conflits.length}</b> fusions refusées · 📭 <b>${absents.length}</b> œuvres populaires que seul AniList apporte</p>

<h2>🔗 Tes entrées réunies en une seule œuvre (${reunies.length})</h2>
<p class="n">Aucun groupe ne les liait : elles comptaient pour deux. Citer l'une bloque maintenant les autres.</p>
<table>${reunies.map(r => `<tr><td>${h(r.titre)}</td><td>${r.es.map(h).join(' · ')}</td></tr>`).join('')}</table>

<h2>📭 Les œuvres populaires que seul AniList apporte (${absents.length})</h2>
<p class="n">Aucune de tes entrées ne les désigne. Elles deviennent citables par leurs titres AniList. Une œuvre = toute sa chaîne (saisons, suites, films, l'anime et son manga).</p>
<table>${absents.map((c, i) => `<tr><td>${i + 1}</td><td>${fiche(c.meilleur)}<br><small>${autres(c.meilleur)}</small></td><td class="n">${c.fiches} fiche(s)</td></tr>`).join('')}</table>

<h2>⚔️ Tes groupes qu'une chaîne de suites voulait réunir (${conflits.length})</h2>
<p class="n">Refusé à chaque fois : tes groupes gagnent (DB / DB Super, Yu-Gi-Oh / GX…).</p>
<table>${conflits.slice(0, 200).map(([a, b, why]) => `<tr><td>${why}</td><td>${fiche(a)}</td><td>${fiche(b)}</td></tr>`).join('')}</table>

<h2>❓ Les douteuses (${douteux.length})</h2>
<p class="n">Le même titre désigne plusieurs œuvres d'un poids comparable. La première est celle qui est retenue.</p>
<table>${douteux.map(d => `<tr><td>${h(d.e)}</td><td>${fiche(d.top)}<br><small>contre</small> ${fiche(d.rival)}</td><td class="n">par ${d.par}</td></tr>`).join('')}</table>

<h2>∅ Hors AniList (${introuvables.length})</h2>
<p class="n">Aucun titre AniList ne s'écrit ainsi : abréviations, titres français. Elles marchent telles quelles, par ta liste.</p>
<p>${introuvables.map(h).join(' · ')}</p>

<details><summary>✅ Les sûres (${surs.length})</summary><table>${surs.map(x => `<tr><td>${h(x.e)}</td><td>${fiche(x.top)}</td><td class="n">par ${x.par}</td></tr>`).join('')}</table></details>
</body></html>`;
    fs.writeFileSync(SORTIE_RAPPORT, html);
    console.log('📝 ' + path.relative(process.cwd(), SORTIE_RAPPORT) + ' — /prototypes/bomb-anilist');
})();
