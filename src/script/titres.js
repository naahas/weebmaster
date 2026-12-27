// ════════════════════════════════════════════════════════════════
// 🎖️ LE CATALOGUE DES TITRES — préfixe + suffixe
// ════════════════════════════════════════════════════════════════
//
// ⚠️ Lu des DEUX COTES, comme `niveaux.js` : le navigateur le charge en
// `<script>` avant app.js, le serveur le `require` pour le panneau /admin.
// Ni `import` ni `export` — la balise n est pas un module.
//
// ════════════════════════════════════════════════════════════════
// UN TITRE N EST PAS UN RANG
// ════════════════════════════════════════════════════════════════
// Le RANG (Novice, Apprenti, Combattant, Vétéran, Maître, Légende) se DEDUIT
// du niveau, personne ne le donne, et il s affiche en permanence. Il vit dans
// `niveaux.js`.
//
// Le TITRE se COMPOSE : un préfixe et un suffixe, « Shinigami des ombres ».
// Il ne se déduit de rien — on le gagne, on l achète, ou l hôte le donne — et
// un joueur n en a aucun par défaut. C est le systeme de la v1, repris tel
// quel parce que c est celui que les joueurs connaissent.
//
// ⚠️ CINQ TITRES DE LA V1 ONT ETE RETIRES : Novice, Soldat, Guerrier,
// Commandant et General. Ils formaient l echelle « parties jouées » de la v1,
// c est-a-dire exactement ce que les RANGS font maintenant. Les garder aurait
// donne deux echelles militaires cote a cote — « Soldat » affiche sous
// « VÉTÉRAN » — et personne n aurait su laquelle compte.
// « Capitaine » survit seul : c est le seul des six qui tienne debout sans
// l echelle (un capitaine de Bleach, un capitaine corsaire), et il portait une
// faute en base — « Capitale ».
//
// ⚠️ Quatre autres fautes corrigees au passage, toutes des accents manquants
// de la v1 : Etudiant, Fantome, Garcon, Demon. Un titre s affiche sur l ecran
// d un streamer devant son audience.
//
// ════════════════════════════════════════════════════════════════
// LES SOURCES
// ════════════════════════════════════════════════════════════════
//   'gagne'    — se gagne en jouant. ⚠️ AUCUNE CONDITION N EST ENCORE
//                BRANCHEE : aujourd hui ils se donnent a la main depuis
//                /admin, comme les autres. Le champ existe pour que le jour
//                ou l on branche les conditions, on sache lesquels sont
//                censes s obtenir tout seuls.
//   'boutique' — s achete en rubis. ⚠️ Le `prix: null` ecrit sur chaque ligne
//                est une VALEUR DE DEPART, pas le prix final : il est remplace
//                plus bas par celui de la rarete du titre (voir RARETES).
//                Un prix reste `null` quand aucune rarete ne lui a ete
//                attribuee, et veut alors dire « pas encore en vente »,
//                jamais « gratuit » — c est ce que le panneau et la boutique
//                doivent tester.
//
// ⚠️ L `id` est ce qui est STOCKE en base, pas le nom. Il ne change jamais :
// corriger un nom (comme « Capitale ») doit pouvoir se faire sans que les
// joueurs perdent leur titre. D ou des identifiants sans accent ni espace.

