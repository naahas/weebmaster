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
    // ⚠️ DUELS PROPRES À CHACUN ET SANS CHRONO, et c'est voulu : tout ce
    // fichier éprouve le TIRAGE, qui se mesure duel par duel au rythme du
    // test. Les duels communs (le défaut depuis le 10 déc. 2026) avancent
    // au minuteur du serveur ; ils ont leur bloc à eux, en fin de fichier.
    const etat = Object.assign(clash.etatNeuf(), { communs: false, chrono: false });
    return { roomCode: 'TEST', players, inProgress: false, clash: etat };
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
// ⚠️ « Presque personne » depuis le 10 déc. 2026 : quand la bande serrée
// d'une longue série ne contient plus que des déjà-vus, on les REMET plutôt
// que d'élargir l'écart (Adem). Mesuré : 2 retours sur 400 cartes. Au-delà
// de 1 %, ce n'est plus la bande qui manque, c'est la mémoire qui a raccourci.
const idsVus = [];
for (const m of mesures) idsVus.push(m.g, m.d);
ok(`⚠️ presque aucun personnage ne revient dans la série (${new Set(idsVus).size} têtes sur ${idsVus.length} cartes)`,
   idsVus.length - new Set(idsVus).size <= idsVus.length * 0.01,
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
// ⚠️ LE DÉBUT SE MESURE SUR CENT OUVERTURES, pas sur les trois premiers duels
// de la partie ci-dessus : la moyenne de trois nombres est un tirage. Elle est
// tombée de ×1,8 à ×3,3 le 10 déc. 2026 sans que la montée ait bougé — 73
// personnages ajoutés avaient simplement décalé le hasard grainé.
const ouvPlat = [];
for (let k = 0; k < 100; k++) {
    const g2 = salon(); g2.clash.montee = false;
    M.demarrer(g2, joueurs(g2));
    for (let i = 0; i < 3; i++) {
        const j = g2.clash.joueurs.ada;
        if (!j.gauche || !j.droite) break;
        ouvPlat.push({ e: ecart(j.gauche.valeur, j.droite.valeur) });
        M.choisir(g2, 'ada', j.gauche.valeur >= j.droite.valeur ? 'gauche' : 'droite');
        M.suivant(g2, 'ada');
    }
}
const pDeb = moy(ouvPlat);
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
// 🏁 LE PODIUM EST REVENU le 10 déc. 2026, avec Marathon et Survie : une
// partie a maintenant une fin et un vainqueur. Il avait été retiré le 6 déc.
// parce que le mode n'en avait pas.
const fin = diffuses.find((d) => d.evt === 'clash-fin');
ok('🏁 terminer diffuse le podium (`clash-fin`)', !!fin);
ok('… avec le classement', !!fin && fin.p.classement.length === 2);
ok('⚠️ … sans le temps cumulé, qui ne sert qu au tri', !!fin && fin.p.classement.every((l) => l.temps === undefined));
diffuses.length = 0;
gs = salon(); M.demarrer(gs, joueurs(gs));
M.terminer(gs, { annoncer: false });
ok('⚠️ l hôte qui REFERME son salon ne fait pas d éclair de podium',
    !diffuses.some((d) => d.evt === 'clash-fin'));

// ════════════════════════════════════════════════════════════════════
// ⚔️ MARATHON ET SURVIE — les duels communs (10 déc. 2026)
// ════════════════════════════════════════════════════════════════════
// ⚠️ La révélation et le duel suivant partent normalement sur un minuteur
// du serveur. Ici on les appelle à la main (`reveler`, `ouvrirDuel`) : le
// test dit QUOI se passe, pas QUAND. Les minuteurs restés armés sont coupés
// (`couper`) avant chaque bloc.
const { reveler, couper, ouvrirDuel } = M._interne;
function commun(noms, reglages) {
    const g = salon(noms);
    // ⚠️ nbDuels à 50 par défaut : le Marathon ∞ se joue chacun à son rythme
    // (`enCommun`), un bloc « communs » sans nombre de duels n'en serait plus un.
    Object.assign(g.clash, { communs: true, chrono: false, nbDuels: 50 }, reglages);
    envoyes.length = 0; diffuses.length = 0;
    const r = M.demarrer(g, joueurs(g));
    couper(g);
    return { g, r };
}
const bon = (g) => (g.clash.commun.gauche.valeur >= g.clash.commun.droite.valeur ? 'gauche' : 'droite');
const faux = (g) => (bon(g) === 'gauche' ? 'droite' : 'gauche');
const verdictDe = (pid) => [...envoyes].reverse().find((e) => e.pid === pid && e.evt === 'clash-verdict');

console.log('\n— 🔥 Paliers de série (Marathon) —');
{
    // Commune : ada répond juste dix fois, bob faux une fois sur deux.
    const { g } = commun(['ada', 'bob']);
    const paliers = () => diffuses.filter((d) => d.evt === 'clash-palier').map((d) => d.p.playerId + ':' + d.p.serie);
    for (let i = 0; i < 10; i++) {
        M.choisir(g, 'ada', bon(g)); M.choisir(g, 'bob', i % 2 ? bon(g) : faux(g));
        reveler(g); ouvrirDuel(g); couper(g);
    }
    ok('une annonce à 5 et une à 10, pour ada seule', paliers().join(',') === 'ada:5,ada:10', paliers().join(','));
    const s = commun(['ada', 'bob'], { mode: 'survie' }).g;
    for (let i = 0; i < 5; i++) { M.choisir(s, 'ada', bon(s)); M.choisir(s, 'bob', bon(s)); reveler(s); ouvrirDuel(s); couper(s); }
    ok('⚠️ et RIEN en Survie', paliers().length === 0, paliers().join(','));
}

console.log('\n— 🗳️ « Choix 2/3 » (Marathon) —');
{
    const { g } = commun(['ada', 'bob', 'cyd']);
    const d0 = envoyes.find((e) => e.evt === 'clash-duel');
    ok('le duel ouvre à 0/3', d0 && d0.p.compte && d0.p.compte.n === 0 && d0.p.compte.sur === 3, JSON.stringify(d0 && d0.p.compte));
    M.choisir(g, 'ada', bon(g)); M.choisir(g, 'bob', faux(g));
    const cs = diffuses.filter((d) => d.evt === 'clash-compte').map((d) => d.p);
    ok('chaque choix diffuse le compte : 1/3 puis 2/3', cs.map((c) => c.n + '/' + c.sur).join(',') === '1/3,2/3', JSON.stringify(cs));
    // 🗳️ Depuis le 10 déc. 2026 le compte dit QUI a voté (la rangée d'avatars
    // du bas), dans l'ordre — mais toujours pas OÙ.
    ok('⚠️ il dit qui, dans l’ordre, et JAMAIS le camp', cs.every((c) => Object.keys(c).sort().join() === 'n,qui,sur')
        && cs.map((c) => c.qui.join('+')).join(',') === 'ada,ada+bob', JSON.stringify(cs));
    couper(g);
    const s = commun(['ada', 'bob'], { mode: 'survie' }).g;
    M.choisir(s, 'ada', bon(s));
    ok('⚠️ rien de tout ça en Survie (la foule le dit déjà)', !diffuses.some((d) => d.evt === 'clash-compte'));
    couper(s);
}

console.log('\n— ⚔️ Duels communs —');
{
    const { g, r } = commun(['ada', 'bob', 'cyd']);
    ok('la partie démarre en duels communs', r.success && !!g.clash.commun);
    const duels = envoyes.filter((e) => e.evt === 'clash-duel');
    ok('chacun reçoit un duel', duels.length === 3);
    ok('⚠️ et c est LE MÊME pour tous', new Set(duels.map((d) => d.p.gauche.id + '|' + d.p.droite.id)).size === 1);
    ok('⚠️ sans aucun chiffre', duels.every((d) => d.p.gauche.valeur === undefined && d.p.droite.valeur === undefined));
    ok('le duel porte son numéro', duels.every((d) => d.p.n === 1));
    const v1 = M.choisir(g, 'ada', bon(g));
    ok('choisir ne révèle rien tout de suite', v1.ok && v1.attente && !envoyes.some((e) => e.evt === 'clash-verdict'));
    ok('⚠️ UN SEUL CHOIX : le second est refusé', !M.choisir(g, 'ada', faux(g)).ok);
    M.choisir(g, 'bob', faux(g));
    // cyd ne répond pas : le chrono aurait tranché.
    reveler(g); couper(g);
    ok('la révélation part pour tout le monde', ['ada', 'bob', 'cyd'].every((p) => !!verdictDe(p)));
    ok('ada a juste', verdictDe('ada').p.juste === true && verdictDe('ada').p.serie === 1);
    ok('bob a faux', verdictDe('bob').p.juste === false);
    ok('⚠️ PAS DE RÉPONSE = FAUX (jamais un camp au hasard)', verdictDe('cyd').p.juste === false && verdictDe('cyd').p.cote === null);
    ok('les chiffres arrivent avec la révélation', verdictDe('ada').p.gauche.valeur > 0);
    ouvrirDuel(g); couper(g);
    ok('le duel suivant porte le numéro 2', [...envoyes].reverse().find((e) => e.evt === 'clash-duel').p.n === 2);
    ok('⚠️ la série de bob repart de zéro', g.clash.joueurs.bob.serie === 0 && g.clash.joueurs.ada.serie === 1);
}
{
    // ⚠️ LA MONTÉE SUIT LE NUMÉRO DU DUEL, pas la série d'un joueur : un
    // joueur qui se trompe à chaque fois doit voir des duels qui se resserrent.
    const { g } = commun(['ada']);
    const ecarts = [];
    for (let i = 0; i < 30; i++) {
        const c = g.clash.commun;
        ecarts.push(M._interne.ecart(c.gauche.valeur, c.droite.valeur));
        M.choisir(g, 'ada', faux(g));
        reveler(g); ouvrirDuel(g); couper(g);
    }
    const m = (l) => l.reduce((s, x) => s + x, 0) / l.length;
    ok(`⚠️ la montée suit le numéro du duel, même sans série (×${m(ecarts.slice(0, 5)).toFixed(2)} → ×${m(ecarts.slice(20)).toFixed(2)})`,
        m(ecarts.slice(20)) < m(ecarts.slice(0, 5)) && g.clash.joueurs.ada.record === 0);
}
{
    const { g } = commun(['ada', 'bob'], { nbDuels: 3 });
    for (let i = 0; i < 3; i++) {
        M.choisir(g, 'ada', bon(g)); M.choisir(g, 'bob', i === 1 ? faux(g) : bon(g));
        reveler(g); couper(g);
        if (i < 2) { ouvrirDuel(g); couper(g); }
    }
    ok('Marathon à 3 : le dernier duel se dit dernier', verdictDe('ada').p.dernier === true);
    const t = M.classement(g);
    ok('⚠️ classé à la plus longue série', t[0].playerId === 'ada' && t[0].record === 3 && t[1].record === 1);
    M.terminer(g);
    ok('… et terminer donne le podium', diffuses.some((d) => d.evt === 'clash-fin'));
}
{
    // ⚠️ Égalité de série : les bonnes réponses départagent.
    const { g } = commun(['ada', 'bob'], { nbDuels: 4 });
    const plan = { ada: [1, 0, 1, 1], bob: [1, 1, 0, 0] };
    for (let i = 0; i < 4; i++) {
        M.choisir(g, 'ada', plan.ada[i] ? bon(g) : faux(g));
        M.choisir(g, 'bob', plan.bob[i] ? bon(g) : faux(g));
        reveler(g); couper(g);
        if (i < 3) { ouvrirDuel(g); couper(g); }
    }
    const t = M.classement(g);
    ok('⚠️ série égale (2 et 2) : celui qui a le plus de bonnes réponses passe devant',
        t[0].playerId === 'ada' && t[0].record === 2 && t[1].record === 2, JSON.stringify(t));
}

console.log('\n— ❤️ Survie —');
{
    const { g } = commun(['ada', 'bob', 'cyd'], { mode: 'survie', vies: 1 });
    ok('les vies sont posées', Object.values(g.clash.joueurs).every((j) => j.vies === 1));
    // Tout le monde se trompe : personne ne perd.
    for (const p of ['ada', 'bob', 'cyd']) M.choisir(g, p, faux(g));
    reveler(g); couper(g);
    ok('⚠️ TOUS LES SURVIVANTS SE TROMPENT : personne ne perd',
        Object.values(g.clash.joueurs).every((j) => !j.elimine && j.vies === 1) && verdictDe('ada').p.grace === true);
    ok('… et la partie continue', g.clash.active);
    ouvrirDuel(g); couper(g);
    ok('⚠️ en direct, on voit qui va où', (() => {
        diffuses.length = 0; M.choisir(g, 'ada', bon(g));
        const v = diffuses.find((d) => d.evt === 'clash-vote');
        return v && v.p.playerId === 'ada' && v.p.cote === bon(g);
    })());
    M.choisir(g, 'bob', faux(g)); M.choisir(g, 'cyd', bon(g));
    reveler(g); couper(g);
    ok('bob tombe', g.clash.joueurs.bob.elimine && g.clash.joueurs.bob.elimineAu === 2);
    ok('… et le sait', verdictDe('bob').p.elimine === true);
    ok('les camps de tous sont montrés à la révélation', verdictDe('ada').p.votes.length === 3);
    ouvrirDuel(g); couper(g);
    ok('⚠️ un éliminé ne peut plus choisir', !M.choisir(g, 'bob', bon(g)).ok);
    ok('… mais il reçoit encore le duel (il regarde)', [...envoyes].reverse().find((e) => e.pid === 'bob' && e.evt === 'clash-duel').p.elimine === true);
    M.choisir(g, 'ada', bon(g)); M.choisir(g, 'cyd', faux(g));
    diffuses.length = 0;
    reveler(g);
    ok('le dernier en lice gagne : la fin est annoncée', verdictDe('ada').p.dernier === true);
    couper(g);
    M.terminer(g);
    const f = diffuses.find((d) => d.evt === 'clash-fin');
    ok('🏁 podium : ada vainqueur, puis cyd (tombé au 3e), puis bob (au 2e)',
        f && f.p.gagnant === 'ada' && f.p.classement.map((l) => l.playerId).join() === 'ada,cyd,bob',
        f && f.p.classement.map((l) => l.playerId).join());
}
{
    const { g } = commun(['ada', 'bob'], { mode: 'survie', vies: 2 });
    M.choisir(g, 'ada', bon(g)); M.choisir(g, 'bob', faux(g));
    reveler(g); couper(g);
    ok('à deux vies, une erreur coûte une vie et pas la partie',
        g.clash.joueurs.bob.vies === 1 && !g.clash.joueurs.bob.elimine);
}
{
    const { g } = commun(['ada', 'bob'], { mode: 'survie', mouvement: false });
    diffuses.length = 0;
    M.choisir(g, 'ada', bon(g));
    ok('⚠️ mouvement éteint : AUCUN vote ne part avant le verdict',
        !diffuses.some((d) => d.evt === 'clash-vote'));
    M.choisir(g, 'bob', faux(g));
    reveler(g);
    const v = envoyes.find((d) => d.evt === 'clash-verdict');
    ok('mouvement éteint : le verdict porte tous les camps, avec playerId, et `ruee`',
        v && v.p.ruee === true && v.p.votes.length === 2 && v.p.votes.every((x) => x.playerId && x.cote));
}
{
    const { g } = commun(['ada', 'bob'], { mode: 'survie' });
    diffuses.length = 0;
    M.choisir(g, 'ada', bon(g));
    const v = diffuses.find((d) => d.evt === 'clash-vote');
    ok('mouvement allumé (défaut) : le vote part tout de suite, avec playerId', v && v.p.playerId === 'ada' && !!v.p.cote);
}
{
    const { g } = commun(['ada', 'bob'], { mode: 'survie' });
    g.clash.commun.n = 51;
    diffuses.length = 0;
    M.choisir(g, 'ada', bon(g));
    ok('⚠️ passé le 50e duel, plus de vote en direct', !diffuses.some((d) => d.evt === 'clash-vote'));
}
{
    const { g } = commun(['ada', 'bob', 'cyd'], { mode: 'survie' });
    M.quitter(g, 'bob'); M.quitter(g, 'cyd');
    ok('⚠️ en Survie, partir c est tomber — et le dernier restant gagne', !g.clash.active
        && diffuses.some((d) => d.evt === 'clash-fin' && d.p.gagnant === 'ada'));
}
{
    // Le palier du Marathon infini : il ne paie rien, les autres si.
    ok('⚔️ Marathon infini = sans fin', clash.sansFin({ mode: 'marathon', nbDuels: 0 }));
    ok('… Marathon à 30 ne l est pas', !clash.sansFin({ mode: 'marathon', nbDuels: 30 }));
    ok('… la Survie non plus', !clash.sansFin({ mode: 'survie', nbDuels: 0 }));
}

// 🤖 Les bots de mise au point choisissent un camp — sur la VRAIE horloge :
// leurs votes partent au minuteur, c'est le seul bloc qui attend (~5 s).
console.log('\n— 🤖 Les bots choisissent —');
(async () => {
    const g = salon(['ada', 'bot1', 'bot2']);
    for (const p of g.players.values()) if (p.playerId.startsWith('bot')) p.estBot = true;
    Object.assign(g.clash, { communs: true, chrono: false, mode: 'survie' });
    envoyes.length = 0; diffuses.length = 0;
    M.demarrer(g, joueurs(g));
    ok('ils n ont pas encore choisi à l ouverture', !g.clash.joueurs.bot1.choix && !g.clash.joueurs.bot2.choix);
    await new Promise((r) => setTimeout(r, 4800));
    ok('⚠️ les bots ont choisi un camp tout seuls',
        ['bot1', 'bot2'].every((b) => ['gauche', 'droite'].includes(g.clash.joueurs[b].choix)));
    ok('… et leur vote part en direct comme celui d un joueur',
        diffuses.filter((d) => d.evt === 'clash-vote').length === 2);
    ok('… mais l humain, lui, n a rien choisi à sa place', !g.clash.joueurs.ada.choix);
    couper(g);

    // ── ♾️ Le vivier épuisé ──────────────────────────────────────────
    // ⚠️ Une série très longue sur le plus petit vivier : les cartes vues
    // doivent REVENIR plutôt que de finir la partie ou d'élargir l'écart,
    // et jamais le même duel deux fois d'affilée.
    console.log('\n— ♾️ Le vivier épuisé —');
    for (const [theme, filtre, n] of [['fans', 'protagonistes', 600], ['episodes', 'tout', 600]]) {
        const gl = salon(['long']);
        Object.assign(gl.clash, { theme, filtre, nbDuels: 0, mode: 'marathon' });
        M.demarrer(gl, joueurs(gl));
        let joues = 0, memeDuel = 0, avant = null;
        const taille = gl.clash.joueurs.long ? new Set() : null;
        for (let i = 0; i < n; i++) {
            const j = gl.clash.joueurs.long;
            if (!j || j.fini || !j.gauche || !j.droite) break;
            const cle = [j.gauche.id, j.droite.id].sort().join('|');
            if (cle === avant) memeDuel++;
            avant = cle;
            taille.add(j.gauche.id); taille.add(j.droite.id);
            joues++;
            M.choisir(gl, 'long', j.gauche.valeur >= j.droite.valeur ? 'gauche' : 'droite');
            M.suivant(gl, 'long');
        }
        ok(`${theme}/${filtre} : ${n} duels d affilée sans que la partie s arrête`, joues === n, `arrêtée à ${joues}`);
        ok('… jamais le même duel deux fois de suite', memeDuel === 0, `${memeDuel} répétitions`);
        ok(`… et les cartes ont bien tourné (${taille.size} différentes)`, taille.size > 50);
        couper(gl);
    }
    console.log(`\n${vert ? '✓' : ''} ${vert} verts, ${rouge} rouge${rouge > 1 ? 's' : ''}`);
    process.exit(rouge ? 1 : 0);
})();
