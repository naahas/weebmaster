/**
 * 🎯 BombAnime - Character Variants
 * 
 * Chaque anime contient des groupes de variantes.
 * Quand un joueur cite un nom, on bloque TOUS les noms du groupe.
 * 
 * Structure: { anime: [ [variante1, variante2, ...], [autre_perso1, autre_perso2], ... ] }
 */

const CHARACTER_VARIANTS = {
    
    // ============================================
    // DRAGON BALL
    // ============================================
    "Dbz": [
        // « BLACK GOKU » sort d ici, mais par pure hygiène : la règle du MOT
        // ENTIER le reliait déjà à GOKU, l entrée ne servait à rien.
        ["GOKU", "SON GOKU", "SONGOKU", "KAKAROT"],

        // Jaga Bada (Bio-Broly) : AniList l ecrit « Jagar Butta ». « JAGA » n est pas
        // un mot entier de « JAGAR », la regle du mot entier ne les relie pas.
        ["JAGA", "JAGAR", "JAGAR BUTTA"],

        // Amond, de l equipe de Turles : « Almond » chez AniList.
        ["AMONDO", "ALMOND"],

        // Ajouts AniList du 24 dec. 2026 (banc /prototypes-dbz-candidats.html).
        // Goku Jr et Vegeta Jr sont leurs DESCENDANTS de la fin de GT, pas eux :
        // NE_PAS_LIER coupe le mot entier qui les reliait a GOKU et VEGETA.
        ["GOKU JR", "GOKU JUNIOR"],
        ["VEGETA JR", "VEGETA JUNIOR"],
        ["CHAPA-O", "CHAPA", "ROI CHAPA"],
        // Minosha (Bio-Broly, chez AniList) est le Minotia deja en jeu.
        ["MINOTIA", "MINOSHA"],
        // L ami de Bardock, sous ses deux graphies.
        ["TOTEPPO", "TOTAPPO"],
        ["MME BRIEF", "MADAME BRIEF"],
        // Le Roi Piccolo (le pere), sous tous ses noms. PICCOLO, le fils, en est
        // separe dans NE_PAS_LIER.
        ["ROI PICCOLO", "PICCOLO DAIMAO", "ROI DEMON PICCOLO", "DEMON PICCOLO"],

        // Le dragon à une étoile de GT, sous ses trois noms : « LI SHENRON »
        // et « I SHENRON » sont deux translittérations du même (Yi Xing Long),
        // et c est lui qui devient « OMEGA SHENRON » en absorbant les boules.
        //
        // ⚠️ Ce groupe est INDISPENSABLE, la règle du mot entier ne les relie
        // pas : « I SHENRON » n est pas un mot entier dans « LI SHENRON » —
        // entre le L et le I il n y a aucune frontière de mot. Les trois
        // étaient donc citables à la suite.
        //
        // ⚠️ Les huit autres dragons de GT ne sont PAS ici : ce sont huit
        // personnages distincts. Ce qu il fallait les empêcher de faire, c est
        // de se condamner entre eux par leur mot commun — voir SEULEMENT_EXACT.
        ["LI SHENRON", "I SHENRON", "OMEGA SHENRON"],

        // Goku Black, dans les deux ordres, plus « BLACK » tout court.
        //
        // ⚠️ CE GROUPE EST NÉCESSAIRE, et c est un cas rare. La règle du mot
        // entier ne relie PAS « GOKU BLACK » à « BLACK GOKU » : ni l un ni
        // l autre n apparaît en entier dans son jumeau, seuls leurs deux mots
        // se retrouvent, et le moteur compare des expressions complètes. Les
        // deux ordres étaient donc citables l un après l autre.
        //
        // ⚠️ Deux choses que ce groupe NE peut PAS faire, et qu il ne faut pas
        // espérer de lui :
        //   • séparer Goku de Goku Black. « GOKU » est un mot entier dans
        //     « GOKU BLACK » : le moteur les lie, groupe ou pas. Mesuré.
        //   • épargner « COLONEL BLACK ». « BLACK » y est aussi un mot entier,
        //     donc le citer le bloque. Seul un renommage de l entrée le
        //     règlerait.
        ["GOKU BLACK", "BLACK GOKU", "BLACK"],
        // La tortue de mer, pas son maitre : TORTUE et KAME sont dans SEULEMENT_EXACT.
        ["UMIGAME", "TORTUE", "KAME", "TURTLE"],
        ["RASPBERRY", "RASBERRY"],
        ["BABY", "BABY VEGETA"],
        ["TORTUE GENIAL", "TORTUE GENIALE", "MUTEN ROSHI", "ROSHI", "MASTER ROSHI", "KAME SENNIN"],
        ["GOHAN", "SON GOHAN", "SONGOHAN"],
        ["GOTEN", "SON GOTEN", "SONGOTEN"],
        ["FREEZER", "FRIEZA"],
        ["BUU", "BOO", "MAJIN BOO", "MAJIN BUU"],
        ["HERCULE", "SATAN", "MISTER SATAN", "MR SATAN"],
        ["C17", "C 17", "C-17", "LAPIS"],

        // Super C17 (GT), ses trois graphies. ⚠️ Groupe INDISPENSABLE : la
        // règle du mot entier ne relie chaque graphie qu'à SA jumelle exacte
        // côté C17 — « SUPER C17 » ne voyait pas « SUPER C-17 », et les trois
        // étaient citables à la suite.
        //
        // ⚠️ Il NE contient pas C17 : c'est un autre personnage, la fusion du
        // C17 humain avec le C17 de l'enfer. Ce qui les sépare du C17 simple,
        // c'est SEULEMENT_EXACT, plus bas.
        ["SUPER C17", "SUPER C 17", "SUPER C-17"],
        ["C18", "C 18", "C-18", "LAZULI"],
        ["C16", "C 16", "C-16"],
        ["C19", "C 19", "C-19"],
        ["C20", "C 20", "C-20", "GERO", "DR GERO"],
        ["C21", "C 21", "C-21"],
        ["C8", "C 8", "C-8"],
        ["C13", "C 13", "C-13"],
        ["C14", "C 14", "C-14"],
        ["C15", "C 15", "C-15"],
        ["BACTERIAN", "BACTERIE"],
        ["GINYU", "GINYUU" , "GINUE"],
        ["KRILIN", "KRILLIN"],
        ["KIWI", "CUI"],
        ["PUAR", "PLUME"],
        ["POPO", "MR POPO", "MISTER POPO"],
        ["ZABON", "ZARBON"],
        ["PUI PUI", "PUIPUI"],
        ["DORIA", "DODORIA"],
        ["PIKKON", "PAIKUHAN"],
        ["LANFAN", "RANFAN"],
        ["BARTA", "BURTER"],
        ["KAFLA", "KEFLA"],
        ["CHEELAI", "CHEELY"],
        ["CAULIFLA", "CAULIFA"],
        ["NAM", "NAMU"],
        ["TAO PAI PAI", "TAOPAIPAI"],
        ["SAIBAMAN", "SAIBAIMAN"],
        ["RECOME", "RECOOME" , "RECOOM" , "REACUM" , "REECOM"],
        ["BARDOCK", "BADDACK"],
        ["CHICHI", "CHI CHI"],
        ["SPOPOVITCH", "SPOPOVICH"],
        ["DABRA", "DABURA"],
        ["KAIOBITO", "KIBITOSHIN"],
        ["UUB", "OOB"],
        ["SLUG", "SLUGG"],
        ["THALES", "TURLES"],
        ["JANEMBA", "JANENBA"],
        ["JEECE", "JEICE", "JEESE"],

        // ── Les dieux de la destruction ──
        // Leurs noms voyagent mal d une traduction a l autre : chaque groupe
        // reunit l orthographe de la banque et celles qu on tape vraiment.
        ["MOSCO", "MOSCOW"],
        ["ARAK", "ARACK"],
        // ⚠️ C est SIDRA qui est dans la banque, pas CIDRA. Le groupe accepte
        // les deux ; la carte jouable reste celle de la banque.
        ["SIDRA", "CIDRA"],
        // ⚠️ JEREZ etait une ENTREE A PART dans bombdata : c est le meme dieu
        // qu HELLES, sous son nom francais. Les reunir retire donc un doublon
        // de la banque — Dbz perd un personnage, et c est voulu.
        ["HELLES", "HELES", "JEREZ"],
        ["IWAN", "IWNE"],
        ["RHUMUSH", "RYMUSH", "RUMSSHI", "RUMUSH"],
        ["LIQUIR", "LIQUIIR"],
        ["VERMOUD", "VERMOUDH", "BELMOD", "VERMOUTH"],
        ["GIN", "JIN", "GEENE"],

        // Le Grand Prêtre, père des anges. « GRAND PRETRE » et « LE GRAND
        // PRETRE » étaient déjà liés par la règle du mot entier ; c est son nom
        // japonais qui vivait à part.
        ["DAISHINKAN", "LE GRAND PRETRE", "GRAND PRETRE"],
    ],

    // ============================================
    // NARUTO
    // ============================================
    "Naruto": [
        // Juzo Biwa, l ancien partenaire d Itachi (absent de l export AniList).
        ["JUZO BIWA", "JUZO", "JUUZOU BIWA", "JUUZOU", "JUUZO BIWA", "JUUZO"],
        ["FUGUKI SUIKAZAN", "FUGUKI"],
        ["ASUMA", "AZUMA"],
        ["JUUBI", "JUBI"],
        // Ajouts AniList du 24 dec. 2026 (bancs prototypes-*-candidats).
        ["FUUKA", "FUKA"],
        ["RYUUZETSU", "RYUZETSU"],
        ["OUGA", "OGA"],
        ["RYOUGI", "RYOGI"],
        ["GENZOU", "GENZO"],
        ["KOUSUKE", "KOSUKE"],
        ["YUUSUKE", "YUSUKE"],
        ["GENYUUMARU", "GENYUMARU"],
        ["GOUZU", "GOZU"],
        ["KOU HYUUGA", "KO HYUGA", "KOU HYUGA"],
        ["SHINNOU", "SHINNO"],
        ["NANGOU", "NANGO"],
        ["HOHETO HYUUGA", "HOHETO HYUGA"],
        ["HASHIRAMA", "HASHIRAMA SENJU", "1ER HOKAGE", "1E HOKAGE", "PREMIER HOKAGE", "FIRST HOKAGE", "SHODAIME HOKAGE"],
        ["TOBIRAMA", "TOBIRAMA SENJU", "2EME HOKAGE", "2E HOKAGE", "DEUXIEME HOKAGE", "SECOND HOKAGE", "NIDAIME HOKAGE"],
        ["HIRUZEN", "HIRUZEN SARUTOBI", "3EME HOKAGE", "3E HOKAGE", "TROISIEME HOKAGE", "THIRD HOKAGE", "SANDAIME HOKAGE"],
        ["MINATO", "MINATO NAMIKAZE", "4EME HOKAGE", "4E HOKAGE", "QUATRIEME HOKAGE", "FOURTH HOKAGE", "YONDAIME HOKAGE"],
        ["TSUNADE", "TSUNADE SENJU", "5EME HOKAGE", "5E HOKAGE", "CINQUIEME HOKAGE", "FIFTH HOKAGE", "GODAIME HOKAGE"],
        ["KAKASHI", "KAKASHI HATAKE", "6EME HOKAGE", "6E HOKAGE", "SIXIEME HOKAGE", "SIXTH HOKAGE", "ROKUDAIME HOKAGE"],
        ["NARUTO", "NARUTO UZUMAKI", "7EME HOKAGE", "7E HOKAGE", "SEPTIEME HOKAGE", "SEVENTH HOKAGE", "NANADAIME HOKAGE"],
        ["SHIKAMARU", "SHIKAMARU NARA", "8EME HOKAGE", "8E HOKAGE", "HUITIEME HOKAGE", "EIGHTH HOKAGE", "HACHIDAIME HOKAGE"],
        ["THIRD RAIKAGE", "3EME RAIKAGE", "3E RAIKAGE", "TROISIEME RAIKAGE", "SANDAIME RAIKAGE"],
        // « LEE » seul vise Rock Lee, jamais son fils Metal Lee : le lien
        // passe par ce groupe, et SEULEMENT_EXACT coupe le mot entier vers
        // METAL LEE (Adem, 22 déc. 2026).
        ["ROCK LEE", "LEE"],
        ["AMEYURI", "RINGO", "AMEYURI RINGO"],
        // Tobi EST Obito : deux noms pour un personnage, et la règle du mot
        // entier ne les relie pas — aucun n apparaît dans l autre.
        // ⚠️ « TOBIRAMA » et « SARUTOBI » contiennent bien TOBI, mais pas en
        // MOT ENTIER : le moteur ne les attrape pas, et ils restent citables.
        ["TOBI", "OBITO", "OBITO UCHIHA", "OBITO UCHIWA"],
        ["JIRAYA", "JIRAIA", "JIRAIYA"],
        ["ICHIBI", "SHUKAKU"],
        ["KILLER B", "KILLER BEE" , "BEE"],
        ["NIBI", "MATATABI"],
        ["SHI", "C"],
        ["SANBI", "ISOBU"],
        ["ADA", "EIDA"],
        ["SON GOKU", "YONBI"],
        ["GOBI", "KOKUO"],
        ["SAIKEN", "ROKUBI"],
        ["NANABI", "CHOMEI"],
        ["GYUKI", "HACHIBI"],
        ["KURAMA", "KYUBI"],
    ],

    // ============================================
    // STUDIO
    // ============================================
    "Studio": [
        ["A1 PICTURES", "A-1 PICTURES"],
        ["C-STATION", "C STATION"],
        ["CYGAMESPICTURES", "CYGAMES PICTURES"],
        ["EIGHT BIT", "8 BIT"],
        ["KYOTO ANIMATION", "KYOANIMATION", "KYO ANIMATION" , "KYOANI"],
        ["PRODUCTION I.G", "PRODUCTION IG"],
        ["PROJECT NO 9", "PROJECT 9"],
        ["STUDIO A CAT", "STUDIO A-CAT", "A CAT", "A-CAT"]
    ],

    // ============================================
    // ONE PIECE
    // ============================================
    "OnePiece": [
        // Ajouts du 30 dec. 2026. LILY seul est Lili Nefertari, pas Lily Enstomach (SEULEMENT_EXACT).
        ["CHARLOTTE PEROSPERO", "PEROSPERO", "SLURP"],
        ["LILI NEFERTARI", "LILI", "LILY", "LILLIE", "LILIE"],
        ["HODY JONES", "HODY", "JONES"],
        ["GIN", "JIN"],
        // « BOA » seul vise Hancock, pas ses soeurs (SEULEMENT_EXACT).
        ["BOA HANCOCK", "HANCOCK", "BOA"],
        // Ajouts AniList du 24 dec. 2026 (bancs prototypes-*-candidats).
        ["RINDOU", "RINDO"],
        ["TOUMA", "TOMA"],
        ["SHIRLEY", "SHYARLY"],
        ["LUFFY", "MONKEY D LUFFY", "MONKEY D. LUFFY"],
        ["ZORO", "ZORO RORONOA"],
        ["SANJI", "SANJI VINSMOKE"],
        ["NAMI"],
        ["USOPP"],
        ["YASOPP" , "YASSOP"],
        ["CHOPPER", "TONY TONY CHOPPER"],
        ["ROBIN", "NICO ROBIN", "MISS ALL SUNDAY", "NICO"],
        ["FRANKY"],
        ["BROOK"],
        ["JINBE", "JINBEI"],
        ["LUCKY ROO", "LUCKY ROUX"],
        ["BEN BECKMAN", "BENN BECKMAN" , "BEN BECKMANN", "BENN BECKMANN" , "BECKMAN", "BECKMANN" , "BENN", "BEN"],
        ["AOKIJI", "KUZAN"],
        ["KIZARU", "BORSALINO"],
        ["FUJITORA", "ISSHO"],
        ["COBY" , "KOBBY" , "KOBY"],
        ["RYOKUGYU", "ARAMAKI"],
        ["BELL MERE", "BELLMERE", "BELMER"],
        ["BIG MOM", "CHARLOTTE LINLIN", "LINLIN"],
        ["BARBE NOIRE", "TEACH", "MARSHALL D TEACH", "BLACKBEARD"],
        ["BARBE BLANCHE", "WHITEBEARD", "EDWARD NEWGATE", "NEWGATE", "EDWARD"],
        ["BAGGY", "BUGGY"],
        ["CAESAR", "CAESAR CLOWN", "CESAR", "CESAR CLOWN"],
        ["CHOUCHOU", "SHUSHU"],
        ["ENER", "ENERU", "ENEL"],
        // Le wiki FR ecrit « Gabban », Google plutot « Gaban ». On ne tranche
        // pas : les quatre formes comptent pour un seul personnage.
        ["SCOPPER GABAN", "GABAN", "SCOPPER GABBAN", "GABBAN"],
        ["BANCHINA", "BANKINA"],
        ["IMU", "IM", "NERONA IMU", "SAINT NERONA IMU"],
        ["SAINT SHEPHERD JU PETER" , "PETER" , "JUPITER"],
        ["JABRA", "JABURA"],
        ["AKAINU", "SAKAZUKI"],
        ["CORAZON", "DONQUIXOTE ROSINANTE", "ROSINANTE"],
        ["GOLD ROGER", "GOL D ROGER", "GOL D. ROGER"],
        ["JAGUAR D SAUL", "JAGUAR D. SAUL" , "SAURO" , "JAGUAR D SAURO"],
        ["MORGE", "MOHJI"],
        ["NYON", "GLORIOSA", "NYON BA", "NYON BABA"],
        ["SHAKKY", "SHAKUYAKU"],
        ["EMETH" , "EMET"],
        ["THATCH", "SATCH"],
        ["MONKEY D DRAGON", "MONKEY D. DRAGON"],
        ["MONKEY D GARP", "MONKEY D. GARP"],
        ["PORTGAS D ACE", "PORTGAS D. ACE"],
        ["PORTGAS D ROUGE", "PORTGAS D. ROUGE"],
        ["MR 1", "DAZ BONEZ", "DAZ BONES", "DAZ"],
        ["MR 2", "BON CLAY", "BENTHAM", "MR 2 BON CLAY"],
        ["MR 3", "GALDINO"],
        ["SHIRYU", "SHILEW"],
        ["VIOLA", "VIOLET"],
        ["T BONE", "T-BONE", "T. BONE"],
        ["TRAFALGAR LAW", "TRAFALGAR D WATER LAW", "TRAFALGAR D. WATER LAW"],
        ["ZEPHYR", "Z"],
        ["LAFITTE" , "LAFFITTE"],
        ["ICEBERG", "ICEBURG", "ICEBARG"],
        ["HATCHAN", "OCTO", "HACHI"],
        ["CAPITAINE JOHN", "CAPTAIN JOHN", "JOHN"],
        ["ROCKS D XEBEC", "XEBEC", "ROCKS"],
        ["OARS", "OARS JR", "OZ", "OZ JR"],
        ["KOHZA", "KOZA"],
        ["KASHII" , "KASHI"],
        ["JOZU", "JOZ"],
        ["MARGARET", "MARGUERITE"],
        ["KAIDO", "KAIDOU"],
        ["SQUARD", "SQUARDO"],
        ["JACKSONBANNER", "JACKSON"],
        ["CHADROS HIGELYGES", "BARBE BRUNE", "CHAHIGE"],
        ["KIKU", "O KIKU", "KIKUNOJO"],
        ["KOMURASAKI", "KOZUKI HIYORI", "HIYORI"],
        ["SHUTENMARU", "ASHURA DOJI", "DOJI"],
        ["HYOGORO", "HYOUGOROU", "HYOGOROU"],
        ["KYOSHIRO", "KYOUSHIROU", "DENJIRO"],
        ["KILLER", "KAMAZOU"],
        // Ajouts du 28 dec. 2026 (prototypes-onepiece-candidats2). NICO, EDWARD et MARIA seuls : SEULEMENT_EXACT.
        ["THOUSAND SUNNY", "SUNNY"],
        ["EUSTASS KID", "KID", "EUSTASS", "KIDD"],
        ["SILVERS RAYLEIGH", "RAYLEIGH", "SILVERS"],
        ["BEGE", "CAPONE BEGE", "CAPONE", "CAPONE GANG BEGE"],
        ["VICTORIA CINDRY", "VICTORIA", "CINDRY"],
        ["DEMALO BLACK", "DEMALO", "DEMARO BLACK"],
        ["BOA MARIGOLD", "MARIGOLD"],
        ["PYTHAGORAS", "PYTHAGORE"],
        ["KOMIR", "COMIL"],
        ["SENOR PINK", "PINK"],
        ["CAVENDISH", "HAKUBA"],
        ["AVALO PIZARRO", "PIZARRO", "AVALO"],
        ["MOMOO", "MEUH MEUH", "MOHMOO"],
        ["NEFERTARI TITI", "TITI"],
        ["SHIMOTSUKI FURIKO", "FURIKO"],
        ["LOMBRIC", "ITOMIMIZU"],
        ["LUVEN", "REUVEN"],
        ["BOE SANDERSONIA", "SANDERSONIA", "BOA SANDERSONIA"],
        ["PAULIE", "PAULY"],
        ["KING", "ALBER"],
        ["CALGARA", "KALGARA"],
        ["MISS GOLDENWEEK", "MARIANNE"],
        ["MISS VALENTINE", "MIKITA"],
        ["MISS DOUBLEFINGER", "ZALA"],
        ["VAN AUGUR", "AUGUR", "VAN AUGER", "AUGER"],
        ["GAN FALL", "GAN FORR"],
        ["MR 5", "GEM"],
        ["ZUNISHA", "ZUNESH", "ZUNESHA"],
        ["MISS MERRY CHRISTMAS", "DROPHY"],
        ["DECKEN", "VANDER DECKEN IX", "VANDER DECKEN"],
        ["STELLY", "STERRY"],
        ["WEEVIL", "EDWARD WEEVIL", "WEEBLE", "EDWARD WEEBLE"],
        ["ASTRID", "ESTRID"],
        ["BASILIC", "BASILISK"],
        ["CHARLOTTE JOSCARPONE", "JOSCARPONE"],
        ["CHARLOTTE MASCARPONE", "MASCARPONE"],
    ],

    // ============================================
    // HUNTER X HUNTER
    // ============================================
    "HunterXHunter": [
        ["GON FREECS", "GON FREECSS"],
        ["GING FREECS", "GING FREECSS"],
        ["MITO FREECS", "MITO FREECSS"],
        ["ABE FREECS", "ABE FREECSS"],
        ["KILLUA", "KIRUA", "KILLUA ZOLDYCK", "KIRUA ZOLDYCK", "KILLUA ZOLDIK", "KIRUA ZOLDIK"],
        ["ILLUMI", "IRUMI", "ILLUMI ZOLDYCK", "IRUMI ZOLDYCK", "ILLUMI ZOLDIK", "IRUMI ZOLDIK", "GITTARACKUR"],
        ["MILLUKI", "MIRUKI", "MILLUKI ZOLDYCK", "MIRUKI ZOLDYCK", "MILLUKI ZOLDIK", "MIRUKI ZOLDIK"],
        ["ALLUKA", "ARUKA", "ALLUKA ZOLDYCK", "ARUKA ZOLDYCK", "ALLUKA ZOLDIK", "ARUKA ZOLDIK"],
        ["KALLUTO", "KARUTO", "KALLUTO ZOLDYCK", "KARUTO ZOLDYCK", "KALLUTO ZOLDIK", "KARUTO ZOLDIK"],
        ["ZENO ZOLDIK", "ZENO ZOLDYCK"],
        ["SILVA ZOLDIK", "SILVA ZOLDYCK"],
        ["KIKYO ZOLDIK", "KIKYO ZOLDYCK"],
        ["MAHA ZOLDIK", "MAHA ZOLDYCK"],
        ["ZZIGG ZOLDIK", "ZZIGG ZOLDYCK"],
        ["UVOGIN", "UVOGUINE"],
        ["KORUTOPI", "KOTORPI", "KORTOPI"],
        ["PEGGY", "PEGUI"],
        ["TOMPA", "TONPA"],
        ["LEORIO", "LEOLIO", "LEOLIO PARADINAITO", "LEORIO PARADINIGHT"],
        ["MELEOLON", "MELEORON"],
        ["BUROVUTA", "BLOSTER", "BROVADA"],
        ["POUF", "SHAIAPOUF" , "PUFU"],
        ["YUPI", "YOUPI", "MONTUTYUPI", "MENTHUTHUYOUPI"],
        ["KURORO", "LUCIFER", "KURORO LUCIFER", "CHROLLO", "CHROLLO LUCILFER", "KUROLO", "KUROLO LUCILFER", "CHROLLO LUCIFER", "LUCILFER"],
        ["CANARY", "KANARIA"],
        ["PITOU", "PITO", "NEFERUPITO", "NEFERPITOU"],
        ["KNOV", "NOVU", "NOV", "KNOVU"],
        ["SUB", "SABU"],
        ["KITE", "KAITO"],
        ["POKKLE", "POKKURU"],
        ["SHALNARK", "SHARNALK"],
        ["TZESUGERA", "TSEZUGERA", "TSEZGUERRA", "TSEZGUERA"],
        ["LIST", "RIST"],
        ["ETA", "EETA"],
        ["CLUCK", "KURUKKU"],
        ["GEL", "GELU"],
        ["NICOLAS", "NICOLA"],
        ["MOREL", "MOREL MCCARNATHY", "MORAU", "MORAU MCCARNATHY", "MOREL MACKERNASEY"],
        ["PAM", "PAM SHIBERIA", "PAMU", "PAMU SHIBERIA", "PALM", "PALM SIBERIA"],
        ["SPIN", "SPIN CRO", "SPINNER", "SPINNER CLOW"],
        ["LEORU", "LEOL", "LEOR", "HAGYA"],
        ["SATOTZ", "SATOTSU"],
        ["SENRITSU", "MELODY"],
        ["HIRIN", "HINA"],
        ["KORUTO", "COLT", "KURT"],
        ["PIYON", "PYON"],
        ["GOTO", "GOTOH", "GOTTO", "GOTOU"],
        ["BISCUIT", "BISCUIT KRUGER", "BISKY", "BISCUIT KRUEGER"],
        ["GENSURU", "GENTHRU", "BOMBER", "BOOMER"],
        ["GERETA", "GERETTA"],
        ["RIPPO", "LIPPO"],
        ["ZEBULO", "ZEBRO"],
        ["BAISU", "BAISE"],
        ["DARZOLNE", "DARZOINE", "DALZOLLENE"],
        ["BONORENOF", "BONORENOF NDONGO", "BONOLENOV", "BONOLENOV NDONGO"],
        ["RINSEN", "LINSSEN"],
        ["IWALENKOF", "IVLENKOV"],
        ["RILUBERTO", "RIEHLVELT"],
        ["GUIDO", "GIDO"],
        ["PODONGO", "PODONGO LAPOY", "PODUNGO", "PODUNGO LAPOY"],
        ["FUKURO", "OWL"],
        ["ZEPAIRU", "ZEPILE"],
        ["HANZO", "HANZOU"],
        ["OITO", "OITO HOICORO", "OYTO"],
        ["SHIZUKU", "SHIZUKU MURASAKI"],
        ["MACHI", "MACHI KOMACHINE", "MACHI KOMACINE"],
        ["PHINKS", "PHINKS MAGKAV", "PHINKS MAGCUB"],
        ["SHOOT", "SHOOT MACMAHON", "SHOOT MCMAHON"],
        ["FRANKLIN", "FRANKLIN BORDEAUX"],
        ["MIZUKEN", "IZUNAVI"],
        ["KURAPIKA", "KURAPIKA KURUTA"],
        ["BEYOND", "BEYOND NETERO"],
        ["TSERRIEDNICH", "TSERRIEDNICH HOICORO"],
        ["HALKENBURG", "HALKENBURG HOICORO"],
        ["CAMILLA", "CAMILLA HOICORO"],
        ["TUBEPPA", "TUBEPPA HOICORO"],
        ["WOBLE", "WOBLE HOICORO"],
        ["KACHO", "KACHO HOICORO"],
        ["MORENA", "MORENA PRUDO"],
    ],

    // ============================================
    // ATTAQUE DES TITANS
    // ============================================
    "Snk": [
        ["NAILE DORK", "NAILE", "NILE", "NILE DOK"],
        ["KIYOMI AZUMABITO", "KIYOMI", "AZUMABITO"],
        // Dita Ness et Dieter Ness sont la même personne (deux transcriptions) :
        // ils partagent « NESS » sans que l un contienne l autre.
        ["DITA NESS", "DIETER NESS", "DITA", "NESS"],
        ["EREN JAGER", "EREN YEAGER", "EREN JAEGER"],
        ["EREN KRUGER", "KRUGER"],
        ["CARLA JAGER", "CARLA YEAGER", "CARLA JAEGER"],
        ["GRISHA JAGER", "GRISHA YEAGER", "GRISHA JAEGER"],
        ["ZEKE", "ZEKE JAGER", "ZEKE YEAGER", "ZEKE JAEGER", "SIEG", "SIEG JAGER", "SIEG YEAGER", "SIEG JAEGER"],
        ["FAYE JAGER", "FAYE YEAGER", "FAYE JAEGER", "FAYE", "FAY", "FAY YEAGER"],
        ["ARMIN ARLELT", "ARMIN ARLERT"],
        ["GABY", "GABY BRAUN", "GABI", "GABI BRAUN"],
        ["PIECK", "PIECK FINGER", "PEAK", "PEAK FINGER"],
        ["FLOCH", "FLOCK" , "FLOCH FORSTER", "FROCK", "FROCK FORSTER"],
        ["HANGE", "HANGE ZOE", "HANSI", "HANSI ZOE", "HANJI", "HANJI ZOE"],
        ["CONNY", "CONNY SPRINGER", "CONNIE", "CONNIE SPRINGER"],
        ["DINA", "DINA FRITZ", "DINAH", "DINAH FRITZ"],
        ["LEVI", "LIVAI", "LEVI ACKERMAN"],
        ["BERTHOLT HOOVER", "BERTHOLT" , "BERTOLT"],
        ["JELENA", "YELENA"],
        ["KING FRITZ", "ROI FRITZ"],
        ["CHRISTA", "CHRISTA LENZ", "HISTORIA", "HISTORIA REISS", "KRISTA", "KRISTA LENZ"],
        // Page AniList du manga, comparee le 27 dec. 2026 : autres ecritures puis nouveaux.
        ["MARLOWE", "MARLOWE FREUDENBERG", "MARLO", "MARLO FREUDENBERG"],
        ["ERD", "ERD GIN", "ELD", "ELD GIN"],
        ["LYNNE", "RENE"],
        ["SOPHIA", "ZOFIA"],
        ["SAWNEY", "SONNY"],
        ["MIKE", "MIKE ZACHARIAS", "MICHE", "MICHE ZACHARIAS"],
        ["TOM", "TOM XAVER", "TOM KSAVER", "KSAVER", "XAVER"],
        ["KITTS", "KITTS VERMAN", "KITZ", "KITZ WEILMAN"],
        ["PORCO", "PORCO GALLIARD", "POCK"],
        ["PIXIS", "DOT PIXIS", "DOT"],
        ["SASHA", "SASHA BRAUS", "SASHA BLOUSE"],
        ["ROSE", "ROSE REISS", "ROSE FRITZ"],
        ["FALCO", "FALCO GLEIS", "FALCO GRICE"],
        ["WILLY", "WILLY TEYBER", "WILLY TYBUR"],
        ["LARA", "LARA TEYBER", "LARA TYBUR"],
        ["OLUO", "OLUO BOZADO", "OLUO BOZARD"],
        ["PETRA", "PETRA RALLE", "PETRA RAL"],
        ["ARTUR BLOUSE", "ARTUR", "ARTUR BRAUS", "ARTHUR", "ARTHUR BLOUSE", "ARTHUR BRAUS"],
        ["FIENE", "FIENE TEYBER", "FINE", "FINE TYBUR"],
        ["SAMUEL LINKE-JACKSON", "SAMUEL"],
        ["LISA BLOUSE", "LISA", "LISA BRAUS"],
        ["BARTO", "BART"],
        ["BORIS FEULNER", "BORIS"],
        ["NACK TIERCE", "NACK"],
        ["MYLIUS ZERAMUSKI", "MYLIUS"],
        ["MARIA FRITZ", "MARIA"],
        ["SINA FRITZ", "SINA"],
        ["DENNIS AIBLINGER", "DENNIS"],
        ["ISABEL MAGNOLIA", "ISABEL"],
        ["FURLAN CHURCH", "FURLAN", "FARLAN CHURCH", "FARLAN"],
    ],

    // ============================================
    // POKEMON
    // ============================================
    "Pokemon": [
        ["HO-OH", "HO OH"],
        ["PORYGON-Z", "PORYGON Z"],
        ["LANCE", "PETER"],
        ["OGEKO", "OGÉKO"],
        ["ASH", "SACHA"],
    ],

    // ============================================
    // BLEACH
    // ============================================
    "Bleach": [
        // Nemu est la septieme Nemuri (Nanago). La huitieme, Hachigo, est un autre personnage.
        ["NEMU", "KUROTSUCHI NEMU", "NEMURI", "NANAGO", "NEMURI NANAGO"],
        ["HACHIGO", "NEMURI HACHIGO"],
        // Prenoms et noms seuls ajoutes le 1er janv. 2027 (Adem).
        ["TSUKISHIMA", "TSUKISHIMA SHUKURO", "SHUKURO"],
        ["MADARAME IKKAKU", "IKKAKU", "MADARAME"],
        ["COYOTE STARK", "STARK", "COYOTE"],
        ["CHOJIRO SASAKIBE", "SASAKIBE", "CHOJIRO"],
        ["BERENICE GABRIELLI", "BERENICE", "GABRIELLI"],
        ["NNOITRA GILGA", "NNOITRA", "GILGA"],
        ["YAMADA HANATARO", "HANATARO", "YAMADA"],
        ["ASGUIARO EBERN", "ASGUIARO", "EBERN"],
        ["CHOE NENG POWW", "CHOE", "NENG POWW"],
        ["IZUMI ISHIDA", "IZUMI"],
        // Ajouts AniList du 24 dec. 2026 (bancs prototypes-*-candidats).
        ["KARIYA JIN", "KARIYA", "JIN"],
        ["TESLA", "TESRA", "TESLA LINDOCRUZ"],
        ["AARONEIRO", "AARONEIRO ARRUERIE", "AARONIERO", "AARONIERO ARRURUERIE"],
        ["PERNIDA", "PERNIDA PARNKGJAS"],
        ["HINAMORI MOMO", "HINAMORI", "MOMO"],
        ["KUROSAKI ICHIGO", "ICHIGO KUROSAKI"],
        ["KUROSAKI ISSHIN", "ISSHIN KUROSAKI"],
        ["RENJI ABARAI", "ABARAI RENJI"],
        ["URAHARA", "KISUKE"],
        ["HASCHWALTH", "JUGRAM"],
        // ⚠️ Deux ORTHOGRAPHES du meme nom, pas deux personnages : la regle du
        // mot entier ne pouvait pas les relier — « BARRAGAN » et « BARAGGAN »
        // ne partagent aucun mot, c est un R et un G qui se deplacent. Seul un
        // groupe les tient. Sans lui on marquait deux fois le meme Espada.
        ["BARAGGAN LOUISENBAIRN", "BARAGGAN", "BARRAGAN"],
        ["YAMAMOTO", "GENRYUSAI"],
        ["INOUE ORIHIME", "ORIHIME INOUE", "INOUE", "ORIHIME"],
        ["SADO YASUTORA", "SADO", "CHAD"],
        ["ISHIDA URYU", "URYU ISHIDA", "ISHIDA", "URYU"],
        ["HITSUGAYA TOSHIRO", "TOSHIRO HITSUGAYA", "HITSUGAYA", "TOSHIRO"],
        ["SHINJI HIRAKO", "HIRAKO SHINJI", "SHINJI", "HIRAKO"],
        ["RANGIKU MATSUMOTO", "MATSUMOTO RANGIKU", "MATSUMOTO", "RANGIKU"],
        ["UCHIDA HACHIGEN", "UCHIDA", "HACHI", "HACHIGEN"],
        ["ICHIMARU GIN", "GIN ICHIMARU"],
        ["SHIBA KAIEN", "KAIEN SHIBA"],
        ["APACHE", "APACCI"],
        ["KIRINJI", "TENJIRO"],
        ["KIRIO", "HIKIFUNE"],
        ["ULQUIORRA SCHIFFER", "ULQUIORRA CIFER"],
        ["BAZZARD BLACK", "BAZZ B", "BAZZ-B", "BAZZ"],
        ["KYORAKU SHUNSUI", "KYORAKU", "SHUNSUI"],
        ["SAJIN KOMAMURA", "KOMAMURA", "SAJIN", "SAJIN KONAMURA", "KONAMURA"],
        ["GGIO VEGA", "GGIO", "VEGA", "VEGA GGIO"],
        ["JIROUBOU IKKANZAKA", "JIROBO IKKANZAKA", "JIROBO", "JIROUBOU"],
        ["SUNG SUN", "SUNG-SUN" , "SUN SUN"],
        ["ROI DES ESPRITS", "ROI SPIRITUEL", "SOUL KING"],
        ["SZAYELAPORRO GRANDZ", "SZAYELAPORRO", "SZAYEL"],
        ["NELLIEL TU ODELSCHWANCK", "NELLIEL", "NEL", "NEL TU"],
        ["PESSHE GATIISHE", "PESCHE GUATICHE", "PESCHE", "PESSHE"],
        ["TIER HARRIBEL", "TIA HALLIBEL", "HALLIBEL", "HARRIBEL", "HALIBEL", "TIER", "TIA"],
    ],

    // ============================================
    // DEMON SLAYER
    // ============================================
    "DemonSlayer": [
        ["TANJIRO KAMADO", "KAMADO TANJIRO", "TANJIRO", "KAMADO"],
        ["INOSUKE HASHIBIRA", "HASHIBIRA INOSUKE", "INOSUKE", "HASHIBIRA"],
        ["NEZUKO KAMADO", "KAMADO NEZUKO", "NEZUKO"],
        ["ZENITSU AGATSUMA", "AGATSUMA ZENITSU", "ZENITSU", "AGATSUMA"],
        ["GIYUU TOMIOKA", "GIYU TOMIOKA", "GIYU", "TOMIOKA", "GIYUU"],
        ["KYOJURO RENGOKU", "RENGOKU KYOJURO", "KYOJURO", "RENGOKU"],
        ["SHINOBU KOCHO", "SHINOBU", "KOCHO"],
        ["TENGEN UZUI", "TENGEN", "UZUI"],
        ["MITSURI KANROJI", "MITSURI"],
        ["KANAO TSUYURI", "TSUYURI KANAO", "KANAO", "TSUYURI"],
        ["MUICHIRO TOKITO", "MUICHIRO", "TOKITO"],
        ["OBANAI IGURO", "OBANAI", "IGURO"],
        ["SANEMI SHINAZUGAWA", "SANEMI", "SHINAZUGAWA"],
        ["MUZAN KIBUTSUJI", "KIBUTSUJI MUZAN", "MUZAN", "KIBUTSUJI"],
        ["GENYA SHINAZUGAWA", "SHINAZUGAWA GENYA", "GENYA"],
        ["GYOMEI HIMEJIMA", "GYOMEI", "HIMEJIMA"],
        ["YORIICHI TSUGIKUNI", "TSUGIKUNI YORIICHI", "YORIICHI", "TSUGIKUNI", "YORICHI"],
        ["DAKI", "WARABIHIME"],
        ["HOTARU HAGANEZUKA", "HAGANEZUKA HOTARU", "HOTARU", "HAGANEZUKA"],
        ["GYUTARO", "GYUTAROU"],
        ["ZOHAKUTEN", "ZOUHAKUTEN"],
        ["SAKONJI UROKODAKI", "UROKODAKI SAKONJI", "SAKONJI", "UROKODAKI"],
        ["KAGAYA UBUYASHIKI", "UBUYASHIKI", "OYAKATA SAMA", "OYAKATA", "KAGAYA"],
        ["ENMU", "EMMU", "EMU", "TAMIO ENMU"],
        ["KANAE KOCHO", "KOCHO KANAE", "KANAE"],
        ["AOI KANZAKI", "KANZAKI AOI", "AOI", "KANZAKI"],
        ["SENJURO RENGOKU", "SENJURO"],
        ["TANJURO KAMADO", "TANJURO"],
        ["NAHO TAKADA", "NAHO", "TAKADA"],
        ["KIYO TERAUCHI", "KIYO", "TERAUCHI"],
        ["SHINJURO RENGOKU", "RENGOKU SHINJURO", "SHINJURO"],
        ["SUMI NAKAHARA", "SUMI", "NAKAHARA"],
        ["RUKA RENGOKU", "RUKA"],
        ["JIGORO KUWAJIMA", "KUWAJIMA JIGORO", "JIGORO", "KUWAJIMA"],
        ["KIE KAMADO", "KIE"],
        ["AMANE UBUYASHIKI", "AMANE", "AMANE HIMOROGI"],
        ["KIRIYA UBUYASHIKI", "KIRIYA"],
        ["HANAKO KAMADO", "HANAKO"],
        ["TAKEO KAMADO", "TAKEO"],
        ["ROKUTA KAMADO", "ROKUTA"],
        ["YUICHIRO TOKITO", "YUICHIRO"],
        ["HINAKI UBUYASHIKI", "HINAKI"],
        ["SHIGERU KAMADO", "SHIGERU"],
        ["NICHIKA UBUYASHIKI", "NICHIKA"],
        ["KANATA UBUYASHIKI", "KANATA"],
        ["KOZO KANAMORI", "KOZO", "KANAMORI"],
        ["REI KIBUTSUJI", "REI"],
        ["TECCHIN TECCHIKAWAHARA", "TECCHIN", "TECCHIKAWAHARA"],
        ["SHIZU SHINAZUGAWA", "SHIZU"],
        ["TEIKO SHINAZUGAWA", "TEIKO"],
        ["SHUYA SHINAZUGAWA", "SHUYA"],
        ["HIROSHI SHINAZUGAWA", "HIROSHI"],
        ["KOTO SHINAZUGAWA", "KOTO"],
        ["KYOGO SHINAZUGAWA", "KYOGO"],
        ["KUINA UBUYASHIKI", "KUINA"],
        ["MATSUEMON TENNOJI", "MATSUEMON", "TENNOJI"],
        ["CHUNTARO", "UKOGI"],
        ["MUKIMUKI NEZUMI", "NINJU MUKIMUKI NEZUMI", "MUKIMUKI"],
        ["KOTOHA HASHIBIRA", "KOTOHA"],
        ["SUMIHIKO KAMADO", "SUMIHIKO"],
        ["TOJURO RENGOKU", "TOJURO"],
        ["TOKO AGATSUMA", "TOKO"],
        ["YOSHITERU AGATSUMA", "YOSHITERU"],
        ["AOBA HASHIBIRA", "AOBA"],
        ["TENMA UZUI", "TENMA"],
    ],

    // ============================================
    // GINTAMA
    // ============================================
    "Gintama": [
        ["GINTOKI SAKATA", "SAKATA GINTOKI"],
        ["HIJIKATA TOSHIRO", "HIJIKATA TOUSHIROU"],
        ["KATSURA KOTAROU", "KATSURA" , "ZURA"],
        ["KYUUBEI YAGYUU", "KYUBEI" , "KYUUBEI"],
        ["HASEGAWA TAIZOU", "HASEGAWA" , "MADAO"],
        ["TAE SHIMURA", "TAE" , "OTAE"],
        ["AYAME SARUTOBI", "AYAME" , "SACCHAN"],
        ["KONDOU ISAO", "KONDOU" , "KONDO"],
        ["TSUU TERAKADO", "TSUU" , "OTSU" , "OTSUU"],
        ["AYANO TERADA", "AYANO" , "OTOSE"],
        ["SHIGESHIGE TOKUGAWA", "SHIGE SHIGE" , "SHIGE" , "SHIGESHIGE"],
        ["YOSHIDA SHOYO", "YOSHIDA SHOYOU" , "SHOYO" , "SHOUYOU" , "YOSHIDA"],
        ["HATTORI ZENZOU", "ZENZO", "ZENZOU", "HATTORI"],
        ["OKITA SOUGO", "OKITA SOGO" , "SOUGO" , "SOGO"],
        ["UMIBOZU", "KANKOU"],
        ["GEDOUMARU", "GEDOMARU"],
        ["TENDOU", "TENDO"],
        ["JII", "JI"],
        ["TAKA CHIN", "TAKAYA"],
        ["TOKUMORI SAIGOU", "SAIGOU" , "SAIGO"],
        ["NEPTUNE SHOUHAKU", "SHOUHAKU" , "SHOHAKU"],
        ["YAGYUU", "YAGYU"],
        ["ENSHOU", "ENSHO"],
        ["NOBUNOBU HITOTSUBASHI", "NOBUNOBU" , "NOBU NOBU"],
        ["TERADA TATSUGOROU", "TATSUGOROU" , "TATSUGORO"],
        ["KOZENIGATA", "HEIJI"],
        ["AYUMU TOUJOU", "TOUJOU" , "TOJO"],
        ["ITOU", "ITO"],
        ["KETSUBO ANA", "KETSUBO CRYSTEL" , "ANA" , "CRYSTEL"],
        ["JIROCHOU", "JIROCHO"],
        ["SASAKI ISABUROU", "ISABURO" , "SASAKI" , "ISABUROU"],
        ["SHIMARU SAITOU", "SAITOU" , "SAITO"]
    ],
    

    // ============================================
    // MANGANIME
    // ============================================
    "Manganime": [
        ["FAIRY TAIL", "FT"],
        ["SAMURAI CHAMPLOO", "SAMOURAI CHAMPLOO", "SAMOURAI SHAMPLOO", "SAMURAI SHAMPLOO"],
        // ⚠️ DB et DBZ ne font QU UNE reponse, et c est voulu — la question a
        // ete posee et tranchee. A l ecran ce sont deux animes, mais c est le
        // MEME MANGA : « Z » est un decoupage de l anime, Toriyama n a jamais
        // publie qu une serie. Les separer ferait marquer deux fois le meme
        // titre. GT et Super, eux, restent a part : ce sont de vraies suites.
        ["DRAGON BALL" , "DB" , "DRAGONBALL", "DRAGON BALL Z" , "DBZ" , "DRAGONBALL Z"],
        ["DBGT" , "DRAGONBALL GT" , "DRAGON BALL GT"],
        // BTOOOM! a trois O, et personne ne les compte. Le correcteur ne peut
        // pas rattraper « BTOOM » : BLOOM est aussi a une lettre, donc ambigu.
        ["BTOOOM", "BTOOM"],
        ["DEMAIN LES OISEAUX" , "CHOJIN TAIKEI"],
        // ⚠️ « DBS » appartient a ce groupe, et il y manquait : il est dans la
        // banque mais n etait cite dans AUCUN groupe, donc il ne bloquait que
        // lui-meme. « Dragon Ball Super » puis « DBS » rapportaient deux fois
        // la meme serie, en silence — ce n est pas une suite de plus, c est le
        // meme titre abrege. Un alias oublie ici se paie toujours comme ca.
        ["DBSUPER" , "DBS" , "DRAGONBALL SUPER" , "DRAGON BALL SUPER"],
        ["DBDAIMA" , "DRAGON BALL DAIMA" , "DRAGONBALL DAIMA"],
        ["FMA" , "FULLMETAL ALCHEMIST" , "FMAB" , "FULLMETAL ALCHEMIST BROTHERHOOD"],
        ["L'ATTAQUE DES TITANS" , "SHINGEKI NO KYOJIN" , "SNK" , "ATTACK ON TITAN" , "AOT" , "ATTAQUE DES TITANS"],
        ["HUNTER HUNTER" , "HXH" , "HUNTER X HUNTER"],
        ["GTO" , "GREAT TEACHER ONIZUKA"],
        ["BATTLE ANGEL ALITA" , "GUNNM"],
        ["DURARARA" , "DURARARA!!"],
        ["MEGALO BOX" , "MEGALOBOX"],
        ["BOBOBO" , "BOBOBO BO BO BOBO" , "BOBOBO-BO-BO-BOBO"],
        ["MERMAID MELODY" , "PICHI PICHI PITCH"],
        ["TOKYO MEW MEW" , "MEW MEW POWER"],
        ["THE IDOLMASTER" , "IDOLMASTER"],
        ["QUEENS BLADE" , "QUEEN'S BLADE"],
        ["BOYS ABYSS" , "BOY'S ABYSS"],
        // ⚠️ Ne PAS confondre avec « Nura le seigneur des yokai », qui est une
        // autre œuvre et a deja son groupe plus haut.
        ["NATSUMES BOOK OF FRIENDS" , "NATSUME BOOK OF FRIENDS" , "NATSUME'S BOOK OF FRIENDS" , "LE PACTE DES YOKAI"],
        ["HARUKANA MACHI E" , "QUARTIER LOINTAIN"],
        ["SHINSEKAI YORI" , "SHIN SEKAI YORI"],
        ["BOKU NO HERO ACADEMIA" , "MY HERO ACADEMIA" , "BNHA" , "MHA"],
        ["JOJO NO KIMYOU NA BOUKEN" , "JOJO" , "JOJO'S BIZARRE ADVENTURE" , "JOJOS BIZARRE ADVENTURE" , "JJBA" , "PHANTOM BLOOD"],   // la partie 1 EST « JoJo » (Adem, 23 dec. 2026)
        ["THE JOJOLANDS" , "JOJOLAND" , "JOJOLANDS"],
        ["OPM" , "ONE PUNCH MAN"],
        ["BONNE NUIT PUNPUN" , "OYASUMI PUNPUN"],
        ["NAUSICAA" , "NAUSICAA DE LA VALLEE DU VENT" , "KAZE NO TANI NO NAUSICAA"],
        ["NICKY LARSON" , "CITY HUNTER"],
        ["MEITANTEI CONAN" , "DETECTIVE CONAN" , "CONAN" , "CASE CLOSED"],
        ["RURONI KENSHIN" , "KENSHIN LE VAGABOND" , "SAMURAI X" , "KENSHIN"],
        ["ANSATSU KYOUSHITSU" , "ANSATSU KYOSHITSU" , "ASSASSINATION CLASSROOM"],
        ["LES CHEVALIERS DU ZODIAQUE" , "CHEVALIERS DU ZODIAQUE" , "SAINT SEIYA"],
        ["KEN LE SURVIVANT" , "HOKUTO NO KEN" , "FIST OF THE NORTH STAR"],
        ["BLAME" , "BLAME!"],
        ["THE PROMISED NEVERLAND" , "YAKUSOKU NO NEVERLAND" , "TPN"],
        ["KIMETSU NO YAIBA" , "DEMON SLAYER" , "KNY"],
        ["JUJUTSU KAISEN" , "JJK"],
        ["EVA" , "NEON GENESIS EVANGELION" , "EVANGELION" , "SHIN SEIKI EVANGELION" , "NGE"],
        ["D GRAY MAN" , "DGRAYMAN"],
        ["MUGEN NO JUNIN" , "L'HABITANT DE L'INFINI"],
        ["CHAINSAW MAN" , "CSM"],
        ["SEVEN DEADLY SINS" , "NANATSU NO TAIZAI" , "7DS" , "SDS" , "NNT"],
        ["YOTSUBA&" , "YOTSUBA TO" , "YOTSUBA"],
        ["YUYU HAKUSHO" , "YU YU HAKUSHO" , "YYH"],
        ["UZUMAKI" , "SPIRALE"],
        ["AO NO EXORCIST" , "BLUE EXORCIST"],
        ["SWORD ART ONLINE" , "SAO"],
        ["RAINBOW NISHA ROKUBO NO SHICHININ" , "RAINBOW" , "RAINBOW NISHA"],
        ["COQ DE COMBAT" , "SHAMO"],
        ["KUROKO NO BASKET" , "KUROKO'S BASKET", "KNB" , "KUROKO BASKET" , "KUROKOS BASKET" , "KUROKO"],
        ["BOKU DAKE GA INAI MACHI" , "ERASED"],
        ["SHOKUGEKI NO SOMA" , "FOOD WARS"],
        ["KOE NO KATACHI" , "A SILENT VOICE" , "SILENT VOICE"],
        ["HAIKYUU" , "HAIKYU"],
        ["MP100" , "MOB PSYCHO 100" , "MOB PSYCHO"],
        ["LUPIN III" , "LUPIN"],
        ["SAIKI K" , "SAIKI KUSUO" , "SAIKI" , "SAIKI KUSUO NO PSI NAN"],
        ["YU GI OH" , "YUGIOH"],
        ["AKATSUKI NO YONA" , "YONA" , "YONA OF THE DAWN"],
        ["KAICHOU WA MAID SAMA" , "MAID SAMA"],
        ["KAMISAMA HAJIMEMASHITA" , "DIVINE NANAMI" , "KAMISAMA KISS"],
        ["POCKET MONSTERS" , "POKEMON"],
        ["KEN ICHI LE DISCIPLE ULTIME" , "KEN ICHI"],
        ["MOBILE SUIT GUNDAM" , "GUNDAM"],
        ["NARUTO" , "NARUTO SHIPPUDEN"],
        ["OWARI NO SERAPH" , "SERAPH OF THE END"],
        ["CASTLE IN THE SKY" , "LE CHATEAU DANS LE CIEL" , "LAPUTA"],
        ["LE CHATEAU AMBULANT" , "HOWL'S MOVING CASTLE"],
        ["CHIHIRO" , "LE VOYAGE DE CHIHIRO"],
        ["PRINCESSE MONONOKE" , "MONONOKE HIME" , "PRINCESS MONONOKE"],
        ["HIGHSCHOOL OF THE DEAD", "HIGH SCHOOL OF THE DEAD"],
        ["CYBERPUNK EDGERUNNERS" , "CYBERPUNK"],
        ["CAPTAIN TSUBASA" , "OLIVE ET TOM"],
        ["INAZUMA" , "INAZUMA 11", "INAZUMA ELEVEN"],
        ["KATEKYO HITMAN REBORN" , "KHR" , "REBORN"],
        ["KINDAICHI CASE FILES" , "LES ENQUETES DE KINDAICHI" , "KINDAICHI"],
        ["KAGUYA SAMA LOVE IS WAR" , "KAGUYA SAMA" , "KAGUYA" , "LOVE IS WAR"],
        ["KOKO NO HITO" , "ASCENSION" , "THE CLIMBER" , "KOKOU NO HITO"],
        ["SAKURA CHASSEUSE DE CARTES" , "CCS" , "CARDCAPTOR SAKURA"],
        ["TTGL" , "TENGEN TOPPA GURREN LAGANN" , "GURREN LAGANN"],
        ["USHIO ET TORA" , "USHIO TO TORA" , "USHIO AND TORA"],
        ["PARASYTE" , "PARASYTE THE MAXIM" , "PARASITE" , "KISEIJUU" , "KISEIJU"],
        ["SOUSOU NO FRIEREN" , "FRIEREN"],
        ["L'ERE DES CRISTAUX" , "HOUSEKI NO KUNI"],
        ["UMINEKO NO NAKU KORO NI" , "UMINEKO"],
        ["WHEN THEY CRY" , "HIGURASHI" , "HIGURASHI NO NAKU KORO NI"],
        ["MARCH COMES IN LIKE A LION" , "SANGATSU NO LION" , "3 GATSU NO LION"],
        ["THE FRAGRANT FLOWER BLOOMS WITH DIGNITY", "BLOOM", "KAORUHANA", "KAORU HANA WA RIN TO SAKU"],
        ["KONO OTO TOMARE" , "SOUNDS LIFE"],
        ["THE SUMMER YOU WERE THERE" , "NOTRE ETE EPHEMERE"],
        ["THE APOTHECARY DIARIES" , "KUSURIYA NO HITORIGOTO" , "APOTHECARY DIARIES" , "LES CARNETS DE L'APOTHICAIRE" , "CARNETS DE L'APOTHICAIRE"],
        ["LEGEND OF THE GALAXY HEROES" , "LES HEROS DE LA GALAXIE" , "GINGA EIYUU DENSETSU"],
        ["YOUR NAME" , "KIMI NO NA WA"],
        ["LE PECHE DE TAKOPI" , "TAKOPI" , "TAKOPI NO GENZAI"],
        ["EIGHTY SIX" , "86"],
        ["BOKU NO KOKORO NO YABAI YATSU" , "THE DANGERS IN MY HEART" , "DANGERS IN MY HEART" , "BOKUYABA"],
        ["JOURNAL WITH WITCH" , "IKOKU NIKKI"],
        ["SHIGATSU WA KIMI NO USO" , "YOUR LIE IN APRIL"],
        ["FATE" , "FATE STAY NIGHT"],
        ["FATE STAY NIGHT UNLIMITED BLADE WORKS" , "FATE UBW" , "FATE STAY NIGHT UBW"],
        ["BUNGO STRAY DOGS" , "BUNGOU STRAY DOGS"],
        ["RASCAL DOES NOT DREAM OF BUNNY GIRL SENPAI" , "SEISHUN BUTA YAROU" , "BUNNY GIRL SENPAI"],
        ["REZERO" , "RE ZERO" , "RE:ZERO"],
        ["ALBATOR 78" , "ALBATOR"],
        ["TERROR IN RESONANCE" , "ZANKYOU NO TERROR"],
        ["NO GAME NO LIFE" , "NGNL"],
        ["BIENVENUE DANS LA NHK" , "WELCOME TO THE NHK" , "WELCOME TO NHK"],
        ["VISION OF ESCAFLOWNE" , "VISION D'ESCAFLOWNE"],
        ["PING PONG" , "PING PONG THE ANIMATION"],
        ["TATAMI GALAXY" , "THE TATAMI GALAXY"],
        ["SERIAL EXPERIMENTS LAIN" , "LAIN"],
        ["OJAMAJO DOREMI" , "MAGICAL DOREMI"],
        ["PUELLA MAGI MADOKA MAGICA" , "MADOKA MAGICA" , "MADOKA"],
        ["ACCA" , "ACCA 13"],
        ["MOI QUAND JE ME REINCARNE EN SLIME" , "TENSURA"],
        ["LAST HERO INUYASHIKI" , "INUYASHIKI"],
        ["DECADENCE" , "DECA DENCE"],
        ["KAKEGURUI" , "GAMBLING SCHOOL"],
        ["GOLDEN KAMUI" , "GOLDEN KAMUY"],
        ["DARWINS GAME" , "DARWIN'S GAME"],
        ["MORIARTY THE PATRIOT", "MORIARTY"],
        ["HARUHI SUZUMIYA" , "LA MELANCOLIE DE HARUHI SUZUMIYA"],
        ["ORE MONOGATARI" , "MON HISTOIRE"],
        ["SHIRAYUKI AUX CHEVEUX ROUGES" , "SHIRAYUKI"],
        ["CLASSROOM OF THE ELITE" , "CLASSROOM OF ELITE" , "YOUZITSU"],
        ["HIGHSCHOOL DXD" , "DXD"],
        ["CHOCOLAT ET VANILLA" , "CHOCOLAT AND VANILLA"],
        ["OREGAIRU" , "SNAFU"],
        ["RANKING OF KINGS" , "OUSAMA RANKING" , "OSAMA RANKING"],
        ["OUSAMA GAME" , "OSAMA GAME" , "KING'S GAME" , "KINGS GAME"],
        ["RIKUDOU" , "RIKUDO" , "RIKU DO"],
        ["LES FLEURS DU MAL" , "AKU NO HANA"],
        ["NOZOKIANA" , "NOZOKI ANA"],
        ["PRISONNIER RIKU" , "SHUJIN RIKU"],
        ["HENGOKU NO SCHWESTER", "LE COUVENT DES DAMNES"],
        ["LES LIENS DU SANG", "CHI NO WADACHI", "BLOOD ON THE TRACKS"],
        ["SPY X FAMILY" , "SPY FAMILY"],
        ["THE RISING OF THE SHIELD HERO" , "SHIELD HERO" , "TATE NO YUUSHA"],
        ["MON VOISIN TOTORO" , "TOTORO"],
        ["LES ENFANTS DU TEMPS" , "TENKI NO KO"],
        ["GRAVE OF THE FIREFLIES" , "LE TOMBEAU DES LUCIOLES"],
        ["THE QUINTESSENTIAL QUINTUPLETS" , "QUINTESSENTIAL QUINTUPLETS" , "GOTOBUN NO HANAYOME" , "GOTOUBUN" , "TQQ" , "5 TOUBUN" , "5TOUBUN"],
        ["STEIN'S GATE" , "STEINS GATE", "STEINS;GATE"],
        ["PONYO SUR LA FALAISE" , "PONYO"],
        ["TO YOUR ETERNITY" , "FUMETSU NO ANATA E"],
        ["JIGOKURAKU" , "HELLS PARADISE" , "HELL'S PARADISE"],
        ["TENGOKU DAIMAKYO" , "HEAVENLY DELUSION"],
        ["NAGATORO" , "NAGATORO SAN"],
        ["SUMMER TIME RENDERING" , "TIME SHADOWS" , "SUMMERTIME RENDER"],
        ["ZOMBIE LAND SAGA" , "ZOMBIELAND SAGA"],
        ["KOMI CAN'T COMMUNICATE" , "KOMI SAN" , "KOMI"],
        ["ICHIGO 100%" , "ICHIGO 100"],
        ["LE FRUIT DE LA GRISAIA" , "GRISAIA NO KAJITSU"],
        ["TOARU" , "A CERTAIN MAGICAL INDEX"],
        ["SAKURASOU NO PET" , "SAKURASOU NO PET NA KANOJO"],
        ["TOMO CHAN IS A GIRL" , "TOMO CHAN"],
        ["THE 100 GIRLFRIENDS WHO REALLY LOVE YOU" , "THE 100 GIRLFRIENDS"],
        ["DU MOUVEMENT DE LA TERRE" , "ORB"],
        ["K ON" , "KON"],
        ["MISS KOBAYASHIS DRAGON MAID" , "DRAGON MAID"],
        ["BAKI HANMA" , "BAKI"],
        ["FAMILY COMPO" , "F COMPO"],
        ["THE EMINENCE IN SHADOW" , "EMINENCE IN SHADOW"],
        ["RAKUDAI KISHI NO CAVALRY" , "CHIVALRY OF A FAILED KNIGHT"],
        ["ACE OF DIAMOND" , "DIAMOND NO ACE"],
        ["THE PRINCE OF TENNIS" , "PRINCE OF TENNIS"],
        ["WAVE LISTEN TO ME" , "BORN TO BE ON AIR"],
        ["YOFUKASHI NO UTA" , "CALL OF THE NIGHT"],
        ["DOMESTIC NA KANOJO" , "DOMESTIC GIRLFRIEND"],
        ["PARIPI KOUMEI" , "YA BOY KONGMING"],
        ["EN SELLE SAKAMICHI" , "YOWAMUSHI PEDAL"],
        ["MAHOUTSUKAI NO YOME" , "THE ANCIENT MAGUS BRIDE"],
        ["KAIJU N8" , "KAIJUU 8" , "KAIJU 8" , "KAIJU NO 8"],
        ["LES ENFANTS LOUPS AME ET YUKI" , "LES ENFANTS LOUPS" , "WOLF CHILDREN"],
        ["LE CONTE DE LA PRINCESSE KAGUYA" , "KAGUYA HIME"],
        ["THE BOY AND THE BEAST" , "LE GARCON ET LA BETE" , "BAKEMONO NO KO"],
        ["SOUVENIRS DE MARNIE" , "WHEN MARNIE WAS THERE"],
        ["SI TU TENDS L'OREILLE" , "SI TU TENDS LOREILLE"],
        ["ARRIETTY LE PETIT MONDE DES CHAPARDEURS" , "ARRIETTY" , "ARIETTY LE PETIT MONDE DES CHAPARDEURS" , "ARIETTY"],
        ["JOSEE LE TIGRE ET LES POISSONS" , "JOSEE"],
        ["L'ILE DE GIOVANNI" , "LILE DE GIOVANNI"],
        ["LA TRAVERSÉE DU TEMPS" , "LA TRAVERSEE DU TEMPS" , "THE GIRL WHO LEAPT THROUGH TIME"],
        ["KIKI LA PETITE SORCIERE" , "KIKI"],
        ["POMPO THE CINEPHILE" , "POMPO"],
        ["PATEMA ET LE MONDE INVERSE" , "PATEMA"],
        ["PIANO FOREST" , "PIANO NO MORI"],
        ["DE L'AUTRE COTE DU CIEL" , "DE LAUTRE COTE DU CIEL"],
        ["5 CENTIMETRES PAR SECONDE" , "5CM PAR SECOND" , "5CM PER SECOND"],
        ["LOU ET L'ILE AUX SIRENES" , "LOU ET LILE AUX SIRENES"],
        ["MIRAI MA PETITE SOEUR" , "MIRAI"],
        ["MES VOISINS LES YAMADAS" , "MES VOISINS LES YAMADA"],
        ["KIE LA PETITE PESTE" , "KIE"],
        ["L'OEUF DE L'ANGE" , "LOEUF DE LANGE"],
        ["LES CONTES DE TERREMER" , "GEDO SENKI"],
        ["VERS LA FORET DES LUCIOLES" , "HOTARUBI NO MORI E"],
        ["LES AILES D'HONNEAMISE" , "LES AILES DHONNEAMISE"],
        ["JE PEUX ENTENDRE L'OCEAN" , "JE PEUX ENTENDRE LOCEAN"],
        ["JIBAKU SHOUNEN HANAKO KUN" , "TOILET BOUND HANAKO KUN" , "TOILET BOUND HANAKO" , "JIBAKU SHOUNEN" , "HANAKO KUN" , "HANAKO"],
        ["ANGELS OF DEATH" , "SATSURIKU NO TENSHI"],
        ["BAKA TO TEST" , "BAKA TO TEST TO SHOUKANJUU"],
        ["TOMODACHI GAME" , "FRIENDS GAME"],
        ["KABANERI OF THE IRON FORTRESS" , "KABANERI"],
        ["ADACHI AND SHIMAMURA", "ADACHI TO SHIMAMURA"],
        // ⚠️ « FUUFU IJOU KOIBITO MIMAN » rejoint CE groupe, il n en forme pas
        // un second : le titre complet contient « FUUFU IJOU » mot pour mot,
        // mais dans Manganime la regle du mot entier ne joue pas (voir plus
        // bas), donc rien ne les reliait. Deux groupes separes auraient laisse
        // le titre complet et « MORE THAN A MARRIED COUPLE » citables ensemble.
        ["PRESQUE MARIES LOIN DETRE AMOUREUX" , "PRESQUE MARIES LOIN D'ETRE AMOUREUX" , "FUFU IJO" , "FUUFU IJOU" , "FUUFU IJOU KOIBITO MIMAN" ,  "MORE THAN A MARRIED COUPLE"],
        ["KIMI WA HOUKAGO INSOMNIA", "INSOMNIACS AFTER SCHOOL"],
        ["LAID BACK CAMP" , "YURU CAMP"],
        ["HIKARU GA SHINDA NATSU" , "THE SUMMER HIKARU DIED"],
        ["RANMA" , "RANMA 1/2"],
        ["MON VOISIN D'A COTE" , "TONARI NO KAIBUTSU KUN" , "MY LITTLE MONSTER"],
        ["CHOUCHOUTE PAR L'ANGE D'A COTE" , "OTONARI NO TENSHI SAMA" , "THE ANGEL NEXT DOOR SPOILS ME ROTTEN" , "THE ANGEL NEXT DOOR" , "OTONARI NO TENSHI"],
        ["KINSOU NO VERMEIL", "VERMEIL IN GOLD", "VERMEIL"],
        ["TAKT OP DESTINY" , "TAKT OP"],
        ["WORLDS END HAREM" , "WORLD'S END HAREM"],
        ["LES MEMOIRES DE VANITAS" , "VANITAS NO KARTE" , "VANITAS"],
        ["SK8 THE INFINITY" , "SK8"],
        ["TONIKAKU KAWAI" , "TONIKAKU KAWAII" , "TONIKAWA"],
        ["HOKKAIDO GALS" , "HOKKAIDO GAL"],
        // ── Second lot, meme jour ──
        ["GOODBYE ERI" , "ADIEU ERI" , "SAYONARA ERI"],
        ["DEAD DEAD DEMONS DEDEDEDE DESTRUCTION" , "DEAD DEAD" , "DDDDD" , "DEDEDEDE DESTRUCTION"],
        ["MAQUIA" , "SAYONARA NO ASA NI YAKUSOKU NO HANA WO KAZAROU"],
        ["KOTARO EN SOLO" , "KOTARO LIVES ALONE"],
        ["BLUE BOX" , "AO NO HAKO"],
        ["YOUJO SENKI" , "TANYA THE EVIL" , "SAGA OF TANYA THE EVIL"],

        // ── Ajoutes le 26 septembre 2026 ──
        // Chaque groupe rassemble les graphies d UNE oeuvre : citer l une
        // bloque les autres, sinon « Lamu » et « Urusei Yatsura » compteraient
        // pour deux.
        ["KIMI NI TODOKE" , "FROM ME TO YOU"],
        ["LOVELY COMPLEX" , "LOVE COM" , "LOVECOM"],
        ["ITAZURA NA KISS" , "ITAKISS" , "MISCHIEVOUS KISS"],
        ["PARADISE KISS" , "PARAKISS"],
        ["HONEY AND CLOVER" , "HACHIMITSU TO CLOVER"],
        ["SKIP AND LOAFER" , "SKIP TO LOAFER"],
        ["GEKKAN SHOUJO NOZAKI KUN" , "MONTHLY GIRLS NOZAKI KUN" , "NOZAKI KUN"],
        ["CAT'S EYE" , "CATS EYE" , "SIGNE CATS EYE"],
        ["URUSEI YATSURA" , "LAMU" , "LUM"],
        ["KIMAGURE ORANGE ROAD" , "MAX ET COMPAGNIE"],
        ["VIDEO GIRL AI" , "DENEI SHOUJO"],
        ["BE-BOP HIGH SCHOOL" , "BE BOP HIGH SCHOOL"],
        ["CAPITAINE FLAM" , "CAPTAIN FUTURE"],
        ["SILVER SPOON" , "GIN NO SAJI"],
        ["OURAN HIGH SCHOOL HOST CLUB" , "OURAN KOUKOU HOST CLUB" , "HOST CLUB"],
        ["ZATCH BELL" , "KONJIKI NO GASH BELL" , "GASH BELL"],
        ["NURARIHYON NO MAGO" , "NURA LE SEIGNEUR DES YOKAI"],
        ["TENJHO TENGE" , "TENJO TENGE"],
        ["TERRA FORMARS" , "TERRAFORMARS"],
        ["KNIGHTS OF SIDONIA" , "SIDONIA NO KISHI"],
        ["ADOLF" , "ADOLF NI TSUGU"],
        ["MORIARTY THE PATRIOT" , "YUUKOKU NO MORIARTY" , "MORIARTY"],
        ["L'ATELIER DES SORCIERS" , "WITCH HAT ATELIER" , "ATELIER DES SORCIERS" , "LATELIER DES SORCIERS", "TONGARI BOSHI NO ATELIER"],

        // ============================================
        // Lot suggere par un joueur dans /signaler, 21 nov. 2026
        // ============================================
        // ⚠️ CES GROUPES SONT TOUS INDISPENSABLES, et deux d entre eux pour une
        // raison contre-intuitive. Ailleurs, la regle du MOT ENTIER relie deja
        // un titre a celui qui le contient. Pas ici : getAllNamesToBlock sort
        // en « exact match uniquement » des que le theme est Manganime, sinon
        // « DRAGON BALL » bloquerait « DRAGON BALL Z ». Consequence : meme un
        // titre contenu mot pour mot dans un autre n est relie par RIEN, et
        // sans groupe les deux se citent a la suite en comptant deux fois.
        ["KOI WA AMEAGARI NO YOU NI" , "AFTER THE RAIN"],
        ["BOKUBEN" , "WE NEVER LEARN"],
        ["MASAMUNE KUN" , "MASAMUNE KUN NO REVENGE"],
        ["KAKKOU NO IINAZUKE" , "A COUPLE OF CUCKOOS" , "COUPLE OF CUCKOOS"],
        ["ARABURU KISETSU NO OTOME DOMO YO" , "MAIDENS OF THE SAVAGE SEASON"],
        // ⚠️ « BASTARD » reste DEHORS, et ce n est pas un oubli : c est le
        // Bastard!! de Hagiwara, une autre œuvre, qui a sa propre entree en
        // banque. L exact match la protege — mais si quelqu un rebranchait un
        // jour la regle du mot entier sur Manganime, elle tomberait avec ce
        // groupe. C est ecrit ici pour qu on le voie venir.
        ["AKASHIC RECORDS OF BASTARD MAGIC INSTRUCTOR" , "BASTARD MAGIC INSTRUCTOR"],

    ],

    // ============================================
    // PROTAGONIST
    // ============================================
    "Protagonist": [
        ["SACHA", "SASHA"],
        // Deux graphies du meme nom. RYU et RYUU restent deux reponses, comme YU et YUU (Adem).
        ["SUDO", "SUDOU"], ["KYO", "KYOU"],
        ["BOJJI", "BOJI"],
        ["KOKO", "KOKO HEKMATYAR"],
        ["ALPHONSE", "ALPHONSE ELRIC"],
        ["MIERUKO", "MIERUKO CHAN", "MIKO", "MIKO YOTSUYA"],
        // Sana Kurata, de Kodocha.
        ["SANA", "SANA KURATA"],
        ["MADOKA", "KANAME", "MADOKA KANAME", "KANAME MADOKA"],
        ["ANOS", "ANOS VOLDIGOAD"],
        // ⚠️ UN GROUPE EST INDISPENSABLE ICI, et c est le cas d ecole : la
        // regle du mot complet relie deux noms qui PARTAGENT un mot, et
        // « ZERO TWO » et « 002 » n en partagent aucun. Sans ce groupe, les
        // deux se repondraient dans la meme manche.
        ["ZERO TWO", "002"],
        // Magi : la faute la plus courante, groupée pour ne pas citer les deux.
        ["ALADDIN", "ALLADIN"],
        ["GOKU", "SON GOKU" , "KAKAROT" , "SONGOKU"],
        ["SAILOR MOON", "USAGI"],
        ["SHOYO"  , "HINATA"],
        ["YUZURU"  , "OTONASHI"],
        ["LIGHT", "KIRA"],
        ["KAZUTO", "KIRITO"],
        ["CID", "KAGENO"],
        ["SHIRO",  "SHIROU"],
        ["RIMURU" , "LIMULE"],
        ["SHIDOU" , "SHIDO"],
        ["AQUAMARINE" , "AQUA"],
        ["SHIGEO" , "MOB"],
        ["TWILIGHT","LOID"],
        ["VLADILENA","LENA"],
        ["SOUMA" , "SOMA"],
        ["TOORU" , "TOHRU"],
        ["TOUMA" , "TOMA"],
        ["PHOSPHOPHYLLITE" , "PHOS"],
        ["JADEN" , "JUDAI"],
        ["JONATHAN" , "JOJO"],
        ["MIDORIYA" , "IZUKU" , "DEKU"],
        ["TAKEZO" , "MUSASHI" , "MIYAMOTO"],
        ["KURONO", "KEI"],
        ["SAWADA", "TSUNAYOSHI" , "TSUNA"],
        ["MUSTANG"],
        ["SAKURAGI", "HANAMICHI"],
        ["ALITA", "GALLY" , "YOKO"],
        ["ASTRO BOY", "ATOM"],
        ["TSUBASA", "OLIVIER"],
        ["BLACK JACK", "KURO"],
        ["SHINTARO", "JAGASAKI"],
        ["GOBLIN SLAYER" , "ORCBOLG"],
        ["LEGOSI", "LEGOSHI"],
        ["HACHIMAN" , "HIKIGAYA"],
        ["NANAHARA", "SHUYA"],
        ["OKAZAKI", "TOMOYA"],
        ["TOKITA", "ASHURA", "OHMA", "OUMA"], 
        ["MARK EVANS", "MARK" ,"ENDOU" , "ENDO"],
        ["JIN MORI", "MORI JIN"],
        ["RYO", "NICKY LARSON" , "NICKY"],
        ["HIROTAKA", "NIFUJI"],
        ["IMM", "FUSHI"],
        ["YAMORI", "KOU"],
        // Ajouts du 27 dec. 2026 (choisis sur prototypes-prota-candidats).
        ["AYANOKOJI", "KIYOTAKA"],
        ["RON", "KAMONOHASHI"],
        ["BOCCHI", "HITORI", "GOTOU", "GOTO"],
        ["YUUTA", "YUTA"],
        ["AI", "OHTO", "OOTO"],
        ["LAMU", "LAM", "LUM"],
        ["NAUSICAA", "NAUSICA"],
        ["IROHA", "IGARASHI"],
        // Deja en banque sous leur autre nom.
        ["AINZ", "MOMONGA"],
        ["ARITA", "HARUYUKI"],
        ["MIYUKI", "SHIROGANE"],
        ["MORIATY", "WILLIAM"],
        // Ajouts du 27 dec. 2026, seconde page (prototypes-prota-50).
        ["SHIN CHAN", "SHINNOSUKE"],
        ["TYSON", "KINOMIYA", "TAKAO"],
        ["GINGKA", "GINGA"],
        ["DAN", "DAN KUSO"],
        ["NATHAN", "KEITA"],
        ["PERCEVAL", "PERCIVAL"],
        ["LLENN", "KAREN"],
        ["PHOENIX WRIGHT", "PHOENIX", "NARUHODO"],
        ["SUZU", "BELLE"],
        ["KOJI KABUTO", "KABUTO"],
        ["HITOMI", "TAM"],
        ["JEANNE", "YOU HAZUKI"],
        ["UESUGI", "TATSUYA UESUGI"],
        ["AMU", "HINAMORI"],
        ["YUKINO", "MIYAZAWA"],
        ["TSUKUSHI", "MAKINO"],
        ["NEGISHI", "KRAUSER"],
        ["KOICHI", "HAIMAWARI"],
        ["EIICHIRO", "MARUO"],
        // Ajouts du 28 dec. 2026 (prototypes-prota-50b). MORI seul est Buntaro, pas Jin Mori (NE_PAS_LIER).
        ["LEO", "KIMBA"],
        ["DANIEL", "DANIEL PARK"],
        ["FLAM", "CAPITAINE FLAM"],
        ["GIGI", "MINKY MOMO"],
        ["TOM", "TOM SAWYER"],
        ["VAN", "VAN FANEL"],
        ["LUCIA", "LUCHIA"],
        ["DEVILMAN", "AKIRA FUDO"],
        ["HARUKA", "NANASE"],
        ["KAFKA", "HIBINO"],
        ["RIN", "OKUMURA"],
        ["KENSHIN", "HIMURA"],
        ["ALLEN", "WALKER"],
        ["BUNTARO", "MORI"]
    ],

    // ============================================
    // FULLMETAL ALCHEMIST
    // ============================================
    "FullmetalAlchemist": [
        ["GLUTTONY", "GLUTONNY", "GLUTONY"],
        ["AL" , "ALPHONSE ELRIC" , "ALPHONSE"],
        ["ED" , "EDWARD ELRIC" , "EDWARD"],
        ["ROY", "MUSTANG"],
        ["MAES", "HUGUES", "HUGHES", "MAES HUGHES"],
        ["HAWKEYE", "RIZA"],
        ["HAVOC", "JEAN"],
        ["KING BRADLEY", "WRATH", "BRADLEY"],
        ["SELIM BRADLEY", "SELIM" , "PRIDE"],
        ["FATHER", "PERE"],
        ["LIN YAO", "LING YAO" , "LING" , "LIN"],
        ["ALEX LOUIS ARMSTRONG", "ALEX", "ARMSTRONG"],
        ["OLIVIER MIRA ARMSTRONG", "OLIVIER", "OLIVIA MIRA ARMSTRONG", "OLIVIA"],
        ["TIM MARCOH", "TIM", "MARCOH", "MARCO"],
        ["SOLF J KIMBLEE", "SOLF KIMBLEE", "SOLF", "KIMBLEE"],
        ["HEYMANS BREDA", "HEIMANS BREDA", "BREDA"],
        ["ROSE THOMAS", "ROSE TOMAS", "ROSE"],
        ["SHO TUCKER", "SHOU TUCKER", "SHO", "SHOU"],
        ["MAY CHANG", "MAY", "SHAO MAY", "XIAO MEI"],
        ["VATO FALMAN", "FALMAN", "VATO"],
        ["MARIA ROSS", "MARIA", "ROSS"],
        ["DENNY BROSH", "DENNY BROS", "DENNY", "BROSH"],
        ["ELICIA HUGHES", "ELICIA"],
        ["HEYMANS BREDA", "HEYMANS"],
        ["RIDEL LECOULTE", "RIDEL"],
        ["HENRY DOUGLAS", "HENRY"],
        ["MADAME SHAN", "SHAN"],
        ["BLACK HAYATE", "HAYATE"],
        ["BARRY THE CHOPPER", "BARRY"],
        ["ROA", "LOA"],
        ["VERITE", "TRUTH"],
        ["KURARA", "PSIREN", "CLARA"],
        ["FRANK ARCHER", "ARCHER", "FRANK"],
        ["ISAAC MCDOUGAL", "ISAAC"],
        ["BERTHOLD HAWKEYE", "BERTHOLD"],
        ["KARL HAUSHOFER", "HAUSHOFER", "KARL"],
        ["GIOLIO COMANCHE", "COMANCHE", "GIOLIO"],
        ["MADAME CHRISTMAS", "CHRISTMAS"],
        ["HIROFUMI", "YOSHIDA"]
    ],

    // ============================================
    // CHAINSAW MAN
    // ============================================
    "ChainsawMan": [
        ["ANGEL DEVIL", "DEMON ANGE"],
        ["DEMON VIOLENCE", "GALGALI"],
        ["PRINCI", "DEMON ARAIGNEE"],
        ["REZE", "DEMON BOMBE"],
        ["POWER", "DEMON SANG"],
        ["PERE NOEL", "SANTA CLAUS"],
        ["HOMME KATANA", "SAMURAI SWORD", "SAMOURAI SWORD" , "KATANA MAN"],
        ["MAKIMA", "DEMON DOMINATION"],
        ["FOX DEVIL", "DEMON RENARD"],
        ["FAMI", "DEMON FAMINE" , "KIGA"],
        ["DEMON TRONCONNEUSE", "POCHITA"],
        ["DEMON COSMOS" , "COSMO"]
    ],

    // ============================================
    // BLACK CLOVER
    // ============================================
    "BlackClover": [
        ["RYUDO", "RYUYA", "RYUDO RYUYA"],
        ["REVE", "REV"],
        ["REINE DES SORCIERES", "WITCH QUEEN"],
        ["BELZEBUTH", "BEELZEBUB"],
        ["DEMITRI", "DIMITRI" , "DEMITRI BRINT"],
        ["YAMI SUKEHIRO", "YAMI", "SUKEHIRO"],
        ["NOELLE SILVA", "NOELLE", "SILVA"],
        ["YUNO", "YUNO GRINBERRYALL", "GRINBERRYALL"],
        ["MEREOLEONA VERMILLION", "MEREOLEONA", "VERMILLION"],
        ["JULIUS NOVACHRONO", "JULIUS", "NOVACHRONO"],
        ["LUCK VOLTIA", "LUCK", "VOLTIA"],
        ["KURO NERO", "NERO", "SECRE SWALLOWTAIL", "SECRE"],
        ["ZORA IDEALE", "ZORA", "IDEALE"],
        ["VANESSA ENOTECA", "VANESSA", "ENOTECA"],
        ["CHARMY PAPPITSON", "CHARMY", "PAPPITSON", "CHARMY PAPITTSON"],
        ["MIMOSA VERMILLION", "MIMOSA"],
        ["FINRAL ROULACASE", "FINRAL", "ROULACASE"],
        ["NACHT FAUST", "NACHT", "FAUST"],
        ["CHARLOTTE ROSELEI", "CHARLOTTE", "ROSELEI"],
        ["MAGNA SWING", "MAGNA", "SWING"],
        ["FUEGOLEON VERMILLION", "FUEGOLEON"],
        ["NOZEL SILVA", "NOZEL"],
        ["DOROTHY UNSWORTH", "DOROTHY", "UNSWORTH"],
        ["GORDON AGRIPPA", "GORDON", "AGRIPPA"],
        ["WILLIAM VANGEANCE", "WILLIAM", "VANGEANCE"],
        ["GREY", "GRAY"],
        ["GAUCHE ADLAI", "GAUCHE", "ADLAI", "GOSH ADLEY", "GOSH"],
        ["RILL BOISMORTIER", "RILL", "BOISMORTIER"],
        ["LEOPOLD VERMILLION", "LEOPOLD"],
        ["LILY AQUARIA", "LILY", "AQUARIA", "SISTER LILY", "SOEUR LILY"],
        ["KLAUS LUNETTES", "KLAUS", "LUNETTES"],
        ["ZENON ZOGRATIS", "ZENON", "ZOGRATIS"],
        ["VANICA ZOGRATIS", "VANICA"],
        ["JACK THE RIPPER", "JACK", "JACK L'EVENTREUR"],
        ["HENRY LEGOLANT", "HENRY", "LEGOLANT"],
        ["RHYA", "RIYAH", "RIYA"],
        ["SOL MARRON", "SOL", "MARRON"],
        ["DANTE ZOGRATIS", "DANTE"],
        ["LEMIEL SILVAMILLION CLOVER", "LEMIEL", "LUMIERE SILVAMILLION CLOVER", "LUMIERE"],
        ["SEKKE BRONZAZZA", "SEKKE", "BRONZAZZA"],
        ["LICITA", "RICHITA"],
        ["REBECCA SCARLET", "REBECCA", "SCARLET"],
        ["FANZELL KRUGER", "FANZELL", "KRUGER"],
        ["LOLOPECHKA", "LOROPECHIKA"],
        ["LANGRIS VAUDE", "LANGRIS", "VAUDE"],
        ["SYLPH", "BELL", "SYLPHE"],
        ["MARX FRANCOIS", "MARX", "FRANCOIS"],
        ["GADJAH", "GAJA"],
        ["ACIER SILVA", "ACIER"],
        ["KIRSCH VERMILLION", "KIRSCH"],
        ["CONRAD LETO", "CONRAD", "LETO"],
        ["ICHIKA YAMI", "ICHIKA"],
        ["PATRY", "PATOLLI", "PATORI"],
        ["UNDINE", "ONDINE"],
        ["VETTO", "VET"],
        ["DOMINANTE CODE", "DOMINANTE", "CODE"],
        ["MARIE ADLAI", "MARIE"],
        ["ORSI OFAI", "ORSI", "OFAI", "ORSI ORFAI"],
        ["ZARA IDEALE", "ZARA"],
        ["THERESA RAPUAL", "THERESA", "RAPUAL", "THERESA LAPUAL"],
        ["LETOILE BECQUEREL", "LETOILE", "BECQUEREL"],
        ["FINESSE CALMREICH", "FINESSE", "CALMREICH"],
        ["FRAGIL TORMENTA", "FRAGIL", "TORMENTA"],
        ["RADES SPIRITO", "RADES", "SPIRITO"],
        ["DAMNATIO KIRA", "DAMNATIO", "KIRA"],
        ["SALAMANDER", "SALAMANDRE"],
        ["SOLID SILVA", "SOLID"],
        ["LOTUS WHOMALT", "LOTUS", "WHOMALT"],
        ["NEBRA SILVA", "NEBRA"],
        ["EN RINGARD", "EN", "RINGARD"],
        ["MORGEN FAUST", "MORGEN"],
        ["ADRAMMELECH", "ADRAMELECH"],
        ["HAMON CASEUS", "HAMON", "CASEUS"],
        ["REVCHI SALIK", "REVCHI", "SALIK"],
        ["AUGUSTUS KIRA CLOVER XIII", "AUGUSTUS", "AUGUSTUS KIRA CLOVER"],
        ["ALECDORA SANDLER", "ALECDORA", "SANDLER"],
        ["KAISER GRANVORKA", "KAISER", "GRANVORKA"],
        ["NAAMAH", "NAHAMAH", "NAHAMA"],
        ["GUELDRE POIZOT", "GUELDRE", "POIZOT"],
        ["DAVID SWALLOW", "DAVID", "SWALLOW"],
        ["NATHAN AGRIPPA", "NATHAN"],
        ["SIREN TIUM", "SIREN", "TIUM"],
        ["ROB VITESSE", "ROB", "VITESSE"],
        ["HALBET CHEVOUR", "HALBET CHEVOR", "HALBET", "CHEVOR"],
        ["HEATH GRICE", "HEATH", "GRICE"],
        ["NILS RAGUS", "NILS"],
        ["XERX LUGNER", "XERX", "LUGNER"],
        ["MORIS LIBARDIRT", "MORIS", "LIBARDIRT", "MORRIS LIBARDIRT", "MORRIS"],
        ["RUBEN CHAGAR", "RUBEN", "CHAGAR"],
        ["DIGIT TALISS", "DIGIT", "TALISS"],
        ["RICK CORNELL", "RICK", "CORNELL"],
        ["NILENIA AGRIPPA", "NILENIA"],
        ["JONNA AGRIPPA", "JONNA"],
        ["ROXANNE AGRIPPA", "ROXANNE"],
        ["PRINCIA FUNNYBUNNY", "PRINCIA", "FUNNYBUNNY"],
        ["JESTER GALANDROS", "JESTER", "GALANDROS"],
        ["EDWARD AVALACHE", "EDWARD", "AVALACHE"],
        ["MILLY MAXWELL", "MILLY", "MAXWELL"],
        ["REKKA", "RECCA"],
        ["CIEL GRINBERRYALL", "CIEL"],
        ["LUCA SCARLET", "LUCA"],
        ["MARCO SCARLET", "MARCO"],
        ["RANDALL LUFTAIR", "RANDALL", "LUFTAIR"],
        ["DAZU TAYAKU", "DAZU", "TAYAKU"],
        ["LOYCE GRINBERRYALL", "LOYCE"],
        ["SALIM HAPSHASS", "SALIM", "HAPSHASS", "SALIM DE HAPSHASS"],
        ["LILIANE VAUDE", "LILIANE"],
        ["LEDIOR VAUDE", "LEDIOR"],
        ["FORTE GRIS", "FORTE", "GRIS"],
        ["BEN BENFUNK", "BEN", "BENFUNK"],
        ["FOYAL MIGUSTEAU", "FOYAL", "MIGUSTEAU"],
        ["GADEROIS GODROC", "GADEROIS", "GODROC"],
        ["RALPH NIAFLEM", "RALPH", "NIAFLEM"],
        ["HELENE BARBARY", "HELENE", "BARBARY"],
        ["CURTIS WARREN", "CURTIS", "WARREN"],
        ["MAKUSA NORTH", "MAKUSA"],
    ],

    // ============================================
    // DEATH NOTE
    // ============================================
    "DeathNote": [
        ["KIRA", "LIGHT", "LIGHT YAGAMI"],
        ["MISA MISA", "MISA AMANE", "MISA"],
        ["L", "L LAWLIET", "RYUSAKI"],
        ["NEAR", "NATE RIVER", "NATE", "N"],
        ["MELLO", "MIHAEL KEEHL", "MIHAEL", "M"],
        ["WATARI", "QUILLSH WAMMY", "QUILLSH"],
        ["AIBER", "THIERRY MORELLO", "THIERRY"],
        ["ROI DE LA MORT", "KING OF DEATH"],
        ["SHIDOH", "SIDOH"],
        ["MATT", "MAIL"],
        ["MARY", "MERRY KENWOOD", "MERRY"],
    ],

    // ============================================
    // FAIRY TAIL
    // ============================================
    "FairyTail": [
        ["CAPRICORN", "CAPRICO"],
        // Ajouts AniList du 24 dec. 2026 (bancs prototypes-*-candidats).
        ["ELIGOAL", "ERIGOR"],
        ["NULLPUDING", "NALPUDDING"],
        ["ROI DES ESPRITS", "CELESTIAL SPIRIT KING"],
        ["LYON", "LYON VASTIA", "LEON"],
        ["UL", "OUL"],
        ["PANTHER LILY", "LILY"],
        ["LAXUS", "LAXUS DREYAR", "LUXUS", "LUXUS DREYAR"],
        ["GREY", "GREY FULLBUSTER", "GRAY", "GRAY FULLBUSTER"],
        ["CANA", "CANA ALBERONA", "KANNA", "KANNA ALBERONA", "KANA", "KANA ALBERONA"],
        ["SHERRIA", "SHERRIA BLENDY", "CHERRYA", "CHERRYA BLENDY", "SHERIA"],
        ["BIXROW", "BIXLOW"],
        ["CHARLES", "CARLA"],
        ["LEO" , "LOKI"],
        ["ERIK", "COBRA"],
        ["DORANBOLT", "MEST", "MEST GRYDER"],
        ["HISUI", "JADE", "JADE FIORE"],
        ["PRECHT", "HADES"],
        ["SAWYER", "RACER"],
        ["ANGEL", "SORANO"],
        ["MYSTOGAN" , "MISTGUN"],
        ["MAKAROV", "MAKAROV DREYAR", "MAKAROF"],
        ["LISANNA", "LISANNA STRAUSS", "LISANA", "LISANA STRAUSS"],
        ["EILEEN", "EILEEN BELSERION", "IRENE", "IRENE BELSERION"],
        ["LARCADE", "LARCADE DRAGNEEL", "RAHKEID"],
        ["ZEREF", "ZELEPH"],
        ["FREED", "FREED JUSTINE" , "FRIED"],
        ["REVY", "LEVY" , "REBY", "LEVY MCGARDEN"],
        ["NATSU", "NATSU DRAGNEEL", "E.N.D", "END"],
    ],

    // ============================================
    // JUJUTSU KAISEN
    // ============================================
    "JujutsuKaisen": [
        // Ajouts AniList du 24 dec. 2026 (bancs prototypes-*-candidats).
        ["MAHORAGA", "MAKORA"],
        ["YUUKA OKKOTSU", "YUKA OKKOTSU", "YUUKA", "YUKA"],
        ["YUU HAIBARA", "YU HAIBARA", "HAIBARA", "YUU", "YU"],
        ["TSURUGI OKKOTSU", "TSURUGI"],
        // Mechamaru est la marionnette de Kokichi Muta : un seul personnage.
        ["KOKICHI MUTA", "KOKICHI", "MECHAMARU", "MUTA"],
        ["HIROMI HIGURUMA", "HIROMI", "HIGURUMA"],
        ["YUJI", "YUJI ITADORI", "ITADORI", "ITADORI YUJI"],
        ["TOGE", "INUMAKI"],
        ["OGI ZENIN", "OGI", "OUGI"],
        ["KIYOTAKA IJICHI", "KIYOTAKA", "IJICHI", "ICHIJI", "KIYOTAKA ICHIJI"],
        ["REGGIE STAR", "REGGIE", "LAZY STAR", "LAZY"],
        ["JUNPEI", "JUMPEI", "JUMPEI YOSHINO"],
        ["KAMO NORITOSHI", "NORITOSHI KAMO"],
        ["TAKADA CHAN", "TAKADA-CHAN", "TAKADA", "NOBUKO TAKADA", "NOBUKO"],
        ["RIKO", "RIKO AMANAI", "AMANAI"],
        ["KASUMI MIWA", "KASUMI", "MIWA"],
        // Page AniList du manga, comparee le 27 dec. 2026 : autres ecritures puis nouveaux.
        ["SHOKO IEIRI", "SHOKO", "IEIRI"],
        ["SATORU GOJO", "GOJO", "SATORU"],
        ["SUGURU GETO", "GETO", "SUGURU"],
        ["KENTO NANAMI", "NANAMI", "KENTO"],
        ["AOI TODO", "TODO", "AOI"],
        ["TSUKUMO YUKI", "YUKI", "YUKI TSUKUMO", "TSUKUMO"],
        ["YUTA OKKOTSU", "YUTA", "YUUTA", "YUUTA OKKOTSU"],
        ["SUKUNA", "RYOMEN SUKUNA"],
        ["TOJI FUSHIGURO", "TOJI", "TOJI ZENIN"],
        ["KINJI HAKARI", "HAKARI", "KINJI"],
        // NITTA tout court, c est Akari (Adem), pas son frere Arata.
        ["AKARI NITTA", "AKARI", "NITTA"],
        ["ATSUYA KUSAKABE", "KUSAKABE", "ATSUYA"],
        ["TAKUMA INO", "INO", "TAKUMA"],
        ["MASAMICHI YAGA", "YAGA", "MASAMICHI"],
        ["HAJIME KASHIMO", "KASHIMO", "HAJIME"],
        ["MANAMI SUDA", "SUDA", "MANAMI"],
        ["TOSHIHISA NEGI", "NEGI", "TOSHIHISA"],
        ["KEITA OE", "KEITA"],
        ["TAICHI KANADA", "TAICHI"],
        ["JIN", "JIN ITADORI"],
        ["WASUKE", "WASUKE ITADORI"],
        ["NOBARA KUGISAKI", "NOBARA", "KUGISAKI"],
        ["YOSHINOBU GAKUGANJI", "YOSHINOBU", "GAKUGANJI"],
        ["MOMO NISHIMIYA", "MOMO", "NISHIMIYA"],
        ["FUMIHIKO TAKABA", "FUMIHIKO", "TAKABA"],
        ["HANA KURUSU", "HANA", "KURUSU"],
        ["RYU ISHIGORI", "RYU", "ISHIGORI"],
        ["TAKAKO URO", "TAKAKO", "URO"],
        ["MISATO KUROI", "MISATO", "KUROI"],
        ["HAGANE DAIDO", "HAGANE", "DAIDO"],
        ["HARUTA SHIGEMO", "HARUTA", "SHIGEMO"],
        ["JUZO KUMIYA", "JUZO", "KUMIYA"],
        ["JIRO AWASAKA", "JIRO", "AWASAKA"],
        ["NIJI EBINA", "NIJI", "EBINA"],
        ["KAORI ITADORI", "KAORI"],
        ["TADASHI OKAZAKI", "TADASHI"],
        ["TAMAMO NO MAE", "TAMAMO"],
        ["HOUSOUGAMI", "HOSOGAMI"],
    ],

    // ============================================
    // MY HERO ACADEMIA
    // ============================================
    "MyHeroAcademia": [
        ["TOY TOY", "TOY-TOY"],
        ["ODD EYE", "ODD-EYE"],
        ["VOLCANO", "MAGUMA IAWATA", "MAGUMA"],
        ["DUSTY ASH", "ONAKO HAIZONO", "ONAKO"],
        ["GUST BOY", "TSUMUJI KAZETANI", "TSUMUJI"],
        ["DESTRO", "CHIKARA YOTSUBASHI", "CHIKARA"],
        ["OCTOID", "IKAJIRO TAKOBE", "IKAJIRO"],
        ["OXY-MAN", "OXY MAN"],
        ["SHOTO TODOROKI", "SHOTO", "TODOROKI"],
        ["KATSUKI BAKUGO", "KATSUKI", "BAKUGO", "KACCHAN", "DYNAMIGHT"],
        ["IZUKU MIDORIYA", "MIDORIYA IZUKU", "IZUKU", "MIDORIYA", "DEKU"],
        ["SHOTA AIZAWA", "SHOTA", "AIZAWA", "ERASER HEAD", "ERASER"],
        ["TOSHINORI YAGI", "TOSHINORI", "YAGI", "ALL MIGHT"],
        ["EIJIRO KIRISHIMA", "EIJIRO", "KIRISHIMA", "RED RIOT"],
        ["HIMIKO TOGA", "HIMIKO", "TOGA"],
        ["OCHAKO URARAKA", "URARAKA", "OCHACO URARAKA", "OCHACO", "OCHAKO", "URAVITY"],
        ["DABI", "TOYA TODOROKI", "TOYA"],
        ["TOMURA SHIGARAKI", "SHIGARAKI TOMURA", "TOMURA", "SHIGARAKI", "TENKO", "TENKO SHIMURA"],
        ["DENKI KAMINARI", "DENKI", "KAMINARI", "CHARGEBOLT"],
        ["TSUYU ASUI", "TSUYU", "ASUI", "TSU", "FROPPY"],
        ["KEIGO TAKAMI", "KEIGO", "TAKAMI", "HAWKS"],
        ["MIRIO TOGATA", "MIRIO", "TOGATA", "LEMILLION", "TOGATA MIRIO"],
        ["KYOUKA JIROU", "KYOKA JIRO", "KYOKA", "JIRO", "KYOUKA", "EARPHONE JACK"],
        ["TAMAKI AMAJIKI", "TAMAKI", "AMAJIKI", "SUNEATER"],
        ["FUMIKAGE TOKOYAMI", "FUMIKAGE", "TOKOYAMI", "TSUKUYOMI"],
        ["MOMO YAOYOROZU", "MOMO", "YAOYOROZU", "YAOMOMO", "CREATI"],
        ["HITOSHI SHINSO", "HITOSHI", "SHINSO"],
        ["RUMI USAGIYAMA", "RUMI", "USAGIYAMA", "MIRKO"],
        ["MINA ASHIDO", "MINA", "ASHIDO", "PINKY"],
        ["JIN BUBAIGAWARA", "JIN", "BUBAIGAWARA", "JIN BUDAIGAWARA", "TWICE"],
        ["TENYA IIDA", "TENYA", "IIDA", "TENYA IDA", "IDA", "INGENIUM"],
        ["ENJI TODOROKI", "ENJI", "ENDEAVOR"],
        ["KAI CHISAKI", "KAI", "CHISAKI", "OVERHAUL"],
        ["NEJIRE HADO", "NEJIRE", "HADO", "NEJIRE CHAN"],
        ["MEI HATSUME", "MEI", "HATSUME"],
        ["NEITO MONOMA", "NEITO", "MONOMA", "PHANTOM THIEF"],
        ["CHIZOME AKAGURO", "CHIZOME", "AKAGURO", "HERO KILLER", "STAIN"],
        ["NEMURI KAYAMA", "NEMURI", "KAYAMA", "MIDNIGHT"],
        ["HANTA SERO", "HANTA", "SERO", "CELLOPHANE"],
        ["YU TAKEYAMA", "YU", "TAKEYAMA", "MT LADY", "MOUNT LADY"],
        ["KAINA TSUTSUMI", "KAINA", "TSUTSUMI", "LADY NAGANT"],
        ["MIRAI SASAKI", "MIRAI", "SASAKI", "SIR NIGHTEYE"],
        ["YUGA AOYAMA", "YUGA", "CAN'T STOP TWINKLING"],
        ["TORU HAGAKURE", "TORU", "HAGAKURE", "INVISIBLE GIRL"],
        ["ALL FOR ONE", "AFO"],
        ["KOICHI HAIMAWARI", "HAIMAWARI", "THE CRAWLER", "KOICHI"],
        ["HIZASHI YAMADA", "HIZASHI", "YAMADA", "PRESENT MIC"],
        ["DANJURO TOBITA", "DANJURO", "TOBITA", "GENTLE", "GENTLE CRIMINAL"],
        ["TAISHIRO TOYOMITSU", "TAISHIRO", "TOYOMITSU", "FAT GUM"],
        ["MINORU MINETA", "MINORU", "MINETA", "GRAPE JUICE"],
        ["MEZO SHOJI", "MEZO", "SHOJI", "TENTACOLE"],
        ["KAZUHO HANEYAMA", "KAZUHO", "HANEYAMA", "POP STEP"],
        ["CAMIE UTSUSHIMI", "CAMIE", "UTSUSHIMI", "ILLUSTO-CAMIE"],
        ["ITSUKA KENDO", "ITSUKA", "BATTLE FIST"],
        ["OGURO IWAO", "IWAO OGURO", "OGURO", "IWAO", "KNUCKLEDUSTER", "MASTER"],
        ["NANA SHIMURA", "NANA", "SHIMURA"],
        ["MASHIRAO OJIRO", "MASHIRAO", "OJIRO", "TAILMAN"],
        ["SORAHIKO TORINO", "SORAHIKO", "TORINO", "GRAN TORINO"],
        ["RODY SOUL", "RODY", "SOUL"],
        ["KOJI KODA", "KOJI", "KODA", "ANIMA"],
        ["TETSUTETSU TETSUTETSU", "TETSUTETSU", "REAL STEEL"],
        ["MANAMI AIBA", "MANAMI", "AIBA", "LA BRAVA"],
        ["CATHLEEN BATE", "CATHLEEN", "BATE", "STAR AND STRIPE"],
        ["TSUNAGU HAKAMADA", "TSUNAGU", "HAKAMADA", "BEST JEANIST"],
        ["ATSUHIRO SAKO", "ATSUHIRO", "SAKO", "MR COMPRESS", "COMPRESS"],
        ["MELISSA SHIELD", "MELISSA", "SHIELD"],
        ["FUYUMI TODOROKI", "FUYUMI"],
        ["INASA YOARASHI", "INASA", "YOARASHI", "GALE FORCE"],
        ["KINOKO KOMORI", "KINOKO", "KOMORI", "SHEMAGE"],
        ["MOE KAMIJI", "MOE", "KAMIJI", "BURNIN"],
        ["RYUKO TATSUMA", "RYUKO", "TATSUMA", "RYUKYU"],
        ["INKO MIDORIYA", "INKO"],
        ["SETSUNA TOKAGE", "SETSUNA", "TOKAGE", "LIZARDY"],
        ["EMI FUKUKADO", "EMI", "FUKUKADO", "MS JOKE"],
        ["MITSUKI BAKUGO", "MITSUKI"],
        ["OBORO SHIRAKUMO", "OBORO", "SHIRAKUMO", "LOUD CLOUD"],
        ["KUROGIRI", "BLACK MIST"],
        ["SHINYA KAMIHARA", "SHINYA", "KAMIHARA", "EDGESHOT"],
        ["TOMOKO SHIRETOKO", "TOMOKO", "SHIRETOKO", "RAGDOLL"],
        ["IBARA SHIOZAKI", "IBARA", "SHIOZAKI", "VINE"],
        ["SHINO SOSAKI", "SHINO", "SOSAKI", "MANDALAY"],
        ["RYUKO TSUCHIKAWA", "TSUCHIKAWA", "PIXIE BOB", "PIXIE-BOB"],
        ["KUGO SAKAMATA", "KUGO", "SAKAMATA", "GANG ORCA", "ORCA"],
        ["YUI KODAI", "YUI", "KODAI", "RULE"],
        ["PONY TSUNOTORI", "PONY", "TSUNOTORI", "ROCKETTI"],
        ["SHUICHI IGUCHI", "SHUICHI", "IGUCHI", "SPINNER"],
        ["NATSUO TODOROKI", "NATSUO"],
        ["RIKIDO SATO", "RIKIDO", "SATO", "SUGARMAN"],
        ["YO SHINDO", "YO", "SHINDO", "GRAND"],
        ["KOTA IZUMI", "KOTA", "IZUMI"],
        ["THIRTEEN", "ANAN", "ANAN KUROSE"],
        ["KAORUKO AWATA", "KAORUKO", "AWATA", "BUBBLE GIRL"],
        ["SHINJI NISHIYA", "SHINJI", "NISHIYA", "KAMUI WOODS"],
        ["TOSHIGTSUGU KUDO", "TOSHIGTSUGU", "KUDO"],
        ["YOICHI SHIGARAKI", "YOICHI"],
        ["NAOMASA TSUKAUCHI", "NAOMASA", "TSUKAUCHI", "TRUE MAN"],
        ["CHIYO SHUZENJI", "CHIYO", "SHUZENJI", "RECOVERY GIRL"],
        ["SHIHAI KUROIRO", "SHIHAI", "KUROIRO", "VANTABLACK"],
        ["TENSEI IIDA", "TENSEI"],
        ["KEN ISHIYAMA", "KEN", "ISHIYAMA", "CEMENTOS", "CEMENTOSS"],
        ["REIKO YANAGI", "REIKO", "YANAGI", "EMILY"],
        ["JUZO HONENUKI", "JUZO", "HONENUKI", "MUDMAN"],
        ["KUIN HACHISUKA", "KUIN"],
        ["KATSUMA SHIMANO", "KATSUMA", "KATSUMA SHIMAMO"],
        ["KENDO RAPPA", "KENDO", "RAPPA", "THE RAPPER"],
        ["KEN TAKAGI", "TAKAGI", "ROCK LOCK"],
        ["RIKIYA YOTSUBASHI", "RIKIYA", "YOTSUBASHI", "RE-DESTRO", "RE DESTRO", "REDESTRO"],
        ["CHITOSE KIZUKI", "CHITOSE", "KIZUKI", "CURIOUS"],
        ["CHRISTOPHER SKYLINE", "CHRISTOPHER", "SKYLINE", "CAPTAIN CELEBRITY"],
        ["SEN KAIBARA", "SEN", "KAIBARA", "SPIRAL"],
        ["SAIKO INTELLI", "SAIKO", "INTELLI"],
        ["MUSCULAR", "GOTO IMASUJI", "GOTO"],
        ["GETEN", "HIMURA", "ICEMAN"],
        ["SEIJI SHISHIKURA", "SEIJI", "SHISHIKURA", "SHISHIKROSS"],
        ["DAVID SHIELD", "DAVID"],
        ["YAWARA CHATORA", "YAWARA", "CHATORA", "TIGER"],
        ["MANGA FUKIDASHI", "MANGA", "FUKIDASHI", "COMICMAN"],
        ["MAHORO SHIMANO", "MAHORO", "MAHORO SHIMAMO"],
        ["NUMBER 6", "ROKURO NOMURA", "ROKURO"],
        ["SEKIJIRO KAN", "SEKIJIRO", "KAN", "SEIKIJIRO KAN", "SEIKIJIRO", "VLAD KING"],
        ["EN TAYUTAI", "EN", "TAYUTAI"],
        ["TATAMI NAKAGAME", "TATAMI", "NAKAGAME", "TURTLE NECK"],
        ["YOKUMIRU MERA", "YOKUMIRU", "MERA", "YOKUMIRA MERA", "YOKUMIRA"],
        ["MAWATA FUWA", "MAWATA", "FUWA"],
        ["HARI KURONO", "HARI", "KURONO", "CHRONO", "CHRONOSTASIS"],
        ["TANEO TOKUDA", "TANEO", "TOKUDA"],
        ["DAIGORO BANJO", "DAIGORO", "BANJO", "LARIAT"],
        ["TOMOYASU CHIKAZOKU", "TOMOYASU", "CHIKAZOKU", "SKEPTIC"],
        ["YOSETSU AWASE", "YOSETSU", "AWASE", "WELDER"],
        ["SLICE", "KIRUKA HASAKI", "KIRUKA"],
        ["SOGA KUGIZAKI", "SOGA", "KUGIZAKI", "SOGA KUGISAKI"],
        ["HIGARI MAIJIMA", "HIGARI", "MAIJIMA", "POWER LOADER"],
        ["HANA SHIMURA", "HANA"],
        ["DARUMA UJIKO", "DARUMA", "UJIKO", "KYUDAI GARAKI", "DR KYUDAI", "KYUDAI", "DR TSUBASA"],
        ["RYO INUI", "RYO", "INUI", "HOUND DOG"],
        ["SANSA TAMAKAWA", "SANSA", "TAMAKAWA"],
        ["HIKAGE SHINOMORI", "HIKAGE", "SHINOMORI"],
        ["KENJI HIKIISHI", "KENJI", "HIKIISHI", "MAGNE"],
        ["MONIKA KANIYASHIKI", "MONIKA", "KANIYASHIKI", "KANIKO"],
        ["KOSEI TSUBURABA", "TSUBURABA"],
        ["HIROSHI TAMEDA", "HIROSHI", "TAMEDA"],
        ["TOYA SETSUNO", "SETSUNO"],
        ["JUZO MOASHI", "MOASHI", "CENTIPEDER"],
        ["JOI IRINAKA", "JOI", "IRINAKA", "MIMIC"],
        ["MASARU BAKUGO", "MASARU"],
        ["GIRAN", "KAGERO OKUTA", "KAGERO"],
        ["SORAMITSU TABE", "SORAMITSU", "TABE"],
        ["MUMMY", "HOYO MAKIHARA", "HOYO"],
        ["JUROTA SHISHIDA", "JUROTA", "SHISHIDA", "GEVAUDAN"],
        ["BRUCE LEE", "BRUCE"],
        ["ROMERO FUJIMI", "ROMERO", "FUJIMI"],
        ["TOGARU KAMAKIRI", "TOGARU", "KAMAKIRI", "JACK MANTIS"],
        ["SHIN NEMOTO", "SHIN", "NEMOTO"],
        ["HIRYU RIN", "HIRYU", "LONG WEIZI"],
        ["DEIDORO SAKAKI", "DEIDORO", "SAKAKI"],
        ["CHIMERA", "CHOJURO KON", "CHOJURO"],
        ["MIKA JIRO", "MIKA"],
        ["YU HOJO", "HOJO"],
        ["KOKU HANABATA", "KOKU", "HANABATA", "TRUMPET"],
        ["NIRENGEKI SHODA", "NIRENGEKI", "SHODA", "MINES"],
        ["RIKIYA KATSUKAME", "KATSUKAME"],
        ["SAJIN HIGAWARA", "SAJIN", "HIGAWARA", "SNATCH"],
        ["KOJIRO BONDO", "KOJIRO", "BONDO", "PLAMO"],
        ["MASAKI MIZUSHIMA", "MASAKI", "MIZUSHIMA", "MANUAL"],
        ["NAGAMASA MORA", "NAGAMASA", "MORA", "CHEWYEE"],
        ["HEKIJI TENGAI", "HEKIJI", "TENGAI"],
        ["HIS PURPLE HIGHNESS", "TENMA NAKAOJI", "TENMA"],
        ["KASHIKO SEKIGAI", "KASHIKO", "SEKIGAI"],
        ["RORO SOUL", "RORO"],
        ["NAO SHIMURA", "NAO"],
        ["KOMARI IKOMA", "KOMARI", "IKOMA"],
        ["JUBEE NAMIMARU", "JUBEE", "NAMIMARU", "JUBE NAMIMARU"],
        ["KYOTOKU JIRO", "KYOTOKU"],
        ["LALA SOUL", "LALA"],
        ["YUYU HAYA", "YUYU", "HAYA"],
        ["MOYURU TOCHI", "MOYURU", "TOCHI"],
        ["ICHIMOKU SAMAZU", "ICHIMOKU", "SAMAZU"],
        ["ITEJIRO TOTEKI", "ITEJIRO", "TOTEKI", "BOOMERANG MAN"],
        ["TATSUYUKI TOKONAME", "TATSUYUKI", "TOKONAME", "SLIDIN GO"],
        ["BIBIMI KENRANZAKI", "BIBIMI", "KENRANZAKI"],
        ["HABUKO MONGOOSE", "HABUKO", "MONGOOSE"],
        ["SAMIDARE ASUI", "SAMIDARE"],
        ["BERU ASUI", "BERU", "BERE", "BERE ASUI"],
        ["KOTARO SHIMURA", "KOTARO"],
        ["ENMA KANNAGI", "ENMA", "KANNAGI", "MAJESTIC"],
        ["TOMIE TAKAMI", "TOMIE"],
        ["SHOKO HAIMAWARI", "SHOKO"],
        ["RIN YARITEZAWA", "YARITEZAWA"],
        ["SHIKKUI MAKABE", "SHIKKUI", "MAKABE", "MR SMITH"],
        ["DADAN TADAN", "DADAN", "TADAN"],
        ["KENJI TSURAGAMAE", "TSURAGAMAE"],
        ["ETHAN DRIVE", "ETHAN"],
        ["MAINA FURASU", "MAINA", "FURASU"],
        ["SATSUKI ASUI", "SATSUKI"],
        ["GANMA ASUI", "GANMA"],
        ["SAMUEL ABRAHAM", "SAMUEL", "ABRAHAM"],
        ["AORIO KURAISHISU", "AORIO", "KURAISHISU"],
        ["X-LESS", "X LESS"],
        ["EDDIE SOUL", "EDDIE"],
        ["DAIKAKU MIYAGI", "DAIKAKU", "MIYAGI"],
        ["OJI HARIMA", "OJI", "HARIMA", "PEERLESS THIEF"],
        ["TIMOTHY AGPAR", "TIMOTHY", "AGPAR"],
        ["MARIO KUKUTSU", "MARIO", "KUKUTSU", "MARIO KUGUTSU"],
        ["AKIRA IWAKO", "AKIRA", "IWAKO"],
        ["EIZO TANUMA", "EIZO", "TANUMA"],
        ["TERUO UNAGISAWA", "TERUO", "UNAGISAWA"],
        ["BATTO YOBAYAKAWA", "BATTO", "YOBAYAKAWA", "BAT VILLAIN"],
        ["ROJIYA YONEGAGA", "ROJIYA", "YONEGAGA", "ROJIYA YONENAGA"],
        ["MAKOTO TSUKAUCHI", "MAKOTO"],
        ["GIULIO GANDINI", "GIULIO", "GANDINI"],
        ["ANNA SCERVINO", "ANNA", "SCERVINO"],
        ["DEBORAH GOLLINI", "DEBORAH"],
        ["SHINJIRO HOHOEMI", "SHINJIRO", "HOHOEMI"],
        ["KOKI TERUMOTO", "KOKI", "TERUMOTO"],
        ["FUTO NAHASHIRA", "FUTO", "NAHASHIRA"],
        ["RYU YOSHIDA", "RYU", "YOSHIDA"],
        ["VALDO GOLLINI", "VALDO"],
        ["ICHIRO HOTTA", "ICHIRO"],
        ["UNTENMARU KURUMADA", "UNTENMARU", "KURUMADA"],
        ["PAULO GOLLINI", "PAULO"],
        ["KOMAKO MASU", "KOMAKO", "MASU"],
        ["RONAUDO KEAGE", "RONAUDO", "KEAGE"],
        ["GINJI KURAU", "GINJI", "KURAU"],
        ["CHUMA YAKAMURA", "CHUMA", "YAKAMURA"],
    ],

    // ============================================
    // JOJO'S BIZARRE ADVENTURE
    // ============================================
    "Jojo": [
        ["SOUNDMAN", "SANDMAN" , "SOUND MAN" , "SAND MAN"],
        ["D-I-S-C-O", "DISCO"],
        ["TOORU", "TORU"],
        ["SPORTS MAXX", "SPORTS MAX", "SPORTS MAXIMUM"],
        ["GEORGE 2", "GEORGE II", "GEORGE JOESTAR 2", "GEORGE JOESTAR II"],
        ["NDOUL", "N DOUL", "N'DOUL"],
        ["FF", "F.F", "FOO FIGHTERS"],
        // Moities de noms et graphies refusees en partie (27 dec. 2026). ⚠️ Un nom de FAMILLE
        // seul vise le plus connu (KUJO = Jotaro) : voir SEULEMENT_EXACT, sinon il condamnerait la famille.
        ["JOTARO KUJO", "JOTARO", "KUJO"],
        ["JOLYNE CUJOH", "JOLYNE", "JOLYNE KUJO", "CUJOH"],
        ["JOSUKE HIGASHIKATA", "JOSUKE", "HIGASHIKATA", "JOSUKE 4", "JOSUKE HIGASHIKATA 4"],
        // Le Josuke de la partie 8. « JOSUKE » tout court reste celui de la 4.
        ["YOMA HASHIMOTO", "YOMA", "HASHIMOTO"],
        ["HOLY JOESTAR KIRA", "HOLLY JOESTAR KIRA", "HOLY KIRA"],
        ["KYOKA IZUMI", "KYOKA", "IZUMI"],
        ["CAPTAIN TENNILLE", "TENNILLE"],
        ["NAOKO OSATO", "NAOKO", "OSATO"],
        ["GUNPEI KAMAFUSA", "GUNPEI", "KAMAFUSA"],
        ["MIKA HAYAMURA", "MIKA", "HAYAMURA"],
        ["PAOLO BUCCIARATI", "PAOLO", "PAOLO BUCCELLATI"],
        ["BOBBY JEAN", "BOBBY"],
        ["SHUICHI TAKAMADO", "SHUICHI", "TAKAMADO"],
        ["NANASE FUJIKURA", "NANASE", "FUJIKURA"],
        ["MINORU KAGAMARI", "MINORU", "KAGAMARI"],
        ["KOJI KIYOHARA", "KOJI", "KIYOHARA"],
        ["KAZUKI KARAIYA", "KAZUKI"],
        ["MOGIZO KARAIYA", "MOGIZO"],
        ["ELIZABETH", "ELIZABETH I"],
        ["JONATHAN JOESTAR", "JONATHAN", "JOJO"],   // « JOJO » tout court : le premier, et lui seul
        ["GAPPY", "JOSUKE 8", "JOSUKE HIGASHIKATA 8"],
        ["GYRO", "GYRO ZEPPELI", "JULIUS CAESAR ZEPPELI"],
        ["WILL ATHONIO ZEPPELI", "ZEPPELI", "WILL ZEPPELI", "WILL A ZEPPELI", "WILL A", "WILL", "BARON ZEPPELI"],
        ["CAESAR ANTHONIO", "CAESAR", "CAESAR ZEPPELI", "CAESAR ANTHONIO ZEPPELI"],
        ["DIO BRANDO", "DIO", "BRANDO"],
        ["KIRA YOSHIKAGE", "KIRA", "YOSHIKAGE KIRA", "YOSHIKAGE"],
        ["YOSHIHIRO", "YOSHIHIRO KIRA", "KIRA YOSHIHIRO"],
        ["GIORNO GIOVANNA", "GIORNO", "GIOVANNA", "HARUNO SHIOBANA", "HARUNO"],
        ["ROHAN KISHIBE", "ROHAN", "KISHIBE"],
        ["BRUNO BUCCIARATI", "BRUNO", "BUCCIARATI", "BRUNO BUCCELLATI", "BUCCELLATI"],
        ["NORIAKI KAKYOIN", "KAKYOIN", "NORIAKI"],
        ["JEAN PIERRE POLNAREFF", "POLNAREFF", "JEAN PIERRE", "JEAN"],
        ["SHERRY", "SHERRY POLNAREFF"],
        ["GUIDO MISTA", "MISTA", "GUIDO"],
        ["FUNNY VALENTINE", "FUNNY", "VALENTINE", "PRESIDENT VALENTINE"],
        ["OKUYASU NIJIMURA", "OKUYASU", "NIJIMURA"],
        ["ROBERT SPEEDWAGON", "SPEEDWAGON", "ROBERT", "ROBERT E O SPEEDWAGON"],
        ["WEATHER REPORT", "WEATHER"],
        ["ENRICO PUCCI", "PUCCI", "ENRICO", "FATHER PUCCI"],
        ["PERLA", "PERLA PUCCI"],
        ["KOICHI HIROSE", "KOICHI", "HIROSE"],
        ["LEONE ABBACCHIO", "ABBACCHIO", "LEONE"],
        ["MUHAMMAD AVDOL", "AVDOL", "MOHAMMED AVDOL", "MOHAMED AVDOL", "MUHAMMAD", "MOHAMMED", "MOHAMED", "ABDUL", "MOHAMMED ABDUL"],
        ["NARCISO ANASUI", "ANASUI", "NARCISO"],
        ["HERMES", "ERMES", "ERMES COSTELLO", "HERMES COSTELLO", "COSTELLO"],
        ["DOPPIO VINEGAR", "DOPPIO", "VINEGAR DOPPIO", "VINEGAR"],
        ["LISA LISA", "LISA"],
        ["PANNACOTTA FUGO", "FUGO", "PANNACOTTA"],
        ["RISOTTO NERO", "RISOTTO", "NERO"],
        ["RUDOL VON STROHEIM", "STROHEIM", "VON STROHEIM", "RUDOL"],
        ["FRITZ", "FRITZ VON STROHEIM"],
        ["RINGO ROADAGAIN", "RINGO", "ROADAGAIN"],
        ["EMPORIO ALNINO", "EMPORIO", "ALNINO"],
        ["REIMI SUGIMOTO", "REIMI", "SUGIMOTO"],
        ["JESUS", "JESUS CHRIST"],
        ["YUKAKO YAMAGISHI", "YUKAKO", "YAMAGISHI"],
        ["MIKITAKA HAZEKURA", "MIKITAKA", "HAZEKURA", "HASEKURA", "MIKITAKA HASEKURA"],
        ["RAI MAMEZUKU", "RAI", "MAMEZUKU"],
        ["TONIO TRUSSARDI", "TONIO", "TRUSSARDI"],
        ["ERINA PENDLETON", "ERINA", "PENDLETON"],
        ["SHIGECHI", "SHIGEKIYO", "SHIGEKIYO YANGU", "YANGU"],
        ["ESIDISI", "ACDC", "AC DC"],
        ["WAMUU", "WAMU", "WHAM"],
        ["KARS", "CARS"],
        ["JOSHU HIGASHIKATA", "JOSHU", "JOUSHUU", "JOUSHUU HIGASHIKATA"],
        ["SMOKEY BROWN", "SMOKEY", "BROWN"],
        ["COCO JUMBO", "COCO"],
        ["YUYA FUNGAMI", "YUYA", "FUNGAMI"],
        ["AKIRA OTOISHI", "AKIRA", "OTOISHI"],
        ["VANILLA ICE", "VANILLA"],
        ["PACO LABURANTES", "PACO", "LABURANTES"],
        ["USAGI ALOHAOE", "USAGI", "ALOHAOE"],
        ["STRAIZO", "STRAITS"],
        ["BRUFORD", "BLUEFORD"],
        ["MAGENT MAGENT", "MAGENTA", "MAGENTA MAGENTA"],
        ["STEELY DAN", "DAN", "STEELY"],
        ["TERUNOSUKE MIYAMOTO", "TERUNOSUKE", "MIYAMOTO"],
        ["YOTSUYU YAGIYAMA", "YOTSUYU", "YAGIYAMA"],
        ["AISHO DAINENJIYAMA", "AISHO", "DAINENJIYAMA"],
        ["DONATELLO VERSUS", "DONATELLO", "VERSUS", "DONATELLO VERSACE", "VERSACE"],
        ["AYA TSUJI", "AYA", "TSUJI"],
        ["TAMAKI DAMO", "TAMAKI", "DAMO"],
        ["KARERA SAKUNAMI", "KARERA", "SAKUNAMI"],
        ["MIUCCIA MIULLER", "MIUCCIA", "MIULLER", "MIU MIU"],
        ["TOSHIKAZU HAZAMADA", "TOSHIKAZU", "HAZAMADA"],
        ["THUNDER MCQUEEN", "THUNDER", "MCQUEEN"],
        ["OJIRO SASAME", "OJIRO", "SASAME"],
        ["TAMAMI KOBAYASHI", "TAMAMI", "KOBAYASHI"],
        ["GREGORIO", "GREGORIO ZEPPELI"],
        ["PERICOLO", "NUNZIO PERICOLO", "NUNZIO"],
        ["MARIO", "MARIO ZEPPELI"],
        ["MARIO ZUCCHERO", "ZUCCHERO"],
        ["LANG RANGLER", "LANG", "RANGLER"],
        ["ANJURO KATAGIRI", "ANJURO", "KATAGIRI", "ANGELO"],
        ["MASAZO KINOTO", "MASAZO", "KINOTO"],
        ["TOYOHIRO KANEDAICHI", "TOYOHIRO", "KANEDAICHI"],
        ["KEN OYANAGI", "KEN", "OYANAGI"],
        ["VIVIANO WESTWOOD", "VIVIANO", "WESTWOOD"],
        ["ANTONIO ROSSI", "ANTONIO", "ROSSI"],
        ["MRS ROBINSON", "ROBINSON"],
        ["WILSON PHILLIPS", "WILSON", "PHILLIPS"],
        ["KENZOU", "KENZO"],
        ["JACK THE RIPPER", "JACK", "JACK L'EVENTREUR"],
        ["MIKE O", "MIKE"],
        ["DARBY", "D ARBY", "D'ARBY", "DANIEL", "DANIEL J DARBY", "DANIEL D'ARBY"],
        ["TERENCE", "TERENCE D'ARBY"],
        ["STEVEN STEEL", "STEVEN", "STEEL"],
        ["NARANCIA GHIRGA", "NARANCIA", "GHIRGA"],
        ["GEORGE JOESTAR I", "GEORGE I", "GEORGE 1", "GEORGE JOESTAR 1", "GEORGE"],
        ["LUCA", "LEAKY EYE LUCA"],
        ["MAAKO KITANI", "MAAKO", "KITANI"],
        ["MINAKO OKURA", "MINAKO", "OKURA"],
        ["ROMEO JISSO", "ROMEO", "JISSO"],
        ["MERYL MEI QI", "MERYL", "MERYL QI"],
        ["BARBARA ANN JOESTAR", "BARBARA", "BARBARA JOESTAR"],
        ["DR FERDINAND", "FERDINAND"],
        ["WU TOMOKI", "WU", "TOMOKI"],
    ],

    // ============================================
    // REBORN
    // ============================================
    "Reborn": [
        ["TSUNAYOSHI SAWADA", "SAWADA", "TSUNA", "VONGOLA DECIMO"],
        ["DEMON SPADE", "DAEMON SPADE" , "SPADE"],
        ["I PIN", "I-PIN" , "IPIN"],
        ["VONGOLA SETTIMO", "FABIO"],
        ["VIPER", "MAMMON"],
        ["MM", "M.M", "M M"],
    ],

    // ============================================
    // KPOP (bonus)
    // ============================================
};

