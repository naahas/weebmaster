// 任 LES QUÊTES — le moteur, sans serveur ni partie : `npm run test:quetes`
// ⚠️ Rien n'est écrit : supabase est remplacé par une table en mémoire AVANT de charger le moteur.
const dbs = require('../dbs');
const T = { quetes_prises: [], parties_jouees: [], comptes: [{ id: 'moi', rubis: 100, titres: [], cosmetiques: null }] };
let panneDon = false;
dbs.supabase.from = (nom) => {
    const f = []; let maj = null, ins = null, sup = false, un = false;
    const q = {
        select() { return q; }, order() { return q; }, range() { return q; }, limit() { return q; }, or(e) { const d = e.split(',').map((x) => x.replace('cle.like.', '').replace('*', '')); f.push((r) => d.some((p) => r.cle.startsWith(p))); return q; },
        eq(c, v) { f.push((r) => r[c] === v); return q; }, is(c, v) { f.push((r) => (r[c] ?? null) === v); return q; }, gte(c, v) { f.push((r) => r[c] >= v); return q; }, match(o) { Object.entries(o).forEach(([c, v]) => q.eq(c, v)); return q; },
        insert(r) { ins = r; return q; }, update(m) { maj = m; return q; }, delete() { sup = true; return q; }, maybeSingle() { un = true; return q; },
        then(ok, ko) { return Promise.resolve().then(() => {
            if (ins) { if (T[nom].some((r) => r.compte_id === ins.compte_id && r.cle === ins.cle)) return { error: { code: '23505' } }; T[nom].push(ins); return { error: null }; }
            if (maj && panneDon) return { error: { code: 'X' } };
            const l = T[nom].filter((r) => f.every((g) => g(r)));
            if (sup) { T[nom] = T[nom].filter((r) => !l.includes(r)); return { error: null }; }
            if (maj) l.forEach((r) => Object.assign(r, maj));
            return { data: un ? l[0] || null : l, error: null };
        }).then(ok, ko); },
    };
    return q;
};
const Q = require('../server-quetes'), COS = require('../src/script/cosmetiques.js');
let rouge = 0; const dire = (ok, t) => { if (!ok) rouge++; console.log(ok ? '  ✓' : '  ✗', t); };
const partie = (o) => T.parties_jouees.push({ id: T.parties_jouees.length + 1, compte_id: 'moi', mode: 'rush', gagnant: false, joueurs: 4, reglages: {}, details: {}, abandon: false, cree_le: new Date().toISOString(), ...o });
const toutes = (e) => [...e.jour.quetes, e.jour.bonus, ...e.semaine.quetes, ...e.semaine.paliers];

