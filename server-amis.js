// ════════════════════════════════════════════════════════════════
// 友 LES AMIS ET LE PARRAINAGE (1er janv. 2027) — docs/amis.sql
// ════════════════════════════════════════════════════════════════
// Une liste d'amis (demandes, présence, « Rejoindre »), et un lien de parrainage par compte
// (shonenmaster.com/ami/XXXXX) dont les paliers se récupèrent comme des quêtes.
//
// ⚠️ UN PARRAINAGE COMPTE quand le filleul a créé son compte par le lien PUIS fini une partie à
// trois joueurs humains ou plus (Adem, 1er janv. 2027). `valider` est appelé par
// `crediterXpDeLaPartie`, qui sait déjà qui est resté jusqu'au bout et combien ils étaient.
// ⚠️ L'IDENTIFIANT D'UN COMPTE NE SORT JAMAIS : on envoie son empreinte (`cle`), et c'est elle
// que la page renvoie. `ids` la retraduit ; après un redémarrage, elle se remplit à la lecture.
// ⚠️ Tables absentes : en mémoire hors production (rien n'est gardé), et FERMÉ en ligne — rien
// ne s'affiche. On ressonde chaque minute : passer le SQL suffit, sans redémarrer.
// `npm run test:amis` joue tout sur la version en mémoire.
const { supabase } = require('./dbs');
const courrier = require('./server-courrier');

const PALIERS = [
    { n: 1, lot: { rubis: 2000 } },
    { n: 3, lot: { rayon: 'bombes', id: 'etoiles' } },
    { n: 5, lot: { rubis: 20000 } },
    { n: 10, vip: true },
];
const VIP = 10;
const CADEAU_FILLEUL = 5000;
const JOUEURS_MIN = 3;
const NEUF_MS = 24 * 3600e3;       // un compte plus vieux n'est plus « amené » par personne
const AMIS_MAX = 200, ENVOIS_MAX = 50;
const ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
const CACHE_MS = 5 * 60e3;

// ── Où c'est rangé ──────────────────────────────────────────────
const CLES = { amis: ['a', 'b'], codes_amis: ['compte_id'], parrainages: ['filleul'], parrainage_prises: ['compte_id', 'palier'] };
// La même poignée de main que supabase, sur des tableaux : un seul chemin de code pour les deux.
function memoire() {
    const T = Object.fromEntries(Object.keys(CLES).map((k) => [k, []]));
    return { from(nom) {
        const f = []; let maj = null, ins = null, sup = false, un = false;
        const q = {
            select: () => q, limit: () => q,
            eq(c, v) { f.push((r) => r[c] === v); return q; },
            is(c, v) { f.push((r) => (r[c] ?? null) === v); return q; },
            in(c, l) { f.push((r) => l.includes(r[c])); return q; },
            or(e) { const d = e.split(',').map((x) => x.split('.eq.')); f.push((r) => d.some(([c, v]) => r[c] === v)); return q; },
            insert(r) { ins = r; return q; }, update(m) { maj = m; return q; }, delete() { sup = true; return q; },
            maybeSingle() { un = true; return q; },
            then: (ok, ko) => Promise.resolve().then(() => {
                if (ins) {
                    const double = T[nom].some((r) => CLES[nom].every((c) => r[c] === ins[c]) || (ins.code && r.code === ins.code));
                    if (double) return { data: null, error: { code: '23505' } };
                    T[nom].push({ cree_le: new Date().toISOString(), ...ins });
                    return { data: [ins], error: null };
                }
                const l = T[nom].filter((r) => f.every((g) => g(r)));
                if (sup) T[nom] = T[nom].filter((r) => !l.includes(r));
                if (maj) l.forEach((r) => Object.assign(r, maj));
                return { data: un ? l[0] || null : l.map((r) => ({ ...r })), error: null };
            }).then(ok, ko),
        };
        return q;
    } };
}
const PROD = process.env.NODE_ENV === 'production';
let sql = false, sonde = null, sondeA = 0, essai = null;
const vips = new Set();

