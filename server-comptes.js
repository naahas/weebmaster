// ════════════════════════════════════════════════════════════════
// 🔑 server-comptes.js — la connexion par Discord et Google
// ════════════════════════════════════════════════════════════════
//
// ⚠️ LE COMPTE N'EST JAMAIS REQUIS POUR JOUER. C'est la these de la v2 et
// l avantage du site sur ses concurrents : un viewer colle un lien, tape un
// pseudo, il joue. Tout ce fichier doit pouvoir TOMBER sans empecher une
// seule partie — d ou les `actif: false` un peu partout plutot que des
// exceptions.
//
// Le schema de la table est dans docs/comptes.sql, les clics de configuration
// dans docs/comptes-providers.md.
//
// ════════════════════════════════════════════════════════════════
// LES DEUX CLEFS, ET POURQUOI IL Y A UN GARDE-FOU AU DEMARRAGE
// ════════════════════════════════════════════════════════════════
// `SUPABASE_SERVICE_ROLE_KEY` ouvre TOUTE la base en ignorant RLS. Elle vit
// dans dbs.js et ne sort jamais du serveur.
// `SUPABASE_ANON_KEY` est faite pour le navigateur : RLS s applique, et la
// seule politique de `comptes` est « chacun lit sa ligne ».
//
// Les deux se ressemblent, tiennent sur une ligne, et se collent dans la meme
// page de configuration Heroku. Une confusion ne casse RIEN A L ECRAN : le
// site marcherait exactement pareil, en servant la base entiere a quiconque
// ouvre l onglet reseau. C est la panne la plus chere possible et la moins
// visible, donc on la refuse AU DEMARRAGE plutot que d esperer.

const { supabase } = require('./dbs');
// 🎖️ Le catalogue partage, pour le seul `TITRE_DEPART` : les deux pieces que
// tout compte neuf recoit. Meme fichier que le navigateur charge en
// `<script>` — il n a ni `import` ni `export`, seulement le garde-fou
// `module.exports` a la fin.
const { TITRE_DEPART } = require('./src/script/titres');

const URL_SUPABASE = process.env.SUPABASE_URL || '';
const CLE_PUBLIQUE = process.env.SUPABASE_ANON_KEY || '';

// La table peut ne pas exister (SQL pas encore passe) : on le retient apres le
// premier refus plutot que de reessayer a chaque connexion. Meme esprit que
// `colonneReglagesOk` pour l historique.
let tableComptesOk = true;

// ════════════════════════════════════════════════════════════════
// ⚠️ LES DEUX COLONNES ARRIVEES APRES LA TABLE
// ════════════════════════════════════════════════════════════════
// `titre` et `pseudo_impose` n existaient pas au depart. Les NOMMER dans un
// `select` alors qu elles manquent ne degrade rien : ca fait echouer la
// REQUETE ENTIERE (Postgres 42703). Resultat si le SQL n a pas ete passe en
// production : plus de profil du tout, plus d xp credite, et rien a l ecran
// pour le dire — la panne la plus chere possible et la moins visible.
//
// On retient donc leur absence apres le PREMIER refus et l on repart sur les
// colonnes d origine. Le jeu tourne alors a l identique, sans titre special
// ni pseudo impose. Meme garde-fou que `colonneReglagesOk` pour l historique,
// et pour la meme raison : une colonne ajoutee apres coup se deploie toujours
// en deux temps.
let colonnesPanneauOk = null;
const CHAMPS_BASE = 'id, pseudo, avatar, xp, parties, victoires';
const CHAMPS_PLUS = CHAMPS_BASE + ', titre, pseudo_impose, rubis, titres, titre_prefixe, titre_suffixe';
const champsProfil = () => (colonnesPanneauOk === false ? CHAMPS_BASE : CHAMPS_PLUS);

// Rend `true` si l erreur vient de ces colonnes — l appelant doit alors
// reessayer sans elles. Ne se plaint qu UNE fois.
function colonnesManquantes(error) {
    if (!error || error.code !== '42703') return false;
    if (colonnesPanneauOk !== false) {
        colonnesPanneauOk = false;
        console.error('🚨 Colonnes « titre » / « pseudo_impose » absentes de « comptes » — passe docs/comptes.sql.');
        console.error('   Le jeu tourne, mais le panneau ne pourra ni imposer un pseudo ni donner un titre.');
    }
    return true;
}

// ════════════════════════════════════════════════════════════════
// 🔍 Quelle clef nous a-t-on donnee ?
// ════════════════════════════════════════════════════════════════
// Supabase a DEUX generations de clefs et il faut tenir les deux :
//   - les anciennes sont des JWT, dont la charge porte `role` ;
//   - les nouvelles sont `sb_publishable_…` (navigateur) et `sb_secret_…`
//     (serveur), qui ne sont pas des JWT du tout.
// ⚠️ On ne renvoie JAMAIS la clef elle-meme, seulement sa nature : cette
// fonction sert aux messages de demarrage, qui finissent dans les journaux
// d Heroku.
function natureDeLaClef(cle) {
    if (!cle) return 'absente';
    if (cle.startsWith('sb_publishable_')) return 'anon';
    if (cle.startsWith('sb_secret_')) return 'service_role';
    const morceaux = cle.split('.');
    if (morceaux.length !== 3) return 'inconnue';
    try {
        const charge = JSON.parse(
            Buffer.from(morceaux[1].replace(/-/g, '+').replace(/_/g, '/'), 'base64').toString('utf8')
        );
        return charge.role || 'inconnue';
    } catch (e) {
        return 'inconnue';
    }
}

// ⚠️ Appele au demarrage. Il ne fait PAS tomber le serveur — le jeu doit
// tourner sans comptes —, mais il refuse d allumer la connexion plutot que de
// servir une clef dangereuse.
function controleDemarrage() {
    if (!URL_SUPABASE) {
        console.log('🔑 Comptes : eteints (SUPABASE_URL manque)');
        return false;
    }
    const nature = natureDeLaClef(CLE_PUBLIQUE);
    if (nature === 'absente') {
        console.log('🔑 Comptes : eteints (SUPABASE_ANON_KEY manque). Le jeu tourne, sans connexion.');
        return false;
    }
    if (nature === 'service_role') {
        // ⚠️ LE CAS QUI JUSTIFIE TOUT CE FICHIER. On refuse, bruyamment.
        console.error('');
        console.error('🚨🚨🚨 SUPABASE_ANON_KEY CONTIENT LA CLEF service_role 🚨🚨🚨');
        console.error('   Elle ouvre TOUTE la base en ignorant RLS, et cette variable');
        console.error('   est servie au NAVIGATEUR. La connexion reste eteinte.');
        console.error('   -> Supabase > Settings > API > clef « anon / public ».');
        console.error('');
        return false;
    }
    if (nature !== 'anon') {
        console.error(`🚨 SUPABASE_ANON_KEY n est pas une clef « anon » (role lu : ${nature}). Connexion eteinte.`);
        return false;
    }
    console.log('🔑 Comptes : connexion Discord / Google prete');
    return true;
}

const ACTIF = controleDemarrage();

// ════════════════════════════════════════════════════════════════
// 📤 Ce que le navigateur recoit
// ════════════════════════════════════════════════════════════════
// ⚠️ La clef publique n est PAS ecrite en dur dans app.js, bien qu elle soit
// publique par conception. Le depot est public : une clef commitee ne se
// change plus sans reecrire l historique. Servie depuis l environnement, elle
// se fait tourner sans toucher au code.
function configPourNavigateur() {
    if (!ACTIF) return { actif: false };
    return { actif: true, url: URL_SUPABASE, cle: CLE_PUBLIQUE };
}

// ════════════════════════════════════════════════════════════════
// ✅ Verifier un jeton — LE SERVEUR EST AUTORITAIRE
// ════════════════════════════════════════════════════════════════
// Le client annonce « je suis connecte ». On ne le croit pas : on demande a
// Supabase qui est le porteur de ce jeton. Sans ca, une page bricolee se
// decernerait le losange toute seule, et le signe ne vaudrait plus rien.
//
// ℹ️ On interroge /auth/v1/user plutot que de verifier la signature nous-memes.
// C est un aller-retour, mais il n a lieu QU UNE FOIS par connexion de socket,
// et il nous epargne de suivre la rotation des clefs de signature — dont
// Supabase a change l algorithme en cours de route.
async function verifierJeton(jeton) {
    if (!ACTIF || !jeton || typeof jeton !== 'string') return null;
    // Une borne large : un jeton Supabase fait ~800 caracteres. Au-dela, ce
    // n est pas un jeton, et rien ne sert d aller le demander au reseau.
    if (jeton.length > 4000) return null;

    try {
        const r = await fetch(`${URL_SUPABASE}/auth/v1/user`, {
            headers: { apikey: CLE_PUBLIQUE, Authorization: `Bearer ${jeton}` },
            signal: AbortSignal.timeout(5000),
        });
        if (!r.ok) return null;
        const u = await r.json();
        if (!u || !u.id) return null;
        const m = u.user_metadata || {};
        return {
            id: u.id,                                   // ⚠️ DEVIENT le playerId
            email: u.email || null,
            fournisseur: (u.app_metadata && u.app_metadata.provider) || null,
            // Le nom affiche chez le fournisseur. Les deux n emploient pas le
            // meme champ, et Discord en remplit plusieurs : on prend le
            // premier qui existe. ⚠️ Il sort d ici BRUT — c est l appelant qui
            // le passe au tamis, voir `identifier`.
            nomFournisseur: m.full_name || m.name || m.user_name || m.preferred_username || null,
        };
    } catch (e) {
        // Reseau coupe, Supabase en vrac : on refuse la connexion, on ne
        // casse pas la partie. Le joueur reste un invite.
        return null;
    }
}

