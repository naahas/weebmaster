// ⚔️ Éprouve le moteur de Clash SANS serveur : pas de socket, pas de salon,
// pas de base. Faux `gameState`, faux `diffuser` / `versJoueur`.
//
// ⚠️ CE QUE CE FICHIER GARDE, C'EST L'HONNÊTETÉ DU DUEL. Deux choses
// peuvent tuer le mode sans rien casser visiblement :
//   — le chiffre de la carte cachée qui part trop tôt, et le jeu se gagne
//     dans l'onglet réseau ;
//   — un tirage qui pose des duels illisibles (deux inconnus) ou évidents
//     (182 116 contre 31).
// Si une de ces assertions tombe, le mode est encore debout mais il n'est
// plus intéressant.
//
//   npm run test:clash

const clash = require('../server-clash');

let vert = 0;
let rouge = 0;
function ok(titre, condition, detail) {
    if (condition) { vert++; console.log(`  ✓ ${titre}`); }
    else { rouge++; console.log(`  ✗ ${titre}${detail ? `\n      ${detail}` : ''}`); }
}

// ── un salon de pacotille ────────────────────────────────────────────
const envoyes = [];
const diffuses = [];
function salon(noms = ['ada']) {
    const players = new Map();
    noms.forEach((n, i) => players.set('s' + i, { playerId: n, username: n.toUpperCase() }));
    return { roomCode: 'TEST', players, inProgress: false, clash: clash.etatNeuf() };
}
// Un hasard reproductible : deux exécutions du test voient la même partie.
let graine = 20261205;
const dés = () => { graine = (graine * 1664525 + 1013904223) % 4294967296; return graine / 4294967296; };

const M = clash.creerModule({
    diffuser: (gs, evt, p) => diffuses.push({ evt, p }),
    versJoueur: (gs, pid, evt, p) => envoyes.push({ pid, evt, p }),
    recordFinishedGame: () => {},
    hasard: dés,
});
const joueurs = (gs) => [...gs.players.values()];
const dernierDuel = (pid) => [...envoyes].reverse().find((e) => e.pid === pid && e.evt === 'clash-duel').p;

// ── le vivier ────────────────────────────────────────────────────────
console.log('\n— Le vivier —');
const V = clash.charger();
ok(`${V.length} personnages chargés`, V.length > 400, `seulement ${V.length}`);
ok('trié par poids décroissants', V.every((p, i) => !i || V[i - 1].poids >= p.poids));
ok('chacun a un portrait et un nom', V.every((p) => p.img && p.nom && p.soustitre));
ok('aucun à zéro', V.every((p) => p.valeur > 0));
ok('aucun doublon de fiche MAL', new Set(V.map((p) => p.malId)).size === V.length);

// ── les filtres ──────────────────────────────────────────────────────
console.log('\n— 🔍 Les filtres —');
const dispo = clash.filtresDisponibles();
ok('« tout » existe et n enlève rien', clash.charger('tout').length === V.length);
// ⚠️ Un filtre inventé doit RENDRE TOUT, jamais un tableau vide : un salon
// ouvert avec une vieille valeur doit rester jouable. Un vivier vide aurait
// donné une partie qui démarre et ne pose aucun duel — une panne muette.
ok('⚠️ un filtre inconnu retombe sur « tout »',
    clash.charger('pizza').length === V.length);
ok('`filtresDisponibles` rend un nom et un compte pour chacun',
    dispo.length >= 2 && dispo.every((f) => f.id && f.nom && typeof f.combien === 'number'),
    JSON.stringify(dispo));

const P = clash.charger('protagonistes');
ok(`« Protagonistes » réunit ${P.length} personnages`, P.length >= clash.MIN_VIVIER,
    `${P.length} < ${clash.MIN_VIVIER} — la récolte des rôles n a pas tourné ?`);
