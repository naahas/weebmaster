// ══════════════════════════════════════════════════════════════
// 🔒 Les images de jeu, servies sous un jeton
// ══════════════════════════════════════════════════════════════
//
// Le nom d'un fichier disait la réponse : « naruto.png » sous un portrait qu'on
// doit nommer, c'est la solution écrite dans le DOM. Les images des modes où
// l'image EST la question voyagent donc sous un jeton, que le serveur seul sait
// retourner en chemin.
//
// Le sel est tiré à chaque démarrage : un jeton relevé aujourd'hui ne vaudra
// plus rien demain. Le prix est un cache navigateur perdu à chaque redéploiement
// — le dyno se recycle de toute façon tous les jours.
//
// Les fichiers restent servis en statique sous leur vrai nom : pour en tirer
// quelque chose, il faudrait déjà connaître le nom, c'est-à-dire la réponse.

const crypto = require('crypto');
const fs = require('fs');
const path = require('path');

const SEL = crypto.randomBytes(16).toString('hex');
const RACINE = path.join(__dirname, 'src', 'img');

const parJeton = new Map();    // jeton → { famille, relatif }
const parChemin = new Map();   // 'famille/relatif' → jeton

const signalees = new Set();

// Recense un dossier d'images. À appeler une fois au chargement du module qui
// s'en sert : un fichier ajouté ensuite ne sera pas connu.
function recenser(famille) {
    const racine = path.join(RACINE, famille);

    (function parcourir(dossier, prefixe) {
        let entrees;
        try { entrees = fs.readdirSync(dossier, { withFileTypes: true }); }
        catch (e) { return; }
        for (const e of entrees) {
            const relatif = prefixe ? prefixe + '/' + e.name : e.name;
            if (e.isDirectory()) { parcourir(path.join(dossier, e.name), relatif); continue; }
            const jeton = crypto.createHash('sha256')
                .update(SEL + famille + '/' + relatif).digest('hex').slice(0, 20);
            parJeton.set(jeton, { famille, relatif });
            parChemin.set(famille + '/' + relatif, jeton);
        }
    })(racine, '');
}

function connait(famille, nom) {
    return parChemin.has(famille + '/' + nom);
}

// Un fichier ajouté après le démarrage n'est pas au recensement : il passe alors
// en clair plutôt que de laisser un cadre vide. Mieux vaut une fuite visible
// qu'une image manquante — et le journal le dit une fois.
function urlImage(famille, nom) {
    if (!nom) return nom;
    const jeton = parChemin.get(famille + '/' + nom);
    if (jeton) return '/pic/' + jeton;

    const cle = famille + '/' + nom;
    if (!signalees.has(cle)) {
        signalees.add(cle);
        console.warn('⚠️ Image hors recensement, servie en clair — ' + cle);
    }
    return '/' + cle;
}

// ══════════════════════════════════════════════════════════════
// 🎭 Un SECOND jeton pour le même fichier
// ══════════════════════════════════════════════════════════════
//
// `urlImage` est déterministe : le même fichier rend toujours la même adresse.
// C'est ce qu'on veut partout — sauf quand la MÊME image doit paraître deux
// fois sur un écran sans qu'on puisse rapprocher les deux.
//
// Le cas qui l'a fait naître : l'Œil d'Ascension montre six portraits
// retournés et demande « trouve Nagi ». Poser le portrait de Nagi sous la
// consigne avec son adresse habituelle, c'était écrire la réponse dans la
// page — il suffisait de comparer deux `src` pour savoir quelle carte
// cliquer. Avec un jeton masqué, les deux adresses ne se ressemblent plus.
//
// ⚠️ LE GRAIN EST LE SEL DU MASQUE, et il doit venir de l'appelant : c'est
// lui qui sait ce qui doit partager un masque et ce qui doit en changer. Un
// grain par étage, et le même portrait garde la même adresse masquée tant
// qu'on est dessus — un rechargement ne redemande donc pas l'image, et le
// registre ne gonfle pas d'une entrée par affichage.
//
// ⚠️ Le registre est BORNÉ et vidé par le plus ancien. Sans borne, un dyno
// qui tourne une journée accumulerait un masque par portrait montré. Cinq
// mille, c'est bien au-delà de ce qu'une partie consomme, et un masque n'a
// besoin de vivre que le temps du chargement de son image.
const MASQUES_MAX = 5000;
const masques = new Map();   // jeton → { famille, relatif }

function urlImageMasquee(famille, nom, grain) {
    if (!nom) return nom;
    const jeton = crypto.createHash('sha256')
        .update(SEL + ':masque:' + (grain || '') + ':' + famille + '/' + nom)
        .digest('hex').slice(0, 20);
    // Remettre la même clef la remonte en fin de file : un masque qu'on
    // réutilise ne doit pas se faire évincer avant un masque dormant.
    masques.delete(jeton);
    masques.set(jeton, { famille, relatif: nom });
    if (masques.size > MASQUES_MAX) masques.delete(masques.keys().next().value);
    return '/pic/' + jeton;
}

function cheminImage(jeton) {
    return parJeton.get(jeton) || masques.get(jeton) || null;
}

// Le chemin absolu à servir, ou null si le jeton ne dit rien
function fichierPourJeton(jeton) {
    const cible = parJeton.get(jeton) || masques.get(jeton);
    if (!cible) return null;
    return path.join(RACINE, cible.famille, cible.relatif);
}

module.exports = { recenser, connait, urlImage, urlImageMasquee, cheminImage, fichierPourJeton };