// ════════════════════════════════════════════════════════════════
// ✍️ La regle du pseudo, isolee pour etre eprouvable sans base
// ════════════════════════════════════════════════════════════════
// « Sème au premier login, ne reprends jamais ensuite. »
//
// Elle tient en une ligne mais c est elle qui decide de ce que le joueur VOIT
// s afficher a chaque reconnexion, donc elle vit a part plutot qu enfouie dans
// une requete : on peut la lire, et `npm run test:comptes` peut la rejouer
// sans toucher a la base de production.
// ⚠️ LA REGLE A CHANGE : le pseudo du jeu se RESYNCHRONISE maintenant.
//
// Avant, on l ecrivait au tout premier login et plus jamais. L intention
// etait bonne — empecher « nahass#0 » de revenir ecraser le pseudo choisi
// dans le jeu a chaque reconnexion — mais le resultat ne l etait pas : le
// pseudo du jeu n etait JAMAIS envoye au serveur, donc il ne « gagnait »
// pas, il n arrivait simplement pas. La colonne restait figee sur le nom
// Discord du premier jour, et le panneau montrait un pseudo que plus
// personne ne portait.
//
// Rend LA CHAINE A ECRIRE, ou `null` quand il n y a rien a faire. Pure,
// donc rejouable sans base — voir `npm run test:comptes`.
// ⚠️ ET ELLE A ENCORE CHANGE (1er janv. 2027) : sur un compte qui a deja un pseudo,
// seul un CHANGEMENT VOULU l ecrit (`choisi`, pose par le champ du profil). Chaque
// connexion reposait avant le pseudo du navigateur : le meme compte ouvert sur deux
// navigateurs changeait de nom a chaque rechargement de l un ou de l autre, et la
// recherche d amis ne le trouvait plus. Sinon c est le navigateur qui adopte celui du compte.
function pseudoAPoser(duJeu, duFournisseur, existant, choisi) {
    // Le nom du fournisseur ne sert QUE d amorce, au tout premier login.
    const voulu = existant ? (choisi ? duJeu : null) : (duJeu || duFournisseur);
    if (!voulu) return null;
    // ⚠️ Rien a changer : on ne reecrit pas. Un upsert par connexion de
    // socket, pour reposer la meme chaine, ferait une ecriture inutile a
    // chaque rafraichissement de page.
    if (voulu === existant) return null;
    return voulu;
}

// ════════════════════════════════════════════════════════════════
// 💾 La ligne de profil
// ════════════════════════════════════════════════════════════════
// ⚠️ Ecrite avec la clef service_role (dbs.js), donc RLS ne s applique pas :
// c est VOULU. Le joueur ne doit jamais pouvoir ecrire son XP lui-meme.
//
// ⚠️ `avatar` et `pseudo` ne sont ecrits QUE s ils sont fournis. Un `undefined`
// passe a Supabase effacerait la valeur existante — un joueur qui se reconnecte
// sans avoir encore choisi d avatar perdrait le sien.
async function toucherCompte(idCompte, { pseudo, pseudoFournisseur, pseudoChoisi, avatar } = {}) {
    if (!ACTIF || !tableComptesOk || !idCompte) return null;

    const ligne = { id: idCompte, vu_le: new Date().toISOString() };
    if (avatar) ligne.avatar = avatar;

    try {
        // ⚠️ ON LIT AVANT D ECRIRE, pour savoir ce que le compte porte DEJA.
        // Sans cette lecture on ne saurait pas si le pseudo a change, et l on
        // reecrirait la meme chaine a chaque rafraichissement de page.
        const { data: deja, error: eLecture } = await supabase
            .from('comptes').select('pseudo').eq('id', idCompte).maybeSingle();
        if (eLecture && eLecture.code === '42P01') {
            tableComptesOk = false;
            console.error('🚨 La table « comptes » n existe pas — passe docs/comptes.sql. Connexion sans profil.');
            return null;
        }
        const aEcrire = pseudoAPoser(pseudo, pseudoFournisseur, (deja && deja.pseudo) || (eLecture ? '?' : null), pseudoChoisi);   // lecture ratee : on ne renomme pas
        if (aEcrire) ligne.pseudo = aEcrire;

        // 🎖️ LE TITRE DE DEPART, pose A LA CREATION ET NULLE PART AILLEURS.
        // Tout compte neuf porte « Vagabond de l'aube » et possede ses deux
        // pieces : un titre se COMPOSE, et un emplacement vide le premier jour
        // ne l apprend a personne.
        //
        // ⚠️ `!eLecture` AUTANT QUE `!deja`. La lecture rend `null` quand le
        // compte n existe pas, mais AUSSI quand elle echoue — une coupure
        // reseau, un souci Supabase. Sur le seul `!deja`, le premier
        // rafraichissement de page apres un hoquet aurait rhabille en
        // « Vagabond de l'aube » un joueur qui portait son titre depuis des
        // mois, et ecrase sa collection avec deux entrees. On ne pose ce
        // titre que lorsqu on est SUR qu il n y avait rien.
        const estNouveau = !eLecture && !deja;
        if (estNouveau) {
            ligne.titre_prefixe = TITRE_DEPART.prefixe;
            ligne.titre_suffixe = TITRE_DEPART.suffixe;
            ligne.titres = [TITRE_DEPART.prefixe, TITRE_DEPART.suffixe];
        }

        // ⚠️ Pas de `niveau` : il se deduit de l xp (src/script/niveaux.js).
        // `titre` et `pseudo_impose`, eux, SONT des colonnes — ils ne se
        // deduisent de rien, ils se posent a la main depuis le panneau. Et on
        // retombe sur les colonnes d origine si le SQL n a pas ete passe.
        let { data, error } = await supabase
            .from('comptes').upsert(ligne, { onConflict: 'id' })
            .select(champsProfil()).single();
        if (colonnesManquantes(error)) {
            // ⚠️ ON RETIRE AUSSI LES TROIS CHAMPS DE TITRE DE LA LIGNE, et pas
            // seulement du SELECT. Le repli existe pour une base ou le SQL n a
            // pas ete passe : ses colonnes de titre n existent pas, et
            // reecrire la meme ligne telle quelle aurait echoue une seconde
            // fois sur la meme 42703 — le repli n aurait rien rattrape.
            delete ligne.titre_prefixe;
            delete ligne.titre_suffixe;
            delete ligne.titres;
            ({ data, error } = await supabase
                .from('comptes').upsert(ligne, { onConflict: 'id' })
                .select(CHAMPS_BASE).single());
        }
        if (error) {
            // 42P01 = la table n existe pas. Le SQL de docs/comptes.sql n a pas
            // ete passe : on le dit UNE fois et on arrete d essayer.
            if (error.code === '42P01') {
                tableComptesOk = false;
                console.error('🚨 La table « comptes » n existe pas — passe docs/comptes.sql. Connexion sans profil.');
            }
            return null;
        }
        return data;
    } catch (e) {
        return null;
    }
}

// ════════════════════════════════════════════════════════════════
// 🎯 Le point d entree du serveur
// ════════════════════════════════════════════════════════════════
// Rend `null` pour un invite, et sinon de quoi allumer le losange.
//
// ⚠️ C EST ICI QUE SE JOUE LA SEULE REGLE QUI COMPTE : le `playerId` d un
// joueur connecte est l identifiant Supabase, et il vient du JETON VERIFIE,
// jamais du champ `playerId` annonce par le client. Les croire egaux sur
// parole suffirait a se faire passer pour n importe quel inscrit.
// ════════════════════════════════════════════════════════════════
// ✍️ LA REGLE DU PSEUDO : semé au premier login, jamais repris ensuite
// ════════════════════════════════════════════════════════════════
// Au tout premier login, le compte n a pas de pseudo : on prend celui du
// fournisseur, faute de mieux, et c est un bon defaut — « Adem » vaut mieux
// qu un pseudo tire au sort.
//
// ⚠️ MAIS PLUS JAMAIS ENSUITE. Un joueur qui a choisi son pseudo dans le jeu
// ne doit pas le voir redevenir « nahass#0 » a chaque reconnexion : il ne
// comprendrait meme pas d ou ca vient, et le changerait a nouveau, en boucle.
// Le pseudo du JEU gagne toujours sur celui du fournisseur.
//
// ⚠️ Et il passe par le meme tamis que les autres (`nettoyer`, qui est
// `pseudoPropre` cote serveur). Un pseudo Discord peut etre deplace lui aussi,
// et il s afficherait sur l ecran d un streamer devant son audience. Le fait
// qu il vienne d un fournisseur serieux ne garantit rien.
// ⚠️ La fonction est PASSEE EN PARAMETRE plutot qu importee : `pseudoPropre`
// vit dans server.js, qui requiert ce fichier — l importer ici ferait une
// boucle.
async function identifier(jeton, { pseudo, pseudoChoisi, avatar, nettoyer } = {}) {
    const u = await verifierJeton(jeton);
    if (!u) return null;

    const tamis = typeof nettoyer === 'function' ? nettoyer : (x) => x;
    // ⚠️ Les deux passent par le MEME tamis, et le nom du fournisseur plus
    // encore que l autre : un pseudo Discord peut etre deplace lui aussi, et
    // il s afficherait sur l ecran d un streamer devant son audience. Le fait
    // qu il vienne d un fournisseur serieux ne garantit rien.
    // `pseudoPropre` rend une chaine vide pour un pseudo refuse : on ne pose
    // alors RIEN, et le joueur garde celui qu il avait.
    const duJeu = pseudo ? (tamis(pseudo) || null) : null;
    const duFournisseur = u.nomFournisseur ? (tamis(u.nomFournisseur) || null) : null;

    const profil = await toucherCompte(u.id, { pseudo: duJeu, pseudoFournisseur: duFournisseur, pseudoChoisi, avatar });
    return {
        playerId: u.id,
        compte: true,
        fournisseur: u.fournisseur,
        // Le profil peut etre nul (table absente) : le losange s allume quand
        // meme, puisque le jeton, lui, est valide.
        profil: profil || null,
    };
}