const TITRES_CATALOGUE = [
    // ── Le titre de depart ────────────────────────────────────────
    // ⚠️ `source: 'depart'` — ces deux-la ne se gagnent pas et ne s achetent
    // pas : tout nouveau compte les recoit. Les laisser en `gagne` aurait mis
    // en recompense deux titres que le monde entier porte deja le jour de son
    // inscription. Voir `TITRE_DEPART`, plus bas.
    { id: 'vagabond',     nom: 'Vagabond',      type: 'prefixe', source: 'depart', prix: null },

    // ── Préfixes, a gagner ────────────────────────────────────────
    { id: 'capitaine',    nom: 'Capitaine',     type: 'prefixe', source: 'gagne', prix: null },
    { id: 'shinigami',    nom: 'Shinigami',     type: 'prefixe', source: 'gagne', prix: null },
    { id: 'ninja',        nom: 'Ninja',         type: 'prefixe', source: 'gagne', prix: null },
    { id: 'exorciste',    nom: 'Exorciste',     type: 'prefixe', source: 'gagne', prix: null },
    { id: 'chasseur',     nom: 'Chasseur',      type: 'prefixe', source: 'gagne', prix: null },
    { id: 'pirate',       nom: 'Pirate',        type: 'prefixe', source: 'gagne', prix: null },
    { id: 'chevalier',    nom: 'Chevalier',     type: 'prefixe', source: 'gagne', prix: null },
    { id: 'mage',         nom: 'Mage',          type: 'prefixe', source: 'gagne', prix: null },
    { id: 'ronin',        nom: 'Ronin',         type: 'prefixe', source: 'gagne', prix: null },
    { id: 'ghoule',       nom: 'Ghoule',        type: 'prefixe', source: 'gagne', prix: null },
    { id: 'samurai',      nom: 'Samurai',       type: 'prefixe', source: 'gagne', prix: null },
    { id: 'saiyan',       nom: 'Saiyan',        type: 'prefixe', source: 'gagne', prix: null },
    { id: 'alchimiste',   nom: 'Alchimiste',    type: 'prefixe', source: 'gagne', prix: null },
    { id: 'gardien',      nom: 'Gardien',       type: 'prefixe', source: 'gagne', prix: null },
    { id: 'hollow',       nom: 'Hollow',        type: 'prefixe', source: 'gagne', prix: null },

    // ── Préfixes, en boutique ─────────────────────────────────────
    { id: 'idiot',        nom: 'Idiot',         type: 'prefixe', source: 'boutique', prix: null },
    { id: 'singe',        nom: 'Singe',         type: 'prefixe', source: 'boutique', prix: null },
    { id: 'etudiant',     nom: 'Étudiant',      type: 'prefixe', source: 'boutique', prix: null },
    { id: 'requin',       nom: 'Requin',        type: 'prefixe', source: 'boutique', prix: null },
    { id: 'paisible',     nom: 'Paisible',      type: 'prefixe', source: 'boutique', prix: null },
    { id: 'deux',         nom: 'Deux',          type: 'prefixe', source: 'boutique', prix: null },
    { id: 'garcon',       nom: 'Garçon',        type: 'prefixe', source: 'boutique', prix: null },
    { id: 'fille',        nom: 'Fille',         type: 'prefixe', source: 'boutique', prix: null },
    { id: 'flingue',      nom: 'Flingue',       type: 'prefixe', source: 'boutique', prix: null },
    { id: 'expert',       nom: 'Expert',        type: 'prefixe', source: 'boutique', prix: null },
    { id: 'renegat',      nom: 'Renégat',       type: 'prefixe', source: 'boutique', prix: null },
    { id: 'fantome',      nom: 'Fantôme',       type: 'prefixe', source: 'boutique', prix: null },
    { id: 'ami',          nom: 'Ami',           type: 'prefixe', source: 'boutique', prix: null },
    { id: 'espace',       nom: 'Espace',        type: 'prefixe', source: 'boutique', prix: null },
    { id: 'clan',         nom: 'Clan',          type: 'prefixe', source: 'boutique', prix: null },
    { id: 'sensei',       nom: 'Sensei',        type: 'prefixe', source: 'boutique', prix: null },
    { id: 'sauveur',      nom: 'Sauveur',       type: 'prefixe', source: 'boutique', prix: null },
    { id: 'purificateur', nom: 'Purificateur',  type: 'prefixe', source: 'boutique', prix: null },
    { id: 'symbole',      nom: 'Symbole',       type: 'prefixe', source: 'boutique', prix: null },
    { id: 'demon',        nom: 'Démon',         type: 'prefixe', source: 'boutique', prix: null },
    { id: 'ultime_p',     nom: 'Ultime',        type: 'prefixe', source: 'boutique', prix: null },
    { id: 'genie',        nom: 'Génie',         type: 'prefixe', source: 'boutique', prix: null },
    { id: 'etoile',       nom: 'Étoile',        type: 'prefixe', source: 'boutique', prix: null },
    { id: 'magicien',     nom: 'Magicien',      type: 'prefixe', source: 'boutique', prix: null },
    { id: 'empereur',     nom: 'Empereur',      type: 'prefixe', source: 'boutique', prix: null },
    { id: 'leplusgrand',  nom: 'Le plus grand', type: 'prefixe', source: 'boutique', prix: null },
    { id: 'heros',        nom: 'Héros',         type: 'prefixe', source: 'boutique', prix: null },
    { id: 'ange',         nom: 'Ange',          type: 'prefixe', source: 'boutique', prix: null },
    // ── Les 27 prefixes choisis le 18 dec. 2026 (/prototypes/titres-candidats) ──
    { id: 'archer',        nom: 'Archer',        type: 'prefixe', source: 'boutique', prix: null },
    { id: 'dresseur',      nom: 'Dresseur',      type: 'prefixe', source: 'boutique', prix: null },
    { id: 'sbire',         nom: 'Sbire',         type: 'prefixe', source: 'boutique', prix: null },
    { id: 'shinobi',       nom: 'Shinobi',       type: 'prefixe', source: 'boutique', prix: null },
    { id: 'sorcier',       nom: 'Sorcier',       type: 'prefixe', source: 'boutique', prix: null },
    { id: 'mercenaire',    nom: 'Mercenaire',    type: 'prefixe', source: 'boutique', prix: null },
    { id: 'moine',         nom: 'Moine',         type: 'prefixe', source: 'boutique', prix: null },
    { id: 'detective',     nom: 'Détective',     type: 'prefixe', source: 'boutique', prix: null },
    { id: 'rival',         nom: 'Rival',         type: 'prefixe', source: 'boutique', prix: null },
    { id: 'invocateur',    nom: 'Invocateur',    type: 'prefixe', source: 'boutique', prix: null },
    { id: 'epeiste',       nom: 'Épéiste',       type: 'prefixe', source: 'boutique', prix: null },
    { id: 'commandant',    nom: 'Commandant',    type: 'prefixe', source: 'boutique', prix: null },
    { id: 'pilote',        nom: 'Pilote',        type: 'prefixe', source: 'boutique', prix: null },
    { id: 'lieutenant',    nom: 'Lieutenant',    type: 'prefixe', source: 'boutique', prix: null },
    { id: 'amiral',        nom: 'Amiral',        type: 'prefixe', source: 'boutique', prix: null },
    { id: 'titan',         nom: 'Titan',         type: 'prefixe', source: 'boutique', prix: null },
    { id: 'prodige',       nom: 'Prodige',       type: 'prefixe', source: 'boutique', prix: null },
    { id: 'vampire',       nom: 'Vampire',       type: 'prefixe', source: 'boutique', prix: null },
    { id: 'protagoniste',  nom: 'Protagoniste',  type: 'prefixe', source: 'boutique', prix: null },
    { id: 'necromancien',  nom: 'Nécromancien',  type: 'prefixe', source: 'boutique', prix: null },
    { id: 'pilier',        nom: 'Pilier',        type: 'prefixe', source: 'boutique', prix: null },
    { id: 'assassin',      nom: 'Assassin',      type: 'prefixe', source: 'boutique', prix: null },
    { id: 'elu',           nom: 'Élu',           type: 'prefixe', source: 'boutique', prix: null },
    { id: 'sage',          nom: 'Sage',          type: 'prefixe', source: 'boutique', prix: null },
    { id: 'roi',           nom: 'Roi',           type: 'prefixe', source: 'boutique', prix: null },
    { id: 'shogun',        nom: 'Shogun',        type: 'prefixe', source: 'boutique', prix: null },
    { id: 'dragon',        nom: 'Dragon',        type: 'prefixe', source: 'boutique', prix: null },
    // ── 2e tournee, 18 dec. 2026 : 28 prefixes SANS vocabulaire anime (/prototypes/titres-candidats) ──
    { id: 'ermite',      nom: 'Ermite',     type: 'prefixe', source: 'boutique', prix: null },
    { id: 'nomade',      nom: 'Nomade',     type: 'prefixe', source: 'boutique', prix: null },
    { id: 'voyageur',    nom: 'Voyageur',   type: 'prefixe', source: 'boutique', prix: null },
    { id: 'reveur',      nom: 'Rêveur',     type: 'prefixe', source: 'boutique', prix: null },
    { id: 'poete',       nom: 'Poète',      type: 'prefixe', source: 'boutique', prix: null },
    { id: 'stagiaire',   nom: 'Stagiaire',  type: 'prefixe', source: 'boutique', prix: null },
    { id: 'touriste',    nom: 'Touriste',   type: 'prefixe', source: 'boutique', prix: null },
    { id: 'clown',       nom: 'Clown',      type: 'prefixe', source: 'boutique', prix: null },
    { id: 'loup',        nom: 'Loup',       type: 'prefixe', source: 'boutique', prix: null },
    { id: 'lion',        nom: 'Lion',       type: 'prefixe', source: 'boutique', prix: null },
    { id: 'serpent',     nom: 'Serpent',    type: 'prefixe', source: 'boutique', prix: null },
    { id: 'golem',       nom: 'Golem',      type: 'prefixe', source: 'boutique', prix: null },
    { id: 'baron',       nom: 'Baron',      type: 'prefixe', source: 'boutique', prix: null },
    { id: 'comte',       nom: 'Comte',      type: 'prefixe', source: 'boutique', prix: null },
    { id: 'champion',    nom: 'Champion',   type: 'prefixe', source: 'boutique', prix: null },
    { id: 'gladiateur',  nom: 'Gladiateur', type: 'prefixe', source: 'boutique', prix: null },
    { id: 'brigand',     nom: 'Brigand',    type: 'prefixe', source: 'boutique', prix: null },
    { id: 'corsaire',    nom: 'Corsaire',   type: 'prefixe', source: 'boutique', prix: null },
    { id: 'spectre',     nom: 'Spectre',    type: 'prefixe', source: 'boutique', prix: null },
    { id: 'duc',         nom: 'Duc',        type: 'prefixe', source: 'boutique', prix: null },
    { id: 'prince',      nom: 'Prince',     type: 'prefixe', source: 'boutique', prix: null },
    { id: 'stratege',    nom: 'Stratège',   type: 'prefixe', source: 'boutique', prix: null },
    { id: 'oracle',      nom: 'Oracle',     type: 'prefixe', source: 'boutique', prix: null },
    { id: 'bourreau',    nom: 'Bourreau',   type: 'prefixe', source: 'boutique', prix: null },
    { id: 'prophete',    nom: 'Prophète',   type: 'prefixe', source: 'boutique', prix: null },
    { id: 'tyran',       nom: 'Tyran',      type: 'prefixe', source: 'boutique', prix: null },
    { id: 'seigneur',    nom: 'Seigneur',   type: 'prefixe', source: 'boutique', prix: null },
    { id: 'hydre',       nom: 'Hydre',      type: 'prefixe', source: 'boutique', prix: null },

    // ── Le suffixe de depart ──────────────────────────────────────
    // Son pendant : « Vagabond de l'aube », le titre de tout arrivant.
    { id: 'delaube',      nom: "de l'aube",     type: 'suffixe', source: 'depart', prix: null },

    // ── Suffixes, a gagner ────────────────────────────────────────
    { id: 'courageux',    nom: 'courageux',     type: 'suffixe', source: 'gagne', prix: null },
    { id: 'desombres',    nom: 'des ombres',    type: 'suffixe', source: 'gagne', prix: null },
    { id: 'intrepide',    nom: 'intrépide',     type: 'suffixe', source: 'gagne', prix: null },
    { id: 'legendaire',   nom: 'légendaire',    type: 'suffixe', source: 'gagne', prix: null },
    { id: 'duchaos',      nom: 'du chaos',      type: 'suffixe', source: 'gagne', prix: null },
    { id: 'eternel',      nom: 'éternel',       type: 'suffixe', source: 'gagne', prix: null },
    { id: 'solitaire',    nom: 'solitaire',     type: 'suffixe', source: 'gagne', prix: null },

    // ── Suffixes, en boutique ─────────────────────────────────────
    // ⚠️ Trois d entre eux portent le meme nom qu un prefixe (paisible,
    // renégat, ultime) : ce ne sont PAS des doublons, ils occupent deux
    // emplacements differents — « Paisible ultime » se compose des deux. D ou
    // les identifiants suffixes `_p` / `_s`, qui ne doivent pas se confondre.
    { id: 'cool',         nom: 'cool',          type: 'suffixe', source: 'boutique', prix: null },
    { id: 'delaplebe',    nom: 'de la plèbe',   type: 'suffixe', source: 'boutique', prix: null },
    { id: 'triste',       nom: 'triste',        type: 'suffixe', source: 'boutique', prix: null },
    { id: 'paisible_s',   nom: 'paisible',      type: 'suffixe', source: 'boutique', prix: null },
    { id: 'constant',     nom: 'constant',      type: 'suffixe', source: 'boutique', prix: null },
    { id: 'capillaire',   nom: 'capillaire',    type: 'suffixe', source: 'boutique', prix: null },
    { id: 'bipolaire',    nom: 'bipolaire',     type: 'suffixe', source: 'boutique', prix: null },
    { id: 'riche',        nom: 'riche',         type: 'suffixe', source: 'boutique', prix: null },
    { id: 'renegat_s',    nom: 'renégat',       type: 'suffixe', source: 'boutique', prix: null },
    { id: 'chauve',       nom: 'chauve',        type: 'suffixe', source: 'boutique', prix: null },
    { id: 'maudit',       nom: 'maudit',        type: 'suffixe', source: 'boutique', prix: null },
    { id: 'celeste',      nom: 'céleste',       type: 'suffixe', source: 'boutique', prix: null },
    { id: 'desabysses',   nom: 'des abysses',   type: 'suffixe', source: 'boutique', prix: null },
    { id: 'duclan',       nom: 'du clan',       type: 'suffixe', source: 'boutique', prix: null },
    { id: 'deloyaute',    nom: 'de loyauté',    type: 'suffixe', source: 'boutique', prix: null },
    { id: 'ultime_s',     nom: 'ultime',        type: 'suffixe', source: 'boutique', prix: null },
    { id: 'gris',         nom: 'gris',          type: 'suffixe', source: 'boutique', prix: null },
    { id: 'supreme',      nom: 'suprême',       type: 'suffixe', source: 'boutique', prix: null },
    { id: 'delavie',      nom: 'de la vie',     type: 'suffixe', source: 'boutique', prix: null },
    { id: 'rose',         nom: 'rose',          type: 'suffixe', source: 'boutique', prix: null },
    { id: 'delinfini',    nom: "de l'infini",   type: 'suffixe', source: 'boutique', prix: null },
    { id: 'detous',       nom: 'de tous',       type: 'suffixe', source: 'boutique', prix: null },
    { id: 'etoile_s',     nom: 'étoilé',        type: 'suffixe', source: 'boutique', prix: null },
    { id: 'adorable',     nom: 'adorable',      type: 'suffixe', source: 'boutique', prix: null },
    { id: 'defeu',        nom: 'de feu',        type: 'suffixe', source: 'boutique', prix: null },
    { id: 'delamort',     nom: 'de la mort',    type: 'suffixe', source: 'boutique', prix: null },
    { id: 'vert',         nom: 'vert',          type: 'suffixe', source: 'boutique', prix: null },
    { id: 'delombre',     nom: "de l'ombre",    type: 'suffixe', source: 'boutique', prix: null },
    { id: 'jaune',        nom: 'jaune',         type: 'suffixe', source: 'boutique', prix: null },
    { id: 'dufutur',      nom: 'du futur',      type: 'suffixe', source: 'boutique', prix: null },
    { id: 'delapaix',     nom: 'de la paix',    type: 'suffixe', source: 'boutique', prix: null },
    { id: 'violet',       nom: 'violet',        type: 'suffixe', source: 'boutique', prix: null },
    { id: 'rouge',        nom: 'rouge',         type: 'suffixe', source: 'boutique', prix: null },
    { id: 'bleu',         nom: 'bleu',          type: 'suffixe', source: 'boutique', prix: null },
    { id: 'divin',        nom: 'divin',         type: 'suffixe', source: 'boutique', prix: null },
    { id: 'blanc',        nom: 'blanc',         type: 'suffixe', source: 'boutique', prix: null },
    { id: 'noir',         nom: 'noir',          type: 'suffixe', source: 'boutique', prix: null },
    // ── Les 48 suffixes choisis le 18 dec. 2026 (/prototypes/titres-candidats) ──
    { id: 'enretard',      nom: 'en retard',     type: 'suffixe', source: 'boutique', prix: null },
    { id: 'dudimanche',    nom: 'du dimanche',   type: 'suffixe', source: 'boutique', prix: null },
    { id: 'affame',        nom: 'affamé',        type: 'suffixe', source: 'boutique', prix: null },
    { id: 'endormi',       nom: 'endormi',       type: 'suffixe', source: 'boutique', prix: null },
    { id: 'desecondezone', nom: 'de seconde zone', type: 'suffixe', source: 'boutique', prix: null },
    { id: 'aubandeau',     nom: 'au bandeau',    type: 'suffixe', source: 'boutique', prix: null },
    { id: 'delafeuille',   nom: 'de la Feuille', type: 'suffixe', source: 'boutique', prix: null },
    { id: 'dusable',       nom: 'du Sable',      type: 'suffixe', source: 'boutique', prix: null },
    { id: 'delabrume',     nom: 'de la Brume',   type: 'suffixe', source: 'boutique', prix: null },
    { id: 'delaroche',     nom: 'de la Roche',   type: 'suffixe', source: 'boutique', prix: null },
    { id: 'desmurs',       nom: 'des Murs',      type: 'suffixe', source: 'boutique', prix: null },
    { id: 'duciel',        nom: 'du Ciel',       type: 'suffixe', source: 'boutique', prix: null },
    { id: 'dacier',        nom: "d'acier",       type: 'suffixe', source: 'boutique', prix: null },
    { id: 'dejade',        nom: 'de jade',       type: 'suffixe', source: 'boutique', prix: null },
    { id: 'desmarees',     nom: 'des marées',    type: 'suffixe', source: 'boutique', prix: null },
    { id: 'descimes',      nom: 'des Cimes',     type: 'suffixe', source: 'boutique', prix: null },
    { id: 'sansvisage',    nom: 'sans visage',   type: 'suffixe', source: 'boutique', prix: null },
    { id: 'oublie',        nom: 'oublié',        type: 'suffixe', source: 'boutique', prix: null },
    { id: 'borgne',        nom: 'borgne',        type: 'suffixe', source: 'boutique', prix: null },
    { id: 'decendre',      nom: 'de cendre',     type: 'suffixe', source: 'boutique', prix: null },
    { id: 'masque',        nom: 'masqué',        type: 'suffixe', source: 'boutique', prix: null },
    { id: 'decristal',     nom: 'de cristal',    type: 'suffixe', source: 'boutique', prix: null },
    { id: 'deglace',       nom: 'de glace',      type: 'suffixe', source: 'boutique', prix: null },
    { id: 'delafoudre',    nom: 'de la foudre',  type: 'suffixe', source: 'boutique', prix: null },
    { id: 'auxyeuxrouges', nom: 'aux yeux rouges', type: 'suffixe', source: 'boutique', prix: null },
    { id: 'ecarlate',      nom: 'écarlate',      type: 'suffixe', source: 'boutique', prix: null },
    { id: 'sanguinaire',   nom: 'sanguinaire',   type: 'suffixe', source: 'boutique', prix: null },
    { id: 'dechu',         nom: 'déchu',         type: 'suffixe', source: 'boutique', prix: null },
    { id: 'reincarne',     nom: 'réincarné',     type: 'suffixe', source: 'boutique', prix: null },
    { id: 'eneveil',       nom: 'en éveil',      type: 'suffixe', source: 'boutique', prix: null },
    { id: 'libere',        nom: 'libéré',        type: 'suffixe', source: 'boutique', prix: null },
    { id: 'desmillelames', nom: 'des mille lames', type: 'suffixe', source: 'boutique', prix: null },
    { id: 'dusang',        nom: 'du sang',       type: 'suffixe', source: 'boutique', prix: null },
    { id: 'delalune',      nom: 'de la Lune',    type: 'suffixe', source: 'boutique', prix: null },
    { id: 'desenfers',     nom: 'des Enfers',    type: 'suffixe', source: 'boutique', prix: null },
    { id: 'delorage',      nom: "de l'orage",    type: 'suffixe', source: 'boutique', prix: null },
    { id: 'duvent',        nom: 'du vent',       type: 'suffixe', source: 'boutique', prix: null },
    { id: 'errant',        nom: 'errant',        type: 'suffixe', source: 'boutique', prix: null },
    { id: 'sansnom',       nom: 'sans nom',      type: 'suffixe', source: 'boutique', prix: null },
    { id: 'enpls',         nom: 'en PLS',        type: 'suffixe', source: 'boutique', prix: null },
    { id: 'desflammesnoires', nom: 'des flammes noires', type: 'suffixe', source: 'boutique', prix: null },
    { id: 'dessixchemins', nom: 'des six chemins', type: 'suffixe', source: 'boutique', prix: null },
    { id: 'delapocalypse', nom: "de l'apocalypse", type: 'suffixe', source: 'boutique', prix: null },
    { id: 'duneant',       nom: 'du Néant',      type: 'suffixe', source: 'boutique', prix: null },
    { id: 'immortel',      nom: 'immortel',      type: 'suffixe', source: 'boutique', prix: null },
    { id: 'absolu',        nom: 'absolu',        type: 'suffixe', source: 'boutique', prix: null },
    { id: 'invaincu',      nom: 'invaincu',      type: 'suffixe', source: 'boutique', prix: null },
    { id: 'interdit',      nom: 'interdit',      type: 'suffixe', source: 'boutique', prix: null },
    // ── 2e tournee, 18 dec. 2026 : 24 suffixes SANS vocabulaire anime ──
    { id: 'fier',        nom: 'fier',       type: 'suffixe', source: 'boutique', prix: null },
    { id: 'envacances',  nom: 'en vacances', type: 'suffixe', source: 'boutique', prix: null },
    { id: 'alaretraite', nom: 'à la retraite', type: 'suffixe', source: 'boutique', prix: null },
    { id: 'doccasion',   nom: "d'occasion", type: 'suffixe', source: 'boutique', prix: null },
    { id: 'duquartier',  nom: 'du quartier', type: 'suffixe', source: 'boutique', prix: null },
    { id: 'enpyjama',    nom: 'en pyjama',  type: 'suffixe', source: 'boutique', prix: null },
    { id: 'debonnehumeur', nom: 'de bonne humeur', type: 'suffixe', source: 'boutique', prix: null },
    { id: 'dudesert',    nom: 'du désert',  type: 'suffixe', source: 'boutique', prix: null },
    { id: 'silencieux',  nom: 'silencieux', type: 'suffixe', source: 'boutique', prix: null },
    { id: 'melancolique', nom: 'mélancolique', type: 'suffixe', source: 'boutique', prix: null },
    { id: 'fidele',      nom: 'fidèle',     type: 'suffixe', source: 'boutique', prix: null },
    { id: 'ruse',        nom: 'rusé',       type: 'suffixe', source: 'boutique', prix: null },
    { id: 'delete',      nom: "de l'été",   type: 'suffixe', source: 'boutique', prix: null },
    { id: 'ducrepuscule', nom: 'du crépuscule', type: 'suffixe', source: 'boutique', prix: null },
    { id: 'destempetes', nom: 'des tempêtes', type: 'suffixe', source: 'boutique', prix: null },
    { id: 'duboutdumonde', nom: 'du bout du monde', type: 'suffixe', source: 'boutique', prix: null },
    { id: 'desbasfonds', nom: 'des bas-fonds', type: 'suffixe', source: 'boutique', prix: null },
    { id: 'ensursis',    nom: 'en sursis',  type: 'suffixe', source: 'boutique', prix: null },
    { id: 'aucoeurpur',  nom: 'au cœur pur', type: 'suffixe', source: 'boutique', prix: null },
    { id: 'vengeur',     nom: 'vengeur',    type: 'suffixe', source: 'boutique', prix: null },
    { id: 'sanspeur',    nom: 'sans peur',  type: 'suffixe', source: 'boutique', prix: null },
    { id: 'sanspitie',   nom: 'sans pitié', type: 'suffixe', source: 'boutique', prix: null },
    { id: 'couronne',    nom: 'couronné',   type: 'suffixe', source: 'boutique', prix: null },
    { id: 'implacable',  nom: 'implacable', type: 'suffixe', source: 'boutique', prix: null },
    // 22 dec. 2026, 3e tournee (choisis par Adem sur /prototypes-titres-candidats.html, aucun lie a une serie)
    { id: 'paladin',      nom: 'Paladin', type: 'prefixe', source: 'boutique', prix: null },
    { id: 'druide',       nom: 'Druide', type: 'prefixe', source: 'boutique', prix: null },
    { id: 'sentinelle',   nom: 'Sentinelle', type: 'prefixe', source: 'boutique', prix: null },
    { id: 'heraut',       nom: 'Héraut', type: 'prefixe', source: 'boutique', prix: null },
    { id: 'fleau',        nom: 'Fléau', type: 'prefixe', source: 'boutique', prix: null },
    { id: 'colosse',      nom: 'Colosse', type: 'prefixe', source: 'boutique', prix: null },
    { id: 'phenix',       nom: 'Phénix', type: 'prefixe', source: 'boutique', prix: null },
    { id: 'tigre',        nom: 'Tigre', type: 'prefixe', source: 'boutique', prix: null },
    { id: 'faucon',       nom: 'Faucon', type: 'prefixe', source: 'boutique', prix: null },
    { id: 'chimere',      nom: 'Chimère', type: 'prefixe', source: 'boutique', prix: null },
    { id: 'forgeron',     nom: 'Forgeron', type: 'prefixe', source: 'boutique', prix: null },
    { id: 'navigateur',   nom: 'Navigateur', type: 'prefixe', source: 'boutique', prix: null },
    { id: 'pelerin',      nom: 'Pèlerin', type: 'prefixe', source: 'boutique', prix: null },
    { id: 'duelliste',    nom: 'Duelliste', type: 'prefixe', source: 'boutique', prix: null },
    { id: 'otaku',        nom: 'Otaku', type: 'prefixe', source: 'boutique', prix: null },
    { id: 'duzenith',     nom: 'du zénith', type: 'suffixe', source: 'boutique', prix: null },
    { id: 'dargent',      nom: "d'argent", type: 'suffixe', source: 'boutique', prix: null },
    { id: 'dor',          nom: "d'or", type: 'suffixe', source: 'boutique', prix: null },
    { id: 'desneiges',    nom: 'des neiges', type: 'suffixe', source: 'boutique', prix: null },
    { id: 'delaurore',    nom: "de l'aurore", type: 'suffixe', source: 'boutique', prix: null },
    { id: 'ausommet',     nom: 'au sommet', type: 'suffixe', source: 'boutique', prix: null },
    { id: 'enmission',    nom: 'en mission', type: 'suffixe', source: 'boutique', prix: null },
    { id: 'sanslimite',   nom: 'sans limite', type: 'suffixe', source: 'boutique', prix: null },
    { id: 'imprevisible', nom: 'imprévisible', type: 'suffixe', source: 'boutique', prix: null },
    { id: 'inarretable',  nom: 'inarrêtable', type: 'suffixe', source: 'boutique', prix: null },
    { id: 'entranse',     nom: 'en transe', type: 'suffixe', source: 'boutique', prix: null },
    { id: 'aukatana',     nom: 'au katana', type: 'suffixe', source: 'boutique', prix: null },
    { id: 'alacape',      nom: 'à la cape', type: 'suffixe', source: 'boutique', prix: null },
    { id: 'dumultivers',  nom: 'du Multivers', type: 'suffixe', source: 'boutique', prix: null },
    { id: 'delarene',     nom: "de l'arène", type: 'suffixe', source: 'boutique', prix: null },

    // 🎁 LES TITRES DU CADEAU DE LA 1.8 (Adem, 22 dec. 2026) — offerts aux joueurs inscrits avec au moins
    // cinq parties, par scripts/cadeau-fondateur.js. ⚠️ source: 'cadeau' : ni vendus (la boutique ne prend que
    // 'boutique'), ni rembourses par « Tout rendre ». Ils ne se gagneront plus : c est ce qui leur donne leur prix.
    { id: 'fondateur',    nom: 'Fondateur',     type: 'prefixe', source: 'cadeau', prix: null },
    { id: 'delagenese',   nom: 'de la genèse',  type: 'suffixe', source: 'cadeau', prix: null },
    // 🎄 Noel 2026 — offerts des trois parties, par le courrier.
    { id: 'perefouettard', nom: 'Père Fouettard', type: 'prefixe', source: 'cadeau', prix: null },
    { id: 'dureveillon',   nom: 'du réveillon',   type: 'suffixe', source: 'cadeau', prix: null },
];