ok('… tous marqués `principal`', P.every((p) => p.principal === true));
ok('… et c est bien un SOUS-ensemble', P.length < V.length && P.every((p) => V.includes(p)));
ok('… trié comme le reste', P.every((p, i) => !i || P[i - 1].poids >= p.poids));

// ⚠️ LE CONTROLE QUI COMPTE : une partie filtrée ne doit tirer QUE dedans.
// Sans lui, brancher le filtre sur deux des trois points de tirage aurait
// suffi à le faire « marcher » — et le troisième aurait sorti des seconds
// rôles au milieu d une partie de protagonistes, une fois sur dix.
{
    const gs = salon(['pro']);
    gs.clash.filtre = 'protagonistes';
    M.demarrer(gs, joueurs(gs));
    const ids = new Set(P.map((p) => p.id));
    let dehors = null;
    for (let i = 0; i < 25 && !dehors; i++) {
        const j = gs.clash.joueurs.pro;
        if (!j || !j.gauche) break;
        for (const c of [j.gauche, j.droite]) if (c && !ids.has(c.id)) dehors = c;
        M.choisir(gs, 'pro', j.gauche.valeur >= j.droite.valeur ? 'gauche' : 'droite');
        M.suivant(gs, 'pro');
    }
    ok('⚠️ 25 duels filtrés ne sortent JAMAIS du sous-ensemble', !dehors,
        dehors ? `${dehors.nom} (${dehors.soustitre}) n est pas protagoniste` : '');
}

// ⚠️ UN FILTRE TROP MAIGRE EST REFUSE, pas joué de travers. Sous le plancher,
// le tirage relâche sa bande tout seul : le mode deviendrait répétitif ET
// plus facile sans rien à l écran pour le dire. On s en fabrique un exprès.
{
    clash.FILTRES.fans.zzz_maigre = { nom: 'Maigre', garde: (p) => p.valeur > 170000 };
    const gs = salon(['x']);
    gs.clash.filtre = 'zzz_maigre';
    const r = M.demarrer(gs, joueurs(gs));
    ok('⚠️ un filtre sous le plancher refuse de démarrer', r && r.success === false,
        JSON.stringify(r));
    ok('… et le refus NOMME le filtre et le compte',
        !!(r && /Maigre/.test(r.error) && new RegExp(String(clash.MIN_VIVIER)).test(r.error)),
        r && r.error);
    ok('… sans laisser la partie en cours', !gs.inProgress && !gs.clash.active);
    delete clash.FILTRES.fans.zzz_maigre;
}

// ── 🎯 LES THÈMES ────────────────────────────────────────────────────
// Un thème, c'est un fichier, un nombre et un dossier d'images. Tout le
// reste du moteur ne connaît que `valeur` — ce bloc éprouve que le second
// axe arrive bien jusque-là, et surtout les deux choses qui peuvent casser
// EN SILENCE : un `poids` confondu avec la `valeur`, et une jaquette dont
// le nom de fichier ne correspond à rien.
console.log('\n— 🎯 Le thème « Épisodes » —');
const T = clash.charger('tout', 'episodes');
ok(`${T.length} séries chargées`, T.length >= 120, `seulement ${T.length}`);
ok('chacune a une jaquette, un nom et un nombre',
    T.every((s) => s.img && s.nom && s.valeur > 0));
// ⚠️⚠️ ET AUCUN SOUS-TITRE (Adem, 7 déc. 2026 : « enlève la date en dessous
// du nom de la série pour pas induire en erreur »). L'année y a figuré une
// journée et elle MENTAIT : le nombre compare toute la franchise — Dragon
// Ball Z court jusqu'en 1996 —, alors que l'année est celle du PREMIER
// épisode. Sous un nombre qui couvre vingt ans, elle se lit comme sa date.
ok('⚠️ aucune ne porte de sous-titre — surtout pas son année',
    T.every((s) => !s.soustitre),
    JSON.stringify(T.filter((s) => s.soustitre).slice(0, 3).map((s) => [s.nom, s.soustitre])));