// ════════════════════════════════════════════════════════════════
// 🎖️ LE BAREME D XP
// ════════════════════════════════════════════════════════════════
// Il s ecrit ICI et nulle part ailleurs. Le client ne recalcule jamais ce
// qu une partie a rapporte : il recoit un TOTAL et le dessine. C est la meme
// regle que partout sur ce projet — une valeur ecrite deux fois finit par
// diverger, et ici elle divergerait sur le profil des joueurs.
//
// ⚠️ `victoire` est un BONUS QUI S AJOUTE a `partie`, pas un remplacement.
// Une victoire en Rush vaut 80 + 150 = 230. Le lire comme un total diviserait
// par deux ce que rapporte une partie gagnee, sans rien casser nulle part —
// le genre d erreur qu on ne voit qu au bout d un mois de parties.
//
// ⚠️ `seuil` ne borne QUE le bonus de victoire, JAMAIS l xp de base. Rush et
// Ascension se jouent seuls, BombAnime a son bot : un plancher pose sur tout
// l xp aurait rendu le jeu en solo entierement sterile, alors que c est par
// la qu on decouvre le site. Mais « gagner » a deux ne veut rien dire, et
// c est exactement ce qu un joueur aurait envie de forcer — d ou la porte,
// posee la et seulement la.
//
// ⚠️ Le Classique reste a HUIT ALORS QUE SON PLANCHER DE LANCEMENT EST PASSE
// A TROIS (`MIN_CLASSIQUE`, app.js, le 25 novembre 2026). Les deux chiffres
// ont ete le meme pendant un mois, et cette note disait « ils se changent
// ensemble ou pas du tout » : c est fini, et l ecart est voulu.
//
// Le plancher invite a ESSAYER le mode — c est sa seule fonction, et trois
// amis doivent pouvoir lancer un quiz. Le seuil, lui, decide quand une
// victoire PAYE : a trois, la partie gagnee rapporte 1500 rubis en soixante
// secondes, et le titre le plus cher de la boutique en vaut 150 000. Trois
// onglets suffiraient. Une porte et un robinet n ont pas a s ouvrir du meme
// cran.
//
// ⚠️ La consequence est a connaitre, elle n est pas un bug : une partie de
// Classique a trois, quatre, cinq, six ou sept joueurs se LANCE, et la
// victoire n y rapporte pas son bonus — ni xp ni rubis. L xp de base, elle,
// tombe toujours.
//
// ⏱️ `duree` est la DURÉE MINIMALE, en secondes, sous laquelle une partie ne
// rapporte RIEN — ni xp, ni victoire, ni même le « +1 partie ». Elle reste
// enregistrée dans l historique : c est le crédit qui saute, pas la trace.
//
// ⚠️ Elle est PAR MODE, et une valeur unique ne marcherait pas : une manche de
// Rush dure légitimement 30 s (c est un réglage du salon), donc un plancher
// global à 60 s aurait éteint l xp d un réglage normal — un bug déguisé en
// garde-fou. Chaque chiffre se lit contre la durée réelle de SON mode.
//
// Ce qu elle ferme, mesuré : quatre modes terminent la partie sur-le-champ
// quand il ne reste qu un joueur (BombAnime, Collect, Choice, et le Classique
// en vies à la question suivante). Deux onglets, l un part, l autre encaissait.
// Codanime se terminait en 25 s en désignant l assassin exprès. Toutes ces
// parties étaient bel et bien FINIES — elles n avaient juste pas été jouées.
//
// ⚠️ Ça ne couvre PAS le Rush : une manche farmée est une vraie manche de
// 30 s, la durée ne les distingue pas. Lui demande l autre levier (un plafond
// quotidien), qui n est pas posé.
//
// 💎 `rubis` / `rubisVictoire` : LA MONNAIE, sur la meme ligne que l xp.
//
// ⚠️ Deux baremes dans UNE table, et pas deux tables. Ils partagent `seuil`
// et `duree` — les memes regles exactement, c est ce qu Adem a demande —, et
// deux tables auraient voulu dire deux fois ces deux colonnes, donc deux
// occasions de les desaccorder. Une partie trop courte ne rapporte ni xp ni
// rubis ; un bonus refuse l est pour les deux.
//
// ⚠️ Et la monnaie est ENVIRON CINQ FOIS l xp, volontairement : ce sont deux
// echelles qui ne se comparent pas. L xp dit « combien j ai joue » et se
// compte en centaines ; les rubis achetent des titres dont les prix de la v1
// allaient de 500 a 260 000. Les mettre a la meme echelle aurait rendu la
// boutique inatteignable ou l xp absurde.
const XP_MODES = {
    // ⚠️ 1000 + 2500 = 3500 depuis le 16 dec. 2026 (Adem : « 3500 pour une
    // partie gagnee »). Il valait 2000 : le Classique pese ainsi le double de
    // Codanime (1700), et c est voulu — huit joueurs pour ouvrir le bonus.
    classic:   { partie: 100, victoire: 300, seuil: 8, duree: 60, rubis: 1000, rubisVictoire: 2500 },
    // ⚠️ `rivalry` n est pas un mode, c est le reglage Format du quiz. Meme
    // bareme, forcement : un ecart rendrait un camp plus payant qu un solo
    // sur exactement les memes questions, et l hote choisirait le Format
    // pour l xp plutot que pour la partie.
    rivalry:   { partie: 100, victoire: 300, seuil: 8, duree: 60, rubis: 1000, rubisVictoire: 2500 },
    // ⏱️ 25 s et pas davantage : la manche la plus courte que le salon
    // propose vaut 30 s. Monter le plancher au-dessus éteindrait un réglage
    // parfaitement normal.
    // ⚡ ⚠️ 55 s ET NON 25. Rush etait le mode le plus farmable du jeu : 80 xp
    // de participation pour une manche de 25 s, soit pres de 200 xp a la
    // minute, la ou les autres modes demandent 45 a 60 s. Et il n y avait
    // rien d anormal a detecter — une manche de 25 s farmee est une VRAIE
    // manche de 25 s. C est le plancher qui etait trop bas, pas le joueur
    // qui trichait.
    // ⚠️ 55 et pas 60 : la plus courte manche reglable dure 60 s, et une
    // partie s arrete quelques dixiemes avant son chrono. A 60 pile, une
    // manche honnete serait tombee du mauvais cote du plancher.
    rush:      { partie:  80, victoire: 150, seuil: 4, duree: 55, rubis: 300, rubisVictoire:  800 },
    bombanime: { partie:  25, victoire:  75, seuil: 4, duree: 45, rubis: 200, rubisVictoire:  500 },
    // ⚠️ Collect est le SEUL a trois, et c est son PLAFOND qui le decide :
    // le mode se joue a cinq au maximum. A quatre, la fenetre ou une victoire
    // paye n aurait fait que deux valeurs sur quatre, alors que la partie
    // mediane s y joue a deux. Le meme seuil que les autres aurait eteint le
    // bonus du mode presque partout.
    collect:   { partie: 100, victoire: 200, seuil: 3, duree: 50, rubis: 300, rubisVictoire:  700 },
    codanime:  { partie:  50, victoire: 125, seuil: 4, duree: 60, rubis: 700, rubisVictoire: 1000 },
    ascension: { partie: 100, victoire: 225, seuil: 4, duree: 60, rubis: 400, rubisVictoire: 1000 },
    // ⚔️ Clash, Marathon a N duels et Survie (10 dec. 2026) : le bareme du
    // Rush, a reprendre apres les premieres vraies parties. ⚠️ LE MARATHON A
    // L INFINI NE PAIE TOUJOURS RIEN : ce n est pas une ligne ici qui le dit
    // mais `crediterXpDeLaPartie` (server.js), qui lit le reglage du salon.
    // 45 s : une Survie a deux peut se jouer en cinq duels, et c est une
    // vraie partie ; plus court, c est un salon ouvert pour rien.
    clash:     { partie:  80, victoire: 150, seuil: 4, duree: 45, rubis: 300, rubisVictoire:  800 },
    // 闘 Rumble (25 dec. 2026) : dix defis de 30 s, cinq a six minutes — le
    // poids d Ascension, dont il est l heritier. Une Survie courte (trois
    // joueurs) se joue en une minute, d ou le plancher.
    rumble:    { partie: 100, victoire: 200, seuil: 4, duree: 60, rubis: 400, rubisVictoire: 1000 },
    // Choice n est pas encore ouvert au public (`soon: true` sur sa carte),
    // mais il se joue a la maison et il appelle `recordFinishedGame`. Sa
    // ligne est donc la : l oublier le ferait tomber sur le defaut en
    // silence, et personne ne s en apercevrait avant son ouverture.
    choice:    { partie:  50, victoire: 125, seuil: 4, duree: 60, rubis: 300, rubisVictoire:  700 },
    // 🌊 Dive, pose le 2 decembre 2026. Meme raison que Choice : pas encore
    // ouvert, mais il appelle deja `recordFinishedGame`.
    //
    // ⚠️ SON PLANCHER DE DUREE EST LE PLUS DELICAT DES HUIT, et c est la
    // lecon de Rush qui le dicte. Depuis que le joueur enchaine lui-meme les
    // questions, une partie peut tenir en TRENTE SECONDES : sept reponses
    // tapees de reflexe et sept fois Entree. Ce n est pas de la triche —
    // c est une vraie partie, juste bâclee —, mais la payer plein ferait de
    // Dive le mode le plus rentable du jeu, exactement ce qui etait arrive
    // a Rush a 25 s.
    // 50 s laisse passer une partie ou l on reflechit (les sept souffles
    // cumules valent 101 s a eux seuls) et refuse celle ou l on ne reflechit
    // pas. Le bareme, lui, se place entre Rush et le Classique : plus long
    // et plus exigeant que Rush, moins social que le quiz.
    dive:      { partie:  90, victoire: 175, seuil: 4, duree: 50, rubis: 350, rubisVictoire:  850 },
};