// ════════════════════════════════════════════════════════════════
// 💎 LES CINQ RARETES — ce qui fixe le prix, et ce qui le dessine
// ════════════════════════════════════════════════════════════════
//
// ⚠️ UNE RARETE PLUTOT QU UN PRIX PAR TITRE, et la raison n est pas la
// paresse : un prix est un nombre, une rarete est un LANGAGE. La boutique
// doit poser soixante-cinq cartes cote a cote ; sans paliers elles seraient
// toutes identiques a un chiffre pres, et rien a l ecran ne dirait laquelle
// vaut le detour. Avec cinq paliers, la bordure, la lueur et le mot suffisent
// — on lit la valeur avant de lire le prix.
//
// ⚠️ ET SURTOUT : soixante-cinq prix ecrits a la main DERIVENT. Le jour ou le
// bareme des rubis bouge, il faudrait rouvrir soixante-cinq lignes et esperer
// n en oublier aucune. Ici, cinq nombres.
//
// ⚠️ LES PRIX SONT ANCRES SUR CE QU UNE PARTIE RAPPORTE, pas choisis au
// hasard : une partie rend 200 a 2 000 rubis selon le mode et la victoire
// (voir `BAREME` dans server-comptes.js). Donc, en parties de Classic :
//
//     Commun       2 500   ~2 a 5 parties      le premier achat du soir
//     Rare         8 000   ~5 a 16 parties     une soiree
//     Epique      25 000   ~15 a 50 parties    une semaine
//     Legendaire  60 000   ~30 a 120 parties   un mois
//     Mythique   150 000   ~75 a 300 parties   on en portera un, pas quatre
//
// ⚠️ Les prix de la v1 (100 a 55 000, ou 500 a 260 000 selon l endroit ou on
// les lisait) ne sont PAS repris : ils etaient adosses a une autre economie.
const RARETES = [
    { id: 'commun',     nom: 'Commun',     prix:   2500, couleur: '#9a9aa2' },
    { id: 'rare',       nom: 'Rare',       prix:   8000, couleur: '#4ea8ff' },
    { id: 'epique',     nom: 'Épique',     prix:  25000, couleur: '#b56cff' },
    { id: 'legendaire', nom: 'Légendaire', prix:  60000, couleur: '#FFA500' },
    // ⚠️ Le mythique est le SEUL a porter deux couleurs. C est voulu : il doit
    // se reconnaitre de loin, sans lire le mot, au milieu d une grille.
    { id: 'mythique',   nom: 'Mythique',   prix: 150000, couleur: '#ff3d71', couleur2: '#FFD700' },
];

