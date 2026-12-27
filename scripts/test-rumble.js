// ⚔️ RUMBLE — le moteur, sans serveur : npm run test:rumble
// Les sept défis à leurs trois niveaux, les places, les points, la Survie, et
// surtout qu'aucun défi n'envoie sa réponse.
const R = require('../server-rumble.js');
const { rumbleCle } = require('../src/script/rumble-cle.js');
let ok = 0, ko = 0;
const check = (t, v, d = '') => { v ? ok++ : ko++; if (!v || process.env.TOUT) console.log((v ? '  ✅ ' : '  ❌ ') + t + (v ? '' : ' — ' + d)); };

const v = R.charger();
console.log(`\n⚔️ ${v.P.length} personnages, ${v.series.size} séries, ${v.couples.length} couples, ${v.mots.length} mots`);
check('le vivier est là', v.P.length > 300);
check('chaque série jouable en camps a son affiche', v.grosses(16).filter((s) => v.affiches.has(s)).length >= 4);

// ── 1. les défis ──
for (const [id, D] of Object.entries(R.DEFIS)) for (const niv of [1, 2, 3]) {
    const variantes = id === 'chasse' ? Object.keys(R.CHASSES) : [undefined];
    for (const va of variantes) for (let i = 0; i < 60; i++) {
        const d = D.faire(v, niv, va), nom = `${id}${va ? '/' + va : ''} niv ${niv}`;
        if (id !== 'puzzle') check(nom + ' : assez de bons gestes', d.justes.length >= d.total && d.total > 0, d.justes.length + '/' + d.total);
        if (id === 'chasse' || id === 'intrus') check(nom + ' : autant de bonnes cartes qu’annoncé', d.justes.length === d.total);
        const c = d.donnees.cartes;
        if (c) {
            check(nom + ' : aucune carte en double', new Set(c.map((x) => x.img)).size === c.length);
            check(nom + ' : aucune carte vide', c.every((x) => x && x.img));
        }
        if (id === 'puzzle') check(nom + ' : aucune pièce déjà en place', d.donnees.ordre.every((x, k) => x !== k));
        if (id === 'anagrammes') check(nom + ' : jamais déjà dans l’ordre', d.donnees.mots.every((m, k) => !d.justes.includes(k + ':' + m.lettres.join(''))) && d.donnees.mots.length === 3);
        if (id === 'couples' || id === 'paires') check(nom + ' : que des paires', c.length === d.total * 2);
    }
}

// ── 2. une partie ──
function salon(n, reglages = {}) {
    const msgs = [], fins = [];
    const gs = { players: new Map(), rumble: Object.assign(R.etatNeuf(), reglages), teamNames: { 1: 'Équipe A', 2: 'Équipe B' } };
    for (let i = 0; i < n; i++) gs.players.set('s' + i, { playerId: 'p' + i, username: 'J' + i, team: reglages.format === 'equipe' ? (i % 2) + 1 : null });
    const m = R.creerModule({
        diffuser: (_, e, d) => msgs.push([e, JSON.parse(JSON.stringify(d))]),
        versJoueur: (_, p, e, d) => msgs.push([e, JSON.parse(JSON.stringify(d)), p]),
        recordFinishedGame: (a) => fins.push(a), urlImage: (f, i) => '/pic/' + rumbleCle('t', f + i),
    });
    return { gs, m, msgs, fins, dernier: (e) => (msgs.filter((x) => x[0] === e).pop() || [])[1] };
}
// Fait finir un joueur, comme le ferait une vraie page
function finir(s, pid) {
    const e = s.gs.rumble, d = e.defi, n = d.n;
    if (d.id === 'puzzle') {
        const j = e.joueurs[pid];
        for (let i = 0; i < d.total; i++) if (j.ordre[i] !== i) s.m.geste(s.gs, pid, n, i + '/' + j.ordre.indexOf(i));
    } else if (d.id === 'anagrammes') for (let i = 0; i < 3; i++) s.m.geste(s.gs, pid, n, [...d.justes].find((g) => g.startsWith(i + ':')));
    else for (const g of [...d.justes]) s.m.geste(s.gs, pid, n, g);
}
const jouable = (s) => { s.gs.rumble.defi.ouvreA = Date.now() - 1000; };

