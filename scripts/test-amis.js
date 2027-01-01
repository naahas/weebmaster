// 友 LES AMIS ET LE PARRAINAGE — le moteur, sans serveur : `npm run test:amis`
// ⚠️ Rien n'est écrit : `supabase` est remplacé AVANT de charger le moteur, et les tables
// d'amis « n'existent pas », donc il travaille sur sa version en mémoire.
process.env.NODE_ENV = 'test';
const dbs = require('../dbs');
const h = (n) => new Date(Date.now() - n * 3600e3).toISOString();
const compte = (id, pseudo, vieux) => ({ id, pseudo, pseudo_impose: null, avatar: 'levi.webp', xp: 500, rubis: 0, titres: [], cosmetiques: null, cree_le: h(vieux) });
const T = { comptes: [compte('A', 'Mirrsa', 900), compte('B', 'SUNNY', 900), compte('C', 'Fai%', 900), ...Array.from({ length: 12 }, (_, i) => compte('N' + i, 'neuf' + i, 1))], parties_jouees: [], courrier: [] };
let panneDon = false, panneCourrier = false;
dbs.supabase.from = (nom) => {
    const f = []; let maj = null, ins = null, un = false;
    const q = {
        select: () => q, order: () => q, limit: () => q, single() { un = true; return q; }, maybeSingle() { un = true; return q; },
        eq(c, v) { f.push((r) => r[c] === v); return q; }, neq(c, v) { f.push((r) => r[c] !== v); return q; }, is(c, v) { f.push((r) => (r[c] ?? null) === v); return q; }, in(c, l) { f.push((r) => l.includes(r[c])); return q; },
        ilike(c, m) { const re = new RegExp('^' + m.slice(0, -1).replace(/\\([\\%_])/g, '$1').replace(/[.*+?^${}()|[\]]/g, '\\$&'), 'i'); f.push((r) => re.test(r[c] || '')); return q; },
        insert(r) { ins = r; return q; }, update(m) { maj = m; return q; },
        then: (ok, ko) => Promise.resolve().then(() => {
            if (!T[nom]) return { data: null, error: { code: 'PGRST205', message: nom + ' absente' } };
            if (ins) { if (panneCourrier) return { error: { message: 'panne' } }; T[nom].push({ id: T[nom].length + 1, ...ins }); return { data: { id: T[nom].length }, error: null }; }
            if (maj && panneDon) return { error: { code: 'X' } };
            const l = T[nom].filter((r) => f.every((g) => g(r)));
            if (maj) l.forEach((r) => Object.assign(r, maj));
            return { data: un ? l[0] || null : l, error: null };
        }).then(ok, ko),
    };
    return q;
};
const A = require('../server-amis');
console.error = () => {};
const la = new Map();
A.brancher({ cleDeCompte: (id) => 'cle' + id, presence: (l) => new Map(l.filter((x) => la.has(x)).map((x) => [x, la.get(x)])), avatar: (a) => '/' + a });
let rouge = 0; const dire = (ok, t) => { if (!ok) rouge++; console.log(ok ? '  ✓' : '  ✗', t); };
const noms = (l) => l.map((x) => x.pseudo).join();