const RARETES_PAR_ID = {};
for (const r of RARETES) RARETES_PAR_ID[r.id] = r;

// ⚠️ UNE TABLE A PART, ET PAS UN CHAMP SUR CHAQUE LIGNE DU CATALOGUE.
// Ecrire `rarete:` sur soixante-cinq lignes marche aussi — jusqu au jour ou
// l une d elles est oubliee. Rien ne l aurait signale : le titre serait
// simplement reste invisible en boutique, et il aurait fallu le remarquer a
// l œil. Rassembles ici, les cinq groupes se COMPTENT, et `TITRES_SANS_RARETE`
// plus bas nomme ceux qui manquent.
//
// ⚠️ LA PYRAMIDE EST VOULUE : 21 communs, 16 rares, 14 epiques, 10
// legendaires, 4 mythiques. Un catalogue plat ou tout est legendaire ne
// recompense plus rien.
//
// ⚠️ LE CRITERE EST CE QU ON A ENVIE DE PORTER, pas la longueur du mot ni
// l ordre alphabetique. « Idiot » et « chauve » sont des blagues qu on
// s offre tout de suite ; « Empereur » et « divin » sont ce vers quoi on
// joue. Un titre qu on porte s affiche sous son pseudo devant les autres
// joueurs : c est la seule echelle qui compte.
const RARETE_DES_TITRES = {
    commun: [
        // Prefixes — les titres qu on prend pour rire, ou pour commencer.
        'idiot', 'singe', 'etudiant', 'deux', 'garcon', 'fille', 'ami',
        // Suffixes — les couleurs simples et les traits de caractere.
        'cool', 'delaplebe', 'triste', 'paisible_s', 'constant', 'capillaire',
        'bipolaire', 'chauve', 'gris', 'rose', 'vert', 'jaune', 'detous', 'adorable',
        // 18 dec. 2026
        'archer', 'dresseur', 'sbire', 'enretard', 'dudimanche', 'affame', 'endormi', 'desecondezone', 'aubandeau', 'enpls',
        // 18 dec. 2026, 2e tournee
        'ermite', 'nomade', 'voyageur', 'reveur', 'poete', 'stagiaire', 'touriste', 'clown', 'fier', 'envacances', 'alaretraite', 'doccasion', 'duquartier', 'enpyjama', 'debonnehumeur',
        // 22 dec. 2026, 3e tournee
        'otaku', 'pelerin', 'forgeron', 'enmission', 'desneiges', 'ausommet',
    ],
    rare: [
        'expert', 'renegat', 'clan', 'espace', 'symbole', 'flingue', 'paisible',
        'renegat_s', 'duclan', 'riche', 'delapaix', 'noir', 'blanc', 'rouge', 'bleu', 'violet',
        // 18 dec. 2026
        'shinobi', 'sorcier', 'mercenaire', 'moine', 'detective', 'rival', 'invocateur', 'epeiste', 'commandant', 'pilote', 'lieutenant', 'delafeuille', 'dusable', 'delabrume', 'delaroche', 'desmurs', 'duciel', 'dacier', 'dejade', 'desmarees', 'descimes', 'sansvisage', 'oublie', 'borgne', 'decendre', 'masque', 'decristal', 'errant', 'sansnom',
        // 18 dec. 2026, 2e tournee
        'loup', 'lion', 'serpent', 'golem', 'baron', 'comte', 'champion', 'gladiateur', 'brigand', 'corsaire', 'dudesert', 'silencieux', 'melancolique', 'fidele', 'ruse', 'delete',
        // 22 dec. 2026, 3e tournee — l argent en rare, l or un cran au-dessus
        'tigre', 'faucon', 'navigateur', 'duelliste', 'sentinelle', 'dargent', 'alacape', 'aukatana', 'entranse', 'delarene',
    ],
    epique: [
        'sensei', 'sauveur', 'purificateur', 'magicien', 'etoile', 'fantome', 'requin',
        'maudit', 'defeu', 'delombre', 'dufutur', 'deloyaute', 'etoile_s', 'delavie',
        // 18 dec. 2026
        'amiral', 'titan', 'prodige', 'vampire', 'protagoniste', 'necromancien', 'pilier', 'assassin', 'deglace', 'delafoudre', 'auxyeuxrouges', 'ecarlate', 'sanguinaire', 'dechu', 'reincarne', 'eneveil', 'libere', 'desmillelames', 'dusang', 'delalune', 'desenfers', 'delorage', 'duvent',
        // 18 dec. 2026, 2e tournee
        'spectre', 'duc', 'prince', 'stratege', 'oracle', 'bourreau', 'ducrepuscule', 'destempetes', 'duboutdumonde', 'desbasfonds', 'ensursis', 'aucoeurpur', 'vengeur', 'sanspeur',
        // 22 dec. 2026, 3e tournee
        'paladin', 'druide', 'heraut', 'colosse', 'chimere', 'dor', 'delaurore', 'duzenith', 'imprevisible',
    ],
    legendaire: [
        'demon', 'ange', 'heros', 'genie', 'ultime_p',
        'supreme', 'ultime_s', 'celeste', 'delamort', 'desabysses',
        // 18 dec. 2026
        'elu', 'sage', 'roi', 'shogun', 'dragon', 'desflammesnoires', 'dessixchemins', 'delapocalypse', 'duneant', 'immortel', 'absolu', 'invaincu', 'interdit',
        // 18 dec. 2026, 2e tournee
        'prophete', 'tyran', 'seigneur', 'hydre', 'sanspitie', 'couronne', 'implacable',
        // 22 dec. 2026, 3e tournee
        'phenix', 'fleau', 'sanslimite', 'inarretable', 'dumultivers',
    ],
    mythique: [
        // ⚠️ QUATRE, ET PAS UN DE PLUS. Le sommet d une echelle cesse d etre un
        // sommet des qu on y met du monde. Deux prefixes, deux suffixes : de
        // quoi composer « Le plus grand divin » si on y tient vraiment.
        'empereur', 'leplusgrand',
        'divin', 'delinfini',
    ],
};