// ⚠️ Un mode inconnu rapporte QUELQUE CHOSE plutot que rien. Le jour ou un
// mode est ajoute sans sa ligne, le defaut le fait payer peu — ca se remarque
// au bareme. Rendre zero le rendrait invisible : le joueur verrait son xp ne
// plus bouger sans pouvoir dire depuis quand.
// ⏱️ Et son plancher de durée est le plus HAUT, pas le plus bas : sur le
// barème on est généreux avec l inconnu, sur la durée on est strict. Un mode
// dont on ne sait rien pourrait se terminer en trois secondes.
const XP_DEFAUT = { partie: 50, victoire: 125, seuil: 4, duree: 60, rubis: 300, rubisVictoire: 700 };

// ⏱️ La partie a-t-elle duré assez pour compter ?
//
// À part de `xpDeLaPartie` exprès : l une répond « combien », l autre « est-ce
// que ça compte ». Les mélanger aurait donné une fonction qui rend 0 xp, et
// `crediterXpDeLaPartie` aurait quand même écrit « +1 partie » pour chacun —
// on aurait fermé le robinet de l xp en laissant gonfler le compteur de
// parties. Une partie trop courte ne laisse RIEN.
//
// ⚠️ `duree` est en SECONDES. Les sept modes la calculent déjà ainsi
// (`Math.floor((Date.now() - debut) / 1000)`), et Rush annonce la durée
// réglée de sa manche. Une valeur manquante vaut zéro, donc refuse : c est le
// bon côté pour se tromper — un chemin qui oublierait de la passer cesserait
// de payer, au lieu d ouvrir un robinet que personne ne verrait couler.
function partieAssezLongue(mode, duree) {
    if (SANS_LIMITES) return true;
    const b = XP_MODES[mode] || XP_DEFAUT;
    return (Number(duree) || 0) >= b.duree;
}

// ⏳ MISE AU POINT — LES DEUX PLANCHERS SONT LEVES HORS PRODUCTION : la duree
// minimale d une partie, et le nombre de joueurs qu exige le bonus de
// victoire. Sans ca, regler l ecran de gain demanderait une vraie partie a
// huit pendant une minute, a chaque essai — on ne met pas une animation au
// point a ce prix-la, et l on finirait par la regler « a peu pres ».
//
// ⚠️ C EST UN DEFAUT, ET PLUS UNE VARIABLE A POSER. Elle l a ete, et deux
// fois de suite le serveur de developpement a tourne sans elle : les parties
// d essai ne s ecrivaient nulle part, le profil restait a « 0 partie, 0
// victoire », et rien a l ecran ne disait pourquoi. Un interrupteur de mise
// au point qu on doit penser a allumer est un interrupteur qu on oublie. Il
// se lit donc a l envers, comme les bots de mise au point : ouvert en
// developpement, ferme en production, rien a poser.
//
// ⚠️ FERMEE EN PRODUCTION, et pas seulement deconseillee : laissee ouverte
// sur Heroku, elle paierait l xp PLEINE a toute partie de dix secondes, bonus
// de victoire en solo compris — exactement les six portes qu on a passe un
// chantier a fermer. `NODE_ENV` y vaut `production`, et c est deja lui qui
// ferme les bots : une seule chose a ne pas casser, pas deux.
//
// ⚠️ `XP_SANS_LIMITES=0` REMET LES PLANCHERS hors production. C est la seule
// facon d eprouver le bareme pour de vrai sur une machine de developpement,
// et `test:comptes` s en sert — il le pose LUI-MEME avant de charger ce
// fichier, parce qu un `const` lu au chargement ne se change plus apres.
//
// ⚠️ Elle est lue ICI, a la source, et non dans `crediterXpDeLaPartie` : les
// deux planchers vivent dans ce fichier, et un interrupteur pose plus haut en
// aurait laisse un des deux debout sans que rien ne le dise.
const SANS_LIMITES = process.env.NODE_ENV !== 'production'
    && process.env.XP_SANS_LIMITES !== '0';

// ⚔️ LES MODES QUI NE CREDITENT RIEN DU TOUT — ni xp, ni rubis, ni « +1
// partie », ni victoire. Decide par Adem le 6 decembre 2026 pour Clash.
//
// ⚠️ IL FALLAIT QUE CE SOIT EXPLICITE, ET PAS UNE LIGNE ABSENTE DE
// `XP_MODES`. Sans ligne, un mode tombe sur `XP_DEFAUT` et paie en silence —
// c est ecrit dans CLAUDE.md, et c est exactement le piege. Un ensemble
// nomme dit « on a decide que non », une absence ne dit rien.
//
// ⚠️ ET PAS NON PLUS UNE LIGNE A ZERO. `xpDeLaPartie` rendrait 0 xp, mais
// `crediterXpDeLaPartie` ecrirait quand meme le « +1 partie » : un profil
// dont le compteur de parties monte sans que l xp bouge n a aucune
// explication a l ecran. C est la meme leçon que le compteur « Victoires ».
//
// Pourquoi Clash : le mode n a pas de fin. On enchaine les duels jusqu a
// quitter, et « quitter » est precisement ce qui exclut du credit partout
// ailleurs. Plutot que d ouvrir une exception a « qui part ne touche rien »,
// le mode ne paie pas — c est un mode de RECORD, il vit sur la page
// classement. Son score y est ecrit normalement : ne rien crediter n est pas
// ne rien enregistrer.
const SANS_CREDIT = new Set([]);

// Pure : ni base, ni reseau, ni etat. C est la seule decision du bareme, donc
// c est celle que `npm run test:comptes` rejoue.
// ⚠️ Pure A INTERRUPTEUR ETEINT, ce qui est le cas de la suite : elle ne pose
// jamais `XP_SANS_LIMITES`. Le jour ou elle voudrait l eprouver, il faudra
// relancer le processus — un `const` lu au chargement ne se change pas.
// ⚡ LE RUSH SEUL PAIE 150 RUBIS ET NON 300 (Adem, 18 dec. 2026). Il se joue seul, une manche
// dure une minute : a 300 c etait le robinet de toute la boutique (~13 000 rubis l heure).
// ⚠️ « Seul » = un seul HUMAIN distinct, le compte que `crediterXpDeLaPartie` passe deja.
// L XP n est pas touchee.
const RUBIS_RUSH_SOLO = 150;
function rubisDeBase(mode, b, joueurs) {
    return mode === 'rush' && joueurs <= 1 ? Math.min(b.rubis, RUBIS_RUSH_SOLO) : b.rubis;
}
function xpDeLaPartie(mode, { gagnant = false, joueurs = 0 } = {}) {
    const b = XP_MODES[mode] || XP_DEFAUT;
    const victoire = !!gagnant && (SANS_LIMITES || joueurs >= b.seuil);
    return {
        xp: b.partie + (victoire ? b.victoire : 0),
        // 💎 La monnaie suit EXACTEMENT les memes regles : meme seuil de
        // joueurs, meme duree minimale, meme bonus qui s AJOUTE. Un joueur ne
        // doit jamais avoir a retenir deux jeux de conditions.
        rubis: rubisDeBase(mode, b, joueurs) + (victoire ? b.rubisVictoire : 0),
        // ⚠️ Le compteur « Victoires » du profil suit LE BONUS, pas le
        // classement : une victoire a deux ne rapporte rien, donc elle ne
        // s affiche pas non plus. Les deux ensemble disent la meme chose ;
        // les separer donnerait un profil a « 30 victoires » dont l xp
        // n aurait jamais bouge, et rien a l ecran pour l expliquer.
        victoire,
    };
}