async function base() {
    if (sql) return supabase;
    if (!sonde || Date.now() - sondeA > 60000) {
        sondeA = Date.now();
        sonde = (async () => {
            if (!supabase) return;
            const r = await Promise.all(Object.keys(CLES).map((t) => supabase.from(t).select('*').limit(1)));
            const e = r.find((x) => x.error);
            if (e) { console.error('🚨 Amis : ' + e.error.message + ' — passe docs/amis.sql.' + (PROD ? ' Fermé en attendant.' : ' En mémoire en attendant.')); return; }
            const v = await supabase.from('parrainage_prises').select('compte_id').eq('palier', VIP);
            for (const x of v.data || []) vips.add(x.compte_id);
            sql = true; cache.clear();
        })().catch((e) => console.error('Amis :', e.message));
    }
    await sonde;
    return sql ? supabase : PROD ? null : (essai = essai || memoire());
}
// Une erreur de lecture LÈVE : mieux vaut « réessaie » qu'une liste vide qui a l'air vraie.
async function lu(q) { const { data, error } = await q; if (error) throw new Error(error.message || error.code); return data; }
const double = (e) => !!e && e.code === '23505';
const paire = (x, y) => (x < y ? { a: x, b: y } : { a: y, b: x });

// ── Les comptes ─────────────────────────────────────────────────
const CHAMPS = 'id, pseudo, pseudo_impose, avatar, xp';
let ctx = { cleDeCompte: (id) => 'c' + id, presence: () => new Map(), avatar: (a) => a };
const ids = new Map();
function carte(c) {
    const cle = ctx.cleDeCompte(c.id);
    if (ids.size > 50000) ids.clear();
    ids.set(cle, c.id);
    return { cle, pseudo: c.pseudo_impose || c.pseudo || 'Joueur', avatar: ctx.avatar(c.avatar), xp: c.xp || 0, vip: vips.has(c.id) || undefined };
}
async function profils(liste) {
    const m = new Map();
    for (let i = 0; i < liste.length; i += 100) for (const c of await lu(supabase.from('comptes').select(CHAMPS).in('id', liste.slice(i, i + 100)))) m.set(c.id, c);
    return m;
}

// ── Lire ────────────────────────────────────────────────────────
// La liste est gardée cinq minutes et jetée au moindre changement ; la présence, elle, se
// recalcule à chaque lecture. L'accueil peut donc redemander souvent sans toucher à la base.
const cache = new Map();
const oublier = (...l) => l.forEach((id) => cache.delete(id));
const relations = (b, id) => lu(b.from('amis').select('*').or(`a.eq.${id},b.eq.${id}`));