// ── Application, et le filet ──────────────────────────────────────
// ⚠️ ON N ECRIT QUE SUR LES TITRES DE LA BOUTIQUE. Un titre qui se GAGNE n a
// pas de prix : lui en poser un le mettrait en vente par accident, et la
// recompense d un exploit s acheterait au comptant.
// 💎 L ECHELLE DES TITRES, A PART (Adem, 18 dec. 2026) : « le plus cher doit valoir 50 000 ».
// Celle de RARETES (2 500 → 150 000) reste celle des cosmetiques, qui la lisent aussi : la baisser la-bas
// aurait baisse les cadres en meme temps. Un titre se lit sous un pseudo, il vaut moins qu un objet.
const PRIX_TITRE = { commun: 2000, rare: 6000, epique: 15000, legendaire: 30000, mythique: 50000 };
const TITRES_SANS_RARETE = [];   // ceux de la boutique qu on a oublies
const RARETES_INCONNUES = [];    // les identifiants de la table qui n existent pas

for (const [idRarete, ids] of Object.entries(RARETE_DES_TITRES)) {
    for (const id of ids) {
        const t = TITRES_CATALOGUE.find((x) => x.id === id);
        // Une faute de frappe dans la table ci-dessus donnerait un titre
        // introuvable, et donc un titre du catalogue sans prix a l autre bout.
        // On la nomme plutot que de la laisser passer en silence.
        if (!t) { RARETES_INCONNUES.push(id); continue; }
        if (t.source !== 'boutique') { RARETES_INCONNUES.push(id + ' (n est pas en boutique)'); continue; }
        t.rarete = idRarete;
        t.prix = PRIX_TITRE[idRarete] != null ? PRIX_TITRE[idRarete] : RARETES_PAR_ID[idRarete].prix;
    }
}