// ════════════════════════════════════════════════════════════════
// 💰 Crediter la fin d une partie
// ════════════════════════════════════════════════════════════════
// `lignes` : [{ id, xp, victoire }] — un par joueur INSCRIT de la partie.
// Rend les profils a jour, pour que le serveur les renvoie a chacun.
//
// ⚠️ ON LIT PUIS ON ECRIT, en deux requetes, et pas une fonction SQL
// `xp = xp + n`. Le pas atomique serait plus juste, mais il demanderait une
// migration de plus — donc une etape de deploiement de plus, donc une
// occasion de plus de l oublier en production, ou l echec serait SILENCIEUX.
// La course qu on s autorise, c est qu un meme joueur termine DEUX parties
// dans la meme fraction de seconde : il faut etre dans deux salons a la fois
// et qu ils se terminent ensemble. Le prix, alors, est un credit perdu.
//
// ⚠️ Et une seule requete pour toute la table, jamais une par joueur : un
// Classique a quinze inscrits ferait trente allers-retours a la fin de chaque
// partie, sur la boucle que TOUS les salons partagent.
async function crediter(lignes) {
    if (!ACTIF || !tableComptesOk || !Array.isArray(lignes) || !lignes.length) return null;
    const ids = lignes.map((l) => l.id).filter(Boolean);
    if (!ids.length) return null;

    try {
        // ⚠️ `rubis` passe par le MEME repli que `titre` : la colonne est
        // arrivee apres, la nommer quand elle manque ferait echouer la
        // lecture entiere, donc plus d xp credite du tout.
        const avecRubis = colonnesPanneauOk !== false;
        let { data: avant, error: eLecture } = await supabase
            .from('comptes')
            .select('id, pseudo, xp, parties, victoires' + (avecRubis ? ', rubis' : ''))
            .in('id', ids);
        if (colonnesManquantes(eLecture)) {
            ({ data: avant, error: eLecture } = await supabase
                .from('comptes').select('id, pseudo, xp, parties, victoires').in('id', ids));
        }
        if (eLecture) {
            if (eLecture.code === '42P01') tableComptesOk = false;
            return null;
        }

        const parId = new Map((avant || []).map((r) => [r.id, r]));
        // ⚠️ On ne credite QUE des lignes qui existent deja. Un upsert sur un
        // identifiant inconnu creerait un compte fantome, sans pseudo ni
        // avatar, a partir d un `playerId` qu on n a pas verifie ici.
        const aEcrire = lignes
            .filter((l) => parId.has(l.id))
            .map((l) => {
                const r = parId.get(l.id);
                const ligne = {
                    id: l.id,
                    xp: (r.xp || 0) + (l.xp || 0),
                    parties: (r.parties || 0) + 1,
                    victoires: (r.victoires || 0) + (l.victoire ? 1 : 0),
                };
                // 💎 La monnaie, seulement si la colonne existe : sans ce
                // test, l upsert la nommerait et echouerait en entier — on
                // perdrait l xp AUSSI, pour une colonne accessoire.
                if (colonnesPanneauOk !== false) ligne.rubis = (r.rubis || 0) + (l.rubis || 0);
                // 🏷️ Le pseudo du compte ne bouge pas ici : changer le sien envoie
                // desormais son jeton (`setPseudo`). Celui du salon ne sert que
                // d amorce a un compte qui n en aurait aucun.
                //
                // ⚠️⚠️ LA COLONNE EST DANS TOUTES LES LIGNES, OU DANS AUCUNE.
                // Elle n y figurait que si le pseudo avait change — et
                // l upsert est GROUPE : supabase-js prend l union des clefs
                // et remplit les absentes avec NULL (`defaultToNull`, vrai
                // par defaut). Un seul joueur qui changeait de pseudo
                // EFFACAIT celui de tous les autres inscrits de la partie.
                // Trois comptes se sont retrouves sans nom au classement
                // (6 dec. 2026). On renvoie donc l actuel quand rien ne
                // change : meme requete, aucun cout de plus.
                ligne.pseudo = r.pseudo || l.pseudo || null;
                return ligne;
            });
        if (!aEcrire.length) return null;

        // ⚠️ `avatar` est ABSENT de TOUTES les lignes, donc l upsert n y
        // touche pas : Postgres ne met a jour que les colonnes citees. Mais
        // une colonne citee par UNE ligne l est pour toutes — voir `pseudo`
        // plus haut : chaque clef doit etre presente partout, ou nulle part.
        let { data, error } = await supabase
            .from('comptes').upsert(aEcrire, { onConflict: 'id' })
            .select(champsProfil());
        if (colonnesManquantes(error)) {
            ({ data, error } = await supabase
                .from('comptes').upsert(aEcrire, { onConflict: 'id' })
                .select(CHAMPS_BASE));
        }
        if (error) throw error;
        return data || null;
    } catch (e) {
        return null;
    }
}

// ════════════════════════════════════════════════════════════════
// 🛠️ LE PANNEAU — lire et corriger les comptes
// ════════════════════════════════════════════════════════════════
// ⚠️ TOUT CE QUI SUIT EST RESERVE A /admin, derriere `PANEL_ADMIN_CODE`, et
// les deux gestes destructeurs exigent EN PLUS `QUESTION_DELETE_CODE`. Rien
// ici ne doit etre appele depuis une route ouverte : ce sont les seules
// fonctions du fichier qui ECRIVENT sur un compte sans que le joueur ait fait
// quoi que ce soit.
//
// ⚠️ Et elles passent par `supabase` (service_role), donc RLS ne s applique
// pas. C est voulu et c est le seul moyen de lire la table entiere — la
// politique de `comptes` ne laisse voir a chacun que SA ligne.

// ⚠️ Pas de pagination : `toutesLesLignes` existe pour les tables qui
// grossissent (la banque a franchi les mille), mais un millier de COMPTES
// serait une tres bonne nouvelle qu on verrait venir de loin. Le plafond est
// pose a 1000 pour que la limite soit explicite plutot que silencieuse.
async function listerComptes() {
    if (!ACTIF || !tableComptesOk) return null;
    const lire = (champs) => supabase.from('comptes')
        .select(champs + ', cree_le, vu_le')
        .order('vu_le', { ascending: false })
        .limit(1000);

    let { data, error } = await lire(champsProfil());
    // ⚠️ Le panneau marche SANS les deux colonnes, en lecture seule sur ces
    // deux champs : mieux vaut une liste sans titres qu un onglet en erreur.
    if (colonnesManquantes(error)) ({ data, error } = await lire(CHAMPS_BASE));
    if (error) {
        if (error.code === '42P01') tableComptesOk = false;
        return null;
    }

    // 🔗 LE FOURNISSEUR — Discord, Google… Il n est PAS dans `comptes`, et on
    // n y ajoute pas de colonne pour lui : il vit deja dans `auth.users`, et
    // l y recopier ferait deux verites a tenir d accord le jour ou quelqu un
    // relie une seconde identite a son compte.
    //
    // ⚠️ `listUsers` PAGINE — 50 par page par defaut, en silence. Demander la
    // premiere page et s arreter marcherait tant qu il y a peu de monde, puis
    // les inscrits les plus anciens perdraient leur icone sans que rien ne le
    // signale. C est la meme maladie que le plafond des mille lignes de
    // PostgREST, et elle se repare de la meme facon : on tourne.
    const fournisseurs = new Map();
    try {
        for (let page = 1; page <= 40; page++) {
            const { data: u, error: eU } = await supabase.auth.admin.listUsers({ page, perPage: 200 });
            const lot = (u && u.users) || [];
            if (eU || !lot.length) break;
            for (const x of lot) {
                fournisseurs.set(x.id, (x.app_metadata && x.app_metadata.provider) || null);
            }
            if (lot.length < 200) break;
        }
    } catch (e) {
        // Pas de fournisseur affiche, et c est tout : l onglet doit s ouvrir.
    }

    return (data || []).map((c) => Object.assign({}, c, { fournisseur: fournisseurs.get(c.id) || null }));
}

// Le panneau doit pouvoir DIRE que le SQL manque, plutot que de laisser
// cliquer sur un bouton qui echouera.
function colonnesPanneauPretes() { return colonnesPanneauOk !== false; }

// ════════════════════════════════════════════════════════════════
// 📜 L HISTORIQUE DES QUESTIONS, LIE AU COMPTE
// ════════════════════════════════════════════════════════════════
// Colonne `questions_vues` (docs/questions-vues.sql). Jusqu ici « ne pas
// retomber sur la meme question » ne valait que pour la SESSION : la liste
// vivait dans la memoire du salon et repartait de zero au salon suivant.
//
// ⚠️ DEUX APPELS PAR PARTIE, pas un par question. On lit au demarrage, on
// reecrit a la fin. Ecrire a chaque tirage ferait une ecriture toutes les
// dix secondes pendant toute la partie, pour une information dont personne
// n a besoin avant la partie suivante.
//
// ⚠️ Et le defaut est TOUJOURS une liste vide, jamais `null` : l appelant
// la passe directement a `getRandomQuestions`, qui la mute en place.
let colonneVuesOk = null;   // null = pas encore testee, false = absente

function vuesAbsente(error) {
    // Deux codes, comme ailleurs : PostgreSQL dit `42703`, PostgREST `PGRST204`
    // quand la colonne manque dans son cache de schema.
    if (!error) return false;
    const manquante = error.code === '42703' || error.code === 'PGRST204'
        || /questions_vues/.test(error.message || '');
    if (manquante && colonneVuesOk !== false) {
        colonneVuesOk = false;
        console.error('🚨 Colonne « questions_vues » absente — passe docs/questions-vues.sql.');
        console.error('   Le jeu tourne, mais l historique des questions reste celui de la session.');
    }
    return manquante;
}

async function lireQuestionsVues(idCompte) {
    if (!ACTIF || !tableComptesOk || colonneVuesOk === false || !idCompte) return [];
    try {
        const { data, error } = await supabase
            .from('comptes').select('questions_vues').eq('id', idCompte).maybeSingle();
        if (error) { vuesAbsente(error); return []; }
        colonneVuesOk = true;
        return Array.isArray(data && data.questions_vues) ? data.questions_vues : [];
    } catch (e) { return []; }
}

// ⚠️ ON ECRIT LA LISTE ENTIERE, on n ajoute pas. C est voulu : le tirage
// PURGE cette liste quand une difficulte est epuisee (`dbs.js`), et un
// ajout incrementiel aurait remis aussitot ce qu il venait de retirer. La
// liste du salon est la verite a la fin de la partie.
async function enregistrerQuestionsVues(idCompte, ids) {
    if (!ACTIF || !tableComptesOk || colonneVuesOk === false || !idCompte) return false;
    if (!Array.isArray(ids)) return false;
    // Des nombres, uniques, et pas plus que la banque ne peut en contenir.
    const propres = [...new Set(ids.map(Number).filter((n) => Number.isFinite(n)))];
    try {
        const { error } = await supabase
            .from('comptes').update({ questions_vues: propres }).eq('id', idCompte);
        if (error) { vuesAbsente(error); return false; }
        colonneVuesOk = true;
        return true;
    } catch (e) { return false; }
}