async function code(b, id) {
    const c = await lu(b.from('codes_amis').select('code').eq('compte_id', id).maybeSingle());
    if (c) return c.code;
    for (let i = 0; i < 6; i++) {
        const neuf = Array.from({ length: 5 }, () => ALPHABET[Math.floor(Math.random() * ALPHABET.length)]).join('');
        const { error } = await b.from('codes_amis').insert({ compte_id: id, code: neuf });
        if (!error) return neuf;
        if (!double(error)) throw new Error(error.message);
        const d = await lu(b.from('codes_amis').select('code').eq('compte_id', id).maybeSingle());   // deux onglets
        if (d) return d.code;
    }
    throw new Error('code');
}
async function dossier(b, id) {
    const vu = cache.get(id);
    if (vu && Date.now() - vu.t < CACHE_MS) return vu.d;
    const [rel, filleuls, prises, monCode] = await Promise.all([relations(b, id),
        lu(b.from('parrainages').select('filleul, valide_le').eq('parrain', id)),
        lu(b.from('parrainage_prises').select('palier').eq('compte_id', id)), code(b, id)]);
    const autre = (r) => (r.a === id ? r.b : r.a), attente = filleuls.filter((x) => !x.valide_le).map((x) => x.filleul);
    const gens = await profils([...new Set([...rel.map(autre), ...attente])]);
    const d = {
        rel: rel.map((r) => ({ id: autre(r), ok: !!r.accepte_le, demiens: r.de === id })).filter((r) => gens.has(r.id)),
        gens, code: monCode, venus: filleuls.length - attente.length,
        attente: attente.filter((x) => gens.has(x)), pris: new Set(prises.map((x) => x.palier)),
    };
    if (cache.size > 2000) cache.clear();
    cache.set(id, { t: Date.now(), d });
    return d;
}
async function lire(id) {
    const b = await base();
    if (!b) return { ferme: true };
    const d = await dossier(b, id), la = ctx.presence(d.rel.filter((r) => r.ok).map((r) => r.id));
    const de = (r) => carte(d.gens.get(r.id)), ordre = (a) => (a.mode ? 0 : a.ligne ? 1 : 2);
    return {
        amis: d.rel.filter((r) => r.ok).map((r) => ({ ...de(r), ...(la.get(r.id) || {}) }))
            .sort((x, y) => ordre(x) - ordre(y) || x.pseudo.localeCompare(y.pseudo)),
        demandes: d.rel.filter((r) => !r.ok && !r.demiens).map(de),
        envoyees: d.rel.filter((r) => !r.ok && r.demiens).map((r) => ctx.cleDeCompte(r.id)),
        parrainage: {
            code: d.code, venus: d.venus, cadeau: CADEAU_FILLEUL,
            attente: d.attente.slice(0, 5).map((x) => carte(d.gens.get(x))),
            paliers: PALIERS.map((p) => ({ n: p.n, rubis: (p.lot && p.lot.rubis) || 0, sorte: p.vip ? 'vip' : p.lot.rubis ? 'rubis' : 'bombe', pris: d.pris.has(p.n) })),
        },
    };
}
// Avec qui il vient de jouer, et qui n'est pas déjà dans sa liste.
async function recents(id) {
    const b = await base();
    if (!b) return [];
    const miennes = await lu(supabase.from('parties_jouees').select('partie_id, cree_le').eq('compte_id', id).order('cree_le', { ascending: false }).limit(12));
    const parties = [...new Set(miennes.map((x) => x.partie_id).filter(Boolean))];
    if (!parties.length) return [];
    const [autres, d] = await Promise.all([lu(supabase.from('parties_jouees').select('compte_id, partie_id').in('partie_id', parties).neq('compte_id', id).limit(200)), dossier(b, id)]);
    const connus = new Set(d.rel.map((r) => r.id));
    autres.sort((x, y) => parties.indexOf(x.partie_id) - parties.indexOf(y.partie_id));
    const l = [...new Set(autres.map((x) => x.compte_id))].filter((x) => !connus.has(x)).slice(0, 5), gens = await profils(l);
    return l.filter((x) => gens.has(x)).map((x) => carte(gens.get(x)));
}
async function chercher(id, texte) {
    const t = String(texte || '').trim().slice(0, 30);
    if (t.length < 2 || !(await base())) return [];
    const motif = t.replace(/[\\%_]/g, '\\$&') + '%';
    const l = (await Promise.all(['pseudo', 'pseudo_impose'].map((c) => lu(supabase.from('comptes').select(CHAMPS).ilike(c, motif).order('xp', { ascending: false }).limit(8))))).flat();
    const vus = new Set([id]), exact = (c) => (c.pseudo_impose || c.pseudo || '').toLowerCase() === t.toLowerCase();
    return l.filter((c) => !vus.has(c.id) && vus.add(c.id)).sort((x, y) => exact(y) - exact(x)).slice(0, 8).map(carte);
}

