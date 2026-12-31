// ════════════════════════════════════════════════════════════════
// ✉️ LA MESSAGERIE (27 déc. 2026) — docs/courrier.sql
// ════════════════════════════════════════════════════════════════
// Seul Adem écrit, depuis le panneau /admin (onglet Courrier) : à tous les
// comptes ou à un seul, avec ou sans récompense. Les joueurs lisent et
// récupèrent, ils ne s'écrivent pas entre eux.
//
// ⚠️ Un message À TOUS ne va qu'aux comptes créés AVANT lui : sinon chaque
// compte neuf ramasserait d'un coup tous les cadeaux passés.
// ⚠️ « À partir de N parties » se juge À L'ENVOI, une fois pour toutes (Adem) : la
// liste des comptes est figée dans `lot.pour`. Atteindre N parties plus tard ne
// donne rien, sinon un cadeau de Noël n'aurait plus rien d'exclusif.
// ⚠️ LA RÉCOMPENSE SE PREND D'ABORD, ELLE SE DONNE ENSUITE. `pris_le` n'est
// posé que s'il était vide, en une seule écriture : deux clics (ou deux
// onglets) au même instant, un seul gagne. Si le don échoue derrière, on
// rend la marque, et le joueur peut réessayer.
const { supabase, toutesLesLignes } = require('./dbs');
const COS = require('./src/script/cosmetiques.js');
const { TITRES_PAR_ID } = require('./src/script/titres.js');

const SORTES = ['nouvelle', 'cadeau', 'rang', 'reponse'];
const MAX = 40;
const RUBIS_MAX = 200000;
const PAQUET_MAX = 12;

// Table absente : une ligne au journal par minute au plus, et la boîte est vide.
let ditA = 0;
function tableAbsente(error) {
    if (!error || !(error.code === '42P01' || error.code === 'PGRST205' || /courrier/.test(error.message || ''))) return false;
    if (Date.now() - ditA > 60000) { ditA = Date.now(); console.error('🚨 Table « courrier » absente ou illisible — passe docs/courrier.sql. (' + error.message + ')'); }
    return true;
}

// Ce qu'un lot contient, vérifié : rien d'autre n'entre en base ni n'en sort.
// Un lot est une piece, ou un PAQUET : `{ objets: [piece, piece…] }`, recupere d un coup.
function lotValide(lot) {
    if (!lot || typeof lot !== 'object') return null;
    if (Array.isArray(lot.objets)) {
        const l = lot.objets.slice(0, PAQUET_MAX).map((x) => (x && !x.objets ? lotValide(x) : null));
        return l.length && l.every(Boolean) ? { objets: l } : null;
    }
    if (lot.rubis !== undefined) {
        const n = Math.floor(Number(lot.rubis));
        return n > 0 && n <= RUBIS_MAX ? { rubis: n } : null;
    }
    const id = String(lot.id || '');
    if (lot.rayon === 'titres') return Object.hasOwn(TITRES_PAR_ID, id) ? { rayon: 'titres', id } : null;
    return COS.objetCosmetique(String(lot.rayon || ''), id) ? { rayon: lot.rayon, id } : null;
}
function lotPourClient(lot) {
    const l = lotValide(lot);
    if (!l) return null;
    if (l.objets) return { objets: l.objets.map(lotPourClient), nom: l.objets.length + (l.objets.length > 1 ? ' cadeaux' : ' cadeau') };
    if (l.rubis) return { rubis: l.rubis, nom: l.rubis.toLocaleString('fr-FR') + ' rubis' };
    const o = l.rayon === 'titres' ? TITRES_PAR_ID[l.id] : COS.objetCosmetique(l.rayon, l.id);
    return { ...l, nom: l.rayon === 'titres' ? 'Titre « ' + o.nom + ' »' : o.nom };
}