// Un compte, par son identifiant. Sert aux routes qui doivent LIRE avant
// d ecrire — donner un titre demande de savoir ce qu il possede deja.
async function lireCompte(id) {
    if (!ACTIF || !tableComptesOk || !id) return null;
    let { data, error } = await supabase.from('comptes')
        .select(champsProfil()).eq('id', id).maybeSingle();
    if (colonnesManquantes(error)) {
        ({ data, error } = await supabase.from('comptes')
            .select(CHAMPS_BASE).eq('id', id).maybeSingle());
    }
    if (error) return null;
    return data || null;
}

// Pose, change ou efface un champ d un compte. `valeurs` ne contient que ce
// qu on touche — un champ absent n est pas ecrase.
async function majCompte(id, valeurs) {
    if (!ACTIF || !tableComptesOk || !id) return null;
    const ecrire = (champs) => supabase.from('comptes')
        .update(valeurs).eq('id', id)
        .select(champs + ', cree_le, vu_le').single();

    let { data, error } = await ecrire(champsProfil());
    // ⚠️ Le MEME repli que partout ailleurs, et il manquait ici : sans lui,
    // remettre les compteurs a zero echouait sur une base ou le SQL n avait
    // pas ete passe — l ECRITURE etait pourtant parfaitement valide, c est le
    // `select` de retour qui nommait deux colonnes absentes. Mesure : la
    // route rendait « Écriture impossible » alors qu elle n avait rien ecrit
    // de fautif.
    if (colonnesManquantes(error)) ({ data, error } = await ecrire(CHAMPS_BASE));
    if (error) return null;
    return data;
}

// ════════════════════════════════════════════════════════════════
// 💎 L ACHAT D UN TITRE — débiter et donner, sans jamais faire l un des deux
// ════════════════════════════════════════════════════════════════
//
// ⚠️ POURQUOI CE N EST PAS UN `majCompte` DE PLUS. Un achat lit un solde,
// décide, puis écrit un solde calculé à partir de ce qu il a lu. Entre les
// deux, une SECONDE requête du même joueur peut passer :
//
//     requête A : lit 10 000 · veut « Empereur » (25 000) → refus
//     requête A : lit 60 000 · veut « Empereur » (25 000) → écrit 35 000
//     requête B : lit 60 000 · veut « divin »    (60 000) → écrit     0
//                 ... et le dernier `update` gagne : les deux titres sont
//                 acquis, un seul a été payé.
//
// Ce n est pas théorique : deux clics sur un bouton suffisent, et un joueur
// qui trouve la faille l exploite en boucle. La parade tient en une
// condition sur l `update` — « n écris QUE si le solde vaut encore ce que
// j ai lu ». Si la ligne a bougé entre-temps, zéro ligne ne correspond,
// l écriture ne se fait pas, et l appelant recommence.
//
// ⚠️ ET C EST POUR CA QUE LA FONCTION VIT ICI et pas dans server.js : c est
// le seul fichier qui touche la base, et une écriture conditionnelle ne
// s exprime pas avec `majCompte`, qui écrit toujours.
//
// Rend un objet qui DIT POURQUOI quand ça ne passe pas : la route a besoin
// de distinguer « pas assez de rubis » (que le joueur peut corriger) de
// « quelqu un a écrit avant moi » (qu il suffit de réessayer).
async function acheterTitre(id, titre) {
    if (!ACTIF || !tableComptesOk || !id) return { ok: false, raison: 'eteint' };
    if (!titre || titre.prix === null || titre.source !== 'boutique') {
        return { ok: false, raison: 'pas_en_vente' };
    }

    const actuel = await lireCompte(id);
    if (!actuel) return { ok: false, raison: 'introuvable' };
    // ⚠️ Colonnes absentes (SQL pas passé) : `rubis` et `titres` manquent du
    // repli `CHAMPS_BASE`. Vendre dans ce cas écrirait dans le vide.
    if (!('rubis' in actuel) || !('titres' in actuel)) return { ok: false, raison: 'colonnes_absentes' };

    // ⚠️ `titres` peut arriver `null` d une ligne créée avant la colonne :
    // un `.includes` dessus lèverait.
    const possedes = Array.isArray(actuel.titres) ? actuel.titres : [];
    if (possedes.includes(titre.id)) return { ok: false, raison: 'deja_possede' };

    const solde = actuel.rubis || 0;
    if (solde < titre.prix) return { ok: false, raison: 'trop_cher', solde, prix: titre.prix };

    // ── L écriture conditionnelle ────────────────────────────────
    // `.eq('rubis', solde)` est toute la sécurité : la ligne ne correspond
    // plus si un autre achat — ou la fin d une partie qui crédite — est
    // passé depuis la lecture.
    const valeurs = { rubis: solde - titre.prix, titres: [...possedes, titre.id] };
    const ecrire = (champs) => supabase.from('comptes')
        .update(valeurs).eq('id', id).eq('rubis', solde)
        .select(champs + ', cree_le, vu_le').maybeSingle();

    let { data, error } = await ecrire(champsProfil());
    if (colonnesManquantes(error)) ({ data, error } = await ecrire(CHAMPS_BASE));
    if (error) return { ok: false, raison: 'ecriture', message: error.message };
    // ⚠️ `maybeSingle` et pas `single` : zéro ligne est le cas NORMAL de la
    // collision, pas une erreur. `single` aurait levé là où il faut
    // simplement dire au joueur de réessayer.
    if (!data) return { ok: false, raison: 'collision' };

    return { ok: true, compte: data, depense: titre.prix };
}

// ════════════════════════════════════════════════════════════════
// 🎨 LES COSMETIQUES — cadres, fonds, bombes, bateaux (docs/cosmetiques.sql)
// ════════════════════════════════════════════════════════════════
//
// ⚠️ UNE COLONNE A PART (`comptes.cosmetiques`, jsonb), lue par une requete A
// PART. Elle n entre pas dans `CHAMPS_PLUS` : arrivee apres les autres, son
// absence ferait tomber TOUTE lecture de profil sur `CHAMPS_BASE` — plus de
// rubis, plus de titres — pour un cadre d avatar. Ici, elle manque, et seuls
// les cosmetiques s eteignent.
const COS = require('./src/script/cosmetiques.js');
let colonneCosmetiquesOk = null;
function cosmetiquesAbsente(error) {
    if (!error || error.code !== '42703') return false;
    if (colonneCosmetiquesOk !== false) {
        colonneCosmetiquesOk = false;
        console.error('🚨 Colonne « cosmetiques » absente de « comptes » — passe docs/cosmetiques.sql.');
        console.error('   La boutique vend encore les titres ; cadres, fonds, bombes et bateaux sont eteints.');
    }
    return true;
}

// Rend `{ rubis, brut, cos }` — `brut` est la valeur telle qu en base, qui sert
// de condition a l ecriture ; `cos` sa forme normalisee.
async function lireCosmetiques(id) {
    if (!ACTIF || !tableComptesOk || !id || colonneCosmetiquesOk === false) return null;
    const { data, error } = await supabase.from('comptes')
        .select('rubis, cosmetiques').eq('id', id).maybeSingle();
    if (cosmetiquesAbsente(error) || error || !data) return null;
    colonneCosmetiquesOk = true;
    return { rubis: data.rubis || 0, brut: data.cosmetiques, cos: COS.normaliserCosmetiques(data.cosmetiques) };
}

// Plusieurs comptes d un coup (l arrivee dans un salon). `Map id → equipe`.
async function equipementsDe(ids) {
    const res = new Map();
    if (!ACTIF || !tableComptesOk || colonneCosmetiquesOk === false || !ids || !ids.length) return res;
    const { data, error } = await supabase.from('comptes').select('id, cosmetiques').in('id', ids.slice(0, 200));
    if (cosmetiquesAbsente(error) || error || !data) return res;
    for (const l of data) res.set(l.id, COS.normaliserCosmetiques(l.cosmetiques).equipe);
    return res;
}

// L achat : MEME garde que `acheterTitre` — l ecriture n a lieu que si le
// solde vaut encore ce qu on a lu. Deux clics, deux achats, un seul paiement :
// c est exactement ce que la condition empeche.
async function acheterObjet(id, rayon, idObjet) {
    if (!ACTIF || !tableComptesOk || !id) return { ok: false, raison: 'eteint' };
    const o = COS.objetCosmetique(rayon, idObjet);
    if (!o || o.gratuit || !o.prix) return { ok: false, raison: 'pas_en_vente' };
    const lu = await lireCosmetiques(id);
    if (!lu) return { ok: false, raison: colonneCosmetiquesOk === false ? 'colonnes_absentes' : 'introuvable' };
    if (lu.cos.possede[rayon].includes(idObjet)) return { ok: false, raison: 'deja_possede' };
    if (lu.rubis < o.prix) return { ok: false, raison: 'trop_cher', solde: lu.rubis, prix: o.prix };

    const cos = { possede: { ...lu.cos.possede, [rayon]: [...lu.cos.possede[rayon], idObjet] }, equipe: lu.cos.equipe };
    // ⚠️ Un achat N EQUIPE PLUS (Adem, 18 dec. 2026) : on s equipe soi-meme, depuis la boutique ou les preferences.
    const { data, error } = await supabase.from('comptes')
        .update({ rubis: lu.rubis - o.prix, cosmetiques: cos })
        .eq('id', id).eq('rubis', lu.rubis)
        .select('rubis, cosmetiques').maybeSingle();
    if (error) return { ok: false, raison: 'ecriture', message: error.message };
    if (!data) return { ok: false, raison: 'collision' };
    return { ok: true, rubis: data.rubis, cos: COS.normaliserCosmetiques(data.cosmetiques), depense: o.prix };
}