// 💎 PRIX POSES A LA MAIN — ils priment sur celui de la rarete (Adem, 18 dec. 2026).
// La rarete reste la sienne (sa couleur, son rang dans le tri) ; seul le prix change.
const PRIX_FIXES = { heros: 50000, leplusgrand: 11000 };   // 90 000 le temps d un apres-midi, ramene au plafond de 50 000
for (const [id, prix] of Object.entries(PRIX_FIXES)) {
    const t = TITRES_CATALOGUE.find((x) => x.id === id);
    if (t && t.source === 'boutique') t.prix = prix; else RARETES_INCONNUES.push(id + ' (prix fixe sans titre)');
}

for (const t of TITRES_CATALOGUE) {
    if (t.source === 'boutique' && t.prix === null) TITRES_SANS_RARETE.push(t.id);
}

// ⚠️ ON NE LEVE PAS. Un titre sans rarete garde `prix: null`, c est-a-dire
// « pas encore en vente » — l etat sain que la boutique sait deja traiter.
// Lever ici casserait l accueil du site pour une faute de frappe dans une
// liste de courses. Le serveur, lui, le dit tout haut au demarrage.
// ⚠️ Et c est bien le SERVEUR qui crie : ce fichier est aussi charge par le
// navigateur, ou un `throw` laisserait une page blanche aux joueurs.