{
    const s = salon(5);
    check('la partie démarre', s.m.demarrer(s.gs, [...s.gs.players.values()]).success && s.gs.inProgress);
    const vus = [];
    for (let k = 1; k <= 10; k++) {
        const d = s.gs.rumble.defi, vue = s.dernier('rumble-defi');
        vus.push(d.id);
        const brut = JSON.stringify(vue);
        check(`défi ${k} : aucun nom de fichier ne sort`, !/rushpic|animepic|\.webp|\.png|\.jpg/.test(brut), d.id);
        check(`défi ${k} : la réponse n’est pas écrite`, !('justes' in vue) && !('mots' in vue) && [...d.justes].filter((g) => g.length > 3).every((g) => !brut.includes('"' + g + '"')));
        check(`défi ${k} : la page sait juger un bon geste`, [...d.justes].every((g) => vue.cles.includes(rumbleCle(vue.grain, g))));
        check(`défi ${k} : et un mauvais`, d.id === 'puzzle' || !vue.cles.includes(rumbleCle(vue.grain, '999')));
        s.m.geste(s.gs, 'p0', d.n, [...d.justes][0] || '0/1');
        check(`défi ${k} : rien avant le départ`, s.gs.rumble.joueurs.p0.prog === 0);
        jouable(s);
        finir(s, 'p2'); finir(s, 'p0'); finir(s, 'p1'); finir(s, 'p3');
        check(`défi ${k} : quatre arrivés sur cinq, on attend`, !d.clos);
        finir(s, 'p4');
        check(`défi ${k} : tous arrivés, c’est clos`, d.clos, d.id);
        const j = s.gs.rumble.joueurs;
        check(`défi ${k} : 5, 3, 2, 1, 1`, [j.p2, j.p0, j.p1, j.p3, j.p4].map((x) => x.gain).join() === '5,3,2,1,1');
        if (k < 10) s.m._interne.ouvrir(s.gs);
    }
    check('les sept défis passent avant qu’un ne revienne', new Set(vus.slice(0, 7)).size === 7, vus.join());
    check('jamais deux fois de suite', vus.every((x, i) => x !== vus[i - 1]));
    check('le dernier bilan le dit', s.dernier('rumble-bilan').dernier === true);
    s.m._interne.ouvrir(s.gs);
    const f = s.dernier('rumble-fin');
    check('p2 gagne avec 50 points', f && f.gagnant === 'p2' && f.classement[0].points === 50);
    check('la partie est rendue à l’historique', s.fins.length === 1 && s.fins[0].gagnants[0] === 'p2' && !s.gs.inProgress);
}
{   // Top 3
    const s = salon(4, { fin: 'top' });
    s.m.demarrer(s.gs, [...s.gs.players.values()]); jouable(s);
    check('Top 3 à quatre joueurs : deux places', s.gs.rumble.defi.places === 2);
    finir(s, 'p1'); finir(s, 'p3');
    check('deux arrivés, le défi se ferme', s.gs.rumble.defi.clos);
    s.m._interne.couper(s.gs);
}
{   // La pénalité
    const s = salon(2);
    s.m.demarrer(s.gs, [...s.gs.players.values()]);
    while (!['chasse', 'intrus'].includes(s.gs.rumble.defi.id)) s.m._interne.ouvrir(s.gs);
    jouable(s);
    const d = s.gs.rumble.defi, bon = [...d.justes][0];
    s.m.geste(s.gs, 'p0', d.n, '999');
    s.m.geste(s.gs, 'p0', d.n, bon);
    check('un bon geste pendant la pénalité ne compte pas', s.gs.rumble.joueurs.p0.prog === 0);
    check('et la page est remise d’accord', s.msgs.some((x) => x[0] === 'rumble-reprise' && x[2] === 'p0'));
    s.m.geste(s.gs, 'p1', d.n, bon); s.m.geste(s.gs, 'p1', d.n, bon);
    check('la même carte ne compte qu’une fois', s.gs.rumble.joueurs.p1.prog === 1);
    s.m.geste(s.gs, 'p1', d.n + 1, [...d.justes][1]);
    check('un geste d’un autre défi est ignoré', s.gs.rumble.joueurs.p1.prog === 1);
    const r = s.m.etatPour(s.gs, 'p1');
    check('la reprise rend ce qui est déjà fait', r.active && r.moi.faits[0] === bon && r.defi.reste > 0);
    check('un spectateur n’a pas de jeu', s.m.etatPour(s.gs, 'personne').moi === null);
    s.m._interne.couper(s.gs);
}
{   // Survie
    const s = salon(8, { mode: 'survie' });
    s.m.demarrer(s.gs, [...s.gs.players.values()]);
    const suite = [];
    for (let i = 0; i < 12 && s.gs.rumble.active; i++) {
        const e = s.gs.rumble, viv = Object.keys(e.joueurs).filter((p) => !e.joueurs[p].elimine);
        suite.push(viv.length + '→' + e.defi.places);
        jouable(s);
        viv.slice(0, e.defi.places).forEach((p) => finir(s, p));
        check('la manche se ferme quand les places sont prises', e.defi.clos);
        s.m._interne.ouvrir(s.gs);
    }
    check('huit joueurs : 8→5, 5→3, 3→2, 2→1', suite.join(' ') === '8→5 5→3 3→2 2→1', suite.join(' '));
    const f = s.dernier('rumble-fin');
    check('le dernier en lice gagne', f && f.gagnant === 'p0' && f.classement[1].playerId === 'p1');
}
{   // Survie, il manque des arrivés : le plus avancé passe
    const s = salon(3, { mode: 'survie' });
    s.m.demarrer(s.gs, [...s.gs.players.values()]);
    while (s.gs.rumble.defi.id === 'puzzle') s.m._interne.ouvrir(s.gs);
    jouable(s);
    const d = s.gs.rumble.defi, g = [...d.justes];
    const un = d.id === 'anagrammes' ? g.find((x) => x.startsWith('0:')) : g[0];
    finir(s, 'p2');
    s.m.geste(s.gs, 'p1', d.n, un);
    s.m._interne.clore(s.gs);
    const j = s.gs.rumble.joueurs;
    check('les plus avancés passent, le bloqué tombe', !j.p2.elimine && !j.p1.elimine && j.p0.elimine);
    s.m.quitter(s.gs, 'p1');
    check('plus qu’un joueur : la partie se termine', !s.gs.rumble.active && s.dernier('rumble-fin').gagnant === 'p2');
    check('seul, la Survie refuse de démarrer', !salon(1, { mode: 'survie' }).m.demarrer(salon(1, { mode: 'survie' }).gs, [{ playerId: 'a' }]).success);
}
{   // Survie, personne ne finit : personne n'est éliminé, trois fois de suite au plus
    const s = salon(6, { mode: 'survie' });
    s.m.demarrer(s.gs, [...s.gs.players.values()]);
    const vivants = () => Object.values(s.gs.rumble.joueurs).filter((j) => !j.elimine).length, n = [];
    for (let i = 0; i < 4; i++) { jouable(s); s.m._interne.clore(s.gs); n.push(vivants()); if (i < 3) s.m._interne.ouvrir(s.gs); }
    check('personne à l’arrivée : aucun éliminé, puis la règle reprend', n.join() === '6,6,6,4', n.join());
    s.m._interne.couper(s.gs);
}
{   // Équipes
    const s = salon(5, { format: 'equipe', nbDefis: 1 });
    s.m.demarrer(s.gs, [...s.gs.players.values()]); jouable(s);
    ['p1', 'p3', 'p0', 'p2', 'p4'].forEach((p) => finir(s, p));
    s.m._interne.ouvrir(s.gs);
    const f = s.dernier('rumble-fin');
    check('l’équipe B gagne à la moyenne (4 contre 1,3)', f.equipes[0].team === 2 && f.equipes[0].score === 4 && f.equipes[1].score === 1.3, JSON.stringify(f.equipes));
    check('tout le camp est gagnant', s.fins[0].gagnants.sort().join() === 'p1,p3' && s.fins[0].winnerName === 'Équipe B');
    check('la Survie n’a pas d’équipes', !R.enEquipes({ mode: 'survie', format: 'equipe' }));
}
console.log(`\n${ko ? '❌' : '✅'} ${ok} contrôles justes, ${ko} faux`);
process.exit(ko ? 1 : 0);