ok('triée par poids décroissant', T.every((s, i) => !i || T[i - 1].poids >= s.poids));
ok('aucun doublon de fiche MAL', new Set(T.map((s) => s.malId)).size === T.length);

// ⚠️⚠️ LE CONTROLE QUI JUSTIFIE TOUTE LA DISTINCTION. Sur « Fans » les deux
// champs sont le même, ce qui l'a longtemps rendue invisible. Ici ils
// divergent : si quelqu un recâble le tri sur `valeur`, tous les duels
// partiront de séries-fleuves — jouable, mais plus du tout le même mode.
const memeOrdre = T.every((s, i) => !i || T[i - 1].valeur >= s.valeur);
ok('⚠️ `poids` et `valeur` DIVERGENT vraiment sur ce thème', !memeOrdre,
    'le vivier est trié par épisodes : la notoriété ne sert plus à rien');

// ⚠️ LE NOM DE FICHIER SE FABRIQUE DEPUIS LE NOM DE LA SÉRIE (`identifiant`),
// et c'est le seul endroit du mode où une carte peut sortir SANS IMAGE sans
// qu'aucune assertion ne s'en plaigne : le duel se joue, on ne voit rien.
{
    const fs = require('fs'), path = require('path');
    const dossier = path.join(__dirname, '..', 'src', 'img', 'animepic');
    const manquantes = T.filter((s) => !fs.existsSync(path.join(dossier, path.basename(s.img))));
    ok('⚠️ chaque jaquette existe vraiment sur le disque', manquantes.length === 0,
        manquantes.slice(0, 5).map((s) => `${s.nom} → ${s.img}`).join(', '));
}

ok('« Protagonistes » n est PAS proposé sur les séries',
    !clash.filtresDisponibles('episodes').some((f) => f.id === 'protagonistes'));
// ⚠️ Même règle que les filtres : un thème inventé retombe sur le défaut,
// jamais sur un vivier vide. Un vieux salon doit rester jouable.
ok('⚠️ un thème inconnu retombe sur « Fans »',
    clash.charger('tout', 'pizza').length === V.length);
ok('`themesDisponibles` rend un nom et une unité pour chacun',
    clash.themesDisponibles().length >= 2
    && clash.themesDisponibles().every((t) => t.id && t.nom && t.unite),
    JSON.stringify(clash.themesDisponibles()));

// ⚠️⚠️ LES TROIS TEXTES DU THÈME, ET POURQUOI CE CONTRÔLE EXISTE. `question`
// était écrite EN DUR dans le gabarit : l'axe des épisodes demandait « Qui
// est le plus populaire ? » au-dessus de deux séries qu'on compare en
// LONGUEUR. Aucun test ne lisait ce texte — c'est un rendu qui l'a trouvé.
// On exige donc que chaque thème porte les trois, et qu'ils soient DISTINCTS
// d'un thème à l'autre : deux axes qui posent la même question, c'est qu'un
// des deux a été ajouté sans qu'on y pense.
{
    const T3 = Object.entries(clash.THEMES);
    ok('⚠️ chaque thème porte nom, unité ET question',
        T3.every(([, t]) => t.nom && t.unite && t.question),
        JSON.stringify(T3.map(([id, t]) => [id, t.nom, t.unite, t.question])));
    for (const clef of ['nom', 'unite', 'question']) {
        const vus = T3.map(([, t]) => t[clef]);
        ok(`⚠️ … et son « ${clef} » n est partagé par aucun autre`,
            new Set(vus).size === vus.length, vus.join(' | '));
    }
}