// ── Agir ────────────────────────────────────────────────────────
// Rend { ok, prevenir: [ids] }, ou { ok: false, dit } avec une phrase pour le joueur.
const REESSAIE = 'Ça n’a pas marché, réessaie.';
const refuses = new Map();   // « de>à » : refusé il y a moins d'un jour, la nouvelle demande n'arrive pas
async function agir(id, action, cle) {
    const b = await base(), lui = ids.get(cle);
    if (!b || !lui || lui === id) return { ok: false, dit: REESSAIE };
    const p = paire(id, lui), ligne = (q) => q.eq('a', p.a).eq('b', p.b), fait = { ok: true, prevenir: [id, lui] };
    const accepter = async () => (await lu(ligne(b.from('amis').update({ accepte_le: new Date().toISOString() })).eq('de', lui).is('accepte_le', null).select('a'))).length > 0;
    oublier(id, lui);
    try {
        if (action === 'retirer') { await lu(ligne(b.from('amis').delete())); return fait; }
        if (action === 'refuser') {
            await lu(ligne(b.from('amis').delete()).eq('de', lui).is('accepte_le', null));
            if (refuses.size > 5000) refuses.clear();
            refuses.set(lui + '>' + id, Date.now());
            return { ok: true, prevenir: [id] };
        }
        if (action === 'accepter') return (await accepter()) ? fait : { ok: false, dit: 'Cette demande n’existe plus.' };
        if (action !== 'ajouter') return { ok: false, dit: REESSAIE };
        const rel = await relations(b, id), deja = rel.find((r) => r.a === p.a && r.b === p.b);
        if (deja) { if (!deja.accepte_le && deja.de === lui) await accepter(); return fait; }   // il m'avait demandé : c'est oui
        if (rel.length >= AMIS_MAX) return { ok: false, dit: 'Ta liste est pleine.' };
        if (rel.filter((r) => !r.accepte_le && r.de === id).length >= ENVOIS_MAX) return { ok: false, dit: 'Trop de demandes en attente.' };
        if (Date.now() - (refuses.get(id + '>' + lui) || 0) < NEUF_MS) return { ok: true, prevenir: [] };
        const { error } = await b.from('amis').insert({ ...p, de: id });
        if (double(error)) { await accepter(); return fait; }   // les deux se demandent au même instant
        return error ? { ok: false, dit: REESSAIE } : fait;
    } finally { oublier(id, lui); }
}

// ── Le parrainage ───────────────────────────────────────────────
async function parCode(c) {
    const b = await base(), t = String(c || '').trim().toUpperCase();
    if (!b || !/^[A-Z2-9]{5}$/.test(t)) return null;
    const x = await lu(b.from('codes_amis').select('compte_id').eq('code', t).maybeSingle());
    return x ? x.compte_id : null;
}
async function quiInvite(c) {
    const id = await parCode(c), p = id && (await profils([id])).get(id);
    if (!p) return null;
    const { pseudo, avatar } = carte(p);
    return { pseudo, avatar, cadeau: CADEAU_FILLEUL };
}
// Le filleul arrive connecté, avec le code qu'il avait suivi. Parrain et filleul deviennent amis.
async function parrainer(id, c) {
    const parrain = await parCode(c);
    if (!parrain || parrain === id) return { ok: false };
    const b = await base(), moi = await lu(supabase.from('comptes').select('cree_le').eq('id', id).maybeSingle());
    if (!moi || !moi.cree_le || Date.now() - Date.parse(moi.cree_le) > NEUF_MS) return { ok: false };
    const { error } = await b.from('parrainages').insert({ filleul: id, parrain });
    if (error) return { ok: false };
    const p = paire(id, parrain), le = new Date().toISOString();
    const r = await b.from('amis').insert({ ...p, de: id, accepte_le: le });
    if (r.error) await b.from('amis').update({ accepte_le: le }).eq('a', p.a).eq('b', p.b).is('accepte_le', null);
    oublier(id, parrain);
    return { ok: true, prevenir: [id, parrain] };
}
// Une partie vient de finir. ⚠️ `valide_le` se pose d'abord, en une écriture conditionnelle : deux
// parties finies au même instant ne paient pas deux fois. Le cadeau raté rend la marque.
async function valider(finissants, joueurs) {
    if (joueurs < JOUEURS_MIN || !finissants.length) return [];
    const b = await base();
    if (!b) return [];
    const faits = [];
    for (const x of await lu(b.from('parrainages').select('filleul, parrain').in('filleul', finissants).is('valide_le', null))) {
        const pris = await lu(b.from('parrainages').update({ valide_le: new Date().toISOString() }).eq('filleul', x.filleul).is('valide_le', null).select('filleul'));
        if (!pris.length) continue;
        const e = await courrier.envoyer({ compteId: x.filleul, sorte: 'cadeau', titre: 'Bienvenue !', texte: 'Ta première partie à plusieurs est jouée. Merci d’être venu par un ami.', lot: { rubis: CADEAU_FILLEUL } });
        if (!e.ok) { await b.from('parrainages').update({ valide_le: null }).eq('filleul', x.filleul); continue; }
        oublier(x.filleul, x.parrain);
        faits.push(x);
    }
    return faits;
}
async function prendre(id, n) {
    const b = await base(), p = PALIERS.find((x) => x.n === Number(n));
    if (!b || !p) return { ok: false };
    oublier(id);
    if ((await dossier(b, id)).venus < p.n) return { ok: false };
    const { error } = await b.from('parrainage_prises').insert({ compte_id: id, palier: p.n });
    if (error) return { ok: double(error), deja: double(error) };
    if (p.lot && !(await courrier.donner(id, p.lot))) {
        await b.from('parrainage_prises').delete().eq('compte_id', id).eq('palier', p.n);
        return { ok: false };
    }
    if (p.vip) vips.add(id);
    oublier(id);
    return { ok: true, vip: !!p.vip, lot: p.lot || null };
}