// ════════════════════════════════════════════════════════════════
// 🎁 LE TITRE DE DEPART — « Vagabond de l'aube »
// ════════════════════════════════════════════════════════════════
// Tout compte neuf arrive avec ces deux pieces : il les PORTE et il les
// POSSEDE. C est `server-comptes.js` qui les pose, a la creation du compte
// et a ce moment-la seulement.
//
// ⚠️ DEUX PIECES, ET C EST TOUT L OBJET. Un prefixe seul — « Chasseur » —
// ne montre pas qu un titre SE COMPOSE : le joueur qui gagnera « des
// ombres » ne saurait pas ou ca se range. Avec un couple sous les yeux des
// le premier jour, l emplacement vide n existe jamais et la mecanique se
// comprend sans qu on l explique.
//
// ⚠️ LE MEME POUR TOUT LE MONDE, et pas un tirage. Changer de titre devient
// alors le signe visible qu on a joue — un tirage aurait donne a l arrivee
// une identite que personne n a gagnee, et deux joueurs se seraient demande
// pourquoi l un a « Shinigami » et l autre « Idiot ».
//
// ⚠️ Et il dit ce qu il est : un vagabond, a l aube. On ne commence rien
// en etant deja quelqu un.
const TITRE_DEPART = { prefixe: 'vagabond', suffixe: 'delaube' };