// ============================================
// Mapping des clés de bombdata.json vers les clés de CHARACTER_VARIANTS
// ============================================
const THEME_MAPPING = {
    "Dbz": "Dbz",
    "DragonBall": "Dbz",
    "Naruto": "Naruto",
    "OnePiece": "OnePiece",
    "HunterXHunter": "HunterXHunter",
    "Hxh": "HunterXHunter",
    "Snk": "Snk",
    "Pokemon": "Pokemon",
    "Bleach": "Bleach",
    "BlackClover": "BlackClover",
    "DemonSlayer": "DemonSlayer",
    "ChainsawMan" : "ChainsawMan",
    "DeathNote": "DeathNote",
    "FairyTail": "FairyTail",
    "JujutsuKaisen": "JujutsuKaisen",
    "Jjk": "JujutsuKaisen",
    "MyHeroAcademia": "MyHeroAcademia",
    "Mha": "MyHeroAcademia",
    "Fma": "FullmetalAlchemist",
    "Prota" : "Protagonist",
    "Manganime" : "Manganime",
    "Studio" : "Studio",
    "Gintama" : "Gintama",
    "BokuNoHeroAcademia": "MyHeroAcademia",
    "Jojo": "Jojo",
    "JojosBizarreAdventure": "Jojo",
    "Reborn": "Reborn",
};

