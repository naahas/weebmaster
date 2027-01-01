// ════════════════════════════════════════════════════════════════
// 💣 BOMBANIME — LES PERSONNAGES AJOUTÉS DEPUIS LE PANNEAU (1er janv. 2027)
// ════════════════════════════════════════════════════════════════
// Le disque de Heroku s'efface à chaque redémarrage : bombdata.json ne peut pas être écrit en
// ligne. Les ajouts vivent donc en base (docs/bombanime-ajouts.sql) et se posent PAR-DESSUS les
// fichiers, au démarrage puis à chaque changement. En jeu tout de suite, sans redémarrer.
//
// ⚠️ TOUT SE RETIRE PUIS SE REPOSE d'un bloc (`poser`) : modifier ou supprimer une ligne ne
// demande pas d'autre chemin que l'ajout. Le jour où un ajout passe dans bombdata.json, il est
// reconnu et n'est pas compté deux fois.
// ⚠️ Un nom et ses surnoms font un GROUPE, comme dans character-variants.js : citer l'un bloque
// les autres. La règle du mot entier vaut aussi pour eux, d'où `lies` : le panneau dit AVANT
// l'ajout avec qui un nom se confondrait.
const NOMS_MAX = 12, LONGUEUR_MAX = 40;

// c : { supabase, listes, groupes(serie), bloquer(nom, noms, serie), souple(nom),
//       anilist(nom) → titre | null (Manganime), valider(nom, serie) → le nom retenu, change(poses) }
let c = null, poses = [], lignes = [], table = false;

const nettoyer = (noms) => {
    const vus = new Set();
    return (Array.isArray(noms) ? noms : []).map((n) => String(n || '').normalize('NFC').replace(/[’`]/g, "'").replace(/\s+/g, ' ').trim().toUpperCase())
        .filter((n) => n.length >= 2 && n.length <= LONGUEUR_MAX && /[A-Z0-9]/.test(n) && !vus.has(c.souple(n)) && vus.add(c.souple(n))).slice(0, NOMS_MAX);
};

function poser(l) {
    for (const p of poses) {
        for (const n of p.neufs) { const i = p.liste.lastIndexOf(n); if (i >= 0) p.liste.splice(i, 1); }
        if (p.groupe) { const g = c.groupes(p.serie), i = g.indexOf(p.groupe); if (i >= 0) g.splice(i, 1); }
    }
    poses = []; lignes = l;
    const connus = new Map();
    for (const x of l) {
        const liste = c.listes[x.serie];
        if (!liste) continue;
        if (!connus.has(x.serie)) connus.set(x.serie, new Set(liste.map(c.souple)));
        const vus = connus.get(x.serie), neufs = x.noms.filter((n) => !vus.has(c.souple(n)));
        x.fondu = !neufs.length;
        if (x.fondu) continue;
        neufs.forEach((n) => { vus.add(c.souple(n)); liste.push(n); });
        const groupe = x.noms.length > 1 ? [...x.noms] : null;
        if (groupe) c.groupes(x.serie).push(groupe);
        poses.push({ serie: x.serie, liste, neufs, groupe });
    }
    c.change(poses);
}

// Où en est chaque nom dans ce filtre : déjà en jeu, accepté par le correcteur, ou inconnu ; et
// avec quels personnages le mot entier le confondrait. `id` : la ligne qu'on modifie, hors du jeu.
function tester(serie, bruts, id) {
    const liste = c.listes[serie];
    if (!liste) return null;
    const noms = nettoyer(bruts), siens = new Set(((lignes.find((x) => x.id === Number(id)) || {}).noms || []).map(c.souple));
    const autres = liste.filter((n) => !siens.has(c.souple(n)));
    return noms.map((nom) => {
        const s = c.souple(nom), deja = autres.find((n) => c.souple(n) === s) || c.anilist(nom, serie);
        if (deja) return { nom, etat: 'deja', comme: deja };
        const v = siens.has(s) ? null : c.valider(nom, serie);
        const lies = autres.filter((n) => { const u = n.toUpperCase(); return c.bloquer(nom, [n], serie).includes(u) || c.bloquer(n, [nom], serie).includes(nom); });
        return { nom, etat: v ? 'proche' : 'neuf', comme: v || undefined, lies: lies.slice(0, 6), nbLies: lies.length };
    });
}

const absente = (e) => !!e && ['42P01', 'PGRST205'].includes(e.code);
async function charger() {
    const { data, error } = await c.supabase.from('bombanime_ajouts').select('id, serie, noms, cree_le').order('id', { ascending: false }).limit(1000);
    if (error) { table = !absente(error); if (!table) poser([]); throw Object.assign(new Error(error.message), { code: error.code }); }
    table = true;
    poser(data || []);
    return lignes;
}

// Rend { ok } ou { ok: false, dit } — et `confirmer` quand un nom se confondrait avec un autre.
async function enregistrer({ serie, noms, id, force }) {
    const t = tester(serie, noms, id);
    if (!t) return { ok: false, dit: 'Filtre inconnu.' };
    if (!t.length) return { ok: false, dit: 'Il manque le nom.' };
    const pris = t.filter((x) => x.etat === 'deja'), lies = t.filter((x) => x.nbLies);
    if (pris.length) return { ok: false, dit: pris.map((x) => x.nom).join(', ') + (pris.length > 1 ? ' sont déjà en jeu.' : ' est déjà en jeu.') };
    if (lies.length && !force) return { ok: false, confirmer: lies.map((x) => x.nom + ' bloquerait aussi ' + x.lies.join(', ') + (x.nbLies > 6 ? '…' : '') + ', et inversement.').join('\n') };
    const q = c.supabase.from('bombanime_ajouts'), ligne = { serie, noms: t.map((x) => x.nom) };
    const { error } = id ? await q.update(ligne).eq('id', Number(id)) : await q.insert(ligne);
    if (error) return { ok: false, dit: absente(error) ? 'La table n’existe pas encore : passe docs/bombanime-ajouts.sql dans Supabase.' : error.message };
    await charger();
    return { ok: true };
}
async function supprimer(id) {
    const { error } = await c.supabase.from('bombanime_ajouts').delete().eq('id', Number(id));
    if (error) return { ok: false, dit: error.message };
    await charger();
    return { ok: true };
}

// Une lecture ratée au démarrage (réseau) se retente ; une table absente, non : le panneau relit.
function brancher(ctx) {
    c = ctx;
    if (!c.supabase) return;
    const lire = () => charger().then((l) => { if (l.length) console.log(`💣 BombAnime : ${l.length} personnage(s) ajoutés depuis le panneau`); },
        (e) => { if (absente(e)) console.log('💣 Table bombanime_ajouts absente : passe docs/bombanime-ajouts.sql.'); else setTimeout(lire, 30000).unref(); });
    lire();
}

module.exports = { brancher, charger, tester, enregistrer, supprimer, nettoyer, poser, tablePrete: () => table };