(async () => {
    console.log('Le tirage');
    let bornes = true, compte = true, pareil = true, prixJour = true;
    for (let i = 0; i < 300; i++) {
        const ms = Date.parse('2026-12-28T12:00:00Z') + i * 864e5, p = Q.periodes(ms), j = Q.quetesDuJour(p.jour), s = Q.quetesDeLaSemaine(p.lundi);
        if (j.length !== 3 || s.length !== 20) compte = false;
        for (const m of ['rush', 'bombanime', 'classic', 'dive', 'clash']) if (s.filter((x) => x.mode === m).length !== 3) compte = false;
        if (JSON.stringify(Q.quetesDeLaSemaine(p.lundi)) !== JSON.stringify(s)) pareil = false;
        if (j.some((x) => x.prix < 500 || x.prix > 1000 || x.prix % 100)) prixJour = false;
        const def = [...Q.JOUR.map((d) => ['general', d, j]), ...Object.entries(Q.SEMAINE).flatMap(([m, l]) => l.map((d) => [m, d, s]))];
        for (const [m, d, l] of def) { const x = l.find((y) => y.cle.endsWith(`:${m}.${d.id}`)); if (!x) continue; const [a, b, pas] = Array.isArray(d.n) ? d.n : [d.n, d.n, 1]; if (x.n < a || x.n > b || (x.n - a) % pas) bornes = false; }
    }
    dire(compte, '3 par jour, 20 par semaine : 5 générales et 3 par mode, sur 300 jours');
    dire(bornes, 'chaque nombre reste dans ses bornes et sur son pas');
    dire(prixJour, 'le jour paie entre 500 et 1 000, par pas de 100');
    dire(pareil, 'le même tirage à chaque lecture');
    const p = Q.periodes(Date.parse('2027-01-03T22:59:00Z')), p2 = Q.periodes(Date.parse('2027-01-03T23:01:00Z'));
    dire(p.lundi === '2026-12-28' && p2.lundi === '2027-01-04', 'la semaine tourne à minuit, heure de Paris');

    console.log('L’avancée');
    const vide = await Q.etat(null); dire(vide.invite && toutes(vide).every((x) => !x.n), 'un invité voit les mêmes, à zéro');
    partie({ mode: 'rush', gagnant: true, joueurs: 2, details: { rang: 1 } });
    // Trois des quatre sont tirées : on interroge le catalogue, pas le tirage du jour.
    let e = await Q.etat('moi'); const n = (id) => Q.JOUR.find((q) => q.id === id).a(T.parties_jouees.filter((r) => !r.abandon));
    dire(n('parties') === 1 && e.jour.quetes.some((x) => x.n === 1), 'une partie jouée compte');
    dire(n('gagne') === 0 && n('podium') === 0, 'à deux joueurs, ni victoire ni top 3');
    partie({ mode: 'rivalry', gagnant: true, joueurs: 5, details: { rang: 1 } }); partie({ mode: 'classic', joueurs: 5, details: { rang: 3 } }); partie({ mode: 'dive', joueurs: 5, abandon: true });
    const survie = Q.SEMAINE.clash.find((q) => q.id === 'survie').a, sv = (joueurs) => survie([{ mode: 'clash', gagnant: true, joueurs, reglages: { mode: 'survie' } }]);
    dire(sv(1) === 0 && sv(2) === 0 && sv(3) === 1, 'la Survie se gagne à trois joueurs, pas contre le bot');
    const min = require('fs').readFileSync(require('path').join(__dirname, '../src/script/app.js'), 'utf8').match(/const MIN_CLASSIQUE = (\d+)/)[1];
    dire(Q.SEMAINE.classic.every((q) => q.note === `${min} joueurs minimum`), `chaque quête du Classique annonce ses ${min} joueurs`);
    e = await Q.etat('moi');
    dire(n('gagne') === 1 && n('podium') === 2, 'à cinq, la victoire et deux top 3 comptent');
    dire(n('modes') === 2, 'Solo et Équipe sont le même mode, un abandon ne compte pas');

    console.log('Récupérer');
    const [g, g2] = e.jour.quetes.filter((x) => x.fini), solde = () => T.comptes[0].rubis;
    dire(!(await Q.prendre('moi', 'j2020-01-01:general.gagne')).ok, 'une quête d’hier est refusée');
    const dbl = await Promise.all([Q.prendre('moi', g.cle), Q.prendre('moi', g.cle)]);
    dire(dbl.filter((x) => x.ok).length === 1 && solde() === 100 + g.prix, 'deux clics au même instant n’en paient qu’un');
    panneDon = true; const rate = await Q.prendre('moi', g2.cle); panneDon = false;
    dire(!rate.ok && !(await Q.etat('moi')).jour.quetes.find((x) => x.cle === g2.cle).pris, 'un versement raté rend la quête');
    for (let i = 0; i < 40; i++) partie({ mode: ['rush', 'bombanime', 'classic', 'dive', 'clash'][i % 5], gagnant: true, joueurs: 12, details: { rang: 1, serie: 60, persos: 60, bonnes: 30, metres: 9000 }, reglages: { mode: 'survie', shiritori: true, equipes: true, difficulte: 'aleatoire', filtre: 'overall', serie: ['Naruto', 'OnePiece', 'Bleach', 'Dbz', 'Prota', 'Manganime'][i % 6] } });
    e = await Q.etat('moi');
    const l = toutes(e).filter((x) => x.fini && !x.pris), avant = solde(), du2 = l.reduce((s, x) => s + (x.prix || 0), 0);
    const tout = await Q.prendre('moi', toutes(e).map((x) => x.cle));
    dire(tout.ok && tout.prises.length === l.length && solde() === avant + du2, `« Tout récupérer » : ${l.length} prises, ${du2} rubis d’un coup`);
    dire(toutes(await Q.etat('moi')).every((x) => x.pris || !x.fini), 'il ne reste rien à prendre');
    const lots = e.semaine.paliers.filter((x) => x.lot), aLui = (r, id) => (T.comptes[0].cosmetiques.possede[r] || []).includes(id);
    dire(lots.length && lots.every((x) => x.fini && aLui(x.lot.rayon, x.lot.id)), `les objets des paliers sont donnés (${lots.map((x) => x.nom).join(', ')})`);
    dire(lots.every((x) => (COS.objetCosmetique(x.lot.rayon, x.lot.id) || {}).exclusif), 'et ils ne se vendent pas');
    const gardees = T.quetes_prises; T.quetes_prises = [];   // une autre semaine : l'objet est déjà à lui
    const apres = (await Q.etat('moi')).semaine.paliers;
    dire(apres.every((x) => x.prix > 0 && !x.lot && !x.bulle), `rien de neuf à offrir : des rubis, affichés (${apres.map((x) => x.prix).join(', ')})`);
    T.quetes_prises = gardees;
    dire((await Q.prendre('moi', toutes(e).map((x) => x.cle))).raison === 'deja' && solde() === avant + du2, 'la reprendre ne paie rien');
    console.log(rouge ? `\n✗ ${rouge} rouge(s)` : '\n✓ tout est vert'); process.exit(rouge ? 1 : 0);
})();