// ============================================
// ⚠️ LES FAUX LIENS DE LA RÈGLE DU MOT ENTIER
// ============================================
//
// La règle du mot entier relie deux noms dès que l'un apparaît ENTIER dans
// l'autre. Elle rend le bon service presque toujours — « MIHAWK » et
// « DRACULE MIHAWK » sont la même personne, et aucun groupe n'a besoin de le
// dire. Mais elle se trompe quand deux PERSONNAGES DIFFÉRENTS partagent un
// mot : « GOKU » est un mot entier dans « GOKU BLACK », alors que Goku Black
// est Zamasu dans le corps de Goku, pas Goku.
//
// Citer Goku condamnait donc Goku Black, et l'inverse. Un groupe ne pouvait
// rien y faire : les groupes AJOUTENT des liens, ils n'en retirent pas. Cette
// table-ci en retire.
//
// ⚠️ Elle ne vaut QUE pour la règle du mot entier. Deux noms déclarés dans un
// même groupe restent liés quoi qu'il arrive — l'exception est ignorée pour
// eux. Sans quoi on pourrait écrire une contradiction et ne jamais le voir.
//
// ⚠️ Et elle est SYMÉTRIQUE : si A ne doit pas condamner B, B ne doit pas
// condamner A. Un sens seulement donnerait un jeu où l'ordre des réponses
// change ce qui reste à trouver.
//
// À n'utiliser que pour de vrais homonymes. Ce n'est pas un moyen de rattraper
// une entrée mal nommée : là, c'est l'entrée qu'il faut renommer.
const NE_PAS_LIER = {
    "Bleach": [["NEMURI", "NEMURI HACHIGO"],
        // Shino est la petite soeur : MADARAME tout court, c est Ikkaku. Izumi n est pas Uryu.
        ["MADARAME", "SHINO MADARAME"], ["ISHIDA", "IZUMI ISHIDA"]],
    // Eren Kruger (la Chouette) n est pas Eren Yeager.
    "Snk": [["EREN", "EREN KRUGER"]],
    // Shin est celui de 86, pas le gamin de Kasukabe.
    "Protagonist": [["SHIN", "SHIN CHAN"], ["MORI", "JIN MORI"], ["MORI", "MORI JIN"], ["MOMO", "MINKY MOMO"]],
    // Gyro s'appelle Julius Caesar Zeppeli : ce n'est pas Caesar.
    "Jojo": [["CAESAR ZEPPELI", "JULIUS CAESAR ZEPPELI"],
        ["HOLY", "HOLY JOESTAR KIRA"], ["HOLY", "HOLY KIRA"], ["ANNE", "MERLAI ANNE"]],
    "JujutsuKaisen": [
        ["NITTA", "ARATA NITTA"],
        // ITADORI tout court, c est Yuji : ni sa mere, ni son pere, ni son grand-pere.
        ["ITADORI", "KAORI ITADORI"], ["ITADORI", "JIN ITADORI"], ["ITADORI", "WASUKE ITADORI"],
    ],
    "OnePiece": [
        ["MERRY", "MISS MERRY CHRISTMAS"],
        // Deux personnages differents.
        ["ANN", "BEE ANN"],
        ["QUEEN", "QUEEN MAMA CHANTER"],
        ["GIN", "GIN RUMMY"],
    ],
    "FairyTail": [
        // Belserion n est pas Irene Belserion.
        ["BELSERION", "IRENE BELSERION"], ["BELSERION", "EILEEN BELSERION"],
    ],
    "Dbz": [
        // Baby dans le corps de Vegeta, c est Baby.
        ["VEGETA", "BABY VEGETA"],
        // Goku Black s'écrit dans les deux ordres, et les deux contiennent
        // « GOKU » comme mot entier : il faut donc les deux paires.
        ["GOKU", "GOKU BLACK"],
        ["GOKU", "BLACK GOKU"],

        // Les descendants de la fin de GT, et la copie de Vegeta (Super) : trois
        // autres personnages, que le mot entier condamnait au premier GOKU ou
        // VEGETA cite — et inversement.
        ["GOKU", "GOKU JR"], ["GOKU", "GOKU JUNIOR"],
        ["VEGETA", "VEGETA JR"], ["VEGETA", "VEGETA JUNIOR"],
        ["VEGETA", "COPY VEGETA"],
        // Son pere : le mot entier les reliait depuis toujours.
        ["VEGETA", "ROI VEGETA"],
        // La mere de Bulma n est pas Dr Brief, que « BRIEF » seul designe.
        ["BRIEF", "MME BRIEF"], ["BRIEF", "MADAME BRIEF"],
        // Le nom court designait un AUTRE personnage : le fils, le pere, la copie,
        // la version amelioree.
        ["PICCOLO", "ROI PICCOLO"], ["PICCOLO", "PICCOLO DAIMAO"],
        ["PICCOLO", "ROI DEMON PICCOLO"], ["PICCOLO", "DEMON PICCOLO"],
        ["GARLIC", "GARLIC JR"],
        ["CELL", "CELL JR"], ["CELL", "CELL MAX"],
        ["BROLY", "BIO BROLY"],
        ["COOLER", "METAL COOLER"],
    ],
};

