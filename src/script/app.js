// ============================================
// WEEBMASTER - Frontend App (Vue 3) - FIXED
// ============================================

const { createApp } = Vue;

// ⏸️ La carte du joueur au survol d'un pseudo, suspendue le 7 déc. 2026.
// Voir `survolerCarte` : passer à `false` la rallume.
const CARTE_AU_SURVOL_SUSPENDUE = true;

// ════════════════════════════════════════════════════════════════
// 🎨 LE DÉCOR DE L'ACCUEIL
// ════════════════════════════════════════════════════════════════
// Une illustration pleine page, tirée au sort à chaque chargement, et deux
// choses qui l'accompagnent : une TEINTE et une MÉTÉO.
//
// ⚠️ LES TROIS VONT ENSEMBLE, ET C'EST POUR ÇA QU'ILS SONT DANS LA MÊME
// TABLE. Une image n'apporte pas qu'un décor : elle apporte une
// température (le rouge sombre de l'Akatsuki, le vert du Namek) et un
// temps qu'il fait (il pleut sur Itachi, des pétales tombent sur Usagi).
// Les séparer en trois listes garantirait qu'on en oublie une le jour où
// on ajoute la cinquième image.
//
// ⚠️ LA TEINTE NE TOUCHE PAS LE FOND, ELLE TOUCHE LES BOUTONS. Posée en
// lueur d'ambiance sur 1 200 px, même à basse opacité, elle vire au néon :
// on ne voit plus du noir teinté, on voit du rouge. Sur le bas du dégradé
// du pavé principal, elle occupe cent fois moins de surface et se lit
// comme un détail. Voir `--acc` dans home.css.
//
// ⚠️ TOUTES LES IMAGES ONT LEUR SUJET À GAUCHE. Ce n'est pas un hasard :
// le bloc de contenu est à droite, et une image dont le sujet y serait
// obligerait à basculer toute la mise en page. Le jour où une belle
// image « à l'envers » arrive, c'est elle qu'on recadre, pas la page.
//
// ⚠️ ET CE SONT DES WebP. Les sources en PNG pesaient 20 Mo à elles
// quatre ; en WebP de qualité 82 elles font 670 Ko au total, sans
// différence visible sur des aplats noirs et des aplats de couleur.
// Recette : ffmpeg -i x.png -c:v libwebp -quality 82 -compression_level 6
//                  -preset picture x.webp
// ⚠️ TROIS IMAGES, ET NON SIX. Piccolo, Usagi et Thorfinn sont mis de
// côté — pas supprimés : leurs fichiers, leurs cadrages (`f2`, `f4`,
// `f5`), leurs teintes et leurs météos restent tous en place, il n'y a
// qu'à décommenter la ligne pour en rappeler une. C'est un choix de
// sélection, pas de ménage, et on le défait en trois secondes.
//
// Ce qui reste a une cohérence que les six n'avaient pas : Tomioka sous
// la pluie, Itachi sous la pluie, et Toga dans les néons — deux nuits
// froides et une nuit chaude. Six illustrations, c'était surtout six
// directions artistiques qui ne se répondaient pas.
// ⚠️ CHAQUE DÉCOR PORTE AUSSI SA VIGNETTE (`mini`), ET C'EST OBLIGATOIRE
// DEPUIS QU'ON PEUT LE CHOISIR. Les quatre illustrations pèsent 1,43 Mo à
// elles seules : afficher les quatre en petit dans le panneau de profil
// aurait téléchargé tout ça pour quatre pouces carrés. Les vignettes font
// 400 px de large et 59 Ko À ELLES QUATRE.
// ⚠️ `teinte` SERT D'IDENTIFIANT au décor choisi, celui qu'on range dans
// `localStorage`. Pas `src` : le fichier change (neofond3 → neofond8,
// neofond → neofond7) alors que le personnage reste, et une préférence
// rangée sous un nom de fichier se perdrait au prochain remplacement.
const DECORS = [
    // { src: 'neofond5.webp', cls: 'f5', teinte: 'a-piccolo',  meteo: 'spores',  nom: 'Piccolo' },
    // { src: 'neofond4.webp', cls: 'f4', teinte: 'a-usagi',    meteo: 'petales', nom: 'Usagi' },
    // { src: 'neofond2.webp', cls: 'f2', teinte: 'a-thorfinn', meteo: 'cendres', nom: 'Thorfinn' },
    // ⚠️ `neofond8` REMPLACE `neofond3` — Tomioka de dos, dans un champ
    // sous la lune. Comme pour Itachi, l'ancien fichier reste sur le
    // disque sans être cité.
    // ⚠️ ET SA MÉTÉO CHANGE : « pluie » → « cendres ». Il ne pleut pas
    // dans cette image, le ciel y est dégagé ; ce qui vole, ce sont les
    // graines des hautes herbes. Le mode « cendres » dessine exactement
    // ça — des flocons beiges pâles (#cebA96 / #9e8a70) qui descendent
    // lentement sans presque dériver. Le NOM dit d'où il vient
    // (Thorfinn), pas ce qu'il sait faire.
    // ⚠️ La teinte NE change pas, et ce n'est pas par paresse : la
    // couleur la plus saturée de l'image est le rouge de son haori
    // (#59232b, saturation 0,61) — mais c'est à deux doigts du rouge
    // d'Itachi, et deux décors sur trois porteraient le même accent. Le
    // vert à damier est ce qui dit « Tomioka ».
    { src: 'neofond8.webp', cls: 'f8', teinte: 'a-giyu',     meteo: 'cendres', nom: 'Giyû',
      mini: 'minifond8.webp', serie: 'Demon Slayer' },
    // ⚠️ `neofond7` REMPLACE `neofond` — même personnage, autre plan. Le
    // fichier d'avant reste sur le disque, il n'est simplement plus cité.
    // ⚠️ Et elle prend le voile renforcé (`f7`, qui partage celui de
    // l'arcade) pour une raison précise : la PLEINE LUNE tombe à 62 % de
    // la largeur, c'est-à-dire exactement là où le bloc se pose. C'est
    // la tache la plus claire de toutes les illustrations du site.
    { src: 'neofond7.webp', cls: 'f7', teinte: 'a-itachi',   meteo: 'pluie',   nom: 'Itachi',
      mini: 'minifond7.webp', serie: 'Naruto' },
    // ⚠️ LA PREMIÈRE QUI SE PASSE À L'INTÉRIEUR, et la seule dont le fond
    // n'est pas un décor mais une SCÈNE — une salle d'arcade entière,
    // pleine de machines. D'où « neon » et non « pluie » : il ne pleut pas
    // dans une salle d'arcade.
    // ⚠️ Son poids : 540 Ko en WebP q82, contre 113 à 231 pour les autres.
    // Ce n'est pas un défaut de réglage, c'est le sujet — un mur de bornes
    // d'arcade n'a pas un aplat où se reposer. À q72 elle tomberait à
    // 410 Ko pour un SSIM de 0,976 contre 0,984 ; la recette de la maison
    // est q82, on ne la change pas pour une image.
    { src: 'neofond6.webp', cls: 'f6', teinte: 'a-toga',     meteo: 'neon',    nom: 'Toga',
      mini: 'minifond6.webp', serie: 'My Hero Academia' },
    // ⚠️ LA SEULE EN PLEIN JOUR, et de loin la plus claire : relevé sur
    // le fichier, l'herbe du centre monte à 197 de luminance et le ciel
    // de droite à 160, là où les trois autres sont des nuits. C'est elle
    // qui justifie le mieux le voile renforcé — sans lui, le bloc se
    // poserait sur une clairière ensoleillée.
    // ⚠️ Ses papillons ne sont pas un ajout : ils sont PEINTS dans
    // l'illustration, en bleu lumineux, autour d'elle. La météo
    // prolonge l'image au lieu de se poser dessus.
    { src: 'neofond9.webp', cls: 'f9', teinte: 'a-rem',      meteo: 'papillons', nom: 'Rem',
      mini: 'minifond9.webp', serie: 'Re:Zero' },
    // 🐠 LA PREMIÈRE SOUS L EAU, et la plus claire de toutes — devant Rem,
    // qui detenait le record. Releve sur le fichier : 149 de luminance
    // moyenne sur l image entiere, et 127 LA OU LE BLOC SE POSE, contre des
    // nuits a 30-60 pour Giyu et Itachi. Elle prend donc le voile renforce
    // (`f10`, celui de f6-f9) sans discussion possible : sans lui, le texte
    // blanc se poserait sur du bleu clair.
    // ⚠️ ELLE A AMENE SA PROPRE METEO, « bulles », le septieme profil et le
    // seul qui MONTE. L essai avec « spores » est instructif et merite d
    // etre garde en memoire : les particules sont VERTES, et sous l eau
    // elles se lisaient comme des lucioles tombees dans un aquarium. Un
    // profil de meteo n est pas une texture interchangeable, il porte une
    // physique — voir le commentaire de `Meteo`.
    // La serie manquait ici : je ne l avais pas reconnue et j ai prefere un
    // trou a une invention. Adem l a donnee le 3 decembre 2026 — Grand Blue,
    // ce qui explique tout le reste de la fiche : le seul fond sous l eau,
    // le seul a faire MONTER sa meteo, et le plus clair du lot.
    // Couleurs : la plus saturee de toute l image est #005d89, un cyan
    // profond ; c est elle qui donne le theme `a-iori`.
    { src: 'neofond10.webp', cls: 'f10', teinte: 'a-iori',   meteo: 'bulles',  nom: 'Iori',
      mini: 'minifond10.webp', serie: 'Grand Blue' },
];

// ⚠️ LE DÉCOR SE CHOISIT AVANT LE PREMIER RENDU, et c'est pour ça que ces
// trois fonctions vivent ici plutôt que dans les méthodes : `data()` les
// appelle, et à ce moment-là `this` n'existe pas encore. Tiré plus tard,
// l'accueil s'afficherait sur une image puis basculerait sur une autre
// sous les yeux du joueur.
const FOND_CLEF = 'sm-fond';

// 📱 ⚠️ LE TÉLÉPHONE A SON PROPRE FOND, ET UN SEUL. L'accueil mobile est un
// fil, pas une scène : il porte `mobilefond3.webp` en bandeau et ne charge
// AUCUNE des quatre illustrations de bureau — ce serait 1,43 Mo pour une
// image qu'on ne verrait jamais. Le choix de fond lui montre donc ce
// qu'il a vraiment à l'écran, et rien d'autre. Proposer les quatre de
// bureau sur un appareil qui n'en affiche aucune, c'est offrir un réglage
// qui ne fait rien.
// ℹ️ D'autres viendront ici ; ce sera alors une liste comme DECORS.
const FOND_MOBILE = Object.freeze({
    teinte: 'm-erza', nom: 'Erza', serie: 'Fairy Tail', mini: 'minifondmob.webp',
});

function fondPrefere() {
    try { return localStorage.getItem(FOND_CLEF) || 'auto'; } catch (e) { return 'auto'; }
}

// ⚠️ `sauf` SERT À NE JAMAIS RETIRER DEUX FOIS LA MÊME. En mode aléatoire,
// cliquer sur « Aléatoire » doit montrer qu'il s'est passé quelque chose :
// un tirage qui retombe sur l'image affichée se lit comme un bouton mort.
function decorAuHasard(sauf) {
    const choix = (sauf && DECORS.length > 1) ? DECORS.filter((d) => d !== sauf) : DECORS;
    return choix[Math.floor(Math.random() * choix.length)];
}

function decorInitial() {
    const c = fondPrefere();
    return DECORS.find((d) => d.teinte === c) || decorAuHasard();
}

// ════════════════════════════════════════════════════════════════
// 🌧️ LA MÉTÉO — UN SEUL CANVAS, TROIS TEMPS
// ════════════════════════════════════════════════════════════════
// ⚠️ UN PÉTALE N'EST PAS UNE GOUTTE RALENTIE, ET UNE SPORE N'EST NI L'UN
// NI L'AUTRE. Trois choses séparent les trois : la goutte est un TRAIT qui
// tombe droit et vite ; le pétale TOURNE (sa largeur apparente varie, ce
// qui suffit à simuler une feuille qui se retourne sans rien dessiner en
// 3D) et dérive en balancier ; la spore ne tombe presque pas et PULSE —
// une particule de ki n'obéit pas à la gravité, elle flotte. Prendre la
// boucle de pluie et baisser la vitesse donnerait de la pluie rose.
//
// ⚠️ ELLE S'ARRÊTE DÈS QUE L'ACCUEIL N'EST PLUS À L'ÉCRAN. Pas « elle
// devient invisible » : la boucle rend la main. Une centaine de dessins
// par image pendant une partie, c'est exactement le budget qui manque
// ailleurs.
const Meteo = (() => {
    let cv = null, cx = null, L = 0, H = 0, mode = 'pluie', actif = false, img = 0;
    const gouttes = [], petales = [], spores = [], cendres = [], neons = [], papillons = [], bulles = [];

    function semer() {
        if (gouttes.length) return;
        for (let i = 0; i < 135; i++) gouttes.push({
            x: Math.random() * innerWidth, y: Math.random() * innerHeight,
            v: 7 + Math.random() * 9, l: 12 + Math.random() * 21, a: 0.09 + Math.random() * 0.15,
        });
        for (let i = 0; i < 46; i++) petales.push({
            x: Math.random() * innerWidth, y: Math.random() * innerHeight,
            v: 0.5 + Math.random() * 0.9, r: 3.2 + Math.random() * 3.4,
            ph: Math.random() * Math.PI * 2, vp: 0.012 + Math.random() * 0.016,
            amp: 14 + Math.random() * 26, rot: Math.random() * Math.PI,
            vr: (Math.random() - 0.5) * 0.02, a: 0.3 + Math.random() * 0.42,
            // Deux roses : le vif des fleurs du premier plan, le pâle de
            // celles qui s'éloignent. Une seule teinte ferait des confettis.
            c: Math.random() < 0.45 ? '255,160,190' : '255,205,220',
        });
        // ⚠️ LA CENDRE PARTAGE LA BOUCLE DU PÉTALE, PAS SES RÉGLAGES. Les
        // deux sont des particules plates qui se retournent en tombant :
        // la mécanique est la même, et la dupliquer serait se garantir
        // qu'elles divergent. Ce qui change, ce sont les quatre nombres
        // qui font la différence entre une fleur et un débris brûlé —
        // trois fois plus petite, deux fois plus lente, presque pas de
        // dérive, et une teinte prise dans la boue de l'image plutôt
        // que dans les cerisiers.
        for (let i = 0; i < 52; i++) cendres.push({
            x: Math.random() * innerWidth, y: Math.random() * innerHeight,
            v: 0.28 + Math.random() * 0.55, r: 1.1 + Math.random() * 1.9,
            ph: Math.random() * Math.PI * 2, vp: 0.008 + Math.random() * 0.014,
            amp: 7 + Math.random() * 16, rot: Math.random() * Math.PI,
            vr: (Math.random() - 0.5) * 0.016, a: 0.2 + Math.random() * 0.34,
            c: Math.random() < 0.5 ? '206,186,150' : '158,138,112',
        });
        // ⚠️ LE NÉON N'EST NI UNE GOUTTE NI UNE SPORE, et ce qui le
        // distingue tient en un mot : il est DISCONTINU. La spore pulse
        // entre 0,35 et 1 — elle ne s'éteint jamais, et c'est voulu
        // là-bas (« une spore qui s'éteint tout à fait se lit comme un
        // pixel mort »). Ici c'est exactement l'effet recherché : dans
        // une salle d'arcade, ce qui flotte dans la lumière des
        // enseignes APPARAÎT et DISPARAÎT. Chaque trait a donc sa
        // fenêtre (`duty`), et hors d'elle il n'est pas dessiné du tout.
        // ⚠️ IL MONTE au lieu de tomber. Rien ne tombe dans une salle
        // fermée ; la poussière prise dans la chaleur des bornes remonte.
        // ⚠️ Et c'est un TRAIT court, pas un disque : un point rose se
        // lit comme une poussière d'écran, un segment comme un éclat.
        for (let i = 0; i < 64; i++) neons.push({
            x: Math.random() * innerWidth, y: Math.random() * innerHeight,
            v: 0.18 + Math.random() * 0.42, l: 4 + Math.random() * 9,
            pen: 0.9 + Math.random() * 0.8,
            ph: Math.random() * Math.PI * 2, vp: 0.006 + Math.random() * 0.013,
            amp: 6 + Math.random() * 18,
            cy: Math.random(), vcy: 0.004 + Math.random() * 0.009,
            duty: 0.32 + Math.random() * 0.3,
            a: 0.34 + Math.random() * 0.44,
            // Les deux roses de l'image : celui de son écharpe (mesuré à
            // la teinte 333°) et un rose pâle d'enseigne, plus froid.
            c: Math.random() < 0.55 ? '255,105,170' : '255,180,215',
        });
        // ⚠️ LE PAPILLON EST LE SEUL QUI AIT DEUX PIÈCES MOBILES. Les cinq
        // autres particules sont une forme qu'on déplace ; celle-ci a un
        // BATTEMENT propre, indépendant de sa dérive — c'est ce qui la
        // distingue d'un pétale, qui ne fait que se retourner en tombant.
        // Deux ailes qui s'ouvrent ensemble, et dont c'est la LARGEUR
        // APPARENTE qui bat, pas la taille : une aile vue de profil est
        // fine, pas petite.
        // ⚠️ Et il BRILLE — un halo qui pulse à son propre rythme, plus
        // lent que le battement. Ce sont les papillons de l'illustration
        // de Rem, qui y sont peints en bleu lumineux ; des silhouettes
        // mates auraient eu l'air d'insectes, pas de lucioles.
        // ⚠️ Trente-quatre seulement : chacun coûte un dégradé radial et
        // deux ellipses. C'est deux fois moins que les spores, et il en
        // faut deux fois moins — un papillon se regarde, une spore fait
        // nombre.
        for (let i = 0; i < 34; i++) papillons.push({
            x: Math.random() * innerWidth, y: Math.random() * innerHeight,
            v: 0.22 + Math.random() * 0.5, r: 3.4 + Math.random() * 3.6,
            ph: Math.random() * Math.PI * 2, vp: 0.010 + Math.random() * 0.016,
            amp: 18 + Math.random() * 40,
            bat: Math.random() * Math.PI * 2, vbat: 0.10 + Math.random() * 0.13,
            sc: Math.random() * Math.PI * 2, vsc: 0.02 + Math.random() * 0.03,
            rot: (Math.random() - 0.5) * 0.5,
            a: 0.34 + Math.random() * 0.4,
            // Les deux bleus de l'image : celui des ailes (#a3cafb, relevé)
            // et un bleu plus franc pour ceux du premier plan.
            c: Math.random() < 0.5 ? '120,190,255' : '175,220,255',
        });
        for (let i = 0; i < 58; i++) spores.push({
            x: Math.random() * innerWidth, y: Math.random() * innerHeight,
            v: 0.3 + Math.random() * 0.52, r: 1.6 + Math.random() * 3.4,
            ph: Math.random() * Math.PI * 2, vp: 0.009 + Math.random() * 0.019,
            amp: 14 + Math.random() * 34,
            pu: Math.random() * Math.PI * 2, vpu: 0.022 + Math.random() * 0.036,
            a: 0.22 + Math.random() * 0.36,
        });
        // 🫧 LES BULLES — le seul profil qui MONTE.
        // ⚠️ Et c'est tout ce qui le sépare vraiment des spores : une spore
        // pulse sur place, une bulle a une destination. Prendre les spores
        // et inverser la vitesse n'aurait pas suffi pour autant, parce
        // qu'une bulle accélère en montant (la pression tombe, elle gonfle)
        // et qu'elle ne clignote JAMAIS — elle est une surface, pas une
        // lueur. D'où un rayon qui croît avec la remontée, et aucune
        // pulsation d'opacité.
        // Les tailles sont volontairement très inégales : un rideau de
        // bulles toutes semblables se lit comme une trame, pas comme de
        // l'eau.
        for (let i = 0; i < 44; i++) bulles.push({
            x: Math.random() * innerWidth, y: Math.random() * innerHeight,
            v: 0.45 + Math.random() * 1.15,
            r: 1.4 + Math.random() * (Math.random() < 0.18 ? 7 : 2.8),
            ph: Math.random() * Math.PI * 2, vp: 0.012 + Math.random() * 0.026,
            amp: 6 + Math.random() * 18,
            a: 0.18 + Math.random() * 0.3,
        });
    }

    // ⚠️ ON MESURE LE CANVAS, PAS LA FENÊTRE, et on refuse de redimensionner
    // quand il est caché : à 0 × 0, la résolution repartirait à zéro et il
    // reviendrait vide au retour sur l'accueil.
    function taille() {
        if (!cv) return;
        const b = cv.getBoundingClientRect();
        if (b.width < 2 || b.height < 2) return;
        const r = Math.min(devicePixelRatio || 1, 2);
        L = b.width; H = b.height;
        cv.width = Math.round(L * r); cv.height = Math.round(H * r);
        cx.setTransform(r, 0, 0, r, 0, 0);
    }

    function boucle() {
        if (!actif) { img = 0; return; }
        img = requestAnimationFrame(boucle);
        if (!cx || L < 2) return;
        cx.clearRect(0, 0, L, H);

        if (mode === 'pluie') {
            cx.lineWidth = 1.15; cx.lineCap = 'round';
            for (const g of gouttes) {
                cx.strokeStyle = `rgba(198, 216, 240, ${g.a})`;
                cx.beginPath();
                cx.moveTo(g.x, g.y); cx.lineTo(g.x - g.l * 0.14, g.y + g.l);
                cx.stroke();
                g.y += g.v; g.x -= g.v * 0.14;
                if (g.y > H) { g.y = -22; g.x = Math.random() * (L + 90); }
            }
        } else if (mode === 'papillons') {
            for (const p of papillons) {
                p.ph += p.vp; p.bat += p.vbat; p.sc += p.vsc;
                const x = p.x + Math.cos(p.ph) * p.amp;
                // L'ouverture ne descend pas à zéro : une aile pile de
                // profil disparaît, et le papillon clignote.
                const ouv = 0.22 + 0.78 * Math.abs(Math.sin(p.bat));
                const a = p.a * (0.55 + 0.45 * Math.sin(p.sc));
                cx.save();
                cx.translate(x, p.y);
                // Il s'incline DANS son virage : le même cosinus qui le
                // déplace lui donne sa gîte, comme un oiseau.
                cx.rotate(p.rot + Math.cos(p.ph) * 0.35);
                const g = cx.createRadialGradient(0, 0, 0, 0, 0, p.r * 3.4);
                g.addColorStop(0, `rgba(${p.c}, ${a * 0.5})`);
                g.addColorStop(1, `rgba(${p.c}, 0)`);
                cx.fillStyle = g;
                cx.beginPath(); cx.arc(0, 0, p.r * 3.4, 0, Math.PI * 2); cx.fill();
                cx.fillStyle = `rgba(${p.c}, ${a})`;
                for (const s of [-1, 1]) {
                    cx.beginPath();
                    cx.ellipse(s * p.r * 0.62 * ouv, 0, p.r * ouv, p.r * 0.78, s * 0.3, 0, Math.PI * 2);
                    cx.fill();
                }
                cx.restore();
                p.y += p.v; p.x -= p.v * 0.3;
                if (p.y > H + 16) { p.y = -16; p.x = Math.random() * (L + 120); }
            }
        } else if (mode === 'neon') {
            cx.lineCap = 'round';
            for (const n of neons) {
                n.cy += n.vcy; if (n.cy > 1) n.cy -= 1;
                n.ph += n.vp;
                n.y -= n.v;
                if (n.y < -16) { n.y = H + 16; n.x = Math.random() * (L + 60); }
                // Hors de sa fenêtre : rien. Pas un trait à 0,05 — un
                // trait fantôme permanent, c'est justement le contraire
                // d'une particule discontinue.
                if (n.cy > n.duty) continue;
                // ⚠️ Un fondu en cloche DANS la fenêtre. Sans lui, chaque
                // trait claque à pleine opacité puis s'éteint net : on ne
                // voit plus des éclats, on voit un stroboscope.
                const a = n.a * Math.sin(Math.PI * (n.cy / n.duty));
                const x = n.x + Math.cos(n.ph) * n.amp;
                const y2 = n.y - n.l;
                // Deux passes : le halo épais et mou, puis le cœur fin.
                // C'est ce qui fait un néon plutôt qu'un trait de crayon —
                // et ça coûte deux `stroke`, là où `shadowBlur` coûte un
                // flou gaussien par particule et par image.
                cx.lineWidth = n.pen * 3.2;
                cx.strokeStyle = `rgba(${n.c}, ${a * 0.22})`;
                cx.beginPath(); cx.moveTo(x, n.y); cx.lineTo(x + n.l * 0.18, y2); cx.stroke();
                cx.lineWidth = n.pen;
                cx.strokeStyle = `rgba(${n.c}, ${a})`;
                cx.beginPath(); cx.moveTo(x, n.y); cx.lineTo(x + n.l * 0.18, y2); cx.stroke();
            }
        } else if (mode === 'spores') {
            for (const s of spores) {
                s.ph += s.vp; s.pu += s.vpu;
                const x = s.x + Math.cos(s.ph) * s.amp;
                // Le plancher de 0,35 : une spore qui s'éteint tout à fait
                // se lit comme un pixel mort qui clignote.
                const a = s.a * (0.35 + 0.65 * (0.5 + 0.5 * Math.sin(s.pu)));
                // Halo et cœur séparés : un seul disque flou donne une
                // tache, un cœur net dans un halo donne une source.
                const g = cx.createRadialGradient(x, s.y, 0, x, s.y, s.r * 4.5);
                g.addColorStop(0, `rgba(150, 255, 170, ${a})`);
                g.addColorStop(0.35, `rgba(80, 200, 110, ${a * 0.4})`);
                g.addColorStop(1, 'rgba(60, 170, 90, 0)');
                cx.fillStyle = g;
                cx.beginPath(); cx.arc(x, s.y, s.r * 4.5, 0, Math.PI * 2); cx.fill();
                cx.fillStyle = `rgba(205, 255, 215, ${a * 0.9})`;
                cx.beginPath(); cx.arc(x, s.y, s.r * 0.5, 0, Math.PI * 2); cx.fill();
                s.y += s.v;
                if (s.y > H + 10) { s.y = -10; s.x = Math.random() * (L + 60); }
            }
        } else if (mode === 'bulles') {
            for (const b of bulles) {
                b.ph += b.vp;
                const x = b.x + Math.cos(b.ph) * b.amp;
                // Elle grossit en remontant : 1,0 en bas, 1,35 en surface.
                const r = b.r * (1 + 0.35 * (1 - b.y / Math.max(1, H)));
                // Une bulle est une PAROI, pas un disque : le remplissage
                // reste presque transparent et c'est le contour qui la
                // dessine. Un disque plein donnerait des confettis.
                cx.fillStyle = `rgba(190, 230, 255, ${b.a * 0.22})`;
                cx.beginPath(); cx.arc(x, b.y, r, 0, Math.PI * 2); cx.fill();
                cx.lineWidth = Math.max(0.6, r * 0.16);
                cx.strokeStyle = `rgba(215, 243, 255, ${b.a})`;
                cx.beginPath(); cx.arc(x, b.y, r, 0, Math.PI * 2); cx.stroke();
                // Le reflet, en haut à gauche comme sur toute sphère
                // éclairée par la surface. Sous 2,2 px il ne reste qu'un
                // pixel sale, on s'en passe.
                if (r > 2.2) {
                    cx.fillStyle = `rgba(255, 255, 255, ${b.a * 0.75})`;
                    cx.beginPath();
                    cx.arc(x - r * 0.34, b.y - r * 0.34, r * 0.2, 0, Math.PI * 2);
                    cx.fill();
                }
                b.y -= b.v;
                if (b.y < -12) { b.y = H + 12; b.x = Math.random() * (L + 60); }
            }
        } else {
            for (const p of (mode === 'cendres' ? cendres : petales)) {
                p.ph += p.vp; p.rot += p.vr;
                // Le cosinus sert DEUX fois : il déplace le pétale ET écrase
                // son ellipse. C'est ce couplage qui fait croire à une
                // rotation dans l'espace — au plus vite de côté, il est
                // aussi le plus mince, comme une feuille vue par la tranche.
                const osc = Math.cos(p.ph);
                cx.save();
                cx.translate(p.x + osc * p.amp, p.y);
                cx.rotate(p.rot + osc * 0.5);
                cx.fillStyle = `rgba(${p.c}, ${p.a})`;
                cx.beginPath();
                cx.ellipse(0, 0, p.r, p.r * (0.3 + Math.abs(osc) * 0.62), 0, 0, Math.PI * 2);
                cx.fill();
                cx.restore();
                p.y += p.v; p.x -= p.v * 0.22;
                if (p.y > H + 12) { p.y = -14; p.x = Math.random() * (L + 160); }
                if (p.x < -60) p.x = L + 40;
            }
        }
    }

    return {
        demarrer(canvas, nom) {
            if (!canvas) return;
            if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
            cv = canvas; cx = canvas.getContext('2d');
            mode = nom || 'pluie';
            semer(); taille();
            addEventListener('resize', taille);
            if (!actif) { actif = true; boucle(); }
        },
        regler(nom) { mode = nom || 'pluie'; },
        reprendre() { if (cv && !actif) { actif = true; taille(); boucle(); } },
        arreter() { actif = false; if (img) cancelAnimationFrame(img); img = 0; },
    };
})();

// ℹ️ `MODES_CLASSES` A ETE RETIRE D ICI. C etait une copie de
// `CLASSEMENT_MODES` (server.js) — le navigateur ne lit pas le serveur, elle
// ne pouvait pas etre autre chose — et elle ne servait qu a decider si le
// bloc du mode paraissait sur la carte d un joueur. Ce bloc parait
// desormais TOUJOURS : le client n a plus a savoir quels modes sont classes,
// la route s en charge et rend `null` pour les autres. Une liste recopiee de
// moins, donc une divergence de moins a surveiller.
// 🎯 Le plancher du mode Classique. Il a remplacé le mot de passe qui fermait
// le mode : celui-ci s'ouvre désormais à tout le monde, mais ne DÉMARRE qu'au
// plancher.
//
// ⚠️ IL A VALU DIX, PUIS TROIS, PUIS HUIT, IL VAUT TROIS — les trois premiers
// le 7 novembre 2026, le dernier le 25 novembre, et tous disent la même
// tension. Le quiz est le mode qui demande du monde : à deux ou trois il se
// joue en quelques questions et donne de lui une idée bien plus pauvre que ce
// qu'il est à quinze. Mais dix, c'est un salon qu'on ne remplit pas en
// montrant le site à un ami, et un mode qu'on ne peut pas essayer ne se fait
// pas connaître. Huit était le point d'équilibre théorique ; la première
// soirée avec de vrais joueurs a tranché autrement — on ne réunit pas huit
// personnes pour essayer un site, et le mode phare restait fermé.
//
// ⚠️ C'est un CHIFFRE DE PRODUIT, pas une constante de calcul : il n'y a rien
// à en déduire, il se change d'une ligne quand l'usage le demande — ce qui est
// arrivé quatre fois.
//
// ⚠️ Écrit UNE fois. La carte du mode sur l'accueil et le bouton Démarrer
// lisent cette constante, sans quoi la pastille annoncerait un chiffre et le
// bouton en exigerait un autre — exactement la maladie qui figeait les
// réglages d'un salon à l'autre.
//
// ⚠️ Et il vit dans l'INTERFACE, pas dans le serveur, comme le plancher de
// deux joueurs qu'il remplace pour ce mode : le serveur accepterait une partie
// à deux. C'est délibéré — c'est un garde-fou de produit, pas de sécurité, et
// le poser côté serveur mettrait toutes les suites à genoux, qui jouent le
// quiz à deux joueurs.
//
// ⚠️ IL N'EST PLUS ÉGAL AU SEUIL D'XP DU MODE, ET C'EST VOULU. Le barème
// (`BAREME.classic.seuil`, server-comptes.js) garde HUIT. Les deux chiffres
// ont longtemps été le même et la note disait « ils se changent ensemble ou
// pas du tout » ; la boutique les a séparés. Un plancher bas invite à essayer
// le mode — c'est son seul rôle. Un seuil d'XP bas, lui, ouvre une ferme à
// trois onglets : 1500 rubis par minute de partie, quand le titre le plus cher
// en vaut 150 000. Le premier est une porte, le second est un robinet, et ils
// n'ont aucune raison de s'ouvrir du même cran. Conséquence assumée : une
// partie sous huit se LANCE, et la victoire n'y paye pas son bonus.
//
// ⚠️ CINQUIÈME VALEUR : 10, puis 3, puis 8, puis 3, et CINQ depuis le
// 6 déc. 2026. Toutes disent la même tension, et aucune n'est un calcul :
// le quiz donne de lui une idée bien plus pauvre à trois qu'à quinze, mais
// un mode qu'on ne peut pas essayer ne se fait pas connaître. Trois laissait
// lancer un quiz à deux joueurs plus soi ; cinq est le premier chiffre où
// l'on sent le mode sans avoir à réunir une soirée.
const MIN_CLASSIQUE = 5;

// 📰 L'ANNONCE DE MISE À JOUR (la fenêtre « journal de patch », home.html).
// Elle s'affiche une fois par version et par visiteur : la version vue est
// retenue sous `sm-annonce`. Pour la prochaine, changer CE chiffre ET le
// contenu du gabarit — l'un sans l'autre remontrerait l'ancienne annonce, ou
// cacherait la nouvelle à tous ceux qui ont vu la précédente.
const ANNONCE_VERSION = '1.3';
const ANNONCE_CLEF = 'sm-annonce';

// ════════════════════════════════════════════════════════════════
// 🎬 LES APERCUS VIDEO DE L ECRAN DES MODES
// ════════════════════════════════════════════════════════════════
// ⚠️ UN MODE SANS CLIP N A PAS D ŒIL. La table n est pas un reglage
// cosmetique : elle decide quelles bandelettes proposent un apercu. Le
// prototype avait un `defaut` qui servait la meme video pour les sept —
// bon pour montrer le mecanisme, faux en ligne, ou l on promettrait
// « voir le mode » pour montrer un autre mode. Ici, pas d entree, pas
// d œil, et rien a desactiver.
//
// ⚠️ CE QUI REND UN APERCU FLUIDE SE JOUE A L ENCODAGE, PAS DANS LE
// CODE. La premiere source d essai faisait 1906x882 a 7 Mb/s avec une
// piste audio, et son index (l atome `moov`) etait ecrit EN FIN DE
// FICHIER : le navigateur devait telecharger les 8,3 Mo avant de
// decoder une seule image. C est ca qu on voyait saccader — pas le
// decodage, l attente. La recette pour les prochaines :
//   ffmpeg -i source.mp4 -an -vf "scale=1440:-2:flags=lanczos" \
//          -c:v libx264 -profile:v high -pix_fmt yuv420p -preset slow \
//          -crf 24 -g 30 -keyint_min 30 -sc_threshold 0 \
//          -movflags +faststart sortie.mp4
//   -movflags +faststart → l index passe en tete : la lecture demarre
//        sur les premiers kilo-octets au lieu du fichier entier.
//   -an → la balise est `muted`, la piste audio ne sert a rien.
//   scale=1440 → la scene fait ~1380 px de large ; au-dela, on decode
//        des pixels que personne ne voit.
//   -g 30 / -sc_threshold 0 → une image-cle par seconde, donc le
//        rebouclage et les sauts sont instantanes.
// Resultat sur la source d essai : 8,3 Mo → 272 Ko, meme nettete.
// ⚠️ `test-opt.mp4` EST LE CLIP D ESSAI DU PROTOTYPE, PAS UNE VRAIE
// CAPTURE DU CLASSIQUE. Il est branche ici pour que le mecanisme se voie
// et s eprouve sur un mode ; a remplacer par une vraie capture, ou a
// retirer de la table, avant une mise en ligne. Et le fichier doit etre
// VERSIONNE : il est encore hors depot, donc absent en production.
const APERCUS = {
    classic: '/test-opt.mp4',
};

// ════════════════════════════════════════════════════════════════
// ⚔️ LA FRAPPE — LE MINUTAGE DE LA TRANSITION DE PAGE
// ════════════════════════════════════════════════════════════════
// ⚠️ 820 ms AU TOTAL, BASCULE A 380. Ce n est pas « un peu avant la
// moitie » : la couverture complete de l ecran court de 40 % a 54 % de
// l animation, soit de 328 a 443 ms. 380 tombe dedans, avec de la marge
// des deux cotes. Si l on touche a FRAPPE_DUREE, il faut REFAIRE ce
// calcul a partir des keyframes `sm-frappe-ht` / `sm-frappe-bs`, pas
// deviner : echanger l ecran 30 ms trop tot se voit comme un clignement,
// et c est le genre de defaut qu on sent sans savoir le nommer.
const FRAPPE_DUREE = 820;
const FRAPPE_MILIEU = 380;

// ════════════════════════════════════════════════════════════════
// 🔊 LE SON — le moteur a DEMENAGE dans src/script/son.js
// ════════════════════════════════════════════════════════════════
// ⚠️ Il etait ici, et il n y avait donc du son que sur l accueil : le
// classement est une PAGE A PART, qui ne charge pas app.js. Le moteur
// est maintenant partage, charge AVANT ce fichier par home.html comme
// par classement.html — `const Son` y est une liaison globale de script,
// visible ici. Ne pas le redeclarer : deux moteurs, ce serait surtout
// deux interrupteurs de sourdine qui divergent.
// La LISTE de ce qui sonne, elle, reste propre a chaque page — voir
// `SONNENT` juste en dessous.

// ⚠️ UN SEUL ECOUTEUR, EN CAPTURE, ET UNE LISTE EXPLICITE. Deleguer
// evite d accrocher un @click sonore sur quarante boutons ; la capture
// fait partir le son avant tout `stopPropagation` d un gestionnaire plus
// bas. Et la liste est NOMMEE plutot que « tous les boutons » : un site
// qui claque a chaque clic pendant une manche de quiz est insupportable.
// Le son appartient a l accueil, a l ecran des modes et au salon
// d attente — aux endroits ou l on choisit, pas a ceux ou l on joue.
const SONNENT = [
    '.sm-creer', '.sm-rejoindre', '.sm-nom',                        // l accueil
    // « Se connecter » sur la fiche (bureau) et sous le pseudo (téléphone) —
    // ajouté le 5 décembre 2026 : il ouvrait le panneau en silence.
    '.sm-cnx', '.smm-rg button',
    // ⚠️ DEUX BOUTONS DE CODANIME, ET DEUX SEULEMENT. La liste reste
    // nommee pour la raison dite plus haut — un plateau qui claque a
    // chaque carte marquee serait insupportable sur une heure de
    // partie — mais « Skip » et l oeil du masque sont des commandes
    // qu on vise, pas des coups qu on joue : elles ont droit au retour.
    '.cod-stop', '.cod-masque',                                     // codanime
    // Le panneau du profil et les DEUX portes qui l ouvrent : l avatar de
    // la barre du haut (`.v2-moi-av`, plus bas) et celui pose au-dessus du
    // pseudo sur l accueil (`.sm-av`). Les deux ouvrent le MEME panneau,
    // ils doivent donc faire le MEME bruit — le second manquait a la
    // liste, et l on cliquait sur un avatar en silence et sur l autre
    // avec un retour, pour le meme geste.
    // Plus les vignettes qu on y choisit, du meme clic.
    '.sm-av', '.sm-pnl-vig',                                        // le profil

    '.sm-ligne', '.sm-lancer', '.sm-bsc', '.sm-retour', '.sm-oeil', // les modes
    '.sm-att-bouton', '.sm-att-copie',                              // le salon d attente
    '.v2-marque', '.v2-nav-lien', '.v2-moi-av',                     // la barre du haut
    '.ann-btn', '.ann-plus', '.ann-croix',                          // l annonce de mise a jour
].join(', ');

// 🫧 LES PAVÉS DE L'ACCUEIL ONT LEUR PROPRE SON — refonte du 5 décembre
// 2026 : un « pop » au clic, un tic de bois au survol. Ils passent AVANT
// la liste générale, et elle ne les contient pas : un pavé ne doit
// jamais sonner deux fois.
// ⚠️ ET LES BANDELETTES DE L'ÉCRAN DES MODES, depuis qu'il est passé en
// « laque d'or » le même jour : même matière, même son.
const PAVES = '.pv-carte, .pv-rejoindre, .sm-ligne, .sm-lancer';
document.addEventListener('pointerdown', (e) => {
    if (e.target.closest(PAVES)) Son.pop();
    else if (e.target.closest(SONNENT)) Son.clic();
}, true);
// ⚠️ UN SURVOL, UN SON. On ne rejoue que si l'on passe à un AUTRE pavé, ou
// si l'on revient sur le même après l'avoir vraiment quitté (250 ms
// dehors). Sans ce délai, le moindre frémissement au bord d'un pavé —
// dont la face bouge au survol — le faisait sonner en boucle : vu sur la
// maquette le 5 décembre 2026.
let pavSurvole = null, pavQuitteA = 0;
document.addEventListener('pointerover', (e) => {
    if (e.pointerType && e.pointerType !== 'mouse') return;
    const el = e.target.closest(PAVES);
    if (!el) { if (pavSurvole) pavQuitteA = performance.now(); return; }
    if (el !== pavSurvole || performance.now() - pavQuitteA > 250) Son.bois();
    pavSurvole = el; pavQuitteA = Infinity;
}, true);

// ════════════════════════════════════════════════════════════════
// 🏅 LE BAREME D XP — niveau et titre se DEDUISENT, ils ne se stockent pas
// ════════════════════════════════════════════════════════════════
// ⚠️ Il n y a pas de colonne `niveau` en base, et il ne faut pas en ajouter :
// il se calcule a partir de l xp. La stocker, ce serait se garantir DEUX
// VERITES qui divergent le jour ou l on change le bareme — et un bareme d xp
// change toujours. Un joueur se retrouverait « Vétéran » en base et
// « Combattant » a l ecran, sans que rien ne dise lequel a raison.
//
// ⚠️ LA COURBE ET LES TITRES ONT DEMENAGE dans `src/script/niveaux.js`, qui
// est charge par home.html JUSTE AVANT ce fichier. Ils y vivent parce que le
// serveur en a besoin lui aussi : le panneau /admin affiche le niveau de
// chaque compte, et le recalculer dans sa page aurait fait exactement la
// divergence que le paragraphe du dessus interdit.
//
// `PALIERS`, `RANGS`, `xpCumulee`, `niveauPourXp`, `TITRES_JOUEUR` et
// `titrePourNiveau` viennent donc de la. ⚠️ Si la page blanchit sur un
// « RANGS is not defined », c est la balise <script> de home.html qui a
// change d ordre — niveaux.js doit passer EN PREMIER.
//
// ℹ️ La seule chose qu un compte peut porter en base, c est un titre
// SPECIAL donne a la main depuis le panneau (`comptes.titre`), qui ecrase
// celui du niveau. Ce n est pas la meme chose que stocker le titre deduit :
// l un est une decision, l autre un doublon.

// 🏠 SOMMES-NOUS CHEZ NOUS ? Sert à garder un mode fermé au public tout en le
// laissant jouable à la maison (voir `soon` sur Choice).
//
// ⚠️ Il n'y a NI build NI variable d'environnement côté client — les fichiers
// sont servis tels quels, le même app.js part en production et tourne en
// local. Le seul signal disponible est donc l'ADRESSE.
//
// ⚠️ Et pas seulement « localhost » : le mobile s'éprouve depuis le TÉLÉPHONE,
// qui ouvre le site par l'IP de la machine sur le wifi. S'en tenir à la
// boucle locale aurait verrouillé le mode exactement là où on en a le plus
// besoin. D'où les trois plages privées (10/8, 172.16/12, 192.168/16).
//
// ⚠️ C'est un garde-fou de PRODUIT, jamais de sécurité : il vit dans la page,
// donc il se contourne depuis la console. Le serveur, lui, ouvre le salon
// sans poser de question — c'est voulu, les suites en dépendent.
const EN_LOCAL = (() => {
    const h = location.hostname;
    if (h === 'localhost' || h === '127.0.0.1' || h === '::1' || h === '[::1]') return true;
    return /^10\./.test(h) || /^192\.168\./.test(h) || /^172\.(1[6-9]|2\d|3[01])\./.test(h);
})();

// 🎴 Les séries de Collect sont écrites d'un seul tenant dans les données
// (« FairyTail ») : c'est une CLÉ, pas un titre. On ne la découpe pas aux
// majuscules — « JoJo » donnerait « Jo Jo », « HunterXHunter » un X esseulé.
// Vingt et une entrées écrites à la main coûtent moins qu'une règle qui se
// trompe une fois sur cinq.
const COL_SERIES = {
    AttackOnTitan: 'Attack on Titan',
    BlackClover: 'Black Clover',
    Bleach: 'Bleach',
    ChainsawMan: 'Chainsaw Man',
    DemonSlayer: 'Demon Slayer',
    DragonBall: 'Dragon Ball',
    FairyTail: 'Fairy Tail',
    Fate: 'Fate',
    FoodWars: 'Food Wars',
    FullmetalAlchemist: 'Fullmetal Alchemist',
    Haikyuu: 'Haikyuu',
    HunterXHunter: 'Hunter x Hunter',
    JoJo: 'JoJo',
    JujutsuKaisen: 'Jujutsu Kaisen',
    KurokoNoBasket: 'Kuroko no Basket',
    MyHeroAcademia: 'My Hero Academia',
    NanatsuNoTaizai: 'Nanatsu no Taizai',
    Naruto: 'Naruto',
    OnePiece: 'One Piece',
    Reborn: 'Reborn',
    TokyoGhoul: 'Tokyo Ghoul',
};

createApp({
    data() {
        return {
            // ⚠️ L'écart entre notre horloge et celle du serveur, en ms. Mesuré
            // à chaque connexion (voir « mesurerHorloge »), utilisé par
            // « maintenant() ». Zéro tant qu'il n'est pas mesuré : c'est le
            // comportement d'avant, jamais pire.
            decalageHorloge: 0,

            // 💡 LES ASTUCES DU SALON — elles défilent en bas de l'écran
            // pendant qu'on attend le lancement.
            //
            // ⚠️ Un nom de mode s'écrit « {bombanime} », jamais en clair :
            // « astuceHtml() » le remplace par sa pastille, et c'est le CSS
            // qui tient la couleur. L'écrire en dur ici obligerait à revenir
            // dans ce fichier le jour où une teinte change.
            //
            // ⚠️ Toute phrase ajoutée ici est LUE PAR DES JOUEURS : elle doit
            // être vraie. Celles qui citent un nombre (15 joueurs, 8 épreuves,
            // 5 joueurs minimum) ont été relevées dans le code, pas estimées.
            astuces: [
                'Après avoir créé un salon, vous pouvez partager le lien en cliquant sur le code en haut de l\'écran.',
                'Vous pouvez choisir un avatar sur l\'écran d\'accueil, il apparaîtra dans tous les modes de jeu.',
                'Une partie en mode {bombanime} ne peut accueillir que 15 joueurs au maximum.',
                'Dragon Ball est actuellement la série avec le plus de questions disponibles en mode {classic}.',
                'De nouveaux événements inter-communautaires seront bientôt disponibles.',
                'En mode {bombanime}, vous pouvez regagner des vies en complétant les défis et l\'alphabet affiché à l\'écran.',
                'En mode {classic}, vous pouvez gagner des bonus en complétant des défis et en répondant juste.',
                'Seules les parties avec au minimum 5 joueurs sont affichées sur l\'écran d\'accueil du site.',
                'En mode {bombanime} sur mobile, vous avez deux façons de valider une réponse : l\'icône envoyer à côté du champ de texte, ou la touche Entrée du clavier.',
                'Un réglage multiplicateur est disponible en mode {rush}, il permet de booster votre score après une longue série de bonnes réponses.',
                'Manganime et Protagoniste sont deux filtres non exhaustifs en mode {bombanime}, n\'hésitez pas à faire des suggestions après une partie.',
                'Il est possible de proposer des personnages manquants en mode {bombanime} après une partie.',
                'Beaucoup de paramètres sont disponibles en mode {classic} : format solo ou par équipe, mode vies ou points, difficulté, séries, et bien d\'autres encore.',
                'Une série de bonnes réponses peut rapporter des bonus en mode {classic}.',
                'Vous pouvez masquer le classement en temps réel en mode {rush} en cliquant simplement dessus.',
                'Il existe actuellement 8 types de mini-jeux différents en mode {ascension}.',
                'Vous avez la possibilité de jouer par équipe en mode {classic}.',
                'Il est possible de jouer contre un bot pour s\'entraîner en mode {bombanime}.',
                'Actuellement, {bombanime} est le seul mode pouvant se jouer en solo contre un bot.',
                'En mode {collect}, l\'objectif est de réunir des cartes du même anime avant vos adversaires.',
                'Si vous avez des suggestions à faire sur le site, n\'hésitez surtout pas à me contacter sur TikTok via le lien en page d\'accueil.',
                'En mode {collect}, les 3 classes de cartes (orange, turquoise et violet) ne sont utiles que pendant un vol de carte.',
                'Le mode {classic} est temporairement réservé, mais reste jouable.',
                'Plus de 2000 questions sont disponibles sur ShonenMaster.',
                'Sur ordinateur, vous pouvez fermer un salon plus rapidement avec la touche Échap.',
            ],
            // L'ordre est mélangé une fois au démarrage : sans cela tout le
            // monde lirait toujours la même phrase en entrant dans un salon,
            // et les dernières de la liste ne seraient jamais vues d'une
            // attente courte.
            astucesOrdre: [],
            astuceNo: 0,
            astuceTimer: null,

            // Authentification
            isAuthenticated: false,
            showBonusArcMobile: false,
            username: '',
            playerId: '',
            pseudoInput: '',

            // 🖼️ L'avatar : le fichier courant, le tiroir, et sa place à l'écran.
            avatar: 'novice.png',
            avatarsOuverts: false,

            // ════════════════════════════════════════════════
            // 👤 Le panneau du profil, et le compte
            // ════════════════════════════════════════════════
            // ⚠️ UN COMPTE N EST JAMAIS REQUIS POUR JOUER. Tout ce bloc doit
            // pouvoir rester a `false` sans qu une seule partie en patisse :
            // c est la these de la v2 et l avantage du site sur ses
            // concurrents. `authActive` vaut faux tant que le serveur n a pas
            // dit qu il savait ouvrir une connexion — un bouton qui echoue
            // vaut moins que pas de bouton.
            profilOuvert: false,
            // ☰ Le tiroir de navigation, sur telephone uniquement. Sur
            // ordinateur les liens sont dans la barre et il ne sert a rien.
            menuOuvert: false,
            authActive: false,
            estConnecte: false,
            fournisseur: null,      // 'discord' | 'google'
            compteParties: 0,
            compteVictoires: 0,
            compteXp: 0,
            // 💎 La monnaie. Elle se gagne sous EXACTEMENT les memes
            // conditions que l xp — meme seuil de joueurs, meme duree
            // minimale, meme bonus de victoire — et s en distingue par son
            // echelle : environ cinq fois, parce qu elle achete des titres.
            compteRubis: 0,
            // 🎖️ Les deux emplacements du titre porte, par leur IDENTIFIANT
            // de catalogue — jamais leur nom : corriger un nom ne doit pas
            // faire perdre son titre a un joueur. `composerTitre` les
            // assemble (src/script/titres.js).
            // `null` des deux cotes = il n en porte aucun, et c est le cas de
            // presque tout le monde.
            titrePrefixe: null,
            titreSuffixe: null,
            // ⚠️ La bibliotheque Supabase n est PAS chargee au demarrage. Elle
            // ne sert qu a qui ouvre le panneau ou revient deja connecte — soit
            // une minorite —, et l accueil est le premier contact d un viewer
            // avec le site. On la va chercher au moment ou elle sert.
            _sb: null,
            _authCfg: null,
            // ⚠️ Declaree ici et pas posee a la volee sur `this` : le chargement
            // est asynchrone et deux clics rapides sur l avatar le lanceraient
            // DEUX fois, donc deux clients Supabase pour une seule session.
            // Garder la promesse en cours sert d unique verrou.
            _chargementAuth: null,
            // Le jeton courant. ⚠️ Il doit repartir A CHAQUE reconnexion de
            // socket, pas seulement au moment de la connexion : une socket
            // neuve ne sait rien de ce qui a ete dit sur l ancienne, et le
            // joueur redeviendrait un invite au premier passage en veille.
            _jeton: null,

            // Peuplée par /api/avatars au démarrage. Le chevalier seul en
            // attendant : si l'appel échoue, le tiroir montre au moins le
            // défaut plutôt qu'un panneau vide.
            avatarsListe: [{ f: 'novice.png', v: '0' }],
            // Les portraits du partenaire de BombAnime. Ils ne se peignent
            // jamais dans le tiroir : on ne garde que leur jeton de version.
            avatarsBots: [],
            pseudoError: '',
            // 🃏 LA CARTE DU JOUEUR, au survol d un pseudo en salon.
            // ⚠️ `carteJoueur` est ce qui s affiche, `carteId` ce qu on
            // attend : les deux ne sont pas le meme etat. Sans le second, une
            // reponse lente arrivant apres que le curseur est reparti
            // rouvrait une carte sur un pseudo qu on ne survole plus.
            carteJoueur: null,
            carteId: null,
            // ⚠️ DECLARES ICI bien qu ils ne servent a rien a l ecran : une
            // propriete posee a la volee sur `this` existe, mais elle
            // n apparait dans aucune lecture du composant — et c est
            // exactement le genre d etat qu on cherche une heure plus tard.
            // Le projet le fait deja ailleurs (`col._tic`).
            _carteTimer: null,
            _carteCache: {},
            joinPending: false,
            lobbyShakeError: false,

            // ⚡ RUSH
            // 🏔️ Ascension : une tour d'étages, chacun grimpe à son rythme.
            // « etage » est l'étage courant du joueur, « tour » ce que fait
            // l'ensemble — les deux ne se mélangent pas.
            // 🎴 Collect. « etat » est la vue publique envoyée par le serveur ;
            // « main » n'arrive que sur notre propre socket et ne transite
            // jamais par le salon.
            col: {
                etat: null,
                main: [],

                scan: null,          // la main qu'on vient de scanner
                erreur: '',
                reste: 0,
                _tic: null,
                loupe: null,         // la carte qu'on regarde de près
                drag: null,          // { carte, x, y, cible } pendant qu'on traîne
                siegeOuvert: null,   // au doigt : le siège dont les gestes sont dépliés
                filOuvert: false,    // au doigt : le fil des actions est-il déplié
                enVol: null,         // l'uid de la carte qui vole encore du paquet vers la main
                jauge: null,         // le style de la barre de temps, posé une fois par échéance
                jaugeCle: 0,         // à incrémenter pour forcer la barre à repartir
                regles: false,       // le parchemin des règles est-il déplié
                fin: 0,              // 0 rien · 1 l'écran s'assombrit · 2 le classement paraît
                priseVue: false,  // la carte prise s'est-elle retournée
                aLacher: [],      // ce qu'on a désigné pour payer sa dette
                entree: false,       // le temps de la distribution, au tout début
                // Le bouton des règles appelle au début de chaque manche, et se
                // tait dès qu'on l'a survolé une fois. Il ne s'agit pas de
                // rappeler les règles à qui les connaît, seulement de dire où
                // elles sont à qui les cherche.
                reglesVues: false,
                // réglages du salon, avant la partie
                // ⚠️ Ces deux-là ne sont qu'un décor le temps que le serveur réponde :
                // c'est lui qui tient le vrai réglage. `appliquerReglagesSalon` les
                // écrase dès l'ouverture, et `chargerReglagesCollect` ensuite.
                //
                // ⚠️ Ils restent une SECONDE écriture du défaut, et ils avaient
                // DÉJÀ divergé — deux fois, dans les deux sens. L'écran annonçait
                // douze animes quand `ANIMES_DEFAUT` en vaut dix. C'est la même
                // maladie que la série de BombAnime figée après un retour, et
                // c'est pour ça que le salon dit désormais ses réglages lui-même :
                // ces valeurs-ci ne sont plus qu'un décor de quelques
                // millisecondes. Les garder alignées reste la moindre des choses.
                regleMain: 4,
                regleAnimes: 10,
            },

            // ✅❌ CHOICE — les vrai/faux à deux bords
            // Les valeurs ci-dessous ne sont qu'un décor de quelques
            // millisecondes : `appliquerReglagesSalon` les écrase dès
            // l'ouverture du salon, parce que c'est le SERVEUR qui tient le
            // vrai réglage (`etatNeuf`). Les garder alignées reste la moindre
            // des choses — voir la maladie des défauts écrits deux fois.
            ch: {
                vies: 1,
                duree: 8,
                voirLesAutres: true,
                // Ce qui s'applique VRAIMENT à la manche en cours. Distinct
                // du réglage ci-dessus : le duel final à deux cache les
                // placements sans que l'hôte ait rien demandé.
                caches: false,
                serieFiltre: 'overall',
                barDurees: [5, 8, 12],
                series: [],          // ce que la banque contient, pour le tiroir
                totalBanque: 0,

                enCours: false,
                manche: 0,
                question: null,      // { question, serie, difficulty } — jamais la réponse
                finA: 0,             // échéance fabriquée sur MA montre
                reste: 0,
                _tic: null,
                // Calé UNE FOIS par manche : la jauge coule en CSS, pas au
                // rythme d'un minuteur JavaScript.
                styleJauge: {},

                monCamp: null,       // 'v' | 'f' — une seule fois
                sortie: false,       // l arene s efface avant le podium
                survol: null,        // le bord que la souris vise, pour l effet
                verrou: false,
                joueurs: [],         // ce qu'on dessine dans l'arène
                comptes: { v: 0, f: 0, indecis: 0 },

                revelation: null,    // { bonne, nulle, perdants, proof_url }
                classement: null,    // à la fin
                manchesJouees: 0,

                // ⚠️ Plus de drapeau d'intro : les deux temps de l'ouverture
                // (les joueurs tombent au milieu, puis l'énoncé paraît) sont
                // tenus par le CSS seul — les avatars par leur pose, l'énoncé
                // par la clef de son bloc. Un drapeau qui ne faisait que poser
                // une classe ne relançait rien quand le bloc restait monté.
                // Les minuteries, elles, restent : il faut les annuler.
                _introT: [],
            },

            // 🕵️ CODANIME
            //
            // ⚠️ Presque tout ici est REÇU, jamais déduit. La grille, les
            // votes, les numéros et le seuil viennent du serveur à chaque
            // changement, parce que c'est lui qui décide de ce que ce
            // joueur-là a le droit de voir. Recalculer le seuil dans la page
            // reviendrait à parier sur le nombre d'agents présents, que le
            // client ne connaît pas de façon fiable.
            cod: {
                // Réglages du salon
                // ⚠️ `overall` comme partout : la valeur qui compte vient du
                // serveur, celle-ci n'est que l'affichage d'avant la première
                // réponse.
                series: [],
                dureeIndice: 40,
                chrono: true,
                dureeTour: 90,
                // ⚠️ Le piège est là PAR DÉFAUT : c'est lui qui fait qu'un
                // indice à 4 est un pari et non un calcul. La valeur qui
                // compte est celle du serveur (`appliquerReglagesSalon`) —
                // celle-ci n'est que l'affichage avant la première réponse.
                piege: true,
                // ⚠️ Les noms sont affichés par défaut, comme sur le serveur.
                // La valeur qui compte est la sienne (`appliquerReglagesSalon`) ;
                // celle-ci n'est que l'affichage avant la premiere reponse.
                noms: true,
                equipes: { A: { espion: null, espionNom: null, agents: [], restant: 0 },
                           B: { espion: null, espionNom: null, agents: [], restant: 0 },
                           // 👁️ Les `playerId` mis de côté par l'hôte. À
                           // côté des deux camps, jamais dedans.
                           spectateurs: [] },

                enCours: false,
                phase: 'repos',      // repos | indice | vote | revelation | fini
                tourDe: null,        // 'A' | 'B'
                monEquipe: null,
                jeSuisEspion: false,
                // 👁️ Mis de côté par l'hôte : je vois la grille de l'espion
                // et je ne joue pas. ⚠️ Un champ à part de `jeSuisEspion`,
                // pas une valeur de celui-ci : le rang de l'espion donne un
                // CAMP et un formulaire d'indice, le spectateur n'a ni l'un
                // ni l'autre. Ce qu'ils partagent, c'est seulement la VUE —
                // voir `codVoitTout`.
                jeSuisSpectateur: false,
                grille: [],          // 25 × { i, img, revelee, camp }
                votes: {},           // i -> [playerId]
                // ⚠️ IL Y AVAIT ICI `seuil`, `agentsDuTour` ET `passe` —
                // l'unanimité des agents présents, qui l'on attendait, et qui
                // avait voté « on s'arrête ». Les trois ont disparu avec
                // l'unanimité elle-même : un agent engage seul sur sa propre
                // marque, et le premier Skip rend la main. Le serveur ne les
                // envoie plus.
                // Les coups qu'il reste sur l'indice. ⚠️ `-1` vaut ILLIMITÉ —
                // `Infinity` ne traverse pas JSON, il s'y sérialise en `null`.
                coups: 0,
                indice: null,        // { mot, nombre } — nombre : 0..9, ou -1 pour ∞
                historique: [],
                restant: { A: 0, B: 0 },
                gagnant: null,
                manche: 0,

                // 🗺️ LE PLATEAU, ROUVERT DEPUIS LE PODIUM.
                // ⚠️ Il n'y a RIEN à demander au serveur : `codanime-fin`
                // envoie déjà les vingt-cinq cartes dévoilées (`grille`), et
                // c'est lui qui alimente ce panneau. Ne pas inventer un
                // second message pour ça.
                revoirPlateau: false,

                // ⚠️ Une échéance fabriquée sur MA montre à partir d'un RESTE
                // envoyé par le serveur. Comparer une échéance serveur à
                // Date.now() a déjà coûté une jauge fausse au Rush.
                finA: 0,
                reste: 0,
                _tic: null,
                // ⚠️ La jauge se dessine toute seule : une transition CSS
                // unique, de `pc` % à zéro en `ms` millisecondes. Redessinée
                // par le minuteur, elle avançait par à-coups de 250 ms.
                jauge: { pc: 0, ms: 0 },
                // ⚠️ La durée de RÉFÉRENCE de la jauge, qui change avec la
                // phase : trente secondes pour l'indice, jusqu'à cent
                // quatre-vingts pour le vote. Diviser toujours par la durée du
                // tour remplissait la jauge de travers dans l'une des deux.
                dureePhase: 90,

                // L'entrée du plateau. ⚠️ Posé au DÉPART de la manche et au
                // retour d'un rafraîchissement, jamais à chaque état : l'état
                // arrive à chaque clic, et les vingt-cinq cartes auraient
                // rejoué leur arrivée sous le doigt.
                intro: false,
                _introT: null,

                // L'arrivée de l'indice : il paraît grand au milieu du plateau
                // puis descend se ranger dans le pied. ⚠️ `saut` est la
                // distance MESURÉE entre les deux places, en pixels — elle
                // dépend de la hauteur des cartes, donc de l'écran, et ne peut
                // pas s'écrire en dur dans le CSS.
                arrive: false,
                saut: 0,
                _arriveT: null,

                // ⚠️ Le masque des cartes adverses est PUREMENT LOCAL : il ne
                // part sur aucune socket, personne d'autre ne le voit, et il
                // ne touche rien d'autre que l'affichage de mes propres
                // cartes. C'est un confort de lecture pour l'espion.
                masquerAdverses: false,

                // ⚠️ LES DEUX CAMPS, SUR DEMANDE, ET SUR TÉLÉPHONE SEULEMENT.
                // Les deux rangs encadrent le plateau sur un écran large ;
                // sous 640 px ils disparaissent, parce que deux colonnes de
                // portraits ne laisseraient que 44 px à chaque carte. On ne
                // pouvait donc plus savoir qui joue avec qui, ni qui a déjà
                // marqué quelque chose. Ce drapeau les rappelle par-dessus le
                // plateau, le temps d'un coup d'œil.
                // Purement local, comme le masque : rien ne part sur la socket.
                voirCamps: false,

                // ⚠️ L'HISTORIQUE SUIT LE MÊME CHEMIN, et pour la même raison.
                // Il vivait en bande au bas de l'écran : cinq annonces y
                // tenaient, les autres s'éteignaient, et il mangeait le coin
                // du bouton de sortie. En panneau il les montre TOUTES, avec
                // le nom de l'espion que la bande devait couper.
                // ⚠️ Les deux panneaux s'excluent : deux voiles pleins écran
                // l'un sur l'autre, on ne sait plus lequel on referme.
                voirHisto: false,

                // Les règles, à la demande. ⚠️ `reglesVues` fait battre le
                // bouton tant que personne ne l'a remarqué : une manche qui
                // démarre ne dit nulle part où sont les règles, et personne ne
                // cherche un bouton dont il ignore l'existence. Un survol
                // suffit à le faire taire — inutile d'ouvrir le panneau.
                regles: false,
                reglesVues: false,

                // Ce que l'espion s'apprête à annoncer : son mot et son nombre.
                // ⚠️ Le mot est TAPÉ et non dit à la voix — l'oral fermait le
                // mode à tout salon sans vocal, c'est-à-dire à la moitié d'un
                // public Twitch ou TikTok.
                saisieMot: '',
                saisieNombre: 1,
                // ⚠️ Un refus ne se DIT plus, il se VOIT : on retient la
                // carte refusée, elle tremble, et c'est tout. Le texte qui
                // vivait ici expliquait une règle que les marques posées
                // disent déjà.
                sortie: false,       // le plateau s'efface avant le podium
                _sortieT: null,
                refusee: null,       // l'index de la dernière carte refusée
                presse: null,        // la carte qu'on vient d'enfoncer
                survol: null,        // la carte que la souris vise, pour son nom
                _visee: null,        // la carte qu'on vient de cliquer
                _refusT: null,
                _presseT: null,
                derniereCarte: null, // { i, issue } — pour l'animation du retournement
            },

            // Le glisser-déposer de la composition : qui l'on traîne, et
            // au-dessus de quel camp on survole.
            codDrag: null,
            codSurvol: null,

            asc: {
                etages: 15,          // réglage du salon
                timer: 30,           // secondes par étage
                barEtages: [10, 15, 20],
                barTimers: [20, 30, 45],
                enCours: false,
                decompte: 0,         // avant le départ
                etage: 0,            // l'étage où j'en suis
                total: 15,
                data: null,          // le contenu de l'étage courant
                finA: 0,             // échéance de l'étage, en ms epoch (horloge SERVEUR)
                reste: 0,
                progres: [],         // où en sont les autres
                fini: false,
                _tic: null,

                // Anagramme : les lettres posées, celles qui restent en réserve,
                // et celles que le serveur a déjà déclarées bien placées.
                styleJauge: {},   // calculé à l'arrivée sur l'étage, figé ensuite

                // Les trois épreuves à portraits partagent le même vocabulaire :
                // ce qui est trouvé, ce qui vient d'être raté, et où l'on en est.
                trouves: [],     // identifiants déjà validés (guess, intruder)
                saisies: {},     // le nom tapé sous chaque portrait (guess)
                noms: {},        // le nom trouvé, tamponné sur le portrait
                faux: null,      // le portrait qui vient d'être raté, le temps du flash
                cible: null,     // ce qu'il faut cliquer maintenant (target, oeil)
                avance: 0,       // combien de cibles d'affilée (target, oeil)

                // 🧠 L'Œil. La phase mène la séquence : on montre, on fait
                // clignoter, puis on retourne. Les commandes ne s'ouvrent
                // qu'à « cache » — avant, elles laisseraient répondre sans
                // avoir rien retenu, les visages étant encore à l'écran.
                oeilPhase: 'entree',   // entree | montre | clignote | cache
                oeilVues: [],          // les places déjà retournées, face visible

                // L'ampoule de « Devine le perso » : sa charge, si elle a
                // servi, et l'instant où toutes éclatent
                jokerCharge: 0,
                jokerUse: false,
                jokerCasse: false,

                // La tour, repliée en pastille sur téléphone
                tour: false,

                // 📖 LA RELECTURE DE LA TOUR, après la partie.
                // ⚠️ Elle vit ICI et non dans `gameEndData`, parce qu'elle
                // arrive par un autre message que la fin de partie et que
                // rien ne garantit lequel des deux passe le premier. Rangée
                // là, elle attend son écran sans se perdre.
                // ⚠️ Un spectateur n'en reçoit aucune — il n'a rien grimpé —
                // et c'est `relEtages.length` qui décide d'afficher le
                // bouton, jamais le mode de jeu.
                relOuverte: false,     // le panneau est-il déplié
                relEtages: [],         // les étages, du premier au dernier
                relResultats: {},      // indice d'étage → trouvé (vrai/faux)
                relArrete: 0,          // l'étage où je me suis arrêté
                relRatesSeuls: false,  // le filtre « ce que j'ai raté »
                relOuvert: null,       // le palier déplié, par son numéro

                // Ordre : la suite en cours, et l'arc qu'on déplace
                rang: [],
                enAttente: [],
                prise: null,
                survol: null,

                // Liaison : ce qui est relié, et le fil qu'on tire — d'où il
                // part, où il est rendu, et la borne qu'il accrochera si on lâche
                liens: {},
                fil: null,
                filVise: null,
                mauvais: [],
                traits: [],      // les courbes tracées entre les deux colonnes
                bloqueA: 0,      // échéance de la pénalité, décidée par le serveur

                reussi: false,   // l'étage vient de tomber : tout s'allume en vert

                fentes: [],
                reserve: [],
                figees: [],
                secousse: false,

                // Wordle : les essais passés avec leurs couleurs, et celui en cours
                essais: [],
                mot: '',
            },

            // 🌊 DIVE — l etat du salon, puis celui de la plongee en cours.
            //
            // ⚠️ Les cinq premiers champs sont des REGLAGES D HOTE : ils
            // arrivent par `dive-config` (Object.assign), exactement comme
            // ceux de Rush. Tout ce qui appartient a la manche porte donc un
            // autre nom — meme piege que `jokers` / `jokersRestants` chez
            // Rush, ou un nom commun ferait ecraser le compte par le reglage.
            dive: {
                decor: 'ocean',        // ocean | gouffre | cosmos | abime
                questions: 15,
                difficulte: 'normal',  // normal | difficile
                souffle: 20,           // le depart ; il se reduit a chaque palier franchi
                familles: ['persos', 'oeuvres', 'industrie'],
                // Le rythme du salon. `true` : une question pour tous, et les
                // metres se partagent. `false` (melee) : chacun a son rythme
                // dans la meme suite, sans partage. Voir server-dive.js.
                tourParTour: false,   // la melee par defaut depuis le 3 dec. 2026
                // La plongee sans fond : pas de nombre de questions, deux
                // vies, et le record pour seul score. Pas d xp.
                sansFond: false,
                // 🏁 Le compte à rebours final (réglage, oui par défaut) : en
                // mêlée, quand la moitié a fini, les autres ont une minute.
                finale: true,
                // 🔁 Les réponses déjà dites, acceptées ou non (oui par défaut).
                redites: true,
                // … et ce qu'il en reste dans CETTE manche. ⚠️ Des noms à part
                // du réglage, pour la raison dite plus haut (Object.assign).
                finaleFin: 0,
                finaleTotal: 60000,
                finaleSec: 0,
                vies: 2,
                // La bulle en train d eclater (1 ou 2), 0 quand aucune. Elle
                // remplace le « −1 vie » ecrit : voir `diveEclater`.
                eclat: 0,
                // ⚠️ COMBIEN ONT DEJA POSE LEUR REPONSE, et sur combien. Deux
                // chiffres, et rien d autre : ni les noms, ni les reponses.
                // Tour par tour seulement — en melee personne n est sur la
                // meme question, le compte ne voudrait rien dire.
                poses: 0,
                sur: 0,
                // Le bouton « Terminer la plongee » de l hote, pendant son
                // aller-retour : il ne doit pas partir deux fois.
                finBusy: false,

                // ── La manche ──
                // `profondeur` est CELLE DU JOUEUR : chacun son pion, c est la
                // regle tranchee le 1er decembre 2026. Le classement se lit
                // dans `plongeurs`, que le serveur renvoie trie.
                profondeur: 0,
                record: 0,
                numero: 0,
                texte: '',
                famille: '',
                // Le chrono est tenu PAR LE CLIENT entre deux messages : le
                // serveur annonce une echeance, l ecran la decompte. Sinon il
                // faudrait un message par seconde et par joueur.
                finA: 0,
                reste: 0,
                // L echeance du devoilement et ce qu il en reste, en
                // secondes : le plafond au-dela duquel on passe a la
                // question suivante meme si quelqu un n a pas clique.
                finReveil: 0,
                resteReveil: 0,
                part: 1,               // la fraction de souffle visee par la barre
                // ⚠️ La DUREE de la transition CSS de la barre, en secondes.
                // C est elle qui rend le timer fluide : le JS pose la cible
                // une fois, le navigateur interpole. Voir home-dive.css.
                glisse: '0s',
                jattends: false,       // j ai clique « suivante », j attends les autres
                // Melee seulement : j ai fini mes questions, les autres non.
                fini: false,
                finClassement: [],
                zone: '',
                couleurZone: '#7fe3ff',
                saisie: '',
                maRep: '',             // la reponse posee, montree en grand pendant l attente
                fb: '',
                fbType: '',
                secoue: false,
                aRepondu: false,
                plongeurs: [],
                // ⚠️ Ce que le joueur a deja donne DANS LA PARTIE. Sert a lui
                // dire « tu l as deja citee » avant d envoyer au serveur, qui
                // refuserait de toute facon : un aller-retour en moins quand le
                // souffle se compte en secondes.
                donnees: [],
                // Le reveil de fin de question : qui a repondu quoi, et combien
                // se sont partage la reponse. Vide pendant la saisie.
                reveil: null,
                // La relecture de fin : une ligne par question, avec ce
                // qu on a repondu et ou ca nous a menes.
                relecture: [],
                galOuverte: false,
            },

            // ⚔️ CLASH — l etat d un duel, et rien d autre.
            //
            // ⚠️ `gauche.valeur` ET `droite.valeur` VALENT `null` TANT QUE LE
            // JOUEUR N A PAS CHOISI, et ce n est pas un defaut d affichage :
            // le serveur ne les envoie pas. Les remplir ici d une valeur
            // devinee, meme pour faire joli, remettrait la reponse dans la
            // page. Voir `carteVisible` dans server-clash.js.
            clash: {
                // ── les deux reglages d hote, qui arrivent par `clash-config` ──
                // ⚠️ MEME PIEGE QUE CHEZ RUSH ET DIVE : tout ce qui appartient
                // a la manche porte un AUTRE nom que ces deux-la, sinon un
                // `Object.assign` du reglage ecraserait l etat du duel.
                // ⚠️ `nouveaux` par defaut : voir `etatNeuf` dans
                // server-clash.js, « le gagnant reste » se fige sur le perso
                // le plus aime et le duel n a plus de question.
                sousMode: 'nouveaux',   // nouveaux | reste
                // ⚠️ « Montee » et pas « Difficulte » : le reglage ne dit pas
                // si c est dur, il dit si ca DEVIENT dur au fil de la serie.
                montee: true,
                // 🎯 L AXE COMPARE, et la liste des axes. Meme raison que
                // `filtres` juste en dessous : la liste part VIDE et ne se
                // remplit que par le serveur.
                theme: 'fans',
                themes: [],
                // ⚠️ LE MOT SOUS LE NOMBRE VIENT DU SERVEUR. Il etait ecrit
                // en dur dans le gabarit (« favoris ») : un second axe
                // sortait donc ses episodes sous le mot du premier. Le defaut
                // n est la que pour le temps d avant `clash-game-started`.
                unite: 'FAVORIS',
                // ⚠️ ET LA QUESTION DU HAUT, pour la meme raison exactement.
                // Ecrite en dur dans le gabarit, l axe des episodes demandait
                // « Qui est le plus populaire ? » au-dessus de deux series
                // qu on compare en LONGUEUR — une question fausse a l ecran,
                // qu aucun test ne lit.
                question: 'Qui est le plus populaire ?',
                // 🔍 Le filtre joue, et LA LISTE de ce qui existe.
                // ⚠️ `filtres` part VIDE et ne se remplit que par le serveur :
                // recopier les filtres ici en ferait deux listes a tenir
                // d accord, et le compte de personnages de chacune serait
                // faux des le prochain ajout au casting.
                filtre: 'tout',
                filtres: [],
                gauche: null,
                droite: null,
                serie: 0,
                record: 0,
                // `tour` ne sert qu a la cle du v-for : l incrementer force Vue
                // a REFAIRE les deux camps au lieu de les recycler, ce qui
                // rejoue les animations d arrivee. Sans lui, la carte suivante
                // apparaissait sans zoom, parce que le noeud n avait pas bouge.
                tour: 0,
                // ⚠️ UNE ARRIVEE PAR CAMP, pas une pour les deux. En « le
                // gagnant reste », la carte de gauche n a pas disparu : la
                // faire reapparaitre en zoom ferait clignoter un personnage
                // qui etait deja la. Le serveur dit lequel est neuf (`gardee`).
                anime: { g: false, d: false },
                attend: false,     // on a repondu, on regarde le resultat
                // ⚠️ `rupture` N EST PAS UNE FIN DE PARTIE, c est un marqueur
                // d une seconde sur le compteur. L Arene ne s arrete jamais :
                // une serie ratee en relance une tout de suite. L ecran de fin
                // avec son bouton « Rejouer » est retire depuis le 5 dec. 2026.
                rupture: false,
                // Le bond du chiffre quand il monte. Deux drapeaux et pas un :
                // le record ne tombe que lorsqu on depasse son meilleur, il a
                // droit a un bond plus fort que la serie.
                pulseSerie: false,
                pulseRecord: false,
                choisi: null,      // 'g' | 'd' — le camp clique
                gagnant: null,     // 'g' | 'd' — celui qui vaut le plus
                casse: null,       // 'g' | 'd' — celui qui part en poussiere
                boite: null,       // position du calque des morceaux
                // Le nombre AFFICHE pendant qu il monte, cote par cote. Il
                // part de zero et rejoint la vraie valeur en 1 100 ms.
                montre: { g: 0, d: 0 },
            },
            // Les quatre mondes de Dive. Memes profondeurs, memes paliers : seuls
            // le fond, les strates et leurs noms changent. Les cles sont celles
            // du prototype, a une pres — `grotte` y portait deja le nom
            // « Gouffre » et `encre` le nom « Abime » ; on garde les noms et on
            // aligne les cles dessus, pour ne pas avoir a traduire dans les deux
            // sens a chaque lecture.
            decorsDive: Object.freeze([
                { id: 'ocean', nom: 'Océan' },
                { id: 'gouffre', nom: 'Gouffre' },
                { id: 'cosmos', nom: 'Cosmos' },
                { id: 'abime', nom: 'Abîme' },
            ]),
            famillesDive: Object.freeze([
                { id: 'persos', nom: 'Persos' },
                { id: 'oeuvres', nom: 'Œuvres' },
                { id: 'industrie', nom: 'Industrie' },
            ]),

            rush: {
                duree: 60,
                limite: 8,          // secondes par portrait, 0 = sans limite
                filtre: 'overall',
                multiplicateur: false, // le réglage du salon
                mult: 1,            // le multiplicateur en cours, 1 = aucun
                // ⚠️ DEUX champs, et surtout pas un seul : `jokers` est le
                // RÉGLAGE du salon (affiche-t-on les ampoules ?), tandis que
                // `jokersRestants` est ce qu'il reste à CE joueur dans la
                // manche. Le premier arrive par `rush-config`, qui fait un
                // Object.assign — un nom commun et le réglage écraserait le
                // compte, rallumant les ampoules sans rien dire.
                jokers: true,
                jokersRestants: 0,
                // Le total vient du serveur : il dessine les douilles, celles
                // déjà brûlées comprises. Zéro tant qu'aucune manche n'a
                // commencé, donc rien à l'écran.
                jokersTotal: 0,
                jokerCasse: -1,     // l'index de l'ampoule qui éclate, le temps de l'animation
                _jokerT: null,
                sequencePartagee: true,
                filtres: [],        // annoncés par le serveur avec leur effectif
                portrait: null,     // { img, anime, position }
                texte: '',
                serie: 0,
                record: 0,
                classement: [],
                reste: 0,           // secondes restantes, décomptées localement
                limiteA: 0,         // échéance du portrait courant, en ms epoch
                flash: null,        // 'juste' | 'passe', le temps de l'animation
                topMasque: false,
                fini: false,
                // 🖼️ LA GALERIE DE FIN — les portraits qui ont défilé devant
                // CE joueur, avec leur nom. Elle arrive par `rush-galerie`,
                // juste après la fin de manche, et joueur par joueur : chacun
                // avance dans sa propre séquence, personne n'a vu les mêmes.
                galerie: [],
                galOuverte: false,
                pulse: false,       // le battement du compteur, le temps d'une frappe
                intro: null,        // 'centre' puis 'vol', le temps de la chorégraphie d'entrée
                _tic: null,
                _flashT: null,

                // 🥊 LE HUD DE COMBAT — repris du prototype « C · Combo ».
                //
                // ⚠️ CES QUATRE CHAMPS SONT DES CLEFS, pas des drapeaux. Vue
                // ne rejoue pas une animation CSS sur un élément qu'il garde :
                // il faut lui en donner un NOUVEAU. Chaque effet s'incrémente
                // donc, et le `:key` du gabarit fait le reste — un drapeau
                // booléen ne rejouait rien à la deuxième bonne réponse.
                tranche: 0,         // la coupe en deux de la carte, sur une trouvaille
                eclats: 0,          // l'éclatement de la carte, sur un raté
                plus: 0,            // le « +1 » qui s'envole
                eclair: 0,          // le flash blanc

                secousse: false,    // la secousse de l'écran
                // 📉 LE COMPTE AFFICHÉ, qui n'est pas `serie`. Sur une casse,
                // le serveur envoie la série déjà remise à zéro dans le même
                // message que le portrait suivant : sans ce second compte, le
                // chiffre tomberait d'un coup et il n'y aurait rien à voir
                // dégringoler. Il rattrape `serie` en six pas.
                afficheSerie: 0,
                _chute: null,
                _hudT: [],          // tous les minuteurs du HUD, pour les couper d'un coup
                _lignes: null,      // la boucle des lignes de vitesse
                _intensite: 0,      // l'intensité courante des lignes, lissée
                // L'adresse du portrait QUI PART : la coupe et l'éclatement se
                // jouent dessus, et `portrait` porte déjà le suivant.
                _dernierImg: null,
            },

            // 🆕 v2 — Accueil : choix du mode, création / jointure de salon
            modes: [
                // `plain: true` = illustration sans fond transparent : elle est alors
                // cadrée dans le panneau au lieu de flotter comme un personnage détouré.
                // ⚠️ `kj`, `coul`, `dx` et `sh` VIENNENT DE L ECRAN DES MODES, pas
                // des cartes de l ancien accueil. Le kanji et la couleur sont
                // repris par la bandelette, le filet du haut de la scene, la
                // lueur du fond, l etiquette, le trait, le kanji geant, les
                // libelles de faits et le bouton : l or reste la couleur du
                // SITE, la couleur du mode est celle de l ecran.
                // `dx` / `sh` recadrent l illustration mode par mode — les sept
                // ne sont pas cadrees pareil, un decalage unique en rapprocherait
                // quatre du texte et en pousserait trois dans le vide.
                { id: 'classic',   name: 'Classique', kind: 'Solo / Équipe', min: String(MIN_CLASSIQUE), max: '∞',  img: 'kenshin2.webp',
                  kj: '戦', coul: '#ffd24a', dx: 'calc(9% + 3.5rem)',
                  desc: "Quiz de culture anime/manga général. En solo ou par équipe, mode vie ou point disponible, temps limité et filtres variés disponibles." },
                { id: 'bombanime', name: 'BombAnime', kind: 'Solo',   min: '1', max: '15', img: 'lambo3.webp',
                  kj: '爆', coul: '#4ade80', dx: 'calc(8% + 3.5rem)',
                  desc: "Le jeu de la bombe, version anime. Chaque joueur cite un personnage d'une série donnée avant que la bombe n'explose sur lui. Le dernier survivant l'emporte." },
                // ⚠️ `min: '1'` pour Rush et Ascension, et ce n'est pas un
                // assouplissement : le serveur les ouvrait DÉJÀ à un joueur
                // (RUSH_CONFIG.MIN_PLAYERS vaut 1, et l'Ascension est le seul
                // mode conçu pour se jouer seul). La carte annonçait deux :
                // elle décourageait une partie que le jeu acceptait.
                { id: 'rush',      name: 'Rush',      kind: 'Solo',   min: '1', max: '∞',  img: 'nagi.webp',
                  kj: '疾', coul: '#ffffff', dx: 'calc(4% + 3.5rem)',
                  desc: "Une suite de personnages s'affiche à l'écran, l'un après l'autre. Le joueur avec la plus longue série de personnages reconnus l'emporte." },
                { id: 'ascension', name: 'Ascension', kind: 'Solo',   min: '1', max: '∞',  img: 'esdeath.webp',
                  kj: '登', coul: '#7fb4ff', dx: '4%', sh: '93%',
                  desc: "Une tour à gravir étage par étage. Chaque étage est une épreuve différente. Le premier arrivé au sommet l'emporte." },
                { id: 'collect',   name: 'Collect',   kind: 'Solo',   min: '2', max: '5',  img: 'sora.webp',
                  kj: '集', coul: '#c3c9d4', sh: '92%',
                  desc: "Jeu de cartes à plusieurs. Chacun doit réunir des personnages d'un même anime avant les autres et les poser au milieu de la table." },
                // 🕵️ Le PREMIER mode purement par équipe du site — d'où le
                // « Équipe » tout court, là où le Classique annonce
                // « Solo / Équipe » parce qu'il bascule entre les deux.
                //
                // ⚠️ Le plancher de 4 n'est pas cosmétique : il faut un espion
                // ET un agent de chaque côté, sinon personne ne peut voter.
                // Le serveur refuse d'ailleurs de démarrer en dessous.
                // Le plafond de 8 vient des rôles : 2 espions + 3 agents par
                // camp. Au-delà, on resterait spectateur.
                // ⚠️ LE NOM CHANGE À CHAQUE NOUVELLE ILLUSTRATION — on en est
                // à `ranpo3` —, jamais un remplacement sur place : src/img
                // est servi avec sept jours de cache, et un fichier réécrit
                // sous le même nom resterait l'ancien chez les joueurs.
                //
                // ⚠️ Et deux choses à savoir avant de déposer la suivante.
                // D'abord elle se RECADRE sur sa boîte alpha : la première
                // version portait 25 % de vide transparent sur les côtés, ce
                // qui la rendait large et faisait mordre sa borne de largeur
                // bien avant sa hauteur — elle paraissait deux fois plus
                // petite que ses voisines. Ensuite son RAPPORT décide des
                // réglages : à 1,164, celle-ci est plus large que la
                // précédente (1,026), il a donc fallu rouvrir `max-width`
                // puis la reculer, parce qu'elle porte des braises jusque
                // dans son bord gauche — là où Mitsuri n'a que du vide — et
                // qu'elles passaient sur la description.
                // ⚠️ OUVERT AU PUBLIC LE 7 NOVEMBRE 2026. Il a vécu en
                // `!EN_LOCAL` le temps d'être fini — jouable à la maison,
                // « bientôt » en ligne. Ce qui a levé la mesure : une partie
                // à six jouée pour de vrai, et le réglage « série ».
                // Choice, lui, reste à `true` : il attend des énoncés, pas du
                // code, et on n'a rien à y éprouver en local pour l'instant.
                { id: 'codanime',  name: 'Codanime',  kind: 'Équipe', min: '4', max: '8',  img: 'ranpo3.webp',
                  // ⚠️ `dx` EST UN `right`, DONC L AUGMENTER POUSSE VERS LA
                  // GAUCHE (voir `.sm-art` dans la feuille). Le `calc` garde
                  // les 4 % d origine — qui suivent la largeur de la scene —
                  // et y ajoute un ecart fixe de 2rem, qui lui n en depend
                  // pas : c est ce qu Adem a demande le 3 decembre 2026.
                  kj: '密', coul: '#bf8a5f', dx: 'calc(4% + 2rem)',
                  desc: "L'espion de chaque camp fait deviner les personnages de sa couleur à ses coéquipiers avec des indices. Le premier camp à faire deviner tous ses personnages remporte la partie." },
                // Cette description est un COUPLET : ses retours à la ligne sont
                // écrits dans la donnée et rendus tels quels, grâce au
                // « white-space: pre-line » posé sur le paragraphe. Aucune de ses
                // quatre lignes n'atteint la largeur du bloc, le couplet tient donc
                // en quatre lignes exactement — soit la hauteur déjà réservée plus
                // haut pour que le titre ne bouge pas d'un mode à l'autre.
                // ⚠️ L'image porte le nom du PERSONNAGE, jamais celui du mode.
                // `src/img` est servi avec sept jours de cache, et c'est permis
                // parce qu'« une image ne change pas sans changer de nom ».
                // Un « choice.webp » remplacé sur place casse cette promesse :
                // le navigateur garde l'ancien personnage une semaine, et un
                // rafraîchissement forcé n'y suffit pas toujours. En changeant
                // de personnage on change de fichier, donc d'adresse, et le
                // cache tombe tout seul — comme chez les autres cartes.
                // ⚠️ `soon` EN LIGNE SEULEMENT, le temps d'étoffer la banque de
                // vrai/faux. Le mode est fini et joué de bout en bout ; ce qui
                // lui manque, ce sont des énoncés. Un seul drapeau fait tout :
                // le badge « soon » dans la liste, le bouton verrouillé en
                // « Bientôt disponible », et le portrait réduit à une
                // SILHOUETTE NOIRE — on ne doit même pas savoir qui c'est.
                // En local il vaut faux : le mode est ouvert et l'image rend
                // en couleur, sans rien avoir à défaire pour jouer.
                // ⚠️ PAS DE `desc` TANT QU'IL EST « soon », et c'est volontaire :
                // la carte cache déjà son portrait derrière une silhouette noire,
                // et l'annonce de l'accueil tait son nom. Décrire la règle en
                // toutes lettres juste en dessous défaisait les deux. Le gabarit
                // porte un `v-if` sur `desc` — sans elle le paragraphe n'existe
                // pas, il ne laisse pas un trou. À réécrire le jour de
                // l'ouverture, en même temps qu'on retire le drapeau.
                // ⚠️ CHOICE EST RETIRE DE LA LISTE, PAS SUPPRIME — decembre 2026,
                // « pour l instant ». Le mode reste ENTIER partout ailleurs :
                // `choice` figure toujours dans MODES_CONNUS, ses reglages de
                // salon, ses routes et son ecran de jeu sont intacts. Seule sa
                // carte ne s affiche plus. Pour le remettre : decommenter ces
                // deux lignes, rien d autre.
                //
                // ⚠️ CE RETRAIT DEPLACE LA BANNIERE DE L ACCUEIL, qui prenait
                // le PREMIER mode marque `soon`. Depuis l ouverture de Dive
                // (4 decembre 2026) plus aucun mode marque `soon` n est une
                // promesse immediate : c est Clash qui tient ce role, et c est
                // `nouveau` sur Dive qui passe devant — voir `modeAVenir`. La
                // banniere porte un `v-if`, elle disparait d elle-meme le jour
                // ou il n y a plus ni nouveaute ni promesse.
                //
                // { id: 'choice',    name: 'Choice',    kind: 'Solo',   min: '2', max: '∞',  img: 'mitsuri3.webp', soon: true,
                //   kj: '択', coul: '#f472b6' },
                // 🌊 DIVE — « plus la reponse est rare, plus on descend ». Sept
                // questions ouvertes ; une reponse que personne d autre n a trouvee
                // fait plonger loin, une evidence rapporte des miettes.
                //
                // ⚠️ OUVERT EN PRODUCTION LE 4 DECEMBRE 2026. Il a porte
                // `soon: !EN_LOCAL` jusque-la — jouable a la maison, « bientot »
                // en ligne, comme Codanime avant son ouverture. Le drapeau est
                // retire, il n en reste rien a defaire.
                // ⚠️ `nouveau` RESTE, LUI, et c est un drapeau different : il
                // n a jamais rien verrouille, il ne fait qu occuper la
                // bandelette de l accueil. A retirer quand Dive cessera d etre
                // une nouveaute — disons un mois, soit debut janvier 2027.
                //
                // 💧 AQUA (KonoSuba), deesse de l eau. Son bleu et ses bulles
                // repondent au cyan de la carte sans qu on ait eu a le choisir
                // pour elle.
                //
                // ⚠️ LE FICHIER S APPELLE `aqua.webp`, PAS « dive » — regle du
                // depot : une image porte le nom de son PERSONNAGE. src/img est
                // servi avec sept jours de cache, et c est permis parce qu une
                // image ne change pas sans changer de nom. Un « dive.webp »
                // remplace sur place laisserait l ancien portrait une semaine.
                // Le depot d origine (`dive2.png`, 2 Mo) reste a cote, non suivi.
                //
                // ⚠️ ELLE A ETE RECADREE SUR SA BOITE ALPHA avant conversion :
                // le PNG portait 18,9 % de vide transparent DE CHAQUE COTE. Sans
                // ce recadrage elle aurait mordu sa borne de largeur bien avant
                // sa hauteur et paru deux fois plus petite que ses voisines —
                // c est exactement ce qui etait arrive a la premiere version de
                // Codanime. Recette : crop 1493x1742+454+33, puis hauteur 1400
                // comme les six autres, libwebp qualite 80, `yuva420p` pour
                // garder la transparence. 207 Ko, soit le poids de ranpo3.
                //
                // Son rapport est de 0,857 : c est la plus HAUTE et la plus
                // ETROITE des sept (sebastian 1,00 · nagi 1,04 · ranpo3 1,16 ·
                // esdeath 1,26).
                //
                // ⚠️ `dx` EST UNE DISTANCE DEPUIS LA DROITE (`.sm-art` se pose
                // par `right: var(--dx)`), donc l AUGMENTER pousse vers la
                // GAUCHE. Sans valeur elle tombe sur le defaut -1 % et se colle
                // au bord du panneau, en depassant meme de onze pixels.
                //
                // ⚠️ ET C EST LA SEULE DES SEPT EN `calc()`, PAS EN POURCENTAGE
                // SIMPLE. Raison : le reperage visé est la TETE d Aqua, pas le
                // centre de l illustration — elle est a 63 % de la largeur du
                // fichier, les bulles et la chevelure occupant toute la moitie
                // gauche. Or l image garde une largeur FIXE (747 px : sa hauteur
                // vaut celle du panneau, son rapport 0,857), pendant que le
                // panneau, lui, s elargit avec la fenetre. Un pourcentage seul
                // demandait donc 31,4 % a 1920 px et 25,4 % a 1600 — deux
                // valeurs inconciliables, et celle de 1920 faisait entrer
                // l illustration dans le texte a 1600.
                //
                // La formule tient aux deux. En posant la tete a 48,5 % du
                // panneau (le point qu il a marque en rouge le 2 dec. 2026) :
                //   right = 0,515 x largeurPanneau - (1 - 0,63) x 747
                //         = 51,5 % - 276 px
                // Verifie par le rendu a 1600 ET a 1920.
                // ⚠️ Le terme est ensuite passe de 276 a 311 px, sur sa
                // demande (« decale legerement Aqua sur la droite ») : trente-
                // cinq pixels de retour vers la droite, a toutes les largeurs
                // puisque la constante est en pixels. Ne pas « corriger » ce
                // 311 en le ramenant au calcul theorique, c est un reglage a
                // l oeil pose par-dessus.
                // ⚠️ Le terme en pixels suppose la hauteur de panneau usuelle
                // (871 px, d ou les 747 de large). Sur une fenetre tres basse
                // l image retrecit et le decalage derive un peu : a reprendre
                // si le cadrage parait faux en plein ecran 16:10.
                //
                // ⚠️ Et la `desc` RESTE, contrairement a Choice. Choice la cache
                // pour garder son sujet secret ; Dive n a rien a cacher, et une
                // annonce « bientot » qui dit la regle donne envie d y revenir.
                //
                // Le cyan ne sert a aucun autre mode. Il frole le bleu clair
                // d Ascension (#7fb4ff) sans s y confondre ; si les deux cartes
                // se repondent trop une fois cote a cote, l alternative est un
                // violet abyssal (#8b5cf6), libre lui aussi.
                // ⚠️ LE VERROU EST TOMBE LE 4 DECEMBRE 2026. Il restait
                // `soon: !EN_LOCAL` ici ; la carte etait grisee en ligne avec
                // « Bientot disponible », et Adem l a vue ainsi juste apres le
                // deploiement. Il n y a plus que `nouveau`, qui ne verrouille
                // rien et ne fait qu occuper la bandelette de l accueil.
                // ⚠️ 30 ET PAS « ∞ », depuis le 4 decembre 2026 : Dive est le
                // premier mode a avoir un vrai plafond, et la carte doit tenir
                // la promesse que la porte tiendra. Voir `plafondDuSalon` et
                // `colonnes` — ce n est pas le moteur qui borne, c est la
                // largeur de l eau.
                // ⚠️ `nouveau` REMPLACE `annonce` SUR LA BANDELETTE : elle ne
                // promet plus, elle annonce une sortie et elle se clique.
                // Les deux drapeaux se retirent le jour ou Dive cesse d etre
                // une nouveaute — disons un mois.
                { id: 'dive',      name: 'Dive',      kind: 'Solo',   min: '1', max: '30', img: 'aqua.webp',
                  nouveau: true,
                  kj: '深', coul: '#22d3ee', dx: 'calc(51.5% - 311px - 2rem)',
                  // ⚠️ `accroche` NE SERT QU A LA BANNIERE DE L ACCUEIL, pas
                  // a la carte — celle-ci a deja `desc`, qui explique la
                  // regle en trois phrases. Ici il faut UNE phrase qui donne
                  // envie sans rien apprendre : la banniere se lit en
                  // passant, entre le code de salon et le pied de page.
                  // Celle-ci dit le mode entier en huit mots.
                  accroche: 'Plus ta réponse est rare, plus tu descends.',
                  // ⚠️ TROIS PHRASES, ET PLUS UN MOT SUR LE PARTAGE — reecrite
                  // sur la demande d Adem le 4 decembre 2026. L ancienne
                  // decrivait le partage des metres ; il n est plus la regle
                  // par defaut depuis que le salon demarre en melee, et une
                  // carte qui annonce une regle qu on ne jouera pas est pire
                  // qu une carte avare.
                  // ⚠️ C est la REPONSE qui est rare, pas la question — la
                  // note d Adem disait « question », mais c est la reponse
                  // donnee qui est cotee, et la confusion se paierait au
                  // premier tour de jeu.
                  desc: "Chacun propose sa réponse à la question. Plus elle est rare, plus on descend profond. Le plus profond l'emporte." },
                // ⚠️ LE HUITIEME MODE, ET C EST LUI QUE LA BANNIERE ANNONCE
                // DESORMAIS — `annonce` est passe de Dive a lui le 3 decembre
                // 2026, parce que Dive sort et qu une banniere « prochain
                // mode » qui montre le mode qu on vient d ouvrir ne promet
                // plus rien.
                //
                // ⚠️ « Clash », choisi par Adem le 3 decembre 2026 parmi six
                // propositions. Et PAS D IMAGE, volontairement : la
                // silhouette d un personnage dirait de quelle serie parle le
                // mode, or il les prend toutes. Le kanji et le nom suffisent.
                //
                // ⚠️ 比 PARCE QUE C EST DEJA LE LOGO DU PROTOTYPE, et il veut
                // dire « comparer ».
                //
                // ⚠️ LA DESCRIPTION NE PROMET PLUS QUE LES FANS — resserrée le
                // 5 décembre 2026, sur la décision d'Adem de n'ouvrir que les
                // duels de personnages. L'ancienne annonçait aussi « le plus de
                // centimètres » et « le plus d'openings » : deux thèmes qui
                // n'existeront pas au lancement, et la carte de Dive porte déjà
                // la leçon quinze lignes plus haut — une carte qui annonce une
                // règle qu'on ne jouera pas est pire qu'une carte avare. Les
                // tailles sont « indicatives » et les vues d'openings étaient
                // inventées dans le prototype ; les favoris, eux, sont mesurés.
                // Elles reviendront dans la phrase le jour où elles seront
                // sourcées.
                //
                // ⚠️ `coul` SUIT LE STYLE ENCRE, pas l'inverse. Le vermillon du
                // sceau (`--or2` du prototype) remplace l'orange choisi avant
                // qu'un style soit retenu : cette couleur peint la bandelette,
                // le filet, la lueur, le kanji géant et le bouton, et c'est
                // l'avant-goût du mode. Si le décor change, cette ligne change.
                // ⚠️ `soon: !EN_LOCAL` — JOUABLE À LA MAISON, « BIENTÔT » EN
                // LIGNE, posé le 5 décembre 2026 pour qu'Adem puisse éprouver
                // l'Arène sans la sortir. Même montage que Dive et Codanime
                // avant leur ouverture. Le jour de la sortie, cette ligne
                // repasse à `soon: false` tout court, et `annonce` tombe :
                // une bannière « prochain mode » qui montre un mode ouvert
                // ne promet plus rien.
                // ⚠️ PAS DE `desc` EN LIGNE TANT QU'IL EST « soon » — demandé
                // le 6 déc. 2026, et c'est la règle que Choice portait déjà
                // plus haut. La carte cache son portrait derrière une
                // silhouette noire et la bannière tait le nom du mode :
                // dérouler la règle en toutes lettres juste en dessous
                // défaisait les deux d'un coup. L'`accroche`, elle, RESTE —
                // c'est une promesse d'une ligne, pas un mode d'emploi, et
                // c'est elle que la bannière affiche.
                // ⚠️ MÊME CONDITION QUE `soon`, pas une seconde écrite à
                // côté : le jour de l'ouverture, `EN_LOCAL` tombe des deux
                // lignes ensemble. Deux tests différents, et l'on ouvrirait
                // le mode en gardant sa carte muette.
                { id: 'clash',     name: 'Clash',     kind: 'Solo',   min: '1', max: '∞',
                  soon: !EN_LOCAL, annonce: true,
                  kj: '比', coul: '#ff6a3d',
                  accroche: 'Deux personnages, un seul chiffre les sépare.',
                  desc: EN_LOCAL
                      ? "Deux personnages face à face : lequel a le plus de fans ? Le gagnant reste, le perdant est remplacé. On enchaîne tant qu'on ne s'est pas trompé."
                      : null },
                // Les modes a venir se rajoutent ici avec « soon: true » : le badge
                // « bientot » et le bouton verrouille sont deja cables pour eux.
            ],
            // Les séries dont le visuel manque encore : une image qui échoue
            // s'y inscrit et on ne la redemande plus de la manche.
            visuelsManquants: {},

            selectedMode: localStorage.getItem('lastMode') || 'classic',
            hoverMode: null,   // survol temporaire ; le clic verrouille selectedMode

            // ── L ECRAN DES MODES ──
            // ⚠️ « TOUS » EST UN BOUTON, PAS L ABSENCE DES DEUX AUTRES. Sans
            // lui, pour revenir a la liste complete il faudrait deviner qu on
            // reclique sur le filtre actif — un etat qu on ne peut pas voir.
            requeteModes: '',
            formatModes: 'tous',
            // L œil d apercu : l id de la bandelette qui le propose. Un seul a
            // la fois, donc une chaine et non un ensemble.
            oeilPret: null,
            apercuEnCours: false,
            showSettings: true,
            autoMode: false,
            rejouerBusy: false,
            autoDelai: 5000,      // annoncé par le serveur avec les résultats
            autoCompte: 0,        // 1 → 0 : ce qu'il reste avant la question suivante
            nextQuestionBusy: false,
            answerCounts: {},
            // Repères des réponses : une forme et une couleur, pas de lettre
            answerMarks: ['◆', '●', '▲', '■', '★', '⬢'],
            lobbyPlayers: [],
            // ✨🔌 L INTERRUPTEUR DES AURAS — METTRE `true` POUR LES RALLUMER.
            //
            // C est la SEULE chose a changer : le gabarit, la feuille de style
            // et le relais serveur restent entiers et testes. Eteintes, les
            // auras ne coutent rien — le bloc n est pas rendu, et `lobby-eclat`
            // n est jamais emis, donc le serveur ne relaie rien non plus.
            //
            // ⚠️ Un drapeau ici plutot qu un code commente ou un `v-if="false"`
            // dans le gabarit : on le trouve en cherchant « aura », il se
            // bascule en un mot, et il se teste depuis la console sans
            // redeploiement.
            aurasActives: false,
            // ✨ LES AURAS DU SALON D ATTENTE.
            // `auraEclats` compte les gerbes recues par joueur — un COMPTEUR
            // et non un drapeau : c est lui qui sert de `key` a l element de
            // l eclat, et seule une valeur qui change relance l animation.
            // Un booleen remis a vrai ne rejouerait rien.
            auraEclats: {},
            // Date du dernier eclat emis, pour le garde-fou des 400 ms.
            // ⚠️ UN SEUL COMPTEUR, PAS UN PAR CIBLE, et c est volontaire : le
            // serveur, lui, bride la socket entiere a 300 ms. Un garde-fou par
            // cible laisserait passer deux clics sur deux auras differentes, et
            // le serveur en avalerait un — le joueur verrait un clic rater sans
            // comprendre pourquoi. Les deux bouts appliquent la meme regle.
            auraClic: 0,
            answersCount: 4,
            questionsCount: 20,
            difficultyMode: 'croissante',
            serieFilter: 'overall',
            noSpoil: false,
            serieStats: null,     // combien de séries derrière Overall et Mainstream
            serieChoisie: false,  // ferme le tiroir après un choix, jusqu'à ce qu'on ressorte
            filtreRushChoisi: false,  // le même, pour le filtre de Rush
            // Vrai hors production, d'après `/api/home-stats`. Il n'ouvre que
            // le réglage « Test » du salon ; le serveur refuse de toute façon
            // `dev-add-bots` en production, donc le cacher ici est un confort,
            // pas une barrière.
            estDev: false,
            seriesBombOuvertes: false,
            // Le tiroir des séries de Codanime. ⚠️ Sa liste est VIDE au départ
            // et se remplit depuis `/api/codanime-series` : elle se calcule
            // sur les données, une série y entre le jour où elle atteint
            // vingt-cinq portraits.
            seriesCodOuvertes: false,
            seriesCod: [],
            seriesBombPos: { top: 0, left: 0, width: 0 },
            // Les volumes de chaque serie, charges une fois depuis le serveur.
            seriesBombVolumes: {},
            // Le tiroir les range en grille plutôt qu'en ligne, sinon leurs
            // largeurs suivaient celles des libellés.
            // ⏳ MESURE TEMPORAIRE : les quatre filtres d'une seule série sont
            // suspendus, le temps d'étoffer leurs banques — voir la note dans
            // « SERIES_FILTERS », dbs.js, qui donne les chiffres. Les remettre ici
            // ne suffit pas : le serveur les refuse tant qu'ils y sont commentés.
            serieCartes: [
                { id: 'overall',    name: 'Overall',     compte: true },
                { id: 'mainstream', name: 'Mainstream',  compte: true },
                { id: 'big3',       name: 'Big 3' },
                // { id: 'onepiece',   name: 'One Piece' },
                // { id: 'naruto',     name: 'Naruto' },
                // { id: 'dragonball', name: 'Dragon Ball' },
                // { id: 'bleach',     name: 'Bleach' },
            ],
            // Les vingt et une séries de bombdata.json, avec leur vrai nom.
            // Douze seulement étaient proposées : les neuf autres existaient en
            // données sans que personne puisse les choisir.
            //
            // ⏳ MESURE TEMPORAIRE : trois séries sont retirées du choix, le
            // temps d'étoffer leurs listes de personnages — Chainsaw Man,
            // Death Note et Gintama. Elles sont ici, en commentaire : les
            // remettre, c'est retirer les barres.
            //
            // « Studios » est RENDUE le 9 octobre 2026 : 232 entrées, c'est
            // la troisième plus fournie après Manganime et Protagonistes.
            //
            // ⚠️ Contrairement aux filtres du quiz, il n'y a RIEN à faire côté
            // serveur, et c'est un défaut à connaître : « /admin/toggle-game »
            // écrit « gameState.bombanime.serie = bombanimeSerie || 'Naruto' »
            // sans vérifier que la série existe. Retirer une entrée d'ici la
            // masque donc dans le tiroir, mais ne la REFUSE pas à qui forgerait
            // la requête à la main.
            bombanimeSeries: [
                { id: 'Prota', nom: 'Protagonistes' },
                { id: 'Manganime', nom: 'Manganime' },
                { id: 'Studio', nom: 'Studios' },
                { id: 'Naruto', nom: 'Naruto' },
                { id: 'OnePiece', nom: 'One Piece' },
                { id: 'Dbz', nom: 'Dragon Ball' },
                { id: 'Bleach', nom: 'Bleach' },
                { id: 'Hxh', nom: 'Hunter x Hunter' },
                { id: 'Snk', nom: 'Shingeki no Kyojin' },
                { id: 'DemonSlayer', nom: 'Demon Slayer' },
                { id: 'JujutsuKaisen', nom: 'Jujutsu Kaisen' },
                { id: 'FairyTail', nom: 'Fairy Tail' },
                { id: 'Mha', nom: 'My Hero Academia' },
                { id: 'BlackClover', nom: 'Black Clover' },
                { id: 'Jojo', nom: 'JoJo' },
                // { id: 'ChainsawMan', nom: 'Chainsaw Man' },   ⏳ suspendue
                // { id: 'DeathNote', nom: 'Death Note' },       ⏳ suspendue
                { id: 'Fma', nom: 'Fullmetal Alchemist' },
                // { id: 'Gintama', nom: 'Gintama' },            ⏳ suspendue
                { id: 'Pokemon', nom: 'Pokémon' },
                { id: 'Reborn', nom: 'Reborn' },
            ],
            homeScreen: 'hub',    // hub | modes | join
            // 📰 Pas encore vue ? Lu ici, une fois. `annoncePrete` attend que
            // l'accueil soit posé : surgir pendant le chargement, c'est
            // couvrir l'écran avant qu'on ait vu ce qu'il y avait dessous.
            annonceAVoir: (() => { try { return localStorage.getItem(ANNONCE_CLEF) !== ANNONCE_VERSION; } catch (e) { return false; } })(),
            annoncePrete: false,
            // ⚔️ LA FRAPPE — la transition entre deux ecrans de l accueil.
            // `on` monte le calque, `joue` lance les animations une image
            // plus tard. Les deux sont separes pour la meme raison que dans
            // le prototype : poser le calque et demarrer l animation dans la
            // meme image, le navigateur a le droit de n en recalculer qu une
            // seule — et la frappe part alors de son etat final.
            // `fait` passe à vrai AU MILIEU, quand l'écran a été échangé. Il
            // distingue « la frappe couvre encore, on ne peut pas repartir »
            // de « elle n'est plus qu'une sortie, on peut enchaîner ».
            // `tient` met l'animation en pause à pleine couverture, le temps
            // qu'une action asynchrone — ouvrir un salon — réponde.
            // `coul` : le kanji prend la couleur du mode vers lequel on va.
            // L'or reste celui du site, donc celui des allers et retours
            // entre l'accueil et les modes.
            trans: { on: false, joue: false, fait: false, tient: false,
                     kj: '結', nom: 'Accueil', coul: '#ffd700' },
            // Le reflet Vue de l etat du son : `Son` garde la verite (et la
            // preference), l interface a besoin d une valeur reactive pour
            // dessiner le bon pictogramme.
            sonActif: Son.estActif(),
            // 🎨 Tiré au sort DANS data(), donc avant le premier rendu :
            // choisi plus tard, l'accueil s'afficherait une image puis
            // basculerait sur une autre sous les yeux du joueur.
            // 🎨 Tiré dans `data()`, donc avant le premier rendu — et il
            // respecte la préférence si le joueur en a posé une.
            decor: decorInitial(),
            // La liste, pour le choix dans le panneau de profil. Elle est
            // figée : `Object.freeze` dit que personne ne la trie ni ne la
            // filtre depuis le gabarit.
            fonds: Object.freeze(DECORS.slice()),
            fondChoisi: fondPrefere(),
            // ⚠️ UN ÉTAGE, PAS UN BOOLÉEN. `null` = panneau normal,
            // 'menu' = la liste des réglages, 'fond' = le choix du fond.
            // Il n'y a qu'un réglage aujourd'hui et on pourrait sauter
            // l'étage du milieu — mais le jour où il y en a trois, c'est
            // tout le chemin qu'il faudrait refaire, et les joueurs
            // auraient appris que « Préférences » veut dire « fond
            // d'écran ».
            prefsVue: null,
            editingPseudo: false,
            hubHover: null,
            homeStats: { playersOnline: 0, activeRooms: 0, questionsCount: 0, gamesPlayed: 0, recentGames: [] },
            homeStatsTimer: null,
            creatingRoom: false,
            createError: '',
            joinCode: '',
            joinShake: false,
            // ⚠️ Sur telephone, « Rejoindre » est un bouton qui DEVIENT le
            // champ du code. Ce drapeau est son etat ouvert : un `v-if`
            // qui echangerait deux elements ne pourrait pas se
            // transitionner, il faut un seul element qui change.
            smmCode: false,
            // Le champ reel est invisible : c est lui qui a le focus, mais ce
            // sont les cases qui doivent le montrer.
            codeFocus: false,
            joinError: '',
            roomCode: localStorage.getItem('roomCode') || null,
            codeCopied: false,
            isHost: localStorage.getItem('isHost') === 'true',
            startingGame: false,
            hostError: '',

            clickSound: null,
            sounds: {}, // 💣 Sons BombAnime
            soundMuted: localStorage.getItem('soundMuted') === 'true',
            soundVolume: parseInt(localStorage.getItem('soundVolume')) || 50,

            // 🎴 BombAnime, la peau PAPIER (7 déc. 2026). `false` rend l ancienne
            // peau telle quelle : tout le neuf vit à côté, rien n a été retiré.
            bombPapier: true,
            // Clair ou sombre : une préférence d écran, propre à chaque joueur.
            bombTheme: localStorage.getItem('sm-bomb-theme') === 'nuit' ? 'nuit' : 'papier',
            bpPose: null,        // la disposition calculée (bpDisposer)
            bpAngle: 0,          // angle CUMULÉ de la mèche : elle tourne par le plus court
            bpAnim: {},          // playerId → classes d effet (blesse, pulse…) — réactives,
                                 // sinon Vue les effacerait en repeignant la classe
            bpBombeAnim: '',     // 'saute' | 'revient'

            // 📱 Responsive
            isMobile: window.innerWidth <= 768,
            // La largeur suivie de près : la liaison change de sens au même
            // seuil que la feuille de style, et les fils doivent la suivre.
            ecran: window.innerWidth,
            isMobileAlphabetOpen: false,


            tempCorrectAnswer: null,

            showBonusMenu: false,


            gameMode: 'lives',
            gameLives: 3,
            gameTime: 10,


            playerPoints: 0,

            // État du jeu
            isGameActive: false,
            gameInProgress: sessionStorage.getItem('bombanimeInProgress') === 'true',
            gameStartedOnServer: false,
            gameEnded: false,

            // Lobby
            playerCount: 0,
            hasJoined: false,
            
            // Mode Rivalité
            lobbyMode: sessionStorage.getItem('bombanimeInProgress') === 'true' ? 'bombanime' : 'classic', // 'classic' | 'rivalry' | 'bombanime'
            selectedTeam: null, // 1 ou 2
            teamNames: { 1: 'Team A', 2: 'Team B' },
            teamCounts: { 1: 0, 2: 0 },
            teamScores: { 1: 0, 2: 0 }, // 🆕 Vies restantes ou points totaux par équipe
            campsAvant: { 1: 0, 2: 0 }, // score des camps avant la question qui vient de tomber
            campsProg: 1,               // avancement du remplissage des barres (0 → 1)
            campDetail: null,           // camp dont on regarde le détail au classement final
            // ⚠️ L'effectif d'un camp se lit au survol de son icône, mais
            // l'hôte peut piloter depuis un téléphone, où il n'y a pas de
            // survol. Un clic le fixe donc aussi : le CSS gère le survol, ce
            // champ gère le doigt. Il porte un numéro de camp, ou null.
            crewVu: null,
            crewCote: 'droite',         // de quel côté le cadre d'effectif s'ouvre
            rangDelta: 0,               // places gagnées (+) ou perdues (-) à la dernière question
            
            // 💣 BombAnime - Lobby plein
            isLobbyFull: false,
            maxPlayers: 15,
            // 🤖 Le mode courant accepte-t-il le Master ? Il arrive par
            // `lobby-update` : le serveur tient la liste, l'écran l'écoute.
            masterPossible: false,
            lobbyFullError: false,
            joinCooldown: false,

            // Mode FizzBuzz
            fizzbuzzMaxLives: 1, // Nombre max de vies en FizzBuzz (1 ou 2)



            // Question en cours
            currentQuestion: null,
            currentQuestionNumber: 0,
            selectedAnswer: null,
            hasAnswered: false,
            timeRemaining: 7,
            timerProgress: 100,
            timerWarning: false,
            timerInterval: null,
            timerAnimationId: null,

            // Résultats
            showResults: false,
            questionResults: {
                correctAnswer: null,
                stats: {
                    correct: 0,
                    wrong: 0,
                    afk: 0,
                    livesDistribution: { 3: 0, 2: 0, 1: 0, 0: 0 }
                },
                eliminatedCount: 0,
            // Les réponses déjà masquées sur la question en cours, par un 50/50
            // ou par un joker.
            //
            // ⚠️ Tenue ICI et non lue dans le DOM : le masquage n est posé qu au
            // bout de 100 ms, et deux clics rapides sur le 50/50 auraient trouvé
            // l écran inchangé, recalculé le même lot, et brûlé un bonus pour
            // rien. Remise à zéro par resetBonusEffects().
            reponsesMasquees: [],
            // Le jeton qui vient d être refusé — il tremble le temps que ce
            // champ porte son nom. Pas de message : ça n arrive presque jamais.
            jetonRefuse: null,                remainingPlayers: 0
            },

            // Joueur
            playerLives: 3,
            lifeLost: null,   // index du cœur en train de se briser
            displayedPoints: 0,   // valeur affichée, qui rattrape le score réel en s'animant
            pointsDelta: 0,       // gain affiché brièvement au-dessus du compteur
            pointsPulse: false,
            speedBonus: true,     // +500 points au plus rapide, en mode points
            showQuestionStats: false,  // feuille de détail de la question (hôte)
            showTopSheet: false,       // classement en calque, sur petit écran
            endStep: 0,                // 0→4 : avancement de la révélation finale

            // 🎆 LA CEREMONIE DE FIN — ce que la partie a rapporte.
            // ⚠️ Tout part de `gain`, que le serveur joint a `compte-profil`
            // A LA SEULE FIN D UNE PARTIE CREDITEE. Le meme evenement arrive
            // aussi a la connexion et depuis le panneau : s il fallait
            // deduire le gain par difference, l ecran annoncerait le total
            // entier a qui vient d ouvrir la page.
            cerVisible: false,         // le calque est-il dans le DOM
            cerEntree: false,          // la classe qui declenche le fondu
            cerSortie: false,          // et celle qui l eteint d un coup

            // 📜 LE CONSEIL DU COMPTE, ECRIT UNE SEULE FOIS.
            //
            // ⚠️ Il s affiche a DEUX endroits : dans la bulle de la pastille
            // au bout de l etiquette sur grand ecran, et en clair sous le
            // bouton sur telephone. Deux litteraux dans le gabarit auraient
            // diverge au premier remaniement — on ne relit pas la version
            // qu on ne voit pas.
            //
            // ⚠️ `v-html`, et c est sans risque ICI : cette phrase est ecrite
            // dans ce fichier et nulle part ailleurs. Rien de ce qu un joueur
            // saisit n y passe. Ca cesserait d etre vrai le jour ou elle
            // viendrait de la base.
            //
            // ℹ️ Il n a plus d etat : il s ouvrait au clic et pouvait
            // s ecarter pour de bon, il s ouvre maintenant au survol et le
            // CSS suffit.
            conseilHistorique: '<b>Connecte-toi</b> pour avoir ton propre historique '
                + 'de questions et éviter de retomber sur les mêmes.',
            cerGain: null,             // { xp, rubis, victoire, mode }
            // 👤 Ce qu un INVITE aurait gagne (evenement `gain-invite`) : sa note
            // du podium le montre, rien n est credite.
            gainInvite: null,
            // 🏆 LE PODIUM DE FIN (7 dec. 2026) — un seul ecran pour tous les
            // modes, retenu au banc /prototypes/podium-premium. Ces drapeaux
            // sont sa chronologie : voir `lancerPodium`.
            pod: { go: false, seuil: 99, tete: false, moi: false, gagnant: false, bas: false, actions: false, equipe: null, ru: false },
            cerRang: { nom: '', couleur: '#fff' },   // le rang AFFICHE, qui bascule
            cerSuivant: '',            // le nom du rang d apres
            cerSuivantCouleur: '#6e6e7b',
            cerPart: 0,                // le remplissage de la jauge, en %
            cerSansTransition: false,  // le retour a zero de la bascule
            cerDansRang: 0,
            cerParRang: 0,
            cerPromu: false,           // a-t-on change de rang
            cerXpAffiche: '0',         // ⚠️ des CHAINES : elles sont deja
            cerArAffiche: '0',         //    formatees en francais (espaces)

            // 🔐 Les invites sont-ils admis dans ce salon ? Le serveur le dit
            // a l ouverture (`appliquerReglagesSalon`) ; on n affiche jamais
            // ce qu on croit savoir.
            // ⚠️ LA VALEUR DE DEPART SUIT CELLE DU SERVEUR (`etatNeuf`), et ce
            // n est pas de la decoration : entre l ouverture de l ecran et
            // l arrivee des reglages, l interrupteur montre CETTE valeur-la.
            // A `false` pendant que le serveur dit `true`, il s allumait tout
            // seul sous les yeux de l hote — qui pouvait legitimement croire
            // avoir touche quelque chose.
            invitesAutorises: true,
            invitesBusy: false,
            // 📜 Le vidage de l historique des questions : la fenetre de
            // confirmation, et l attente pendant l ecriture en base.
            histConfirme: false,
            histBusy: false,
            // `null` tant que le serveur n a pas repondu — voir la fenetre.
            histNombre: null,
            // Le bandeau sobre de refus, en haut de l ecran.
            bandeau: '',
            bandeauT: null,
            showReport: false,         // modale de signalement d'une question
            reportPicked: [],          // plusieurs motifs peuvent se cumuler
            reportBusy: false,
            reportDone: false,         // confirmation affichée avant la fermeture
            reportError: false,
            reportReasons: [
                { v: 'Augmenter difficulté', l: 'Augmenter la difficulté' },
                { v: 'Baisser difficulté', l: 'Baisser la difficulté' },
                { v: 'Corriger question / reponses', l: 'Corriger la question ou les réponses' },
                { v: 'Changer bonne réponse', l: 'Changer la bonne réponse' },
                { v: 'Reformuler', l: 'Reformuler la question' },
                { v: 'Marquer spoil', l: 'Marquer comme spoil' },
                // Celui-ci n'a de sens que si la question PORTE un lien : proposer de
                // signaler une preuve invalide là où il n'y en a aucune remplirait la
                // table de signalements ininterprétables. D'où le drapeau, que la
                // propriété calculée ci-dessous lit pour le masquer.
                { v: 'Lien de preuve invalide', l: 'Lien de preuve invalide', siPreuve: true },
            ],
            confirmAction: null,       // 'close' (hôte) ou 'leave' (invité)
            ringSweep: 0,              // 0 → 1 : remplissage de l'anneau à l'ouverture
            answerColors: ['#ffd24a', '#7fb4ff', '#6ee7b7', '#d8b4fe', '#fca5a5', '#fdba74'],
            notifs: [],           // messages passagers, en haut de l'écran
            teamsBusy: false,     // bascule solo / équipes en cours
            shuffleBusy: false,
            // Le menu de camp ouvert, s il y en a un : le playerId du joueur visé.
            campMenu: null,
            campMenuDecal: 0,           // recalage du menu de camp quand il sort de la grille
            kickArme: null,             // la vignette qui attend son second clic pour exclure
            // Grouper les vignettes par camp. Affichage seul : rien ne part au serveur.
            tabConflict: false,   // un autre onglet du même navigateur tient déjà la partie
            booting: true,        // tant que l'état serveur n'est pas connu, on n'affiche aucun écran
            questionShown: false, // passe à vrai quand le premier panel de question est visible
            // ⚠️ À VRAI au départ, contrairement à `questionShown`. Il ne sert
            // qu'à retenir les jetons le temps que le panel d'une NOUVELLE
            // question se pose ; un joueur qui rafraîchit en pleine question
            // n'a rien à attendre, et un faux initial lui aurait caché la
            // barre jusqu'à la question suivante.
            bonusShown: true,

            // Game Over
            gameEndData: {
                winner: null,
                totalQuestions: 0,
                duration: 0
            },

            // Thème
            isDark: true,

            // Socket
            socket: null,

            // Reconnexion
            needsReconnect: false,
            shouldRejoinLobby: false,
            // Remis par le serveur à l'ouverture du salon : il prouve qu'on en
            // est l'hôte sur les routes /admin, qui n'ont pas d'autre garde-fou.
            hostToken: localStorage.getItem('hostToken') || '',


            comboLevel: 0,              // Niveau actuel (0, 1, 2, 3)
            comboProgress: 0,           // Nombre de bonnes réponses
            comboThresholds: [3, 8, 14], // Seuils : Lvl1=3, Lvl2=7 (3+4), Lvl3=12 (7+5)
            bonusInventory: { '5050': 0, 'reveal': 0, 'shield': 0, 'doublex2': 0 }, // 🔥 REFONTE: Inventaire avec compteurs
            showBonusModal: false,      // Afficher/masquer le modal
            activeBonusEffect: 'null',
            bonusEnabled: true,         // 🎮 Bonus activés (jauge combo, bonus, défis)

            // 🆕 Système de défis
            challenges: [],             // Les 3 défis de la partie [{id, name, description, reward, progress, target, completed}]
            showChallengesMobile: false, // Afficher le modal défis sur mobile

            isLevelingUp: false,
            comboPhase: '',   // '' | 'up' | 'flush' | 'reset' — étapes du passage de palier



            // ============================================
            // 💣 BOMBANIME - État côté joueur
            // ============================================
            bombanime: {
                active: false,
                serie: 'Naruto',
                timer: 8,
                lives: 2,
                timeRemaining: 8,
                // La mèche : 'tour' (le minuteur repart à chaque réponse) ou
                // 'continue' (une seule mèche pour toute la manche).
                ordre: 'horaire',     // 'horaire' ou 'aleatoire' — l ordre de passage
                meche: 'tour',
                mecheB: 3.5,          // secondes de mèche par joueur — plus réglable
                mecheVisuelle: true,  // la mèche se consume-t-elle À L ÉCRAN
                                      // depuis l interface, gardé pour les suites
                // ⌨️ Une lettre de tolérance sur ce qui est tapé — « zorro »
                // vaut ZORO. Oui par défaut.
                // ⚠️ Ce drapeau ne sert QU AU TIROIR DE L HÔTE : la décision
                // est prise côté serveur, dans validateBombanimeCharacter.
                correcteur: true,
                mecheTotal: 0,        // ce que le serveur a tiré, pour dessiner
                // ⚠️ Fixés AU DÉBUT DU TOUR et pas retouchés ensuite : l animation
                // de la mèche part de là et dure exactement ce temps-là. Les lire
                // dans « timeRemaining », qui décrémente, la relancerait à chaque
                // seconde.
                mecheDepart: 0,       // secondes de mèche au début du tour
                mecheCle: 0,          // change à chaque tour : relance l animation                timerInterval: null,
                playersOrder: [],
                playersData: [],
                currentPlayerId: null,
                isMyTurn: false,
                inputValue: '',
                lastValidName: null,
                lastError: null,
                usedNamesCount: 0,
                // Alphabet personnel
                myAlphabet: [],
                // Les lettres DEMANDEES cette manche, envoyees par le serveur.
                lettresAlphabet: [],
                // 🔎 Le perso cache, version publique : longueur, debut revele,
                // et le nom SEULEMENT une fois trouve.
                cache: null,
                cacheTrouveTexte: null,
                // Animations
                justAddedLetters: [],
                heartCompleting: false,
                heartPulse: false,
                mobileAlphabetPulse: false, // 📱 Animation bouton alphabet mobile
                successPlayerId: null,
                lifeGainedPlayerId: null,
                dejaCitePlayerId: null,   // le cadenas « nom déjà cité »
                dejaCiteTimer: null,
                // Debug
                debugInfo: null,
                debugMs: null, // 🆕 Timer en millisecondes pour debug
                debugMsInterval: null, // 🆕 Interval pour le timer ms
                // Animation intro
                introPhase: null,  // 'players' | 'panel' | 'bomb' | 'ready' | null
                introPlayersRevealed: 0,
                // Contrôle de la direction de la bombe
                bombPointingUp: true,
                // 🎯 Défis et bonus BombAnime
                challenges: [],              // [{id, name, description, reward, letter, progress, target, completed}]
                bonuses: { freeCharacter: 0, extraLife: 0 },
                showChallengesModal: false,  // Modal défis sur mobile
                showSuggestionModal: false,  // Modal suggestion joueur
                suggestionUsed: false,       // 1x par partie
                suggestionName: '',          // (legacy - single input, gardé pour compat)
                suggestionLines: [''],       // Lignes multi-suggestions (array de strings)
                suggestionSubmitting: false, // Indicateur envoi en cours
                suggestionResult: '',        // Message de feedback
                suggestionResultType: '',    // 'success' | 'error'
                showBonusesModal: false,     // Modal bonus sur mobile
                challengeJustCompleted: null, // Pour animation de défi complété
                showCharacterImages: true    // 🖼️ Afficher les images de personnages
            },




        };
    },

    created() {
        // Hors de data : un simple compteur n a pas à être réactif
        this._notifSeq = 0;


        // 🔗 Le code peut venir de l adresse. On le lit ICI et pas plus tard :
        // restoreGameState() peut nous remettre dans une partie en cours, et il
        // faut alors l ignorer — on ne deplace pas quelqu un qui joue deja.
        const m = String(location.pathname || '').match(/^\/([A-Za-z0-9]{4})\/?$/);
        this._codeUrl = m ? m[1].toUpperCase() : null;
    },

    async mounted() {
        // 📰 L'annonce attend que l'accueil soit posé (et sa coupe d'arrivée jouée)
        // ⚠️ DEUX PORTES POUR LA REVOIR, demandées par Adem le 6 déc. 2026 :
        // ·  Alt + Maj + N (« nouveautés ») sur ordinateur, ignoré dans un champ ;
        // ·  `?annonce` dans l'adresse, pour le téléphone, qui n'a pas de clavier.
        // Les deux ne font que la rouvrir : elle se referme et se marque vue
        // comme d'habitude, et personne ne tombe dessus par hasard.
        try { if (new URLSearchParams(location.search).has('annonce')) this.annonceAVoir = true; } catch (e) { /* vieux navigateur */ }
        window.addEventListener('keydown', (e) => {
            if (!(e.altKey && e.shiftKey && e.code === 'KeyN')) return;
            const t = e.target;
            if (t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName))) return;
            e.preventDefault();
            this.annonceAVoir = true;
            this.annoncePrete = true;
        });
        if (this.annonceAVoir) setTimeout(() => { this.annoncePrete = true; }, 1100);
        // 🖼️ ⚠️ LES ILLUSTRATIONS DES MODES, TÉLÉCHARGÉES D'AVANCE (5 déc. 2026).
        // L'écran des modes s'ouvre sous la coupe, et c'est à ce moment-là
        // qu'il demandait ses huit portraits (200 à 500 Ko chacun) : la
        // PREMIÈRE ouverture saccadait et l'image arrivait après la coupe,
        // les suivantes étaient fluides (cache). On les fait venir en temps
        // mort, quelques secondes après le chargement.
        // ⚠️ PAS SUR TÉLÉPHONE : l'écran des modes n'y affiche pas ces
        // illustrations (`v-if="!isMobile && currentMode.img"`), les
        // télécharger coûterait près de 2 Mo de forfait pour rien.
        if (!this.isMobile) {
            const charger = () => this.modes.forEach((m) => { if (m.img) { const i = new Image(); i.decoding = 'async'; i.src = '/' + m.img; } });
            setTimeout(() => (window.requestIdleCallback ? window.requestIdleCallback(charger, { timeout: 4000 }) : charger()), 2500);
        }
        // ════════════════════════════════════════════════════════════════
        // ⚠️ UN `lastMode` PÉRIMÉ RENDAIT LE BOUTON « CRÉER UN SALON »
        // INERTE, ET SANS RIEN DIRE.
        // ════════════════════════════════════════════════════════════════
        // `selectedMode` est relu tel quel dans le navigateur. Si la valeur
        // gardée ne désigne plus un mode de la table — « rivalry », par
        // exemple, qui a été un mode à part entière avant de devenir un
        // réglage du Classique — alors `currentMode` se replie sur le
        // premier de la liste tandis que `selectedMode` garde l'ancien nom.
        // Les deux ne concordent plus, donc `modeVerrouille` est FAUX en
        // permanence : aucune bandelette ne s'allume, le bouton reste évidé
        // avec son cadenas, et le premier clic ne fait que verrouiller au
        // lieu d'ouvrir un salon. Vu de l'extérieur : « je clique, il ne se
        // passe rien ».
        // On valide donc la valeur AU DÉMARRAGE, et on retombe sur le
        // Classique — le mode par défaut du site.
        if (!this.modes.some(m => m.id === this.selectedMode)) {
            this.selectedMode = 'classic';
            localStorage.setItem('lastMode', 'classic');
        }

        // 🎨 LE DÉCOR. La teinte va sur <body> et non sur un élément du
        // gabarit : `--acc` est lue par les boutons de l'accueil, qui ne
        // sont pas dans le même sous-arbre que l'image de fond. Il faut
        // donc un ancêtre commun, et Vue ne peut pas poser de classe sur
        // la racine qu'il monte.
        document.body.classList.add(this.decor.teinte);
        // 📱 ⚠️ SUR TÉLÉPHONE, LE FOND AFFICHÉ EST `FOND_MOBILE`, PAS LE DÉCOR
        // DU BUREAU — et sa teinte n'était jamais posée : le bouton « Créer
        // salon » prenait la couleur du décor tiré au hasard (le kaki de Giyû
        // sur Erza, vu par Adem le 5 décembre 2026). Elle s'ajoute ici ; ses
        // couleurs sont dans home-accueil.css, sous `body.m-erza`, et ne
        // touchent que le fil mobile.
        if (this.isMobile) document.body.classList.add(FOND_MOBILE.teinte);
        this.$nextTick(() => {
            if (this.$refs.meteo) Meteo.demarrer(this.$refs.meteo, this.decor.meteo);
        });

        // 💡 Les astuces du salon : l'ordre est mélangé et la rotation part.
        this.demarrerAstuces();

        // ⚠️ Un clic AILLEURS referme le menu de camp. Sans ça il restait
        // ouvert jusqu au prochain clic sur une pastille, et l on se
        // retrouvait avec un menu posé sur la liste sans savoir comment s en
        // débarrasser.
        //
        // La pastille et le menu portent `@click.stop` : leurs propres clics
        // n arrivent jamais ici, donc ouvrir ne referme pas aussitôt.
        document.addEventListener('click', () => {
            if (this.campMenu) this.campMenu = null;
            // Même raison pour l effectif fixé au doigt : l icône porte
            // `@click.stop`, donc l ouvrir ne le referme pas.
            if (this.crewVu) this.crewVu = null;
            // Et la vignette armée : cliquer AILLEURS doit la désarmer, c est
            // le geste naturel pour annuler. La vignette porte `@click.stop`,
            // donc l armer ne la désarme pas aussitôt.
            if (this.kickArme) {
                this.kickArme = null;
                clearTimeout(this._kickTimer);
            }
        });

        // 🆕 v2 : les stats en premier — elles ne doivent dépendre de rien d'autre
        this.loadHomeStats();
        this.homeStatsTimer = setInterval(() => {
            if (!this.gameInProgress && !this.hasJoined) this.loadHomeStats();
        }, 20000);

        // 🔊 Raccourci clavier: Ctrl+M pour mute/unmute le son
        document.addEventListener('keydown', (e) => {
            if (e.ctrlKey && (e.key === 'm' || e.key === 'M')) {
                e.preventDefault();
                this.toggleSound();
            }
            if (e.key === 'Escape') this.surEchap();
            this.toucheAnagramme(e);
        });

        setTimeout(() => {
            this.animateLogo();
        }, 700);

        await this.checkAuth();
        await this.restoreGameState();
        // L'état du serveur est connu : on peut choisir quel écran montrer.
        // Sans ça, l'accueil apparaissait une fraction de seconde avant la partie.
        this.booting = false;

        this.preloadModeArt();
        this.initParticles();
        this.initCursorDust();
        this.initParallaxe();
        this.initSocket();
        await this.initTabGuard();
        if (!this.tabConflict) this.socket.connect();

        // 👤 La session d un joueur deja connecte, et le retour du fournisseur.
        // ⚠️ On ne charge Supabase QUE si l un des deux est en vue : l accueil
        // est le premier contact d un viewer avec le site, et la grande
        // majorite ne se connectera jamais. Qui clique sur son avatar
        // declenche le meme chargement a ce moment-la.
        // Pas de `await` : la connexion ne doit RIEN retarder de l affichage.
        if (this.sessionPossible()) this.chargerAuth();
        
        // 🆕 Restaurer l'équipe sélectionnée après refresh
        const savedTeam = localStorage.getItem('selectedTeam');
        if (savedTeam) {
            this.selectedTeam = parseInt(savedTeam);
        }

        document.addEventListener('visibilitychange', () => {
            // Un onglet mis en retrait ne doit surtout pas rouvrir sa socket :
            // il relancerait le va-et-vient avec l'onglet actif.
            if (this.tabConflict) return;
            if (document.visibilityState === 'visible') {
                console.log('📱 Onglet redevenu visible - vérification état...');

                // Reconnecter la socket si morte
                if (!this.socket.connected) {
                    this.socket.connect();
                }
                
                // 🔒 Re-sync état serveur immédiatement au retour d'onglet
                this._resyncServerState();

                // La barre de temps de Collect est une animation CSS : pendant
                // que l'onglet dormait elle est allée jusqu'au bout et s'est
                // figée à zéro, donc invisible. Tant que l'échéance n'a pas
                // changé, rien ne la relançait — on revenait sur une table sans
                // minuteur. On la recalcule et on force l'élément à repartir :
                // c'est la clé qui change, sinon Vue le garde tel quel.
                if (this.lobbyMode === 'collect' && this.col && this.col.etat) {
                    this.col.jaugeCle++;
                    this.colPoserJauge();
                }

                if (this.gameInProgress && this.hasJoined && this.isAuthenticated) {
                    this.socket.emit('reconnect-player', {
                        playerId: this.playerId,
                        username: this.username
                    });
                }

                // Re-sync l'état du jeu
                this.refreshGameState();
                
                // 💣 BombAnime: Re-focus l'input si c'est mon tour
                if (this.lobbyMode === 'bombanime' && this.bombanime.isMyTurn && this.playerLives > 0) {
                    setTimeout(() => {
                        const input = document.getElementById('bombanimeInput');
                        if (input && !input.disabled) input.focus();
                    }, 300);
                }
            }
        });

        this.loadTheme();
        this.initSounds();

        // 💣 BombAnime: Click anywhere to refocus input (sauf contrôle son)
        document.addEventListener('click', (e) => {
            // Vérifier qu'on est en mode bombanime et que c'est mon tour
            if (this.lobbyMode !== 'bombanime' || !this.bombanime.isMyTurn || this.bombanime.introPhase) return;
            if (this.playerLives <= 0) return;
            
            // Exclure les clics sur le contrôle du son
            if (e.target.closest('.sound-control')) return;
            
            const input = document.getElementById('bombanimeInput');
            if (input && !input.disabled) {
                input.focus();
            }
        });

        // 📱 Listener resize pour le responsive
        window.addEventListener('resize', this.handleResize);
        this.handleResize(); // Appel initial

    },
    
    beforeDestroy() {
        window.removeEventListener('resize', this.handleResize);
    },

    computed: {

        // 🎴 BombAnime Papier — la mèche-corde, presque droite (un serpent à
        // peine marqué : deux inflexions de 4 unités, la pointe dans l axe),
        // allongée de `k` selon la distance aux joueurs.
        bpMecheD() {
            const p = this.bpPose, b = this.bombanime;
            if (!p) return "M0 0";
            // La longueur du PORTEUR (ks), sinon la moyenne — bombe pointée en haut.
            const i = b.bombPointingUp ? -1 : b.playersData.findIndex(q => q.playerId === b.currentPlayerId);
            const k = p.ks && i >= 0 && p.ks[i] ? p.ks[i] : p.k;
            const y = v => (v * k).toFixed(1);
            return `M0 0 C 4.5 ${y(-12)}, -4.5 ${y(-25)}, 0 ${y(-33)} S 3 ${y(-44)}, 0 ${y(-46)}`;
        },
        // Le bouton « quitter » vit HORS de l enveloppe Papier (il est commun à
        // tous les modes) : il reçoit donc lui-même le thème, pour ses variables.
        bpQuitClasse() {
            return this.lobbyMode === 'bombanime' && this.bombPapier
                ? ['bp-racine', 'bp-quitter', 'th-' + this.bombTheme] : '';
        },
        // Orange à 5 s, rouge à 2 s : les seuils du jeu d avant, et ceux du tic-tac.
        bpEtatBombe() {
            if (this.bpBombeAnim === 'saute') return '';
            const t = this.bombanime.timeRemaining;
            if (this.bombanime.bombPointingUp || t === undefined || t === null) return '';
            return t <= 2 ? 'critique' : t <= 5 ? 'chaud' : '';
        },

        // 🖼️ Le bilan de la galerie du Rush, pour l'en-tête du panneau.
        // ⚠️ Il se compte sur la galerie et non sur le classement : celui-ci
        // porte `trouves` et `rates`, mais pas les jokers, et surtout il est
        // plafonné par `RUSH_VUS_MAX` du côté de la liste. Deux chiffres qui
        // ne s'accordent pas sur le même écran, c'est un bug pour le joueur.
        rushBilan() {
            const g = this.rush.galerie || [];
            return {
                total: g.length,
                trouves: g.filter((p) => p.issue === 'trouve').length,
                rates: g.filter((p) => p.issue === 'rate').length,
                jokers: g.filter((p) => p.issue === 'joker').length,
            };
        },

        // Le libellé de la ligne « Fond d'écran » : « Aléatoire », ou le
        // nom du personnage choisi. ⚠️ Il lit `fondChoisi` et non `decor` :
        // en aléatoire, afficher « Itachi » parce que c'est l'image du jour
        // ferait croire que le réglage est figé dessus.
        // ⚠️ Sur téléphone il dit toujours le fond du fil, qui ne se choisit
        // pas encore : annoncer « Aléatoire » là où l'image ne change jamais
        // serait faux.
        nomDuFond() {
            if (this.isMobile) return FOND_MOBILE.nom.toUpperCase();
            if (this.fondChoisi === 'auto') return 'ALÉATOIRE';
            const d = this.fonds.find((f) => f.teinte === this.fondChoisi);
            return d ? d.nom.toUpperCase() : 'ALÉATOIRE';
        },

        // 🌊 Dive — le decor et les familles, tels qu ils s affichent dans le
        // resume du salon. Pas de `.toUpperCase()` ici : les valeurs de `v2-set`
        // sont capitalisees par la feuille de style, et « Œuvres » passe mal la
        // mise en majuscules du navigateur sur certaines polices.
        nomDecorDive() {
            const d = this.decorsDive.find((x) => x.id === this.dive.decor);
            return d ? d.nom : 'Océan';
        },
        // ⚠️ LA LISTE BLANCHE DES MODES « QUIZ », ET ELLE REMPLACE UNE LISTE
        // D'EXCLUSIONS QUI S'ALLONGEAIT À CHAQUE MODE.
        //
        // Le défaut, signalé par Adem le 2 décembre 2026 et « comme d'hab au
        // début de chaque mode » : la barre de l'hôte (question suivante,
        // mode auto) s'affichait par-dessus l'écran de Dive. Sa condition
        // était `lobbyMode !== 'bombanime' && !== 'rush' && !== 'ascension'
        // && !== 'collect' && !== 'choice' && !== 'codanime'` — six
        // exclusions, et un septième mode qui oubliait de s'y inscrire
        // héritait donc de commandes qui ne le concernent pas.
        //
        // Écrit à l'endroit : SEULS le Classique et le Rivalry enchaînent des
        // questions qu'un hôte fait avancer. Les autres pilotent leur propre
        // rythme. Un mode ajouté demain n'a plus rien à faire ici — c'est
        // tout l'intérêt du renversement.
        modeQuiz() {
            return this.lobbyMode === 'classic' || this.lobbyMode === 'rivalry';
        },

        // 🌊 Les places affichées au podium. Cinq comme chez Rush : au-delà,
        // on se contente de dire son rang.
        divePlaces() {
            return ((this.gameEndData && this.gameEndData.classement) || []).slice(0, 5);
        },

        // 🌊 Mon rang, quand je ne suis pas dans les cinq affichés.
        monRangDive() {
            const t = (this.gameEndData && this.gameEndData.classement) || [];
            const i = t.findIndex((j) => j.playerId === this.playerId);
            return i < 0 ? 0 : i + 1;
        },
        // Le bilan d'une plongée, en une ligne : ce qu'on a trouvé et le
        // palier le plus rare atteint — c'est de ça qu'on se vante.
        diveBilan() {
            const r = this.dive.relecture || [];
            if (!r.length) return '';
            const trouves = r.filter((x) => x.nom).length;
            const meilleur = r.reduce((m, x) => Math.max(m, x.palier || 0), 0);
            const mot = this.diveNomPalier(meilleur);
            return `${trouves}/${r.length} trouvée${trouves > 1 ? 's' : ''}`
                + (mot ? ` · meilleure : ${mot}` : '');
        },

        // 🌊 Ma ligne dans le révélé, retrouvée par mon `playerId` — qui est
        // la raison d'être du champ `ids` renvoyé par le serveur. La chercher
        // par le pseudo casserait dès que deux joueurs en partagent un.
        diveMaLigne() {
            const r = this.dive.reveil;
            if (!r) return null;
            return (r.lignes || []).find((l) => (l.ids || []).includes(this.playerId)) || null;
        },
        diveAutresLignes() {
            const r = this.dive.reveil;
            if (!r) return [];
            return (r.lignes || []).filter((l) => !(l.ids || []).includes(this.playerId));
        },
        // Ai-je coulé à cette manche ? Le dévoilement du tour par tour est
        // commun au salon, le naufrage ne l'est pas : chacun cherche son
        // identifiant dans la liste.
        diveCoule() {
            const r = this.dive.reveil;
            return !!r && (r.coules || []).includes(this.playerId);
        },
        // Ce que j'ai perdu quand je n'ai rien trouvé : on le relit sur le
        // classement plutôt que de refaire le calcul du serveur ici.
        diveRemontee() {
            const moi = (this.dive.plongeurs || []).find((c) => c.playerId === this.playerId);
            return moi && this.dive._avant !== undefined
                ? Math.max(0, this.dive._avant - moi.profondeur) : 0;
        },

        // 🌊 La profondeur affichée. Le signe moins fait partie du chiffre :
        // « −1 480 » se lit comme une position, « 1 480 » comme un score.
        // ⚔️ Les 24 morceaux de la casse en poussière : une grille de 4 × 6.
        // ⚠️ LE DÉSORDRE EST REPRODUCTIBLE — un sinus, pas `Math.random`.
        // Deux parties doivent casser pareil : sinon on ne peut pas comparer
        // deux captures, et un défaut d'animation devient introuvable.
        // 🎯 Le nom de l axe choisi. Il se LIT dans la liste du serveur, il ne
        // se recopie pas : un axe ajoute la-bas s affiche ici sans qu on y
        // touche. Le repli « Popularité » est le nom du defaut du serveur, et
        // il ne sert que les quelques millisecondes ou la liste n est pas
        // encore arrivee. ⚠️ C est un NOM D AFFICHAGE : l identifiant de l axe
        // reste `fans`, en base comme dans le palmares.
        clashNomDuTheme() {
            const t = (this.clash.themes || []).find((x) => x.id === this.clash.theme);
            return t ? t.nom : 'Popularité';
        },
        // 🔍 LES SOUS-THEMES — les filtres DE L AXE EN COURS, et eux seuls.
        //
        // ⚠️ C EST CETTE RESTRICTION QUI REND LES DEUX LIGNES TENABLES. Elles
        // avaient ete fondues en une le 7 dec. 2026, parce qu en deux reglages
        // libres on pouvait LIRE a l ecran « Thème : Épisodes » au-dessus de
        // « Filtre : Protagonistes » — un etat que le tirage ignore
        // (`vivierDe` retombe sur « tout »), donc un mensonge a l ecran. Adem
        // a redemande deux lignes le meme jour ; l etat impossible ne revient
        // pas, parce que la seconde ligne ne PROPOSE que ce que l axe en cours
        // offre, et que changer d axe repose le sous-theme sur son defaut.
        //
        // ⚠️ ON LIT DANS `clash.themes`, PAS DANS `clash.filtres`. Les deux
        // arrivent du serveur, mais `filtres` est « ceux de l axe en cours » :
        // entre le clic sur un axe et la diffusion qui suit, il porte encore
        // ceux de l axe d avant, et la ligne aurait clignote. `themes` porte
        // les filtres DE CHAQUE axe, donc la bonne liste est connue sur-le-champ.
        //
        // Le repli est une liste a un seul element : les boutons ne
        // disparaissent jamais, meme le temps d un aller-retour.
        clashSousThemes() {
            const t = (this.clash.themes || []).find((x) => x.id === this.clash.theme);
            const fs = t && t.filtres && t.filtres.length ? t.filtres : null;
            return fs || [{ id: 'tout', nom: 'Tout' }];
        },
        clashNomDuSousTheme() {
            const f = this.clashSousThemes.find((x) => x.id === (this.clash.filtre || 'tout'));
            return f ? f.nom : 'Tout';
        },
        clashMorceaux() {
            const C = 4, R = 6, out = [];
            for (let i = 0; i < C * R; i++) {
                const x = i % C, y = (i / C) | 0;
                const s = Math.sin(i * 12.9898) * 43758.5453, j = s - Math.floor(s);
                out.push({
                    i,
                    style: {
                        '--i': String(i),
                        clipPath: `inset(${(y * 100 / R).toFixed(1)}% ${(100 - (x + 1) * 100 / C).toFixed(1)}%`
                                + ` ${(100 - (y + 1) * 100 / R).toFixed(1)}% ${(x * 100 / C).toFixed(1)}%)`,
                        '--dx': `${((x - (C - 1) / 2) * 9 + (j - .5) * 9).toFixed(1)}vh`,
                        '--dy': `${((y - (R - 1) / 2) * 7 - 7 + (j - .5) * 9).toFixed(1)}vh`,
                        '--r': `${((j - .5) * 70).toFixed(0)}deg`,
                    },
                });
            }
            return out;
        },
        diveMetres() {
            const p = Math.round(this.dive.profondeur || 0);
            return p > 0 ? `−${p.toLocaleString('fr-FR')}` : '0';
        },
        diveNomFamille() {
            const f = this.famillesDive.find((x) => x.id === this.dive.famille);
            return f ? f.nom : '';
        },
        // Les sept strates placées sur la jauge, en racine carrée.
        diveStrates() {
            const M = window.DiveMonde;
            if (!M) return [];
            const noms = M.nomsDesStrates(this.dive.decor);
            return M.PROFONDEURS.map((d, i) => ({
                d, nom: noms[i], pos: this.divePos(d),
            }));
        },
        diveJaugePos() {
            return this.divePos(this.dive.profondeur);
        },
        // ── Les autres plongeurs sur la règle de droite ─────────────
        // ⚠️ ELLE EXISTE POUR CEUX QU'ON NE VOIT PLUS. Le monde ne montre
        // que la tranche d'eau autour de soi : un voisin à huit cents mètres
        // en dessous sort du cadre, et jusqu'au 4 décembre 2026 il
        // disparaissait purement et simplement — demandé par Adem en partie,
        // avec deux amis dont il perdait la trace. La règle, elle, tient
        // toute la plongée, donc tout le monde y est, toujours.
        diveAutresJauge() {
            const liste = (this.dive.plongeurs || [])
                .filter((p) => p.playerId !== this.playerId)
                .map((p) => ({
                    playerId: p.playerId, username: p.username,
                    pos: this.divePos(p.profondeur),
                }))
                .sort((a, b) => a.pos - b.pos);
            // ⚠️ UN NOM NE S'ÉCRIT QUE S'IL A LA PLACE. Deux joueurs à la
            // même profondeur, c'est deux pseudos l'un sur l'autre ; à
            // trente, c'est un mur illisible. On garde le point pour tout le
            // monde — c'est lui qui porte l'information — et on n'écrit le
            // nom que lorsqu'il reste de quoi le lire. Même règle que les
            // pseudos de la flotte, qui s'effacent quand ça se serre.
            let dernier = -99;
            liste.forEach((j) => {
                j.nom = (j.pos - dernier) >= 4;
                if (j.nom) dernier = j.pos;
            });
            return liste;
        },
        // Le rail reprend les couleurs des sept strates, aux mêmes hauteurs.
        diveRail() {
            const M = window.DiveMonde;
            if (!M) return 'rgba(255,255,255,.2)';
            const d = M.DECORS[this.dive.decor] || M.DECORS.ocean;
            const arrets = M.PROFONDEURS.map((p, i) => `${d.z[i][2]} ${Math.round(this.divePos(p))}%`);
            return `linear-gradient(180deg, ${arrets.join(', ')})`;
        },

        resumeFamillesDive() {
            const choisies = this.dive.familles || [];
            if (choisies.length >= this.famillesDive.length) return 'Toutes';
            if (!choisies.length) return 'Aucune';
            return this.famillesDive
                .filter((f) => choisies.includes(f.id))
                .map((f) => f.nom)
                .join(', ');
        },

        // Ce que la grille montre : les quatre illustrations de bureau, ou
        // la seule du fil mobile. Voir FOND_MOBILE.
        fondsAffiches() {
            return this.isMobile ? [FOND_MOBILE] : this.fonds;
        },

        // ⚠️ PAS D'« ALÉATOIRE » QUAND IL N'Y A QU'UNE IMAGE. Tirer au sort
        // parmi un seul élément est un bouton qui ment.
        fondAleatoirePossible() {
            return !this.isMobile && this.fonds.length > 1;
        },

        // ════════════════════════════════════════════════
        // 🏠 EST-ON SUR L'ACCUEIL ?
        // ════════════════════════════════════════════════
        // ⚠️ LA CONDITION EST RECOPIÉE DE CELLE DE `.v2-home`, ET C'EST
        // EXACTEMENT LE PROBLÈME QU'ELLE RÈGLE. Elle était écrite en
        // toutes lettres dans le gabarit ; il en faut maintenant une
        // deuxième copie pour le décor, et il y en aura une troisième au
        // prochain élément qui ne vit que là. Trois copies d'une condition
        // à cinq termes divergent au premier changement. Nommée ici, elle
        // n'existe qu'une fois — et `.v2-home` l'utilise aussi.
        surAccueil() {
            return !this.booting && !this.hasJoined
                && !(this.isHost && this.isGameActive)
                && !this.gameInProgress && !this.gameEnded;
        },

        // ════════════════════════════════════════════════
        // 🖼️ LE DÉCOR N'EXISTE QUE SUR LE HUB
        // ════════════════════════════════════════════════
        // ⚠️ `surAccueil` COUVRE TROIS ÉCRANS, ET C'ÉTAIT L'ERREUR. Le hub,
        // les modes et « rejoindre » partagent la même condition — j'y ai
        // accroché l'illustration, qui se retrouvait donc DERRIÈRE la liste
        // des modes et son panneau. Deux personnages à l'écran en même
        // temps, chacun dans sa lumière : la liste devenait illisible et
        // l'illustration du mode n'avait plus de fond à elle.
        //
        // ⚠️ ET LA MÉTÉO SUIT. Elle est accrochée à la même condition :
        // sans ça, la pluie continuerait de tomber sur un écran qui ne
        // montre plus le ciel.
        // 📰 Seulement sur le hub : qui arrive en pleine partie (lien de
        // salon, rafraîchissement) la verra en revenant à l'accueil, pas
        // par-dessus sa question. Elle n'est marquée vue qu'à la fermeture.
        annonceAffichee() {
            return this.annonceAVoir && this.annoncePrete && this.surHub;
        },

        surHub() {
            return this.surAccueil && this.homeScreen === 'hub';
        },

        // ════════════════════════════════════════════════
        // 🪪 UN ECRAN DE FIN EST-IL AFFICHE ?
        // ════════════════════════════════════════════════
        // Sert au bandeau qui invite les invites a se connecter. Il est rendu
        // UNE FOIS, a la racine, pour les six ecrans de fin — plutot que
        // recopie dans chacun.
        //
        // ⚠️ SIX ECRANS, CINQ CONDITIONS, et elles sont reprises telles
        // quelles ici. `gameEnded` seul ne suffit pas : Collect ne s en sert
        // pas (il lit son propre vainqueur), et `gameEnded` peut etre vrai
        // sans qu aucun ecran ne corresponde — le bandeau flotterait alors
        // au-dessus de rien.
        //
        // ⚠️ LE COUPLAGE EST ASSUME : si un ecran change sa condition, celle-ci
        // doit suivre. C est le prix d un bandeau unique, et il est faible —
        // un bandeau qui manque est invisible, la ou six copies divergent sans
        // qu on le voie. Les conditions sont a cote de leur `v-if` dans
        // home.html, cherchez « -fin » ou « winner-screen ».
        ecranDeFin() {
            // Collect : le seul qui ne passe pas par `gameEnded`.
            if (this.col && this.col.etat && this.col.etat.vainqueur) return true;
            if (!this.gameEnded) return false;
            // Quiz et Codanime partagent `.v2-end`.
            if ((this.podiumPlayers || []).length > 0) return true;
            const m = (this.gameEndData || {}).gameMode;
            if (m === 'rush' || m === 'ascension' || m === 'bombanime') return true;
            if (this.lobbyMode === 'choice' && this.ch && this.ch.classement) return true;
            return false;
        },
        // ════════════════════════════════════════════════
        // 🏆 LE PODIUM DE FIN — un seul écran pour tous les modes
        // ════════════════════════════════════════════════
        // Retenu au banc /prototypes/podium-premium (Adem, 7 déc. 2026) : le
        // gagnant à gauche, le classement à droite, l XP et les rubis en bas.
        // Il REMPLACE les écrans de fin propres à chaque mode — leurs `v-if`
        // portent désormais `&& !podium`. Leurs fenêtres de relecture (galerie
        // du Rush, étages d Ascension, plateau de Codanime, réponses de Dive)
        // restent, et s ouvrent par-dessus.
        //
        // ⚠️ CE CALCUL NE FAIT QUE TRADUIRE. Chaque mode envoie sa fin sous
        // une forme à lui ; on la ramène à des lignes { rg, id, nom, av, s, u,
        // sub } ou à des équipes. Le classement reste celui du serveur, jamais
        // retrié ici sauf là où il n en envoie pas (quiz solo).
        podium() {
            const d = this.gameEndData || {};
            const lm = this.lobbyMode;
            const joueurs = this.lobbyPlayers || [];
            // Dive, Choice, Collect et le quiz aux points n envoient pas d avatar :
            // on le retrouve dans le salon par l identifiant.
            const av = (id, f) => {
                if (!f) { const p = joueurs.find(x => x.playerId === id); f = p && p.avatarUrl; }
                return this.srcAvatar(f);
            };
            const fmt = (n) => Number(n || 0).toLocaleString('fr-FR');
            let cle = null, titre = 'Classement', lignes = null, equipes = null, ent = 'VAINQUEUR', cites = null;

            if (this.col && this.col.etat && this.col.etat.vainqueur && this.col.fin >= 2) {
                // Collect : le seul mode qui ne passe pas par `gameEnded`.
                const n = this.col.etat.setsPourGagner;
                cle = 'collect'; titre = 'Premier à poser ses sets';
                lignes = this.colClassement.map(j => ({ rg: j.rang, id: j.playerId, nom: j.nom, av: av(j.playerId), s: j.sets + '/' + n, u: 'sets' }));
            } else if (!this.gameEnded) {
                return null;
            } else if (d.gameMode === 'rush') {
                cle = 'rush'; titre = 'Meilleures séries';
                lignes = (d.classement || []).map((j, i) => ({ rg: i + 1, id: j.playerId, nom: j.username, av: av(j.playerId, j.avatarUrl),
                    s: String(j.record || 0), u: 'série', avant: true, sub: (j.trouves || 0) + ' trouvé' + (j.trouves > 1 ? 's' : '') }));
            } else if (d.gameMode === 'ascension') {
                const total = this.asc.total || this.asc.etages || 15;
                cle = 'ascension'; titre = 'Le sommet';
                lignes = (d.podium || []).map((j, i) => ({ rg: j.rank || i + 1, id: j.playerId, nom: j.username, av: av(j.playerId, j.avatarUrl),
                    s: Math.min(total, (j.floor || 0) + 1) + '/' + total, u: 'étage', sub: j.sommet ? 'au sommet' : '' }));
            } else if (d.gameMode === 'dive') {
                cle = 'dive'; titre = 'Profondeur atteinte';
                lignes = (d.classement || []).map((j, i) => ({ rg: i + 1, id: j.playerId, nom: j.username, av: av(j.playerId),
                    s: '−' + this.diveFmt(j.profondeur), u: 'm', sub: j.record > j.profondeur ? 'record ' + this.diveFmt(j.record) + ' m' : '' }));
            } else if (d.gameMode === 'bombanime') {
                cle = 'bombanime'; titre = 'Dernier survivant';
                const w = d.winner;
                lignes = (d.ranking || []).map((j, i) => {
                    const gagne = !!w && j.playerId === w.playerId;
                    return { rg: j.rank || i + 1, id: j.playerId, nom: j.username, av: av(j.playerId, gagne ? w.avatarUrl : null),
                        s: gagne ? 'Survivant' : 'Éliminé', u: '', sub: '' };
                });
                if (!w) ent = 'AUCUN SURVIVANT';
                // ⚠️ `namesUsed` compte TOUTE la partie (`persosTrouves`, un compteur de
                // salon), pas le vainqueur. Posé sous son nom, même suivi de « dans la
                // partie », il se lisait comme SON score (Adem, 7 déc. 2026) : il vit
                // donc dans l en-tête du classement, à côté du nombre de joueurs.
                // Le mot suit le filtre — on n y cite pas des personnages partout.
                const nc = Number(d.namesUsed) || 0;
                if (nc) {
                    const [un, pl] = d.serie === 'Manganime' ? ['œuvre citée', 'œuvres citées']
                        : d.serie === 'Studio' ? ['studio cité', 'studios cités'] : ['perso cité', 'persos cités'];
                    cites = { n: nc, mot: nc > 1 ? pl : un };
                }
            } else if (lm === 'choice' && this.ch && this.ch.classement) {
                cle = 'choice';
                lignes = this.ch.classement.map((j, i) => ({ rg: i + 1, id: j.playerId, nom: j.username, av: av(j.playerId), s: String(j.manche || 0), u: 'manche' }));
            } else if (d.gameMode === 'codanime') {
                cle = 'codanime';
                const moi = this.playerId;
                equipes = this.codCampsFin.map((c, i) => ({
                    cle: c.team, l: c.team === 'A' ? '青' : '赤', nom: c.nom.replace(/^Équipe (\w)/, (m, x) => 'Équipe ' + x.toUpperCase()),
                    c: c.team === 'A' ? '#2f9bff' : '#ff3b5c', rg: i + 1, score: c.score + '/' + c.total, u: 'cartes',
                    moi: c.joueurs.some(j => j.playerId === moi),
                    joueurs: c.joueurs.map(j => ({ id: j.playerId, nom: j.username, av: av(j.playerId, j.avatar), s: j.espion ? 'Espion' : 'Agent', u: '', espion: !!j.espion })),
                }));
            } else if (d.gameMode === 'rivalry-points' || d.gameMode === 'rivalry-lives') {
                cle = 'classic';
                const vies = d.gameMode === 'rivalry-lives';
                const noms = d.teamNames || this.teamNames || {};
                const tous = d.playersData || [];
                const moi = tous.find(p => p.playerId === this.playerId);
                equipes = this.podiumPlayers.map(t => {
                    const membres = tous.filter(p => p.team === t.team)
                        .sort((a, b) => vies ? ((b.lives || 0) - (a.lives || 0) || (b.correctAnswers || 0) - (a.correctAnswers || 0))
                                             : (b.points || 0) - (a.points || 0));
                    return {
                        cle: t.team, l: this.lettreCamp(t.team), nom: noms[t.team] || ('Équipe ' + this.lettreCamp(t.team)),
                        c: 'var(--camp-' + t.team + ')', rg: t.rank, moi: !!moi && moi.team === t.team,
                        score: vies ? String(t.lives || 0) : fmt(t.points), u: vies ? 'vies' : 'pts',
                        joueurs: membres.map(p => ({ id: p.playerId, nom: p.username, av: av(p.playerId, p.avatarUrl),
                            s: vies ? String(p.lives || 0) : fmt(p.points), u: vies ? 'vies' : 'pts' })),
                    };
                });
            } else if (d.gameMode === 'points' || d.gameMode === 'lives') {
                cle = 'classic';
                const vies = d.gameMode === 'lives';
                const tri = [...(d.playersData || [])].sort((a, b) => vies
                    ? ((b.lives || 0) - (a.lives || 0) || (b.correctAnswers || 0) - (a.correctAnswers || 0))
                    : (b.points || 0) - (a.points || 0));
                // ⚠️ Aux vies sans survivant, l ancien écran restait VIDE (son podium
                // filtrait sur les vies). On classe quand même : le meilleur a tenu
                // le plus longtemps, et le dire vaut mieux qu un écran noir.
                if (vies && !tri.some(p => p.lives > 0)) ent = 'AUCUN SURVIVANT';
                lignes = tri.map((p, i) => ({ rg: i + 1, id: p.playerId, nom: p.username, av: av(p.playerId, p.avatarUrl),
                    s: vies ? (p.lives > 0 ? p.lives + (p.lives > 1 ? ' vies' : ' vie') : 'Éliminé') : fmt(p.points),
                    u: vies ? '' : 'pts', sub: vies ? (p.correctAnswers || 0) + ' bonnes' : '' }));
            } else {
                return null;
            }
            if (lignes && !lignes.length) return null;
            if (equipes && !equipes.length) return null;

            const m = this.modes.find(x => x.id === cle) || (cle === 'choice' ? { kj: '択', name: 'Choice' } : this.modes[0]);
            if (lignes) lignes.forEach(l => { l.moi = l.id === this.playerId; });
            const moi = lignes ? lignes.find(l => l.moi) : null;
            const voir = cle === 'rush' && this.rush.galerie.length ? { t: 'Voir les personnages', f: 'rush' }
                : cle === 'ascension' && this.asc.relEtages.length ? { t: 'Revoir les étages', f: 'asc' }
                : cle === 'codanime' && this.codPlateauFin.length ? { t: 'Revoir le plateau', f: 'cod' }
                : cle === 'dive' && this.dive.relecture.length ? { t: 'Revoir mes réponses', f: 'dive' } : null;
            return {
                cle, kj: m.kj, mode: (m.name || '').toUpperCase(), titre, ent,
                lignes, top: lignes ? lignes.slice(0, 5) : null, moi: moi && moi.rg > 5 ? moi : null,
                vainqueur: lignes ? lignes[0] : null, equipes, voir, cites,
                nb: lignes ? lignes.length : equipes.reduce((x, e) => x + e.joueurs.length, 0),
            };
        },
        podiumActif() { return !!this.podium; },


        // ════════════════════════════════════════════════
        // ✨ LES AURAS DU SALON D ATTENTE
        // ════════════════════════════════════════════════
        // Chaque joueur du salon devient une aura posee a l ecran, pseudo
        // au-dessus. Leur place est TIREE AU SORT, mais pas par le hasard :
        // elle est calculee depuis l identifiant du joueur.
        //
        // ⚠️ C EST LA DECISION CENTRALE, ET ELLE TIENT EN DEUX PROPRIETES.
        // 1. TOUT LE MONDE VOIT LE MEME TABLEAU. Un `Math.random()` par
        //    navigateur donnerait a chacun une disposition differente —
        //    « l aura de Paul » ne serait au meme endroit pour personne, et
        //    designer quelqu un a voix haute deviendrait impossible.
        // 2. UNE AURA NE BOUGE JAMAIS tant que son joueur reste. Si la place
        //    dependait du rang dans la liste, le depart d un seul joueur
        //    ferait sauter toutes les autres d un coup — ce qui se lit comme
        //    un bug, pas comme une animation.
        //
        // ⚠️ UNE GRILLE PLUTOT QU UN TIRAGE LIBRE : deux positions tirees au
        // hasard se chevauchent vite, et a quarante joueurs c est une bouillie.
        // Chaque aura prend une cellule a elle, puis se decale librement DANS
        // sa cellule — l ecart est garanti, l alignement ne se voit pas.
        //
        // ⚠️ LE MILIEU EST RESERVE au bloc « Tu es dans la partie ». Une aura
        // posee dessus le rendrait illisible. Les cellules du centre sont donc
        // retirees du tirage — et rendues si le salon est trop plein pour s en
        // passer, parce qu une aura sur le texte vaut mieux que deux auras
        // l une sur l autre.
        //
        // ℹ️ Les bots comptent comme les autres : `playerCount` les inclut, et
        // un tableau qui montrerait moins d auras que le chiffre annonce juste
        // a cote passerait pour une erreur.
        // ℹ️ `auraTaille` A ETE RETIREE. Elle faisait maigrir les auras quand
        // le salon se remplissait, parce que des ronds de 70 px se
        // chevauchaient aux ~63 px d ecart de la grille a quarante joueurs.
        // L Onde fait 2,6 rem — 42 px — et le probleme n existe plus : une
        // taille unique suffit, et c est une piece mobile en moins.
        auras() {
            const liste = this.lobbyPlayers || [];
            const n = liste.length;
            if (!n) return [];

            const COLS = 8;
            const LIGNES = Math.max(5, Math.ceil(n / COLS));
            const milieu = Math.floor(LIGNES / 2);

            const libres = [];
            const reservees = [];
            for (let r = 0; r < LIGNES; r++) {
                for (let c = 0; c < COLS; c++) {
                    const auCentre = c >= 2 && c <= COLS - 3 && r >= milieu - 1 && r <= milieu + 1;
                    (auCentre ? reservees : libres).push([c, r]);
                }
            }
            const cellules = libres.length >= n ? libres : libres.concat(reservees);

            const prises = new Set();
            return liste.map((p) => {
                const h = this.hacherTexte(String(p.playerId || p.username || ''));
                // Sondage lineaire : si la cellule tiree est deja prise, on
                // avance. Deterministe parce que la liste arrive dans le meme
                // ordre chez tout le monde — c est le serveur qui l ordonne.
                let i = h % cellules.length;
                while (prises.has(i)) i = (i + 1) % cellules.length;
                prises.add(i);
                const [c, r] = cellules[i];

                // Le decalage dans la cellule sort du MEME hachage : une seule
                // source, donc une seule chose a ne pas faire varier.
                const jx = ((h >>> 7) % 1000) / 1000;
                const jy = ((h >>> 17) % 1000) / 1000;
                return {
                    playerId: p.playerId,
                    username: p.username,
                    // ⚠️ `avatarUrl` VIENT DU SALON et il est deja utilisable
                    // tel quel : on le pose en `:src` direct, surtout pas dans
                    // `srcAvatar()`, qui attend un NOM DE FICHIER et renverrait
                    // l URL telle quelle sans son jeton de version.
                    avatarUrl: p.avatarUrl || null,
                    estBot: !!p.estBot,
                    // ⚠️ UNE MARGE AUX BORDS. Le mobilier de la page vit la —
                    // le bouton de sortie a gauche, la bande d astuces en bas.
                    // Mesure faite : aucune aura ne masque un element cliquable
                    // (elles passent dessous), mais une aura posee SUR le
                    // bouton de sortie reste moche. On rentre donc le nuage.
                    // ℹ️ C est pris sur l ecart entre auras : a quarante
                    // joueurs elles se frolent. En dessous de vingt, elles sont
                    // a plus de cent pixels l une de l autre.
                    x: (6 + ((c + 0.2 + jx * 0.6) / COLS) * 88),
                    y: (5 + ((r + 0.2 + jy * 0.6) / LIGNES) * 90),
                    // Le pulse de chacune part a son heure et a son rythme :
                    // synchronisees, quarante auras battraient comme un seul
                    // coeur, ce qui est joli deux secondes et lassant ensuite.
                    retard: -((h >>> 3) % 400) / 100,
                    duree: 3.2 + ((h >>> 23) % 200) / 100,
                };
            });
        },

        // ════════════════════════════════════════════════
        // 🏅 Niveau et titre — DEDUITS de l xp, jamais stockes
        // ════════════════════════════════════════════════
        // Voir `XP_BASE` / `XP_PAS` en tete de fichier pour le pourquoi.
        niveauJoueur() {
            return niveauPourXp(this.compteXp);
        },

        // ⚠️ J'AVAIS ÉCRIT ICI UN SECOND `rangJoueur`, ET IL A ÉTÉ RETIRÉ.
        // Le vrai existe plus bas — il appelle `titrePourNiveau` et rend un
        // OBJET { palier, division, nom, couleur, cumul }. Dans un littéral
        // d'objet, c'est la DERNIÈRE clé du même nom qui gagne : la mienne
        // était donc morte, et le gabarit affichait l'objet du jeu converti
        // en texte, c'est-à-dire du JSON brut en plein milieu de la fiche.
        // Deux leçons : un doublon de clé ne lève aucune erreur, et
        // `grep` sur un nom de propriété vaut mieux qu'une supposition.
        // Ce qu il reste a faire DANS le niveau courant : c est ce chiffre
        // qu on montre, pas l xp totale — « 80 / 300 » dit quoi faire,
        // « 1280 » ne dit rien.
        //
        // ⚠️ Un MODULO ne marche plus depuis que le palier grandit : il
        // supposait tous les niveaux de meme prix. On retranche donc le
        // cumule du niveau courant, qui est la seule facon juste.
        xpDansNiveau() {
            return Math.max(0, (Number(this.compteXp) || 0) - xpCumulee(this.niveauJoueur));
        },
        // ⚠️ Et le denominateur CHANGE a chaque niveau : c est le prix de
        // celui-ci, pas une constante. L ecrire en dur figerait la barre sur
        // le prix du niveau 2 et elle deborderait des le niveau 3.
        xpParNiveau() {
            return xpCumulee(this.niveauJoueur + 1) - xpCumulee(this.niveauJoueur);
        },
        // La part remplie, de 0 a 1. Sert a la barre ET a l anneau.
        //
        // ⚠️ Un prix NUL veut dire « il n y a pas de rang apres », donc DIVIN :
        // la barre est pleine, pas vide. Elle rendait zero, et le sommet de
        // l echelle s affichait comme un depart — l exact contraire de ce qu il
        // represente. Le cas n existait pas avant les paliers : l ancienne
        // courbe montait a l infini, il y avait toujours un niveau suivant.
        xpPart() {
            const p = this.xpParNiveau;
            if (!p) return 1;
            return Math.min(1, this.xpDansNiveau / p);
        },
        // 🏅 LE RANG — Novice, Apprenti… Il se DEDUIT du niveau, personne ne
        // le donne, et il s affiche en permanence.
        //
        // ⚠️ A ne pas confondre avec le TITRE juste en dessous : le rang dit
        // ou l on en est, le titre dit ce qu on a obtenu. Ils ont longtemps
        // ete la meme chose sur cette carte, et c est ce qui rendait l un des
        // deux incomprehensible.
        rangJoueur() {
            return titrePourNiveau(this.niveauJoueur);
        },

        // 🎖️ LE TITRE PORTE, compose de ses deux emplacements.
        //
        // ⚠️ Rend une CHAINE VIDE quand il n en porte aucun — c est le cas de
        // presque tout le monde —, et le gabarit teste cette chaine pour ne
        // pas afficher de ligne du tout. `composerTitre` vient du catalogue
        // partage (`src/script/titres.js`), charge avant ce fichier.
        titrePorte() {
            return composerTitre(this.titrePrefixe, this.titreSuffixe);
        },

        // © L ANNEE DU PIED DE PAGE.
        //
        // ⚠️ CALCULEE, JAMAIS ECRITE EN DUR. Un « © 2026 » fige est le genre
        // de detail qui trahit un site laisse a l abandon des le 1er janvier
        // suivant — et personne ne pense a le changer, parce que personne ne
        // le relit. Une ligne de code vaut mieux qu un rappel annuel.
        annee() {
            return new Date().getFullYear();
        },

        // 📊 LE TAUX DE VICTOIRE — victoires sur parties jouees.
        //
        // ⚠️ Il se CALCULE ici et ne vient pas de la base : les deux nombres
        // y sont deja, et une troisieme colonne a tenir d accord avec elles
        // finirait par diverger le jour ou l on corrigera un compteur depuis
        // le panneau.
        //
        // ⚠️ AUCUNE PARTIE REND UN TIRET, pas « 0 % ». Zero pour cent se lit
        // « tu perds toujours », ce qui est faux de qui n a jamais joue —
        // c est le meme tiret que les autres lignes montrent a un invite.
        tauxVictoire() {
            const parties = Number(this.compteParties) || 0;
            if (!parties) return '—';
            const victoires = Number(this.compteVictoires) || 0;
            return Math.round((victoires / parties) * 100) + ' %';
        },
        // ⚠️ L anneau est un trace SVG, pas un degrade conique : seul un trace
        // peut avoir des BOUTS ARRONDIS, et sans eux une progression de 3 %
        // ressemble a un eclat de poussiere plutot qu au debut de quelque
        // chose. Le perimetre se calcule ici une fois pour toutes.
        anneauPerimetre() {
            return 2 * Math.PI * 24.2;
        },
        anneauReste() {
            return this.anneauPerimetre * (1 - this.xpPart);
        },

        // 💀 Éliminé de la manche en cours.
        //
        // ⚠️ Sert à GRISER les bonus, pas à les cacher. Un joueur sorti garde
        // ses cartes gagnées sous les yeux — il voit ce qu il avait, il ne
        // peut simplement plus s en servir. Les faire disparaître donnerait
        // l impression qu on les lui a repris.
        //
        // Le serveur refuse de son côté (« eliminated ») : ceci n est que
        // l affichage, jamais le garde-fou.
        estElimine() {
            return this.lobbyMode === 'bombanime'
                && this.bombanime.active
                && this.playerLives <= 0;
        },

        // Le nombre de modes annoncé sur l'accueil se DÉDUIT de la liste, il
        // ne s'écrit pas à la main : un mode ajouté se compte tout seul, et
        // un mode « bientôt » ne se compte pas — on n'annonce que ce qui se joue.
        // Les sept braises des boutons de l'accueil. Écrites à la main dans le
        // gabarit, elles seraient parfaitement alignées et régulières — ce qui se
        // voit tout de suite. Abscisse, retard et durée sont décalés pour chacune.
        // 🫧 Les bulles qui montent dans le pavé du mode vedette. Même règle
        // que les braises : écrites à la main elles seraient régulières, et
        // ça se voit. Taille, abscisse, durée, retard et dérive varient.
        bullesVedette() {
            return Array.from({ length: 14 }, (_, i) => ({
                '--t': (6 + (i * 7) % 14) + 'px',
                '--x': ((i * 37) % 95) + '%',
                '--d': (3 + (i * 0.43) % 3).toFixed(2) + 's',
                '--r': (-(i * 0.71) % 6).toFixed(2) + 's',
                '--dx': (((i * 13) % 40) - 20) + 'px',
            }));
        },
        braises() {
            return Array.from({ length: 7 }, (_, i) => ({
                left: (6 + i * 13 + (i % 3) * 4) + '%',
                animationDelay: (i * 0.19).toFixed(2) + 's',
                animationDuration: (1.25 + (i % 4) * 0.22).toFixed(2) + 's',
            }));
        },

        // Les motifs de signalement réellement proposés. Ceux marqués « siPreuve »
        // n'apparaissent que si la question révélée porte bien un lien de preuve.
        // ⚠️ Ce tri se fait ICI et non par un « v-if » sur le « v-for » du gabarit :
        // en Vue 3 le « v-if » passe en premier et « m » n'y existe pas encore.
        reportReasonsVisibles() {
            const aPreuve = !!(this.questionResults && this.questionResults.proofUrl);
            return this.reportReasons.filter(m => !m.siPreuve || aPreuve);
        },

        nbModes() {
            return this.modes.filter(m => !m.soon).length;
        },

        // Le mode à venir qu'annonce la bannière de l'accueil : le PREMIER
        // marqué « soon ». Aucun, et la bannière n'existe pas — il n'y a rien
        // à défaire le jour où le mode s'ouvre, il suffit de retirer son
        // drapeau et l'annonce disparaît avec le badge de sa carte.
        // ⚠️ S'il y en avait deux un jour, c'est le premier de la liste qui
        // passe : une bannière qui annonce deux choses n'en annonce aucune.
        // ⚠️ DEUX NOTIONS DISTINCTES, ET ELLES ÉTAIENT CONFONDUES.
        //
        // `soon` veut dire « VERROUILLÉ » : carte grisée, bouton « Bientôt
        // disponible », portrait en silhouette. `annonce` veut dire « je
        // m'affiche sur l'accueil ». Les deux allaient ensemble tant qu'un
        // mode à venir était forcément injouable — mais Dive portait
        // `soon: !EN_LOCAL`, donc À LA MAISON il était jouable, et la bannière
        // disparaissait pile là où Adem voulait la regarder (3 déc. 2026).
        //
        // Avec `annonce`, on peut jouer un mode chez soi ET voir comment il
        // sera présenté en ligne. Dive est ouvert depuis le 4 décembre 2026 et
        // n'a plus que `nouveau` ; c'est Clash qui porte maintenant les deux.
        // ⚠️ UNE NOUVEAUTÉ PASSE AVANT UNE PROMESSE, posé le 4 décembre 2026.
        // Un mode qui vient de SORTIR se clique ; un mode à venir se regarde.
        // Tant que les deux cohabitent — Dive qui sort, Clash qui se prépare
        // — c'est le jouable qui occupe la bandelette : une place, et on la
        // donne à celui sur lequel on peut appuyer.
        modeAVenir() {
            return this.modes.find(m => m.nouveau)
                || this.modes.find(m => m.annonce || m.soon) || null;
        },

        // Les deux compteurs de l'accueil s'arrondissent VERS LE BAS, avec un
        // « + » : la banque à la centaine (2411 → +2400), les parties à la
        // dizaine (33 → +30). Le compte exact vieillit mal — il change à
        // chaque ajout, et personne ne se souvient de l'ancien pour voir
        // qu'il a monté. L'ordre de grandeur, lui, ne bouge qu'aux vrais
        // paliers, et c'est la seule chose qu'on cherche à cet endroit.
        //
        // ⚠️ Sous le pas, on montre le compte EXACT : un « +0 » annoncerait
        // une banque vide sur la page qui vient justement vanter sa taille.
        // Ça n'arrive qu'au démarrage d'un serveur qui n'a rien chargé, et
        // c'est précisément le moment où l'on ne veut pas mentir.
        //
        // ⚠️ Ils rendent un OBJET et non une chaîne : le « + » est un
        // élément à lui dans le gabarit, pour qu'on puisse l'écarter du
        // chiffre — collé, il se lit comme son premier signe.
        questionsArrondies() {
            return this.arrondiVague(this.homeStats.questionsCount, 100);
        },

        partiesArrondies() {
            return this.arrondiVague(this.homeStats.gamesPlayed, 10);
        },

        // 🕵️ Ai-je le droit de marquer une carte en ce moment ?
        //
        // ⚠️ Ce n'est QU'UN CONFORT D'AFFICHAGE : le serveur refuse de toute
        // façon, et c'est lui qui fait foi. On s'en sert pour griser les
        // cartes plutôt que pour protéger quoi que ce soit — un garde-fou
        // posé seulement ici se contournerait depuis la console.
        codPeutVoter() {
            const c = this.cod;
            return c.enCours && c.phase === 'vote'
                && !c.jeSuisEspion && c.monEquipe && c.monEquipe === c.tourDe;
        },

        // L'espion du tour, c'est moi ?
        codMonTourDAnnoncer() {
            const c = this.cod;
            return c.enCours && c.phase === 'indice'
                && c.jeSuisEspion && c.monEquipe === c.tourDe;
        },

        // Le plafond que l'espion peut annoncer : jamais plus que ce qu'il
        // reste à son équipe, sinon elle pourrait engager plus de cartes
        // qu'elle n'en possède.
        codMaxIndice() {
            const c = this.cod;
            const reste = c.monEquipe ? (c.restant[c.monEquipe] || 0) : 0;
            return Math.max(0, Math.min(9, reste));
        },

        // La suite des nombres annonçables, dans l'ordre du sélecteur.
        // ⚠️ L'∞ est EN BOUT DE COURSE et le 0 au début, parce que c'est
        // l'ordre de ce qu'ils promettent : rien, une, deux… tout. Les mettre
        // côte à côte — les deux « illimités » — aurait été vrai
        // mécaniquement et faux à l'usage : on choisit 0 pour écarter, ∞ pour
        // tout rouvrir, et ces deux gestes n'arrivent pas au même moment de
        // la partie.
        codNombres() {
            const l = [];
            for (let n = 0; n <= this.codMaxIndice; n++) l.push(n);
            l.push(-1);
            return l;
        },

        // ⚠️ IL Y AVAIT ICI `codCarteMenee` — la carte la mieux marquée, celle
        // sur laquelle on dessinait les agents qui n'avaient pas cliqué. Elle
        // se définissait par rapport au seuil (`max < seuil`), donc elle est
        // partie avec lui : sans seuil, « la carte qui mène » ne mène vers
        // rien.

        // 👁️ VOIS-JE LES VINGT-CINQ CAMPS ?
        //
        // ⚠️ Deux rangs répondent oui pour deux raisons différentes, et c'est
        // pourquoi ça mérite un nom. L'espion voit tout parce que c'est son
        // rôle de faire deviner ; le spectateur voit tout parce qu'un
        // spectateur à qui l'on cacherait les couleurs regarderait des
        // portraits anonymes en écoutant les autres parler de bleu et de
        // rouge — il verrait le dos de la partie.
        //
        // ⚠️ Et c'est bien une question de VUE, jamais de droits : partout où
        // il s'agit de pouvoir faire quelque chose, c'est `jeSuisEspion` et
        // `monEquipe` qui parlent, pas celle-ci.
        codVoitTout() {
            return !!(this.cod.jeSuisEspion || this.cod.jeSuisSpectateur);
        },

        codResteSec() {
            return Math.ceil((this.cod.reste || 0) / 1000);
        },

        // ⚠️ La ligne au-dessus du temps dit l'ÉTAT DU TOUR, pas la règle du
        // jeu. « Vos agents sont en pleine déduction » rappelle à chacun son
        // rôle toutes les deux minutes — et c'est en plus le vocabulaire du
        // jeu dont on s'inspire. Deux mots suffisent à dire ce qui se passe.
        codEtatTexte() {
            const c = this.cod;
            if (!c.enCours) return '';
            // ⚠️ « Transmission de l indice » TIENT MAINTENANT, et c est
            // le passage a deux lignes qui l a permis : la ligne vit dans
            // une colonne de treize rem, ou « Transmission en cours »
            // debordait — on l avait donc coupee a « Transmission… », ce
            // qui ne disait plus CE QUI se transmet. Deux lignes courtes
            // valent mieux qu une ligne tronquee, et la place est
            // reservee de toute facon.
            if (c.phase === 'indice') return 'Transmission de l’indice';
            // ⚠️ LE TEXTE DÉPEND DE QUI REGARDE, et il le faut. « Vos
            // partenaires réfléchissent » partait à TOUT LE MONDE : les
            // agents qui étaient justement en train de deviner lisaient
            // qu'on attendait quelqu'un d'autre, au moment précis où c'était
            // à eux de cliquer.
            //
            // ⚠️ Et il tient pendant la RÉVÉLATION aussi, tant que le tour
            // leur appartient : après une bonne carte la chaîne continue,
            // donc ils peuvent encore jouer. Le laisser vide là leur disait
            // « c'est fini » une seconde avant que ça reparte.
            if (c.phase === 'vote' || c.phase === 'revelation') {
                // 👁️ LE SPECTATEUR N'A PAS D'ADVERSAIRES, donc pas la phrase
                // du camp qui regarde. Sans ce cas, la seule ligne qu'il
                // pouvait lire était « Vos adversaires réfléchissent… » —
                // deux tours sur deux, pour quelqu'un qui n'affronte
                // personne. Il reçoit donc la seule chose qui le concerne :
                // QUI est en train de jouer.
                if (c.jeSuisSpectateur) {
                    return c.tourDe === 'B' ? 'Le camp rouge réfléchit…' : 'Le camp bleu réfléchit…';
                }
                if (c.tourDe && c.tourDe === c.monEquipe) {
                    // ⚠️ « À vous de deviner ! » avec un POINT D EXCLAMATION
                    // et non trois points : les points de suspension disent
                    // qu on attend quelqu un, or ici c est a celui qui lit
                    // de jouer. La ponctuation seule changeait le sens de
                    // la phrase.
                    return c.jeSuisEspion ? 'Les agents réfléchissent…' : 'À vous de deviner !';
                }
                // ⚠️ ET LE CAMP QUI REGARDE A SA PHRASE AUSSI. Il n'avait
                // rien : le bandeau se vidait pendant tout le tour adverse,
                // et un écran où le temps s'écoule sous un espace blanc se
                // lit comme un écran en panne. Le rang qui s'allume en face
                // dit À QUI c'est le tour ; cette ligne dit ce qu'on attend.
                return 'Vos adversaires réfléchissent…';
            }
            return '';
        },

        // 🤖 Le Master est-il dans le salon ? On le DÉDUIT de la liste des
        // joueurs plutôt que de tenir un drapeau à part : le serveur peut
        // refuser la bascule (salon plein, partie lancée), et un drapeau
        // local afficherait alors « Oui » sur un Master absent.
        // ⚠️ `estMaster` et non `estBot` : un salon rempli de bots de mise
        // au point aurait affiché « Master : Oui » sans Master.
        masterPresent() {
            return (this.lobbyPlayers || []).some(p => p.estMaster);
        },

        // 🆕 v2 — mode actuellement sélectionné sur l'accueil
        // Le survol prévisualise, le clic verrouille : en sortant de la liste on
        // revient au mode verrouillé.
        serieFilterName() {
            const f = this.serieCartes.find(x => x.id === this.serieFilter);
            return f ? f.name : 'Tout';
        },

        // Le serveur refuse en dessous de 2 joueurs : on grise plutot que d avertir
        canStart() {
            if (this.playerCount < this.minPourDemarrer) return false;
            // En camps, le serveur refuse de lancer s il n y a qu un camp
            // peuplé. Le bouton le dit avant, plutôt que de laisser l hôte
            // cliquer dans le vide.
            if (this.lobbyMode === 'rivalry' && this.campsEnJeu.length < 2) return false;
            // 🕵️ Codanime veut DEUX espions et au moins un agent de chaque
            // côté. Le serveur refuse déjà, mais il le fait après le clic :
            // le bouton doit le dire avant, sinon on clique dans le vide.
            if (this.lobbyMode === 'codanime' && this.codManque) return false;
            return true;
        },

        // Ce qui manque à Codanime pour pouvoir partir, en clair — ou une
        // chaîne vide si tout est prêt. Sert au bouton ET à son infobulle,
        // pour qu'ils ne puissent pas se contredire.
        codManque() {
            if (this.lobbyMode !== 'codanime') return '';
            const e = this.cod.equipes;
            if (!e) return 'Composition inconnue';
            const sansEspion = ['A', 'B'].filter(c => !e[c].espion);
            if (sansEspion.length) {
                return sansEspion.length === 2
                    ? 'Il faut un espion dans chaque équipe'
                    : 'Il manque l’espion de l’équipe ' + this.codNomEquipe(sansEspion[0]).toLowerCase();
            }
            const sansAgent = ['A', 'B'].filter(c => !(e[c].agents || []).length);
            if (sansAgent.length) {
                return sansAgent.length === 2
                    ? 'Il faut au moins un agent dans chaque équipe'
                    : 'Il manque un agent dans l’équipe ' + this.codNomEquipe(sansAgent[0]).toLowerCase();
            }
            return '';
        },

        // Une question est-elle en cours ? C'est ce qui décide, sur téléphone,
        // que le coin bas-gauche appartient aux jetons et pas à la sortie.
        //
        // ⚠️ Sans `questionShown` ni `bonusShown`, à dessein. Ces deux-là ne
        // disent pas « il n'y a pas de question », ils disent « les jetons ne
        // sont pas ENCORE arrivés » — ils tiennent un retard de 650 ms entre
        // deux questions, le temps que le panel se pose. Le bouton quitter
        // revenait donc pendant ce creux, puis repartait aussitôt : il
        // clignotait à chaque question, et les jetons semblaient attendre
        // qu'il ait fini de sortir. Le coin reste simplement vide.
        // ⚠️ IL DIT « UNE QUESTION DE QUIZ EST À L'ÉCRAN », et rien d'autre.
        // Deux choses le lisent : la barre de jetons, qui n'existe que dans le
        // quiz, et le bouton de SORTIE, qui se range pour lui laisser le coin
        // bas gauche sur téléphone.
        //
        // ⚠️ C'ÉTAIT UNE LISTE NOIRE — « tout sauf BombAnime » — écrite quand
        // il n'y avait que deux modes. Rush, Collect, Ascension, Choice et
        // Codanime sont arrivés depuis, et tous y répondaient OUI : sur
        // téléphone, le bouton pour quitter la partie restait donc caché du
        // début à la fin dans cinq modes sur sept. Mesuré dans Codanime :
        // `visibility: hidden`, dans le coin, pendant toute la partie.
        // La liste blanche ne peut pas vieillir de la même façon — un mode
        // ajouté demain n'est pas un quiz tant qu'on ne l'a pas écrit ici.
        questionEnCours() {
            const quiz = this.lobbyMode === 'classic' || this.lobbyMode === 'rivalry';
            return quiz && this.gameInProgress && !this.gameEnded && !this.showResults
                && this.bonusEnabled && !this.estSpectateur;
        },

        // ════════════════════════════════════════════
        // ✅❌ CHOICE — ce que l'arène a besoin de savoir
        // ════════════════════════════════════════════
        jeSuisVivantChoice() {
            const moi = this.ch.joueurs.find(j => j.playerId === this.playerId);
            return !!moi && moi.vivant;
        },
        chVivants() {
            return this.ch.joueurs.filter(j => j.vivant);
        },
        // Les trois tas. ⚠️ Quand « voir les autres » est éteint, le serveur
        // n'envoie PAS le camp : tout le monde reste donc au milieu à
        // l'écran, et c'est voulu — on sait seulement combien ont choisi.
        chTasMilieu() {
            return this.chVivants.filter(j => !j.camp);
        },
        chTasVrai() {
            return this.chVivants.filter(j => j.camp === 'v');
        },
        chTasFaux() {
            return this.chVivants.filter(j => j.camp === 'f');
        },
        // ⚠️ Plus de part de chrono calculée ici : la jauge coule par une
        // ANIMATION CSS, calée une fois par manche dans `lancerChronoChoice`.
        // Recalculer sa largeur à chaque tic la faisait avancer par paliers
        // de 100 ms — dix saccades par seconde, et ça se voyait. Elle ne
        // porte toujours AUCUN chiffre : même échelle que la mèche de
        // BombAnime, un compteur permettrait de résoudre la manche de tête.
        // Le camp qui tombe, une fois la révélation arrivée. 'v' ou 'f', ou
        // null si la manche est nulle (personne n'avait trouvé).
        chCampPerdant() {
            const r = this.ch.revelation;
            if (!r || r.nulle) return null;
            return r.bonne ? 'f' : 'v';
        },
        chAiJuste() {
            const r = this.ch.revelation;
            if (!r || this.ch.monCamp === null) return null;
            return (this.ch.monCamp === 'v') === r.bonne;
        },
        // Le podium s'arrête à cinq : au-delà, la boîte déborde sur
        // téléphone et personne ne lit la huitième ligne. Celui qui n'y est
        // pas apprend son rang par la ligne « tu termines ».
        chPodium() {
            return (this.ch.classement || []).slice(0, 5);
        },
        monRangChoice() {
            const i = (this.ch.classement || []).findIndex(j => j.playerId === this.playerId);
            return i < 0 ? 0 : i + 1;
        },

        // La barre de jetons est-elle à l'écran ? Même chose, plus les deux
        // retards d'entrée.
        barreBonusVisible() {
            return this.questionEnCours && this.questionShown && this.bonusShown;
        },

        // Combien de joueurs il faut pour lancer CE salon.
        //
        // ⚠️ Deux au plancher pour tout le monde — « de base shonenmaster est
        // conçu pour jouer à plusieurs » —, dix pour le quiz. BombAnime y
        // échappe par le bot, qui compte comme joueur : un humain plus le
        // partenaire font deux.
        minPourDemarrer() {
            // ⚠️ Chaque plancher a SA raison, d'où la table plutôt qu'un
            // ternaire — et surtout, il doit s'accorder au `min` écrit sur la
            // carte du mode, que le joueur a lu avant d'ouvrir le salon.
            if (this.lobbyMode === 'classic' || this.lobbyMode === 'rivalry') return MIN_CLASSIQUE;
            // ⚠️ CODANIME EN DEMANDE QUATRE, et ce n'est pas cosmétique : il
            // faut un espion ET un agent de chaque côté, sinon personne ne peut
            // voter et la manche ne peut pas se jouer. Sa carte annonce 4
            // depuis toujours ; ce calcul, lui, rendait 2 — le salon se
            // lançait donc à deux, injouable, et l'écran annonçait
            // « 2 minimum » juste en dessous d'une carte qui disait 4.
            if (this.lobbyMode === 'codanime') return 4;
            // 🌊 DIVE SE JOUE SEUL, et sa carte annonce 1. C'est un mode
            // solo-simultané comme Rush : personne n'attend son tour, et une
            // descente contre son propre record se tient très bien. Le
            // serveur l'accepte (`DIVE_CONFIG.MIN_PLAYERS`), donc l'écran ne
            // doit pas réclamer un second joueur qui ne sert à rien.
            if (this.lobbyMode === 'dive') return 1;
            // ⚔️ CLASH EST UN MODE SOLO, et sa carte annonce 1. L'Arène se
            // joue contre son propre record : chacun enchaîne sa suite de
            // duels sans attendre personne, exactement comme Rush et Dive.
            // Le serveur l'accepte déjà — il démarre à un joueur — donc
            // l'écran ne doit pas réclamer un second joueur qui ne changerait
            // rien à la partie.
            if (this.lobbyMode === 'clash') return 1;
            return 2;
        },

        // Ce qu il manque pour démarrer, pour le dire à l hôte plutôt que de
        // lui laisser un bouton gris sans explication.
        joueursManquants() {
            return Math.max(0, this.minPourDemarrer - this.playerCount);
        },

        campsRemplis() {
            const c = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
            (this.lobbyPlayers || []).forEach(p => { if (c[p.team] !== undefined) c[p.team]++; });
            return c;
        },

        // ⚠️ Les camps QUI EXISTENT, c est-à-dire ceux qui ont quelqu un. Il
        // n y a pas de liste de camps déclarés : le nombre de camps d une
        // partie EST le nombre de camps peuplés.
        campsEnJeu() {
            const c = this.campsRemplis;
            return [1, 2, 3, 4, 5].filter(t => c[t] > 0);
        },

        // 🔤 Les vignettes, dans l ordre où l hôte veut les voir.
        //
        // ⚠️ Un tri d AFFICHAGE, et rien d autre : il ne touche ni aux camps,
        // ni au serveur, ni à la partie. L ordre d arrivée reste la source —
        // on ne fait que le relire autrement.
        //
        // Les joueurs sans camp passent en dernier plutôt qu en premier : ils
        // sont l exception, et les voir en tête donnerait l impression que la
        // répartition a échoué.
        joueursAffiches() {
            const l = this.lobbyPlayers || [];
            // 🕵️ Codanime range TOUJOURS par camp, sans bouton « Trier » :
            // ses deux équipes sont la structure même du mode, pas un
            // réglage qu'on active. Et l'espion passe devant ses agents.
            if (this.lobbyMode === 'codanime') {
                const rang = (p) => {
                    // 👁️ Les spectateurs TOUT À LA FIN, après même les sans
                    // camp. ⚠️ Et dans cet ordre-là, pas l'inverse : « sans
                    // équipe » est un accident que l'hôte doit voir et
                    // corriger, « spectateur » est un choix qu'il vient de
                    // faire. Ce qui appelle un geste passe devant ce qui est
                    // réglé.
                    if (this.codEstSpectateur(p.playerId)) return 10;
                    const c = this.codCampDe(p.playerId);
                    if (!c) return 9;
                    return (c === 'A' ? 0 : 4) + (this.codEstEspion(p.playerId) ? 0 : 1);
                };
                return l.slice().sort((a, b) => rang(a) - rang(b));
            }
            // ⚖️ En équipes, TOUJOURS par camp (Adem, 7 déc. 2026) : c était un
            // bouton « Trier », et l on ne voyait qui jouait avec qui qu après
            // avoir pensé à cliquer. Le tri est stable : dans un camp, l ordre
            // d arrivée tient.
            if (this.lobbyMode !== 'rivalry') return l;
            return l.slice().sort((a, b) => (a.team || 99) - (b.team || 99));
        },

        // La signature de l ordre affiché : ce que surveille le glissement.
        ordreDuSalon() {
            if (this.lobbyMode !== 'rivalry' && this.lobbyMode !== 'codanime') return '';
            return (this.joueursAffiches || []).map(p => p.playerId + ':' + (p.team || '') + ':' + (this.lobbyMode === 'codanime' ? this.codCampDe(p.playerId) : '')).join('|');
        },

        // Les camps du salon, pour que l'hôte voie l'équilibre avant de lancer
        campsDuSalon() {
            const c = this.campsRemplis;
            return this.campsEnJeu.map(t => ({ team: t, nom: this.teamNames[t], n: c[t] }));
        },

        startTitle() {
            if (this.playerCount < this.minPourDemarrer) {
                return 'Il faut au moins ' + this.minPourDemarrer + ' joueurs'
                    + (this.joueursManquants ? ' — il en manque ' + this.joueursManquants : '');
            }
            // ⚠️ Le garde a changé de nature : il exigeait que les camps 1 ET
            // 2 soient remplis. Un camp n existant plus que s il a du monde,
            // la seule chose à refuser est qu il n y en ait qu UN — on ne joue
            // pas un affrontement tout seul.
            if (this.lobbyMode === 'rivalry' && this.campsEnJeu.length < 2) {
                return 'Il faut au moins deux camps avec des joueurs';
            }
            // ⚠️ La MÊME source que `canStart`, jamais un second message
            // écrit à côté : un bouton grisé dont l'infobulle dit autre chose
            // que la vraie raison fait chercher au mauvais endroit.
            if (this.lobbyMode === 'codanime' && this.codManque) return this.codManque;
            return 'Démarrer la partie';
        },

        // Le mode du salon, en ENTIER — la salle d attente a besoin de son
        // kanji et de sa couleur, pas seulement de son nom.
        // ⚠️ `rivalry` n est plus un mode mais un reglage du Classique : il
        // n est pas dans la table, et sans ce repli la salle d attente
        // retomberait sur le premier mode venu.
        modeDuSalon() {
            const id = this.lobbyMode === 'rivalry' ? 'classic' : this.lobbyMode;
            return this.modes.find(m => m.id === id) || this.modes[0];
        },

        // ❓ L'ancre du mode sur /regles — ses sections portent le nom français.
        // Un mode sans fiche rend null, et le « ? » ne s'affiche pas.
        ancreRegles() {
            const A = { classic: 'classique', rivalry: 'classique', bombanime: 'bombanime', rush: 'rush',
                ascension: 'ascension', collect: 'collect', codanime: 'codanime', dive: 'dive', clash: 'clash' };
            return A[this.lobbyMode] || null;
        },

        modeLabel() {
            // 'rivalry' n'est plus un mode mais un réglage du quiz : le badge ne
            // le trouvait pas dans la liste et retombait sur « Salon ».
            if (this.lobbyMode === 'rivalry') return 'Classique';
            const m = this.modes.find(x => x.id === this.lobbyMode);
            return m ? m.name : 'Classique';
        },

        // 🃏 CE QUE LA CARTE AFFICHE — tout se DEDUIT de la reponse, rien ne
        // s y stocke en double.
        //
        // ⚠️ LE RANG VIENT DE `niveaux.js`, comme partout ailleurs. Le serveur
        // n envoie que l xp : un rang calcule la-bas et un autre calcule ici
        // auraient fini par se contredire sur la carte d un joueur et sur son
        // propre profil, pour le meme compte.
        carteRang() {
            if (!this.carteJoueur) return { nom: '', couleur: '#9a9aa6' };
            return titrePourNiveau(niveauPourXp(this.carteJoueur.xp || 0));
        },
        carteTitre() {
            if (!this.carteJoueur) return '';
            return composerTitre(this.carteJoueur.titrePrefixe, this.carteJoueur.titreSuffixe);
        },
        // 👑 Le jeton : il ne dit pas « bon joueur », il dit « a gagne sa
        // derniere ». C est la seule distinction de la carte qui parle du
        // PRESENT — le rang se gagne sur des mois, la place bouge a peine.
        cartePremier() {
            const d = this.carteJoueur && this.carteJoueur.dernier;
            return !!(d && d.place === 1);
        },
        // ⚠️ LE NOM DU MODE S AFFICHE MEME QUAND LE MODE N EST PAS CLASSE, et
        // c est un retour en arriere assume. Le bloc entier disparaissait pour
        // Codanime, au motif que deux tirets se prendraient pour une panne —
        // sauf que ce qui partait avec les tirets, c etait le NOM DU MODE.
        // Resultat : la carte ouverte dans un salon Codanime ne disait nulle
        // part de quel mode elle parlait, et ses chiffres du bas (parties,
        // victoires, taux) sont TOUS MODES CONFONDUS — on les lisait donc
        // comme ceux de Codanime. Le silence mentait plus que les tirets.
        // ⚠️ ET LE BLOC GARDE SES DEUX TUILES, remplies de tirets. Un
        // `carteModeClasse` a existe ici pour les masquer sur un mode non
        // classe : retire, parce que la carte changeait alors de FORME d un
        // salon a l autre, ce qui se remarque plus qu un chiffre manquant.
        // Les tirets viennent de la route, qui rend `placeMode` et `dernier`
        // a `null` pour un mode absent de `CLASSEMENT_MODES`.
        // ⚠️ `MODES_CLASSES` a disparu du haut du fichier avec lui : plus
        // rien cote navigateur n avait besoin de connaitre cette liste.
        // ⚠️ `rivalry` EST UN REGLAGE DU CLASSIQUE, pas un mode : le serveur
        // ne le connait pas, et `CLASSEMENT_MODES` non plus. Il est traduit
        // ici comme il l est dans `modeLabel`, et dans `chargerCarte`.
        carteModeNom() {
            if (!this.carteJoueur) return '';
            return this.modeLabel;
        },
        modeClasseDuSalon() {
            return this.lobbyMode === 'rivalry' ? 'classic' : this.lobbyMode;
        },
        carteDepuis() {
            const d = this.carteJoueur && this.carteJoueur.depuis;
            if (!d) return '';
            try {
                return new Date(d).toLocaleDateString('fr-FR', { month: 'short', year: 'numeric' });
            } catch (e) { return ''; }
        },

        currentMode() {
            const id = this.hoverMode || this.selectedMode;
            return this.modes.find(m => m.id === id) || this.modes[0];
        },

        // ════════════════════════════════════════════════════════════════
        // SURVOLER ≠ CHOISIR
        // ⚠️ Le mode affiche est `hoverMode || selectedMode` ; il n est
        // VERROUILLE que quand les deux concordent. C est ce qui fait qu en
        // parcourant la liste on voit la scene de chaque mode avec un bouton
        // evide et un cadenas : la meme action, pas encore disponible. Le
        // libelle, lui, ne change jamais — un bouton qui se renomme a chaque
        // survol donnerait une page qui bavarde.
        // ⚠️ Et contrairement au prototype, l accueil arrive deja verrouille :
        // `selectedMode` est relu dans localStorage. Le jeu se souvient du
        // dernier mode joue, donc le bouton est actif des l arrivee et l etat
        // « en attente » ne se voit qu en survolant un AUTRE mode.
        // ════════════════════════════════════════════════════════════════
        modeVerrouille() {
            return this.currentMode.id === this.selectedMode;
        },

        // ⚠️ LA COMPARAISON EST SANS ACCENTS. « equipe » doit trouver
        // « Équipe » : sinon le champ ne sert qu a ceux qui pensent a taper
        // les accents, c est-a-dire presque personne dans une barre de filtre.
        modesFiltres() {
            const sansAccent = (s) => (s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
            const q = sansAccent(this.requeteModes.trim());
            return this.modes.filter(m => {
                if (this.formatModes === 'solo'   && !m.kind.includes('Solo'))   return false;
                if (this.formatModes === 'equipe' && !m.kind.includes('Équipe')) return false;
                if (!q) return true;
                return sansAccent(m.name + ' ' + m.kind + ' ' + (m.desc || '')).includes(q);
            });
        },

        // 🎌 Au moins une ligne de suggestion non vide
        hasValidPlayerSuggestions() {
            if (!this.bombanime || !Array.isArray(this.bombanime.suggestionLines)) return false;
            return this.bombanime.suggestionLines.some(l => (l || '').trim().length > 0);
        },


        // Le compteur du HUD suit la valeur animée, pas le score brut
        formattedPoints() {
            return this.displayedPoints.toLocaleString('fr-FR');
        },



        livesModePodium() {
            if (!this.gameEndData || this.gameEndData.gameMode !== 'lives') return [];

            // Récupérer tous les joueurs depuis playersData (envoyé par le serveur)
            const allPlayers = this.gameEndData.playersData || [];

            // 🆕 Vérifier s'il y a au moins 1 survivant (sinon = aucun gagnant)
            const hasWinner = allPlayers.some(p => p.lives > 0);
            if (!hasWinner) return [];

            // Trier par : 
            // 1. Vies restantes (DESC)
            // 2. Si égalité de vies : bonnes réponses (DESC)
            const sorted = [...allPlayers].sort((a, b) => {
                if (b.lives !== a.lives) {
                    return b.lives - a.lives; // Plus de vies = meilleur
                }
                return (b.correctAnswers || 0) - (a.correctAnswers || 0); // Plus de bonnes réponses = meilleur
            });

            // Retourner Top 3 (ou moins si moins de joueurs)
            return sorted.slice(0, 3);
        },

        // 🆕 Podium unifié pour le nouveau design
        // 🕵️ Codanime au podium commun. Deux camps, un vainqueur, et
        // AUCUN score individuel : le mode n'en produit pas, et en
        // inventer un aurait été mentir sur ce qui s'est joué.
        // Les vignettes de TOUS les joueurs de la partie, par `playerId`.
        // ⚠️ Une propriété calculée et non un calcul par carte : les avatars
        // des votants se résolvent vingt-cinq fois par rendu, et `equipes`
        // ne bouge qu'à l'arrivée ou au départ de quelqu'un.
        codFiches() {
            const m = {};
            const e = this.cod.equipes || {};
            for (const camp of ['A', 'B']) {
                const c = e[camp] || {};
                if (c.espionFiche) m[c.espionFiche.playerId] = c.espionFiche;
                for (const a of (c.agents || [])) m[a.playerId] = a;
            }
            return m;
        },

        estFinCodanime() {
            return !!this.gameEndData && this.gameEndData.gameMode === 'codanime';
        },

        // Les deux camps tels que le podium les demande.
        // ⚠️ Le « score » d'un camp est le nombre de SES cartes trouvées, et
        // il n'est pas dans la charge de fin : on le reconstitue depuis la
        // grille dévoilée — qui y est en entier, la partie est finie — moins
        // ce qu'il lui restait.
        codCampsFin() {
            const d = this.gameEndData;
            if (!d || d.gameMode !== 'codanime') return [];
            const grille = d.grille || [];
            const eq = d.equipes || {};
            const camps = ['A', 'B'].map(t => {
                const total = grille.filter(c => c.camp === t).length;
                const e = eq[t] || {};
                return {
                    team: t,
                    nom: 'Équipe ' + this.codNomEquipe(t).toLowerCase(),
                    total,
                    score: Math.max(0, total - (e.restant || 0)),
                    joueurs: [].concat(
                        e.espionFiche ? [{ ...e.espionFiche, espion: true }] : [],
                        e.agents || []
                    ),
                };
            });
            // ⚠️ LE VAINQUEUR D'ABORD, et surtout PAS un tri par score : sur
            // l'assassin, le camp qui gagne peut en avoir trouvé MOINS que
            // l'autre — c'est l'adversaire qui a perdu, pas lui qui a gagné
            // la course. Trier par cartes trouvées aurait couronné le perdant.
            const g = d.gagnant;
            camps.sort((a, b) => (b.team === g ? 1 : 0) - (a.team === g ? 1 : 0));
            return camps;
        },

        codRaisonFin() {
            const r = this.gameEndData && this.gameEndData.raison;
            if (r === 'assassin') return 'L’assassin a été retourné.';
            if (r === 'complet') return 'Toutes ses cartes ont été trouvées.';
            return '';
        },

        podiumPlayers() {
            if (!this.gameEndData) return [];

            if (this.estFinCodanime) {
                return this.codCampsFin.map((c, i) => ({
                    username: c.nom, isTeam: true, team: c.team,
                    points: c.score, total: c.total, rank: i + 1,
                }));
            }

            // 🆕 Mode Rivalité
            if (this.gameEndData.gameMode === 'rivalry-lives' || this.gameEndData.gameMode === 'rivalry-points') {
                // ⚠️ ON PREND LE CLASSEMENT DU SERVEUR, on ne le refabrique plus.
                //
                // Il était reconstruit ici en triant deux scores. Deux défauts :
                // il ne connaissait que les camps 1 et 2, et surtout un tri sur
                // le score ne peut pas porter les deux règles de départage —
                // l ORDRE D ÉLIMINATION en mode Vies (où tous les éliminés sont
                // à zéro, donc indiscernables) et le MEILLEUR JOUEUR en mode
                // Points. Seul le serveur les connaît.
                const vies = this.gameEndData.gameMode === 'rivalry-lives';
                const classement = this.gameEndData.podium;

                if (Array.isArray(classement) && classement.length) {
                    return classement.map(t => ({
                        username: t.teamName,
                        isTeam: true,
                        team: t.team,
                        points: vies ? undefined : t.points,
                        lives: vies ? t.points : undefined,
                        rank: t.rank
                    }));
                }

                // Repli pour un serveur resté sur l ancienne version : on trie
                // ce qu on a. Le classement sera grossier, jamais vide.
                const teamScores = this.gameEndData.teamScores || {};
                const teamNames = this.gameEndData.teamNames || {};
                return [1, 2, 3, 4, 5]
                    .filter(t => teamNames[t] !== undefined && teamScores[t] !== undefined)
                    .map(t => ({ team: t, teamName: teamNames[t], score: teamScores[t] || 0 }))
                    .sort((a, b) => b.score - a.score)
                    .map((t, i) => ({
                        username: t.teamName,
                        isTeam: true,
                        team: t.team,
                        points: vies ? undefined : t.score,
                        lives: vies ? t.score : undefined,
                        rank: i + 1
                    }));
            }
            
            if (this.gameEndData.gameMode === 'points' && this.gameEndData.podium) {
                // Mode points : utiliser le podium du serveur
                return this.gameEndData.podium.map(p => ({
                    username: p.username,
                    points: p.points,
                    lives: undefined,
                    rank: p.rank,
                    avatarUrl: p.avatarUrl || null
                }));
            } else if (this.gameEndData.gameMode === 'lives') {
                // Mode vies : utiliser livesModePodium
                return this.livesModePodium.map((p, index) => ({
                    username: p.username,
                    lives: p.lives,
                    correctAnswers: p.correctAnswers,
                    points: undefined,
                    rank: index + 1,
                    avatarUrl: p.avatarUrl || null
                }));
            }
            return [];
        },
        

        // 🆕 Mon classement (pour afficher si hors top 3)
        myEndRank() {
            if (!this.gameEndData || !this.gameEndData.playersData) return null;
            
            const allPlayers = this.gameEndData.playersData || [];
            
            // Trier les joueurs
            let sorted;
            if (this.gameEndData.gameMode === 'points') {
                sorted = [...allPlayers].sort((a, b) => b.points - a.points);
            } else {
                sorted = [...allPlayers].sort((a, b) => {
                    if (b.lives !== a.lives) return b.lives - a.lives;
                    return b.correctAnswers - a.correctAnswers;
                });
            }
            
            // Trouver ma position
            const myIndex = sorted.findIndex(p => p.playerId === this.playerId || p.username === this.username);
            
            if (myIndex === -1) return null;
            
            return {
                rank: myIndex + 1,
                ...sorted[myIndex]
            };
        },

        comboBarHeight() {
            if (this.comboLevel >= 3) return 100; // Palier maximum : la jauge reste pleine, en rouge

            if (this.isLevelingUp) {
                console.log('🔒 Recalcul bloqué - Animation en cours');
                return 100;
            }

            const currentThreshold = this.comboThresholds[this.comboLevel];
            const prevThreshold = this.comboLevel > 0 ? this.comboThresholds[this.comboLevel - 1] : 0;

            const progressInCurrentLevel = this.comboProgress - prevThreshold;
            const rangeForCurrentLevel = currentThreshold - prevThreshold;

            const result = Math.min(100, (progressInCurrentLevel / rangeForCurrentLevel) * 100);
            console.log(`📊 ComboBarHeight calculé: ${result}%`);
            return result;
        },

        // Largeur de l'arête : les étapes du palier priment sur la progression
        comboEdgeWidth() {
            if (this.comboPhase === 'up' || this.comboPhase === 'flush') return 100;
            if (this.comboPhase === 'reset') return 0;
            return this.comboBarHeight;
        },

        // ── Classement de fin de question ──
        // En points on trie sur le score, en vies sur les vies puis les bonnes réponses.
        rankedPlayers() {
            const liste = (this.questionResults.players || []).slice();
            if (this.gameMode === 'points') {
                liste.sort((a, b) => (b.points || 0) - (a.points || 0) || (b.correctAnswers || 0) - (a.correctAnswers || 0));
            } else {
                liste.sort((a, b) => (b.lives || 0) - (a.lives || 0) || (b.correctAnswers || 0) - (a.correctAnswers || 0));
            }
            return liste;
        },

        topPlayers() {
            return this.rankedPlayers.slice(0, 3);
        },

        myLiveRank() {
            const i = this.rankedPlayers.findIndex(p => p.playerId === this.playerId);
            return i === -1 ? 0 : i + 1;
        },

        // Éliminé mais toujours là : il regarde la partie se terminer sans lui
        estSpectateur() {
            return this.gameMode === 'lives' && this.hasJoined && this.playerLives <= 0;
        },

        // Ce que porte le panneau de droite : les camps, le classement de
        // l'hôte, ou la course du joueur. Rien s'il n'y a rien à montrer.
        panneauLateral() {
            if (!this.showResults || this.lobbyMode === 'bombanime') return null;
            if (this.lobbyMode === 'rivalry') return 'camps';
            if (this.isHost) return 'top';
            return this.mesStats ? 'moi' : null;
        },

        // Ma ligne dans les résultats de la question qui vient de tomber
        moiEnJeu() {
            return (this.questionResults.players || []).find(p => p.playerId === this.playerId) || null;
        },

        // Le joueur ne voit plus le classement : il voit sa propre place, et
        // de combien elle a bougé. Le reste lui apprendrait celle des autres.
        mesStats() {
            const moi = this.moiEnJeu;
            if (!moi) return null;
            return { rang: this.myLiveRank, delta: this.rangDelta };
        },

        successRate() {
            const s = this.questionResults.stats || {};
            const total = (s.correct || 0) + (s.wrong || 0) + (s.afk || 0);
            return total ? Math.round((s.correct || 0) / total * 100) : 0;
        },

        // Le chiffre du centre suit le tracé de l'anneau
        sweptRate() {
            return Math.round(this.successRate * this.ringSweep);
        },

        fastestTime() {
            const f = this.questionResults.fastestPlayer;
            return f ? (f.time / 1000).toFixed(1).replace('.', ',') : '';
        },

        // Répartition par réponse, dans les couleurs des repères du panel
        answerBreakdown() {
            if (!this.currentQuestion) return [];
            const joueurs = this.questionResults.players || [];
            return this.currentQuestion.answers.map((texte, i) => ({
                i,
                label: texte,
                color: this.answerColors[i],
                count: joueurs.filter(p => p.selectedAnswer === texte).length,
                juste: this.questionResults.correctAnswer === i + 1
            }));
        },

        // Anneau composé : une part par réponse, plus les absents en gris
        ringGradient() {
            const parts = this.answerBreakdown.map(a => ({ n: a.count, c: a.color }));
            parts.push({ n: (this.questionResults.stats || {}).afk || 0, c: 'rgba(255,255,255,0.18)' });
            const total = parts.reduce((s, p) => s + p.n, 0);
            const vide = 'rgba(255,255,255,0.07)';
            if (!total) return vide;

            // Le balayage dessine l'anneau à l'ouverture ; au-delà, c'est du vide
            const arc = 360 * this.ringSweep;
            let acc = 0;
            const stops = [];
            for (const p of parts) {
                const de = acc / total * 360;
                acc += p.n;
                const a = acc / total * 360;
                if (de >= arc) break;
                stops.push(`${p.c} ${de}deg ${Math.min(a, arc)}deg`);
            }
            if (arc < 360) stops.push(`${vide} ${arc}deg 360deg`);
            return `conic-gradient(${stops.join(',')})`;
        },

        confirmTitle() {
            if (this.confirmAction === 'leave') return this.gameInProgress ? 'Quitter la partie ?' : 'Quitter le salon ?';
            return this.gameInProgress ? 'Arrêter la partie ?' : 'Fermer le salon ?';
        },

        confirmText() {
            if (this.confirmAction === 'leave') {
                return this.gameInProgress
                    ? 'Tu sors de la partie en cours. Tu pourras revenir avec le code du salon.'
                    : 'Tu quittes le salon. Tu pourras y revenir avec son code.';
            }
            return this.gameInProgress
                ? "La partie s'arrête tout de suite et tout le monde est renvoyé à l'accueil."
                : 'Le salon est fermé et les joueurs présents seront expulsés.';
        },

        confirmLabel() {
            if (this.confirmAction === 'leave') return 'Quitter';
            return this.gameInProgress ? 'Arrêter' : 'Fermer';
        },

        // Le camp du joueur : la liste du salon fait foi, la valeur locale dépanne
        monCamp() {
            if (this.lobbyMode !== 'rivalry') return null;
            // En jeu la liste du salon peut dater : les résultats font alors foi
            const listes = [
                (this.questionResults && this.questionResults.playersData) || [],
                this.lobbyPlayers || [],
            ];
            for (const l of listes) {
                const moi = l.find(p => p.playerId === this.playerId);
                if (moi && moi.team) return moi.team;
            }
            return this.selectedTeam || null;
        },

        // Les deux camps, du mieux placé au moins bien, avec leur part relative
        campsClasses() {
            const s = (this.questionResults && this.questionResults.teamScores) || this.teamScores || {};
            // ⚠️ Les camps EN JEU, et non [1, 2]. En partie la liste du salon
            // peut dater : on prend tout camp qui a un score ou des joueurs,
            // sans quoi un troisième camp disparaîtrait des barres en cours
            // de manche.
            const enJeu = [1, 2, 3, 4, 5].filter(t =>
                (s[t] !== undefined && s[t] !== null) || (this.campsRemplis || {})[t] > 0);
            const liste = enJeu.length ? enJeu : [1, 2];
            const total = liste.reduce((n, t) => n + (s[t] || 0), 0);
            const p = this.campsProg;
            // Le classement suit le score final : sans ça les camps
            // permuteraient en plein milieu du remplissage.
            const camps = liste.map(t => {
                const cible = s[t] || 0;
                const avant = this.campsAvant[t] || 0;
                return {
                    team: t,
                    nom: this.teamNames[t],
                    fin: cible,
                    score: Math.round(avant + (cible - avant) * p),
                    // ⚠️ La part se répartit sur TOUS les camps. À deux, un
                    // score nul partout donnait 50 % chacun ; à N il faut
                    // diviser, sinon trois camps à zéro rempliraient 150 %.
                    part: (total ? (cible / total * 100) : (100 / liste.length)) * p,
                };
            }).sort((a, b) => b.fin - a.fin);
            // ⚠️ « En tête » ne vaut que si personne n est à égalité avec lui.
            // Le test comparait les deux premiers ; à N il faut s assurer que
            // le second ne l égale pas — sinon deux camps à égalité seraient
            // tous deux couronnés.
            camps.forEach((c, i) => {
                c.tete = i === 0 && camps.length > 1 && camps[0].fin !== camps[1].fin;
            });
            return camps;
        },

        // Le joueur ne voit que son camp : les deux scores côte à côte
        // en diraient trop sur l'issue. L'hôte, lui, arbitre.
        campsAffiches() {
            if (this.isHost || !this.monCamp) return this.campsClasses;
            return this.campsClasses.filter(c => c.team === this.monCamp);
        },


        // Fin de partie en camps : les trois meilleurs de chaque côté
        campsPodium() {
            if (!this.gameEndData || !this.estFinEnCamps) return [];

            // ⚠️ Codanime n'a pas de valeur par joueur, et on n'en invente
            // pas : la colonne de droite porte le RÔLE, qui est la seule
            // chose vraie qu'on puisse dire de quelqu'un à la fin d'une
            // partie. Quatre noms par camp et non trois — il n'y a que deux
            // lignes de camp ici, contre trois au quiz, donc la place existe.
            if (this.estFinCodanime) {
                return this.codCampsFin.map(c => ({
                    team: c.team, nom: c.nom, score: c.score,
                    joueurs: c.joueurs.slice(0, 4).map((p, i) => ({
                        rang: i + 1,
                        username: p.username,
                        playerId: p.playerId,
                        valeur: p.espion ? 'espion' : '',
                    })),
                }));
            }

            const parPoints = this.trioEnPoints;
            const tous = this.gameEndData.playersData || [];
            const scores = this.gameEndData.teamScores || {};
            const noms = this.gameEndData.teamNames || this.teamNames;

            // ⚠️ Les camps du CLASSEMENT du serveur, dans son ordre — c est
            // lui qui porte l ordre d élimination et le départage par
            // meilleur joueur. Un `[1, 2]` écrit ici ne voyait pas les autres,
            // et le tri par score qui suivait ne pouvait pas les départager.
            const classes = Array.isArray(this.gameEndData.podium) && this.gameEndData.podium.length
                ? this.gameEndData.podium.map(p => p.team)
                : [1, 2, 3, 4, 5].filter(t => scores[t] !== undefined && noms[t] !== undefined);

            return classes.map(t => ({
                team: t,
                nom: noms[t],
                score: scores[t] || 0,
                joueurs: tous
                    .filter(p => p.team === t)
                    .sort((a, b) => parPoints
                        ? (b.points || 0) - (a.points || 0)
                        : (b.lives || 0) - (a.lives || 0) || (b.correctAnswers || 0) - (a.correctAnswers || 0))
                    .slice(0, 3)
                    .map((p, i) => ({
                        rang: i + 1,
                        username: p.username,
                        playerId: p.playerId,
                        valeur: parPoints ? this.formatScore(p.points || 0) : (p.lives || 0),
                    })),
            }));
            // ⚠️ Plus de tri par score ici : l ordre vient du serveur. Trier
            // à nouveau écraserait l ordre d élimination, où tous les camps
            // tombés valent zéro et seraient donc mélangés.
        },

        // Aux points on affiche le score, aux vies le nombre de coeurs restants
        // ⚠️ Codanime compte dedans, non parce qu'il a des points mais
        // parce que cette valeur commande AUSSI le petit cœur à côté de
        // chaque équipier. Il n'a pas de vies : sans ça, chaque nom
        // traînait un cœur qui ne voulait rien dire.
        trioEnPoints() {
            const m = this.gameEndData && this.gameEndData.gameMode;
            return m === 'rivalry-points' || m === 'codanime';
        },

        // Tous les joueurs d'un camp, pour le détail ouvert depuis le podium
        campDetailListe() {
            if (!this.campDetail || !this.gameEndData) return [];
            const parPoints = this.trioEnPoints;
            return (this.gameEndData.playersData || [])
                .filter(p => p.team === this.campDetail)
                .sort((a, b) => parPoints
                    ? (b.points || 0) - (a.points || 0)
                    : (b.lives || 0) - (a.lives || 0) || (b.correctAnswers || 0) - (a.correctAnswers || 0))
                .map((p, i) => ({
                    rang: i + 1,
                    username: p.username,
                    playerId: p.playerId,
                    points: p.points || 0,
                    lives: p.lives || 0,
                    bonnes: p.correctAnswers || 0,
                }));
        },

        campDetailNom() {
            if (!this.campDetail) return '';
            const noms = (this.gameEndData && this.gameEndData.teamNames) || this.teamNames;
            return noms[this.campDetail];
        },

        estFinEnCamps() {
            const m = this.gameEndData && this.gameEndData.gameMode;
            return m === 'rivalry-lives' || m === 'rivalry-points' || m === 'codanime';
        },

        // Six places au plus : au-delà, la liste déborderait en vertical
        //
        // ⚠️ TROIS seulement en camps. Une ligne de camp porte son équipage
        // en dessous — trois ou quatre noms chacune — donc cinq camps font
        // une page qui déborde. Les camps suivants ne disparaissent pas pour
        // autant : celui du joueur lui est annoncé à part, juste en dessous.
        // ⚠️ Le classement final s'arrête à TROIS camps. Une ligne de camp
        // n'est pas une ligne de joueur : elle porte son équipage déplié en
        // dessous, donc cinq camps débordaient l'écran. En solo le serveur
        // ne renvoie déjà que trois lignes, rien ne change de ce côté.
        endRows() {
            return this.estFinEnCamps ? this.podiumPlayers.slice(0, 3) : this.podiumPlayers;
        },

        // 🏳️ Le rang de MON camp, quand il n est pas sur le podium.
        // Même rôle que « myEndRank » en solo : on ne montre pas une place
        // qu on a déjà sous les yeux.
        monRangCamp() {
            if (!this.estFinEnCamps) return null;
            const moi = this.monCamp;
            if (!moi) return null;
            const r = this.podiumPlayers.find(p => p.team === moi);
            if (!r || r.rank <= 3) return null;
            return { rang: r.rank, nom: r.username, team: moi, total: this.podiumPlayers.length };
        },

        // ── La tour ──
        // Les paliers se dessinent du sommet vers le bas : l'étage 1 en bas,
        // le dernier en haut. La liste est donc renversée pour l'affichage.
        ascPaliers() {
            const n = this.asc.total || this.asc.etages || 15;
            return Array.from({ length: n }, (_, i) => n - i);
        },

        // Qui se trouve sur quel palier. Un joueur au sommet est rangé sur le
        // dernier palier plutôt que dans le vide au-dessus.
        ascParPalier() {
            const n = this.asc.total || 15;
            const carte = {};
            for (const j of this.asc.progres || []) {
                const e = Math.min(n, (j.floor || 0) + 1);
                (carte[e] = carte[e] || []).push(j);
            }
            return carte;
        },

        // Les cabines de la tour : un bloc par JOUEUR, et non par palier.
        //
        // ⚠️ C'est ce qui donne le glissement. Une cabine posée par palier
        // serait détruite et recréée à chaque montée — deux états, aucun
        // mouvement. Clé sur le « playerId », l'élément survit d'un rendu à
        // l'autre et seul son « top » change : la transition CSS joue.
        //
        // Plusieurs joueurs d'un même palier se superposent EXACTEMENT : à
        // l'écran c'est une seule cabine, qui porte leur nombre. Celui qui la
        // quitte emmène la sienne et découvre celles des autres, déjà au bon
        // compte. Ça vaut aussi à cinquante — c'est le nombre qui s'affiche,
        // pas les initiales, et c'étaient elles qui ne tenaient pas.
        ascCabines() {
            // 🖼️ Des JETONS D AVATAR qui se chevauchent, au lieu d un compte.
            //
            // La gouttière fait 2,6 rem et n a RIEN à sa droite : la tour se
            // termine où elle finit. Trois jetons y tiennent, pas quatre. Au-delà
            // de trois grimpeurs on montre donc deux visages et une pastille
            // « +N » — le motif habituel des piles d avatars, et jamais plus de
            // trois objets en largeur.
            const LARGEUR = 1.05;   // le jeton, en rem
            const PAS = 0.62;       // ce dont chacun se décale : ils se recouvrent
            const l = [];
            for (const [etage, joueurs] of Object.entries(this.ascParPalier)) {
                const nb = joueurs.length;
                const visages = nb > 3 ? 2 : nb;
                const objets = nb > 3 ? visages + 1 : visages;
                // On centre le groupe dans la gouttière, quel qu en soit le nombre.
                const debut = (2.6 - (LARGEUR + (objets - 1) * PAS)) / 2;

                joueurs.forEach((j, rang) => {
                    if (rang >= visages) return;
                    l.push({
                        id: j.playerId, etage: Number(etage), nb,
                        avatar: j.avatarUrl,
                        gauche: (debut + rang * PAS) + 'rem',
                        moi: j.playerId === this.playerId,
                    });
                });

                if (nb > 3) {
                    // La pastille n est pas un joueur : sa clef est celle de l étage.
                    // Elle ne glisse pas d un palier à l autre, elle paraît et
                    // disparaît — c est un compte, pas un grimpeur.
                    l.push({
                        id: 'plus-' + etage, etage: Number(etage), nb,
                        plus: nb - visages,
                        gauche: (debut + visages * PAS) + 'rem',
                        moi: false,
                    });
                }
            }
            // La mienne en dernier : elle passe devant sans empiler de z-index.
            return l.sort((a, b) => (a.moi ? 1 : 0) - (b.moi ? 1 : 0));
        },

        // Ma place, pour la mettre en avant sans avoir à la chercher
        // Vrai tant que la pénalité court. Recalculé au rendu, il suffit à
        // fermer la grille — le serveur, lui, refuse pour de bon.
        ascBloque() {
            return !!this.asc.bloqueA && this.asc.bloqueA > Date.now();
        },

        ascMonEtage() {
            return Math.min(this.asc.total || 15, (this.asc.etage || 0) + 1);
        },

        // Couchée sur grand écran, dressée sur téléphone. Deux rangées de
        // cinq ne tiennent pas dans la largeur d'un pouce : les cartes y
        // tombaient sous la taille d'une vignette. Le seuil est celui de la
        // feuille de style — les deux doivent bouger ensemble.
        ascLignes() {
            return this.ecran > 900;
        },

        // Deux mouvements, deux animations, et jamais les deux à la fois : un
        // échange remplace une carte SUR PLACE (elle tombe, l'autre descend),
        // le renouvellement de fin de tour fait GLISSER toute la rangée. Se
        // tromper d'animation rendrait l'un illisible en imitant l'autre.
        colMarcheAnim() {
            if (this.col.entree) return '';
            const j = (this.col.etat && this.col.etat.journal) || [];
            const f = j[j.length - 1];
            return (f && f.type === 'echange') ? 'col-marche-p' : 'col-marche-t';
        },
        colMesSets() {
            const p = this.col.etat && this.col.etat.joueurs.find(x => x.playerId === this.playerId);
            return p ? p.sets.length : 0;
        },
        // Main incomplète : piocher ne coûte rien, un clic suffit. C'est le cas
        // le plus fréquent, puisque poser un set ne refait plus la main.
        colPiocheLibre() {
            return !!(this.colPeutAgir && this.col.main.length < this.col.etat.mainMax);
        },
        // AVOIR la main et POUVOIR jouer sont deux choses. Pendant un scan, le
        // tour reste au scanneur sept secondes — il le voit à sa jauge — mais la
        // table est arrêtée : le serveur refuse tout. Le client le laissait
        // pourtant traîner ses cartes, et les animations partaient : on voyait
        // un échange se faire, puis rien. Un geste qui ne mène nulle part ne
        // doit pas s'offrir.
        colPeutAgir() {
            const e = this.col.etat;
            return !!(this.colMonTour && e && !e.visee && !e.larcin && !e.scan);
        },
        colMonTour() {
            return !!(this.col.etat && this.col.etat.tourJoueur === this.playerId);
        },
        // ⚠️ L'ordre des sièges EST celui du tour, DÉCALÉ pour commencer juste
        // après moi. Sans ce décalage, les joueurs étaient servis dans l'ordre
        // du serveur : à cinq, si j'étais troisième dans « ordre », le tour
        // partait de moi puis sautait au troisième siège, au quatrième, puis
        // revenait au premier. Rien ne tournait, et il n'y avait aucun moyen
        // de savoir qui jouerait après.
        //
        // L'arc de « colSiege » va de la GAUCHE au sommet puis à la DROITE.
        // Depuis ma place, en bas, c'est le SENS DES AIGUILLES D'UNE MONTRE —
        // sur un cadran, après 6 heures vient 9, puis 12, puis 3. Il suffit
        // donc que le premier siège soit celui qui joue après moi, et la table
        // tourne dans le bon sens toute seule.
        //
        // Le premier joueur, lui, est déjà tiré au sort : « demarrer » mélange
        // « ordre » et prend son premier.
        colRivaux() {
            const e = this.col.etat;
            if (!e) return [];
            const tous = e.joueurs;
            const moi = tous.findIndex(p => p.playerId === this.playerId);
            // Pas à la table (l'hôte qui regarde, un revenant) : l'ordre du
            // serveur fait l'affaire, il n'y a pas de « après moi ».
            if (moi < 0) return tous.slice();
            return tous.slice(moi + 1).concat(tous.slice(0, moi));
        },
        // L'anime dont on tient déjà de quoi poser : c'est ce qui allume « Poser »
        colSetPret() {
            if (!this.col.etat) return null;
            const par = {};
            for (const c of this.col.main) par[c.anime] = (par[c.anime] || 0) + 1;
            return Object.keys(par).find(a => par[a] >= this.col.etat.taille) || null;
        },
        // Un tour dure quinze secondes, un duel huit : les bâtons se comptent
        // sur ce qui est réellement en train de s'écouler.
        colTotalTemps() {
            const e = this.col.etat;
            if (e && e.visee) return 7;
            if (e && e.larcin) return 7;
            if (e && e.scan) return 7;
            return 15;
        },
        // Ma main est-elle en train d'être lue ?
        // La visée en cours, si c'est la mienne.
        colMaVisee() {
            const v = this.col.etat && this.col.etat.visee;
            return (v && v.voleur === this.playerId) ? v : null;
        },
        // La dette en cours, si c'est la mienne.
        colMaDette() {
            const l = this.col.etat && this.col.etat.larcin;
            return (l && l.voleur === this.playerId) ? l : null;
        },
        colOnMeVole() {
            const l = this.col.etat && this.col.etat.larcin;
            return !!(l && l.cible === this.playerId);
        },
        // Ce qu'on lit sous la carte qui vient de se retourner. Le VOLEUR a sa
        // consigne en bas de l'écran, à l'impératif ; ici on parle à tous les
        // autres.
        //
        // UN SEUL cas est nommément adressé : le vol qui réussit, lu par celui
        // qu'on dépouille. C'est sa carte qui part, et « X l'emporte » la lui
        // faisait lire comme un commentaire de match. Le vol qui échoue, lui,
        // garde la formule impersonnelle pour tout le monde — la carte revient
        // où elle était, il ne se passe rien qu'on doive dire à quelqu'un en
        // particulier.
        colMotPrise() {
            const l = this.col.etat && this.col.etat.larcin;
            if (!l || l.voleur === this.playerId) return '';
            const nom = '<b>' + this.colNom(l.voleur) + '</b>';
            // La victime est prévenue DANS TOUS LES CAS — c'est sa carte qui
            // est sur la table —, et au conditionnel : à cet instant le vol
            // n'est pas acquis. Le voleur doit encore payer, et s'il n'a pas
            // la classe la carte lui reviendra. « tente de » couvre les deux
            // issues sans en révéler aucune.
            if (l.cible === this.playerId) return nom + ' tente de vous voler une carte';
            // Les autres ne sont que spectateurs. Le vol qui échoue ne leur dit
            // plus rien : la carte qui retourne à sa place le montre d'elle-même.
            return l.du === 1 ? nom + ' l\'emporte' : '';
        },
        // La carte volée n'arrive qu'aux DEUX intéressés — le serveur ne la
        // met pas dans l'état public. Pour les autres elle vaut « rien », et
        // la carte du milieu reste sur son dos : ils voient qu'un vol a lieu,
        // jamais ce qui se vole.
        colPriseCarte() {
            const l = this.col.etat && this.col.etat.larcin;
            return (l && l.carte) || null;
        },
        // ══ Le fil des actions ══
        // Ce qui se passe quand ce n'est pas votre tour ne se voyait que par
        // une animation, vite finie : arriver en retard sur l'écran, c'était
        // ne jamais savoir pourquoi la table avait changé.
        //
        // ⚠️ Il ne dit QUE du public : qui a fait quoi, et à qui. Jamais ce qui
        // a été pris ni payé — le serveur a nettoyé le journal, et rien ici ne
        // doit le recompléter.
        // « visee » et « vol » sont écartés à dessein : le premier est la
        // moitié d'un geste dont « prise » dit déjà le tout, le second n'est
        // que son paiement. Les journaliser tous ferait trois lignes pour un
        // seul vol.
        colFil() {
            const j = (this.col.etat && this.col.etat.journal) || [];
            const n = (id) => this.colNom(id);
            const lignes = [];
            for (const f of j) {
                let texte = '';
                if (f.type === 'pioche')       texte = n(f.joueur) + ' pioche';
                else if (f.type === 'echange') texte = n(f.joueur) + ' échange avec le marché';
                else if (f.type === 'prise')   texte = n(f.joueur) + ' vole à ' + n(f.cible);
                else if (f.type === 'scan')    texte = n(f.joueur) + ' scanne ' + n(f.cible);
                else if (f.type === 'set')     texte = n(f.joueur) + ' pose un set';
                else if (f.type === 'passe')   texte = n(f.joueur) + ' passe son tour';
                else continue;
                lignes.push({ n: f.n, texte });
            }
            // Le plus récent en haut, et six au plus : au-delà on ne lit plus,
            // on subit une colonne de texte au bord du feutre.
            return lignes.reverse().slice(0, 6);
        },
        colOnMeLit() {
            const s = this.col.etat && this.col.etat.scan;
            return !!(s && s.cible === this.playerId);
        },
        // Le classement de fin : le nombre de sets, puis le nom. C'est tout ce
        // qui sépare deux joueurs à Collect — il n'y a pas de score caché.
        colClassement() {
            const e = this.col.etat;
            if (!e || !e.joueurs) return [];
            const liste = e.joueurs.map(j => ({
                playerId: j.playerId,
                nom: this.colNom(j.playerId),
                sets: j.sets.length,
                gagnant: j.playerId === e.vainqueur,
            }));
            liste.sort((a, b) => (b.gagnant - a.gagnant) || (b.sets - a.sets) || a.nom.localeCompare(b.nom));
            let rang = 0, precedent = null;
            return liste.map((j, i) => {
                if (precedent === null || j.sets !== precedent) { rang = i + 1; precedent = j.sets; }
                return { ...j, rang };
            });
        },
        // La consigne change avec l'action en cours : sans elle, on ne sait pas
        // ce que l'écran attend de nous.
        // ⚠️ Il ne reste qu'UNE consigne, et c'est voulu : celle qui donne un
        // ORDRE. Tout le reste commentait ce que l'écran montrait déjà — les dos
        // qui battent, la carte qui part d'une main, la main qui s'ouvre au
        // milieu du feutre. Un texte qui double une image ne se lit pas, il
        // encombre.
        //
        // Celle-ci reste parce qu'elle porte un NOMBRE qu'on ne peut lire nulle
        // part ailleurs : combien de cartes choisir.
        colConsigne() {
            if (!this.col.etat) return '';
            if (this.col.etat.visee) return '';
            const l = this.col.etat.larcin;
            if (l) {
                if (l.voleur !== this.playerId) return '';
                // Un ordre, et rien d autre. « Selectionne … a jeter » decrivait le
                // geste ; ce qu on attend, c est le RESULTAT. Le vol rate ne se dit
                // plus en toutes lettres — la carte repart chez son proprietaire sous
                // les yeux de tous, et le nombre de deux le dit assez.
                const reste = l.aRendre - this.col.aLacher.length;
                if (l.du === 1) return 'Défausse <b>1 carte de la même classe</b>.';
                return 'Défausse <b>' + reste + ' carte' + (reste > 1 ? 's' : '') + '</b>.';
            }
            // Le siège en cours s'allume déjà : le redire en toutes lettres
            // sous la table faisait doublon.
            // Pendant son propre scan non plus : la main de l'adversaire vient de
            // s'ouvrir en grand au milieu du feutre, et sept secondes courent sur
            // la jauge. « Retiens ce que tu vois » ne disait rien que l'écran ne
            // dise déjà, et prenait le regard au moment où il faut lire des cartes.
            if (!this.colPeutAgir) return '';


            // Rien, jamais, sauf l'ordre de défausse plus haut.
            //
            // Pendant un glissement non plus : l'emplacement étoilé s'ouvre et
            // avale la carte quand elle le survole, la carte du marché se soulève
            // sous le doigt. Chaque cible dit elle-même ce qu'elle fait, à
            // l'endroit où l'on regarde déjà — un texte à l'autre bout de l'écran
            // arrive après coup.
            //
            // La barre est à hauteur FIXE : rien de ce qui s'écrit ici ne peut
            // plus déplacer le plateau.
            return '';
        },

        ascMonRang() {
            const tous = this.asc.progres || [];
            const moi = tous.find(j => j.playerId === this.playerId);
            if (!moi) return 0;
            return tous.filter(j => (j.floor || 0) > (moi.floor || 0)).length + 1;
        },

        // Combien de portraits nommés il faut pour allumer l'ampoule. Le
        // serveur tient le même seuil et refuse en dessous : celui-ci ne sert
        // qu'à l'affichage. Les deux doivent bouger ensemble.
        SEUIL_JOKER() { return 3; },

        // Le niveau du liquide dans le verre, en unités du dessin. Le verre
        // va de 0 à 74 : un tiers par portrait nommé.
        jokerJus() {
            const part = Math.min(this.SEUIL_JOKER, this.asc.jokerCharge || 0);
            const h = Math.round(74 * part / this.SEUIL_JOKER);
            return { y: 74 - h, h: h };
        },

        // Le personnage qui accompagne la question. Il occupe la place que
        // prendra le classement : les deux ne coexistent jamais, l'un s'efface
        // quand l'autre arrive.
        visuelSerie() {
            if (this.lobbyMode === 'bombanime' || this.lobbyMode === 'rush') return null;
            if (!this.questionShown || this.showResults) return null;
            const serie = this.currentQuestion && this.currentQuestion.serie;
            if (!serie) return null;
            const nom = this.slugSerie(serie);
            if (!nom || this.visuelsManquants[nom]) return null;
            return nom;
        },

        // Mesure temporaire : seul le quiz est fermé. « rivalry » ne s'ouvre
        // jamais directement — c'est un réglage pris depuis un salon Classique.
        // Rush : le classement peut compter trente joueurs, on n'en montre que cinq
        rushPlaces() {
            if (!this.gameEndData || this.gameEndData.gameMode !== 'rush') return [];
            return (this.gameEndData.classement || []).slice(0, 5);
        },

        monRangRush() {
            if (!this.gameEndData || this.gameEndData.gameMode !== 'rush') return 0;
            const i = (this.gameEndData.classement || [])
                .findIndex(j => j.playerId === this.playerId);
            return i < 0 ? 0 : i + 1;
        },

        // ── Le classement de la tour ──
        // Le serveur range déjà : ceux qui ont atteint le sommet d'abord, dans
        // l'ordre où ils y sont arrivés, puis les autres par étage atteint.
        // On ne fait que traduire son « floor » (un indice) en un étage lisible.
        ascPlaces() {
            if (!this.gameEndData || this.gameEndData.gameMode !== 'ascension') return [];
            const total = this.asc.total || this.asc.etages || 15;
            return (this.gameEndData.podium || []).slice(0, 6).map(p => ({
                playerId: p.playerId,
                username: p.username,
                rank: p.rank,
                sommet: !!p.sommet,
                etage: Math.min(total, (p.floor || 0) + 1),
                total: total,
            }));
        },

        // ── 🥊 Les paliers du Rush ──
        //
        // Le combo change de couleur et de nom en montant : c'est ce qui fait
        // qu'une série de douze ne se lit pas comme une série de trois sans
        // qu'on ait à comparer deux chiffres.
        //
        // ⚠️ LE PALIER DE DÉPART N'A PAS DE NOM. Le prototype y mettait
        // « Prêt » ; retiré sur demande — une étiquette qui dit qu'il ne se
        // passe rien occupe la place sans rien apprendre, et elle était à
        // l'écran les trois quarts du temps.
        // ⚠️ L'ORDRE EST DÉCROISSANT et le premier qui passe gagne : écrit
        // dans l'autre sens il aurait fallu un `filter().pop()`, qui parcourt
        // tout pour trouver le dernier.
        rushPalier() {
            const n = this.rush.afficheSerie || 0;
            const P = [
                { min: 25, nom: 'Divin',       c: '#a46bff' },
                { min: 15, nom: 'Légendaire',  c: '#4d8dff' },
                { min: 10, nom: 'Inarrêtable', c: '#ff3b6b' },
                { min: 6,  nom: 'En feu',      c: '#ff7a1a' },
                { min: 3,  nom: 'Échauffé',    c: '#f2b705' },
            ];
            return P.find(p => n >= p.min) || { min: 0, nom: '', c: '#f2b705' };
        },

        // ⚠️ LE CLASSEMENT SE TRIE SUR LA SÉRIE EN COURS, et il est envoyé
        // trié sur le RECORD par le serveur. On le retrie donc ici plutôt que
        // de toucher au serveur : le record sert encore au classement final,
        // qui lit la même liste.
        // ⚠️ Et l'on montre `serie` et non `record` : afficher le meilleur de
        // chacun pendant la manche, c'est dire à tout le monde où en est la
        // barre à battre. On veut la course, pas le palmarès.
        // 💥 LES HUIT ÉCLATS, taillés UNE FOIS et jamais retirés au sort.
        //
        // Chacun est une part prise depuis le centre vers deux points du
        // bord, et il part le long de sa bissectrice. Les points du bord sont
        // volontairement IRRÉGULIERS — à huit angles réguliers, les parts se
        // ressemblaient toutes et la casse avait l'air d'un camembert.
        //
        // ⚠️ CALCULÉ UNE FOIS, et c'est un choix : un tirage à chaque raté
        // donnerait une casse différente à chaque fois, mais au rythme du
        // Rush — une casse toutes les quelques secondes — personne ne compare
        // deux éclatements. Le prix serait huit `clip-path` recalculés en
        // plein effet, au moment précis où la page a autre chose à faire.
        eclatsRush() {
            // Les points du bord, dans le sens horaire depuis le haut.
            const bord = [
                [50, 0], [100, 0], [100, 38], [100, 100],
                [58, 100], [0, 100], [0, 54], [0, 0],
            ];
            return bord.map((p, i) => {
                const q = bord[(i + 1) % bord.length];
                // Le milieu de la part, d'où l'on tire la direction de fuite.
                const mx = (p[0] + q[0]) / 2 - 50, my = (p[1] + q[1]) / 2 - 50;
                const d = Math.hypot(mx, my) || 1;
                return {
                    clip: 'polygon(50% 50%, ' + p[0] + '% ' + p[1] + '%, ' + q[0] + '% ' + q[1] + '%)',
                    dx: Math.round((mx / d) * 120),
                    dy: Math.round((my / d) * 120) + 40,   // +40 : tout retombe un peu
                    rot: Math.round((mx / d) * 38),
                    pas: i * 14,                            // un léger décalage, pas un départ groupé
                };
            });
        },

        rushClassementVif() {
            return [...(this.rush.classement || [])]
                .sort((a, b) => (b.serie || 0) - (a.serie || 0)
                    || (b.trouves || 0) - (a.trouves || 0)
                    || (b.record || 0) - (a.record || 0));
        },

        // ── 🗺️ Le plateau de Codanime, relu depuis le podium ──
        //
        // ⚠️ IL SORT DE `gameEndData` ET NON DE `cod.grille`. Les deux
        // portent la même chose à la fin, mais `gameEndData` est ce que le
        // serveur range dans `winnerScreenData` : il survit donc à un
        // rafraîchissement, là où l'état de jeu est remis à zéro.
        codPlateauFin() {
            const d = this.gameEndData;
            if (!d || d.gameMode !== 'codanime') return [];
            return d.grille || [];
        },

        // La légende : combien de cartes par camp, et combien ont été
        // retournées. ⚠️ Elle n'est pas décorative — le passant et l'assassin
        // ne se devinent pas à leur couleur quand on découvre le mode.
        codLegendeFin() {
            const g = this.codPlateauFin;
            const compte = (camp) => g.filter(c => c.camp === camp).length;
            return [
                { camp: 'A', nom: this.codNomEquipe('A'), n: compte('A') },
                { camp: 'B', nom: this.codNomEquipe('B'), n: compte('B') },
                { camp: 'neutre', nom: 'Passants', n: compte('neutre') },
                { camp: 'assassin', nom: 'Assassin', n: compte('assassin') },
            ].filter(x => x.n > 0);
        },

        // ⚠️ Les noms peuvent ne PAS être là : le réglage « Noms » à non les
        // retire à la source, y compris dans la grille de fin. Le panneau
        // doit donc savoir s'en passer plutôt que d'afficher vingt-cinq vides.
        codPlateauNomme() {
            return this.codPlateauFin.some(c => c && c.nom);
        },

        monRangAsc() {
            if (!this.gameEndData || this.gameEndData.gameMode !== 'ascension') return 0;
            const i = (this.gameEndData.podium || [])
                .findIndex(j => j.playerId === this.playerId);
            return i < 0 ? 0 : i + 1;
        },

        // ── 📖 La tour, relue ──
        //
        // ⚠️ LES ÉTAGES SE LISENT DU HAUT VERS LE BAS, le quinzième en
        // premier. Ce n'est pas un classement, c'est une TOUR : on la
        // regarde comme on la voit en jouant, le sommet en haut. La liste
        // arrive du serveur dans l'ordre de montée, on la retourne ici et
        // nulle part ailleurs — `relResultats` est indexé sur l'ordre du
        // serveur, et l'inverser des deux côtés aurait tout décalé.
        //
        // ⚠️ TROIS ISSUES, PAS DEUX. « Jamais atteint » n'est pas un échec :
        // la partie s'arrête dès que quelqu'un touche le sommet, et celui
        // qui en était au septième n'a pas raté les huit suivants, il ne
        // les a pas vus. Les peindre en rouge serait un mensonge.
        relPaliers() {
            const res = this.asc.relResultats || {};
            const tous = (this.asc.relEtages || []).map((e, i) => {
                const su = res[i];
                return Object.assign({}, e, {
                    issue: su === true ? 'trouve' : su === false ? 'rate' : 'jamais',
                    // Le repère « tu t'es arrêté ici » se pose SOUS le
                    // dernier étage touché, donc sur celui-là.
                    arret: i === this.asc.relArrete,
                });
            }).reverse();
            return this.asc.relRatesSeuls ? tous.filter(p => p.issue === 'rate') : tous;
        },

        relNbRates() {
            const res = this.asc.relResultats || {};
            return (this.asc.relEtages || []).filter((e, i) => res[i] === false).length;
        },

        relNbTrouves() {
            const res = this.asc.relResultats || {};
            return (this.asc.relEtages || []).filter((e, i) => res[i] === true).length;
        },


        // 🔥 REFONTE: Vérifie si au moins un bonus disponible
        hasUnusedBonuses() {
            return Object.values(this.bonusInventory).some(count => count > 0);
        },

        // 🔥 REFONTE: Total de tous les bonus disponibles
        unusedBonusCount() {
            return Object.values(this.bonusInventory).reduce((sum, count) => sum + count, 0);
        },


        gaugeCircleOffset() {
            const circumference = 188; // 2π × 30
            const progress = this.comboBarHeight;
            return circumference - (progress / 100) * circumference;
        }
    },

    watch: {

        // 🏆 Le podium paraît : on lance sa chronologie. Il disparaît : on la coupe.
        podiumActif(v) { if (v) this.lancerPodium(); else this.couperPodium(); },

        // ⚖️ UN JOUEUR QUI CHANGE DE CAMP GLISSE jusqu à sa nouvelle place
        // (Adem : « de manière smooth »). Sans ça il disparaissait d un groupe
        // et réapparaissait dans l autre, et l hôte cherchait où il était passé.
        // FLIP à la main : on relève les positions AVANT le rendu (le watcher
        // passe avant le DOM), puis on rejoue l écart à l envers.
        // ⚠️ Pas de <TransitionGroup> : la grille mêle les titres de camp et
        // les vignettes dans un même v-for de fragments.
        ordreDuSalon() {
            const g = document.querySelector('.v2-room-players-grid');
            if (!g) return;
            const cle = (el) => el.dataset.pid ? 'p' + el.dataset.pid : 's' + el.dataset.sep;
            const avant = new Map();
            g.querySelectorAll('[data-pid], [data-sep]').forEach(el => avant.set(cle(el), el.getBoundingClientRect()));
            this.$nextTick(() => {
                g.querySelectorAll('[data-pid], [data-sep]').forEach(el => {
                    const b = el.getBoundingClientRect(), a = avant.get(cle(el));
                    if (!a) { el.animate([{ opacity: 0, transform: 'scale(.9)' }, { opacity: 1, transform: 'none' }], { duration: 320, easing: 'ease-out' }); return; }
                    const dx = a.left - b.left, dy = a.top - b.top;
                    if (Math.abs(dx) < 1 && Math.abs(dy) < 1) return;
                    el.animate([{ transform: 'translate(' + dx + 'px,' + dy + 'px)' }, { transform: 'none' }],
                        { duration: 420, easing: 'cubic-bezier(.2,.8,.25,1)' });
                });
            });
        },

        // 🎴 BombAnime Papier : refaire la disposition quand le nombre de
        // joueurs change (et donc au premier affichage), pointer la mèche
        // sur le porteur, repartir la mèche à chaque tour, fêter la vie.
        'bombanime.playersData.length'() {
            if (this.lobbyMode === 'bombanime' && this.bombPapier) this.$nextTick(() => this.bpDisposer());
        },
        'bombanime.currentPlayerId'() {
            if (this.bombPapier) this.bpOrienter();
        },
        'bombanime.mecheCle'() {
            this._bpMeche = { t0: performance.now(), part: this.mechePart(), dur: Math.max(.05, this.bombanime.mecheDepart || 0) * 1000 };
        },
        'bombanime.lifeGainedPlayerId'(id) {
            if (id && this.bombPapier) this.$nextTick(() => this.bpGagnerVie(id));
        },

        // ⚠️ LE PASSAGE DE TOUR SE JOUE EN CLASSES, PAS EN RENDU. Le halo
        // du camp qui prend la main et le retrait de celui qui la rend
        // sont deux animations d une seconde : les lier a `cod.tourDe`
        // par une classe liee (`:class`) ne marcherait pas, parce que la
        // classe resterait posee tout le tour et l animation ne
        // rejouerait jamais au tour suivant. On la pose, on la retire.
        // ⚠️ Et on passe par le DOM plutot que par une donnee : une
        // donnee de plus dans `cod` serait serialisee, diffusee et
        // relue par le serveur pour une lueur de 820 ms.
        // ⚠️ ON ECOUTE L ARRIVEE DU MOT, PAS LE CHANGEMENT DE PHASE. Le
        // son doit partir avec l image — l indice paraissant en grand au
        // milieu du plateau avant de descendre se ranger — et c est
        // `cod.arrive` qui porte ce moment-la. Sur la phase, il serait
        // parti au changement d etat, c est-a-dire avant que le mot soit
        // a l ecran.
        'cod.arrive'(ouvert) {
            if (ouvert) Son.indice();
        },

        'cod.tourDe'(apres, avant) {
            if (!apres || !avant || apres === avant) return;
            // Le son part avec l image, pas apres : c est la paire qui
            // fait tourner la tete, pas l une des deux.
            Son.tour(apres === 'B');
            this.$nextTick(() => {
                const rangs = document.querySelectorAll('.cod-rang');
                rangs.forEach((r) => r.classList.remove('prend', 'lache'));
                if (!rangs.length) return;
                void rangs[0].offsetWidth;           // force le rejeu
                rangs.forEach((r) => {
                    const sien = r.classList.contains('camp-' + apres);
                    r.classList.add(sien ? 'prend' : 'lache');
                });
                clearTimeout(this._codTour);
                this._codTour = setTimeout(() => {
                    rangs.forEach((r) => r.classList.remove('prend', 'lache'));
                }, 900);
            });
        },

        // ⚠️ LA MÉTÉO REND LA MAIN QUAND ON QUITTE L'ACCUEIL. Pas « elle
        // devient invisible » : le canvas est retiré du document par le
        // `v-if`, mais la boucle, elle, continuerait de tourner et de
        // dessiner dans le vide — jusqu'à 135 segments par image pendant
        // toute une partie. Au retour, on redémarre sur le canvas NEUF que
        // Vue vient de recréer : garder l'ancienne référence dessinerait
        // dans un élément détaché.
        surHub(ouvert) {
            if (!ouvert) { Meteo.arreter(); return; }
            this.$nextTick(() => {
                if (this.$refs.meteo) Meteo.demarrer(this.$refs.meteo, this.decor.meteo);
            });
        },

        // ⚠️ QUITTER L ECRAN DES MODES DOIT COUPER L APERCU, et le survol avec.
        // On peut partir autrement qu en sortant de la liste par le bas :
        // Echap, le bouton retour, un clic sur « Creer un salon ». Dans ces
        // trois cas `pointerleave` ne part jamais — le noeud disparait sous le
        // curseur — et une video continuerait de tourner sur un ecran qui n est
        // plus affiche, en gardant son tampon decode.
        homeScreen(ecran) {
            if (ecran === 'modes') return;
            this.quitterListeModes();
        },

        // 🔗 L adresse suit le salon, toujours. Poser le lien a la jointure
        // sans jamais le reprendre laissait un code mort dans la barre : on
        // quittait la partie, l adresse restait, et recharger donnait « code
        // invalide ». Ici il n y a rien a penser — roomCode est la verite,
        // l adresse en est le reflet.
        //
        // ⚠️ replaceState et non pushState : on ne fabrique pas une entree
        // d historique a chaque manche, sinon le bouton Retour du navigateur
        // remonterait le fil des salons au lieu de sortir du site.
        roomCode(code) {
            try {
                const voulu = code ? '/' + code : '/';
                if (location.pathname !== voulu) history.replaceState(null, '', voulu);
            } catch (e) { /* un navigateur qui refuse l historique ne doit rien casser */ }
        },

        // Un calque ouvert efface les icônes fixées à la racine : leur z-index
        // les placerait sinon au-dessus du voile, qui vit dans le panel.
        showTopSheet(ouvert) { this.marquerCalque(ouvert || this.showQuestionStats); },
        showQuestionStats(ouvert) { this.marquerCalque(ouvert || this.showTopSheet); },

        // Points gagnés : le compteur rattrape le score en s'animant, le gain s'envole
        playerPoints(neuf, ancien) {
            if (neuf === ancien) return;
            if (neuf < ancien) { this.displayedPoints = neuf; return; }  // remise à zéro de partie
            // Restauration après refresh : on cale la valeur sans animer ni sonner
            if (!this.questionShown) { this.displayedPoints = neuf; return; }

            this.pointsDelta = neuf - ancien;
            this.pointsPulse = true;
            this.playPointsSound();
            this.tweenPoints(ancien, neuf, 700);

            clearTimeout(this._ptsTimer);
            this._ptsTimer = setTimeout(() => {
                this.pointsPulse = false;
                this.pointsDelta = 0;
            }, 950);
        },

        // Une vie perdue : le cœur correspondant se brise avant de s'éteindre
        playerLives(neuf, ancien) {
            if (neuf >= ancien) return;

            // ⚠️ BombAnime raconte déjà la perte de vie à sa façon : le boum,
            // le tremblement de l'hexagone et les cœurs du joueur.
            // L'effet du quiz n'a rien à y faire — playLifeLostEffect joue
            // son bruit AVANT de chercher « .v2q-lives i », qui n'existe pas sur
            // cet écran. Il sortait donc aussitôt : on entendait un TROISIÈME son,
            // sans rien voir, et juste avant l'explosion.
            if (this.bombanime.active) return;

            this.lifeLost = ancien;
            this.$nextTick(() => this.playLifeLostEffect(ancien));
            clearTimeout(this._timerVie);
            this._timerVie = setTimeout(() => { this.lifeLost = null; }, 700);
        },

    },

    // 💥 Re-injecter les effets crack/shatter après chaque re-render Vue
    updated() {
        if (this.bombanime.active && this.bombanime.playersData.some(p => p.lives <= 1)) {
            clearTimeout(this._crackTimer);
            this._crackTimer = setTimeout(() => this.updateBombanimeEffects(), 15);
        }
        this.suivreInfosReglages();
        if (this.asc.data && this.asc.data.type === 'match') this.tracerLiens();
    },

    methods: {

        // Notification de kick désactivée
        showKickNotification() {
            // Ne rien afficher
            return;
        },


        animateLogo() {
            const logoTitle = document.querySelector('.welcome-screen .logo-title');
            if (!logoTitle) return;

            const shonenSpan = logoTitle.querySelector('.neon-text');
            const masterSpan = logoTitle.querySelector('.neon-text-alt');

            if (!shonenSpan || !masterSpan) return;

            // Séparer les lettres
            const shonenText = shonenSpan.textContent;
            const masterText = masterSpan.textContent;

            shonenSpan.innerHTML = shonenText.split('').map(l =>
                `<span class="letter">${l}</span>`
            ).join('');

            masterSpan.innerHTML = masterText.split('').map(l =>
                `<span class="letter">${l}</span>`
            ).join('');

            // Révéler les spans (les lettres sont encore opacity: 0)
            shonenSpan.style.visibility = 'visible';
            masterSpan.style.visibility = 'visible';

            // Animation avec anime.js
            const letters = logoTitle.querySelectorAll('.letter');
            const total = letters.length;
            const middle = total / 2;

            anime({
                targets: letters,
                opacity: [0, 1],
                scale: [0, 1],
                rotate: [180, 0],
                duration: 1000,
                delay: (el, i) => Math.abs(i - middle) * 80,
                easing: 'easeOutElastic(1, .5)'
            });
        },

        // ========== Authentification ==========
        // 🆕 v2 : identité invité stockée en localStorage (plus de compte, plus d'OAuth).
        // `playerId` garde son nom sur le fil socket pour l'instant — renommage en playerId en phase 2.
        // 🆕 v2 : identité invité. Un pseudo est attribué automatiquement à l'arrivée —
        // le joueur peut le changer d'un clic en haut à droite, jamais bloqué par un formulaire.
        async checkAuth() {
            let playerId = localStorage.getItem('playerId');
            let name = localStorage.getItem('pseudo');

            if (!playerId) {
                playerId = this.makePlayerId();
                localStorage.setItem('playerId', playerId);
            }
            if (!name) {
                name = this.randomPseudo();
                localStorage.setItem('pseudo', name);
            }

            // 🖼️ L'avatar suit le pseudo : gardé tant que le navigateur garde
            // son localStorage. Un fichier retiré de la liste depuis le dernier
            // passage retombe sur le chevalier plutôt que de laisser une image
            // cassée dans l'hexagone.
            const av = localStorage.getItem('avatar');
            // On garde ce qui est en mémoire tel quel : la liste n'est pas
            // encore arrivée. chargerAvatars() tranchera, et le serveur a de
            // toute façon le dernier mot par sa liste blanche.
            this.avatar = av || 'novice.png';

            this.chargerAvatars();

            this.playerId = playerId;
            this.username = name;
            this.pseudoInput = name;
            this.isAuthenticated = true;
            this.homeScreen = 'hub';

            if (this.socket && this.socket.connected) {
                this.socket.emit('register-authenticated', {
                    playerId: this.playerId,
                    username: this.username
                });
            }
        },

        // 🪑 ══════════ LES JETONS DE SIEGE ══════════
        //
        // Un secret par salon, rangé dans `localStorage`. Il prouve que cette
        // place est la nôtre quand on se reconnecte — sans lui, n'importe qui
        // ayant lu notre `playerId` dans la console prenait notre siège.
        //
        // ⚠️ `localStorage` ET PAS LA MEMOIRE DE LA PAGE : le cas qu'on
        // couvre est justement celui où la page a été rechargée, ou le
        // téléphone verrouillé puis rouvert. Un jeton gardé en mémoire aurait
        // disparu exactement quand il sert.
        //
        // ⚠️ TOUT EST ENVELOPPE DE `try` : en navigation privée, ou avec les
        // données de site bloquées, `localStorage` LÈVE au lieu de rendre
        // vide. Sans ça, la moindre lecture faisait tomber l'émission qui
        // l'entoure — et donc la reconnexion elle-même.
        _lireSieges() {
            try { return JSON.parse(localStorage.getItem('sieges') || '{}') || {}; }
            catch (e) { return {}; }
        },

        mesSieges() {
            const t = this._lireSieges();
            return (t && typeof t === 'object') ? t : {};
        },

        retenirSiege(roomCode, jeton) {
            try {
                const t = this._lireSieges();
                t[String(roomCode).toUpperCase()] = jeton;
                // ⚠️ On ne garde que les huit derniers. Un joueur qui ouvre
                // vingt salons dans la soirée accumulerait vingt entrées
                // mortes — les salons, eux, vivent en mémoire du serveur et
                // disparaissent. Huit couvre largement « la partie en cours
                // et les précédentes ».
                const cles = Object.keys(t);
                if (cles.length > 8) {
                    for (const c of cles.slice(0, cles.length - 8)) delete t[c];
                }
                localStorage.setItem('sieges', JSON.stringify(t));
            } catch (e) { /* stockage refusé : on jouera sans reprise de siège */ }
        },

        makePlayerId() {
            return crypto.randomUUID
                ? crypto.randomUUID()
                : 'p_' + Date.now() + '_' + Math.random().toString(36).slice(2);
        },

        // Pseudo auto : un mot du folklore anime + un nombre
        // 🪪 LE PSEUDO D ARRIVEE : « Guest-0042 ».
        //
        // ⚠️ IL DOIT AVOIR L AIR D UN PROVISOIRE, et c est tout le changement
        // du 20 novembre 2026. Avant, on tirait un mot d une liste japonaise —
        // « Hokage720 », « Sakura118 ». C etait charmant, et c etait le defaut :
        // ca ressemblait a un pseudo CHOISI. Le joueur ne voyait aucune raison
        // d y toucher, et entrait en partie sous un nom qui n etait pas le sien.
        // « Guest-0042 » annonce ce qu il est. Le pseudo affiche a cote de
        // l avatar dit le reste : c est toi, et ca se change.
        //
        // ⚠️ `padStart` et non `1000 + random * 9000` : le second n atteint
        // jamais les mille premiers, et « Guest-42 » casserait l alignement de
        // la forme annoncee — quatre chiffres, toujours.
        //
        // ℹ️ Dix mille combinaisons seulement : deux invites peuvent porter le
        // meme nom dans un salon. Ce n est pas un identifiant — `playerId`
        // l est — et le serveur n a jamais compte sur l unicite d un pseudo.
        randomPseudo() {
            return 'Guest-' + String(Math.floor(Math.random() * 10000)).padStart(4, '0');
        },

        // ✨ ══════════ LES ECLATS DU SALON D ATTENTE ══════════

        // FNV-1a sur 32 bits. Un HACHAGE et non `Math.random()` : il faut que
        // la meme chaine donne le meme nombre sur tous les navigateurs du
        // salon, sinon chacun voit une disposition differente (voir `auras`).
        //
        // ⚠️ `Math.imul` et non `*` : au-dela de 2^53 la multiplication
        // flottante perd des bits de poids faible, et deux navigateurs peuvent
        // alors diverger sur un meme identifiant. `imul` fait la multiplication
        // sur 32 bits, exactement, partout.
        hacherTexte(s) {
            let h = 0x811c9dc5;
            for (let i = 0; i < s.length; i++) {
                h ^= s.charCodeAt(i);
                h = Math.imul(h, 0x01000193);
            }
            return h >>> 0;
        },

        auraCliquer(j) {
            if (!j || !j.playerId) return;
            // ⚠️ LE GARDE-FOU EST D ABORD ICI, chez celui qui clique. Le seau a
            // jetons de la socket ferme la connexion au bout de 300 refus : un
            // joueur qui martele une aura se ferait ejecter du salon pour avoir
            // trop joue. A 400 ms il plafonne a 2,5 evenements par seconde,
            // soit un dixieme de son budget — la coupure devient inatteignable.
            const t = Date.now();
            if (t - this.auraClic < 400) return;
            this.auraClic = t;
            if (this.socket && this.socket.connected) {
                this.socket.emit('lobby-eclat', { cible: j.playerId });
            }
            // ℹ️ RIEN N EST JOUE LOCALEMENT, on attend le retour du serveur.
            // Un eclat joue tout de suite PUIS rejoue a la reception le
            // doublerait ; et comme le serveur n avale jamais un clic espace de
            // 400 ms, l aller-retour ne fait jamais rater un geste. Celui qui
            // clique voit donc exactement ce que les autres voient.
        },


        cancelPseudoEdit() {
            this.editingPseudo = false;
            this.pseudoError = '';
            this.pseudoInput = this.username;
        },

        reloadHome() {
            window.location.reload();
        },

        // 🆕 v2 : valide le pseudo saisi et ouvre la session invité
        // ========== 🆕 v2 — Accueil : salons ==========

        // ✨ Traînée de poussière dorée qui suit la souris (accueil uniquement)
        initCursorDust() {
            let last = 0;
            document.addEventListener('mousemove', (e) => {
                if (this.gameInProgress || this.hasJoined) return;
                // 🖥️ Rien à semer quand le navigateur dessine au processeur :
                // vingt-quatre éléments par seconde créés et détruits dans le
                // document, c'est exactement ce qu'il ne faut pas lui donner.
                // ⚠️ Le test est DANS l'écouteur et pas autour : la cadence
                // peut conclure au rendu logiciel bien après le montage, et
                // un écouteur déjà posé ne se reposerait pas la question.
                if (this._renduLogiciel()) return;
                const now = Date.now();
                if (now - last < 42) return;   // ~24 particules/s : assez dense, sans saturer le DOM
                last = now;

                const dust = document.createElement('div');
                dust.className = 'v2-dust';
                dust.style.left = e.clientX + 'px';
                dust.style.top = e.clientY + 'px';
                const size = 0.22 + Math.random() * 0.35;
                dust.style.width = size + 'rem';
                dust.style.height = size + 'rem';
                dust.style.setProperty('--dx', (Math.random() * 1.2 - 0.6).toFixed(2) + 'rem');
                document.body.appendChild(dust);
                setTimeout(() => dust.remove(), 760);
            }, { passive: true });
        },

        // 🪟 La parallaxe de l'illustration d'accueil (reprise du prototype
        // « accueil-styles ») : l'image glisse de quelques pixels À L'OPPOSÉ
        // de la souris, et c'est ce décalage qui la décolle du panneau.
        // ⚠️ On n'écrit que deux variables sur <html>, et une fois par image
        // au plus (requestAnimationFrame) : le CSS fait le reste, transition
        // comprise. Rien sur téléphone (pas d'illustration, pas de souris),
        // ni si l'on a demandé moins de mouvement.
        initParallaxe() {
            if (window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches) return;
            const racine = document.documentElement;
            let x = 0, y = 0, attente = false;
            const poser = () => {
                attente = false;
                racine.style.setProperty('--mx', x.toFixed(3));
                racine.style.setProperty('--my', y.toFixed(3));
            };
            document.addEventListener('pointermove', (e) => {
                if (e.pointerType !== 'mouse' || !this.surHub || this.isMobile) return;
                x = e.clientX / window.innerWidth * 2 - 1;
                y = e.clientY / window.innerHeight * 2 - 1;
                if (!attente) { attente = true; requestAnimationFrame(poser); }
            }, { passive: true });
            // La souris sort de la fenêtre : l'image revient au centre.
            document.documentElement.addEventListener('mouseleave', () => {
                x = 0; y = 0;
                if (!attente) { attente = true; requestAnimationFrame(poser); }
            });
        },

        // « il y a 3 min ». Les stats se rechargent toutes les vingt secondes,
        // l'étiquette se remet donc à jour d'elle-même.
        tempsRelatif(iso) {
            if (!iso) return '';
            const t = new Date(iso).getTime();
            if (!isFinite(t)) return '';
            const s = Math.max(0, Math.round((Date.now() - t) / 1000));
            if (s < 60) return "à l'instant";
            const min = Math.round(s / 60);
            if (min < 60) return 'il y a ' + min + ' min';
            const h = Math.round(min / 60);
            if (h < 24) return 'il y a ' + h + ' h';
            const j = Math.round(h / 24);
            return 'il y a ' + j + ' j';
        },

        async loadHomeStats() {
            try {
                const res = await fetch('/api/home-stats');
                if (res.ok) {
                    this.homeStats = await res.json();
                    // Le serveur dit s'il tourne hors production : l'outil de
                    // remplissage n'apparaît que dans ce cas.
                    this.estDev = !!this.homeStats.dev;
                }
            } catch (e) { /* silencieux : l'accueil reste utilisable sans les stats */ }
        },

        editPseudo() {
            this.pseudoInput = this.username;
            this.pseudoError = '';
            this.editingPseudo = true;
            this.$nextTick(() => this.$refs.pseudoField?.select());
        },

        // L'hôte ouvre un salon dans le mode sélectionné, puis le rejoint.
        // Les filtres viennent de « /game/state », que le client ne lit qu'au
        // chargement de la page — donc avant que le salon existe, pour l'hôte qui
        // vient de l'ouvrir. Sa liste restait vide et la ligne Filtre paraissait
        // cassée. On les redemande une fois le code du salon connu.
        async chargerReglagesRush() {
            try {
                const r = await this.fetchEtatSalon();
                const etat = await r.json();
                if (etat && etat.rush) {
                    Object.assign(this.rush, {
                        duree: etat.rush.duree,
                        limite: etat.rush.limite,
                        filtre: etat.rush.filtre,
                        sequencePartagee: etat.rush.sequencePartagee,
                        filtres: etat.rush.filtres || [],
                    });
                }
            } catch (e) {
                console.warn('⚠️ Réglages Rush non chargés :', e);
            }
        },

        // Même chose pour Collect, et pour la même raison : le client tenait ses
        // propres valeurs par défaut, qui n'engagent personne. Le serveur décide.
        async chargerReglagesCollect() {
            try {
                const r = await this.fetchEtatSalon();
                const etat = await r.json();
                if (etat && etat.collect) {
                    if (etat.collect.main !== undefined) this.col.regleMain = etat.collect.main;
                    if (etat.collect.animes !== undefined) this.col.regleAnimes = etat.collect.animes;
                }
            } catch (e) {
                console.warn('⚠️ Réglages Collect non chargés :', e);
            }
        },

        // Le nom de fichier se déduit du nom de la série : ajouter un visuel,
        // c'est déposer une image, sans rien déclarer nulle part.
        slugSerie(serie) {
            return String(serie)
                .toLowerCase()
                .normalize('NFD').replace(/[\u0300-\u036f]/g, '')   // accents
                .replace(/['’]/g, '')                                // Jojo's → jojos
                .replace(/[^a-z0-9]+/g, '-')
                .replace(/^-+|-+$/g, '');
        },

        // Pas encore de visuel pour cette série : on cesse de le demander
        // plutôt que de laisser une image cassée à l'écran.
        visuelIntrouvable(nom) {
            this.visuelsManquants[nom] = true;
        },

        // ── 🏔️ Ascension ──
        // Le décompte d'entrée. Il sonne à chaque nombre puis s'ouvre d'un coup :
        // on doit pouvoir se tenir prêt sans regarder l'écran. Le départ et la
        // reprise passent tous deux par ici — sinon, recharger pendant le
        // décompte faisait paraître le jeu avant l'heure.
        // ⚠️ L'HEURE DU SERVEUR, vue d'ici.
        //
        // Plusieurs modes envoient une ÉCHÉANCE ABSOLUE — `finA` du Rush,
        // `timerEndTime` et `bloqueJusqua` d'Ascension. Les comparer à notre
        // `Date.now()` revient à supposer les deux machines à l'heure : une
        // horloge en retard de trois secondes affichait « 3 s » quand le
        // serveur coupait la manche, et la jauge d'Ascension s'arrêtait avant
        // le bout. Mesuré en jeu, pas supposé.
        //
        // On demande l'heure au serveur et l'on retranche la MOITIÉ de
        // l'aller-retour : la réponse a mis ce temps à revenir, l'heure qu'elle
        // porte date donc d'il y a environ rtt/2.
        //
        // ⚠️ En cas d'échec on garde 0 — c'est exactement le comportement
        // d'avant, jamais pire.
        mesurerHorloge() {
            if (!this.socket) return;
            const t0 = Date.now();
            this.socket.timeout(3000).emit('horloge', null, (err, serveur) => {
                if (err || typeof serveur !== 'number') return;
                const rtt = Date.now() - t0;
                this.decalageHorloge = serveur - (t0 + rtt / 2);
            });
        },

        // L'heure du serveur, telle qu'on peut la reconstituer. À utiliser
        // PARTOUT où l'on compare à une échéance venue du serveur.
        maintenant() {
            return Date.now() + (this.decalageHorloge || 0);
        },

        lancerDecompteAsc(finA) {
            clearTimeout(this._ascDecompteT);
            if (!finA) { this.asc.decompte = 0; return; }
            let dernier = null;
            const pas = () => {
                const r = Math.max(0, Math.ceil((finA - this.maintenant()) / 1000));
                if (r !== dernier) {
                    if (r > 0) this.playSound(this.sounds.ascTic);
                    else if (dernier !== null) this.playSound(this.sounds.ascPartir);
                    dernier = r;
                }
                this.asc.decompte = r;
                if (r > 0) this._ascDecompteT = setTimeout(pas, 120);
            };
            pas();
        },

        // La jauge s'écoule d'une seule animation. Le style se calcule UNE FOIS,
        // à l'arrivée sur l'étage, et ne bouge plus : lié à une méthode, il était
        // refait à chaque rendu — donc quatre fois par seconde, le décompte
        // rafraîchissant la vue — et l'animation repartait de zéro à chaque fois.
        // C'était la cause des sauts.
        calerJaugeAsc() {
            const d = this.asc.timer || 0;
            if (!d || !this.asc.finA) { this.asc.styleJauge = {}; return; }
            const ecoule = Math.min(d, Math.max(0, d - (this.asc.finA - this.maintenant()) / 1000));
            this.asc.styleJauge = {
                animationDuration: d + 's',
                animationDelay: (-ecoule).toFixed(2) + 's',
            };
        },

        // Une courte description sous le nom de l'épreuve. « intruder » a la
        // sienne, que le serveur compose avec l'anime tiré.
        ascSousTitre() {
            const d = this.asc.data;
            if (!d) return '';
            // Les épreuves à grille portent leur consigne à droite des cartes :
            // la répéter en légende du titre volait de la hauteur aux vignettes.
            if (['guess', 'target', 'intruder'].indexOf(d.type) >= 0) return '';
            if (d.instruction) return d.instruction;
            const par = {
                guess: 'Nomme les ' + (d.totalToGuess || 5) + ' portraits',
                target: "Clique sur les bons, dans l'ordre",
                wordle: (d.category === 'anime' ? "Trouve le titre de l'anime"
                                                : 'Trouve le nom du personnage')
                        + (d.animeHint ? ' · ' + d.animeHint : ''),
                order: "Remets les " + (d.subtype === 'openings' ? 'openings' : 'arcs')
                       + ' de ' + (d.anime || '') + " dans l'ordre",
                match: (function () {
                    const par = {
                        char_anime: 'Relie chaque personnage à son anime',
                        couples: 'Relie chaque couple de personnages',
                        techniques: 'Relie chaque personnage à sa technique',
                        weapons: 'Relie chaque personnage à son arme',
                        rivals: 'Relie chaque personnage à son rival',
                        same_voice: 'Relie les personnages qui partagent une voix',
                        anime_studio: 'Relie chaque anime à son studio',
                        anime_year: 'Relie l\'anime à son année de parution',
                        anime_author: 'Relie chaque œuvre à son auteur',
                    };
                    return par[d.subtype] || 'Relie chaque paire';
                })(),
                scramble: (d.category === 'anime' ? "Reconstitue le titre de l'anime"
                                                  : 'Reconstitue le nom du personnage')
                          + (d.hint ? ' · ' + d.hint : ''),
            };
            return par[d.type] || '';
        },

        // Le décompte de l'étage tourne côté client : le serveur donne l'heure
        // de fin, inutile d'un message par seconde et par joueur.
        lancerChronoAsc(finA) {
            this.arreterChronoAsc();
            this.asc.finA = finA || 0;
            const tic = () => {
                const reste = Math.max(0, Math.ceil((this.asc.finA - this.maintenant()) / 1000));
                this.asc.reste = reste;
                if (reste <= 0) this.arreterChronoAsc();
            };
            tic();
            this.asc._tic = setInterval(tic, 250);
        },

        arreterChronoAsc() {
            if (this.asc._tic) clearInterval(this.asc._tic);
            this.asc._tic = null;
        },

        // ── Les trois épreuves à portraits ──
        // Trois arguments de plus qu'à l'arrivée d'un étage : ils ne servent
        // qu'à la reprise, où le serveur rend ce qu'on avait déjà trouvé.
        prepararerGrille(d, dejaTrouves, noms, jokerUse) {
            this.asc.trouves = (dejaTrouves || []).slice();
            this.asc.saisies = {};
            this.asc.noms = Object.assign({}, noms || {});
            // L'ampoule se recharge à la reprise : trois bonnes réponses
            // restent trois bonnes réponses, quel que soit l'onglet.
            this.asc.jokerCharge = Math.min(this.SEUIL_JOKER, this.asc.trouves.length);
            this.asc.jokerUse = !!jokerUse;
            this.asc.jokerCasse = false;
            this.asc.faux = null;
            this.asc.cible = d.currentTarget || null;
            this.asc.avance = 0;
            this.asc.bloqueA = 0;
            // On arrive prêt à écrire, sans avoir à viser un champ
            if (d.type === 'guess' && (d.characters || []).length) {
                this.champSuivantGuess(d.characters[d.characters.length - 1].id);
            }
        },

        // Combien il en reste, pour les épreuves qui se comptent
        ascReste() {
            const d = this.asc.data;
            if (!d) return 0;
            const total = d.totalTargets || d.totalToGuess || 0;
            return Math.max(0, total - this.asc.trouves.length);
        },

        // Le décompte de la pénalité tourne côté client à partir de l'échéance :
        // un message par dixième de seconde pour trente joueurs serait absurde.
        lancerBlocageAsc(finA) {
            this.asc.bloqueA = finA || 0;
            clearTimeout(this._ascBloqueT);
            if (!finA) return;
            const reste = finA - this.maintenant();
            if (reste <= 0) { this.asc.bloqueA = 0; return; }
            this._ascBloqueT = setTimeout(() => { this.asc.bloqueA = 0; }, reste);
        },

        ascTrouve(id) {
            return this.asc.trouves.indexOf(id) >= 0;
        },

        // Le rouge ne dure que le temps de se faire comprendre
        ascRater(id) {
            this.asc.faux = id;
            this.playSound(this.sounds.ascRate);
            clearTimeout(this._ascFauxT);
            this._ascFauxT = setTimeout(() => { this.asc.faux = null; }, 600);
        },

        // ── Devine le perso ──
        // Le nom se valide en le tapant, sans touche Entrée : on enchaîne les
        // cinq portraits d'un trait. La cadence est bridée comme au Rush —
        // sinon chaque frappe partirait au serveur, cinq champs à la fois.
        // Une seule lettre suffit à partir : « L » de Death Note était
        // intapable, et tout nom de moins de trois lettres avec lui. Le seuil
        // ne protégeait de rien — chaque saisie n'est comparée qu'au portrait
        // sous lequel on écrit, jamais aux autres, et la comparaison est
        // exacte. Taper « L » dans le champ de Luffy ne valide donc rien.
        saisirGuess(id, valeur) {
            // Les capitales sont aussi dans l'état, pas seulement à l'écran :
            // le champ affiche ce qu'il contient, et non une mise en forme.
            this.asc.saisies[id] = String(valeur || '').toUpperCase();
            const nom = this.asc.saisies[id].trim();
            if (nom.length < 1 || !this.socket || this.ascTrouve(id)) return;

            const maintenant = Date.now();
            if (this._ascDernierEnvoi && maintenant - this._ascDernierEnvoi < 35) {
                clearTimeout(this._ascRetard);
                this._ascRetard = setTimeout(() => this.saisirGuess(id, this.asc.saisies[id]), 40);
                return;
            }
            this._ascDernierEnvoi = maintenant;
            this.socket.emit('ascension-check-guess', { characterId: id, name: nom });
        },

        // ── L'ampoule ──
        // Un joker par étage : elle livre le nom d'un portrait, puis toutes
        // s'éteignent. Elle ne s'allume qu'au bout de trois bonnes réponses,
        // sinon elle remplacerait le jeu au lieu de débloquer celui qui sèche
        // sur un seul visage. Le serveur tient le même compte — ce qui suit
        // n'est que ce qu'on en montre.
        // ══ 🎴 Collect ══
        // Les autres joueurs se répartissent sur l'arc du HAUT, de 200° à 340°,
        // et jamais sur les côtés bas : c'est là que se trouve ta propre main, et
        // deux sièges y viendraient buter contre elle.
        //
        // Les pourcentages sont ceux de la TABLE, pas de l'écran — le siège est
        // son enfant. À 50 il serait pile sur le bord ; 47 le fait mordre un peu
        // sur le feutre, ce qui donne l'impression qu'on y est assis.
        // ⚠️ Sur téléphone, l'arc large ne tient pas. À quatre rivaux, les
        // sièges des extrémités tombaient à 4 % et 96 % de la table : leurs
        // éventails passaient sous le bord de l'écran, et leur pseudo — posé
        // SOUS les cartes — arrivait à hauteur du marché, qui court au milieu.
        // Les deux se chevauchaient.
        // On resserre l'arc et l'on rentre surtout le rayon HORIZONTAL, celui
        // qui manquait de place : les bouts remontent et rentrent, sans que la
        // table ait à rétrécir. Le rayon vertical bouge à peine — c'est en
        // hauteur qu'il y a de la marge, en 9:16.
        colSiege(i, total) {
            const large = !this.isMobile;
            const debut     = large ? 170 : 185;
            const ouverture = large ? 200 : 170;
            const rx        = large ?  47 :  40;
            const ry        = large ?  47 :  43;
            const angle = (debut + (i + 0.5) * (ouverture / Math.max(1, total))) * Math.PI / 180;
            const c = Math.cos(angle);
            // ⚠️ Le relèvement ne porte QUE sur les sièges de côté, et c'est tout
            // son intérêt. Le marché est une bande HORIZONTALE en travers du
            // milieu : ceux qui le heurtent sont ceux qui l'abordent par les
            // côtés — leur pseudo, posé sous les cartes, tombait dessus. Ceux du
            // haut, eux, frôlent déjà le bord supérieur de la table et ne
            // doivent surtout pas monter davantage.
            // « cos² » fait exactement ce partage : il vaut 0,80 aux extrémités
            // de l'arc et 0,13 au milieu. Les bouts remontent de sept points,
            // les autres d'un seul.
            const releve = large ? 0 : 9 * c * c;
            const gauche = 50 + rx * c;
            // ⚠️ « --recentre » ne sert QUE pendant la visée — la feuille de
            // style ne s'en sert que sous « .col-siege.vise ». Il ramène le
            // siège vers le milieu de l'écran le temps qu'on choisisse une
            // carte chez lui : les dos s'écartent alors pour tenir sous un
            // pouce, et l'éventail du siège de gauche butait sinon sur le bord.
            //
            // Il se calcule ICI parce qu'il lui faut des PIXELS : « translateX »
            // en pourcentage se rapporterait à la largeur du siège, pas à celle
            // de la table. D'où « this.ecran », que le redimensionnement tient
            // déjà à jour, et la largeur de table recopiée de la feuille de
            // style (« min(96%, 30rem) »). Un coefficient de 0,15 suffit : le
            // siège de bout se décale d'une vingtaine de pixels, ceux du haut
            // d'une poignée, et le milieu ne bouge pas du tout.
            const largeurTable = Math.min(0.96 * this.ecran, 480);
            const recentre = large ? 0 : (50 - gauche) / 100 * largeurTable * 0.15;
            return {
                left: gauche.toFixed(1) + '%',
                top:  (50 + ry * Math.sin(angle) - releve).toFixed(1) + '%',
                '--recentre': recentre.toFixed(1) + 'px',
            };
        },
        // Un éventail tenu en main, pas un alignement au cordeau : chaque carte
        // pivote autour d'un point bas et les extérieures retombent un peu.
        // On passe par des variables plutôt qu'un « transform » écrit en dur :
        // c'est ce qui permet au survol de soulever la carte sans lui reprendre
        // son inclinaison.
        // « ecart » écarte les cartes les unes des autres SANS toucher à leur
        // largeur ni à leurs marges. C'est la différence entre une animation
        // fluide et une saccade : une largeur qui varie oblige le navigateur à
        // refaire la mise en page à chaque image, pour les cinq cartes, pendant
        // que cinq demi-tours sont en cours. Une translation, elle, ne coûte
        // rien — elle se règle sur la carte graphique.
        colIncline(i, total, pas, ecart) {
            const k = i - (total - 1) / 2;
            return {
                '--rot': (k * (pas || 5)).toFixed(1) + 'deg',
                '--dy': (Math.abs(k) * 0.14).toFixed(2) + 'rem',
                '--dx': (k * (ecart || 0)).toFixed(2) + 'rem',
                '--i': i,
            };
        },
        // Les symboles de la v1, repris tels quels : une épée pour Assaut, un
        // cercle validé pour Oracle, un cercle d'alerte pour Mirage. Ils se
        // distinguent à dix pixels, là où un mot ne se lirait pas — et ceux qui
        // ont joué la v1 les reconnaissent.
        colSymbole(classe) {
            const d = {
                assaut: 'M6.92 5H5L14 14L15 13.06L6.92 5M19.06 3C18.44 3 17.82 3.24 17.35 3.71L13.71 7.35L16.65 10.29L20.29 6.65C21.24 5.7 21.24 4.14 20.29 3.19C19.82 2.72 19.44 3 19.06 3M7.06 18.34L9.06 16.34L7.66 14.94L5.66 16.94C5.16 17.44 5.16 18.25 5.66 18.75C6.16 19.25 6.97 19.25 7.47 18.75L7.06 18.34Z',
                oracle: 'M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm-2 15l-5-5 1.41-1.41L10 14.17l7.59-7.59L19 8l-9 9z',
                mirage: 'M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm0 18c-4.41 0-8-3.59-8-8s3.59-8 8-8 8 3.59 8 8-3.59 8-8 8zm-1-13h2v6h-2zm0 8h2v2h-2z',
            }[classe];
            return d ? '<svg viewBox="0 0 24 24"><path d="' + d + '" fill="currentColor"/></svg>' : '';
        },
        // Le son se déduit du JOURNAL, pas des actions qu'on lance soi-même :
        // ainsi on entend aussi ce que font les autres, et une seule règle sert
        // pour les cinq gestes. Le dernier fait connu sert de repère — l'état
        // est rediffusé après chaque action, il ne faut pas rejouer le même son.
        colSonner(avant, apres) {
            const j = apres && apres.journal;
            if (!j || !j.length) return;
            const f = j[j.length - 1];
            const signature = f.type + ':' + (f.joueur || '') + ':' + (f.issue || '') + ':' + j.length;
            if (this.col._dernierSon === signature) return;
            const premier = this.col._dernierSon === undefined;
            this.col._dernierSon = signature;
            // à la toute première réception on ne rejoue pas l'historique
            if (premier || !avant) return;

            const s = this.sounds;
            this.$nextTick(() => this.colEcho(f));
            if (f.type === 'pioche') this.playSound(s.colPioche);
            else if (f.type === 'echange') this.playSound(s.colEchange);
            else if (f.type === 'scan') this.playSound(s.colScan);
            else if (f.type === 'set') this.playSound(s.colSet);
            // La prise sonne quand la carte se retourne ; le paiement, quand
            // les cartes éclatent. Deux moments, deux sons.
            else if (f.type === 'prise') setTimeout(() => this.playSound(s.colVol), 260);
            // Payer n'est ni gagner ni perdre : c'est le prix. Le meme choc mat
            // dans les trois cas — une carte de la bonne classe, deux a defaut,
            // ou tout ce qu'on avait.
            else if (f.type === 'vol') this.playSound(s.colVolRate);
        },
        // Le titre lisible d'une série. Une clé inconnue est rendue telle
        // quelle plutôt que masquée : on veut la voir pour l'ajouter.
        colSerie(cle) { return COL_SERIES[cle] || cle; },
        // La jauge du tour, en pur CSS : une animation linéaire dont on règle la
        // durée et le RETARD NÉGATIF, ce qui la fait reprendre en cours de route.
        // Un rafraîchissement retombe donc pile où il faut.
        //
        // ⚠️ Elle se calcule UNE FOIS par échéance, et le résultat dort dans
        // « col.jauge ». Recalculée à chaque rendu, elle avançait par à-coups :
        // le compteur des secondes redessine le composant quatre fois par
        // seconde, chaque rendu posait un nouveau retard, et une animation dont
        // on change le retard en cours de route saute.
        // L'échéance en cours. Un vol a la sienne, un scan la sienne, et
        // « tourFin » ne bouge pas pendant ce temps-là : le lire sans regarder
        // ce qui se passe vraiment donnait une échéance déjà passée, donc une
        // barre à zéro — c'est ainsi qu'elle disparaissait par moments.
        colEcheance() {
            const e = this.col.etat;
            if (!e) return 0;
            if (e.visee && e.visee.fin) return e.visee.fin;
            if (e.larcin && e.larcin.fin) return e.larcin.fin;
            if (e.scan && e.scan.fin) return e.scan.fin;
            return e.tourFin || 0;
        },
        colPoserJauge() {
            const fin = this.colEcheance();
            if (!fin) { this.col.jauge = null; this.col._tourFin = null; return; }
            const total = this.colTotalTemps * 1000;
            const ecoule = Math.max(0, Math.min(total, total - (fin - Date.now())));
            this.col._tourFin = fin;
            this.col.jauge = { animationDuration: total + 'ms', animationDelay: (-ecoule) + 'ms' };
        },
        colNom(id) {
            if (!id) return '';
            const p = this.col.etat && this.col.etat.pseudos;
            return (p && p[id]) || id;
        },
        // Les sœurs de la carte qu'on traîne : celles de la même série, qui
        // composeront le set. Elles ne s'allument que si le set est réellement
        // formable — sinon on promettrait un geste qui sera refusé.
        colAimantee(c) {
            const d = this.col.drag;
            if (!d || c.uid === d.carte.uid) return false;
            return c.anime === d.carte.anime && this.colDansMaMain(c.anime) >= this.col.etat.taille;
        },
        // Une série « visible » : ce que j'ai en main PLUS ce qui traîne au
        // marché. C'est la seule définition que le joueur puisse vérifier des
        // yeux — il voit les deux cartes, donc il comprend pourquoi elles
        // s'allument.
        //
        // L'ancienne règle en avait deux, dont une fausse : la main s'allumait
        // dès « taille - 1 » cartes, ce qui à trois cartes (objectif : des
        // paires) valait « au moins une » — donc toujours vrai, donc toute la
        // main allumée en permanence.
        colSerieVisible(anime) {
            const marche = (this.col.etat && this.col.etat.marche) || [];
            return this.colDansMaMain(anime) + marche.filter(c => c.anime === anime).length;
        },
        colDansMaMain(anime) {
            return this.col.main.filter(c => c.anime === anime).length;
        },
        colSetsDu(id) {
            const p = this.col.etat && this.col.etat.joueurs.find(x => x.playerId === id);
            return p ? p.sets : [];
        },
        colRaz() {
            this.col.aLacher = [];
        },
        // Un salon fermé, une partie relancée avec d'autres réglages : sans
        // cette remise à plat, l'ancienne table restait affichée le temps que
        // la nouvelle arrive. On voyait une main de cinq revenir à trois, et la
        // loupe d'une carte qui n'existait plus glisser en travers de l'écran.
        colOublier() {
            this.colRaz();
            this.col.etat = null;
            this.col.main = [];
            this.col.loupe = null;
            this.col.drag = null;
            this.col.scan = null;
            this.col.siegeOuvert = null;
            this.col.enVol = null;
            this.col.jauge = null;
            this.col._tourFin = null;
            this.col.regles = false;
            this.col.fin = 0;
            this.col._fini = false;
            this.col.priseVue = false;
            this.col._priseVue = false;
            this.col._priseDe = null;
            this.col.aLacher = [];
            this.arreterRevealRush();
            this.endStep = 0;
            this.col._attendPioche = false;
            this.col._sets = null;
            if (this.col._finScan) { clearTimeout(this.col._finScan); this.col._finScan = null; }
            this.col.entree = false;
            this.col.erreur = '';
            this.col._dernierSon = undefined;
            this.col._dernierTour = null;
            if (this.col._finDrag) this.col._finDrag();
            this.col.reste = 0;
            if (this.col._tic) { clearInterval(this.col._tic); this.col._tic = null; }
        },
        colAnnuler() { this.colRaz(); this.col.siegeOuvert = null; },
        // ══ On joue sur la table ══
        // Chaque action se fait là où elle a lieu. Le glissement porte les trois
        // qui déplacent une carte ; les deux qui visent un joueur sont des
        // boutons posés sur son siège.
        // Couper net un glissement en cours : le tour est tombé, ou un vol
        // s'ouvre. Sans ça, on lâchait sur le marché une seconde après la fin du
        // tour : le serveur refusait, mais l'animation d'échange partait quand
        // même et l'on croyait avoir troqué.
        colCouperDrag() {
            if (this.col._finDrag) this.col._finDrag();
        },
        // ══ La loupe ══
        // Elle se conduisait au « mouseenter » / « mouseleave », ce qui n'a de
        // sens qu'avec une souris. Au doigt, le navigateur synthétise ces deux
        // événements après coup et de façon peu fiable — sur iOS, toucher une
        // deuxième carte n'envoyait pas toujours le « mouseleave » de la
        // première. La loupe restait alors ouverte sur la carte précédente,
        // par-dessus le jeu : « le visuel ne s'enlève pas ».
        //
        // Deux contrats séparés, donc, distingués par « pointerType » :
        //   souris → survol, comme avant, rien ne change ;
        //   doigt  → appui LONG pour regarder, relâcher pour refermer.
        //
        // L'appui long libère surtout le toucher simple, qui doit rester au
        // JEU : choisir une carte à défausser, en prendre une chez un rival.
        // C'était l'autre moitié du défaut — un aperçu s'ouvrait sur chaque
        // toucher et gênait le geste qu'on voulait faire.
        // ⚠️ « colLoupe… » et non « colViser » : ce nom-là était DÉJÀ pris, par
        // le viseur du vol, trois cents lignes plus bas. Dans un objet
        // « methods », la dernière définition l'emporte en silence — la mienne
        // était morte, et le gabarit appelait le viseur du vol à chaque carte
        // survolée, en lui passant une carte pour cible. Le vol devenait
        // inutilisable : entrer sur l'éventail d'un rival annulait la visée
        // qu'on venait d'armer, et le clic suivant ne trouvait plus rien.
        // « npm run check:vue » le détecte désormais.
        colLoupeSurvol(c, ev) {
            if (!c || (ev && ev.pointerType !== 'mouse')) return;
            this.col.loupe = c;
        },
        colLoupeSortie(ev) {
            if (ev && ev.pointerType !== 'mouse') return;
            this.col.loupe = null;
        },
        // 320 ms : au-dessous, un toucher un peu appuyé ouvrait l'aperçu et
        // volait le geste.
        //
        // ⚠️ Le mouvement ne compte QUE tant que l'aperçu n'est pas ouvert.
        // Avant, il dit qu'on était en train de traîner la carte — l'aperçu
        // n'a alors rien à y faire, et huit pixels de tolérance suffisent pour
        // qu'un doigt posé, qui n'est jamais parfaitement immobile, ne le
        // fasse pas renoncer. APRÈS, le doigt est libre : il couvre presque
        // toujours le nom et la série, tout en bas de la carte, et il faut
        // bien pouvoir l'écarter pour les lire. L'aperçu tient donc jusqu'au
        // relâchement, où qu'aille le pouce.
        colLoupeAppui(c, ev) {
            if (!c || !ev || ev.pointerType === 'mouse') return;
            const depart = { x: ev.clientX, y: ev.clientY };
            let ouverte = false;
            clearTimeout(this.col._loupeT);
            this.col._loupeT = setTimeout(() => {
                ouverte = true;
                this.col.loupe = c;
                // Tenir une carte pour la REGARDER n'est pas la traîner. Le
                // glissement que « colPrendre » a commencé sur le même appui
                // est abandonné, sinon relâcher au-dessus du marché
                // déclencherait un échange qu'on n'a jamais voulu faire.
                this.colCouperDrag();
            }, 320);
            const bouger = (e) => {
                if (ouverte) return;
                if (Math.hypot(e.clientX - depart.x, e.clientY - depart.y) > 8) fin();
            };
            const fin = () => {
                clearTimeout(this.col._loupeT);
                this.col.loupe = null;
                window.removeEventListener('pointermove', bouger);
                window.removeEventListener('pointerup', fin);
                window.removeEventListener('pointercancel', fin);
            };
            window.addEventListener('pointermove', bouger);
            window.addEventListener('pointerup', fin);
            window.addEventListener('pointercancel', fin);
        },
        colPrendre(carte, ev) {
            if (!this.colPeutAgir) return;
            ev.preventDefault();
            this.col.loupe = null;
            this.col.drag = { carte, x: ev.clientX, y: ev.clientY, cible: null };
            // A-t-on VRAIMENT glissé ? Un « pointerup » est suivi d'un « click »
            // sur la carte relâchée. Si la pioche attendait qu'on lui désigne
            // une carte à laisser, ce clic fantôme la lui donnait : on croyait
            // avoir traîné une carte, et elle était remplacée par une piochée.
            // Six pixels de marge, sinon un doigt qui tremble compte pour un
            // glissement et le vrai clic ne passe plus.
            const depart = { x: ev.clientX, y: ev.clientY };
            this.col._glisse = false;
            const bouger = (e) => {
                if (!this.col.drag) return;
                if (Math.hypot(e.clientX - depart.x, e.clientY - depart.y) > 6) this.col._glisse = true;
                this.col.drag.x = e.clientX;
                this.col.drag.y = e.clientY;
                this.col.drag.cible = this.colCibleSous(e.clientX, e.clientY);
            };
            // De quoi tout défaire depuis l'extérieur, sans attendre le lâcher
            this.col._finDrag = () => {
                window.removeEventListener('pointermove', bouger);
                window.removeEventListener('pointerup', lacher);
                window.removeEventListener('pointercancel', lacher);
                this.col._finDrag = null;
                this.col.drag = null;
            };
            const lacher = (e) => {
                window.removeEventListener('pointermove', bouger);
                window.removeEventListener('pointerup', lacher);
                window.removeEventListener('pointercancel', lacher);
                this.col._finDrag = null;
                const cible = this.colCibleSous(e.clientX, e.clientY);
                const prise = this.col.drag && this.col.drag.carte;
                this.col.drag = null;
                if (!cible || !prise) return;
                if (cible === 'poser') {
                    if (this.colSetPret) {
                        this.colBriser(this.colSetPret);
                        this.socket.emit('collect-poser', { anime: this.colSetPret });
                    }
                } else if (cible.startsWith('marche:')) {
                    const uidMarche = cible.slice(7);
                    this.colCroiser(prise, uidMarche);
                    this.socket.emit('collect-echanger', { uidMain: prise.uid, uidMarche });
                }
            };
            window.addEventListener('pointermove', bouger);
            window.addEventListener('pointerup', lacher);
            window.addEventListener('pointercancel', lacher);
        },
        // Sept éclats en étoile, sur place. Le même patron que la pose d'un set :
        // ce qui casse dans ce jeu casse toujours de la même façon.
        colEclaterCarte(el, carte) {
            this.colEclaterBoite(el.getBoundingClientRect(), carte);
            el.classList.add('brisee');
        },
        // Sept éclats sur un rectangle DONNÉ. Séparé de l'élément, parce que
        // celui-ci a souvent disparu quand vient le moment d'éclater.
        colEclaterBoite(b, carte) {
            const brise = document.createElement('div');
            brise.className = 'col-brise eclate';
            brise.style.left = b.left + 'px';
            brise.style.top = b.top + 'px';
            brise.style.width = b.width + 'px';
            brise.style.height = b.height + 'px';
            brise.innerHTML = Array.from({ length: 7 }, () =>
                '<i style="background-image:url(collectpic/' + carte.img + ')"></i>').join('');
            document.body.appendChild(brise);
            setTimeout(() => brise.remove(), 700);
        },
        // La carte gagnée rejoint son nouveau propriétaire : ma main si c'est
        // moi, son siège sinon.
        colVersMain(el, carte, playerId) {
            const de = el.getBoundingClientRect();
            let hote = null;
            if (playerId === this.playerId) {
                hote = document.querySelector('.col-moi .col-main');
            } else {
                const siege = this.colSiegeDe(playerId);
                hote = siege && siege.querySelector('.col-eventail');
            }
            if (!hote) return;
            const vers = hote.getBoundingClientRect();
            const g = document.createElement('div');
            g.className = 'col-croise vers-main';
            g.style.left = de.left + 'px';
            g.style.top = de.top + 'px';
            g.style.width = de.width + 'px';
            g.style.height = de.height + 'px';
            g.innerHTML = '<img src="collectpic/' + carte.img + '" alt="">';
            document.body.appendChild(g);
            void g.offsetWidth;
            g.style.transformOrigin = 'center';
            g.style.transform = 'translate(' +
                (vers.left + vers.width / 2 - de.left - de.width / 2).toFixed(1) + 'px, ' +
                (vers.top + vers.height / 2 - de.top - de.height / 2).toFixed(1) + 'px) scale(0.45)';
            g.style.opacity = '0.2';
            el.classList.add('brisee');
            setTimeout(() => g.remove(), 700);
        },

        // ══ Ce que les AUTRES voient quand quelqu'un joue ══
        // Une main adverse est un paquet de dos : quand un joueur pioche ou
        // échange, rien n'y bougeait — le compte de cartes restait le même et
        // l'on ne savait qu'il avait joué qu'en voyant le siège suivant
        // s'allumer. Un mouvement bref suffit à dire « il vient de faire
        // quelque chose », sans rien révéler de ce que c'était.
        colSiegeDe(id) {
            const sieges = document.querySelectorAll('.col-siege');
            const rivaux = this.colRivaux;
            for (let i = 0; i < rivaux.length; i++) {
                if (rivaux[i].playerId === id) return sieges[i] || null;
            }
            return null;
        },
        colEcho(fait) {
            if (!fait || !fait.joueur || fait.joueur === this.playerId) return;
            const siege = this.colSiegeDe(fait.joueur);
            if (!siege) return;
            const fan = siege.querySelector('.col-eventail');
            if (!fan) return;
            const r = fan.getBoundingClientRect();

            if (fait.type === 'pioche') {
                // Une carte glisse dans sa main PAR LA DROITE, de dos. Pas depuis
                // le paquet : de l'autre bout de la table le trajet serait long et
                // traverserait le marché, alors que la seule chose à dire est
                // « il a pris une carte », et l'on ne saura jamais laquelle.
                this.colGlisser(r, null);
            } else if (fait.type === 'echange' && fait.prise && fait.rendue) {
                // L'échange, lui, est PUBLIC des deux côtés : on voit très bien
                // quelle carte il a prise au marché et laquelle il y a laissée.
                // Les deux se croisent donc pour de vrai, entre sa main et la
                // place du marché concernée — c'est la seule façon de
                // comprendre ce qui vient d'être troqué.
                this.colCroisementRival(r, fait);
            } else if (fait.type === 'set' && fait.cartes && fait.cartes.length) {
                this.colSetRival(r, fait.cartes);
            }
        },
        // Deux fantômes qui se croisent, comme pour mon propre échange, mais
        // entre le siège d'un adversaire et la place du marché qu'il a touchée.
        colCroisementRival(r, fait) {
            const place = document.querySelector('[data-drop="marche:' + fait.rendue.uid + '"]');
            const main = { left: r.left + r.width / 2 - r.height * 0.26,
                           top: r.top + r.height / 2 - r.height * 0.4,
                           width: r.height * 0.52, height: r.height * 0.8 };
            // La place du marché porte désormais la carte RENDUE : c'est la même
            // case que celle où était la carte prise, puisque le marché ne se
            // décale plus.
            const b = place ? place.getBoundingClientRect() : null;
            if (!b) { this.colGlisser(r, fait.prise); return; }
            const marche = { left: b.left, top: b.top, width: b.width, height: b.height };

            this.colFantome(fait.prise, marche, main, 'vers-main');
            this.colFantome(fait.rendue, main, marche, 'vers-marche');
        },
        // Un set posé par un adversaire : ses trois cartes filent vers
        // l'emplacement et s'y brisent. En plus petit que le nôtre — c'est son
        // point, pas le nôtre — mais on doit le voir arriver.
        colSetRival(r, cartes) {
            const cible = document.querySelector('.col-emplacement');
            if (!cible) return;
            const e = cible.getBoundingClientRect();
            const larg = r.height * 0.52, haut = r.height * 0.8;
            for (const [n, c] of cartes.entries()) {
                const de = { left: r.left + r.width / 2 - larg / 2 + (n - 1) * 8,
                             top: r.top + r.height / 2 - haut / 2,
                             width: larg, height: haut };
                const vers = { left: e.left, top: e.top, width: e.width, height: e.height };
                const el = this.colFantome(c, de, vers, 'vers-marche', 340 + n * 40);
                if (el) setTimeout(() => this.colEclaterCarte(el, c), 300 + n * 45);
            }
        },
        // Un fantôme qui vole d'un rectangle à l'autre. Les positions sont
        // relevées AVANT que l'état ne change : une fois la table à jour, les
        // cartes ne sont plus là où on les a vues.
        colFantome(carte, de, vers, classe, duree) {
            const el = document.createElement('div');
            el.className = 'col-croise ' + (classe || '');
            el.style.left = de.left + 'px';
            el.style.top = de.top + 'px';
            el.style.width = de.width + 'px';
            el.style.height = de.height + 'px';
            el.innerHTML = '<img src="collectpic/' + carte.img + '" alt="">';
            document.body.appendChild(el);
            void el.offsetWidth;
            el.style.transformOrigin = 'top left';
            el.style.transform = 'translate(' + (vers.left - de.left).toFixed(1) + 'px, ' +
                (vers.top - de.top).toFixed(1) + 'px) scale(' + (vers.width / de.width).toFixed(3) + ')';
            setTimeout(() => el.remove(), duree || 340);
            return el;
        },
        colGlisser(r, carte) {
            const el = document.createElement('div');
            el.className = 'col-echo' + (carte ? '' : ' dos');
            el.style.left = (r.left + r.width / 2) + 'px';
            el.style.top = (r.top + r.height / 2) + 'px';
            el.style.width = (r.height * 0.52) + 'px';
            el.style.height = (r.height * 0.8) + 'px';
            if (carte) el.innerHTML = '<img src="collectpic/' + carte.img + '" alt="">';
            document.body.appendChild(el);
            setTimeout(() => el.remove(), 880);
        },

        // ══ Le point marqué ══
        // La pastille se dilate, un anneau s'en échappe et douze étincelles
        // partent en étoile. C'est deux ou trois fois par partie, et c'est TOUT
        // ce qu'on cherche : sans cela, la seule trace d'une victoire d'étape
        // était un rond qui changeait de couleur en silence, au bas de l'écran,
        // pendant que les éclats de verre accaparaient le regard ailleurs.
        colPointGagne() {
            const pastille = document.querySelector('.col-moi .col-etoiles');
            if (!pastille) return;
            // La case qu'on vient de remplir, et non la pastille entière : c'est
            // vers ELLE que l'étoile doit voler.
            const cases = pastille.querySelectorAll('i');
            const gagnee = cases[Math.max(0, this.colMesSets - 1)] || pastille;
            const emplacement = document.querySelector('.col-emplacement');

            // Une étoile naît au milieu de l'emplacement, puis va se ranger sous
            // le joueur. Sans ce trajet, le point apparaissait au bas de l'écran
            // sans qu'aucun lien ne le rattache au set qu'on venait de poser —
            // et le regard était encore sur les éclats de verre, ailleurs.
            if (emplacement) {
                const a = emplacement.getBoundingClientRect();
                const b = gagnee.getBoundingClientRect();
                const et = document.createElement('span');
                et.className = 'col-etoile-vol';
                et.style.left = (a.left + a.width / 2) + 'px';
                et.style.top = (a.top + a.height / 2) + 'px';
                et.style.setProperty('--dx', (b.left + b.width / 2 - a.left - a.width / 2).toFixed(1) + 'px');
                et.style.setProperty('--dy', (b.top + b.height / 2 - a.top - a.height / 2).toFixed(1) + 'px');
                document.body.appendChild(et);
                setTimeout(() => { et.remove(); this.colPointBurst(pastille); }, 780);
                return;
            }
            this.colPointBurst(pastille);
        },
        // L'arrivée : la pastille encaisse le point et une gerbe en part.
        colPointBurst(pastille) {
            pastille.classList.add('gagne');
            setTimeout(() => pastille.classList.remove('gagne'), 800);

            const r = pastille.getBoundingClientRect();
            const cx = r.left + r.width / 2, cy = r.top + r.height / 2;
            for (let i = 0; i < 12; i++) {
                const e = document.createElement('span');
                e.className = 'col-etincelle';
                // Semées, pas réparties : douze étincelles à intervalle régulier
                // se lisent comme une roue dentée, pas comme une gerbe.
                const a = (i / 12) * Math.PI * 2 + Math.random() * 0.5;
                const d = 2.4 + Math.random() * 2.6;
                e.style.left = cx + 'px';
                e.style.top = cy + 'px';
                e.style.setProperty('--dx', (Math.cos(a) * d).toFixed(2) + 'rem');
                e.style.setProperty('--dy', (Math.sin(a) * d).toFixed(2) + 'rem');
                e.style.animationDelay = (Math.random() * 0.12).toFixed(2) + 's';
                document.body.appendChild(e);
                setTimeout(() => e.remove(), 1000);
            }
        },

        // ══ Poser un set : l'éclat de verre ══
        // Les trois cartes filent vers l'emplacement, blanchissent, puis se
        // brisent en sept éclats qui partent en étoile. Chaque éclat porte un
        // MORCEAU du portrait, découpé en coin depuis le centre : on doit
        // reconnaître la carte qui vole en morceaux, sinon le geste n'est qu'un
        // feu d'artifice posé par-dessus.
        //
        // On relève les positions AVANT d'émettre : la réponse du serveur vide
        // la main en quelques dizaines de millisecondes, et les cartes ne sont
        // alors plus là où on les a vues.
        colBriser(anime) {
            const emplacement = document.querySelector('.col-emplacement');
            if (!emplacement) return;
            const e = emplacement.getBoundingClientRect();
            const cx = e.left + e.width / 2, cy = e.top + e.height / 2;

            const cartes = this.col.main.filter(c => c.anime === anime).slice(0, this.col.etat.taille);
            const morceaux = [];
            for (const c of cartes) {
                const i = this.col.main.findIndex(x => x.uid === c.uid);
                const el = document.querySelector('.col-main .col-carte:nth-child(' + (i + 1) + ')');
                if (!el) continue;
                const b = el.getBoundingClientRect();
                morceaux.push({ carte: c, x: b.left, y: b.top, w: el.offsetWidth, h: el.offsetHeight,
                                mx: b.left + b.width / 2, my: b.top + b.height / 2 });
            }
            if (!morceaux.length) return;

            for (const [n, m] of morceaux.entries()) {
                const el = document.createElement('div');
                el.className = 'col-brise';
                el.style.left = m.x + 'px';
                el.style.top = m.y + 'px';
                el.style.width = m.w + 'px';
                el.style.height = m.h + 'px';
                // Sept éclats, tous porteurs du même portrait : c'est le
                // « clip-path » de chacun qui en découpe sa part.
                el.innerHTML = Array.from({ length: 7 }, () =>
                    '<i style="background-image:url(collectpic/' + m.carte.img + ')"></i>').join('');
                document.body.appendChild(el);

                // Elles convergent vers l'emplacement, légèrement décalées les
                // unes des autres pour qu'on les distingue en vol.
                const ecart = (n - (morceaux.length - 1) / 2) * 6;
                void el.offsetWidth;
                el.style.transform = 'translate(' + (cx - m.mx + ecart).toFixed(1) + 'px, ' +
                    (cy - m.my).toFixed(1) + 'px) scale(1.06)';
                // (la durée du trajet est dans « .col-brise », resserrée avec
                //  le reste : on sentait un temps mort avant la casse)

                setTimeout(() => el.classList.add('eclate'), 170 + n * 35);
                setTimeout(() => el.remove(), 760 + n * 35);
            }

            // La table tressaille au moment de la casse, pas au départ des
            // cartes : c'est l'impact qu'on veut sentir.
            const table = document.querySelector('.col-table');
            if (table) {
                setTimeout(() => {
                    table.classList.add('secoue');
                    setTimeout(() => table.classList.remove('secoue'), 450);
                }, 170);
            }

            // Le souffle au point d'impact, une fois pour les trois
            setTimeout(() => {
                const s = document.createElement('div');
                s.className = 'col-souffle';
                const r = Math.max(e.width, e.height) * 2.2;
                s.style.left = (cx - r / 2) + 'px';
                s.style.top = (cy - r / 2) + 'px';
                s.style.width = r + 'px';
                s.style.height = r + 'px';
                document.body.appendChild(s);
                setTimeout(() => s.remove(), 600);
            }, 170);
        },

        // ══ La carte piochée vient vraiment du paquet ══
        // Un fantôme part du paquet, dos visible, et se retourne EN CHEMIN pour
        // se poser dans la main. Sans ce vol, la carte apparaissait d'un coup
        // dans l'éventail : rien ne reliait le geste au paquet, et l'on ne
        // savait pas d'où sortait ce qu'on venait d'obtenir.
        colVolPioche(carte) {
            const paquet = document.querySelector('.col-pioche');
            if (!paquet) return;
            const de = paquet.getBoundingClientRect();
            this.col.enVol = carte.uid;
            this.$nextTick(() => {
                const cible = document.querySelector('.col-main .col-carte.envol');
                if (!cible) { this.col.enVol = null; return; }
                // On MESURE SANS TRANSFORMATION, et c'est le point délicat.
                // La carte vient d'entrer dans un « transition-group » : Vue lui
                // a déjà posé « col-main-t-enter-from », qui la place treize rem
                // à droite et cinq rem plus bas avant de la ramener. Mesurée
                // telle quelle, elle donnait CE point-là — le fantôme partait
                // donc vers le bas de l'écran, puis disparaissait pendant que la
                // vraie carte se posait ailleurs. On voyait une téléportation.
                //
                // La carte est invisible pendant tout le vol (« .envol »), on
                // peut donc la manipuler sans que rien ne se voie : transform
                // neutralisé, on lit la place que la mise en page lui a
                // réellement donnée, puis on remet tout comme c'était.
                const memoire = cible.style.transform;
                cible.style.transform = 'none';
                const b = cible.getBoundingClientRect();
                cible.style.transform = memoire;
                const cx = b.left + b.width / 2, cy = b.top + b.height / 2;
                const large = cible.offsetWidth;
                // L'inclinaison de la carte dans l'éventail : le fantôme doit se
                // poser exactement dessus, sinon on voit un ressaut à l'arrivée.
                const pente = (getComputedStyle(cible).getPropertyValue('--rot') || '0deg').trim();

                const el = document.createElement('div');
                el.className = 'col-vol';
                el.style.left = de.left + 'px';
                el.style.top = de.top + 'px';
                el.style.width = de.width + 'px';
                el.style.height = de.height + 'px';
                el.innerHTML = '<span class="col-vol-face"><img src="collectpic/' + carte.img +
                    '" alt=""></span><span class="col-vol-dos"></span>';
                document.body.appendChild(el);

                // Les deux états portent EXACTEMENT la même liste de fonctions :
                // sans cela le navigateur interpole des matrices, et un demi-tour
                // interpolé en matrice ne tourne pas — il s'écrase. Le reflet
                // forcé entre les deux fixe le départ.
                const dx = cx - (de.left + de.width / 2);
                const dy = cy - (de.top + de.height / 2);
                const ech = (large / de.width).toFixed(3);
                el.style.transform = 'perspective(900px) translate(0px, 0px) scale(1) rotate(0deg) rotateY(180deg)';
                void el.offsetWidth;
                el.style.transform = 'perspective(900px) translate(' + dx.toFixed(1) + 'px, ' +
                    dy.toFixed(1) + 'px) scale(' + ech + ') rotate(' + pente + ') rotateY(0deg)';

                setTimeout(() => { el.remove(); this.col.enVol = null; }, 640);
            });
        },

        // Deux fantômes qui volent l'un vers l'autre, le temps que le serveur
        // réponde. On relève les positions AVANT que l'état ne change : une fois
        // la nouvelle main arrivée, les cartes ne sont plus là où elles étaient.
        colCroiser(carteMain, uidMarche) {
            const elMarche = document.querySelector('[data-drop="marche:' + uidMarche + '"]');
            const elMain = document.querySelector('.col-main .col-carte:nth-child(' +
                (this.col.main.findIndex(c => c.uid === carteMain.uid) + 1) + ')');
            if (!elMarche || !elMain) return;

            const a = elMain.getBoundingClientRect();
            const b = elMarche.getBoundingClientRect();
            const carteMarche = (this.col.etat.marche || []).find(c => c.uid === uidMarche);
            if (!carteMarche) return;

            const faire = (carte, de, vers, classe) => {
                const el = document.createElement('div');
                el.className = 'col-croise ' + classe;
                el.style.left = de.left + 'px';
                el.style.top = de.top + 'px';
                el.style.width = de.width + 'px';
                el.style.height = de.height + 'px';
                el.innerHTML = '<img src="collectpic/' + carte.img + '" alt="">';
                document.body.appendChild(el);
                // Un reflet forcé plutôt que deux images d'attente : le navigateur
                // enregistre la position de départ tout de suite, et le mouvement
                // commence à l'image suivante. Avec « requestAnimationFrame » on
                // perdait deux images avant que quoi que ce soit ne bouge, ce qui
                // se sent sur un geste aussi court.
                void el.offsetWidth;
                el.style.transformOrigin = 'top left';
                el.style.transform = 'translate(' + (vers.left - de.left) + 'px, ' +
                    (vers.top - de.top) + 'px) scale(' + (vers.width / de.width).toFixed(3) + ')';
                setTimeout(() => el.remove(), 300);
            };

            faire(carteMain, a, b, 'vers-marche');
            faire(carteMarche, b, a, 'vers-main');
        },

        // Ce qu'il y a sous le doigt. « elementFromPoint » plutôt que des
        // rectangles calculés d'avance : la table bouge avec la fenêtre, et une
        // liste de zones mémorisée serait fausse au premier redimensionnement.
        //
        // Et si l'on ne tombe sur rien, on prend la cible la PLUS PROCHE dans un
        // rayon d'une demi-carte. Viser au pixel près une pioche posée dans le
        // coin de l'écran, en traînant une carte depuis le bas, ne marche pas —
        // ni à la souris ni au doigt. La tolérance ne rend rien ambigu : les
        // cibles sont assez éloignées les unes des autres pour qu'il n'y ait
        // jamais de doute sur celle qu'on visait.
        colCibleSous(x, y) {
            const el = document.elementFromPoint(x, y);
            const direct = el && el.closest && el.closest('[data-drop]');
            if (direct) return direct.getAttribute('data-drop');

            const rayon = Math.max(70, (this.ecran || 1200) * 0.06);
            let meilleure = null, plusProche = rayon;
            for (const z of document.querySelectorAll('[data-drop]')) {
                const r = z.getBoundingClientRect();
                // distance au RECTANGLE, pas à son centre : une carte est haute
                // et étroite, viser son bord doit compter autant que son milieu
                const dx = Math.max(r.left - x, 0, x - r.right);
                const dy = Math.max(r.top - y, 0, y - r.bottom);
                const d = Math.hypot(dx, dy);
                if (d < plusProche) { plusProche = d; meilleure = z; }
            }
            return meilleure ? meilleure.getAttribute('data-drop') : null;
        },
        // Un clic sur le paquet. Main incomplète, il donne tout de suite ; main
        // pleine, il attend qu'on lui désigne la carte à laisser — deux touches,
        // comme le glissement, mais sans avoir à viser.
        // Un seul geste désormais : à main incomplète on clique et l'on prend.
        // Main pleine, le paquet est éteint et ne répond pas — il n'y a plus de
        // « désigne la carte que tu laisses », puisqu'on ne laisse plus rien.
        // Un survol suffit : on n'a pas à ouvrir le panneau pour que l'icône
        // se taise. Celui qui l'a remarquée sait désormais où elle est.
        colReglesVues() {
            this.col.reglesVues = true;
        },

        colToucherPioche() {
            if (!this.colPeutAgir || !this.colPiocheLibre) return;
            this.col._attendPioche = true;
            this.socket.emit('collect-piocher', {});
        },
        // Un siège adverse ne s'ouvre que si l'on peut s'en servir. Déplier
        // « scanner » et « voler » quand ce n'est pas notre tour ne menait qu'à
        // un refus — et le refus, on ne l'affiche même plus.
        colToucherSiege(id) {
            if (!this.colPeutAgir) { this.col.siegeOuvert = null; return; }
            this.col.siegeOuvert = this.col.siegeOuvert === id ? null : id;
        },
        // Ce qu'un éventail adverse doit afficher : les vraies cartes si on
        // est en train de le scanner, sinon autant de « rien » que de cartes.
        // Une seule liste dans les deux cas, sinon Vue démonte et remonte les
        // éléments au lieu de les retourner — et un élément remonté ne peut pas
        // s'animer, il apparaît.
        // Est-ce cet éventail-là qu'on vise ? Tout le monde le voit, mais seul
        // le voleur peut cliquer.
        colViseDe(id) {
            const v = this.col.etat && this.col.etat.visee;
            return !!(v && v.cible === id);
        },
        colScanDe(id) { return !!(this.col.scan && this.col.scan.cible === id); },
        colEventail(p) {
            if (this.colScanDe(p.playerId)) return this.col.scan.main;
            return new Array(p.cartes).fill(null);
        },
        colScanner(cibleId) {
            if (!this.colPeutAgir) return;
            this.col.siegeOuvert = null;
            this.socket.emit('collect-scanner', { cibleId });
        },
        // ══ Le vol : viser, prendre, payer ══
        // Plus de panneau. On arme le viseur ; l'éventail de la cible se met à
        // battre ; on clique une PLACE. C'est le seul geste du mode qui se
        // faisait encore dans une fenêtre par-dessus la table.
        // La visée vit sur le SERVEUR, pas dans mon coin : sans quoi la table
        // s'arrêtait sans que personne comprenne pourquoi, et le compte à
        // rebours n'était pas le même pour tous.
        colViser(cibleId) {
            if (this.colMaVisee) return this.socket.emit('collect-viser', {});
            if (!this.colPeutAgir) return;
            this.col.siegeOuvert = null;
            this.socket.emit('collect-viser', { cibleId });
        },
        colPrendreChez(cibleId, index) {
            const v = this.colMaVisee;
            if (!v || v.cible !== cibleId) return;
            // On relève d'où part la carte AVANT que l'état ne change : elle
            // doit venir de sa main, pas apparaître au milieu de nulle part.
            this.colPriseDepuis(cibleId);
            this.socket.emit('collect-voler', { cibleId, index });
        },
        // Le point de départ du vol de la carte prise, en écart par rapport au
        // milieu du feutre où elle va se poser.
        colPriseDepuis(cibleId) {
            const siege = this.colSiegeDe(cibleId);
            const fan = siege && siege.querySelector('.col-eventail');
            if (!fan) { this.col._priseDe = null; return; }
            const r = fan.getBoundingClientRect();
            const cx = window.innerWidth / 2, cy = window.innerHeight * 0.34;
            this.col._priseDe = {
                '--de-x': (r.left + r.width / 2 - cx).toFixed(0) + 'px',
                '--de-y': (r.top + r.height / 2 - cy).toFixed(0) + 'px',
            };
        },
        // Ce que la dette exige de cette carte-là. « du » vaut 1 quand on a la
        // classe — et alors seule cette classe est acceptée — 2 sinon, et
        // n'importe laquelle fait l'affaire.
        // L'inverse : ce qu'on n'a PAS le droit de lâcher. Uniquement quand
        // la classe trie — à deux cartes dues, tout passe et rien ne s'éteint.
        colHorsDette(c) {
            const l = this.colMaDette;
            return !!(l && l.du === 1 && c.classe !== l.classe);
        },
        colDetteExige(c) {
            const l = this.colMaDette;
            if (!l) return false;
            if (this.col.aLacher.includes(c.uid)) return false;
            return l.du === 1 ? c.classe === l.classe : true;
        },
        // Un clic sur une de mes cartes ne veut plus dire qu'une chose : solder
        // une dette de vol. Il servait aussi à désigner ce qu'on laissait pour
        // piocher — ce geste n'existe plus.
        colToucherCarte(c) {
            if (this.colMaDette) return this.colLacher(c);
        },
        colLacher(c) {
            const l = this.colMaDette;
            if (!l || !this.colDetteExige(c)) return;
            const choix = this.col.aLacher.concat(c.uid);
            this.col.aLacher = choix;
            if (choix.length < l.aRendre) return;
            // On brise D'ABORD, on prévient le serveur ENSUITE.
            //
            // Sa réponse arrive en une trentaine de millisecondes et refait la
            // main : les cartes quittaient l'écran avant d'avoir eu le temps de
            // se briser, et à deux cartes le second éclat tombait deux cents
            // millisecondes après le vide. Un quart de seconde de retard sur un
            // geste qui en a sept — on ne le sent pas, et les cartes restent
            // à l'écran le temps de partir en morceaux.
            this.colBriserMain(choix);
            setTimeout(() => this.socket.emit('collect-payer', { uids: choix }), 260);
            this.col.aLacher = [];
        },
        // Les cartes lâchées éclatent sur place, comme un set qu'on pose : ce
        // qui quitte une main dans ce jeu part toujours de la même façon. Le son
        // suit le même principe — le verre du set, sans son accord, parce qu'une
        // défausse est un prix payé et non une réussite.
        colBriserMain(uids) {
            // ⚠️ On relève les RECTANGLES tout de suite, pas au moment d'éclater.
            // Le serveur répond en quelques dizaines de millisecondes : la main
            // est déjà refaite quand le minuteur tombe, l'élément qu'on tenait
            // est détaché, et « getBoundingClientRect » d'un élément détaché rend
            // des zéros — les éclats partaient donc du coin haut gauche de
            // l'écran, à côté de la carte qu'on regardait.
            const pris = [];
            for (const uid of uids) {
                const i = this.col.main.findIndex(x => x.uid === uid);
                const carte = this.col.main[i];
                const el = document.querySelector('.col-main .col-carte:nth-child(' + (i + 1) + ')');
                if (!el || !carte) continue;
                const b = el.getBoundingClientRect();
                el.classList.add('col-secoue');
                pris.push({ carte, boite: { left: b.left, top: b.top, width: b.width, height: b.height } });
            }
            for (const [n, p] of pris.entries()) {
                // Vite : la carte quitte le DOM des que le serveur repond, une
                // trentaine de millisecondes plus tard. Eclater trop tard laissait
                // un trou entre la carte qui disparait et les morceaux qui
                // arrivent — on ne la voyait plus se briser, on la voyait partir
                // puis quelque chose casser.
                //
                // ⚠️ Le bruit part AVEC chaque carte, pas une seule fois au debut.
                // Les eclats sont decales de 110 ms pour qu on distingue deux
                // cartes plutot qu une bouillie : un seul bruit au depart tombait
                // donc a cote du second, et l on voyait casser sans entendre.
                // « playSound » garde un jeu de voix pretes et joue la premiere
                // libre — deux appels rapproches se superposent au lieu de se
                // couper. Et « col-casse » est court et sec expres pour ce cas :
                // deux bris s y entendent comme un geste en deux temps.
                setTimeout(() => {
                    this.playSound(this.sounds.colCasse);
                    this.colEclaterBoite(p.boite, p.carte);
                }, 70 + n * 110);
            }
        },
        // Le compte à rebours vit côté client, mais sur l'heure de fin envoyée
        // par le serveur : un client en retard ne décale pas son minuteur.
        colTic() {
            const e = this.col.etat;
            if (!e) return;
            const fin = this.colEcheance();
            this.col.reste = fin ? Math.max(0, Math.ceil((fin - Date.now()) / 1000)) : 0;
            // Filet : si l'échéance a changé sans qu'un message ne l'ait posée,
            // on rattrape ici plutôt que de laisser une barre vide à l'écran.
            if (fin && fin !== this.col._tourFin) this.colPoserJauge();
        },
        colBrancherTic() {
            if (this.col._tic) return;
            this.col._tic = setInterval(() => this.colTic(), 250);
        },

        utiliserJoker(id) {
            if (!this.socket || this.asc.jokerUse) return;
            if (this.asc.jokerCharge < this.SEUIL_JOKER || this.ascTrouve(id)) return;
            // Fermée d'emblée : un second clic partirait avant la réponse
            this.asc.jokerUse = true;
            this.socket.emit('ascension-guess-joker', { characterId: id });
        },

        // Le glisser natif ne connaît pas le doigt : sans ce second geste,
        // l'étage était injouable sur téléphone. Une tape prend l'arc, une
        // seconde l'échange avec celui qu'on désigne — et la même tape le
        // repose si l'on change d'avis.
        toucherArc(i) {
            if (this.asc.prise === null) { this.asc.prise = i; return; }
            if (this.asc.prise === i) { this.asc.prise = null; return; }
            this.lacherArc(i);
        },

        // Le champ suivant prend la main dès qu'un portrait tombe : on ne
        // clique pas cinq fois pour répondre cinq fois.
        champSuivantGuess(id) {
            const l = (this.asc.data && this.asc.data.characters) || [];
            const k = l.findIndex(p => p.id === id);
            for (let n = 1; n <= l.length; n++) {
                const p = l[(k + n) % l.length];
                if (p && !this.ascTrouve(p.id)) {
                    this.viserChamp('guess-' + p.id);
                    return;
                }
            }
        },

        // ── Cible ──
        // La grille est fermée le temps de la pénalité. Le garde est ici pour
        // l'œil ; c'est le serveur qui refuse vraiment, sinon un rechargement
        // rendrait la main aussitôt.
        // 🧠 L'Œil ────────────────────────────────────────────────────
        //
        // Cinq portraits paraissent, clignotent cinq fois, puis se
        // retournent. Les minuteries vivent ici et non en CSS : il faut
        // savoir QUAND les commandes s'ouvrent, et une animation ne le dit
        // pas. Elles sont annulées à chaque nouvel étage, sinon celle de
        // l'étage précédent rouvrirait la grille en plein milieu du suivant.
        // ⚠️ « avance » n est passe QU A LA REPRISE, et il change tout : on
        // saute la presentation pour tomber directement sur les cartes de dos.
        // Rejouer la sequence redonnerait a voir les cinq visages — recharger
        // la page suffisait alors a refaire l etage sans rien retenir, et
        // c est exactement ce qui arrivait.
        prepararerOeil(d, avance) {
            clearTimeout(this._oeilT0);
            clearTimeout(this._oeilT1);
            clearTimeout(this._oeilT2);
            clearTimeout(this._oeilT3);
            const reprise = typeof avance === 'number';
            this.asc.oeilPhase = reprise ? 'cache' : 'entree';
            this.asc.oeilVues = [];
            this.asc.avance = reprise ? avance : 0;
            this.asc.faux = null;
            this.asc.cible = d && d.currentTarget ? d.currentTarget : null;
            if (reprise) return;

            // ⚠️ Le compte est HUIT SECONDES TROIS, et tout se cale dessus : les
            // six cartes descendent (100 ms d’écart, la dernière posée vers
            // 1 150 ms), on les laisse un instant, puis elles battent HUIT fois
            // à 825 ms — 1 700 + 8 × 825 = 8 300. Changer un battement demande
            // de refaire la somme ICI ET EN CSS, sinon le retournement tombe au
            // milieu d une pulsation au lieu de l heure dite.
            // ⚠️ Il y en avait quatre, soit cinq secondes en tout : six visages
            // ne se retiennent pas en cinq secondes, on en gardait trois et le
            // reste se jouait au hasard. Les 3,3 s de plus sont prises sur le
            // temps de clic, qui en a (30 s par défaut).
            this._oeilT0 = setTimeout(() => { this.asc.oeilPhase = 'montre'; }, 1150);
            this._oeilT1 = setTimeout(() => { this.asc.oeilPhase = 'clignote'; }, 1700);
            this._oeilT2 = setTimeout(() => { this.asc.oeilPhase = 'cache'; }, 1700 + 8 * 825);
        },

        // Le client n'envoie QUE la position : il ne connaît pas
        // l'identifiant de la cible, seulement son nom. Retrouver la bonne
        // carte en lisant le message est donc impossible.
        cliquerOeil(position) {
            if (!this.socket || this.ascBloque) return;
            if (this.asc.oeilPhase !== 'cache') return;
            if (this.asc.oeilVues.indexOf(position) >= 0) return;
            // La carte se retourne TOUT DE SUITE, sans attendre le serveur :
            // c est le geste du jeu de memoire, et il ne revele rien qu on
            // n ait deja vu au debut de l etage. Ce qu on risque en tatant,
            // c est les trois secondes de penalite.
            this.asc.oeilVues.push(position);
            this.socket.emit('ascension-check-oeil', { position });
        },


        cliquerCible(id) {
            if (!this.socket || this.ascBloque) return;
            this.socket.emit('ascension-check-target', { characterId: id });
        },

        // ── Intrus ──
        cliquerIntrus(id) {
            if (!this.socket || this.ascTrouve(id) || this.ascBloque) return;
            this.socket.emit('ascension-check-intruder', { characterId: id });
        },

        // ── Ordre chronologique ──
        // Les arcs sont posés d'emblée sur une seule ligne, dans le désordre :
        // on les échange en les glissant l'un sur l'autre. Un rang qui se
        // construit case par case ne montrait pas la suite qu'on est en train
        // de faire ; là, elle se lit d'un bout à l'autre à tout moment.
        prepararerOrdre(d) {
            this.asc.rang = (d.arcs || []).slice();
            this.asc.enAttente = [];
            this.asc.prise = null;
            this.asc.survol = null;
        },

        prendreArc(i) {
            this.asc.prise = i;
        },

        survolerArc(i) {
            if (this.asc.prise !== null && this.asc.prise !== i) this.asc.survol = i;
        },

        // Deux arcs échangent leur place. L'échange plutôt que l'insertion :
        // la ligne garde sa longueur, et rien ne se décale sous le doigt.
        lacherArc(i) {
            const d = this.asc.prise;
            this.asc.prise = null;
            this.asc.survol = null;
            if (d === null || d === i) return;
            const suite = this.asc.rang.slice();
            const t = suite[d];
            suite[d] = suite[i];
            suite[i] = t;
            this.asc.rang = suite;
            this.playSound(this.sounds.ascPose);
            this.envoyerOrdre();
        },

        annulerPrise() {
            this.asc.prise = null;
            this.asc.survol = null;
        },

        // Le serveur ne répond QUE si l'ordre est juste : son silence est la
        // réponse. On l'attend un instant, puis on secoue — dire « raté » ne
        // divulgue rien de plus que l'absence de passage à l'étage suivant.
        envoyerOrdre() {
            if (!this.socket) return;
            this.socket.emit('ascension-check-order', {
                order: this.asc.rang.map(a => a.id),
            });
            // Aucun signal tant que l'ordre n'est pas juste : c'est le parti pris
            // du serveur, qui ne répond que sur une réussite. Une secousse à
            // chaque essai reviendrait à rendre le tâtonnement gratuit.
        },

        // ── Liaison ──
        prepararerLiaison(d) {
            this.asc.liens = {};
            this.asc.mauvais = [];
            this.asc.traits = [];
            this.rangerFil();
        },

        // ── Le fil ──
        // On appuie sur un nœud de gauche et l'on tire jusqu'à l'autre côté.
        // Tirer pile sur une petite borne serait pénible au doigt comme à la
        // souris : la plus proche s'allume et attire, dans un rayon confortable.

        // Le fil part d'un bord et arrive sur le bord d'en face. En colonnes
        // c'est droite → gauche, en lignes bas → haut : les mêmes ancrages que
        // les traits posés, pour que rien ne saute quand le lien se fige.
        ancrage(id, cible) {
            const n = document.getElementById(id);
            const zone = document.querySelector('.asc-colonnes');
            if (!n || !zone) return null;
            const r = n.getBoundingClientRect();
            const z = zone.getBoundingClientRect();
            if (this.ascLignes) {
                return {
                    x: r.left + r.width / 2 - z.left,
                    y: (cible ? r.top : r.bottom) - z.top,
                };
            }
            return {
                x: (cible ? r.left : r.right) - z.left,
                y: r.top + r.height / 2 - z.top,
            };
        },

        // Une courbe de Bézier plutôt qu'un segment : deux traits voisins se
        // distinguent, là où des droites se confondraient. Elle part et arrive
        // perpendiculaire au bord, donc dans le sens de la disposition.
        courbeFil(a, b) {
            if (this.ascLignes) {
                const dy = Math.max(24, (b.y - a.y) * 0.45);
                return 'M' + a.x + ',' + a.y + ' C' + a.x + ',' + (a.y + dy) +
                       ' ' + b.x + ',' + (b.y - dy) + ' ' + b.x + ',' + b.y;
            }
            const dx = Math.max(24, (b.x - a.x) * 0.45);
            return 'M' + a.x + ',' + a.y + ' C' + (a.x + dx) + ',' + a.y +
                   ' ' + (b.x - dx) + ',' + b.y + ' ' + b.x + ',' + b.y;
        },

        souris(e) {
            const zone = document.querySelector('.asc-colonnes');
            if (!zone) return null;
            const z = zone.getBoundingClientRect();
            return { x: e.clientX - z.left, y: e.clientY - z.top };
        },

        // La borne de droite la plus proche du curseur, si elle est à portée
        plusProcheDroite(p) {
            if (!p) return null;
            // Assez large pour ne pas avoir à viser, assez court pour qu'un fil
            // lâché loin de tout ne s'accroche pas à une borne au hasard.
            const RAYON = 130;
            let choisi = null, meilleure = Infinity;
            for (const d of (this.asc.data && this.asc.data.right) || []) {
                const b = this.ancrage('lien-d-' + d.id, true);
                if (!b) continue;
                const dist = Math.hypot(b.x - p.x, b.y - p.y);
                if (dist < meilleure) { meilleure = dist; choisi = d.id; }
            }
            return meilleure <= RAYON ? choisi : null;
        },

        saisirFil(id, e) {
            // Reprendre un nœud déjà relié défait son fil : on refait le geste
            if (this.asc.liens[id]) {
                const reste = Object.assign({}, this.asc.liens);
                delete reste[id];
                this.asc.liens = reste;
            }
            this.asc.fil = id;
            this.asc.filVise = null;
            this._ascFilVers = this.souris(e);
            this.peindreFil();
            // Sans capture, le fil se couperait dès que le curseur quitte le
            // nœud : les événements suivants iraient à ce qu'il survole.
            if (e.currentTarget && e.currentTarget.setPointerCapture) {
                try { e.currentTarget.setPointerCapture(e.pointerId); } catch (err) { /* on tire quand même */ }
            }
        },

        // Le fil se redessine à même le SVG, une fois par image. Passer par
        // le rendu de Vue le laissait d'une image derrière le curseur : on le
        // voyait disparaître puis se rallonger d'un coup à chaque mouvement.
        tirerFil(e) {
            if (!this.asc.fil) return;
            this._ascFilVers = this.souris(e);
            if (this._ascFilRaf) return;
            this._ascFilRaf = requestAnimationFrame(() => {
                this._ascFilRaf = null;
                this.peindreFil();
            });
        },

        peindreFil() {
            const trait = this.$refs.ascFil;
            if (!trait) return;
            const p = this._ascFilVers;
            const a = this.asc.fil && this.ancrage('lien-g-' + this.asc.fil, false);
            if (!a || !p) { trait.removeAttribute('d'); return; }

            // L'aimant, lui, passe bien par l'état : il change rarement, et
            // c'est Vue qui allume le nœud visé.
            const vise = this.plusProcheDroite(p);
            if (this.asc.filVise !== vise) this.asc.filVise = vise;

            const b = (vise && this.ancrage('lien-d-' + vise, true)) || p;
            trait.setAttribute('d', this.courbeFil(a, b));
        },

        rangerFil() {
            if (this._ascFilRaf) { cancelAnimationFrame(this._ascFilRaf); this._ascFilRaf = null; }
            this._ascFilVers = null;
            this.asc.fil = null;
            this.asc.filVise = null;
            const trait = this.$refs.ascFil;
            if (trait) trait.removeAttribute('d');
        },

        lacherFil(e) {
            const depuis = this.asc.fil;
            let vise = this.asc.filVise;
            if (!depuis) return;

            // Lâcher pile sur une carte prime sur l'aimant : un geste précis
            // doit toujours faire ce qu'on croit. La capture du pointeur détourne
            // « target », d'où le relevé sous les coordonnées.
            if (e && typeof e.clientX === 'number') {
                const sous = document.elementFromPoint(e.clientX, e.clientY);
                const n = sous && sous.closest ? sous.closest('.asc-col.droite .asc-noeud') : null;
                if (n && n.id.indexOf('lien-d-') === 0) vise = n.id.slice(7);
            }

            this.rangerFil();
            if (vise) this.relier(depuis, vise);
        },

        relier(gauche, droite) {
            // Une valeur déjà prise se libère : deux gauches ne partagent pas
            // la même droite, le serveur n'accepterait pas la paire.
            const liens = Object.assign({}, this.asc.liens);
            for (const g of Object.keys(liens)) {
                if (liens[g] === droite) delete liens[g];
            }
            liens[gauche] = droite;
            this.asc.liens = liens;
            this.asc.mauvais = [];
            this.playSound(this.sounds.ascPose);

            const total = ((this.asc.data && this.asc.data.left) || []).length;
            if (Object.keys(this.asc.liens).length === total) this.envoyerLiaison();
        },

        // Les traits ne peuvent pas se déduire du gabarit : il faut mesurer où
        // les deux bouts se trouvent réellement. On les recalcule après chaque
        // rendu, comme les icônes d'aide des réglages.
        tracerLiens() {
            if (!document.querySelector('.asc-colonnes')) {
                if (this.asc.traits.length) this.asc.traits = [];
                return false;
            }
            const traits = [];

            for (const g of Object.keys(this.asc.liens)) {
                const a = this.ancrage('lien-g-' + g, false);
                const b = this.ancrage('lien-d-' + this.asc.liens[g], true);
                if (!a || !b) continue;
                traits.push({
                    id: g,
                    faux: this.asc.mauvais.indexOf(g) >= 0,
                    d: this.courbeFil(a, b),
                });
            }

            // On ne réécrit que si quelque chose a bougé : sans ce garde, le
            // rendu se rappellerait lui-même sans fin.
            const avant = JSON.stringify(this.asc.traits);
            if (JSON.stringify(traits) !== avant) this.asc.traits = traits;
            return true;
        },

        envoyerLiaison() {
            if (!this.socket) return;
            this.socket.emit('ascension-check-match', {
                connections: Object.keys(this.asc.liens)
                    .map(g => ({ leftId: g, rightId: this.asc.liens[g] })),
            });
        },

        // Ce qu'une valeur de droite est reliée à, pour le dessiner
        lieA(idDroite) {
            for (const g of Object.keys(this.asc.liens)) {
                if (this.asc.liens[g] === idDroite) return g;
            }
            return null;
        },

        // ── Anagramme ──
        // Les lettres se posent d'un clic plutôt qu'au glisser : c'est le même
        // geste à la souris et au doigt, et il ne demande aucune précision.
        prepararerScramble(d) {
            const n = d.wordLength || (d.scrambled || []).length;
            this.asc.fentes = Array.from({ length: n }, () => null);
            this.asc.figees = Array.from({ length: n }, () => false);
            this.asc.reserve = (d.scrambled || []).map((l, i) => ({ i, l }));
        },

        // L'anagramme se joue aussi au clavier : on tape une lettre, elle se
        // pose si elle est encore en réserve. Une lettre absente ne fait rien
        // — pas de secousse, pas de bruit : on tâtonne, ce n'est pas une faute.
        // Retour arrière reprend la dernière posée, si elle n'est pas figée.
        toucheAnagramme(e) {
            if (!this.asc.data || this.asc.data.type !== 'scramble') return;
            if (e.ctrlKey || e.altKey || e.metaKey) return;

            if (e.key === 'Backspace') {
                e.preventDefault();
                for (let i = this.asc.fentes.length - 1; i >= 0; i--) {
                    if (this.asc.fentes[i] && !this.asc.figees[i]) { this.retirerLettre(i); return; }
                }
                return;
            }

            if (!/^[a-zA-Z]$/.test(e.key)) return;
            const l = e.key.toUpperCase();
            const jeton = this.asc.reserve.find(x => x.l.toUpperCase() === l);
            if (!jeton) return;
            e.preventDefault();
            this.poserLettre(jeton);
        },

        poserLettre(jeton) {
            const k = this.asc.fentes.findIndex((f, i) => !f && !this.asc.figees[i]);
            if (k < 0) return;
            this.asc.fentes[k] = jeton;
            this.asc.reserve = this.asc.reserve.filter(x => x.i !== jeton.i);
            this.playSound(this.sounds.ascPose);
            if (this.asc.fentes.every(Boolean)) this.envoyerScramble();
        },

        retirerLettre(k) {
            // Une lettre déjà validée par le serveur ne se reprend pas
            if (this.asc.figees[k] || !this.asc.fentes[k]) return;
            this.asc.reserve.push(this.asc.fentes[k]);
            this.asc.reserve.sort((a, b) => a.i - b.i);
            this.asc.fentes[k] = null;
        },

        envoyerScramble() {
            if (!this.socket) return;
            this.socket.emit('ascension-check-scramble', {
                guess: this.asc.fentes.map(f => (f ? f.l : '')).join(''),
            });
        },

        // ── Wordle ──
        // Le mot peut compter plusieurs parties : « groups » dit où couper.
        // On raisonne toujours sur le mot sans espaces, comme le serveur.
        prepararerWordle(d) {
            this.asc.essais = [];
            this.asc.mot = '';
            this._ascDernierMot = null;
            this.viserChamp('ascWordle');
        },

        // Le champ n'existe pas encore quand l'étage arrive : la transition
        // retient l'ancien plan un instant. Un seul « nextTick » tombait donc
        // dans le vide — on réessaie quelques fois, puis on renonce.
        viserChamp(id, essais) {
            const reste = essais === undefined ? 12 : essais;
            this.$nextTick(() => {
                const c = document.getElementById(id);
                if (c) { c.focus(); return; }
                if (reste > 0) setTimeout(() => this.viserChamp(id, reste - 1), 60);
            });
        },

        // La ligne part d'elle-même une fois pleine, juste ou fausse : c'est
        // la mécanique du Wordle, et une touche Entrée en plus ne dit rien
        // que la dernière lettre n'ait déjà dit. Le court délai laisse voir la
        // ligne complète avant que les couleurs tombent.
        corrigerMotAsc(v) {
            const n = (this.asc.data && this.asc.data.wordLength) || 0;
            this.asc.mot = String(v || '').toUpperCase().replace(/[^A-Z]/g, '').slice(0, n);
            clearTimeout(this._ascMotT);
            if (this.asc.mot.length === n && n > 0) {
                this._ascMotT = setTimeout(() => this.envoyerWordle(), 220);
            }
        },

        envoyerWordle() {
            const n = (this.asc.data && this.asc.data.wordLength) || 0;
            if (!this.socket || this.asc.mot.length !== n) return;
            // La ligne part toute seule une fois pleine : sans ce garde, taper
            // une lettre de plus la renverrait telle quelle, et le même essai
            // s'empilerait deux fois.
            if (this._ascDernierMot === this.asc.mot) return;
            this._ascDernierMot = this.asc.mot;
            this.socket.emit('ascension-check-wordle', { guess: this.asc.mot });
        },

        // Les cases d'une ligne, à partir d'un mot et de ses couleurs
        casesWordle(mot, couleurs) {
            const n = (this.asc.data && this.asc.data.wordLength) || 0;
            return Array.from({ length: n }, (_, i) => ({
                l: (mot || '')[i] || '',
                c: couleurs ? couleurs[i] : null,
            }));
        },

        // « groups » découpe l'affichage sans changer le mot : une coupure se
        // marque après ces positions.
        coupureApres(i) {
            const g = (this.asc.data && this.asc.data.groups) || [];
            const n = (this.asc.data && this.asc.data.wordLength) || 0;
            // La fin du mot n'est pas une coupure : sinon la dernière case
            // traînait une marge et la ligne paraissait décentrée.
            if (i + 1 >= n) return false;
            let somme = 0;
            for (const t of g) {
                somme += t;
                if (somme === i + 1) return true;
            }
            return false;
        },

        secouerAsc() {
            this.asc.secousse = true;
            setTimeout(() => { this.asc.secousse = false; }, 420);
        },

        quitterAscLocalement() {
            this.arreterChronoAsc();
            clearTimeout(this._ascDecompteT);
            Object.assign(this.asc, {
                enCours: false, decompte: 0, etage: 0,
                data: null, finA: 0, reste: 0, progres: [], fini: false,
            });
            this.gameInProgress = false;
            document.body.classList.remove('game-active');
        },

        async createRoom() {
            if (this.currentMode.soon) {
                this.createError = 'Ce mode arrive bientôt';
                return;
            }

            if (this.creatingRoom) return;
            this.creatingRoom = true;
            this.createError = '';

            try {
                if (this.isGameActive) {
                    this.createError = "Tu es déjà dans un salon — quitte-le avant d'en ouvrir un autre.";
                    return;
                }

                localStorage.setItem('lastMode', this.selectedMode);

                const res = await fetch('/admin/toggle-game', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({
                        lobbyMode: this.selectedMode,
                        // Pour que le panneau puisse NOMMER l'hôte d'un salon :
                        // le jeton dit qu'on est l'hôte, il ne dit pas qui.
                        playerId: this.playerId || undefined,
                    }),
                });
                const data = await res.json();

                if (!data.isActive) {
                    this.createError = "Le salon n'a pas pu être ouvert.";
                    return;
                }

                // ⚠️ Le salon est NEUF : on affiche SES réglages, pas ceux
                // qu'on avait en mémoire. Un hôte qui revenait à l'accueil
                // après une partie puis rouvrait un salon gardait à l'écran
                // la série de la session précédente, alors que le serveur
                // venait de repartir de ses défauts — le tiroir annonçait
                // « Bleach » et la manche se jouait en Naruto.
                this.appliquerReglagesSalon(data.reglages);

                // Le tiroir de Choice propose les séries que la BANQUE
                // contient, pas une liste écrite à côté : elles sortent de la
                // saisie à la main et changent à chaque lot.
                if (this.selectedMode === 'choice') this.chargerSeriesChoice();

                this.hostToken = data.hostToken || '';
                localStorage.setItem('hostToken', this.hostToken);
                this.isHost = true;
                localStorage.setItem('isHost', 'true');
                this.lobbyMode = this.selectedMode;

                // 👥 ⚠️ LA LISTE REPART VIDE, ici AUSSI. `quitterSalonLocalement`
                // la vide deja, mais on n ouvre pas toujours un salon en
                // sortant proprement d un autre : un salon ferme par le
                // serveur, un retour de podium, un onglet laisse ouvert. Ce
                // salon-ci est NEUF et n a encore personne — c est vrai
                // AVANT la premiere diffusion comme apres.
                this.lobbyPlayers = [];
                this.playerCount = 0;

                // Le salon existe : plus besoin d'attendre une diffusion pour l'afficher
                this.isGameActive = true;
                this.homeScreen = 'hub';
                this._lastActivationTime = Date.now();

                if (data.roomCode) {
                    this.roomCode = data.roomCode;
                    localStorage.setItem('roomCode', data.roomCode);
                } else {
                    await this.fetchRoomCode();
                }

                // Le salon a un code : ses réglages sont enfin consultables
                if (this.selectedMode === 'rush') await this.chargerReglagesRush();
                if (this.selectedMode === 'collect') await this.chargerReglagesCollect();

                // En Rivalité l'hôte choisit d'abord son camp dans le salon
                if (this.selectedMode !== 'rivalry') {
                    this.socket.emit('join-lobby', {
                        playerId: this.playerId,
                        username: this.username,
                        avatar: this.avatar,
                        isHost: true,
                        code: this.roomCode,
                        hostToken: this.hostToken,
                    });
                    this.hasJoined = true;
                    localStorage.setItem('hasJoinedLobby', 'true');
                    localStorage.setItem('lobbyPlayerId', this.playerId);
                }
            } catch (e) {
                this.createError = 'Erreur de connexion au serveur.';
            } finally {
                this.creatingRoom = false;
            }
        },

        async fetchRoomCode() {
            try {
                const res = await this.hostFetch('/admin/game-state');
                const data = await res.json();
                if (data.roomCode) {
                    this.roomCode = data.roomCode;
                    localStorage.setItem('roomCode', data.roomCode);
                }
            } catch (e) { /* le code reste affiché vide, sans bloquer */ }
        },

        // Les illustrations sont lourdes : on les met en cache avant le premier survol
        preloadModeArt() {
            this.modes.forEach(m => { const i = new Image(); i.src = m.img; });
        },

        // 🧪 Remplir le salon de bots PASSIFS, hors production. Ils occupent
        // une place et ne répondent pas : de quoi régler une répartition de
        // camps ou atteindre le plancher de dix du Classique sans ouvrir dix
        // onglets. Le serveur refuse l'événement si `NODE_ENV=production`, et
        // il exige le jeton d'hôte.
        ajouterBots(n) {
            if (this.socket) this.socket.emit('dev-add-bots', { count: n, hostToken: this.hostToken });
        },

        viderBots() {
            if (this.socket) this.socket.emit('dev-clear-bots', { hostToken: this.hostToken });
        },

        // 🤖 Le Master, commun à BombAnime, au Rush et à l'Ascension.
        // L'état affiché n'est PAS tenu ici : il se déduit de la liste des
        // joueurs à chaque lobby-update, donc un refus du serveur (salon
        // plein, partie lancée) se voit tout seul.
        basculerMaster(actif) {
            if (this.socket) {
                this.socket.emit('salon-toggle-master', { actif, hostToken: this.hostToken });
            }
        },

        // Le panneau vit à la racine : sa place se calcule depuis la ligne cliquée
        // 🖼️ La liste vient du SERVEUR, jamais du client : c'est ce qui
        // empêche un avatar visible dans le tiroir d'être refusé une fois
        // en partie. Chaque entrée porte son jeton de version.
        async chargerAvatars() {
            try {
                const r = await fetch('/api/avatars');
                const d = await r.json();
                if (!d || !Array.isArray(d.avatars) || !d.avatars.length) return;
                this.avatarsListe = d.avatars;
                if (Array.isArray(d.bots)) this.avatarsBots = d.bots;
                // Un avatar retiré de la liste depuis le dernier passage retombe
                // sur le défaut, plutôt que de laisser une image cassée.
                if (!d.avatars.some(a => a.f === this.avatar)) {
                    this.avatar = d.defaut || 'novice.png';
                    try { localStorage.setItem('avatar', this.avatar); } catch (e) {}
                }
            } catch (e) {}
        },

        // Colle le jeton de version au nom du fichier. Le nom NU continue de
        // circuler sur le fil — la liste blanche du serveur le refuserait
        // sinon — et le jeton ne sert qu'à peindre.
        // ⚠️ Cherche dans DEUX listes. « avatarsListe » est ce que peint le
        // tiroir ; « avatarsBots » ne sert qu’aux jetons de version des
        // portraits du partenaire, qui ne doivent pas s’y proposer mais dont le
        // cache doit tomber de la meme facon.
        // L'arrondi vague des compteurs de l'accueil — voir
        // `questionsArrondies`. Rend `{ plus, valeur }`.
        arrondiVague(brut, pas) {
            const n = Number(brut) || 0;
            if (n < pas) return { plus: false, valeur: n };
            return { plus: true, valeur: Math.floor(n / pas) * pas };
        },

        srcAvatar(f) {
            const nom = f || 'novice.png';
            const e = this.avatarsListe.find(a => a.f === nom)
                   || this.avatarsBots.find(a => a.f === nom);
            return e ? nom + '?v=' + e.v : nom;
        },

        // 🖼️ Le panneau des avatars est collé au bord droit, centré en
        // hauteur : sa place ne dépend plus du bouton, il n'y a rien à mesurer.
        ouvrirAvatars() {
            this.avatarsOuverts = !this.avatarsOuverts;
        },

        // ⚠️ LE PANNEAU SE FERME SUR LE CHOIX, et il le faut : choisir son
        // visage est la seule chose qu on vient y faire en un geste. Le
        // laisser ouvert obligeait a le refermer a la main, sur un
        // panneau qui recouvre justement l avatar qu on vient de
        // changer — on ne voyait pas le resultat de son clic.
        // ⚠️ Et il se ferme AUSSI quand on reclique le meme avatar :
        // c est un choix, pas un changement, et le joueur a bien
        // repondu a la question posee.
        // ⚠️ PAS DE SON À PART POUR L AVATAR : c est le clic ordinaire du
        // site, celui des liens du bandeau, pose par la liste `SONNENT`.
        // Un son propre au choix d avatar aurait fait de ce bouton-la une
        // exception sonore dans une interface ou tout le reste claque
        // pareil — et une exception s entend comme une erreur.
        choisirAvatar(f) {
            this.avatarsOuverts = false;
            // ⚠️ Un souffle, le temps que l oeil suive le panneau qui se
            // retire : fermer dans la foulee du clic donnait l impression
            // d un bouton qui se derobe.
            setTimeout(() => { this.profilOuvert = false; }, 180);
            if (f === this.avatar) return;
            this.avatar = f;
            try { localStorage.setItem('avatar', f); } catch (e) {}
        },

        // ════════════════════════════════════════════════════════
        // 👤 LE PANNEAU DU PROFIL ET LA CONNEXION
        // ════════════════════════════════════════════════════════
        // ⚠️ UN COMPTE N EST JAMAIS REQUIS POUR JOUER. Tout ce bloc peut
        // echouer de bout en bout sans qu une seule partie en patisse.

        basculerProfil() {
            this.profilOuvert = !this.profilOuvert;
            if (!this.profilOuvert) return;
            // Le champ repart du pseudo courant, et l erreur d une tentative
            // precedente ne doit pas accueillir le joueur.
            this.pseudoInput = this.username;
            this.pseudoError = '';
            // ⚠️ C est ICI qu on va chercher la bibliotheque, pas au demarrage :
            // l accueil est le premier contact d un viewer avec le site, et la
            // grande majorite ne se connectera jamais.
            this.chargerAuth();
        },

        fermerProfil() {
            this.profilOuvert = false;
            this.pseudoError = '';
            // ⚠️ LES PRÉFÉRENCES SE REFERMENT AVEC LE PANNEAU. Sans ça, le
            // profil rouvrait sur l'écran des fonds — on cliquait sur son
            // avatar pour changer d'avatar et l'on tombait sur un réglage
            // réglé la veille, sans rien pour dire d'où il sortait.
            this.prefsVue = null;
        },

        // 🪪 « CONNECTE-TOI », DEPUIS L ECRAN DE FIN. On sort de la partie
        // exactement comme le bouton « Retour » du mode, puis on ouvre le
        // panneau du profil — le joueur n a pas a chercher ou s inscrire.
        //
        // ⚠️ ON REUTILISE LE `quitter…` DU MODE, on ne refait pas le trajet.
        // Chacun fait un menage qui lui est propre avant `backToHome()` :
        // `revenirAuSalonRush`, `colOublier`… Appeler `backToHome()` seul
        // laisserait l etat du mode derriere, et l ecran de fin pourrait
        // reparaitre.
        //
        // ⚠️ ET SURTOUT `basculerProfil()`, PAS `profilOuvert = true`. La
        // bascule fait trois choses de plus, dont la seule qui compte ici :
        // `chargerAuth()`, qui va chercher la bibliotheque Supabase. Sans
        // elle le panneau s ouvre et les boutons de connexion ne repondent
        // pas — un bandeau qui invite a se connecter et mene a un bouton mort
        // serait pire que pas de bandeau.
        connexionDepuisFin() {
            if (this.podium) {
                this.podRetour();
                this.$nextTick(() => { if (!this.profilOuvert) this.basculerProfil(); });
                return;
            }
            if (this.col && this.col.etat && this.col.etat.vainqueur) this.quitterCollect();
            else {
                const m = (this.gameEndData || {}).gameMode;
                if (m === 'rush') this.quitterRush();
                else if (m === 'dive') this.quitterDive();
                else if (m === 'ascension') this.quitterAsc();
                else if (this.lobbyMode === 'choice') this.quitterChoice();
                else this.returnToLobby();
            }
            // Apres le retour : le gabarit a change d ecran, on ouvre le
            // panneau sur celui d accueil.
            this.$nextTick(() => { if (!this.profilOuvert) this.basculerProfil(); });
        },

        // ℹ️ `ouvrirProfilPseudo` a ete retiree avec la pastille du pseudo :
        // plus rien ne l appelait. Le crayon de l avatar est un SIGNE, pas une
        // commande — c est tout le bouton qui ouvre le panneau, ou le champ du
        // pseudo attend deja.

        // Les deux panneaux sont colles au meme bord droit : ouvrir l un sans
        // fermer l autre les superposerait.
        avatarsDepuisProfil() {
            this.profilOuvert = false;
            this.avatarsOuverts = true;
        },

        // ⚠️ Faut-il charger Supabase AVANT que le joueur demande quoi que ce
        // soit ? Oui dans deux cas seulement, et les reconnaitre coute trois
        // lignes : il revient du fournisseur (l adresse porte le code), ou il
        // a deja une session rangee par la bibliotheque. Dans tous les autres,
        // on ne telecharge rien du tout.
        sessionPossible() {
            try {
                if (/[?&]code=|access_token=/.test(location.href)) return true;
                for (let i = 0; i < localStorage.length; i++) {
                    const k = localStorage.key(i);
                    if (k && k.startsWith('sb-') && k.includes('-auth-token')) return true;
                }
            } catch (e) { /* localStorage ferme : on ne charge rien */ }
            return false;
        },

        async chargerAuth() {
            if (this._sb) return this._sb;
            if (this._chargementAuth) return this._chargementAuth;

            this._chargementAuth = (async () => {
                try {
                    const cfg = await (await fetch('/api/auth-config')).json();
                    // Pas de clef publique posee, ou le serveur a refuse de
                    // servir une clef dangereuse : on n affiche aucun bouton.
                    if (!cfg || !cfg.actif) return null;
                    this._authCfg = cfg;
                    // ⚠️ Version EPINGLEE. « @latest » ferait dependre la
                    // connexion du site d une publication npm faite pendant la
                    // nuit par quelqu un d autre.
                    const { createClient } = await import(
                        'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.118.0/+esm');
                    this._sb = createClient(cfg.url, cfg.cle);
                    this.authActive = true;
                    const { data } = await this._sb.auth.getSession();
                    if (data && data.session) this.appliquerSession(data.session);
                    return this._sb;
                } catch (e) {
                    // CDN injoignable, reseau coupe : le jeu continue sans
                    // connexion, exactement comme avant qu elle existe.
                    this.authActive = false;
                    return null;
                }
            })();
            return this._chargementAuth;
        },

        appliquerSession(session) {
            if (!session || !session.user) return;
            this.estConnecte = true;
            this.fournisseur = (session.user.app_metadata || {}).provider || 'discord';
            this._jeton = session.access_token;

            // ⚠️ L IDENTIFIANT DU COMPTE DEVIENT LE playerId — c est ce qui fait
            // qu un joueur retrouve sa progression d un appareil a l autre, le
            // moteur ne connaissant que `playerId`.
            //
            // ⚠️ MAIS JAMAIS EN PLEIN SALON. Le serveur indexe les joueurs par
            // leur playerId : le changer sous ses pieds ferait de lui un
            // inconnu dans la partie en cours — il resterait affiche, muet,
            // jusqu a la fin. On attend donc d etre revenu a l accueil.
            const id = session.user.id;
            if (!this.roomCode && this.playerId !== id) {
                this.playerId = id;
                try { localStorage.setItem('playerId', id); } catch (e) {}
            }

            // ⚠️ Le jeton part au serveur, qui le fait VERIFIER par Supabase.
            // C est lui qui decide du losange, jamais le client : sans ca une
            // page bricolee se le decernerait toute seule.
            if (this.socket && this.socket.connected) {
                this.socket.emit('register-authenticated', {
                    playerId: this.playerId,
                    username: this.username,
                    avatar: this.avatar,
                    roomCode: this.roomCode || null,
                    jeton: session.access_token,
                });
            }
        },

        async connecterAvec(fournisseur) {
            const sb = await this.chargerAuth();
            if (!sb) { this.pseudoError = 'Connexion indisponible pour le moment.'; return; }
            // ⚠️ `origin + pathname`, jamais `href` : l adresse porte encore le
            // code de retour du tour precedent, qu on renverrait au fournisseur.
            // Le pathname, lui, garde le code du salon (shonenmaster.com/XYZW),
            // donc un viewer venu par le lien d un streamer y revient.
            const retour = location.origin + location.pathname;
            await sb.auth.signInWithOAuth({
                provider: fournisseur,
                options: { redirectTo: retour },
            });
        },

        // 🏅 L anneau SE DEVIDE au lieu de disparaitre.
        //
        // Une jauge qui s evanouit laisse croire a un defaut d affichage ; une
        // jauge qui redescend a zero dit « ta progression n est plus montree
        // ici », ce qui est exactement ce qui vient de se passer.
        //
        // ⚠️ Elle ne doit JAMAIS retarder la deconnexion elle-meme. Tout est
        // garde-fou : pas d anneau trouve, mouvement refuse par le systeme,
        // animation qui n aboutit pas — on sort, et la deconnexion suit son
        // cours. Un joueur qui clique « Se deconnecter » doit etre deconnecte.
        animerDevidage() {
            return new Promise((resolve) => {
                // ⚠️ L anneau de la BARRE, pas celui du panneau : le panneau se
                // referme au meme instant, et son anneau part avec lui.
                const jauge = document.querySelector('.v2-moi-av .v2-moi-xp .jauge');
                const av = document.querySelector('.v2-moi-av img');
                const court = window.matchMedia
                    && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
                if (!jauge || court || !jauge.animate) return resolve();

                const plein = this.anneauPerimetre;
                const depuis = this.anneauReste;
                // Rien a devider : un joueur au tout debut d un niveau. On
                // laisse quand meme la pulsation de l avatar se jouer.
                const a = jauge.animate(
                    [{ strokeDashoffset: depuis }, { strokeDashoffset: plein }],
                    { duration: 420, easing: 'cubic-bezier(0.4, 0, 0.3, 1)', fill: 'forwards' });

                if (av && av.animate) {
                    // Une seule respiration, tres courte : c est le battement
                    // qui fait sentir que quelque chose s est passe, pas
                    // l amplitude.
                    av.animate([
                        { transform: 'scale(1)' },
                        { transform: 'scale(0.945)', offset: 0.45 },
                        { transform: 'scale(1)' },
                    ], { duration: 420, easing: 'ease-in-out' });
                }

                // ⚠️ Un filet de securite en plus de `finished` : si l onglet
                // passe en arriere-plan, l animation est suspendue et sa
                // promesse ne se resout jamais. Sans ce minuteur, le bouton
                // resterait sans effet jusqu au retour sur l onglet.
                let fini = false;
                const sortir = () => { if (!fini) { fini = true; resolve(); } };
                a.finished.then(sortir).catch(sortir);
                setTimeout(sortir, 520);
            });
        },

        async deconnecterCompte() {
            const sb = this._sb;
            // Le panneau se referme d abord : le geste doit repondre tout de
            // suite, l anneau de la barre porte la suite.
            this.profilOuvert = false;

            // ⚠️ LA SESSION EST REVOQUEE AVANT L ANIMATION, pas apres. Une
            // deconnexion qui attend 420 ms de decor laisse une session vivante
            // pendant ce temps — et si l onglet se ferme entre-temps, le joueur
            // se croit deconnecte sans l etre. Le decor ne commande jamais a la
            // securite.
            if (sb) { try { sb.auth.signOut(); } catch (e) {} }

            // ⚠️ ET ON LE DIT AU SERVEUR, dans le meme souffle. Revoquer la
            // session Supabase ne regarde que le navigateur : le serveur,
            // lui, garde sur la socket la preuve posee a la connexion. Sans
            // ce message, l onglet restait un inscrit a ses yeux — il entrait
            // dans un salon ferme aux invites, avec le losange des comptes,
            // pendant que sa propre carte affichait « Profil local ».
            // Constate en jouant, d un navigateur a l autre.
            try { this.socket.emit('compte-deconnecte'); } catch (e) {}

            await this.animerDevidage();

            this.estConnecte = false;
            this.fournisseur = null;
            this.compteParties = 0;
            this.compteVictoires = 0;
            this.compteXp = 0;
            this.compteRubis = 0;
            this.titrePrefixe = null;
            this.titreSuffixe = null;
            // ⚠️ On ne reprend PAS un playerId d invite : le joueur garderait
            // son pseudo mais deviendrait quelqu un d autre pour le serveur,
            // en plein salon le cas echeant. Il en reprendra un au prochain
            // chargement s il n est plus connecte.
            this._jeton = null;
        },

        // Le panneau se pose SOUS la ligne qui l ouvre, sur toute sa largeur.
        //
        // ⚠️ Il est en position FIXE, donc hors de la colonne des reglages. Pose
        // dedans, il agrandissait sa zone defilante et faisait apparaitre une
        // seconde barre — un element en absolu compte dans le debordement de son
        // ancetre, c est mecanique. Le prix a payer : les coordonnees se
        // calculent a la main, et il faut refermer si la colonne defile.
        ouvrirSeriesBomb(e) {
            if (this.seriesBombOuvertes) { this.seriesBombOuvertes = false; return; }
            this.placerSeriesBomb(e.currentTarget);
            this.seriesBombOuvertes = true;
            this.chargerVolumesSeries();
        },

        placerSeriesBomb(ligne) {
            const r = ligne.getBoundingClientRect();
            const hauteur = 17.5 * 16;
            // Si la place manque en dessous, on remonte au-dessus de la ligne
            // plutot que de deborder de l ecran — frequent sur telephone, ou la
            // colonne descend bas.
            const dessous = window.innerHeight - r.bottom - 12;
            const haut = dessous < 10 * 16 && r.top > dessous
                ? Math.max(8, r.top - hauteur - 6)
                : r.bottom + 6;
            this.seriesBombPos = { top: haut, left: r.left, width: r.width };
        },

        async chargerVolumesSeries() {
            if (Object.keys(this.seriesBombVolumes).length) return;   // une fois suffit
            try {
                const r = await fetch('/api/bombanime-series');
                const d = await r.json();
                if (!Array.isArray(d)) return;
                const m = {};
                for (const s of d) m[s.id] = s.n;
                this.seriesBombVolumes = m;
            } catch (e) { /* sans volumes le panneau reste utilisable */ }
        },

        // ⚠️ ARRONDI VERS LE BAS, et jamais vers le haut : annoncer plus que ce
        // qu on a serait mentir. Le compte exact n aide personne a choisir —
        // « plus de 900 » se retient, « 903 » non, et ca donnait un air de
        // tableur a un ecran de jeu.
        volumeSerie(id) {
            const n = this.seriesBombVolumes[id];
            if (!n) return '';
            if (n >= 100) return '+' + Math.floor(n / 100) * 100;
            if (n >= 50) return '+50';
            return String(n);
        },

        choisirSerieBomb(id) {
            this.seriesBombOuvertes = false;
            if (id === this.bombanime.serie) return;
            this.applySetting('/admin/bombanime/update-serie', { serie: id }, () => this.bombanime.serie = id);
        },

        // ── Le même tiroir, pour Codanime ──────────────────────────
        //
        // ⚠️ SA LISTE VIENT DU SERVEUR, pas d'une constante d'ici. Une série
        // n'est proposée que si elle a de quoi remplir un plateau — vingt-cinq
        // portraits — et ce compte vit dans les données. Une liste écrite dans
        // la page aurait proposé une série incapable de jouer dès le premier
        // portrait retiré, et oublié celles qu'on vient d'étoffer.
        ouvrirSeriesCod(e) {
            if (this.seriesCodOuvertes) { this.seriesCodOuvertes = false; return; }
            // On se sert du placeur de BombAnime : c'est le même tiroir, au
            // même endroit de la colonne, avec les mêmes bornes d'écran.
            this.placerSeriesBomb(e.currentTarget);
            this.seriesCodOuvertes = true;
            this.chargerSeriesCod();
        },

        async chargerSeriesCod() {
            if (this.seriesCod.length) return;        // une fois suffit
            try {
                const r = await fetch('/api/codanime-series');
                const d = await r.json();
                if (Array.isArray(d) && d.length) this.seriesCod = d;
            } catch (e) { /* sans la liste, le réglage reste sur Overall */ }
        },

        // ⚠️ Le NOM se lit dans la liste du serveur, jamais reconstruit depuis
        // l'identifiant : « myheroacademia » ne redonne pas « My Hero
        // Academia », et une table de correspondance ici serait une seconde
        // écriture des données.
        nomSerieCod(id) {
            const s = this.seriesCod.find(x => x.id === id);
            return s ? s.nom : 'Overall';
        },

        // ⚠️ AU-DELÀ DE DEUX, ON COMPTE AU LIEU DE NOMMER. « Naruto, One
        // Piece, Bleach, Jujutsu Kaisen, Chainsaw Man » sur la ligne d'un
        // réglage la fait passer sur trois lignes et pousse tout le tiroir.
        // Deux noms tiennent et disent déjà de quoi il s'agit ; au-delà, le
        // nombre est ce qu'on vérifie vraiment.
        resumeSeriesCod() {
            const l = Array.isArray(this.cod.series) ? this.cod.series : [];
            if (!l.length) return 'Overall';
            if (l.length <= 2) return l.map(id => this.nomSerieCod(id)).join(' + ');
            return l.length + ' séries mélangées';
        },

        // ⚠️ PAS DE `volumeSerieCod`, et ce n'est pas un oubli : le tiroir de
        // Codanime n'affiche AUCUN compte. Celui de BombAnime en montre un
        // parce que là-bas le nombre de noms est une information de jeu ; ici
        // le plateau fait vingt-cinq cartes quoi qu'il arrive, et une série
        // n'est proposée que si elle peut les fournir — le chiffre ne faisait
        // qu'ajouter du bruit. Le serveur le renvoie toujours, il sert à
        // CHOISIR les séries, pas à les afficher.
        // ════════════════════════════════════════════════════════════════
        // ⚠️ LE TIROIR NE SE REFERME PLUS AU CHOIX, et c'est la conséquence
        // directe du passage au pluriel. Avec une série unique, choisir
        // était FINIR : refermer disait « c'est pris ». Avec plusieurs, un
        // clic est une case cochée parmi d'autres — refermer obligerait à
        // rouvrir le tiroir autant de fois qu'on veut de séries. On ferme
        // en cliquant dehors, comme avant.
        // ⚠️ ET « OVERALL » EST UN BOUTON QUI VIDE, pas une case de plus.
        // Le cocher avec trois autres ne voudrait rien dire : la réunion de
        // « tout » et de n'importe quoi reste « tout ». Il remet donc la
        // liste à vide, qui EST la forme de « tout ».
        // ════════════════════════════════════════════════════════════════
        choisirSerieCod(id) {
            const vide = id === 'overall';
            const avant = Array.isArray(this.cod.series) ? this.cod.series : [];
            const apres = vide
                ? []
                : (avant.includes(id) ? avant.filter(x => x !== id) : [...avant, id]);

            // Décocher la dernière série revient à « tout » : c'est le même
            // état, et l'empêcher ferait un bouton qui ne répond pas.
            this.applySetting('/admin/codanime/set-series', { series: apres },
                              () => { this.cod.series = apres; });
        },

        serieCodPrise(id) {
            const l = Array.isArray(this.cod.series) ? this.cod.series : [];
            return id === 'overall' ? l.length === 0 : l.includes(id);
        },

        // Le tiroir s'ouvre au survol : sans ça il resterait ouvert sous le
        // curseur après le choix, comme si rien n'avait été pris en compte.
        // ⚡ Le filtre de Rush, sur le modèle de `choisirSerie` juste en
        // dessous : le tiroir se referme au clic, et le réglage ne part au
        // serveur que s'il a vraiment changé.
        choisirFiltreRush(id) {
            this.filtreRushChoisi = true;
            if (id === this.rush.filtre) return;
            this.applySetting('/admin/rush/set-filtre', { filtre: id }, () => { this.rush.filtre = id; });
        },

        choisirSerie(id) {
            this.serieChoisie = true;
            if (id === this.serieFilter) return;
            this.applySetting('/admin/set-serie-filter', { filter: id }, () => this.serieFilter = id);
        },

        // Le décompte vient de la base : demandé une fois, au premier survol
        async chargerSerieStats() {
            if (this.serieStats || this._serieStatsEnCours) return;
            this._serieStatsEnCours = true;
            try {
                const res = await this.hostFetch('/admin/serie-stats');
                if (res.ok) this.serieStats = await res.json();
            } catch (e) { /* pas de décompte, les boutons restent utilisables */ }
        },

        sousTitreSerie(carte) {
            if (!carte.compte || !this.serieStats) return '';
            const n = (this.serieStats[carte.id] || {}).series;
            return n ? '+' + n + ' séries' : '';
        },

        // Le tiroir se referme dès le choix fait : une seule série à la fois
        // L'état d'un salon se demande avec son code. Sans code ni jeton, le
        // serveur répond « aucun salon » — c'est le cas d'un visiteur qui arrive.
        fetchEtatSalon() {
            const code = this.roomCode || localStorage.getItem('roomCode') || '';
            return fetch('/game/state' + (code ? '?code=' + encodeURIComponent(code) : ''),
                         this.hostToken ? { headers: { 'X-Host-Token': this.hostToken } } : undefined);
        },

        // Toute requête /admin passe par ici : elle joint le jeton d'hôte
        hostFetch(url, options = {}) {
            const entetes = Object.assign({}, options.headers, { 'X-Host-Token': this.hostToken });
            return fetch(url, Object.assign({}, options, { headers: entetes }));
        },

        // Les réglages que le SALON annonce, appliqués à l'écran. Un seul
        // endroit les définit — `etatNeuf()` sur le serveur — et c'est ce qui
        // empêche l'affichage de dériver de ce qui se jouera vraiment.
        //
        // ⚠️ Chaque champ est testé pour `undefined` et non pour sa vérité :
        // `noSpoil`, `speedBonus`, `multiplicateur` et `sequencePartagee` sont
        // des booléens, et un `r.noSpoil || this.noSpoil` aurait ignoré un
        // `false` venu du serveur — le réglage serait resté coché.
        // ════════════════════════════════════════════════════════
        // 🔐 LES INVITÉS — qui peut rejoindre ce salon
        // ════════════════════════════════════════════════════════
        // ⚠️ CE BOUTON N'EST QU'UN BOUTON. La vraie porte est dans
        // `join-lobby`, côté serveur : le code du salon est tout ce qu'il
        // faut pour appeler l'événement, donc un contrôle posé ici ne
        // tiendrait pas une minute devant un client bricolé.
        async basculerInvites() {
            if (this.invitesBusy) return;
            this.invitesBusy = true;
            const voulu = !this.invitesAutorises;
            try {
                const rep = await this.hostFetch('/admin/set-invites', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ autorises: voulu }),
                });
                const r = await rep.json();
                if (r && r.success) this.invitesAutorises = !!r.invitesAutorises;
                // ⚠️ Un refus se DIT. Le serveur en a un seul : un hôte non
                // inscrit ne peut pas exiger un compte des autres, sous peine
                // de se verrouiller hors de son propre salon à la première
                // coupure de socket. Sans message, le bouton paraîtrait cassé.
                else if (r && r.error) this.direBandeau(r.error);
            } catch (e) {
                this.direBandeau('Réglage impossible pour le moment.');
            }
            this.invitesBusy = false;
        },

        // 📜 Ouvrir la confirmation, et aller chercher le nombre.
        //
        // ⚠️ LA FENETRE S OUVRE TOUT DE SUITE, le nombre arrive après. L'ordre
        // inverse — attendre la réponse pour ouvrir — aurait donné un clic
        // sans effet pendant le temps de l'aller-retour, et c'est exactement
        // ce qui fait recliquer.
        // ⚠️ Et `histNombre` repart à `null` à chaque ouverture : laissé à sa
        // valeur de la fois d'avant, il aurait affiché un chiffre périmé le
        // temps que le nouveau revienne.
        async ouvrirVidageHistorique() {
            this.histNombre = null;
            this.histConfirme = true;
            try {
                const rep = await this.hostFetch('/admin/historique');
                const r = await rep.json();
                if (r && r.success) this.histNombre = r.vues;
            } catch (e) { /* pas de nombre : la fenêtre marche sans */ }
        },

        // 📜 Vider l'historique des questions du compte.
        //
        // ⚠️ LE BANDEAU DIT AUSSI LA REUSSITE, et c'est l'exception : partout
        // ailleurs il ne porte que des refus. Ici il le faut — un effacement
        // réussi ne change RIEN à l'écran, et sans un mot on ne saurait pas
        // s'il a eu lieu. C'est la seule trace que le geste laisse.
        // ℹ️ `poserFilet` A ÉTÉ RETIRÉ avec le filet glissant de la
        // navigation. Il mesurait le lien survolé pour y poser un trait
        // unique ; le soulignement pousse maintenant depuis la gauche, par
        // lien, en CSS seul — plus rien à mesurer, plus rien à tenir
        // d'accord entre le gabarit et le composant.

        async viderHistorique() {
            if (this.histBusy) return;
            this.histBusy = true;
            try {
                const rep = await this.hostFetch('/admin/historique/vider', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: '{}',
                });
                const r = await rep.json();
                if (r && r.success) {
                    this.histConfirme = false;
                    this.direBandeau('Historique vidé.');
                } else {
                    this.direBandeau((r && r.error) || 'Impossible de vider pour le moment.');
                }
            } catch (e) {
                this.direBandeau('Impossible de vider pour le moment.');
            }
            this.histBusy = false;
        },

        // 📢 Le bandeau sobre, en haut de l'écran. Il porte des refus, donc il
        // s'efface tout seul : un message d'erreur qui reste finit par être
        // lu comme un état de la page.
        direBandeau(texte, duree = 3600) {
            clearTimeout(this.bandeauT);
            this.bandeau = texte;
            this.bandeauT = setTimeout(() => { this.bandeau = ''; }, duree);
        },

        appliquerReglagesSalon(r) {
            if (!r) return;
            const poser = (cible, clef, valeur) => {
                if (valeur !== undefined && valeur !== null) cible[clef] = valeur;
            };

            poser(this, 'gameMode', r.mode);
            poser(this, 'gameLives', r.lives);
            poser(this, 'gameTime', r.questionTime);
            poser(this, 'answersCount', r.answersCount);
            poser(this, 'questionsCount', r.questionsCount);
            poser(this, 'difficultyMode', r.difficultyMode);
            poser(this, 'serieFilter', r.serieFilter);
            poser(this, 'noSpoil', r.noSpoil);
            poser(this, 'speedBonus', r.speedBonus);
            poser(this, 'bonusEnabled', r.bonusEnabled);
            poser(this, 'teamNames', r.teamNames);
            poser(this, 'invitesAutorises', r.invitesAutorises);

            if (r.bombanime) {
                poser(this.bombanime, 'serie', r.bombanime.serie);
                poser(this.bombanime, 'timer', r.bombanime.timer);
                poser(this.bombanime, 'lives', r.bombanime.lives);
                poser(this.bombanime, 'meche', r.bombanime.meche);
                poser(this.bombanime, 'mecheVisuelle', r.bombanime.mecheVisuelle);
                poser(this.bombanime, 'ordre', r.bombanime.ordre);
                poser(this.bombanime, 'correcteur', r.bombanime.correcteur);
            }
            if (r.rush) {
                poser(this.rush, 'duree', r.rush.duree);
                poser(this.rush, 'limite', r.rush.limite);
                poser(this.rush, 'filtre', r.rush.filtre);
                poser(this.rush, 'multiplicateur', r.rush.multiplicateur);
                poser(this.rush, 'jokers', r.rush.jokers);
                poser(this.rush, 'sequencePartagee', r.rush.sequencePartagee);
            }
            if (r.dive) {
                poser(this.dive, 'decor', r.dive.decor);
                poser(this.dive, 'questions', r.dive.questions);
                poser(this.dive, 'difficulte', r.dive.difficulte);
                poser(this.dive, 'souffle', r.dive.souffle);
                poser(this.dive, 'finale', r.dive.finale);
                poser(this.dive, 'redites', r.dive.redites);
                // ⚠️ Une COPIE : le tableau arrive du serveur et
                // `basculerFamilleDive` le remplace entier plutot que de le
                // muter, mais rien ne garantit qu un futur appel fera pareil.
                if (Array.isArray(r.dive.familles)) this.dive.familles = r.dive.familles.slice();
            }
            if (r.clash) {
                poser(this.clash, 'sousMode', r.clash.sousMode);
                poser(this.clash, 'montee', r.clash.montee);
                poser(this.clash, 'filtre', r.clash.filtre);
                // ⚠️ LA LISTE AUSSI, et pas seulement la valeur choisie :
                // sans elle le tiroir n a aucun bouton a dessiner, donc le
                // reglage DISPARAIT a l ouverture du salon — il ne
                // reviendrait qu au premier changement, qu on ne peut
                // justement pas faire.
                poser(this.clash, 'filtres', r.clash.filtres);
                // 🎯 ⚠️ L AXE ET SA LISTE, et l oubli de ces deux lignes est
                // EXACTEMENT la maladie que cette fonction existe pour
                // fermer : le serveur portait deja le reglage, et le tiroir
                // affichait « Fans » avec AUCUN bouton. Vu AU RENDU et pas
                // au calcul — `test:reglages` eprouve la charge utile du
                // serveur, jamais ce que le client en fait.
                poser(this.clash, 'theme', r.clash.theme);
                poser(this.clash, 'themes', r.clash.themes);
            }
            if (r.collect) {
                poser(this.col, 'regleMain', r.collect.main);
                poser(this.col, 'regleAnimes', r.collect.animes);
            }
            if (r.ascension) {
                poser(this.asc, 'etages', r.ascension.etages);
                poser(this.asc, 'timer', r.ascension.timer);
            }
            if (r.choice) {
                poser(this.ch, 'vies', r.choice.vies);
                poser(this.ch, 'duree', r.choice.duree);
                // ⚠️ `poser` teste `undefined`, jamais la vérité de la valeur :
                // un `||` ici ignorerait un `false` venu du serveur, et le
                // réglage « voir les autres » resterait allumé chez l'hôte.
                poser(this.ch, 'voirLesAutres', r.choice.voirLesAutres);
                poser(this.ch, 'serieFiltre', r.choice.serieFiltre);
            }
            // 🕵️ ⚠️ Codanime MANQUAIT ICI, et c'est exactement la maladie que
            // la note de CLAUDE.md décrit : `reglagesDuSalon` les envoyait
            // déjà, mais personne ne les posait. L'hôte qui revenait à
            // l'accueil puis rouvrait un salon gardait À L'ÉCRAN le chrono et
            // la durée de la session d'avant pendant que le serveur repartait
            // de ses défauts.
            if (r.codanime) {
                poser(this.cod, 'series', r.codanime.series);
                poser(this.cod, 'dureeIndice', r.codanime.dureeIndice);
                poser(this.cod, 'chrono', r.codanime.chrono);
                poser(this.cod, 'dureeTour', r.codanime.dureeTour);
                poser(this.cod, 'piege', r.codanime.piege);
                poser(this.cod, 'noms', r.codanime.noms);
            }
        },

        async applySetting(url, payload, apply) {
            const avant = JSON.parse(JSON.stringify({
                gameMode: this.gameMode, gameLives: this.gameLives, gameTime: this.gameTime,
                answersCount: this.answersCount, questionsCount: this.questionsCount,
                difficultyMode: this.difficultyMode, serieFilter: this.serieFilter,
                noSpoil: this.noSpoil, bonusEnabled: this.bonusEnabled,
            }));
            apply();
            this.hostError = '';

            try {
                const res = await this.hostFetch(url, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify(payload),
                });
                const data = await res.json();
                if (!res.ok || data.error) throw new Error(data.error || 'Réglage refusé');
            } catch (e) {
                Object.assign(this, avant);
                this.hostError = e.message;
            }
        },

        // Contrôles de l'hôte pendant la partie (ex-panel /admin)
        openReport() {
            this.reportPicked = [];
            this.reportDone = false;
            this.showReport = true;
        },

        toggleReason(v) {
            const i = this.reportPicked.indexOf(v);
            if (i === -1) this.reportPicked.push(v);
            else this.reportPicked.splice(i, 1);
        },

        async sendReport() {
            if (!this.reportPicked.length || !this.currentQuestion || this.reportBusy) return;
            this.reportBusy = true;
            try {
                const res = await this.hostFetch('/admin/report-question', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({
                        questionId: this.currentQuestion.questionId,
                        questionText: this.currentQuestion.question,
                        difficulty: this.currentQuestion.difficulty,
                        // La colonne est un texte libre : on joint les motifs par une
                        // barre, qui n'apparaît dans aucun d'eux.
                        reason: this.reportPicked.join(' | '),
                    }),
                });
                const data = await res.json();
                if (data.error) throw new Error(data.error);
                // La modale affiche la confirmation un instant avant de se retirer
                this.reportDone = true;
                setTimeout(() => { this.showReport = false; this.reportDone = false; }, 900);
            } catch (e) {
                this.reportError = true;
                setTimeout(() => { this.reportError = false; }, 2500);
            } finally {
                this.reportBusy = false;
            }
        },

        // Le 3e apparaît d'abord, puis le 2e, puis le vainqueur, puis le reste
        ouvrirCamp(team) { this.campDetail = team; },

        // Le nom lisible d'une série BombAnime, à partir de son identifiant
        // Ce que porte la ligne sous un joueur : sa saisie en cours si c est
        // son tour et qu il tape, sinon sa derniere reponse.
        //
        // ⚠️ « currentTyping » vaut null quand personne ne tape, mais UNDEFINED
        // juste apres un rafraichissement de playersData venu du serveur — qui
        // ne porte pas ce champ. Le gabarit testait « !== null » : undefined
        // passait le test, on affichait undefined, et la reponse disparaissait
        // le temps d un tour avant de revenir. C est ce clignotement qu on
        // voyait sur le bot, qui repond trop vite pour qu on le manque.
        reponseJoueur(p) {
            if (!p) return '';
            const tape = p.currentTyping;
            if (p.playerId === this.bombanime.currentPlayerId
                && tape !== null && tape !== undefined) return tape;
            return p.lastAnswer || '';
        },

        // La part de mèche au DÉBUT du tour, de 1 à 0. C est le point de
        // départ de l animation, pas l état courant.
        //
        // ⚠️ Le total n est pas le même selon le réglage : en « par tour » c est
        // la durée du tour, en « continue » celle de la manche entière, tirée au
        // sort. Prendre « timer » dans les deux cas ferait une mèche huit fois
        // trop rapide, puis figée à zéro.
        mechePart() {
            const b = this.bombanime;
            const total = (b.meche === 'continue' ? (b.mecheTotal || b.timer) : b.timer) || 1;
            return Math.max(0, Math.min(1, (b.mecheDepart || 0) / total));
        },

        // Et le temps que l animation doit mettre pour aller jusqu au bout :
        // exactement ce qu il reste. C est ce qui fait tomber la mèche à zéro À
        // L INSTANT de l explosion, sans avoir à viser une seconde en avant
        // comme le faisait la version à paliers.
        mecheDuree() {
            return Math.max(0, this.bombanime.mecheDepart || 0).toFixed(2) + 's';
        },
        nomSerie(id) {
            const s = this.bombanimeSeries.find(x => x.id === id);
            return s ? s.nom : id;
        },

        // Le trio d'un camp, accroché sous sa ligne au classement final
        crewOf(team) {
            const c = this.campsPodium.find(x => x.team === team);
            return c ? c.joueurs : [];
        },

        // ⚠️ LE PODIUM COMMUN SERT MAINTENANT DEUX FAMILLES : le quiz (solo
        // et camps) et Codanime. Ses deux boutons doivent donc aiguiller —
        // sans ça « Rejouer » relançait un QUIZ depuis la fin d'une partie
        // de Codanime, et « Retour » renvoyait à l'accueil au lieu du salon.
        // ⚠️ LES DEUX SORTIES OUBLIENT LA CEREMONIE. La recompense d une
        // manche n a rien a faire sur la suivante : sans ce nettoyage, un
        // « Rejouer » immediat laissait le calque en place par-dessus la
        // partie qui recommence — et la minuterie de la bascule rallumait
        // des eclats au milieu d une question.
        // ════════════════════════════════════════════════
        // 🏆 LE PODIUM DE FIN — sa chronologie
        // ════════════════════════════════════════════════
        // Les temps du banc, à la milliseconde : l entête paraît avec la
        // première ligne, les lignes tombent du 5e au 1er à 200 ms d écart,
        // le gagnant entre dès le 3e et s est posé quand sa ligne arrive, puis
        // le bas (XP, rubis, jauge) et les boutons, ensemble.
        // ⚠️ DES DRAPEAUX ET NON DES CLASSES posées à la main : Vue repeint ce
        // bloc (la jauge bouge, les gains arrivent), une classe ajoutée hors de
        // lui serait effacée au rendu suivant.
        lancerPodium() {
            this.couperPodium();
            // ⚠️ 255 ms entre deux lignes (200 au banc, relevé de 55 le 7 déc. 2026) : le
            // 1er tombe donc à 1 220 ms et le bas suit à 150 ms de lui, comme avant.
            const P = this.pod, T = { nom: 1220, pas: 255, bas: 1370 };
            const n = this.podium ? (this.podium.top || this.podium.equipes).length : 0;
            const pas = (ms, f) => this._podT.push(setTimeout(f, ms));
            this.$nextTick(() => { this.podCentrer(); try { document.fonts.ready.then(() => this.podCentrer()); } catch (e) {} requestAnimationFrame(() => { P.go = true; }); });
            if (!this._podRecentre) { this._podRecentre = () => this.podCentrer(); window.addEventListener('resize', this._podRecentre); }
            pas(T.nom - 4 * T.pas, () => { P.tete = true; P.moi = true; });
            for (let k = 0; k < n; k++) pas(T.nom - k * T.pas, () => { P.seuil = Math.min(P.seuil, k); });
            pas(T.nom - 2 * T.pas, () => this.podEntreeGagnant());
            pas(T.bas, () => {
                P.bas = true; P.actions = true;
                if (!this.estConnecte) return;
                // Inscrit : la jauge montre son rang tout de suite ; si la partie
                // a rapporté quelque chose, elle se remplit.
                if (this.cerGain) this.podCeremonie();
                else this.posterRang(niveauPourXp(Number(this.compteXp) || 0), Number(this.compteXp) || 0);
            });
        },
        // ⚠️ Les deux colonnes sont posées DE PART ET D AUTRE du milieu, à des
        // écarts différents (6,5vw à gauche, 1vw à droite) et avec des largeurs
        // qui ne se ressemblent pas — celle de gauche suit la longueur du pseudo.
        // L ensemble penchait donc à gauche (405 px de marge contre 529 sur un
        // 1920, relevé par Adem). On MESURE les deux blocs et l on décale tout
        // de la moitié de l écart : aucune constante ne tiendrait pour tous les
        // pseudos. Les boîtes sont lues avec leur échelle, qui ne bouge pas
        // pendant l entrée. Rien sur téléphone : la colonne y est en flux.
        podCentrer() {
            const r = this.$refs.podium; if (!r) return;
            r.style.setProperty('--pod-dx', '0px');
            if (window.innerWidth <= 760) return;
            const g = r.querySelector('.pod-g'), d = r.querySelector('.pod-d');
            if (!g || !d) return;
            const a = g.getBoundingClientRect(), b = d.getBoundingClientRect();
            const dx = Math.round(window.innerWidth / 2 - (a.left + b.right) / 2);
            r.style.setProperty('--pod-dx', dx + 'px');
        },
        couperPodium() {
            (this._podT || []).forEach(clearTimeout);
            this._podT = [];
            this._podCer = false;
            Object.assign(this.pod, { go: false, seuil: 99, tete: false, moi: false, gagnant: false, bas: false, actions: false, equipe: null });
        },
        // Le gain arrive souvent APRÈS l écran (l écriture en base prend son
        // temps) : on remplit la jauge dès qu il est là, une seule fois.
        podCeremonie() {
            if (this._podCer || !this.cerGain) return;
            this._podCer = true;
            this.cerSansTransition = true;
            this._podT.push(setTimeout(() => this.ouvrirCeremonie(), 350));
        },

        // ── L ENTRÉE DU GAGNANT : « Cascade » ──
        // La photo tombe en tournant, puis le tampon, le nom, le score, le trio.
        // ⚠️ `scale`, `translate` et `rotate` sont des propriétés À PART : elles
        // se composent avec le `transform` qui incline la photo et le nom au
        // lieu de l écraser.
        podEntreeGagnant() {
            this.pod.gagnant = true;
            const v = this.$refs.podG;
            if (!v) return;
            try { Son.frappe(); } catch (e) { /* son coupé */ }
            // ⚠️ SEUL LE RÉGLAGE DU SYSTÈME coupe la cascade, pas `_reduitLeMouvement`.
            // Celui-ci répond oui aussi en « rendu logiciel », qui se détecte entre
            // autres en comptant les images au démarrage — il s allume donc à tort
            // sur une machine ordinaire qui a ramé une seconde. Le gagnant tombait
            // alors d un bloc, sans la cascade du banc. Or elle n anime qu opacité
            // et position : rien qui coûte, même au processeur.
            let calme = false;
            try { calme = window.matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) { /* vieux navigateur */ }
            if (!calme) {
                const de = [{ opacity: 0, translate: '0 -40px', rotate: '-14deg', scale: '1.15' }, { opacity: 0, scale: '1.8' },
                            { opacity: 0, translate: '-40px 0' }, { opacity: 0, translate: '0 16px' }, { opacity: 0, translate: '0 26px' }];
                [...v.querySelectorAll('.pod-med, .pod-ent, h1, .pod-sc, .pod-trio')].forEach((p, k) => p.animate(
                    [de[k] || de[3], { opacity: 1, translate: '0 0', rotate: '0deg', scale: '1' }],
                    { duration: k === 1 ? 380 : 640, delay: k * 140, easing: k === 1 ? 'cubic-bezier(.6,0,.4,1.4)' : 'cubic-bezier(.2,1.3,.4,1)', fill: 'both' }));
                // ⚠️ 640 / 380 ms et non 520 / 260 comme au banc : ralentie de 120 ms le
                // 7 déc. 2026, la cascade se lisait trop vite en jeu.
            }
            // Le scintillement : 26 étoiles autour, chacune sa cadence.
            const sci = v.querySelector('.pod-scint');
            if (!sci || sci.childElementCount) return;
            for (let k = 0; k < 26; k++) {
                const i = document.createElement('i'), t = 5 + Math.random() * 10;
                i.style.cssText = `left:${Math.random() * 100}%;top:${Math.random() * 100}%;--t:${t}px;--c:${Math.random() < .7 ? '#ffd45e' : '#f2ece0'};--d:${1.6 + Math.random() * 1.8}s;--r:${Math.random() * 2}s`;
                sci.appendChild(i);
            }
        },

        // ── LE PASSAGE DE RANG : « Fracture » ──
        // La barre éclate en vingt éclats, l écran encaisse, le nouveau rang
        // entre en aberration chromatique. Appelée par `basculerRang`.
        podFracture() {
            // ⚠️ `podRu` n est PAS lu ici : le calque est en `v-if="pod.ru"`, il
            // n existe qu APRES qu on a posé le drapeau. Le tester d entrée
            // faisait sortir la fonction à chaque fois, sans un bruit.
            const bc = this.$refs.cerPiste, sc = this.$refs.podium;
            if (!bc || !sc) return;
            const r = bc.getBoundingClientRect(), cy = r.top + r.height / 2;
            try { Son.frappe(); } catch (e) { /* son coupé */ }
            this.pod.ru = true;
            this._podT.push(setTimeout(() => { this.pod.ru = false; }, 1520));
            const calme = this._reduitLeMouvement();
            this.$nextTick(() => {
                const ru = this.$refs.podRu;
                if (!ru) return;
                const nm = ru.querySelector('.pod-ru-nm'), pe = ru.querySelector('.pod-ru-pre');
                // ⚠️ En mouvement réduit, le nom apparaît en fondu simple : il part à
                // opacité 0 en CSS, et sans animation le voile tombait sur un écran vide.
                if (calme) { [pe, nm].forEach(x => x && x.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 250, fill: 'both' })); return; }
                if (pe) pe.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 250, delay: 180, fill: 'both' });
                if (nm) nm.animate([
                    { opacity: 0, transform: 'scale(1.45)', textShadow: '-18px 0 rgba(255,40,80,.9), 18px 0 rgba(40,220,255,.9)' },
                    { opacity: 1, transform: 'scale(.97)', textShadow: '-6px 0 rgba(255,40,80,.8), 6px 0 rgba(40,220,255,.8)', offset: .45 },
                    { opacity: 1, transform: 'scale(1)', textShadow: '0 0 0 transparent, 0 0 0 transparent, 0 0 40px ' + (this.cerRang.couleur || '#ffd45e') }],
                    { duration: 520, easing: 'cubic-bezier(.5,0,.3,1)', fill: 'forwards' });
            });
            if (calme) return;
            for (let k = 0; k < 20; k++) {
                const e = document.createElement('i');
                e.className = 'pod-eclat';
                const a = Math.random() * 6.283, d = 160 + Math.random() * 360, x0 = r.left + Math.random() * r.width;
                e.style.clipPath = `polygon(${Math.random() * 50}% 0, 100% ${Math.random() * 60}%, ${Math.random() * 80}% 100%)`;
                document.body.appendChild(e);
                e.animate([{ transform: `translate(${x0}px, ${cy}px) rotate(0)`, opacity: 1 },
                           { transform: `translate(${x0 + Math.cos(a) * d}px, ${cy - Math.abs(Math.sin(a)) * d}px) rotate(${(Math.random() - .5) * 720}deg)`, opacity: 0 }],
                          { duration: 750 + Math.random() * 400, easing: 'cubic-bezier(.1,.7,.3,1)', fill: 'forwards' }).onfinish = () => e.remove();
            }
            sc.animate([{ translate: '0 0' }, { translate: '-12px 6px' }, { translate: '10px -8px' }, { translate: '-5px 3px' }, { translate: '0 0' }], { duration: 340, easing: 'ease-out' });
        },

        // ── LES BOUTONS — chacun aiguille vers la sortie de SON mode ──
        // ⚠️ Rejouer n est offert qu à l hôte, comme partout : les joueurs
        // reviennent au salon tout seuls quand il relance (`retour-au-salon`).
        podRejouer() {
            const c = this.podium && this.podium.cle;
            this.reinitCeremonie(); this.couperPodium();
            if (c === 'collect') return this.hostRejouerCollect();
            if (c === 'rush') return this.hostRejouerRush();
            if (c === 'dive') return this.hostRejouerDive();
            if (c === 'choice') return this.hostRejouerChoice();
            if (c === 'ascension') return this.hostRejouerAsc();
            if (c === 'bombanime') return this.hostRejouerBomb();
            return this.hostRejouerPodium();
        },
        podRetour() {
            const c = this.podium && this.podium.cle;
            this.reinitCeremonie(); this.couperPodium();
            if (c === 'collect') return this.quitterCollect();
            if (c === 'rush') return this.quitterRush();
            if (c === 'dive') return this.quitterDive();
            if (c === 'choice') return this.quitterChoice();
            if (c === 'ascension') return this.quitterAsc();
            if (c === 'bombanime') return this.returnToLobby();
            return this.retourPodium();
        },
        podVoir() {
            const f = this.podium && this.podium.voir && this.podium.voir.f;
            if (f === 'rush') this.ouvrirGalerieRush();
            else if (f === 'asc') this.ouvrirRelecture();
            else if (f === 'cod') this.ouvrirPlateauFin();
            else if (f === 'dive') this.dive.galOuverte = true;
        },

        hostRejouerPodium() {
            this.reinitCeremonie();
            if (this.estFinCodanime) return this.hostRejouerCodanime();
            return this.hostRejouer();
        },
        retourPodium() {
            this.reinitCeremonie();
            if (this.estFinCodanime) return this.quitterCodanime();
            return this.backToHome();
        },

        endSlot(rang) {
            if (rang === 3) return 1;
            if (rang === 2) return 2;
            if (rang === 1) return 3;
            return 4;
        },

        // Le mode Vies affiche des cœurs : ce calcul ne sert plus qu'aux points
        endScore(p) {
            return (p.points || 0).toLocaleString('fr-FR');
        },

        // Enchaînement de la révélation, avec les éclats et les confettis
        startEndReveal() {
            clearTimeout(this._endT1); clearTimeout(this._endT2);
            clearTimeout(this._endT3); clearTimeout(this._endT4);
            this.endStep = 0;
            // 0,3 s de plus entre chaque place : le suspense tenait trop court
            this._endT1 = setTimeout(() => { this.endStep = 1; }, 500);
            this._endT2 = setTimeout(() => { this.endStep = 2; }, 1700);
            this._endT3 = setTimeout(() => {
                this.endStep = 3;
                this.$nextTick(() => this.celebrerVainqueur());
            }, 3000);
            this._endT4 = setTimeout(() => { this.endStep = 4; this.programmerCeremonie(); }, 4200);
        },

        // ════════════════════════════════════════════════════════
        // 🎆 LA CEREMONIE DE FIN — ce que la partie a rapporte
        // ════════════════════════════════════════════════════════
        // Direction « Monument » (banc /prototypes/ceremonie), reglee sur
        // /prototypes/ceremonie2.
        //
        // ⚠️ DEUX TEMPS SEPARES, et ils ne peuvent pas etre fusionnes.
        // `preparerCeremonie` arrive avec `compte-profil`, c est-a-dire DES
        // LA FIN DE LA PARTIE — pendant que le classement se devoile encore.
        // `programmerCeremonie` est appelee par le DERNIER pas de ce
        // devoilement. L une sait QUOI montrer, l autre QUAND : les melanger
        // poserait le voile sur un podium a moitie revele, c est-a-dire sur
        // le seul moment que les autres joueurs regardent.

        preparerCeremonie(gain) {
            this.cerGain = gain;
            // ⚠️ `compteXp` porte deja le NOUVEAU total — le gestionnaire
            // l a ecrit deux lignes plus haut. L etat d avant se retrouve par
            // soustraction, et c est la seule facon : le serveur n envoie
            // jamais l ancien total, et le client n a aucune raison de
            // l avoir garde.
            const apres = Number(this.compteXp) || 0;
            const avant = Math.max(0, apres - (Number(gain.xp) || 0));
            this._cerAvant = avant;
            this._cerApres = apres;
            // 🏆 Le podium de fin affiche la jauge lui-même, sans le calque.
            if (this.podium) { if (this.pod.bas) this.podCeremonie(); return; }
            // Si le devoilement est deja fini — une fin sans classement, un
            // rafraichissement — on ne reste pas bloque a l attendre.
            if (this.endStep >= 1 && !this._cerT) this.programmerCeremonie();
        },

        // ⚠️ Appelee par le DERNIER pas des deux devoilements
        // (`startEndReveal` et `lancerRevelationListe`), qui couvrent les
        // sept modes. Les y brancher plutot que de poser un delai fixe evite
        // de deviner la duree d un classement dont le nombre de lignes change
        // a chaque partie.
        // ⚠️ DEUX SECONDES, et pas une. La premiere version en laissait une :
        // le voile tombait pendant qu on lisait encore le podium, c est-a-dire
        // pendant le seul moment que les autres joueurs regardent. Le
        // classement a le temps de se poser avant qu on parle de soi.
        programmerCeremonie() {
            if (this.podium) return;
            if (!this.cerGain || this.cerVisible || this._cerT) return;
            this._cerT = setTimeout(() => this.ouvrirCeremonie(), 2000);
        },

        ouvrirCeremonie() {
            const gain = this.cerGain;
            if (!gain) return;
            const avant = this._cerAvant;

            // L etat de depart : le rang qu on avait AVANT la partie.
            const rangAvant = niveauPourXp(avant);
            const rangApres = niveauPourXp(this._cerApres);
            this.cerPromu = rangApres > rangAvant;

            this._cerRangAvant = rangAvant;
            this._cerRangApres = rangApres;
            this.posterRang(rangAvant, avant);
            this.cerXpAffiche = '0';
            this.cerArAffiche = '0';
            this.cerVisible = true;

            this.$nextTick(() => {
                // Deux images : la premiere pose le bloc a son etat de
                // depart, la seconde declenche le fondu. En une seule, le
                // navigateur ne verrait rien bouger et tout apparaitrait
                // d un coup.
                requestAnimationFrame(() => { this.cerEntree = true; });

                // ⚠️ LES DEUX NOMBRES PARTENT AVEC LE BLOC, pas une
                // demi-seconde apres : ils sont la premiere chose qu on vient
                // chercher, et les voir immobiles a zero pendant que le cadre
                // s installe donne l impression d un ecran qui charge.
                this._cerT1 = setTimeout(() => {
                    this.incrementer('cerXpAffiche', gain.xp, 520);
                    this.incrementer('cerArAffiche', gain.rubis, 620);
                    // La jauge va au bout si l on monte, a sa valeur sinon.
                    this.cerSansTransition = false;
                    this.cerPart = this.cerPromu ? 100 : this.partDeRang(rangAvant, this._cerApres);
                    // ✨ La gerbe part AVEC la barre. 1300 ms, soit la duree
                    // exacte de la transition : au-dela, la tete ne bouge
                    // plus et les grains s empileraient sur place.
                    this.semerEtincelles(1300);
                    // 🔊 Et le son, sur la MEME duree : il est bati a la
                    // mesure de la montee, pas coupe au jugé.
                    this.jouerSonJauge(1300);
                }, 180);

                if (!this.cerPromu) return;
                this._cerT2 = setTimeout(() => this.basculerRang(), 1800);
            });
        },

        // ✨ LES ETINCELLES DE LA MONTEE — effet retenu au banc
        // /prototypes/jauge, parmi six.
        //
        // La tete de la barre en jette tant qu elle avance. ⚠️ Sa position se
        // LIT sur la jauge a chaque image plutot que de se recalculer : la
        // transition a sa propre courbe (`cubic-bezier(.22,.8,.28,1)`), et
        // refaire ce calcul a cote aurait donne des grains en avance ou en
        // retard sur la barre qu ils sont censes suivre. Lire est exact par
        // construction.
        //
        // ⚠️ API WEB ANIMATIONS, jamais une classe CSS. Ces grains vivent
        // dans un bloc que Vue repeint a chaque image — les deux nombres s y
        // incrementent — et une classe y serait silencieusement ecrasee.
        //
        // ⚠️ ET LA BOUCLE S ARRETE A TROIS CONDITIONS, pas une : la duree
        // ecoulee, la fermeture de la ceremonie, et la disparition de la
        // piste. Sans les deux dernieres, fermer pendant la montee laissait
        // un `requestAnimationFrame` tourner sur un element detache.
        semerEtincelles(duree) {
            if (this._reduitLeMouvement()) return;
            const piste = this.$refs.cerPiste;
            const jauge = this.$refs.cerJauge;
            if (!piste || !jauge) return;

            this._cerSp = (this._cerSp || 0) + 1;
            const jeton = this._cerSp;
            const debut = performance.now();

            const semer = () => {
                if (jeton !== this._cerSp || !this.cerVisible) return;
                if (!piste.isConnected) return;
                if (performance.now() - debut > duree) return;

                const x = jauge.getBoundingClientRect().width;
                for (let i = 0; i < 4; i++) {
                    const p = document.createElement('i');
                    p.className = 'v2-cer-sp';
                    p.style.left = x + 'px';
                    // Un grain sur trois est plus gros : sans cette
                    // irregularite la gerbe ressemble a une trame, pas a des
                    // etincelles.
                    if (i === 0) { p.style.width = '4px'; p.style.height = '4px'; }
                    piste.appendChild(p);
                    const dx = (Math.random() * 26) - 6;
                    const dy = (Math.random() * 34) - 17;
                    p.animate([
                        { opacity: 1, transform: 'translate(0,0) scale(1)' },
                        { opacity: 0, transform: `translate(${dx}px, ${dy}px) scale(0.25)` },
                    ], { duration: 460 + Math.random() * 320, easing: 'cubic-bezier(.2,.7,.4,1)' })
                        .finished.then(() => p.remove()).catch(() => p.remove());
                }
                requestAnimationFrame(semer);
            };
            requestAnimationFrame(semer);
        },

        // 🔊 LE SON DE LA MONTEE — synthetise, pas un fichier.
        //
        // ⚠️ ET C EST UN CHOIX, pas un pis-aller. Un mp3 aurait une duree
        // FIXE, la ou la barre, elle, monte pendant exactement 1,3 s puis se
        // pose : il aurait fallu le couper au milieu ou le laisser trainer
        // apres l arret. Ici le son est bati a la duree qu on lui donne, et
        // les trois couches suivent la meme course que la gerbe.
        //
        // Trois couches, et chacune fait une chose :
        //   1. une tenue qui MONTE — c est la progression elle-meme ;
        //   2. un souffle filtre qui s ouvre — c est la matiere, le grain ;
        //   3. des grains aigus semes au hasard — ce sont les etincelles.
        // Puis deux notes a l arrivee, pour que l arret se dise.
        //
        // ⚠️ `soundMuted` ET `soundVolume` sont respectes comme pour les
        // `<audio>` : un son qui ignore le reglage du joueur est un son qu il
        // coupe en fermant l onglet.
        jouerSonJauge(duree) {
            if (this.soundMuted) return;
            const vol = Math.max(0, Math.min(1, (this.soundVolume || 0) / 100));
            if (!vol) return;
            const ctx = this._contexteAudio();
            if (!ctx) return;
            // ⚠️ Un contexte encore suspendu a l appel a son horloge ARRETEE :
            // tout ce qui suit serait programme sur un temps qui ne court pas,
            // et la montee partirait en retard ou pas du tout. On attend donc
            // la reprise, une seule fois, avant de poser quoi que ce soit.
            if (ctx.state !== 'running' && !this._jaugeAttend) {
                this._jaugeAttend = true;
                ctx.resume().then(() => { this._jaugeAttend = false; this.jouerSonJauge(duree); })
                    .catch(() => { this._jaugeAttend = false; });
                return;
            }

            const t = ctx.currentTime + 0.02;
            const d = Math.max(0.2, duree / 1000);

            // La sortie commune : un seul endroit ou regler le niveau, et un
            // seul a couper si la ceremonie se ferme en cours de route.
            const sortie = ctx.createGain();
            // 0,17 au depart : a mi-volume la tenue culminait vers 0,02,
            // c est-a-dire sous le bruit de fond d une piece. Signale par Adem.
            sortie.gain.value = 0.45 * vol;
            sortie.connect(ctx.destination);
            this._sonJauge = sortie;

            // ── 1. La tenue qui monte ────────────────────────────
            // ⚠️ `exponentialRampToValueAtTime` et non `linear` : l oreille
            // entend les hauteurs en rapports, pas en ecarts. Une rampe
            // lineaire semble ralentir vers la fin, exactement quand la
            // barre, elle, ralentit deja.
            const o = ctx.createOscillator();
            o.type = 'triangle';
            o.frequency.setValueAtTime(330, t);
            o.frequency.exponentialRampToValueAtTime(1150, t + d);
            const go = ctx.createGain();
            go.gain.setValueAtTime(0.0001, t);
            go.gain.exponentialRampToValueAtTime(0.28, t + 0.14);
            go.gain.exponentialRampToValueAtTime(0.0001, t + d + 0.14);
            o.connect(go).connect(sortie);
            o.start(t); o.stop(t + d + 0.2);

            // ── 2. Le souffle qui s ouvre ────────────────────────
            const n = ctx.createBufferSource();
            n.buffer = this._bruitBlanc(ctx);
            n.loop = true;
            const bp = ctx.createBiquadFilter();
            bp.type = 'bandpass';
            bp.Q.value = 1.4;
            bp.frequency.setValueAtTime(700, t);
            bp.frequency.exponentialRampToValueAtTime(4200, t + d);
            const gn = ctx.createGain();
            gn.gain.setValueAtTime(0.0001, t);
            gn.gain.exponentialRampToValueAtTime(0.1, t + 0.2);
            gn.gain.exponentialRampToValueAtTime(0.0001, t + d + 0.1);
            n.connect(bp).connect(gn).connect(sortie);
            n.start(t); n.stop(t + d + 0.15);

            // ── 3. Les grains, semes comme les etincelles ────────
            // Leur hauteur MONTE avec la barre : des grains a hauteur fixe
            // sonnent comme un compteur, pas comme une progression.
            const grains = Math.round(d * 14);
            for (let i = 0; i < grains; i++) {
                const q = (i + Math.random()) / grains;
                const tg = t + q * d;
                const g = ctx.createOscillator();
                g.type = 'sine';
                g.frequency.value = 1500 + q * 2600 + Math.random() * 600;
                const gg = ctx.createGain();
                gg.gain.setValueAtTime(0.0001, tg);
                gg.gain.exponentialRampToValueAtTime(0.085 + Math.random() * 0.05, tg + 0.008);
                gg.gain.exponentialRampToValueAtTime(0.0001, tg + 0.09);
                g.connect(gg).connect(sortie);
                g.start(tg); g.stop(tg + 0.1);
            }

            // ── 4. L arrivee ─────────────────────────────────────
            // Deux notes, une quinte : c est ce qui fait entendre « c est
            // fini » plutot que « ca s arrete ».
            [[0, 1320], [0.085, 1976]].forEach(([retard, hz]) => {
                const a = ctx.createOscillator();
                a.type = 'sine';
                a.frequency.value = hz;
                const ga = ctx.createGain();
                const ta = t + d + retard;
                ga.gain.setValueAtTime(0.0001, ta);
                ga.gain.exponentialRampToValueAtTime(0.2, ta + 0.012);
                ga.gain.exponentialRampToValueAtTime(0.0001, ta + 0.42);
                a.connect(ga).connect(sortie);
                a.start(ta); a.stop(ta + 0.45);
            });
        },

        // ⚠️ UN SEUL CONTEXTE POUR TOUTE LA PAGE. Les navigateurs en
        // plafonnent le nombre, et un contexte par ceremonie finirait par
        // rendre la page muette sans un mot d explication.
        // ⚠️ Et on le REVEILLE : ouvert avant le premier geste du joueur, il
        // naît « suspended » et tout ce qu on y joue part dans le vide.
        _contexteAudio() {
            // ⚠️ D abord le contexte de son.js : il est ouvert au premier signe
            // de vie et deja chaud. Le notre naissait A LA FIN de la partie,
            // donc froid et suspendu au moment precis ou la jauge monte.
            try {
                const c = (typeof Son !== 'undefined' && Son.contexte) ? Son.contexte() : null;
                if (c) { if (c.state === 'suspended') c.resume().catch(() => {}); return c; }
            } catch (e) {}
            const AC = window.AudioContext || window.webkitAudioContext;
            if (!AC) return null;
            if (!this._actx) {
                try { this._actx = new AC(); } catch (e) { return null; }
            }
            if (this._actx.state === 'suspended') this._actx.resume().catch(() => {});
            return this._actx;
        },

        // Une seconde de bruit, fabriquee une fois et resservie.
        _bruitBlanc(ctx) {
            if (this._bruit) return this._bruit;
            const b = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
            const d = b.getChannelData(0);
            for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
            this._bruit = b;
            return b;
        },

        // Coupe le son en cours — en 80 ms, jamais net : une coupure franche
        // fait un « clac » audible, c est le bruit du signal qui tombe a zero
        // d un echantillon a l autre.
        couperSonJauge() {
            const s = this._sonJauge;
            if (!s) return;
            this._sonJauge = null;
            try {
                const ctx = this._actx;
                s.gain.cancelScheduledValues(ctx.currentTime);
                s.gain.setValueAtTime(s.gain.value, ctx.currentTime);
                s.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.08);
            } catch (e) { /* contexte deja ferme */ }
        },

        // 🖥️ Le navigateur dessine-t-il au processeur ?
        //
        // ⚠️ ON LIT LA CLASSE, on ne refait pas la detection. Elle est posee
        // par le script du `<head>` de home.html, qui a deux moyens de
        // conclure dont un differe d une seconde ; refaire le test ici
        // donnerait une autre reponse que le CSS, et l on aurait un decor
        // allege avec des gerbes de particules par-dessus.
        _renduLogiciel() {
            try { return document.documentElement.classList.contains('rendu-logiciel'); }
            catch (e) { return false; }
        },

        // ⚠️ Le mouvement se coupe, l INFORMATION reste : qui demande moins
        // d animations voit la barre se poser a sa valeur, sans gerbe.
        //
        // ⚠️ LE RENDU LOGICIEL COMPTE AUSSI, et c est la seule chose qu il
        // partage avec le mouvement reduit : une gerbe de particules, c est
        // des dizaines d elements animes en meme temps. Le decor, lui, suit
        // des regles a part (`html.rendu-logiciel` dans home.css) — les deux
        // modes ne repondent pas a la meme question.
        _reduitLeMouvement() {
            if (this._renduLogiciel()) return true;
            try { return window.matchMedia('(prefers-reduced-motion: reduce)').matches; }
            catch (e) { return false; }
        },

        // Coupe la gerbe et balaie ce qui vole encore.
        couperEtincelles() {
            this._cerSp = (this._cerSp || 0) + 1;
            const piste = this.$refs.cerPiste;
            if (piste) piste.querySelectorAll('.v2-cer-sp').forEach((p) => p.remove());
        },

        // Pose a l ecran le rang `n` et le remplissage correspondant a `xp`.
        posterRang(n, xp) {
            const r = titrePourNiveau(n);
            const suivant = n + 1 <= TITRES_JOUEUR.length ? titrePourNiveau(n + 1) : null;
            this.cerRang = { nom: r.nom, couleur: r.couleur };
            this.cerSuivant = suivant ? suivant.nom : '—';
            this.cerSuivantCouleur = suivant ? suivant.couleur : '#6e6e7b';
            const base = xpCumulee(n);
            const prix = xpCumulee(n + 1) - base;
            this.cerDansRang = Math.max(0, Math.round(xp - base));
            this.cerParRang = prix;
            this.cerPart = this.partDeRang(n, xp);
        },

        // ⚠️ Un prix NUL veut dire « il n y a pas de rang apres », donc
        // DIVIN : la barre est PLEINE, pas vide. Rendre zero afficherait le
        // sommet de l echelle comme un depart.
        partDeRang(n, xp) {
            const base = xpCumulee(n);
            const prix = xpCumulee(n + 1) - base;
            if (!prix) return 100;
            return Math.min(100, Math.max(0, ((xp - base) / prix) * 100));
        },

        basculerRang() {
            // ⚠️ RETOUR A ZERO SANS TRANSITION. Avec, on verrait la jauge
            // REDESCENDRE sur toute sa longueur, ce qui raconte exactement
            // l inverse d une promotion.
            this.cerSansTransition = true;
            this.cerPart = 0;
            const cible = this._cerRangApres;
            this.$nextTick(() => {
                this.posterRang(cible, this._cerApres);
                this.cerDansRang = Math.max(0, Math.round(this._cerApres - xpCumulee(cible)));
                this.cerPart = 0;
                requestAnimationFrame(() => {
                    this.cerSansTransition = false;
                    this.cerPart = this.partDeRang(cible, this._cerApres);
                    // ✨ La SECONDE montee en a droit aussi. Sans elle, la
                    // gerbe accompagnait la course vers 100 % puis le nouveau
                    // rang se remplissait en silence — c est pourtant la
                    // moitie qu on regarde, celle d apres la promotion.
                    // ⚠️ `couperEtincelles` d abord : la gerbe de la
                    // premiere montee tourne peut-etre encore, et deux
                    // boucles sur la meme piste doubleraient la densite.
                    this.couperEtincelles();
                    this.semerEtincelles(1300);
                    // 🔊 ⚠️ Le son de la PREMIERE montee vient de poser ses
                    // deux notes d arrivee : on le coupe avant d en lancer un
                    // second, sinon les deux tenues se superposent et l on
                    // entend un accord au lieu d une progression.
                    this.couperSonJauge();
                    this.jouerSonJauge(1300);
                });
                this.$nextTick(() => this.jouerEclats());
                if (this.podium) this.podFracture();
            });
        },

        // ⚠️ L INCREMENTATION s arrete EXACTEMENT sur la valeur. Terminer a
        // « 399 » parce qu une image est tombee au mauvais moment est le
        // defaut classique de ce genre de compteur — et il ne se voit qu une
        // fois sur dix, donc jamais en mise au point.
        // `easeOutCubic` : elle demarre vite et finit en douceur, donc on lit
        // le resultat avant la fin ; une rampe lineaire donne l impression
        // d attendre un chargement.
        incrementer(champ, vers, duree) {
            const cible = Number(vers) || 0;
            const debut = performance.now();
            const pas = (t) => {
                if (!this.cerVisible) return;
                const x = Math.min(1, (t - debut) / duree);
                const e = 1 - Math.pow(1 - x, 3);
                this[champ] = Math.round(cible * e).toLocaleString('fr-FR');
                if (x < 1) requestAnimationFrame(pas);
                else this[champ] = cible.toLocaleString('fr-FR');
            };
            requestAnimationFrame(pas);
        },

        // 💥 Les eclats de la promotion — variante retenue au banc.
        //
        // ⚠️ VINGT-HUIT, pas deux cents. Une explosion en DOM de deux cents
        // particules fait tomber un telephone d entree de gamme a dix images
        // par seconde, et l effet qu on cherche tient dans la VITESSE et
        // l ecart des tailles, pas dans le nombre.
        //
        // ⚠️ ET PAR L API WEB ANIMATIONS, jamais par une classe CSS posee sur
        // un element que Vue redessine : il l emporterait en silence. C est
        // la lecon du clic sur une reponse du quiz.
        jouerEclats() {
            const feu = this.$refs.cerFeu;
            const titre = this.$refs.cerTitre;
            if (!feu || !titre) return;
            const rb = feu.getBoundingClientRect();
            const rt = titre.getBoundingClientRect();
            const cx = (rt.left + rt.right) / 2 - rb.left;
            const cy = (rt.top + rt.bottom) / 2 - rb.top;

            // Le titre encaisse le coup.
            titre.animate([
                { transform: 'scale(.82)', opacity: 0, filter: 'blur(6px)' },
                { transform: 'scale(1.06)', opacity: 1, filter: 'blur(0)', offset: 0.45 },
                { transform: 'scale(1)', opacity: 1, filter: 'blur(0)' },
            ], { duration: 620, easing: 'cubic-bezier(.16,.84,.3,1.1)' });

            // « Rang supérieur » arrive de plus haut, et son interlettrage se
            // RESSERRE en route : c est ce qui lui donne son elan sans qu il
            // bouge de place.
            const promu = this.$refs.cerPromu;
            if (promu) {
                promu.animate([
                    { opacity: 0, transform: 'translateY(-0.7rem)', letterSpacing: '0.9em' },
                    { opacity: 1, transform: 'none', letterSpacing: '0.44em' },
                ], { duration: 620, delay: 120, easing: 'cubic-bezier(.16,.84,.3,1)', fill: 'forwards' });
            }

            const flash = document.createElement('span');
            flash.className = 'v2-cer-flash';
            feu.appendChild(flash);
            flash.animate([{ opacity: 0 }, { opacity: 1, offset: 0.12 }, { opacity: 0 }],
                { duration: 520, easing: 'ease-out' })
                .finished.then(() => flash.remove()).catch(() => flash.remove());

            for (let i = 0; i < 28; i++) {
                const a = (Math.PI * 2 * i) / 28 + (Math.random() - 0.5) * 0.4;
                const d = 70 + Math.random() * 130;
                const t = 3 + Math.random() * 7;
                const p = document.createElement('i');
                p.className = 'v2-cer-p';
                p.style.width = t + 'px';
                p.style.height = (t * (0.4 + Math.random())) + 'px';
                p.style.background = Math.random() < 0.3 ? '#fff6d0' : '#FFD700';
                feu.appendChild(p);
                p.animate([
                    { transform: `translate(${cx}px, ${cy}px) scale(1) rotate(0deg)`, opacity: 1 },
                    {
                        transform: `translate(${cx + Math.cos(a) * d}px, ${cy + Math.sin(a) * d}px)`
                            + ` scale(.3) rotate(${180 + Math.random() * 360}deg)`,
                        opacity: 0,
                    },
                ], {
                    duration: 620 + Math.random() * 380,
                    easing: 'cubic-bezier(.12,.7,.3,1)',
                    fill: 'forwards',
                }).finished.then(() => p.remove()).catch(() => p.remove());
            }
        },

        // ⚠️ `cerVisible` passe a faux A LA FIN du fondu, pas avant : le
        // calque couvre « Rejouer » et « Retour », qui resteraient morts si
        // l on se contentait de le rendre transparent — l opacite ne retire
        // rien du flux des evenements.
        // ⚠️ ON N ENLEVE PAS `on`, ON AJOUTE `sort`. Retirer la classe
        // d entree rejouait l arrivee a l envers : le bloc redescendait en
        // glissant pendant 0,6 s. Ici le conteneur entier s eteint en 0,13 s
        // et les enfants gardent leur etat final — une image qui s efface.
        fermerCeremonie() {
            if (!this.cerVisible || this.cerSortie) return;
            this.cerSortie = true;
            this.oublierCeremonie();
            // ⚠️ `cerVisible` tombe A LA FIN, jamais au clic : le calque doit
            // avoir fini de s eteindre avant de disparaitre du gabarit, sinon
            // la zone saute au lieu de s effacer. Et 150 > 130, pour que la
            // transition soit finie et non coupee a mi-chemin.
            this._cerFin = setTimeout(() => {
                this.cerVisible = false;
                this.cerEntree = false;
                this.cerSortie = false;
            }, 150);
        },

        // Coupe tout ce qui est en attente. ⚠️ Sans ca, une promotion
        // programmee rallumerait des eclats sur un ecran qu on vient de
        // fermer, ou pire sur la partie suivante.
        oublierCeremonie() {
            clearTimeout(this._cerT); clearTimeout(this._cerT1);
            clearTimeout(this._cerT2); clearTimeout(this._cerFin);
            // ✨ Et la gerbe : une boucle laissee tourner continuerait de
            // semer sur une piste detachee du document.
            this.couperEtincelles();
            // 🔊 Et le son. Fermer l ecran pendant la montee laissait la
            // tenue finir sa course toute seule, sur un podium vide.
            this.couperSonJauge();
            this._cerT = null;
        },

        // Appelee quand on repart en partie ou qu on rentre a l accueil : la
        // recompense d une manche n a rien a faire sur la suivante.
        reinitCeremonie() {
            this.oublierCeremonie();
            this.cerVisible = false;
            this.cerEntree = false;
            // ⚠️ La classe de sortie aussi : une ceremonie fermee pendant que
            // la partie repart laisserait `sort` pose, et la SUIVANTE
            // s ouvrirait dans un calque deja eteint — invisible, sans qu un
            // seul message ne le dise.
            this.cerSortie = false;
            this.cerGain = null;
            this.cerPromu = false;
            this.cerPart = 0;
            this.gainInvite = null;
        },

        // L'écran de fin diffère d'un mode à l'autre : la fête, elle, est la même
        // ── La révélation d'un classement en liste ──
        // Elle monte de la dernière place vers la première, et le pas s'allonge
        // à l'approche du podium : les places de queue défilent, le vainqueur
        // se fait attendre. Le dernier pas découvre le rappel et les boutons.
        // Rush et Ascension la partagent — même geste, même attente.
        lancerRevelationListe(nombre, selecteur) {
            this.arreterRevealRush();
            this.endStep = 0;
            // Classement vide (tout le monde est parti) : rien a devoiler, mais les
            // boutons doivent rester atteignables.
            // Classement vide : il n y a rien a devoiler, mais la recompense
            // existe quand meme — on la programme tout de suite.
            if (!nombre) { this.endStep = 1; this.programmerCeremonie(); return; }

            let t = 450;
            for (let pas = 1; pas <= nombre; pas++) {
                const place = nombre - pas + 1;
                this._rushReveal.push(setTimeout(() => {
                    this.endStep = pas;
                    if (place === 1) this.$nextTick(() => this.celebrerVainqueur(selecteur));
                }, t));
                t += place <= 3 ? 950 : 700;
            }
            this._rushReveal.push(setTimeout(() => {
                this.endStep = nombre + 1;
                this.programmerCeremonie();
            }, t));
        },

        startRushReveal() {
            this.lancerRevelationListe(this.rushPlaces.length, '.rush-fin');
        },

        // La place dévoilée au pas « n - i » : le dernier d'abord, le premier
        // en dernier. Même geste que Rush, Collect et Ascension.
        chEndSlot(i) {
            return this.chPodium.length - i;
        },
        startChoiceReveal() {
            this.lancerRevelationListe(this.chPodium.length, '.chx-fin');
        },

        colEndSlot(i) {
            return this.colClassement.length - i;
        },
        startCollectReveal() {
            this.lancerRevelationListe(this.colClassement.length, '.col-fin');
        },
        startAscReveal() {
            this.lancerRevelationListe(this.ascPlaces.length, '.asc-fin');
        },

        arreterRevealRush() {
            (this._rushReveal || []).forEach(clearTimeout);
            this._rushReveal = [];
        },

        // La place dévoilée au pas « n - i » : le dernier d'abord, le premier en dernier
        rushEndSlot(i) {
            return this.rushPlaces.length - i;
        },

        ascEndSlot(i) {
            return this.ascPlaces.length - i;
        },

        // 🌊 Même mécanique que Rush et Ascension : la révélation monte de la
        // dernière place vers la première, donc le créneau d'une ligne est son
        // rang compté depuis le bas.
        diveEndSlot(i) {
            return this.divePlaces.length - i;
        },

        // ── 🗺️ Le plateau de Codanime, rouvert depuis le podium ──
        //
        // ⚠️ UN BOUTON « VOIR LE PLATEAU » A DÉJÀ VÉCU ICI, ET IL AVAIT ÉTÉ
        // RETIRÉ. Le motif tenait en une phrase : « le plateau reste à
        // l'écran deux secondes après la dernière carte puis s'efface, on
        // l'a déjà sous les yeux au bon moment, et un bouton qui le rappelle
        // au milieu du classement n'ajoute qu'un troisième choix là où il en
        // faut deux. »
        // Ce qui a changé, et pourquoi il revient (demandé le 30 nov. 2026) :
        //   • deux secondes suffisent à voir la couleur des cartes, pas à
        //     RELIRE le plateau — qui était l'assassin, ce qu'on a laissé à
        //     l'autre camp, le passant qui a coûté le tour ;
        //   • et ce n'est plus un troisième choix : il a sa propre ligne,
        //     au-dessus de « Rejouer » et « Retour », comme la relecture de
        //     la tour d'Ascension. Les deux sorties restent deux.
        ouvrirPlateauFin() {
            if (!this.codPlateauFin.length) return;
            this.cod.revoirPlateau = true;
        },

        fermerPlateauFin() {
            this.cod.revoirPlateau = false;
        },

        // ── 📖 La relecture de la tour ──
        ouvrirRelecture() {
            if (!(this.asc.relEtages || []).length) return;
            this.asc.relOuverte = true;
            // ⚠️ ON OUVRE SUR UN RATÉ, DÉPLIÉ : c'est la réponse qu'on vient
            // chercher, et la faire dénicher dans quinze paliers repliés
            // transformait un réflexe en corvée. Sans aucun raté, rien ne
            // s'ouvre — il n'y a pas de dette.
            //
            // ⚠️ ET C'EST LE PLUS HAUT, pas le premier de la montée. La tour
            // se lit du sommet vers le sol : le raté le plus haut est celui
            // que l'œil rencontre en premier, et il touche presque toujours
            // le repère d'arrêt. Ouvrir celui du bas, c'était déplier un
            // panneau à six écrans de là — mesuré, on ne le voyait pas.
            const res = this.asc.relResultats || {};
            let haut = -1;
            (this.asc.relEtages || []).forEach((e, k) => { if (res[k] === false) haut = k; });
            this.asc.relOuvert = haut < 0 ? null : haut + 1;
            this.$nextTick(() => this.cadrerRelecture());
        },

        // On arrive sur SA PROPRE montée, pas sur six paliers gris. Le repère
        // d'arrêt vient se poser en haut de la fenêtre : au-dessus, ce qu'on
        // n'a jamais vu et qu'on ira chercher en remontant ; en dessous, tout
        // ce qu'on a grimpé.
        // ⚠️ Par `getBoundingClientRect` et non `offsetTop` : le palier a pour
        // parent positionné `.asc-rel-tour`, pas la zone qui défile, et
        // `offsetTop` aurait compté depuis la mauvaise origine.
        cadrerRelecture() {
            const zone = document.querySelector('.asc-rel-defile');
            if (!zone) return;
            const cible = zone.querySelector('.asc-rel-palier.arret')
                || zone.querySelector('.asc-rel-palier.ouvert');
            if (!cible) return;
            zone.scrollTop += cible.getBoundingClientRect().top - zone.getBoundingClientRect().top - 14;
        },

        fermerRelecture() {
            this.asc.relOuverte = false;
        },

        // L'aperçu d'un palier replié : assez pour reconnaître l'étage, pas
        // assez pour se passer de l'ouvrir.
        // ⚠️ La Liaison se compte au lieu de s'énumérer — cinq paires font
        // dix noms, et la ligne devenait deux fois plus longue que les
        // autres pour dire la même chose.
        apercuPalier(p) {
            const r = (p && p.reponses) || [];
            if (!r.length) return '';
            if (p.type === 'match') return r.length + (r.length > 1 ? ' paires' : ' paire');
            if (r.length === 1) return r[0].t;
            const debut = r.slice(0, 3).map(x => x.t).join(' · ');
            return r.length > 3 ? debut + ' · +' + (r.length - 3) : debut;
        },

        // Un palier à la fois : deux ouverts, et la tour ne tient plus dans
        // l'écran — on perdrait le repère de hauteur qui fait tout le sens
        // de cette vue.
        basculerPalier(n) {
            this.asc.relOuvert = (this.asc.relOuvert === n) ? null : n;
        },

        // Le filtre efface le palier déplié s'il n'est plus dans la liste :
        // sinon on rouvrait un panneau vide en revenant à « tout ».
        basculerRelRates() {
            this.asc.relRatesSeuls = !this.asc.relRatesSeuls;
            if (this.asc.relRatesSeuls && this.asc.relOuvert !== null) {
                const res = this.asc.relResultats || {};
                if (res[this.asc.relOuvert - 1] !== false) this.asc.relOuvert = null;
            }
        },

        celebrerVainqueur(selecteur = '.v2-end') {
            const zone = document.querySelector(selecteur);
            if (!zone) return;

            const eclat = document.createElement('span');
            eclat.className = 'v2-end-eclat';
            zone.appendChild(eclat);
            setTimeout(() => eclat.remove(), 1100);

            const couleurs = ['#FFD700', '#FF8C00', '#ffffff', '#7fb4ff', '#6ee7b7', '#d8b4fe'];
            const nb = window.innerWidth < 768 ? 45 : 80;
            for (let i = 0; i < nb; i++) {
                const c = document.createElement('span');
                c.className = 'v2-end-confetti';
                c.style.left = (Math.random() * 100) + '%';
                c.style.background = couleurs[(Math.random() * couleurs.length) | 0];
                c.style.setProperty('--dx', ((Math.random() - 0.5) * 14) + 'rem');
                c.style.setProperty('--rot', ((Math.random() - 0.5) * 1200) + 'deg');
                c.style.setProperty('--d', (1.7 + Math.random() * 1.5).toFixed(2) + 's');
                c.style.animationDelay = (Math.random() * 0.5).toFixed(2) + 's';
                if (Math.random() > 0.6) { c.style.width = '0.5rem'; c.style.height = '0.5rem'; c.style.borderRadius = '50%'; }
                zone.appendChild(c);
                setTimeout(() => c.remove(), 3800);
            }
        },

        // ── Un seul onglet actif ──
        // Le serveur n'accepte qu'une socket par joueur : un second onglet ferait
        // tomber le premier, qui se reconnecterait et ferait tomber le second.
        // On tranche donc côté client : un onglet joue, les autres attendent.
        async initTabGuard() {
            if (typeof BroadcastChannel === 'undefined') return;
            this._tabId = Math.random().toString(36).slice(2);
            this._canal = new BroadcastChannel('shonenmaster');

            this._canal.onmessage = (e) => {
                const m = e.data || {};
                if (m.de === this._tabId) return;

                // Un nouvel onglet se signale : si on tient la partie, on le lui dit
                if (m.type === 'bonjour' && !this.tabConflict) {
                    this._canal.postMessage({ type: 'occupe', de: this._tabId });
                }
                // Quelqu'un d'autre tient déjà la partie : on se met en retrait
                if (m.type === 'occupe') { this._libre = false; if (!this.tabConflict) this.cederOnglet(); }
                // L'onglet actif se ferme : on regarde s'il reste quelqu'un
                if (m.type === 'depart' && this.tabConflict) this.reprendreSiLibre();
            };

            // En partant, l'onglet actif libère la place pour ceux qui attendent
            window.addEventListener('pagehide', () => {
                if (!this.tabConflict && this._canal) {
                    this._canal.postMessage({ type: 'depart', de: this._tabId });
                }
            });

            // ⚠️⚠️ UN DOCUMENT RESTAURÉ DEPUIS LE BFCACHE DOIT SE REPRÉSENTER.
            // `pageshow` avec `persisted` veut dire que la page revient du
            // cache avant/arrière : elle n'a PAS rejoué `initTabGuard`, elle
            // a toujours son `_tabId`, et elle a déjà envoyé son `depart` en
            // partant. Sans ce rappel, elle se croit active et répond
            // « occupé » à l'onglet qu'on est vraiment en train de regarder.
            window.addEventListener('pageshow', (ev) => {
                if (!ev.persisted || !this._canal) return;
                this._libre = true;
                this._canal.postMessage({ type: 'bonjour', de: this._tabId });
            });

            this._canal.postMessage({ type: 'bonjour', de: this._tabId });
            // Court délai d'écoute : s'il y a déjà un onglet actif, il répond ici
            await new Promise(r => setTimeout(r, 220));
            // Personne n'a répondu : la place est à nous, et le compteur de
            // reprises repart à zéro. Sans cette remise à zéro, deux conflits
            // séparés dans la même session d'onglet auraient partagé le même
            // budget de deux rechargements.
            if (!this.tabConflict) {
                try { sessionStorage.removeItem('sm-reprise'); } catch (e) { /* nav. privée */ }
            }
        },

        cederOnglet() {
            this.tabConflict = true;
            // Le serveur ne voit qu'une socket par joueur : ni doublon, ni
            // va-et-vient entre deux onglets qui se reprennent l'entrée.
            if (this.socket && this.socket.connected) this.socket.disconnect();
            this.sonderOnglet();
        },

        // ════════════════════════════════════════════════════════════════
        // ⚠️⚠️ ON REDEMANDE, AU LIEU D'ATTENDRE UN SIGNAL QUI PEUT NE JAMAIS
        // VENIR. C'est le défaut qui bloquait des joueurs pour de bon.
        // ════════════════════════════════════════════════════════════════
        // L'onglet qui cède ne reprenait la main que sur un message
        // « depart », envoyé par l'autre dans son `pagehide`. Or cet envoi
        // n'arrive pas toujours : sur téléphone, un document peut être gelé
        // dans le cache avant/arrière ou purgé par manque de mémoire sans
        // qu'aucun gestionnaire ne tourne. Et il y a pire, parce que c'est le
        // cas courant : en changeant vite de page, le document qu'on quitte
        // n'est pas encore démonté quand le suivant s'annonce — il répond
        // « occupé » au nom d'un onglet qui n'existe déjà plus. Le nouveau
        // cédait, l'ancien mourait sans un mot, et personne ne reprenait
        // jamais la place.
        //
        // Signalé le 30 nov. 2026 : « déjà ouvert ailleurs » avec un seul
        // onglet, qui RESTE après rafraîchissement — chaque rechargement
        // rejouait la même course avec le document précédent — et que seule
        // la fermeture de l'onglet guérissait, parce qu'elle seule détruisait
        // l'autre document.
        //
        // La sonde renverse la charge de la preuve : au lieu de croire
        // l'autre vivant jusqu'à ce qu'il annonce sa mort, on lui redemande.
        // Un document gelé ou mort ne répond pas, et la place se libère toute
        // seule en quelques secondes. Deux VRAIS onglets, eux, se répondent :
        // le comportement voulu ne change pas d'un pouce.
        sonderOnglet() {
            clearInterval(this._sonde);
            this._sonde = setInterval(() => {
                if (!this.tabConflict) { clearInterval(this._sonde); this._sonde = null; return; }
                this.reprendreSiLibre();
            }, 2500);
        },

        // L'autre onglet s'est fermé : si plus personne ne répond, on recharge.
        // Un rechargement complet vaut mieux qu'une reprise à chaud — l'état
        // repart propre, sans reconnexion partielle à rattraper.
        reprendreSiLibre() {
            this._libre = true;
            this._canal.postMessage({ type: 'bonjour', de: this._tabId });
            clearTimeout(this._timerLibre);
            this._timerLibre = setTimeout(() => {
                if (!this._libre) return;          // quelqu'un a répondu : il tient la place

                // ⚠️ DEUX RECHARGEMENTS AU PLUS, et le compte vit dans
                // `sessionStorage` PARCE QU'IL DOIT SURVIVRE AU
                // RECHARGEMENT — c'est tout son objet. Sans ce frein, la
                // sonde pouvait devenir une boucle : chaque rechargement
                // crée un document de plus, qui peut à son tour répondre
                // « occupé » au suivant pendant son démontage. Au troisième
                // essai on cesse de recharger et on reprend la place SUR
                // PLACE, ce qui est moins propre mais toujours mieux qu'une
                // page qui se recharge sans fin sous les yeux du joueur.
                let n = 0;
                try { n = parseInt(sessionStorage.getItem('sm-reprise') || '0', 10) || 0; } catch (e) { /* nav. privée */ }
                if (n >= 2) {
                    clearInterval(this._sonde);
                    this._sonde = null;
                    this.tabConflict = false;
                    if (this.socket && !this.socket.connected) this.socket.connect();
                    return;
                }
                try { sessionStorage.setItem('sm-reprise', String(n + 1)); } catch (e) { /* nav. privée */ }
                window.location.reload();
            }, 400);
        },

        marquerCalque(ouvert) {
            document.body.classList.toggle('v2-sheet-open', !!ouvert);
        },

        // Les cœurs rejoignent le panel au lieu de le précéder.
        // ⚠️ Le retard se cale sur la FIN de .v2q-enter-active, pas sur son début :
        // l animation attend 0,3 s puis court 0,62 s, le panel n est donc posé qu à
        // 920 ms. À 800 ms ça partait pendant que la question bougeait encore.
        //
        // ⚠️ Et ce retard-là ne vaut QUE pour la PREMIÈRE question : le garde
        // ci-dessous coupe court ensuite, à dessein — les cœurs ne doivent pas
        // clignoter à chaque question. Les jetons de bonus, eux, se démontent
        // vraiment entre deux (sur `showResults`) : leur retard est séparé, il
        // vit dans le gestionnaire de `new-question`.
        revealQuestionChrome() {
            if (this.questionShown) return;
            clearTimeout(this._chromeTimer);
            this._chromeTimer = setTimeout(() => { this.questionShown = true; }, 950);
        },

        // L'anneau se trace d'un trait à l'ouverture de la feuille
        sweepRing() {
            cancelAnimationFrame(this._ringRaf);
            this.ringSweep = 0;
            const debut = performance.now();
            const duree = 650;
            const pas = (t) => {
                const p = Math.min(1, (t - debut) / duree);
                this.ringSweep = 1 - Math.pow(1 - p, 3);   // sortie douce
                if (p < 1) this._ringRaf = requestAnimationFrame(pas);
            };
            this._ringRaf = requestAnimationFrame(pas);
        },

        // Les barres de camp se remplissent pendant que les scores grimpent
        remplirCamps(nouveaux) {
            cancelAnimationFrame(this._campsRaf);
            this.campsAvant = { ...this.teamScores };
            this.teamScores = { 1: nouveaux[1] || 0, 2: nouveaux[2] || 0 };
            this.campsProg = 0;
            const debut = performance.now();
            const duree = 700;
            const pas = (t) => {
                const p = Math.min(1, (t - debut) / duree);
                this.campsProg = 1 - Math.pow(1 - p, 3);   // sortie douce
                if (p < 1) this._campsRaf = requestAnimationFrame(pas);
            };
            this._campsRaf = requestAnimationFrame(pas);
        },

        openQuestionStats() {
            this.showQuestionStats = true;
            this.$nextTick(() => this.sweepRing());
        },

        // Le repère de la réponse choisie : la couleur suffit, le libellé serait trop long
        answerIndexOf(p) {
            if (!p || !p.selectedAnswer || !this.currentQuestion) return -1;
            return this.currentQuestion.answers.indexOf(p.selectedAnswer);
        },

        tagSymbol(p) {
            const i = this.answerIndexOf(p);
            return i === -1 ? '×' : this.answerMarks[i];
        },

        tagClass(p) {
            const i = this.answerIndexOf(p);
            if (i === -1) return 'afk';
            return ['m' + i, this.questionResults.correctAnswer === i + 1 ? 'juste' : ''];
        },

        // Ce qu'un joueur a répondu, en clair. « Sans réponse » plutôt qu'un
        // blanc : à l'hôte, le silence d'un joueur est une information.
        repTexte(p) {
            return (p && p.selectedAnswer) || 'Sans réponse';
        },

        // L'effectif d'un camp, pour l'hôte seul : il arbitre, il peut tout
        // voir. ⚠️ Les ÉLIMINÉS restent dans la liste — à cinq camps, savoir
        // qui a sauté vaut autant que le score du camp, et une liste qui se
        // vide ne dit plus rien de ce qui s'est passé. Le serveur les envoie
        // déjà : `playersDetails` parcourt `gameState.players` en entier, un
        // joueur à zéro vie y figure encore.
        crewDuCamp(team) {
            const parPoints = this.gameMode === 'points';
            return (this.questionResults.players || [])
                .filter(p => (p.team || 0) === team)
                .sort((a, b) => parPoints
                    ? (b.points || 0) - (a.points || 0)
                    : (b.lives || 0) - (a.lives || 0) || (b.correctAnswers || 0) - (a.correctAnswers || 0));
        },

        // ⚠️ Le clic ne sert QUE là où il n'y a pas de survol. Sur ordinateur
        // le cadre s'ouvre déjà au survol et reste tant que la souris est
        // dessus : y ajouter une bascule au clic donnait deux états pour un
        // seul geste — on cliquait sans le vouloir en visant l'icône, et le
        // cadre restait accroché après le départ de la souris.
        basculerCrew(team) {
            if (window.matchMedia && window.matchMedia('(hover: hover)').matches) return;
            this.crewVu = this.crewVu === team ? null : team;
        },

        // ⚠️ De quel côté s'ouvre le cadre. À droite par défaut — c'est là
        // qu'on regarde après avoir visé l'icône — mais le panneau est collé
        // au bord droit de l'écran : sur un écran juste assez large, le cadre
        // sortirait. On MESURE la place au moment d'y entrer, et on bascule à
        // gauche s'il n'y en a pas. Une largeur fixe ne pouvait pas décider,
        // le panneau se déplace avec la fenêtre.
        placerCrew(evt) {
            const pick = evt && evt.currentTarget;
            const cadre = pick && pick.querySelector('.v2q-crew');
            if (!cadre) return;
            const i = pick.getBoundingClientRect();
            const large = cadre.getBoundingClientRect().width || 0;
            const marge = 12;
            this.crewCote = (i.right + 10 + large + marge <= window.innerWidth) ? 'droite' : 'gauche';
        },


        formatScore(n) {
            return (n || 0).toLocaleString('fr-FR');
        },

        // Part des joueurs ayant choisi cette réponse (affichée aux résultats)
        answerPercent(n) {
            const total = Object.values(this.answerCounts).reduce((s, v) => s + v, 0);
            if (!total) return 0;
            return Math.round(((this.answerCounts[n] || 0) / total) * 100);
        },

        async hostNextQuestion() {
            if (this.nextQuestionBusy) return;
            this.nextQuestionBusy = true;
            this.hostError = '';

            // La question sort dès le clic : sans ça on attendrait l'aller-retour
            // serveur et la requête Supabase avant de voir quoi que ce soit bouger.
            const sortante = this.currentQuestion;
            const resultatsSortants = this.showResults;
            this.currentQuestion = null;
            this.showResults = false;

            try {
                const res = await this.hostFetch('/admin/next-question', { method: 'POST' });
                const data = await res.json();
                if (data.error) {
                    this.hostError = data.error;
                    // Refus du serveur : on remet la question en place
                    this.currentQuestion = sortante;
                    this.showResults = resultatsSortants;
                }
            } catch (e) {
                this.hostError = 'Erreur de connexion';
                this.currentQuestion = sortante;
                this.showResults = resultatsSortants;
            } finally {
                setTimeout(() => { this.nextQuestionBusy = false; }, 600);
            }
        },

        // L'anneau autour du bouton se vide pendant l'attente : sans lui, l'hôte
        // ne sait pas si le mode auto a pris ni quand la question arrive.
        lancerCompteAuto() {
            cancelAnimationFrame(this._autoRaf);
            const duree = this.autoDelai || 5000;
            const debut = performance.now();
            const pas = (t) => {
                const reste = 1 - (t - debut) / duree;
                this.autoCompte = Math.max(0, reste);
                if (reste > 0) this._autoRaf = requestAnimationFrame(pas);
            };
            this._autoRaf = requestAnimationFrame(pas);
        },

        arreterCompteAuto() {
            cancelAnimationFrame(this._autoRaf);
            this.autoCompte = 0;
        },

        async hostToggleAuto() {
            this.hostError = '';
            try {
                const res = await this.hostFetch('/admin/toggle-auto-mode', { method: 'POST' });
                const data = await res.json();
                if (data.autoMode !== undefined) this.autoMode = data.autoMode;
                if (data.autoDelai) this.autoDelai = data.autoDelai;
                if (!this.autoMode) this.arreterCompteAuto();

                // Le serveur arme l'enchaînement à la révélation d'une question.
                // Activé pendant les résultats — le moment naturel — il n'avait
                // donc rien à armer et restait inerte jusqu'à la question suivante,
                // qui n'arrivait jamais. On l'amorce ici.
                if (this.autoMode && this.showResults) {
                    await this.hostFetch('/admin/trigger-auto-next', { method: 'POST' });
                    this.lancerCompteAuto();
                }
            } catch (e) {
                this.hostError = 'Erreur de connexion';
            }
        },

        // Quitter un salon en pleine partie laissait chaque mode tourner dans
        // son coin : les minuteries du client continuaient de battre, et l'écran
        // d'accueil recevait encore les messages de la partie. On entendait le
        // pas d'un étage franchi longtemps après être parti. Tout s'arrête ici,
        // quel que soit le mode qu'on quitte — les deux chemins de sortie, celui
        // du joueur et celui de l'hôte, y passent.
        arreterLesModes() {
            this.arreterChronoAsc();
            this.arreterChronoRush();
            this.arreterRevealRush();
            for (const t of ['_ascDecompteT', '_ascBloqueT', '_ascJokerT',
                             '_ascOrdreT', '_ascFauxT', '_ascRetard', '_rushIntroA']) {
                clearTimeout(this[t]);
                this[t] = null;
            }
            if (this._ascFilRaf) { cancelAnimationFrame(this._ascFilRaf); this._ascFilRaf = null; }

            Object.assign(this.asc, {
                enCours: false, decompte: 0, etage: 0, data: null, progres: [],
                fini: false, reste: 0, tour: false, styleJauge: {},
            });
            Object.assign(this.rush, {
                portrait: null, texte: '', serie: 0, record: 0,
                classement: [], fini: false, flash: null, reste: 0, intro: null,
            });
            this.bombanime.active = false;
            this.bombanime.playersData = [];
            this.endStep = 0;
        },

        leaveRoom() {
            if (this.socket) {
                this.socket.emit('leave-lobby', { playerId: this.playerId, username: this.username });
            }
            this.hasJoined = false;
            this.selectedTeam = null;
            this.roomCode = null;

            // Partir en pleine partie laissait l'écran de jeu à l'affiche, figé :
            // on démonte tout ce que game-deactivated démonterait.
            this.colOublier();
            this.gameInProgress = false;
            this.gameStartedOnServer = false;
            this.gameEnded = false;
            this.currentQuestion = null;
            this.currentQuestionNumber = 0;
            this.selectedAnswer = null;
            this.hasAnswered = false;
            this.showResults = false;
            this.questionShown = false;
            this.showTopSheet = false;
            this.showQuestionStats = false;
            this.stopTimer();
            this.nettoyerClicReponse();
            this.resetComboSystem();
            this.arreterLesModes();
            document.body.classList.remove('game-active');
            localStorage.removeItem('hasJoinedLobby');
            localStorage.removeItem('lobbyPlayerId');
            localStorage.removeItem('selectedTeam');
            localStorage.removeItem('roomCode');
            this.homeScreen = 'hub';
            this.loadHomeStats();
        },

        hostKick(playerId) {
            if (!this.socket) return;
            const cible = this.lobbyPlayers.find(p => p.playerId === playerId);
            this.socket.emit('kick-player', { playerId, username: cible ? cible.username : undefined, hostToken: this.hostToken });
        },

        // Premier clic : on arme. Second : on exclut.
        //
        // ⚠️ Deux clics plutôt qu une modale. La pastille de camp est POSÉE SUR
        // la vignette : en la visant un peu court, l hôte cliquait la vignette
        // et excluait quelqu un qu il voulait seulement changer d équipe. Mais
        // une fenêtre de confirmation déplace le regard et le geste ailleurs à
        // l écran, pour un salon qu on remplit vite — l armement se fait sur
        // place, là où le doigt est déjà.
        //
        // ⚠️ Et elle se DÉSARME seule au bout de trois secondes. Une vignette
        // qui resterait rouge indéfiniment deviendrait un piège de plus : on
        // la croirait simplement en surbrillance et le clic suivant tuerait.
        // ════════════════════════════════════════════════════
        // 🃏 LA CARTE DU JOUEUR, au survol d un pseudo en salon
        // ════════════════════════════════════════════════════
        //
        // ⚠️ QUATRE CONDITIONS, ET CHACUNE EST UNE DECISION.
        // 1. ORDINATEUR SEULEMENT : sur telephone il n y a ni survol ni place
        //    a droite, et un appui entrerait en conflit avec le clic qui
        //    exclut un joueur.
        // 2. RIEN POUR UN INVITE : il n a ni xp, ni rang, ni partie
        //    enregistree. Une carte vide dirait seulement qu il manque
        //    quelque chose.
        // 3. RIEN POUR UN BOT, pour la meme raison, en plus evident.
        // 4. UN RETARD DE 70 ms : le curseur traverse une liste de huit
        //    pseudos en deux secondes. Sans aucun retard, on allume huit
        //    cartes et huit requetes pour un geste qui n en voulait aucune.
        //    ⚠️ IL ETAIT A 180 ms, ET CA SE SENTAIT : ajoute aux 180 ms de
        //    l animation d entree, la carte mettait plus d un tiers de
        //    seconde a paraitre sur un pseudo qu on voulait vraiment lire.
        //    70 ms filtrent encore un balayage — on ne reste pas 70 ms sur un
        //    nom qu on traverse — sans se faire attendre.
        survolerCarte(p) {
            // ⏸️ SUSPENDUE (Adem, 7 déc. 2026) : la carte au survol est masquée
            // le temps de la repenser. Tout le reste est intact — retirer ce
            // drapeau la rallume, sans rien d'autre à toucher.
            if (CARTE_AU_SURVOL_SUSPENDUE) return;
            if (this.isMobile || !p || p.estBot) return;
            if (p.playerId === this.carteId) return;
            clearTimeout(this._carteTimer);
            // ⚠️ L INVITE A SA CARTE, ET ELLE NE DEMANDE RIEN AU SERVEUR. On
            // avait d abord decide de ne rien ouvrir pour lui — c etait juste
            // pour une carte VIDE, pleine de blancs a la place des chiffres.
            // Celle-ci REPOND : « il n y a rien a savoir » est une
            // information exacte sur quelqu un qui n a pas de compte, et son
            // avatar suffit a dire qu il y a bien quelqu un derriere.
            // ⚠️ Et elle sort du salon, pas de la base : `avatarUrl` et
            // `username` sont deja diffuses. Une requete pour s entendre
            // repondre « inconnu » serait un aller-retour pour rien.
            if (!p.compte) {
                this._carteTimer = setTimeout(() => {
                    this.carteId = p.playerId;
                    this.carteJoueur = { invite: true, pseudo: p.username, avatarUrl: p.avatarUrl };
                }, 70);
                return;
            }
            this._carteTimer = setTimeout(() => this.chargerCarte(p.playerId), 70);
        },

        quitterCarte() {
            clearTimeout(this._carteTimer);
            this.carteJoueur = null;
            this.carteId = null;
        },

        // ⚠️ UN CACHE COTE NAVIGATEUR EN PLUS DE CELUI DU SERVEUR. Le second
        // epargne la base, le premier epargne le RESEAU : revenir sur un
        // pseudo deja survole doit rouvrir la carte instantanement, sinon le
        // va-et-vient dans une liste clignote.
        async chargerCarte(id) {
            this.carteId = id;
            if (!this._carteCache) this._carteCache = {};
            const mode = this.modeClasseDuSalon || '';
            const clef = id + '|' + mode;
            const vu = this._carteCache[clef];
            if (vu) {
                // ⚠️ On revalide `carteId` : la reponse en cache est
                // immediate, mais un `await` plus bas ne l est pas, et les
                // deux chemins doivent se comporter pareil.
                if (this.carteId === id) this.carteJoueur = vu.trouve ? vu : null;
                return;
            }
            try {
                const r = await fetch('/api/carte/' + encodeURIComponent(id)
                    + (mode ? '?mode=' + encodeURIComponent(mode) : ''));
                const d = await r.json();
                this._carteCache[clef] = d;
                // ⚠️ LA REPONSE PEUT ARRIVER APRES QUE LE CURSEUR EST PARTI.
                // Sans ce test, une carte s ouvrait sur un pseudo qu on ne
                // survolait plus — et c est d autant plus visible que la
                // requete lente est justement celle qu on a eu le temps de
                // quitter.
                if (this.carteId !== id) return;
                this.carteJoueur = d && d.trouve ? d : null;
            } catch (e) {
                // Silence : une carte qui ne s ouvre pas ne doit rien
                // signaler. Le salon, lui, continue.
                if (this.carteId === id) this.carteJoueur = null;
            }
        },

        armerKick(playerId) {
            clearTimeout(this._kickTimer);
            if (this.kickArme === playerId) {
                this.kickArme = null;
                this.hostKick(playerId);
                return;
            }
            this.kickArme = playerId;
            this._kickTimer = setTimeout(() => { this.kickArme = null; }, 3000);
        },

        lockMode(id) {
            this.selectedMode = id;
            this.hoverMode = null;
            localStorage.setItem('lastMode', id);
        },

        // ════════════════════════════════════════════════════════════════
        // L ECRAN DES MODES — LE FILTRE, L ŒIL, L APERCU
        // ════════════════════════════════════════════════════════════════
        choisirFormat(f) {
            if (this.formatModes === f) return;
            this.formatModes = f;
        },

        // Un mode ne propose un apercu que s il a un clip dans APERCUS.
        aUnApercu(m) {
            return !!(m && !m.soon && APERCUS[m.id]);
        },

        // ════════════════════════════════════════════════════════════════
        // L APERCU EN DEUX TEMPS
        // ⚠️ IL NE SE DECLENCHE PAS TOUT SEUL, ET C EST TOUT L INTERET.
        // Une version precedente lançait la video apres 1,5 s de survol :
        // l ecran changeait sans qu on l ait demande, et la seule façon de
        // lire une description en paix etait de bouger la souris. Ici
        // l attente ne produit qu une PROPOSITION — un œil qui apparait —
        // et c est un second geste, delibere, qui lance la video.
        // ⚠️ UNE DEMI-SECONDE POUR L ŒIL, ZERO POUR LA VIDEO. Les deux
        // delais ne servent pas a la meme chose : le premier filtre les
        // survols de passage (on traverse la liste sans rien vouloir), le
        // second n a pas de raison d etre puisque viser une cible de 28 px
        // EST deja la preuve qu on veut la video. Y remettre un delai
        // ferait un bouton qui ne repond pas.
        // ⚠️ ET 500 ms SUFFISENT PARCE QUE L ŒIL NE COUTE RIEN. L ancien
        // delai d 1,5 s protegeait un geste irreversible — la video qui
        // prenait tout l ecran. Faire apparaitre un bouton de 28 px n a pas
        // besoin de la meme prudence : au pire il apparait pour rien.
        // ════════════════════════════════════════════════════════════════
        survolerMode(m) {
            if (!m || this.hoverMode === m.id) return;
            this.hoverMode = m.id;

            // Changer de bandelette coupe l apercu en cours et n en
            // programme aucun : le seul depart possible passe par l œil.
            this.arreterApercu();
            clearTimeout(this._tOeil);
            this.oeilPret = null;
            if (!this.aUnApercu(m)) return;
            this._tOeil = setTimeout(() => {
                if (this.hoverMode === m.id) this.oeilPret = m.id;
            }, 500);
        },

        quitterListeModes() {
            clearTimeout(this._tOeil);
            this.oeilPret = null;
            this.hoverMode = null;
            this.arreterApercu();
        },

        lancerApercu(m) {
            const src = this.aUnApercu(m) && APERCUS[m.id];
            if (!src) return;
            const v = this.$refs.apercuVideo;
            if (!v) return;
            if (v.getAttribute('src') !== src) v.src = src;
            v.currentTime = 0;
            const p = v.play();
            if (p && p.catch) p.catch(() => {});   // un refus d autoplay n est pas une panne
            this.apercuEnCours = true;
        },

        // ⚠️ ON LIBERE LA SOURCE EN SORTANT. Une <video> simplement mise en
        // pause garde son tampon decode ; sept modes survolés, c est autant
        // de flux gardes en memoire pour rien. removeAttribute + load() la
        // rend. Le delai de 600 ms laisse le fondu de sortie se jouer : vider
        // la source tout de suite ferait disparaitre l image d un coup.
        arreterApercu() {
            if (!this.apercuEnCours) return;
            this.apercuEnCours = false;
            const v = this.$refs.apercuVideo;
            if (!v) return;
            v.pause();
            clearTimeout(this._tAper);
            this._tAper = setTimeout(() => {
                if (this.apercuEnCours) return;   // relance entre-temps
                v.removeAttribute('src'); v.load();
            }, 600);
        },

        // ⚠️ SORTIR DE L ŒIL N EST PAS SORTIR DE LA BANDELETTE. On revient a
        // l etat « propose » et non a l etat « rien » : tant qu on est sur la
        // bandelette, l offre tient. `pointerleave` sur l œil suffit — il ne
        // remonte pas, donc il ne peut pas se confondre avec celui de la
        // liste, et `survolerMode` ne se redeclenche pas puisque l on n a
        // jamais quitte la bandelette.
        quitterOeil() {
            this.arreterApercu();
        },

        // ⚠️ UN CLIC OUVRE LE SALON. TOUJOURS. Ce bouton a d abord demande
        // DEUX clics quand le mode affiche n etait pas celui qui est
        // verrouille : le premier verrouillait, le second creait. L idee
        // etait d enseigner la regle « choisis, puis cree » du prototype.
        // A l usage c est un bouton qui ne repond pas, et personne ne devine
        // qu il a « fait quelque chose » — d autant qu avec une preference
        // perimee en memoire, l ecran arrivait DEJA dans cet etat et le
        // bouton semblait mort.
        // ⚠️ ET IL CREE CE QUI EST A L ECRAN, pas ce qui est en memoire.
        // `createRoom` part de `selectedMode` ; on verrouille donc d abord
        // le mode affiche, ce qui est synchrone, pour que les deux soient
        // d accord. Sans cette ligne, cliquer « Creer » en survolant Rush
        // ouvrirait un salon Classique sous un ecran qui annonce Rush.
        // ⚠️ ET LA REQUETE PART AU MILIEU DE LA FRAPPE, pas au clic. Lancee
        // tout de suite, elle pourrait repondre a 150 ms — c est-a-dire
        // pendant que les deux moities se referment encore : l accueil
        // disparaitrait et le salon apparaitrait PAR LA FENTE, ce que la
        // transition est justement la pour cacher. Au milieu, l ecran est
        // couvert, et la couverture tient jusqu a la reponse.
        creerDepuisModes() {
            if (this.currentMode.soon || this.creatingRoom) return;
            if (!this.modeVerrouille) this.lockMode(this.currentMode.id);
            const m = this.currentMode;
            this.frapper(m.kj, m.name, () => this.ouvrirLeSalon(), m.coul);
        },

        // ════════════════════════════════════════════════════════════════
        // ⚠️ LA COUVERTURE SE LÈVE QUAND LE SALON EST À L ÉCRAN, PAS QUAND
        // `createRoom` A FINI — ET C EST UN DÉFAUT CORRIGÉ.
        // ════════════════════════════════════════════════════════════════
        // `createRoom` continue de travailler APRÈS avoir posé
        // `isGameActive` : un second aller-retour pour le code quand le
        // serveur ne l a pas rendu, les réglages de Rush, ceux de Collect,
        // puis l entrée au salon par la socket. Tout cela est utile, mais
        // ça se passe DERRIÈRE un écran déjà prêt. En attendant la promesse
        // entière, la frappe gardait l écran couvert pendant ces
        // allers-retours — et c est la première ouverture d un mode qui
        // paie, puisque c est elle qui réchauffe les caches. D où un kanji
        // qui s attarde une seconde la première fois, et plus jamais
        // ensuite : exactement ce qui a été signalé.
        // On relâche donc sur `isGameActive`, qui est le moment où il y a
        // quelque chose à montrer. Le reste du chargement se termine
        // dessous, à découvert, sans que personne n attende.
        ouvrirLeSalon() {
            const p = this.createRoom();
            return new Promise((resolve) => {
                // ⚠️ `arret` EST DÉCLARÉ AVANT LE WATCH, et initialisé à null.
                // `immediate: true` exécute le rappel PENDANT l'appel à
                // `$watch`, donc avant que sa valeur de retour ne soit
                // affectée : un `const` ici lèverait une erreur de portée
                // temporelle morte le jour où `isGameActive` serait déjà vrai
                // à l'entrée.
                let arret = null;
                let fini = false;
                const fini1 = () => {
                    if (fini) return;
                    fini = true;
                    if (arret) arret();
                    resolve();
                };
                arret = this.$watch(
                    () => this.isGameActive || !!this.createError,
                    (pret) => { if (pret) fini1(); },
                    { immediate: true },
                );
                if (fini) arret();
                // Filet : si le salon ne s ouvre jamais, la promesse de
                // `createRoom` reste la borne — et le garde-fou de `frapper`
                // derrière elle.
                p.then(fini1, fini1);
            });
        },

        // Un appui sur l'un des deux choix : une onde part du point touché et le
        // bloc s'enfonce, puis on navigue. Le court délai laisse voir l'effet,
        // qui disparaîtrait aussitôt avec le changement d'écran.
        pressChoice(event, quoi) {
            const b = event.currentTarget;
            if (b) {
                const r = b.getBoundingClientRect();
                const onde = document.createElement('span');
                onde.className = 'v2-choice-ripple';
                onde.style.left = (event.clientX ? event.clientX - r.left : r.width / 2) + 'px';
                onde.style.top = (event.clientY ? event.clientY - r.top : r.height / 2) + 'px';
                b.appendChild(onde);
                setTimeout(() => onde.remove(), 700);

                if (b.animate) {
                    b.animate(
                        [{ transform: 'scale(1)' }, { transform: 'scale(0.972)', offset: 0.4 }, { transform: 'scale(1)' }],
                        { duration: 190, easing: 'cubic-bezier(0.2, 0.9, 0.3, 1)' }
                    );
                }
            }
            // 90 ms et pas 190 : au-delà d'une centaine de millisecondes, une
            // latence cesse d'être lue comme une réponse au clic et devient une
            // lenteur — et pendant ce temps l'accueil reste strictement immobile.
            // L'onde et l'enfoncement ont largement le temps de partir ; ils se
            // terminent sur l'écran suivant, ce qui ne se voit pas.
            // ⚠️ IL N'Y A PLUS DE BRANCHE « REJOINDRE ». Elle menait à
            // `openJoin()`, c'est-à-dire à l'écran plein des quatre cases,
            // supprimé : rejoindre se fait désormais sans quitter l'accueil
            // — un champ en ligne sur ordinateur, un pavé qui se change en
            // champ sur téléphone. Le seul appelant restant passe 'create'.
            // ⚠️ 20 MS DEPUIS LE 5 DÉCEMBRE 2026 (c'était 90), demandé par
            // Adem : le clic doit lancer la coupe tout de suite. Les pavés
            // n'ont plus besoin de l'onde pour montrer qu'on a cliqué — leur
            // face s'enfonce dès l'appui, en CSS, avant même ce délai. Les
            // 20 ms restants laissent juste passer l'image de l'enfoncement.
            setTimeout(() => this.goToModes(), 20);
        },

        goToModes() {
            this.createError = '';
            this.allerEcran('modes', '創', 'Modes');
        },

        // ⚠️ LA BANDELETTE EST UN RACCOURCI, PAS UNE AFFICHE. Demandé le
        // 4 decembre 2026 : annoncer un mode sans y mener, c est obliger le
        // joueur a retenir un nom, cliquer « Creer salon », puis le
        // retrouver dans une grille de huit. Un clic suffit maintenant, et
        // le mode arrive deja choisi.
        // ⚠️ `selectedMode` EST POSE AVANT LE CHANGEMENT D ECRAN, pas apres :
        // l ecran des modes lit la selection a l ouverture pour cadrer sa
        // carte. Pose apres, on voyait la grille s ouvrir sur le mode
        // precedent puis sauter.
        // 📰 L'annonce — fermer, c'est la marquer vue, quel que soit le bouton.
        fermerAnnonce() {
            this.annonceAVoir = false;
            try { localStorage.setItem(ANNONCE_CLEF, ANNONCE_VERSION); } catch (e) { /* navigation privée */ }
        },
        // 📰 Le point info de la barre du haut : rouvre le journal, même déjà vu.
        // `annoncePrete` est forcé — au tout premier chargement il attend 1,1 s,
        // et un clic dans ce délai ne doit pas tomber dans le vide.
        ouvrirAnnonce() {
            this.annoncePrete = true;
            this.annonceAVoir = true;
        },
        annonceSignaler(e) {
            this.fermerAnnonce();
            this.allerPage(e, '/signaler', '報', 'Signaler un bug');
        },

        ouvrirModeVedette() {
            const m = this.modeAVenir;
            if (!m) return;
            if (!m.soon) {
                this.selectedMode = m.id;
                try { localStorage.setItem('lastMode', m.id); } catch (e) { /* tant pis */ }
            }
            this.goToModes();
        },

        // ── Partir vers une AUTRE PAGE, sous la frappe ──
        //
        // ⚠️ CLASSEMENT, RANGS ET BOUTIQUE NE SONT PAS DES ÉCRANS, CE SONT
        // DES DOCUMENTS. `allerEcran` échange un morceau de l'accueil sous
        // la couverture ; ici le navigateur remplace la page entière, et le
        // temps de chargement se voyait en clair — un éclair de fond nu
        // entre deux pages soignées. La frappe couvre ce moment-là.
        // ⚠️ LA COUVERTURE NE SE ROUVRE PAS : on rend une promesse qui ne
        // se dénoue jamais, et `frapper` sait tenir le rideau tant qu'une
        // promesse court. Sans elle, l'animation repartirait en sens
        // inverse sur l'ANCIENNE page pendant que la nouvelle charge, et
        // l'on verrait réapparaître l'accueil une demi-seconde avant de le
        // quitter. Le garde-fou des six secondes de `frapper` rouvre quand
        // même si la navigation échoue — c'est exactement ce qu'on veut
        // dans ce cas-là.
        // ⚠️ ET LES CLICS MODIFIÉS PASSENT LEUR CHEMIN. Ctrl, ⌘, Maj, le
        // clic du milieu : autant de façons d'ouvrir dans un onglet, et
        // intercepter sans distinguer les aurait toutes cassées. Le `href`
        // reste sur le lien pour la même raison — et pour que ce soit un
        // vrai lien aux yeux d'un lecteur d'écran comme d'un moteur.
        allerPage(e, url, kj, titre) {
            if (e && (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button)) return;
            if (e) e.preventDefault();
            // ⚠️ LE TÉMOIN POUR LA PAGE SUIVANTE. Elle ne joue sa moitié
            // d'arrivée que si elle en trouve un — sans quoi elle le
            // ferait à CHAQUE chargement, y compris au simple
            // rafraîchissement. Et c'est lui qui transporte le carton :
            // sans ça l'arrivée affichait « 結 Accueil » alors qu'on
            // allait au classement, et l'on voyait deux coupes de suite
            // avec deux kanji différents.
            // ⚠️ Même clef que dans `transition-page.js` ; les deux
            // bouts du relais doivent bouger ensemble.
            try {
                sessionStorage.setItem('smTransRelais',
                    JSON.stringify({ kj: kj, nom: titre }));
            } catch (err) { /* navigation privée : juste pas de moitié d'arrivée */ }
            this.frapper(kj, titre, () => {
                window.location.href = url;
                return new Promise(() => {});
            });
        },

        // ════════════════════════════════════════════════════════════════
        // ⚔️ LA FRAPPE — CHANGER D ECRAN SUR L ACCUEIL
        // ════════════════════════════════════════════════════════════════
        // ⚠️ CE N EST PAS UN RIDEAU PENCHE. Un rideau couvre puis decouvre :
        // les deux panneaux font le meme geste a l endroit puis a l envers.
        // Ici l ecran est TRANCHE — un eclair passe, et les deux moities
        // tombent de part et d autre de la coupe, perpendiculairement a
        // elle. Le geste de sortie n est pas l inverse de celui d entree,
        // c est sa consequence.
        // ⚠️ L ECRAN S ECHANGE AU MILIEU, SOUS LA COUVERTURE. C est tout
        // l interet : on ne voit jamais l ancien ecran disparaitre ni le
        // nouveau se construire, donc les deux peuvent etre completement
        // differents sans que ca saute. Le carton (kanji + nom) vit
        // PENDANT ce quart de seconde ; c est lui qui transforme un masque
        // en titre.
        // ⚠️ `apres` EST APPELE AVEC L ECHANGE, pas a l appel. Poser le
        // curseur dans un champ qui n existera que 380 ms plus tard ne fait
        // rien du tout, en silence.
        // ⚠️ `frapper` NE DECIDE DE RIEN, il transporte. Tout ce qui doit
        // changer d ecran passe `auMilieu` : c est la seule facon d etre sur
        // que le changement arrive sous la couverture et pas a cote.
        // ⚠️ ET SI UNE FRAPPE EST DEJA EN COURS, L ACTION PART QUAND MEME,
        // tout de suite. Elle n est jamais perdue : entrer dans un salon ou
        // quitter une partie ne peut pas dependre de l etat d une animation.
        // C est l appelant qui refuse l action s il y a lieu — `allerEcran`
        // le fait, pour qu un double clic ne lance pas deux navigations.
        frapper(kj, titre, auMilieu, coul) {
            // ⚠️ MOUVEMENT REDUIT : ON AGIT TOUT DE SUITE. Laisser les
            // minuteries courir avec des animations ramenees a 0,01 ms
            // donnerait 380 ms d ecran fige sur rien — une lenteur offerte
            // a ceux qui ont justement demande qu on leur epargne le
            // mouvement.
            const sobre = window.matchMedia &&
                          window.matchMedia('(prefers-reduced-motion: reduce)').matches;
            if (this.trans.on || sobre) { if (auMilieu) auMilieu(); return; }

            this.trans.kj = kj || '結';
            this.trans.nom = titre || '';
            this.trans.coul = coul || '#ffd700';
            this.trans.on = true;
            this.trans.fait = false;
            this.trans.tient = false;
            this.$nextTick(() => requestAnimationFrame(() => { this.trans.joue = true; }));
            Son.frappe();

            const fin = () => {
                this.trans.on = false;
                this.trans.joue = false;
                this.trans.fait = false;
                this.trans.tient = false;
            };

            setTimeout(() => {
                this.trans.fait = true;
                const r = auMilieu ? auMilieu() : null;

                // ════════════════════════════════════════════════════════
                // ⚠️ SI L ACTION REND UNE PROMESSE, LA COUVERTURE TIENT.
                // ════════════════════════════════════════════════════════
                // Ouvrir un salon demande un aller-retour au serveur, dont
                // la duree ne se devine pas : 40 ms a la maison, 400 depuis
                // un telephone en 4G, davantage quand l hebergeur se
                // reveille. Une frappe de duree fixe se rouvrirait sur
                // l ancien ecran, et le salon apparaitrait une seconde plus
                // tard, tout seul — exactement le saut que la transition
                // existe pour cacher.
                // On met donc l animation EN PAUSE a l instant ou elle
                // couvre tout, et on la relache quand la promesse se denoue.
                // Le temps d attente devient une carte qui s attarde, pas un
                // ecran qui clignote.
                // ⚠️ ET ON NE TIENT JAMAIS PLUS DE SIX SECONDES. Une requete
                // qui ne revient pas laisserait la page couverte pour
                // toujours : au-dela, on rouvre sur l ecran d ou l on vient,
                // ou l erreur s affichera.
                if (r && typeof r.then === 'function') {
                    clearTimeout(this._tFinFrappe);
                    this.trans.tient = true;
                    let relache = false;
                    const relacher = () => {
                        if (relache || !this.trans.on) return;
                        relache = true;
                        this.trans.tient = false;
                        this._tFinFrappe = setTimeout(fin, FRAPPE_DUREE - FRAPPE_MILIEU + 40);
                    };
                    r.then(relacher, relacher);
                    // ⚠️ TROIS SECONDES, PAS SIX. Au-delà, mieux vaut rouvrir
                    // sur l'écran d'où l'on vient que faire fixer une carte
                    // immobile : si la réponse finit par arriver, le salon
                    // paraîtra d'un coup — c'est ce que faisait le jeu avant
                    // qu'il y ait une transition, et ça reste supportable.
                    setTimeout(relacher, 3000);
                }
            }, FRAPPE_MILIEU);

            this._tFinFrappe = setTimeout(fin, FRAPPE_DUREE + 40);
        },

        // ⚠️ LE VERROU NE TIENT QUE JUSQU AU MILIEU, ET C EST UN DEFAUT
        // CORRIGE. Il bloquait pendant toute la frappe : 90 ms de
        // temporisation du clic plus 860 ms d animation, soit presque une
        // SECONDE pendant laquelle « Retour », « Creer salon » et Echap ne
        // faisaient rien du tout — en silence. Mesure : un clic a +500 ms
        // et un a +900 ms etaient avales, un a +1400 ms passait.
        // Apres le milieu, l ecran est deja echange et la frappe n est plus
        // qu une sortie : on laisse donc l action partir. Elle s execute
        // tout de suite (voir `frapper`), donc le changement se voit pendant
        // que les deux moities s ecartent — moins beau qu une frappe
        // complete, infiniment mieux qu un bouton mort.
        allerEcran(nom, kj, titre, apres) {
            if (this.trans.on && !this.trans.fait) return;   // la couverture n est pas encore passee
            if (this.homeScreen === nom) return;
            this.frapper(kj, titre, () => {
                this.homeScreen = nom;
                if (apres) this.$nextTick(apres);
            });
        },

        // Le retour vers l accueil, depuis les modes comme depuis le code.
        retourAccueil() {
            this.allerEcran('hub', '結', 'Accueil');
        },

        basculerSon() {
            this.sonActif = Son.bascule();
        },

        // ════════════════════════════════════════════════════════════════
        // ⚙️ LES PRÉFÉRENCES — le choix du fond d'écran
        // ════════════════════════════════════════════════════════════════
        // ⚠️ LE PANNEAU NE GRANDIT PAS, IL CHANGE DE PAGE. Les vignettes
        // ajoutées sous la grille d'avatars auraient donné un panneau de
        // deux écrans de haut, qu'il faut parcourir pour atteindre le pied.
        // Les préférences REMPLACENT le corps : une chose à la fois, et le
        // pied reste là où on l'a laissé.
        //
        // ⚠️⚠️ ET ELLES ONT DEUX ÉTAGES, alors qu'il n'y a qu'un réglage.
        // « Préférences » ouvrait directement le choix du fond — c'était
        // plus court d'un clic, et c'était le piège : le jour où il y a
        // trois réglages, il faut refaire tout le chemin, et les joueurs
        // auront appris entre-temps que « Préférences » veut dire « fond
        // d'écran ». Le menu existe donc dès maintenant, avec une seule
        // ligne dedans.
        basculerPrefs() {
            this.prefsVue = this.prefsVue ? null : 'menu';
        },

        ouvrirPref(nom) { this.prefsVue = nom; },
        retourPrefs() { this.prefsVue = 'menu'; },

        // ⚠️ ON ÉCHANGE LA CLASSE DE <body>, ON NE L'AJOUTE PAS. Les teintes
        // s'empilent sinon, et c'est la dernière écrite dans la feuille qui
        // gagne — pas celle qu'on vient de choisir. Vu au premier essai :
        // choisir Itachi depuis Rem donnait le rouge, et choisir Rem depuis
        // Itachi aussi.
        // ⚠️ ET LA MÉTÉO SE RÈGLE, ELLE NE REDÉMARRE PAS (`Meteo.regler`).
        // `demarrer` rattache le canevas et relance la boucle ; appelé sur
        // un canevas déjà en route, il ajoute un second écouteur de
        // redimensionnement à chaque changement de fond.
        appliquerDecor(d) {
            if (!d || d === this.decor) return;
            document.body.classList.remove(this.decor.teinte);
            this.decor = d;
            document.body.classList.add(d.teinte);
            Meteo.regler(d.meteo);
        },

        // `id` vaut « auto » ou la teinte d'un décor — voir le commentaire
        // de DECORS sur le choix de cet identifiant.
        choisirFond(id) {
            this.fondChoisi = id;
            try { localStorage.setItem(FOND_CLEF, id); } catch (e) { /* navigation privée */ }
            // En aléatoire on tire TOUT DE SUITE, et jamais l'image déjà à
            // l'écran : un réglage qui ne change rien de visible se lit
            // comme un bouton qui n'a pas marché.
            this.appliquerDecor(id === 'auto'
                ? decorAuHasard(this.decor)
                : DECORS.find((d) => d.teinte === id));
        },

        // Une puce de la rangée des modes, sur le fil du téléphone : elle
        // verrouille le mode ET emmène à son écran, où vivent la règle et le
        // bouton. Elle n'ouvre pas de salon — sept boutons « créer » sur
        // l'accueil, sans jamais dire ce qu'on lance, ne seraient pas un
        // raccourci mais un piège.
        ouvrirLeMode(m) {
            if (!m) return;
            if (!m.soon) this.lockMode(m.id);
            this.goToModes();
        },

        // ⚠️ `allerAuModeAVenir` vivait ici : la bannière de l'accueil menait à
        // la carte du mode. Elle ne mène plus nulle part — y aller donnait le
        // nom du mode une touche plus loin, ce que l'accueil tait exprès.

        // ⚠️ LE BOUTON DEVIENT LE CHAMP, D OU CES DEUX METHODES. Un
        // `v-if` qui echange deux elements ne peut pas se transitionner :
        // il faut UN element qui change d etat, et donc un drapeau.
        ouvrirCodeMobile() {
            this.smmCode = true;
            this.joinError = '';
            // Le focus attend que la transition de largeur ait commence :
            // demande dans la foulee du clic, le clavier monte AVANT que
            // le champ existe visuellement, et l ecran saute.
            this.$nextTick(() => {
                setTimeout(() => { if (this.$refs.codeMob) this.$refs.codeMob.focus(); }, 120);
            });
        },

        // On ne referme QUE si rien n a ete tape : refermer sur un code en
        // cours ferait perdre la saisie a chaque fois qu on touche a cote
        // pour regarder l ecran.
        fermerCodeMobile() {
            if (!this.joinCode) this.smmCode = false;
        },

        // Code refusé : une secousse rouge vaut mieux qu'un message
        signalJoinError(message) {
            this.joinError = message || '';
            this.joinShake = false;

            // Les quatre cases se vident et reprennent la main. Sans cela, un
            // code refusé les laissait pleines : la saisie étant bornée à quatre
            // caractères, plus rien n'entrait et il fallait effacer soi-même
            // avant de pouvoir réessayer.
            this.joinCode = '';

            this.$nextTick(() => {
                this.joinShake = true;
                setTimeout(() => { this.joinShake = false; }, 600);
                // ⚠️ LE CHAMP À REPRENDRE EST CELUI DE L'ACCUEIL, maintenant
                // que l'écran des quatre cases n'existe plus. Sur téléphone
                // il n'y en a un que si le pavé « Rejoindre » est ouvert en
                // champ — sinon il n'y a rien à viser, et c'est très bien :
                // la secousse et le libellé rouge disent déjà le refus.
                const c = this.isMobile ? (this.smmCode ? this.$refs.codeMob : null)
                                        : this.$refs.codeHub;
                if (c) c.focus();
            });

            // ⚠️ SUR TÉLÉPHONE LE BOUTON SE REFERME APRÈS LA SECOUSSE. Il
            // s est OUVERT en champ pour qu on tape un code ; le code est
            // refuse, donc l etat « en train de taper » n a plus lieu d
            // etre — le laisser ouvert sur un champ vide invite a
            // retaper le meme code dans le vide. On attend la fin de la
            // secousse pour que le refus se voie avant que la forme
            // change : deux gestes en meme temps n en font aucun.
            if (this.isMobile && this.smmCode) {
                setTimeout(() => { this.smmCode = false; }, 700);
            }
        },

        // ℹ️ `openJoin()` A ÉTÉ RETIRÉ AVEC SON ÉCRAN. Il ouvrait la page
        // plein cadre des quatre cases ; rejoindre ne quitte plus l'accueil.

        // Quatre lettres et l on part : un code de salon n a pas besoin qu on
        // confirme qu on a fini de l ecrire. La saisie se met en capitales et
        // refuse tout ce qui n est pas une lettre ou un chiffre — un code colle
        // depuis un message arrive souvent avec un espace ou un point.
        saisirCode(brut) {
            const propre = String(brut || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 4);
            this.joinCode = propre;
            if (this.joinError) this.joinError = '';
            if (propre.length === 4) {
                // Un souffle avant de partir : la quatrieme case doit avoir le
                // temps de s allumer, sinon on ne voit jamais son code complet.
                setTimeout(() => { if (this.joinCode.length === 4) this.joinRoom(); }, 140);
            }
        },

        joinRoom(team) {
            const code = (this.joinCode || '').trim().toUpperCase();

            if (code.length < 4) {
                this.signalJoinError('Code à 4 caractères');
                return;
            }
            // En v2 on entre sans camp : c'est l'hôte qui répartit ensuite.

            if (team) this.selectedTeam = team;
            sessionStorage.removeItem('wasKicked');
            this.joinError = '';

            this.socket.emit('join-lobby', {
                playerId: this.playerId,
                username: this.username,
                avatar: this.avatar,
                code,
                team: this.lobbyMode === 'rivalry' ? this.selectedTeam : null,
            });

            // Le serveur répond par 'player-joined'/'lobby-update' en cas de succès,
            // ou par 'error' (badCode) — géré dans le handler 'error'.
            this.pendingJoinCode = code;
            // ⚠️ LA FRAPPE NE PART QU UNE FOIS LE CODE CONFIRME, pas au clic.
            // Les 450 ms sont la fenetre pendant laquelle le serveur peut
            // encore repondre « mauvais code » ; lancer la transition avant
            // de savoir, c est jouer un passage d ecran qui ne mene nulle
            // part une fois sur deux, et finir sur une secousse rouge apres
            // avoir annonce un salon. On attend, PUIS on tranche — et le
            // changement se fait sous la couverture, comme partout ailleurs.
            setTimeout(() => {
                if (this.pendingJoinCode !== code || this.joinError) return;
                this.frapper('参', 'Salon', () => {
                    this.hasJoined = true;
                    this.isGameActive = true;
                    this._lastActivationTime = Date.now();
                    this.roomCode = code;
                    // Une fois entré, l'accueil derrière repasse au hub : quand le salon
                    // se fermera, on ne retombera pas sur l'écran du code.
                    this.homeScreen = 'hub';
                    localStorage.setItem('roomCode', code);
                    localStorage.setItem('hasJoinedLobby', 'true');
                    localStorage.setItem('lobbyPlayerId', this.playerId);
                });
            }, 450);
        },

        // On copie le LIEN, pas le code. L hote colle une adresse cliquable
        // dans son chat au lieu d epeler quatre caracteres, et le viewer entre
        // en un geste — c est tout l interet de /XXXX.
        //
        // ⚠️ Repli sur le code seul si l adresse ne s obtient pas : mieux vaut
        // quatre caracteres dans le presse-papier que rien du tout.
        // ⚠️ « navigator.clipboard » N EXISTE QUE sur HTTPS ou localhost. Le
        // « ?. » avalait donc l echec en silence, et « lien copie ! » s affichait
        // quand meme. Ca ne se voyait ni en production ni en developpement — mais
        // exactement la ou l on teste depuis son telephone, sur le reseau local en
        // http://192.168.x.x : on cliquait, on lisait « copie », le presse-papier
        // restait vide.
        //
        // Le repli par textarea + execCommand est deprecie mais marche partout,
        // y compris hors contexte securise. C est le seul recours a cet endroit.
        async copierTexte(texte) {
            try {
                if (navigator.clipboard && window.isSecureContext) {
                    await navigator.clipboard.writeText(texte);
                    return true;
                }
            } catch (e) { /* refus de l utilisateur ou du navigateur : on tente l autre */ }

            try {
                const z = document.createElement('textarea');
                z.value = texte;
                z.setAttribute('readonly', '');
                // Hors ecran, mais DANS le document : une selection ne se fait pas
                // sur un element detache. Et « fixed » evite de faire defiler la page.
                z.style.position = 'fixed';
                z.style.top = '-1000px';
                z.style.opacity = '0';
                document.body.appendChild(z);
                z.select();
                z.setSelectionRange(0, z.value.length);   // iOS ignore select() seul
                const ok = document.execCommand('copy');
                document.body.removeChild(z);
                return !!ok;
            } catch (e) { return false; }
        },

        async copyRoomCode() {
            if (!this.roomCode) return;
            let aCopier = this.roomCode;
            try { aCopier = location.origin + '/' + this.roomCode; } catch (e) {}

            const copie = await this.copierTexte(aCopier);
            if (!copie) {
                // On le DIT plutot que de laisser croire. Le code reste lisible a
                // l ecran, en gros : l hote peut toujours l epeler.
                this.showNotification('Copie impossible sur ce navigateur — le code reste affiche.', 'info');
                return;
            }
            this.codeCopied = true;
            setTimeout(() => { this.codeCopied = false; }, 1500);
        },

        async hostStartGame() {
            if (this.startingGame) return;
            this.startingGame = true;
            this.hostError = '';
            try {
                const res = await this.hostFetch('/admin/start-game', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({}),
                });
                const data = await res.json();
                if (!data.success) this.hostError = data.error || 'Démarrage impossible';
            } catch (e) {
                this.hostError = 'Erreur de connexion au serveur.';
            } finally {
                this.startingGame = false;
            }
        },

        // Passer le salon en équipes ou revenir en solo, sans le refermer
        async setTeams(enabled) {
            if (this.teamsBusy) return;
            this.teamsBusy = true;
            this.hostError = '';
            try {
                const res = await this.hostFetch('/admin/set-teams', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ enabled }),
                });
                const data = await res.json();
                if (data.error) this.hostError = data.error;
                else this.lobbyMode = data.lobbyMode;
            } catch (e) {
                this.hostError = 'Erreur de connexion';
            } finally {
                this.teamsBusy = false;
            }
        },

        // L'hôte place un joueur dans un camp, ou l'en retire
        async setPlayerTeam(playerId, team) {
            this.hostError = '';
            try {
                const res = await this.hostFetch('/admin/set-player-team', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ playerId, team }),
                });
                const data = await res.json();
                if (data.error) { this.hostError = data.error; return; }
                this.appliquerCamps([{ playerId: data.playerId, team: data.team }]);
            } catch (e) {
                this.hostError = 'Erreur de connexion';
            }
        },

        // Recopie une répartition dans la liste affichée
        appliquerCamps(couples) {
            (couples || []).forEach(({ playerId, team }) => {
                const cible = this.lobbyPlayers.find(p => p.playerId === playerId);
                if (cible) cible.team = team;
                if (playerId === this.playerId) this.selectedTeam = team;
            });
        },

        // Répartition au hasard, à un joueur près
        // 🔤 La lettre d un camp : 1 → A, 5 → E. Le joueur ne voit jamais le
        // nombre, et les noms « Team A » du serveur ne tiennent pas dans une
        // pastille de deux centimètres.
        lettreCamp(n) {
            return 'ABCDE'.charAt((n || 1) - 1) || '?';
        },

        // ⚠️ AUTANT DE CAMPS QUE LE SALON PEUT EN PEUPLER, et pas un de plus.
        //
        // Trois étapes dans la réflexion, et c est la troisième qui est juste :
        //   • n offrir que les camps EN JEU plus un libre obligeait l hôte à
        //     les créer un par un, sans jamais voir ce qui l attendait ;
        //   • les montrer tous les cinq, dont deux éteints, affichait des
        //     camps qui ne mèneront nulle part ;
        //   • on montre donc exactement ceux qu on peut atteindre.
        //
        // La borne est le nombre de JOUEURS : un camp vide n existe pas, donc
        // à trois joueurs il ne peut y avoir que trois camps. Jamais moins de
        // deux, sinon le format Équipe n aurait plus de sens.
        campsOffertsPour() {
            const max = Math.min(5, Math.max(2, this.playerCount || 0));
            return [1, 2, 3, 4, 5].filter(c => c <= max);
        },

        // ⚠️ Le menu part de la pastille VERS LA GAUCHE : sur la première
        // vignette d'une rangée il sort de la grille, qui le rogne
        // (`overflow-x: hidden`). Un creux fixe à gauche ne pouvait pas
        // marcher — la largeur du menu dépend du nombre de camps offerts, et
        // le creux décalait la grille entière pour une seule vignette sur
        // cinq. On le MESURE après l'avoir posé et on le recale de ce qu'il
        // manque, en pixels, par `--decal`.
        //
        // Pourquoi `--decal` et pas un `transform` en ligne : le menu entre
        // avec une animation en `both`, dont la dernière image impose
        // `transform: none` pour toujours. Un transform en ligne n'aurait
        // jamais rien fait.
        ouvrirCampMenu(playerId) {
            if (this.campMenu === playerId) { this.campMenu = null; return; }
            this.campMenu = playerId;
            this.campMenuDecal = 0;
            this.$nextTick(() => {
                const menu = document.querySelector('.v2-team-menu');
                const grille = document.querySelector('.v2-room-players-grid');
                if (!menu || !grille) return;
                const m = menu.getBoundingClientRect();
                const g = grille.getBoundingClientRect();
                const marge = 4;
                if (m.left < g.left + marge) {
                    this.campMenuDecal = Math.ceil(g.left + marge - m.left);
                } else if (m.right > g.right - marge) {
                    this.campMenuDecal = -Math.ceil(m.right - (g.right - marge));
                }
            });
        },

        async shuffleTeams(camps) {
            if (this.shuffleBusy) return;
            this.shuffleBusy = true;
            this.hostError = '';
            try {
                // ⚠️ En combien. Le serveur borne au nombre de joueurs, donc
                // un chiffre trop grand ne fabrique pas de camp vide.
                // ⚠️ Le `Content-Type` est obligatoire : `hostFetch` ne le pose
                // pas, et sans lui Express ne lit pas le corps — `camps`
                // serait ignoré EN SILENCE et le mélange retomberait sur deux.
                const res = await this.hostFetch('/admin/shuffle-teams', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ camps: camps || 2 })
                });
                const data = await res.json();
                if (data.error) this.hostError = data.error;
                else this.appliquerCamps(data.teams);
            } catch (e) {
                this.hostError = 'Erreur de connexion';
            } finally {
                setTimeout(() => { this.shuffleBusy = false; }, 400);
            }
        },

        // Échap referme d'abord ce qui est ouvert par-dessus ; s'il ne reste
        // que le salon, il vaut le bouton quitter (ou fermer, pour l'hôte).
        surEchap() {
            if (this.tabConflict) return;

            // On tape dans un champ : Echap y annule la saisie, rien de plus
            const actif = document.activeElement;
            if (actif && /^(INPUT|TEXTAREA)$/.test(actif.tagName)) { actif.blur(); return; }

            // ⚠️ Les règles de Codanime passent AVANT la liste, et pas dedans :
            // celle-ci lit `this[champ]`, donc un chemin comme « cod.regles »
            // y vaudrait `undefined` et la ligne ne ferait rien — en silence.
            // Elles viennent en tête parce qu'elles sont posées par-dessus les
            // deux autres panneaux du mode.
            if (this.cod && this.cod.regles) { this.cod.regles = false; return; }

            const calques = [
                ['confirmAction', null],
                ['seriesBombOuvertes', false],
                // ⚠️ Le jumeau de Codanime a sa propre ligne : Échap ne
                // referme QUE le premier calque trouvé, et sauter celui-ci
                // aurait laissé un tiroir ouvert qu'Échap ne ferme pas.
                ['seriesCodOuvertes', false],
                ['campDetail', null],
                ['showReport', false],
                ['showQuestionStats', false],
                ['showTopSheet', false],
            ];
            for (const [champ, ferme] of calques) {
                if (this[champ]) {
                    this[champ] = ferme;
                    return;
                }
            }

            // L écran des modes et celui du code reviennent à l'accueil : c'est
            // le même geste que le bouton retour, et le seul qui vienne à
            // l'esprit quand on a ouvert un écran qu'on ne voulait pas.
            if (this.surAccueil && this.homeScreen !== 'hub') { this.retourAccueil(); return; }

            // Le salon, hors partie : Échap revient à cliquer sur quitter
            const dansLeSalon = !this.booting && (this.hasJoined || this.isHost) &&
                                this.isGameActive && !this.gameInProgress && !this.gameEnded;
            if (!dansLeSalon) return;
            if (this.isHost) this.askCloseRoom();
            else this.askLeaveRoom();
        },

        // L'hôte relance une manche : le salon et ses joueurs ne bougent pas
        async hostRejouer() {
            if (this.rejouerBusy) return;
            this.rejouerBusy = true;
            try {
                const res = await this.hostFetch('/admin/replay', { method: 'POST' });
                const data = await res.json();
                if (data.error) this.hostError = data.error;
                else this.revenirAuSalon();
            } catch (e) {
                this.hostError = 'Erreur de connexion';
            } finally {
                setTimeout(() => { this.rejouerBusy = false; }, 500);
            }
        },

        // ============================================
        // ⚡ RUSH
        // ============================================
        // Relancer une manche : même salon, mêmes joueurs, séquence renouvelée
        async hostRejouerRush() {
            if (this.rejouerBusy) return;
            this.rejouerBusy = true;
            try {
                const res = await this.hostFetch('/admin/replay', { method: 'POST' });
                const data = await res.json();
                if (data.error) this.hostError = data.error;
                else this.revenirAuSalonRush();
            } catch (e) {
                this.hostError = 'Erreur de connexion';
            } finally {
                setTimeout(() => { this.rejouerBusy = false; }, 500);
            }
        },

        // Remet les écrans au salon sans toucher au salon lui-même
        revenirAuSalonRush() {
            this.arreterChronoRush();
            this.arreterRevealRush();
            this.endStep = 0;
            clearTimeout(this._rushIntroA);
            this.rush.intro = null;
            Object.assign(this.rush, {
                portrait: null, texte: '', serie: 0, record: 0,
                classement: [], fini: false, flash: null, reste: 0,
            });
            this.gameEnded = false;
            this.gameInProgress = false;
            this.gameEndData = null;
            document.body.classList.remove('game-active');
        },

        quitterRush() {
            this.revenirAuSalonRush();
            this.backToHome();
        },

        // ── 🌊 Sortir de la plongée ──
        // ⚠️ `demonterDive` D ABORD, TOUJOURS. Il arrête la boucle du canvas,
        // retire l écouteur clavier et RALLUME les particules de l accueil :
        // sans lui, on reviendrait sur un accueil sans lucioles, avec un
        // monde qui tourne encore dans un canvas que plus personne ne
        // regarde.
        revenirAuSalonDive() {
            this.demonterDive();
            Object.assign(this.dive, {
                profondeur: 0, numero: 0, texte: '', famille: '',
                finA: 0, reste: 0, part: 1, glisse: '0s',
                zone: '', saisie: '', maRep: '', fb: '', fbType: '', secoue: false,
                aRepondu: false, jattends: false, reveil: null,
                // ⚠️ `fini` AUSSI, et il n'est pas décoratif : resté vrai, la
                // plongée suivante s'ouvrirait sur « Plongée terminée — les
                // autres descendent encore », par-dessus une partie qui
                // commence. Le réglage `tourParTour`, lui, N'est pas remis :
                // c'est un réglage de salon, il survit à la manche.
                fini: false, finClassement: [],
                plongeurs: [], relecture: [], galOuverte: false,
            });
            // ⚠️ ET LE MÉNAGE COMMUN PAR-DESSUS, au lieu d'en recopier trois
            // lignes. Celles qui étaient recopiées ici oubliaient `endStep` :
            // c'est lui qui dévoile les places une à une sur l'écran de fin,
            // et resté en haut, la plongée suivante affichait son classement
            // d'un bloc, sans la montée. Un correctif posé dans le ménage
            // commun n'arrivait jamais jusqu'à Dive.
            this.revenirAuSalon();
        },

        async hostRejouerDive() {
            if (this.rejouerBusy) return;
            this.rejouerBusy = true;
            try {
                const res = await this.hostFetch('/admin/replay', { method: 'POST' });
                const data = await res.json();
                if (data.error) this.hostError = data.error;
                else this.revenirAuSalonDive();
            } catch (e) {
                this.hostError = 'Erreur de connexion';
            } finally {
                setTimeout(() => { this.rejouerBusy = false; }, 500);
            }
        },

        quitterDive() {
            this.revenirAuSalonDive();
            this.backToHome();
        },

        // ── Sortir de la tour ──
        // ── Sortir de l'arène ──
        async hostRejouerChoice() {
            if (this.rejouerBusy) return;
            this.rejouerBusy = true;
            try {
                const res = await this.hostFetch('/admin/replay', { method: 'POST' });
                const data = await res.json();
                if (data.error) this.hostError = data.error;
                else this.revenirAuSalonChoice();
            } catch (e) {
                this.hostError = 'Erreur de connexion';
            } finally {
                setTimeout(() => { this.rejouerBusy = false; }, 500);
            }
        },

        // Remet les écrans au salon sans toucher au salon lui-même.
        // ⚠️ Les minuteurs de l'intro et du chrono S'ANNULENT ici : une
        // manche relancée pendant qu'un `setTimeout` de la précédente court
        // encore ferait paraître l'énoncé d'avant par-dessus le nouveau.
        revenirAuSalonChoice() {
            this.arreterChronoChoice();
            this.ch._introT.forEach(t => clearTimeout(t));
            this.ch._introT = [];
            Object.assign(this.ch, {
                enCours: false, manche: 0, question: null, monCamp: null,
                verrou: false, revelation: null, classement: null,
                reste: 0, comptes: { v: 0, f: 0, indecis: 0 }, joueurs: [],
            });
            this.gameEnded = false;
            this.gameInProgress = false;
            document.body.classList.remove('game-active');
        },

        quitterChoice() {
            this.revenirAuSalonChoice();
            this.backToHome();
        },

        // 🕵️ Codanime : même mécanique, et pour la même raison. ⚠️ Le serveur
        // GARDE la composition des équipes au rejeu (`codanime.arreter`) ; on
        // ne la vide donc pas ici, sinon le salon reviendrait avec des camps
        // vides à l'écran pendant que le serveur en tient toujours deux.
        async hostRejouerCodanime() {
            if (this.rejouerBusy) return;
            this.rejouerBusy = true;
            try {
                const res = await this.hostFetch('/admin/replay', { method: 'POST' });
                const data = await res.json();
                if (data.error) this.hostError = data.error;
                else this.revenirAuSalonCodanime();
            } catch (e) {
                this.hostError = 'Erreur de connexion';
            } finally {
                setTimeout(() => { this.rejouerBusy = false; }, 500);
            }
        },

        revenirAuSalonCodanime() {
            this.arreterChronoCodanime();
            clearTimeout(this.cod._introT);
            clearTimeout(this.cod._arriveT);
            clearTimeout(this.cod._sortieT);
            this.cod._introT = null;
            this.cod._arriveT = null;
            Object.assign(this.cod, {
                enCours: false, intro: false, phase: 'repos', tourDe: null,
                grille: [], votes: {}, coups: 0, indice: null,
                historique: [], gagnant: null, derniereCarte: null, survol: null,
                restant: { A: 0, B: 0 }, saisieNombre: 1, saisieMot: '', refusee: null,
                arrive: false, saut: 0, masquerAdverses: false, sortie: false,
                // ⚠️ Les trois panneaux se referment avec la partie : laissés
                // ouverts, ils couvriraient le podium d'un voile plein écran.
                voirCamps: false, voirHisto: false, regles: false,
            });
            this.gameEnded = false;
            this.gameInProgress = false;
            document.body.classList.remove('game-active');
        },

        quitterCodanime() {
            this.revenirAuSalonCodanime();
            this.backToHome();
        },

        async hostRejouerAsc() {
            if (this.rejouerBusy) return;
            this.rejouerBusy = true;
            try {
                const res = await this.hostFetch('/admin/replay', { method: 'POST' });
                const data = await res.json();
                if (data.error) this.hostError = data.error;
                else this.revenirAuSalonAsc();
            } catch (e) {
                this.hostError = 'Erreur de connexion';
            } finally {
                setTimeout(() => { this.rejouerBusy = false; }, 500);
            }
        },

        // Remet les écrans au salon sans toucher au salon lui-même
        revenirAuSalonAsc() {
            this.arreterChronoAsc();
            this.arreterRevealRush();
            this.endStep = 0;
            clearTimeout(this._ascDecompteT);
            Object.assign(this.asc, {
                enCours: false, decompte: 0, etage: 0, data: null, progres: [],
                fini: false, reste: 0, styleJauge: {},
            });
            this.gameEnded = false;
            this.gameInProgress = false;
            this.gameEndData = null;
            document.body.classList.remove('game-active');
        },

        async hostRejouerCollect() {
            if (this.rejouerBusy) return;
            this.rejouerBusy = true;
            try {
                const res = await this.hostFetch('/admin/replay', { method: 'POST' });
                const data = await res.json();
                if (data.error) this.hostError = data.error;
                else this.colOublier();
            } catch (e) {
                this.hostError = 'Erreur de connexion';
            } finally {
                setTimeout(() => { this.rejouerBusy = false; }, 500);
            }
        },
        quitterCollect() {
            this.colOublier();
            this.backToHome();
        },
        quitterAsc() {
            this.revenirAuSalonAsc();
            this.backToHome();
        },

        // La glissière va de 0 à 12, mais le serveur refuse 1 à 4 : on saute
        // ce creux plutôt que de laisser proposer une valeur invalide.
        corrigerLimiteRush(valeur) {
            const v = parseInt(valeur, 10) || 0;
            if (v === 0) return 0;
            return Math.min(12, Math.max(5, v));
        },

        // 🌊 Le seul reglage a choix multiple du salon : le clic bascule au lieu
        // de choisir.
        // ⚠️ On REFUSE de decocher la derniere famille, en silence plutot qu avec
        // une erreur : sans famille il n y a plus de question a tirer, et la
        // partie ne demarrerait pas. Le bouton reste simplement allume — c est
        // le meme parti pris que le plancher de joueurs, qui ne s explique pas
        // non plus, il se constate.
        // ── 🌊 Dive, l ecran de descente ──
        diveFmt(m) {
            return Math.round(Math.abs(m || 0)).toLocaleString('fr-FR');
        },
        // ⚠️ RACINE CARRÉE, et c est ce qui rend la jauge lisible : les sept
        // strates vont de 0 a 9 500 m, donc en lineaire les quatre premieres
        // se tasseraient sur le premier dixieme de la hauteur. Or c est la
        // que se joue l essentiel des parties.
        divePos(d) {
            const r = Math.sqrt(Math.max(0, d || 0) / 12000);
            return Math.min(100, r * 100);
        },
        // ⚠️ HUIT BANDES POUR CENT CRANS, ET C EST VOLONTAIRE. L echelle est
        // passee a cent le 4 decembre 2026 pour qu Adem puisse CLASSER
        // finement ; le joueur, lui, n a pas besoin de cent couleurs ni de
        // cent adjectifs — ils n existent pas. Il lit une bande : commune,
        // connue, rare… Les bornes sont celles des huit anciens paliers, donc
        // le vocabulaire a l ecran n a pas bouge d un mot.
        diveBande(p) {
            const bornes = [1, 23, 40, 55, 68, 80, 90, 100];
            const n = Math.max(1, Math.min(100, p | 0));
            for (let k = 0; k < bornes.length; k++) if (n <= bornes[k]) return k + 1;
            return bornes.length;
        },
        divePalierCouleur(p) {
            // Du gris a l or, puis deux crans au-dela pour les listes
            // ecrites a la main : le blanc chaud, puis le blanc pur.
            if (!p) return '#8b93a6';
            return ['#8b93a6', '#8b93a6', '#3ecf8e', '#3fa9ff', '#a46bff',
                    '#ff7a3d', '#f2b705', '#ffe08a', '#ffffff'][this.diveBande(p)] || '#8b93a6';
        },
        diveNomPalier(p) {
            if (!p) return '';
            return ['', 'commune', 'connue', 'rare', 'pointue', 'obscure',
                    'abyssale', 'introuvable', 'mythique'][this.diveBande(p)] || '';
        },

        // ⚠️ C'EST LE JOUEUR QUI AVANCE, pas un minuteur. En solo la question
        // suivante part aussitôt ; à plusieurs, le serveur attend que tout le
        // monde ait cliqué — d'où `jattends`, qui désarme le bouton sans le
        // faire disparaître.
        // ⚠️ L'HÔTE EST LA SEULE FIN POSSIBLE D'UNE PLONGÉE SANS FOND. Elle
        // ne se termine jamais d'elle-même : pas de nombre de questions, et
        // on repart de la surface à chaque naufrage. Le podium se calcule
        // alors sur les records.
        diveTerminer() {
            if (this.dive.finBusy) return;
            this.dive.finBusy = true;
            this.applySetting('/admin/dive/terminer', {}, () => {});
            setTimeout(() => { this.dive.finBusy = false; }, 1500);
        },

        // ════════════════════════════════════════════════════════════
        // ⚔️ CLASH — l'Arène
        // ════════════════════════════════════════════════════════════
        // ⚠️ `soustitre` ET PAS `anime`, ET `img` EST UN CHEMIN COMPLET.
        // Les deux viennent du theme (voir `THEMES` dans server-clash.js) :
        // sur les series la ligne sous le nom porte l ANNEE, et la jaquette
        // vit dans `/animepic/` et non `/rushpic/`. Les deux dossiers etaient
        // ecrits en dur ICI et dans `clashFond` — avec un second axe il
        // aurait fallu y recopier la regle du serveur, donc deux verites.
        clashCarte(c) {
            const p = c === 'g' ? this.clash.gauche : this.clash.droite;
            if (!p) return { nom: '', soustitre: '', src: '', valeur: null };
            return {
                nom: p.nom, soustitre: p.soustitre,
                src: p.img,
                // ⚠️ `undefined` VEUT DIRE « le serveur ne l'a pas envoyé »,
                // et on le traduit en `null` pour que le gabarit n'ait qu'un
                // seul cas à tester. Zéro serait un chiffre, pas une absence.
                valeur: p.valeur === undefined ? null : p.valeur,
            };
        },
        clashFond(c) {
            const p = c === 'g' ? this.clash.gauche : this.clash.droite;
            return p ? `url('${p.img}')` : 'none';
        },
        clashAffiche(c) {
            return (this.clash.montre[c] || 0).toLocaleString('fr-FR');
        },

        // Le nombre monte de zéro à sa valeur. Courbe exponentielle amortie :
        // il part vite et se pose, ce qui laisse lire les derniers chiffres.
        clashCompter(cote, vers, duree = 1100) {
            const t0 = performance.now();
            // ⚠️ UN TIC TOUTES LES 60 ms, PAS UN PAR IMAGE. À soixante images
            // par seconde le compteur ferait soixante sons par seconde : une
            // bouillie, et autant d'oscillateurs créés pour rien.
            let dernier = 0;
            const pas = (t) => {
                const k = Math.min(1, (t - t0) / duree);
                const e = 1 - Math.pow(2, -10 * k);
                this.clash.montre[cote] = Math.round(vers * e);
                if (k < 1 && t - dernier > 60) { this.clashSonTic(); dernier = t; }
                if (k < 1) requestAnimationFrame(pas);
                else this.clash.montre[cote] = vers;
            };
            requestAnimationFrame(pas);
        },

        // 🎯 Poser l axe compare.
        //
        // ⚠️ IL REPOSE AUSSI LE SOUS-THEME, et ce n est pas une politesse :
        // `/admin/clash/set-theme` REMET le filtre a « tout » cote serveur
        // (sans quoi un salon garderait un filtre que le tirage ignore).
        // L ecrire ici aussi, c est tenir les deux cotes d accord sur-le-champ
        // au lieu d attendre la diffusion — la seconde ligne du tiroir doit
        // montrer « Anime » a la meme image que la premiere montre « Épisodes ».
        async clashPoserTheme(id) {
            if (this.clash.theme === id) return;
            await this.applySetting('/admin/clash/set-theme', { theme: id }, () => {
                this.clash.theme = id;
                this.clash.filtre = 'tout';
            });
        },
        // 🔍 Poser le sous-theme, c est-a-dire le filtre DANS l axe en cours.
        // Jamais l inverse de l ordre ci-dessus : poser le filtre puis l axe
        // effacerait le filtre, puisque `set-theme` le remet a son defaut.
        async clashPoserSousTheme(id) {
            if ((this.clash.filtre || 'tout') === id) return;
            await this.applySetting('/admin/clash/set-filtre', { filtre: id },
                () => { this.clash.filtre = id; });
        },

        clashChoisir(c) {
            if (!this.socket) return;
            if (this.clash.attend || !this.clash.gauche) return;
            this.clash.choisi = c;
            this.clash.attend = true;
            this.clashSonClic();
            this.socket.emit('clash-choix', { cote: c === 'g' ? 'gauche' : 'droite' });
        },

        clashSuivant() {
            if (!this.socket) return;
            this.socket.emit('clash-suivant');
        },

        // ── les sons, synthétisés ──────────────────────────────────
        // ⚠️ AUCUN FICHIER : un duel enchaîne clic, tics, victoire et casse
        // en moins de trois secondes, et quatre requêtes réseau pour ça
        // seraient quatre occasions d'arriver en retard. Repris du prototype,
        // où ils ont été réglés à l'oreille.
        // ⚠️ Et ils respectent le réglage du site — `soundMuted` et
        // `soundVolume`, comme `jouerSonJauge`. Un mode qui s'en affranchit
        // est un mode qu'on coupe au haut-parleur.
        clashTon(f, duree, type = 'sine', gain = .1, f2 = null) {
            if (this.soundMuted) return;
            const vol = Math.max(0, Math.min(1, (this.soundVolume || 0) / 100));
            if (!vol) return;
            const ctx = this._contexteAudio();
            if (!ctx) return;
            const t = ctx.currentTime;
            const o = ctx.createOscillator();
            const g = ctx.createGain();
            o.type = type;
            o.frequency.setValueAtTime(f, t);
            if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + duree);
            g.gain.setValueAtTime(gain * vol, t);
            // ⚠️ `exponential` et jamais `linear` jusqu'à zéro : une coupure
            // franche fait un « clac », c'est le signal qui tombe d'un coup.
            g.gain.exponentialRampToValueAtTime(.0001, t + duree);
            o.connect(g).connect(ctx.destination);
            o.start(); o.stop(t + duree);
        },
        clashSonClic()    { this.clashTon(900, .08, 'triangle', .08, 500); },
        clashSonTic()     { this.clashTon(1400, .03, 'square', .025); },
        clashSonSouffle() { this.clashTon(300, .25, 'sine', .05, 1200); },
        clashSonGagne() {
            this.clashTon(523, .18, 'triangle', .1);
            setTimeout(() => this.clashTon(784, .22, 'triangle', .1), 90);
            setTimeout(() => this.clashTon(1046, .4, 'triangle', .09), 180);
        },
        clashSonCasse() {
            this.clashTon(220, .5, 'sawtooth', .09, 55);
            this.clashTon(90, .4, 'sine', .2, 40);
        },

        // Un duel arrive : on remet tout à neuf et on relance l'arrivée.
        clashDuel(d) {
            if (!d) return;
            const cl = this.clash;
            cl.gauche = d.gauche; cl.droite = d.droite;
            cl.serie = d.serie; cl.record = d.record;
            cl.choisi = null; cl.gagnant = null; cl.casse = null;
            cl.boite = null; cl.attend = false; cl.rupture = false;
            cl.pulseSerie = false; cl.pulseRecord = false;
            // Le chiffre de gauche est déjà connu quand le tenant reste :
            // il ne doit pas remonter de zéro, il était là avant le duel.
            cl.montre = { g: (d.gauche && d.gauche.valeur) || 0, d: 0 };
            cl.tour++;
            // La droite est toujours neuve ; la gauche seulement si le
            // serveur ne l'a pas gardée du duel précédent.
            cl.anime = { g: !d.gardee, d: true };
            this.clashSonSouffle();
            setTimeout(() => { this.clash.anime = { g: false, d: false }; }, 650);
        },

        // Le verdict : les deux chiffres montent, puis la perdante casse.
        clashVerdict(v) {
            if (!v || !v.ok) return;
            const cl = this.clash;
            // On complète les cartes avec ce que le serveur vient de livrer.
            if (cl.gauche) cl.gauche = { ...cl.gauche, valeur: v.gauche.valeur };
            if (cl.droite) cl.droite = { ...cl.droite, valeur: v.droite.valeur };
            const dejaVu = cl.montre.g > 0;
            if (!dejaVu) this.clashCompter('g', v.gauche.valeur);
            this.clashCompter('d', v.droite.valeur);

            // ⚠️ LA CASSE PART À 1 430 ms. Le décompte dure 1 100 ms. Trois
            // réglages le 5 déc. 2026 : 1 180 au départ, puis 1 480 sur sa
            // demande (« 300 ms de plus », le temps de LIRE les deux
            // nombres), puis 1 430 — 50 ms repris une fois le reste en place.
            // Elle part que l'on ait vu juste ou non : c'est la carte qui
            // vaut le MOINS qui casse, jamais celle qu'on a cliquée.
            setTimeout(() => {
                const perdant = v.perdant === 'gauche' ? 'g' : 'd';
                cl.gagnant = perdant === 'g' ? 'd' : 'g';
                cl.boite = this.clashBoite(perdant);
                cl.casse = perdant;
                // ⚠️ ON COMPARE AVANT D'ÉCRIRE. Le bond ne doit se jouer que
                // si le chiffre MONTE : à la défaite le serveur renvoie la
                // série atteinte, donc l'affectation seule ne dit pas si
                // c'est une progression ou le dernier état avant la coupure.
                const monteSerie = v.juste && v.serie > cl.serie;
                const monteRecord = v.record > cl.record;
                cl.serie = v.serie; cl.record = v.record;
                cl.pulseSerie = monteSerie;
                cl.pulseRecord = monteRecord;
                setTimeout(() => {
                    this.clash.pulseSerie = false;
                    this.clash.pulseRecord = false;
                }, 800);
                // ⚠️ LA SÉRIE ATTEINTE S'AFFICHE AVANT D'ÊTRE BARRÉE. Le
                // serveur renvoie le compte atteint, pas zéro — c'est ce
                // nombre qu'on raye, et il repasse à zéro tout seul au duel
                // suivant. L'afficher déjà à zéro ne montrerait rien à couper.
                cl.rupture = !v.juste;
                this.clashSonCasse();
                if (v.juste) this.clashSonGagne();
            }, 1430);

            // ⚠️ ON ENCHAÎNE TOUJOURS, qu'on ait gagné ou perdu. Il y avait
            // ici un écran de fin qui attendait un clic sur « Rejouer » :
            // il coupait le jeu toutes les cinq manches. `clashSuivant`
            // remet la série à zéro côté serveur et garde le record.
            setTimeout(() => this.clashSuivant(), 2750);
        },

        // ⚠️ LE CALQUE DES MORCEAUX EST MESURÉ, PAS DEVINÉ. Il doit recouvrir
        // exactement la carte, et la carte est dimensionnée en `vh` avec un
        // ratio : la calculer en JS la ferait diverger du CSS au premier
        // changement de `--cl-h-carte`.
        clashBoite(cote) {
            const camp = document.querySelector('.clash-camp.' + (cote === 'g' ? 'g' : 'd'));
            const carte = camp && camp.querySelector('.clash-carte');
            if (!carte) return null;
            const r = carte.getBoundingClientRect();
            const p = carte.parentElement.getBoundingClientRect();
            return {
                left: (r.left - p.left) + 'px', top: (r.top - p.top) + 'px',
                width: r.width + 'px', height: r.height + 'px',
            };
        },

        diveSuivant() {
            if (this.dive.jattends || !this.socket) return;
            // ⚠️ EN MÊLÉE, ON N'ATTEND PERSONNE. `jattends` grise le bouton et
            // écrit « on attend les autres » — vrai en tour par tour, où la
            // question suivante ne part que lorsque tout le monde a cliqué ;
            // faux ici, où elle part pour soi seul. Laisser le drapeau aurait
            // affiché une attente qui n'existe pas, juste avant une question
            // qui arrive dans la milliseconde.
            if (this.dive.tourParTour) this.dive.jattends = true;
            this.socket.emit('dive-suivant');
        },

        // ⚠️ DEUX CANVAS PLEIN ECRAN ANIMES EN MEME TEMPS, C EST UN DE TROP.
        //
        // `#particles-js` tourne depuis le chargement de la page et ne
        // s arrete jamais : il n est lie a aucun ecran. Pendant Dive, il
        // repeint donc 1600×1000 pixels de lucioles DERRIERE un monde qui
        // en repeint autant. Adem l a senti tout de suite — « quand c est
        // une grosse plongee ca lague de fou alors que dans le prototype ca
        // lague pas » : le prototype, lui, est une page seule.
        //
        // ⚠️ Le CACHER NE SUFFIRAIT PAS. `display: none` supprime la
        // peinture mais pas la boucle : particles.js continuerait de
        // calculer cinquante positions par image. On le detruit donc
        // vraiment, par son API (`destroypJS`), et on le relance en
        // sortant.
        arreterParticules() {
            try {
                const dom = window.pJSDom;
                if (!dom || !dom.length) return;
                dom.forEach((d) => {
                    if (d && d.pJS && d.pJS.fn && d.pJS.fn.vendors) d.pJS.fn.vendors.destroypJS();
                });
                window.pJSDom = [];
                this._particulesCoupees = true;
            } catch (e) { /* pas de particules : rien a arreter */ }
        },
        reprendreParticules() {
            if (!this._particulesCoupees) return;
            this._particulesCoupees = false;
            try { if (typeof particlesJS === 'function') this.initParticles(); } catch (e) {}
        },

        // Monte le monde. Appelé quand l écran apparaît, jamais avant : le
        // canvas n existe pas tant que le `v-if` est faux.
        monterDive() {
            const M = window.DiveMonde;
            const cv = this.$refs.diveMonde;
            // ⚠️ LE CANVAS PEUT NE PAS ÊTRE LÀ, et abandonner sans rien dire
            // était la moitié du bug : si l événement de reprise arrive avant
            // que le `v-if` ne soit passé, on repartait les mains vides et
            // RIEN NE RÉESSAYAIT. On redemande au prochain tick, trois fois,
            // puis on renonce — mieux vaut une boucle bornée qu un écran noir.
            if (!M) return;
            if (!cv) {
                this._diveEssais = (this._diveEssais || 0) + 1;
                if (this._diveEssais <= 3) this.$nextTick(() => this.monterDive());
                return;
            }
            this._diveEssais = 0;
            // ⚠️ LE GARDE-FOU EST LE CANVAS, PAS LE MINUTEUR. `_diveTic` dit
            // qu une boucle tourne, pas qu elle dessine dans le canvas qu on a
            // sous les yeux : `v-if` en fabrique un NEUF à chaque partie, et
            // le monde continuait de peindre dans l ancien, détaché du
            // document. D où l écran noir au relancement — vu par Adem le
            // 3 décembre 2026, capture à l appui.
            if (this._diveCanvas === cv && this._diveTic) return;
            this._diveCanvas = cv;
            this.arreterParticules();
            M.demarrer(cv, {
                decor: this.dive.decor,
                profondeur: this.dive.profondeur,
                record: this.dive.record,
            });
            this.diveSuivre();
            // ⚠️ ENTRÉE AVANCE, et l écouteur est posé sur le DOCUMENT parce
            // que le révélé n a pas de champ de saisie : il n y a rien qui
            // ait le focus, donc rien qui puisse recevoir la touche. Il se
            // retire au démontage, sinon une partie suivante en empilerait
            // un second et sauterait deux questions d un coup.
            this._diveClavier = (e) => {
                if (e.key !== 'Enter' || !this.dive.reveil || this.dive.jattends) return;
                e.preventDefault();
                this.diveSuivant();
            };
            document.addEventListener('keydown', this._diveClavier);
        },
        // ⚠️ UNE SEULE BOUCLE POUR LE CHRONO ET LA COULEUR, et elle tourne à
        // 10 Hz, pas à 60 : le canvas s anime tout seul dans sa propre
        // boucle. Celle-ci ne fait que recopier dans Vue ce qui doit se voir
        // en texte. Une boucle réactive à 60 Hz rendrait tout le HUD à
        // chaque image pour un chiffre qui change une fois par seconde.
        diveSuivre() {
            clearInterval(this._diveTic);
            this._diveTic = setInterval(() => {
                const M = window.DiveMonde;
                if (!M) return;
                this.dive.profondeur = Math.round(M.profondeur());
                const z = M.zone();
                if (z) { this.dive.zone = z.n; this.dive.couleurZone = z.c; }
                // ⚠️ ON NE TOUCHE PLUS À `part` ICI, ET C'ÉTAIT LE BUG DU
                // SOUFFLE QUI N'AVANÇAIT PAS. La barre est pilotée par une
                // transition CSS lancée une fois par question (voir
                // `diveLancerSouffle`) ; cette boucle en recopiait par-dessus
                // la valeur « vraie » dix fois par seconde. Chaque écriture
                // RELANÇAIT la transition — vers une cible à peine plus basse,
                // mais avec la durée du souffle entier. La barre repartait
                // donc toutes les 100 ms pour un voyage de douze secondes
                // qu'elle ne finissait jamais : au moment où le temps tombait
                // à zéro, elle en était encore aux deux tiers. Signalé par
                // Adem le 3 décembre 2026, capture à l'appui — douze secondes
                // affichées, barre pleine.
                // `reste` reste calculé : il sert au rouge des cinq dernières
                // secondes, et il ne pilote aucune transition.
                if (this.dive.finA) {
                    this.dive.reste = Math.max(0, (this.dive.finA - Date.now()) / 1000);
                }
                // Le décompte du dévoilement, dans la même boucle : un
                // deuxième minuteur pour un chiffre qui change une fois par
                // seconde n'aurait rien apporté.
                if (this.dive.finReveil) {
                    this.dive.resteReveil =
                        Math.max(0, Math.ceil((this.dive.finReveil - Date.now()) / 1000));
                }
            }, 100);
        },

        // ⚠️ LE SOUFFLE SE LANCE EN DEUX TEMPS, ET IL FAUT FORCER UNE MESURE
        // ENTRE LES DEUX. On remet la barre pleine sans transition, puis on
        // la lance vers zéro avec la durée du souffle.
        //
        // `$nextTick` seul ne suffit PAS : Vue écrit bien les deux styles dans
        // le DOM, mais le navigateur regroupe les changements d'un même cycle
        // avant de recalculer. Il pouvait donc ne jamais voir l'état
        // « pleine », partir d'une valeur intermédiaire, et la barre se
        // retrouvait à mi-course quand le chrono tombait à zéro. Lire
        // `offsetWidth` force le calcul immédiat : le navigateur DOIT résoudre
        // le style courant pour répondre. C'est le seul moyen fiable de rendre
        // le premier état observable.
        //
        // ⚠️ ET C'EST LE SEUL ENDROIT QUI ÉCRIT `part`. Une question qui
        // arrive et une reprise après reconnexion passent toutes les deux
        // par ici : la reprise posait `part: 1` sans jamais lancer la
        // descente, et la barre serait restée pleine jusqu'au bout.
        // ⚠️ UN SEUL ENDROIT QUI PARLE AU MONDE DES VOISINS, et il est appelé
        // de quatre endroits : le départ, chaque question, chaque
        // dévoilement, et la reprise après reconnexion. Les trois premiers
        // posent sans voyage (`duree` nulle) — ils ne font que dire où tout
        // le monde se trouve ; seul le dévoilement fait descendre, et il
        // passe `avant`, la carte des profondeurs d'où chacun part.
        //
        // ⚠️ RÉPÉTÉ À CHAQUE QUESTION, ET C'EST VOULU. C'est idempotent (même
        // liste, même profondeurs, aucun mouvement), et ça rattrape tout seul
        // un joueur arrivé ou parti entre deux manches.
        diveVoisins(classement, duree, avant) {
            const M = window.DiveMonde;
            if (!M) return;
            M.voisins((classement || [])
                .filter((c) => c.playerId !== this.playerId)
                .map((c) => ({
                    id: c.playerId, nom: c.username,
                    de: avant && avant.has(c.playerId) ? avant.get(c.playerId) : c.profondeur,
                    a: c.profondeur,
                })), duree || 0);
        },

        diveLancerSouffle(secondes) {
            this.dive.glisse = '0s';
            this.dive.part = 1;
            if (!(secondes > 0)) { this.dive.part = 0; return; }
            this.$nextTick(() => {
                const barre = this.$refs.diveBarre;
                if (barre) void barre.offsetWidth;
                this.dive.glisse = `${secondes}s`;
                this.dive.part = 0;
            });
        },
        // ⚠️ LA BULLE QUI CÈDE REMPLACE UN TEXTE, elle porte donc une
        // information et pas seulement du décor. `eclat` est le numéro de la
        // bulle en train de se briser (1 ou 2), remis à zéro quand c est
        // fini — sans ça la classe resterait et la bulle suivante naîtrait
        // déjà cassée. Le délai suit la durée de `dive-brise` dans la feuille.
        diveEclater(n) {
            this.dive.eclat = n;
            clearTimeout(this._diveEclatT);
            this._diveEclatT = setTimeout(() => { this.dive.eclat = 0; }, 820);
        },
        // 🏁 Le compte à rebours final. Le serveur envoie ce qu'il RESTE (en
        // ms), et l'échéance se fabrique sur notre montre — jamais l'inverse,
        // voir le point d'horloge du CLAUDE.md. La partie se clôt côté
        // serveur ; ici on ne fait que l'afficher.
        diveFinaleDemarrer(resteMs, totalMs) {
            clearInterval(this._diveFinaleT);
            this.dive.finaleTotal = totalMs || 60000;
            this.dive.finaleFin = Date.now() + Math.max(0, resteMs || 0);
            const tic = () => {
                const s = Math.max(0, Math.ceil((this.dive.finaleFin - Date.now()) / 1000));
                this.dive.finaleSec = s;
                if (!s) { clearInterval(this._diveFinaleT); this._diveFinaleT = null; }
            };
            tic();
            if (this.dive.finaleSec) this._diveFinaleT = setInterval(tic, 250);
        },
        diveFinaleArreter() {
            clearInterval(this._diveFinaleT);
            this._diveFinaleT = null;
            this.dive.finaleFin = 0;
            this.dive.finaleSec = 0;
        },
        // « 0:47 », comme une horloge de match.
        diveFinaleTexte() {
            // Au repos (compte pas encore lancé), la minute entière : c'est ce
            // que le chrono grisé du panneau « terminé » annonce d'avance.
            const s = this.dive.finaleSec || Math.round((this.dive.finaleTotal || 60000) / 1000);
            return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0');
        },

        demonterDive() {
            this.diveFinaleArreter();
            clearInterval(this._diveTic);
            this._diveTic = null;
            clearTimeout(this._diveEclatT);
            clearTimeout(this._diveViesT);
            this.dive.eclat = 0;
            // Le canvas retenu part avec la boucle : la partie suivante en
            // aura un autre, et comparer avec celui d avant n aurait aucun sens.
            this._diveCanvas = null;
            if (this._diveClavier) {
                document.removeEventListener('keydown', this._diveClavier);
                this._diveClavier = null;
            }
            if (window.DiveMonde) window.DiveMonde.arreter();
            this.reprendreParticules();
        },

        envoyerDive() {
            const texte = (this.dive.saisie || '').trim();
            if (!texte || this.dive.aRepondu || !this.socket) return;
            this.socket.emit('dive-saisie', { texte });
        },

        // Le retour du serveur sur une saisie. Il ne dit JAMAIS combien de
        // mètres — ils n existent pas encore, ils dépendent de ce que les
        // autres auront répondu.
        diveVerdict(v) {
            if (v.ok) {
                this.dive.aRepondu = true;
                this.dive.saisie = '';
                // ⚠️ LA RÉPONSE POSÉE N'EST PLUS UNE PHRASE DE RETOUR, c'est
                // l'écran lui-même : le champ et le bouton s'effacent, et le
                // mot prend leur place en grand (voir `.dive-posee`). D'où
                // `maRep` à côté de `fb` — le premier porte le mot, le second
                // ne sert plus qu'aux refus. Laisser « posée » dans `fb`
                // aurait écrit deux fois la même chose, l'une sous l'autre.
                this.dive.maRep = v.nom;
                this.dive.fb = '';
                this.dive.fbType = '';
                return;
            }
            this.dive.secoue = false;
            this.$nextTick(() => { this.dive.secoue = true; });
            if (window.DiveSon) window.DiveSon.rate();
            if (v.raison === 'brulee') {
                this.dive.fbType = 'brule';
                // ⚠️ IMPERSONNEL (Adem, 7 déc. 2026). Avec « Doublons : Non »
                // le refus vient de n'importe quel joueur : « tu l'as déjà
                // donnée » se lisait faux chez qui ne l'avait jamais tapée.
                this.dive.fb = `« ${v.nom} » : cette réponse a déjà été donnée.`;
            } else if (v.raison === 'deja') {
                this.dive.fbType = '';
                this.dive.fb = 'Tu as déjà répondu à cette question.';
            } else {
                this.dive.fbType = 'rate';
                this.dive.fb = `« ${v.texte} » : introuvable, essaie autre chose.`;
            }
            clearTimeout(this._diveFb);
            this._diveFb = setTimeout(() => {
                this.dive.secoue = false;
                if (this.dive.fbType !== 'pose') { this.dive.fb = ''; this.dive.fbType = ''; }
            }, 2200);
        },

        basculerFamilleDive(id) {
            const choisies = (this.dive.familles || []).slice();
            const i = choisies.indexOf(id);
            if (i >= 0) {
                if (choisies.length === 1) return;
                choisies.splice(i, 1);
            } else {
                choisies.push(id);
            }
            this.applySetting('/admin/dive/set-familles', { familles: choisies }, () => {
                this.dive.familles = choisies;
            });
        },

        nomFiltreRush(id) {
            const f = (this.rush.filtres || []).find(x => x.id === id);
            return f ? f.label : 'Tout';
        },

        // Pas de touche Entrée : on envoie à chaque frappe et le serveur ne
        // répond que si ça correspond. Le débit est bridé pour ne pas inonder
        // la socket quand quelqu'un tape vite.
        envoyerSaisieRush() {
            const texte = this.rush.texte;
            if (!texte || !this.socket) return;
            const maintenant = Date.now();
            if (this._rushDernierEnvoi && maintenant - this._rushDernierEnvoi < 60) {
                clearTimeout(this._rushRetard);
                this._rushRetard = setTimeout(() => this.envoyerSaisieRush(), 70);
                return;
            }
            this._rushDernierEnvoi = maintenant;
            this.socket.emit('rush-saisie', { texte });
        },

        // La barre du portrait repart d'où elle en était après un rechargement.
        // Un délai négatif place l'animation à l'instant voulu : elle garde donc
        // sa durée pleine, et seule sa position de départ change.
        styleLimiteRush() {
            const d = this.rush.limite;
            if (!d) return {};
            const ecoule = this.rush.limiteA
                ? Math.min(d, Math.max(0, d - (this.rush.limiteA - Date.now()) / 1000))
                : 0;
            return { animationDuration: d + 's', animationDelay: (-ecoule).toFixed(2) + 's' };
        },

        passerRush() {
            if (this.socket && this.rush.portrait) this.socket.emit('rush-passer');
            // Cliquer sur le bouton retire le curseur du champ : sans ça, il
            // fallait recliquer dedans avant de pouvoir taper le nom suivant.
            this.focusRush();
        },

        // 💡 Brûler un joker : on passe le portrait sans casser sa série.
        //
        // ⚠️ Le client ne décrémente RIEN de lui-même — le compte redescend
        // quand le serveur le dit, dans `rush-portrait`. Le faire ici aussi
        // aurait retiré deux ampoules pour un seul joker à la moindre
        // latence, et surtout fait mentir l'écran à un refus du serveur.
        utiliserJokerRush() {
            if (!this.rush.jokers || this.rush.jokersRestants <= 0) return;
            if (!this.rush.portrait || !this.socket) return;

            // L'ampoule qui part est celle du BOUT de la rangée : on vide la
            // réserve par la droite, donc l'index est le dernier allumé.
            this.rush.jokerCasse = this.rush.jokersRestants - 1;
            clearTimeout(this.rush._jokerT);
            this.rush._jokerT = setTimeout(() => { this.rush.jokerCasse = -1; }, 620);

            // ⚠️ `ascJoker`, le son de l'ampoule d'Ascension — pas une clef
            // neuve. Même dessin, même son, même sens : c'est ce qui fait
            // qu'on comprend le geste sans l'avoir appris. Et inventer
            // `rushJoker` ici aurait été muet, `playSound(undefined)` sortant
            // en silence — c'est ce qui a rendu Codanime sans bruit pendant
            // des parties entières.
            this.playSound(this.sounds.ascJoker);
            this.socket.emit('rush-joker');
            this.focusRush();
        },

        focusRush() {
            this.$nextTick(() => {
                const champ = document.getElementById('rushInput');
                if (champ) champ.focus();
            });
        },

        // Le décompte tourne côté client : le serveur donne l'heure de fin, on
        // n'a pas besoin d'un message par seconde pour trente joueurs.
        // ⚠️ L'échéance est fabriquée sur NOTRE horloge, à partir du temps
        // restant envoyé par le serveur — et non à partir de `finA`, qui est
        // une date de l'horloge du SERVEUR.
        //
        // Les comparer revenait à supposer les deux machines à l'heure. Une
        // horloge en retard de trois secondes affichait « 3 s » au moment où le
        // serveur arrêtait la manche : la partie semblait se couper avant la
        // fin, sans rien pour l'expliquer. La latence du réseau (quelques
        // dizaines de millisecondes) est sans commune mesure avec cet écart.
        //
        // `finA` reste accepté en repli : pendant un déploiement, un client
        // neuf peut recevoir un message d'un serveur qui ne l'envoie pas encore.
        lancerChronoRush(finA, reste) {
            clearInterval(this.rush._tic);
            const fin = (typeof reste === 'number')
                ? Date.now() + reste
                : finA;
            const tic = () => {
                const r = Math.max(0, Math.ceil((fin - Date.now()) / 1000));
                this.rush.reste = r;
                if (r <= 0) clearInterval(this.rush._tic);
            };
            tic();
            this.rush._tic = setInterval(tic, 250);
            // 💨 Les lignes de vitesse vivent exactement le temps de la
            // manche. ⚠️ Au `$nextTick` : le canevas n'est pas encore dans la
            // page quand le chrono part, et `querySelector` rendrait null.
            this.$nextTick(() => this.lancerLignesRush());
        },

        // ⚠️ TOUT S'ARRÊTE ICI, pas seulement l'horloge : la boucle des lignes
        // et les minuteurs du HUD. Une boucle `requestAnimationFrame` laissée
        // derrière tourne jusqu'au rechargement de la page — on ne la voit
        // pas, elle réveille le processeur toutes les seize millisecondes.
        arreterChronoRush() {
            clearInterval(this.rush._tic);
            this.rush._tic = null;
            this.arreterLignesRush();
            this.viderHudRush();
        },

        // ════════════════════════════════════════════
        // ✅❌ CHOICE
        // ════════════════════════════════════════════
        // ⚠️ Le chrono se fabrique sur un RESTE, jamais sur une échéance du
        // serveur : comparer son horloge à la nôtre fait finir le compte
        // avant ou après la vraie fin. `maintenant()` corrige en plus l'écart
        // mesuré à la connexion, donc on l'utilise des deux côtés.
        lancerChronoChoice(reste) {
            clearInterval(this.ch._tic);
            this.ch.finA = this.maintenant() + (reste || 0);

            // ⚠️ La JAUGE ne dépend plus de ce minuteur : elle coule par une
            // animation CSS, calée une fois ici. Le délai NÉGATIF la place au
            // bon endroit si l'on arrive en cours de manche — après un
            // rafraîchissement, par exemple. Le minuteur ne sert plus qu'à
            // savoir quand passer en urgence, donc un pas grossier suffit.
            const total = (this.ch.duree || 8) * 1000;
            this.ch.styleJauge = {
                animationDuration: total + 'ms',
                animationDelay: -(total - (reste || 0)) + 'ms',
            };

            const tic = () => {
                const r = Math.max(0, this.ch.finA - this.maintenant());
                this.ch.reste = r;
                if (r <= 0) { clearInterval(this.ch._tic); this.ch._tic = null; }
            };
            tic();
            this.ch._tic = setInterval(tic, 250);
        },

        // ══════════════════════════════════════════════════════════
        // 🕵️ CODANIME
        // ══════════════════════════════════════════════════════════

        // ⚠️ Le serveur envoie un RESTE en millisecondes, jamais une
        // échéance : son horloge n'est pas la mienne. On fabrique l'échéance
        // sur SA montre via `maintenant()`, qui porte l'écart mesuré.
        lancerChronoCodanime(reste) {
            clearInterval(this.cod._tic);
            this.cod.finA = this.maintenant() + (reste || 0);
            const tic = () => {
                const r = Math.max(0, this.cod.finA - this.maintenant());
                this.cod.reste = r;
                if (r <= 0) { clearInterval(this.cod._tic); this.cod._tic = null; }
            };
            tic();
            this.cod._tic = setInterval(tic, 250);

            // ⚠️ LA JAUGE N'EST PAS DESSINÉE PAR LE MINUTEUR. Elle l'était, et
            // ça SACCADAIT : la largeur ne changeait que quatre fois par
            // seconde, et la transition de 250 ms rattrapait chaque saut en
            // retard d'un cran. À l'œil, un trait qui avance par à-coups.
            //
            // On pose donc UNE SEULE transition, de la largeur actuelle à
            // zéro, étalée sur tout le temps qu'il reste : le navigateur
            // l'anime sur le compositeur, image par image, et le minuteur ne
            // sert plus qu'à la logique (le seuil d'urgence, la disparition).
            //
            // ⚠️ Les deux valeurs doivent être posées sur DEUX IMAGES
            // différentes — `$nextTick` pour que la première soit rendue,
            // `requestAnimationFrame` pour que le navigateur l'ait peinte.
            // Écrites dans la même image, il n'y a pas de changement à
            // animer et la jauge saute directement à zéro.
            const total = Math.max(1, (this.cod.dureePhase || 90) * 1000);
            this.cod.jauge = { pc: Math.min(100, ((reste || 0) / total) * 100), ms: 0 };

            // ⚠️ ON ATTEND QUE LA JAUGE EXISTE DANS LE DOCUMENT, et pas
            // seulement la prochaine image. C était le bug du
            // rafraichissement : au retour sur la page, l etat arrive
            // avant que `cod.chrono` ait sa valeur, donc le `v-if` de la
            // jauge est encore faux a l image ou l on posait la
            // transition. Elle n etait jamais posee sur un element reel ;
            // la jauge naissait ensuite a sa valeur FINALE, c est-a-dire
            // a zero, et le temps s ecoulait sans que rien ne bouge.
            // On reessaie dix fois a 60 ms — six dixiemes de seconde, bien
            // au-dela du montage d un element, et borne pour qu une phase
            // sans chrono ne laisse pas une boucle derriere elle.
            // ⚠️ ON ECRIT LES DEUX ETATS DIRECTEMENT SUR L ELEMENT, pas
            // par la liaison Vue. Mesure a l appui : la jauge restait a
            // 0 % de bout en bout. Passer par `cod.jauge` demande deux
            // rendus de Vue, et rien ne garantit que le PREMIER ait ete
            // PEINT quand le second arrive — or une transition CSS ne
            // part que d une valeur deja peinte. Sans point de depart
            // peint, le navigateur saute a l arrivee : largeur zero,
            // tout de suite, et le temps s ecoule sans que rien ne
            // bouge. En ecrivant sur le style, on peut forcer la
            // peinture entre les deux (`offsetWidth`) et la transition
            // a enfin d ou partir.
            // ⚠️ `querySelectorAll` ET NON `querySelector` : IL Y A DEUX
            // JAUGES DANS LE DOCUMENT. Celle du bandeau du haut sert sur
            // telephone, celle de la colonne sur grand ecran, et l autre
            // reste montee en `display: none`. `querySelector` renvoyait
            // la premiere du document — la masquee — donc on posait la
            // transition sur un element qui n a pas de boite de rendu,
            // pendant que la visible restait a zero. C est tout le bug :
            // le correctif precedent ecrivait au bon moment, au mauvais
            // endroit.
            // ⚠️ Une transition ne part QUE d une valeur deja peinte,
            // d ou le `offsetWidth` entre les deux ecritures : sans lui,
            // le navigateur saute a l arrivee.
            const poser = (essai) => {
                if (!this.cod._tic) return;          // la manche s est terminee
                const fils = document.querySelectorAll('.cod-jauge-fil');
                if (!fils.length) {
                    if (essai < 10) setTimeout(() => poser(essai + 1), 60);
                    return;
                }
                // Le reste est RECALCULE : entre la pose initiale et ce
                // moment-la il a pu s ecouler une demi-seconde, et une
                // transition qui part d une duree perimee finit en avance.
                const r = Math.max(0, this.cod.finA - this.maintenant());
                const pc = Math.min(100, (r / total) * 100) + '%';
                fils.forEach((el) => {
                    el.style.transitionDuration = '0ms';
                    el.style.width = pc;
                });
                void fils[0].offsetWidth;            // la peinture, forcee
                fils.forEach((el) => {
                    el.style.transitionDuration = r + 'ms';
                    el.style.width = '0%';
                });
                // Et l etat suit le DOM, pour que le prochain rendu de Vue
                // ne vienne pas reecrire par-dessus avec l ancienne valeur.
                this.cod.jauge = { pc: 0, ms: r };
            };
            this.$nextTick(() => requestAnimationFrame(() => poser(0)));
        },

        // ⚠️ LA JAUGE S'ARRÊTE, ELLE NE DISPARAÎT PAS. Pendant la révélation
        // d'une carte le serveur gèle l'horloge — le battement d'une seconde
        // et demie est une animation qu'on regarde, pas du temps de
        // réflexion — et il envoie `gele` avec ce qu'il reste. Sans ce
        // traitement, « pas d'échéance » se lisait « pas de chrono » : la
        // barre s'éclipsait à chaque bonne carte et revenait juste après.
        // Un compteur qui clignote comme ça se lit comme une panne.
        figerChronoCodanime(reste) {
            clearInterval(this.cod._tic);
            // ⚠️ `_tic` à null : c'est le drapeau que lit la pose différée de
            // `lancerChronoCodanime` pour savoir si elle a encore un sens.
            // Une pose en vol écrirait par-dessus le gel une transition
            // jusqu'à zéro.
            this.cod._tic = null;
            this.cod.reste = reste || 0;
            this.cod.finA = this.maintenant() + (reste || 0);
            const total = Math.max(1, (this.cod.dureePhase || 90) * 1000);
            const pc = Math.min(100, ((reste || 0) / total) * 100);
            this.cod.jauge = { pc, ms: 0 };
            // ⚠️ ET ON L'ÉCRIT AUSSI SUR L'ÉLÉMENT, après le rendu. La liaison
            // Vue suffirait à poser les deux valeurs, mais pas dans le bon
            // ORDRE : elle écrit `width` avant `transition-duration`, donc la
            // nouvelle largeur partirait avec l'ancienne durée — le trait
            // reprendrait sa course vers zéro au lieu de se figer. Ici la
            // durée tombe d'abord.
            this.$nextTick(() => {
                document.querySelectorAll('.cod-jauge-fil').forEach((el) => {
                    el.style.transitionDuration = '0ms';
                    el.style.width = pc + '%';
                });
            });
        },

        arreterChronoCodanime() {
            clearInterval(this.cod._tic);
            this.cod._tic = null;
            this.cod.reste = 0;
            this.cod.finA = 0;
            this.cod.jauge = { pc: 0, ms: 0 };
        },

        // L'espion annonce SON NOMBRE. Le mot se dit à la voix — il est
        // public de toute façon, seule la répartition est secrète, et c'est
        // ce qui évite d'avoir à taper au doigt.
        // ⚠️ Le mot part AVEC le nombre, et le serveur le nettoie et le borne
        // lui-même : ce garde-ci n'est là que pour éviter un envoi vide, pas
        // pour valider quoi que ce soit.
        // ⚠️ Le champ REFUSE à la frappe ce que le serveur refuserait à
        // l'envoi : un seul mot, lettres et chiffres, le tiret toléré. Laisser
        // taper « lame tranchante » pour n'envoyer que « lame » serait pire
        // que de l'interdire — on croit avoir annoncé deux mots.
        //
        // ⚠️ Et l'on réécrit la valeur du champ quand le filtre a mordu : Vue
        // ne rerend pas si le modèle n'a pas changé, et le caractère refusé
        // resterait à l'écran. C'est le défaut classique d'un champ filtré.
        codMotSaisi(e) {
            const brut = e.target.value || '';
            const propre = (brut.trimStart().split(/\s+/)[0] || '')
                .replace(/[^\p{L}\p{N}-]/gu, '')
                .replace(/-{2,}/g, '-')
                .slice(0, 24);
            this.cod.saisieMot = propre;
            if (brut !== propre) e.target.value = propre;
        },

        codAnnoncer() {
            const n = parseInt(this.cod.saisieNombre, 10);
            // ⚠️ `n < -1` et non `n < 1` : zéro (« évitez tout ça ») et −1
            // (l'∞) sont des annonces valables, et ce sont justement les deux
            // plus fortes du jeu.
            if (!Number.isInteger(n) || n < -1) return;
            const mot = (this.cod.saisieMot || '').trim();
            if (!mot) return;
            this.socket.emit('codanime-indice', { nombre: n, mot });
        },

        codVoter(i) {
            if (!this.codPeutVoter) return;
            // ⚠️ On retient la carte visée AVANT d'envoyer : si le serveur
            // refuse, c'est elle qui doit trembler, et le refus arrive sans
            // dire sur quelle carte il porte.
            this.cod._visee = i;
            this.enfoncerCarte(i);
            this.socket.emit('codanime-vote', { i });
        },

        // ── La validation ──
        //
        // ⚠️ UN AUTRE GESTE QUE MARQUER, et c'est la règle du mode : on
        // marque autant de cartes qu'on veut sans rien risquer, et c'est un
        // SECOND geste — sur son propre avatar, posé au coin de la carte —
        // qui la retourne pour l'équipe entière.
        // ⚠️ `stop` SUR LE CLIC EST INDISPENSABLE. L'avatar est posé
        // au-dessus de la carte ; sans lui, le clic traverserait jusqu'à
        // `codVoter` et DÉMARQUERAIT la carte dans le même mouvement —
        // donc retirerait le droit d'engager juste avant que le serveur ne
        // le vérifie. C'est la seule façon d'échouer à engager sa propre
        // carte.
        codValider(i) {
            if (!this.codJePeuxEngager(i)) return;
            this.cod._visee = i;
            this.socket.emit('codanime-valider', { i });
        },

        // ── Puis-je engager cette carte, moi, maintenant ? ──
        //
        // ⚠️ IL SUFFIT D'AVOIR SA PROPRE MARQUE DESSUS. C'était
        // `codCarteMure(i)`, qui comparait le nombre de marques au `seuil`
        // envoyé par le serveur — l'unanimité des agents présents. Le seuil
        // n'existe plus : ce qui autorise le geste n'est plus un COMPTE mais
        // une APPARTENANCE, et c'est ce qui rend l'avatar le bon bouton.
        // Chacun engage sur sa marque, donc chacun a son propre bouton, et
        // il est déjà à l'écran — son visage.
        codJePeuxEngager(i) {
            if (!this.codPeutVoter) return false;
            const c = this.cod.grille && this.cod.grille.find(x => x.i === i);
            if (!c || c.revelee) return false;
            return this.codJaiVote(i);
        },

        // L'enfoncement du clic. ⚠️ Il vit dans la CASE et non dans la carte :
        // la carte porte déjà un `transform` (le lever du survol, en
        // transition), et une animation qui en pose un second le REMPLACE —
        // c'est ce qui faisait retomber la carte de six pixels d'un coup,
        // le « petit saut bizarre » qu'on voyait sans savoir d'où il venait.
        // Deux éléments, deux transforms, ils se composent.
        // ⚠️ Remis à null d'abord : sans ça, deux clics de suite sur la même
        // carte ne rejoueraient rien — ni la classe ni l'onde n'auraient
        // quitté le DOM.
        enfoncerCarte(i) {
            clearTimeout(this.cod._presseT);
            this.cod.presse = null;
            this.$nextTick(() => { this.cod.presse = i; });
            this.cod._presseT = setTimeout(() => { this.cod.presse = null; }, 560);
        },

        codVoix(i) {
            const v = this.cod.votes[i];
            return v ? v.length : 0;
        },

        // ── Le survol d'une carte ──
        //
        // ⚠️ IL REMPLIT UN VIDE QUI EXISTAIT DÉJÀ. Pendant que l'espion
        // cherche son mot, la barre sous le plateau ne porte rien : une
        // bande vide au milieu de l'écran, le temps que sept personnes
        // attendent. Le nom du personnage et sa série viennent s'y poser,
        // à la place EXACTE qu'occupera l'indice — ce n'est donc pas un
        // élément de plus, c'est le même emplacement qui sert deux fois.
        // ⚠️ ELLE NE PEUT PAS S'APPELER `codSurvol`, ET C'EST CE QUI A
        // FAIT PERDRE UN QUART D'HEURE. Ce nom est DÉJÀ une donnée du
        // composant — le camp qu'on survole en déplaçant un joueur, côté
        // hôte. Une méthode et une donnée de même nom entrent en conflit :
        // la donnée gagne, la méthode disparaît, et l'appel du gabarit ne
        // pointe plus sur une fonction. Vue avale l'erreur par événement,
        // donc rien ne se passe et rien ne se dit.
        codViser(i) {
            this.cod.survol = (i === null || i === undefined) ? null : i;
        },

        // « Nom — Série », ou rien.
        // ⚠️ RIEN SUR UNE CARTE RETOURNÉE : son portrait a déjà cédé la
        // place à sa couleur, et nommer ce qu'on ne voit plus n'apprend
        // rien à personne.
        codCarteVisee() {
            const i = this.cod.survol;
            if (i === null || i === undefined) return null;
            const c = (this.cod.grille || []).find(x => x.i === i);
            if (!c || c.revelee || !c.nom) return null;
            return { nom: c.nom, anime: c.anime || '' };
        },

        // Les VOTANTS d'une carte, dans l'ordre où ils ont marqué.
        //
        // ⚠️ `rang` se compte DEPUIS LA DROITE (le dernier arrivé vaut 0) :
        // la rangée est ancrée au coin haut droit de la carte et pousse vers
        // la gauche. Quand quelqu'un marque, tous les autres voient leur
        // rang monter d'un cran — c'est ce changement, et lui seul, qui les
        // fait glisser en transition.
        //
        // ⚠️ Une vignette manquante ne fait pas disparaître le votant : il
        // garde son identifiant et tombe sur l'avatar par défaut. Un joueur
        // parti en cours de tour laisse sa voix sur le plateau (règle du
        // mode), et sa fiche peut ne plus être dans `equipes`.
        codVotants(i) {
            const v = (this.cod.votes || {})[i] || [];
            if (!v.length) return [];
            const f = this.codFiches;
            // ⚠️⚠️ LES ABSENTS NE PARAISSENT PLUS EN CREUX, ET C'EST LA
            // CONSÉQUENCE DIRECTE DE LA RÈGLE. Il y avait ici, sur la carte
            // la mieux marquée, un cercle pointillé et grisé par agent qui
            // n'avait pas encore cliqué, avec « on l'attend » en infobulle.
            // Il répondait à une vraie question — à trois agents,
            // « 2 voix sur 3 » ne dit pas QUI manque, et « il manque Yokai »
            // n'appelle pas le même geste que « il manque n'importe qui ».
            //
            // Mais on n'attend plus personne. Garder ces cercles, c'était
            // garder à l'écran la forme d'un compte à rebours qui ne compte
            // plus rien : un joueur y aurait lu « la carte n'est pas prête »
            // alors qu'elle part à son clic. Mieux vaut ne rien montrer
            // qu'une place vide qui n'attend personne. (Avec eux est partie
            // `codCarteMenee`, qui n'existait que pour choisir sur quelle
            // carte les dessiner.)
            const liste = v.map(id => f[id] || { playerId: id, username: '…', avatar: null });
            const n = liste.length;
            return liste.map((x, k) => ({ ...x, rang: n - 1 - k }));
        },

        // ⚠️ L'ÉCART SE RESSERRE QUAND ILS SONT NOMBREUX. Au pas normal,
        // sept visages — un salon à seize, donc sept agents par camp —
        // font 123 px de large sur une carte qui en vaut 118 : l'éventail
        // sortait par la gauche et recouvrait la carte voisine. Il se tasse
        // donc pour tenir dans 80 % de la carte, quel que soit le nombre.
        // Jusqu'à quatre, rien ne change : c'est le cas courant.
        codEcart(i) {
            // ⚠️ Le compte des VIGNETTES RENDUES, pas des voix : la carte qui
            // mène porte aussi les absents en creux, et c'est l'éventail
            // entier qui doit tenir dans la carte.
            const n = this.codVotants(i).length;
            if (n < 2) return 0.18;
            // ⚠️ 0,52 et non 0,85 : un visage vaut 0,3 du côté PLUS son
            // double anneau, deux fois 0,016, soit 0,332 — l'éventail
            // entier mesure donc 0,332 + (n−1) × pas. C'est cette SOMME
            // qu'on borne à 0,85 de la carte, et le reste à répartir vaut
            // 0,52. Oublier la largeur du premier visage laissait la
            // rangée dépasser d'exactement une tête ; oublier son anneau
            // la laisse dépasser de deux pixels, ce qui se voit moins mais
            // se voit quand même sur la carte voisine.
            return Math.min(0.18, 0.52 / (n - 1));
        },

        // La carte qu'on est en train de révéler, et elle seule : c'est
        // la seule qui porte la lame et ses étincelles.
        codBalaye(i) {
            return !!(this.cod.derniereCarte && this.cod.derniereCarte.i === i);
        },

        codJaiVote(i) {
            const v = this.cod.votes[i];
            return !!(v && v.includes(this.playerId));
        },

        // ⚠️ Celui-ci prend un JOUEUR, pas une carte : il dit si ce joueur-là
        // a déjà marqué quelque chose dans le tour en cours, et c'est ce que
        // son siège affiche. Confondre les deux donnait un rang entier allumé
        // ou éteint d'un bloc — la table des votes est indexée par carte.
        codAVote(playerId) {
            const v = this.cod.votes || {};
            for (const i in v) {
                if (Array.isArray(v[i]) && v[i].includes(playerId)) return true;
            }
            return false;
        },

        // Le rang d'un camp, dans l'ordre où l'on s'assoit : l'espion
        // d'abord — c'est lui qui parle — puis ses agents.
        // ⚠️ On fabrique la liste ICI plutôt que de la demander au serveur
        // sous une seconde forme : `cod.equipes` porte déjà tout, et deux
        // listes des mêmes joueurs se seraient mises à diverger.
        codRang(camp) {
            const e = this.cod.equipes;
            if (!e || !e[camp]) return [];
            const rang = [];
            const esp = e[camp].espionFiche;
            if (esp) rang.push({ ...esp, espion: true });
            else if (e[camp].espion) {
                // Un serveur resté sur l'ancienne version n'envoie que le nom.
                rang.push({ playerId: e[camp].espion, username: e[camp].espionNom || '—',
                            avatar: null, espion: true });
            }
            for (const a of (e[camp].agents || [])) rang.push({ ...a, espion: false });
            return rang;
        },

        // Le retard d'entrée d'une carte, compté en DIAGONALES et non en
        // rangées : les vingt-cinq cartes se posent alors depuis le coin haut
        // gauche en une vague, là où un retard linéaire les faisait tomber
        // ligne par ligne — cinq paquets de cinq, pas une vague.
        codDiag(i) {
            return Math.floor(i / 5) + (i % 5);
        },

        // Le pas-à-pas du nombre, borné par ce qu'il reste à trouver.
        codPasNombre(pas) {
            // ⚠️ `codNombres` est une propriété CALCULÉE, donc un tableau —
            // pas une méthode. L'appeler avec des parenthèses lève une
            // TypeError et blanchit la page, et `check:vue` ne l'aurait pas
            // vu : il ne lit que les appels du GABARIT, pas ceux du script.
            const l = this.codNombres;
            const k = l.indexOf(this.cod.saisieNombre);
            const j = Math.min(l.length - 1, Math.max(0, (k < 0 ? 1 : k) + pas));
            this.cod.saisieNombre = l[j];
        },

        // Les trois points d'attente se posent dans le rang de l'équipe DONT
        // C'EST LE TOUR, au-dessus de son espion. ⚠️ Sauf si cet espion c'est
        // moi : je n'attends pas après moi-même, j'ai le champ sous les yeux.
        codRangSonge(camp) {
            return this.cod.enCours && this.cod.phase === 'indice'
                && this.cod.tourDe === camp && !this.codMonTourDAnnoncer;
        },

        // Le bouton de masque ne paraît que dans MON rang, et seulement si je
        // suis espion : un agent n'a aucune couleur à masquer.
        codMasqueIci(camp) {
            return this.cod.jeSuisEspion && this.cod.monEquipe === camp;
        },

        // ── « On s'arrête » ────────────────────────────────────────
        //
        // ⚠️ Il n'est plus facultatif. Avec un indice à 0 ou à ∞, les coups
        // sont illimités : sans ce bouton, le seul moyen de rendre la main
        // serait de se tromper ou d'attendre le chrono.
        //
        // Il se pose dans MON rang, et seulement si je suis un agent du camp
        // qui joue : l'espion ne vote pas, et l'autre camp regarde.
        // ⚠️ DEUX QUESTIONS, ET IL FALLAIT LES SEPARER. « Ce bouton me
        // concerne-t-il ? » tient au ROLE et ne change pas de la partie :
        // un espion ne vote jamais, il ne doit jamais voir de Skip, meme
        // eteint. « Puis-je l actionner maintenant ? » tient au TOUR et
        // change sans arret. Tant que les deux etaient dans la meme
        // condition, on ne pouvait choisir qu entre deux defauts : un
        // bouton qui va et vient (et decale le rang), ou un bouton gris
        // que l espion n aurait jamais du voir.
        codSkipIci(camp) {
            return this.cod.enCours && !this.cod.jeSuisEspion
                && this.cod.monEquipe === camp;
        },
        codPasseIci(camp) {
            return this.codSkipIci(camp)
                && this.cod.phase === 'vote' && this.cod.tourDe === camp;
        },
        // ⚠️ IL Y AVAIT ICI `codJaiPasse` et `codPasseCompte` — l'état
        // « j'ai voté pour arrêter » et la pastille « 1/3 ». Le Skip n'est
        // plus un vote : le premier clic rend la main pour le camp, donc il
        // n'y a plus d'état intermédiaire à montrer, ni de compte à tenir.
        codPasser() {
            if (!this.codPeutVoter) return;
            this.socket.emit('codanime-passer');
        },

        // ── Les deux panneaux du téléphone ─────────────────────────
        //
        // ⚠️ Ils s'excluent. Deux voiles pleins écran l'un sur l'autre, et
        // l'on ne sait plus lequel on referme — d'autant que les deux
        // boutons restent visibles par-dessus.
        codBasculerCamps() {
            this.cod.voirHisto = false;
            this.cod.voirCamps = !this.cod.voirCamps;
        },
        codBasculerHisto() {
            this.cod.voirCamps = false;
            this.cod.voirHisto = !this.cod.voirHisto;
        },
        // On referme en touchant à côté. ⚠️ Posé sur TOUT le plateau, donc il
        // reçoit aussi les clics sur les cartes : d'où la sortie immédiate
        // quand rien n'est ouvert. Les boutons du coin arrêtent la
        // propagation de leur côté (`@click.stop`), sans quoi ouvrir un
        // panneau le refermerait dans la foulée.
        codFermerPanneaux() {
            if (!this.cod.voirCamps && !this.cod.voirHisto) return;
            this.cod.voirCamps = false;
            this.cod.voirHisto = false;
        },

        // ⚠️ Le battement s'éteint au SURVOL autant qu'au clic : il est là
        // pour signaler le bouton, pas pour exiger qu'on l'ouvre. Celui qui
        // sait déjà où sont les règles n'a pas à les lire pour avoir la paix.
        codReglesVues() { this.cod.reglesVues = true; },

        // ── Les coups qu'il reste ──────────────────────────────────
        //
        // ⚠️ `-1` vaut ILLIMITÉ, des deux côtés : `Infinity` ne traverse pas
        // JSON. Le nombre de l'indice suit la même convention.
        codIllimite(n) { return n === -1; },
        codNombreTexte(n) { return n === -1 ? '∞' : String(n); },
        // Les pastilles de coups : une par coup encore disponible. On en
        // dessine au plus six — au-delà c'est un indice à 0 ou à ∞, et le
        // compte n'a plus de sens.
        codCoupsPips() {
            const n = this.cod.coups;
            if (n === -1 || n > 6) return [];
            return Array.from({ length: Math.max(0, n) }, (_, k) => k);
        },

        // ⚠️ L'ARRIVÉE DE L'INDICE SE MESURE. Il paraît au centre du plateau
        // puis descend dans le pied, et la distance entre les deux places
        // dépend de la hauteur des cartes — donc de l'écran. Écrite en dur
        // dans le CSS, elle serait juste sur une seule taille de fenêtre.
        //
        // On lit donc l'écart réel entre le centre de la grille et la place
        // de l'indice, puis on le donne au CSS. Si la grille n'est pas là
        // (téléphone en plein chargement), on retombe sur un saut par défaut
        // plutôt que de ne rien animer.
        codIndiceArrive() {
            clearTimeout(this.cod._arriveT);
            this.cod.arrive = false;
            this.$nextTick(() => {
                const g = document.querySelector('.cod-grille');
                const i = document.querySelector('.cod-pied .cod-indice');
                if (!i) return;
                if (g) {
                    const rg = g.getBoundingClientRect(), ri = i.getBoundingClientRect();
                    this.cod.saut = Math.round((rg.top + rg.height / 2) - (ri.top + ri.height / 2));
                } else {
                    this.cod.saut = -140;
                }
                this.cod.arrive = true;
                // La classe s'éteint une fois le voyage fini : laissée en
                // place, la moindre remise en page rejouerait la descente.
                // ⚠️ 2,5 s : ce chiffre SUIT le minutage du CSS — 0,62 s de
                // rideau, UNE SECONDE ENTIÈRE au centre, puis 0,68 s de
                // descente. Trop court, la classe s'éteint en plein vol et le
                // mot se téléporte à sa place.
                this.cod._arriveT = setTimeout(() => { this.cod.arrive = false; }, 2500);
            });
        },

        // L'arrivée du plateau. Un drapeau qui s'éteint tout seul : la classe
        // ne doit pas rester, sinon la moindre remise en page rejouerait les
        // vingt-cinq cartes.
        codEntree() {
            clearTimeout(this.cod._introT);
            this.cod.intro = true;
            // ⚠️ 2 s, et ce chiffre SUIT le minutage du CSS : les rangs
            // s'assoient à 0,12 s, les cartes partent une demi-seconde plus
            // tard et la dernière diagonale finit à 1,36 s, le pied à 1,55 s.
            // Trop court, la classe s'éteint au milieu de la vague et les
            // cartes qui n'étaient pas encore passées apparaissent d'un coup.
            this.cod._introT = setTimeout(() => { this.cod.intro = false; }, 2000);
        },

        // La classe d'une carte. Tout se joue ici : une carte retournée porte
        // la couleur de son camp, une carte cachée n'en porte aucune — sauf
        // pour l'espion, qui voit tout.
        codClasseCarte(carte) {
            const c = [];
            if (carte.revelee) c.push('revelee', 'camp-' + carte.camp);
            else if (this.codVoitTout && carte.camp) {
                c.push('vue-espion', 'camp-' + carte.camp);
                // ⚠️ Les cartes DE L'AUTRE CAMP reculent de quelques pixels.
                // Bleu et rouge sont le seul couple qui se dispute vraiment
                // l'œil — le passant est désaturé et l'assassin sombre, ils
                // se distinguent déjà sans couleur. Mettre les neuf siennes
                // en avant n'est donc utile que contre les huit de l'autre.
                //
                // ⚠️ Rien ici pour une carte RETOURNÉE : la grille se mettrait
                // à frémir à chaque révélation, au moment précis où tout le
                // monde regarde. Elle revient à sa taille pleine en tombant.
                //
                // ⚠️ ET RIEN POUR UN SPECTATEUR, d'où le `monEquipe &&`. Sans
                // lui, « l'autre camp » valait TOUS les camps pour qui n'en a
                // aucun : les dix-sept cartes bleues et rouges reculaient
                // ensemble, et il ne restait en avant que les passants et
                // l'assassin. La hiérarchie disait exactement le contraire
                // de ce qu'elle doit dire.
                if (this.cod.monEquipe
                    && (carte.camp === 'A' || carte.camp === 'B')
                    && carte.camp !== this.cod.monEquipe) c.push('adverse');
            }
            // ⚠️ PLUS D'« ENGAGÉE » NI D'« EN TROP ». Les deux venaient du
            // modèle où l'équipe préparait une salve de cartes avant de
            // l'ouvrir : une carte franchissait le seuil, attendait son tour,
            // et pouvait se retrouver au-delà du quota. Maintenant elle part
            // à l'instant où quelqu'un l'engage — il n'y a ni file ni
            // débordement, donc rien à signaler entre les deux.
            if (this.codJaiVote(carte.i)) c.push('ma-voix');
            // ⚠️ MARQUÉE N'EST PLUS UN ÉTAT FUGACE, D'OÙ CETTE CLASSE. Tant
            // que la carte partait à l'instant où l'unanimité tombait, une
            // marque ne durait qu'un battement et n'avait pas à se voir
            // autrement que par les visages. Maintenant elle TIENT —
            // l'équipe peut en marquer trois et les valider plus tard —
            // donc le plateau doit dire d'un coup d'œil ce qui est retenu
            // et ce qui ne l'est pas. L'assombrissement s'ajoute aux
            // avatars au lieu de les remplacer : à quatre agents, les
            // visages se lisent de près, l'ombre se lit de loin.
            if (!carte.revelee && this.codVoix(carte.i) > 0) c.push('marquee');
            // ⚠️ IL Y AVAIT ICI UNE CLASSE `mure`, qui assombrissait un
            // CRAN DE PLUS la carte marquée par tout le camp. Elle disait
            // « celle-là est prête à partir », et c'était vrai quand
            // l'unanimité était la condition. Elle ne dit plus rien :
            // n'importe quelle carte marquée peut partir. Et ce qu'elle
            // montrait reste montré — l'éventail de visages DIT que tout le
            // camp a marqué, sans avoir besoin d'un second niveau de gris.
            if (this.cod.refusee === carte.i) c.push('refusee');
            if (this.cod.derniereCarte && this.cod.derniereCarte.i === carte.i) {
                c.push('tombe');
                // ⚠️ LA CARTE DONNÉE À L'AUTRE CAMP SE DÉBAT. C'est le pire
                // coup du mode — on ne perd pas son tour, on AVANCE celui
                // d'en face — et il tombait avec le même petit choc qu'une
                // bonne carte. La secousse du balayage est remplacée par une
                // plus ample, qui s'amortit (voir `codVolee`).
                // ℹ️ `issue` est calculée par le serveur du point de vue de
                // l'équipe QUI JOUE, et tout le monde reçoit la même : les
                // huit joueurs voient donc trembler la même carte.
                if (this.cod.derniereCarte.issue === 'adverse') c.push('volee');
                // ⚠️ ET L'ASSASSIN A LA SIENNE, plus violente. C'est la
                // seule carte qui termine la partie sur-le-champ : elle a
                // droit à plus que les deux pixels et demi d'une carte
                // ratée. Le serveur laisse d'ailleurs une seconde pleine
                // avant le podium, exactement pour qu'on la voie.
                if (this.cod.derniereCarte.issue === 'assassin') c.push('fatale');
            }
            return c;
        },

        codNomEquipe(e) {
            if (/^r[1-5]$/.test(e)) return 'Équipe ' + this.lettreCamp(+e[1]);
            if (e === 'A') return 'Bleue';
            if (e === 'B') return 'Rouge';
            // 👁️ « Spectateur », au SINGULIER comme « Sans équipe » juste en
            // dessous : les trois en-têtes nomment un état, pas une troupe.
            // « Ils regardent » était une phrase, et elle jurait entre deux
            // étiquettes.
            if (e === 'regard') return 'Spectateur';
            return 'Sans équipe';
        },

        // ── La composition, côté hôte ──────────────────────────────
        //
        // ⚠️ On lit le camp dans `cod.equipes`, qui vient du SERVEUR, et non
        // dans une table locale : l'hôte n'est pas le seul à bouger les
        // joueurs — quelqu'un peut partir, et la composition change alors
        // sans qu'aucun clic n'ait eu lieu ici.
        codCampDe(playerId) {
            const e = this.cod.equipes;
            if (!e) return null;
            for (const camp of ['A', 'B']) {
                if (e[camp].espion === playerId) return camp;
                if ((e[camp].agents || []).some(a => a.playerId === playerId)) return camp;
            }
            return null;
        },

        codEstEspion(playerId) {
            const e = this.cod.equipes;
            return !!e && (e.A.espion === playerId || e.B.espion === playerId);
        },

        // 👁️ Mis de côté par l'hôte ? ⚠️ La liste arrive à CÔTÉ des deux
        // camps dans `equipes`, et n'y entre pas : tout ce qui lit ce paquet
        // — les rangs, le podium, le compte « 4 · 3 » — ne parle que de A et
        // de B, et un troisième camp aurait obligé chacun à l'écarter.
        codEstSpectateur(playerId) {
            const e = this.cod.equipes;
            return !!e && (e.spectateurs || []).includes(playerId);
        },

        // ⚠️ UNE ROUTE À PART DE `/placer`, parce que celle-là exige une
        // équipe parmi A et B. Un spectateur n'en a aucune.
        codBasculerSpectateur(playerId) {
            this.applySetting('/admin/codanime/spectateur',
                { playerId, veut: !this.codEstSpectateur(playerId) }, () => {});
        },

        // Un camp est plein à 1 espion + 3 agents. ⚠️ On EXCLUT le joueur
        // visé du compte : sans ça, le bouton de son propre camp se grisait
        // dès que le camp était plein, et l'on ne pouvait plus en faire
        // l'espion de l'équipe où il se trouve déjà.
        codCampPlein(camp, saufPlayerId) {
            const e = this.cod.equipes;
            if (!e) return false;
            // ⚠️ `camp` PEUT NE PAS ÊTRE UN CAMP. Les titres de groupe sont
            // aussi des zones de dépôt, et deux d'entre eux — « Sans
            // équipe » et « Spectateur » — n'ont pas d'entrée dans
            // `equipes`. On lisait alors `e['sans'].espion`, ce qui jette ;
            // Vue avalait l'erreur par événement, donc le survol ne faisait
            // rien et le dépôt était refusé en silence. Ça marchait par
            // accident, et seulement pour le cas qu'on voulait refuser.
            if (!e[camp]) return false;
            let n = 0;
            if (e[camp].espion && e[camp].espion !== saufPlayerId) n++;
            n += (e[camp].agents || []).filter(a => a.playerId !== saufPlayerId).length;
            return n >= 4;
        },

        // Le nom du camp à poser AVANT la vignette d'indice `i`, ou null.
        // Il paraît devant le premier joueur de chaque camp — donc deux fois
        // au plus, et jamais pour un camp vide.
        // ⚠️ « sans » est un groupe À PART ENTIÈRE, et il le fallait : sans
        // lui, les joueurs sans équipe se rangeaient en silence sous le
        // dernier titre affiché. Avec vingt joueurs de test, dix-neuf grisés
        // paraissaient appartenir à l'équipe rouge.
        // ⚠️ ET « regard » EST UN TROISIÈME GROUPE, pour la même raison
        // exactement : sans lui, les spectateurs — qui n'ont aucun camp —
        // tombaient sous le titre « Sans équipe », c'est-à-dire sous le mot
        // qui appelle l'hôte à corriger quelque chose. Or il n'y a rien à
        // corriger, c'est lui qui les a mis là.
        codTitreAvant(i) {
            const riv = this.lobbyMode === 'rivalry';
            if (this.lobbyMode !== 'codanime' && !riv) return null;
            const l = this.joueursAffiches || [];
            if (!l[i]) return null;
            // ⚖️ Le Classique en équipes prend les mêmes titres : « r1 » à « r5 »,
            // « sans » pour qui n a pas encore de camp.
            const groupe = riv ? (p) => (p.team ? 'r' + p.team : 'sans')
                : (p) => this.codEstSpectateur(p.playerId)
                ? 'regard' : (this.codCampDe(p.playerId) || 'sans');
            const camp = groupe(l[i]);
            if (i === 0) return camp;
            return groupe(l[i - 1]) === camp ? null : camp;
        },

        // ── Glisser-déposer un joueur d'un camp à l'autre ──────────
        //
        // ⚠️ Il DOUBLE la pastille, il ne la remplace pas. Le glisser est
        // plus agréable à la souris, mais il n'existe pas au doigt : sur
        // téléphone, seule la pastille reste. Retirer l'une pour l'autre
        // aurait fermé la composition à la moitié des appareils.
        codDragStart(playerId, ev) {
            if (!this.isHost || this.lobbyMode !== 'codanime') return;
            this.codDrag = playerId;
            if (ev && ev.dataTransfer) {
                ev.dataTransfer.effectAllowed = 'move';
                // Safari refuse le glisser si rien n'est écrit dedans.
                ev.dataTransfer.setData('text/plain', playerId);
            }
        },

        codDragEnd() { this.codDrag = null; this.codSurvol = null; },

        codDragOver(camp, ev) {
            if (!this.codDrag) return;
            // ⚠️ « Sans équipe » N'EST PAS UNE DESTINATION. C'est un constat
            // — personne n'a de place pour lui — pas un endroit où l'on
            // range quelqu'un, et il n'existe d'ailleurs aucune route pour
            // sortir un joueur d'un camp sans lui en donner un autre. Mettre
            // de côté, ça se dit « Spectateur ».
            if (camp === 'sans') return;
            // 👁️ « Spectateur » accepte TOUJOURS : il n'a pas de plafond,
            // et c'est justement là qu'on dépose quand les deux camps sont
            // pleins.
            if (camp !== 'regard' && this.codCampPlein(camp, this.codDrag)) return;
            if (ev) ev.preventDefault();
            this.codSurvol = camp;
        },

        codDrop(camp, ev) {
            if (ev) ev.preventDefault();
            const qui = this.codDrag;
            this.codDrag = null;
            this.codSurvol = null;
            if (!qui) return;
            // 👁️ Déposer sur « Spectateur » pose le badge. ⚠️ On ne
            // BASCULE pas ici, on POSE : déposer quelqu'un qui regarde déjà
            // sur le groupe où il est l'aurait remis en jeu, c'est-à-dire
            // fait l'inverse du geste. La pastille, elle, bascule — elle n'a
            // qu'un bouton pour les deux sens.
            if (camp === 'regard') {
                if (!this.codEstSpectateur(qui)) this.codBasculerSpectateur(qui);
                return;
            }
            if (this.codCampPlein(camp, qui)) return;
            // ⚠️ `codCampDe` rend `null` pour un spectateur, donc son camp
            // n'est jamais celui où on le dépose : le dépôt part bien, et la
            // route `/placer` lui retire son badge au passage.
            if (this.codCampDe(qui) === camp) return;
            // ⚠️ On dépose toujours comme AGENT. Faire de quelqu'un l'espion
            // d'un camp en l'y glissant démettrait l'espion en place sans
            // qu'on l'ait demandé — ça reste un geste explicite, par la
            // pastille.
            this.applySetting('/admin/codanime/placer',
                { playerId: qui, equipe: camp, role: 'agent' }, () => {});
        },

        codPlacer(playerId, equipe, role) {
            if (!equipe) return;
            // Recliquer le camp où l'on est déjà, quand on en est l'espion,
            // redescend au rang d'agent : sans ça, un espion posé par erreur
            // ne peut plus redevenir simple agent de son camp.
            if (role === 'agent' && this.codCampDe(playerId) === equipe
                && this.codEstEspion(playerId)) {
                this.applySetting('/admin/codanime/placer',
                    { playerId, equipe, role: 'agent' }, () => {});
                return;
            }
            this.applySetting('/admin/codanime/placer', { playerId, equipe, role }, () => {});
        },

        arreterChronoChoice() {
            clearInterval(this.ch._tic);
            this.ch._tic = null;
        },

        // ════════════════════════════════════════════
        // ✅❌ LE PLACEMENT — repris du prototype, à l'identique
        // ════════════════════════════════════════════
        // UN TAS, pas une grille. Les avatars se posent en anneaux
        // concentriques autour d'un point unique, du centre vers
        // l'extérieur — l'empilement hexagonal, le plus dense à disques
        // égaux. Une grille demande à chacun sa case, donc sa place : à
        // cinquante elle déborde, et bien avant ça elle fait « liste de
        // participants » au lieu de « la salle ».
        //
        // ⚠️ Vue rend les nœuds, c'est TOUT. La position s'écrit ici en
        // `transform`, la seule propriété qui glisse sans faire recalculer
        // la page. Laisser Vue répartir les avatars dans trois colonnes
        // les faisait disparaître d'un côté pour reparaître de l'autre, ce
        // qui retire au mode ce qu'il a de meilleur : voir QUI part, et
        // quand.
        chPlaces(k) { return k === 0 ? 1 : Math.floor(6.28 * k * 0.92); },
        chAnneauxPour(n) {
            let total = 0, k = 0;
            while (total < n) { total += this.chPlaces(k); k++; }
            return Math.max(1, k - 1);
        },

        placerChoice() {
            const scene = this.$refs.chxScene;
            if (!scene) return;
            const noeuds = [...scene.querySelectorAll('.chx-j')];
            if (!noeuds.length) return;

            const b = scene.getBoundingClientRect();
            if (!b.width) return;

            const n = noeuds.length;

            // ⚠️ LA TAILLE SE CALCULE, elle n'est plus un palier. À quatre
            // joueurs des pastilles de 2,6 rem se perdaient dans un écran de
            // 1900 : il faut des GROS visages quand il y a peu de monde. Et
            // elle décroît LENTEMENT (puissance 0,33) — à cinquante, ils se
            // collent et se recouvrent, ce qui fait justement la foule. Le
            // plancher de 34 px est la limite au-dessous de laquelle un
            // portrait ne se reconnaît plus.
            const base = Math.min(b.width, b.height) * 0.1;
            const px = Math.max(42, Math.min(104,
                Math.max(52, base) * Math.pow(6 / Math.max(6, n), 0.28)));
            scene.style.setProperty('--chx-taille', px + 'px');

            const demi = noeuds[0].offsetWidth / 2;
            const demiH = noeuds[0].offsetHeight / 2;
            const taille = demi * 2;
            if (!taille) return;

            const groupes = { null: [], v: [], f: [] };
            noeuds.forEach(el => {
                const j = this.ch.joueurs.find(x => x.playerId === el.dataset.pid);
                groupes[(j && j.camp) ? j.camp : 'null'].push(el);
            });

            // La bande libre : l'énoncé mange le haut, la jauge le bas. Les
            // deux se MESURENT — l'énoncé se replie en deux lignes sur
            // téléphone, et deux nombres en dur tomberaient juste sur un
            // seul écran.
            // ⚠️ NE PAS CHERCHER LA JAUGE ICI. Elle est passée sur l'arête
            // HAUTE : la prendre pour la borne du bas donnait `bas = hauteur
            // de l'écran`, donc une bande libre réduite à son plancher de
            // 90 px — et les neuf avatars s'y empilaient les uns sur les
            // autres. Le haut est déjà couvert par l'énoncé, qui est sous
            // elle ; en bas il n'y a que le verdict, et seulement après la
            // révélation.
            const bEn = scene.parentElement.querySelector('.chx-enonce');
            const bVe = scene.parentElement.querySelector('.chx-verdict');
            const haut = bEn ? (bEn.getBoundingClientRect().bottom - b.top + 16) : 90;
            const bas = bVe ? (b.bottom - bVe.getBoundingClientRect().top + 16) : 90;
            // ⚠️ La réserve est SYMÉTRIQUE — la plus grande des deux, des deux
            // côtés. Centrer dans la bande libre asymétrique posait le tas
            // trente pixels sous le milieu de l'écran : correct au sens strict,
            // mais l'œil compare au CENTRE DE L'ÉCRAN, pas au centre d'une
            // bande qu'il ne voit pas.
            const marge = Math.max(haut, bas);
            const bande = Math.max(90, b.height - marge * 2);
            const centreY = b.height / 2;
            const rayonY = Math.max(40, bande / 2 - demiH);

            // ⚠️ Le rayon qu'on donne borne les CENTRES : il faut lui
            // retirer une demi-largeur d'avatar, sinon le tas dépasse par
            // les bords de tout juste ce que mesure un portrait.
            // ⚠️ SUR TÉLÉPHONE LES DEUX CAMPS SONT L'UN SUR L'AUTRE, pas
            // côte à côte : deux colonnes de 42 % sur un écran de 390 font
            // 160 px chacune, où ni un mot ni un tas ne tiennent. Le mode
            // garde son sens — on va d'un côté — mais le côté devient le
            // HAUT ou le BAS. Tout le placement bascule donc d'axe.
            const vertical = b.height > b.width;

            const tas = (liste, cx, cy, rayonMax, serrage) => {
                if (!liste.length) return 0;
                const anneaux = this.chAnneauxPour(liste.length);
                const pas = Math.min(taille * serrage, rayonMax / Math.max(1, anneaux));
                let i = 0;
                for (let k = 0; i < liste.length; k++) {
                    const combien = Math.min(this.chPlaces(k), liste.length - i);
                    for (let p = 0; p < combien; p++, i++) {
                        // Le décalage par anneau évite les rayons alignés,
                        // qui donnaient une rosace — on veut un tas.
                        const a = (p / combien) * 6.283 + k * 0.7;
                        // Aplati sur l'axe CONTRAINT : large et basse en
                        // paysage, haute et étroite en portrait. Un tas rond
                        // déborderait du petit côté avant d'être plein.
                        const ax = vertical ? 0.66 : 1;
                        const ay = vertical ? 1 : 0.66;
                        const x = cx + (k === 0 ? 0 : Math.cos(a) * pas * k * ax);
                        const y = cy + (k === 0 ? 0 : Math.sin(a) * pas * k * ay);
                        const el = liste[i];
                        // ⚠️ UN AVATAR QUI N'A JAMAIS ÉTÉ PLACÉ est à (0,0),
                        // c'est-à-dire au coin HAUT GAUCHE de l'écran — et
                        // comme il porte une transition, il y glissait depuis
                        // au lieu d'apparaître au milieu. On pose donc sa
                        // première position SANS transition, puis on la rend.
                        const premierePose = !el.dataset.pose;
                        if (premierePose) {
                            el.style.transition = 'none';
                            el.dataset.pose = '1';
                            // L'apparition s'échelonne : les avatars tombent
                            // les uns après les autres plutôt que d'un bloc.
                            // 22 ms, et plafonné à un demi-millier — à
                            // cinquante joueurs, un escalier trop long ferait
                            // attendre le dernier bien après la question.
                            el.style.setProperty('--retard',
                                Math.min(500, i * 22) + 'ms');
                        }
                        el.style.transform = 'translate(' + (x - demi) + 'px,' + (y - demiH) + 'px)';
                        // Plus bas à l'écran = devant. C'est la profondeur
                        // qu'on lit sans y penser sur une foule.
                        //
                        // ⚠️ SAUF quand les placements sont cachés : la main
                        // « a choisi » se pose en haut à droite du portrait, et
                        // `.chx-j` porte un z-index — donc un contexte
                        // d'empilement dont la pastille ne peut PAS sortir. Le
                        // voisin de droite repasserait par-dessus. On ordonne
                        // alors de GAUCHE À DROITE : le portrait le plus à
                        // gauche devant, et plus rien ne couvre une pastille.
                        // La profondeur par le bas ne se perd que là où elle ne
                        // sert à rien — à deux au duel, ou tous au milieu quand
                        // « Mouvement » est éteint.
                        el.style.zIndex = this.ch.caches
                            ? String(10000 - Math.round(x))
                            : String(Math.round(y));
                        if (premierePose) {
                            // Forcer le calcul avant de rendre la transition :
                            // sinon le navigateur fond les deux et le
                            // glissement depuis le coin revient.
                            void el.offsetWidth;
                            el.style.transition = '';
                        }
                    }
                }
                return pas * anneaux + demi;
            };

            // ⚠️ L'ORDRE compte : le MILIEU se pose en premier, les bords
            // prennent ce qu'il laisse. Le tas du milieu rétrécit exactement
            // au rythme où les bords se remplissent, donc les trois zones ne
            // peuvent pas se croiser — sans avoir à les borner chacune par
            // un pourcentage recopié.
            // ⚠️ Le SERRAGE remonte : à 0,62 au milieu les visages se
            // recouvraient au point de faire une tache, et l'on ne
            // distinguait plus personne. Ils se touchent toujours — c'est ce
            // qui fait la foule — mais chaque portrait reste entier.
            if (vertical) {
                // En portrait, VRAI occupe le haut et FAUX le bas. La bande
                // utile part sous l'énoncé et descend jusqu'en bas.
                const hautUtile = haut;
                const dispo = b.height - hautUtile;
                const centre = hautUtile + dispo / 2;
                const rayonLarge = Math.max(40, b.width / 2 - demi);
                const rM = tas(groupes.null, b.width / 2, centre,
                    Math.max(1, Math.min(rayonLarge, dispo * 0.3)), 0.82);
                const libreV = Math.max(taille, dispo / 2 - rM - 14);
                const rB = Math.max(1, Math.min(libreV / 2, rayonLarge));
                tas(groupes.v, b.width / 2, hautUtile + libreV / 2, rB, 1);
                tas(groupes.f, b.width / 2, b.height - libreV / 2, rB, 1);
                return;
            }

            const rMilieu = tas(groupes.null, b.width / 2, centreY,
                Math.max(1, Math.min(b.width * 0.3, rayonY / 0.66) - demi), 0.82);
            const libre = Math.max(taille, b.width / 2 - rMilieu - 14);
            const rBord = Math.max(1, Math.min(libre / 2, rayonY / 0.66) - demi);
            tas(groupes.v, libre / 2, centreY, rBord, 1);
            tas(groupes.f, b.width - libre / 2, centreY, rBord, 1);
        },

        // Replacer après que Vue a rendu. Les engagements qui tombent dans
        // la même image sont servis par UN seul replacement : replacer coûte
        // un parcours de tous les joueurs, et à deux cents c'était n².
        replacerChoice() {
            if (this.ch._replace) return;
            this.ch._replace = true;
            this.$nextTick(() => {
                requestAnimationFrame(() => {
                    this.ch._replace = false;
                    this.placerChoice();
                });
            });
        },

        // ── L'éclatement d'un portrait ────────────────────────────────
        // Chaque éclat porte la MÊME image, calée au même endroit : c'est ce
        // qui fait un visage qui se BRISE, et non un visage remplacé par des
        // triangles. ⚠️ Un BUDGET de parts, pas une part par visage : à cent
        // joueurs, cinquante éliminés feraient 250 éléments animés d'un coup.
        eclaterChoice(perdants) {
            const scene = this.$refs.chxScene;
            if (!scene) return;
            const BUDGET = 180;
            let poses = 0;
            const total = this.ch.joueurs.length;
            const N = total > 30 ? 5 : total > 16 ? 7 : 9;

            perdants.forEach(pid => {
                const el = scene.querySelector('.chx-j[data-pid="' + CSS.escape(pid) + '"]');
                if (!el) return;
                const img = el.querySelector('img');
                if (!img) return;

                if (poses + N > BUDGET) { el.classList.add('efface'); return; }
                poses += N;

                const r = el.getBoundingClientRect();
                const bs = scene.getBoundingClientRect();
                const src = img.getAttribute('src');

                for (let i = 0; i < N; i++) {
                    const a1 = (i / N) * 360, a2 = ((i + 1) / N) * 360;
                    const p = (a) => (50 + 75 * Math.cos(a * Math.PI / 180)) + '% '
                                   + (50 + 75 * Math.sin(a * Math.PI / 180)) + '%';
                    const frag = document.createElement('div');
                    frag.className = 'chx-eclat';
                    // ⚠️ Aucun `border-radius` : le `clip-path` découpe déjà
                    // la part, et arrondir par-dessus la rognait une seconde
                    // fois — il ne restait qu'un éclat où l'on ne
                    // reconnaissait plus un visage.
                    frag.style.cssText = 'left:' + (r.left - bs.left) + 'px;top:' + (r.top - bs.top) + 'px;'
                        + 'width:' + r.width + 'px;height:' + r.height + 'px;'
                        + 'background-image:url(' + src + ');'
                        + 'clip-path:polygon(50% 50%,' + p(a1) + ',' + p((a1 + a2) / 2) + ',' + p(a2) + ')';
                    scene.appendChild(frag);

                    const dir = (a1 + a2) / 2 * Math.PI / 180;
                    const d = 90 + Math.random() * 110;
                    frag.animate([
                        { transform: 'translate(0,0) rotate(0deg) scale(1)', opacity: 1, offset: 0 },
                        // Un temps d'arrêt à l'écartement : la part s'ouvre
                        // d'abord, et c'est là qu'on voit un visage se fendre.
                        { transform: 'translate(' + Math.cos(dir) * 10 + 'px,' + Math.sin(dir) * 10 + 'px) rotate('
                                   + (Math.random() * 18 - 9) + 'deg)', opacity: 1, offset: 0.18 },
                        { transform: 'translate(' + Math.cos(dir) * d + 'px,' + (Math.sin(dir) * d + 70) + 'px) rotate('
                                   + (Math.random() * 220 - 110) + 'deg) scale(0.7)', opacity: 0, offset: 1 },
                    ], { duration: 820 + Math.random() * 280, easing: 'cubic-bezier(0.2,0.7,0.3,1)', fill: 'forwards' });
                    setTimeout(() => frag.remove(), 1180);
                }
                el.style.opacity = '0';
            });
        },

        // Les séries proposées dans le tiroir. Une série qui n'a pas trois
        // énoncés n'y figure pas : on ne met pas dans le tiroir un choix qui
        // ferait refuser le démarrage.
        async chargerSeriesChoice() {
            try {
                const r = await fetch('/choice/series');
                const d = await r.json();
                this.ch.series = d.series || [];
                this.ch.totalBanque = d.total || 0;
            } catch (e) {
                this.ch.series = [];
                this.ch.totalBanque = 0;
            }
        },

        // Le joueur va d'un bord. ⚠️ UNE SEULE FOIS — on ne se reprend pas,
        // c'est la règle du mode. Le serveur refuse de toute façon un second
        // envoi : ce garde-ci ne sert qu'à ne pas l'ennuyer pour rien.
        choisirCamp(camp) {
            if (!this.ch.enCours || !this.ch.question) return;
            if (this.ch.verrou || this.ch.monCamp !== null) return;
            if (this.estSpectateur || !this.jeSuisVivantChoice) return;
            this.ch.monCamp = camp;
            // ⚠️ Sur le CLIC, pas sur la réponse du serveur. Le bruit doit
            // tomber avec le geste : l'aller-retour se compte en dizaines de
            // millisecondes en salle, mais en centaines sur un téléphone en
            // 4G — et un son qui arrive après coup s'entend comme un retard.
            // Les gardes ci-dessus ont déjà écarté les clics sans effet, donc
            // il ne ment pas : s'il part, le camp est pris.
            this.playSound(this.sounds.chxCamp);
            this.socket.emit('choice-choisir', { camp });
        },

        // ⚠️ Plus de clic « par position » : le milieu est MORT. On y empile
        // les indécis, et un clic pour viser un avatar — ou juste pour poser
        // sa souris — comptait comme un choix définitif qu'on ne peut pas
        // reprendre. Le choix se prend aux BORDS de l'écran, dans `chx-zone`.

        // L'entrée de manche tient en deux temps : le chrono paraît seul, puis
        // le jeu entier apparaît une seconde plus tard. Une seconde d'avance
        // suffit à annoncer le départ sans faire attendre.
        jouerEntreeRush() {
            clearTimeout(this._rushIntroA);
            this.rush.intro = 'chrono';

            this._rushIntroA = setTimeout(() => {
                this.rush.intro = null;
                this.focusRush();
            }, 1000);
        },

        // Le compteur bat a chaque bonne reponse. On retire la classe avant de
        // la remettre, sinon deux bonnes reponses rapprochees ne rejoueraient
        // l animation qu une fois.
        battreSerieRush() {
            this.rush.pulse = false;
            clearTimeout(this._rushPulseT);
            requestAnimationFrame(() => {
                this.rush.pulse = true;
                this._rushPulseT = setTimeout(() => { this.rush.pulse = false; }, 340);
            });
        },

        // Un éclat bref sur la carte, puis on efface : sans ça la classe
        // resterait et la carte suivante naîtrait déjà colorée.
        flashRush(type) {
            this.rush.flash = type;
            clearTimeout(this.rush._flashT);
            this.rush._flashT = setTimeout(() => { this.rush.flash = null; }, 320);
        },

        // ═══════════════════════════════════════════════════════════
        // 🥊 LE HUD DE COMBAT DU RUSH
        // ═══════════════════════════════════════════════════════════
        // Repris du prototype « C · Combo » de /prototypes/rush-prototypes.
        // Trois effets sur une trouvaille — la coupe, le « +1 », le flash —
        // et trois sur un raté : l'éclatement, le tampon, la secousse.

        // Un minuteur du HUD, rangé pour qu'on puisse tout couper d'un coup.
        // ⚠️ Sans ce registre, quitter la manche en plein effet laissait des
        // `setTimeout` écrire dans un état que plus personne ne regarde — et
        // le tampon BREAK réapparaissait sur l'écran de fin.
        posHudRush(fn, ms) {
            const t = setTimeout(() => {
                this.rush._hudT = this.rush._hudT.filter(x => x !== t);
                fn();
            }, ms);
            this.rush._hudT.push(t);
            return t;
        },

        viderHudRush() {
            (this.rush._hudT || []).forEach(clearTimeout);
            this.rush._hudT = [];
            clearInterval(this.rush._chute);
            this.rush._chute = null;
            this.rush.secousse = false;
        },

        // ── Une bonne réponse ──
        // ⚠️ La coupe en deux se joue sur la carte QUI PART. Le gabarit la
        // dessine à partir du portrait courant, et le `:key` la rejoue ; la
        // carte suivante arrive par-dessus pendant que les deux moitiés
        // glissent — c'est ce croisement qui fait la vitesse.
        trancherRush() {
            if (this.reduitLeMouvement()) return;
            this.rush.tranche++;
            this.rush.eclair++;
            this.rush.plus++;
        },

        // ── Un raté ──
        // L'éclatement de la carte et la secousse de l'écran.
        //
        // ⚠️ LA SECOUSSE EST SUR LA RACINE DU MODE, pas sur la carte : c'est
        // l'écran qui encaisse, et secouer la seule carte donnait un
        // tremblement de vignette.
        //
        // ℹ️ UN TAMPON « BREAK » A VÉCU ICI, à la mode des jeux de combat,
        // posé sur le chiffre. Retiré : il recouvrait le compte au moment
        // précis où l'on veut VOIR ce qu'on perd, et un mot anglais criard
        // n'apprend rien qu'un chiffre qui tombe ne dise mieux. C'est le
        // décompte ci-dessous qui le remplace.
        briserRush() {
            this.degringoler();
            if (this.reduitLeMouvement()) return;
            this.rush.eclats++;
            this.rush.secousse = false;
            requestAnimationFrame(() => {
                this.rush.secousse = true;
                this.posHudRush(() => { this.rush.secousse = false; }, 380);
            });
        },

        // 📉 LE CHIFFRE DÉGRINGOLE JUSQU'À ZÉRO.
        //
        // ⚠️ IL FAUT UN COMPTE À PART, `rush.afficheSerie`, parce que
        // `rush.serie` vaut DÉJÀ zéro quand on arrive ici : le serveur
        // l'envoie remis à plat dans le même message. Le gabarit lit donc
        // l'affichage, et l'affichage rattrape la vérité en six pas.
        //
        // ⚠️ SIX PAS, QUEL QUE SOIT LE NOMBRE. Décrémenter de un en un
        // aurait fait durer une casse à vingt quatre fois plus longtemps
        // qu'une casse à cinq — or c'est la grosse série dont la chute doit
        // être la plus brutale, pas la plus longue à regarder.
        degringoler() {
            clearInterval(this.rush._chute);
            const depart = this.rush.afficheSerie;
            if (depart <= 0) { this.rush.afficheSerie = 0; return; }
            const pas = Math.max(1, Math.ceil(depart / 6));
            this.rush._chute = setInterval(() => {
                this.rush.afficheSerie = Math.max(0, this.rush.afficheSerie - pas);
                if (this.rush.afficheSerie <= 0) {
                    clearInterval(this.rush._chute);
                    this.rush._chute = null;
                }
            }, 45);
        },

        reduitLeMouvement() {
            return matchMedia('(prefers-reduced-motion: reduce)').matches;
        },

        // Les deux moitiés et les éclats portent LA MÊME IMAGE que la carte :
        // on la pose en fond plutôt que de cloner le nœud, parce qu'un clone
        // emporterait aussi le cartouche, le rail du minuteur et le filet.
        // ⚠️ La carte a déjà disparu quand l'effet se joue sur un raté : c'est
        // `rush._dernierImg` qui garde l'adresse, posée à la réception.
        styleMoitieRush() {
            const img = this.rush._dernierImg;
            return img ? { backgroundImage: 'url(' + img + ')' } : {};
        },

        styleEclatRush(e) {
            const img = this.rush._dernierImg;
            return {
                clipPath: e.clip,
                '--dx': e.dx + 'px',
                '--dy': e.dy + 'px',
                '--rot': e.rot + 'deg',
                '--pas': e.pas + 'ms',
                ...(img ? { backgroundImage: 'url(' + img + ')' } : {}),
            };
        },

        // ── Les lignes de vitesse ──
        //
        // Un canevas plein écran derrière le jeu : des traits qui filent du
        // centre vers les bords, d'autant plus vite et plus nombreux que la
        // série monte. C'est ce qui fait sentir le combo sans rien écrire.
        //
        // ⚠️ L'INTENSITÉ EST LISSÉE, jamais posée d'un coup. Elle rejoint sa
        // cible de 5 % par image : une série qui casse ralentit en une demi-
        // seconde au lieu de s'arrêter net, et c'est cette décélération qui
        // se lit comme une perte.
        // ⚠️ La couleur est relue À CHAQUE IMAGE depuis la variable CSS du
        // palier : les deux restent d'accord sans qu'on ait à les synchroniser.
        // ⚠️ IDEMPOTENTE, ET C'EST CE QUI FAIT QU'ELLES PARTENT DU TOUT.
        // Elle n'était appelée qu'au départ du chrono, au `$nextTick` — mais
        // `.rush` n'existe que si `rush.portrait` est posé, et selon l'ordre
        // d'arrivée de « rush-start » et du premier « rush-portrait », le
        // canevas pouvait n'être pas encore dans la page à cet instant.
        // `querySelector` rendait alors null, on sortait, et le fond restait
        // NOIR TOUTE LA MANCHE — sans rien pour le signaler. On rappelle donc
        // aussi à chaque portrait, et la garde ci-dessous fait que les appels
        // suivants ne coûtent rien.
        // ⚠️ La garde protège aussi `_intensite` : relancer la boucle la
        // remet à zéro, et le fond serait retombé au calme à chaque bonne
        // réponse — exactement l'inverse de ce qu'on veut voir monter.
        lancerLignesRush() {
            if (this.rush._lignes) return;
            if (this.reduitLeMouvement()) return;
            const cv = document.querySelector('.rush-lignes');
            if (!cv || !cv.getContext) return;
            const ctx = cv.getContext('2d');
            const lignes = Array.from({ length: 110 }, () => ({
                a: Math.random() * Math.PI * 2,
                r: Math.random(),
                w: Math.random() * 1.8 + 0.4,
                l: Math.random() * 0.22 + 0.06,
                s: Math.random() * 0.7 + 0.3,
            }));
            const racine = document.querySelector('.rush');
            const image = () => {
                if (!cv.isConnected) { this.rush._lignes = null; return; }
                const dpr = Math.min(2, window.devicePixelRatio || 1);
                const w = cv.clientWidth, h = cv.clientHeight;
                if (cv.width !== Math.round(w * dpr)) {
                    cv.width = Math.round(w * dpr);
                    cv.height = Math.round(h * dpr);
                }
                ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
                ctx.clearRect(0, 0, w, h);
                const cible = Math.min(1, (this.rush.afficheSerie || 0) / 18);
                this.rush._intensite += (cible - this.rush._intensite) * 0.05;
                const i = this.rush._intensite;
                const col = (racine && getComputedStyle(racine).getPropertyValue('--palier').trim()) || '#f2b705';
                const cx = w / 2, cy = h * 0.48, R = Math.hypot(w, h) / 2;
                ctx.strokeStyle = col;
                ctx.lineCap = 'round';
                // ⚠️ PLUS FRANC QUE LE PROTOTYPE, et c'est une demande : à
                // 5 % d'opacité de base, un combo de 1 ne montrait
                // strictement rien et le fond avait l'air mort au départ de
                // la manche. On part à 11 %, on monte à 55 %, et la vitesse
                // double sur la plage — c'est l'ACCÉLÉRATION qu'on doit
                // sentir, pas seulement la densité.
                for (const L of lignes) {
                    L.r += 0.0028 * L.s * (1 + i * 11);
                    if (L.r > 1) { L.r = 0; L.a = Math.random() * Math.PI * 2; }
                    const r0 = R * (0.26 + L.r * 0.82), r1 = r0 + R * L.l * (1 + i * 2.1);
                    ctx.globalAlpha = (0.11 + i * 0.44) * Math.sin(L.r * Math.PI);
                    ctx.lineWidth = L.w * (1 + i * 1.4);
                    ctx.beginPath();
                    ctx.moveTo(cx + Math.cos(L.a) * r0, cy + Math.sin(L.a) * r0);
                    ctx.lineTo(cx + Math.cos(L.a) * r1, cy + Math.sin(L.a) * r1);
                    ctx.stroke();
                }
                ctx.globalAlpha = 1;
                this.rush._lignes = requestAnimationFrame(image);
            };
            this.rush._lignes = requestAnimationFrame(image);
        },

        // ════════════════════════════════════════════════════════════
        // 🖼️ LA GALERIE DE FIN DU RUSH
        // ════════════════════════════════════════════════════════════
        // ⚠️ `Son.clic()` À L'OUVERTURE ET PAS À LA FERMETURE. C'est le son
        // des endroits où l'on CHOISIT, et refermer un panneau n'est pas un
        // choix — voir la doctrine de `SONNENT` dans ce fichier.
        ouvrirGalerieRush() {
            if (!this.rush.galerie.length) return;
            this.rush.galOuverte = true;
            Son.clic();
        },

        fermerGalerieRush() {
            this.rush.galOuverte = false;
        },

        arreterLignesRush() {
            if (this.rush._lignes) cancelAnimationFrame(this.rush._lignes);
            this.rush._lignes = null;
            this.rush._intensite = 0;
        },

        // Relancer une manche de BombAnime : même salon, mêmes joueurs
        async hostRejouerBomb() {
            if (this.rejouerBusy) return;
            this.rejouerBusy = true;
            try {
                const res = await this.hostFetch('/admin/replay', { method: 'POST' });
                const data = await res.json();
                if (data.error) this.hostError = data.error;
                else this.revenirAuSalonBomb();
            } catch (e) {
                this.hostError = 'Erreur de connexion';
            } finally {
                setTimeout(() => { this.rejouerBusy = false; }, 500);
            }
        },

        // Le pendant de revenirAuSalon pour BombAnime : on efface la partie,
        // pas l'appartenance au salon.
        revenirAuSalonBomb() {
            this.cleanupBombanimeEffects();
            this._lastValidFuseAngle = 0;
            Object.assign(this.bombanime, {
                active: false,
                playersData: [],
                currentPlayerId: null,
                myAlphabet: [],
                usedNamesCount: 0,
                inputValue: '',
                justAddedLetters: [],
                heartCompleting: false,
                heartPulse: false,
                mobileAlphabetPulse: false,
                successPlayerId: null,
                lifeGainedPlayerId: null,
                dejaCitePlayerId: null,   // le cadenas « nom déjà cité »
                dejaCiteTimer: null,
                introPhase: null,
                introPlayersRevealed: 0,
                bombPointingUp: true,
                suggestionUsed: false,
                showSuggestionModal: false,
                suggestionName: '',
            });
            sessionStorage.removeItem('bombanimeSuggestionUsed');
            sessionStorage.removeItem('bombanimeInProgress');
            // Un son de tour en attente ne doit pas sonner apres la partie.
            clearTimeout(this._bombTourSon);

            this.gameEnded = false;
            this.gameInProgress = false;
            this.gameEndData = null;
            document.body.classList.remove('game-active');
        },

        // Remet les écrans au salon sans toucher au salon lui-même
        revenirAuSalon() {
            this.gameEnded = false;
            this.gameInProgress = false;
            this.gameEndData = null;
            this.currentQuestion = null;
            this.currentQuestionNumber = 0;
            this.questionShown = false;
            this.showResults = false;
            this.selectedAnswer = null;
            this.hasAnswered = false;
            this.questionResults = { players: [], stats: {} };
            this.endStep = 0;
            this.arreterCompteAuto();
            this.resetComboSystem();
            document.body.classList.remove('game-active');
        },

        askCloseRoom() { this.confirmAction = 'close'; },
        askLeaveRoom() { this.confirmAction = 'leave'; },

        confirmProceed() {
            const action = this.confirmAction;
            this.confirmAction = null;
            if (action === 'close') this.hostCloseRoom();
            else if (action === 'leave') this.leaveRoom();
        },

        async hostCloseRoom() {
            this.confirmAction = null;
            try {
                await this.hostFetch('/admin/toggle-game', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({}),
                });
            } catch (e) { /* le serveur émet game-deactivated de toute façon */ }
            this.quitterSalonLocalement();
        },

        // Tout ce qui rattache le navigateur à un salon, remis à zéro d'un bloc.
        // Sans hasJoined ni isGameActive, on retombait sur l'écran d'attente de
        // l'invité, et la création suivante était refusée pour un salon déjà fermé.
        quitterSalonLocalement() {
            // Le sceau de la réponse vit sur <body>, hors de la vue : quitter
            // l'écran ne l'emporte pas. Répondre puis partir le laissait posé
            // sur l'accueil jusqu'au rechargement.
            this.nettoyerClicReponse();
            // Sans ça, le badge de mode gardait « BombAnime » sur l'accueil
            this.lobbyMode = 'classic';
            sessionStorage.removeItem('bombanimeInProgress');
            sessionStorage.removeItem('bombanimeSuggestionUsed');
            // La partie elle-même : « gameInProgress » se relit de sessionStorage
            // au démarrage, et tant qu'il vaut vrai l'accueil reste masqué
            // derrière un écran de jeu sans joueurs.
            this.gameInProgress = false;
            this.gameStartedOnServer = false;
            this.gameEnded = false;
            this.gameEndData = null;
            this.arreterLesModes();
            document.body.classList.remove('game-active');
            this.isHost = false;
            this.roomCode = null;
            this.hasJoined = false;
            this.isGameActive = false;
            this.shouldRejoinLobby = false;
            // 👥 ⚠️ ET LA LISTE DES JOUEURS, qui n etait vidée NULLE PART.
            // Seul le serveur l ecrit, a la premiere diffusion du salon. On
            // quittait un salon, on en rouvrait un dans la foulee, et pendant
            // les quelques secondes qui separent l ouverture de la premiere
            // « lobby-update » on voyait les joueurs de l ANCIEN salon dans le
            // neuf — des noms qui ne sont pas la, et un compteur qui ment, sur
            // l ecran qu un streamer montre a son audience.
            this.lobbyPlayers = [];
            this.playerCount = 0;
            this.selectedTeam = null;
            this.homeScreen = 'hub';
            localStorage.removeItem('isHost');
            localStorage.removeItem('hostToken');
            this.hostToken = '';
            localStorage.removeItem('roomCode');
            localStorage.removeItem('hasJoinedLobby');
            localStorage.removeItem('lobbyPlayerId');
            localStorage.removeItem('selectedTeam');
            this.loadHomeStats();
        },

        async setPseudo() {
            const name = (this.pseudoInput || '').trim();

            if (name.length < 2) {
                this.pseudoError = 'Au moins 2 caractères';
                return;
            }
            if (name.length > 16) {
                this.pseudoError = 'Maximum 16 caractères';
                return;
            }
            // Filtre de pseudo complet (normalisation + blocklist) : phase 3
            if (!/^[\p{L}\p{N}_\- ]+$/u.test(name)) {
                this.pseudoError = 'Lettres, chiffres, espaces, - et _ uniquement';
                return;
            }

            // Le serveur a le dernier mot : lui seul tient la liste des pseudos
            // refusés, et la lui demander ici évite de la livrer au navigateur —
            // ce qui reviendrait à la donner à contourner. On le fait avant
            // d'aller plus loin, pour que le refus paraisse sous le champ plutôt
            // qu'au moment de rejoindre un salon, le code déjà saisi.
            try {
                const r = await fetch('/api/pseudo', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ pseudo: name }),
                });
                const v = await r.json();
                if (!v.ok) {
                    this.pseudoError = v.error || "Ce pseudo n'est pas accepté.";
                    return;
                }
            } catch (e) {
                // Serveur injoignable : on laisse entrer plutôt que de bloquer
                // sur une panne. Le contrôle est refait à la jointure, qui, elle,
                // ne peut pas se passer du serveur.
            }

            this.pseudoError = '';

            let playerId = localStorage.getItem('playerId');
            if (!playerId) {
                playerId = this.makePlayerId();
                localStorage.setItem('playerId', playerId);
            }
            localStorage.setItem('pseudo', name);

            this.playerId = playerId;
            this.username = name;
            this.isAuthenticated = true;
            this.editingPseudo = false;
            // ⚠️ LE MEME CLIC QUE PARTOUT. Valider son pseudo est la
            // premiere chose qu on fait sur le site, et c etait la seule
            // qui ne repondait pas — on tapait, on validait, rien ne
            // confirmait que c etait pris. Le son du site, pas un son a
            // part : une exception sonore s entend comme une erreur.
            Son.clic();

            if (this.socket && this.socket.connected) {
                this.socket.emit('register-authenticated', {
                    playerId: this.playerId,
                    username: this.username
                });
            }
        },

        // ⏎ ENTREE VAUT CONFIRMATION : on valide, puis on referme le panneau.
        //
        // ⚠️ ON NE REFERME QUE SI LA VALIDATION A REUSSI, et c est tout
        // l interet de ce detour. `setPseudo` refuse en ecrivant sous le champ
        // (deux caracteres minimum, caracteres interdits, pseudo refuse par le
        // serveur) ; refermer sans regarder emporterait ce message avec le
        // panneau, et le joueur repartirait en croyant son pseudo accepte alors
        // qu il a garde l ancien.
        //
        // `pseudoError` est le seul etat a lire apres coup : `setPseudo` le vide
        // des qu elle passe les controles, et le remplit sur chaque refus.
        //
        // ℹ️ Entree declenche aussi `@change` quand la valeur a bouge, et le
        // navigateur l envoie AVANT `keyup` : `setPseudo` tourne donc deux fois.
        // C est sans consequence — `/api/pseudo` est une fonction pure, sans
        // limite de debit, et la fermeture attend la seconde, donc l etat lu est
        // bien le dernier.
        async validerPseudo() {
            await this.setPseudo();
            if (!this.pseudoError) this.fermerProfil();
        },


        showShieldProtectionEffect() {
            // Créer uniquement la vague (pas d'overlay)
            const wave = document.createElement('div');
            wave.className = 'shield-protection-wave';
            document.body.appendChild(wave);

            setTimeout(() => {
                wave.classList.add('expand');
            }, 10);

            setTimeout(() => {
                document.body.removeChild(wave);
            }, 1000);

        },

        // ========== Restauration d'état ==========
        async _resyncServerState() {
            try {
                const response = await this.fetchEtatSalon();
                const state = await response.json();
                
                // Resync lobbyMode — source of truth = serveur
                if (state.isActive && state.lobbyMode) {
                    if (this.lobbyMode !== state.lobbyMode) {
                        console.log(`🔄 Resync lobbyMode: ${this.lobbyMode} → ${state.lobbyMode}`);
                        this.lobbyMode = state.lobbyMode;
                    }
                    // Protéger contre game-deactivated stale pendant 2s après resync
                    if (state.lobbyMode !== 'classic') {
                        this._lastActivationTime = Date.now();
                    }
                } else if (!state.isActive) {
                    this.lobbyMode = 'classic';
                }
                
                
                this.playerCount = state.playerCount;
                
                // 🎮 Resync bonusEnabled
                if (state.bonusEnabled !== undefined) {
                    this.bonusEnabled = state.bonusEnabled;
                }
                

                // 🔧 FIX: Si la partie est en cours côté serveur MAIS le client est bloqué sur le modal lobby
                // (peut arriver si le socket s'est reconnecté avec un nouveau socket.id pendant le démarrage
                // de la partie, faisant que le serveur envoie isParticipating=false au nouveau socket)
                // → émettre reconnect-player pour réassigner le player au nouveau socket.id
                if (state.isActive && state.inProgress && this.isAuthenticated && this.hasJoined && !this.gameInProgress) {
                    const classicLikeMode = !state.lobbyMode || state.lobbyMode === 'classic' || state.lobbyMode === 'rivalry';
                    if (classicLikeMode) {
                        console.log('🔧 Resync: partie en cours serveur mais client bloqué en lobby → reconnect-player');
                        this.socket.emit('reconnect-player', {
                            playerId: this.playerId,
                            username: this.username
                        });
                    }
                }
            } catch (e) {
                console.warn('⚠️ Resync échoué:', e);
            }
        },

        async restoreGameState() {
            try {
                const response = await this.fetchEtatSalon();
                const state = await response.json();

                this.isGameActive = state.isActive;
                this.playerCount = state.playerCount;

                // 🆕 Restaurer le mode
                if (state.mode) {
                    this.gameMode = state.mode;
                }

                // Le classement final survit à un rafraîchissement : le serveur
                // le garde tant que l'hôte n'a ni relancé ni refermé le salon.
                if (state.showingWinner && state.winnerScreenData) {
                    // Chaque mode nomme sa liste autrement : le quiz « playersData »,
                    // BombAnime « ranking », Rush « classement ». Sans les trois,
                    // l'écran de victoire s'évaporait au rechargement.
                    const fin = state.winnerScreenData;
                    // Ascension range la sienne sous `podium` (et le nombre d étages à côté).
                    const finalistes = [...(fin.playersData || fin.ranking || fin.classement || fin.podium || [])];
                    if (fin.gameMode === 'ascension' && fin.totalFloors) this.asc.total = fin.totalFloors;
                    // 🕵️ Codanime ne produit AUCUN classement individuel : deux
                    // camps, un vainqueur. Sa liste de finalistes est donc
                    // vide, et sans cette ligne seul l'hôte retrouvait l'écran
                    // de fin — les sept autres étaient renvoyés au salon.
                    if (fin.gameMode === 'codanime' && fin.equipes) {
                        for (const camp of ['A', 'B']) {
                            const e = fin.equipes[camp] || {};
                            if (e.espionFiche) finalistes.push(e.espionFiche);
                            else if (e.espion) finalistes.push({ playerId: e.espion });
                            for (const a of (e.agents || [])) finalistes.push(a);
                        }
                    }
                    const moi = this.isHost || finalistes
                        .some(p => p.playerId === this.playerId || p.username === this.username);
                    if (moi) {
                        this.gameEnded = true;
                        this.gameEndData = fin;
                        this.gameInProgress = false;
                        this.gameStartedOnServer = false;
                        // ⚠️ Choice lit son classement dans `ch`, pas dans
                        // `gameEndData` : son podium est construit sur
                        // `ch.classement` et `ch.manchesJouees`. Sans ces deux
                        // lignes l'écran se montait vide — et comme `ch.enCours`
                        // restait vrai, l'arène revenait par-dessus.
                        if (fin.gameMode === 'choice') {
                            this.ch.classement = fin.classement || [];
                            this.ch.manchesJouees = fin.manches || 0;
                            this.ch.enCours = false;
                            this.ch.sortie = false;
                            this.ch.question = null;
                            this.arreterChronoChoice();
                        }
                        // Rush dévoile cinq places, le quiz trois : les deux
                        // révélations ne comptent pas le même nombre de pas.
                        this.$nextTick(() => {
                            if (fin.gameMode === 'rush') this.startRushReveal();
                            else if (fin.gameMode === 'ascension') this.startAscReveal();
                            else if (fin.gameMode === 'choice') this.startChoiceReveal();
                            // 🕵️ Codanime passe par `startEndReveal` comme le
                            // quiz depuis qu'il partage son podium : ce sont
                            // ses DEUX CAMPS qui se dévoilent, et sans cette
                            // ligne `endStep` restait à zéro — les deux lignes
                            // ne sortaient jamais de leur état caché.
                            else this.startEndReveal();
                        });
                    }
                }
                
                // ⚡ Rush : une manche en cours doit se retrouver telle quelle.
                // Le serveur garde le curseur de chacun, il suffit de le lui
                // demander — sinon un rafraîchissement laissait un écran vide.
                if (state.lobbyMode === 'rush') {
                    if (state.rush) {
                        Object.assign(this.rush, {
                            duree: state.rush.duree,
                            limite: state.rush.limite,
                            filtre: state.rush.filtre,
                            sequencePartagee: state.rush.sequencePartagee,
                            filtres: state.rush.filtres || [],
                        });
                    }
                    // La reprise se demande à la connexion de la socket, pas ici :
                    // this.socket est encore nul à ce stade.
                }

                // 🕵️ Les réglages Codanime reviennent avec l'état du salon.
                // ⚠️ La grille, elle, NON : elle est propre à chaque joueur et
                // ne part qu'à sa propre socket — c'est `codanime-get-state`,
                // demandé à la connexion, qui la rapporte.
                if (state.codanime) {
                    if (state.codanime.chrono !== undefined) this.cod.chrono = state.codanime.chrono;
                    if (state.codanime.dureeTour) this.cod.dureeTour = state.codanime.dureeTour;
                }

                // Les réglages BombAnime reviennent avec l'état du salon
                if (state.bombanime) {
                    if (state.bombanime.serie) this.bombanime.serie = state.bombanime.serie;
                    if (state.bombanime.timer) this.bombanime.timer = state.bombanime.timer;
                    if (state.bombanime.lives) this.bombanime.lives = state.bombanime.lives;
                }

                // 🆕 Restaurer le mode Rivalité
                if (state.lobbyMode) {
                    this.lobbyMode = state.lobbyMode;
                    // 🔒 Protéger contre game-deactivated stale lors de reconnexion
                    if (state.lobbyMode !== 'classic' && state.isActive) {
                        this._lastActivationTime = Date.now();
                    }
                }
                if (state.teamNames) {
                    this.teamNames = state.teamNames;
                }
                if (state.teamCounts) {
                    this.teamCounts = state.teamCounts;
                }
                if (state.teamScores) {
                    this.teamScores = state.teamScores;
                }
                // 🎮 Restaurer bonusEnabled
                if (state.bonusEnabled !== undefined) {
                    this.bonusEnabled = state.bonusEnabled;
                }
                if (state.speedBonus !== undefined) {
                    this.speedBonus = state.speedBonus;
                }

                if (state.lives) this.gameLives = state.lives;
                if (state.questionTime) this.gameTime = state.questionTime;
                if (state.questionsCount) this.totalQuestions = state.questionsCount;
                if (state.answersCount) this.answersCount = state.answersCount;
                if (state.questionsCount) this.questionsCount = state.questionsCount;
                if (state.difficultyMode) this.difficultyMode = state.difficultyMode;
                if (state.serieFilter) this.serieFilter = state.serieFilter;
                if (state.noSpoil !== undefined) this.noSpoil = state.noSpoil;
                if (state.autoMode !== undefined) this.autoMode = state.autoMode;
                if (state.players) this.lobbyPlayers = state.players;

                this.gameStartedOnServer = state.inProgress;

                if (!state.isActive) {
                    // 🔧 Le salon n'existe plus : serveur redémarré, salon fermé, ou
                    // dyno recyclé en pleine partie. Un ancien isHost/roomCode cachait
                    // à la fois l'accueil et le salon, et la page restait vide ; un
                    // ancien « bombanimeInProgress » faisait pire, en affichant un
                    // écran de jeu sans aucun joueur dedans. On efface tout.
                    this.quitterSalonLocalement();
                    console.log('🧹 État local nettoyé (aucun salon actif)');
                    return;
                }
                
                // 🆕 Restaurer l'équipe sélectionnée en mode Rivalité
                if (this.lobbyMode === 'rivalry') {
                    const savedTeam = localStorage.getItem('selectedTeam');
                    if (savedTeam) {
                        this.selectedTeam = parseInt(savedTeam);
                        console.log(`✅ Équipe restaurée: Team ${this.selectedTeam}`);
                    }
                }

                if (this.isAuthenticated) {
                    const savedLobbyState = localStorage.getItem('hasJoinedLobby');
                    const savedPlayerId = localStorage.getItem('lobbyPlayerId');

                    if (savedLobbyState === 'true' && savedPlayerId === this.playerId) {
                        // Vérifier que le joueur est réellement dans la liste du serveur
                        const isInPlayerList = state.players && state.players.some(p => p.playerId === this.playerId);
                        
                        if (isInPlayerList || state.inProgress) {
                            this.hasJoined = true;
                            console.log('✅ État hasJoined restauré (joueur confirmé côté serveur)');
                        } else {
                            // State périmé d'un ancien lobby - nettoyer
                            console.log('🧹 hasJoined périmé - joueur absent du lobby serveur');
                            localStorage.removeItem('hasJoinedLobby');
                            localStorage.removeItem('lobbyPlayerId');
                            localStorage.removeItem('selectedTeam');
                            this.hasJoined = false;
                        }

                        if (this.isGameActive && !state.inProgress && this.hasJoined) {
                            this.shouldRejoinLobby = true;
                        }
                    }
                }
                
                if (state.inProgress && this.hasJoined) {
                        this.gameInProgress = true;
                } else {
                    this.gameInProgress = false;
                }

                // 🔥 CORRECTION: Restaurer les points/vies selon le mode
                if (state.inProgress && this.hasJoined) {
                    const currentPlayer = state.players?.find(p => p.playerId === this.playerId);

                    if (currentPlayer) {
                        if (state.mode === 'points') {
                            this.playerPoints = currentPlayer.points || 0;
                            console.log(`✅ Points restaurés: ${this.playerPoints}`);
                        } else {
                            this.playerLives = currentPlayer.lives !== undefined ? currentPlayer.lives : this.gameLives;
                            console.log(`✅ Vies restaurées: ${this.playerLives}`);
                        }

                        if (currentPlayer.hasAnswered) {
                            this.hasAnswered = true;
                            this.selectedAnswer = currentPlayer.selectedAnswer;
                            console.log(`✅ Réponse restaurée immédiatement: ${this.selectedAnswer}`);
                        }

                        if (currentPlayer.comboData && this.comboLevel === 0 && this.comboProgress === 0) {
                            this.comboLevel = currentPlayer.comboData.comboLevel || 0;
                            this.comboProgress = currentPlayer.comboData.comboProgress || 0;
                            this.bonusInventory = currentPlayer.comboData.bonusInventory || { '5050': 0, 'reveal': 0, 'shield': 0, 'doublex2': 0 };
                            console.log(`✅ Combo restauré via /game/state: Lvl${this.comboLevel}, Progress:${this.comboProgress}, Inventory:${JSON.stringify(this.bonusInventory)}`);
                        }
                    }
                }


                if (state.currentQuestion && state.inProgress && this.hasJoined) {
                    this.currentQuestion = state.currentQuestion;
                    this.currentQuestionNumber = state.currentQuestion.questionNumber;
                    this.revealQuestionChrome();

                    if (state.timeRemaining > 0) {
                        this.timeRemaining = state.timeRemaining;
                        this.timerProgress = (state.timeRemaining / this.gameTime) * 100;
                        this.timerWarning = state.timeRemaining <= 3;
                        this.startTimer(state.timeRemaining);
                    } else {
                        this.timeRemaining = 0;
                        this.timerProgress = 0;
                        this.timerWarning = true;
                    }

                    console.log(`✅ Question restaurée avec ${state.timeRemaining}s restantes`);

                    if (state.showResults && state.lastQuestionResults && state.inProgress && this.hasJoined) {
                        this.showResults = true;
                        this.questionResults = state.lastQuestionResults;
                        console.log('✅ Résultats de la question restaurés');
                    }
                }

                if (state.inProgress && this.isAuthenticated && this.hasJoined) {
                    this.needsReconnect = true;
                }
            } catch (error) {
                console.error('Erreur restauration état:', error);
            }
        },



        restoreBonusEffects(data) {
            if (!data.hasAnswered || !data.bonusActive) {
                console.log('Aucun bonus actif à restaurer');
                return;
            }

            const bonusType = data.bonusActive;
            console.log(`🎨 Restauration effet visuel du bonus: ${bonusType}`);

            this.activeBonusEffect = bonusType;

            setTimeout(() => {
                if (bonusType === '5050') {
                    console.log('🎨 Restauration visuelle 50/50');
                    this.apply5050();
                } else if (bonusType === 'reveal') {
                    console.log('🎨 Restauration visuelle Joker');
                    this.applyReveal();
                } else if (bonusType === 'shield' || bonusType === 'doublex2') {
                    this.marquerJeton(bonusType);
                }
            }, 100);
        },

        // ========== Socket.IO ==========
        initSocket() {
            this.socket = io({ autoConnect: false });

            // 🪑 LES JETONS DE SIEGE PARTENT AVEC LES DEUX EVENEMENTS QUI
            // REPRENNENT UNE PLACE, d'où qu'ils soient émis.
            //
            // ⚠️ POURQUOI UN HABILLAGE ET PAS SEPT AJOUTS. `register-authenticated`
            // part de cinq endroits de ce fichier et `reconnect-player` de
            // quatre, chacun construisant sa charge à la main. Recopier le
            // champ neuf fois, c'est l'oublier à la dixième — et l'oubli ne
            // se verrait qu'au moment où un joueur coupé n'arrive plus à
            // reprendre sa partie, c'est-à-dire chez lui, pas ici. Posé une
            // fois sur l'émetteur, l'invariant tient quoi qu'on écrive après.
            //
            // ⚠️ On ne touche QU'À CES DEUX événements et on ne modifie pas
            // la charge d'origine (`Object.assign` sur un objet neuf) : un
            // appelant qui réutilise son objet ne doit pas le voir changer
            // sous lui.
            const emettre = this.socket.emit.bind(this.socket);
            this.socket.emit = (evenement, charge, ...reste) => {
                if ((evenement === 'register-authenticated' || evenement === 'reconnect-player')
                    && charge && typeof charge === 'object') {
                    charge = Object.assign({}, charge, { sieges: this.mesSieges() });
                }
                return emettre(evenement, charge, ...reste);
            };

            // 🪑 Le serveur donne son jeton à l'entrée du salon, à cette
            // socket et à personne d'autre. On le garde pour le lui rendre
            // après une coupure.
            this.socket.on('siege', (d) => {
                if (d && d.roomCode && d.jeton) this.retenirSiege(d.roomCode, d.jeton);
            });

            this.socket.on('connect', () => {

                // 🕰️ On mesure l'écart entre notre horloge et celle du serveur,
                // à chaque connexion. Voir « maintenant() » plus bas.
                this.mesurerHorloge();

                // 🔗 Le code venu de l adresse n est consomme qu UNE fois, et
                // jamais si l on est deja dans une partie : une reconnexion en
                // plein jeu ne doit pas nous renvoyer a la porte du salon.
                if (this._codeUrl && !this.hasJoined && !this.gameInProgress) {
                    const code = this._codeUrl;
                    this._codeUrl = null;
                    // ⚠️ ON RESTE SUR L'ACCUEIL. Cette ligne posait
                    // `homeScreen = 'join'`, c'est-à-dire l'ancien écran
                    // plein des quatre cases — qui n'existe plus. Il n'était
                    // plus atteignable QUE par ici, et son seul effet visible
                    // était un défaut : quand le serveur redémarrait pendant
                    // une partie, recharger la page trouvait un code mort,
                    // la jointure échouait, et le joueur se retrouvait devant
                    // « CODE DE SALON INVALIDE » sur un écran noir au lieu de
                    // revenir chez lui. Maintenant l'échec le laisse sur
                    // l'accueil, où le refus se dit dans le champ.
                    this.joinCode = code;
                    // Un souffle, comme la saisie a la main : la derniere case
                    // doit s allumer avant qu on parte, sinon on ne voit jamais
                    // le code qu on vient de rejoindre.
                    //
                    // ⏳ ⚠️ ET ON ATTEND DE SAVOIR QUI L ON EST. Par le lien,
                    // tout part en meme temps : la socket s ouvre, la session
                    // se restaure, et ce minuteur court. Si le jeton n a pas
                    // encore ete presente quand `join-lobby` arrive, un salon
                    // ferme aux invites refuse un joueur pourtant connecte —
                    // defaut invisible a la saisie manuelle, ou taper quatre
                    // lettres laisse tout le temps a la session de revenir.
                    // ⚠️ AVEC UN PLAFOND : un CDN injoignable ne doit pas
                    // retenir le joueur a la porte. Au-dela de deux secondes
                    // on entre quand meme, quitte a entrer en invite.
                    setTimeout(async () => {
                        if (this.joinCode !== code) return;
                        try {
                            await Promise.race([
                                this.chargerAuth(),
                                new Promise((r) => setTimeout(r, 2000)),
                            ]);
                        } catch (e) { /* pas de connexion : on entre en invite */ }
                        if (this.joinCode === code) this.joinRoom();
                    }, 260);
                }

                if (this.isAuthenticated) {
                    this.socket.emit('register-authenticated', {
                        playerId: this.playerId,
                        username: this.username,
                        // ⚠️ LE CODE DU SALON VOYAGE AVEC, et c'est lui qui
                        // lève une ambiguïté que le serveur ne peut pas
                        // trancher seul : un joueur reste INSCRIT dans le
                        // salon qu'il vient de quitter (dix minutes pour un
                        // salon vide, toujours s'il était en partie). Sur une
                        // socket neuve, le serveur le cherchait dans tous les
                        // salons et prenait le premier — le plus ancien. Moi
                        // je sais lequel je joue.
                        roomCode: this.roomCode || null,
                        // ⚠️ Le jeton repart ICI AUSSI, et pas seulement au
                        // moment ou l on se connecte : une socket neuve ne
                        // sait rien de ce qui a ete dit sur l ancienne. Sans
                        // lui, un simple passage en veille du telephone
                        // ramenerait le joueur au rang d invite — losange
                        // eteint, statistiques verrouillees — sans que rien
                        // ne l explique.
                        jeton: this._jeton || null
                    });
                    console.log('✅ Authentification enregistrée auprès du serveur');
                }
                
                // 🔒 Re-sync état serveur sur chaque (re)connexion socket
                // Protège contre les events manqués pendant la déconnexion
                this._resyncServerState();

                if (this.needsReconnect && this.gameInProgress) {
                    this.socket.emit('reconnect-player', {
                        playerId: this.playerId,
                        username: this.username
                    });
                    this.needsReconnect = false;
                }

                // ⚠️ RE-JOINDRE LE SALON À CHAQUE RECONNEXION, et non une seule fois.
                //
                // C'était un drapeau à usage unique : « shouldRejoinLobby » n'est
                // posé qu'au chargement de la page, dans « restoreGameState », et il
                // était consommé ici. La PREMIÈRE reconnexion rejoignait le salon,
                // toutes les suivantes non.
                //
                // Or socket.io se reconnecte tout seul en permanence — écran
                // verrouillé, changement de réseau, onglet en arrière-plan, simple
                // micro-coupure. Passé le sursis de soixante secondes, le serveur
                // retire le joueur de « gameState.players » ; à son retour, rien ne
                // l'y remettait. Son écran continuait d'afficher le salon (l'état
                // local n'a rien perdu) pendant que l'hôte ne le voyait plus. Il
                // fallait rafraîchir — ce qui repassait par « restoreGameState » et
                // rearmait le drapeau.
                //
                // On teste donc l'ÉTAT RÉEL et non un drapeau : si l'on se croit dans
                // un salon, on le redit au serveur. « join-lobby » retrouve l'entrée
                // par « playerId » et la rebranche, il est donc idempotent.
                // Reste de la v1 : le joueur choisissait son camp, donc pas de camp
                // sauvegardé = pas de rejointure. En v2 c'est l'hôte qui répartit, et
                // ce garde-fou faisait sortir du salon quiconque rafraîchissait sa page
                // en mode équipes — l'hôte compris.
                const wasKicked = sessionStorage.getItem('wasKicked');
                const dansUnSalon = (this.hasJoined || this.shouldRejoinLobby) && !!this.roomCode;
                if (dansUnSalon && this.isGameActive && !this.gameInProgress && !wasKicked) {
                    this.socket.emit('join-lobby', {
                        playerId: this.playerId,
                        username: this.username,
                        avatar: this.avatar,
                        code: this.roomCode,
                        hostToken: this.hostToken,
                    });
                    this.shouldRejoinLobby = false;
                    console.log('✅ Re-jointure du salon après (re)connexion');
                } else if (wasKicked) {
                    console.log('🚫 Rejoin auto bloqué - joueur kick');
                    this.shouldRejoinLobby = false;
                }
                
                // 💣 Demander l'état BombAnime si en mode BombAnime
                if (this.lobbyMode === 'bombanime') {
                    this.socket.emit('bombanime-get-state');
                    console.log('💣 Demande état BombAnime après connexion');
                }

                // ⚡ Idem pour Rush. C'est ici et pas dans restoreGameState : au
                // moment où l'état du salon est lu, la socket n'existe pas encore
                // (initSocket vient après), et surtout le serveur ne saurait pas
                // à quel joueur répondre tant que register-authenticated n'a pas
                // rebranché l'entrée sur la nouvelle socket. Le serveur répond
                // « enCours: false » si rien ne tourne, le client l'ignore.
                if (this.lobbyMode === 'rush') {
                    this.socket.emit('rush-get-state');
                    console.log('⚡ Demande état Rush après connexion');
                }

                // 🏔️ Idem pour Ascension. Le serveur garde l'étage de chacun et
                // l'heure de fin du minuteur : tout se retrouve, y compris la
                // position dans la tour.
                if (this.lobbyMode === 'ascension') {
                    this.socket.emit('ascension-reconnect', { playerId: this.playerId });
                    console.log('🏔️ Demande état Ascension après connexion');
                }

                // 🎴 Idem pour Collect. C'est le seul chemin par lequel on
                // récupère sa main : elle ne part qu'à sa propre socket, donc
                // rien ne la rejoue tant qu'on ne la redemande pas.
                if (this.lobbyMode === 'collect') {
                    this.socket.emit('collect-get-state');
                    console.log('🎴 Demande état Collect après connexion');
                }

                // ✅❌ Idem pour Choice. C'est le seul chemin qui rend MON camp :
                // sans lui, un joueur qui rafraîchit en pleine manche retrouve
                // les deux bords cliquables et croit pouvoir se reprendre,
                // alors que le serveur refusera son second envoi.
                if (this.lobbyMode === 'choice') {
                    this.socket.emit('choice-get-state');
                    console.log('✅❌ Demande état Choice après connexion');
                }

                // 🕵️ Idem pour Codanime, et c'est le SEUL chemin possible :
                // chacun y reçoit sa propre vue de la grille — l'espion avec
                // les vingt-cinq camps, l'agent sans aucun — donc rien ne la
                // rejoue tant qu'on ne la redemande pas. Sans ça, celui qui
                // rafraîchissait en pleine partie retrouvait un écran vide.
                if (this.lobbyMode === 'codanime') {
                    this.socket.emit('codanime-get-state');
                    console.log('🕵️ Demande état Codanime après connexion');
                }

                // 🌊 Idem pour Dive, ET CE N'ÉTAIT PAS LÀ — c'est tout le bug
                // du rafraîchissement. Le serveur savait répondre
                // (`dive-get-state`), le client savait recevoir
                // (`dive-reprise`), mais PERSONNE NE POSAIT LA QUESTION :
                // l'écran revenait avec son HUD à zéro sur un monde jamais
                // monté, donc un canvas noir et aucune profondeur. Chaque
                // mode a sa ligne ici ; Dive n'avait jamais eu la sienne.
                if (this.lobbyMode === 'dive') {
                    this.socket.emit('dive-get-state');
                    console.log('🌊 Demande état Dive après connexion');
                }

                // ⚔️ Idem pour Clash, et le symptôme est le même que celui
                // décrit juste au-dessus : le serveur savait répondre
                // (`clash-get-state`), le client savait recevoir
                // (`clash-reprise`), mais personne ne posait la question.
                // Après un rafraîchissement l'écran revenait avec deux cartes
                // VIDES — pas de portrait, pas de nom, et le clic refusé sans
                // que rien ne l'explique.
                if (this.lobbyMode === 'clash') {
                    this.socket.emit('clash-get-state');
                    console.log('⚔️ Demande état Clash après connexion');
                }

            });

            // Restauration du joueur
            this.socket.on('player-restored', (data) => {
                console.log('🔄 Données de restauration reçues:', data);

                if (data.gameMode === 'lives') {
                    this.playerLives = data.lives;
                    console.log(`✅ Vies restaurées: ${this.playerLives}`);
                } else if (data.gameMode === 'points') {
                    this.playerPoints = data.points || 0;
                    console.log(`✅ Points restaurés: ${this.playerPoints}`);
                }

                // 🔥 Restaurer les bonus
                if (data.comboData) {
                    this.comboLevel = data.comboData.comboLevel || 0;
                    this.comboProgress = data.comboData.comboProgress || 0;
                    this.bonusInventory = data.comboData.bonusInventory || { '5050': 0, 'reveal': 0, 'shield': 0, 'doublex2': 0 };
                    console.log(`✅ Combo restauré via player-restored (prioritaire): Lvl${this.comboLevel}, Progress:${this.comboProgress}, Inventory:${JSON.stringify(this.bonusInventory)}`);
                }

                // 🆕 Restaurer les défis
                if (data.challenges) {
                    this.challenges = data.challenges;
                    console.log(`✅ Défis restaurés: ${this.challenges.map(c => c.name).join(', ')}`);
                }

                // 🎮 Restaurer bonusEnabled
                if (data.bonusEnabled !== undefined) {
                    this.bonusEnabled = data.bonusEnabled;
                }

                this.currentQuestionNumber = data.currentQuestionIndex;
                this.hasJoined = true;

                // 🔧 FIX: Activer gameInProgress pour quitter le modal "Vous êtes dans la partie"
                // Si le serveur nous restaure, c'est qu'une partie est en cours et qu'on est dedans
                this.gameStartedOnServer = true;
                this.gameInProgress = true;
                this.gameMode = data.gameMode || this.gameMode || 'lives';
                document.body.classList.add('game-active');

                if (data.hasAnswered) {
                    this.hasAnswered = true;
                    this.selectedAnswer = data.selectedAnswer;
                    console.log(`⚠️ Réponse ${data.selectedAnswer} restaurée`);
                }

                // 🔥 NOUVEAU : Restaurer les effets visuels des bonus utilisés
                this.$nextTick(() => {
                    this.restoreBonusEffects(data);
                });

                console.log(`✅ Joueur restauré - Mode: ${data.gameMode}`);
            });



            // Événements du serveur
            // 🆕 Écouter les mises à jour de configuration
            this.socket.on('game-config-updated', (data) => {
                this.gameLives = data.lives;
                this.gameTime = data.questionTime;
                console.log(`⚙️ Paramètres mis à jour: ${data.lives}❤️ - ${data.questionTime}s`);
            });

            // L'hôte relance : tout le monde revient au salon, personne n'en sort
            // ⚠️ DIVE A BESOIN DE SA PROPRE SORTIE, comme BombAnime. Le ménage
            // commun remet des variables ; il n'arrête pas une boucle de canvas
            // ni un écouteur clavier. Sans cette branche, l'invité renvoyé au
            // salon par « Rejouer » gardait le monde qui tourne dans un canvas
            // que Vue venait de démonter, le `keydown` de la plongée toujours
            // posé sur le document, et un accueil sans ses lucioles. L'hôte ne
            // voyait rien : lui passe par `hostRejouerDive`, qui démonte.
            this.socket.on('retour-au-salon', () => {
                if (this.lobbyMode === 'bombanime') this.revenirAuSalonBomb();
                else if (this.lobbyMode === 'dive') this.revenirAuSalonDive();
                else this.revenirAuSalon();
            });

            // L'hôte a touché au timer ou aux vies : tout le salon suit
            this.socket.on('bombanime-config-updated', (data) => {
                if (data.timer) this.bombanime.timer = data.timer;
                if (data.lives) this.bombanime.lives = data.lives;
                if (data.meche) this.bombanime.meche = data.meche;
                if (data.ordre) this.bombanime.ordre = data.ordre;
                // ⚠️ On teste « undefined », jamais la vérité de la valeur : un
                // « data.mecheVisuelle || … » aurait ignoré un FAUX venu du
                // serveur, et la mèche serait restée visible malgré le réglage.
                if (data.mecheVisuelle !== undefined) this.bombanime.mecheVisuelle = data.mecheVisuelle;
                if (data.correcteur !== undefined) this.bombanime.correcteur = data.correcteur;
            });

            this.socket.on('game-deactivated', (d) => {
                // ⏳ Fermé par le serveur pour inactivité : tout le monde
                // repart à l'accueil, hôte compris, et le podium aussi — le
                // garder à l'écran laisserait un salon qui n'existe plus.
                if (d && d.raison === 'inactivite') {
                    this.stopBombTicking();
                    this.colOublier();
                    this.stopTimer();
                    this.quitterSalonLocalement();
                    this.showNotification('Salon fermé après une période d\'inactivité.', 'info', true);
                    return;
                }
                // ⚠️ PAS de colOublier() ici. Il remet « endStep » a zero, et
                // endStep est ce qui revele les places de TOUS les ecrans de fin
                // — quiz, Rush, Ascension, Collect. Appele avant le garde-fou
                // ci-dessous, il vidait le podium du joueur des que l hote
                // fermait le salon : la boite et le titre restaient, les lignes
                // disparaissaient. Le menage de Collect est descendu plus bas,
                // avec le reste du demontage.
                this.nettoyerClicReponse();
                // 🔊 Toujours couper le tictac, même si le reste est ignoré
                this.stopBombTicking();
                if (this.bombanime.timerInterval) {
                    clearInterval(this.bombanime.timerInterval);
                    this.bombanime.timerInterval = null;
                }
                
                // 🔒 Protection race condition: ignorer si ouverture ou resync récents
                if (this._lastActivationTime && (Date.now() - this._lastActivationTime < 2000)) {
                    console.log('⚠️ game-deactivated ignoré (ouverture récente, race condition)');
                    return;
                }
                
                // Le salon vient de fermer alors qu'on lit encore le classement
                // final : on le garde à l'écran, le bouton Retour fera le reste.
                if (this.gameEnded) {
                    this.isGameActive = false;
                    this.gameInProgress = false;
                    this.hasJoined = false;
                    this.joinCode = '';
                    this.homeScreen = 'hub';
                    localStorage.removeItem('hasJoinedLobby');
                    localStorage.removeItem('lobbyPlayerId');
                    return;
                }

                // ⚠️ ON LE DIT. Le joueur se retrouvait sur l'accueil sans un mot :
                // de son point de vue le site venait de le sortir tout seul. Et si
                // l'hôte rouvre dans la foulée, le nouveau salon porte un AUTRE code
                // — il faut donc qu'il sache qu'il y a un code à redemander, sans
                // quoi il attend devant un accueil en se demandant ce qui s'est
                // passé. Constaté en direct, sur un stream.
                if (this.hasJoined && !this.isHost) {
                    this.showNotification('L\'hôte a fermé le salon.', 'info', true);
                }

                // Reset COMPLET de l'état du jeu
                this.colOublier();
                this.isGameActive = false;
                this.gameInProgress = false;
                // L'écran du code était resté sélectionné depuis l'entrée dans le salon
                this.homeScreen = 'hub';
                this.joinCode = '';
                this.joinError = '';
                this.gameStartedOnServer = false; // 🆕 Reset flag
                this.gameEnded = false;
                this.hasJoined = false;
                this.currentQuestion = null;
                this.currentQuestionNumber = 0;
                this.selectedAnswer = null;
                this.hasAnswered = false;
                this.showResults = false;
                this.playerLives = this.gameLives;  // 🆕 Utiliser gameLives configuré
                this.playerCount = 0;
                this.playerPoints = 0;
                
                // 🆕 Reset mode Rivalité
                this.lobbyMode = 'classic';
                this.selectedTeam = null;
                this.teamCounts = { 1: 0, 2: 0 };

                // Arrêter le timer si actif
                this.stopTimer();

                this.resetComboSystem();

                // Nettoyer localStorage et sessionStorage
                localStorage.removeItem('hasJoinedLobby');
                localStorage.removeItem('lobbyPlayerId');
                localStorage.removeItem('selectedTeam');
                    sessionStorage.removeItem('wasKicked'); // 🆕 Clear kick flag pour prochaine partie
                
                // 💣 Reset BombAnime
                this.cleanupBombanimeEffects();
                this.bombanime.active = false;
                sessionStorage.removeItem('bombanimeInProgress');
                sessionStorage.removeItem('bombanimeSuggestionUsed');

            });

            this.socket.on('game-started', (data) => {
                // 🔧 FIX: synchroniser le lobbyMode avec le serveur AVANT les checks de mode.
                // Sans ça, si le client a un lobbyMode stale (ex: 'bombanime' resté après une fermeture
                // de lobby ratée), l'event serait ignoré → playerLives=0 + bouton réponse disabled.
                if (data && data.lobbyMode) {
                    this.lobbyMode = data.lobbyMode;
                }

                // Une nouvelle partie repart de zéro : sans ça les barres de camp
                // se rempliraient à partir du score de la partie précédente.
                cancelAnimationFrame(this._campsRaf);
                this.teamScores = { 1: 0, 2: 0 };
                this.campsAvant = { 1: 0, 2: 0 };
                this.campsProg = 1;

                // Modes ayant leur propre handler dédié → on ignore game-started générique
                if (this.lobbyMode === 'bombanime') {
                    console.log('🎮 game-started ignoré en mode BombAnime');
                    return;
                }

                this.gameStartedOnServer = true;
                this.gameMode = data.gameMode || 'lives';
                
                // 🎮 Bonus activés
                if (data.bonusEnabled !== undefined) {
                    this.bonusEnabled = data.bonusEnabled;
                }
                
                // 🆕 Mode Rivalité
                if (data.lobbyMode) {
                    this.lobbyMode = data.lobbyMode;
                }
                if (data.teamNames) {
                    this.teamNames = data.teamNames;
                }
                if (data.playerTeam) {
                    this.selectedTeam = data.playerTeam;
                }

                if (data.isParticipating) {
                    document.body.classList.add('game-active');
                    this.gameInProgress = true;
                    // Sans ça, la question de la partie précédente reste affichée
                    // le temps que la première arrive
                    this.currentQuestion = null;
                    this.showResults = false;
                    this.questionShown = false;
                    clearTimeout(this._chromeTimer);

                    // 🆕 Initialiser selon le mode.
                    // ⚠️ `playerLives` se remet A NEUF DANS LES DEUX CAS, et
                    // c'est tout sauf cosmétique : le mode Points ne le
                    // touchait pas, si bien qu'un joueur éliminé d'une partie
                    // en Vies gardait son zéro. En relançant en Points, les
                    // boutons de réponse restaient DÉSACTIVÉS toute la partie
                    // (`playerLives === 0` les verrouille) — sans rien à
                    // l'écran pour le dire, et seul un rafraîchissement en
                    // sortait. Vu en vrai : l'hôte mort en Vies, relance en
                    // Points, ne pouvait plus cliquer alors que les joueurs
                    // survivants le pouvaient.
                    this.playerLives = this.gameLives;
                    if (this.gameMode !== 'lives') this.playerPoints = 0;

                    // 🆕 Initialiser les défis
                    if (data.challenges) {
                        this.challenges = data.challenges;
                        console.log('🎯 Défis reçus:', this.challenges.map(c => c.name).join(', '));
                    }

                } else {
                    console.log('⏳ Partie en cours - Vous êtes spectateur');
                }
            });

            // Le salon vient de passer en équipes, ou d'en sortir
            this.socket.on('teams-toggled', (data) => {
                this.lobbyMode = data.lobbyMode;
                if (data.teamNames) this.teamNames = data.teamNames;
                // Le camp arrive juste après, par 'team-changed' : rien à deviner ici
                if (data.lobbyMode !== 'rivalry') {
                    this.selectedTeam = null;
                    localStorage.removeItem('selectedTeam');
                }
            });

            // 🏅 Le profil du joueur inscrit, apres verification du jeton.
            // ⚠️ Il arrive TOUJOURS apres coup — la verification demande un
            // aller-retour a Supabase — et il peut ne jamais arriver (reseau
            // coupe, table absente). Les trois chiffres restent donc a zero
            // par defaut plutot que d attendre quoi que ce soit.
            // ⚠️ Ni rang ni titre ici : ils se deduisent de l xp (voir
            // niveaux.js). Le serveur n en envoie pas, et ne doit pas.
            //
            // ⚠️ Le meme evenement sert DEUX FOIS : a la connexion, et a la
            // FIN DE CHAQUE PARTIE, quand le serveur vient de crediter l xp.
            // C est ce qui fait monter la barre sans rechargement — et c est
            // pour ca qu il remplace les trois chiffres au lieu d y ajouter :
            // le serveur envoie des TOTAUX, jamais un gain.
            this.socket.on('gain-invite', (g) => { if (g) this.gainInvite = g; });

            this.socket.on('compte-profil', (p) => {
                if (!p) return;
                this.compteParties = p.parties || 0;
                this.compteVictoires = p.victoires || 0;
                this.compteXp = p.xp || 0;
                this.compteRubis = p.rubis || 0;
                // ⚠️ `|| null` et pas le champ nu : une chaine vide venue de
                // la base doit valoir « aucun titre », sinon `composerTitre`
                // chercherait un identifiant vide dans le catalogue.
                this.titrePrefixe = p.titrePrefixe || null;
                this.titreSuffixe = p.titreSuffixe || null;
                // 🎆 Et SEULEMENT a la fin d une partie creditee, le serveur
                // joint ce qu elle a rapporte. On le met de cote : la
                // ceremonie n arrive qu une seconde apres la fin du
                // devoilement du classement, qui dure plusieurs secondes.
                // ⚠️ Un champ ABSENT veut dire « ce n est pas une
                // recompense » — c est la connexion ou le panneau.
                if (p.gain) this.preparerCeremonie(p.gain);
            });

            // ✨ Un eclat sur une aura du salon d attente. Le serveur a deja
            // verifie que la cible est bien dans le salon : il ne reste qu a
            // incrementer son compteur, et le gabarit rejoue l animation parce
            // que la `key` de l element change.
            this.socket.on('lobby-eclat', (data) => {
                const cible = data && data.cible;
                if (!cible) return;
                this.auraEclats[cible] = (this.auraEclats[cible] || 0) + 1;
            });

            this.socket.on('lobby-update', (data) => {
                this.playerCount = data.playerCount;
                if (data.players) this.lobbyPlayers = data.players;
                // 🤖 Le mode accepte-t-il le Master ? ⚠️ `!== undefined` et
                // non une garde de vérité : `false` est une réponse, et un
                // simple `if (data.masterPossible)` aurait laissé le bouton
                // affiché en passant de BombAnime à Collect.
                if (data.masterPossible !== undefined) {
                    this.masterPossible = !!data.masterPossible;
                }
                // 🆕 Mettre à jour les paramètres si fournis
                if (data.lives) this.gameLives = data.lives;
                if (data.questionTime) this.gameTime = data.questionTime;
                
                // 🆕 Mode Rivalité
                if (data.lobbyMode) {
                    this.lobbyMode = data.lobbyMode;
                    // Si on passe en classic, reset les données d'équipe
                    if (data.lobbyMode === 'classic') {
                        this.selectedTeam = null;
                        this.teamCounts = { 1: 0, 2: 0 };
                        localStorage.removeItem('selectedTeam');
                                }
                }
                if (data.teamNames) this.teamNames = data.teamNames;
                if (data.teamCounts) this.teamCounts = data.teamCounts;
                
                // 💣 BombAnime et 🕵️ Codanime — lobby plein
                // ⚠️ La condition ne connaissait que BombAnime, si bien que
                // `maxPlayers` gardait son défaut de 15 : le salon de
                // Codanime annonçait « 15 max » et refusait le neuvième. Le
                // serveur, lui, envoyait bien 8 — c'est le client qui ne
                // l'écoutait pas.
                // 🕵️ La composition arrive AVEC la liste des joueurs : c'est
                // le seul chemin par lequel elle ne peut pas être périmée.
                if (data.codanimeEquipes) this.cod.equipes = data.codanimeEquipes;

                if (data.lobbyMode === 'bombanime' || data.lobbyMode === 'codanime') {
                    this.isLobbyFull = data.isLobbyFull || false;
                    this.maxPlayers = data.maxPlayers || 15;
                    // Reset l'erreur si le lobby n'est plus plein
                    if (!data.isLobbyFull && this.lobbyFullError) {
                        this.lobbyFullError = false;
                        console.log('💣 Place disponible - bouton réactivé');
                    }
                } else {
                    this.isLobbyFull = false;
                    this.lobbyFullError = false;
                }
            });
            
            // 🆕 L'admin a changé notre équipe
            this.socket.on('team-changed', (data) => {
                this.selectedTeam = data.newTeam || null;
                if (data.newTeam) localStorage.setItem('selectedTeam', data.newTeam);
                else localStorage.removeItem('selectedTeam');
            });

            // 🔒 BUG FIX 1: Empêcher l'affichage des questions si non inscrit au lobby
            this.socket.on('new-question', (question) => {
                this.arreterCompteAuto();
                this.answerCounts = {};
                this.showQuestionStats = false;
                this.showTopSheet = false;
                this.showReport = false;
                // Le cadre fixé au doigt porte les réponses de la question
                // PRÉCÉDENTE : le laisser ouvert afficherait de vieux choix.
                this.crewVu = null;
                this.nettoyerClicReponse();
                this.revealQuestionChrome();
                if (!this.hasJoined) {
                    console.log('❌ Vous devez rejoindre le lobby pour voir les questions');
                    return;
                }

                // ⚠️ C'EST ICI que les jetons remontaient trop tôt, et le délai
                // de `revealQuestionChrome` n'y pouvait rien : entre deux
                // questions `questionShown` ne retombe JAMAIS — il ne bascule
                // qu'au début et à la fin d'une partie, pour que les cœurs ne
                // clignotent pas à chaque question. Ce qui démonte puis remonte
                // la barre de jetons, c'est `showResults`, et il retombe sur le
                // champ : les jetons repartaient à l'instant du clic sur
                // « Suivant », pendant que le panel de question s'animait encore.
                // Les jetons ont donc leur propre retard, à côté de celui des
                // cœurs.
                //
                // ⚠️ 800 ms, réglé À L'ŒIL et non calculé — et c'est le bon
                // ordre des choses ici. Le panel de question est posé à 920 ms
                // (0,3 s d'attente puis 0,62 s d'animation), mais partir juste
                // après se voyait en retard : les jetons ont eux-mêmes 0,3 s de
                // fondu et jusqu'à 0,56 s de glissement, donc ils FINISSENT bien
                // plus tard qu'ils ne commencent. C'est la fin des deux
                // mouvements qu'il faut faire coïncider, pas leur départ.
                // Chemin parcouru : 800 (trop tôt) → 1 100 → 1 400 (trop tard)
                // → 900 → 800. Ne pas recalculer depuis les 920 ms du panel.
                this.bonusShown = false;
                clearTimeout(this._bonusTimer);
                this._bonusTimer = setTimeout(() => { this.bonusShown = true; }, 500);

                this.showResults = false;
                this.currentQuestion = question;
                this.currentQuestionNumber = question.questionNumber;
                this.selectedAnswer = null;
                this.hasAnswered = false;
                this.resetBonusEffects(); // 🆕 Reset les effets de bonus de la question précédente
                this.startTimer();
            });


            this.socket.on('question-results', (results) => {
                this.stopTimer();
                this.nettoyerClicReponse();
                // Lu avant puis après l'affectation : le classement se recalcule
                // sur les nouveaux résultats dès qu'ils sont posés.
                if (results.autoDelai) this.autoDelai = results.autoDelai;
                if (this.autoMode && this.isHost) this.lancerCompteAuto();

                const rangAvant = this.myLiveRank;
                this.questionResults = results;
                this.rangDelta = rangAvant ? rangAvant - this.myLiveRank : 0;
                this.showResults = true;
                
                // 🆕 Mettre à jour les scores d'équipe en mode Rivalité
                if (results.lobbyMode === 'rivalry' && results.teamScores) {
                    if (results.teamNames) this.teamNames = results.teamNames;
                    this.remplirCamps(results.teamScores);
                }

                // 🔥 Déplacer myResult ici pour être accessible partout

                const myResult = results.players?.find(p => p.username === this.username);

                if (myResult && myResult.shieldUsed) {
                    this.showShieldProtectionEffect();
                }

                // Mode Points - Incrémenter le score si correct
                if (this.gameMode === 'points') {
                    if (this.selectedAnswer === results.correctAnswer) {
                        const pointsEarned = myResult?.pointsEarned || 1000;

                        const finalPoints = this.activeBonusEffect === 'doublex2' ? pointsEarned * 2 : pointsEarned;

                        this.playerPoints += finalPoints;
                    }
                } else {
                    // Mode Vie
                    const myPlayerData = results.playersData?.find(p => p.playerId === this.playerId);

                    if (myPlayerData) {
                        this.playerLives = myPlayerData.lives;
                        console.log(`✅ Vies synchronisées: ${this.playerLives}`);
                    } else {
                        // Fallback
                        if (!results.allWillLose) {
                            if (this.selectedAnswer && this.selectedAnswer !== results.correctAnswer) {
                                this.playerLives = Math.max(0, this.playerLives - 1);
                            } else if (!this.selectedAnswer) {
                                this.playerLives = Math.max(0, this.playerLives - 1);
                            }
                        }
                    }
                }

                this.resetBonusEffects();
            });

            // Le serveur diffuse la répartition des réponses en continu. On la garde
            // sous le coude mais on ne l'affiche qu'une fois les résultats révélés :
            // en direct, elle inciterait à suivre la majorité.
            this.socket.on('live-answer-stats', (data) => {
                this.answerCounts = data.answerCounts || {};
            });

            this.socket.on('answer-recorded', () => {
                this.hasAnswered = true;
            });

            this.socket.on('game-ended', (data) => {
                // 🆕 Ne pas afficher le podium si le joueur a été kick
                const wasKicked = sessionStorage.getItem('wasKicked');
                if (wasKicked) {
                    console.log('🚫 Podium ignoré - joueur kick');
                    this.gameStartedOnServer = false;
                    // Nettoyer localStorage car la partie est terminée
                    localStorage.removeItem('hasJoinedLobby');
                    localStorage.removeItem('lobbyPlayerId');
                    localStorage.removeItem('selectedTeam');
                            return;
                }
                
                // 🆕 Ne pas afficher le podium si le joueur n'a pas participé
                // Vérifier si le joueur est dans playersData
                const isParticipant = data.playersData && data.playersData.some(p => 
                    p.playerId === this.playerId || p.username === this.username
                );
                
                if (!isParticipant) {
                    console.log('👀 Podium ignoré - spectateur');
                    this.gameStartedOnServer = false;
                    return;
                }
                
                this.gameEnded = true;
                this.gameStartedOnServer = false; // 🆕 Reset flag
                this.gameEndData = data;
                this.stopTimer();

                this.resetComboSystem();

                // 🆕 Initialiser les animations du winner
                this.$nextTick(() => {
                    this.startEndReveal();
                });

                // ⚠️ On ne touche pas à hasJoinedLobby : le joueur reste dans le
                // salon après la partie, et l'hôte peut relancer. C'est le
                // départ volontaire ou la fermeture du salon qui les efface.
                });

            this.socket.on('error', (data) => {
                // 🔐 Salon réservé aux inscrits. On le dit en bandeau sobre
                // et on RAMÈNE à l'accueil : laisser l'écran du salon à
                // quelqu'un qui n'y est pas entré est la pire des réponses —
                // il attendrait que ça démarre.
                if (data.compteRequis) {
                    this.direBandeau(data.message || 'Compte connecté requis');
                    this.pendingJoinCode = null;
                    this.hasJoined = false;
                    this.joinPending = false;
                    try {
                        localStorage.removeItem('hasJoinedLobby');
                        localStorage.removeItem('lobbyPlayerId');
                    } catch (e) {}
                    return;
                }
                // 🆕 v2 : code de salon refusé → on reste sur la modale
                if (data.badCode) {
                    this.signalJoinError(data.message || 'Code de salon invalide');
                    this.pendingJoinCode = null;
                    this.hasJoined = false;
                    return;
                }
                // Refus de rejoindre : le message revient sous le champ de code plutôt
                // qu'en bandeau. Si le joueur ne cherchait pas à entrer, on n'affiche rien.
                if (data.message &&
                    (data.message.includes('en cours') || data.message.includes('Aucun salon'))) {
                    this.pendingJoinCode = null;
                    this.hasJoined = false;
                    this.gameInProgress = false;
                    // ⚠️ LE REFUS SE DIT TOUJOURS, plus seulement sur l'écran
                    // des quatre cases. La condition `homeScreen === 'join'`
                    // était le filtre « le joueur cherchait-il à entrer ? » :
                    // elle n'a plus de sens depuis que cet écran a disparu,
                    // et la laisser revenait à AVALER le message — on
                    // cliquait, et rien ne se passait.
                    this.signalJoinError(data.message);
                    return;
                }
                // 🆕 Si canSpectate = true, le joueur n'est plus dans la partie
                if (data.canSpectate) {
                    console.log('👀 Passage en mode spectateur - plus dans la partie');
                    this.hasJoined = false;
                    this.gameInProgress = false;
                    // Forcer l'affichage "Partie en cours"
                    this.gameStartedOnServer = true;
                    this.isGameActive = true;
                    // Nettoyer localStorage
                    localStorage.removeItem('hasJoinedLobby');
                    localStorage.removeItem('lobbyPlayerId');
                    localStorage.removeItem('selectedTeam');
                        }
                
                // 💣 Lobby BombAnime plein
                if (data.message && data.message.includes('plein')) {
                    this.hasJoined = false; // Le joueur n'a PAS rejoint
                    this.joinPending = false; // Annuler le pending
                    // Nettoyer localStorage car le join a échoué
                    localStorage.removeItem('hasJoinedLobby');
                    localStorage.removeItem('lobbyPlayerId');
                    
                    // 💣 Secousse puis trois secondes avant de réessayer
                    this.lobbyShakeError = true;
                    this.joinCooldown = true;
                    
                    setTimeout(() => {
                        this.lobbyShakeError = false;
                    }, 1000);
                    
                    setTimeout(() => {
                        this.joinCooldown = false;
                        this.lobbyFullError = false;
                    }, 3000);
                    
                    console.log('🚫 Lobby plein - animation shake + cooldown 3s');
                    return; // Ne pas afficher la notification
                }
                
                if (data.message === 'Aucune partie active') {
                    this.hasJoined = false;
                    this.gameInProgress = false;
                    return;
                }

                this.showNotification(data.message, 'error');
            });

            // 🆕 Handler quand le joueur est kick par le streamer
            this.socket.on('kicked', (data) => {
                console.log('🚫 Vous avez été kick:', data.reason);
                
                // Réinitialiser l'état du joueur
                this.hasJoined = false;
                this.gameInProgress = false;
                // Note: on garde isGameActive et gameStartedOnServer tels quels 
                // pour que le joueur voie le bon écran (lobby ou partie en cours)
                this.currentQuestion = null;
                this.selectedAnswer = null;
                this.hasAnswered = false;
                this.showResults = false;
                this.playerLives = 3;
                this.playerPoints = 0;
                this.playerCount = 0; // 🆕 Reset le compteur visuellement
                this.gameEnded = false; // 🆕 Reset pour éviter d'afficher le podium
                
                // Stopper le timer si actif
                if (this.timerInterval) {
                    clearInterval(this.timerInterval);
                    this.timerInterval = null;
                }
                
                // Marquer comme kick pour empêcher le rejoin auto
                sessionStorage.setItem('wasKicked', 'true');
                
                // 🆕 Clear le localStorage pour reset l'état "dans la partie"
                localStorage.removeItem('hasJoinedLobby');
                localStorage.removeItem('lobbyPlayerId');
                
                // Afficher une notification discrète en bas
                this.showKickNotification();
            });



            // 🔄 Forcer le refresh par l'admin
            this.socket.on('force-refresh', () => {
                console.log('🔄 Refresh forcé par l\'admin');
                location.reload();
            });

            // 🆕 Écouter quand un joueur répond
            this.socket.on('player-answered', (data) => {
                // 🔥 TEMPORAIRE: Notifs "joueur a répondu" masquées
                // if (data.username !== this.username) {
                //     this.showAnswerNotification(data.username);
                // }
            });


            // 🆕 Bonus débloqué

            // 🆕 Bonus rapidité reçu (+500 pts) - Notification uniquement
            this.socket.on('speed-bonus', (data) => {
                console.log(`⚡ Bonus rapidité: +${data.points} pts`);
                // Les points sont déjà inclus dans question-results, pas besoin de les mettre à jour ici
            });

            this.socket.on('combo-updated', (data) => {
                // 🔥 Sauvegarder l'ancien niveau AVANT la mise à jour
                const oldLevel = this.comboLevel;
                const oldProgress = this.comboProgress;

                // 🔥 SI animation en cours, IGNORER complètement cette mise à jour
                if (this.isLevelingUp) {
                    console.log('⏸️ Update combo ignorée - Animation en cours');

                    // Mettre à jour SEULEMENT les données (pas la jauge visuelle)
                    this.comboLevel = data.comboLevel;
                    this.comboProgress = data.comboProgress;
                    this.bonusInventory = data.bonusInventory || this.bonusInventory;
                    return; // ❌ NE PAS continuer
                }

                // Mise à jour normale des données
                this.comboLevel = data.comboLevel;
                this.comboProgress = data.comboProgress;
                this.bonusInventory = data.bonusInventory || this.bonusInventory;

                console.log(`📡 Combo reçu du serveur: Lvl${this.comboLevel}, Progress:${this.comboProgress}, Inventory:${JSON.stringify(this.bonusInventory)}`);

                // 🔥 Détecter si on vient de LEVEL-UP
                if (data.comboLevel > oldLevel) {
                    console.log(`🎉 LEVEL UP DÉTECTÉ: ${oldLevel} → ${data.comboLevel}`);

                    // BLOQUER immédiatement AVANT d'appeler l'animation
                    this.isLevelingUp = true;

                    // Lancer l'animation
                    this.animateLevelUp();
                } else {
                    // Pas de level-up, juste spawn particules si progression
                    if (data.comboProgress > oldProgress) {
                        this.spawnParticles();
                        this.spawnParticlesMobile();
                    }
                }
            });


            // 🆕 Bonus utilisé (confirmation) - 🔥 REFONTE: Décrémenter l'inventaire
            this.socket.on('bonus-used', (data) => {
                if (data.success) {
                    // Décrémenter localement aussi
                    if (this.bonusInventory[data.bonusType] > 0) {
                        this.bonusInventory[data.bonusType]--;
                    }

                    // Appliquer l'effet
                    this.applyBonusEffect(data.bonusType);

                    // Fermer le modal
                    this.closeBonusModal();
                } else {
                    console.error('❌ Erreur utilisation bonus:', data.error);
                }
            });


            this.socket.on('bonus-validated', (data) => {
                console.log(`📡 Bonus validé par le serveur:`, data);

                const { bonusType, correctAnswer } = data;

                // Stocker temporairement la bonne réponse
                this.tempCorrectAnswer = correctAnswer;

                // Appliquer l'effet
                if (bonusType === '5050') {
                    this.apply5050();
                } else if (bonusType === 'reveal') {
                    this.applyReveal();
                }

                // Nettoyer après
                setTimeout(() => {
                    this.tempCorrectAnswer = null;
                }, 100);
            });


            // 🆕 Mise à jour des défis
            this.socket.on('challenges-updated', (data) => {
                console.log('🎯 Défis mis à jour:', data);
                
                // Mettre à jour la progression des défis
                if (data.challenges) {
                    this.challenges = data.challenges;
                }
                
                // Si un défi vient d'être complété, jouer une animation
                if (data.completedChallenges && data.completedChallenges.length > 0) {
                    data.completedChallenges.forEach(({ challengeId, reward }) => {
                        const challenge = this.challenges.find(c => c.id === challengeId);
                        if (challenge) {
                        }
                    });
                }
            });


            // Statut live des streamers partenaires

            // ============================================
            // 💣 BOMBANIME - Socket Handlers
            // ============================================
            
            // 🔎 Le perso caché bouge : soit une lettre de plus est révélée,
            // soit quelqu un vient de le trouver.
            this.socket.on('bombanime-cache', (data) => {
                if (!data) return;
                this.bombanime.cache = data.cache || null;
                if (data.trouveParUsername) {
                    this.bombanime.cacheTrouveTexte = data.trouveParUsername;
                    // On laisse le nom à l écran un moment, puis la ligne
                    // s efface : la manche continue sans lui.
                    clearTimeout(this._cacheTimer);
                    this._cacheTimer = setTimeout(() => {
                        this.bombanime.cacheTrouveTexte = null;
                    }, 6000);
                }
            });

            this.socket.on('bombanime-game-started', (data) => {
                console.log('💣 BombAnime démarré:', data);

                // 🔤 Les lettres de la manche, tirées par le serveur.
                // Posées AVANT tout le reste : la grille se dessine dans la foulée.
                if (data.lettresAlphabet && data.lettresAlphabet.length) {
                    this.bombanime.lettresAlphabet = data.lettresAlphabet;
                }
                // 🔎 Le perso caché de la manche. `null` quand les bonus sont
                // coupés : le gabarit n affiche alors rien du tout.
                this.bombanime.cache = data.cache || null;
                this.bombanime.cacheTrouveTexte = null;
                if (typeof data.bonusEnabled === 'boolean') this.bonusEnabled = data.bonusEnabled;

                // 🆕 Marquer que la partie a démarré sur le serveur (pour le panneau spectateur)
                this.gameStartedOnServer = true;
                
                // 🆕 Si le joueur n'a pas rejoint, ne pas afficher la partie (mode spectateur)
                if (!this.hasJoined) {
                    console.log('⏳ BombAnime en cours - Vous êtes spectateur');
                    this.gameInProgress = false;
                    return;
                }
                
                // ========== INITIALISER L'INTRO D'ABORD ==========
                // Important: définir introPhase AVANT playersData pour éviter le flash
                this.bombanime.introPhase = 'players';
                this.bombanime.introPlayersRevealed = 0;
                this.bombanime.currentPlayerId = null;
                this.bombanime.bombPointingUp = true; // Bombe vers le haut jusqu'au premier tour
                this.bombanime.isMyTurn = false; // 🆕 Reset isMyTurn pour éviter l'input activé au mauvais moment
                
                // Maintenant mettre à jour les données
                this.bombanime.active = true;
                this.bombanime.serie = data.serie;
                
                // 🎌 Reset suggestion pour nouvelle partie
                this.bombanime.suggestionUsed = false;
                sessionStorage.removeItem('bombanimeSuggestionUsed');
                this.bombanime.timer = data.timer;
                this.bombanime.meche = data.meche || 'tour';
                if (data.mecheVisuelle !== undefined) this.bombanime.mecheVisuelle = data.mecheVisuelle;
                this.bombanime.mecheTotal = data.mecheTotal || 0;
                // ⚠️ En continue le temps de départ est celui de la MÈCHE, pas
                // du tour : recopier « timer » ferait démarrer la bombe à 8 s
                // alors qu elle en a trente devant elle.
                this.bombanime.timeRemaining = this.bombanime.meche === 'continue'
                    ? (data.mecheTotal || data.timer)
                    : data.timer;
                this.bombanime.mecheDepart = this.bombanime.timeRemaining;
                this.bombanime.mecheCle++;
                this.bombanime.inputValue = ''; // 🆕 Reset input à chaque nouvelle partie
                this.bombanime.playersOrder = [...data.playersOrder];
                this.bombanime.playersData = [...data.playersData];
                this.bombanime.usedNamesCount = 0;
                this.bombanime.myAlphabet = [];
                
                // 🎯 Initialiser les défis BombAnime
                this.bombanime.challenges = (data.challenges || []).map(c => ({
                    ...c,
                    progress: 0,
                    completed: false
                }));
                this.bombanime.bonuses = { freeCharacter: 0, extraLife: 0 };
                this.bombanime.challengeJustCompleted = null;
                console.log('🎯 Défis BombAnime:', this.bombanime.challenges);
                
                this.gameInProgress = true;
                this.gameEnded = false;
                
                // 🆕 Clear le timer précédent s'il existe
                if (this.bombanime.timerInterval) {
                    clearInterval(this.bombanime.timerInterval);
                    this.bombanime.timerInterval = null;
                }
                if (this.bombanime.debugMsInterval) {
                    clearInterval(this.bombanime.debugMsInterval);
                    this.bombanime.debugMsInterval = null;
                }
                this.bombanime.debugMs = null;
                
                // 🆕 Forcer le refresh pour appliquer le nouveau timeRemaining
                this.$forceUpdate();
                
                // Sauvegarder l'état pour éviter le flash au refresh
                sessionStorage.setItem('bombanimeInProgress', 'true');
                
                // Initialiser les vies du joueur depuis playersData
                const myData = data.playersData.find(p => p.playerId === this.playerId);
                if (myData) {
                    this.playerLives = myData.lives;
                }
                
                document.body.classList.add('game-active');
                
                // ========== ANIMATION D'INTRO ==========
                const totalPlayers = data.playersData.length;
                const playerRevealDelay = 150; // 150ms entre chaque joueur
                
                // Révéler les joueurs séquentiellement (après un court délai pour que le DOM soit prêt)
                this.$nextTick(() => {
                    for (let i = 0; i < totalPlayers; i++) {
                        setTimeout(() => {
                            this.bombanime.introPlayersRevealed = i + 1;
                        }, i * playerRevealDelay);
                    }
                });
                
                // Phase 2: Afficher le panel alphabet (après tous les joueurs)
                setTimeout(() => {
                    this.bombanime.introPhase = 'panel';
                }, totalPlayers * playerRevealDelay + 200);
                
                // Phase 3: Animation de la bombe
                setTimeout(() => {
                    this.bombanime.introPhase = 'bomb';
                }, totalPlayers * playerRevealDelay + 800);
                
                // Phase 4: Prêt à jouer
                setTimeout(() => {
                    this.bombanime.introPhase = 'ready';
                }, totalPlayers * playerRevealDelay + 1200);
                
                // Fin de l'intro (le serveur enverra bombanime-turn-start après ~3s)
                setTimeout(() => {
                    this.bombanime.introPhase = null;
                }, totalPlayers * playerRevealDelay + 2000);
            });
            
            this.socket.on('bombanime-turn-start', (data) => {
                console.log('💣 Tour de:', data.currentPlayerUsername);
                
                // 🔥 Détecter si c'est le premier tour (bombe qui passe de haut → joueur)
                const isFirstTurn = this.bombanime.bombPointingUp;
                
                this.bombanime.currentPlayerId = data.currentPlayerId;
                this.bombanime.bombPointingUp = false; // La bombe tourne vers le joueur
                // 🎴 Papier : le froissement du passage de main
                if (this.bombPapier && !isFirstTurn) this.bpSon('passe');

                // ⚠️ On prend ce que le SERVEUR annonce, pas « timer ». En mèche
                // continue le temps ne repart pas avec le tour : recopier timer
                // remettrait la bombe à huit secondes à chaque réponse, ce qui
                // est exactement le mode qu on voulait quitter. « timeRemaining »
                // n existe pas dans les anciennes annonces, d où le repli.
                if (data.meche) this.bombanime.meche = data.meche;
                if (data.mecheTotal) this.bombanime.mecheTotal = data.mecheTotal;
                if (data.mecheVisuelle !== undefined) this.bombanime.mecheVisuelle = data.mecheVisuelle;
                this.bombanime.timeRemaining = (data.timeRemaining !== undefined && data.timeRemaining !== null)
                    ? data.timeRemaining
                    : data.timer;

                // La mèche repart d ici, pour exactement ce temps-là.
                this.bombanime.mecheDepart = this.bombanime.timeRemaining;
                this.bombanime.mecheCle++;
                this.bombanime.lastError = null;
                
                // Reset les currentTyping de tous les joueurs (null = pas encore tapé)
                this.bombanime.playersData.forEach(p => {
                    p.currentTyping = null;
                });
                
                // Forcer le re-render pour mettre à jour l'angle de la mèche
                this.$forceUpdate();
                
                // 💥 Re-injecter effets (forceUpdate détruit le DOM injecté)
                this.updateBombanimeEffects();
                
                // Démarrer le timer visuel
                this.startBombanimeTimer();
                
                // 🆕 Attendre que l'intro soit terminée ET la bombe ait tourné avant d'activer isMyTurn
                const activateTurn = () => {
                    // ⚠️ Ce rappel est DIFFÉRÉ de 800 ms au premier tour, le temps que
                    // la bombe pivote. Or le partenaire répond en 300 ms : le tour
                    // suivant commence donc AVANT que ce rappel ne se déclenche.
                    // Sans ce garde, le rappel du tour du bot écrasait isMyTurn en
                    // plein milieu du MIEN, et la saisie restait verrouillée jusqu au
                    // tour d après. Invisible tant que c était un humain qui ouvrait.
                    if (this.bombanime.currentPlayerId !== data.currentPlayerId) return;

                    this.bombanime.isMyTurn = data.currentPlayerId === this.playerId;
                    
                    // 🎌 Fermer le modal suggestion si c'est mon tour
                    if (this.bombanime.isMyTurn && this.bombanime.showSuggestionModal) {
                        this.bombanime.showSuggestionModal = false;
                    }
                    
                    // 🔊 Son « c est ton tour », pour le joueur POV seulement.
                    //
                    // ⚠️ Il ATTEND que la bombe soit arrivee. La meche met 250 ms
                    // a pivoter vers le joueur suivant, et le serveur annonce le
                    // tour 150 ms apres la reponse : le son tombait donc cent
                    // millisecondes AVANT que la bombe ne designe qui que ce soit.
                    // Sur telephone, ou le rendu traine derriere l audio, l ecart
                    // s entendait franchement — on savait que c etait son tour
                    // avant de le voir.
                    //
                    // Le minuteur est nomme et annule a chaque tour : une suite
                    // rapide ne doit pas empiler deux sons l un sur l autre.
                    clearTimeout(this._bombTourSon);
                    const dejaJoue = this._bombTourSonDeja;
                    this._bombTourSonDeja = false;
                    if (this.bombanime.isMyTurn && !dejaJoue) {
                        this._bombTourSon = setTimeout(() => {
                            if (this.bombanime.isMyTurn) this.playSound(this.sounds.bombanimePlayerTurn);
                        }, 110);
                    }
                    
                    // Focus sur l'input si c'est mon tour
                    if (this.bombanime.isMyTurn) {
                        this.$nextTick(() => {
                            const input = document.getElementById('bombanimeInput');
                            if (input) input.focus();
                        });
                    }
                };
                
                // Si l'intro est encore en cours, attendre qu'elle soit finie
                if (this.bombanime.introPhase) {
                    const checkIntro = setInterval(() => {
                        if (!this.bombanime.introPhase) {
                            clearInterval(checkIntro);
                            // Délai pour l'animation de la bombe (rotation vers le joueur)
                            setTimeout(activateTurn, 800);
                        }
                    }, 50);
                } else if (isFirstTurn) {
                    // 🔥 Premier tour mais intro déjà finie : attendre la rotation de la bombe
                    setTimeout(activateTurn, 800);
                } else {
                    activateTurn();
                }
            });
            
            this.socket.on('bombanime-name-accepted', (data) => {
                console.log('✅ Nom accepté:', data.name);
                
                // 🖼️ Afficher l'image du personnage
                if (data.characterImage && this.bombanime.showCharacterImages !== false) {
                    // Image du perso cité : RALLUMÉE le 7 déc. avec les portraits MAL
                    // (`npm run bomb:images -- <Série>`). Naruto seul pour l essai ; une
                    // série sans images n envoie rien, et rien ne s affiche.
                    if (this.bombPapier) this.bpApparaitre(data.characterImage, data.playerId);
                    else this.showBombanimeCharacterFlash(data.characterImage, data.name);
                }

                // 🔊 Stopper le tictac + son de passage de tour (Papier : le tampon
                // ici, le froissement au tour suivant)
                this.stopBombTicking();
                if (this.bombPapier) this.bpSon('bon');
                else this.playSound(this.sounds.bombanimePass);
                
                // DEBUG: Afficher le temps restant
                if (data.playerId === this.playerId && data.debugTimeRemainingMs !== undefined) {
                    const timeRemainingSec = (data.debugTimeRemainingMs / 1000).toFixed(3);
                    this.bombanime.debugInfo = `✅ Réponse à ${timeRemainingSec}s restants (turnId=${data.debugTurnId})`;
                    console.log(`🔍 DEBUG: ${this.bombanime.debugInfo}`);
                    // Garder le message 5 secondes
                    setTimeout(() => {
                        if (this.bombanime.debugInfo && this.bombanime.debugInfo.includes('Réponse')) {
                            this.bombanime.debugInfo = null;
                        }
                    }, 5000);
                }
                
                // Animation de succès visible par TOUS sur le joueur qui vient de répondre
                // ⚠️ 750 ms et non 500 : la classe « success » porte AUSSI les
                // particules, et la derniere part avec 100 ms de retard pour
                // 500 ms de duree — elle se termine donc a 600. A 500 on la
                // coupait avant sa fin, et toutes perdaient leur trainee. On
                // ne voyait jamais la gerbe, seulement son debut.
                this.bombanime.successPlayerId = data.playerId;
                setTimeout(() => {
                    this.bombanime.successPlayerId = null;
                }, 750);
                
                this.bombanime.playersData = [...data.playersData];
                this.bombanime.lastValidName = data.name;
                this.bombanime.usedNamesCount++;
                this.bombanime.inputValue = '';
                
                // 💥 Re-injecter effets (Vue re-render détruit le DOM injecté)
                this.updateBombanimeEffects();
                
                // Tourner la bombe IMMÉDIATEMENT vers le prochain joueur
                if (data.nextPlayerId) {
                    this.bombanime.currentPlayerId = data.nextPlayerId;
                    // 🔊 « C est ton tour » part ICI, avec la bombe qui pivote vers
                    // moi (7 déc.) — et non plus au turn-start, qui arrive 150 ms
                    // plus tard, plus 110 ms d attente : il tombait un quart de
                    // seconde après qu on ait vu la bombe arriver. Le turn-start
                    // sait qu il a déjà été joué (`_bombTourSonDeja`).
                    clearTimeout(this._bombTourSon);
                    this._bombTourSonDeja = data.nextPlayerId === this.playerId;
                    if (this._bombTourSonDeja) this.playSound(this.sounds.bombanimePlayerTurn);
                }

                // Mettre à jour mon alphabet et animer les nouvelles lettres si c'était ma réponse
                if (data.playerId === this.playerId) {
                    // Trouver les nouvelles lettres (pas encore dans myAlphabet)
                    const oldAlphabet = new Set(this.bombanime.myAlphabet);
                    const newLetters = (data.newLetters || []).filter(l => !oldAlphabet.has(l));
                    
                    // Déclencher l'animation des lettres et du cœur
                    if (newLetters.length > 0) {
                        this.bombanime.justAddedLetters = newLetters;
                        this.bombanime.heartPulse = true;
                        this.bombanime.mobileAlphabetPulse = true; // 📱 Animation bouton mobile
                        
                        // Retirer les classes après les animations
                        setTimeout(() => {
                            this.bombanime.justAddedLetters = [];
                            this.bombanime.heartPulse = false;
                            this.bombanime.mobileAlphabetPulse = false;
                        }, 600);
                    }
                    
                    this.bombanime.myAlphabet = data.alphabet;
                    
                    // 🎯 Mettre à jour les défis et bonus
                    if (data.challenges) {
                        this.bombanime.challenges = data.challenges;
                    }
                    if (data.bonuses) {
                        this.bombanime.bonuses = data.bonuses;
                    }
                    
                    // 🎯 Notification si défi complété
                    if (data.completedChallenges && data.completedChallenges.length > 0) {
                        data.completedChallenges.forEach(cc => {
                            const challenge = this.bombanime.challenges.find(c => c.id === cc.challengeId);
                            if (challenge) {
                                this.bombanime.challengeJustCompleted = challenge.id;
                                const rewardText = cc.reward === 'extraLife' ? '❤️ +1 Vie' : '🎁 Perso Gratuit';
                                
                                setTimeout(() => {
                                    this.bombanime.challengeJustCompleted = null;
                                }, 2000);
                            }
                        });
                    }
                }
                
                // Forcer le re-render
                this.$forceUpdate();
            });
            
            this.socket.on('bombanime-name-rejected', (data) => {
                console.log('❌ Nom rejeté:', data.reason);
                
                // Trouver le slot du joueur actuel (visible par tous)
                const playerSlot = document.querySelector('.bombanime-player-slot.active');
                
                // Nom déjà cité : le cadenas au centre de la pastille.
                // ⚠️ PAS DE SECOUSSE ICI. Elle appartient au nom INCONNU, juste
                // en dessous. Les deux refus la partageaient, et comme elle
                // arrive en premier et dit « raté », on lisait « pas dans la
                // banque » là où le jeu disait « déjà cité » — c'est la question
                // qui revenait en partie malgré le cadenas.
                if (data.reason === 'already_used') {
                    // 🔊 Son "déjà utilisé"
                    this.playSound(this.sounds.bombanimeUsed);

                    // ⚠️ On repasse par null avant de poser l'identifiant : si le
                    // même joueur redit un nom déjà cité, réécrire la même valeur
                    // ne changerait pas la classe, donc n'EN REJOUERAIT PAS
                    // l'animation — et le second refus passerait sans rien à
                    // l'écran, ce qui est le défaut qu'on vient de corriger.
                    //
                    // ⚠️ ET LE `nextTick` NE SUFFIT PAS. Il garantit que le DOM a
                    // reçu le retrait, pas que le NAVIGATEUR l'a vu : les deux
                    // écritures tombent dans la même image, où seul l'état final
                    // compte — soit aucun changement du tout. Il faut donc lire
                    // une mesure de l'élément ENTRE les deux, ce qui force le
                    // calcul des styles et fait exister l'instant sans la classe.
                    // Mesuré : sans cette ligne, l'animation ne repart pas.
                    this.bombanime.dejaCitePlayerId = null;
                    this.$nextTick(() => {
                        const slot = document.querySelector(
                            '.bombanime-player-slot[data-player-id="' + data.playerId + '"], .bp-pl[data-player-id="' + data.playerId + '"]');
                        if (slot) void slot.offsetWidth;
                        this.bombanime.dejaCitePlayerId = data.playerId;
                    });
                    clearTimeout(this.bombanime.dejaCiteTimer);
                    // 480 ms d'animation ; on laisse une marge avant de retirer
                    // la classe, sinon la dernière image est coupée.
                    this.bombanime.dejaCiteTimer = setTimeout(() => {
                        this.bombanime.dejaCitePlayerId = null;
                    }, 600);

                    // Clear l'input seulement si c'est moi
                    if (data.playerId === this.playerId) {
                        this.bombanime.inputValue = '';
                    }
                } else if (data.reason === 'character_not_found') {
                    // 🔊 Son "personnage inconnu"
                    this.playSound(this.sounds.bombanimeWrong);
                    
                    // Personnage non reconnu: shake le joueur (visible par tous)
                    // 🎴 Papier : par `bpAnim`, une classe posée à la main serait
                    // effacée au premier repeint de Vue.
                    if (this.bombPapier) this.bpJouer(data.playerId, 'shake-error', 400);
                    else if (playerSlot) {
                        playerSlot.classList.add('shake-error');
                        setTimeout(() => playerSlot.classList.remove('shake-error'), 400);
                    }
                    
                    // Clear l'input et shake seulement si c'est moi
                    if (data.playerId === this.playerId) {
                        const input = document.getElementById('bombanimeInput');
                        if (input) {
                            input.classList.add('shake-error');
                            setTimeout(() => input.classList.remove('shake-error'), 400);
                        }
                        this.bombanime.inputValue = '';
                    }
                } else {
                    // Autres erreurs: shake le joueur et afficher le message
                    if (this.bombPapier) this.bpJouer(data.playerId, 'shake-error', 400);
                    else if (playerSlot) {
                        playerSlot.classList.add('shake-error');
                        setTimeout(() => playerSlot.classList.remove('shake-error'), 400);
                    }
                    
                    if (data.playerId === this.playerId) {
                        this.bombanime.lastError = data.reason;
                        
                        // Feedback visuel sur l'input
                        const input = document.getElementById('bombanimeInput');
                        if (input) {
                            input.classList.add('error');
                            setTimeout(() => input.classList.remove('error'), 500);
                        }
                    }
                }
            });
            
            // Écouter les frappes en temps réel des autres joueurs
            this.socket.on('bombanime-typing', (data) => {
                // Mettre à jour le currentTyping du joueur
                const player = this.bombanime.playersData.find(p => p.playerId === data.playerId);
                if (player) {
                    player.currentTyping = data.text;
                    this.$forceUpdate();
                }
            });
            
            this.socket.on('bombanime-explosion', (data) => {
                console.log('💥 Explosion sur:', data.playerUsername);

                // 💥 Le choc de la rangée de vies. Le cœur part en glitch tout
                // seul (CSS, sur la classe `lost`), mais la SECOUSSE demande un
                // déclencheur : elle porte sur le conteneur, qui ne change pas
                // d état quand une vie tombe.
                //
                // ⚠️ On vise le slot par son `data-player-id` : la rangée n a
                // pas d identifiant à elle, et il y en a une par joueur.
                try {
                    const slot = document.querySelector('[data-player-id="' + data.playerId + '"]');
                    const rangee = slot && slot.querySelector('.player-lives');
                    if (rangee) {
                        rangee.classList.remove('choc');
                        // Reflow forcé : sans lui, deux pertes coup sur coup ne
                        // rejouent pas la seconde animation.
                        void rangee.offsetWidth;
                        rangee.classList.add('choc');
                        setTimeout(() => rangee.classList.remove('choc'), 260);
                    }
                } catch (e) { /* le DOM n est pas encore là : sans importance */ }

                // ⚠️ La jauge de la serie doit RETOMBER a l ecran. Le serveur
                // vient de la casser, mais le client ne recevait cet etat qu a
                // la prochaine bonne reponse : la jauge restait pleine alors
                // que le compte etait deja reparti de zero.
                if (data.playerId === this.playerId && data.challengesDuJoueur) {
                    this.bombanime.challenges = data.challengesDuJoueur;
                }
                
                // 🔊 Son d'explosion
                this.stopBombTicking();
                if (this.bombPapier) {
                    // 🎴 Papier : la bombe se pulvérise, le cœur se brise, le
                    // portrait se fissure. Lancé AVANT la mise à jour des vies
                    // (50 ms plus bas) : le cœur à briser est encore plein.
                    this.bpSon('boum');
                    this.bpExploser(data);
                } else {
                    this.playSound(this.sounds.bombanimeExplosion);
                    // 💥 Et l éclat au centre, en même temps que le son.
                    this.eclatBombe();
                }
                
                // 🆕 Garder la tentative de réponse du joueur qui explose
                const explodingPlayer = this.bombanime.playersData.find(p => p.playerId === data.playerId);
                if (explodingPlayer && explodingPlayer.currentTyping) {
                    explodingPlayer.lastAnswer = explodingPlayer.currentTyping;
                }
                
                // 🆕 Désactiver immédiatement l'input si c'est mon tour qui explose
                //
                // ⚠️ ON NE DEFOCUSE PLUS. `isMyTurn = false` suffit a refuser la
                // saisie — le champ passe en lecture seule. Le `blur()` ne
                // chassait que le CLAVIER, et sur telephone il ne revient pas
                // tout seul : un navigateur refuse d ouvrir le clavier depuis du
                // code sans geste de l utilisateur, donc le `focus()` du tour
                // suivant reussit sans rien montrer. Il fallait retoucher le
                // champ — juste apres avoir perdu une vie, la bombe repartie,
                // au moment ou l on est le moins pret. Mesure faite sur
                // telephone : le clavier ne revenait pas.
                if (data.playerId === this.playerId) {
                    this.bombanime.isMyTurn = false;
                    this.bombanime.inputValue = '';
                }
                
                // DEBUG: Afficher l'explosion avec timing
                if (data.playerId === this.playerId) {
                    const elapsedSec = data.debugElapsedMs ? (data.debugElapsedMs / 1000).toFixed(3) : '?';
                    this.bombanime.debugInfo = `💥 EXPLOSION après ${elapsedSec}s (turnId=${data.debugTurnId})`;
                    console.log(`🔍 DEBUG: ${this.bombanime.debugInfo}`);
                }
                
                // Arrêter le timer immédiatement
                if (this.bombanime.timerInterval) {
                    clearInterval(this.bombanime.timerInterval);
                }
                if (this.bombanime.debugMsInterval) {
                    clearInterval(this.bombanime.debugMsInterval);
                }
                
                // 🆕 Animation de shake sur le joueur qui explose (avec délai)
                setTimeout(() => {
                    const playerSlot = document.querySelector(`.bombanime-player-slot[data-player-id="${data.playerId}"]`);
                    if (playerSlot) {
                        playerSlot.classList.add('exploding');
                        setTimeout(() => {
                            playerSlot.classList.remove('exploding');
                        }, 250);
                    }
                }, 50); // Délai minimal
                
                // Notification immédiate si c'est moi
                if (data.playerId === this.playerId) {
                    this.playerLives = data.livesRemaining;
                    if (data.isEliminated) {
                    } else {
                    }
                }
                
                // Sauvegarder la tentative de réponse avant la mise à jour
                const attemptedAnswer = explodingPlayer ? explodingPlayer.currentTyping : null;
                
                // Retarder la mise à jour visuelle des playersData pour l'animation
                setTimeout(() => {
                    this.bombanime.playersData = [...data.playersData];
                    
                    // Restaurer la tentative de réponse
                    if (attemptedAnswer) {
                        const player = this.bombanime.playersData.find(p => p.playerId === data.playerId);
                        if (player) {
                            player.lastAnswer = attemptedAnswer;
                        }
                    }
                    
                    this.$forceUpdate();
                    
                    // 💥 Crack/shatter (après forceUpdate)
                    this.updateBombanimeEffects();
                }, 50); // Synchronisé avec le shake
            });
            
            this.socket.on('bombanime-alphabet-complete', (data) => {
                console.log('🎉 Alphabet complet:', data.playerUsername);
                
                // Animation alphabet visible par TOUS sur l'hexagone du joueur
                this.$nextTick(() => {
                    const playerSlot = document.querySelector(`.bombanime-player-slot[data-player-id="${data.playerId}"]`);
                    if (playerSlot) {
                        playerSlot.classList.add('alphabet-complete');
                        
                        setTimeout(() => {
                            playerSlot.classList.remove('alphabet-complete');
                        }, 1200);
                    }
                });
                
                // 🎯 Animation gain de vie via Vue (réactive)
                // ⚠️ DIRECTE, comme le bonus d un défi (7 déc.) : elle attendait
                // 200 ms, le temps que le nouveau cœur arrive avec playersData.
                // On pose plutôt les vies tout de suite depuis `newLives`, et le
                // cœur neuf est là pour l animation dès le rendu suivant.
                const gagnant = this.bombanime.playersData.find(p => p.playerId === data.playerId);
                if (gagnant && typeof data.newLives === 'number') gagnant.lives = data.newLives;
                this.bombanime.lifeGainedPlayerId = data.playerId;
                setTimeout(() => {
                    if (this.bombanime.lifeGainedPlayerId === data.playerId) this.bombanime.lifeGainedPlayerId = null;
                }, 800);
                
                // Mettre à jour les vies dans playersData pour tous
                const player = this.bombanime.playersData.find(p => p.playerId === data.playerId);
                if (player) {
                    setTimeout(() => {
                        player.lives = data.newLives;
                        this.$forceUpdate();
                        this.updateBombanimeEffects();
                    }, 400);
                }
                
                if (data.playerId === this.playerId) {
                    // Déclencher l'animation spectaculaire du cœur (pour moi)
                    this.bombanime.heartCompleting = true;
                    
                    // Mettre à jour mes vies locales
                    setTimeout(() => {
                        this.playerLives = data.newLives;
                        this.bombanime.myAlphabet = []; // Reset
                    }, 400);
                    
                    // Retirer l'animation après sa fin
                    setTimeout(() => {
                        this.bombanime.heartCompleting = false;
                    }, 850);
                    
                    // Notification
                }
            });
            
            // ⚡ RUSH
            this.socket.on('rush-game-started', (data) => {
                Object.assign(this.rush, {
                    duree: data.duree, limite: data.limite, filtre: data.filtre,
                    portrait: null, texte: '', serie: 0, record: 0,
                    multiplicateur: !!data.multiplicateur, mult: 1,
                    // Le réglage seul : le COMPTE de chacun arrive avec son
                    // premier portrait, que le serveur envoie juste après.
                    jokers: !!data.jokers, jokersTotal: data.jokersTotal || 0, jokerCasse: -1,
                    classement: data.classement || [], fini: false, flash: null,
                    // ⚠️ La galerie se vide ICI et pas à la fin de manche : on
                    // la relit sur le podium, donc elle doit survivre à la fin.
                    // C'est le DÉPART de la suivante qui l'efface.
                    galerie: [], galOuverte: false,
                });
                this.gameInProgress = true;
                this.gameEnded = false;
                this.lobbyMode = 'rush';
                document.body.classList.add('game-active');
                this.lancerChronoRush(data.finA, data.reste);
                this.jouerEntreeRush();
            });

            // ── 🏔️ Ascension ──
            // ══ 🎴 Collect ══
            this.socket.on('collect-state', (data) => {
                // ⚠️ UNE COURSE, et c'est ce qui la rendait intermittente.
                // Le serveur retire bien la socket du salon quand on le quitte
                // (« socket.leave », dans « leave-lobby »), mais un état PARTI
                // AVANT peut encore être en vol : il arrive une fraction de
                // seconde après, et il suffisait à reconstruire le plateau
                // devant quelqu'un qui venait de le quitter — sans lui à la
                // table. Selon qu'un joueur agissait ou non à cet instant, on
                // le voyait ou pas.
                // Le serveur ferme la porte ; ceci jette ce qui était déjà
                // passé dessous.
                // ⚠️ « || this.isHost » n'est pas une précaution inutile :
                // l'hôte n'a pas toujours « hasJoined », et sans lui il perdait
                // sa propre table. Même garde qu'ailleurs dans ce fichier.
                if (!this.hasJoined && !this.isHost) return;
                const avant = this.col.etat;
                this.col.etat = data;
                this.colSonner(avant, data);
                // C'est l'état lui-même qui dit que la partie tourne : les autres
                // modes ont un « game-started » dédié, celui-ci n'en a pas besoin.
                // Sans cette bascule, la partie demarrait vraiment mais l'écran
                // restait au salon — et le clic suivant repondait « déjà en cours ».
                if (data.active || data.vainqueur) {
                    // La distribution ne se joue qu'une fois, et seulement si l'on
                    // assiste vraiment au début. « depuis » vient du serveur : sans
                    // lui, un joueur qui se rafraîchit en cours de partie revoyait
                    // toutes les cartes retomber en diagonale.
                    if (!this.gameInProgress && data.depuis < 2500) {
                        this.col.entree = true;
                        this.col.reglesVues = false;
                        // Le bruit de la donne se cale sur l'animation, pas sur
                        // l'arrivée du message : les cartes tombent à 0,5 s.
                        setTimeout(() => this.playSound(this.sounds.colDonne), 450);
                        setTimeout(() => { this.col.entree = false; }, 3000);
                    }
                    this.gameInProgress = true;
                    this.gameEnded = false;
                    this.lobbyMode = 'collect';
                }
                // Un petit signal quand la main revient : on ne regarde pas
                // l'écran en permanence pendant que trois autres jouent.
                if (data.tourJoueur === this.playerId && this.col._dernierTour !== data.tourJoueur) {
                    this.playSound(this.sounds.colTour);
                }
                this.col._dernierTour = data.tourJoueur;
                // La carte prise se retourne un souffle après être apparue :
                // posée déjà face visible, on ne verrait pas qu'elle a été tirée
                // au dos, et c'est tout ce que le geste raconte.
                if (data.larcin && !this.col._priseVue) {
                    this.col._priseVue = true;
                    this.col.priseVue = false;
                    // Elle vole d'abord depuis la main de la cible (0,45 s),
                    // elle se retourne ensuite : deux gestes, pas un seul. La
                    // voir tourner en chemin dirait qu'elle était déjà à nous.
                    setTimeout(() => { this.col.priseVue = true; }, 480);
                } else if (!data.larcin) {
                    this.col._priseVue = false;
                    this.col.priseVue = false;
                    this.col._priseDe = null;
                }

                // Une échéance neuve, une jauge neuve — et une seule fois. La
                // recalculer à chaque rendu la faisait avancer par à-coups : le
                // compteur des secondes redessine le composant quatre fois par
                // seconde, et une animation dont on change le retard saute.
                if (this.colEcheance() !== this.col._tourFin) this.colPoserJauge();
                // La fin ne tombe pas d'un bloc : l'écran s'assombrit d'abord,
                // une seconde passe, puis la boîte paraît et le classement se
                // dit ligne par ligne. Sans ce temps, on passait de la table au
                // résultat sans avoir vu le coup qui l'avait décidé.
                if (data.vainqueur && !this.col._fini) {
                    this.col._fini = true;
                    this.col.fin = 1;
                    setTimeout(() => {
                        this.col.fin = 2;
                        this.$nextTick(() => this.startCollectReveal());
                    }, 1000);
                }

                // Un point de plus qu'à la dernière image : on le fête. On se
                // fie à l'état reçu et non au geste qu'on vient de faire, car un
                // set peut aussi se conclure sur un vol qui complète la série.
                const mesSets = this.colMesSets;
                if (this.col._sets !== null && this.col._sets !== undefined && mesSets > this.col._sets) {
                    // On laisse la casse se disperser avant de faire naître
                    // l'étoile : sinon les deux se disputent le même regard au
                    // même endroit.
                    this.$nextTick(() => setTimeout(() => this.colPointGagne(), 420));
                }
                this.col._sets = mesSets;

                // Le tour a changé de main : plus rien de ce qu'on avait
                // entamé n'a de sens. On coupe le glissement, on referme les
                // sièges et la pioche. (Points 4 et 5 : sans ça, un glissement
                // survivait à son tour et partait dans le vide.)
                if (data.tourJoueur !== this.playerId) {
                    this.colCouperDrag();
                    this.col.siegeOuvert = null;
                }
                this.colTic();
                this.colBrancherTic();
                // le tour a changé de main : ce qu'on préparait n'a plus d'objet
                if (data.tourJoueur !== this.playerId) this.colRaz();
            });
            this.socket.on('collect-main', (data) => {
                const avant = new Set(this.col.main.map(c => c.uid));
                const suite = data.main || [];
                const neuve = suite.find(c => !avant.has(c.uid));
                const attendue = this.col._attendPioche;
                this.col._attendPioche = false;
                this.col.main = suite;
                // Le vol ne part que si NOUS venons de demander une pioche. Une
                // carte neuve peut aussi venir du marché (l'échange a déjà son
                // croisement), d'un vol réussi, ou de la donne : la faire sortir
                // du paquet mentirait sur sa provenance. « avant » vide, c'est
                // un rafraîchissement, pas une pioche.
                if (neuve && attendue && avant.size && this.col.etat && !this.col.entree) {
                    this.colVolPioche(neuve);
                }
            });
            this.socket.on('collect-scan', (data) => {
                if (this.col._finScan) clearTimeout(this.col._finScan);

                // On RETOURNE une fois les portraits chargés, pas avant. Sinon
                // le navigateur décode cinq images au beau milieu de cinq
                // demi-tours, et ça se voit — c'était l'à-coup du retournement.
                // Un filet de 400 ms : mieux vaut une image en retard qu'un
                // scan qui ne part jamais.
                const partir = () => {
                    // Sept secondes, et tout se referme. Une fenêtre qu'on ferme
                    // soi-même laisse le choix de tout noter tranquillement ; le
                    // scan doit coûter un effort de mémoire, sinon la classe des
                    // cartes adverses devient une donnée publique et le duel à
                    // l'aveugle n'en est plus un.
                    this.col.scan = data;
                    this.col._finScan = setTimeout(() => {
                        this.col.scan = null;
                        this.col._finScan = null;
                    }, 7000);
                };
                let reste = (data.main || []).length;
                let lance = false;
                const go = () => { if (!lance) { lance = true; partir(); } };
                if (!reste) return go();
                const filet = setTimeout(go, 400);
                for (const c of data.main) {
                    const im = new Image();
                    im.onload = im.onerror = () => {
                        if (--reste <= 0) { clearTimeout(filet); go(); }
                    };
                    im.src = 'collectpic/' + c.img;
                }
                return;
            });
            this.socket.on('collect-refus', (data) => {
                // « Ce n'est pas ton tour » n'apprend rien : le siège de celui qui
                // joue est déjà allumé, et le refus arrive après un geste qu'on
                // savait vain. On ne montre que ce qui surprend.
                if (data.erreur === 'Ce n\'est pas ton tour' || data.erreur === 'Un vol est en cours') return;
                this.col.erreur = data.erreur || '';
                setTimeout(() => { this.col.erreur = ''; }, 2500);
            });

            this.socket.on('ascension-game-started', (data) => {
                Object.assign(this.asc, {
                    enCours: true,
                    total: data.floors,
                    timer: data.timer,
                    etage: 0,
                    data: null,
                    fini: false,
                    progres: data.players || [],
                    // 📖 ⚠️ LA TOUR PRÉCÉDENTE S'EFFACE ICI, et il le faut :
                    // une relecture gardée d'une manche à l'autre poserait
                    // « Revoir les étages » sur le podium suivant AVANT que
                    // le serveur n'ait envoyé la nouvelle — et ce qu'on y
                    // lirait serait les réponses de la partie d'avant.
                    relOuverte: false,
                    relEtages: [],
                    relResultats: {},
                    relArrete: 0,
                    relRatesSeuls: false,
                    relOuvert: null,
                });
                this.gameInProgress = true;
                this.gameEnded = false;
                this.lobbyMode = 'ascension';
                document.body.classList.add('game-active');

                // Le décompte d'entrée : le serveur donne l'heure du départ
                this.lancerDecompteAsc(data.countdownEndsAt);
            });

            this.socket.on('ascension-floor-start', (data) => {
                this.asc.decompte = 0;
                this.asc.reussi = false;
                // Dépliée, elle couvrirait le plateau qui arrive
                this.asc.tour = false;
                this.asc.etage = data.floor;
                this.asc.total = data.totalFloors;
                this.asc.data = data.floorData;
                if (data.playerProgress) this.asc.progres = data.playerProgress;
                this.lancerChronoAsc(data.timerEndTime);
                this.calerJaugeAsc();

                // Chaque type prépare son propre plateau
                const f0 = data.floorData;
                if (f0 && f0.type === 'scramble') this.prepararerScramble(f0);
                if (f0 && f0.type === 'wordle') this.prepararerWordle(f0);
                if (f0 && ['guess', 'target', 'intruder'].indexOf(f0.type) >= 0) this.prepararerGrille(f0);
                if (f0 && f0.type === 'order') this.prepararerOrdre(f0);
                if (f0 && f0.type === 'match') this.prepararerLiaison(f0);
                if (f0 && f0.type === 'oeil') this.prepararerOeil(f0);

                // Un pas de plus dans la tour : le son le dit avant l'image.
                // Pas au tout premier étage, où le décompte vient de sonner.
                if (data.floor > 0) this.playSound(this.sounds.ascPas);
            });

            // L'ordre : le serveur ne parle que s'il est juste. Rien à faire
            // ici — l'étage suivant arrive de lui-même.
            this.socket.on('ascension-order-result', (data) => {
                clearTimeout(this._ascOrdreT);
                if (data && data.correct !== false) this.playSound(this.sounds.ascJuste);
            });

            // La liaison : le serveur rend chaque paire jugée. On garde les
            // justes et on relâche les autres, plutôt que de tout défaire.
            this.socket.on('ascension-match-result', (data) => {
                if (!data || !Array.isArray(data.results)) return;
                if (data.allCorrect) {
                    this.playSound(this.sounds.ascJuste);
                    return;
                }
                const fautifs = data.results.filter(r => !r.correct).map(r => r.leftId);
                this.asc.mauvais = fautifs;
                const restants = Object.assign({}, this.asc.liens);
                for (const g of fautifs) delete restants[g];
                this.asc.liens = restants;
                this.secouerAsc();
                this.playSound(this.sounds.ascRate);
            });

            // Devine le perso : un portrait à la fois, chacun se verrouille
            // dès qu'il tombe juste — on ne retape pas ce qu'on a trouvé.
            this.socket.on('ascension-guess-result', (data) => {
                if (!data || !data.characterId) return;
                if (data.correct) {
                    const nouveau = !this.ascTrouve(data.characterId);
                    if (nouveau) this.asc.trouves.push(data.characterId);
                    // L'ampoule se remplit d'un tiers par portrait nommé, et
                    // sonne une fois arrivée en haut.
                    if (nouveau && !this.asc.jokerUse && this.asc.jokerCharge < this.SEUIL_JOKER) {
                        this.asc.jokerCharge++;
                        if (this.asc.jokerCharge >= this.SEUIL_JOKER) this.playSound(this.sounds.ascCharge);
                    }
                    // Le nom trouvé est gardé avant d'être effacé du champ :
                    // c'est lui que le tampon porte, et il reste ainsi lisible
                    // jusqu'à la fin de l'étage.
                    this.asc.noms[data.characterId] = (this.asc.saisies[data.characterId] || '').trim();
                    this.asc.saisies[data.characterId] = '';
                    this.playSound(this.sounds.ascJuste);
                    this.champSuivantGuess(data.characterId);
                }
                // Un nom faux ne dit rien : on tape encore, la réponse viendra.
                // Secouer à chaque lettre rendrait la saisie insupportable.
            });

            // L'ampoule a parlé : le nom arrive maintenant, jamais avant —
            // envoyé au début de l'étage, il aurait suffi de lire le trafic.
            this.socket.on('ascension-guess-joker', (data) => {
                if (!data || !data.characterId) return;
                this.asc.jokerUse = true;
                this.asc.jokerCasse = true;
                if (!this.ascTrouve(data.characterId)) this.asc.trouves.push(data.characterId);
                this.asc.noms[data.characterId] = data.name;
                this.asc.saisies[data.characterId] = '';
                this.playSound(this.sounds.ascJoker);
                this.champSuivantGuess(data.characterId);
                // Les autres ampoules éclatent, puis quittent la scène
                clearTimeout(this._ascJokerT);
                this._ascJokerT = setTimeout(() => { this.asc.jokerCasse = false; }, 620);
            });

            // Cible : le serveur renvoie la suivante, ou remet le compteur à zéro.
            // C'est lui qui décide de la cible, jamais le client — sinon on
            // pourrait deviner la suite en lisant la liste.
            this.socket.on('ascension-target-result', (data) => {
                if (!data) return;
                this.asc.avance = data.progress || 0;
                if (data.currentTarget) this.asc.cible = data.currentTarget;
                if (data.correct) {
                    this.asc.trouves.push(data.characterId);
                    this.playSound(this.sounds.ascJuste);
                } else {
                    // Une erreur efface la série : la grille repart vierge
                    this.asc.trouves = [];
                    this.ascRater(data.characterId);
                    this.lancerBlocageAsc(data.bloqueJusqua);
                }
            });

            // 🧠 L'Œil. Une erreur remet la série à zéro ET ferme la grille
            // trois secondes : sans ce délai on cliquerait les cinq cartes
            // en rafale jusqu'à tomber juste.
            this.socket.on('ascension-oeil-result', (data) => {
                if (!data) return;
                this.asc.avance = data.progress || 0;
                if (data.currentTarget) this.asc.cible = data.currentTarget;
                if (data.correct) {
                    this.playSound(this.sounds.ascJuste);
                } else {
                    // Pas « ascRate » : ce son-là est un coup sec, fait pour une
                    // mauvaise réponse. Ici on a seulement mal retenu — le son
                    // de la tentative ratée de Collect dit la même chose en moins dur.
                    this.playSound(this.sounds.ascOeilRate);
                    this.lancerBlocageAsc(data.bloqueJusqua);
                    // On laisse la mauvaise carte visible un instant — sans ce
                    // temps, elle se retournerait avant qu on ait vu son erreur —
                    // puis TOUTES retombent : la serie repart de zero.
                    clearTimeout(this._oeilT3);
                    this._oeilT3 = setTimeout(() => { this.asc.oeilVues = []; }, 900);
                }
            });

            this.socket.on('ascension-intruder-result', (data) => {
                if (!data) return;
                if (data.correct) {
                    if (!this.ascTrouve(data.characterId)) this.asc.trouves.push(data.characterId);
                    if (!data.alreadyFound) this.playSound(this.sounds.ascJuste);
                } else {
                    this.ascRater(data.characterId);
                    this.lancerBlocageAsc(data.bloqueJusqua);
                }
            });

            // L'anagramme : le serveur dit quelles lettres tombent juste.
            // On fige celles-là et on rend les autres — sans cette aide, une
            // anagramme de huit lettres ne se résout pas en trente secondes.
            this.socket.on('ascension-scramble-result', (data) => {
                if (!data || data.correct) return;
                const bonnes = data.correctPositions || [];
                for (let i = 0; i < this.asc.fentes.length; i++) {
                    if (bonnes[i]) { this.asc.figees[i] = true; continue; }
                    if (this.asc.fentes[i]) {
                        this.asc.reserve.push(this.asc.fentes[i]);
                        this.asc.fentes[i] = null;
                    }
                }
                this.asc.reserve.sort((a, b) => a.i - b.i);
                this.secouerAsc();
                this.playSound(this.sounds.ascRate);
            });

            this.socket.on('ascension-wordle-result', (data) => {
                if (!data) return;
                if (!data.isCorrect) {
                    this.asc.essais.push({ mot: data.guess, couleurs: data.statuses });
                    this.asc.mot = '';
                    this.playSound(this.sounds.ascPose);
                    this.$nextTick(() => {
                        const c = document.getElementById('ascWordle');
                        if (c) c.focus();
                    });
                }
            });

            // L'étage est tombé. Avant de passer au suivant, tout ce qu'on
            // vient de remplir s'allume en vert — un demi-battement, juste de
            // quoi voir que c'était bon plutôt que de se demander pourquoi
            // l'écran change.
            this.socket.on('ascension-answer-result', (data) => {
                if (data && data.correct) {
                    this.asc.reussi = true;
                    this.playSound(this.sounds.ascEtage);
                }
            });

            // La reprise : on se replace à l'étage où l'on était, le minuteur
            // reprend où il en était, et la tour retrouve tout le monde.
            this.socket.on('ascension-state', (data) => {
                if (!data || !data.active) return;
                // Le décompte peut courir encore : on recharge pendant les
                // quatre secondes d'entrée, et le jeu ne doit pas paraître
                // avant l'heure.
                const reste = data.countdownEndsAt
                    ? Math.max(0, Math.ceil((data.countdownEndsAt - Date.now()) / 1000)) : 0;

                Object.assign(this.asc, {
                    enCours: true,
                    decompte: reste,
                    total: data.floors,
                    timer: data.timer,
                    etage: data.currentFloor || 0,
                    data: data.floorData || null,
                    progres: data.playerProgress || [],
                    fini: false,
                });
                this.gameInProgress = true;
                this.gameEnded = false;
                this.lobbyMode = 'ascension';
                document.body.classList.add('game-active');

                if (reste > 0) this.lancerDecompteAsc(data.countdownEndsAt);

                this.lancerChronoAsc(data.floorTimerEndTime);
                this.calerJaugeAsc();

                const f = data.floorData;
                if (f && f.type === 'scramble') this.prepararerScramble(f);
                if (f && f.type === 'wordle') this.prepararerWordle(f);
                // Le serveur garde les noms déjà trouvés : on ne les redemande pas
                if (f && ['guess', 'target', 'intruder'].indexOf(f.type) >= 0) {
                    this.prepararerGrille(f, data.myValidatedGuesses,
                                          data.myValidatedNames, data.myGuessJokerUsed);
                    // Recharger ne rend pas la main : le serveur garde l'échéance
                    this.lancerBlocageAsc(data.bloqueJusqua);
                }
                if (f && f.type === 'order') this.prepararerOrdre(f);
                if (f && f.type === 'match') this.prepararerLiaison(f);
                // Les cartes restent de dos : on ne revoit pas les visages.
                if (f && f.type === 'oeil') {
                    this.prepararerOeil(f, data.myOeilProgress || 0);
                    this.lancerBlocageAsc(data.bloqueJusqua);
                }
            });

            this.socket.on('ascension-progress', (data) => {
                if (data && data.playerProgress) this.asc.progres = data.playerProgress;
            });

            this.socket.on('ascension-game-end', (data) => {
                this.arreterChronoAsc();
                this.asc.enCours = false;
                this.asc.fini = true;
                this.asc.data = null;
                this.gameEnded = true;
                this.gameInProgress = false;
                this.gameStartedOnServer = false;
                this.gameEndData = Object.assign({ gameMode: 'ascension' }, data || {});
                this.$nextTick(() => this.startAscReveal());
            });

            // 📖 La relecture de la tour. Elle arrive à part, et à chacun la
            // sienne : avec les épreuves décrochées, deux joueurs n'ont pas
            // grimpé la même tour. Voir `endAscensionGame` dans
            // server-ascension.js pour le pourquoi du second message.
            this.socket.on('ascension-relecture', (data) => {
                if (!data) return;
                this.asc.relEtages = data.etages || [];
                this.asc.relResultats = data.resultats || {};
                this.asc.relArrete = data.arrete || 0;
                // Le panneau s'ouvre sur demande, jamais tout seul : le
                // podium se dévoile place par place, et un panneau qui
                // s'ouvrirait par-dessus écraserait la révélation.
                this.asc.relOuverte = false;
                this.asc.relRatesSeuls = false;
                this.asc.relOuvert = null;
            });

            // Les réglages, quand l'hôte les change depuis le salon
            // Un joueur qui arrive apres un reglage doit le voir : le salon le
            // rediffuse, sinon son ecran resterait sur les valeurs par defaut.
            this.socket.on('collect-config', (data) => {
                if (!data) return;
                if (data.main !== undefined) this.col.regleMain = data.main;
                if (data.animes !== undefined) this.col.regleAnimes = data.animes;
            });

            this.socket.on('ascension-config', (data) => {
                if (!data) return;
                if (data.floors !== undefined) this.asc.etages = data.floors;
                if (data.timer !== undefined) this.asc.timer = data.timer;
            });

            this.socket.on('rush-portrait', (data) => {
                const avantSerie = this.rush.serie;
                // ⚠️ L'ADRESSE DU PORTRAIT QUI PART, retenue AVANT de la
                // remplacer : la coupe et l'éclatement se jouent sur la carte
                // qu'on vient de quitter, et à ce moment-là `rush.portrait`
                // porte déjà la suivante. Sans cette ligne, on tranchait le
                // visage du personnage d'après.
                if (this.rush.portrait) this.rush._dernierImg = this.rush.portrait.img;
                // Le champ se vide dès qu'un portrait est validé : le joueur
                // enchaîne sans avoir à effacer ce qu'il vient de taper.
                this.rush.texte = '';
                this.rush.portrait = data.portrait;
                this.rush.serie = data.serie;
                this.rush.record = data.record;
                if (data.mult !== undefined) this.rush.mult = data.mult;
                if (data.limite !== undefined) this.rush.limite = data.limite;
                if (data.jokersRestants !== undefined) this.rush.jokersRestants = data.jokersRestants;
                this.rush.limiteA = this.rush.limite ? Date.now() + this.rush.limite * 1000 : 0;
                // 💨 Filet pour les lignes de vitesse : au premier portrait, le
                // canevas existe forcément. Sans appel ici, une manche dont le
                // « rush-start » précédait le premier portrait se jouait sur un
                // fond noir du début à la fin. L'appel est sans effet si la
                // boucle tourne déjà.
                this.$nextTick(() => this.lancerLignesRush());
                if (data.reussi === true) {
                    this.flashRush('juste');
                    this.playSound(this.sounds.rushJuste);
                    this.battreSerieRush();
                    this.trancherRush();
                    // Une trouvaille rattrape l'affichage d'un coup : il n'y a
                    // rien à regarder monter, le chiffre DOIT suivre la frappe.
                    clearInterval(this.rush._chute);
                    this.rush.afficheSerie = this.rush.serie;
                } else if (data.reussi === false) {
                    this.flashRush('passe');
                    // Casser une série de plusieurs, ce n'est pas passer un
                    // portrait qu'on ne connaissait pas : le son le dit.
                    // ⚠️ LA CASSE A SON PROPRE SON, SYNTHÉTISÉ. Elle empruntait
                    // « wrong.mp3 » à BombAnime : le même claquement disait
                    // « mauvais personnage » là-bas et « tu viens de perdre
                    // douze portraits » ici, et le second est bien plus grave.
                    // Voir `Son.casse` dans src/script/son.js.
                    if (avantSerie > 1) Son.casse();
                    else this.playSound(this.sounds.rushPasse);
                    // ⚠️ LA CARTE N'ÉCLATE QUE S'IL Y AVAIT QUELQUE CHOSE À
                    // CASSER. Passer un portrait qu'on ne connaissait pas
                    // n'est pas une casse : faire exploser l'écran pour ça,
                    // c'était punir l'aveu d'ignorance aussi fort que la
                    // perte d'une série de douze.
                    if (avantSerie > 0) this.briserRush();
                    else this.rush.afficheSerie = 0;
                } else if (data.joker) {
                    // ⚠️ Le portrait glisse comme pour un passage, mais SANS la
                    // secousse du raté : c'est tout l'intérêt du joker, et si
                    // l'écran jouait la même chose on croirait avoir cassé sa
                    // série. Seule l'ampoule qui éclate dit ce qui s'est passé.
                    this.playSound(this.sounds.rushPasse);
                }
                // ⚠️ LE FILET : premier portrait de la manche, joker, ou tout
                // chemin qu'on n'aurait pas prévu. Si aucune dégringolade n'est
                // en cours, l'affichage colle à la vérité. Sans lui, le chiffre
                // restait à zéro toute la manche après un joker.
                if (!this.rush._chute) this.rush.afficheSerie = this.rush.serie;
                if (!data.portrait) this.rush.fini = true;
            });

            this.socket.on('rush-classement', (data) => {
                this.rush.classement = data.classement || [];
            });

            this.socket.on('rush-game-ended', (data) => {
                this.arreterChronoRush();
                this.rush.portrait = null;
                this.rush.texte = '';
                this.gameEnded = true;
                this.gameInProgress = false;
                this.gameStartedOnServer = false;
                this.gameEndData = data;
                this.$nextTick(() => this.startRushReveal());
            });

            // 🖼️ LA GALERIE DE FIN, propre à ce joueur.
            // ⚠️ Elle arrive APRÈS `rush-game-ended` et c'est voulu : l'écran
            // de fin se monte sur ce message-là, et le bouton qui l'ouvre vit
            // dedans. Elle ne s'affiche pas d'elle-même — le podium reste ce
            // qu'on vient lire, la relecture se demande.
            this.socket.on('rush-galerie', (data) => {
                this.rush.galerie = (data && data.galerie) || [];
            });

            // La réponse à « rush-get-state » : on se replace où on en était
            this.socket.on('rush-reprise', (data) => {
                if (!data || !data.enCours) return;
                Object.assign(this.rush, {
                    duree: data.duree, limite: data.limite,
                    portrait: data.portrait, texte: '',
                    serie: data.serie, afficheSerie: data.serie, record: data.record,
                    multiplicateur: !!data.multiplicateur, mult: data.mult || 1,
                    // ⚠️ Le compte vient du SERVEUR, jamais du défaut : un
                    // rafraîchissement aurait sinon rendu les deux ampoules
                    // déjà brûlées. Recharger la page aurait été la façon la
                    // plus simple d'en avoir autant qu'on veut.
                    jokers: !!data.jokers, jokersRestants: data.jokersRestants || 0,
                    jokersTotal: data.jokersTotal || 0, jokerCasse: -1,
                    classement: data.classement || [], fini: false, flash: null,
                    limiteA: data.limiteA || 0,
                });
                this.gameInProgress = true;
                this.gameEnded = false;
                this.lobbyMode = 'rush';
                this.rush.intro = null;      // on reprend en pleine manche : pas d'entrée
                document.body.classList.add('game-active');
                this.lancerChronoRush(data.finA, data.reste);
                this.focusRush();
            });

            this.socket.on('rush-config', (data) => {
                Object.assign(this.rush, data);
            });

            // ════════════════════════════════════════════
            // 🌊 DIVE
            // ════════════════════════════════════════════
            // ⚠️ Object.assign comme les autres, et c est pour ca que l etat de
            // manche de `dive` porte des noms distincts des cinq reglages :
            // `profondeur`, `donnees`, `reveil`… Un nom commun et un reglage
            // d hote ecraserait la descente en cours.
            this.socket.on('dive-config', (data) => {
                Object.assign(this.dive, data);
            });

            // ⚔️ CLASH. Les réglages, puis le jeu : le duel arrive, le
            // verdict tombe, et la reprise remet le joueur où il était.
            this.socket.on('clash-config', (data) => {
                Object.assign(this.clash, data);
            });
            // ⚠️ C'EST CETTE LIGNE QUI FAIT ENTRER DANS LA PARTIE. Sans
            // elle, l'Arène démarrait côté serveur et l'hôte restait sur
            // l'écran du salon : recliquer disait « partie en cours », et il
            // fallait rafraîchir pour voir le jeu. Chaque mode a la sienne.
            this.socket.on('clash-game-started', (d) => {
                Object.assign(this.clash, {
                    // ⚠️ `unite` AUSSI : c'est le mot sous le nombre, et il
                    // appartient au thème. Le déduire de `clash.themes` aurait
                    // marché chez l'hôte et pas chez un joueur arrivé après la
                    // dernière diffusion des réglages.
                    sousMode: d.sousMode, theme: d.theme,
                    unite: d.unite, question: d.question,
                    // ⚠️ REMIS À NEUF, sinon une seconde partie s'ouvrirait
                    // sur le duel résolu de la précédente : les deux chiffres
                    // affichés, une carte déjà brisée.
                    gauche: null, droite: null, serie: 0, record: 0,
                    choisi: null, gagnant: null, casse: null, boite: null,
                    attend: false, fini: false, montre: { g: 0, d: 0 },
                    anime: { g: false, d: false },
                });
                this.gameInProgress = true;
                this.gameEnded = false;
                document.body.classList.add('game-active');
            });
            this.socket.on('clash-duel', (d) => this.clashDuel(d));
            this.socket.on('clash-verdict', (v) => this.clashVerdict(v));
            this.socket.on('clash-reprise', (e) => {
                if (!e || !e.active) return;
                // 🎯 ⚠️ LE THÈME ET SON UNITÉ D'ABORD, avant le duel : celui
                // qui rafraîchit n'a pas reçu `clash-game-started`, et son
                // nombre serait reparu sous le mot du thème par défaut — des
                // épisodes affichés « FAVORIS », sans rien pour le signaler.
                if (e.theme) this.clash.theme = e.theme;
                if (e.unite) this.clash.unite = e.unite;
                if (e.question) this.clash.question = e.question;
                this.clashDuel(e.duel);
                // ⚠️ UN JOUEUR QUI RECHARGE PENDANT L'ANIMATION ne doit pas
                // retrouver deux cartes muettes dont le clic est refusé sans
                // explication. `attend` dit que la réponse est partie ; on
                // redemande alors la suite au lieu de laisser l'écran figé.
                if (e.attend) this.clashSuivant();
            });

            this.socket.on('dive-game-started', (d) => {
                Object.assign(this.dive, {
                    decor: d.decor, questions: d.questions,
                    difficulte: d.difficulte, souffle: d.souffle,
                    // Le rythme arrive avec le décor : l'écran doit savoir
                    // s'il y a quelqu'un à attendre avant la 1re question.
                    tourParTour: d.tourParTour !== false,
                    sansFond: !!d.sansFond, vies: 2,
                    fini: false, finClassement: [],
                    finaleFin: 0, finaleSec: 0,
                    profondeur: 0, numero: 0, reveil: null,
                    // ⚠️ `texte` REMIS À VIDE, et ce n'est pas du ménage : la
                    // carte de question n'apparaît que lorsqu'il y en a une
                    // (voir son `v-if`), et l'entrée en scène se joue pendant
                    // qu'il n'y en a pas encore. Gardé de la partie
                    // précédente, il aurait affiché l'énoncé d'hier par-
                    // dessus l'ouverture.
                    texte: '',
                    // Tout le monde à zéro, mais la liste compte : c'est elle
                    // qui peuple le monde de voisins dès la première
                    // question, et non au premier dévoilement.
                    //
                    // ⚠️ ET LE SALON EN SECOURS, parce que cette liste peut
                    // manquer. Le serveur ne l'envoie que depuis le
                    // 3 décembre 2026 ; un onglet rechargé devant un serveur
                    // qui tourne encore avec l'ancien code reçoit un
                    // `dive-game-started` sans classement, et les bateaux
                    // n'apparaissaient qu'au premier dévoilement — vu par
                    // Adem, capture à l'appui. Le salon connaît déjà tout le
                    // monde, et tout le monde part de la surface : on n'a
                    // besoin de rien d'autre pour peupler le monde.
                    plongeurs: (d.classement && d.classement.length)
                        ? d.classement
                        : (this.lobbyPlayers || []).map((p) => ({
                            playerId: p.playerId, username: p.username, profondeur: 0,
                        })),
                    saisie: '', fb: '', fbType: '', aRepondu: false,
                });
                this.gameInProgress = true;
                this.gameEnded = false;
                // ⚠️ LE MONDE SE MONTE ICI DÉSORMAIS, ET PLUS À LA PREMIÈRE
                // QUESTION. Il le pouvait déjà — le canvas ne dépend que de
                // `gameInProgress` — mais rien ne l'exigeait tant que la
                // question arrivait dans la foulée. Depuis que le serveur la
                // retient le temps de l'ouverture, c'est l'inverse : le monde
                // doit exister AVANT, sinon il n'y a rien pour la jouer.
                this.$nextTick(() => {
                    this.monterDive();
                    this.diveVoisins(this.dive.plongeurs, 0);
                    const M = window.DiveMonde;
                    if (M) M.entree();
                });
            });

            // ⚠️ COMBIEN ONT REPONDU, JAMAIS QUOI. Le serveur n envoie que
            // deux chiffres : montrer la reponse d un autre permettrait de la
            // recopier, et recopier PARTAGE ses metres — ce serait donner a
            // chacun le pouvoir de diviser le gain du plus rapide.
            this.socket.on('dive-poses', (d) => {
                this.dive.poses = d.poses || 0;
                this.dive.sur = d.sur || 0;
                // Et dans l eau : un souffle d air s echappe de la coque de
                // celui qui vient de poser, et son lisere reste allume
                // jusqu au devoilement. Voir `aPose` dans `dive-monde.js`.
                if (window.DiveMonde && d.qui) window.DiveMonde.aPose(d.qui);
            });

            this.socket.on('dive-question', (d) => {
                this.dive.numero = d.numero;
                // ⚠️ `total` VAUT ZÉRO EN SANS-FOND, et l'écraser écraserait
                // le réglage du salon : la bandelette n'affiche alors pas de
                // total, mais `dive.questions` sert encore au retour au
                // salon et aux pastilles des parties normales.
                if (d.total) this.dive.questions = d.total;
                if (typeof d.vies === 'number' && this.dive.sansFond) this.dive.vies = d.vies;
                this.dive.texte = d.texte;
                this.dive.famille = d.famille;
                this.dive.finA = Date.now() + d.souffle * 1000;
                this.dive.reste = d.souffle;
                this.dive.saisie = '';
                this.dive.maRep = '';
                this.dive.fb = '';
                this.dive.fbType = '';
                this.dive.aRepondu = false;
                this.dive.jattends = false;
                // Le compteur des reponses posees repart a zero : il parle de
                // CETTE question. Voir l evenement `dive-poses`.
                this.dive.poses = 0;
                this.dive.sur = 0;
                // ⚠️ ET LA FLOTTE S ETEINT ICI, SYNCHRONE, PAS DANS LE
                // `$nextTick` PLUS BAS. C est le seul endroit qui remet les
                // liseres au sourd : `voisins` ne peut pas s en charger,
                // puisqu il tourne aussi au devoilement, ou tout le monde a
                // deja repondu.
                if (window.DiveMonde) window.DiveMonde.repondu([]);
                this.dive.reveil = null;
                this.dive.finReveil = 0;
                this.dive.resteReveil = 0;
                this.diveLancerSouffle(d.souffle);
                // ⚠️ Le monde se monte ICI et pas au `watch` du mode : le
                // canvas n existe qu une fois le `v-if` passé, et la
                // première question est précisément ce qui le fait passer.
                this.$nextTick(() => {
                    this.monterDive();
                    // Les voisins reposés à chaque question : idempotent, et
                    // ça rattrape une arrivée ou un départ entre deux manches.
                    this.diveVoisins(this.dive.plongeurs, 0);
                    const inp = this.$refs.diveInp;
                    if (inp && !this.isMobile) inp.focus();
                });
            });

            this.socket.on('dive-verdict', (v) => this.diveVerdict(v));

            // ⚠️ LA MÊLÉE N'A PAS DE MANCHE COMMUNE, donc pas de moment où
            // tout le monde bouge ensemble : les profondeurs changent une par
            // une, quand chacun répond. Cet événement est le seul lien entre
            // les plongeurs — c'est lui qui fait descendre le bateau du
            // voisin sur ton écran, à la seconde où il trouve.
            this.socket.on('dive-plongeurs', (d) => {
                const avant = new Map((this.dive.plongeurs || [])
                    .map((p) => [p.playerId, p.profondeur]));
                this.dive.plongeurs = d.classement || [];
                // ⚠️ L'ÉCRAN « LES AUTRES DESCENDENT ENCORE » SUIT LE DIRECT.
                // Son classement n'était posé qu'une fois, par
                // `dive-attente-fin` : il restait figé sur l'instant où l'on
                // avait fini, alors que c'est précisément l'écran où l'on
                // regarde les autres avancer.
                if (this.dive.fini) this.dive.finClassement = d.classement || [];
                // 900 ms : la durée d'un voyage court. On ne connaît pas
                // celle du voisin — elle dépend de sa distance — et la lui
                // demander ne vaudrait pas un message de plus.
                this.diveVoisins(d.classement, 900, avant);
            });

            // Mêlée : j'ai fini mes sept questions, les autres descendent
            // encore. On reste dans le monde à les regarder.
            // 🏁 La moitié a fini : une minute pour les autres.
            this.socket.on('dive-finale', (d) => {
                this.diveFinaleDemarrer(d && d.reste, d && d.total);
            });

            this.socket.on('dive-attente-fin', (d) => {
                this.dive.fini = true;
                this.dive.reveil = null;
                this.dive.finA = 0;
                this.dive.jattends = false;
                this.dive.finClassement = d.classement || [];
                this.dive.plongeurs = d.classement || [];
                this.diveLancerSouffle(0);
            });

            this.socket.on('dive-reveil', (d) => {
                this.dive._avant = this.dive.profondeur;
                this.dive.reveil = d;
                // Les vies voyagent dans le classement, une par joueur : en
                // tour par tour le dévoilement est commun, les vies non.
                if (this.dive.sansFond) {
                    const moiC = (d.classement || []).find((c) => c.playerId === this.playerId);
                    const neuf = moiC && typeof moiC.vies === 'number' ? moiC.vies : this.dive.vies;
                    const jeCoule = (d.coules || []).includes(this.playerId);
                    // ⚠️ QUELLE BULLE ÉCLATE, ET POURQUOI LES DEUX CAS DIFFÈRENT.
                    // En régime normal on perd la dernière allumée : deux vies
                    // -> la n°2 cède. Quand on COULE, le serveur a déjà remis le
                    // compteur à deux — la bulle qui vient de céder est la n°1,
                    // et il faut retarder le remplissage, sinon elle se recharge
                    // avant d avoir fini de se briser.
                    if (jeCoule) {
                        this.diveEclater(1);
                        clearTimeout(this._diveViesT);
                        this._diveViesT = setTimeout(() => { this.dive.vies = neuf; }, 700);
                    } else {
                        if (neuf < this.dive.vies) this.diveEclater(this.dive.vies);
                        this.dive.vies = neuf;
                    }
                }
                this.dive.finA = 0;
                // L'échéance du dévoilement : le pied de l'écran la
                // décompte, pour que l'attente soit bornée à l'œil.
                this.dive.finReveil = d.finReveil || 0;
                this.dive.resteReveil = d.finReveil
                    ? Math.max(0, Math.ceil((d.finReveil - Date.now()) / 1000)) : 0;
                this.dive.jattends = false;
                this.dive.glisse = '0.2s';
                this.dive.part = 0;

                const moi = (d.classement || []).find((c) => c.playerId === this.playerId);
                const maLigne = (d.lignes || []).find((l) => (l.ids || []).includes(this.playerId));
                const M = window.DiveMonde;
                const S = window.DiveSon;
                if (!moi || !M) { this.dive.plongeurs = d.classement || []; return; }

                // ⚠️ LA DESCENTE EST JOUÉE, PAS AFFICHÉE. Le son dure
                // exactement le voyage (`aller` rend sa durée), et l'onde
                // part À L'ARRIVÉE, via le rappel — pas au départ, sinon
                // elle célébrerait un plongeon en cours.
                const palier = maLigne ? maLigne.palier : 0;
                const couleur = this.divePalierCouleur(palier);
                const descend = moi.profondeur >= this.dive.profondeur;
                // ⚠️ OÙ ÉTAIENT LES AUTRES, LU AVANT D'ÉCRASER LA LISTE. Le
                // serveur n'envoie que la profondeur du moment ; c'est le
                // classement PRÉCÉDENT qui dit d'où chacun part. À la
                // première manche il n'y en a pas, et zéro est la bonne
                // réponse : tout le monde partait de la surface.
                const avant = new Map((this.dive.plongeurs || [])
                    .map((p) => [p.playerId, p.profondeur]));
                M.teinter(couleur);
                const ms = M.aller(moi.profondeur, () => {
                    if (maLigne) {
                        M.atterrissage(palier, couleur);
                        if (S) S.atterrir(palier);
                    } else {
                        M.secouer(7);
                    }
                });
                if (S) {
                    if (maLigne && descend) S.plonger(palier, ms);
                    else if (!maLigne) S.remonter();
                }
                const delta = Math.round(moi.profondeur - this.dive.profondeur);
                M.flotter(`${delta >= 0 ? '+' : '−'}${this.diveFmt(delta)} m`,
                          maLigne ? couleur : '#ff4d5a', palier >= 5);

                if (moi.record > this.dive.record) {
                    this.dive.record = moi.record;
                    M.record(moi.record);
                }
                // Les voisins descendent pendant le même voyage que le sien.
                this.diveVoisins(d.classement, ms, avant);
                this.dive.plongeurs = d.classement || [];
            });

            this.socket.on('dive-game-ended', (d) => {
                this.demonterDive();
                this.gameEnded = true;
                this.gameEndData = d;
                // ⚠️ LA MÊME RÉVÉLATION QUE RUSH ET ASCENSION, par la fonction
                // qu ils partagent déjà : les places montent de la dernière
                // vers la première, le pas s allonge près du podium, et le
                // dernier découvre les boutons. La réécrire pour Dive aurait
                // donné un troisième rythme pour le même geste.
                this.$nextTick(() => {
                    this.lancerRevelationListe(this.divePlaces.length, '.dive-fin');
                });
            });

            this.socket.on('dive-relecture', (d) => {
                this.dive.relecture = d.resultats || [];
                this.dive.record = d.record || this.dive.record;
                this.dive.galOuverte = false;
            });

            // Reconnexion en pleine partie : on retrouve sa profondeur, sa
            // question et le temps qu il restait.
            // ⚠️ UN RAFRAÎCHISSEMENT DOIT RENDRE L'ÉCRAN QU'ON AVAIT, pas un
            // écran approchant. `phase` dit lequel des quatre remonter ; le
            // client ne le déduit plus d'un `texte` vide, qui recouvrait
            // trois situations — l'ouverture, le dévoilement, et la plongée
            // finie en mêlée — et en rendait une carte de question vide.
            this.socket.on('dive-reprise', (d) => {
                if (!d || !d.enCours) return;
                const surQuestion = d.phase === 'question';
                const surReveil = d.phase === 'reveil' && d.reveil;
                Object.assign(this.dive, {
                    // Le rythme d'abord : tout le reste de l'écran en dépend.
                    tourParTour: d.tourParTour !== false,
                    sansFond: !!d.sansFond,
                    vies: typeof d.vies === 'number' && d.sansFond ? d.vies : 2,
                    // ⚠️ `numero` À ZÉRO PENDANT L'OUVERTURE, sinon la carte de
                    // question s'affiche avec un énoncé vide — c'est son `v-if`
                    // qui le dit. La vraie question arrive une seconde après.
                    numero: d.phase === 'entree' ? 0 : d.numero,
                    questions: d.total, texte: d.texte || '', famille: d.famille || '',
                    profondeur: d.profondeur,
                    record: Math.max(this.dive.record || 0, d.record || 0),
                    aRepondu: !!d.aRepondu, maRep: d.maRep || '',
                    decor: d.decor, plongeurs: d.classement || [],
                    finA: surQuestion && d.reste ? Date.now() + d.reste * 1000 : 0,
                    reste: surQuestion ? (d.reste || 0) : 0,
                    saisie: '', fb: '', fbType: '', secoue: false, jattends: false,
                    fini: d.phase === 'fini',
                    finClassement: d.phase === 'fini' ? (d.classement || []) : [],
                    reveil: surReveil ? d.reveil : null,
                    finReveil: surReveil ? (d.reveil.finReveil || 0) : 0,
                    resteReveil: surReveil && d.reveil.finReveil
                        ? Math.max(0, Math.ceil((d.reveil.finReveil - Date.now()) / 1000)) : 0,
                });
                // La barre repart de plein, mais sur le temps QUI RESTE : un
                // joueur qui revient à trois secondes de la fin doit voir
                // trois secondes, pas le souffle entier. Hors question, elle
                // est vide.
                this.diveLancerSouffle(surQuestion ? (d.reste || 0) : 0);
                if (d.finaleReste > 0) this.diveFinaleDemarrer(d.finaleReste, d.finaleTotal);
                else this.diveFinaleArreter();
                this.$nextTick(() => {
                    this.monterDive();
                    // Les voisins posés où ils en sont, sans voyage : celui
                    // qui revient n'a pas à revoir leur descente. L'appel est
                    // ICI et pas plus haut, parce que `monterDive` démarre le
                    // monde et qu'un monde arrêté vide sa liste de voisins.
                    this.diveVoisins(d.classement, 0);
                    // Et les liseres de ceux qui ont deja pose se rallument.
                    // ⚠️ APRES `diveVoisins`, PAS AVANT : allumer un bateau
                    // que le monde ne connait pas encore ne fait rien du
                    // tout, et il resterait eteint jusqu a la question
                    // suivante. L ordre est la regle, pas une habitude.
                    if (window.DiveMonde) window.DiveMonde.repondu(d.repondu || []);
                });
            });

            // ════════════════════════════════════════════
            // ✅❌ CHOICE
            // ════════════════════════════════════════════
            this.socket.on('choice-config', (data) => {
                // ⚠️ Object.assign et pas un champ à champ : un réglage ajouté
                // plus tard arriverait tout seul. Mais seuls les RÉGLAGES
                // passent par cet événement — jamais l'état d'une manche.
                Object.assign(this.ch, data);
            });

            this.socket.on('choice-debut', (data) => {
                this.ch._introT.forEach(t => clearTimeout(t));
                this.ch._introT = [];
                this.ch.enCours = true;
                this.ch.manche = 0;
                this.ch.question = null;
                this.ch.monCamp = null;
                this.ch.verrou = false;
                this.ch.revelation = null;
                this.ch.classement = null;
                this.ch.joueurs = data.joueurs || [];
                this.ch.comptes = { v: 0, f: 0, indecis: (data.joueurs || []).length };
                this.ch.vies = data.vies;
                this.ch.voirLesAutres = data.voirLesAutres;
                // ⚠️ Deux champs distincts, et il faut les deux :
                // `voirLesAutres` est le RÉGLAGE de l'hôte, que le tiroir
                // affiche ; `caches` est ce qui s'applique à cette manche-ci,
                // que le duel final force quoi qu'ait réglé l'hôte.
                this.ch.caches = !!data.caches;
                // ⚠️ `null` et pas zéro quand les placements sont cachés : un
                // « 0 » affiché est une information, et au duel final il dit
                // que l'autre est forcément en face. Le gabarit teste `null`.
                if (this.ch.caches) this.ch.comptes = { v: null, f: null, indecis: this.ch.comptes.indecis };
                this.gameInProgress = true;
                this.gameEnded = false;
                document.body.classList.add('game-active');

                // Le lever de rideau : le mode s'annonce pendant que les
                // avatars tombent au milieu. Deux temps, pas trois — au-delà
                // ce n'est plus une intro, c'est une attente.
                // Les avatars apparaissent au milieu, et c est tout : pas de
                // titre, pas de decompte. La question suit une seconde apres,
                // envoyee par le serveur.
                this.replacerChoice();
            });

            this.socket.on('choice-question', (data) => {
                this.ch.manche = data.manche;
                this.ch.question = data.question;
                this.ch.monCamp = null;
                this.ch.verrou = false;
                this.ch.revelation = null;
                this.ch.joueurs = data.joueurs || [];
                // Relu à chaque manche : c'est une élimination qui fait
                // basculer la partie dans le duel final, pas son début.
                this.ch.caches = !!data.caches;
                const vivants = (data.joueurs || []).filter(j => j.vivant).length;
                this.ch.comptes = this.ch.caches
                    ? { v: null, f: null, indecis: vivants }
                    : { v: 0, f: 0, indecis: vivants };
                // L'énoncé paraît d'abord, le compte part ensuite : lire la
                // question pendant que la jauge coule déjà vole une seconde
                // à tout le monde.
                // ⚠️ Plus de drapeau `intro` pour l'entrée de la question :
                // c'est la CLEF du bloc (la manche) qui la rejoue, et elle le
                // fait à tous les coups. Le drapeau ne servait qu'à poser une
                // classe, et il ne relançait rien quand le bloc n'était pas
                // remonté — c'est-à-dire à partir de la deuxième manche.
                // ⚠️ Le serveur envoie un RESTE, pas une échéance : on
                // fabrique la nôtre sur NOTRE montre. Une machine en retard
                // de trois secondes verrait sinon le compte s'arrêter avant
                // le bout. `maintenant()` corrige en plus l'écart mesuré.
                this.lancerChronoChoice(data.reste);
                this.replacerChoice();
            });

            this.socket.on('choice-bouge', (data) => {
                const j = this.ch.joueurs.find(x => x.playerId === data.playerId);
                if (j) { j.camp = data.camp; j.aChoisi = true; }
                if (data.comptes) this.ch.comptes = data.comptes;
                // ⚠️ Rien à faire si le camp n'est pas venu : « Mouvement »
                // est éteint, le joueur reste donc au milieu à l'écran, et
                // replacer ferait bouger tout le tas pour rien.
                if (data.camp) this.replacerChoice();
            });

            this.socket.on('choice-verrou', (data) => {
                this.ch.verrou = true;
                this.ch.reste = 0;
                this.arreterChronoChoice();
                if (data && data.joueurs) this.ch.joueurs = data.joueurs;
                this.replacerChoice();
            });

            this.socket.on('choice-revelation', (data) => {
                this.ch.revelation = data;
                // Les camps et les vies tout de suite. ⚠️ Mais PAS `vivant` :
                // voir plus bas, c'est ce qui tuait le shatter.
                (data.joueurs || []).forEach(d => {
                    const j = this.ch.joueurs.find(x => x.playerId === d.playerId);
                    if (j) { j.camp = d.camp; j.vies = d.vies; }
                });

                // ⚠️ ON NE REPLACE PAS ICI quand les placements étaient déjà
                // visibles. Le tas du milieu se vide à la révélation, donc la
                // place libre change, donc les deux camps GLISSENT de quinze
                // pixels — mesuré — juste au moment où l'on regarde la
                // fissure. Rien n'a pourtant bougé pour le joueur. La manche
                // suivante replacera tout le monde.
                // Le seul cas où il FAUT replacer : « Mouvement » éteint, où
                // tout le monde était resté au milieu et se révèle enfin.
                // ⚠️ `caches`, pas `!voirLesAutres` : le duel final cache les
                // placements sans toucher au réglage, et c'est bien LÀ qu'il
                // faut replacer — tout le monde était resté au milieu.
                if (this.ch.caches) this.replacerChoice();

                // ⚠️ LE SHATTER LIT LA POSITION DES AVATARS DANS LE DOM. En
                // marquant les éliminés tout de suite, Vue les retirait de la
                // liste AVANT que l'animation ne cherche leur place : elle ne
                // trouvait plus rien et ne jouait jamais. Les suites ne
                // pouvaient pas le voir — elles n'ont pas de DOM. On brise
                // donc d'abord, on retire ensuite.
                this.ch._introT.push(setTimeout(() => {
                    // ⚠️ Le son part AVEC l'image, pas avant ni après : c'est
                    // le même instant qui porte la fissure du bord et
                    // l'éclatement des portraits. `col-casse` est court et
                    // sec — il a été choisi pour ça dans Collect, et c'est
                    // exactement ce qu'il faut ici. Un son de plus en banque
                    // n'aurait rien ajouté.
                    this.playSound(this.sounds.colCasse);
                    this.eclaterChoice(data.perdants || []);
                    this.ch._introT.push(setTimeout(() => {
                        (data.joueurs || []).forEach(d => {
                            const j = this.ch.joueurs.find(x => x.playerId === d.playerId);
                            if (j) j.vivant = d.vivant;
                        });
                    }, 950));
                    // ⚠️ Plus long quand les placements étaient CACHÉS : les
                    // avatars viennent de glisser vers leur bord à la
                    // révélation, et briser leur portrait avant qu'ils y
                    // soient arrivés fait éclater du vide.
                }, this.ch.caches ? 820 : 260));
            });

            this.socket.on('choice-depart', (data) => {
                const j = this.ch.joueurs.find(x => x.playerId === data.playerId);
                if (j) j.vivant = false;
                if (data.comptes) this.ch.comptes = data.comptes;
                this.replacerChoice();
            });

            this.socket.on('choice-fin', (data) => {
                this.arreterChronoChoice();
                this.ch._introT.forEach(t => clearTimeout(t));
                this.ch._introT = [];
                this.ch.classement = data.classement || [];
                this.ch.manchesJouees = data.manches || 0;

                // ⚠️ `gameInProgress` ne tombe PAS ici. L'arène vit dans un
                // conteneur qui en dépend : l'éteindre tout de suite la
                // démontait d'un coup, et le fondu n'avait plus rien à
                // faire disparaître — mesuré, « arène partie » dès le
                // premier relevé. Il tombe avec le reste, à la fin.
                //
                // ⚠️ LA FIN NE TOMBE PAS D'UN BLOC, comme dans Collect :
                // l'arène s'efface d'abord, puis le podium paraît. Sans ce
                // temps on passait du dernier éclat au classement sans avoir
                // vu la manche qui l'a décidé — et le podium arrivait par-
                // dessus une arène encore pleine de portraits qui volaient.
                this.ch.sortie = true;
                this.ch._introT.push(setTimeout(() => {
                    this.ch.sortie = false;
                    this.gameInProgress = false;
                    this.ch.enCours = false;
                    this.ch.question = null;
                    this.ch.verrou = false;
                    this.gameEnded = true;
                    document.body.classList.remove('game-active');
                    // Le classement se dévoile du dernier au premier. ⚠️ Au
                    // `$nextTick` : la liste n'existe pas encore dans le DOM
                    // au moment où l'on bascule, et `celebrerVainqueur`
                    // cherche un élément.
                    this.$nextTick(() => this.startChoiceReveal());
                }, 480));
            });

            // ⚠️ LA REPRISE APRÈS UN RAFRAÎCHISSEMENT. Elle ne se contente pas
            // de rallumer l'écran : elle rend aussi MON camp, sinon un joueur
            // qui recharge retrouve les deux bords cliquables et croit pouvoir
            // se reprendre — alors que le serveur refusera. Et surtout elle
            // passe par `etatPourLeClient`, qui ne porte PAS la réponse :
            // recharger ne doit pas être une façon de la lire.
            this.socket.on('choice-etat', (data) => {
                if (!data) return;
                this.ch.enCours = true;
                this.ch.manche = data.manche;
                this.ch.question = data.question;
                this.ch.joueurs = data.joueurs || [];
                this.ch.voirLesAutres = data.voirLesAutres;
                this.ch.caches = !!data.caches;
                const moi = this.ch.joueurs.find(x => x.playerId === this.playerId);
                this.ch.monCamp = moi ? (moi.camp || null) : null;
                this.ch.comptes = {
                    v: this.ch.caches ? null : this.ch.joueurs.filter(j => j.vivant && j.camp === 'v').length,
                    f: this.ch.caches ? null : this.ch.joueurs.filter(j => j.vivant && j.camp === 'f').length,
                    indecis: this.ch.joueurs.filter(j => j.vivant && !j.camp).length,
                };
                this.gameInProgress = true;
                this.gameEnded = false;
                document.body.classList.add('game-active');
                if (data.reste > 0) this.lancerChronoChoice(data.reste);
                else { this.ch.reste = 0; this.ch.verrou = true; }
                this.replacerChoice();
            });

            // ══════════════════════════════════════════════════════
            // 🕵️ CODANIME
            // ══════════════════════════════════════════════════════
            //
            // ⚠️ UN SEUL écouteur porte l'état, et il arrive à chaque
            // changement. Le serveur envoie à chacun SA vue — l'espion
            // reçoit les 25 camps, l'agent aucun — donc la page n'a rien à
            // filtrer, et surtout rien à reconstituer.
            this.socket.on('codanime-etat', (data) => {
                if (!data) return;
                const c = this.cod;
                // ⚠️ Mesuré AVANT d'écraser l'état : c'est le passage de
                // « pas de plateau » à « plateau » qui déclenche l'entrée. Ça
                // couvre le retour d'un rafraîchissement, où aucun
                // « codanime-debut » ne repasse — lui a déjà posé `enCours`,
                // donc la condition est fausse et l'entrée ne joue pas deux fois.
                if (data.active && !c.enCours) this.codEntree();
                // Le champ de l'espion se vide dès que la phase d'indice est
                // passée. ⚠️ Pas à l'entrée dans la phase : on effacerait ce
                // qu'il est en train de taper à chaque état reçu, et l'état
                // arrive à chaque clic de ses agents.
                if (data.phase !== 'indice') c.saisieMot = '';
                // ⚠️ Mesuré AVANT l'écrasement, comme l'entrée du plateau :
                // c'est le PASSAGE de « pas d'indice » à « un indice » qui
                // déclenche l'arrivée, et il n'a lieu qu'une fois par tour.
                // Comparer les mots relancerait l'animation à chaque état
                // reçu dès que deux tours portent le même indice.
                const indiceNeuf = !!data.indice && !c.indice;
                c.enCours = !!data.active;
                c.phase = data.phase;
                c.tourDe = data.tourDe;
                c.monEquipe = data.monEquipe;
                c.jeSuisEspion = !!data.jeSuisEspion;
                c.jeSuisSpectateur = !!data.jeSuisSpectateur;
                c.grille = data.grille || [];
                c.equipes = data.equipes || c.equipes;
                c.votes = data.votes || {};
                c.coups = data.coups === undefined ? 0 : data.coups;
                c.indice = data.indice;
                c.historique = data.historique || [];
                c.restant = data.restant || { A: 0, B: 0 };
                c.gagnant = data.gagnant;
                c.manche = data.manche;
                c.chrono = data.chrono;
                c.dureeTour = data.dureeTour;
                // Un serveur d'avant n'envoie pas `dureePhase` : on retombe sur
                // la durée du tour, c'est-à-dire le comportement d'alors.
                c.dureePhase = data.dureePhase || data.dureeTour || 90;

                if (data.active) {
                    this.gameInProgress = true;
                    this.gameEnded = false;
                    document.body.classList.add('game-active');
                }
                // Un reste de zéro veut dire « pas de chrono », pas « fini ».
                // ⚠️ Et un reste GELÉ ne s'anime pas : c'est la révélation
                // d'une carte, l'horloge du tour est arrêtée le temps du
                // battement. La jauge reste à l'écran, immobile.
                if (data.gele) this.figerChronoCodanime(data.reste);
                else if (data.reste > 0) this.lancerChronoCodanime(data.reste);
                else this.arreterChronoCodanime();

                if (indiceNeuf) this.codIndiceArrive();
            });

            this.socket.on('codanime-config', (data) => {
                if (!data) return;
                if (data.series !== undefined) this.cod.series = data.series;
                if (data.dureeIndice !== undefined) this.cod.dureeIndice = data.dureeIndice;
                if (data.chrono !== undefined) this.cod.chrono = data.chrono;
                if (data.dureeTour !== undefined) this.cod.dureeTour = data.dureeTour;
                if (data.piege !== undefined) this.cod.piege = data.piege;
                if (data.noms !== undefined) this.cod.noms = data.noms;
                if (data.equipes) this.cod.equipes = data.equipes;
            });

            this.socket.on('codanime-debut', () => {
                this.cod.enCours = true;
                this.cod.gagnant = null;
                // ⚠️ Sinon la carte retournée à la manche d'avant rejouait son
                // battement en même temps que l'entrée du plateau : les deux
                // animations se disputent le même `transform`.
                this.cod.derniereCarte = null;
                this.gameEnded = false;
                // ⚠️ Il arrive AVANT le premier état, donc avant la grille :
                // la classe est déjà posée quand les cartes se montent, et
                // leur animation part à leur arrivée dans la page.
                this.codEntree();
            });

            // ⚠️ L'espion n'a rien annoncé dans ses trente secondes : la main
            // passe, EN SILENCE. On l'écrivait en rouge sous le plateau, et
            // c'était à deux titres une erreur : le rouge est la couleur d'un
            // camp dans ce mode, et un tour qui s'épuise n'est pas une faute —
            // c'est le minuteur qui fait son travail. Les trois points
            // s'éteignent au-dessus de l'espion, le rang d'en face s'allume :
            // ça suffit à dire que la main a changé.
            this.socket.on('codanime-indice-rate', () => {});

            // Une carte vient de se retourner. L'état suit juste après ; ceci
            // ne sert qu'à l'animation et au son.
            this.socket.on('codanime-carte', (data) => {
                if (!data) return;
                this.cod.derniereCarte = { i: data.i, issue: data.issue };
                if (this.sounds) {
                    const s = data.issue === 'bonne' ? this.sounds.codBonne
                        : data.issue === 'assassin' ? this.sounds.codAssassin
                            : this.sounds.codRatee;
                    if (s) this.playSound(s);
                }
            });

            this.socket.on('codanime-fin', (data) => {
                if (!data) return;
                this.arreterChronoCodanime();
                this.cod.enCours = false;
                this.cod.phase = 'fini';
                this.cod.gagnant = data.gagnant;
                // ⚠️ Tout se dévoile à la fin : c'est le moment « ahhh c'était
                // ÇA ». La grille de fin porte donc les 25 camps, pour tout
                // le monde — la partie est jouée, il n'y a plus rien à cacher.
                this.cod.grille = data.grille || this.cod.grille;
                this.cod.historique = data.historique || this.cod.historique;
                // ⚠️ L'écran de fin lit `gameEndData`, comme tous les autres
                // modes : sans cette ligne la partie se terminait sur un écran
                // NOIR — `.cod` se cache dès que `gameEnded` passe, et rien ne
                // le remplaçait.
                this.gameEndData = data;
                this.gameStartedOnServer = false;

                // ⚠️ LE PLATEAU S'EFFACE AVANT LE PODIUM. Le serveur a déjà
                // laissé deux secondes à la dernière carte ; ici on fond
                // l'écran de jeu, puis le classement arrive. Passer d'un
                // coup de l'un à l'autre donnait un à-coup au moment le plus
                // chargé de la partie — celui où l'on vient de comprendre
                // qui a gagné.
                // ⚠️ `enCours` tombe tout de suite pour que plus rien ne
                // réponde au clic pendant le fondu, et c'est `sortie` qui
                // garde le plateau à l'écran (voir son `v-if`).
                this.cod.enCours = false;
                this.cod.sortie = true;
                clearTimeout(this.cod._sortieT);
                this.cod._sortieT = setTimeout(() => {
                    this.cod.sortie = false;
                    this.gameEnded = true;
                    // ⚠️ Codanime partage le podium du quiz depuis qu'il a
                    // deux camps à classer : il lui faut la même révélation
                    // pas à pas, sans quoi `endStep` reste à zéro et les deux
                    // lignes ne sortent jamais de leur état caché.
                    this.$nextTick(() => this.startEndReveal());
                }, 520);
            });

            // Un refus se MONTRE plutôt que de disparaître dans la console :
            // un clic ignoré sans rien à l'écran, c'est le défaut qu'on a
            // déjà payé sur la mèche de BombAnime.
            //
            // ⚠️ Mais SANS PHRASE. Les sept messages d'ici expliquaient sous
            // le plateau des règles que l'écran dit déjà : « tu as marqué
            // autant de cartes que l'indice en annonce » se lit sur les
            // marques posées, « ce n'est pas le tour de ton équipe » sur le
            // bandeau du haut. La carte visée tremble un tiers de seconde,
            // et c'est tout.
            //
            // ⚠️ Les refus qui ne portent sur AUCUNE carte (l'annonce de
            // l'indice : mot vide, nombre trop grand) ne montrent donc rien.
            // Le champ et la glissière les empêchent déjà à la saisie — le
            // serveur ne fait que tenir sa porte derrière eux.
            this.socket.on('codanime-refus', () => {
                if (this.cod._visee === null || this.cod._visee === undefined) return;
                if (this.cod._refusT) clearTimeout(this.cod._refusT);
                // ⚠️ Remis à null d'abord : sans ça, deux clics de suite sur
                // la MÊME carte refusée ne rejoueraient pas l'animation —
                // la classe n'aurait jamais quitté l'élément.
                this.cod.refusee = null;
                this.$nextTick(() => { this.cod.refusee = this.cod._visee; });
                this.cod._refusT = setTimeout(() => { this.cod.refusee = null; }, 400);
            });

            this.socket.on('bombanime-game-ended', (data) => {
                this.stopBombTicking();
                console.log('🏆 BombAnime terminé:', data);
                this.bombanime.active = false;
                this.gameEnded = true;
                this.gameStartedOnServer = false; // 🆕 Reset pour les spectateurs
                
                // Supprimer l'état de sessionStorage
                sessionStorage.removeItem('bombanimeInProgress');
                sessionStorage.removeItem('bombanimeSuggestionUsed');
                
                // Arrêter le timer
                if (this.bombanime.timerInterval) {
                    clearInterval(this.bombanime.timerInterval);
                }
                if (this.bombanime.debugMsInterval) {
                    clearInterval(this.bombanime.debugMsInterval);
                }
                
                // Stocker les données de fin
                this.gameEndData = {
                    winner: data.winner,
                    ranking: data.ranking,
                    duration: data.duration,
                    gameMode: 'bombanime',
                    serie: data.serie,
                    namesUsed: data.namesUsed
                };

                // 🎆 ⚠️ LA CEREMONIE, QUI NE S OUVRAIT JAMAIS ICI. Elle est
                // programmee par le DERNIER pas des deux devoilements —
                // `startEndReveal` pour le quiz et Codanime,
                // `lancerRevelationListe` pour Rush, Choice, Collect et
                // Ascension. BombAnime n emprunte ni l un ni l autre : son
                // ecran de victoire a sa propre mise en page et ses propres
                // animations CSS. `endStep` restait donc a zero, et l ecran
                // d xp n apparaissait pas — dans ce mode UNIQUEMENT, ce qui
                // est exactement ce qui le rendait difficile a voir.
                //
                // ⚠️ `endStep = 1` n a rien a reveler ici : c est le drapeau
                // « l ecran de fin est pose ». Il sert au rattrapage de
                // `preparerCeremonie`, pour le cas ou le credit du serveur
                // arrive APRES cet evenement — ce qui est l ordre courant,
                // l ecriture en base prenant son temps.
                this.endStep = 1;
                this.programmerCeremonie();
            });

            
            this.socket.on('bombanime-state', (data) => {
                console.log('💣 État BombAnime reçu:', data);
                if (data.active) {
                    // 🆕 Vérifier si le joueur fait partie de la partie
                    const myData = data.playersData.find(p => p.playerId === this.playerId);
                    
                    // 🆕 Si le joueur n'est pas dans la partie, mode spectateur
                    if (!myData) {
                        console.log('⏳ BombAnime en cours - Vous êtes spectateur (reconnexion)');
                        this.gameStartedOnServer = true;
                        this.gameInProgress = false;
                        return;
                    }
                    
                    // Mettre à jour l'état BombAnime
                    this.bombanime.active = true;
                    this.bombanime.serie = data.serie;
                    this.bombanime.suggestionUsed = sessionStorage.getItem('bombanimeSuggestionUsed') === 'true';
                    this.bombanime.timer = data.timer;
                    this.bombanime.timeRemaining = data.timeRemaining || data.timer;

                    // ⚠️ LA MÈCHE, à la reprise. Le serveur l'envoie depuis toujours,
                    // le client ne la lisait pas ici : `mecheDepart` restait à zéro,
                    // donc `mechePart()` rendait 0 et l'on revenait sur une mèche
                    // dessinée ENTIÈREMENT consumée — et immobile, faute de clef
                    // neuve pour relancer l'animation. Le minuteur, lui, était juste :
                    // la bombe explosait à l'heure, ce qui rendait le défaut purement
                    // visuel et d'autant plus déroutant.
                    if (data.meche) this.bombanime.meche = data.meche;
                    if (data.mecheTotal) this.bombanime.mecheTotal = data.mecheTotal;
                    if (data.mecheVisuelle !== undefined) this.bombanime.mecheVisuelle = data.mecheVisuelle;
                    // Elle repart d'ici, pour exactement le temps qu'il reste.
                    this.bombanime.mecheDepart = this.bombanime.timeRemaining;
                    this.bombanime.mecheCle++;

                    this.bombanime.currentPlayerId = data.currentPlayerId;
                    this.bombanime.bombPointingUp = false; // 🆕 Partie en cours, bombe vers le joueur
                    this.bombanime.playersOrder = [...data.playersOrder];
                    this.bombanime.playersData = [...data.playersData];
                    this.bombanime.myAlphabet = data.myAlphabet || [];
                    // 🔤 Et les lettres demandées : sans elles, un joueur qui
                    // rafraîchit retrouverait la grille de vingt-six.
                    if (data.lettresAlphabet && data.lettresAlphabet.length) {
                        this.bombanime.lettresAlphabet = data.lettresAlphabet;
                    }
                    // 🔎 Le perso caché et son indice. ⚠️ Sans cette ligne,
                    // rafraîchir remettait le masque à zéro : les lettres que
                    // la table avait gagnées disparaissaient de l écran.
                    this.bombanime.cache = data.cache || null;
                    if (typeof data.bonusEnabled === 'boolean') this.bonusEnabled = data.bonusEnabled;
                    this.bombanime.usedNamesCount = data.usedNamesCount || 0;
                    this.bombanime.isMyTurn = data.currentPlayerId === this.playerId;
                    
                    // Mettre à jour l'état global
                    this.gameInProgress = true;
                    this.lobbyMode = 'bombanime';
                    
                    // Mettre à jour les vies du joueur
                    this.playerLives = myData.lives;
                    
                    // 🎯 Restaurer les défis et bonus
                    if (data.challenges) {
                        this.bombanime.challenges = data.challenges;
                        console.log('🎯 Défis restaurés:', this.bombanime.challenges);
                    }
                    if (data.bonuses) {
                        this.bombanime.bonuses = data.bonuses;
                        console.log('🎁 Bonus restaurés:', this.bombanime.bonuses);
                    }
                    
                    // Démarrer le timer
                    this.startBombanimeTimer();
                    
                    // Forcer le re-render
                    this.$forceUpdate();
                    
                    // 💥 Restaurer effets visuels
                    this.updateBombanimeEffects();
                    
                    // Auto-focus sur l'input si c'est mon tour (après refresh)
                    if (this.bombanime.isMyTurn) {
                        this.$nextTick(() => {
                            const input = document.getElementById('bombanimeInput');
                            if (input) input.focus();
                        });
                    }
                    
                    console.log('✅ État BombAnime restauré - Mon tour:', this.bombanime.isMyTurn);
                } else {
                    // Partie non active - nettoyer l'état
                    sessionStorage.removeItem('bombanimeInProgress');
                    if (this.lobbyMode === 'bombanime' && this.gameInProgress) {
                        this.gameInProgress = false;
                        this.lobbyMode = 'classic';
                    }
                }
            });
            
            // 🆕 Mise à jour de la série BombAnime (pendant le lobby)
            this.socket.on('bombanime-serie-updated', (data) => {
                console.log('💣 Série BombAnime mise à jour:', data.serie);
                this.bombanime.serie = data.serie;
            });
            
            // 🎯 BONUS BOMBANIME - Perso gratuit reçu
            this.socket.on('bombanime-free-character', (data) => {
                console.log('🎁 Perso gratuit reçu:', data.character);

                // ⚠️ L etat des defis revient avec : c est lui qui porte le
                // « used » du defi depense, donc le seul moyen de griser LE
                // bon bouton plutot que de baisser un compteur partage.
                if (data.challenges) this.bombanime.challenges = data.challenges;
                
                // Mettre le personnage dans l'input
                this.bombanime.inputValue = data.character;
                
                // Mettre à jour les bonus restants
                if (data.bonusesRemaining) {
                    this.bombanime.bonuses = data.bonusesRemaining;
                }
                
                // Auto-focus sur l'input
                this.$nextTick(() => {
                    const input = document.getElementById('bombanimeInput');
                    if (input) input.focus();
                });
                
                // Pas de bandeau : le nom s'écrit déjà tout seul dans le champ
            });
            
            // 🎯 BONUS BOMBANIME - Vie extra utilisée
            this.socket.on('bombanime-extra-life-used', (data) => {
                console.log('❤️ Vie extra utilisée:', data);

                if (data.challenges) this.bombanime.challenges = data.challenges;
                
                // Mettre à jour les vies
                this.playerLives = data.newLives;
                
                // Mettre à jour les bonus restants
                if (data.bonusesRemaining) {
                    this.bombanime.bonuses = data.bonusesRemaining;
                }
                
                // L'animation est déclenchée par bombanime-player-lives-updated
            });
            
            // 🎯 BONUS BOMBANIME - Mise à jour vies d'un joueur
            this.socket.on('bombanime-player-lives-updated', (data) => {
                console.log('❤️ Vies mises à jour:', data.playerUsername, data.lives);
                this.bombanime.playersData = [...data.playersData];
                
                // Si c'est moi, mettre à jour mes vies
                if (data.playerId === this.playerId) {
                    this.playerLives = data.lives;
                }
                
                // 💥 Crack/shatter effects
                this.updateBombanimeEffects();
                
                // 🎯 Déclencher l'animation via Vue (réactive)
                this.bombanime.lifeGainedPlayerId = data.playerId;
                
                setTimeout(() => {
                    this.bombanime.lifeGainedPlayerId = null;
                }, 800);
            });
            
            // 🎯 BONUS BOMBANIME - Erreur
            this.socket.on('bombanime-bonus-error', (data) => {
                console.log('❌ Erreur bonus:', data.error);
                let message = 'Erreur';
                switch (data.error) {
                    case 'not_your_turn':
                        message = 'Ce n\'est pas ton tour !';
                        break;
                    case 'no_bonus_available':
                        message = 'Tu n\'as pas ce bonus !';
                        break;
                    case 'no_character_available':
                        message = 'Plus de personnages disponibles !';
                        break;
                }
                // Le refus reste dans la console : le bouton est déjà grisé
                // quand le bonus n'est pas disponible, un bandeau en plus
                // couvrirait le cercle au pire moment.
                console.log('❌ ' + message);
            });
            
        },
        
        // ============================================
        // 🎮 SURVIE - Méthodes
        // ============================================
        
        showAnswerNotification(username) {
            const notification = document.createElement('div');
            notification.className = 'answer-notification';

            // 🆕 Choisir aléatoirement une trajectoire (1 ou 2)
            const randomPath = Math.random() < 0.5 ? 'path1' : 'path2';
            notification.classList.add(randomPath);

            // Le pseudo se pose en texte, jamais en balisage : le serveur le
            // filtre déjà, mais une seule interpolation oubliée suffirait à
            // rendre chaque pseudo exécutable chez tous les autres joueurs.
            const nom = document.createElement('span');
            nom.className = 'notif-username';
            nom.textContent = username;
            const dit = document.createElement('span');
            dit.className = 'notif-text';
            dit.textContent = 'a répondu';
            notification.append(nom, dit);

            document.body.appendChild(notification);

            // Suppression après l'animation
            setTimeout(() => {
                document.body.removeChild(notification);
            }, 3000);
        },

        
        
        // Note: Les fonctions de cooldown d'équipe ont été supprimées
        // Le joueur choisit son équipe une seule fois avant de rejoindre

        // ========== Question ==========
        selectAnswer(answerIndex, event) {
            // ⚠️ Le compte de vies ne vaut QU EN mode Vies, ici comme sur le
            // « disabled » du gabarit : sinon un zéro hérité d une partie
            // précédente ravalait chaque clic d une partie en Points.
            if (this.hasAnswered) return;
            if (this.gameMode === 'lives' && this.playerLives <= 0) return;

            this.selectedAnswer = answerIndex;
            this._lastClickTime = Date.now();

            // 💥 Son "Shockwave 3D"
            this.playShockwaveSound();

            if (event) this.jouerClicReponse(event.currentTarget);

            // Et on lâche le bouton. « :hover » est traité au-dessus, mais
            // « :focus » colle lui aussi après un appui, et survivrait au
            // changement de question puisque Vue réutilise le même nœud.
            //
            // ⚠️ Seulement si le clic vient d un pointeur : « detail » vaut 0
            // quand c est le clavier qui a validé, et lui retirer le focus
            // renverrait le lecteur en haut de page.
            if (event && event.detail > 0 && event.currentTarget) {
                event.currentTarget.blur();
            }

            this.socket.emit('submit-answer', {
                answer: answerIndex,
                bonusActive: this.activeBonusEffect
            });

            console.log(`📤 Réponse envoyée: ${answerIndex}, bonus: ${this.activeBonusEffect}`);
        },

        // Le compteur monte progressivement jusqu'au nouveau score
        tweenPoints(de, vers, duree) {
            cancelAnimationFrame(this._ptsRaf);
            const debut = performance.now();
            const pas = (t) => {
                const p = Math.min(1, (t - debut) / duree);
                const k = 1 - Math.pow(1 - p, 3);   // sortie douce
                this.displayedPoints = Math.round(de + (vers - de) * k);
                if (p < 1) this._ptsRaf = requestAnimationFrame(pas);
            };
            this._ptsRaf = requestAnimationFrame(pas);
        },

        // Son des points : deux notes qui montent, plus une harmonique brillante
        playPointsSound() {
            try {
                if (!this._shockwaveCtx) {
                    this._shockwaveCtx = new (window.AudioContext || window.webkitAudioContext)();
                }
                const ctx = this._shockwaveCtx;
                if (ctx.state === 'suspended') ctx.resume();
                const t = ctx.currentTime;

                [[880, 0], [1320, 0.075], [1760, 0.15]].forEach(([freq, retard], i) => {
                    const o = ctx.createOscillator();
                    const g = ctx.createGain();
                    o.type = i === 2 ? 'triangle' : 'sine';
                    o.frequency.setValueAtTime(freq, t + retard);
                    g.gain.setValueAtTime(0, t + retard);
                    g.gain.linearRampToValueAtTime(i === 2 ? 0.035 : 0.06, t + retard + 0.012);
                    g.gain.exponentialRampToValueAtTime(0.001, t + retard + 0.3);
                    o.connect(g).connect(ctx.destination);
                    o.start(t + retard); o.stop(t + retard + 0.3);
                });
            } catch (e) {
                console.warn('Son de points indisponible:', e);
            }
        },

        // 💔 Perte d'une vie : le cœur éclate, une onde part et des éclats se dispersent.
        // Les décors vivent sur <body> : le HUD est repatché par Vue au même instant.
        playLifeLostEffect(rang) {
            this.playLifeLostSound();

            const coeur = document.querySelectorAll('.v2q-lives i')[rang - 1];
            if (!coeur) return;
            const r = coeur.getBoundingClientRect();
            const cx = r.left + r.width / 2;
            const cy = r.top + r.height / 2;

            const onde = document.createElement('div');
            onde.className = 'v2q-hp-wave';
            onde.style.cssText = `left:${cx}px;top:${cy}px;`;
            document.body.appendChild(onde);
            setTimeout(() => onde.remove(), 700);

            for (let i = 0; i < 12; i++) {
                const angle = (Math.PI * 2 * i) / 12 + Math.random() * 0.5;
                const dist = 26 + Math.random() * 34;
                const eclat = document.createElement('div');
                eclat.className = 'v2q-hp-shard';
                eclat.style.cssText = `left:${cx}px;top:${cy}px;` +
                    `--dx:${Math.cos(angle) * dist}px;--dy:${Math.sin(angle) * dist}px;--rot:${angle}rad;` +
                    `animation-delay:${(Math.random() * 0.07).toFixed(3)}s;`;
                document.body.appendChild(eclat);
                setTimeout(() => eclat.remove(), 800);
            }
        },

        // Son de casse : un choc sourd, un craquement, et une note qui retombe
        playLifeLostSound() {
            try {
                if (!this._shockwaveCtx) {
                    this._shockwaveCtx = new (window.AudioContext || window.webkitAudioContext)();
                }
                const ctx = this._shockwaveCtx;
                if (ctx.state === 'suspended') ctx.resume();
                const t = ctx.currentTime;

                // Impact grave
                const o1 = ctx.createOscillator();
                const g1 = ctx.createGain();
                o1.type = 'sine';
                o1.frequency.setValueAtTime(190, t);
                o1.frequency.exponentialRampToValueAtTime(55, t + 0.28);
                g1.gain.setValueAtTime(0, t);
                g1.gain.linearRampToValueAtTime(0.14, t + 0.01);
                g1.gain.exponentialRampToValueAtTime(0.001, t + 0.32);
                o1.connect(g1).connect(ctx.destination);
                o1.start(t); o1.stop(t + 0.32);

                // Craquement : bruit blanc court passé en haut du spectre
                const n = ctx.createBufferSource();
                const buf = ctx.createBuffer(1, ctx.sampleRate * 0.18, ctx.sampleRate);
                const data = buf.getChannelData(0);
                for (let i = 0; i < data.length; i++) {
                    data[i] = (Math.random() * 2 - 1) * (1 - i / data.length);
                }
                n.buffer = buf;
                const filtre = ctx.createBiquadFilter();
                filtre.type = 'highpass';
                filtre.frequency.setValueAtTime(1800, t);
                const gn = ctx.createGain();
                gn.gain.setValueAtTime(0.09, t);
                gn.gain.exponentialRampToValueAtTime(0.001, t + 0.18);
                n.connect(filtre).connect(gn).connect(ctx.destination);
                n.start(t); n.stop(t + 0.18);

                // Note qui retombe, pour la couleur
                const o2 = ctx.createOscillator();
                const g2 = ctx.createGain();
                o2.type = 'triangle';
                o2.frequency.setValueAtTime(880, t + 0.02);
                o2.frequency.exponentialRampToValueAtTime(240, t + 0.4);
                g2.gain.setValueAtTime(0, t + 0.02);
                g2.gain.linearRampToValueAtTime(0.05, t + 0.04);
                g2.gain.exponentialRampToValueAtTime(0.001, t + 0.42);
                o2.connect(g2).connect(ctx.destination);
                o2.start(t + 0.02); o2.stop(t + 0.42);
            } catch (e) {
                console.warn('Son de perte de vie indisponible:', e);
            }
        },

        // 🏮 Effet « Sceau ninja » : un sceau doré s'abat sur la réponse choisie,
        // la barre encaisse le choc et un anneau se propage.
        // Les décors sont posés en position fixed sur <body> : Vue repatche la
        // classe du bouton au moment même du clic, tout ce qui vit dedans saute.
        // Le repère gicle, et huit éclats s'en échappent. Tout part de la
        // PASTILLE colorée, c'est-à-dire de l'endroit qu'on vient de toucher —
        // voir le bloc « LE CLIC SUR UNE RÉPONSE » dans home.css pour ce qui
        // était là avant et pourquoi c'est parti.
        jouerClicReponse(bouton) {
            if (!bouton) return;
            const marque = bouton.querySelector('.v2q-mark');
            if (!marque) return;

            // ⚠️ On mesure la pastille À CHAQUE CLIC plutôt que de la calculer :
            // elle rétrécit sur un quiz à six réponses et sur téléphone, et une
            // taille écrite en dur enverrait l'anneau à côté dans ces deux cas.
            const r = marque.getBoundingClientRect();
            const cx = r.left + r.width / 2;
            const cy = r.top + r.height / 2;

            // ⚠️ ON ANNULE D'ABORD CE QUI TOURNE ENCORE SUR LA PASTILLE, et
            // c'est à faire AVANT de lire la teinte juste en dessous : au
            // milieu de son animation, la pastille est à mi-chemin du blanc,
            // et la lire là donnerait un anneau et des éclats délavés — voire
            // presque noirs. Mesuré : une pastille reprise 55 ms après un clic
            // rendait rgb(2, 5, 6) au lieu de son or. Vue refait normalement
            // les boutons à chaque question (le bloc est keyé sur son numéro),
            // mais un départage qui rejoue le même numéro, lui, les réutilise.
            if (marque.getAnimations) marque.getAnimations().forEach(a => a.cancel());

            // ⚠️ La teinte se LIT sur la pastille. Les six couleurs vivent une
            // seule fois, dans `.v2q-mark.m0` à `.m5` ; les recopier ici serait
            // exactement la maladie des défauts écrits deux fois.
            const teinte = getComputedStyle(marque).color;
            const rgb = teinte.match(/\d+/g) || ['255', '215', '0'];
            const avec = (a) => `rgba(${rgb[0]}, ${rgb[1]}, ${rgb[2]}, ${a})`;

            // ⚠️ Joué au Web Animations, jamais par une classe posée sur le
            // bouton : Vue repatche les réponses et l'emporterait en silence.
            //
            // ⚠️ Et l'assouplissement est posé SUR CHAQUE IMAGE, pas dans les
            // options : là, il déformerait la progression D'ENSEMBLE, alors
            // qu'une animation CSS l'applique segment par segment. Avec un
            // rebond (0.2, 1.6, …) la différence ne se rattrape pas.
            if (marque.animate) {
                const courbe = 'cubic-bezier(0.2, 1.6, 0.35, 1)';
                marque.animate([
                    { transform: 'scale(1)', easing: courbe },
                    { transform: 'scale(1.55)', backgroundColor: '#ffffff', color: '#10100a', offset: 0.22, easing: courbe },
                    { transform: 'scale(0.96)', offset: 0.45, easing: courbe },
                    { transform: 'scale(1)' },
                ], { duration: 460 });
            }

            const calques = [];
            const anneau = document.createElement('div');
            anneau.className = 'v2q-anneau-mark';
            anneau.style.cssText = `left:${cx}px;top:${cy}px;width:${r.width}px;height:${r.height}px;`
                + `--c:${avec(0.92)};--lueur:${avec(0.6)};`;
            document.body.appendChild(anneau);
            calques.push(anneau);

            // Huit éclats, dispersés d'un cran au hasard : à angles réguliers
            // ils dessinent une étoile, et l'on voit la figure au lieu de
            // l'impact.
            for (let i = 0; i < 8; i++) {
                const e = document.createElement('div');
                e.className = 'v2q-eclat';
                e.style.cssText = `left:${cx}px;top:${cy}px;`
                    + `--a:${(i / 8) * 360 + (Math.random() * 26 - 13)}deg;`
                    + `--d:${Math.round(22 + Math.random() * 28)}px;`
                    + `--c:${teinte};--lueur:${avec(0.7)};`
                    + `animation-delay:${Math.round(Math.random() * 35)}ms;`;
                document.body.appendChild(e);
                calques.push(e);
            }

            // 520 ms d'anneau + 35 ms de retard possible, on laisse de la marge.
            setTimeout(() => calques.forEach(n => n.remove()), 640);
        },

        // Les calques s'effacent seuls en 640 ms ; ce ménage est pour la
        // question qui change AVANT, sans quoi ils se poseraient sur la
        // suivante. Appelé à la fin du temps, au changement de question et à
        // la sortie de partie.
        nettoyerClicReponse() {
            document.querySelectorAll('.v2q-anneau-mark, .v2q-eclat').forEach(n => n.remove());
        },

        // 💥 Son "Shockwave 3D" — généré via Web Audio API (pas de fichier MP3)
        playShockwaveSound() {
            try {
                if (!this._shockwaveCtx) {
                    this._shockwaveCtx = new (window.AudioContext || window.webkitAudioContext)();
                }
                const ctx = this._shockwaveCtx;
                if (ctx.state === 'suspended') ctx.resume();
                const t = ctx.currentTime;

                // 🧚 Fairy chime - 2 notes décalées + shimmer aigu

                // Note 1 haute (ping principal)
                const o1 = ctx.createOscillator();
                const g1 = ctx.createGain();
                o1.type = 'sine';
                o1.frequency.setValueAtTime(4400, t);
                g1.gain.setValueAtTime(0, t);
                g1.gain.linearRampToValueAtTime(0.08, t + 0.005);
                g1.gain.exponentialRampToValueAtTime(0.001, t + 0.35);
                o1.connect(g1).connect(ctx.destination);
                o1.start(t); o1.stop(t + 0.35);

                // Note 2 un peu plus basse, légèrement décalée
                const o2 = ctx.createOscillator();
                const g2 = ctx.createGain();
                o2.type = 'sine';
                o2.frequency.setValueAtTime(3300, t + 0.03);
                g2.gain.setValueAtTime(0, t + 0.03);
                g2.gain.linearRampToValueAtTime(0.07, t + 0.04);
                g2.gain.exponentialRampToValueAtTime(0.001, t + 0.4);
                o2.connect(g2).connect(ctx.destination);
                o2.start(t + 0.03); o2.stop(t + 0.4);

                // Harmonique haute shimmer
                const o3 = ctx.createOscillator();
                const g3 = ctx.createGain();
                o3.type = 'triangle';
                o3.frequency.setValueAtTime(8800, t + 0.01);
                g3.gain.setValueAtTime(0, t + 0.01);
                g3.gain.linearRampToValueAtTime(0.025, t + 0.02);
                g3.gain.exponentialRampToValueAtTime(0.001, t + 0.25);
                o3.connect(g3).connect(ctx.destination);
                o3.start(t + 0.01); o3.stop(t + 0.25);
            } catch(e) {
                console.warn('Fairy chime sound failed:', e);
            }
        },

        startTimer(initialTime = null) {
            // Arrêter tout timer existant d'abord
            this.stopTimer();

            // Utiliser le temps passé en paramètre ou gameTime par défaut
            const remainingTime = initialTime !== null ? initialTime : this.gameTime;
            const totalTime = this.gameTime; // Temps total de la question (pour calculer le %)
            
            this.timeRemaining = remainingTime;
            // Calculer la progression initiale basée sur le temps restant vs temps total
            this.timerProgress = (remainingTime / totalTime) * 100;
            this.timerWarning = remainingTime <= 3;

            // 🆕 Animation fluide avec requestAnimationFrame
            const startTime = Date.now();
            const duration = remainingTime * 1000; // Durée restante en ms

            const animate = () => {
                const elapsed = Date.now() - startTime;
                const remaining = Math.max(0, duration - elapsed);

                // Calculer la progression basée sur le temps TOTAL (pas la durée restante)
                const remainingSeconds = remaining / 1000;
                this.timerProgress = (remainingSeconds / totalTime) * 100;
                this.timeRemaining = Math.ceil(remainingSeconds);
                
                // Warning basé sur le temps réel en ms
                this.timerWarning = remaining <= 3000;

                if (remaining > 0 && this.timerAnimationId) {
                    this.timerAnimationId = requestAnimationFrame(animate);
                } else {
                    this.timerProgress = 0;
                    this.timeRemaining = 0;
                    this.timerWarning = true;
                    this.timerAnimationId = null;
                }
            };

            this.timerAnimationId = requestAnimationFrame(animate);
        },

        stopTimer() {
            if (this.timerAnimationId) {
                cancelAnimationFrame(this.timerAnimationId);
                this.timerAnimationId = null;
            }
            // Garder aussi pour compatibilité si ancien code utilisé
            if (this.timerInterval) {
                clearInterval(this.timerInterval);
                this.timerInterval = null;
            }
        },



        // ========== Game Over ==========
        backToHome() {
            // ⚠️ PREVENIR LE SERVEUR AVANT tout le reste.
            //
            // « quitterSalonLocalement » ne nettoie que l ecran : un invite qui
            // revenait a l accueil disparaissait de sa propre vue mais restait
            // dans « gameState.players ». Sa socket tient — il est sur l accueil
            // du meme site —, donc rien ne le retirait. L hote voyait un joueur
            // de plus dans son salon et pouvait lancer une manche en l attendant :
            // a BombAnime la bombe passait a un absent et le tour s ecoulait tout
            // seul a chaque tour de table.
            //
            // L hote, lui, referme son salon plus bas : il n a rien a annoncer.
            if (!this.isHost && this.hasJoined && this.socket) {
                this.socket.emit('leave-lobby', { playerId: this.playerId, username: this.username });
            }
            this.gameInProgress = false;
            this.gameEnded = false;
            this.currentQuestion = null;
            this.playerLives = 3;
            this.hasJoined = false;
            this.showResults = false;
            this.playerPoints = 0;

            // Reset le système de combo
            this.resetComboSystem();

            localStorage.removeItem('hasJoinedLobby');
            localStorage.removeItem('lobbyPlayerId');

            // 🆕 v2 : on quitte le salon et on revient à l'accueil
            // L'hôte referme aussi le salon côté serveur : sinon il restait ouvert
            // sans personne dedans, et bloquait la création de la suivante.
            // Le jeton se lit avant le ménage : quitterSalonLocalement l'efface,
            // et /admin/toggle-game sans jeton n'est plus une fermeture mais une
            // ouverture — chaque retour d'hôte laissait un salon fantôme derrière.
            const etaitHote = this.isHost;
            const jetonHote = this.hostToken;
            this.joinCode = '';
            this.quitterSalonLocalement();

            if (etaitHote && jetonHote) {
                fetch('/admin/toggle-game', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json', 'X-Host-Token': jetonHote },
                    body: JSON.stringify({}),
                }).catch(() => { /* le serveur diffuse game-deactivated de toute façon */ })
                  .finally(() => this.refreshGameState());
            } else {
                this.refreshGameState();
            }
        },

        // Relire l etat du salon aupres du serveur
        async refreshGameState() {
            try {
                const response = await this.fetchEtatSalon();
                const state = await response.json();

                this.isGameActive = state.isActive;
                this.playerCount = state.playerCount;
                this.gameMode = state.mode || 'lives';
                this.gameLives = state.lives || 3;
                this.gameTime = state.questionTime || 10;
                
                // 🔥 FIX: Synchroniser le lobbyMode depuis le serveur
                if (state.isActive && state.lobbyMode) {
                    this.lobbyMode = state.lobbyMode;
                }
                // 🎮 Synchroniser bonusEnabled
                if (state.bonusEnabled !== undefined) {
                    this.bonusEnabled = state.bonusEnabled;
                }

                console.log(`🔄 État rafraîchi: ${this.playerCount} joueurs dans le lobby`);
            } catch (error) {
                console.error('Erreur refresh état:', error);
            }
        },

        formatDuration(seconds) {
            const mins = Math.floor(seconds / 60);
            const secs = seconds % 60;
            return `${mins}:${secs.toString().padStart(2, '0')}`;
        },
        
        // 💥 CRACK - Injection des fissures bord-à-bord
        injectCrackOverlay(hex) {
            if (hex.querySelector('.crack-overlay')) return;
            const o = document.createElement('div'); o.className = 'crack-overlay';
            o.innerHTML = `<svg viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg">
                <polyline class="crack-line" points="17,18 28,28 38,40 50,50 60,62 68,74 76,86" stroke-width="1.6"/>
                <polyline class="crack-line" points="83,18 70,26 58,34 46,40 30,46 3,50" stroke-width="1.5"/>
                <polyline class="crack-line" points="97,45 82,48 68,54 56,62 44,74 31,88" stroke-width="1.4"/>
                <polyline class="crack-line" points="38,40 46,36 58,34" stroke-width="1"/>
            </svg>`;
            const v = document.createElement('div'); v.className = 'crack-vignette';
            const f = document.createElement('div'); f.className = 'crack-flash';
            hex.appendChild(v); hex.appendChild(o); hex.appendChild(f);
            [{l:'38%',t:'40%',tx:'-5px',ty:'-12px',d:'0.3s'},{l:'58%',t:'34%',tx:'4px',ty:'-13px',d:'0.8s'},
             {l:'68%',t:'54%',tx:'5px',ty:'-11px',d:'1.1s'},{l:'30%',t:'46%',tx:'-4px',ty:'-14px',d:'0.5s'}
            ].forEach(e => { const el = document.createElement('div'); el.className = 'crack-ember';
                el.style.cssText = `left:${e.l};top:${e.t};--tx:${e.tx};--ty:${e.ty};--d:${e.d}`; hex.appendChild(el); });
        },
        // 💀 SHATTER - Injection des fragments
        injectShatterEffect(hex) {
            if (hex.querySelector('.shatter-container')) return;
            const c = document.createElement('div'); c.className = 'shatter-container';
            // Les fragments étaient posés à 35 px du bord, soit le centre d'un
            // hexagone de 70 px — la seule taille qu'il ait jamais eue. Depuis
            // qu'elle varie avec le nombre de joueurs, la gerbe partait du coin.
            const echelle = (hex.offsetWidth || 70) / 70;
            for (let i = 0; i < 14; i++) {
                const s = document.createElement('div'); s.className = 'shatter-shard';
                const a = (Math.PI*2*i)/14+(Math.random()-0.5)*0.4, d = (10+Math.random()*20)*echelle;
                const fd = (40+Math.random()*60)*echelle, sx = Math.cos(a)*fd, sy = Math.sin(a)*fd;
                const lg = (8+Math.random()*12)*echelle, ht = (5+Math.random()*10)*echelle;
                s.style.cssText = `left:calc(50% + ${(Math.cos(a)*d).toFixed(1)}px);top:calc(50% + ${(Math.sin(a)*d).toFixed(1)}px);`+
                    `margin-left:${(-lg/2).toFixed(1)}px;margin-top:${(-ht/2).toFixed(1)}px;width:${lg.toFixed(1)}px;height:${ht.toFixed(1)}px;`+
                    `clip-path:polygon(${Math.random()*30}% ${Math.random()*20}%,${60+Math.random()*40}% ${Math.random()*30}%,${70+Math.random()*30}% ${60+Math.random()*40}%,${Math.random()*40}% ${70+Math.random()*30}%);`+
                    `--sx:${sx}px;--sy:${sy}px;--sr:${(Math.random()-0.5)*180}deg;--sd:${(i*0.02).toFixed(2)}s;--dur:${(0.8+Math.random()*0.6).toFixed(2)}s;`+
                    `background:linear-gradient(${Math.random()*360}deg,rgba(${~~(30+Math.random()*20)},${~~(20+Math.random()*15)},${~~(40+Math.random()*20)},0.9),rgba(${~~(50+Math.random()*30)},${~~(25+Math.random()*15)},${~~(30+Math.random()*20)},0.7));`;
                c.appendChild(s);
            }
            const f = document.createElement('div'); f.className = 'shatter-flash';
            const r1 = document.createElement('div'); r1.className = 'shatter-ring'; r1.style.cssText = '--rd:0s';
            const r2 = document.createElement('div'); r2.className = 'shatter-ring'; r2.style.cssText = '--rd:0.15s';
            hex.appendChild(c); hex.appendChild(f); hex.appendChild(r1); hex.appendChild(r2);
            [{l:'25%',t:'35%',dx:'-20px',dy:'-30px',dd:'0.3s'},{l:'50%',t:'15%',dx:'8px',dy:'-40px',dd:'0.4s'},
             {l:'70%',t:'45%',dx:'25px',dy:'-20px',dd:'0.2s'},{l:'35%',t:'65%',dx:'-15px',dy:'20px',dd:'0.5s'},
             {l:'60%',t:'55%',dx:'-6px',dy:'-35px',dd:'0.45s'}
            ].forEach(d => { const el = document.createElement('div'); el.className = 'shatter-debris';
                el.style.cssText = `left:${d.l};top:${d.t};--dx:${d.dx};--dy:${d.dy};--dd:${d.dd}`; hex.appendChild(el); });
        },
        // 🔄 Mise à jour effets crack/shatter - vérifie le DOM, pas les classes
        updateBombanimeEffects() {
            if (!this.bombanime.active) return;
            // 🎴 Papier : ses fissures à elle, tracées sur le portrait carré.
            if (this.bombPapier) { this.$nextTick(() => this.bpFentes()); return; }
            this.$nextTick(() => {
                this.bombanime.playersData.forEach(p => {
                    const slot = document.querySelector(`.bombanime-player-slot[data-player-id="${p.playerId}"]`);
                    if (!slot) return;
                    const hex = slot.querySelector('.player-hex');
                    if (!hex) return;
                    
                    if (p.lives === 1) {
                        // Toujours vérifier si le DOM existe (Vue peut le détruire au re-render)
                        const isNew = !hex.querySelector('.crack-overlay');
                        this.injectCrackOverlay(hex); // No-op si déjà présent
                        slot.classList.add('cracked');
                        if (isNew) {
                            slot.classList.add('crack-flash-active');
                            setTimeout(() => slot.classList.remove('crack-flash-active'), 400);
                        }
                    } else if (p.lives > 1) {
                        slot.classList.remove('cracked', 'crack-flash-active');
                        hex.querySelectorAll('.crack-overlay,.crack-vignette,.crack-flash,.crack-ember').forEach(e => e.remove());
                    }
                    
                    if (p.lives === 0) {
                        slot.classList.remove('cracked', 'crack-flash-active');
                        hex.querySelectorAll('.crack-overlay,.crack-vignette,.crack-flash,.crack-ember').forEach(e => e.remove());
                        const isNewShatter = !hex.querySelector('.shatter-container');
                        this.injectShatterEffect(hex); // No-op si déjà présent
                        slot.classList.add('shattering');
                        if (isNewShatter) {
                            slot.dataset.shattered = 'true';
                        }
                    }
                });
            });
        },
        // 🧹 Nettoyage effets
        cleanupBombanimeEffects() {
            document.querySelectorAll('.bombanime-player-slot').forEach(slot => {
                slot.classList.remove('cracked', 'shattering', 'crack-flash-active');
                delete slot.dataset.shattered;
                const hex = slot.querySelector('.player-hex');
                if (hex) hex.querySelectorAll('.crack-overlay,.crack-vignette,.crack-flash,.crack-ember,.shatter-container,.shatter-flash,.shatter-ring,.shatter-debris').forEach(e => e.remove());
            });
        },
        
        // Retour au menu principal après fin de partie BombAnime
        // Quitter une partie de BombAnime : même geste que le « Retour » du quiz.
        // Elle nettoyait l'écran mais laissait le salon ouvert derrière l'hôte,
        // qui bloquait ensuite la création du suivant.
        returnToLobby() {
            this.revenirAuSalonBomb();
            this.backToHome();
        },


        loadTheme() {
            const savedTheme = localStorage.getItem('theme') || 'dark';
            this.isDark = savedTheme === 'dark';
            document.body.classList.toggle('light-theme', !this.isDark);
        },

        // ========== Particles.js ==========
        initParticles() {
            const particleColor = this.isDark ? '#FFD700' : '#FF8C00';

            particlesJS('particles-js', {
                particles: {
                    number: { value: 50, density: { enable: true, value_area: 800 } }, // 🆕 +20 lucioles
                    color: { value: ['#FFD700', '#FFA500', '#FF8C00'] },
                    shape: { type: 'circle' },
                    opacity: {
                        value: 0.5, // 🆕 Augmenté de 0.5 à 0.7
                        random: true,
                        anim: { enable: true, speed: 0.8, opacity_min: 0.3, sync: false } // 🆕 Min à 0.3 au lieu de 0.1
                    },
                    size: {
                        value: 3, // 🆕 Augmenté de 3 à 4
                        random: true,
                        anim: { enable: true, speed: 2, size_min: 1, sync: false } // 🆕 Min à 1 au lieu de 0.5
                    },
                    line_linked: { enable: false },
                    move: {
                        enable: true,
                        speed: 0.8, // 🆕 Augmenté de 0.5 à 0.8 (plus vivant)
                        direction: 'none',
                        random: true,
                        straight: false,
                        out_mode: 'bounce'
                    }
                },
                interactivity: {
                    detect_on: 'canvas',
                    events: {
                        onhover: { enable: true, mode: 'repulse' },
                        onclick: { enable: false }
                    },
                    modes: {
                        repulse: { distance: 120, duration: 0.4 } // 🆕 Distance augmentée
                    }
                },
                retina_detect: true
            });
        },

        // ========== Notifications ==========
        // Neutralisée depuis la v1, elle n'écrivait plus que dans la console :
        // vingt-six appels ne donnaient donc aucun retour au joueur.
        // « discret » : sans cadre ni fond, à la même place. Pour ce qui n'est pas
        // un incident mais une explication — le salon qu'on referme, par exemple.
        showNotification(message, type = 'info', discret = false) {
            if (!message) return;
            const n = { id: ++this._notifSeq, message, type, discret };
            this.notifs.push(n);
            // Trois à l'écran au plus : au-delà, les plus anciens cèdent la place
            if (this.notifs.length > 3) this.notifs.shift();
            setTimeout(() => {
                const i = this.notifs.indexOf(n);
                if (i !== -1) this.notifs.splice(i, 1);
            }, 3200);
        },





        // Passage de palier. La jauge est un enfant du panel, recréé à chaque question :
        // toute manipulation directe du DOM serait perdue. Tout passe donc par l'état.
        // C'est ce qui bloquait la jauge : l'ancienne version cherchait .combo-bar-fill,
        // ne le trouvait plus, et sortait sans jamais relâcher isLevelingUp.
        animateLevelUp() {
            clearTimeout(this._comboT1);
            clearTimeout(this._comboT2);
            clearTimeout(this._comboT3);

            this.isLevelingUp = true;
            this.comboPhase = 'up';          // la jauge finit sa montée
            this.spawnParticles();

            this._comboT1 = setTimeout(() => {
                this.comboPhase = 'flush';   // elle s'efface, pleine
                this._comboT2 = setTimeout(() => {
                    this.comboPhase = 'reset';   // vidée d'un coup, encore invisible
                    this._comboT3 = setTimeout(() => {
                        this.comboPhase = '';    // et repart de la progression réelle
                        this.isLevelingUp = false;
                    }, 60);
                }, 450);
            }, 500);
        },

        spawnParticles() {
            const container = document.querySelector('.combo-particles-external');
            if (!container) return;

            // La jauge est horizontale : les particules jaillissent de la portion remplie
            const remplissage = this.comboBarHeight;

            for (let i = 0; i < 40; i++) {
                const particle = document.createElement('div');
                particle.className = 'particle';

                // Réparties sur la longueur déjà acquise
                particle.style.left = `${Math.random() * remplissage}%`;
                particle.style.bottom = '0';

                // Dérive horizontale
                const drift = (Math.random() - 0.5) * 60;
                particle.style.setProperty('--drift', `${drift}px`);

                // Délai aléatoire
                particle.style.animationDelay = `${Math.random() * 0.4}s`;

                container.appendChild(particle);

                // Supprimer après animation
                setTimeout(() => particle.remove(), 2000);
            }
        },


        closeBonusModal() {
            this.showBonusModal = false;
        },

        canUseBonus() {
            return this.currentQuestion &&
                !this.hasAnswered &&
                this.gameInProgress &&
                !this.showResults &&
                this.timeRemaining > 0 &&
                (this.gameMode === 'points' || this.playerLives > 0);
        },

        // 🔥 REFONTE: Utiliser bonusInventory
        useBonus(bonusType) {
            console.log(`🎮 useBonus appelé avec: ${bonusType}`);

            if (!this.bonusInventory[bonusType] || this.bonusInventory[bonusType] <= 0) {
                console.log('⚠️ Bonus non disponible');
                return;
            }

            // Un 50/50 quand il ne reste qu une réponse ne masquerait rien : on
            // refuse plutôt que de le consommer. Arrive après deux 50/50 sur une
            // question à quatre réponses, ou après un joker.
            if (bonusType === '5050' && this.currentQuestion) {
                const restant = this.currentQuestion.answers.length - this.reponsesMasquees.length;
                if (restant < 2) {
                    this.jetonRefuse = bonusType;
                    clearTimeout(this._jetonRefuseT);
                    this._jetonRefuseT = setTimeout(() => { this.jetonRefuse = null; }, 400);
                    return;
                }
            }

            // Envoyer au serveur
            this.socket.emit('use-bonus', { bonusType });

            // Décrémenter localement
            this.bonusInventory[bonusType]--;

            // Appliquer l'effet
            this.applyBonusEffect(bonusType);

            console.log(`✅ Bonus ${bonusType} utilisé. Reste: ${this.bonusInventory[bonusType]}`);
        },

        applyBonusEffect(bonusType) {
            this.activeBonusEffect = bonusType;

            if (bonusType === '5050') {
                this.apply5050();
            } else if (bonusType === 'reveal') {
                this.applyReveal();
            } else if (bonusType === 'shield') {
                this.applyShield();
            } else if (bonusType === 'doublex2') {
                // 🔥 MODIFIER ICI : Ajouter le pulse doré
                console.log('💰 Points x2 activé pour cette question');
                this.marquerJeton('doublex2');
            }
        },

        apply5050() {
            if (!this.currentQuestion) return;

            const correctIndex = this.tempCorrectAnswer;

            if (!correctIndex) {
                console.error('❌ Pas de bonne réponse reçue du serveur');
                return;
            }

            const totalAnswers = this.currentQuestion.answers.length;

            // ⚠️ On part de ce qui RESTE, pas du nombre de réponses. C est ce qui
            // permet d en enchaîner deux sur la même question : chaque 50/50 coupe
            // en deux ce qu on voit encore, et le second finit le travail du
            // premier au lieu de le refaire.
            //
            //   4 réponses → 2 masquées, il en reste 2
            //                → 1 masquée, il en reste 1  (le joker, en deux temps)
            //   6 réponses → 3 masquées, il en reste 3
            //                → 1 masquée, il en reste 2  (3 ne se coupe pas en deux)
            //                → 1 masquée, il en reste 1
            //
            // L arrondi INFÉRIEUR garantit qu on ne touche jamais à la bonne :
            // il y a toujours « reste - 1 » mauvaises, et floor(reste / 2) ne
            // dépasse jamais ce nombre.
            const visibles = [];
            for (let i = 1; i <= totalAnswers; i++) {
                if (!this.reponsesMasquees.includes(i)) visibles.push(i);
            }

            const aMasquer = Math.floor(visibles.length / 2);
            if (aMasquer < 1) return;

            const wrongIndexes = visibles.filter(i => i !== correctIndex);
            const shuffledWrong = [...wrongIndexes].sort(() => 0.5 - Math.random());
            const toHide = shuffledWrong.slice(0, aMasquer);

            // Comptabilisé TOUT DE SUITE : le masquage, lui, attend 100 ms.
            this.reponsesMasquees = this.reponsesMasquees.concat(toHide);

            console.log(`🎯 50/50 — ${visibles.length} visible(s) → ${toHide.length} masquée(s), reste ${visibles.length - toHide.length}`);

            // Appliquer
            setTimeout(() => {
                toHide.forEach(index => {
                    const btn = document.querySelector(`.v2q-answer:nth-child(${index})`);
                    if (btn) {
                        btn.classList.add('bonus-5050-hidden');
                        console.log(`   ✅ Réponse ${index} masquée`);
                    }
                });
            }, 100);
        },


        applyReveal() {
            if (!this.currentQuestion) return;

            // 🔥 UTILISER tempCorrectAnswer (envoyé par le serveur)
            const correctIndex = this.tempCorrectAnswer;

            if (!correctIndex) {
                console.error('❌ Pas de bonne réponse reçue du serveur');
                return;
            }

            const totalAnswers = this.currentQuestion.answers.length;

            console.log(`💡 Bonus Révéler - Bonne réponse: ${correctIndex}`);

            // Le joker nourrit la MÊME liste que le 50/50 : sans ça, un 50/50
            // joué après lui se serait cru devant six réponses intactes.
            for (let i = 1; i <= totalAnswers; i++) {
                if (i !== correctIndex && !this.reponsesMasquees.includes(i)) {
                    this.reponsesMasquees.push(i);
                }
            }

            // Masquer TOUTES les mauvaises réponses
            setTimeout(() => {
                for (let i = 1; i <= totalAnswers; i++) {
                    const btn = document.querySelector(`.v2q-answer:nth-child(${i})`);
                    if (btn) {
                        if (i !== correctIndex) {
                            btn.classList.add('bonus-5050-hidden');
                        }
                    }
                }
            }, 100);

            console.log(`✅ Seule la réponse ${correctIndex} est visible`);
        },

        applyShield() {
            this.marquerJeton('shield');
        },

        // Le bonus actif se signale sur son propre jeton, seul repère qui reste
        marquerJeton(type) {
            this.activeBonusEffect = type;
        },


        resetBonusEffects() {
            // Retirer tous les effets visuels
            document.querySelectorAll('.v2q-answer').forEach(btn => {
                btn.classList.remove('bonus-5050-hidden', 'bonus-revealed');
            });

            // Et la mémoire de ce qui était masqué, sans quoi le 50/50 de la
            // question suivante se croirait déjà à moitié joué.
            this.reponsesMasquees = [];

            // Le jeton allumé s'éteint avec l'effet
            this.activeBonusEffect = null;
        },

        // 🔥 REFONTE: Reset avec bonusInventory
        resetComboSystem() {
            this.comboLevel = 0;
            this.comboProgress = 0;
            this.bonusInventory = { '5050': 0, 'reveal': 0, 'shield': 0, 'doublex2': 0 };
            this.activeBonusEffect = null;
            this.showBonusModal = false;
            this.challenges = []; // 🆕 Reset les défis
            this.showChallengesMobile = false; // 🆕 Fermer le modal défis mobile

            console.log('🔄 Système de combo et défis complètement reset');
        },

        // 🆕 Helper pour obtenir le nom d'un bonus
        getBonusName(bonusType) {
            const names = {
                '5050': '50/50',
                'reveal': 'Joker',
                'shield': 'Bouclier',
                'doublex2': 'Points x2'
            };
            return names[bonusType] || bonusType;
        },

        beforeUnmount() {
            if (this.socket) {
                this.socket.disconnect();
            }
            this.stopTimer();
        },


        // 🔥 REFONTE: Déterminer l'état d'un bonus avec bonusInventory
        getBonusState(bonusType) {
            const count = this.bonusInventory[bonusType] || 0;
            
            if (count > 0) {
                return 'available';
            }

            return 'locked';
        },

        // 🔥 REFONTE: Utiliser un bonus depuis une bandelette
        useBonusStrip(bonusType) {
            if (!this.canUseBonus()) {
                console.log('⚠️ Impossible d\'utiliser un bonus maintenant');
                return;
            }

            if (!this.bonusInventory[bonusType] || this.bonusInventory[bonusType] <= 0) {
                console.log('⚠️ Bonus non disponible');
                return;
            }

            this.showBonusMenu = false;
            this.useBonus(bonusType);

            // 🔥 NOUVEAU: Activer immédiatement l'effet Shield
            if (bonusType === 'shield') {
                this.activeBonusEffect = 'shield';
                console.log('✅ Shield activé, effet appliqué');
            }
        },









        toggleBonusArcMobile() {
            if (!this.canUseBonus()) return;
            this.showBonusArcMobile = !this.showBonusArcMobile;
        },

        closeBonusArcMobile() {
            this.showBonusArcMobile = false;
        },

        // 🔥 REFONTE: Utiliser bonusInventory
        useBonusArcMobile(bonusType) {
            if (!this.canUseBonus() || !this.bonusInventory[bonusType] || this.bonusInventory[bonusType] <= 0) return;
            this.showBonusArcMobile = false;
            this.useBonus(bonusType);
        },

        // 🆕 Particules mobiles après bonne réponse
        spawnParticlesMobile() {
            const container = document.querySelector('.gauge-particles-mobile');
            if (!container) return;

            for (let i = 0; i < 20; i++) {
                const particle = document.createElement('div');
                particle.className = 'gauge-particle-mobile';

                const angle = Math.random() * 360;
                const distance = 30 + Math.random() * 20;
                const x = Math.cos(angle * Math.PI / 180) * distance;
                const y = Math.sin(angle * Math.PI / 180) * distance;

                particle.style.setProperty('--x', `${x}px`);
                particle.style.setProperty('--y', `${y}px`);
                particle.style.left = '50%';
                particle.style.top = '50%';

                container.appendChild(particle);

                setTimeout(() => particle.remove(), 1000);
            }
        },


        initSounds() {
            this.clickSound = new Audio('click.mp3');
            this.clickSound.volume = 0.5;
            
            // 💣 Sons BombAnime (placés dans src)
            this.sounds = {
                bombanimePass: this.createPreloadedSound('slash3.mp3'),
                bombanimeWrong: this.createPreloadedSound('wrong.mp3'),
                bombanimeUsed: this.createPreloadedSound('lock1.mp3'),
                bombanimeExplosion: this.createPreloadedSound('explode.mp3'),
                bombanimePlayerTurn: this.createPreloadedSound('playerturn.mp3'),
                // ⚡ Rush : un son par verdict. Ils sont courts exprès — à un
                // portrait toutes les deux secondes, le moindre traînage
                // se chevaucherait avec le suivant.
                rushJuste: this.createPreloadedSound('pickup.mp3'),
                rushPasse: this.createPreloadedSound('slash3.mp3'),
                rushCasse: this.createPreloadedSound('wrong.mp3'),
                // 🏔️ Ascension : poser une lettre, se tromper, franchir un étage.
                // Poser une lettre, c'est un geste de carte qu'on abat — pas un
                // verrou qui claque, comme l'était le son emprunté à BombAnime.
                ascPose: this.createPreloadedSound('dealing.mp3'),
                ascRate: this.createPreloadedSound('wrong.mp3'),
                // 🧠 L’Œil : se tromper de place n’est pas se tromper de réponse.
                ascOeilRate: this.createPreloadedSound('col-vol-rate.mp3'),
                ascEtage: this.createPreloadedSound('pickup.mp3'),
                ascJuste: this.createPreloadedSound('pickup.mp3'),
                ascTic: this.createPreloadedSound('click.mp3'),
                ascPartir: this.createPreloadedSound('boost.mp3'),
                // 🎴 Collect. Les quatre gestes qui n'appartiennent qu'à lui ont
                // leur propre son, fabriqué pour eux — voir scripts/sons-collect.js.
                // Ce qui venait d'ailleurs s'entendait comme tel : un verrou de quiz
                // pour un scan de cartes, un buzzer d'erreur pour un vol raté — alors
                // qu'un vol échoue près d'une fois sur deux et n'est pas une faute.
                //
                // La donne, la pioche et l'échange gardent « dealing » : ce sont les
                // trois moments où une carte glisse, et le même bruit de carton les
                // relie.
                colDonne: this.createPreloadedSound('dealing.mp3'),
                colPioche: this.createPreloadedSound('dealing.mp3'),
                colEchange: this.createPreloadedSound('dealing.mp3'),
                colVol: this.createPreloadedSound('col-vol.mp3'),
                colVolRate: this.createPreloadedSound('col-vol-rate.mp3'),
                colScan: this.createPreloadedSound('col-scan.mp3'),
                colSet: this.createPreloadedSound('col-set.mp3'),
                colCasse: this.createPreloadedSound('col-casse.mp3'),
                colTour: this.createPreloadedSound('col-tour.mp3'),
                ascPas: this.createPreloadedSound('step.mp3'),
                // ⚖️ Choice : choisir son camp, c'est un DÉPLACEMENT — le même
                // pas que le grimpeur d'Ascension. Rien de neuf à déposer, et
                // le vocabulaire se tient d'un mode à l'autre : ce bruit-là
                // veut dire « quelqu'un bouge » partout sur le site.
                //
                // ⚠️ Un cran plus bas que les autres (0,4 contre 0,5) : il part
                // sur un geste qu'on refait à CHAQUE manche, et un son qui
                // revient toutes les huit secondes s'use plus vite qu'un son
                // d'événement. Et il ne part QUE sur son propre clic — le jouer
                // sur « choice-bouge » le ferait claquer quinze fois d'affilée.
                chxCamp: this.createPreloadedSound('step.mp3', 0.4),
                // L'ampoule : un carillon quand elle est pleine, un éclat
                // quand on la casse.
                ascCharge: this.createPreloadedSound('fusion.mp3'),
                ascJoker: this.createPreloadedSound('bonus1.mp3'),
                // 🕵️ Codanime. ⚠️ LE MODE ÉTAIT MUET : le client appelait
                // `sounds.correct`, `sounds.wrong` et `sounds.eliminated`,
                // trois clefs qui n'ont jamais existé ici. `playSound(undefined)`
                // sort en silence, donc rien ne le signalait — ni erreur en
                // console, ni son. On a joué des parties entières en croyant
                // que les retournements étaient discrets.
                //
                // Ils sont fabriqués pour lui (scripts/sons-codanime.js) parce
                // que le geste n'existe nulle part ailleurs : on ne RÉPOND pas,
                // on RETOURNE une carte dont on ignorait la couleur.
                // ⚠️ Et ils s'entendent EN SALVE, à 1,4 s d'intervalle quand une
                // équipe enchaîne : chacun tient sous une demi-seconde, sinon
                // deux queues se chevauchent au moment le plus tendu du tour.
                codBonne: this.createPreloadedSound('cod-bonne.mp3'),
                codRatee: this.createPreloadedSound('cod-ratee.mp3'),
                // L'assassin a le SIEN : perdre sur-le-champ et perdre la main
                // ne se racontent pas pareil.
                // ⚠️ 0,9 ET NON 0,55, et le son lui-même a été refait. Il
                // était à peu près inaudible sur téléphone : tout son
                // contenu passait sous 420 Hz, c'est-à-dire sous ce qu'un
                // haut-parleur de téléphone sait reproduire. Mesuré après
                // un passe-haut à 500 Hz, il arrivait 19 dB SOUS le son
                // d'une carte trouvée — pour le seul moment du mode où
                // l'on perd la partie. Les joueurs croyaient qu'il n'y
                // avait pas de son. Voir `scripts/sons-codanime.js`.
                codAssassin: this.createPreloadedSound('cod-assassin.mp3', 0.9),
            };
            
            // 💣 Son tictac en boucle (instance unique, pas cloné)
            this.tictacSound = new Audio('tictac.mp3');
            this.tictacSound.loop = true;
            this.tictacSound.volume = 0.3;
            this.tictacSound.preload = 'auto';
            this.tictacSound.load();
        },
        
        // Créer un son préchargé pour réduire la latence
        createPreloadedSound(src, volume = 0.5) {
            const sound = new Audio(src);
            sound.volume = volume;
            sound.preload = 'auto';
            // Forcer le chargement en mémoire
            sound.load();
            return sound;
        },

        playSound(sound) {
            if (!sound || this.soundMuted) return;
            
            // Cloner un <audio> ne copie pas le son déjà décodé : le clone doit
            // le recharger, ce qui sur téléphone se paie en centaines de
            // millisecondes. Le bruit arrivait donc bien après le geste, alors
            // que l'effet visuel partait tout de suite. On garde maintenant
            // quelques exemplaires prêts par son — l'original en tête, déjà
            // chargé — et l'on joue le premier qui ne sert pas. Les clones ne
            // sont fabriqués qu'à la première superposition, et resservent.
            if (!this._voix) this._voix = new Map();
            let voix = this._voix.get(sound);
            if (!voix) {
                voix = [sound];
                this._voix.set(sound, voix);
            }

            let libre = voix.find(a => a.paused || a.ended);
            if (!libre) {
                // Tous occupés : on en ajoute un, jusqu'à quatre. Au-delà on
                // reprend le plus ancien — quatre bruits ensemble, c'est déjà
                // plus que ce qu'on distingue.
                if (voix.length < 4) {
                    libre = sound.cloneNode();
                    libre.preload = 'auto';
                    libre.load();
                    voix.push(libre);
                } else {
                    libre = voix[0];
                }
            }

            const maxVol = this.lobbyMode === 'bombanime' ? 0.45 : 0.7;
            libre.volume = (this.soundVolume / 100) * maxVol;
            try { libre.currentTime = 0; } catch (e) { /* pas encore chargé */ }
            libre.play().catch(e => console.log('Audio blocked:', e));
        },
        
        // Un portrait pèse deux cents kilo-octets : sur téléphone, les vingt-quatre
        // d'une grille n'arrivent pas ensemble et les cartes semblaient se
        // fabriquer une à une. Chacune se découvre donc en fondu dès qu'elle est
        // là, ce qui donne une arrivée au lieu d'une apparition sèche.
        imageVue(e) {
            if (e && e.target) e.target.classList.add('vue');
        },

        toggleSound() {
            this.soundMuted = !this.soundMuted;
            localStorage.setItem('soundMuted', this.soundMuted);
            // 🔊 Muter/démuter le tictac en cours
            if (this.tictacSound) {
                if (this.soundMuted) {
                    this.tictacSound.pause();
                } else if (this.bombanime.active && this.bombanime.timeRemaining > 0) {
                    this.startBombTicking();
                }
            }
        },
        
        setSoundVolume(value) {
            this.soundVolume = parseInt(value);
            localStorage.setItem('soundVolume', this.soundVolume);
        },
        
        // 📱 Gestion du responsive
        // ── Les « ! » d'aide, hors du panneau ──
        // Le panneau des réglages et son corps coupent tous deux ce qui dépasse
        // (« overflow: hidden » et « overflow-y: auto ») : rien ne peut en sortir
        // par la droite. Seul « position: fixed » y échappe, aucun ancêtre ne
        // portant de « transform » — mais il faut alors placer chaque icône à la
        // main, en face de sa ligne. C'est le prix d'une icône réellement dehors.
        // Les icônes sont posées sur la fenêtre, la ligne qu'elles désignent vit
        // dans la page : tout ce qui déplace l'une sans l'autre les décale —
        // l'ouverture animée du panneau, un défilement, une police qui finit de
        // charger, un redimensionnement. Plutôt que de rattraper chaque cas, on
        // les recale à chaque image tant qu'elles sont à l'écran. Deux mesures
        // par image sur un écran d'attente ne coûtent rien.
        suivreInfosReglages() {
            if (this._suiviInfos) return;
            const pas = () => {
                if (!this.placerInfosReglages()) {   // plus d'icône : on s'arrête
                    this._suiviInfos = null;
                    return;
                }
                this._suiviInfos = requestAnimationFrame(pas);
            };
            this._suiviInfos = requestAnimationFrame(pas);
        },

        placerInfosReglages() {
            const icones = document.querySelectorAll('.v2-set-info[data-pour]');
            if (!icones.length) return false;

            // Le salon est le repère : « position: fixed » se laissait piéger par
            // le « transform » que l'animation d'entrée pose sur la grille — un
            // ancêtre transformé devient le bloc conteneur d'un descendant fixé,
            // et les coordonnées de fenêtre ne veulent alors plus rien dire.
            // Les icônes vivent donc hors de cette grille, calées sur le salon,
            // qui est lui-même « fixed » et ne bouge jamais.
            const salon = document.querySelector('.v2-room');
            if (!salon) return false;
            const s = salon.getBoundingClientRect();

            for (const icone of icones) {
                const ligne = document.querySelector(
                    '.v2-set[data-info="' + icone.dataset.pour + '"]');
                if (!ligne) continue;
                const r = ligne.getBoundingClientRect();
                if (!r.height) continue;

                // Le corps défile : une ligne sortie de sa zone ne doit pas
                // laisser son icône flotter devant le reste de la page.
                const corps = ligne.closest('.v2-settings-body');
                const c = corps ? corps.getBoundingClientRect() : null;
                const dedans = !c || (r.top >= c.top - 2 && r.bottom <= c.bottom + 2);

                icone.style.visibility = dedans ? 'visible' : 'hidden';
                // Coordonnées relatives au salon, et non à la fenêtre : c'est lui
                // qui défile, donc l'icône suit son contenu d'elle-même.
                icone.style.top = (r.top - s.top + salon.scrollTop + r.height / 2) + 'px';
                icone.style.left = (r.right - s.left + salon.scrollLeft + 24) + 'px';
            }
            return true;
        },

        // ═══════════════════════════════════════════════════════════════
        // 🎴 BOMBANIME — LA PEAU PAPIER (portée du banc /prototypes/bomb-papier)
        // ═══════════════════════════════════════════════════════════════
        basculerThemeBomb() {
            this.bombTheme = this.bombTheme === 'nuit' ? 'papier' : 'nuit';
            try { localStorage.setItem('sm-bomb-theme', this.bombTheme); } catch (e) { /* navigation privée */ }
        },

        // La disposition : la région libre entre les panneaux, puis le contour
        // le plus grand où AUCUNE unité ne touche sa voisine ni la bombe. Tout
        // se calcule ici, sans mesurer le DOM : les panneaux ont des tailles
        // connues (la feuille Papier les fixe sur --bp-pan).
        bpDisposer() {
            if (!this.bombPapier) return;
            const W = window.innerWidth, H = window.innerHeight;
            const etroit = W < 760;
            const borne = (a, b, v) => Math.max(a, Math.min(b, v));
            let reg, pan = 0, pz = 1;
            // L ÉCHELLE DE L ÉCRAN (7 déc.) : les plafonds en pixels (portraits à
            // 124, bombe à 96, panneaux à 270) étaient réglés sur un Full HD. En
            // 2560 × 1440 tout plafonnait et la scène paraissait vide ; ils
            // suivent maintenant la taille de la fenêtre, jamais en dessous d un.
            const ech = Math.max(1, Math.min(1.6, W / 1920, H / 960));
            const n = Math.max(1, this.bombanime.playersData.length);
            if (etroit) {
                // 70 en haut : la barre des deux boutons ; en bas, la saisie.
                reg = { x: 6, y: 70, w: W - 12, h: H - 70 - (22 + 50 + 18) };
            } else {
                pan = Math.round(borne(200, 270, W * .16));
                // Les deux panneaux rapetissent quand le cercle se remplit : à
                // douze joueurs, ils touchaient presque les portraits. Un zoom
                // (pas un transform, déjà pris par l entrée en scène), et la
                // place qu ils libèrent revient au cercle.
                pz = (n >= 13 ? .78 : n >= 10 ? .85 : n >= 8 ? .92 : 1) * ech;
                const occupe = (24 + pan) * pz;
                // 36 en haut : les cœurs dépassent au-dessus du portrait.
                // La saisie suit l échelle de l écran (58 px en Full HD) : sa réserve aussi.
                reg = { x: occupe + 26, y: 36, w: W - 2 * (occupe + 26), h: H - 36 - (26 + 58 * ech + 22) };
            }
            const cx = reg.x + reg.w / 2, cy = reg.y + reg.h / 2;
            // La bombe garde sa taille d origine jusqu à quatre joueurs, puis
            // rapetisse à mesure que le cercle se remplit (7 déc. — un premier
            // essai la grossissait à peu de joueurs : énorme à deux).
            const grosse = n <= 4 ? 1 : n <= 6 ? .94 : n <= 9 ? .88 : .82;
            // B est le diamètre du corps, en pixels ; 5 de moins partout (7 déc.).
            const B = borne(46, 96 * ech, Math.min(reg.w, reg.h) * .17) * grosse * (etroit ? .85 : 1) - 5;
            const rBombe = B * 1.25;
            const avMax = etroit ? 74 : Math.min(124 * ech, reg.h * .2);
            const dims = av => {
                // Dès huit joueurs, le pseudo prend 3 px (7 déc.) : les portraits ont
                // rapetissé, et à leur échelle le nom devenait illisible.
                // ⚠️ Sauf sur téléphone dès dix : là c est la largeur du pseudo qui
                // borne tout, et il garde sa taille ; l unité s y rétrécit à av + 28.
                const fn = borne(9, 15 * ech, av * .145) + (n >= 8 && !(etroit && n >= 10) ? 3 : 0), fb = borne(10, 19 * ech, av * .18) + (n >= 11 && !etroit ? 2.5 : 0);
                return { w: etroit && n >= 10 ? Math.max(av * 1.3, av + 28) : Math.max(av * 1.6, av + (etroit && n === 9 ? 30 : 44)), h: av + 8 + (fn * 1.3 + 10) + (fb * 1.3 + 16 + 20) + 4, fn, fb };
            };
            let pose = null;
            essais: for (let s = 1; s >= .28; s -= .02) {
                // L ellipse d abord, puis des formes plus carrées (super-ellipse)
                // qui vont chercher les coins de la région.
                // Sur téléphone, deux formes plus carrées encore : l écran est un
                // couloir, et dès neuf joueurs seuls ses coins laissent de la place.
                for (const p of etroit ? [2, 2.6, 3.4, 4.5, 6] : [2, 2.6, 3.4]) {
                    // Neuf pixels de moins que la place ne le permet, et le cercle resserré
                    // de 4 % : les joueurs se rapprochent de la bombe (7 déc.).
                    // Et 2,5 px de moins par joueur au-delà de quatre (7 déc.) : à huit ou
                    // douze, les portraits frôlaient la saisie, l alphabet et les défis.
                    // Le cercle, lui, se cale sur la taille d AVANT la réduction : sinon il
                    // s élargirait d autant et la place gagnée ne deviendrait pas de l air.
                    // ⚠️ Sur téléphone la réduction s arrête à huit : au-delà c est la
                    // place qui décide (la boucle), et l ajouter par-dessus faisait
                    // chuter les portraits d un coup à neuf (7 déc.).
                    const red = 2.5 * Math.max(0, (etroit ? Math.min(n, 8) : n) - 4), av = Math.max(26, avMax * s - 9 - (n >= 5 ? 4 : 0) - red), d = dims(av), dPl = dims(av + red);
                    let rx = reg.w / 2 - dPl.w / 2, ry = reg.h / 2 - dPl.h / 2;
                    if (rx < 20 || ry < 20) continue;
                    rx = Math.min(rx, 150 + n * 52 + d.w * .3);
                    ry = Math.min(ry, 120 + n * 34 + d.h * .2);
                    // Dès cinq joueurs le cercle se resserre davantage (-12 % au lieu de
                    // -4 %, 7 déc.) : il y a assez de monde pour remplir sans écarter.
                    // De 6 à 8 joueurs, un peu moins serré (.93) : il restait de la place.
                    // ⚠️ Sur téléphone, dès neuf, on ne resserre plus : la largeur manque,
                    // et à .88 aucune pose ne tenait — les portraits tombaient d un coup
                    // au plancher de 26 px (7 déc.).
                    const serre = etroit && n >= 9 ? 1 : n >= 6 && n <= 8 ? .93 : n >= 5 ? .88 : .96;
                    rx *= serre; ry *= serre;
                    // Et l ellipse ne s étire plus en largeur au-delà de (1,2 + 0,03 n) fois
                    // sa hauteur (7 déc.) : à six, les joueurs des flancs partaient à
                    // l autre bout de l écran pendant que haut et bas restaient serrés.
                    if (n >= 5) rx = Math.min(rx, ry * (1.2 + .03 * n));
                    // Sur téléphone, l inverse : l écran est haut et étroit, et à trois
                    // joueurs celui du haut partait à l autre bout (7 déc.). Jusqu à quatre,
                    // l ellipse ne s étire pas en hauteur au-delà de 1,15 fois sa largeur.
                    if (etroit && n <= 4) ry = Math.min(ry, rx * 1.15);
                    // ⚠️ Sur téléphone dès dix, les joueurs peuvent se serrer en hauteur :
                    // la moitié de la place de la bulle est prise sur le voisin du dessous
                    // (7 déc., Adem : « pas grave si les joueurs sont assez proches »). C est
                    // ce qui rend des portraits plus grands, et qui rapproche les flancs —
                    // mesurés en unités plus courtes, ils reçoivent plus de joueurs.
                    const uh = etroit && n >= 10 ? d.h - (d.fb * 1.3 + 36) * .5 : d.h;
                    const pts = this.bpContour(n, cx, cy, rx, ry, p, d.w + 6, uh + 4);
                    let ok = true;
                    for (let i = 0; i < n && ok; i++) {
                        for (let j = i + 1; j < n && ok; j++)
                            if (Math.abs(pts[i].x - pts[j].x) < d.w + 6 && Math.abs(pts[i].y - pts[j].y) < uh + 4) ok = false;
                        const qx = Math.max(pts[i].x - d.w / 2, Math.min(cx, pts[i].x + d.w / 2));
                        const qy = Math.max(pts[i].y - d.h / 2, Math.min(cy, pts[i].y + d.h / 2));
                        if (Math.hypot(qx - cx, qy - cy) < rBombe) ok = false;
                    }
                    pose = { av, d, pts };
                    if (ok) break essais;
                }
            }
            if (!pose) return;
            const { av, d, pts } = pose;
            // La mèche s allonge avec la distance aux joueurs : elle couvre
            // environ 40 % du vide entre le col de la bombe et les portraits.
            // ⚠️ SA LONGUEUR DÉPEND DU JOUEUR VISÉ (7 déc.). Une seule longueur
            // pour tous, c était choisir : calée sur la moyenne, la flamme se
            // plantait dans le pseudo du joueur du bas (le pseudo surmonte le
            // portrait, c est lui qu il présente à la bombe) ; calée sur le plus
            // proche, elle était ridicule vers le haut. `ks[i]` borne donc la
            // mèche à la boîte (pseudo + portrait) du joueur i, flamme et 14 px
            // d air compris, et `bpMecheD` prend celle du porteur.
            const unite = B / 76;
            const haut = q => q.y - d.h / 2, piedAv = q => haut(q) + (d.fn * 1.3 + 10) + av;
            const dm = pts.reduce((t, q) => t + Math.hypot(q.x - cx, haut(q) + (d.fn * 1.3 + 10) + av / 2 - cy), 0) / n;
            const vide = dm - av * .55 - 46 * unite;
            // 2 px de moins que le calcul, puis 3,5 de plus (7 déc.) — partout.
            const kMoy = vide * .4 / (46 * unite) - 5.5 / (46 * unite);
            const ks = pts.map(q => {
                const ex = Math.max(q.x - av * .6, Math.min(cx, q.x + av * .6));
                const ey = Math.max(haut(q), Math.min(cy, piedAv(q)));
                return borne(.6, 2.2, Math.min(kMoy, (Math.hypot(ex - cx, ey - cy) - 19.5 - 59 * unite) / (46 * unite)));
            });
            const k = borne(.6, 2.2, kMoy);
            this.bpPose = { vw: W, ech, etroit, pan, pz, av, fn: d.fn, fb: d.fb, w: d.w, h: d.h, pts, cx, cy, B, tB: B * 200 / 76, k, ks,
                            kanji: Math.min(reg.w, reg.h) * .62 };
            this.$nextTick(() => { this.bpOrienter(); this.bpFentes(); this.bpLancerBoucle(); });
        },
        // Les joueurs à intervalles ÉGAUX le long du contour, mesurés en
        // « unités » : à angles égaux, les flancs de l ellipse les empilaient
        // en colonne pendant que le haut et le bas restaient vides.
        bpContour(n, cx, cy, rx, ry, p, uw, uh) {
            const N = 720, ex = 2 / p, pts = [], cum = [0];
            const debut = n === 2 ? Math.PI : -Math.PI / 2;
            for (let k = 0; k <= N; k++) {
                const t = debut + k / N * Math.PI * 2, c = Math.cos(t), s = Math.sin(t);
                pts.push({ x: cx + Math.sign(c) * Math.pow(Math.abs(c), ex) * rx, y: cy + Math.sign(s) * Math.pow(Math.abs(s), ex) * ry });
                if (k) cum.push(cum[k - 1] + Math.hypot((pts[k].x - pts[k - 1].x) / uw, (pts[k].y - pts[k - 1].y) / uh));
            }
            const L = cum[N], out = [];
            let k = 0;
            for (let i = 0; i < n; i++) {
                // À nombre PAIR (4 et plus), un demi-cran de décalage (7 déc.) :
                // sinon un joueur tombe pile en bas, au plus près de la bombe, et
                // son pseudo arrive sous la mèche. Décalés, ils sont deux de part
                // et d autre, plus loin. À nombre impair le bas est déjà libre.
                const cible = (i + (n % 2 === 0 && n >= 4 ? .5 : 0)) * L / n;
                while (k < N && cum[k + 1] < cible) k++;
                out.push(pts[k]);
            }
            return out;
        },
        bpPlace(i) {
            const p = this.bpPose;
            if (!p || !p.pts[i]) return { visibility: 'hidden' };
            return { left: (p.pts[i].x - p.w / 2) + 'px', top: (p.pts[i].y - p.h / 2) + 'px', width: p.w + 'px', height: p.h + 'px' };
        },
        bpTape(p) {
            return !!p && p.playerId === this.bombanime.currentPlayerId
                && p.currentTyping !== null && p.currentTyping !== undefined;
        },
        // La taille d une réponse selon sa longueur (7 déc., Adem) : pleine
        // taille jusqu à 33 caractères — « MOI QUAND JE ME RÉINCARNE EN SLIME »
        // doit tenir en entier sans rétrécir —, puis un cran de moins tous les
        // trois caractères. L ancienne règle collait la bulle à la largeur de
        // l unité et rapetissait dès la douzième lettre.
        // ⚠️ « Pleine taille » à 33 caractères aurait fait une bulle de 400 px
        // passant sous les voisins : jusqu à 33 elle s ajuste à 2,2 fois
        // la largeur de l unité (les noms courants ne bougent pas), et
        // au-delà, un cran de -8 % tous les trois caractères.
        // ⚠️ La bulle ne sort jamais de l écran : bornée à sa largeur, puis
        // POUSSÉE vers l intérieur (`--bx`) quand son joueur est près du bord —
        // la pointe, elle, reste sur le joueur. Centrée de force, une bulle de
        // flanc n avait que deux fois la distance au bord (88 px sur un téléphone
        // à treize joueurs) et cassait les noms en morceaux.
        bpStyleBulle(txt, i) {
            const p = this.bpPose, n = Math.min(String(txt).length, 51);
            if (!p) return {};
            const x = p.pts[i] ? p.pts[i].x : p.vw / 2;
            let place = Math.min(p.w * 2.2, p.vw - 16);
            // Et pas plus large que l écart au voisin de la même rangée : deux
            // bulles bornées ainsi ne peuvent plus se chevaucher. « Même rangée » =
            // moins de deux lignes de bulle d écart : au-delà elles passent l une
            // sous l autre, et les brider pour rien cassait les noms.
            // Et elle bute aussi contre la TÊTE (pseudo + portrait) d un voisin
            // plus bas qui tombe dans sa hauteur : sinon elle se pose dessus.
            if (p.pts[i]) {
                const tete = p.fn * 1.3 + 10 + p.av + 8;
                const haut = p.pts[i].y - p.h / 2 + tete + 20, bas = haut + p.fb * 2.6 + 12;
                const demi = Math.max(p.av * .72, 38);
                p.pts.forEach((q, j) => {
                    if (j === i) return;
                    const dx = Math.abs(q.x - x), qh = q.y - p.h / 2;
                    if (Math.abs(q.y - p.pts[i].y) < p.fb * 2.6 + 12) place = Math.min(place, dx - 8);
                    if (qh < bas && qh + tete > haut) place = Math.min(place, 2 * (dx - demi - 6));
                });
            }
            place = Math.max(80, place);
            // Le texte est MESURÉ (canevas, la vraie police) : une estimation
            // au nombre de lettres coupait « TOBIRAMA » en « TOBIRA / MA ».
            // Une ligne si elle tient sans trop rapetisser ; sinon deux, coupées
            // ENTRE les mots — jamais au milieu d un mot, qui rapetisse plutôt.
            const t = this.bpTexteBulle(txt).toUpperCase(), dispo = place - 28;
            const cv = window.__bpMesure || (window.__bpMesure = document.createElement('canvas').getContext('2d'));
            cv.font = `${p.fb}px 'Dela Gothic One', sans-serif`;
            const total = cv.measureText(t).width || 1;
            const mot = Math.max(1, ...t.split(/\s+/).map(m => cv.measureText(m).width));
            const f0 = p.fb * (n > 33 ? Math.pow(.92, Math.ceil((n - 33) / 3)) : 1);
            const f1 = Math.min(f0, p.fb * dispo / total);
            const f2 = Math.min(f0, p.fb * dispo / mot, p.fb * 2 * dispo / total * .88);
            // Plancher 9 px, sauf pour qu un mot tienne entier : jusqu à 7.
            const plancher = Math.min(9, Math.max(7, p.fb * dispo / mot));
            const f = Math.max(plancher, f1 >= f0 * .8 || !/\s/.test(t) ? f1 : Math.max(f1, f2));
            const s = { maxWidth: place + 'px' };
            if (f < p.fb) s.fontSize = f.toFixed(1) + 'px';
            // La largeur qu elle prendra, puis le décalage qui la garde à 8 px
            // des bords — sans que la pointe quitte son arrondi (16 px).
            const bw = Math.min(place, total * f / p.fb + 28);
            let bx = Math.max(0, 8 - (x - bw / 2)) - Math.max(0, x + bw / 2 - (p.vw - 8));
            bx = Math.max(-(bw / 2 - 16), Math.min(bw / 2 - 16, bx));
            if (bx) s['--bx'] = bx.toFixed(1) + 'px';
            return s;
        },
        // Au-delà de 50 caractères la bulle s arrête, et des points le disent :
        // une saisie de cent lettres traversait tout le cercle.
        bpTexteBulle(txt) {
            const t = String(txt || '');
            return t.length > 50 ? t.slice(0, 50) + '…' : t;
        },
        // La mèche pointe le porteur, par le plus court chemin (angle cumulé).
        bpOrienter() {
            const p = this.bpPose, b = this.bombanime;
            if (!p || b.bombPointingUp) return;
            const i = b.playersData.findIndex(q => q.playerId === b.currentPlayerId);
            if (i < 0 || !p.pts[i]) return;
            // Le centre du PORTRAIT, sous le pseudo qui le surmonte (fn × 1,3 + 10).
            const px = p.pts[i].x, py = p.pts[i].y - p.h / 2 + (p.fn * 1.3 + 10) + p.av / 2;
            const cible = Math.atan2(px - p.cx, -(py - p.cy)) * 180 / Math.PI;
            this.bpAngle += ((cible - this.bpAngle) % 360 + 540) % 360 - 180;
        },
        bpEl(pid) {
            return document.querySelector('.bp-pl[data-player-id="' + String(pid).replace(/"/g, '') + '"]');
        },
        // Rejouer une classe d effet sur un joueur. Elle vit dans `bpAnim`
        // (réactif) : posée à la main, Vue l effacerait au premier repeint.
        bpJouer(pid, cls, ms) {
            const sans = () => (this.bpAnim[pid] || '').split(' ').filter(c => c && c !== cls);
            this.bpAnim = { ...this.bpAnim, [pid]: sans().join(' ') };
            this.$nextTick(() => {
                const el = this.bpEl(pid);
                if (el) void el.offsetWidth;   // sans ce calcul forcé, l animation ne repart pas
                this.bpAnim = { ...this.bpAnim, [pid]: [...sans(), cls].join(' ') };
                if (ms) setTimeout(() => { this.bpAnim = { ...this.bpAnim, [pid]: sans().join(' ') }; }, ms);
            });
        },

        // ── La mèche : raccourcie à chaque image, la flamme suit le bout ──
        // La boucle s arrête d elle-même quand la scène disparaît.
        bpLancerBoucle() {
            if (this._bpRaf) return;
            const image = (now) => {
                const scene = document.querySelector('.bp-scene');
                if (!scene) { this._bpRaf = null; return; }
                const mm = scene.querySelector('.bp-mm'), fl = scene.querySelector('.bp-flamme');
                if (mm && fl) {
                    const d = mm.getAttribute('d');
                    if (d !== this._bpD) { this._bpD = d; this._bpLen = mm.getTotalLength(); }
                    const b = this.bombanime, m0 = this._bpMeche;
                    let m = 1;
                    if (b.mecheVisuelle !== false && !b.bombPointingUp && m0) {
                        m = m0.part * Math.max(0, 1 - (now - m0.t0) / m0.dur);
                    }
                    const L = this._bpLen * (.06 + .94 * m);
                    mm.style.strokeDasharray = L + ' ' + (this._bpLen + 20);
                    const q = mm.getPointAtLength(L);
                    fl.setAttribute('transform', 'translate(' + q.x.toFixed(2) + ' ' + q.y.toFixed(2) + ')');
                }
                this._bpRaf = requestAnimationFrame(image);
            };
            this._bpRaf = requestAnimationFrame(image);
        },

        // ── Les effets ──
        bpRel(el, scene) {
            const s = scene.getBoundingClientRect(), r = el.getBoundingClientRect();
            return { x: r.left - s.left, y: r.top - s.top, w: r.width, h: r.height, cx: r.left - s.left + r.width / 2, cy: r.top - s.top + r.height / 2 };
        },
        bpPoser(html, style) {
            const fx = document.querySelector('.bp-fx');
            if (!fx) return null;
            const e = document.createElement('div');
            e.innerHTML = html;
            Object.assign(e.style, style);
            fx.appendChild(e);
            return e;
        },
        bpAnneau(x, y, taille, d) {
            const a = this.bpPoser('', { left: x + 'px', top: y + 'px', width: taille + 'px', height: taille + 'px', borderRadius: '50%', border: '3px solid var(--or)', boxShadow: '0 0 0 2px var(--encre)' });
            if (a) a.animate([{ transform: 'translate(-50%,-50%) scale(.2)', opacity: 1 }, { transform: 'translate(-50%,-50%) scale(1)', opacity: 0 }],
                             { duration: d, easing: 'cubic-bezier(.1,.7,.3,1)' }).onfinish = () => a.remove();
        },
        // Les fissures, en double trait (sombre dessous, blanc dessus) : elles
        // se lisent sur n importe quel portrait.
        bpFissures() {
            const alea = (a, b) => a + Math.random() * (b - a);
            const zigzag = (a, b, seg, amp) => {
                const dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy) || 1, nx = -dy / L, ny = dx / L, out = [];
                for (let s = 0; s <= seg; s++) {
                    const t = s / seg, j = s === 0 || s === seg ? 0 : alea(-amp, amp);
                    out.push((a[0] + dx * t + nx * j).toFixed(1) + ',' + (a[1] + dy * t + ny * j).toFixed(1));
                }
                return out.join(' ');
            };
            const lignes = [];
            for (let k = 0; k < 3; k++) {
                const c = Math.floor(Math.random() * 4), t = alea(8, 92);
                const a = [[t, 0], [100, t], [t, 100], [0, t]][c], m = [alea(35, 65), alea(35, 65)];
                const b = [100 - a[0] + alea(-15, 15), 100 - a[1] + alea(-15, 15)].map(x => Math.max(0, Math.min(100, x)));
                lignes.push(zigzag(a, m, 4, 5) + ' ' + zigzag(m, b, 4, 5).split(' ').slice(1).join(' '));
                if (k < 2) lignes.push(zigzag(m, [alea(20, 80), alea(20, 80)], 3, 4));
            }
            return lignes.map(p => '<polyline class="f-o" pathLength="100" points="' + p + '"/>').join('')
                 + lignes.map(p => '<polyline class="f-i" pathLength="100" points="' + p + '"/>').join('');
        },
        // Une vie restante : les fissures restent sur le portrait. Une vie
        // regagnée les efface, la prochaine perte en tracera de neuves.
        bpFentes() {
            document.querySelectorAll('.bp-pl').forEach(el => {
                const f = el.querySelector('.bp-fente');
                if (!f) return;
                if (el.classList.contains('fele')) { if (!f.firstChild) f.innerHTML = this.bpFissures(); }
                else if (!el.classList.contains('blesse') && f.firstChild) f.innerHTML = '';
            });
        },
        // Le cœur vole en éclats (piste « Éclats » du banc) : il gonfle, un
        // éclair blanc, puis cinq morceaux rouges et quatre d encre partent
        // en tournant et retombent. Tout se joue sur des copies dans .bp-fx.
        bpBriserCoeur(r, svg) {
            const w = r.w, cx = r.cx, cy = r.cy;
            const T = (dx, dy, s = 1, rot = 0) => `translate(${dx}px, ${dy}px) scale(${s}) rotate(${rot}deg)`;
            const al = (a, b) => a + Math.random() * (b - a);
            const f = this.bpPoser('', { left: cx - w + 'px', top: cy - w + 'px', width: w * 2 + 'px', height: w * 2 + 'px', borderRadius: '50%', background: '#fff', zIndex: 34 });
            if (f) f.animate([{ transform: 'scale(.3)', opacity: .95 }, { transform: 'scale(1)', opacity: 0 }], { duration: 220, easing: 'ease-out' }).onfinish = () => f.remove();
            const e = this.bpPoser(svg, { left: r.x + 'px', top: r.y + 'px', width: w + 'px', height: r.h + 'px', zIndex: 32 });
            if (e) {
                e.className = 'bp-cb';
                e.animate([{ transform: T(0, 0) }, { transform: T(0, 0, 1.35, -6), offset: .7 }, { transform: T(0, 0, 1.5), opacity: 0 }], { duration: 120, fill: 'forwards' }).onfinish = () => e.remove();
            }
            const morceaux = (n, taille, couleur, dist, duree, forme) => {
                for (let k = 0; k < n; k++) {
                    const a = k / n * Math.PI * 2 + al(-.3, .3), d = dist * al(.6, 1.2), t = taille * al(.7, 1.3);
                    const g = this.bpPoser('', { left: cx - t / 2 + 'px', top: cy - t / 2 + 'px', width: t + 'px', height: t + 'px', background: couleur, clipPath: forme, zIndex: 33 });
                    if (g) g.animate([{ transform: T(0, 0), opacity: 1 },
                        { transform: T(Math.cos(a) * d * .7, Math.sin(a) * d * .7 - 4, 1, al(-200, 200)), opacity: 1, offset: .45 },
                        { transform: T(Math.cos(a) * d, Math.sin(a) * d + w * .9, .5, al(-400, 400)), opacity: 0 }],
                        { duration: duree * al(.85, 1.15), easing: 'cubic-bezier(.15,.7,.4,1)' }).onfinish = () => g.remove();
                }
            };
            setTimeout(() => {
                morceaux(5, w * .42, 'var(--accent)', w * 1.3, 650, 'polygon(50% 0, 100% 80%, 10% 100%)');
                morceaux(4, w * .3, 'var(--encre)', w * 1.1, 600, 'polygon(0 0, 100% 30%, 40% 100%)');
            }, 110);
        },
        bpExploser(data) {
            const scene = document.querySelector('.bp-scene'), p = this.bpPose;
            if (!scene || !p) return;
            const pid = data.playerId, el = this.bpEl(pid);
            // Le cœur qui se brise : une COPIE dans le calque des effets, le
            // vrai étant redessiné vide par Vue au même moment.
            if (el) {
                const c = el.querySelectorAll('.bp-vies i')[Math.max(0, data.livesRemaining || 0)];
                if (c && !c.classList.contains('perdu')) {
                    this.bpBriserCoeur(this.bpRel(c, scene), c.innerHTML);
                }
            }
            this.bpBombeAnim = 'saute';
            setTimeout(() => {
                scene.classList.remove('boum'); void scene.offsetWidth; scene.classList.add('boum');
                setTimeout(() => scene.classList.remove('boum'), 500);
                // Poussière : la bombe se pulvérise en grains d encre, d or et de rouge.
                const t = p.B, f = this.bpPoser('', { left: p.cx + 'px', top: p.cy + 'px', width: t * 2.2 + 'px', height: t * 2.2 + 'px', borderRadius: '50%', background: 'var(--or)' });
                if (f) f.animate([{ transform: 'translate(-50%,-50%) scale(.3)', opacity: .8 }, { transform: 'translate(-50%,-50%) scale(1.2)', opacity: 0 }], { duration: 260, easing: 'ease-out' }).onfinish = () => f.remove();
                const C = ['var(--encre)', 'var(--accent)', 'var(--or)', 'var(--encre)'];
                for (let k = 0; k < 34; k++) {
                    const a = k / 34 * Math.PI * 2 + (Math.random() - .5) * .44, r = (.6 + Math.random() * 1.1) * t;
                    const g = this.bpPoser('', { left: p.cx + 'px', top: p.cy + 'px', width: t * (.05 + Math.random() * .07) + 'px', height: t * (.03 + Math.random() * .03) + 'px', background: C[k % 4] });
                    if (g) g.animate([{ transform: 'translate(-50%,-50%) rotate(0)', opacity: 1 },
                                      { transform: `translate(calc(-50% + ${Math.cos(a) * r}px), calc(-50% + ${Math.sin(a) * r}px)) rotate(${(Math.random() - .5) * 840}deg)`, opacity: 0 }],
                                     { duration: 300 + Math.random() * 100, easing: 'cubic-bezier(.1,.8,.3,1)' }).onfinish = () => g.remove();
                }
                // La marque sur le joueur
                const e2 = this.bpEl(pid);
                if (e2) { const fe = e2.querySelector('.bp-fente'); if (fe) fe.innerHTML = this.bpFissures(); }
                this.bpJouer(pid, 'blesse', 650);
            }, 70);
            setTimeout(() => {
                this.bpBombeAnim = 'revient';
                setTimeout(() => { if (this.bpBombeAnim === 'revient') this.bpBombeAnim = ''; }, 500);
            }, 820);
        },
        // Gagner une vie : l éclosion (le cœur éclot avec sa gerbe) fusionnée
        // au gros pulse du jeu d avant (le joueur grossit, deux ondes d or).
        bpGagnerVie(pid) {
            const scene = document.querySelector('.bp-scene'), el = this.bpEl(pid);
            if (!scene || !el) return;
            const vivants = [...el.querySelectorAll('.bp-vies i:not(.perdu)')];
            const cible = vivants[vivants.length - 1], av = el.querySelector('.bp-av');
            this.bpSon('vie');
            this.bpJouer(pid, 'pulse', 450);
            setTimeout(() => this.bpJouer(pid, 'soigne', 560), 10);
            const a = this.bpRel(av, scene);
            this.bpAnneau(a.cx, a.cy, a.w * 2.1, 470);
            setTimeout(() => this.bpAnneau(a.cx, a.cy, a.w * 2.7, 520), 70);
            if (!cible) return;
            cible.classList.remove('pop'); void cible.offsetWidth; cible.classList.add('pop');
            setTimeout(() => cible.classList.remove('pop'), 420);
            const c = this.bpRel(cible, scene);
            this.bpAnneau(c.cx, c.cy, 110, 400);
            const coeur = '<svg viewBox="0 0 24 24" style="width:100%;height:100%;overflow:visible"><path d="M12 21.5 3.2 12.9A5.3 5.3 0 0 1 12 5.6a5.3 5.3 0 0 1 8.8 7.3Z"/></svg>';
            for (let k = 0; k < 8; k++) {
                const ang = k / 8 * Math.PI * 2, r = 34 + Math.random() * 18;
                const h = this.bpPoser(coeur, { left: c.cx + 'px', top: c.cy + 'px', width: '12px', height: '12px', fill: 'var(--accent)', stroke: 'var(--encre)', strokeWidth: '2.2', strokeLinejoin: 'round' });
                if (h) h.animate([{ transform: 'translate(-50%,-50%) scale(.3)', opacity: 1 },
                                  { transform: `translate(calc(-50% + ${Math.cos(ang) * r}px), calc(-50% + ${Math.sin(ang) * r}px)) scale(1)`, opacity: 1, offset: .6 },
                                  { transform: `translate(calc(-50% + ${Math.cos(ang) * r * 1.2}px), calc(-50% + ${Math.sin(ang) * r * 1.2 - 10}px)) scale(.6)`, opacity: 0 }],
                                 { duration: 460, easing: 'cubic-bezier(.2,.8,.3,1)' }).onfinish = () => h.remove();
            }
        },
        // L image du perso cité surgit AU-DESSUS DU JOUEUR qui l a cité (piste
        // « Joueur » du banc, retenue le 7 déc.), en même temps que sa bulle :
        // entrée en 140 ms, une tenue où elle continue de monter (jamais
        // figée), une sortie courte. 700 ms en tout, cadre un peu transparent.
        // ⚠️ Une image qui n est pas là en 600 ms est abandonnée : arrivée
        // après coup, elle ne se rattacherait plus à aucune réponse.
        bpApparaitre(url, pid) {
            const p = this.bpPose;
            if (!p || !url) return;
            const demande = performance.now(), img = new Image();
            img.onload = () => {
                if (performance.now() - demande > 600) return;
                const scene = document.querySelector('.bp-scene'), el = this.bpEl(pid);
                const av = el && scene && el.querySelector('.bp-av');
                if (!av) return;
                const a = this.bpRel(av, scene);
                const t = a.w * .9, h = a.w * .8;
                // Un joueur du HAUT de l écran l enverrait hors champ : on la
                // redescend juste assez pour qu elle reste entière.
                const bas = Math.max(0, 8 - (a.cy - h * 1.35 - t * .6));
                const e = this.bpPoser('', { left: a.cx + 'px', top: (a.cy + bas) + 'px', width: t + 'px', height: t + 'px' });
                if (!e) return;
                e.className = 'bp-app';
                img.alt = '';
                e.appendChild(img);
                const k = (dx, dy, sc, r) => `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px)) scale(${sc}) rotate(${r}deg)`;
                e.animate([
                    { transform: k(0, -h * .3, .4, -8), opacity: 0, easing: 'cubic-bezier(.2,1,.35,1.15)' },
                    { transform: k(0, -h, 1, -4), opacity: .82, offset: .2, easing: 'linear' },
                    { transform: k(0, -h * 1.22, 1.06, 3), opacity: .82, offset: .7, easing: 'cubic-bezier(.4,0,1,1)' },
                    { transform: k(0, -h * 1.35, 1.2, 5), opacity: 0 }], { duration: 700 }).onfinish = () => e.remove();
            };
            img.src = url;
        },

        // ── Les sons Papier : synthétisés (froissement, tampon). Le cadenas
        // (lock1.mp3) et le tic-tac restent ceux du jeu. ──
        bpSon(nom) {
            if (this.soundMuted) return;
            try {
                if (!this._bpCtx) {
                    const c = new (window.AudioContext || window.webkitAudioContext)();
                    const comp = c.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 4;
                    const sortie = c.createGain(); sortie.connect(comp); comp.connect(c.destination);
                    const buf = c.createBuffer(1, c.sampleRate * 1.5, c.sampleRate), dd = buf.getChannelData(0);
                    for (let i = 0; i < dd.length; i++) dd[i] = Math.random() * 2 - 1;
                    this._bpCtx = { c, sortie, buf };
                }
                const { c, sortie, buf } = this._bpCtx;
                if (c.state === 'suspended') c.resume();
                sortie.gain.value = 1.2 * (this.soundVolume / 100);
                const env = (g, t, a, v, d) => { g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + a); g.gain.exponentialRampToValueAtTime(.0001, t + a + d); };
                const ton = ({ f, f2, type = 'sine', a = .003, d = .15, v = .3, t = 0 }) => {
                    const t0 = c.currentTime + t, o = c.createOscillator(), g = c.createGain();
                    o.type = type; o.frequency.setValueAtTime(f, t0); if (f2) o.frequency.exponentialRampToValueAtTime(f2, t0 + d);
                    env(g, t0, a, v, d); o.connect(g); g.connect(sortie); o.start(t0); o.stop(t0 + a + d + .05);
                };
                const bruit = ({ filtre = 'bandpass', f = 1000, f2, q = 1, a = .002, d = .1, v = .2, t = 0 }) => {
                    const t0 = c.currentTime + t, s = c.createBufferSource(), fi = c.createBiquadFilter(), g = c.createGain();
                    s.buffer = buf; fi.type = filtre; fi.Q.value = q; fi.frequency.setValueAtTime(f, t0);
                    if (f2) fi.frequency.exponentialRampToValueAtTime(f2, t0 + a + d);
                    env(g, t0, a, v, d); s.connect(fi); fi.connect(g); g.connect(sortie); s.start(t0, Math.random() * .5); s.stop(t0 + a + d + .05);
                };
                ({
                    passe: () => { bruit({ f: 1100, f2: 3600, q: 1.4, a: .02, d: .1, v: .5 }); ton({ f: 620, f2: 880, type: 'triangle', d: .07, v: .12, t: .01 }); },
                    bon: () => { bruit({ filtre: 'lowpass', f: 700, d: .07, v: .45 }); ton({ f: 160, f2: 85, d: .1, v: .35 }); },
                    boum: () => { ton({ f: 95, f2: 30, d: .8, v: .8 }); bruit({ filtre: 'lowpass', f: 2200, f2: 180, d: 1, v: .55 }); for (let i = 0; i < 18; i++) bruit({ f: 1500 + Math.random() * 2500, q: 3, d: .018, v: .06, t: .15 + Math.random() * .55 }); },
                    vie: () => { bruit({ f: 1400, f2: 4200, q: 1.2, a: .02, d: .12, v: .1 }); ton({ f: 660, type: 'triangle', d: .2, v: .12, t: .03 }); ton({ f: 990, type: 'triangle', d: .3, v: .1, t: .11 }); ton({ f: 1320, type: 'triangle', d: .4, v: .07, t: .19 }); },
                })[nom]();
            } catch (e) { /* pas de son : sans importance */ }
        },

        handleResize() {
            this.isMobile = window.innerWidth <= 768;
            this.ecran = window.innerWidth;
            this.$nextTick(() => this.suivreInfosReglages());
            // L'arène de Choice place ses avatars en pixels : elle doit se
            // refaire quand la scène change de taille, sinon le tas reste
            // calé sur l'ancienne largeur et déborde.
            if (this.lobbyMode === 'choice' && this.ch.enCours) this.replacerChoice();
            // 🎴 La scène Papier se recalcule : elle n est pas posée en pourcentages.
            if (this.lobbyMode === 'bombanime' && this.bombPapier) this.bpDisposer();
            // Fermer l'alphabet mobile si on passe en desktop
            if (!this.isMobile) {
                this.isMobileAlphabetOpen = false;
            }
            // Force re-render pour recalculer les tailles
            this.$forceUpdate();
        },
        
        toggleMobileAlphabet() {
            this.isMobileAlphabetOpen = !this.isMobileAlphabetOpen;
        },

        // ============================================
        // 💣 BOMBANIME - Méthodes
        // ============================================
        
        startBombanimeTimer() {
            // Arrêter le timer précédent
            if (this.bombanime.timerInterval) {
                clearInterval(this.bombanime.timerInterval);
            }
            if (this.bombanime.debugMsInterval) {
                clearInterval(this.bombanime.debugMsInterval);
            }
            
            // 🔊 Démarrer le tictac
            this.startBombTicking();
            
            // 🆕 Timer en millisecondes PRÉCIS avec Date.now()
            const startTime = Date.now();
            const totalMs = this.bombanime.timeRemaining * 1000;
            this.bombanime.debugMs = totalMs;
            
            // ⚠️ En mèche continue, ce qu on reçoit du serveur est fractionnaire
            // (« 7,8 s »), alors que le compteur entier décrémente de 1 en 1.
            // On garde donc le départ exact et on recalcule à chaque seconde
            // depuis l horloge : sans ça, six tours de suite accumulaient six
            // fois l arrondi et la bombe explosait avant la fin de la barre.
            const departS = this.bombanime.timeRemaining;
            
            this.bombanime.debugMsInterval = setInterval(() => {
                const elapsed = Date.now() - startTime;
                this.bombanime.debugMs = Math.max(0, totalMs - elapsed);
            }, 50); // 50ms suffit pour un affichage fluide
            
            this.bombanime.timerInterval = setInterval(() => {
                const ecoule = (Date.now() - startTime) / 1000;
                this.bombanime.timeRemaining = Math.max(0, Math.ceil(departS - ecoule));
                
                // 🔊 Mettre à jour la vitesse du tictac
                this.updateTictacSpeed();
                
                if (this.bombanime.timeRemaining <= 0) {
                    clearInterval(this.bombanime.timerInterval);
                    clearInterval(this.bombanime.debugMsInterval);
                    this.bombanime.debugMs = 0;
                    this.stopBombTicking();
                    
                    // 🆕 Désactiver immédiatement l'input quand le timer atteint 0.
                    //
                    // ⚠️ On ne VIDE PLUS le champ. Jeter ce qui est tapé au moment
                    // précis où l on essayait de l envoyer donne exactement la
                    // sensation d un bug : le texte disparaît, la touche Entrée ne
                    // fait rien, et rien n explique pourquoi. Le champ se grise,
                    // le texte reste, et le tour suivant le remplacera.
                    //
                    // ⚠️ Et on ne DEFOCUSE plus non plus : le champ passe en
                    // lecture seule, ce qui suffit. Voir l explosion, plus bas.
                    if (this.bombanime.isMyTurn) {
                        this.bombanime.isMyTurn = false;
                    }
                }
            }, 1000);
        },
        
        // 💥 L éclat au centre, au moment où la bombe saute.
        //
        // Réglages venus du prototype /prototypes/bomb-eclats, piste
        // « Poussière » : trente grains, portée 0,70, rotation pleine, le tout
        // en 325 ms. Trente petits morceaux plutôt que quatorze gros : la bombe
        // ne se brise pas, elle se PULVÉRISE, et ça paraît plus violent à durée
        // égale.
        //
        // ⚠️ Tout est calé sur la TAILLE DE LA BOMBE, portée comme grains. Elle
        // va de 78 px à huit joueurs sur ordinateur à 44 px sur téléphone : des
        // pixels en dur auraient donné un nuage démesuré en petit, et des
        // miettes invisibles en grand.
        eclatBombe() {
            const socle = document.querySelector('.bomb-wrapper');
            if (!socle) return;

            const t = this.getBombSize();
            const D = 325;

            const couche = document.createElement('div');
            couche.className = 'bomb-eclat';
            socle.appendChild(couche);

            const flash = document.createElement('div');
            flash.className = 'bomb-flash';
            flash.style.setProperty('--f', (t * 2.4).toFixed(0) + 'px');
            couche.appendChild(flash);

            const PALETTE = ['#ffdd66', '#ff8c2a', '#ff4422', '#fff1c0'];
            const hasard = (x, y) => x + Math.random() * (y - x);
            const N = 30;

            for (let i = 0; i < N; i++) {
                const ang = (i / N) * Math.PI * 2 + hasard(-0.22, 0.22);
                // Portée 0,70 × la fourchette d origine [0,8 – 2,2].
                const r = hasard(0.56, 1.54) * t;
                const g = document.createElement('div');
                g.className = 'bomb-grain';
                g.style.setProperty('--dx', (Math.cos(ang) * r).toFixed(1) + 'px');
                g.style.setProperty('--dy', (Math.sin(ang) * r).toFixed(1) + 'px');
                g.style.setProperty('--rot', hasard(-420, 420).toFixed(0) + 'deg');
                g.style.setProperty('--w', (t * hasard(0.043, 0.10)).toFixed(1) + 'px');
                g.style.setProperty('--h', (t * hasard(0.029, 0.057)).toFixed(1) + 'px');
                g.style.setProperty('--c', PALETTE[i % PALETTE.length]);
                g.style.setProperty('--d', D + 'ms');
                couche.appendChild(g);
            }

            // Le corps encaisse sans disparaître.
            const corps = document.querySelector('.bomb-body-wrap');
            if (corps) {
                corps.classList.add('encaisse');
                setTimeout(() => corps.classList.remove('encaisse'), D + 40);
            }

            // ⚠️ La couche entière part d un coup : laisser trente nœuds morts
            // derrière chaque explosion, c est vingt-cinq manches de débris
            // empilés dans le DOM sur une partie à treize joueurs.
            setTimeout(() => couche.remove(), D + 120);
        },

        // 🔊 Démarrer le son tictac de la bombe
        startBombTicking() {
            if (!this.tictacSound || this.soundMuted || !this.bombanime.active) return;
            
            const maxVol = this.bombPapier ? 0.1 : 0.18;   // 🎴 Papier : plus discret, il couvrait le passage
            this.tictacSound.volume = (this.soundVolume / 100) * maxVol;
            this.tictacSound.playbackRate = 1.0;
            this.tictacSound.currentTime = 0;
            this.tictacSound.play().catch(e => console.log('Tictac blocked:', e));
        },
        
        // 🔊 Arrêter le tictac
        stopBombTicking() {
            if (!this.tictacSound) return;
            this.tictacSound.pause();
            this.tictacSound.currentTime = 0;
        },
        
        // 🔊 Mettre à jour la vitesse du tictac selon l'état
        updateTictacSpeed() {
            if (!this.tictacSound || this.tictacSound.paused) return;
            
            const t = this.bombanime.timeRemaining;
            if (t <= 2) {
                this.tictacSound.playbackRate = 1.5;
            } else if (t <= 5) {
                this.tictacSound.playbackRate = 1.2;
            } else {
                this.tictacSound.playbackRate = 1.0;
            }
            
            // Mettre à jour le volume (respecter le slider)
            if (!this.soundMuted) {
                const maxVol = this.bombPapier ? 0.1 : 0.18;   // 🎴 Papier : plus discret, il couvrait le passage
                this.tictacSound.volume = (this.soundVolume / 100) * maxVol;
            }
        },
        
        // Émettre ce que le joueur tape en temps réel
        emitTyping() {
            if (!this.bombanime.isMyTurn) return;
            
            // Mettre à jour localement aussi pour que le joueur voie sa propre frappe
            const myPlayer = this.bombanime.playersData.find(p => p.playerId === this.playerId);
            if (myPlayer) {
                myPlayer.currentTyping = this.bombanime.inputValue.toUpperCase();
                this.$forceUpdate();
            }
            
            // Envoyer aux autres joueurs
            this.socket.emit('bombanime-typing', {
                text: this.bombanime.inputValue.toUpperCase()
            });
        },
        
        // 💡 L'astuce affichée, en HTML : « {bombanime} » devient une pastille
        // colorée. Le nom lisible et la couleur vivent ailleurs — ici on ne
        // fait que poser la classe, le CSS tient les teintes.
        //
        // ⚠️ Le texte vient de « astuces », écrit dans ce fichier et par
        // personne d'autre : rien de ce qu'un joueur saisit ne passe par là.
        // C'est ce qui rend « v-html » acceptable ici, et il ne le resterait
        // pas si ces phrases venaient un jour de la base.
        astuceHtml(texte) {
            if (!texte) return '';
            const noms = {
                classic: 'Classique', rivalry: 'Classique', bombanime: 'BombAnime',
                rush: 'Rush', collect: 'Collect', ascension: 'Ascension',
            };
            return texte.replace(/\{(\w+)\}/g, (tout, mode) => {
                const nom = noms[mode];
                if (!nom) return tout;
                return '<b class="v2-astuce-mode mode-' + mode + '">' + nom + '</b>';
            });
        },

        // La phrase du moment. L'ordre est mélangé une fois, puis on tourne.
        astuceCourante() {
            const l = this.astucesOrdre.length;
            if (!l) return '';
            return this.astucesOrdre[this.astuceNo % l];
        },

        // ⚠️ Un SEUL minuteur, posé au démarrage et jamais rejoué. Le lancer à
        // l'entrée du salon et l'arrêter à la sortie demandait de surveiller
        // quatre conditions (hôte ou invité, salon ouvert, partie lancée,
        // partie finie) : un oubli laissait un minuteur derrière lui à chaque
        // manche. Ici il n'y en a jamais qu'un, et il ne fait qu'incrémenter
        // un nombre — la bande n'est rendue que dans le salon de toute façon.
        demarrerAstuces() {
            const n = this.astuces.length;
            if (!n) return;
            const melange = this.astuces.slice();
            for (let i = melange.length - 1; i > 0; i--) {
                const j = Math.floor(Math.random() * (i + 1));
                [melange[i], melange[j]] = [melange[j], melange[i]];
            }
            this.astucesOrdre = melange;
            clearInterval(this.astuceTimer);
            // Sept secondes : de quoi lire une phrase longue sans avoir le
            // temps de la relire, ce qui donnerait l'impression que ça bloque.
            this.astuceTimer = setInterval(() => { this.astuceNo++; }, 7000);
        },

        // 🔎 LE PERSO CACHÉ, en masque.
        //
        // ⚠️ Des CASES, pas un nombre. « 7 lettres » se lit et s oublie ; une
        // rangée de cases se compte d un coup d œil et donne au nom une forme
        // qu on reconnaît quand les premières lettres tombent. C est la même
        // raison qui a écarté le compteur de la mèche.
        //
        // Le serveur n envoie que la longueur et le début révélé : le nom
        // entier n arrive qu une fois trouvé.
        // ⚠️ Le serveur envoie un MASQUE — un tableau où chaque place porte sa
        // lettre ou `null`. Il envoyait avant le préfixe révélé, ce qui ne
        // pouvait plus décrire des lettres tombant dans le désordre.
        cacheCases() {
            const c = this.bombanime.cache;
            if (!c || !c.longueur) return [];
            const m = c.masque || [];
            const cases = [];
            for (let i = 0; i < c.longueur; i++) {
                const l = m[i] || '';
                cases.push({ i, l, vide: !l });
            }
            return cases;
        },

        // 🔤 Les lettres demandées cette manche. Elles viennent du serveur —
        // vingt et une tirées sur les vingt-six — et le repli sur les vingt-six
        // ne sert qu au tout premier rendu, avant que « bombanime-game-started »
        // n arrive : sans lui la grille clignoterait vide une fraction de
        // seconde au départ.
        lettresAlphabet() {
            const l = this.bombanime.lettresAlphabet;
            return (l && l.length) ? l : 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('');
        },

        // 📱 Le champ ne doit JAMAIS garder le focus hors de son tour.
        //
        // ⚠️ Un champ en lecture seule PREND le focus sans ouvrir le clavier —
        // c est meme a ca que sert habituellement cette astuce, empecher un
        // clavier d apparaitre. Toucher le champ pendant le tour d un autre le
        // laissait donc focalise, allume, et sans clavier. Quand la bombe
        // revenait, le `focus()` du debut de tour ne faisait plus rien :
        // l element etait DEJA focalise, donc aucun evenement, donc aucun
        // clavier. Il fallait rafraichir la page pour s en sortir.
        //
        // On rend donc le focus aussitot. Le tour venu, toucher le champ est
        // alors un vrai geste sur un champ inscriptible, et le clavier monte.
        //
        // ⚠️ Cela ne defait PAS le clavier qui reste d un tour a l autre :
        // ce focus-la est CONSERVE depuis ton propre tour, il ne declenche
        // aucun nouvel evenement `focus`, donc on ne passe pas ici. Seule la
        // touche volontaire hors tour y passe — exactement le cas a annuler.
        focusHorsTour(e) {
            if (!this.bombanime.isMyTurn || this.bombanime.introPhase) {
                if (e && e.target) e.target.blur();
            }
        },

        submitBombanimeName() {
            if (!this.bombanime.isMyTurn) return;
            // ⚠️ Pendant l intro, le champ n est plus DESACTIVE mais en lecture
            // seule (voir le gabarit) : il laisse donc passer la touche Entree.
            // Sans cette ligne, un reste de saisie du tour precedent partirait
            // avant que la manche ait commence.
            if (this.bombanime.introPhase) return;
            if (!this.bombanime.inputValue.trim()) return;
            
            // DEBUG: Afficher le temps local restant au moment de la soumission
            const localTimeRemaining = this.bombanime.timeRemaining.toFixed(2);
            this.bombanime.debugInfo = `📤 Envoi à ${localTimeRemaining}s (local)...`;
            console.log(`🔍 DEBUG: Soumission à ${localTimeRemaining}s restants (local)`);
            
            this.socket.emit('bombanime-submit-name', {
                name: this.bombanime.inputValue.trim().toUpperCase()
            });
        },

        // Le bonus d un défi se prend aussi en cliquant la BANDELETTE entière,
        // pas seulement le petit bouton (7 déc.) : en pleine manche, viser une
        // case de vingt pixels faisait rater le geste. Mêmes conditions que
        // le bouton — c est lui qui les porte, on ne les réécrit pas ailleurs.
        bonusDefiDispo(ch) {
            return !!ch && ch.completed && !ch.used && !this.estElimine
                && !(ch.reward === 'freeCharacter' && !this.bombanime.isMyTurn);
        },
        prendreBonusDefi(ch) {
            if (!this.bonusDefiDispo(ch)) return;
            if (ch.reward === 'freeCharacter') this.useBombanimeFreeCharacter(ch.id);
            else this.useBombanimeExtraLife(ch.id);
        },

        // 🎯 Utiliser le bonus "Perso Gratuit"
        // ⚠️ L IDENTIFIANT DU DÉFI voyage avec. Sans lui le serveur ne savait
        // que « un bonus de ce type a été dépensé » : il ne pouvait griser
        // aucun bouton en particulier, et trois défis gagnés se vidaient tous
        // les trois en cliquant trois fois le même.
        useBombanimeFreeCharacter(challengeId) {
            if (!this.bombanime.isMyTurn) return;
            if (!this.bombanime.bonuses || this.bombanime.bonuses.freeCharacter <= 0) return;

            console.log('🎁 Utilisation bonus Perso Gratuit', challengeId || '');
            this.socket.emit('bombanime-use-free-character', { challengeId: challengeId || null });
        },

        // 🎯 Utiliser le bonus "Vie Extra"
        useBombanimeExtraLife(challengeId) {
            if (!this.bombanime.bonuses || this.bombanime.bonuses.extraLife <= 0) return;

            console.log('❤️ Utilisation bonus Vie Extra', challengeId || '');
            this.socket.emit('bombanime-use-extra-life', { challengeId: challengeId || null });
        },
        
        // 🎯 Toggle modal défis (mobile)
        toggleBombanimeChallengesModal() {
            this.bombanime.showChallengesModal = !this.bombanime.showChallengesModal;
            this.bombanime.showBonusesModal = false; // Fermer l'autre
        },
        
        
        // 🎯 Vérifier si le joueur a des bonus BombAnime disponibles
        hasBombanimeBonuses() {
            return this.bombanime.bonuses && 
                   (this.bombanime.bonuses.freeCharacter > 0 || this.bombanime.bonuses.extraLife > 0);
        },
        
        // 🎯 Obtenir le total des bonus BombAnime
        getTotalBombanimeBonuses() {
            if (!this.bombanime.bonuses) return 0;
            return (this.bombanime.bonuses.freeCharacter || 0) + (this.bombanime.bonuses.extraLife || 0);
        },
        
        // 🎌 Ouvrir la suggestion joueur (modal multi-lignes)
        openPlayerSuggestion() {
            if (this.bombanime.suggestionUsed) return;
            this.bombanime.suggestionLines = [''];
            this.bombanime.suggestionResult = '';
            this.bombanime.suggestionResultType = '';
            this.bombanime.suggestionSubmitting = false;
            this.bombanime.showSuggestionModal = true;
            // Focus sur le premier input après rendu
            this.$nextTick(() => {
                const firstInput = document.querySelector('.player-suggestion-line-input');
                if (firstInput) firstInput.focus();
            });
        },
        
        // 🎌 Fermer la suggestion joueur
        closePlayerSuggestion() {
            this.bombanime.showSuggestionModal = false;
            this.bombanime.suggestionLines = [''];
            this.bombanime.suggestionName = '';
            this.bombanime.suggestionResult = '';
            this.bombanime.suggestionResultType = '';
        },

        // 🎌 Ajouter une ligne de suggestion (max 5)
        addPlayerSuggestionLine() {
            if (this.bombanime.suggestionLines.length >= 5) return;
            this.bombanime.suggestionLines.push('');
            this.$nextTick(() => {
                const inputs = document.querySelectorAll('.player-suggestion-line-input');
                const lastInput = inputs[inputs.length - 1];
                if (lastInput) lastInput.focus();
            });
        },

        // 🎌 Supprimer une ligne de suggestion
        removePlayerSuggestionLine(idx) {
            if (this.bombanime.suggestionLines.length <= 1) return;
            this.bombanime.suggestionLines.splice(idx, 1);
        },

        // 🎌 Enter dans un input: si dernière ligne non vide, ajouter une nouvelle ligne (max 5)
        onPlayerSuggestEnter(idx) {
            const val = (this.bombanime.suggestionLines[idx] || '').trim();
            if (!val) return;
            if (idx === this.bombanime.suggestionLines.length - 1 && this.bombanime.suggestionLines.length < 5) {
                this.addPlayerSuggestionLine();
            }
        },
        
        // 🎌 Envoyer les suggestions joueur (multi-lignes)
        async submitPlayerSuggestion() {
            if (this.bombanime.suggestionUsed || this.bombanime.suggestionSubmitting) return;

            // Récupérer toutes les lignes non vides
            const names = this.bombanime.suggestionLines
                .map(n => (n || '').trim())
                .filter(n => n.length > 0);

            if (names.length === 0) {
                this.bombanime.suggestionResult = 'Ajoute au moins un nom de personnage.';
                this.bombanime.suggestionResultType = 'error';
                return;
            }

            this.bombanime.suggestionSubmitting = true;
            this.bombanime.suggestionResult = '';
            this.bombanime.suggestionResultType = '';

            const serie = this.bombanime.serie || 'Unknown';
            const submittedBy = this.username || this.playerId || 'Joueur';
            let successCount = 0;
            let errorCount = 0;

            for (const characterName of names) {
                try {
                    const response = await fetch('/bombanime/player-suggestion', {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({
                            anime: serie,
                            characterName: characterName,
                            submittedBy: submittedBy
                        })
                    });
                    const data = await response.json();
                    if (data.success) successCount++;
                    else errorCount++;
                } catch (err) {
                    console.error('Erreur suggestion:', err);
                    errorCount++;
                }
            }

            this.bombanime.suggestionSubmitting = false;

            if (errorCount === 0 && successCount > 0) {
                // Succès total : on marque comme utilisé (bouton disparaît)
                this.bombanime.suggestionUsed = true;
                sessionStorage.setItem('bombanimeSuggestionUsed', 'true');
                this.bombanime.suggestionResult = `✓ ${successCount} suggestion${successCount > 1 ? 's' : ''} envoyée${successCount > 1 ? 's' : ''}.`;
                this.bombanime.suggestionResultType = 'success';
                this.showNotification('Suggestions envoyées !', 'success');
                // Auto-close après 1.2s
                setTimeout(() => this.closePlayerSuggestion(), 1200);
            } else if (successCount > 0) {
                // Partiel : on marque quand même comme utilisé
                this.bombanime.suggestionUsed = true;
                sessionStorage.setItem('bombanimeSuggestionUsed', 'true');
                this.bombanime.suggestionResult = `${successCount} envoyée${successCount > 1 ? 's' : ''}, ${errorCount} erreur${errorCount > 1 ? 's' : ''}.`;
                this.bombanime.suggestionResultType = 'error';
            } else {
                this.bombanime.suggestionResult = 'Erreur réseau. Réessaie.';
                this.bombanime.suggestionResultType = 'error';
            }
        },
        
        
        // 🖼️ Flash image personnage sur la bombe
        showBombanimeCharacterFlash(imageUrl, characterName) {
            const existing = document.getElementById('playerCharFlash');
            if (existing) existing.remove();
            
            const flash = document.createElement('div');
            flash.id = 'playerCharFlash';
            flash.className = 'character-flash';
            // Construite par attributs plutôt qu'en chaîne : le nom du
            // personnage vient d'une réponse de joueur, et une image dont
            // l'adresse se termine par un guillemet écrivait le reste du
            // balisage à sa place.
            const img = document.createElement('img');
            img.src = imageUrl;
            img.alt = characterName || '';
            img.draggable = false;
            img.onerror = () => { if (img.parentElement) img.parentElement.remove(); };
            flash.appendChild(img);
            
            const bombWrapper = document.querySelector('.bomb-wrapper');
            if (bombWrapper) {
                bombWrapper.appendChild(flash);
            } else {
                const gameZone = document.querySelector('.bombanime-game-zone');
                if (gameZone) gameZone.appendChild(flash);
            }
            
            requestAnimationFrame(() => flash.classList.add('active'));
            setTimeout(() => flash.remove(), 850);
        },
        
        
        // Calculer la taille du cercle selon le nombre de joueurs
        getBombanimeCircleSize() {
            const playerCount = this.bombanime.playersData.length;
            const screenWidth = window.innerWidth;
            const screenHeight = window.innerHeight;
            
            // Mobile portrait - cercle plus grand pour espacer les joueurs
            if (screenWidth <= 480) {
                const baseSize = playerCount <= 3 ? 250 : 280;
                const perPlayer = 18;
                return Math.min(screenWidth - 40, baseSize + (playerCount * perPlayer));
            }
            // Mobile paysage / petite tablette
            if (screenWidth <= 768 || screenHeight <= 500) {
                const baseSize = playerCount <= 2 ? 230 : 320;
                const perPlayer = 20;
                return Math.min(screenWidth - 60, baseSize + (playerCount * perPlayer));
            }
            // Tablette
            if (screenWidth <= 1024) {
                const baseSize = 420;
                const perPlayer = 18;
                return baseSize + (playerCount * perPlayer);
            }
            // Desktop (aligné avec admin)
            const baseSize = 500;
            const perPlayer = 22;
            let size = baseSize + (playerCount * perPlayer);

            // 2K+ : agrandir proportionnellement
            if (screenWidth >= 2560) size = Math.round(size * 1.3);

            // Le cercle n'était borné que par la largeur, et seulement sur
            // mobile. À vingt joueurs il dépassait la hauteur d'un portable :
            // les pastilles du haut et du bas sortaient de l'écran, pseudo et
            // réponse compris.
            return Math.min(size, Math.max(380, screenHeight - 20));
        },
        
        // Calculer la taille de la bombe selon le nombre de joueurs
        getBombSize() {
            const total = this.bombanime.playersData.length;
            const screenWidth = window.innerWidth;
            
            // Sur téléphone elle mangeait le centre du cercle
            if (screenWidth <= 480) {
                return Math.min(44, Math.max(32, 27 + (total * 1.0)));
            }
            // Tablette
            if (screenWidth <= 768) {
                return Math.min(58, Math.max(46, 38 + (total * 1.3)));
            }
            // Desktop — un cheveu plus grosse que les autres tailles : c est le
            // seul écran où le cercle a de la place autour d elle.
            const size = Math.min(78, Math.max(65, 54 + (total * 1.9)));
            // 2K+
            if (screenWidth >= 2560) {
                return Math.round(size * 1.25);
            }
            return size;
        },
        
        // Marge entre le bord du cercle et le centre des pastilles. Sur petit
        // écran le cercle est borné par la largeur : réserver un hexagone entier
        // tout autour y laissait une couronne vide large comme une pastille,
        // alors qu'une demi-pastille suffit à la contenir.
        margeDuCercle(hexSize) {
            return window.innerWidth <= 768 ? (hexSize / 2) + 8 : hexSize + 20;
        },

        // Calculer le style de position d'un joueur
        getBombanimePlayerStyle(index, total) {
            const circleSize = this.getBombanimeCircleSize();
            const hexSize = this.getBombanimeHexSize();
            const centerX = circleSize / 2;
            const centerY = circleSize / 2;
            
            // Radius aligné avec admin.js
            const bombSize = this.getBombSize();
            const screenWidth = window.innerWidth;
            // Borné : au-delà de treize joueurs la formule passait sous zéro et
            // ramenait tout le monde contre la bombe.
            let minDistanceFromBomb = Math.max(35, 60 + (13 - total) * 5);
            // Mobile + peu de joueurs: rapprocher de la bombe
            if (screenWidth <= 480 && total <= 2) minDistanceFromBomb = 65;
            else if (screenWidth <= 768 && total <= 2) minDistanceFromBomb = 65;
            const baseRadius = (circleSize / 2) - this.margeDuCercle(hexSize);
            let radius = Math.max(baseRadius, (bombSize / 2) + hexSize + minDistanceFromBomb);

            // Sur petit écran, l'écart minimal à la bombe l'emportait sur le
            // cercle et sortait les pastilles des extrémités de l'écran. À six
            // joueurs surtout : le décalage d'un demi-segment en place deux pile
            // à l'horizontale, là où la place manque le plus.
            if (screenWidth <= 768) {
                const demiPlace = Math.min(circleSize, screenWidth - 24) / 2;
                radius = Math.min(radius, demiPlace - (hexSize / 2) - 6);
            }
            
            // Vrai cercle complet avec décalage pour éviter joueur pile en bas
            // Offset d'un demi-segment pour décaler tous les joueurs
            const offsetAngle = Math.PI / total;
            // -90° pour commencer en haut, + offset pour décaler
            const angle = ((index / total) * 2 * Math.PI) - (Math.PI / 2) + offsetAngle;
            
            const x = centerX + radius * Math.cos(angle);
            const y = centerY + radius * Math.sin(angle);
            
            return {
                left: x + 'px',
                top: y + 'px'
            };
        },
        
        
        // Calculer la taille de l'hexagone selon le nombre de joueurs
        getBombanimeHexSize() {
            const playerCount = this.bombanime.playersData.length;
            const screenWidth = window.innerWidth;
            let size;

            // Mobile — l'écran est étroit mais très haut : l'avatar restait
            // minuscule alors que la place existait tout autour du cercle.
            if (screenWidth <= 480) {
                size = Math.max(44, 62 - (playerCount * 1.2));
            }
            // Tablette
            else if (screenWidth <= 768) {
                size = Math.max(56, 84 - (playerCount * 2.2));
            }
            // Desktop
            else {
                size = Math.max(66, 120 - (playerCount * 4.0));
                // 2K+
                if (screenWidth >= 2560) size = Math.round(size * 1.25);
            }

            // Garde-fou : deux pastilles voisines ne doivent pas se toucher.
            // Le barème ci-dessus ne connaît que le nombre de joueurs ; quand la
            // fenêtre est basse, c'est la place restante sur le cercle qui
            // commande. Le quart d'écart laisse respirer les pseudos.
            if (!playerCount) return size;
            const rayon = (this.getBombanimeCircleSize() / 2) - this.margeDuCercle(size);
            if (rayon <= 0) return size;
            const place = (2 * Math.PI * rayon) / playerCount / 1.25;
            return Math.max(30, Math.min(size, place));
        },
        
        // Calculer la taille de la police des réponses selon le nombre de joueurs
        getAnswerFontSize() {
            const total = this.bombanime.playersData.length;
            const screenWidth = window.innerWidth;
            
            // Mobile
            if (screenWidth <= 480) {
                return Math.max(0.55, 0.85 - (total * 0.025)) + 'rem';
            }
            // Tablette
            if (screenWidth <= 768) {
                return Math.max(0.65, 1.0 - (total * 0.03)) + 'rem';
            }
            // Desktop
            const size = Math.max(0.75, 1.2 - (total * 0.035));
            // 2K+
            if (screenWidth >= 2560) {
                return (size * 1.25) + 'rem';
            }
            return size + 'rem';
        },
        
        // Calculer l'angle de la mèche de la bombe
        getBombFuseAngle() {
            // Si bombPointingUp est true, la bombe pointe vers le haut (0°)
            if (this.bombanime.bombPointingUp) {
                return 0;
            }
            
            const currentIndex = this.bombanime.playersData.findIndex(
                p => p.playerId === this.bombanime.currentPlayerId
            );
            if (currentIndex === -1) {
                // 🔥 FIX: Retourner le dernier angle valide au lieu de 0
                return this._lastValidFuseAngle || 0;
            }
            
            const total = this.bombanime.playersData.length;
            
            // Même calcul que getBombanimePlayerStyle
            const offsetAngle = Math.PI / total;
            const angle = ((currentIndex / total) * 2 * Math.PI) - (Math.PI / 2) + offsetAngle;
            
            // Convertir en degrés pour CSS (0° = haut en CSS)
            const result = (angle * 180 / Math.PI) + 90;
            this._lastValidFuseAngle = result;
            return result;
        },
        
        
        // Vérifier si une lettre est dans mon alphabet
        hasLetter(letter) {
            return this.bombanime.myAlphabet.includes(letter);
        },
        
        // Obtenir le message d'erreur formaté
        getBombanimeErrorMessage() {
            const messages = {
                'character_not_found': 'Personnage inconnu',
                'already_used': 'Déjà utilisé !',
                'not_your_turn': 'Ce n\'est pas ton tour',
                'time_expired': 'Trop tard — la mèche était finie',
                'invalid_input': 'Entrée invalide'
            };
            return messages[this.bombanime.lastError] || this.bombanime.lastError;
        },
        
        // Formater le nom de la série pour l'affichage (JujutsuKaisen -> Jujutsu Kaisen)
        getFormattedSerieName() {
            const serieNames = {
                'Naruto': 'Naruto',
                'OnePiece': 'One Piece',
                'Dbz': 'Dragon Ball',
                'Mha': 'My Hero Academia',
                'Bleach': 'Bleach',
                'BlackClover' : 'Black Clover',
                'Jojo': 'Jojo',
                'Hxh': 'Hunter x Hunter',
                'FairyTail': 'Fairy Tail',
                'Pokemon': 'Pokémon',
                'Fma' : 'Fullmetal Alchemist',
                'ChainsawMan' : 'Chainsaw Man',
                'Snk': 'Attack on Titan',
                'DemonSlayer': 'Demon Slayer',
                'JujutsuKaisen': 'Jujutsu Kaisen',
                'Reborn': 'Reborn',
                'DeathNote': 'Death Note',
                'Prota': 'Protagonist',
                'Manganime': 'Manganime',
                // ⚠️ Sans cette ligne le repli rend la CLEF, « Studio », alors
                // que le tiroir annonce « Studios » : deux noms pour la même
                // série, à deux écrans d'écart.
                'Studio': 'Studios'
            };
            return serieNames[this.bombanime.serie] || this.bombanime.serie;
        },
        
        // Obtenir les données d'un joueur par playerId
        getBombanimePlayer(playerId) {
            return this.bombanime.playersData.find(p => p.playerId === playerId);
        },
        
        // Calculer le pourcentage de remplissage du cœur alphabet
        getAlphabetHeartFill() {
            return (this.bombanime.myAlphabet.length / 26) * 100;
        },
    },

}).mount('#app');
