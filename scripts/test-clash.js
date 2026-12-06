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
ok('trié par favoris décroissants', V.every((p, i) => !i || V[i - 1].favoris >= p.favoris));
ok('chacun a un portrait et un nom', V.every((p) => p.img && p.nom && p.anime));
ok('aucun à zéro favori', V.every((p) => p.favoris > 0));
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
ok('… trié comme le reste', P.every((p, i) => !i || P[i - 1].favoris >= p.favoris));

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
        M.choisir(gs, 'pro', j.gauche.favoris >= j.droite.favoris ? 'gauche' : 'droite');
        M.suivant(gs, 'pro');
    }
    ok('⚠️ 25 duels filtrés ne sortent JAMAIS du sous-ensemble', !dehors,
        dehors ? `${dehors.nom} (${dehors.anime}) n est pas protagoniste` : '');
}

// ⚠️ UN FILTRE TROP MAIGRE EST REFUSE, pas joué de travers. Sous le plancher,
// le tirage relâche sa bande tout seul : le mode deviendrait répétitif ET
// plus facile sans rien à l écran pour le dire. On s en fabrique un exprès.
{
    clash.FILTRES.zzz_maigre = { nom: 'Maigre', garde: (p) => p.favoris > 170000 };
    const gs = salon(['x']);
    gs.clash.filtre = 'zzz_maigre';
    const r = M.demarrer(gs, joueurs(gs));
    ok('⚠️ un filtre sous le plancher refuse de démarrer', r && r.success === false,
        JSON.stringify(r));
    ok('… et le refus NOMME le filtre et le compte',
        !!(r && /Maigre/.test(r.error) && new RegExp(String(clash.MIN_VIVIER)).test(r.error)),
        r && r.error);
    ok('… sans laisser la partie en cours', !gs.inProgress && !gs.clash.active);
    delete clash.FILTRES.zzz_maigre;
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
ok('le portrait et la série, eux, passent', !!(duel.droite.img && duel.droite.anime));
const brut = JSON.stringify(duel);
const vg = V.find((p) => p.id === duel.gauche.id), vd = V.find((p) => p.id === duel.droite.id);
ok('⚠️ aucun des deux chiffres ne traîne dans la charge utile',
   !brut.includes(String(vg.favoris)) && !brut.includes(String(vd.favoris)));

// ── la règle du duel ─────────────────────────────────────────────────
console.log('\n— La règle —');
const bonCote = () => {
    const d = gs.clash.joueurs.ada;
    return d.gauche.favoris >= d.droite.favoris ? 'gauche' : 'droite';
};
let v = M.choisir(gs, 'ada', bonCote());
ok('choisir juste fait monter la série', v.ok && v.juste && v.serie === 1, JSON.stringify(v));
ok('les deux chiffres arrivent À LA RÉPONSE', v.gauche.valeur > 0 && v.droite.valeur > 0);
ok('le record suit la série', v.record === 1);
ok('⚠️ le camp qui CASSE est celui qui vaut le moins',
   v.perdant === (v.gauche.valeur < v.droite.valeur ? 'gauche' : 'droite'));
ok('un second clic sur le même duel est refusé', !M.choisir(gs, 'ada', 'gauche').ok);

M.suivant(gs, 'ada');
const mauvais = () => (gs.clash.joueurs.ada.gauche.favoris >= gs.clash.joueurs.ada.droite.favoris ? 'droite' : 'gauche');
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
const tenantAttendu = avant.gauche.favoris >= avant.droite.favoris ? avant.gauche : avant.droite;
M.choisir(gs, 'ada', avant.gauche.favoris >= avant.droite.favoris ? 'gauche' : 'droite');
M.suivant(gs, 'ada');
ok('⚠️ le tenant est celui qui VAUT le plus, pas celui qu’on a cliqué',
   gs.clash.joueurs.ada.gauche.id === tenantAttendu.id,
   `attendu ${tenantAttendu.nom}, reçu ${gs.clash.joueurs.ada.gauche.nom}`);
duel = dernierDuel('ada');
ok('et son chiffre est désormais visible', duel.gauche.valeur === tenantAttendu.favoris);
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
    mesures.push({ serie: j.serie, e: ecart(j.gauche.favoris, j.droite.favoris),
                   bas: Math.min(j.gauche.favoris, j.droite.favoris),
                   g: j.gauche.id, d: j.droite.id });
    M.choisir(gs, 'ada', j.gauche.favoris >= j.droite.favoris ? 'gauche' : 'droite');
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
const deb = mesures.filter((m) => m.serie < 3);
const moy = (l) => l.reduce((s, m) => s + m.e, 0) / (l.length || 1);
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
    plat.push({ serie: j.serie, e: ecart(j.gauche.favoris, j.droite.favoris) });
    M.choisir(gs, 'ada', j.gauche.favoris >= j.droite.favoris ? 'gauche' : 'droite');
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