// Les noms qui ne se lient QU'À L'IDENTIQUE : la règle du mot entier ne
// s'applique ni dans un sens ni dans l'autre. Le groupe d'alias, lui, continue
// de valoir — c'est la différence avec NE_PAS_LIER, qui ne coupe qu'une paire.
//
// ⚠️ « SHENRON » est le dragon de Dragon Ball, et il est devenu le MOT COMMUN
// d'une famille entière : les huit dragons maléfiques de GT (LI, I, SU, SAN,
// OMEGA, RYU, U, CHI, RYAN SHENRON) plus SUPER SHENRON de Super. Par la règle
// du mot entier, citer « SHENRON » les condamnait tous les dix d'un coup, et
// citer n'importe lequel d'entre eux condamnait SHENRON.
//
// ⚠️ Pourquoi PAS dix paires dans NE_PAS_LIER : il en aurait fallu une par
// dragon, et le onzième ajouté un jour dans bombdata.json serait repassé dans
// le trou, en silence — personne ne relit NE_PAS_LIER en ajoutant un nom. Ici
// la protection porte sur le mot commun lui-même : tout « X SHENRON » futur est
// couvert sans qu'on y touche.
//
// ⚠️ Et ça ne sépare PAS les dragons entre eux : « I SHENRON » n'est pas un mot
// entier dans « LI SHENRON » (pas de frontière entre L et I), la règle ne les
// reliait donc jamais. Ceux qui sont le MÊME personnage passent par un groupe
// d'alias, juste au-dessus.
// ⚠️ Même histoire pour « C17 », mais le mot commun est en PRÉFIXE : « SUPER
// C17 » est un autre personnage (la fusion du C17 humain et de celui de
// l'enfer, dans GT), et chaque graphie contenait la sienne en mot entier —
// « C 17 » condamnait « SUPER C 17 », et réciproquement.
//
// Les TROIS graphies sont protégées, pas seulement « C17 » : le joueur écrit
// indifféremment C17, C-17 ou C 17, et n'en protéger qu'une laisserait les
// deux autres portes ouvertes. C18 et C16 n'ont pas de « SUPER » dans la
// banque — rien à protéger pour eux tant que personne n'en ajoute.
const SEULEMENT_EXACT = {
    "OnePiece": ["BOA", "LILY", "NICO", "EDWARD", "MARIA"],
    "MyHeroAcademia": ["MASTER", "SHINYA", "KASHIKO", "TERUO", "TODOROKI", "BAKUGO", "MIDORIYA", "TOYA", "SHIGARAKI", "ASUI", "TAKAMI", "JIRO", "IIDA", "YU", "HAIMAWARI", "SHIMURA", "SOUL", "SHIELD", "RYUKO", "TOKAGE", "TSUKAUCHI", "KEN", "JUZO", "KENDO", "RIKIYA", "YOTSUBASHI", "KENJI"],
    "BlackClover": ["YAMI", "SILVA", "GRINBERRYALL", "VERMILLION", "IDEALE", "FAUST", "AGRIPPA", "ADLAI", "ZOGRATIS", "SCARLET", "VAUDE", "KIRA", "RAGUS"],
    "DemonSlayer": ["KAMADO", "HASHIBIRA", "AGATSUMA", "RENGOKU", "KOCHO", "UZUI", "TOKITO", "SHINAZUGAWA", "KIBUTSUJI", "UBUYASHIKI", "SUMI", "KANATA"],
    // JoJo : KUJO est Jotaro, ZEPPELI est Will… sans condamner le reste de la famille.
    "Jojo": ["KUJO", "HIGASHIKATA", "ZEPPELI", "BRANDO", "KIRA", "VALENTINE", "NIJIMURA", "HIROSE", "AVDOL", "POLNAREFF", "COSTELLO", "PUCCI", "PENDLETON", "STROHEIM", "VON STROHEIM", "MARIO", "CAESAR", "DARBY", "D ARBY", "D'ARBY", "BUCCIARATI", "KAKYOIN", "STEEL", "GHIRGA", "GEORGE", "JOSUKE 8", "JOSUKE HIGASHIKATA 8", "JEAN", "BUCCELLATI"],
    "Dbz": ["TORTUE", "KAME", "SHENRON", "C17", "C 17", "C-17"],
    // FMA : un nom de FAMILLE seul ne doit pas condamner toute la famille.
    // « HUGHES » vise Maes (groupe d alias), pas Elicia ni Gracia ; idem
    // ARMSTRONG (Alex), BRADLEY (King Bradley, pas Selim), et les deux
    // TRINGHAM / LECOULTE n ont pas de forme seule dans la liste.
    "FullmetalAlchemist": ["HUGHES", "ARMSTRONG", "BRADLEY"],
    // « LEE » est Rock Lee (groupe d alias), pas Metal Lee.
    "Naruto": ["LEE"],
};