async function lire(idCompte) {
    if (!supabase || !idCompte) return [];
    const { data: c } = await supabase.from('comptes').select('id, cree_le').eq('id', idCompte).maybeSingle();
    if (!c) return [];
    const champs = 'id, cree_le, sorte, titre, texte, lot';
    const [tous, perso] = await Promise.all([
        supabase.from('courrier').select(champs).is('compte_id', null)
            .gte('cree_le', c.cree_le)
            .order('cree_le', { ascending: false }).limit(MAX),
        supabase.from('courrier').select(champs).eq('compte_id', idCompte)
            .order('cree_le', { ascending: false }).limit(MAX),
    ]);
    for (const r of [tous, perso]) if (r.error) { if (!tableAbsente(r.error)) console.error('Courrier :', r.error.message); return []; }
    const pourMoi = tous.data.filter((m) => !(m.lot && Array.isArray(m.lot.pour)) || m.lot.pour.includes(idCompte));
    const liste = [...pourMoi, ...perso.data].sort((a, b) => (a.cree_le < b.cree_le ? 1 : -1)).slice(0, MAX);
    if (!liste.length) return [];
    const { data: etats, error } = await supabase.from('courrier_etat').select('courrier_id, pris_le')
        .eq('compte_id', idCompte).in('courrier_id', liste.map((m) => m.id));
    // ⚠️ Sans les états on ne sait pas ce qui est déjà pris : mieux vaut une boîte vide
    // qu'une boîte qui repropose tout.
    if (error) { console.error('Courrier, états :', error.message); return []; }
    const parId = new Map(etats.map((e) => [e.courrier_id, e]));
    return liste.map((m) => ({
        id: m.id, le: m.cree_le, sorte: SORTES.includes(m.sorte) ? m.sorte : 'nouvelle',
        titre: m.titre, texte: m.texte || '', lot: lotPourClient(m.lot),
        lu: parId.has(m.id), pris: !!(parId.get(m.id) && parId.get(m.id).pris_le),
    }));
}

async function marquerLus(idCompte, ids) {
    const demandes = new Set((Array.isArray(ids) ? ids : []).slice(0, MAX).map(Number));
    const siens = (await lire(idCompte)).filter((m) => demandes.has(m.id) && !m.lu);
    if (!siens.length) return true;
    const { error } = await supabase.from('courrier_etat').upsert(
        siens.map((m) => ({ courrier_id: m.id, compte_id: idCompte })),
        { onConflict: 'courrier_id,compte_id', ignoreDuplicates: true });
    return !error;
}

// Le don lui-même. ⚠️ Verrou optimiste sur le solde, comme les achats : une
// partie qui se crédite au même instant ne doit pas être écrasée. On relit et
// on recommence, quatre fois au plus.
// Un paquet s ecrit en UNE fois : jamais la moitie d un cadeau.
async function donner(idCompte, lot) {
    const pieces = lot.objets || [lot];
    for (let essai = 0; essai < 4; essai++) {
        const { data: c, error } = await supabase.from('comptes').select('rubis, titres, cosmetiques').eq('id', idCompte).maybeSingle();
        if (error || !c) return false;
        const maj = {};
        for (const p of pieces) {
            if (p.rubis) { maj.rubis = (maj.rubis === undefined ? c.rubis || 0 : maj.rubis) + p.rubis; continue; }
            if (p.rayon === 'titres') {
                const l = maj.titres || (Array.isArray(c.titres) ? c.titres : []);
                if (!l.includes(p.id)) maj.titres = [...l, p.id];
                continue;
            }
            const brut = maj.cosmetiques || (c.cosmetiques && typeof c.cosmetiques === 'object' ? c.cosmetiques : {});
            const possede = brut.possede || {}, l = Array.isArray(possede[p.rayon]) ? possede[p.rayon] : [];
            if (!l.includes(p.id)) maj.cosmetiques = { ...brut, possede: { ...possede, [p.rayon]: [...l, p.id] } };
        }
        if (!Object.keys(maj).length) return true;   // tout etait deja a lui
        let q = supabase.from('comptes').update(maj).eq('id', idCompte);
        q = c.rubis === null ? q.is('rubis', null) : q.eq('rubis', c.rubis);
        const { data, error: e2 } = await q.select('id');
        if (e2) return false;
        if (data && data.length) return true;
    }
    return false;
}

async function prendre(idCompte, idMessage) {
    const m = (await lire(idCompte)).find((x) => x.id === Number(idMessage));
    if (!m || !m.lot) return { ok: false, raison: 'introuvable' };
    if (m.pris) return { ok: false, raison: 'deja' };
    const clef = { courrier_id: m.id, compte_id: idCompte };
    const { error } = await supabase.from('courrier_etat').upsert(clef, { onConflict: 'courrier_id,compte_id', ignoreDuplicates: true });
    if (error) return { ok: false, raison: 'ecriture' };
    const { data, error: e2 } = await supabase.from('courrier_etat').update({ pris_le: new Date().toISOString() })
        .match(clef).is('pris_le', null).select('courrier_id');
    if (e2) return { ok: false, raison: 'ecriture' };
    if (!data || !data.length) return { ok: false, raison: 'deja' };
    if (!(await donner(idCompte, m.lot))) {
        await supabase.from('courrier_etat').update({ pris_le: null }).match(clef);
        return { ok: false, raison: 'ecriture' };
    }
    return { ok: true, lot: m.lot };
}