// Une vraie partie sur l'axe : le tirage, la bande d'écart et la mémoire des
// vus ne connaissent que `valeur`, donc ils doivent marcher tels quels.
{
    const gse = salon(['eps']);
    gse.clash.theme = 'episodes';
    const r = M.demarrer(gse, joueurs(gse));
    ok('une partie démarre sur le thème des séries', r.success, JSON.stringify(r));
    const ids = new Set(T.map((s) => s.id));
    const mes = [];
    let dehors = null;
    for (let i = 0; i < 40; i++) {
        const j = gse.clash.joueurs.eps;
        if (!j || !j.gauche || !j.droite) break;
        for (const c of [j.gauche, j.droite]) if (!ids.has(c.id)) dehors = c;
        mes.push({ g: j.gauche.valeur, d: j.droite.valeur });
        M.choisir(gse, 'eps', j.gauche.valeur >= j.droite.valeur ? 'gauche' : 'droite');
        M.suivant(gse, 'eps');
    }
    ok(`${mes.length} duels de séries enchaînés`, mes.length >= 30, `seulement ${mes.length}`);
    ok('⚠️ aucune carte ne vient de l autre vivier', !dehors,
        dehors ? `${dehors.nom} n est pas une série` : '');
    // ⚠️ 144 valeurs d épisodes sont partagées sur ce fichier : l interdiction
    // de l égalité parfaite compte ENCORE PLUS ici que sur les favoris.
    ok('⚠️ aucun duel à égalité parfaite', mes.every((m) => m.g !== m.d));
    const vu = dernierDuel('eps');
    ok('la jaquette part sous `/animepic/`', /^\/animepic\//.test(vu.droite.img), vu.droite.img);
    ok('⚠️ et le nombre d épisodes de la carte cachée ne part pas',
        vu.droite.valeur === undefined, JSON.stringify(vu.droite));
}

// ── ce que le client reçoit ──────────────────────────────────────────
console.log('\n— ⚠️ Le chiffre caché ne part pas avec le duel —');
let gs = salon();
envoyes.length = 0;
const dep = M.demarrer(gs, joueurs(gs));
ok('la partie démarre', dep.success, JSON.stringify(dep));
let duel = dernierDuel('ada');
ok('deux cartes sont envoyées', !!(duel.gauche && duel.droite));
ok('⚠️ la carte de DROITE n’a pas de valeur', duel.droite.valeur === undefined,
   `reçu ${JSON.stringify(duel.droite)}`);
ok('⚠️ au premier duel la GAUCHE non plus', duel.gauche.valeur === undefined,
   `reçu ${JSON.stringify(duel.gauche)}`);
ok('le portrait et la série, eux, passent', !!(duel.droite.img && duel.droite.soustitre));
const brut = JSON.stringify(duel);
const vg = V.find((p) => p.id === duel.gauche.id), vd = V.find((p) => p.id === duel.droite.id);
ok('⚠️ aucun des deux chiffres ne traîne dans la charge utile',
   !brut.includes(String(vg.valeur)) && !brut.includes(String(vd.valeur)));

// ── la règle du duel ─────────────────────────────────────────────────
console.log('\n— La règle —');
const bonCote = () => {
    const d = gs.clash.joueurs.ada;
    return d.gauche.valeur >= d.droite.valeur ? 'gauche' : 'droite';
};
let v = M.choisir(gs, 'ada', bonCote());
ok('choisir juste fait monter la série', v.ok && v.juste && v.serie === 1, JSON.stringify(v));
ok('les deux chiffres arrivent À LA RÉPONSE', v.gauche.valeur > 0 && v.droite.valeur > 0);
ok('le record suit la série', v.record === 1);
ok('⚠️ le camp qui CASSE est celui qui vaut le moins',
   v.perdant === (v.gauche.valeur < v.droite.valeur ? 'gauche' : 'droite'));
ok('un second clic sur le même duel est refusé', !M.choisir(gs, 'ada', 'gauche').ok);

M.suivant(gs, 'ada');
const mauvais = () => (gs.clash.joueurs.ada.gauche.valeur >= gs.clash.joueurs.ada.droite.valeur ? 'droite' : 'gauche');
v = M.choisir(gs, 'ada', mauvais());
ok('se tromper termine la série', v.ok && !v.juste && v.fini, JSON.stringify(v));
// ⚠️ LA RÉPONSE RENVOIE LA SÉRIE ATTEINTE, PAS ZÉRO. C'est ce nombre que
// l'écran de fin affiche en grand (« Fin de la série · 7 ») ; le remettre à
// zéro ici obligerait le client à l'avoir mémorisé de son côté. La remise
// à zéro se fait à `suivant`, quand la manche suivante commence vraiment.
ok('⚠️ et elle renvoie la série ATTEINTE, pour l’écran de fin', v.serie === 1, `reçu ${v.serie}`);
ok('⚠️ le record est gardé', v.record === 1);
ok('⚠️ et la perdante casse quand même', !!v.perdant);
M.suivant(gs, 'ada');
ok('la manche suivante repart de zéro, record intact',
   gs.clash.joueurs.ada.serie === 0 && gs.clash.joueurs.ada.record === 1);

// ── « le gagnant reste » ─────────────────────────────────────────────
console.log('\n— Le gagnant reste —');
gs = salon(); gs.clash.sousMode = 'reste'; envoyes.length = 0;
M.demarrer(gs, joueurs(gs));
const avant = { ...gs.clash.joueurs.ada };
const tenantAttendu = avant.gauche.valeur >= avant.droite.valeur ? avant.gauche : avant.droite;
M.choisir(gs, 'ada', avant.gauche.valeur >= avant.droite.valeur ? 'gauche' : 'droite');
M.suivant(gs, 'ada');
ok('⚠️ le tenant est celui qui VAUT le plus, pas celui qu’on a cliqué',
   gs.clash.joueurs.ada.gauche.id === tenantAttendu.id,
   `attendu ${tenantAttendu.nom}, reçu ${gs.clash.joueurs.ada.gauche.nom}`);
duel = dernierDuel('ada');
ok('et son chiffre est désormais visible', duel.gauche.valeur === tenantAttendu.valeur);
ok('celui du challenger reste caché', duel.droite.valeur === undefined);

// ── le tirage, la partie qui fait le mode ────────────────────────────
console.log('\n— ⚠️ Le tirage : ni pile ou face, ni évidence —');
const { ecartExige, ecart } = M._interne;
ok('l’écart exigé se resserre avec la série', ecartExige(0) > ecartExige(9) && ecartExige(9) > ecartExige(30));
ok('il part au-dessus du double', ecartExige(0) >= 2);
ok('et ne descend jamais sous 6 %', ecartExige(999) >= 1.05);

gs = salon(); envoyes.length = 0;
M.demarrer(gs, joueurs(gs));
const mesures = [];
for (let i = 0; i < 200; i++) {
    const j = gs.clash.joueurs.ada;
    if (!j.gauche || !j.droite) break;
    mesures.push({ serie: j.serie, e: ecart(j.gauche.valeur, j.droite.valeur),
                   bas: Math.min(j.gauche.valeur, j.droite.valeur),
                   g: j.gauche.id, d: j.droite.id });
    M.choisir(gs, 'ada', j.gauche.valeur >= j.droite.valeur ? 'gauche' : 'droite');
    M.suivant(gs, 'ada');
}
ok(`${mesures.length} duels enchaînés sans que le vivier s’épuise`, mesures.length >= 150);
// ⚠️ PERSONNE NE REVIENT DANS UNE MÊME SÉRIE. La mémoire ne portait d'abord
// que sur les 40 derniers vus : mesuré, un personnage reparaissait dès le
// 34e duel. Depuis, `vus` est exclu en entier — il repart à vide à chaque
// nouvelle série. Si cette assertion tombe, la mémoire a été raccourcie.
const idsVus = [];
for (const m of mesures) idsVus.push(m.g, m.d);
ok(`⚠️ aucun personnage ne revient dans la série (${new Set(idsVus).size} têtes sur ${idsVus.length} cartes)`,
   new Set(idsVus).size === idsVus.length,
   `${idsVus.length - new Set(idsVus).size} retour(s)`);
ok('⚠️ aucun duel à égalité parfaite — il n’aurait pas de réponse',
   mesures.every((m) => m.e > 1));
const evidents = mesures.filter((m) => m.e > 40).length;
ok(`presque aucun duel écrasé (${evidents}/${mesures.length} au-delà de ×40)`,
   evidents <= mesures.length * 0.06, `${evidents} duels trop faciles`);
const tot = mesures.filter((m) => m.bas < 500).length;
ok(`les parfaits inconnus restent rares (${tot}/${mesures.length} sous 500 favoris)`,
   tot <= mesures.length * 0.2, `${tot} duels entre méconnus`);
const tot5 = mesures.filter((m) => m.serie >= 12);
const moy = (l) => l.reduce((s, m) => s + m.e, 0) / (l.length || 1);

// ⚠️⚠️ L'OUVERTURE SE MESURE SUR CENT PARTIES, PAS SUR LES TROIS PREMIERS
// DUELS D'UNE SEULE. Le joueur de ce test répond toujours juste : sa série
// monte de 1 à 200, donc « serie < 3 » ne retenait que TROIS duels, et la
// moyenne de trois nombres n'est pas une mesure — c'est un tirage.
// Relevé le 7 déc. 2026 : la même assertion donnait ×4,41 puis ×2,35 **sans
// qu'une seule donnée de l'axe des favoris ait bougé**. Ce qui avait changé,
// c'est `clash-episodes.json`, passé de 157 à 196 séries : le bloc de l'autre
// axe tire dans le MÊME hasard graine, quelques appels de plus, et toute la
// suite du flux se décale. Une assertion sur les favoris tombait donc en
// ajoutant des séries. Cent ouvertures indépendantes, ça ne bouge plus.
const ouvertures = [];
for (let n = 0; n < 100; n++) {
    const g2 = salon(['ouv']);
    M.demarrer(g2, joueurs(g2));
    for (let i = 0; i < 3; i++) {
        const j = g2.clash.joueurs.ouv;
        if (!j || !j.gauche || !j.droite) break;
        ouvertures.push({ e: ecart(j.gauche.valeur, j.droite.valeur) });
        M.choisir(g2, 'ouv', j.gauche.valeur >= j.droite.valeur ? 'gauche' : 'droite');
        M.suivant(g2, 'ouv');
    }
}
const deb = ouvertures;
ok(`${deb.length} ouvertures mesurées (100 parties, 3 duels chacune)`, deb.length >= 290);
ok('⚠️ les duels tardifs sont PLUS serrés que les premiers',
   moy(tot5) < moy(deb), `début ×${moy(deb).toFixed(2)} contre suite ×${moy(tot5).toFixed(2)}`);
// ⚠️ LE SEUIL CHIFFRÉ, PAS SEULEMENT « PLUS PETIT ». Première version : seul
// le plancher de la bande se resserrait, le plafond restait à ×3,2 — l'écart
// moyen tombait de ×4,1 à ×2,0, une division par deux qui ne se SENTAIT pas
// en jouant. Depuis que le plafond suit, on descend sous ×1,6. Si cette
// assertion tombe, la montée est redevenue cosmétique.
ok(`⚠️ et vraiment serrés : ×${moy(tot5).toFixed(2)} au-delà du 12e duel`,
   moy(tot5) < 1.6, `×${moy(tot5).toFixed(2)}, trop large pour se sentir`);
ok(`les premiers restent lisibles : ×${moy(deb).toFixed(2)}`, moy(deb) > 2.4);

// ── la montée, débranchée ────────────────────────────────────────────
console.log('\n— ⚠️ Montée sur « Non » : aucune progression —');
gs = salon(); gs.clash.montee = false; envoyes.length = 0;
M.demarrer(gs, joueurs(gs));
const plat = [];
for (let i = 0; i < 160; i++) {
    const j = gs.clash.joueurs.ada;
    if (!j.gauche || !j.droite) break;
    plat.push({ serie: j.serie, e: ecart(j.gauche.valeur, j.droite.valeur) });
    M.choisir(gs, 'ada', j.gauche.valeur >= j.droite.valeur ? 'gauche' : 'droite');
    M.suivant(gs, 'ada');
}
const pDeb = moy(plat.filter((m) => m.serie < 3));
const pFin = moy(plat.filter((m) => m.serie >= 12));
ok('les duels tardifs ne sont PAS plus serrés', pFin > 1.8,
   `début ×${pDeb.toFixed(2)} contre suite ×${pFin.toFixed(2)}`);
ok(`l’écart reste du même ordre du début à la fin (×${pDeb.toFixed(1)} → ×${pFin.toFixed(1)})`,
   Math.abs(pFin - pDeb) < pDeb * 0.5);
ok('⚠️ et jamais d’égalité parfaite non plus', plat.every((m) => m.e > 1));

// ── reprise et départ ────────────────────────────────────────────────
console.log('\n— Reprise —');
gs = salon(['ada', 'bob']); envoyes.length = 0;
M.demarrer(gs, joueurs(gs));
ok('chaque joueur reçoit SON duel', envoyes.filter((e) => e.evt === 'clash-duel').length === 2);
const da = dernierDuel('ada'), db = dernierDuel('bob');
ok('les deux suites sont indépendantes', da.gauche.id !== db.gauche.id || da.droite.id !== db.droite.id);
let rep = M.etatPour(gs, 'ada');
ok('la reprise rend le duel en cours', rep.active && !!rep.duel && !rep.attend);
ok('⚠️ et elle ne divulgue pas le chiffre caché', rep.duel.droite.valeur === undefined);
M.choisir(gs, 'ada', 'gauche');
rep = M.etatPour(gs, 'ada');
ok('⚠️ après la réponse, la reprise sait qu’on attend', rep.attend === true);
ok('un joueur inconnu ne fait rien planter', M.etatPour(gs, 'zoe').active === false);
// 🚪 ⚠️ QUITTER NE DOIT PAS EFFACER LE JOUEUR, et le test disait l inverse.
// Son entrée porte son RECORD, que `recoltePourLeClassement` lit à la
// fermeture du salon : effacée, le palmarès du partant valait zéro. Ce
// contrôle-ci a donc changé de sens le 6 déc. 2026, avec la règle
// « quitter, c est finir ».
const recordBob = gs.clash.joueurs.bob.record;
M.quitter(gs, 'bob');
ok('⚠️ quitter NE SUPPRIME PAS l entrée — elle porte le record', !!gs.clash.joueurs.bob);
ok('… et le record y est intact', gs.clash.joueurs.bob.record === recordBob);
ok('… mais il n a plus de duel sous les yeux',
    !gs.clash.joueurs.bob.gauche && !gs.clash.joueurs.bob.droite);
ok('… et il est marqué fini', gs.clash.joueurs.bob.fini === true);

console.log('\n— Classement —');
const t = M.classement(gs);
ok('le classement liste les joueurs du salon', t.length === 2);
ok('il est trié par record décroissant', t.every((x, i) => !i || t[i - 1].record >= x.record));
M.terminer(gs);
ok('terminer coupe la partie', !gs.clash.active && !gs.inProgress);
// ⚠️ PAS DE PODIUM — décision d Adem du 6 déc. 2026. `clash-fin` partait
// d ici et personne ne l écoutait ; plutôt que de lui écrire un écran, on a
// retiré l événement. La comparaison se fait sur la page classement, entre
// tous les joueurs du site, pas entre les trois d un salon.
ok('⚠️ et ne diffuse AUCUN podium', !diffuses.some((d) => d.evt === 'clash-fin'));
ok('… le salon est ramené au lobby par `game-deactivated`, pas par Clash',
    !diffuses.some((d) => String(d.evt).startsWith('clash-podium')));

console.log(`\n${vert ? '✓' : ''} ${vert} verts, ${rouge} rouge${rouge > 1 ? 's' : ''}`);
process.exit(rouge ? 1 : 0);