function seulementExact(theme) {
    const variantKey = THEME_MAPPING[theme] || theme;
    return SEULEMENT_EXACT[variantKey] || [];
}

// Les noms que `nom` ne doit PAS condamner par la règle du mot entier.
function liensInterdits(nom, theme) {
    const variantKey = THEME_MAPPING[theme] || theme;
    const paires = NE_PAS_LIER[variantKey] || [];
    const interdits = [];
    for (const paire of paires) {
        if (!paire.includes(nom)) continue;
        for (const autre of paire) if (autre !== nom) interdits.push(autre);
    }
    return interdits;
}

/**
 * Récupère toutes les variantes à bloquer pour un nom donné
 * @param {string} name - Le nom du personnage (en majuscules)
 * @param {string} theme - Le thème/anime (clé de bombdata.json)
 * @returns {string[]} - Tableau de tous les noms à bloquer (incluant le nom original)
 */
function getVariantsToBlock(name, theme) {
    const normalizedName = name.toUpperCase().trim();
    
    // Mapper le thème vers la clé de CHARACTER_VARIANTS
    const variantKey = THEME_MAPPING[theme] || theme;
    const themeVariants = CHARACTER_VARIANTS[variantKey];
    
    if (!themeVariants) {
        // Pas de variantes pour ce thème, retourner juste le nom
        return [normalizedName];
    }
    
    // Chercher le groupe qui contient ce nom
    for (const group of themeVariants) {
        if (group.includes(normalizedName)) {
            // Retourner tout le groupe
            return [...group];
        }
    }
    
    // Nom non trouvé dans les groupes, retourner juste le nom
    return [normalizedName];
}