// ── Le panneau ──
async function envoyer({ compteId, minParties, sorte, titre, texte, lot }) {
    const t = String(titre || '').trim().slice(0, 60);
    if (!t) return { ok: false, raison: 'Il manque un titre.' };
    const l = lot ? lotValide(lot) : null;
    if (lot && !l) return { ok: false, raison: 'Récompense inconnue.' };
    const min = compteId ? 0 : Math.max(0, Math.floor(Number(minParties)) || 0);
    let pour = null;
    if (min) {
        pour = (await toutesLesLignes(() => supabase.from('comptes').select('id').gte('parties', min).order('id'))).map((x) => x.id);
        if (!pour.length) return { ok: false, raison: 'Personne n’a joué autant de parties.' };
    }
    const { data, error } = await supabase.from('courrier').insert({
        compte_id: compteId || null, min_parties: min,
        sorte: SORTES.includes(sorte) ? sorte : 'nouvelle', titre: t, texte: String(texte || '').trim().slice(0, 600), lot: pour ? { ...l, pour } : l,
    }).select('id').single();
    if (error) return { ok: false, raison: tableAbsente(error) ? 'La table n’existe pas encore : passe docs/courrier.sql dans Supabase.' : error.message };
    return { ok: true, id: data.id, pour: pour ? pour.length : null };
}
async function lister() {
    const { data, error } = await supabase.from('courrier')
        .select('id, cree_le, compte_id, min_parties, sorte, titre, texte, lot').order('cree_le', { ascending: false }).limit(100);
    if (error) { if (tableAbsente(error)) return null; throw error; }
    // Deux comptes par message, en `head` : les états dépasseraient vite mille lignes.
    const compte = async (id, pris) => {
        let q = supabase.from('courrier_etat').select('courrier_id', { count: 'exact', head: true }).eq('courrier_id', id);
        if (pris) q = q.not('pris_le', 'is', null);
        return (await q).count || 0;
    };
    const nombres = await Promise.all(data.map((m) => Promise.all([compte(m.id), lotValide(m.lot) ? compte(m.id, true) : 0])));
    return data.map((m, i) => ({ ...m, lot: lotPourClient(m.lot), pour: m.lot && Array.isArray(m.lot.pour) ? m.lot.pour.length : null, lus: nombres[i][0], pris: nombres[i][1] }));
}
// Qui a ouvert ce message, et qui a pris sa récompense. `pour` : la liste figée à l'envoi.
async function lecteurs(id) {
    const { data: m, error } = await supabase.from('courrier').select('lot').eq('id', Number(id) || 0).maybeSingle();
    if (error) throw error;
    if (!m) return null;
    const etats = await toutesLesLignes(() => supabase.from('courrier_etat').select('compte_id, lu_le, pris_le')
        .eq('courrier_id', Number(id)).order('compte_id'));
    return { etats, pour: m.lot && Array.isArray(m.lot.pour) ? m.lot.pour : null };
}
async function retirer(id) {
    const { error } = await supabase.from('courrier').delete().eq('id', Number(id) || 0);
    return !error;
}
// De quoi remplir la liste des récompenses du panneau.
function catalogue() {
    const r = Object.entries(COS.RAYONS_COSMETIQUES).filter(([k]) => k !== 'cadres')
        .map(([rayon, l]) => ({ rayon, objets: l.filter((o) => !o.gratuit).map((o) => ({ id: o.id, nom: o.nom + (o.mobile ? ' (téléphone)' : '') })) }));
    r.push({ rayon: 'titres', objets: Object.values(TITRES_PAR_ID).filter((t) => t.source !== 'depart').map((t) => ({ id: t.id, nom: t.nom + (t.type === 'suffixe' ? ' (suffixe)' : '') })) });
    return r;
}

module.exports = { lire, marquerLus, prendre, donner, envoyer, lister, lecteurs, retirer, catalogue, lotValide, lotPourClient };