(async () => {
    console.log('Les amis');
    dire(noms(await A.chercher('A', 'sun')) === 'SUNNY' && !(await A.chercher('A', 'mirr')).length, 'on trouve par le début du pseudo, jamais soi-même');
    dire(noms(await A.chercher('A', 'fai%')) === 'Fai%' && !(await A.chercher('A', '%%')).length, 'un % se cherche comme une lettre');
    dire(!(await A.agir('A', 'ajouter', 'cleInconnue')).ok, 'une clef inventée est refusée');
    await A.agir('A', 'ajouter', 'cleB');
    let a = await A.lire('A'), b = await A.lire('B');
    dire(!a.amis.length && a.envoyees.join() === 'cleB' && noms(b.demandes) === 'Mirrsa', 'une demande attend chez l’autre');
    dire(!JSON.stringify([a, b]).match(/"id"/), 'aucun identifiant de compte ne sort');
    dire(!(await A.agir('A', 'accepter', 'cleB')).ok && !(await A.lire('A')).amis.length, 'on n’accepte pas sa propre demande');
    await A.agir('B', 'accepter', 'cleA'); la.set('B', { ligne: true, mode: 'rush', code: 'K7QF' });
    a = await A.lire('A'); dire(noms(a.amis) === 'SUNNY' && a.amis[0].code === 'K7QF' && noms((await A.lire('B')).amis) === 'Mirrsa', 'acceptée : amis des deux côtés, avec le salon à rejoindre');
    await A.agir('B', 'retirer', 'cleA'); dire(!(await A.lire('A')).amis.length, 'retiré des deux côtés');
    await A.agir('A', 'ajouter', 'cleB'); await A.agir('B', 'refuser', 'cleA');
    const re = await A.agir('A', 'ajouter', 'cleB'); dire(re.ok && !(await A.lire('B')).demandes.length, 'après un refus, redemander ne revient pas dans la journée');
    await A.chercher('C', 'mirr'); await A.chercher('A', 'fai');
    await Promise.all([A.agir('A', 'ajouter', 'cleC'), A.agir('C', 'ajouter', 'cleA')]);
    dire(noms((await A.lire('C')).amis) === 'Mirrsa', 'deux demandes croisées font deux amis');

    console.log('Le parrainage');
    const code = (await A.lire('A')).parrainage.code;
    dire(/^[A-HJ-KMNP-Z2-9]{5}$/.test(code) && (await A.lire('A')).parrainage.code === code, 'un code par compte, toujours le même');
    dire((await A.quiInvite(code.toLowerCase())).pseudo === 'Mirrsa' && !(await A.quiInvite('ZZZZZ')), 'le lien dit qui invite');
    dire(!(await A.parrainer('A', code)).ok, 'on ne se parraine pas soi-même');
    dire(!(await A.parrainer('B', code)).ok, 'un vieux compte ne compte pas');
    dire((await A.parrainer('N0', code)).ok && !(await A.parrainer('N0', code)).ok, 'un compte neuf, une seule fois');
    a = await A.lire('A'); dire(noms(a.amis).includes('neuf0') && a.parrainage.venus === 0 && noms(a.parrainage.attente) === 'neuf0', 'ami tout de suite, mais pas encore validé');
    dire(!(await A.valider(['N0'], 2)).length, 'une partie à deux ne valide rien');
    panneCourrier = true; await A.valider(['N0'], 3); panneCourrier = false;
    dire((await A.lire('A')).parrainage.venus === 0, 'cadeau raté : le parrainage reste à valider');
    const v = await Promise.all([A.valider(['N0', 'B'], 3), A.valider(['N0'], 4)]);
    dire(v.flat().length === 1 && T.courrier.length === 1 && T.courrier[0].compte_id === 'N0' && T.courrier[0].lot.rubis === 5000, 'à trois : validé une fois, 5 000 rubis au filleul');

    console.log('Les paliers');
    const moi = T.comptes[0];
    dire(!(await A.prendre('A', 3)).ok && !(await A.prendre('A', 2)).ok, 'un palier non atteint, ou inventé, est refusé');
    panneDon = true; dire(!(await A.prendre('A', 1)).ok && !(await A.lire('A')).parrainage.paliers[0].pris, 'un versement raté rend le palier'); panneDon = false;
    const d = await Promise.all([A.prendre('A', 1), A.prendre('A', 1)]);
    dire(d.filter((x) => x.ok && !x.deja).length === 1 && moi.rubis === 2000, 'deux clics au même instant n’en paient qu’un');
    for (let i = 1; i < 10; i++) { await A.parrainer('N' + i, code); await A.valider(['N' + i], 3); }
    await A.prendre('A', 3); await A.prendre('A', 5);
    dire(moi.cosmetiques.possede.bombes.includes('etoiles') && moi.rubis === 22000, '3 amis : la bombe Quatre étoiles ; 5 amis : 20 000 rubis');
    dire(!A.estVip('A') && (await A.prendre('A', 10)).vip && A.estVip('A') && !A.estVip('B'), '10 amis : le badge VIP');
    await A.agir('C', 'retirer', 'cleA'); await A.agir('C', 'ajouter', 'cleA'); dire((await A.lire('A')).demandes[0].pseudo === 'Fai%', 'l’ancien ami peut redemander');
    console.log(rouge ? `\n❌ ${rouge} échec(s)` : '\n✅ Tout est vert'); process.exit(rouge ? 1 : 0);
})();