// ════════════════════════════════════════════════════════════════
// 🧾 LE JOURNAL DES ACHATS (docs/achats.sql, 17 déc. 2026)
// ════════════════════════════════════════════════════════════════
// Une ligne par achat REUSSI, pour l onglet « Achats » du panneau.
// ⚠️ Il n entre JAMAIS dans le chemin de l achat : il s ecrit APRES, et son
// echec ne fait rien echouer — le joueur a paye, il a son objet. Table absente
// (SQL pas passe) : on le retient et on se tait.
// ⚠️ Les achats d avant le journal n y sont pas : le panneau les reconstitue
// depuis ce que chaque compte POSSEDE (`inventaires`), sans date.
// ⚠️ « Absente » n est retenu qu UNE MINUTE : la table se cree pendant que le serveur
// tourne (docs/achats.sql), et un refus retenu pour toujours exigeait un redemarrage.
let tableAchatsOk = null, achatsAbsenteA = 0;
const achatsAbsente = () => tableAchatsOk === false && Date.now() - achatsAbsenteA < 60000;
async function noterAchat(idCompte, rayon, idObjet, prix) {
    if (!ACTIF || achatsAbsente() || !idCompte) return;
    try {
        const { data: c } = await supabase.from('comptes').select('pseudo').eq('id', idCompte).maybeSingle();
        const { error } = await supabase.from('achats').insert({
            compte_id: idCompte, pseudo: (c && c.pseudo) || null, rayon, objet: idObjet, prix: prix || 0,
        });
        if (error) {
            if (error.code === '42P01' || /achats/.test(error.message || '')) {
                tableAchatsOk = false; achatsAbsenteA = Date.now();
                console.error('🚨 Table « achats » absente — passe docs/achats.sql pour journaliser les achats.');
            } else console.error('Journal des achats :', error.message);
        } else tableAchatsOk = true;
    } catch (e) { /* le journal ne casse jamais un achat */ }
}
// « Tout rendre » efface aussi les lignes du journal de ce compte (18 dec. 2026) : rembourse,
// l achat n a plus lieu d etre dans l onglet Achats du panneau. Son echec ne fait rien echouer.
async function effacerAchats(idCompte) {
    if (!ACTIF || achatsAbsente() || !idCompte) return;
    try {
        const { error } = await supabase.from('achats').delete().eq('compte_id', idCompte);
        if (error) console.error('Journal des achats (effacement) :', error.message);
    } catch (e) { /* idem noterAchat */ }
}
// Le journal, du plus recent au plus ancien. `null` si la table manque.
async function listerAchats(max = 1000) {
    if (!ACTIF || achatsAbsente()) return null;
    const { data, error } = await supabase.from('achats')
        .select('id, compte_id, pseudo, rayon, objet, prix, cree_le')
        .order('cree_le', { ascending: false }).limit(Math.min(1000, max));
    if (error) { if (error.code === '42P01') { tableAchatsOk = false; achatsAbsenteA = Date.now(); } return null; }
    tableAchatsOk = true;
    return data || [];
}
// 🖼️ LE FOND CHOISI (docs/fonds-choisis.sql) — pour le panneau seulement : le jeu lit
// toujours celui du navigateur. ⚠️ Deux colonnes et pas une case de `cosmetiques` : celle-ci
// se relit puis se reecrit en entier, et un achat tombe entre les deux serait perdu.
const FONDS_NOTES = new Map();   // `id:appareil` → deja en base
let fondsAbsentsA = 0;           // colonnes absentes : retenu une minute
async function noterFond(id, appareil, fond) {
    const colonne = { pc: 'fond_pc', mob: 'fond_mob' }[appareil];
    if (!ACTIF || !tableComptesOk || !id || !colonne) return false;
    if (fond !== 'auto') {
        const o = COS.objetCosmetique('fonds', fond);
        if (!o || !!o.mobile !== (appareil === 'mob')) return false;
    }
    const clef = id + ':' + appareil;
    if (FONDS_NOTES.get(clef) === fond || Date.now() - fondsAbsentsA < 60000) return false;
    const { error } = await supabase.from('comptes').update({ [colonne]: fond }).eq('id', id);
    if (error) {
        fondsAbsentsA = Date.now();
        console.error('🚨 Fond choisi non enregistré :', error.message, '(docs/fonds-choisis.sql passé ?)');
        return false;
    }
    if (FONDS_NOTES.size > 5000) FONDS_NOTES.clear();
    FONDS_NOTES.set(clef, fond);
    return true;
}
// `Map id → { pc, mob }`, ou null si les colonnes n existent pas.
async function fondsChoisis() {
    if (!ACTIF || !tableComptesOk) return null;
    const { data, error } = await supabase.from('comptes').select('id, fond_pc, fond_mob')
        .order('vu_le', { ascending: false }).limit(1000);
    if (error || !data) return null;
    return new Map(data.map((l) => [l.id, { pc: l.fond_pc, mob: l.fond_mob }]));
}

// Ce que chaque compte possede : titres de la boutique et cosmetiques payants.
// ⚠️ Pagine (plafond de mille lignes de PostgREST) ; et si la colonne
// `cosmetiques` manque, on retombe sur les seuls titres.
async function inventaires() {
    if (!ACTIF || !tableComptesOk) return [];
    const res = [];
    for (let de = 0; de < 20000; de += 1000) {
        let { data, error } = await supabase.from('comptes').select('id, pseudo, avatar, rubis, titres, cosmetiques').range(de, de + 999);
        if (error && error.code === '42703') ({ data, error } = await supabase.from('comptes').select('id, pseudo, avatar, rubis, titres').range(de, de + 999));
        if (error || !data) break;
        res.push(...data);
        if (data.length < 1000) break;
    }
    return res;
}

// 🧪 RENDRE TOUS SES ACHATS (mise au point, 17 déc. 2026) — retire de la
// collection tout ce qui s ACHETE (titres de la boutique, cosmetiques payants),
// rembourse leur prix au catalogue d aujourd hui et remet les emplacements
// sur leur defaut. Les titres gagnes ou de depart restent. ⚠️ La route qui
// l appelle est fermee en production.
async function rendreAchats(id) {
    if (!ACTIF || !tableComptesOk || !id) return { ok: false, raison: 'eteint' };
    const { TITRES_PAR_ID } = require('./src/script/titres');
    let { data: c, error } = await supabase.from('comptes').select('rubis, titres, titre_prefixe, titre_suffixe, cosmetiques').eq('id', id).maybeSingle();
    if (error || !c) return { ok: false, raison: 'introuvable' };
    let rembourse = 0, n = 0;
    const titres = (Array.isArray(c.titres) ? c.titres : []).filter((t) => {
        const x = TITRES_PAR_ID[t];
        if (x && x.source === 'boutique') { rembourse += x.prix || 0; n++; return false; }
        return true;
    });
    const cos = COS.normaliserCosmetiques(c.cosmetiques);
    for (const r of Object.keys(cos.possede)) {
        // Un `exclusif` (cadeau) n a pas ete achete : il reste.
        const garde = cos.possede[r].filter((oid) => COS.objetCosmetique(r, oid).exclusif);
        for (const oid of cos.possede[r]) { const o = COS.objetCosmetique(r, oid); if (o && !o.gratuit && !o.exclusif) { rembourse += o.prix || 0; n++; } }
        cos.possede[r] = garde;
    }
    const neuf = COS.normaliserCosmetiques({ possede: cos.possede, equipe: {} });
    const valeurs = {
        rubis: (c.rubis || 0) + rembourse, titres, cosmetiques: neuf,
        titre_prefixe: c.titre_prefixe && titres.includes(c.titre_prefixe) ? c.titre_prefixe : TITRE_DEPART.prefixe,
        titre_suffixe: c.titre_suffixe && titres.includes(c.titre_suffixe) ? c.titre_suffixe : TITRE_DEPART.suffixe,
    };
    const maj = await supabase.from('comptes').update(valeurs).eq('id', id).eq('rubis', c.rubis || 0).select('rubis').maybeSingle();
    if (maj.error) return { ok: false, raison: 'ecriture' };
    if (!maj.data) return { ok: false, raison: 'collision' };
    return { ok: true, rendus: n, rembourse, rubis: maj.data.rubis, titres, prefixe: valeurs.titre_prefixe, suffixe: valeurs.titre_suffixe, cos: neuf };
}

// Equiper (ou retirer, `idObjet` null — seulement cadre et fond).
async function equiperObjet(id, rayon, idObjet) {
    if (!ACTIF || !tableComptesOk || !id) return { ok: false, raison: 'eteint' };
    const slot = COS.EMPLACEMENT[rayon];
    if (!slot) return { ok: false, raison: 'rayon' };
    const lu = await lireCosmetiques(id);
    if (!lu) return { ok: false, raison: colonneCosmetiquesOk === false ? 'colonnes_absentes' : 'introuvable' };
    if (idObjet === null) {
        if (slot === 'bombe' || slot === 'bateau') return { ok: false, raison: 'obligatoire' };
    } else if (!COS.possedeCosmetique(lu.cos, rayon, idObjet)) return { ok: false, raison: 'pas_possede' };
    const cos = { possede: lu.cos.possede, equipe: { ...lu.cos.equipe, [slot]: idObjet } };
    const { data, error } = await supabase.from('comptes')
        .update({ cosmetiques: cos }).eq('id', id).select('rubis, cosmetiques').maybeSingle();
    if (error || !data) return { ok: false, raison: 'ecriture' };
    return { ok: true, rubis: data.rubis, cos: COS.normaliserCosmetiques(data.cosmetiques) };
}