// Index par identifiant, construit une fois. Une recherche lineaire sur
// quatre-vingt-dix entrees a chaque affichage d une carte de joueur serait
// gratuite a payer.
const TITRES_PAR_ID = {};
for (const t of TITRES_CATALOGUE) TITRES_PAR_ID[t.id] = t;

// Le titre affichable, a partir des deux identifiants poses sur le compte.
//
// ⚠️ Rend une CHAINE VIDE quand il n y a rien, jamais `null` : l appelant la
// met directement a l ecran, et « null » s y serait affiche en toutes lettres.
//
// ⚠️ Et les deux emplacements sont INDEPENDANTS : « Shinigami » seul et
// « des ombres » seul sont deux titres valables. Exiger les deux aurait rendu
// inutile le premier titre qu on recoit, puisqu on n en a qu un.
function composerTitre(idPrefixe, idSuffixe) {
    const p = TITRES_PAR_ID[idPrefixe];
    const s = TITRES_PAR_ID[idSuffixe];
    // Un emplacement rempli avec un identifiant INCONNU ne doit rien casser :
    // un titre retire du catalogue laisse des comptes qui le portaient.
    const bouts = [];
    if (p && p.type === 'prefixe') bouts.push(p.nom);
    if (s && s.type === 'suffixe') bouts.push(s.nom);
    return bouts.join(' ');
}

if (typeof module !== 'undefined' && module.exports) {
    module.exports = {
        TITRES_CATALOGUE, TITRES_PAR_ID, TITRE_DEPART, composerTitre,
        RARETES, RARETES_PAR_ID, TITRES_SANS_RARETE, RARETES_INCONNUES,
    };
}