/**
 * Vérifie si deux noms sont des variantes l'un de l'autre
 * @param {string} name1 
 * @param {string} name2 
 * @param {string} theme 
 * @returns {boolean}
 */
function areVariants(name1, name2, theme) {
    const variants = getVariantsToBlock(name1, theme);
    return variants.includes(name2.toUpperCase().trim());
}

/**
 * Ajoute la détection automatique des variantes par containsWord
 * (un nom contient l'autre ou vice versa)
 * @param {string} name - Le nom cité
 * @param {string[]} availableNames - Liste des noms encore disponibles
 * @param {string} theme - Le thème
 * @returns {string[]} - Tous les noms à bloquer
 */
function getAllNamesToBlock(name, availableNames, theme) {
    const normalizedName = name.toUpperCase().trim();
    const groupe = getVariantsToBlock(normalizedName, theme);
    const toBlock = new Set(groupe);

    // 🎬 Mode Manganime : exact match uniquement (pas de word boundary)
    // Sinon "YUGIOH" bloquerait "YUGIOH GX", "DRAGON BALL" bloquerait "DRAGON BALL Z", etc.
    const variantKey = THEME_MAPPING[theme] || theme;
    if (variantKey === 'Manganime') {
        return Array.from(toBlock);
    }

    // Les homonymes qu'on ne doit pas condamner au passage : voir NE_PAS_LIER.
    const interdits = liensInterdits(normalizedName, theme);

    // Un nom « seulement exact » ne tend aucun fil par la règle du mot entier.
    // ⚠️ On sort APRÈS avoir pris le groupe d'alias, pas avant : un nom protégé
    // peut très bien avoir des variantes d'orthographe, et elles doivent rester
    // bloquées. Ici c'est le mot entier qu'on coupe, pas les alias.
    const exacts = seulementExact(theme);
    if (exacts.includes(normalizedName)) return Array.from(toBlock);

    // Ajouter les noms qui contiennent le nom cité comme MOT COMPLET
    // (ex: "MONKEY D LUFFY" contient "LUFFY" comme mot → OK)
    // (ex: "GOTENKS" contient "GOTEN" mais PAS comme mot complet → IGNORÉ)
    for (const availableName of availableNames) {
        const upperAvailable = availableName.toUpperCase();
        if (upperAvailable === normalizedName) continue;

        // ⚠️ L'exception ne vaut que pour la règle du mot entier, jamais contre
        // un groupe : le `groupe.includes` garantit qu'un alias déclaré reste
        // bloqué même si quelqu'un l'inscrit par erreur dans NE_PAS_LIER.
        if (interdits.includes(upperAvailable) && !groupe.includes(upperAvailable)) continue;

        // L'AUTRE SENS, et il faut les deux : sans cette ligne, « SHENRON »
        // ne condamnerait plus les dix dragons, mais citer « OMEGA SHENRON »
        // condamnerait encore « SHENRON », qui y figure en mot entier.
        if (exacts.includes(upperAvailable) && !groupe.includes(upperAvailable)) continue;

        // Vérifier si le nom cité est un mot complet dans le nom disponible
        // Ex: "GOTEN" dans "SON GOTEN" → match (séparé par espace)
        // Ex: "GOTEN" dans "GOTENKS" → pas match (pas de frontière de mot)
        const regexCitedInAvailable = new RegExp(`\\b${escapeRegex(normalizedName)}\\b`);
        if (regexCitedInAvailable.test(upperAvailable)) {
            toBlock.add(upperAvailable);
        }
        
        // Vérifier si le nom disponible est un mot complet dans le nom cité
        // Ex: "LUFFY" dans "MONKEY D LUFFY" → match
        const regexAvailableInCited = new RegExp(`\\b${escapeRegex(upperAvailable)}\\b`);
        if (regexAvailableInCited.test(normalizedName)) {
            toBlock.add(upperAvailable);
        }
    }
    
    return Array.from(toBlock);
}

// Échapper les caractères spéciaux regex
function escapeRegex(str) {
    return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

module.exports = {
    CHARACTER_VARIANTS,
    THEME_MAPPING,
    getVariantsToBlock,
    areVariants,
    getAllNamesToBlock
};