// ⚠️ SUPPRIMER POUR DE BON : on efface le COMPTE SUPABASE, pas seulement sa
// ligne de profil. Effacer la seule ligne de `comptes` ne supprimerait rien —
// l identite Supabase resterait, le joueur se reconnecterait et retrouverait
// une ligne neuve a zero. C est une remise a zero, pas une suppression, et
// confondre les deux dans un bouton nomme « Supprimer » serait un mensonge.
//
// Le `on delete cascade` de `comptes.id` fait partir le profil tout seul.
//
// ℹ️ Et ce n est PAS un bannissement : la personne peut se reconnecter avec
// le meme Discord et repartir d un compte neuf. Il n existe aucune liste
// noire sur ce projet, et ce bouton n en fabrique pas une.
async function supprimerCompte(id) {
    if (!ACTIF || !id) return { ok: false, erreur: 'Connexion aux comptes éteinte.' };
    try {
        const { error } = await supabase.auth.admin.deleteUser(id);
        if (error) return { ok: false, erreur: error.message };
        return { ok: true };
    } catch (e) {
        return { ok: false, erreur: e.message };
    }
}

// ════════════════════════════════════════════════════════════════
// 🏆 UNE LIGNE PAR JOUEUR ET PAR PARTIE (docs/classement.sql)
// ════════════════════════════════════════════════════════════════
// Les colonnes cumulees de `comptes` — xp, parties, victoires — ne savent ni
// QUAND ni A QUEL MODE. Le classement par mode, les saisons, les series de
// victoires et les records ne s en deduisent pas : chaque partie jouee sans
// cette table leur est perdue pour toujours. D ou son existence AVANT la
// page qui la lira. La conception est dans docs/classement.md.
//
// ⚠️ ECRITE SANS QUE PERSONNE N ATTENDE, et son echec ne doit rien casser :
// un classement est un agrement, le credit d xp est le jeu. L appelant ne
// met donc pas d `await` dessus.
let tablePartiesOk = null;   // null = pas encore testee, false = absente

function partiesAbsente(error) {
    // Deux codes pour la meme chose, comme ailleurs : PostgreSQL dit `42P01`,
    // PostgREST `PGRST205` quand la table manque dans son cache de schema.
    if (!error) return false;
    const manquante = error.code === '42P01' || error.code === 'PGRST205';
    if (manquante && tablePartiesOk !== false) {
        tablePartiesOk = false;
        console.error('🚨 Table « parties_jouees » absente — passe docs/classement.sql.');
        console.error('   Le jeu tourne, mais le classement ne se construit pas : ces parties sont perdues pour lui.');
    }
    return manquante;
}

// 🧱 LES COLONNES AJOUTEES APRES COUP.
//
// ⚠️ UNE COLONNE ABSENTE NE DOIT PAS FAIRE PERDRE LA PARTIE. `reglages`,
// puis `place`, ont ete ajoutees a la table bien apres sa creation. Tant que
// le SQL n est pas passe sur une base, PostgREST refuse TOUTE l insertion
// avec `PGRST204` — ce ne sont donc pas les colonnes qui manquent, ce sont
// les huit lignes de la manche qui disparaissent, en silence, pendant que le
// jeu continue de tourner normalement.
//
// ⚠️ ET C EST UNE BASE DE PRODUCTION. Le deploiement du code et le passage
// du SQL ne sont pas simultanes : entre les deux, il y a toujours une
// fenetre ou le serveur ecrit une colonne que la base ne connait pas encore.
// Ce repli est ce qui fait tenir cette fenetre.
//
// ⚠️ Il n essaie PAS de deviner : il lit le nom de la colonne dans le message
// de PostgREST, la retire, et recommence une fois. Une liste ecrite a la main
// aurait vieilli a la colonne suivante.
const colonnesAbsentes = new Set();

function colonneAbsente(error) {
    if (!error || error.code !== 'PGRST204') return false;
    const m = /'([^']+)' column/.exec(error.message || '');
    if (!m) return false;
    if (!colonnesAbsentes.has(m[1])) {
        colonnesAbsentes.add(m[1]);
        console.error(`🚨 Colonne « ${m[1]} » absente de « parties_jouees » — passe docs/classement.sql.`);
        console.error('   Les parties continuent de s enregistrer SANS elle : rien n est perdu que cette colonne.');
    }
    return true;
}

function sansColonnesAbsentes(lignes) {
    if (!colonnesAbsentes.size) return lignes;
    return lignes.map((l) => {
        const copie = { ...l };
        for (const k of colonnesAbsentes) delete copie[k];
        return copie;
    });
}

// ⚠️ UNE SEULE REQUETE POUR TOUTE LA TABLE. Une insertion par joueur, c est
// huit allers-retours a la fin de chaque manche, au moment precis ou le
// serveur diffuse le podium a tout le salon.
// ⚠️ UNE LIGNE D ABANDON SANS SA COLONNE EST PIRE QUE PAS DE LIGNE.
//
// Les lignes d abandon existent pour UNE chose : garder le record de celui
// qui a ete elimine puis a ferme son onglet. Elles ne doivent compter ni
// comme une partie, ni comme une defaite — c est `abandon` qui le dit, et
// les vues du classement les ecartent par cette colonne.
//
// Si la colonne manque, `sansColonnesAbsentes` la retire en silence et la
// ligne entre comme une partie ORDINAIRE : le joueur gagnerait une partie
// jouee qu il n a pas finie, son taux de victoire baisserait, et une defaite
// fantome casserait sa serie de victoires (v_series_global numerote toutes
// les lignes avant de filtrer sur `gagnant`). On prefere donc perdre le
// record que fausser trois classements : la ligne est ecartee tant que
// docs/classement.sql n est pas passe.
function sansAbandonsOrphelins(lignes) {
    if (!colonnesAbsentes.has('abandon')) return lignes;
    const gardees = lignes.filter((l) => !l.abandon);
    if (gardees.length !== lignes.length) {
        console.error('🚨 Colonne « abandon » absente : '
            + (lignes.length - gardees.length) + ' record(s) d elimine(s) non enregistre(s).');
    }
    return gardees;
}

async function enregistrerParties(lignes) {
    if (!ACTIF || tablePartiesOk === false) return false;
    if (!Array.isArray(lignes) || !lignes.length) return false;
    try {
        lignes = sansAbandonsOrphelins(lignes);
        if (!lignes.length) return false;
        let { error } = await supabase.from('parties_jouees').insert(sansColonnesAbsentes(lignes));
        // ⚠️ UN SEUL SECOND ESSAI, et pas une boucle : si deux colonnes
        // manquent, la premiere est apprise ici et la seconde a la manche
        // suivante. Boucler sur une erreur qu on ne maitrise pas, c est
        // rejouer l insertion indefiniment a la fin de chaque partie.
        if (colonneAbsente(error)) {
            // ⚠️ On refiltre : `colonneAbsente` vient peut-etre d apprendre
            // que c est « abandon » qui manque, et le second essai ne doit
            // surtout pas faire entrer ces lignes depouillees de leur marque.
            const restantes = sansAbandonsOrphelins(lignes);
            if (!restantes.length) return false;
            ({ error } = await supabase.from('parties_jouees').insert(sansColonnesAbsentes(restantes)));
        }
        if (error) { partiesAbsente(error); return false; }
        tablePartiesOk = true;
        return true;
    } catch (e) { return false; }
}

// 🎁 Le panneau donne ou reprend UN objet, exclusif ou non, sans toucher aux rubis. Repris alors
// qu il le portait, l emplacement retombe sur celui de depart.
async function donnerCosmetique(id, rayon, idObjet, oui) {
    const o = COS.objetCosmetique(rayon, idObjet), slot = COS.EMPLACEMENT[rayon];
    if (!o || o.gratuit) return null;
    const lu = await lireCosmetiques(id);
    if (!lu) return null;
    const reste = lu.cos.possede[rayon].filter((x) => x !== idObjet), equipe = { ...lu.cos.equipe };
    if (!oui && equipe[slot] === idObjet) equipe[slot] = COS.COSMETIQUES_DEFAUT[slot];
    const cos = { possede: { ...lu.cos.possede, [rayon]: oui ? [...reste, idObjet] : reste }, equipe };
    const { data, error } = await supabase.from('comptes').update({ cosmetiques: cos }).eq('id', id).select('cosmetiques').maybeSingle();
    return error || !data ? null : COS.normaliserCosmetiques(data.cosmetiques);
}

module.exports = {
    ACTIF, configPourNavigateur, verifierJeton, identifier,
    // 🏆 Le classement (docs/classement.sql).
    enregistrerParties,
    xpDeLaPartie, partieAssezLongue, crediter,
    listerComptes, lireCompte, majCompte, supprimerCompte, colonnesPanneauPretes,
    // 💎 La boutique.
    acheterTitre, lireCosmetiques, equipementsDe, acheterObjet, equiperObjet, donnerCosmetique,
    noterFond, fondsChoisis,
    noterAchat, effacerAchats, listerAchats, inventaires, rendreAchats,
    // 📜 L historique des questions, lie au compte (docs/questions-vues.sql).
    lireQuestionsVues, enregistrerQuestionsVues,
    // Exportes pour `npm run test:comptes` : ce sont les decisions qui se
    // rejouent sans base ni reseau, et celles qui coutent cher si elles
    // changent en silence.
    natureDeLaClef, pseudoAPoser, XP_MODES,
    // 🎖️ Exportee pour `npm run test:comptes-panneau`, qui eprouve le titre
    // de depart. C est le chemin d une PREMIERE connexion, et la suite n a
    // pas de jeton Supabase a presenter a `identifier` : elle appelle donc
    // l etage du dessous. Rien d autre ne doit s en servir — le jeu passe
    // toujours par `identifier`.
    toucherCompte,
    // ⏳ Pour que le demarrage l annonce : un interrupteur de mise au point
    // qu on ne voit pas est un interrupteur qu on oublie allume.
    SANS_LIMITES,
    // ⚔️ Lu par `crediterXpDeLaPartie`, et surtout par `test:comptes` : c est
    // lui qui exige que CHAQUE mode du jeu soit d un cote ou de l autre.
    SANS_CREDIT,
};
