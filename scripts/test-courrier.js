// ✉️ LE COURRIER — un paquet de recompenses, de l envoi au compte servi.
//   npm run test:courrier      (sans serveur, mais sur la VRAIE base)
// ⚠️ Il fabrique son propre compte (domaine `.invalid`) et l efface a la fin : personne d autre
// ne recoit rien, le message est adresse a ce seul compte.
require('dotenv').config();
const { supabase } = require('../dbs');
const courrier = require('../server-courrier');

let ko = 0;
const dit = (t, ok, plus) => { if (!ok) ko++; console.log((ok ? '  ✅ ' : '  ❌ ') + t + (ok || plus === undefined ? '' : ' — ' + JSON.stringify(plus))); };
const PAQUET = { objets: [{ rayon: 'fonds', id: 'a-pikachu' }, { rayon: 'bombes', id: 'neige' }, { rayon: 'bombes', id: 'sapin' }, { rayon: 'bulles', id: 'cadeau' }, { rayon: 'bulles', id: 'guirlande' },
    { rayon: 'titres', id: 'perefouettard' }, { rayon: 'titres', id: 'dureveillon' }, { rubis: 500 }] };

(async () => {
    dit('un paquet valide passe', !!courrier.lotValide(PAQUET));
    dit('un objet inconnu fait refuser TOUT le paquet', courrier.lotValide({ objets: [{ rayon: 'bombes', id: 'neige' }, { rayon: 'bombes', id: 'nimporte' }] }) === null);
    dit('un paquet vide ou emboite est refuse', courrier.lotValide({ objets: [] }) === null && courrier.lotValide({ objets: [{ objets: [{ rubis: 1 }] }] }) === null);

    const { data, error } = await supabase.auth.admin.createUser({ email: 'courrier-' + Date.now() + '@exemple.invalid', email_confirm: true });
    if (error) throw error;
    const ID = data.user.id; let msg = null, fig = null, ID2 = null;
    try {
        const { error: e } = await supabase.from('comptes').upsert({ id: ID, pseudo: 'Cobaye courrier', rubis: 100, titres: ['fondateur'],
            cosmetiques: { possede: { bombes: ['jade'] }, equipe: { bombe: 'jade' } } });
        if (e) throw e;
        const env = await courrier.envoyer({ compteId: ID, sorte: 'cadeau', titre: 'Essai', texte: '', lot: PAQUET });
        dit('le message part', env.ok, env); msg = env.id;
        const recu = (await courrier.lire(ID)).find((m) => m.id === msg);
        dit('il porte ses huit pieces, nommees', !!recu && recu.lot.objets.length === 8 && recu.lot.objets.every((x) => x.nom), recu);
        const [a, b] = await Promise.all([courrier.prendre(ID, msg), courrier.prendre(ID, msg)]);
        dit('deux clics au meme instant : un seul paye', a.ok !== b.ok, [a.ok, b.ok]);
        const { data: c } = await supabase.from('comptes').select('rubis, titres, cosmetiques').eq('id', ID).single();
        dit('les rubis s ajoutent une fois', c.rubis === 600, c.rubis);
        dit('les titres s ajoutent aux siens', ['fondateur', 'perefouettard', 'dureveillon'].every((t) => c.titres.includes(t)), c.titres);
        dit('les objets aussi', ['jade', 'neige', 'sapin'].every((t) => c.cosmetiques.possede.bombes.includes(t)) && c.cosmetiques.possede.bulles.length === 2 && c.cosmetiques.possede.fonds.includes('a-pikachu'), c.cosmetiques.possede);
        dit('rien n est equipe a sa place', c.cosmetiques.equipe.bombe === 'jade');
        // 🔒 Le seuil est fige a l envoi. Seuil hors d atteinte : personne d autre que le cobaye ne recoit rien.
        const SEUIL = 900000;
        dit('personne au seuil : refuse', !(await courrier.envoyer({ minParties: SEUIL, titre: 'Essai', lot: PAQUET })).ok);
        await supabase.from('comptes').update({ parties: SEUIL }).eq('id', ID);
        const fige = await courrier.envoyer({ minParties: SEUIL, titre: 'Essai fige', lot: { rubis: 5 } });
        fig = fige.id;
        dit('un seul destinataire', fige.ok && fige.pour === 1, fige);
        const vu = (await courrier.lire(ID)).find((m) => m.id === fig);
        dit('il le recoit, sans la liste des comptes', !!vu && vu.lot.rubis === 5 && !JSON.stringify(vu).includes(ID), vu);
        const avant = await courrier.lecteurs(fig);
        dit('panneau : pas encore ouvert', avant.etats.length === 0 && avant.pour.join() === ID, avant);
        await courrier.marquerLus(ID, [fig]);
        const ouvert = (await courrier.lecteurs(fig)).etats;
        dit('panneau : ouvert, pas recupere', ouvert.length === 1 && ouvert[0].compte_id === ID && !ouvert[0].pris_le, ouvert);
        await courrier.prendre(ID, fig);
        dit('panneau : recupere', !!(await courrier.lecteurs(fig)).etats[0].pris_le);
        const { data: d2 } = await supabase.auth.admin.createUser({ email: 'courrier2-' + Date.now() + '@exemple.invalid', email_confirm: true });
        ID2 = d2.user.id;
        await supabase.from('comptes').upsert({ id: ID2, pseudo: 'Cobaye courrier 2', cree_le: '2026-01-01T00:00:00Z', parties: SEUIL + 1 });
        dit('arrive au seuil apres l envoi : rien', !(await courrier.lire(ID2)).some((m) => m.id === fig) && !(await courrier.prendre(ID2, fig)).ok);
        const comptes = require('../server-comptes');
        const achat = await comptes.acheterObjet(ID, 'bombes', 'sapin');
        dit('un cadeau ne s achete pas', !achat.ok && achat.raison === 'pas_en_vente', achat);
        const rendu = await comptes.rendreAchats(ID);
        dit('« Tout rendre » garde les cadeaux, reprend l achat', rendu.ok && rendu.cos.possede.bombes.join() === 'neige,sapin' && rendu.titres.length === 3, rendu);
    } finally {
        if (msg) await courrier.retirer(msg);
        if (fig) await courrier.retirer(fig);
        if (ID2) { await supabase.from('comptes').delete().eq('id', ID2); await supabase.auth.admin.deleteUser(ID2); }
        await supabase.from('comptes').delete().eq('id', ID);
        await supabase.auth.admin.deleteUser(ID);
        const { data: reste } = await supabase.from('comptes').select('id').eq('id', ID);
        dit('le cobaye est efface', !reste.length);
    }
    console.log(ko ? '\n❌ ' + ko + ' echec(s)' : '\n✅ Tout passe'); process.exit(ko ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