// ── Le raccord ──────────────────────────────────────────────────
// `c` : { cleDeCompte, avatar(nom), presence(ids) → Map id → { ligne, mode, code, prive },
//         prevenir(ids), recompense(id, r) → le nouveau solde }
function brancher(c) { ctx = { ...ctx, ...c }; base(); }
// ⚠️ `socket.data.compteId` est l'identité PROUVÉE (jeton vérifié) ; rien de ce que la page
// envoie ne dit qui elle est.
function ecouter(socket) {
    const sur = (evt, f) => socket.on(evt, async (d, rendre) => {
        if (typeof d === 'function') { rendre = d; d = {}; }
        const id = socket.data && socket.data.compteId, repondre = typeof rendre === 'function' ? rendre : () => {};
        if (!id) return repondre({ erreur: 'Connecte-toi.' });
        try { repondre(await f(id, d || {})); } catch (e) { console.error('Amis,', evt, ':', e.message); repondre({ erreur: REESSAIE }); }
    });
    sur('amis-lire', async (id, d) => ({ ...(await lire(id)), ...(d.recents ? { recents: await recents(id) } : {}) }));
    sur('amis-chercher', async (id, d) => ({ joueurs: await chercher(id, d.texte) }));
    sur('amis-agir', async (id, d) => {
        const r = await agir(id, d.action, String(d.cle || ''));
        if (!r.ok) return { erreur: r.dit };
        ctx.prevenir(r.prevenir.filter((x) => x !== id));
        return await lire(id);
    });
    sur('amis-parrain', async (id, d) => {
        const r = await parrainer(id, d.code);
        if (r.ok) ctx.prevenir(r.prevenir);
        return { ok: r.ok };
    });
    sur('amis-palier', async (id, d) => {
        const r = await prendre(id, d.n);
        if (!r.ok) return { erreur: REESSAIE };
        return { ...(await lire(id)), rubis: r.deja ? null : await ctx.recompense(id, r) };
    });
}

module.exports = { brancher, ecouter, lire, recents, chercher, agir, quiInvite, parrainer, valider, prendre, estVip: (id) => vips.has(id), PALIERS, CADEAU_FILLEUL, JOUEURS_MIN };
