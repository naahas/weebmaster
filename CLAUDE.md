# ShonenMaster (repo : `weebmaster`) — branche `v2`

Party-games anime **multijoueur temps réel**, en parties privées.

**Modèle produit (v2) :** n'importe qui crée une partie, personne n'a de compte. Le créateur est
l'*hôte* et pilote la partie depuis `/` ; les joueurs saisissent un pseudo et rejoignent.
Cibles : streamers Twitch **et TikTok**, et groupes d'amis en vocal.

Domaine prod : `shonenmaster.com`. Auteur : Adem (`naahas`).

⚠️ **Cette branche est la refonte v2.** `main` porte encore la v1 (comptes Twitch, 7 modes,
progression). Voir [PLAN-V2.md](PLAN-V2.md) pour l'état d'avancement et la suite.

État : **phases 0 à 4 terminées** — suppression, multi-salons (le serveur en héberge autant qu'on
veut, chacun indépendant), identité invité, et passe mobile sur tous les écrans conservés. Il ne
reste que la **phase 5, le mode chat Twitch**, qui n'a pas commencé.

Les routes `/admin/*` sont **réservées à l'hôte** : l'ouverture d'un salon tire un jeton
(`gameState.hostToken`) remis au seul créateur, qu'un middleware monté sur `/admin` exige ensuite en
en-tête `X-Host-Token`. Le jeton désigne aussi **le salon** : le middleware pose `req.room`.

## Stack

- **Backend** : Node.js + Express 4 + Socket.io 4 (`server.js`, point d'entrée, `npm start` → nodemon)
- **DB** : Supabase (Postgres) — ne stocke plus que les **questions**, les suggestions BombAnime et
  l'historique des parties (`game_history`, SQL dans `docs/game-history.sql`). Les questions sont
  **chargées en mémoire au démarrage** (`assurerBanque` dans `dbs.js`) : une requête par question
  et par salon ne tenait pas à plusieurs parties. Le back-office `/question` invalide ce cache.
- **Identité** : pseudo invité en `localStorage` (`playerId` + `pseudo`). Plus d'OAuth, plus de session serveur.
- **Frontend** : Vue 3 via CDN (`vue.global.js`), un seul gros composant (`src/script/app.js`) —
  hôte et joueurs partagent la même page, seul `isHost` change ce qui s'affiche
- **Déploiement** : Heroku, plan Basic, **un seul dyno web** (Procfile `web: node server.js`,
  Node épinglé en 20.x). ⚠️ Les salons vivent dans la mémoire du processus, sans adaptateur Redis :
  passer à deux dynos donnerait deux ensembles de salons qui s'ignorent. Et le recyclage quotidien
  du dyno tue les parties en cours — c'est architectural, aucun plan n'y change rien.
- **Tests** : `npm run check` (le template Vue compile-t-il) et `npm run check:vue`
  (une propriété calculée appelée avec des parenthèses dans le gabarit lève une TypeError
  et blanchit la page ; une méthode citée sans parenthèses rend une fonction toujours
  vraie ; et surtout DEUX METHODES DU MEME NOM — une clef en double est du JavaScript
  valide, la derniere ecrase la premiere en silence, et la page ne blanchit meme pas :
  elle appelle simplement la mauvaise fonction. C est arrive, et le vol de Collect en
  est reste injouable sans que rien ne le signale. `check` ne voit aucun des trois,
  ce sont des expressions valides).

  ⚠️ `check:vue` enchaîne DEUX filets, et le second vient de ce qui a blanchi la page le
  27 septembre 2026 : **le gabarit appelait `mechePart()` alors que la méthode n existait
  plus** — une découpe un peu large dans `app.js` l avait emportée avec sa voisine. Les
  deux contrôles d alors sont passés au vert : `check` compile le gabarit, et `mechePart()`
  y est une expression parfaitement valide ; `verif-calculees.js` ne surveillait que les
  méthodes préfixées `col` (Collect). Résultat : écran noir, **et les sons du jeu qui
  continuent** — le script tourne, c est le RENDU qui s arrête sur une TypeError.
  `scripts/verif-appels.js` lit maintenant toutes les expressions du gabarit (moustaches,
  `:`, `@`, `v-`) et exige que chaque appel à la racine existe dans `app.js`. Deux pièges
  qu il a fallu lui apprendre : les méthodes `async` (dont `applySetting`, citée vingt-deux
  fois) et les mots suivis d une parenthèse DANS UNE CHAÎNE (« portrait(s) pour… »).
  Puis,
  serveur lancé à côté :
  `npm run smoke` (cycle de jeu complet, et l arrivant en pleine partie qui entre en tribune), `npm run test:host` (contrôles de l'hôte, camps,
  rafraîchissement), `npm run test:tie` (départage solo et en camps, ~1 min), `npm run test:hote`
  (les routes /admin sont-elles fermées aux visiteurs), `npm run test:rooms` (deux salons
  simultanés, plafond), `npm run test:mixte` (quiz et BombAnime en parallèle),
  `npm run test:rejouer` (deux manches d affilée sans répétition de question),
  `npm run test:reglages` (un salon NEUF affiche ses propres réglages, dans tous les
  modes — voir plus bas, c est la maladie des défauts écrits deux fois),
  `npm run test:historique` (chaque salon a sa propre mémoire),
  `npm run test:backoffice` (les routes /api/*question* exigent `QUESTION_ADMIN_CODE`),
  `npm run test:portes` (les PORTES DE SERVICE du mode Classique : les modes inventes,
  et surtout — un salon Rush, Collect ou Ascension peut-il etre converti en Classique ?
  Voir plus bas. Anciennement `test:mdp`, du temps ou le mode etait sous mot de passe),
  `npm run openings` liste les vignettes d openings a produire, serie par serie, avec
  le nom exact du fichier attendu — il ne verifie rien, il inventorie.
  `npm run apercus` régénère les vignettes des liens de salon (voir « Accès », `/XXXX`).
  `npm run openings:convertir` passe en WebP 400 px tout ce qui traine dans
  `src/img/ascensionpic/ascensionops` et supprime l original. Une capture d opening
  en PNG pese 400 a 800 Ko : les 171 vignettes feraient plus de 100 Mo, contre 5 en WebP.
  Un dossier peut lui etre passe (`-- ~/Bureau`) : il n y prend alors que les fichiers
  nommes `op_*` et ne supprime RIEN — on ne touche pas a ce qui vit hors du depot.
  `npm run test:banque` (la banque depuis le panneau : les deux clefs qui ouvrent
  `/api/*`, le SENS INTERDIT — le code des questions ne doit pas ouvrir le panneau —,
  que `/question` ET `/question.html` rendent bien 404, puis le cycle complet d une
  question sur la VRAIE banque : ajout, bascule du spoil (en verifiant que les six
  reponses SURVIVENT),
  suppression avec son second mot de passe. Il nettoie derriere lui. Trois codes dans
  l environnement : `PANEL_ADMIN_CODE`, `QUESTION_ADMIN_CODE`, `QUESTION_DELETE_CODE`),
  `npm run test:bomb-anilist` (le second étage du Manganime, sans serveur — voir
  `bomb-anilist.json` plus bas),
  `npm run test:ordre` (l ordre de passage, sur une VRAIE manche a six : chacun recoit la
  bombe une fois par tour, et jamais deux fois d affilee — charniere entre deux tours
  comprise. Il se sert des bots de mise au point, qui repondent comme des joueurs),
  `npm run test:bot-fantome` (un salon ou il ne reste que le bot se referme, et un salon
  ou reste un humain NON — a lancer avec `GRACE_SALON_VIDE=2000 GRACE_LOBBY_MS=2000` des
  deux cotes, sinon il faut dix minutes ; il lui faut aussi `PANEL_ADMIN_CODE`),
  `npm run test:panneau` (le panneau `/admin` : les routes de donnees sont-elles
  fermees sans le code, le portail refuse-t-il un code faux ET lentement, la vue
  du direct voit-elle un vrai salon et son HOTE, et surtout une partie a DEUX
  entre-t-elle en base SANS bouger le compteur public, puis se supprime-t-elle
  seule comme en lot — ~45 s, une manche de Rush jouee pour de vrai. Le code se
  lit dans l environnement : `PANEL_ADMIN_CODE=… npm run test:panneau`),
  `npm run test:preuve` (le lien de preuve d une question n atteint le joueur
  qu APRES la revelation : ni `new-question` ni `/game/state` ne le portent),
  `npm run test:collect` (le moteur de Collect sans serveur : les regles, les neuf
  duels du triangle, et surtout qu aucune main ne sort de chez son proprietaire),
  `npm run test:collect-salon` (Collect de bout en bout : reglages, partie jouee par
  les sockets, le duel, le depart d un joueur),
  `npm run test:codanime` (le moteur de Codanime sans serveur : l unanimite, les
  coups `n+1`, le 0 et l infini, et le vote qui SE DEPLACE au lieu de s ajouter),
  `npm run test:codanime-salon` (Codanime de bout en bout : les roles tenus cote
  serveur, ce qui voyage sur le fil — l agent ne recoit AUCUN camp —, la chaine
  `n+1`, Skip, l assassin et sa pause mesuree, le rafraichissement en plein tour,
  et ce que la partie laisse en base. ⚠️ Ce dernier controle exige
  `PANEL_ADMIN_CODE` et se passe sans lui : une suite n a pas a dependre d un
  secret pour faire son metier),
  `npm run test:debit` (le seau a jetons par socket : une brute est bornee a la
  rafale puis coupee, un joueur a cadence normale n en voit rien),
  `npm run test:fuites` (ce qu un curieux muni du seul code du salon peut lire :
  la reponse du quiz, les etages de la tour, les portes /admin, le pseudo d un
  client bricole),
  `npm run test:ascension` (le moteur d'étages, sans serveur : le tirage par sac, les
  huit types, et surtout qu'aucun ne livre sa réponse — ni par un champ, ni par un
  identifiant, ni par un nom de fichier),
  `npm run test:asc-relecture` (la tour relue après la partie : les huit épreuves savent
  dire leur réponse, et c'est la même que celle du correcteur — sans serveur ni base),
  `npm run test:tour` (Ascension de bout en bout : salon, réglages, départ, premier étage),
  `npm run test:ampoule` (le joker de « Devine le perso » : seuil de trois, une seule fois, reprise),
  `npm run test:tour-fin` (classement final et rejeu — ⚠️ **3 min 30** : la montée
  se fait en silence, un minuteur expiré poussant à l étage suivant),
  `npm run test:tour-reprise` (rafraîchissement en pleine montée),
  `npm run test:tour-quitter` (quitter en pleine montée : on se fige, on n entend
  plus rien, on reste au classement — ~1 min, ~2 min avec `GRACE_DECONNEXION=3000`
  des deux côtés, qui joue en plus le cas de l onglet fermé sans prévenir),
  `npm run test:tour-salons` (deux Ascensions simultanées : réglages, étages et
  messages restent séparés),
  `npm run test:tour-grilles` (les épreuves à portraits : guess, target, intruder — ~2 min.
  Longtemps intermittente : elle rejouait 700 ms après une erreur, alors que celle-ci
  ferme la grille une seconde — le second clic tombait dans le vide une fois sur trois.
  Six passages d'affilée depuis), `npm run test:meche-vue` (le reglage « Meche visible » : le defaut, le voyage jusqu au joueur, et surtout qu il ne touche QUE le dessin),
  `npm run test:meche` (la mèche continue : le réglage, et surtout qu'elle NE REPART PAS
  après une bonne réponse — mesuré, pas supposé),
  `npm run test:rush` (le mode Rush de bout en bout),
  `npm run test:rush-joker` (les deux jokers : le defaut, la serie qui NE CASSE
  PAS, le troisieme refuse, le reglage eteint qui ferme aussi l evenement, et
  surtout qu un RAFRAICHISSEMENT ne les recharge pas — ~1 min 45, trois manches
  de 30 s, il n existe pas de route pour arreter une manche),
  `npm run test:rush-mult` (le barème du multiplicateur : le palier se compte en
  réponses et non en points, la casse sur une erreur, et le réglage éteint rend
  exactement le mode d'avant),
  `npm run test:rush-opening` (le Rush Opening : le réglage, ce qui voyage — ni série ni
  identifiant Deezer —, le son sous jeton, les suggestions, la révélation après coup),
  `npm run test:depart` (quitter BombAnime en pleine partie), `npm run test:plafond` (le plafond
  de BombAnime : remplissage, refus du joueur de trop), `npm run test:bomb` (réglages
  BombAnime et enchaînement des manches), `npm run test:bot` (le partenaire de
  BombAnime : la bascule ne pose qu UN bot et exige le jeton d hôte, et surtout
  il JOUE — il répond à chaque tour, ne répète jamais un nom, et la bombe ne lui
  explose jamais dessus), `npm run test:reprise`
  (l hôte revient après une coupure ; relance en équipes) et `npm run test:abandon`
  (un salon déserté se libère — à lancer avec `GRACE_SALON_VIDE=3000` des deux côtés).
  `npm run test:charge` mesure la tenue à N salons (`SALONS=15 JOUEURS=12`), il ne vérifie rien.
- Pas de build, pas de bundler. Les fichiers sont servis en statique tels quels.

## Arborescence

```
server.js              6.2k lignes — serveur + modes classic / rivalry / bombanime
dbs.js                 client Supabase : questions + suggestions BombAnime uniquement
pseudos-interdits.js   les pseudos refuses : deux listes, l une cherchee partout,
                       l autre en mot entier. Voir l en-tete du fichier
server-amis.js         les amis et le parrainage. Voir la section « Les amis et le parrainage »
server-codanime.js     mode Codanime : le moteur (pur, eprouvable sans serveur) puis son
                       raccord au salon. Voir la section Codanime plus bas
server-collect.js      mode Collect : le moteur (pur, eprouvable sans serveur) puis son
                       raccord au salon. Les trois reglages qui comptent viennent de
                       mesures, l en-tete du fichier dit lesquels et pourquoi
jetons-images.js       les portraits de Rush et d Ascension servis sous jeton : leur nom
                       de fichier disait la reponse. Route /pic/<jeton>
character-variants.js  BombAnime : groupes d'alias par perso (citer « Kakarot » bloque « Goku »)
bombdata.json          persos BombAnime par série ; bombimages.json : images (URLs imgur)
scripts/smoke-test.js         cycle de jeu complet (npm run smoke)
scripts/test-host-controls.js contrôles de l'hôte, camps, rafraîchissement (npm run test:host)
scripts/test-departage.js     égalité puis départage, solo et camps (npm run test:tie)
scripts/test-hote.js          les routes /admin sont-elles fermées aux visiteurs (npm run test:hote)
docs/ASCENSION.md      conception du mode Ascension, mis de côté (branche archive/ascension)
src/html/              home (le jeu), question (back-office questions), prototypes-*.html
src/script/            app.js — le seul script du jeu
                       son.js — le moteur du son, SYNTHETISE (aucun fichier audio). ⚠️ PARTAGE
                       par home.html et classement.html, et charge AVANT app.js qui s en sert.
                       Il etait DANS app.js : le classement, qui est une page a part, cliquait
                       donc en silence. Le copier aurait duplique l interrupteur de sourdine,
                       qui vit dans localStorage — coupe d un cote, pas de l autre.
                       ℹ️ Il ne pose aucun ecouteur : chaque page declare SA liste de ce qui
                       sonne (`SONNENT`), parce que le son appartient aux endroits ou l on
                       CHOISIT et pas a ceux ou l on joue
                       niveaux.js — la courbe des niveaux et les titres. ⚠️ CHARGE DES DEUX
                       COTES : <script> avant app.js, et `require` par server.js pour que le
                       panneau affiche le niveau d un compte. Double sortie en bas du fichier ;
                       ni `import` ni `export`, la balise n est pas un module
src/style/             home.css, home-bombanime.css, home-collect.css
src/img/               avatars, questionpic
```

## Modes de jeu

`gameState.lobbyMode` pilote tout côté serveur.

| lobbyMode   | Nom UI    | Principe |
|-------------|-----------|----------|
| `classic`   | Classique | Quiz QCM en solo. Réglage **Mode** : `lives` (vies) ou `points` (score + bonus rapidité) |
| `rivalry`   | Classique | Le même quiz en deux camps. Ce n'est **pas un mode à part** : c'est le réglage **Format** du quiz |
| `rush`      | Rush      | Un portrait, un nom, sans touche Entrée. La plus longue série de la manche gagne. Réglages : **durée** (60/90/120 s, 60 par défaut — `RUSH_CONFIG.DUREES` ; plus de manche à 30 s), **limite par portrait** (5–12 s ou aucune), **filtre** (Tout, Mainstream, Big 3), **séquence** commune ou propre à chacun, **multiplicateur** (non par défaut — voir plus bas) et **jokers** (oui par défaut — deux ampoules qui passent un portrait sans casser la série, voir plus bas). Jouable seul. Données dans `rushdata.json`, portraits dans `src/img/rushpic/` |
| `collect`   | Collect   | Jeu de cartes, 2 a 5 joueurs. Reunir **deux sets de trois** personnages du meme anime. A son tour, une action : piocher, echanger au marche, scanner une main, **voler** (deux temps de 7 s : on annonce sa cible, puis on designe une carte DE DOS chez elle ; elle se retourne au milieu du feutre. Si l on a la MEME CLASSE en main, on la garde en lachant une carte de cette classe ; sinon LE VOL ECHOUE — la carte retourne a sa place — et l on paie deux cartes d avoir tente a l aveugle. C est ce qui donne son prix au scan) ou poser un set. Poser ne refait PAS la main : on repart avec ce qui reste, et la pioche ajoute une carte tant que la main n est pas pleine. Le marche est une FILE : a chaque fin de tour celle de gauche part SOUS le paquet (jamais melee au
  hasard, sinon elle reviendrait aussitot), tout glisse d un cran et une neuve entre par la droite —
  la position d une carte est donc son compte a rebours. Une fleche marquait celle qui s en va :
  elle a ete retiree, le glissement le dit deja.
  Un ECHANGE, lui, se fait SUR PLACE : chacune prend la place de l autre et rien d autre ne bouge
  (faire glisser la rangee pour un troc la rendait illisible). Les deux ne se croisent jamais :
  un echange ne renouvelle pas le marche. Reglages : **main** (3, 4 ou 5 — l objectif suit tout seul : 3 paires, 2 sets de 3, ou 3 sets de 3) et **animes** (8/10/12) |
| `bombanime` | BombAnime | Bombe tournante : citer un perso d'une série, alphabet à compléter, défis + bonus. Réglages du salon : **série** (17 au choix, avec une recherche ; quatre suspendues dans `bombanimeSeries`), **temps du tour** (5–12 s, 8 par défaut), **vies** (1 ou 2, 2 par défaut), **bot** (non par défaut — un seul partenaire, qui joue vraiment), **mèche** (*Par tour* par défaut, ou *Continue*), **mouvement** (oui par défaut — la mèche se consume-t-elle à l écran), **ordre** (*Horaire* par défaut, ou *Aléatoire* — voir plus bas) ; le **correcteur** (une lettre de tolérance, voir plus bas) est toujours actif ; quinze joueurs au plus |
| `codanime`  | Codanime  | Codenames aux portraits, 4 à 8 joueurs. Deux camps, chacun un **espion** et ses **agents**, une grille de 5×5 portraits. L'espion voit les camps et annonce **un mot et un nombre** ; ses agents désignent les cartes. Réglages : **séries** (une liste ; vide = tout le vivier), **chrono** (oui par défaut), **temps par tour** (90 s par défaut, par pas de 15), **temps d'indice**, **noms** (affichés par défaut) et **piège** (oui par défaut — voir plus bas). Données dans `codanimedata.json`, portraits dans `src/img/rushpic/` sous jeton |
| `rumble`    | Rumble    | Une suite de **défis courts** que tout le monde joue EN MÊME TEMPS (la chasse, les intrus, les couples, les camps, les paires, le puzzle, les anagrammes). Deux modes : **Points** (5/3/2 puis 1) et **Survie** (seuls ~62 % des vivants passent). Fermé en production pour l'instant — voir « Rumble » plus bas |
| `clash`     | Clash     | Deux cartes face à face, laquelle a le plus gros chiffre ? Le perdant est remplacé. Deux modes, **Marathon** (série, ∞ ou 20–50 duels) et **Survie** (vies, dernier en lice) — voir plus bas. Réglages : **thème** (Popularité ou Épisodes — l'axe comparé, voir plus bas), **sous-thème** (le filtre DANS l'axe : Tout ou Protagonistes sur Popularité, Anime sur Épisodes — voir plus bas), **nouvelles cartes** (oui par défaut — deux visages neufs à chaque duel, voir plus bas) et **montée** (oui par défaut — l'écart se resserre avec la série). Données dans `clash-favoris.json` et `clash-episodes.json`, images dans `src/img/rushpic/` et `src/img/animepic/`. Podium et XP depuis le 10 déc. 2026, sauf Marathon ∞ |

⚠️ **L'ORDRE de passage.** *Horaire* (le défaut) est l'ordre de toujours : la bombe tourne dans
le cercle, chacun voit son tour venir et prépare. *Aléatoire* la fait désigner au hasard **parmi
ceux qui ne sont pas encore passés** dans le tour en cours (`prochainAuHasard`, `server.js`).

Deux garanties, et il faut les deux :
- chacun la reçoit **une fois par tour** — sans quoi un joueur pourrait la prendre trois fois
  pendant qu'un autre ne l'a jamais eue ;
- et **jamais deux fois d'affilée**, y compris à la charnière entre deux tours. C'est le seul cas
  possible — dernier d'un tour puis premier du suivant — et on l'écarte explicitement.

⚠️ Le passage se note dans **`startBombanimeTurn`** et nulle part ailleurs : c'est le seul endroit
où quelqu'un devient vraiment le porteur. Le noter dans le tirage laisserait de côté le tout
premier joueur de la manche, désigné directement — et il aurait pu être repris aussitôt après.
Et `tourJoues` repart vide à chaque manche, sinon la seconde hériterait des passages de la
première.

⚠️ **La bombe PEUT repasser sur quelqu'un avec un seul joueur entre les deux, et c'est ACCEPTÉ.**
Le dernier d'un tour est écarté de la *première* place du suivant, pas de la deuxième : `A` ferme
un tour, `B` ouvre, `A` repasse. Mesuré sur 20 000 tirages — 33 % des passages à trois joueurs,
6,6 % à six, 1,5 % à douze. Ça se remarque, et c'est voulu : élargir l'exclusion aux deux derniers
contraindrait tellement le tirage qu'à trois ou quatre joueurs l'ordre redeviendrait presque fixe,
donc prévisible — exactement ce que le réglage veut éviter. **Ne pas « corriger ».**

ℹ️ **Le réglage ne se voit qu'à partir de trois joueurs** : à deux, « passer une fois sur chacun »
impose l'alternance, qui EST le sens horaire. Il reste proposé quand même — le cacher selon le
nombre de joueurs le ferait apparaître et disparaître pendant qu'on remplit le salon.
`npm run test:ordre` l'observe sur une vraie manche à six.

⚠️ **La mèche *Continue* de BombAnime ne garantit PAS un tour complet, et c'est voulu.**
En *Par tour* (le défaut, le mode de toujours) le minuteur repart à zéro dès qu'on répond :
la bombe n'est alors qu'un minuteur de tour déguisé, et répondre vite ne sert qu'à soi. En
*Continue*, UNE seule mèche brûle pour toute la manche et explose sur celui qui la tient —
répondre vite devient une arme contre les autres.

Sa durée vaut `joueurs vivants × B × aléa(0,8–1,3)`, bornée à 12–75 s, avec B = 3,5 s par
joueur.

⚠️ **Elle n'est PAS réglable depuis le salon**, et un curseur y avait pourtant été posé. À
deux ou trois joueurs, le plancher de 12 s mangeait toute sa course : l'estimation affichait
« ≈ 12s » d'un bout à l'autre et le réglage avait l'air cassé. Un réglage qui ne change rien
la moitié du temps vaut moins qu'un calcul qu'on n'a pas à comprendre. Le champ `mecheB`
reste dans l'état du salon et la route `set-meche` accepte toujours un `b` : c'est ce qui
permet aux suites de régler la longueur d'une manche d'essai.

Deux choses se jouent dans la formule, et les défaire
casserait le mode sans qu'aucun test ne le voie :

- **L'aléa.** Sans lui on compte, on sait qui va l'avoir, et l'on ralentit ou accélère exprès.
- **Le fait qu'elle puisse partir avant que tout le monde ait joué.** Une mèche assez longue
  pour garantir un tour complet rendrait le premier tour SANS DANGER : la bombe ne
  *pourrait* pas partir, tout le monde le sentirait en deux parties, et le mode ne
  commencerait qu'au second tour. Or la tension, c'est « elle peut partir maintenant ».

⚠️ Et **aucun chiffre à l'écran** : c'est ce qui a écarté les autres visuels de la bombe
(`/prototypes/bomb-visuel`). La mèche dit « bientôt » sans dire « dans 4,2 s » ; une jauge
ou un compteur suffiraient à résoudre la manche de tête.

**Réglage *Mouvement* (Oui par défaut).** Le dernier cran de cette même échelle : éteint,
la mèche reste **pleine du début à la fin** et la bombe part sans prévenir. ⚠️ Il ne touche
**que le dessin** — `armerMeche()` tire la même durée et le minuteur ne bouge pas d'un pouce.
Côté client il faut **les deux** : `--meche-part` figé à 1 **et** `animation: none` sur
`.fuse-wave-wrap.figee`. La part seule donnerait une mèche qui repart pleine puis se consume
quand même ; l'animation seule la figerait là où le tour précédent l'avait laissée. Et surtout
pas une durée d'animation à zéro : à 0 s elle se joue instantanément et sa dernière image,
remplie en `forwards`, réduirait la mèche à 4 px pour toujours — l'inverse exact du but.
`npm run test:meche-vue` tient le tout.

Côté code : `armerMeche()` et `mecheRestante()` dans `server.js`, et un garde-fou à
connaître — **`mecheTimeout` est SÉPARÉ de `turnTimeout`**, parce que ce dernier est annulé
à chaque tour ET à chaque bonne réponse. Annuler la mèche à ces deux endroits ramènerait
exactement le mode d'avant, en silence. `npm run test:meche` le mesure : il relève le temps
restant à chaque réponse et exige qu'il DESCENDE.

⚠️ Et l ECHEANCE D UNE REPONSE n est pas la meme selon le reglage : en continue on peut
garder la bombe aussi longtemps qu il reste de la meche — c est meme LA strategie, on
attend le dernier moment pour la refiler. Le garde-fou de  comparait
au minuteur de tour et refusait donc tout envoi passe huit secondes, alors que la meche en
avait encore vingt : l envoi etait ignore, sans rien a l ecran pour le dire. La suite le
tient avec cinq joueurs (la meche vaut « joueurs × B », il en faut assez pour depasser
l attente) et verifie qu aucune manche ne s est terminee pendant la mesure.

À l'écran, la mèche raccourcit dans les deux modes (elle gardait ses 52 px du début à la
fin, seule l'étincelle changeait de couleur — l'œil n'avait aucun repère). C'est la LARGEUR
du cadre qui bouge, pas le tracé : `overflow: hidden` coupe l'ondulation par la droite, du
côté de la flamme, et les trois éléments étant en ligne la flamme descend toute seule vers
la bombe. ⚠️ Le gabarit ne pose que `--meche-part` ; la longueur PLEINE reste au CSS, qui la
redéfinit à 26 px puis 20 px sur téléphone. Une largeur en pixels posée en ligne écraserait
ces deux règles.

ℹ️ Le bot répond en 400 ms fixes : en *Continue*, c'est donc l'humain qui tient la bombe
presque tout le temps et qui explose. Assumé — le partenaire sert à s'entraîner à trouver
des noms, pas à être battu.

🔤 **Shiritori** (24 déc. 2026, réglage, non par défaut) : la réponse doit commencer par la dernière lettre de la
précédente. La lettre s'affiche sur la bombe, dans un bandeau courbe à nœud (`.bp-shiri`) ; libre au départ, après une
explosion, et quand plus aucun personnage disponible ne commence par elle. Mauvaise lettre (`wrong_letter`) = même son et
même secousse qu'un nom inconnu. Étiquette dans `/admin` (direct et historique). `npm run test:shiritori`.
⚠️ Les **syllabes imposées** ont été étudiées puis écartées (banc `/prototypes/bomb-syllabe`) : trop dur, même à 20 réponses.

🏷️ **Un nom de FAMILLE seul vise le plus connu** (KUJO = Jotaro, JOJO = Jonathan) et passe par `SEULEMENT_EXACT`
(character-variants.js), sinon il condamnerait toute la famille. Le nom complet va dans son groupe. « JOSUKE » est celui
de la partie 4, « GAPPY » / « JOSUKE 8 » celui de la 8.

**Le correcteur** (ℹ️ ce n'est plus un réglage du salon depuis le 13 déc. 2026 : il est toujours actif ; ce qui suit sur « éteint » décrit l'ancien réglage). Une lettre fausse, une en moins ou une en plus —
« zorro » vaut ZORO — **à condition qu'un SEUL personnage soit à cette distance**. Mesuré sur
les 8 975 entrées des 21 filtres : 85 % des fautes de frappe rattrapées. Allumé c'est le
comportement de toujours ; éteint, il faut écrire juste.

⚠️ **Il n'y a pas de cas où une faute crédite le mauvais personnage alors que le bon est dans
la liste.** C'est la propriété qui tient tout le reste : si vous visiez ZORO, ZORO est forcément
parmi les candidats de votre faute — donc soit il est seul et c'est le bon, soit ils sont deux
et l'on refuse. Il n'y a pas de troisième cas.

⚠️ **Le plancher de cinq lettres porte sur CE QUI EST TAPÉ, pas sur le nom visé**, et c'est la
seule lecture qui tienne : « zorro » (5 tapé, 4 visé) doit passer, « yoji » (4 et 4) doit être
refusé parce que YUJI est à une lettre et que c'est lui qu'on créditerait. Conséquence assumée :
les 1 103 noms de quatre lettres ou moins (12,5 % de la banque, et les plus tapés — GOKU, ZORO,
NAMI, DEKU, EREN, ASTA) **s'écrivent juste dans les deux cas**. Le réglage ne change donc rien
sur eux, et c'est ce que dit la bulle du tiroir.

⚠️ **Le réglage ne touche QUE ce troisième étage.** L'ordre est exact → forme souple →
tolérance, et la **forme souple n'est pas une tolérance** : « monkeydluffy » reste bon correcteur
éteint, parce que c'est le même nom écrit sans ses points, pas une faute. Exiger la ponctuation
reviendrait à faire deviner une graphie au lieu d'un personnage.

⚠️ Et **tout se décide côté serveur**, dans `validateBombanimeCharacter`. C'est lui qui remplit
`usedNames` ; un garde côté client en ferait deux manches différentes sur deux écrans.
`bombCorrigerUneLettre` et `bombMemePersonnage` dans `server.js`, route
`/admin/bombanime/set-correcteur`.

⚠️ **« Nom déjà cité » et « nom inconnu » ne doivent JAMAIS se ressembler.** Les deux refus
jouaient la même secousse (`already-used` et `shake-error` partageaient `avatar-shake`), et
c'est la secousse qu'on voit en premier : elle dit « raté », donc on lisait « pas dans la
banque » — la question revenait en partie **malgré** le cadenas, qui était gris, large de
24 px et posé à 40 px SUR LE CÔTÉ, c'est-à-dire là où personne ne regarde (les yeux sont sur
la bombe, sur le joueur actif, ou — pour celui qui vient de taper — sur SON CHAMP DE SAISIE).

Depuis : la secousse appartient au seul nom inconnu, et le nom déjà cité a un **cadenas blanc
au centre de la pastille** qui naît minuscule, tremble doucement et se dilate en s'effaçant,
avec une onde et un voile sombre (classe `deja-cite`, `home-bombanime.css`). Le son n'a pas
bougé.

Trois choses à connaître :
- **Les tailles sont en POURCENTAGE de l'hexagone**, dont la taille est calculée en JS selon
  le nombre de joueurs et l'écran. L'ancien cadenas était en pixels et se redéfinissait dans
  **trois** blocs responsive, tous supprimés : il n'y en a plus aucun à tenir à jour. La
  taille de départ vit sur l'ENVELOPPE (`player-lock-tremble`, 40 %) ; posée sur le dessin,
  elle se résoudrait contre une enveloppe de largeur automatique, donc contre elle-même.
  Et l'anneau est un **tracé SVG**, plus une bordure CSS : une bordure se donne en pixels,
  donc elle pesait deux fois plus, en proportion, sur l'hexagone de 44 px d'un téléphone à
  huit joueurs que sur les 150 px d'un écran 2K — et c'est sur le petit qu'on la voyait le
  moins. En unités du `viewBox`, elle vaut toujours 5 % de la pastille.
- **Trois étages, un seul mouvement chacun** : l'opacité sur le calque, le tremblement sur
  l'enveloppe, l'échelle sur le dessin. Tremblement et échelle écrivent tous deux `transform` :
  sur un même élément, le dernier déclaré gagnerait et l'autre serait perdu en silence. Et le
  tremblement ne commence **qu'au plein** — plus tôt, il secouerait un cadenas encore à 8 % de
  sa taille.
- ⚠️ **Rejouer l'animation demande un calcul de style FORCÉ** entre le retrait et la repose de
  la classe (`void slot.offsetWidth` dans le `$nextTick`). Sans lui, les deux écritures tombent
  dans la même image, le navigateur ne voit rien bouger, et **un second refus d'affilée passe
  sans rien à l'écran**. Mesuré — `$nextTick` seul ne suffit pas.

Réglé au banc `/prototypes/bomb-cadenas3`, qui recrache le CSS exact.

🫧 **Les bulles de BombAnime** (boutique, 18 déc. 2026). La bulle de réponse sous le portrait est un
article (`BULLES` dans `cosmetiques.js`, rayon « Bulles » à côté des Bombes, 16 au catalogue plus
« Papier », gratuite et par défaut). ⚠️ **VISIBLES PAR TOUS, contrairement à la bombe** (que chacun
voit à sa peau) : la bulle de chaque joueur se dessine chez tout le salon, via `cosmetiques-salon`
(`equipePublic` porte `bulle`). Retenues au banc `/prototypes/bomb-bulles`.
· 🤖 **Le bot (Master) en porte une au hasard** parmi les payantes (`habillerBot`, server.js — Adem, 20 déc. 2026 :
  la vitrine). Tirée à sa création puis à chaque manche, comme son portrait, et rangée dans `cosmetiquesJoueurs`
  comme celle d'un joueur — la diffusion n'en sait rien. Retirée de la table quand on retire le bot.
· Styles dans `cosmetiques.css` sous `.bu.bu-<id>` : la base vaut pour les deux états,
  `:not(.frappe)` est la bulle validée. Les lettres sont des `.bl` groupées par mot (`.bw`, sans
  quoi des inline-block casseraient un nom au milieu), dans `.bu-t` — ⚠️ pas `.bt`, déjà pris par
  les bateaux de la boutique.
· ⚠️ Une lettre s'anime **à son montage**, et seulement en `.frappe` : sa clef est son rang dans la
  réponse (`bulleMots`), donc les lettres déjà là ne rejouent rien.
· Les particules (`fx`, `nb`), le sursaut (`tic`) et le décodage (`anim`) sont dans le catalogue et
  joués par `bulleFrappe`, appelée à la frappe locale (`emitTyping`) ET à la réception de
  `bombanime-typing` : c'est ce qui les fait voir aux autres.
· Les polices Press Start 2P (Pixel, Terminal) sont chargées par home.html et la boutique.

🚩 **« Signaler un oubli »** (podium de BombAnime, 9 déc. 2026). Au-dessus de Rejouer/Retour,
pour **tous** les joueurs, une fois par partie (`bombanime.suggestionUsed`). Il remplace le
petit bouton de suggestion de la v2, réservé à l'hôte, que personne ne cliquait. Modal papier
d'**une seule ligne** : plusieurs noms se séparent par une virgule (dix au plus, doublons
retirés). Ce qu'on signale suit la série (`oubliGenre`) : une œuvre en Manganime, un studio
en Studio, un personnage partout ailleurs. Envoi par `/bombanime/player-suggestion`, donc dans
l'onglet Suggestions du panneau. ⚠️ La route est ouverte à tous : elle borne ce qui entre en
base (80 / 60 / 40 caractères).

⚠️ **Le multiplicateur du Rush compte les RÉPONSES, jamais les points.** Un cran toutes les dix
bonnes réponses d'affilée : dix réponses valent dix points et ouvrent le ×2, dix de plus en valent
vingt — on est donc à **trente points quand le ×3 s'ouvre**, soixante pour le ×4. Compter le palier
sur le score affiché aurait ouvert le ×3 après quinze réponses puis le ×4 après quatre de plus :
l'emballement se serait mangé lui-même. D'où deux nombres dans l'état du joueur — `serie` compte les
réponses et ne sert qu'au palier, `score` est ce qu'on affiche et ce qui classe. Réglage éteint (le
défaut), le pas vaut toujours un et les deux valeurs sont égales : c'est le mode d'avant, au point
près. Le libellé du compteur reste « série » dans les deux cas : le nombre est alors un score, mais
faire changer le mot selon un réglage embrouillait plus qu il ne renseignait. Visuel dans
/prototypes/rush-multi.

  Et `/prototypes/ascension-grimpeurs` : cinq facons de montrer qui est ou sur la tour,
  avec six grimpeurs qui montent pour de vrai — sur ce composant c est le mouvement
  qui decide, pas la pose. A largeur constante : la colonne fait 4.9 rem.
  Et `/prototypes/collect-regles` : quatre mises en page de la modale des regles.
  Le contenu est le meme partout — c est la mise en page seule qui se juge, et
  sur le vrai feutre, parce qu elle s ouvre en pleine partie.
## L'accueil — le bouton prend la couleur du fond

⚠️ **REVIREMENT ASSUMÉ, demandé le 30 nov. 2026.** Le code disait que l'or ne bougeait jamais :
« un site dont la couleur principale change avec l'image n'a plus d'identité, il a un thème par
image ». L'objection ne tombe qu'à moitié et le commentaire d'origine est resté : elle vaut
pour les **lueurs d'ambiance**, qui couvrent douze cents pixels et gardent donc leur or ; elle
ne vaut pas d'un **bouton**, qui occupe cent fois moins de surface et se lit comme une pièce
posée sur l'image.

**Cinq variables par fond**, à côté de `--acc` et `--plinthe` : `--btn-a` (haut du dégradé),
`--btn-b` (bas), **`--btn-txt`**, puis **`--btn-h1` / `--btn-h2`** pour le balayage de survol.
⚠️ `--btn-txt` n'est pas du confort : le rouge sang d'Itachi est le seul accent vraiment
sombre, et il recevait un libellé presque noir à **2,3 de contraste**. C'est lui qui a imposé
de pouvoir inverser — et c'est aussi le seul dont le dégradé va du clair vers le **noir**
plutôt que l'inverse, ce que sa demande voulait de toute façon (« rouge sang / noir »).
⚠️ **Et le survol a SA PROPRE paire**, qu'on ne peut pas déduire en éclaircissant celle du
repos : chez Itachi, dont le libellé est clair, un remplissage qui vire au blanc l'effacerait.
Sa rampe de survol reste rouge là où les autres montent vers le blanc.

ℹ️ Rem = le bleu de ses cheveux, Giyû = le kaki du haori, Toga = **le beige de son cardigan**,
Itachi = `#6b2730`.

**Itachi est l'exception à tout**, et il a coûté cinq essais :
· **`--btn-vernis: 0` et `--btn-veine: 0`** — le seul bouton du site sans un seul blanc dessus.
Trente pour cent de blanc sur une teinte claire, c'est un reflet ; sur un rouge sombre, c'est ce
qui le REMONTAIT, et la teinte avait beau descendre, le haut du bouton restait vif.
· **La seule touche UNIE.** On a descendu le rouge quatre fois (`#d8392e` → `#b52a20` →
`#8e1c14` → `#78160f` → `#4a0d09`) en gardant à chaque fois un dégradé franc vers le noir — et
c'est le **dégradé** qui n'allait pas, pas la teinte : deux valeurs très écartées sur dix-huit
centimètres de large font une bannière bicolore, pas un bouton. Les deux bouts ne sont plus
séparés que de huit pour cent de clarté.
· **La teinte est relevée sur l'illustration**, pas choisie. Sept zones échantillonnées sur
`neofond7` : l'image est **bleu-gris** (teintes 195-210°, vingt-trois mille pixels du relevé — la
pluie, le ciel, la roche, et jusqu'au manteau sous cette lumière), et la **seule** tache saturée
de toute la scène, ce sont les nuages Akatsuki, que la pluie éteint : `#552025`, teinte 354°,
saturation 0,45, clarté 0,23. On garde teinte et saturation, on remonte la clarté de quatre
points. Le rouge vif des versions d'avant n'était **nulle part** dans l'image — c'était le rouge
d'un logo Akatsuki de catalogue, pas celui de cette nuit-là.
· **`--btn-filet: #a33644`** — un aplat de dix-huit centimètres et un trait d'un pixel ne peuvent
pas porter la même valeur. Au bordeaux du bouton, le filet du cadre et la bordure de
« Rejoindre » disparaissaient du fond nuit. Ailleurs la variable n'est pas déclarée et le repli
rend `--btn-a`.
ℹ️ Une variable `--btn-sens` a existé le temps d'un essai, pour retourner le dégradé (la nuit à
gauche, le sang à droite). Elle n'a plus d'objet depuis que la touche est unie — mais le repli
(`var(--btn-sens, 100deg)`) est resté dans `.sm-creer`, prêt à resservir.
⚠️ **Deux revirements sur ces deux-là**, et ils disent la même chose. Toga partait sur le
magenta de l'écharpe, « la tache la plus saturée de l'image » — mauvais critère pour un bouton,
qui EST déjà une tache saturée : posé à côté de l'écharpe, il donnait deux magentas voisins
sans être identiques, c'est-à-dire un raté d'assortiment. Le beige est la plus grande surface
du personnage, il ne concurrence rien. Itachi, lui, est descendu en deux fois (`#d8392e` →
`#b52a20` → `#8e1c14`) : les deux premiers étaient des rouges de signalisation, qui brillaient
plus que l'image. ℹ️ Les **lueurs d'ambiance** (`--acc`) n'ont pas suivi : c'est elles qui
portent l'identité de l'écran, pas le bouton.

Le bouton porte **trois couches** : le dégradé, un vernis blanc qui s'arrête au tiers haut, et
une veine diagonale à 2 % qui rattrape la platitude d'un dégradé sur dix-huit centimètres.
⚠️ **Le cadre (`.sm-cadre::before`) et le remplissage de survol de « Rejoindre » suivent la
même paire** : laissés dorés, deux filets d'or encadrant une touche bleu ciel se lisaient
comme un reste, pas comme un choix.

🎆 **Le feu du Nouvel An** (`src/script/feu-nouvel-an.js`, chargé avant app.js) : du 31 déc. 2026 20 h au 2 janv. 2027 0 h,
heure de Paris. Il pose seul son canevas derrière les pavés et ne fait rien hors de ses dates ; l'an prochain, changer les
trois dates et `ANNEE`. `/?feu` et `/?minuit` le montrent. Pas de décompte (Adem).

### `設 PRÉFÉRENCES` — deux étages, au pied du panneau de profil

`prefsVue` vaut `null` (panneau normal), **`'menu'`** (la liste des réglages) ou **`'fond'`** (le
choix du fond). La même ligne du pied ouvre et referme — un bouton « retour » en haut du corps
aurait fait un second chemin de sortie pour la même porte — et le retour de l'étage 2 est **dans
le titre** (`.sm-pnl-dos`), parce que c'est le titre qu'on lit pour savoir où l'on est.
⚠️⚠️ **L'ÉTAGE DU MILIEU EXISTE AVEC UN SEUL RÉGLAGE DEDANS, ET C'EST VOULU.** « Préférences »
ouvrait directement le choix du fond : plus court d'un clic, et c'était le piège — le jour où il
y a trois réglages il faut refaire tout le chemin, et les joueurs auront appris entre-temps que
« Préférences » veut dire « fond d'écran ».
ℹ️ Les lignes de l'étage 1 reprennent `.sm-pnl-l`, celles du pied : ce sont les mêmes objets (un
libellé, une valeur à droite), et deux écritures pour la même chose dans un panneau de dix
centimètres de large se voit.
ℹ️ **Les préférences REMPLACENT le corps du panneau**, elles ne s'y ajoutent pas : quatre
vignettes sous une grille de cinquante-neuf avatars auraient donné un panneau de deux écrans de
haut.

La préférence vit dans `localStorage` sous **`sm-fond`**, et vaut `auto` ou la **`teinte`** d'un
décor. ⚠️ La teinte et non `src` : le fichier change (`neofond3` → `neofond8`, `neofond` →
`neofond7`) alors que le personnage reste, et une préférence rangée sous un nom de fichier se
perdrait au prochain remplacement.
⚠️ **Le décor se choisit dans `data()`**, pas plus tard : tiré au montage, l'accueil s'afficherait
sur une image puis basculerait sur une autre sous les yeux du joueur. D'où `decorInitial()`,
`fondPrefere()` et `decorAuHasard(sauf)` en tête de fichier — `data()` les appelle, et à ce
moment-là `this` n'existe pas.
⚠️ **`appliquerDecor` ÉCHANGE la classe de `<body>`, il ne l'ajoute pas** : les teintes
s'empilent sinon, et c'est la dernière écrite dans la feuille qui gagne, pas celle qu'on vient de
choisir. Vu au premier essai — Itachi depuis Rem donnait le rouge, et Rem depuis Itachi aussi.
⚠️ Et la météo **se règle** (`Meteo.regler`), elle ne redémarre pas : `demarrer` rattache le
canevas et ajoute un écouteur de redimensionnement à chaque appel.
ℹ️ `decorAuHasard(sauf)` ne retire jamais l'image déjà affichée : un tirage qui retombe dessus se
lit comme un bouton mort.

**Les vignettes sont des fichiers à part** (`minifond6/7/8/9.webp`, 400 px, **59 Ko les quatre**).
Les illustrations pleines pèsent 1,43 Mo : les montrer en petit aurait téléchargé tout ça pour
quatre pouces carrés — et sur téléphone, où l'illustration n'est même pas chargée pour le fond.
Produites avec `ffmpeg -vf scale=400:-2 -c:v libwebp -quality 76`.
⚠️ Le bloc est en **`v-if`** et non `v-show` : sans montage, pas d'`<img>`, donc pas un octet tant
qu'on n'ouvre pas les préférences. Et l'étage 2 n'est monté qu'à l'étage 2 — ouvrir le menu ne
télécharge rien.
ℹ️ La tuile **Aléatoire** est une **mosaïque des quatre** surmontée du kanji 乱, pas un
pictogramme de dés : elle montre ce qu'on tire, là où un dé aurait montré l'idée de tirer, que le
mot dit déjà.

⚠️⚠️ **SUR TÉLÉPHONE, UNE SEULE TUILE — celle du fil, et pas les quatre de bureau** (`FOND_MOBILE`
+ le computed `fondsAffiches`). L'accueil mobile est un fil, pas une scène : il porte
`mobilefond3.webp` en bandeau et ne charge **aucune** des quatre illustrations de bureau. Lui en
proposer une, ce serait offrir un réglage qui ne fait rien. La tuile est donc `disabled` — un
bouton qui ne change rien quand on appuie dessus se lit comme une panne —, la grille passe en une
colonne (`.sm-fonds.seul`, sinon la moitié droite reste vide et ça se lit comme une image qui
manque), il n'y a pas d'« Aléatoire » (tirer parmi un seul élément est un bouton qui ment), et une
note dit que d'autres arriveront. Sa vignette est `minifondmob.webp`, **recadrée** sur le visage
(`crop=400:226:0:96` après le `scale`) : l'image source est un portrait 1536×2730, réduite telle
quelle au format de la tuile elle n'aurait montré qu'une bande de ciel.

### Sur téléphone, une seule paire — et elle vient de l'illustration

Le téléphone n'a pas de rotation de fonds : **un seul** (`mobilefond3.webp`, Erza). Les deux
pavés portent donc une paire fixe, posée en variables **sur le pavé lui-même** (`--pav-a`,
`--pav-b`, `--pav-txt`, `--pav-lueur`, `--pav-mote`) — une déclaration portée par l'élément
l'emporte sur toute valeur héritée, quelle que soit la spécificité, et c'est ce qui empêche
`.creer` et `.rejoindre` de se marcher dessus.
⚠️ **Les teintes sont relevées sur le fichier**, par échantillonnage de zones. L'image ne
contient que deux familles : un bleu-gris d'acier (teinte 195-210°, saturation 0,17 — l'armure,
la lame, la neige, 80 % des pixels) et **une seule tache saturée, les cheveux** (`#b32738`,
teinte 353°, saturation 0,64). « Créer » prend le cramoisi, « Rejoindre » l'acier.
⚠️ **Dans leur version sombre.** L'or montait à 0,88 de luminance : sur un téléphone tenu à
trente centimètres, deux aplats clairs pleine largeur devenaient la seule chose lisible de la
page, devant le pseudo qui en est le sujet.

## 🌐 Salons publics et « Trouver parties » (19 déc. 2026)

Porté du banc `/prototypes/salons-publics` (piste M, cartes « Carte »). Le code et « Rejoindre » ont
**quitté l'accueil** : la première rangée porte « Créer salon » et « Trouver parties ».
· **Deux sceaux** (cadenas Privé, globe Public, `.pv-sceau`) choisissent la porte. Ils débordaient du pavé
  Créer de l'accueil ; depuis le 20 déc. 2026 ils vivent **sur l'écran des modes seulement**, au-dessus de
  « Créer un salon » (`.sm-porte`), et le pavé Créer est redevenu « Choisis ton mode ». La porte vit dans
  `porteSalon` et part dans `toggle-game` (`public`). ⚠️ **Elle n'est PLUS retenue** (Adem, 20 déc. 2026) : elle
  repart en Public à chaque arrivée sur les modes et à chaque sortie de salon — un « Privé » vaut pour une partie. ⚠️ **Public par défaut** côté
  client (seul `'prive'` est lu) ; le serveur garde `public: false` dans `etatNeuf` pour qui ne l'envoie pas.
  Les sceaux n'ont **ni texte à côté ni rotation** (seule l'échelle dit lequel est pris), et vivent DANS
  `.sm-panneau` (keyé sur le mode) : ils rejouent `sm-monte` avec le reste à chaque changement de mode.
· Les cartes de salon n'ont **plus de jauge** : le nombre de joueurs est un sceau au coin haut-droit du
  portrait (`.pp-places`), et le bouton dit toujours « Rejoindre », privé ou non.
· « Trouver parties » n'a plus de kanji : son titre est en **mots décalés** (`.pv-decale` — « Trouver » plein,
  « parties » glissé à droite en contour d'or sur une barre ; ils s'écartent au survol). Première rangée à 1,4fr.
  « Créer salon » a suivi (« L'écho », banc `/prototypes/creer-salon`) : même `.pv-decale`, en ENCRE sur l'or
  (« salon » en contour noir sur une barre sombre), plus de kanji 創. Sous-texte à 10 px des deux titres.
  Les autres pavés (Classement, Rangs, Boutique, la vedette) n'ont qu'un mot : ils portent **`.pv-echo`**
  (`data-t` = le mot) — le mot penché et sa copie en contour qui glisse derrière, sur la même barre. Titres agrandis
  au bureau (32/30 px en haut, 23 px, 40 px pour la vedette). ⚠️ En px : un bloc 2K en fin de `home-accueil.css` les redit
  en rem, sinon elles ne grandissent pas avec la racine.
· Dans le lobby de l'hôte, **plus de réglage « Salon »** : la porte se change à gauche de « Fermer le salon »,
  par un interrupteur à deux icônes (`.v2-room-porte`, globe | cadenas, `choisirPublicSalon`). Un curseur vert ou
  rouge glisse sous le côté choisi, qui seul affiche son mot. ⚠️ La géométrie du curseur suppose que le côté NON
  choisi n'est qu'une icône (1,9 rem) : y remettre du texte la casse.
· La page « Salons ouverts » filtre aussi par porte
  (`ppPorte`, Tous / Publics / Privés, tout à gauche, avant les modes — `order: -1`). Sur la carte, retenu au banc `/prototypes/salons-cartes`
  (T2 + P7 sans texte) : le nom du mode **sous** le biais du portrait (il débordait et s'y confondait), et la porte
  en **cachet rond sans texte** à cheval sur la coupe, à droite (vert globe / rouge cadenas). Couche en fin de
  `home-accueil.css`.
· Le compteur est la piste **B** du banc `/prototypes/salons-compteur` : point vert qui pulse + nombre dans
  la ligne du pavé (`.pv-compte`) — à zéro, « 0 salons ouverts » éteint (`.vide`), plus de « Aucune pour l'instant » ; sur téléphone, point et nombre seuls (`.smm-pub`).
· **Serveur** : `public` dans `etatNeuf` (faux par défaut) et `reglagesDuSalon`, `/admin/set-public` (interrupteur
  « Public » du salon de l'hôte), et **`GET /api/salons-publics`** : ni salon en partie, ni salon plein, ni salon
  dont l'hôte est parti. Il n'envoie que le code, le mode, les réglages en étiquettes (`tagsSalon`, ordre de priorité choisi
  par Adem le 20 déc. 2026 ; la série de BombAnime part en identifiant, le client la nomme), le pseudo et l'avatar
  de l'hôte, le compte — jamais de jeton ni de playerId. Être listé ne donne aucun droit : on entre par `join-lobby`.
· **La page** est un `homeScreen` (`'parties'`), ouverte avec la coupe. Le champ du code y porte `ref="codeHub"`
  (sur téléphone aussi). Une carte pose le code et appelle `joinRoom`. Le visage est cadré par `object-view-box`
  depuis `VISAGES_MODES` (tête d'app.js ; Dive et Codanime y sont à vue de nez).
· 📡 **La liste est POUSSÉE par le serveur, pas sondée** (20 déc. 2026). Le client entre dans le groupe
  socket `suivi-salons` (`suivre-salons` vrai/faux, `suivrePublics`) sur l'accueil et la page des salons, jamais
  en salon. Toutes les 1,5 s le serveur refait `listeSalonsOuverts()` et n'émet `salons-ouverts` au groupe
  **que si le JSON a changé** — rien ne part quand rien ne bouge, et rien n'est calculé sans abonné.
  Un sondage à 3 s aurait coûté vingt requêtes par minute et par visiteur. ⚠️ `io.to(groupe)`, jamais `io.emit`.
  ⚠️ L'abonnement ne se note qu'une socket CONNECTÉE (sinon il se croyait envoyé) ; `connect` le refait.
· **Les kanji des pavés (位 段 店 比) sont en FILIGRANE** (20 déc. 2026, piste B du banc `/prototypes/kanji-paves`) :
  géants, pâles, derrière le texte, coupés par le bord droit — sur la vedette, dans le coin haut-gauche (la droite porte
  l'illustration). Couche en fin de `home-accueil.css`, tailles en rem.
· Cartes de salon : le bouton Rejoindre passe à l'**or `#ffc94a` au survol, quel que soit le mode** (Adem). Un troisième
  chiffre de `VISAGES_MODES` resserre le cadrage d'un mode (`--z-mode`, 52 % par défaut ; le Classique est à 40).
  Le champ du code fait 34 rem au plus.
· Sur téléphone, « Rejoindre salon » est devenu « Trouver parties » ; les sceaux y sont sans étiquette.
· 🔒 **Les salons PRIVÉS sont listés aussi** (20 déc. 2026), et comptent dans « x salons ouverts ».
  ⚠️ **Leur code ne part jamais** : `code: null`, `prive: true`, et la carte est désignée par `id`
  (`g.idAnnonce`, tiré une fois par salon). Cliquée, elle s'assombrit et montre un champ (`.pp-verrou`,
  `ppOuvert`, `saisirCodePrive`) : le code tapé part par `joinRoom`, la porte reste celle du serveur.
  ⚠️ La carte est une **`div role="button"`**, plus un `<button>` : un `<input>` dans un bouton n'est pas du HTML.
  Sceau de porte `.pp-porte` (voir plus haut). La page s'appelle « Salons ouverts ».
· Le bouton ↻ d'actualisation a été **retiré** avec la poussée.
· 👁 **LA TRIBUNE — regarder une partie en cours** (20 déc. 2026). Dans `MODES_SPECTATEUR` (BombAnime,
  Classique, Clash, Dive, Rush et Codanime — tous les modes ouverts depuis le 20 déc. 2026), un
  salon en partie reste listé (un point vert qui pulse à côté de l'hôte, `.pp-live`, et le bouton « Regarder ») et `join-lobby` y fait entrer en spectateur.
  ⚠️⚠️ **Le spectateur vit dans `gameState.spectateurs` (socketId → playerId, pseudo), JAMAIS dans `players`** :
  compteurs, révélation anticipée, cercle, XP, podium ne le voient nulle part, sans un filtre à écrire. Sa socket
  rejoint la room (il entend tout) et chaque geste de jeu le refuse déjà (`players.get(socket.id)` vide).
  · Client : `spectateur` vrai, `hasJoined` FAUX, zéro vie (donc ni saisie BombAnime ni réponse au quiz —
    `estSpectateur` et le champ `tribune` d'`etatQuiz`, qui retire les cœurs). Entrée par `entrerSpectateur`
    (lit `/game/state` comme un rafraîchissement ; BombAnime redemande `bombanime-get-state`).
  · **Rafraîchi en tribune, on y revient DIRECTEMENT**, sans l'accueil ni la coupe : `sm-tribune` (sessionStorage)
    est relu dans `created`, `restoreGameState` remonte la partie, et la connexion redemande la place
    (`_repriseTribune`). Partie finie entre-temps : on retombe sur le lien /XXXX, donc on entre comme joueur.
  · Au quiz, sans la ligne « Tu es Xe », le panneau Placement se CENTRE sur la question (`.cote-lat.tribune`).
  · Il voit le podium, puis à `retour-au-salon` (« Rejouer ») `devenirJoueur` le fait entrer comme joueur. Un refus
    à ce moment (compte requis…) le renvoie à l'accueil (`_conversion`).
  · 🎟️ **SALON PLEIN = TRIBUNE D'ATTENTE, jamais un refus** (modes de `MODES_SPECTATEUR`, donc BombAnime en pratique —
    20 déc. 2026). À l'arrivée comme à « Rejouer », `join-lobby` le met spectateur avec `attente: true` et répond
    `spectateur-ok` + `plein`. Côté client `enAttentePlace` : la carte du salon titrée « Salon plein » + « Tu es
    spectateur », `hasJoined` FAUX. Un salon plein regardable **reste listé** sur la page des salons.
    ⚠️ La promotion est un **balayage** (`promouvoirSpectateurs`, 800 ms) et non un appel à chaque départ : une place se
    libère par six chemins. Le premier arrivé est prévenu (`place-libre`) et sa place lui est **RÉSERVÉE 8 s**
    (`g.reserves`, comptée par la porte de `join-lobby` pour tous les autres) — sans elle, un inconnu arrivé par la
    liste la prenait pendant l'aller-retour. `enAttentePlace` ne tombe qu'à un `lobby-update` qui le compte : si la
    place est reprise quand même, il retombe en attente sans que la carte clignote « rejoint ». Au lancement
    (`start-game`), l'attente devient une tribune ordinaire et le client bascule sur la partie (`entrerSpectateur`).
    `test:plafond` le tient (le 16e attend au lieu d'être refusé).
    ⚠️ **`joinRoom` attend la RÉPONSE du serveur, plus seulement 450 ms** : un oui (`lobby-update` qui nous compte,
    `_joueurOk`), une tribune (`spectateur-ok`) ou un refus — 6 s au plus. Avec un compte connecté, `join-lobby`
    attend la vérification du compte AVANT de trancher : « plein » arrivait après la fenêtre, on se croyait joueur,
    et la réponse tardive relançait les entrées en boucle (puis renvoi à l'accueil au lancement).
    Rafraîchi en attente, on revient sur la carte (`entrerAttentePlace` dans `restoreGameState`), plus par l'accueil.
    Et un filet (`veillerTribuneBomb`) redemande l'état de BombAnime tant que le cercle du spectateur est vide.
    ⚠️ **Écran vide en tribune BombAnime (21 déc. 2026)** : `bombanime-game-started` éteignait l'écran de TOUT non-joueur,
    donc du spectateur arrivé pendant le décompte du départ — il relance désormais `entrerSpectateur`. Et un état
    « pas de manche » reçu en tribune passe par `tribuneSansManche` : partie finie (arrivé pendant son enregistrement)
    → `devenirJoueur`. Le filet redemande jusqu'à 60 s.
  · L'étiquette « 👁 N | Spectateur · tu joueras à la prochaine » a été **retirée partout** (Adem, 28 déc. 2026) : le chat dit
    déjà « X regarde la partie ». Le **compteur œil + nombre** (`.v2-regard`) est parti le même jour, côté joueurs comme spectateurs :
    plus rien en jeu ne compte la tribune. Le serveur envoie toujours `spectateurs` (événement, `lobby-update`, `/game/state`), sans lecteur.
  · 🔑 **Le code du salon n'est PLUS affiché en jeu** (retiré le 20 déc. 2026, après un jour) : il voyage dans le lien.
    Le CSS de `.sm-code` et `.bp-code` reste, sans porteur.
  · 📱 **BombAnime sur téléphone : alphabet et défis dans UNE modale** (« Lettres & défis » : les cases du perso caché, puis la grille des lettres, puis les défis — sans liseré de couleur),
    ouverte par un seul bouton de la barre. Les boutons image et
    thème (`.bp-theme`) sont calés sur UN bouton de barre ; en remettre un second les décalerait.
    Au quiz, l'onglet « Q N » est à gauche des badges sur téléphone aussi, et les défis s'y lisent en lignes.
  · ⚠️ **`oublierTribune()` à chaque sortie et à chaque entrée comme joueur** (fermeture du salon, entrée « 参 Salon »,
    `leaveRoom`, `quitterSalonLocalement`). Le drapeau survivait à la fermeture : rejoindre ensuite un salon EN ATTENTE
    faisait un joueur côté serveur et un spectateur côté client — pas de saisie, l'étiquette « tu joueras à la prochaine »,
    et la bombe qui virait au rouge sur SON tour faute de pouvoir répondre. Signalé par Adem, reproduit, corrigé le 20 déc.
  · ⚠️ **`backToHome` prévient le serveur pour un SPECTATEUR aussi** (`leave-lobby`, 21 déc. 2026). Il ne le faisait que
    si `hasJoined`, toujours faux en tribune : le spectateur parti à l'accueil restait dans la room, et la relance suivante
    le ramenait dans la partie depuis l'accueil. `retour-au-salon` est en plus ignoré sans `roomCode`.
  · Plafond `SPECTATEURS_MAX` (50). Un salon en partie n'est pas écarté quand il est plein (on peut regarder).
  · 🎯 **Rush, Clash, Dive : la tribune SUIT UN JOUEUR** (Adem, 20 déc. 2026), l'hôte par défaut. Chacun y joue sa
    propre partie, il faut donc choisir laquelle montrer. `suiviDe(g, s)` (server.js) : `s.suit` s'il est encore là,
    sinon l'hôte, sinon le premier humain. `rushVersJoueur` — le relais par joueur des trois modes — **recopie** à
    chaque spectateur qui suit ce joueur ; les `*-get-state` passent par `joueurVu` (son joueur, ou celui qu'il suit).
    ⚠️ `joueurVu` ne sert qu'aux LECTURES : les gestes de jeu gardent `players.get(socket.id)`, donc le refusent.
    · Au Rush, **cliquer une ligne du classement** change de joueur (`suivre-joueur`, qui renvoie aussitôt sa reprise) ;
      la ligne suivie prend le liseré « moi », et la liste monte à huit. Le choix est retenu (`sm-suivi`, sessionStorage)
      et **relu une seule fois, au chargement** (`_suiviAvant`) : la reprise passe deux fois par `entrerSpectateur`, et
      la réponse du premier passage (l'hôte) écrasait la mémoire avant que le second la lise.
    · Le serveur dit qui l'on suit (`suivi` { playerId, username }, `annoncerSuivi`) ; le suivi se lit au liseré du classement.
      En Survie de Clash, la série et les cœurs (ceux de l'hôte) sont retirés du bandeau.
    · 🌊 Dive : « moi » dans le monde est le joueur suivi (`moiDive`) — sans ça le spectateur avait son propre bateau
      au centre et l'hôte paraissait deux fois.
    · Les huit méthodes de jeu (`clashChoisir`, `envoyerDive`, `passerRush`…) sortent d'emblée pour un spectateur.
  · 🕵️ **Codanime** : la tribune reçoit la **grille de l'espion** — son playerId est mis dans `etat.spectateurs`
    pour la partie (`diffuserEtat` lui envoie la vue), et noté dans `codanime.tribune` pour qu'à « Rejouer » il entre
    comme joueur et non avec un badge. ⚠️ **Salon Codanime plein : il ENTRE avec le badge spectateur**, visible dans le
    lobby de l'hôte (qui peut lui rendre une place) — chaque badge relevant le plafond, c'est borné à `SPECTATEURS_MAX`.
  · `npm run smoke` le tient (l'arrivant entre en tribune, n'est pas joueur). ⚠️ En passant :
    `bombanime-typing` partait par `socket.broadcast.emit`, c'est-à-dire à TOUT le site ; il vise la room.
· 🤖 **Le bot de BombAnime compte pour un sur la carte** (Adem, 20 déc. 2026) : il occupe une vraie place
  à la porte de `join-lobby`, qui compte `players` en entier. Et la liste retire un salon dès que cette porte
  le dirait plein (`players` + `pendingJoins` ≥ plafond) — sans quoi la carte promettait une place inexistante.
· 🧪 **Alt + Maj + S** ajoute (ou retire) 21 salons FACTICES, pour juger la page pleine : purement visuel, chez soi
  seul (`basculerSalonsFactices`, recollés à chaque poussée par `recevoirSalons`). Les rejoindre répond « code invalide ».
  ⚠️ Le pavé éteint n'est donc **plus `disabled`** — un bouton désactivé avale les clics de ses enfants :
  il porte `aria-disabled`, et `ouvrirParties` refuse à vide. Les sons sautent aussi `.eteint`.

## 🌙 Le salon — à la couleur du mode (7 déc. 2026)

**Côté joueur**, la carte « Salon rejoint » est l'**affiche de nuit** retenue au banc
`/prototypes/salon-rejoint` : pavé sombre à tranche, trame de points qui pulse en haut
(`.sm-att-points`, `@property --sm-px`), compte écrit « +26 » (le TOTAL, pas le reste après six
visages). Elle **lévite au bureau seulement** (`hover: hover` et `pointer: fine`).
⚠️ La lévitation est sur l'enveloppe `.sm-att-flotte`, l'inclinaison sur `.sm-att` : deux
`transform` sur un même nœud, le second efface le premier. Et `--mc` est posé sur l'enveloppe —
un défaut écrit sur la carte l'écraserait.

**Côté hôte**, une **couche de peau en fin de `home.css`** (« LE LOBBY DE L'HÔTE »), sous
`.v2-room.hote` : piste « La nuit » du banc `/prototypes/salon-hote`, avec des emprunts au
« Papier » passés au sombre — code en pavés de papier, Démarrer **toujours libellé** avec l'effet
**Encre** (remplissage en biseau au survol), joueurs en **pilules arrondies** avec portrait (la
sienne remplie d'or), réglages en lignes sous un bandeau d'or, valeurs en étiquettes, et le fond
**« Vitesse »** (opaque : lueur d'or à droite, lignes obliques) qui couvre l'aurore de la page.
**« Fermer le salon » est à côté de l'étiquette du code**, plus dans la barre du haut.
⚠️ **TOUT EST EN OR, DANS TOUS LES MODES** — seuls le kanji du décor et le **badge du mode** en haut à droite (`--badge-c`, posé sur lui seul) disent le mode. La couleur du mode
a été essayée partout (Rush blanc sur blanc), puis sur Démarrer et l'étiquette seulement, puis
retirée. Démarrer lit encore `--mode-c` (or par défaut) : la reposer sur `.v2-room` depuis le
gabarit lui rendrait la couleur du mode, et à lui seul — jamais `--mc`, tout l'écran suivrait.
La carte du joueur reste **à droite, centrée en hauteur** — un essai en bas à droite a été défait le jour même. ⏸️ **Elle est SUSPENDUE** depuis le même jour : `CARTE_AU_SURVOL_SUSPENDUE` en tête d'app.js, à repasser à `false` pour la rallumer. ⚠️ La couche pèse trois classes, autant que
`.v2-room-player.kickable:hover` : le rouge de l'exclusion y est donc **redit**, sans quoi la
vignette survolée resterait de nuit. La supprimer rend l'écran d'avant.
ℹ️ La carte du joueur s'ouvre aussi au survol de la pile de visages côté joueur.

🎚️ **Les réglages de l'hôte sont des BARRES** (26 déc. 2026, piste J5 du banc `/prototypes/salon-reglages`), collées au bord gauche :
couche « LES RÉGLAGES EN BARRES » en fin de `home.css`. La forme se déduit de ce que porte la ligne `.v2-set` : `.v2-switch` = Oui / Non
(il couvre la barre, un clic bascule, le texte vient du CSS), `.v2-set-opts` = peu de choix, à la place du contenu au survol, `.v2-range` =
curseur au survol. ⚠️ Un nouveau réglage Oui / Non s'écrit donc en `.v2-switch`, pas en deux boutons. L'aide (`.v2-set-info`) s'ouvre au survol
de la barre. Le **bot n'est plus un réglage** : le dormeur à côté du compte et la place « Ajouter bot » sont le même bouton (`data-bot`) ;
cliquer sa pastille le retire. Couleurs **de nuit** (un essai en papier a été écarté : moins agréable à l'œil), valeurs en or, ombre dorée en veille qui s'allume au survol, « Non » gris et en
retrait mais lisible, points de conduite du nom à la valeur (`.v2-set-label::after`), titre au bout d'une ligne à losange.

**❓ Le « ? » à côté du badge du mode** (salon, hôte comme joueurs) ouvre la fiche du mode sur
`/regles` dans un **nouvel onglet** — quitter la page ferait quitter le salon (`ancreRegles`).

**💬 Le chat en partie** (23 déc. 2026, piste « Verre » du banc `/prototypes/chat`) — joueurs ET tribune dans un seul
fil, collé au coin bas-droit (`.sm-chat`, fin de `home.css`), visible en partie et sur le podium (`chatVisible`), état
retenu sous `sm-chat` (REPLIÉ par défaut, partout). Serveur : `chat-envoyer` / `chat-message` / `chat-historique`
/ `chat-refus`, section « LE CHAT EN PARTIE » de server.js. ⚠️ Pseudo et avatar viennent de l'ENTRÉE du salon, jamais du
message ; texte rendu en `{{ }}`. En mémoire seulement (40 messages), vidé à chaque `start-game`. Une ligne grise
« X regarde la partie » (une fois par personne et par partie) et « X a quitté la partie » (Quitter, ou onglet fermé depuis
20 s). Réglage **Chat** dans le tiroir de l hôte, tous les modes (`chatActif`, oui par défaut, `/admin/set-chat`) : coupé, le serveur refuse tout. Un clic hors du chat le replie. ⚠️ En Codanime, les messages des spectateurs (tribune ET badge) ne partent qu'aux spectateurs pendant la partie, historique compris : ils voient la grille de l'espion (`chatVoitLesSpect`, `npm run test:codanime-chat`). ⏳ **Dans le salon, avant le lancement, le chat est ouvert à tous MÊME COUPÉ** (`chatSalon`, 26 déc. 2026) : le réglage ne vaut qu'une fois la partie lancée, et le fil du salon continue dedans. Sur téléphone, son bouton est à côté du logo (`.sm-chat.salon`). 0,7 s entre deux messages, 140 caractères, la liste PARTOUT des pseudos interdits refuse. `npm run test:chat`.

**友 L'affiche 1.8.1, « Entre amis »** (1er janv. 2027, `ANNONCE_VERSION = '1.8.1-amis'`) — les amis en grand (Toga et Twice, demande
tamponnée 友), le parrainage et les quêtes en deux cartes ; `.jq.jq5.jq10`, fin de `home-annonce.css`. Aucune récompense chiffrée (Adem).
Un clic mène au bon endroit (`annonceAmis`) ; un invité arrive sur la connexion. Une version sans cadre, en deux images coupées en biais, a été écartée.

**任 L'affiche 1.8, « Les défis arrivent »** (30 déc. 2026, retirée, dans git) — les quêtes : trois papiers déboulent, se
remplissent et se font tamponner 済 (tout en CSS, `.jq.jq5.jq9`). En bas, la bulle de la semaine (`animerAnnonceBoutique`) et les trois fonds.
Le HTML et le CSS des 1.7 / 1.8 d'avant (`.jq7`, `.jq8`) sont retirés, dans git. Ce qui suit est l'historique.

**🎁 Le journal 1.8** (22 déc. 2026, `ANNONCE_VERSION`) — « Merci, Fondateurs » : le cadeau aux comptes inscrits
avec **au moins cinq parties**, distribué une fois par `node scripts/cadeau-fondateur.js --ecrire` (sans le drapeau :
essai à blanc ; il AJOUTE, ne remplace ni n'équipe rien). Sept pièces : les titres **Fondateur** / **de la genèse**
(`source: 'cadeau'` dans titres.js — ni vendus, ni remboursés par « Tout rendre »), la bombe Perle noire, la bulle
Galaxie, le Hollandais Volant, les fonds Reze et Mikasa. Feuille de la 1.7 (`.jq7.jq8`), titre au centre de
l'éventail, bulle figée en Galaxie. La bandelette « Nouveau » du pavé Boutique est partie avec elle.

**🟪 Le journal 1.6** (13 déc. 2026, `ANNONCE_VERSION`) — le **mode Pixel** en affiche, sur la feuille de la 1.5
(`.jq.jq5.jq6`) : l'éventail porte cinq portraits du Rush en **canevas** qui se dépixelisent en boucle, décalés
(`animerAnnoncePixel`, lancé par un observateur sur `annonceAffichee`, arrêté quand la feuille quitte la page),
et une rangée de pixels remplace l'égaliseur. Ruban et texte refaits ; les deux encarts du bas n'ont pas bougé.
Ce qui suit décrit la 1.5, dont la 1.6 garde tout le reste.

**📜 Le journal de mise à jour, 1.5** (12 déc. 2026, `ANNONCE_VERSION`) — le **Rush Opening** en
affiche, inspirée de la fenêtre de mise à jour de Yuro : feuille de nuit (`.jq.jq5`, section 1.5 en fin
de `home-annonce.css`), titre « Openings & endings », éventail de cinq jaquettes (`/animepic/`, en
clair : c'est une annonce) avec un égaliseur, ruban qui défile. ⚠️ **AUCUN CHIFFRE** (Adem) : ni compte d'extraits, ni « 245
mangas » — la rangée de chiffres a été retirée. Et le ton suppose qu'on connaît déjà les modes : pas de
règle expliquée, pas de « il manque… » (« ça fait site qui sait qu'il lui manque des choses »). Deux
encarts : **« Propose ton opening »** (`annonceProposer` → `/signaler?type=suggestion`) et un coin
**Clash · Nouveau** (`annonceJouerClash`). « Jouer au Rush » (`annonceJouerRush`) ferme le journal et ouvre
les modes sur le Rush. ⚠️ **Pas de pied** : le seul lien vers /signaler est l'encart des suggestions,
et « Plus tard » vit dans l'affiche. ⚠️ L'éventail est centré à 41 % : la feuille coupe ce qui dépasse.
La 1.4 (Clash, papier) est dans git ; `.jq` reste la feuille du mot « Bon retour ».
Pour le revoir : `?annonce` ou Alt + Maj + N.

**📣 Le mégaphone de l'accueil** (`.zp-meg`, première case de la plaque de profil) **ouvre les patch notes** (27 déc. 2026,
`basculerNotes`), dans le même volet que le courrier : une ligne par version, dépliée en une seule liste « Nouveau », très courte (pas de description).
📏 **1.x = grosse mise à jour, 1.x.y = petite.** ⚠️ Renumérotées ce jour-là : ce que ce fichier appelle 1.5 / 1.6 / 1.7 / 1.8
est pour les joueurs 1.4.1 / 1.5 / 1.6 / 1.7. `ANNONCE_VERSION` reste une clef (`'1.8'`) : la prochaine affiche doit en prendre
une AUTRE, sinon elle ne s'ouvrira pas.
Le texte vit dans **`src/script/patch-notes.js`**, la plus récente en premier, et rien d'autre n'est à toucher. ⚠️ **À chaque mise
en ligne qui change quelque chose pour les joueurs, y ajouter ses lignes** (une ligne = une chose, dite au joueur). Point rouge
tant que la première version de la liste n'a pas été ouverte (`sm-notes`). Le grand journal (l'affiche) s'ouvre toujours seul
une fois par version ; ensuite on le retrouve par une petite icône, sur la note qui porte `affiche: true`. Il n'est PAS dans le
courrier : un invité n'a pas d'enveloppe, et celle-ci doit rester cadeaux et messages. Un nouveau mode s'y met par `mode: true` (étiquette).
Sur téléphone, il vit dans le tiroir (« Notes »).

**🧩 La plaque de profil « D'une pièce »** (27 déc. 2026, piste 6 du banc `/prototypes/messagerie`). Mégaphone | courrier |
rubis (mène à la boutique) | pseudo, avatar : une seule plaque, coin haut-droit de l'accueil (`.v2-moi-grp.zp`, fin de `home-accueil.css`). ⚠️ Tout
y est en `--u` (1 rem, 1,18 en 2K). Le survol est par case. Invité : pas d'enveloppe, « Non connecté » à la place du solde. ⚠️ Rien sous le pseudo (Adem) : il reste seul, au milieu.
Téléphone : l'enveloppe et l'avatar seulement, sans plaque.

**✉️ La messagerie** (même jour, fenêtre « Volet »). Seul Adem écrit, depuis l'onglet **Courrier** de `/admin` : à tous (dès N
parties) ou à un compte, avec ou sans récompense (rubis, objet de la boutique, titre). Les joueurs lisent et récupèrent.
`server-courrier.js`, routes `/api/courrier*` et `/admin/site/courrier*`, tables `courrier` et `courrier_etat`
([docs/courrier.sql](docs/courrier.sql), à passer à la main ; sans elles la boîte est vide et le serveur le dit au journal).
⚠️ Un message à tous ne va qu'aux comptes créés AVANT lui. ⚠️ La récompense se marque prise d'abord, se donne ensuite (et se
rend si le don échoue) : deux clics au même instant n'en paient qu'un.
🎁 **Une récompense est une pièce OU un paquet** (`lot: { objets: [...] }`, 12 au plus), récupéré d'un seul clic et écrit en une
fois : c'est ce que reprendront les défis. Un cosmétique `exclusif: true` (cosmetiques.js) se donne et ne se vend JAMAIS
(`prix: null`) : absent de la boutique, refusé à l'achat, gardé par « Tout rendre », jamais porté par le bot. Premier paquet : Noël
2026 (fond `a-pikachu`, bombes Boule à neige et Sapin, bulles Papier cadeau et Guirlande, deux titres). ⚠️ Envoyer un paquet AVANT
d'avoir déployé son catalogue donnerait une boîte vide en ligne : la base est la même. `npm run test:courrier`.
✨ L'effet de récupération (étincelles, `eclaterPaquet`) part AU CLIC, avant la réponse ; refusé, le bouton revient avec l'erreur. Un message lu et sans
cadeau en attente s'éteint (`.cou-m.lu`). Page d'essai sans rien envoyer : `/prototypes/cadeau`.
🎁 Onglet Comptes, « objets » sous le pseudo : donner ou reprendre UN objet à un compte, exclusifs compris (`/admin/site/compte/objets`).
🖱️ Onglet Courrier du panneau : cliquer « N lus » donne les NOMS (récupéré, ouvert, pas encore ouvert) .
💣 **Onglet Persos BombAnime** (1er janv. 2027) : ajouter un personnage et ses surnoms à un filtre, en jeu tout de suite. En base
(`bombanime_ajouts`, [docs/bombanime-ajouts.sql](docs/bombanime-ajouts.sql), à passer à la main), posé PAR-DESSUS bombdata.json par
`server-bomb-ajouts.js`. La page dit en direct si chaque nom est déjà en jeu dans ce filtre (AniList compris au Manganime) et avec qui il se
confondrait. « Ajouter » existe aussi sur les noms refusés et les suggestions. ⚠️ Un ajout recopié ensuite dans bombdata.json est reconnu
(« déjà dans la banque ») : on peut alors supprimer sa ligne. `npm run test:bomb-ajouts` (sans serveur ni base).
友 **Onglet Amis** : combien chacun en a, qui demande à qui, parrainages, ouvertures de l'icône (`/admin/site/amis`).
👁 **Onglet Visites** du panneau (30 déc. 2026) : qui ouvre la page et l'icône des quêtes, le classement, les rangs, le mégaphone, le courrier
(`/api/clic`, `CLICS_SUIVIS`, table `clics_accueil`). Une page ouverte par l'accueil est comptée par `ouvrirInterne`, par son adresse par
`transition-page.js`. Une fois par personne et par dix minutes, rien hors production. La boutique garde ses visites dans Achats.
⚠️ « Parties déjà jouées au moins » se juge À L'ENVOI : les comptes sont figés dans `lot.pour` (jamais envoyé au client). Atteindre
le seuil plus tard ne donne rien (Adem : « faut que ça reste exclusif »).
❄️ La météo « neige » est au fond de Noël : un flocon peint une fois puis recopié, la profondeur règle taille et vitesse.

**帰 Le mot d'accueil « Bon retour »** (11 déc. 2026) — même papier que le journal (`.jq.jq-retour`) :
idées, avatars, fonds d'écran à proposer, deux astuces, et « Proposer une idée » vers
`/signaler?type=suggestion` (la page présélectionne le type). Pour qui a déjà un `pseudo`, **une
fois par jour** (`sm-retour` = date locale), sur le hub. ⚠️ **Jamais le jour où le journal
s'ouvre** : ce jour-là compte comme vu, sinon fermer l'un ouvrait l'autre.
🌙 **Sombre par défaut** (`retourNuit`, `.jq-scene.nuit`), avec le **fond de Giyû** dans la feuille, voilé (vignette 400 px
sur téléphone ; banc `/prototypes/retour-perso`, pose F). `?retour` ou **Alt + Maj + B** force l'ouverture, `?retour=papier` montre la
version claire.
⏸️ **SUSPENDU depuis le 12 déc. 2026** (Adem) : il ne s'ouvre plus tout seul (`RETOUR_SUSPENDU` en tête
d'app.js). Tout le code reste ; `?retour` et Alt + Maj + B l'ouvrent encore.

## ⏳ Chargement, coupe et attente (21 déc. 2026)

**L'écran de chargement** (piste G du banc `/prototypes/ecran-chargement`) : au rechargement de l'accueil
ou en partie, un écran sombre (filigrane 漫, le S qui tombe en tampon avec une onde d'or, une jauge) couvre
la page qui se monte. ⚠️ **En ligne dans `home.html`** (`#sm-ec`, style dans `<head>`, div en tête de
`<body>`) : il doit être peint avant toute feuille et avant Vue. Logo à part, `logo-ec.webp` (19 Ko,
préchargé). Il part par `smFinChargement()`, appelée par app.js après `booting = false` (rendu, polices
bornées à 1,2 s, deux images) — **aucune durée minimale**, et un filet de 5 s. ⚠️ Arrivée par la coupe :
`transition-page.js` pose `sm-par-coupe` sur `<html>` et il ne paraît pas (deux chargements à la suite).

**La coupe de page** est « Encre & papier » (banc `/prototypes/transitions`, piste H) : deux bandes inclinées,
l'une sombre, l'autre papier à filet d'or, en **620 ms**, couverture pleine de 40 à 54 %. Bloc en fin de
`transition.css` (`sm-ep-ht` / `sm-ep-bs`). ⚠️ `FRAPPE_DUREE`/`FRAPPE_MILIEU` (app.js) et `DUREE`/`MILIEU`
(transition-page.js) valent 620/290 et vont ensemble.

**L'attente sur les boutons** (banc `/prototypes/chargement`, piste A « Points ») : Démarrer, Rejoindre et les
cartes de salon montrent trois points pendant l'aller-retour avec le serveur. ⚠️ **Seulement après 150 ms**
(une réponse rapide ne fait rien clignoter), libellé en `visibility: hidden` (le bouton garde sa taille), et la
réponse enchaîne aussitôt : l'effet ne retarde rien. `startAttente`, `joinAttente`, `joinParCarte` (data),
balisage `.sm-lb` / `.sm-pts` en fin de `home.css`.

## Le premier clic et la première coupe — ce qui se paie une seule fois

Les deux défauts avaient la même forme : **ça rate une ou deux fois, puis c'est parfait.**
C'est la signature d'un coût payé au premier usage, en plein geste.

**Le son.** `son.js` ouvrait l'`AudioContext` au premier clic, et le code l'assumait : « le
tout premier clic de la session est muet ». Il l'assumait pour une bonne raison —
`new AudioContext()` **bloque le fil principal** le temps que le système ouvre un périphérique
audio (mesuré : 588 ms sur une machine sans carte son), et ce blocage serait tombé sur le clic
qui lance la transition. Ça s'entendait quand même. Deux choses le règlent sans rien
sacrifier :
1. ⚠️ **On ouvre AVANT le clic.** Créer un contexte n'exige **aucun** geste — il naît
   seulement `suspended`, et c'est `resume()` qui en demande un. On l'ouvre donc au premier
   signe de vie (`pointermove`, `pointerdown`, `touchstart`, `keydown`, en capture et passifs,
   désarmés au premier qui passe), c'est-à-dire des secondes avant le premier clic sur un
   ordinateur.
2. ⚠️ **Et si le clic arrive quand même le premier** — c'est le cas sur téléphone, où
   `touchstart` et le clic sont le même geste — le son est **mis de côté** et rejoué dès que le
   contexte existe, une tâche plus tard. Au-delà de **400 ms** on l'abandonne : un clic qui
   sonne après coup s'entend comme un bug, pas comme un retard.
ℹ️ Plus un **coup de souffle à vide** (`chauffer`) à l'ouverture : le système n'alloue le flux
qu'au premier son, et le premier son *audible* ne paie plus ce réveil.
⚠️ **`pret(rejouer)` est le seul point d'entrée des sept sons**, et chacun lui passe de quoi se
rejouer. Un son **composé** (la frappe, la casse) se repasse **lui-même en entier**, jamais ses
morceaux : deux morceaux mis de côté l'un après l'autre, et le second écrase le premier.

**La coupe.** Elle était hachée à sa première ou deuxième exécution. Trois choses se créent la
toute première fois et jamais plus : deux calques plein écran découpés au `clip-path`, le flou
de l'éclair (`box-shadow` de 30 px sur 220 % de large) et le kanji de 11 rem en contour
(`-webkit-text-stroke`), dont le glyphe doit être tracé puis mis en cache. Tout cela tombe
pendant les 820 ms de l'animation — le seul moment où l'on regarde.
⚠️ **On la joue donc une fois À VIDE** (`prechauffer`, dans `transition-page.js`, chargé par
**toutes** les pages) : même balisage, mêmes animations, même durée, à **`opacity: 0.004`**.
Pas zéro — à zéro le navigateur a le droit de ne rien peindre, et le préchauffage ne
chaufferait rien.
⚠️ **Après `document.fonts.ready`**, et c'est la moitié du travail : la plaque du nom est en
Bebas Neue ; tramée dans la police de secours, la vraie coupe repaierait tout. Puis en temps
mort (`requestIdleCallback`), **jamais** si une coupe est déjà à l'écran (la moitié d'arrivée
joue au chargement), et `pointer-events: none` — le calque réel mange les clics exprès, celui-ci
ne doit toucher à rien.
⚠️ Et `will-change: transform` sur `.sm-moitie`, `.sm-eclair`, `.sm-carton` : **ça ne coûte
rien ici** parce que ces éléments n'existent dans la page que pendant les 820 ms de la coupe.
Sans, la promotion en calque se décide à la première image de l'animation, c'est-à-dire une
image en retard.

⚠️ **LA COUPE SONNE PARTOUT, ET PAS SEULEMENT SUR L'ACCUEIL.** `frapper()` dans app.js appelle
`Son.frappe()` depuis toujours — mais les liens du **pied de page** et les « Retour au jeu » des
pages légales ne passent pas par lui, ils passent par `transition-page.js`, qui ne sonnait pas.
Le même geste, la même image, le son d'un côté seulement : ça s'entend comme un bug du son, pas
comme un oubli de branchement. `partir()` appelle maintenant `sonner()`, sous `typeof` et dans un
`try` — `Son` est une liaison de script, pas une propriété de `window`.
ℹ️ Du coup **`son.js` est chargé partout où `transition-page.js` l'est** : rangs, boutique, et les
quatre pages légales, qui n'avaient d'ailleurs **ni l'un ni l'autre** — on quittait l'accueil sous
la lame et l'on tombait sur un écran nu, la moitié d'arrivée attendant un relais que personne ne
venait prendre.

## 🪟 Classement et rangs s'ouvrent DANS l'accueil (11 déc. 2026)

Demandé par Adem : la coupe vers /classement et /rangs restait hachée — deux moitiés jouées sur
deux documents, et le retour rechargeait tout l'accueil (Vue, socket, polices). Depuis, depuis
l'accueil, les deux pages s'ouvrent dans un **`<iframe class="sm-cadre">` plein écran** posé
sur la page (`ouvrirInterne` / `fermerInterne` / `brancherPagesInternes`, app.js, table
`PAGES_INTERNES`). La coupe est jouée EN ENTIER par `frapper`, qui tient la couverture tant
que le cadre charge.
· **Un cadre et non un portage** : les deux pages gardent leur feuille et leur script.
  Elles restent de vrais documents : tapées dans la barre, en favori ou rafraîchies, elles
  s'ouvrent seules comme avant.
· **L'adresse suit** (`pushState`) : Retour du navigateur referme (`popstate`), Avant rouvre.
  « Retour au jeu » fait un `history.back()` quand on vient de l'accueil.
· **La page dans le cadre ne navigue jamais** : `transition-page.js` détecte `DANS_CADRE`,
  n'y joue ni moitié d'arrivée ni préchauffage, et remonte chaque lien interne par
  `postMessage({ sm: 'aller' })`. L'accueil décide : `/` referme, classement/rangs
  échangent le cadre, le reste (règles, signaler…) est une vraie navigation.
· Les liens du pied de page (sans `@click`) passent par `window.smPageInterne`.
· ⚠️⚠️ **PRÉCHARGÉ EN TEMPS MORT, SUR LE HUB** (`prechargerPagesInternes`, 2,5 s après le
  chargement puis à chaque retour sur le hub). Mesuré : charger le classement coûte **une seule
  tâche de ~780 ms** (sa première mise en page) — et un cadre de même origine tourne sur le
  **même fil** que l'accueil. Chargé au survol, ce bloc tombait PENDANT la coupe : « fluide
  une fois sur sept ». Préchargé, l'ouverture ne coûte plus qu'une tâche de 57 ms. **Jamais en
  salon** : un gel de 800 ms en pleine manche serait pire. D'où le **cache de 30 s sur
  `/api/classement`** (server.js) : sans lui, chaque visiteur de l'accueil coûtait une requête.
· La couverture attend que la page soit **peinte** — son signal `smPagePrete` (transition-page.js),
  données comprises —, puis **deux images de plus**, pour que la première peinture tombe dessous.
· Une fois chargé, le cadre n'est **jamais rechargé** : rouvert après deux minutes
  (`CADRE_PERIME_MS`), le classement relit ses données (message `rafraichir`).
  Classement et rangs sont sortis des règles de spéculation.
⚠️ Le sélecteur CSS est lourd exprès (`html body iframe.sm-cadre`, transition.css) : une
règle de home.css le repassait en `position: relative` et le cadre tombait SOUS l'écran.

## « Déjà ouvert ailleurs » — le verrou d'onglet, et pourquoi il restait coincé

`initTabGuard` ouvre un `BroadcastChannel('shonenmaster')` : un onglet joue, les autres attendent,
parce que **le serveur n'accepte qu'une socket par joueur** et que deux onglets se feraient tomber
l'un l'autre en boucle.

⚠️⚠️ **SON DÉFAUT ÉTAIT D'ATTENDRE UN SIGNAL QUI PEUT NE JAMAIS VENIR.** L'onglet qui cédait ne
reprenait la main que sur un message `depart`, envoyé par l'autre dans son `pagehide`. Or cet
envoi n'arrive pas toujours — et sur téléphone, le cas courant n'est même pas un vrai second
onglet : **en changeant vite de page, le document qu'on quitte n'est pas encore démonté quand le
suivant s'annonce**, il répond « occupé » au nom d'un onglet qui n'existe déjà plus. Le nouveau
cédait, l'ancien mourait sans un mot, et personne ne reprenait jamais la place. Signalé le
30 nov. 2026, par Adem et par un de ses amis : « déjà ouvert ailleurs » avec **un seul onglet**,
qui **reste après rafraîchissement** — chaque rechargement rejouait la même course — et que seule
la fermeture de l'onglet guérissait, parce qu'elle seule détruisait l'autre document.

**`sonderOnglet()` renverse la charge de la preuve** : toutes les 2,5 s, l'onglet en retrait
redemande. Un document gelé (cache avant/arrière) ou mort ne répond pas, et la place se libère
d'elle-même. Deux **vrais** onglets se répondent : le comportement voulu ne bouge pas d'un pouce.
⚠️ **Deux rechargements au plus** (`sm-reprise` dans `sessionStorage`, qui doit justement survivre
au rechargement) : sans ce frein, la sonde pouvait devenir une boucle, chaque rechargement créant
un document de plus. Au troisième essai, on reprend la place sur place.
⚠️ Et un `pageshow` avec `persisted` **refait la poignée de main** : un document restauré du cache
avant/arrière n'a pas rejoué `initTabGuard`, il a déjà envoyé son `depart`, et sans ce rappel il
se croit actif et répond « occupé » à l'onglet qu'on regarde vraiment.

## 🛍️ La boutique — OUVERTE en production depuis le 18 déc. 2026 (1.7)

✅ **Ouverte par Adem le 18 déc. 2026**, avec le journal 1.7 : `boutiqueOuverte: true` par défaut
(app.js), et les gardes de production retirées de la route `/boutique` et de `/api/boutique/acheter`.
Seule **`/api/boutique/rendre-tout`** (le bouton de test « Tout rendre ») reste fermée en ligne.
La table `achats` (docs/achats.sql) existe en base. Ce qui suit décrit la fermeture d'avant —
c'est le montage à refaire si on devait la refermer.

Fermée le 30 nov. 2026 : pas prête pour de vrais joueurs. Elle reste entière en local.
Trois portes, et il faut les trois :
· les deux liens de l'accueil (bandeau et pied du panneau de profil) **restent affichés mais
  grisés** — ⚠️ ils ont d'abord été RETIRÉS (`v-if="estDev"`), et c'était l'erreur : le bandeau
  tombait à deux entrées et plus rien ne disait qu'une troisième existait. Grisés, ils annoncent
  ce qui vient, dans la même grammaire que « Prochain mode · Bientôt ».
  ⚠️⚠️ **CE QUI LES DÉSARME, C'EST L'ABSENCE DE `href`**, pas la classe grise : un `<a>` sans
  adresse n'est plus cliquable, ne prend plus le focus, et surtout `transition-page.js` — qui
  intercepte `a[href]` — ne le voit plus. Une classe seule aurait laissé le lien parfaitement
  fonctionnel sous une couleur pâle.
  ⚠️ `estDev` vaut **`false` par défaut** et ne passe à vrai qu'à la réponse de
  `/api/home-stats` : en production le lien n'est jamais actif, pas même le temps d'un
  aller-retour ;
· la route `/boutique`, qui **redirige** vers `/` — une garde de gabarit ne protège rien,
  l'adresse se tape et elle a déjà été partagée. Redirection et non 404 : la page a existé ;
· **`/api/boutique/acheter`, qui refuse en 403.** Cacher la page en laissant l'API ouverte, ce
  n'est pas désactiver la boutique — c'est la rendre invisible à ceux qui la cherchent et laisser
  dépenser des rubis à ceux qui savent où taper.
ℹ️ Dans le panneau, c'est **« BIENTÔT » qui prend la place du solde de rubis**, pas un nombre
éteint : la ligne a une valeur à droite, et y laisser un compte qu'on ne peut pas dépenser
l'aurait grisée sans jamais dire pourquoi.
⚠️ Le survol de la ligne grisée est neutralisé **en entier** (fond, couleur et le décalage de
0,25 rem) : sans ça elle se comportait exactement comme les lignes vivantes juste en dessous.

## Rush — le HUD de combat

L'écran de jeu suit la variante **« C · Combo »** de
`/prototypes/rush-prototypes.html` (le prototype vit hors du dépôt, chez Adem).
Lecture de gauche à droite : **classement · ampoules · carte · combo**.

⚠️ **TOUT LE HUD SE BRANCHE SUR `--palier`**, posé en style en ligne sur `.rush` par le
gabarit depuis le computed `rushPalier`. Une seule couleur à faire monter, et le chiffre, le
trait de coupe, le tampon et les lignes de vitesse suivent ensemble. Les paliers vivent dans
`RUSH_PALIERS` (tête d'app.js, nom + kanji + couleur) : rien à 0-4, Échauffé (5), Survolté (10),
En feu (15), Déchaîné (25), Inarrêtable (35), Implacable (45), Légendaire (55), Mythique (65),
Divin (75).

### 📜 La peau « Planche » (13 déc. 2026) — papier par défaut, nuit au choix

Retenue au banc `/prototypes/rush-papier`, couche en **fin de `home-rush.css`** (la supprimer rend la
Lame). Page de manga : cases d'équerre cernées d'encre, ombres franches, trame de points, kanji en
contour, lignes de vitesse **à l'encre** (`--encre` × `--lignes-a`, plus au palier). Tout part de six
variables (`--papier`, `--carte`, `--encre`, `--rouge`, `--doux`, `--ombre`) que `.rush.nuit` inverse.
· **Le thème** : `rushNuit` (data), bouton `.rush-theme` en haut à droite (à gauche du cadran sur
  téléphone), retenu sous `sm-rush-theme` — seul `'nuit'` y est lu.
· **Deux encres par palier** dans `RUSH_PALIERS` : `cj` (papier) et `cn` (nuit) ; `rushPalier.c` choisit.
  ⚠️ **KAMI à 100 (神)**, Divin passe à 天. Divin et Kami ne s'annoncent qu'une fois chacun par manche
  (`_divinVu` est devenu un masque de bits).
· **Chrono « Cadran »**, sans aucun chiffre : l'anneau se vide (`rushPartChrono`), rouge sur les 5 dernières
  secondes. **Ampoules à l'encre** à la place des talismans. Limite par portrait **incrustée** dans le bas
  de la case. Combo en Bangers cerné, ombre à la couleur du palier.
· La coupe, l'éclatement, la bannière (bande `min(71.875rem, 78vw)`, fondu à 28 %/72 %) et les sons ne
  changent pas. ⚠️ Tailles **en rem**, bordures comprises : le 2K grandit d'un bloc.

### ⚔️ La peau « La Lame » (8 déc. 2026)

Retenue au banc `/prototypes/rush-refonte` (piste C, `#C-5-2`), couche en **fin de
`home-rush.css`** — le placement est dans `@media (min-width: 601px)` seulement, pour ne pas
écraser la répartition téléphone écrite plus haut ; la peau téléphone dans `max-width: 600px`.
· **Chrono « Segments » en haut au centre** (bureau) : nombre de 50 px entre deux ailes
  segmentées de 10 px qui se vident (`--part` = `rushPartChrono`). Sur téléphone, le caisson
  d'avant reste en haut à droite.
· **Classement en rail à gauche**, plus large. Le clic l'assombrit fortement (`.replie`) ; un
  **œil dans une pilule**, centré au-dessus de la liste, dit qu'on peut le faire.
· **Jauge de 5 cases sous le combo** (`rushJauge`) : 1 réponse = 1 case pour les trois premiers
  paliers (écart de 5), puis 2 réponses = 1 case (écart de 10). Pleine au dernier palier.
· **Bannière de palier** (`annoncerPalierRush`, compteur `rush.banniere`) avec le son
  `Son.rushPalier(k)`. ⚠️ **Divin ne s'annonce qu'UNE fois par manche** (`_divinVu`) : on y
  retombe après chaque casse, et la bannière à chaque retour devenait du bruit.
· **Plus aucune inclinaison de carte** : la suivante arrivait droite puis se penchait pour
  rejoindre la précédente, ce qui se lisait comme un sursaut. Les transitions ne font plus que
  glisser.
· **Entrée « pop »** au départ (`rush.intro = 'pop'`, classe `.en-pop`), élément par élément :
  classement, chrono, jokers, combo, saisie, carte. Le son d'ouverture tombe à 820 ms.
· **Sons synthétisés** (`son.js`) : `rushFrappe` à chaque trouvaille (sifflement de lame +
  tintement + coup sourd) — ⚠️ **il ne monte PAS avec le combo**, demandé explicitement ;
  `rushTic` sur les cinq dernières secondes, plus fort sur les trois dernières.
ℹ️ **Le palier zéro n'a PAS de nom.** Le prototype y écrivait « Prêt » — retiré : une
étiquette qui annonce qu'il ne se passe rien tenait la place les trois quarts de la manche.
Et c'est **« COMBO »**, pas « HITS ».

⚠️ **LES EFFETS SONT DES COMPTEURS, PAS DES DRAPEAUX** (`rush.tranche`, `eclats`, `plus`,
`eclair`). Vue ne rejoue pas une animation CSS sur un nœud qu'il garde : il faut lui en donner
un neuf, d'où le `:key` sur un compteur qui s'incrémente. Un booléen ne rejouait rien à la
deuxième bonne réponse.
ℹ️ Et la coupe et l'éclatement **ne coexistent jamais** : insérer l'un déplace l'autre dans le
DOM, ce qui redémarre son animation. Vu en test en les déclenchant tous les deux.

**Sur une trouvaille** : la frappe du chiffre, un « +1 » qui s'envole, l'éclair blanc, un trait
en diagonale et la carte coupée en deux moitiés qui glissent pendant que la suivante arrive.
**Sur un raté** : la carte éclate en huit parts, l'écran encaisse, et **le chiffre dégringole
jusqu'à zéro en six pas** (`degringoler`), au rouge pendant la chute.
⚠️ **L'éclatement ne se joue que si `avantSerie > 0`** : passer un portrait qu'on ne
connaissait pas n'est pas une casse, et faire exploser l'écran pour ça punissait l'aveu
d'ignorance aussi fort que la perte d'une série de douze.

⚠️ **LE CHIFFRE AFFICHÉ EST `rush.afficheSerie`, PAS `rush.serie`.** Sur une casse, le serveur
envoie la série **déjà remise à zéro** dans le même message que le portrait suivant : sans ce
second compte, il n'y aurait rien à voir tomber. Le palier et l'intensité des lignes le lisent
aussi, pour que la couleur et la vitesse refroidissent avec lui. Une trouvaille le resynchronise
d'un coup, et un filet le recale après un joker ou le premier portrait.
ℹ️ **Six pas quel que soit le nombre** : de un en un, une casse à vingt aurait duré quatre fois
plus longtemps qu'une casse à cinq — or c'est la grosse série dont la chute doit être la plus
brutale, pas la plus longue à regarder.
ℹ️ **Un tampon « BREAK » a vécu sur le chiffre** (mode jeu de combat). Retiré le 30 nov. 2026 :
il recouvrait le compte au moment précis où l'on veut voir ce qu'on perd.

⚠️ **CASSER UNE SÉRIE A SON PROPRE SON, SYNTHÉTISÉ** — `Son.casse()` dans `src/script/son.js`,
appelé quand `avantSerie > 1`. Le Rush empruntait `wrong.mp3` à BombAnime : le même claquement
disait « mauvais personnage » là-bas et « tu viens de perdre douze portraits » ici, et le
second est bien plus grave. Trois couches — un souffle qui descend, un éclat de bruit aigu très
court, un coup grave décalé qui ferme.
⚠️ Les moitiés et les éclats portent **l'image en fond**, ils ne clonent pas la carte — un
clone emporterait le cartouche, le rail du minuteur et le filet. Et l'adresse vient de
`rush._dernierImg`, retenue AVANT le remplacement : à ce moment-là `rush.portrait` porte déjà
le suivant, et l'on tranchait le visage d'après.

⚠️ **LES LIGNES DE VITESSE SONT UN CANEVAS** (`lancerLignesRush`), lancé par
`lancerChronoRush` **et par chaque `rush-portrait`**, et **coupé par `arreterChronoRush`** avec
les minuteurs du HUD. Une boucle `requestAnimationFrame` oubliée tourne jusqu'au rechargement —
invisible, et elle réveille le processeur toutes les seize millisecondes. L'intensité est
**lissée** (5 % par image) : une série qui casse décélère au lieu de s'arrêter net, et c'est la
décélération qui se lit.
⚠️ **LA FONCTION EST IDEMPOTENTE, ET C'EST CE QUI FAIT QU'ELLES PARTENT DU TOUT.** Elle n'était
appelée qu'au départ du chrono, au `$nextTick` — or `.rush` n'existe que si `rush.portrait` est
posé : selon l'ordre d'arrivée de `rush-start` et du premier `rush-portrait`, le canevas pouvait
n'être pas encore dans la page, `querySelector` rendait `null`, et **le fond restait noir toute
la manche** sans rien pour le signaler. D'où le second appel, et la garde `if (rush._lignes)
return` qui le rend gratuit. ⚠️ La garde protège aussi `_intensite` : relancer la boucle la
remet à zéro, et le fond serait retombé au calme à **chaque bonne réponse**.

⚠️ **LE CLASSEMENT EN JEU MONTRE LA SÉRIE EN COURS, pas le record**, et il se **trie dessus**
(`rushClassementVif`, côté client). Montrer le meilleur de chacun pendant la manche, c'était
afficher la barre à battre avant la fin. Le serveur, lui, envoie toujours la liste triée sur le
record : c'est ce qu'il faut au classement FINAL, qui lit la même.

ℹ️ Le multiplicateur reste **en exposant sur le combo**, là où il était sur l'ancienne série.
L'onde qui l'accompagnait est partie : les paliers et les lignes de vitesse disent déjà la
montée, et deux effets de montée se marchaient dessus.

### Le combo vit DANS `.rush-scene`, pas à côté

⚠️ Le bloc était frère de `.rush-rang` et se posait en **`fixed`** à `top: 50%`, c'est-à-dire sur
le milieu de la **fenêtre** — et ce n'est pas celui de la carte. Le bloc en flux, c'est la scène
*plus* la saisie, centrées ensemble dans un rembourrage dissymétrique, ce qui remonte la carte
d'une cinquantaine de pixels au bureau et de soixante-quinze sur téléphone. Le chiffre pendait
donc sous elle. Il est maintenant **enfant de la scène** sur tous les écrans, hors du flux, en
`absolute` calé sur le **milieu de l'image** (`top: --cadre + --carte-h / 2`) :
· grand écran — `left: 100% + 8,6 rem − --cadre`, l'écart étant monté en deux fois depuis 3,6
  (au contact du filet, le chiffre et la carte se lisaient comme un seul bloc ; à six, séparés
  mais encore appariés). `100 %` est le bord droit de la scène, filet compris, d'où le `--cadre`
  retiré pour partir du bord de l'image comme à gauche ;
· téléphone — `left: 100%` et **large de toute la bande restante**
  (`50vw − carte/2 − cadre + --decal`) avec son contenu **centré dedans**. Aligné à gauche de
  cette bande, le chiffre paraissait collé à la carte.
ℹ️ Il est hors du flux parce que la scène est une **grille d'une seule case** où les deux
cartes se croisent : un enfant en flux y pousserait le portrait de côté.
⚠️ **ET ÇA SE VOYAIT BOUGER AU CHARGEMENT**, une ou deux images après l'affichage et au premier
chargement seulement. Le nombre est en **Bebas Neue** : tant que la police n'est pas là, le texte
de secours n'a pas la même hauteur, les rangées du bloc non plus, et le chiffre se replaçait d'un
coup à son arrivée. Calé sur la carte, le bloc peut changer de hauteur sans que le nombre bouge —
les deux rangées extrêmes sont en `1fr` et encaissent la différence à parts égales.

⚠️⚠️ **LES TROIS RANGÉES DU BLOC SONT ASSIGNÉES À LA MAIN** (`grid-row: 1 / 2 / 3`). Sans ça le
placement automatique remplit les rangées **dans l'ordre des enfants PRÉSENTS** : au palier zéro,
où la pastille n'est pas rendue du tout, le chiffre tombait en rangée 1 et la troisième restait
vide. Le nombre se retrouvait HAUT dans son bloc — d'une quarantaine de pixels —, et comme le
bloc est calé au pixel sur le portrait, c'est sur téléphone que ça s'est vu. Rangées fixes, la 1
reste vide et les deux `1fr` se répartissent à égalité.

### La répartition sur téléphone

À 390 px la largeur se partage en trois, et deux des trois cèdent :
· **les ampoules passent AU-DESSUS du portrait**, en rangée et plus petites (1,08 × 1,57 rem).
  ⚠️ Au-dessus et non en dessous, après essai des deux : sous la carte elles tombaient entre le
  portrait et le champ, c'est-à-dire en plein sur le chemin de l'œil quand on lit le visage puis
  qu'on tape — et à portée du pouce, qui vise le champ juste en dessous. Au-dessus, le haut de
  l'écran est vide entre le classement et le chrono ;
· **le portrait s'écarte de `--decal` (1,7 rem) vers la gauche**, en `position: relative` sur
  `.rush-scene` : il reste à sa place dans le flux et ses enfants en absolu — ampoules et combo —
  le suivent. La saisie le suit d'un sixième seulement (`right: 0.23rem`) : l'aligner franchement
  sur la carte l'aurait poussée sous le combo ;
· la carte, elle, ne cède rien : c'est elle qu'on doit reconnaître.
⚠️ **Le haut porte 0,75 rem de plus que le bas n'en a perdu** : avec `justify-content: center`,
un rembourrage ajouté d'un seul côté ne descend l'ensemble **que de sa moitié**. Douze pixels en
haut pour en descendre six.
⚠️ **`.rush` est en `overflow-x: hidden` ET `overflow-y: auto`.** Une seule valeur non visible
suffit à faire calculer l'autre en `auto` : avec `overflow-y` seul, le moindre débordement d'un
pixel sortait une barre de défilement horizontale en bas de l'écran.
ℹ️ Le combo s'est aussi posé un temps **sous le caisson du chrono** (5,4 rem), pour éviter que
« EN FEU » s'y lise « EU ». Il est revenu à côté de la carte dès que la place a été faite.

### 🖼️ La galerie de fin — « Voir les personnages »

Un bouton pleine largeur sur le podium, au-dessus de « Rejouer » et « Retour » (même
disposition et même raison que `.asc-fin-revoir` : ces deux-là **quittent** l'écran, celui-ci
ouvre un panneau par-dessus). Il montre **tous les portraits qui ont défilé devant CE joueur**,
avec leur nom, et un liseré par issue — vert trouvé, rouge raté, or joker.

⚠️ **ELLE EST PROPRE À CHAQUE JOUEUR, et ça n'est pas un raffinement.** Chacun avance dans la
séquence à son rythme : deux joueurs du même salon n'ont pas vu les mêmes visages ni le même
nombre. Elle part donc en boucle sur `rush.joueurs`, jamais par `diffuser`.
⚠️ **ELLE SE NOTE AVANT `rushMarquer`**, qui incrémente le curseur : après lui,
`sequence[etat.curseur]` désigne déjà le portrait **suivant**, et l'on enregistrerait le visage
d'après avec l'issue de celui d'avant. C'est le seul point du mécanisme qui ne se voit pas à
l'œil, et c'est celui que `npm run test:rush-galerie` surveille en premier.
⚠️ **Et depuis `rushAvancer`, pas depuis `rushMarquer`** : le Master partage le second — il
marque des points sans avoir ni socket ni séquence à lui.
⚠️ **Le nom est enfin écrit, l'image garde son jeton.** Pendant la manche, `rushPortrait`
n'envoie ni le nom du fichier ni l'anime (le premier disait la réponse en toutes lettres sous le
portrait à nommer) ; ici la manche est finie et c'est tout l'intérêt de l'écran. Mais l'adresse
reste `/pic/<jeton>` : c'est la seule que le serveur sert pour `rushpic`.
ℹ️ Plafond à **200 portraits** (`RUSH_VUS_MAX`) : marteler « passer » avance de cinq par seconde,
soit trois cents sur une minute, et au-delà c'est une liste que personne ne lit.
ℹ️ La galerie se vide au **départ** de la manche suivante, pas à la fin de celle-ci — on la relit
sur le podium, elle doit donc survivre à la fin.

⚠️ **Le liseré est un pseudo-élément PAR-DESSUS l'image, pas un `box-shadow: inset` sur la
boîte.** Une ombre intérieure se peint au-dessus du fond mais **sous le contenu** : le portrait,
qui remplit les cent pour cent, la recouvrait entièrement et les trente vignettes sortaient
toutes sans liseré. Vu au rendu, pas au calcul.

⚠️ **`npm run test:rush-galerie` COUPE LA LIMITE PAR PORTRAIT** (`set-limite 0`). À 8 s par
défaut, elle continuait de faire échouer une carte toutes les huit secondes pendant les
cinquante-cinq restantes : douze lignes au lieu de cinq. Ce n'était pas un défaut de la galerie,
mais un test dont le résultat dépendait de l'horloge.

## 🟪 Rush Pixel — le portrait en blocs (13 déc. 2026)

Réglage **Mode** du Rush, au-dessus de Contenu : *Normal* (le défaut) ou *Pixel*. Retenu au banc
`/prototypes-rush-contenus.html`. Le portrait est redessiné dans un canevas (`lancerPixelRush`,
app.js, relancé par un observateur sur `rush.portrait`) : blocs de **42 px** au départ, six crans de
×0,62, jamais sous 3, étalés sur la limite par portrait (10 s si elle est coupée).
· Il se combine avec tous les filtres (Pixel + Romance). ⚠️ **Pixel force les portraits** : « Sons »
  est grisé dans le tiroir, et `/admin/rush/set-rendu` repasse le contenu à portraits quand il le faut
  (`set-contenu` refuse les sons en Pixel).
· ⚠️ La coupe et l'éclatement jouent sur l'image **nette** : c'est la révélation, voulue.
· Champ `rendu` dans `etatNeuf`, `reglagesDuSalon`, `/game/state`, `rush-game-started`,
  `rush-reprise` et `reglagesDeLaPartie` (écrit dès le premier jour, sauf en sons).
· **Palmarès** : le filtre Contenu du Rush vaut *Portraits | Pixel | Openings*. Pixel n'est pas une
  valeur de `contenu` : c'est `second.conditions` (server.js) qui le traduit — `rendu = pixel` **et
  `filtre = overall`** (Adem : seul le filtre Tout compte). Portraits exclut le pixel en acceptant
  l'absence (les manches d'avant), et ne garde **lui aussi que le filtre Tout** (13 déc. 2026 : un 80 en
  Romance aurait écrasé un 50 en Tout ; 38 manches hors Tout sorties du palmarès, aucune n'était en tête).
· Le **Filtre** du Rush s'ouvre désormais en **liste**, avec le tiroir des séries de BombAnime
  (`filtresRushOuverts`, même placeur et même CSS `.v2-bserie`).

## 🎵 Rush Opening — le Rush, à l'oreille (11 déc. 2026)

Réglage **Contenu** du Rush : *Portraits* (le défaut, le Rush de toujours) ou *Openings*. Un
extrait se lance tout seul sur la **jaquette floutée** de la série, le flou se dissipe et la carte
pulse avec le son ; on tape l'anime. Retenu au banc `/prototypes/rush-opening`, réglage d'Adem :
pulsation, halo (l'égaliseur sur les deux côtés), lueur ; révélation « Éclat », pause de 900 ms.
Sous-réglage **Chansons** : OP, ED ou tout (OP par défaut). Il remplace l'axe Openings de Clash,
abandonné le même jour. Les deux jokers et le multiplicateur restent.

**Fichiers.** `server-rush-opening.js` (le moteur : le vivier, la correction, les suggestions,
le relais du son), `src/script/rush-opening-ecran.js` (la carte, les effets, les sons de
validation — chargé par `home.html`, `window.RushOpeningEcran`), section « RUSH OPENING » en fin
de `home-rush.css`. Données : `rush-opening.json`, **produit** par `npm run rush:opening` depuis
`rush-opening-choix.json` (les identifiants MAL de chansons choisis par Adem sur
`/prototypes/clash-openings-candidats`) et `clash-openings-releve.json`. ⚠️ À relancer après
chaque sélection. Le serveur lit le fichier **au démarrage**.

⚠️⚠️ **LE SON PASSE PAR LE SERVEUR, SOUS JETON, ET IL FAUT LES DEUX.** `/son/<jeton>` relaie
l'extrait Deezer en flux. Même origine, parce qu'un `AnalyserNode` branché sur un son d'une
autre origine rend du **silence** (l'égaliseur et la pulsation resteraient plats sans erreur).
Sous jeton, parce que l'identifiant Deezer dit la chanson. ⚠️ Le lien `preview` de Deezer
**expire** : on ne stocke que `deezerId`, le lien est redemandé et gardé 30 min, et un lien périmé
est redemandé une fois. La jaquette passe sous `/pic/<jeton>` (famille `animepic`, recensée).

⚠️ **LA RÉPONSE EST L'ŒUVRE, AU SENS DE `bomb-anilist.js`** : toutes les saisons, films et le
manga d'une série sont une seule œuvre. « snk », « Shingeki no Kyojin », « L'Attaque des Titans »
valident Attack on Titan ; « titan » seul non — la clé ne réécrit que le même titre, comme au
Manganime. Les **suggestions** (`rush-suggerer`, 5 au plus, préfixe puis contenu dès 4 lettres)
viennent des 1 500 œuvres les plus populaires d'AniList **plus** celles du vivier, une ligne par
œuvre — sinon proposer seulement les six séries jouables dirait la réponse. ⚠️ Cliquer une
suggestion (`rush-choix`) est une **réponse**, mais ⚠️ **fausse, elle ne casse RIEN** (Adem, 11 déc. 2026) : refusée (`rush-choix-faux`), le champ se vide et tremble. Comme au Rush des portraits, seuls la limite et « passer » cassent la série. Entrée choisit la
suggestion en surbrillance, et redevient le joker quand la liste est vide.
⚠️ **Sauf dans les 1,5 s qui suivent un nouvel extrait** (600 ms au Rush des portraits, `entreeRush`) : le nom tapé valide seul et vide le champ, et l'Entrée de réflexe brûlait un joker sur l'extrait SUIVANT, révélé aussitôt — « ça valide Oreimo mais ça affiche Black Clover » (Adem, 12 déc. 2026). Le bouton du joker reste libre.

⚠️ **LA RÉVÉLATION VOYAGE AVEC L'EXTRAIT SUIVANT** (`precedent` dans `rush-portrait`, avec son
`issue`) — jamais avant : le titre est la réponse. Elle est relevée **avant** `rushMarquer`, pour
la même raison que la galerie. Le client la joue, puis lance la chanson suivante après
`RushOpeningEcran.PAUSE` ; le son est téléchargé pendant ce temps.
⏱️ **Réglage « Timer son »** (12 déc. 2026) : le temps d'un extrait, **5 à 20 s, 15 par défaut**
(`rush.tempsSon`, route `/admin/rush/set-temps-son`), à la place du Timer perso quand le contenu
est Sons. ⚠️ La limite serveur vaut ce temps **plus** la pause de révélation (`rushLimite`).
⚠️ Les effets du portrait (coupe, éclatement, `rushFrappe`, `casse`) sont **éteints** en
openings : le module joue les siens, et deux sons par trouvaille se marchaient dessus.
⚠️ **Au premier extrait la carte n'est pas encore dans la page** au `$nextTick` (l'écran entre
après le départ) : `lireExtraitRush` réessaie image après image, une seconde au plus. Sans ça la
première chanson ne partait jamais, sans erreur.

**Palmarès** : un filtre **Contenu** (Portraits | Openings) sur l'onglet Records du Rush, avant la
durée — `CLASSEMENT_RECORDS.rush.second` (`valeurSeconde` / `filtreSecond`, server.js), qui sert aussi
`/api/classement/seaux` (`second`). Une série à l'oreille n'est pas le même exploit. ⚠️ `nulVaut:
'portraits'` : les parties d'avant le réglage n'ont pas de `contenu` et comptent en Portraits.
En Openings le libellé devient « Extraits trouvés d'affilée ».
`reglagesDeLaPartie` note `contenu` (et `opType` en openings).

⚠️ **DEEZER DÉPEND DU PAYS DU SERVEUR** (26 déc. 2026) : l'OP1 de Yu Yu Hakusho jouait en local et restait muet en
ligne. Six extraits absents aux États-Unis ont été remplacés ; vérifier `available_countries` (US) avant d'en ajouter un.
Un extrait sans lien est marqué `muette` et sort du tirage jusqu'au redémarrage.

ℹ️ **626 extraits (432 OP, 194 ED) sur 196 œuvres** depuis le 27 déc. 2026 (+100, page
`/prototypes/rush-opening-candidats` : `rush-opening-verif.json` dit le son vérifié, `doute: 'pays'` =
absent aux États-Unis). Le nom de la SAISON vaut réponse aussi (`w2`, `cleSaison` : Boruto, Tokyo Ghoul:re,
Nisemonogatari étaient refusés). Avant : **514 extraits sur 153 séries** (351 OP, 163 ED) depuis la troisième sélection d'Adem, le
12 déc. 2026 (516 retenus, deux hors jeu : One Piece « Crazy Rainbow » et Monster « Grain »).

🍎 **Le secours Apple (12 déc. 2026).** Deezer n'a pas tout le catalogue japonais (Lantis,
une partie d'Avex). Quand il n'a rien de SÛR, le relevé cherche sur le **magasin japonais
d'iTunes** (`chercherItunes`, titre `jp` d'abord) et note **`itunesId`** au lieu de `deezerId`.
Le serveur relaie l'un ou l'autre sous le même `/son/<jeton>` (`lienExtrait` : `lookup?id=` côté
Apple, AAC servi en `audio/mp4`) ; le client ne voit pas la différence. ⚠️ Un original iTunes
sûr passe AVANT un repli douteux de Deezer. ⚠️ Une entrée avec `corrige` et sans extrait est
retentée sur iTunes seul ; **`itunesNon: true`** note qu'iTunes aussi a été écouté et refusé.
⚠️ iTunes JP range l'artiste en japonais : ses trouvailles sortent toutes « artiste différent »
au relevé, et c'est cette liste qu'on écoute. Les labels de reprise (歌っちゃ王, クリスタルメロディー,
« オリジナルアーティスト ») sont dans `MAUVAIS`, qui teste désormais aussi l'ARTISTE.
⚠️ Les deux tombés n'existent ni sur Deezer ni sur iTunes en original. La recherche ne
respecte qu'une vingtaine de requêtes par minute, d'où 3 s d'attente par appel.

⚠️ **LE TIRAGE SE FAIT PAR SÉRIE** (`rushTirerOpenings`, 12 déc. 2026, « le juste milieu ») :
une série d'abord, pondérée par la **racine carrée** de son nombre de chansons, puis une de ses
chansons. Tirées chanson par chanson, Naruto sortait 1 OP sur 13 et 1 ED sur 6 ; désormais
~1 sur 48 en OP, et une série à une chanson ~1 sur 200.
⚠️ **La mémoire « déjà vu » est PAR SÉRIE** : une série recharge ses seules chansons quand elle
en a fait le tour. Avec la remise globale d'avant, chaque passage complet rejouait les 27 OP
de Naruto et la pondération s'annulait sur la durée.
⚠️ **Entre deux extraits du même anime : au moins 15 autres en OP, 8 en ED (61 séries
seulement), 15 en « tout »** (paramètre `ecart`, sur l'œuvre AniList). La mémoire
(`rush.recentes`, 40 au plus) vit dans le salon, parce que la séquence s'allonge par paquets et
que la charnière entre deux paquets échapperait sinon à la règle. L'écart ne cède que s'il
interdit toutes les séries du vivier. Les portraits gardent `rushTirer`, sans remise globale.

⚠️ **Le relevé (`npm run rush:opening`) REPREND ce qui est déjà relevé** : une chanson trouvée
n'est pas recherchée deux fois, et une correction à la main (`corrige`) n'est jamais écrasée. Il
**écarte aussi les doublons** : MAL liste parfois la même chanson en OP et en ED (« BLOODY
STREAM », OP2 de JoJo et ED de l'épisode 26), et on garde l'OP. Onze chansons ont été fixées à la
main (la recherche ne trouvait pas l'original — il fallait souvent le nom japonais de l'artiste).
Neuf **n'existent pas sur Deezer** hors karaokés et reprises — One Piece « Crazy Rainbow »,
« Fight Together », « Eternal Pose », Soul Eater « Resonance », Pokémon « OK! », le Requiem de
Golden Wind (seulement en anglais), Hey World, Grain… — et restent sans `deezerId` (avec un
`corrige`) — sept sont revenues par iTunes, voir le secours Apple plus haut.
⚠️ **Le piège de la 3ᵉ sélection : les karaokés japonais.** Le label 歌っちゃ王 publie chaque
anisong en dix tonalités (« -4Key(原曲歌手:…) ») et sort en tête de la recherche. `MAUVAIS` les
écarte (原曲歌手, カラオケ, ±nKey, guitare/演奏, orgel/オルゴール, lofi, slowed…), mais une reprise
sans mot-clé (un inconnu au titre exact) passe encore : la liste « artiste différent » du relevé
est celle qu'on écoute.
⚠️ **La page de sélection passe par la MÊME recherche que le jeu**
(`/prototypes/rush-opening/ecouter/:id`, qui appelle `trouver`, exportée par le relevé) : elle
jouait sa propre recherche et faisait entendre Flow « Hero » pour l'OP1 de Food Wars.

## Les jokers du Rush

ℹ️ Depuis la peau « La Lame » (8 déc. 2026), les ampoules sont dessinées en **talismans** (符,
`.rush-joker-fu`, découpe hexagonale, brûlure à l'usage). Le mot « ampoule » ci-dessous désigne
le même objet : place, nombre, règles et son n'ont pas bougé.

**Deux ampoules à gauche du portrait** sur grand écran — centrées sur l'image et non sur la
scène, qui porte en plus le cartouche —, **sous lui et en rangée sur téléphone**. Elles passent
un personnage **sans casser la série**.
ℹ️ Elles étaient à droite : c'est là que le combo s'est installé, et un chiffre de neuf rem
leur serait tombé dessus.
⚠️ Elles restent **`position: absolute`** dans les deux cas : en flux, elles allongeraient la
scène et pousseraient la saisie sous le clavier virtuel.
⌨️ **Entrée brûle une ampoule** (`.rush-astuce` sous le champ le rappelle). La touche ne
servait à rien dans ce mode — le nom se valide seul — et le joker demandait de lâcher le
clavier pour viser une cible de vingt-quatre pixels en pleine course contre la montre.
ℹ️ La touche du rappel est **sans cadre** : sous un champ qui n'a lui-même aucune bordure, ce
petit rectangle doré était le seul trait fermé du bas de l'écran et c'est lui qu'on voyait.
Réglage **Jokers**, oui par défaut ; sur *Non*, elles ne s'affichent pas du tout — pas une
ampoule grisée, rien. `RUSH_CONFIG.JOKERS` vaut 2, et il s'écrit à cet endroit seul : le
client reçoit le total du serveur (`jokersTotal`) pour dessiner ses douilles.

**Deux et pas trois.** La série est tout ce que le mode compte, et un joker est la seule
façon d'en garder une sans reconnaître. Trop nombreux, ils feraient du Rush un mode où l'on
esquive ce qu'on ne sait pas ; deux couvrent le coup de malchance, pas une stratégie.

⚠️ **Un joker n'incrémente NI `serie` NI `trouves`.** `serie` nourrit le multiplicateur :
l'avancer donnerait un cran gagné sans rien reconnaître. Et `trouves` départage le classement
à record égal — on y grimperait en esquivant, l'exact inverse de ce que le mode récompense.
Seul `curseur` bouge.

⚠️ **`rushAvancer` prend une ISSUE, plus un booléen** : `'trouve'`, `'rate'` ou `'joker'`.
Sur le fil, en revanche, `reussi` garde ses deux valeurs d'avant et vaut **`null`** pour un
joker — comme au tout premier portrait. Le client teste `=== true` et `=== false` : y faire
passer une troisième valeur aurait joué le son de l'échec sur un onglet pas encore rechargé.
C'est le champ `joker` qui porte le cas.

⚠️ **`jokers` et `jokersRestants` ne doivent JAMAIS porter le même nom.** Le premier est le
réglage (booléen), le second le compte de ce joueur. `rush-config` arrive par un
`Object.assign` côté client : un nom commun et le réglage écraserait le compte, rallumant les
deux ampoules sans que rien ne le dise.

⚠️ **La reprise renvoie le compte, sinon recharger la page les recharge.** `rush-get-state`
porte `jokersRestants` ; sans lui le client repartait de son défaut, et un F5 était la façon
la plus simple d'en avoir autant qu'on veut. `npm run test:rush-joker` le tient, avec le
refus du troisième et le fait que la manche suivante, elle, repart bien avec les deux.

⚠️ **Les ampoules vivent HORS de la transition de carte** (dans `.rush-scene`, pas dans
`.rush-carte`) et en `position: absolute` : dedans, elles partiraient à gauche avec le
portrait sortant à chaque changement — c'est-à-dire à chaque fois qu'on s'en sert. Et posées
dans le flux, elles pousseraient le portrait de côté. Mesuré : le cadre ne bouge pas d'un
pixel selon que le réglage est allumé ou non.

⚠️ Et elles sont centrées sur l'**IMAGE**, pas sur la carte : celle-ci porte en plus le
bandeau du bas (`--cartouche`), qui tirerait le centre d'une douzaine de pixels vers le bas —
elles paraîtraient mal calées sans qu'on sache dire pourquoi. D'où le calcul explicite,
`top: calc(var(--cadre) + var(--carte-h) / 2)`.

ℹ️ Le son est **`ascJoker`**, celui de l'ampoule d'Ascension — même dessin,
même son, même sens ; inventer une clef `rushJoker` l'aurait rendu muet, `playSound(undefined)`
sortant en silence.

⚠️ `classic` et `rivalry` sont **un seul mode pour le joueur**. Le réglage *Format* (Solo / Équipe)
bascule `lobbyMode` de l'un à l'autre en cours de salon (`POST /admin/set-teams`). Le badge de mode
affiche « Classique » dans les deux cas. C'est l'hôte qui attribue les camps (pastille sur chaque
joueur, ou *Mélanger*) ; un joueur ne choisit jamais le sien, et un nouvel arrivant tombe dans le
camp le moins fourni.

⚠️ **Le départage du mode Points n'a PAS de bonus de rapidité**, et il ne faut pas l'y ajouter.
`revealTiebreakerAnswers` (`server.js`) donne un forfait de 3 000 points à toute bonne réponse et
ne regarde ni `speedBonus` ni le plus rapide : deux joueurs qui trouvent restent **à égalité**, et
`checkTiebreakerWinner` relance une question. Le duel dure donc tant que les deux savent.

Avec les 500 points du bonus, le plus rapide passerait devant alors que les deux ont trouvé : le
départage se conclurait sur un **temps de réaction** dès la première question. Le mode Points
récompense la vitesse pendant la partie ; le départage, lui, tranche sur la connaissance.

⚠️ **Cinq camps, cinq couleurs, et la cinquième a demandé trois essais.** `--camp-5` est **violet**
(`#a855f7`). Les deux premiers essais disent pourquoi, et la leçon vaut pour toute couleur ajoutée
ici : **sur une pastille de 1,5 rem, seule la TEINTE sépare — la clarté ne rattrape pas.**

- *Rouge* `#ef4444` (0°) se confondait avec le **rose vif du camp C** (330°) : 30° d'écart.
- *Cyan* `#22d3ee` (187°) corrigeait ça mais tombait **entre le bleu de A** (217°, 30°) **et le
  vert de D** (142°, 45°). Le pari était que sa clarté le détacherait du bleu. Il n'a pas tenu, et
  les deux voisins ont été signalés à l'œil nu.

Palette finale, et le plus petit écart de teinte passe de 30° à **54°** : bleu 217° (A), doré 44°
(B), rose 330° (C), vert 142° (D), violet 271° (E). Le violet est le seul vrai creux qui restait.
⚠️ Son seul défaut, assumé : le **badge du mode Équipe** est un lavande voisin (`#a78bfa`) — mais
il vit dans l'en-tête et ne côtoie jamais une pastille de camp. Deux camps qu'on ne distingue pas
coûtent plus cher.

## Codanime

Codenames aux portraits. Grille de 5×5, deux camps, un espion par camp qui voit les couleurs
et des agents qui ne les voient pas. L'espion annonce **un mot et un nombre**, les agents
désignent les cartes. Moteur dans `server-codanime.js` — pur, éprouvable sans serveur — puis
son raccord au salon.

⚠️ **DEUX GESTES, ET LE SECOND EST PERSONNEL : marquer, puis engager.** Marquer une carte ne
coûte rien et se voit de tous — c'est la discussion. Pour la retourner, un agent clique **son
propre visage** posé au coin de la carte, et **un seul suffit**.

⚠️ **IL FAUT QUE CE SOIT SA MARQUE À LUI.** Cliquer le visage du voisin ne fait rien
(`peutEngager`, refus `marque-la-dabord`). C'est ce qui garde les deux gestes : sans cette
condition, engager redeviendrait un simple clic sur une carte et marquer ne servirait plus à
rien. C'est aussi ce qui donne un auteur à la ligne du journal.

⚠️ **IL N'Y A PLUS DE SEUIL DE VOIX, et `seuil()` n'existe plus.** Le mode a longtemps exigé
l'unanimité des agents présents, pour que personne ne subisse le choix de deux autres. Éprouvé
en vrai : l'accord se dit **à la voix** bien avant d'être cliqué, et le chrono descendait
pendant qu'on attendait le dernier clic. Trois choses sont parties avec la règle, et il ne faut
pas les faire revenir sans faire revenir la règle : les **agents en creux** (« on l'attend » —
on n'attend plus personne), le **second cran d'assombrissement** d'une carte marquée par tout le
camp, et le **compteur du Skip**, qui rend la main **au premier clic**.

👁️ **LE BADGE SPECTATEUR.** L'hôte le pose depuis la pastille d'un joueur, ou en le déposant
sur l'en-tête « Spectateur ». Un spectateur reçoit **la grille de l'espion** et ne peut rien
faire : marquer, engager et passer lui sont refusés. Trois points qui tiennent le reste :
- **il vit dans une liste à côté des camps** (`etat.spectateurs`), jamais dedans — rangs,
  podium et `recordFinishedGame` ne le voient donc nulle part, sans un filtre à écrire ;
- **le plafond du salon monte d'un par spectateur**, sinon badger quelqu'un voudrait dire
  jouer à sept ;
- **badger un espion promeut un de ses agents**, sinon le salon devient injouable en silence.

⚠️ Son étiquette « Vue spectateur » est **dans le pied, à la place du nom de la carte
survolée**, et ce n'est pas un rangement : il voit déjà les vingt-cinq camps, lui laisser les
noms par-dessus ne lui laisserait rien à chercher. L'étiquette occupe le créneau, donc la bande
des noms lui est retirée **par présence**. Le pied a une hauteur fixe et il porte alors une ligne
de plus : `.cod-pied.regarde` reprend 0,7 rem de retrait en haut — et la media query du téléphone
doit **reprendre ce sélecteur à deux classes**, sinon il l'emporte sur son `padding-top: 0`.

⚠️ **UNE ERREUR ARRÊTE LE TOUR, et les coups valent `n + 1`.** Le `+1` est le vieil usage de
Codenames : il paye les indices d'avant. `0` et `∞` donnent des coups **illimités** —
`Infinity` ne traverse pas JSON, les deux voyagent donc en **`-1`**, comme le nombre de
l'indice.

⚠️ **Le chrono couvre LE TOUR ENTIER**, et plus une carte, depuis le 29 nov. 2026 —
`DUREE_TOUR_DEFAUT` vaut **90 s** (`server-codanime.js`). Le champ `dureeTour` dit donc
enfin ce qu'il fait ; cette page a longtemps affirmé l'inverse (« par carte, 45 s »), et c'est
ce qui a fait passer `npm run test:reglages` au rouge sans que personne sache lequel des deux
avait tort. À l'échéance, le tour passe à l'adversaire.

⚠️ **Le piège (`piege`, oui par défaut)** est ce qui fait qu'un indice à 4 est un pari et non
un calcul. Éteint, le mode devient une course au score — plus doux pour un premier salon, et
c'est le seul usage qu'on lui connaisse.

**Ce qui voyage sur le fil.** L'agent ne reçoit **ni camp, ni nom, ni série** : sa grille est
fabriquée à part (`grillePourAgent`), et les portraits passent **sous jeton** (`/pic/<jeton>`)
comme ceux du Rush. ⚠️ Et `/game/state`, qui s'ouvre avec le **seul code du salon**, ne porte
pas la grille — il porte le réglage `piege`, qui n'est pas un secret. `npm run
test:codanime-salon` tient les deux.

⚠️ **Le rafraîchissement est POUSSÉ par le serveur**, pas demandé par le client.
`codanime-get-state` fait `players.get(socket.id)` : tant que le joueur n'est pas rebranché
sur sa socket neuve, elle rend `undefined` et sort en silence. Le serveur émet donc
`codanime-etat` depuis `register-authenticated`, juste après le rebranchement, là où il n'y a
plus de course.

**Sur téléphone, les deux rangs disparaissent** — deux colonnes de portraits ne laisseraient
que 44 px par carte. Tout ce qui vivait dans leur chapeau a donc un **jumeau dans un coin** :
le masque et « Skip » en haut à gauche (ils ne s'y croisent jamais, l'un demande
`jeSuisEspion` et l'autre son contraire), les camps et les annonces en haut à droite, chacun
ouvrant un panneau plein écran. ⚠️ Ces panneaux sont le **plateau lui-même** replié par le
CSS, jamais une seconde écriture des rangs dans le gabarit.

⚠️ **UNE CARTE VALIDÉE N'EFFACE QUE SA PROPRE MARQUE.** Le serveur faisait `etat.votes = {}`
à chaque révélation ET dans `ouvrirCoup` : l'équipe devait refaire ses marques après chaque
bonne carte, alors qu'un indice à quatre se marque en une fois et s'engage en quatre. Depuis
le 30 nov. 2026, la révélation fait `delete etat.votes[idx]` et `ouvrirCoup` ne vide plus rien.
**Seul `ouvrirTour` vide tout**, et c'est juste : la main change de camp.
ℹ️ Rien à craindre du premier coup d'un tour — `ouvrirTour` a déjà vidé, et l'on ne peut pas
marquer pendant la phase d'indice (`voter` exige `phase === 'vote'`).
`npm run test:codanime-marques` le garde — et ce test ÉCHOUE sur l'ancien code (vérifié :
« 0 marque sur la carte témoin »), ce qui est la seule chose qui prouve qu'il sert.

**« Revoir le plateau »**, sur le podium, rouvre les vingt-cinq cartes avec leur camp.
⚠️ **Le bouton avait été RETIRÉ**, au motif que « le plateau reste à l'écran deux secondes
après la dernière carte puis s'efface : on l'a déjà sous les yeux au bon moment, et un bouton
qui le rappelle au milieu du classement n'ajoute qu'un troisième choix là où il en faut deux ».
Il est revenu le 30 nov. 2026 : deux secondes suffisent à voir des couleurs, pas à RELIRE le
plateau — et il n'est plus un troisième choix, il a **sa propre ligne** au-dessus de la rangée,
comme « Revoir les étages » d'Ascension.

⚠️ **RIEN AUTOUR DU PLATEAU.** Il y a eu un titre, une légende des quatre camps, les noms sous
chaque carte et une pastille sur celles qui avaient été retournées : **tout est parti** le
30 nov. 2026. Ce qu'on vient revoir, c'est l'IMAGE que l'espion avait au départ, et chacun de
ces ajouts en éloignait. Reste la grille et une croix au coin de l'écran.
⚠️ **CE SONT LES VRAIES CARTES**, en `vue-espion` et **non en `revelee`** : les deux colorent,
mais `revelee` est l'état d'une carte qu'on vient de RETOURNER — son aplat est plus franc, et
les cartes prises écrasaient les autres. Ici on ne rejoue pas la partie, on remontre le
plateau du début, au même dosage pour les vingt-cinq. `.cod-grille` et `.cod-carte` sont
repris tels quels et seul `--cod-cote` change ; une seconde écriture du plateau aurait divergé
de la première au premier réglage de cadre.
⚠️ Les trois épaisseurs du cadre (`--cod-dehors`, `--cod-bande`, `--cod-filet`,
`--cod-coin-part`) ont **déménagé de `.cod` vers `:root`** pour ça : posées sur l'écran de jeu,
elles n'atteignaient pas le panneau et la carte y sortait en aplat de couleur, sans cadre. Ce
sont des mesures de la CARTE, pas de l'écran.
⚠️ Le nom vit **hors de la carte**, dans une case qui les empile. En absolu dedans, il se
calait sur la boîte de remplissage — et l'assassin a une bordure une fois et demie plus
épaisse : son nom tombait dans son anneau (2 px d'écart contre 5 ailleurs).
ℹ️ Rien à demander au serveur : `codanime-fin` envoie déjà `grille` dévoilée, et le panneau la
lit dans `gameEndData` (donc dans `winnerScreenData`, donc elle survit à un rafraîchissement).
Avec le réglage **Noms à non**, les noms n'existent pas même à la fin — le panneau le dit.

Suites : `npm run test:codanime` (le moteur seul — unanimité, `coupsPour`, `indiceValide`,
vote qui se déplace) et `npm run test:codanime-salon` (de bout en bout : rôles tenus côté
serveur, chaîne `n+1`, 0 et ∞, Skip, assassin et sa pause, rafraîchissement, et ce que la
partie laisse en base). Prototypes sous `/prototypes/codanime-*`.

🎴 **COLLECT EST RETIRÉ DES MODES depuis le 9 déc. 2026** (Adem : « je veux que des jeux
excellents dans mon site à partir de maintenant »). Sa carte n'est plus dans `modes[]` (l'entrée
est gardée en commentaire), sa fiche a quitté `/regles` (« Six modes »), son onglet a quitté le
classement — ses parties restent comptées dans « Tous ». ⚠️ **La route est refusée en
production** dans `/admin/toggle-game` : `MODES_CONNUS` l'accepte toujours, et une carte cachée
devant une route ouverte, c'est le défaut de la boutique. Hors production il s'ouvre encore, pour
`test:collect-salon`. **Tout le code reste** (server-collect.js, l'écran, les données) : le
rouvrir, c'est remettre l'entrée et lever la garde. Ce qui suit sur Collect décrit le mode tel
qu'il était.

🗼 **ASCENSION EST MASQUÉE depuis le 10 déc. 2026**, sa refonte finie (`ascension-ecran.js`).
Adem : le concept est bon, mais il ne se classe pas parmi les expériences multijoueur
excellentes. Même traitement que Collect : l'entrée de `modes[]` est en commentaire, pas de
fiche sur `/regles` (« Cinq modes »), pas d'onglet au classement, et `/admin/toggle-game`
refuse en production (hors production la route s'ouvre encore, pour les suites `test:tour*`).
La rouvrir, c'est remettre l'entrée, lever la garde, et réécrire la fiche de `/regles`
(l'ancienne, dans git, décrit l'écran d'avant).

Modes retirés en v2 (code en git sur le tag `v1-final`) : Trace (survie) et Poll.
⚠️ Collect et Ascension y figuraient aussi — ils sont **revenus** depuis et se jouent.
Ascension est documenté dans docs/ASCENSION.md et conservé sur la branche `archive/ascension`.

## ⚔️ Clash — Marathon et Survie

Deux cartes, un seul chiffre les sépare. Moteur dans `server-clash.js` (pur, éprouvable sans
serveur), puis son raccord au salon.

### ⚔️ OUVERT À TOUS AVEC LA 1.4 (10 déc. 2026)

**Clash est en production, sans code.** Dans `modes[]` il ne porte plus ni `soon`, ni `annonce`,
ni `code` — seulement **`nouveau`**, repris à Dive : c'est lui qui occupe la vedette de l'accueil
(papier fendu en deux tons, deux lames qui se croisent, `.pv-vedette.v-clash` dans
`home-accueil.css`). La garde `CLASH_CODE` de `/admin/toggle-game` est **retirée** ; `/regles`
a sa fiche (Marathon et Survie, « Six modes ») et le classement son onglet. ⚠️ `CLASH_CODE`
n'a donc plus aucun rôle : ne pas la poser.
La partie qui suit raconte l'accès anticipé et décrit le mécanisme du code d'accès, qui reste
côté client sans porteur — **la garde serveur, elle, est à réécrire** si un mode resservait de
ce montage (six lignes, dans le commit `9834a84`).

### 🔒 L'accès anticipé — ouvert puis REFERMÉ le même jour (8 déc. 2026)

⚠️⚠️ **(HISTORIQUE — voir la 1.4 juste au-dessus.) CLASH N'ÉTAIT PAS EN PRODUCTION, ET IL FAUT
CONNAÎTRE LES DEUX MOITIÉS DE LA JOURNÉE SOUS PEINE DE REFAIRE LE TOUR.** Le matin, Adem : « mets Clash en production dispo mais pour jouer faut
ouvrir un salon faudra rentrer le code ». Fait, déployé. L'après-midi : « enlève Clash de
production, c'est pas prêt ». La carte est de nouveau grisée en ligne (`soon: !EN_LOCAL`), sa fiche
de `/regles` est redevenue un « bientôt », et `CLASH_CODE` n'a plus de raison d'être posée.

⚠️ **TOUT LE MÉCANISME RESTE EN PLACE, ET IL NE FAUT PAS LE DÉFAIRE** — c'est ce que la section
décrit. Rien n'y est écrit « si le mode vaut clash » : le drapeau est `currentMode.code`, le champ
est `.sm-mcode`, la donnée est `clashCode`, la porte est dans `/admin/toggle-game`. Ils n'ont plus
de porteur, exactement comme la classe `.bientot` de `/regles` : c'est la **forme d'un mode
entrouvert**, elle resservira telle quelle. **Rouvrir Clash, c'est remettre `code: !EN_LOCAL` dans
`modes[]` et poser `CLASH_CODE` sur Heroku, rien d'autre** ; la fiche de `/regles`, elle, se reprend
telle quelle dans le commit `9834a84`.

⚠️ **ET LA GARDE SERVEUR RESTE ARMÉE, MÊME SANS PORTEUR.** `MODES_CONNUS` accepte `clash` depuis
toujours : sans la garde, la route serait ouverte en production pendant que la carte est grisée —
c'est le défaut de la boutique, « invisible à ceux qui la cherchent, ouverte à ceux qui savent où
taper ». Sans la variable elle refuse, donc le mode est fermé par défaut : c'est le bon sens de
l'erreur.

Ce qui suit décrit le mécanisme tel qu'il existe, prêt à resservir.

La carte se clique, la fiche se lit, la partie se joue — **seule l'ouverture d'un salon demande un
code**, qu'on donne en chat de stream.

⚠️⚠️ **LE CODE VIT DANS L'ENVIRONNEMENT (`CLASH_CODE`), ET C'EST LA SEULE RAISON POUR LAQUELLE
IL LUI FAUT UNE VARIABLE : le dépôt est PUBLIC sur GitHub.** Écrit en dur dans `server.js` ou
`app.js`, il se lirait sur la page du projet et n'ouvrirait plus rien à personne. Ce n'est pas un
secret de sécurité — c'est un code qu'on lit à voix haute.
⚠️ **Sans la variable, on REFUSE.** Oubliée au déploiement, un repli silencieux ouvrirait le mode
à tout le monde, c'est-à-dire l'inverse exact de ce qui est demandé. Même sens que
`PANEL_ADMIN_CODE`. **À poser sur Heroku, sinon Clash reste fermé en ligne.**

⚠️ **LA GARDE EST DANS `/admin/toggle-game`, PAS DANS LA PAGE**, et elle vient **avant
`creerRoom()`** — un refus ne doit pas laisser de salon fantôme. C'est la leçon de la boutique :
« cacher la page en laissant l'API ouverte, ce n'est pas désactiver la boutique ». Le champ
d'app.js ne fait qu'éviter un aller-retour pour un champ vide ; `MODES_CONNUS` accepte `clash`
depuis toujours, donc **la route était déjà ouverte en production** quand le mode n'était que
`soon`. L'échec est **ralenti de 600 ms**, comme le portail du panneau.

ℹ️ **Hors production le code n'est pas demandé** (`NODE_ENV === 'production'` dans la garde,
`code: !EN_LOCAL` côté carte) : `test:clash-salon` ouvre ses salons sans lui, et une suite n'a pas
à dépendre d'un secret pour faire son métier. Même montage que `soon: !EN_LOCAL`.

**Ce que ça change dans `modes[]` (app.js) :**
- `soon` tombe — la carte n'est plus grisée, le badge affiche `kind` (« Solo ») et « Créer un
  salon » se clique. ⚠️ `nbModes` passe donc de 7 à 8, et `/regles` de « Sept modes » à « Huit ».
- **`annonce: true` RESTE** : sans le code, le mode est toujours à venir pour le public. Dive
  porte `nouveau`, donc la bannière de l'accueil reste sur Dive ; `annonce` est ce qui prendra la
  relève. **Le jour de la vraie sortie, on retire `annonce`, `code` et la garde du serveur.**
- **`desc` devient inconditionnelle** : personne ne tape un code pour un mode dont il ne peut pas
  lire la règle.
- Nouveau champ de données **`clashCode`**, ⚠️ **jamais retenu** (ni `localStorage`, ni cookie) :
  un code de stream change, et un code périmé repris tout seul donnerait un refus inexplicable.

**Le champ (`.sm-mcode`, home.html + home.css).** `v-if` et pas `v-show` — un champ caché reste
dans le formulaire, prend le focus au Tab et se fait garnir par le navigateur. Ni `maxlength` ni
`autocapitalize`, contrairement au code de salon à quatre lettres : celui-ci porte des minuscules
et des symboles. Et `type="text"`, pas `password` : il se lit à voix haute, le masquer n'empêche
que d'en vérifier la frappe. ⚠️ Son `margin-top` est **négatif** — `.sm-faits` ferme sur une marge
prévue pour toucher le bouton, le champ la reprend au lieu de l'additionner ; les deux valeurs
(bureau et téléphone) sont mesurées pour donner le même jour de 14 px.

⚠️ **TROUVÉ EN RENDANT : le message d'erreur passait SOUS le bouton.** `.sm-lancer` est en
`position: relative`, donc il se peint au-dessus d'un frère statique qui le suit : la lueur de son
`box-shadow` (décalée de 14 px vers le bas) recouvrait la moitié haute des lettres. Il faut **les
deux** — `margin-top` pour sortir de la lueur et `position: relative` pour repasser devant
(`.sm-lancer + .v2-action-error`). Le défaut existait depuis toujours ; l'erreur ne s'affichait
qu'au refus du serveur, c'est-à-dire presque jamais. Le code d'accès en fait un chemin ordinaire.

ℹ️ Sur `/regles`, Clash a enfin **sa fiche** et l'en-tête dit « accès anticipé » au lieu de
« bientôt ». La classe `.bientot` n'a plus aucun porteur et **reste quand même** : c'est la mise en
forme d'un mode annoncé mais pas ouvert, le prochain la reprendra.

### 🎯 Les thèmes — un fichier, un nombre, un dossier d'images

`THEMES` en tête de `server-clash.js`. **Tout le reste du mode ne connaît que `valeur`** : le
tirage, la bande d'écart, la montée, les sous-modes, la mémoire des vus. Ajouter un axe ne
demande donc qu'une entrée dans cette table — et une ligne dans six endroits de raccord, listés
plus bas.

| thème | nom UI | ce qu'on compare | données | images |
|---|---|---|---|---|
| `fans` | Popularité | favoris MyAnimeList | `clash-favoris.json` — **1 573 personnages sur 294 séries (+138 choisis par Adem le 11 déc. 2026 sur `/prototypes-clash-persos.html`)** | `src/img/rushpic/` |
| `episodes` | Épisodes | épisodes de **toute la franchise** | `clash-episodes.json` — **223 séries**, de 6 à 1 234 épisodes | `src/img/animepic/` |
| `tomes` | Tomes | tomes du **manga** d'origine | `clash-tomes.json` — **245 mangas**, de 3 à 145 tomes | `src/img/mangapic/` (couvertures AniList) |

📚 **L'axe Tomes** (11 déc. 2026) — seuls les animes tirés d'un MANGA (source AniList), une entrée par manga
(Dragon Ball et Z, les deux HxH, les deux FMA fondus). `npm run clash:tomes` régénère la page de relecture
`/prototypes/clash-tomes`. Relevé en deux temps : `scripts/clash-tomes.js` (AniList fait le lien anime → manga,
⚠️ `related_manga` de l'API MAL revient vide) puis `scripts/clash-tomes-finir.js` (MAL pour les finis,
**MangaUpdates pour les 46 en cours** — MAL leur met 0 —, et les couvertures). ⚠️ La recherche MangaUpdates peut
tomber sur la mauvaise œuvre : Yuru Camp sortait à 3 (« Yuru Yuru »), corrigé à la main (`corrige`). ⚠️ Un manga
en cours BOUGE : son compte est celui du relevé. GT reste hors axe (anime original). **+65 mangas choisis par Adem** sur `/prototypes/clash-tomes-candidats` (`scripts/clash-tomes-candidats.js`), poids = lecteurs MAL du manga × 9 (rapport médian anime/manga). ⚠️ **JoJo est découpé PAR PARTIE** (Phantom Blood 5, Battle Tendency 7… JoJolion 27) : l entrée « toutes parties » (138) ferait doublon. Les mangas en pause (Vagabond, Dragon Ball Super, Berserk) prennent leur dernier tome paru.
Sur `/admin`, une partie de Clash porte désormais **Marathon · N / Survie** à côté de son étiquette.

⚠️⚠️ **`valeur` ET `poids` SONT DEUX CHOSES, et les confondre casse le tirage en silence.**
`valeur` est ce qu'on COMPARE ; `poids` est ce qui ORDONNE le vivier, c'est-à-dire la notoriété
— `PART_PREMIER` borne le premier tiré au haut de ce classement pour éviter deux inconnus face
à face. Sur `fans` les deux sont le **même champ**, ce qui a longtemps rendu la distinction
invisible. Sur `episodes` elles divergent : trier par nombre d'épisodes ferait partir **tous**
les duels sur des séries-fleuves, alors que « connu » se mesure en **membres MAL**.
`npm run test:clash` l'exige explicitement (« `poids` et `valeur` DIVERGENT vraiment »).

⚠️ **`img` porte le CHEMIN COMPLET**, pas le seul nom de fichier. Le client préfixait
`/rushpic/` en dur dans `clashCarte` **et** `clashFond` ; avec deux dossiers il aurait fallu y
recopier la règle du serveur, donc deux vérités à tenir d'accord.

⚠️ **Le champ de la carte s'appelle `soustitre`, plus `anime`.** Sur l'axe des séries, la ligne
sous le nom porte **l'ANNÉE** — « la série » d'une série n'aurait rien dit de plus que son
titre. Le champ est nommé par sa PLACE à l'écran, pas par ce qu'il contenait du temps où il n'y
avait qu'un axe.

⚠️ **L'`id` des séries se FABRIQUE depuis leur nom** (`identifiant()`), exactement comme le nom
de la jaquette : `clash-episodes.json` n'en porte pas. Il sert à `vus`, donc il doit être stable
d'un duel à l'autre — surtout pas un indice de tableau. C'est le seul endroit du mode où une
carte peut sortir **sans image** sans qu'aucune assertion ne s'en plaigne : le duel se joue, on
ne voit rien. `npm run test:clash` vérifie donc que chaque jaquette **existe sur le disque**, et
`test:clash-salon` qu'elle **se télécharge vraiment** (le premier ne dit rien du montage
express, qui est ce qui sert `/animepic/`).

⚠️ **`unite` (le mot sous le nombre) VIENT DU SERVEUR**, par `clash-game-started` **et** par
`clash-reprise`. Il était écrit en dur dans le gabarit (« favoris ») : les épisodes sortaient
donc sous le mot du premier axe, un nombre juste avec la mauvaise légende. Et il faut les deux
messages — celui qui rafraîchit en pleine partie n'a pas reçu le premier.

⚠️ **LES FILTRES SONT PAR THÈME** (`FILTRES.fans.protagonistes`, plus `FILTRES.protagonistes`).
« Protagonistes » n'a aucun sens sur des séries. Deux conséquences qui se tiennent :
`/admin/clash/set-filtre` vérifie contre les filtres **du thème en cours**, et
**`/admin/clash/set-theme` REMET le filtre à « tout »**. Sans ce second point, un salon posé sur
« Protagonistes » qui bascule sur les épisodes garderait un filtre que le tirage ignore
(`vivierDe` retombe sur « tout ») pendant que le tiroir l'affiche encore actif — un mensonge à
l'écran, pire qu'une panne.

### 🎯🔍 « Thème » puis « Sous-thème » — deux lignes, et l'aller-retour qui y a mené

⚠️⚠️ **LES DEUX RÉGLAGES ONT ÉTÉ FONDUS EN UNE LIGNE PUIS RESÉPARÉS LE MÊME JOUR**
(7 déc. 2026), et il faut connaître les deux moitiés sous peine de refaire le tour.
D'abord fondus : « jaime pas avoir 2 parametres pour ca » (Adem), parce qu'en deux
réglages **libres** on pouvait LIRE à l'écran « Thème : Épisodes » au-dessus de
« Filtre : Protagonistes » — un état que le tirage ignore (`vivierDe` retombe sur
« tout »), donc un mensonge à l'écran. La ligne unique proposait les combinaisons
réelles. Puis reséparés, à la demande d'Adem : « faisons un sous parametres "sous
theme" qui saffichera selon le theme ».

⚠️ **CE QUI REND LE RETOUR TENABLE, C'EST QUE LA SECONDE LIGNE EST DÉPENDANTE.** Elle ne
propose **que** les filtres de l'axe en cours (`clashSousThemes`, lu dans `clash.themes`),
et changer d'axe repose le sous-thème sur son défaut — à l'écran comme côté serveur,
puisque `set-theme` remet le filtre à « tout ». L'état impossible ne revient donc pas.
Mesuré en rendant : poser « Protagonistes » puis basculer sur « Épisodes » rend
« Anime », et le salon dit bien `filtre=tout`.
⚠️ **On lit dans `clash.themes`, pas dans `clash.filtres`.** Les deux arrivent du serveur,
mais `filtres` est « ceux de l'axe en cours » : entre le clic sur un axe et la diffusion
qui suit, il porte encore ceux de l'axe d'avant et la ligne clignoterait.
⚠️ Et l'ordre des deux routes compte toujours : `set-theme` d'abord, `set-filtre` ensuite,
**jamais l'inverse** — le premier remet le filtre à « tout », donc il effacerait le second.
ℹ️ **Pas de compte sous les options** (Adem, même jour) : le nombre de têtes ne se décide
pas depuis le tiroir.
⚠️ **La ligne ne paraît qu'à partir de DEUX choix** (Adem, 11 déc. 2026 — revirement : elle restait
affichée à un seul choix, Épisodes et Tomes n'ayant que « Anime » / « Manga »). Seul Popularité la montre.
ℹ️ **Aucune bulle d'info sur « Thème » ni sur « Chrono »** depuis le 10 déc. 2026 (Adem). Celle
de « Thème » rappelait que seul Marathon ∞ en Popularité · Tout compte au classement.

🏷️ **« Popularité » À L'ÉCRAN, `fans` DANS LE CODE** (Adem, 7 déc. 2026 — « change fans par
favoris aussi en parametre », puis « ah nn par popularité plutot »). ⚠️ **L'identifiant ne
bouge pas**, et ce n'est pas de la paresse : il est écrit en base dans les `reglages` de
chaque partie jouée, et `CLASSEMENT_RECORDS.clash.filtres` compare `reglages->>theme` à
`'fans'`. Le renommer sortirait du palmarès toutes les parties d'avant, définitivement —
c'est exactement le prix décrit deux sections plus bas. Même raison pour `FILTRES.episodes`,
dont le `tout` s'affiche « Anime » en gardant son id. **Trois endroits portent le nom
d'affichage** : `THEMES.fans.nom` (server-clash.js), le repli de `clashNomDuTheme` (app.js)
et `THEMES_CLASH` (admin.html).

⚠️⚠️ **ET LE TIROIR SE REMPLISSAIT MAL — DEUX FOIS, ET LE SECOND TROU ÉTAIT PLUS LARGE.**
Les listes ne partent que par `clash-config`, émis par les seules routes `set-*`, et par
`reglagesDuSalon`, que seule la **réponse HTTP** à `toggle-game` porte. Deux arrivées n'ont
donc ni l'une ni l'autre, et la ligne « Thème » s'affiche **avec sa valeur et sans un seul
bouton** — on ne peut même pas s'en sortir en cliquant, puisqu'il n'y a rien à cliquer.
1. **Le rafraîchissement.** Réparé par `register-authenticated`, qui rediffuse comme il
   repousse `codanime-etat` : le joueur vient d'être rebranché sur sa socket neuve, donc
   pas de course.
2. ⚠️ **L'ARRIVÉE PAR LE LIEN DE SALON `/XXXX`**, trouvée au rendu le 7 déc. 2026 et
   **non couverte par le point 1** : ce rattrapage vit DANS la boucle de remap, donc il ne
   part que pour qui avait déjà une entrée sous une autre socket. L'hôte qui ouvre son
   salon puis y entre par son propre lien n'a rien à remapper. Réparé dans **`join-lobby`**,
   qui est le point de passage unique de toutes les arrivées — hôte ou joueur, par le lien
   ou par le code.

Les deux ont été trouvés **en RENDANT la page**, jamais à la lecture : aucun test ne regarde
ce que le tiroir a dans ses boutons.

ℹ️ **Les six points de raccord** d'un axe ajouté, qu'aucun test ne rappelle tout seul :
`reglagesDuSalon` (l'ouverture du salon), `reglagesDeLaPartie` (**le jour même**, voir plus bas),
`/game/state`, `diffuserReglagesClash`, les deux lignes du tiroir dans `home.html`, et
`THEMES_CLASH` dans `src/html/admin.html`. `npm run test:reglages` tient le premier et le
quatrième.

⚠️ **Les tailles de personnages et les vues d'openings ont été ÉCARTÉES faute de source**, ce
n'est pas un chantier en attente : `Character.height` d'AniList est vide pour les 50 persos les
plus aimés, et aucune règle automatique ne choisit la bonne vidéo YouTube d'un opening. Voir la
mémoire du projet (`duel-de-musiques-les-sources`).

### 🏁 Marathon et Survie (10 déc. 2026)

⚠️⚠️ **CE QUI SUIT REMPLACE « LES TROIS DÉCISIONS DU MODE SANS FIN »** (6 déc. 2026 : pas de
podium, quitter c'est finir, aucun crédit). Adem a tranché le 10 déc. : **deux modes**, réglage
**Mode** du tiroir. Il n'y a PAS de troisième mode « sans fin » : c'est Marathon à `nbDuels = 0`.

- **Marathon** — **Duels** ∞ / 20 / 30 / 40 / 50 (∞ par défaut). ⚠️ **L'Arène n'est plus un réglage**
  (Adem, 10 déc. 2026) : c'est le NOMBRE DE DUELS qui décide (`enCommun`). **À N duels, en commun**
  — tout le salon répond au même duel, avec « Votes 3/8 » en haut ; chacun à son rythme, qui
  finissait d'abord attendait les autres. **À l'infini, chacun à son rythme** — pas de fin, donc
  personne à attendre. `/admin/clash/reglage` n'accepte la clef `communs` que HORS production.
  ⚠️ **Au 2ᵉ joueur, le salon passe tout seul en SURVIE** (`clashAjusterDuels`, dans `join-lobby` ;
  il passait le Marathon à 30) — sauf si l'hôte a déjà touché au mode ou aux duels (`modeTouche`), et
  jamais de retour en arrière. Classement : plus longue série, puis total
  de bonnes réponses, puis temps cumulé. En ∞, **« Terminer »** (hôte seul) ouvre le podium.
- **Survie** — toujours en commun, sans fin. **Un seul choix**, pas de changement de camp.
  **Vies** 1 / 2 / 3 (2 par défaut depuis le 10 déc. 2026). **Mouvement** (oui par défaut, 13 déc. 2026 — remplace « Avatars », dont les jetons
  anonymes ne servaient à rien) : éteint, personne ne bouge pendant le duel et AUCUN `clash-vote` ne part ; le verdict porte tous les camps et `ruee: true`, et toute la horde s élance d un coup (`ClashFoule.ruer`). ⚠️ **Les votes en direct se cachent après le 50ᵉ duel**
  (`VOTES_EN_DIRECT_JUSQUA`). ⚠️ **Si tous les survivants se trompent, personne ne perd** (la
  « grâce ») — sinon une manche pouvait finir sans vainqueur sur un duel trop dur. Quitter,
  c'est être éliminé. Le dernier en lice gagne.
  ⚠️ **En Survie, Chrono, Nouvelles cartes et Montée valent toujours OUI** et le tiroir ne les montre
  pas (Adem, 10 déc. 2026) : `avecChrono`, `sousModeDe`, `avecMontee` dans server-clash.js. Le champ
  garde sa valeur pour le retour au Marathon.
- **Communs aux deux** : chrono de **8 s** coupable (`DUREE_CHRONO`), pas de réponse = faux ;
  **révélation anticipée** 600 ms après le dernier vote ; en commun la difficulté monte avec le
  numéro du duel ; **pas d'arrivée en cours de partie**.

⚠️ **Le podium est revenu** : `clash-fin` est émis par `terminer` et le client le lit dans
`podium()` / `ecranDeFin`, comme les autres modes. ⚠️ La fermeture du salon appelle
`terminer(gs, { annoncer: false })` : on enregistre, on n'annonce rien à un salon qui disparaît.
⚠️ **`resoudre` / `reveler` émettent eux-mêmes le verdict** — le gestionnaire `clash-choix` du
serveur ne le fait plus. Et `m.suite` (après le verdict) **revérifie la fin** : un joueur qui part
pendant le verdict en Survie laissait sinon la partie tourner pour toujours.
ℹ️ Les réglages partent de **`reglagesModeClash`** (server.js), étalé dans `reglagesDuSalon`,
`/game/state` et `diffuserReglagesClash`. Une seule route pour les six : `POST
/admin/clash/reglage` `{cle, valeur}`, validée contre `REGLAGES` (server-clash.js).

⚠️ `quitter` ne supprime toujours pas l'entrée du joueur : elle porte son record.

### 👥 La foule de Survie (10 déc. 2026)

Retenue au banc `/prototypes/clash-camps` : **horde** (tout le monde attend en bas, serré), **ruée**
(on s'élance en ligne droite vers son camp, souffle au départ, coup sourd à l'arrivée), **amas en
spirale** à cheval sur le bord extérieur de la carte (tient à cinquante), **poussière** (un éliminé
éclate EN MÊME TEMPS que la carte, même animation `clash-poussiere`) et **fissure** qui s'aggrave à
chaque vie perdue, avec un léger tremblement. Son « choc » synthétisé (`clashSonChoc` /
`clashSonBrise`, app.js).
· Module à part, **`src/script/clash-foule.js`** (`ClashFoule.duel / vote / poser / verdict /
  fermer`), calque sur `<body>` hors de `.clash` : les camps sont refaits à chaque duel. Les places
  se **lisent** sur les cartes du jeu. Il se referme seul quand `.clash` disparaît.
· Le serveur envoie **`foule`** dans chaque duel (`foulePour` : `{ gens: [{playerId, vies}] }`, ou
  `{ anonymes: n }` avatars éteints) et **`chute`** dans le verdict (`{playerId?, cote, vies, elimine,
  perdu}`) — les deux à `null`/absents passé le 50e duel, comme les votes en direct.
· Sur téléphone (≤ 540 px) tout vit dans la marge de GAUCHE (la droite porte le tampon VS) : les
  deux camps à mi-hauteur de leur carte, et la horde **à hauteur de la lame**, entre eux, en
  spirale plus serrée qu'au bureau (écrasée en largeur, étirée en hauteur). Elle attendait sous
  l'écran : on ne voyait personne avant le vote (Adem, 10 déc. 2026).
· **Pas de nombre au-dessus des camps** (Adem, même jour) : l'amas dit la taille, « EN LICE » le total.
· Le bandeau **« Éliminé »** est en haut à gauche — en bas au centre il tombait sur la horde.

🧱 **La peau « Pavés »** (10 déc. 2026), retenue au banc `/prototypes/clash-papier` (piste A sur six) :
couche en **fin de `home-clash.css`**, la supprimer rend l'Arène Encre. Cartes en pavés de papier à tranche,
VS en sceau d'or, question en étiquette, nombre en bande d'encre (or au gagnant). Les animations ne bougent
pas, et le trait en biais du milieu reste. ⚠️ Le cadre du pavé est une **ombre, pas un `border`** :
`clashBoite` mesure la carte contre son parent pour caler les éclats de la casse, une bordure les
décalerait. ⚠️ Sur téléphone le cadre ajoute ~18 px : `--cl-h-carte` y vaut `calc(50vh − 114px)`.

**Le clic sur une carte (tous modes de Clash) — le « Sceau-frappe »** (12 déc. 2026, retenu parmi
quinze pistes au banc `/prototypes/clash-clic`, piste H) : `clashImpact` (app.js) pose un tampon 決
qui touche la carte **30 ms** après le clic (Adem : « vraiment au moment du clic »), puis au contact :
carte blanchie 170 ms (hit-stop), écran qui pâlit, **la SCÈNE secoue** (9 px, 340 ms, adoucie le même jour — la carte ne
bouge jamais par rapport au reste), couronne de poussière (débris, éclats et onde retirés le même jour), et
`clashSonFrappe` (boum grave + claquement), ⚠️ joué AU CLIC et non au contact : 30 ms plus tard, il tombait après les tics des chiffres. Les effets partent du **centre** de la carte, pas du
point cliqué. ⚠️ Le sceau **reste jusqu'au duel suivant** (au verdict il partait trop tôt : en solo
il tombe 600 ms après le clic), sauf si la carte tamponnée se brise — il part avec elle. Filet de
15 s si l'on quitte avant. `prefers-reduced-motion` coupe secousse et poussière. Calques `.clfx-*` sur
`<body>`. Le liseré de la carte choisie est doublé (papier 4 px + vermillon), et l'autre carte tombe
à `brightness(.6)` (.35 jusqu au 12 déc. 2026) ; **au simple survol** elle ne descend qu'à `.8` (12 déc. 2026).

🗳️ **Les votants du Marathon à N duels** (10 déc. 2026) : chaque joueur qui choisit arrive en bas de
l'écran dans un souffle, avatar et pseudo (`.clash-votants`, `clashVotants()`). Le compte `clash-compte`
porte désormais `qui` (les playerId dans l'ordre du vote) — **jamais le camp**, `test:clash` le tient.

🔕 **La notif de palier ci-dessous est DÉBRANCHÉE côté client** (Adem, même jour) : le serveur émet
toujours `clash-palier`, l'écouteur est en commentaire dans app.js.
🔥 **« X a atteint une série de 10 »** (Marathon, tous les cinq) : événement `clash-palier`
(`annoncerPalier`, server-clash.js), notif en haut à droite (`clashPalier`, app.js). Jamais pour soi,
jamais en Survie. ⚠️ En arène commune l'annonce part AVEC le verdict, donc avant que la carte casse :
le client attend 1,5 s, sinon elle dirait la réponse.

### 💰 L'XP — Marathon limité et Survie paient, Marathon ∞ non

`XP_MODES.clash` reprend le barème du **Rush** (80 / 150, seuil 4, durée 45 s, rubis 300 / 800)
et **`SANS_CREDIT` est vide**. ⚠️ **Marathon ∞ ne paie toujours rien**, et pour la raison d'avant :
quitter y reste la façon normale de finir. Ce n'est donc pas une ligne de barème mais un test
dans `crediterXpDeLaPartie` : `gratuit = SANS_CREDIT.has(mode) || (mode === 'clash' &&
clashMoteur.sansFin(gameState.clash))`, utilisé aux deux endroits où l'ancien test vivait.
`npm run test:comptes` exige que Clash ait sa ligne et ne soit plus dans `SANS_CREDIT`.

### Le palmarès : les règles par défaut seulement

`CLASSEMENT_RECORDS.clash` mesure **la plus longue série de duels**, et `filtres` retient
**quatre** conditions : `theme: 'fans'`, `sousMode: 'nouveaux'`, `montee: 'true'` et
`filtre: 'tout'`. Depuis Marathon/Survie, **`ouNul: { mode: 'marathon', nbDuels: '0' }`** ne
garde que le Marathon ∞ — et `ouNul` veut dire **« vaut ça OU est absent »** (`.or(is.null, eq)`
dans `avecFiltresDuRecord`) : les parties d'avant le réglage étaient des Marathon ∞ sans le
savoir, et un `.eq` les aurait sorties du palmarès pour toujours (le prix décrit juste après).
Vérifié sur les 530 Rush de la base : la forme rend le total sur une clef absente, et deux
`.or` enchaînés se cumulent bien en ET.

🎯 ⚠️ **`theme: 'fans'` est la plus importante des quatre** : une série de duels d'épisodes et
une série de duels de favoris ne sont **pas le même exploit**. Mélangées, la colonne aurait
additionné deux jeux différents sous un seul libellé.

⚠️⚠️ **CE QUE COÛTE TOUTE CONDITION AJOUTÉE À `filtres`, et il faut le savoir** :
`reglages->>theme` vaut **NULL** sur les parties jouées avant le réglage, et `.eq` exclut NULL.
Elles sortent donc du palmarès **définitivement** — on ne peut pas réécrire ce qui n'a pas été
écrit. Le prix a été nul le 7 déc. 2026 parce que Clash avait **un jour** et n'était pas encore
ouvert en ligne ; **la même ligne ajoutée dans six mois viderait le tableau.** C'est déjà ce qui
s'est passé le 6 déc. avec `filtre`.

⚠️ **Clash était le seul mode SANS SEAU, et la raison invoquée TOMBE avec l'axe des épisodes.**
Elle était : « ses deux réglages sont justement les deux qui doivent valoir leur défaut, il ne
reste rien sur quoi comparer ». Il y a désormais quelque chose à comparer. `seau: null` tient
encore — la route n'offre aucun filtre et la page n'en dessine pas (`if (!def.seau)`) — mais le
jour où l'axe des épisodes vaudra son palmarès, **ce n'est PAS la ligne `filtres` qu'on élargit,
c'est un seau qu'on ouvre.**
⚠️ **Et c'est une règle de LECTURE** : une partie jouée avec « le gagnant reste », sans montée
ou sur les épisodes s'enregistre normalement, avec son score. Le jour où l'on en voudrait le
palmarès, c'est cette ligne qui change — rien n'aura été perdu.
⚠️ **`reglagesDeLaPartie` DOIT porter les quatre champs**, sinon le filtre n'a rien à lire et le
palmarès reste vide sans rien dire. Les valeurs sont comparées **en texte** (`reglages->>`),
d'où `'true'` et non `true`.
⚠️ Le score est le **record**, pas le nombre de duels joués : celui-ci monte tout seul en se
trompant une fois sur deux.

### Le tirage — deux garde-fous mesurés

⚠️ **`PART_PREMIER = 0.7` ne borne QUE le premier tiré.** C'est lui la référence : la bande
colle le second à lui, donc un premier obscur entraîne un duel entre inconnus. Mesuré sur
1 290 personnages : monter l'exposant de pondération plafonnait à 11 % de duels sous 500
favoris en écrasant la variété (640 → 524 têtes) ; borner le seul premier au **haut du
casting** donne **2 %** avec 535 têtes et un écart moyen inchangé. Le bas du casting reste
atteignable comme challenger — « tous les persos peuvent apparaître » tient.

⚠️ **Aucun duel à égalité parfaite** : `tirerSecond` exige `p.favoris !== ref.favoris`. Ce
n'est pas théorique — **144 valeurs de favoris sont partagées par 329 personnages** (six en ont
101). Second filet dans `juste = choisi.favoris >= autre.favoris`.

♾️ **Un vivier épuisé ne bloque jamais, et les déjà-vus reviennent AVANT que l'écart
s'élargisse** (Adem, 10 déc. 2026). La mémoire `vus` n'exclut que les deux derniers tiers du
vivier filtré. Et dans `tirerSecond`, à chaque cran de bande, on essaie d'abord les cartes
neuves puis les déjà-vues : une longue série a une bande serrée qui finit par ne contenir que
des cartes vues, et les exclure rendait le duel facile au moment où la montée le veut dur.
Seule la paire du duel d'avant (`evite`) est écartée : jamais le même duel deux fois de
suite. Le dernier repli ignore toute exclusion, donc la partie ne s'arrête faute de cartes
que si le vivier n'a plus deux valeurs différentes. `test:clash` joue 600 duels d'affilée sur
Protagonistes et sur Épisodes.

### 🖥️ Le 2K, et lui seul (7 déc. 2026)

Demandé par Adem, capture à l'appui : sur un 2560 l'arène est juste, mais tout y est petit.
Bloc `@media (min-width: 2000px)` en fin de `home-clash.css`.

⚠️⚠️ **IL FAUT UNE MEDIA QUERY, ON NE PEUT PAS SE CONTENTER D'OUVRIR LES `clamp`.** Les
valeurs sont **déjà à leur plafond en 1080p** — le nom voudrait 69 px et plafonne à 64, le
nombre 96 pour 80, la question 36 pour 25. Monter le plafond grandirait donc le full HD
exactement autant que le 2K, c'est-à-dire l'inverse de la demande. Pour la même raison les
valeurs du bloc sont **posées à plat** et non reclampées.

⚠️ **2000 px N'EST PAS UN SEUIL CHOISI LÀ : c'est CELUI DU SITE.** `home.css` y pose déjà
`html { font-size: clamp(16px, 0.83vw, 26px) }`, et toute la v2 est dessinée en rem. En
ouvrir un second à 1900 ou 2200 ferait deux marches dans la même montée.

⚠️ **CONSÉQUENCE, ET ELLE SE MESURE : TOUT CE QUI EST EN rem A DÉJÀ GRANDI AVANT D'ARRIVER
LÀ.** À 2560 la racine passe de 16 à 21 px, soit **+31 % sur chaque rem**. D'où le fait que
le bloc ne contienne que des **pixels** : ce sont justement les valeurs que ce +31 %
n'atteint pas. Le bouton « quitter », lui, est en rem — il était donc déjà passé de 42 à
55 px tout seul, et les 2,9 rem ne sont qu'un cran de plus par-dessus (62 px), ce qu'Adem a
demandé en propre.
⚠️ Il est **scopé par `body:has(.clash)`** : `.v2-hoststop` est UN SEUL élément en
`position: fixed`, partagé par tous les modes. Agrandi à la racine il grandirait aussi dans
le quiz, le Rush et l'Ascension, qu'on n'a pas regardés.

⚠️ **LA CARTE COÛTE DU PIQUÉ, c'est le seul arbitrage du bloc.** Le portrait de `rushpic`
fait 350 px de haut : le plafond de 620 px le tenait sous ×1,8, les 680 px le portent à
×1,94 (relevé au rendu sur l'axe Popularité, c'est tenable). C'est la raison pour laquelle
on monte de 60 px et pas de 150. Les jaquettes de `animepic`, elles, font 600 px et ne
souffrent pas.
ℹ️ Le rembourrage haut du camp suit le bandeau (96 → 108 px) : la question et le compte
grossis portent celui-ci de 99 à 110 px, et il mordrait sinon sur une carte elle aussi plus
grande.

📏 Mesuré en rendant, 2560×1440 contre 1920×1080 : carte 680/583, nom 70/64, nombre 88/80,
question 28/25, compte 13/12, quitter 62/42, **aucun débordement d'aucun côté**. Et surtout
le full HD est resté au pixel près sur ce que la feuille de base seule produit — 64 px de
nom, c'est le plafond du `clamp` ; 42 px de bouton, c'est 2,6 rem × 16.

### Sur écran étroit — le texte monte DANS la carte

⚠️ **L'empilement ne commence plus qu'à 540 px**, et plus « portrait ou ≤ 760 px ». L'ancienne
condition mettait les camps l'un sur l'autre dès qu'un écran était plus haut que large — donc sur
une fenêtre de bureau de 573 px et sur une tablette en portrait. Mesuré le 6 déc. 2026 à
573×812 : empilée, la carte tombait à **34 % de la largeur** pendant qu'il restait 380 px de noir
de chaque côté. Côte à côte au même endroit, elle passe de 177 à **230 px de large**.
⚠️ D'où une **borne en LARGEUR** sur `--cl-h-carte` (`(50vw − 56px) × 350/225`) : la hauteur ne
disait rien de la place horizontale, et la carte débordait sur le trait du milieu.
⚠️ Et **le badge VS suit la largeur de l'écran** (trois `clamp`, au maximum vers 970 px) : ce qui
le sépare des cartes vaut `largeur du camp − largeur de la carte`, soit 520 px sur un 1600 mais
56 sur une fenêtre de 573 — à sa taille de bureau il tombait en plein sur les visages. Ça ne vaut
que **côte à côte** : empilé, le badge n'est plus au milieu du tout — voir le tampon plus bas.

⚠️⚠️ **Sous 540 px, le nom, la série et le nombre sont DANS la carte, sur un voile.** Posés
dessous, ils coûtaient cent pixels de hauteur : carte (276) + texte (100) + bandeau (54)
dépassaient la demi-page de 40 px, et comme le camp porte `overflow: hidden` **rien ne le
disait** — la ligne de favoris du camp du haut atterrissait sur la lame et ses quatre derniers
pixels étaient rognés. Le nom chevauchait déjà le bas de la carte (`margin-top: -1.05em`) ; on va
au bout de ce geste. Le portrait récupère les cent pixels, et le nombre ne peut plus toucher le
VS puisqu'il est borné par le bas de la carte.
⚠️ Le voile vit **dans** `.clash-carte` (`::before`), pas sur `.clash-txt` : le `clip-path` de la
carte découpe ses enfants, donc il épouse les bords déchirés. Sur `.clash-txt`, qui en est le
frère, il aurait rendu un rectangle net sous un bas de carte irrégulier.
ℹ️ Le bandeau est à **20 px du bord** sur téléphone (10 avant), la même remarque qu'au bureau la
veille, et ses deux lignes sont séparées de **10 px** (3 avant) : à trois, « SÉRIE · RECORD » se
lisait comme la seconde ligne de la question au lieu de deux compteurs à part.

### 🔖 Le tampon de côté — le VS quitte le milieu (téléphone)

Retenu par Adem le 6 déc. 2026 au banc `/prototypes/clash-mobile`, **piste D sur six**. Tant que
le badge siégeait entre les deux cartes, il leur mangeait ses 70 px de haut et l'on ne pouvait que
choisir **qui** reculait : la carte du haut (A), les deux à parts égales (B), ou son texte retourné
en haut pour qu'il puisse toucher l'image (C). Posé dans la **marge de droite**, à hauteur de lame
et hors des cartes, il ne coûte plus rien — les deux cartes se calent sur la lame et prennent
**38 px chacune** (281 → 319 de haut à 390×830).

⚠️⚠️ **LES DEUX CARTES NE SONT PLUS CENTRÉES DANS LEUR CAMP** : celle du haut se range **en bas**
du sien (`justify-content: flex-end`), celle du bas **en haut**. C'est ce qui les met à la même
distance de la lame sans un seul calcul, et tout l'air en trop part aux **bords de l'écran**, là
où il ne sépare rien. Les deux `justify-content` retournés sont le cœur de la piste : les remettre
à `center` ramène la géométrie d'avant en silence.
⚠️ **La hauteur ne se dérive donc plus d'un centrage, elle se LIT sur les rembourrages** :
`--cl-h-carte: min(42vh, calc(50vh − 96px))`, où 96 = les **84 px** qui dégagent le bandeau (71 px
de haut) plus les **12 px** de jour avant la lame. Changer l'un des deux change le 96, rien
d'autre ne le rattrape.
⚠️ **La carte du bas est posée 20 px plus bas** que son vis-à-vis (32 au lieu de 12), demandé le
même jour : le bandeau occupe le haut de l'écran et pas le bas, donc à distance égale de la lame
l'ensemble penchait vers le haut. Ces vingt pixels ne lui coûtent **pas** de hauteur — elle est
calée par le haut, c'est l'air du bas qui paie (64 px restants).

⚠️ **La place du tampon se CALCULE, elle n'est pas posée à la main** : la carte est centrée, son
bord droit vaut `50vw + largeur/2`, donc le centre du jour qui reste vaut **`75vw + largeur/4`**.
D'où `--cl-l-carte` (`--cl-h-carte × 225/350`) dans le bloc téléphone — le CSS ne sait pas lire
une largeur déduite d'un `aspect-ratio`. Écrit comme ça, le tampon garde le même jour des deux
côtés quelle que soit la taille de l'écran : 20 px à 390, 22 à 430, 52 à 540, sans un nombre en
dur.
⚠️ **Et il est BLANC, pas vermillon comme au banc.** Le vermillon ne vivait que dans le trait de
pinceau du badge, qui disparaît ici : un aplat rouge de cinquante pixels devenait la seule tache
de couleur de l'écran et tirait l'œil hors des deux visages qu'on vient comparer. En papier, il
appartient à la lame. ⚠️ Donc `text-shadow: none` **et** une encre sombre sur le `b` : le cernage
de quatre ombres noires et les lettres blanches sont faits pour un badge posé **sur** une image.
ℹ️ **La lame maigrit avec lui** — 2 px et `opacity: .45`, contre 5 et .75 au bureau. Elle n'a plus
le badge pour la porter : seule au milieu, à sa grosseur d'avant, elle devenait une barre de menu
en travers de l'écran. Elle ne sépare plus, elle marque.

### Les outils

- `npm run clash:ajouter -- "<recherche MAL>" "<Série affichée>" N [--ecrire]` — les N plus
  aimés d'une série **parmi ceux qui n'y sont pas encore**. ⚠️ **Rien n'est écrit sans
  `--ecrire`** : l'essai à blanc sert à RELIRE LES NOMS, et ce n'est pas une politesse. MAL
  rend `first_name`, qui donne « Kiyotaka » pour Ayanokouji, « Jin-woo » pour Sung Jin-Woo et
  « Pen » pour Pen-Pen. `--nommer "X=Y"` corrige.
- `npm run clash:page` régénère `clash-personnages.html` (servi sous
  `/prototypes/clash-personnages`) : tout le casting, série par série. ⚠️ C'est un
  **instantané** — sans régénération il montre le casting d'avant sans le dire.
  **Deux vues.** *Tout le casting* (le défaut) marque les protagonistes d'un liseré doré et
  d'une étoile, et rappelle les retenus au bout du titre de la série : c'est la seule vue qui
  permette de JUGER le filtre, puisqu'on y voit le héros À CÔTÉ de ceux qu'il écarte.
  *Protagonistes* (`#heros` dans l'adresse, donc partageable) ne montre que les 180.
  ⚠️ Elle **aplatit les sections** en une seule grille, par `display: contents` : gardées,
  elles donnaient 154 rangées d'une vignette, soit **52 000 px de défilement pour 180 cartes**
  contre 5 400. La série repasse alors dans la légende, sans quoi plus rien ne dirait d'où
  sort le personnage.
  ⚠️ **Aucun accent grave dans le CSS ni le JS de la page** : ils sont écrits dans un gabarit
  de chaîne du générateur, et un seul en sort et casse le script. C'est arrivé deux fois.
- `npm run clash:episodes` régénère `clash-episodes.html` (servi sous
  `/prototypes/clash-episodes`) : les 223 séries de l'autre axe et le nombre que le duel
  compare. ⚠️ Même instantané, même mise en garde. Elle existe pour **relire les nombres** —
  voir `clash-episodes.json` plus bas pour ce qui, dans sa mise en page, sert cette relecture.
- `npm run clash:candidats` propose **cinquante séries TV neuves** pour l'axe Épisodes, prises
  au classement de popularité de MAL, et régénère `clash-candidats.html` (servi sous
  `/prototypes/clash-candidats`) : on clique les jaquettes qu'on veut, on copie la sélection,
  on la colle ici. Le choix tient dans `localStorage`, donc on peut relire en deux fois.
  ⚠️ Elle écarte une série **par le titre, pas par le lien de chaîne** (`dejaCouvert`) : son
  premier jet proposait « Steins;Gate 0 » comme série neuve alors que ses 23 épisodes sont déjà
  comptés dans Steins;Gate — **justement parce que MAL ne la déclare pas comme une suite**, qui
  est le défaut qu'on venait de corriger à la main. Un lien de parenté, lui, n'est **pas un
  motif de rejet** mais un renseignement : il s'affiche sur la carte.
  ⚠️ Et la tête d'une franchise est sa **plus ancienne série TV** (`start_date`), pas la racine
  du graphe : celle-ci peut être un OVA ou un film, et le premier jet sortait
  « Guilty Crown: Lost Christmas - An Episode of Port Town » ou « Kyoukai no Kanata: Shinonome ».
  ℹ️ Le titre anglais paraît sous le romaji quand ils diffèrent — c'est souvent sous celui-là
  qu'on reconnaît la série.
  ⚠️ **`-- --page` refait la PAGE seule, sans toucher à MAL** (deux secondes contre dix
  minutes). Sans ce drapeau, régler une ligne de CSS coûtait la récolte entière — donc on ne la
  réglait pas. Et ce chemin **repasse le filtre de l'axe** : une série entrée dans
  `clash-episodes.json` depuis la récolte sort de la page, et le retrait s'annonce. C'est
  exactement ce qui est arrivé à DanMachi, corrigé à la main entre les deux.
  ⚠️⚠️ **UN REFUS EST UNE DONNÉE, PAS UN SOUVENIR** — `clash-candidats-refuses.json`, à la
  racine. Sans lui, chaque récolte repropose les séries écartées à la passe d'avant et l'on
  relit les mêmes noms pour redire non. Même raison d'être que le `corrige` d'une entrée de
  l'axe : la décision se note là où la prochaine passe la relira. Pour remettre une série en
  jeu, on retire sa ligne. ⚠️ Le filtre porte **sur toute la chaîne**, pas sur l'identifiant
  refusé seul : on écarte une franchise, et c'est sa saison 2 qui peut remonter au classement.
  ℹ️ Et la récolte lit **six pages** du classement (1 200 séries) et non trois : l'axe en couvre
  déjà 223 et chaque passe en retire d'autant, donc à trois pages la seconde récolte rendait
  moins de cinquante candidates — en s'arrêtant sur un vivier épuisé sans rien dire d'autre
  qu'un compte trop court.
  🕰️ ⚠️ **`-- --avant 2005` ne garde que les franchises nées avant cette année-là** (Adem,
  7 déc. 2026 : « des animes un peu anciens… donc yaura des longs possiblements c cool »).
  **C'est la date de la TÊTE DE CHAÎNE qui décide**, pas celle de l'entrée qui l'a fait
  remonter au classement — une franchise se qualifie par son origine, ce qui fait entrer
  Hajime no Ippo par sa saison de 2013. Conséquence : **on ne peut pas filtrer avant de
  descendre la chaîne**, donc la passe ne s'arrête plus au cinquantième examiné et dure
  nettement plus longtemps. Elle lit aussi **douze pages** au lieu de six — le classement est
  trié par popularité, donc dominé par le moderne, et à six pages elle rendait une poignée de
  titres. ⚠️ Une tête **sans date** est écartée, pas gardée (on ne peut pas honorer « avant
  2005 » avec une année qu'on n'a pas), et le compte final le dit.
- Suites : `npm run test:clash` (le moteur seul, 85 contrôles) et `npm run test:clash-salon`
  (de bout en bout, 62 — dont **l'absence de podium**, qui ne se prouve qu'en comptant ce qui
  n'arrive pas, et la jaquette qui **se télécharge vraiment** sous `/animepic/`).
  ⚠️ `test:clash-salon` **referme ses salons, donc elle termine ses parties** : ce qui l'empêche
  d'écrire dans la base de production, c'est `SANS_HISTORIQUE`, pas la suite. Son en-tête
  affirmait l'inverse (« ne termine jamais la partie »), et c'était faux depuis que la section 6
  existe. **Ne jamais la lancer avec `HISTORIQUE_LOCAL=1`.**
  ⚠️⚠️ **`test:clash` TIRE DANS UN SEUL HASARD GRAINÉ, PARTAGÉ PAR TOUT LE FICHIER.** C'est ce
  qui le rend reproductible, et c'est aussi son piège : un bloc qui consomme quelques tirages de
  plus décale **tout ce qui suit**. Mesuré le 7 déc. 2026 — l'assertion « les premiers restent
  lisibles » est passée de ×4,41 à ×2,35 **sans qu'une donnée de l'axe des favoris ait bougé**,
  simplement parce que `clash-episodes.json` passait de 157 à 196 séries et que le bloc de
  l'autre axe tire dans le même flux. Elle n'y a résisté que parce qu'elle moyennait **trois
  duels** : le joueur du test répond toujours juste, donc `serie < 3` ne retenait que les trois
  premiers d'une seule partie, et la moyenne de trois nombres est un tirage, pas une mesure.
  Elle part maintenant de **cent ouvertures indépendantes** (300 duels) et ne bouge plus d'un
  centième. **Toute assertion chiffrée ajoutée ici doit se demander sur combien d'échantillons
  elle porte** — sans quoi elle tombera un jour sur un changement qui ne la concerne pas.
  ✅ Vérifié dans la foulée : le passage de 196 à 223 séries, le même jour, n'a plus rien bougé.

### Le filtre « Protagonistes » — 174 héros, écrits à la main

⚠️ **IL A D'ABORD TENU 522 PERSONNAGES, ET C'ÉTAIT FAUX.** Le drapeau `principal` venait du
champ `role: "Main"` de l'API MAL, qui veut dire **tête d'affiche**, pas *celui dont c'est
l'histoire* : 3,4 personnages par série, jusqu'à **26 pour JoJo**, avec Gojo, Geto, Dio, Kira,
Diavolo, Gilgamesh, Levi et Dazai dedans. Relevé par Adem le 6 déc. 2026 sur Bungou Stray Dogs,
dont le protagoniste est **Atsushi**.

⚠️ **Et le tri par popularité ne sauve pas** : sur Bungou, Dazai pèse 36 523 favoris contre
2 874 à Atsushi. Le plus aimé n'est pas le héros — c'est même le contraire assez souvent.
Il n'existe donc **aucun signal automatique** : la table est écrite à la main, série par série.

⚠️ **Dix-sept séries gardent plusieurs héros**, et seulement quand le récit les suit vraiment
tous : JoJo (les 7 JoBro), Yugioh (Yugi, Yami Yugi, Jaden, Yusei), Fate (Shirou et Kiritsugu),
puis quatorze duos — Your Name, Toradora, Dandadan, Darling in the Franxx, No Game No Life,
Oshi no Ko, Kaguya-sama, Komi-san, Horimiya, Nana, Bakuman, 86, Terror in Resonance, Samurai
Champloo.

⚠️⚠️ **QUATRE SÉRIES N'ONT AUCUN HÉROS, ET C'EST UN CHOIX** — Anohana, Call of the Night,
Durarara et To Love Ru. Leur protagoniste (Jintan, Kou, Mikado, Rito) n'est pas au casting, et
Adem a tranché le 6 déc. 2026 : **pas de héros plutôt qu'un faux**. Marquer Menma, Nazuna,
Celty ou Haruna aurait rempli le filtre de personnages qui n'en sont pas, ce qui est exactement
le défaut qu'on venait de corriger. Ces séries sont simplement absentes du filtre.
⚠️ D'où, dans la table de `couper-aux-heros.js`, une liste **vide** et non une série manquante :
le contrôle est `!HEROS[s]`, pas `!HEROS[s].length`. Une série absente de la table est une
faute et s'annonce ; une liste vide est une décision.

ℹ️ **Douze séries portent encore un pis-aller** — leur vrai héros n'est pas au casting, mais
celui retenu tient debout : Another (Mei), Chuunibyou (Rikka), Black Lagoon (Revy), Higurashi
(Rika), Sakurasou (Shiina), Made in Abyss (Reg), Spice and Wolf (Holo), Howl's (Howl), Alya-san
(Alya), Samurai Champloo (Mugen et Jin), Pancreas (Sakura — le garçon n'a pas de nom), puis
Baccano et Nichijou, vrais ensembles. **Le jour où l'un de ces héros entre au casting, c'est
cette liste qu'on relit** — et les quatre séries vides avec.

⚠️ `principal` ne vaut **jamais `false`** : il est absent. Tester `=== true`, sinon l'absence et
le faux finissent par vouloir dire deux choses.

## 📱 Le podium sur téléphone — la ligne « Tu es Xe » (10 déc. 2026)

Hors du top 5, une ligne de plus sous le classement faisait dépasser l'écran d'une cinquantaine de
pixels. `.pod.avec-moi` (posée par le gabarit quand `podium.moi` existe) reprend la place sur les
jours et d'un cran la photo et le nom. ⚠️ Et sous **720 px de haut** (iPhone SE, 667) le podium
ORDINAIRE dépassait déjà de 7 à 40 px : un bloc `max-height: 720px` resserre tout le monde.
Mesuré en rendant (`scrollHeight === clientHeight`) à 375 × 667 / 700 / 720 et 390 × 844.

## 🏆 La page classement — qui y figure

`/classement` (`src/html/classement.html`, `src/style/classement.css`), mise en page « tableau de
bord » : à gauche « Ta place » et les six onglets, au centre le tableau, à droite les parties
récentes. Les données viennent des vues de [docs/classement-vues.sql](docs/classement-vues.sql),
lues par `/api/classement` et `/api/classement/joueur`.

⚠️⚠️ **SEULES LES PARTIES À TROIS JOUEURS HUMAINS OU PLUS COMPTENT** (Adem, 7 déc. 2026) —
`joueurs >= 3` dans les vues, pour `parties`, `victoires`, `taux` et les séries, dans tous les
modes. Relevé en base avant la règle : les 12 victoires d'Ascension d'un joueur étaient TOUTES
seul contre le bot, 36 de ses 49 au Rush. Et deux joueurs ne suffisent pas : deux onglets font
deux joueurs. `joueurs` compte déjà des humains **distincts** (`crediterXpDeLaPartie`), le bot
n'y entre pas.
⚠️ **C'est le seul seuil qui vit DANS les vues** (les autres se décident à la lecture, dans le
serveur) : un taux se calcule en base, il faut filtrer AVANT de diviser. Le changer, c'est
repasser le SQL.
ℹ️ **Ne sont PAS touchés** : l'XP (onglets Rang et Du mois — l'XP gagnée seul est de la vraie XP)
et les **Records**, qui ont leurs propres règles (un record de Rush se bat seul, et les parties
avec bot en sont déjà exclues). Une partie seule ne casse pas non plus une série : elle n'existe
pas pour le décompte.

**Cinq parties pour figurer, sur TOUS les onglets** (`CLASSEMENT_MIN_PARTIES`, surchargeable par
variable d'environnement — absente sur Heroku, donc 5). Contre « 1 partie, 1 victoire » en tête du
taux. Pour le taux et la série d'UN mode, ce sont cinq parties **de ce mode** (`colonnePlancher`) :
sur le total, un joueur à 1/1 en Ascension trônait deuxième grâce à ses parties ailleurs.

**Aucune ligne à zéro** (`CLASSEMENT_SANS_ZERO`) : « 0 % », « 0 d'affilée » ou « +0 XP ce mois-ci »
ne sont pas des places. « Ta place » le dit au lieu d'annoncer un « 31e ».

La règle s'affiche sous les onglets (« Dès 5 parties à 3 joueurs ») ; le chiffre vient du serveur
(`minParties`), jamais écrit dans la page.

⚠️ **« TOI » se décide par le COMPTE, jamais par le pseudo** (27 déc. 2026) : deux joueurs peuvent porter le même, et les deux
lignes s'allumaient. Chaque ligne porte `cle` (empreinte de l'identifiant, `cleDeCompte`), la page compare la sienne ; « Ta place »
et `/rangs` demandent `/api/classement/joueur?id=`. `?pseudo=` ne sert plus qu'à la recherche.

**Les parties récentes** (`/api/classement/recentes`) : les parties à trois joueurs ou plus, cinq
à l'écran — mais les chiffres du bloc du dessus (« Dernières 24 h », vainqueur le plus fréquent)
se calculent sur les **cinquante** dernières, sinon « a gagné 5 des 50 dernières » ne voudrait
plus rien dire. Le vainqueur le plus fréquent écarte les camps (« Équipe A »), par une expression
**insensible aux accents** — sans elle, « Équipe A » arrivait en tête.

## 🌊 Dive — trois réglages à connaître

Moteur dans `server-dive.js`, décor dans `src/script/dive-monde.js`.

- **Le souffle part à 20 s** (`etatNeuf`), réglable de 10 à 30 par pas de 5, et se resserre à
  chaque palier. Il a valu 15 la journée du 6 déc. 2026.
- **Doublons** (champ `redites`, oui par défaut). *Oui* : on peut redonner une réponse déjà dite
  dans la partie, par soi comme par un autre. *Non* : tout ce qui a été dit une fois, **quelle que
  soit la question**, est refusé à tous jusqu'à la fin (`etat.dejaDites`). ⚠️ En tour par tour, ce
  registre se remplit **à la résolution**, pas à la saisie : sur la MÊME question plusieurs joueurs
  doivent pouvoir donner la même réponse, c'est le partage des mètres. Le refus est impersonnel
  (« cette réponse a déjà été donnée ») — « tu l'as déjà donnée » se lisait faux chez qui ne
  l'avait jamais tapée.
- **Plus de suggestions au dernier palier en sans fond** (`ABYSSE = 9500`, la dernière entrée de
  `PROFONDEURS` dans `dive-monde.js`, commune aux quatre décors — les deux bougent ensemble). C'est
  la profondeur **à l'envoi** de la question qui décide (`e.nues`), et elle décide aussi du prix :
  une suggestion recopiée ne paie que le premier palier, mais trouvée seule quand elle n'était pas
  affichée, elle paie ce qu'elle vaut.

- 🎲 **Le tirage** (28 déc. 2026, `tirer` dans dive-questions.js) : chaque question a la même chance. ⚠️ Il donnait un
  tiers des places à chaque FAMILLE, or « industrie » n'a que quatre questions : elles tombaient dans 100 % des parties de
  quinze. La variété tient par l'espacement — jamais deux fois la même forme de suite, six questions entre deux du même
  univers (`UNIVERS`, à compléter quand on ajoute une série). Et chaque joueur a sa mémoire (`retenir` / `vuesPar`,
  server-dive.js, 120 questions, perdue au redémarrage), qui le suit de salon en salon : elle PÈSE, elle n'exclut pas.
  `npm run test:dive-questions` exige qu'aucune question ne passe 15 % des parties.
- **Le bonus des listes exhaustives** (12 déc. 2026, `DIVE_CONFIG.BONUS_LISTE`) : dans les
  questions écrites à la main (« Cite un Namek »), une réponse au cran 40 ou plus vaut
  `prix × 1,5 + 350 m` — Saonel (60) passe de 585 à 1 230 m. Sous 40 rien ne bouge, et une
  suggestion recopiée (cran 1) n'en touche rien. ⚠️ **`prixPalier` (server-dive.js) est le
  seul endroit où un cran devient des mètres** ; le drapeau `exhaustif` est posé à la saisie,
  d'après `question.src.type === 'main'`. La page `/saisie/dive` reçoit le réglage avec le
  catalogue et affiche le vrai prix. Les questions générées depuis AniList gardent le barème commun.
- **Toutes les initiales sauf Q** depuis le 12 déc. 2026 (`INITIALES`, 25 lettres) ; X n'a que 8
  personnages connus et ne sort qu'en difficile.

- ⚠️ **Sur « commence par J », on n'affiche qu'un nom qui commence par J** (26 déc. 2026) : « Levi » y était
  suggéré, entré par un alias suivi de japonais que le refus des autres écritures jetait. `sansOriginal` retire la
  parenthèse AVANT ce refus, et un personnage sans nom de la bonne lettre sort de la liste. Vérifié sur les 25 lettres.

« **Terminer la plongée** », la seule sortie de la sans-fond, est **en haut à gauche** et pour
l'hôte seul. Le coin est libre : le bouton « quitter » que Dive pose au même endroit
(`.v2-hoststop.en-haut`) n'existe que pour les autres joueurs.

## 任 Les quêtes (30 déc. 2026)

Trois par jour (tirées parmi quatre), vingt par semaine (cinq générales, trois par mode : Rush, BombAnime, Classique, Dive, Clash),
**les mêmes pour tout le monde**. Textes, chiffres et prix : Adem. Moteur et catalogue dans `server-quetes.js`,
fenêtre du jour sur l'accueil (« Barres »), page `/quetes` (« Tableau de bord » depuis le 31 déc. : solde et paliers fixes à gauche, le reste à droite ; terminée, une quête reste à sa place, grisée, ouverte dans l'accueil), style commun `quetes.css`.

· ⚠️ **Rien n'est compté au fil de l'eau** : l'avancée se LIT dans `parties_jouees`. Seules les prises ont une table,
  `quetes_prises` ([docs/quetes.sql](docs/quetes.sql), à passer à la main). Absente en ligne, l'API rend `ferme` et rien ne s'affiche.
· ⚠️ **Le tirage vient de la DATE** (heure de Paris, semaine du lundi). Toucher au catalogue change donc le tirage EN COURS : à faire un lundi.
· Une victoire compte dès trois joueurs, un top 3 dès quatre (`details.rang`, posé par le paramètre `ordre` de
  `recordFinishedGame`). Toutes les quêtes « Gagne… » suivent cette règle, la Survie de Clash comprise (Adem). Un abandon ne compte pas, sauf un Marathon ∞ de
  dix duels. La Dive sans fond n'enregistre rien, donc ne compte pas.
· « Tout récupérer » (`cles` : une liste) prend puis verse en UNE écriture. Paliers à 5 / 10 / 15 / 20 quêtes ; celui de 10 donne
  la bulle de la semaine, ou 2 000 rubis si on l'a déjà (affichés comme tels ; pareil si le calendrier n'a rien). `BULLES` est un CALENDRIER : douze bulles `exclusif`, une par semaine dans
  l'ordre (Lanterne le 28 déc. 2026, Trésor le 4 janv. 2027…) ; changer la suivante, c'est échanger deux noms.
  ⚠️ Un palier peut porter un `lot` ([rayon, objet] : le bateau **Nelson** à 15) : donné tant que le joueur ne l'a pas, sous sa
  propre clef (`palier.15.nelson`), puis le palier rend sa récompense d'habitude. Ces objets sont `exclusif` : jamais vendus.
· L'icône du haut (ordinateur seulement : sur téléphone le pavé suffit, et le logo est à gauche) : un point rouge tant qu'il reste une quête du jour (`quetesRestent`), un rubis au centre quand il y a à récupérer. Le pavé porte
  toujours « 8 / 23 » (`quetesCompte`) et un « ! » doré au coin quand il y a à récupérer (banc `/prototypes-quetes-icones.html`). Classique : « 5 joueurs minimum », à changer avec `MIN_CLASSIQUE`.
· Hors production, les parties d'essai comptent en mémoire (`noterEssai`), et les prises aussi tant que la table manque.
  ⚠️ Les RUBIS, eux, sont versés pour de vrai : la base locale est celle de prod.
· **L'effet de récupération** (`src/script/quetes-effet.js`, commun aux deux pages) : le bouton devient la coche, les rubis volent
  jusqu'au solde un par un (`Son.piece(k)` monte, `Son.gain` ferme). Il part au clic, sans attendre le serveur.
  Dans la fenêtre du jour, les rubis vont au solde de la plaque (`envolerRubis`, app.js). Solde hors de l'écran (téléphone, page défilée) : il vient en pastille, en haut. Il sert aussi les étincelles du courrier.
· `npm run test:quetes` (sans serveur, base simulée).
· Clash en **Survie** demande deux joueurs ; le bot (Master) s'y ajoute (`masterPermis`, `chanceDuMaster`).

## 友 Les amis et le parrainage (1er janv. 2027)

Un volet sur l'accueil (icône de la plaque, comptes seulement) : Amis, Demandes, Parrainage. Moteur dans
`server-amis.js`, style `amis.css` (préfixe `am-`), tables [docs/amis.sql](docs/amis.sql), **à passer à la main**.
Absentes : en mémoire hors production, et RIEN ne s'affiche en ligne ; le serveur ressonde chaque minute.

· **La liste** : présence (« Hors ligne », sans durée), « Rejoindre » vers le salon de l'ami. 🔒 Privé, le code ne part pas (`prive: true`) et se tape dans la ligne (Adem). Pas de messages.
  Une demande refusée ne se renvoie pas avant un jour (en silence). Aucune invitation surgissante pour l'instant.
· 🔔 **Une demande reçue s'annonce** par une pilule en haut de l'écran, 5 s (`annoncerAmi`, `.na`), partout sauf en partie : elle attend
  alors la fin. Celles arrivées hors ligne n'ont que la pastille.
· **Le lien** `/ami/XXXXX` mène à `/?ami=` ; le code attend 30 jours dans `sm-parrain`. ⚠️ Il ne vaut que pour un compte de moins de
  24 h. Parrain et filleul deviennent amis tout seuls.
· ⚠️ **Un parrainage est validé après UNE partie finie à trois humains ou plus** (Adem ; `amis.valider`, dans
  `crediterXpDeLaPartie`). Le filleul reçoit 5 000 rubis par le courrier.
· **Paliers** : 1 = 2 000 rubis, 3 = la bombe Quatre étoiles, 5 = 20 000 rubis, 10 = le **badge VIP**.
· Le sceau VIP (`.vip-s`, `vip.svg`, `estVip(playerId)`) suit le pseudo partout, classement compris ; il voyage dans
  `equipePublic`. Le nom, lui, reste de sa couleur. ⚠️ Là où un pseudo se coupe, le sceau est hors du texte (`amis.css`).
· Sept autres bombes du même banc sont au catalogue en `exclusif` (jamais vendues tant qu'elles n'ont pas de prix).
· ⚠️ L'identifiant d'un compte ne sort jamais : la page n'a que son empreinte (`cle`). `npm run test:amis` (sans serveur).

## 👊 Rumble — la course aux défis (25 déc. 2026)

Né du « mode défis » (héritier d'Ascension, sans la tour). Moteur pur puis raccord dans
`server-rumble.js` ; écran dans `src/script/rumble-ecran.js` (conteneur vide `#rb`, comme le
quiz : Vue n'y touche jamais) ; feuille `home-rumble.css` (préfixe `rb-`) ; données
`rumbledata.json`. Porté du banc `/prototypes-mode-defis.html`. 🔒 **Fermé en production** : la carte
est `soon: !EN_LOCAL` et `/admin/toggle-game` refuse. L'ouvrir : les deux, plus la fiche de
`/regles` et `/faq`, la vignette `npm run apercus`, l'onglet du classement, et sortir `rumble`
de `BAREME_CACHES`.

· **Réglages** : Mode (Points / Survie), Format (Solo / Équipe, en Points seulement — le score
  d'un camp est une MOYENNE par joueur), Défis (10 / 15 / 20, en Points), Fin du défi (Au temps /
  Top 3, borné à la moitié du salon). Une route : `/admin/rumble/reglage`.
· **30 s pour tous les défis.** Tirage par sac : un défi ne revient que quand les autres sont
  passés, et la difficulté monte à chaque tour de sac (niveaux 1 à 3).
· **En Survie**, si les arrivés manquent, les plus avancés complètent. ⚠️ Mais si PERSONNE ne finit à temps, personne
  n'est éliminé (Adem) — trois manches de suite au plus (`BLANCS_MAX`), sinon un salon déserté tournerait sans fin.
  « x/y qualifiés » se compte en direct au-dessus des joueurs (donc plus de « N places » en Survie), et l'entracte dit les survivants.
· La chasse ne demande jamais deux œuvres à la fois (Adem). À gauche : les POINTS, jamais la place.
· ⚠️ **LE CLIENT JUGE SUR PLACE, le serveur tient les places.** Le serveur envoie l'EMPREINTE
  (`rumbleCle(grain, geste)`, `rumble-cle.js`, lu des deux côtés) de chaque bon geste : la carte
  explose à l'appui, sans aller-retour. Le geste est revérifié côté serveur. Prix assumé : un
  curieux peut retrouver les bonnes réponses dans la console.
· ⚠️ **Aucune date du serveur sur le fil** : `intro`, `reste` et `gel` sont des durées.
· ⚠️ Pénalité **sans texte** : l'écran rougit et bat jusqu'à la reprise. Pas de nom sur les cartes.
  La liste de gauche ne montre jamais l'avancée, seulement qui a FINI. Tout cela est d'Adem.
· **L'écran** (26 déc. 2026, bancs `/prototypes/rumble-haut` et `/prototypes-rumble-timer.html`) : la consigne en grand en haut au
  centre (une seule ligne, `tenir()` la rétrécit), le compte X/Y à sa droite, les joueurs à gauche. Le temps est un
  **camembert collé devant la consigne**, sans chiffre, rouge et battant sur les 5 dernières secondes (une ligne sur le bord
  de l'aire a été essayée et retirée). « Défi 3 / 10 » (et les places) pend au bord haut de l'aire, la scène commence dessous.
· **Les passages** (26 déc. 2026) : au début, le nom se lève au milieu et la consigne GLISSE à sa place en haut (`titre()`, la
  même ligne du début à la fin) ; entre deux, « Manche terminée · Prochaine dans 3 s » en petit (`entracte()`), sur la durée
  `suite` que le serveur envoie avec le bilan. À l'écran on dit **manche**, plus « défi ».
· Une mauvaise carte (chasse, intrus) coûte **2 s**. `leurres` (rumbledata.json) : des intrus de la même série.
· ⚠️ **Pas de tableau à la fin d'un défi** (Adem) : tout se joue dans la liste. En Points, « +5 »
  jaillit à côté du joueur et son total grimpe (`pointsMontent`) ; en Survie, le portrait des
  éliminés vole en éclats et leur ligne disparaît (`eclatent`). Le score de camp est au-dessus.
  Pas de modèle au puzzle, pas de « x fois premier » au podium.
· 🎴 **Le pavé vedette de l'accueil est à lui, en « Bientôt »** (27 déc. 2026) : `annonce: true` dans `modes[]` (Clash a perdu
  `nouveau`). Couleur rose et Mitsuri, ceux de Choice. ⚠️ Fermé, on ne sert QUE `ombre` (`rumble-ombre2.webp`, déjà noir), jamais
  `img` : le personnage ne se retrouve pas dans la page. Pas de `desc` avant la sortie (Adem). ⚠️ Les traits qui tournent sont une IMAGE
  (`rumble-traits.webp`, motif tous les 18°) : en dégradé conique masqué, l'accueil bloquait 134 ms. À la sortie, `annonce` devient
  `nouveau`. Pour voir chez soi ce que verra la production : `http://prod.localhost:7000` (`EN_LOCAL` y est faux).
· ⚠️ Sur téléphone, la consigne a sa rangée à hauteur FIXE : la scène est mesurée au départ du
  défi, et un haut qui grandissait coupait les cartes du bas.
· `npm run test:rumble` (le moteur, sans serveur). `RUMBLE_FORCE=puzzle` impose un défi. Les bots
  de mise au point finissent à des moments tirés au hasard.

## Ascension — le visage de la cible, à l'Œil

L'Œil retourne six portraits et demande « trouve Nagi ». Le **portrait de la cible paraît
sous son nom** depuis le 30 nov. 2026 : c'est le seul étage qui demande de la MÉMOIRE et non
du savoir — il existe pour laisser une chance à qui ne connaît pas les séries, et un nom seul
le contredisait. Avec le visage, il ne reste que l'emplacement à retrouver, qui EST l'épreuve.

⚠️ **IL PASSE PAR UN JETON MASQUÉ, et sans ça l'étage se gagne en lisant la page.** Le même
fichier est déjà sur l'une des six cartes : servi sous son adresse habituelle, comparer deux
`src` suffisait à savoir laquelle cliquer. `JETONS.urlImageMasquee(famille, nom, grain)` donne
au même fichier une **seconde adresse**, que `/pic/:jeton` résout comme l'autre. C'est le seul
endroit du site où une image doit paraître deux fois sans qu'on puisse rapprocher les deux.

⚠️ **Le grain vit sur l'étage** (`floorData.grain`, tiré à la génération) et **ne sort jamais** :
le message de l'Œil est construit champ par champ, jamais étalé. Un grain PAR ÉTAGE et non par
envoi — le même portrait garde la même adresse masquée tant qu'on est dessus, donc un
rechargement ne la retélécharge pas et le registre des masques ne gonfle pas d'un affichage à
l'autre. Ce registre est **borné à 5 000** et vidé par le plus ancien.

⚠️ **Ce n'est PAS pour la Cible.** Sa grille à elle reste face visible : y montrer le portrait
demandé désignerait la carte, sans mémoire d'aucune sorte. Les deux étages se ressemblent, la
raison les sépare.

ℹ️ Ce que le masque ne couvre pas, et c'est assumé : rien n'empêche de télécharger les sept
images et de comparer leurs octets. On ferme la page, pas le réseau.

ℹ️ Le visage est **sur la ligne** de la consigne, à sa droite sur grand écran et, sur téléphone,
devant le texte (`order: -1`) et plus petit. Posé DESSOUS il coûtait 78 px de hauteur, et la
consigne est le dernier élément d'une colonne où les six cartes prennent déjà 541 px.
⚠️ **La place du portrait est réservée dans les deux états** (`min-height` sur
`.asc-oeil-consigne`, `.asc-oeil-ligne` comme enveloppe) : sans ça, le bloc grandissait au
retournement des cartes et poussait toute la rangée vers le haut — au moment précis où l'on
mémorise des EMPLACEMENTS. Mesuré : cartes et texte au pixel près à la même hauteur avant et
après. **C'est ce qu'il faut revérifier si l'on touche à ce bloc.**
⚠️ **Le contenu de l'Œil fait 832 px sur téléphone** — `.asc` défile donc sur les fenêtres
plus courtes, et c'était déjà vrai avant ce portrait.

`npm run test:ascension` le garde : l'adresse de la cible ne vaut aucune carte, elle rend bien
le portrait visé, le grain ne sort pas, et deux envois du même étage rendent la même adresse.

## Ascension — la relecture de la tour

Sur l'écran de fin, **« Revoir les étages »** ouvre les quinze paliers avec leur réponse.
C'est `relireUnEtage` / `relireLaTour` dans `server-ascension.js`, rendu par `.asc-rel`.

⚠️ **LES RÉPONSES N'EXISTENT EN CLAIR QUE SUR LE SERVEUR.** `getFloorDataForClient` les
retire étage par étage pendant la montée — c'est tout le dispositif anti-triche du mode, avec
les jetons d'image. La relecture est le SEUL endroit qui les envoie, et seulement à la fin.
Ne jamais aller les chercher ailleurs côté client : il n'y a pas d'ailleurs.

⚠️ **ELLE PART DANS SON PROPRE MESSAGE**, `ascension-relecture`, et à chaque joueur la
sienne — pas dans `ascension-game-end`, qui va à tout le salon. Deux raisons : avec
`syncEpreuves` décroché chacun grimpe SA tour, et les résultats étage par étage sont
personnels. Un spectateur n'en reçoit donc aucune, et son podium n'affiche pas le bouton.
⚠️ Le client la range dans `asc.relEtages` et jamais dans `gameEndData` : rien ne garantit
lequel des deux messages arrive le premier.

⚠️ **UNE SEULE FORME POUR LES HUIT ÉPREUVES** — `{ n, type, label, consigne, reponses }`, où
chaque réponse est `{ t, s, img, t2, img2 }` (`t2`/`img2` : l'autre bout du fil, la Liaison
seule en a un). L'écran n'en connaît qu'une. Un neuvième type d'étage doit d'abord se
demander s'il ne rentre pas dans celle-là plutôt que d'ajouter un gabarit.

⚠️ **ON N'ENVOIE QUE LA RÉPONSE, JAMAIS LA GRILLE.** L'Intrus pose vingt-quatre visages pour
en faire trouver trois ; renvoyer les vingt-quatre pèserait huit fois le message sans rien
dire de plus.

**Trois issues par étage, pas deux.** `pp.resultats` est un objet creux `{ indice: bool }`
rempli par `advancePlayerToNextFloor` — et un étage ABSENT n'est pas un échec : c'est un
étage jamais atteint, ou celui qu'on avait sous les yeux quand la partie s'est arrêtée. Les
peindre en rouge serait un mensonge, ils s'affichent éteints avec un tiret.

ℹ️ Le palier se note **avant** `nextFloor` : `pp.floor` ne vaut l'étage joué qu'à cet
instant-là, et sur un échec c'est `startPlayerFloor` qui le bougera beaucoup plus loin.

ℹ️ La tour se lit du **sommet vers le sol**, l'inversion se fait dans `relPaliers` et nulle
part ailleurs (`relResultats` est indexé sur l'ordre du serveur). Le repère « tu t'es arrêté
ici » se pose **au-dessus** du dernier étage touché, et le panneau s'ouvre dessus : on arrive
sur sa propre montée, pas sur six paliers gris.

⚠️ **LE PANNEAU A DEUX TAILLES, et la version TÉLÉPHONE est la BASE.** Les règles de base
donnent 36 rem de large et des portraits de 42 px ; un bloc `@media (min-width: 561px)` monte
l'ensemble d'un cran — 54 rem, portraits à 54 px, textes au-dessus — parce qu'on vient y
reconnaître des VISAGES et qu'à 42 px on les devinait. Ne pas remonter ces valeurs dans les
règles de base « pour ranger » : il faudrait toutes les redescendre dans le bloc téléphone,
et c'est la mécanique qui finit par diverger.
ℹ️ Une paire de Liaison est bornée à 42 rem et centrée : ses deux moitiés sont en `flex: 1`
pour que les cinq flèches tombent sur la même verticale, et étirées sur 54 rem le nom de
gauche se retrouvait à dix centimètres de sa flèche.

Suite : `npm run test:asc-relecture` — les huit épreuves savent répondre, aucun identifiant
anonymisé n'atteint l'écran, les images partent sous jeton, et la réponse relue est recoupée
avec `getFloorAnswers`, celle qui corrige pendant la partie. ⚠️ **Sans serveur ni base** :
finir une vraie partie d'Ascension appelle `onGameEnd`, qui écrit en production.

## Fichiers de données

- `bombdata.json` / `bombimages.json` — persos BombAnime par série + images. Les images sont des
  **liens directs vers les portraits MyAnimeList** (225×350, rien de téléchargé), fabriqués par
  `npm run bomb:images -- <Série>` (essai à blanc ; `--ecrire` pour écrire). Le rapprochement se
  fait sur le NOM : relire le rapport (ambigus, sans portrait), corriger dans `MANUEL` du script.
  **Dix-huit séries sont faites** (8 déc. 2026, 4 868 images) : Naruto, puis One Piece (724),
  MHA, Bleach, Fairy Tail, DBZ, JoJo, Black Clover, Gintama, HxH, Demon Slayer, SNK, JJK, Reborn,
  FMA, Death Note, Chainsaw Man. Une série = une entrée de `SERIES` dans
  `scripts/bomb-images-mal.js`, avec **les identifiants MAL de toutes ses saisons** : un
  personnage n'est au casting que des saisons où il paraît, une seule saison en perd la moitié.
  Manganime, Studio et Prota sont écartés exprès.
  ⚠️ **MAL rend des 504 en rafale** : le script réessaie trois fois par page. Avant ça, une
  écriture One Piece s'était arrêtée à 253 images **sans rien dire** — une page perdue est un
  personnage absent, pas une erreur.
  ⚠️ Les correspondances ambiguës se relisent : le rapprochement par nom a donné KATSUO →
  Katsura et GEORGE JOESTAR II → George I. Chainsaw Man reste bas (30) : ses noms sont en
  français et viennent de la partie 2 du manga, que l'anime n'a pas.
  🎮 **Pokémon passe par PokéAPI**, pas par MAL (`npm run bomb:images:pokemon`, même essai à
  blanc / `--ecrire`) : les noms FRANÇAIS viennent du CSV `pokemon_species_names` (langue 5),
  l'image est l'**official-artwork**, 475×475 et CARRÉE. D'où une règle à part dans
  `home-bombanime-papier.css` (`img[src*="official-artwork"]` : `contain` + 6 % de marge) —
  en `cover` comme les portraits, une illustration carrée dans un cadre haut coupait les ailes
  et les queues. Le rapprochement a fait remonter quatre fautes de `bombdata.json`, corrigées
  (TRIOPIKEUR, RHINOFEROS, GRAINIPIOT, COURROUSINGE) ; GOGOGO reste, faute d'avoir trouvé lequel.
  ⚠️ **Le serveur lit `bombimages.json` au démarrage** : une série ajoutée ne s'affiche
  qu'après un redémarrage.
- `bombcounts.json` — **produit**, ne pas éditer à la main : combien de PERSONNAGES par série,
  et non combien de noms. ⚠️ Les deux diffèrent de **28 %** : une série liste ses alias comme
  autant d'entrées (« GOKU », « SON GOKU », « KAKAROT »), et citer l'un condamne les autres —
  One Piece annonçait 927 là où l'on ne peut en citer que 689. Et le regroupement ne vient
  **pas que de `character-variants.js`** : la règle du MOT ENTIER relie « Mihawk » à « Dracule
  Mihawk » sans qu'aucune entrée ne le dise, et c'est de là que vient le gros de l'écart.
  Le compte se fait donc avec `getAllNamesToBlock`, la vraie fonction du jeu — un compte fondé
  sur une autre règle serait faux autrement, ce qui est pire que faux pareil.
  `npm run bomb:compter` le régénère, **à relancer après chaque ajout dans `bombdata.json`**.
  ⚠️ Pas de calcul au démarrage : il prend **25 s** (O(n²) par série, deux expressions
  régulières par paire, sur 8 854 noms) en bloquant la boucle du processus, où vivent TOUS les
  salons. Le fichier vieillit, donc le serveur ne lui fait pas confiance les yeux fermés : il
  compare le nombre de noms vu à celui qu'il a, et **toute série qui a bougé retombe sur son
  compte brut**, nommée au démarrage. Jamais de chiffre faux, au pire un chiffre trop généreux.
- `bomb-anilist.json` — **produit**, le second étage du filtre **Manganime** de BombAnime
  (7 déc. 2026) : 100 000 œuvres AniList et leurs 310 000 titres, fabriqués par
  `npm run bomb:anilist` depuis `~/Documents/ShonenMaster/data/media-full.jsonl` (hors dépôt).
  Lecture et règles dans `bomb-anilist.js`, rapport sous `/prototypes/bomb-anilist`.
  ⚠️ **La liste manuelle passe d'abord et n'est jamais contredite** : exact, forme souple, PUIS
  AniList, PUIS la tolérance — un titre exact n'est pas une faute à corriger. Une clé qui est le
  nom d'une de tes entrées lui appartient, quoi qu'AniList dise.
  ⚠️ **Une œuvre = l'œuvre d'origine** : saisons, suites, films, l'anime et son manga. Citer
  l'une bloque tous ses noms ET tes entrées qui la désignent (`bombNomsABloquer`, un jeton
  `§AL<n>` par œuvre dans `usedNames`). Tes groupes de `character-variants.js` gagnent toujours
  sur une chaîne de suites (DB ≠ DB Super, Yu-Gi-Oh ≠ GX).
  🔤 **Une lettre d'écart depuis le 30 déc. 2026** (`corriger`, « angerl voice »), en tout dernier étage :
  huit lettres au moins, une seule œuvre possible, sinon refus. Avant lui, la clé ne réécrit que le même titre (casse, ponctuation,
  ou→o), et garde `+ % & !` — « Blood » et « Blood+ » restent deux œuvres. Seule libéralité :
  une mention de saison en fin de saisie est retirée.
  ⚠️ **On affiche ce que le joueur a TAPÉ**, et c'est ce qui nourrit son alphabet — afficher
  le titre anglais d'AniList donnerait les lettres de « The Devil is a Part-Timer! » pour
  « Maou ».
  ⚠️ **À relancer après chaque ajout au Manganime.** Une entrée inconnue du fichier marche
  (la liste passe d'abord) mais n'est rattachée à aucune œuvre : on pourrait la citer puis son
  titre AniList. Le serveur les compte et les nomme au démarrage.
  🖼️ **Chaque œuvre porte sa JAQUETTE AniList** (10 déc. 2026), troisième champ de `o` :
  « anime/<fichier> », recomposé par `jaquetteDe(w)` en lien direct vers le format `medium`
  (230×320, celui des portraits MAL). C'est celle de la fiche de TÊTE — « Shippuden » montre
  Naruto, l'œuvre étant une. Le serveur l'envoie dans `characterImage` comme un portrait ;
  une entrée manuelle hors AniList n'en a pas. 100 264 œuvres sur 100 310, +2,4 Mo.
  ℹ️ Coût : ~40 Mo de mémoire, 1 à 1,4 s de lecture **au démarrage** (jamais en partie).
  ⚠️ Versionné comme `anilistdata.json`, pour la même raison : la source vit hors du dépôt.
  `NE_PAS_RATTACHER` dans le script écarte PHANTOM BLOOD et BATTLE TENDENCY, que la série TV
  de 2012 aurait fondues dans JOJO. `npm run test:bomb-anilist` (sans serveur, sur les VRAIES
  fonctions découpées dans server.js) : chaque entrée acceptée sous le même nom qu'avant, rien
  qu'elle bloquait de perdu, les cas du chantier en manche simulée, et la vitesse.
- `rushdata.json` — les portraits du Rush : **927 personnages sur 201 séries** (703 dans
  « Tout », les 224 autres portant `exclusif: true`, réservés à Romance et Sport). Un ajout
  demande quatre champs — `id`, `nom`, `anime`, `img` — et un `alias` facultatif.
  ⚠️ **Les filtres Big 3 et Mainstream désignent des SÉRIES, pas des personnages** : rien ne
  s'écrit sur l'entrée, l'appartenance se déduit de `anime`. On n'y met donc un personnage
  qu'en y mettant toute sa série. Seuls Romance et Sport se posent personnage par personnage
  (`filtres: [...]`), parce qu'ils portent `parPersonnage: true`.
  ⚠️ **L'`id` N'EST PAS une réponse acceptée** — seuls `nom` et `alias` le sont, et
  `rushNormaliser` ne garde que `[a-z0-9]` : un alias qui ne diffère du nom que par un tiret,
  un point ou une majuscule (« Chichi » pour « Chi-Chi ») ne sert à rien.
  ⚠️ **Deux personnages peuvent porter le même nom** — Yuno (Black Clover) et Yuno (Mirai
  Nikki), King (Nanatsu) et King (One Punch Man). Ce n'est pas un défaut : chaque portrait est
  corrigé contre SES formes à lui. Ce qu'il ne faut pas, c'est deux homonymes **dans la même
  série** — là, l'un des deux portraits deviendrait indevinable.
  ℹ️ Deux pages de travail, toutes deux **instantanées** : `npm run rush:page` liste la banque
  série par série, et `npm run rush:candidats` montre les personnages de Clash **absents** du
  Rush, triés par favoris MAL, avec des cases à cocher. ⚠️ Le rapprochement de la seconde se
  fait sur trois clefs (fichier, `id`, nom+série) et **ne voit pas un personnage déjà présent
  sous un AUTRE nom** : MAL rend « Dot » pour Dot Pixis, que le Rush appelle `pixis` — il
  ressortait donc comme candidat. Relire les noms reste nécessaire.
- `clash-episodes.json` — l'axe **Épisodes** de Clash : **223 séries**, de 6 à 1 234 épisodes.
  **Produit** par un relevé de l'API MAL, mais **retouché à la main** et donc versionné tel quel,
  pas régénérable d'une commande. Chaque entrée : `nom`, `malId`, `titre`, `episodes`, `saisons`,
  `enCours`, `debut`, `img`, `membres`, `note`, plus `corrige` ou `eclateDe` là où il a fallu
  trancher.
  👁️ **ON LE RELIT À L'ŒIL, et il y a une page pour ça** : `npm run clash:episodes` régénère
  `clash-episodes.html` (servi sous `/prototypes/clash-episodes`). Trois choses y servent la
  relecture et rien d'autre — le nombre est posé **sur** la jaquette (on reconnaît la série à
  son image, le chiffre doit tomber sous le même regard), chaque carte **ouvre sa fiche MAL**,
  et le **titre MAL s'affiche sous le nom quand ils diffèrent**, ce qui révèle qu'on a relevé la
  mauvaise œuvre. Même instantané et même mise en garde que `clash:page` : à relancer après
  chaque retouche, sinon elle montre les nombres d'avant sans rien dire.
  ⚠️ **`episodes` compte TOUTE LA FRANCHISE**, pas la première saison : c'est le chiffre qu'un
  joueur a en tête (Naruto 720, pas 220). Le relevé remonte à la racine (`prequel`) puis
  redescend la chaîne des `sequel`, en **traversant les ponts non-TV** — films et OVA — sans les
  compter. Six modes d'échec silencieux ont été trouvés et fermés en chemin, tous donnant un
  nombre *plausible* : un `media_type` absent des relations (1 saison partout), une chaîne
  démarrée au milieu (Frieren à la S2), un film pris pour une suite (Demon Slayer à 26 au lieu
  de 63), un OVA d'un épisode qui coupait la chaîne (Spice and Wolf à 13 au lieu de 25), et des
  chaînes qui dérivaient vers une **autre série** (Naruto absorbait Boruto, Inuyasha absorbait
  Yashahime). D'où les corrections à la main.
  ⚠️⚠️ **UN SEPTIÈME, TROUVÉ PAR ADEM LE 7 DÉC. 2026 : un `tv_special` au milieu de la chaîne
  la coupait.** High School DxD annonçait 36 au lieu de 48 — le pont entre BorN et Hero n'est
  ni un film ni un OVA, et la descente s'arrêtait là. Une relecture des 151 chaînes avec les
  ponts `tv_special` traversés a sorti **21 écarts**, dont **six vraies erreurs** du même ordre :
  Black Butler 36 → 70, Hajime no Ippo 75 → 126, Monogatari 52 → 70, Psycho-Pass 33 → 41,
  Bunny Girl Senpai 13 → 26, et Black Clover 180 → 170 (sa suite n'a pas encore diffusé).
  ⚠️⚠️ **ET UN HUITIÈME QUE LE PARCOURS NE PEUT PAS VOIR : une suite que MAL ne déclare PAS
  comme telle.** Steins;Gate 0 et Horimiya: Piece existent, sont des séries TV, et ne figurent
  dans aucune relation `sequel` de leur aînée — donc aucune descente de chaîne ne les trouvera
  jamais. Les deux ont été signalées par Adem, pas par un script (24 → 47 et 13 → 26). **Le
  relevé automatique ne suffit pas, et c'est pour ça que la page de relecture existe.**
  ⚠️⚠️ **UN NEUVIÈME, LE PLUS DISCRET : un SPIN-OFF pris pour la série.** `DanMachi` pointait
  sur **Sword Oratoria**, le *gaiden*, et annonçait **12 épisodes au lieu de 74**. Même mécanique
  que Yugioh — un `malId` qui désigne la mauvaise œuvre — mais sans le signe qui l'avait trahi :
  un gaiden n'est relié par aucun `sequel`, donc la chaîne partie de là ne trouvait **que
  lui-même**, et « 12 épisodes en 1 saison » est un relevé parfaitement cohérent. Ce n'est pas
  l'œil qui l'a vu cette fois mais **`npm run clash:candidats`**, qui reproposait la vraie série
  comme candidate : deux relevés indépendants qui se contredisent valent mieux qu'un relevé sûr
  de lui. ℹ️ Le reste de l'axe a été passé au crible après coup (titres portant `gaiden`,
  `spin`, `movie`, `ova`…) : DanMachi était le seul.
  ⚠️⚠️ **LE MÊME, DANS L'AUTRE SENS : un spin-off que MAL relie BIEN par `prequel`.**
  `Barakamon` annonçait **24 épisodes en 2 saisons**, parce que la remontée des `prequel`
  tombait sur **Handa-kun** — même personnage, écolier, mais une autre série, une autre
  histoire, un autre public. Contrairement à DanMachi, le lien de parenté existe vraiment chez
  MAL : rien dans le relevé ne cloche, et « 24 en 2 saisons » est cohérent. **Seule la question
  « qu'est-ce qu'on répond quand on demande combien d'épisodes fait Barakamon » le tranche** —
  douze. Corrigé à l'insertion des 27 (7 déc. 2026). C'est le pendant de la règle des
  générations plus bas : un lien `prequel`/`sequel` dit que deux œuvres se suivent, jamais
  qu'elles sont la même série.
  ⚠️ **Les films sont EXCLUS de l'axe** : à « 1 épisode », ils ne posent pas une question.
  ℹ️ Les séparations sont des **décisions d'Adem** (7 déc. 2026) : Fate éclaté en 2006 / Zero /
  UBW, Berserk en ses deux adaptations, Magi sans ses spin-off, Monogatari d'un bloc, et
  **Dragon Ball éclaté en quatre** — Dragon Ball (153), Z (291), GT (64) et Super (131), chacun
  son entrée. « Comme on parle d'épisodes faut pas compter Z ou GT, juste Dragon Ball. »
  ℹ️ Puis **FMA**, **Hunter x Hunter** et **Spice and Wolf**, deux adaptations chacun :
  Fullmetal Alchemist Brotherhood (64) et Fullmetal Alchemist (2003) (51) ; Hunter x Hunter
  (2011) (148) et Hunter x Hunter (1999) (62) ; Spice and Wolf (2008) (25) et Spice and Wolf
  (2024) (25). ⚠️ Ce dernier est un **remake**, pas une suite — « spice and wolf remake a part
  entier » (Adem, 7 déc. 2026) : la chaîne MAL ne les relie pas, et l'entrée unique de 50
  additionnait deux fois la même histoire.
  ⚠️ **Renommer une entrée renomme son fichier de jaquette** —
  le nom de l'image est `identifiant(nom)`, recalculé des deux côtés : l'oublier rend une carte
  sans image, et le duel se joue quand même sans qu'aucune assertion ne s'en plaigne.
  ℹ️ HxH 1999 vaut **62 et non 92** : la série s'est poursuivie en OVA (Greed Island, 30
  épisodes), et les OVA sont exclues de l'axe partout ailleurs. Et
  **pas de mention « toutes saisons » sous le nombre** : « si on voit pas de saison, logiquement
  on pense à toutes saisons ».
  ⚠️⚠️ **UNE GÉNÉRATION DE HÉROS N'EST PAS UNE SAISON, et c'est le piège le plus fréquent de
  l'axe** — la chaîne MAL, elle, ne fait pas la différence. Quatre entrées le disent déjà :
  Naruto sans Boruto, Inuyasha sans Yashahime, **Saint Seiya sans Omega** (la relecture propose
  211, c'est non), et **Yugioh réduit à Duel Monsters**, soit **224** et non 585 — les 585
  empilaient GX (180) et 5D's (154), deux autres générations, plus la série Toei de 1998 (27),
  qui est une autre *adaptation* (le cas des deux Berserk). ⚠️ Le `malId` de Yugioh a changé
  avec le nombre : il pointait sur la série Toei, racine de la chaîne. **Un nombre et
  l'identifiant qui le porte ne peuvent pas désigner deux œuvres** — sinon le lien de la page de
  relecture ouvre la mauvaise fiche et la relecture suivante repart du même faux départ.
  ℹ️ Pokémon garde ses 1 234 : ses douze saisons sont le même Sacha, pas douze générations.
  Chaque décision est écrite dans le `corrige` de l'entrée, pour que la prochaine relecture ne
  la repropose pas.
  ℹ️ **39 séries ajoutées d'un coup le 7 déc. 2026** (157 → 196, 13 455 épisodes), choisies par
  Adem sur `/prototypes/clash-candidats`. Le **nom affiché** est le seul champ qu'aucun relevé
  ne tranche : on garde le romaji là où c'est le nom qu'on emploie (Owari no Seraph, Kyoukai no
  Kanata, Zero no Tsukaima, Youjo Senki, Kekkai Sensen), l'anglais là où c'est lui (Tower of
  God, To Your Eternity, A Certain Magical Index, Hell's Paradise), et l'abrégé quand il EST le
  nom (Wotakoi, Haganai, Nagatoro, Haruhi Suzumiya) — exactement comme Tensura, Saiki K et
  Konosuba avant eux.
  ⚠️ **`enCours` se lit sur la DERNIÈRE saison, jamais sur la tête de chaîne** : « A Certain
  Magical Index » est finie depuis 2008, c'est sa suite la plus récente qui décide. Les 39 ont
  été mesurées en redescendant leur chaîne (94 requêtes), pas devinées — le champ ne sert qu'à
  une pastille de la page de relecture, et une pastille fausse se croit sur parole.
  ℹ️ Deux cas laissés ouverts exprès : **Trigun** vaut 26 (la série de 1998) — *Stampede* (2023,
  12 ép.) est une autre **adaptation**, donc sa propre entrée le jour où on la veut, comme les
  deux Berserk. Et **A Certain Magical Index** vaut 74 sans *Railgun*, qui est un spin-off : la
  leçon DanMachi, dans l'autre sens.
  ℹ️ **Puis 27 de plus le même jour** (196 → 223, 14 057 épisodes), même page, même règle de
  nommage : romaji gardé (Sakamoto desu ga?, Ousama Ranking, 3-gatsu no Lion, Ore Monogatari!!,
  Rokka no Yuusha, Domestic na Kanojo), anglais quand c'est lui (Kaiju No. 8, qui est le titre
  officiel du manga), et **trois abrégés qui SONT le nom** — Oreimo, WataMote, Hanako-kun.
  Une seule correction dans le lot, Barakamon, décrite plus haut.
  ⚠️ **223 jaquettes dans `src/img/animepic/`** (WebP ~400×600, 7,6 Mo). Le nom du fichier est
  l'`identifiant()` du nom de la série, calculé **des deux côtés** : un écart rend une carte sans
  image, et seulement sur les séries dont le nom porte une ponctuation. `npm run test:clash`
  vérifie que chacune existe, `test:clash-salon` qu'elle se télécharge.
- `codanimedata.json` — le vivier de Codanime : 471 portraits (320 dans le mélange, le reste en `serieSeule`), tirés à 25 par partie. Ils
  viennent de `src/img/rushpic/` et sont servis **sous jeton** : le nom du fichier dirait qui
  c'est, et sur cette grille le portrait EST la carte
- `collectdata.json` — les cartes de Collect : 385 cartes sur 21 animes, chacune avec son
  portrait, son anime et sa classe. Genere depuis `collect-cards.json` (la source v1, gardee
  comme reference) ; portraits dans `src/img/collectpic/`, en WebP.
  ⚠️ Un anime doit fournir **au moins trois** cartes, sinon son set est impossible a reunir
- `ascensiondata.json` — les données d'Ascension. Deux clefs ne servent qu'à **un seul étage** :
  `wordle_words` pour le Wordle, et **`scramble_characters` / `scramble_animes` pour
  l'Anagramme**. ⚠️ L'anagramme se servait auparavant dans `characters` et `animes` en entier,
  filtrés à la volée : on ne pouvait pas en retirer un mot sans le retirer aussi de Devine le
  perso, de Cible, de l'Intrus et de la Liaison. Or cet étage demande du **mainstream** — remettre
  dans l'ordre les lettres d'un personnage qu'on ne connaît pas ne se devine pas, ça se subit —,
  là où les autres vivent très bien avec du plus pointu. Ajouter ou retirer un mot de l'anagramme
  se fait donc **dans ces deux listes, et nulle part ailleurs** ; une entrée absente reste jouable
  partout ailleurs. Chaque nom doit être **un seul mot de lettres, 4 à 10** (mélanger « One Piece »
  n'aurait pas de sens) ; le serveur annonce au démarrage combien il en a retenu et nomme celles
  qu'il écarte. Une liste vidée retombe sur l'ancien filtre : le mode ne peut pas se retrouver
  sans mots.
  L indice affiché sous les lettres — « Reconstitue le nom du personnage · Bleach » — est l anime
  du personnage, et il se **retrouve tout seul par le nom** : le serveur cherche l entrée dans
  `characters`. Écrire le nom suffit donc. Reste le personnage qui n existe nulle part ailleurs :
  il n a pas de portrait, donc rien à faire dans `characters` — l y mettre le ferait tirer par
  Devine le perso, Cible et l Intrus, qui montreraient une carte vide. Pour celui-là on écrit
  `{ "nom": "Ryuk", "anime": "Death Note" }` au lieu du nom seul. Sans indice trouvé ni donné,
  le mot reste jouable et le serveur le nomme au démarrage.
- `src/img/avatarpic/bot/` — les portraits du **partenaire de BombAnime**, et le seul
  endroit du projet ou l on ajoute une image **sans toucher au code** : le dossier est lu
  au demarrage, poser un fichier suffit — et le PREFIXER de `_` le met de cote sans
  le sortir du dossier (`_kon.webp` reste servi, mais ne sort plus au tirage ; un simple
  renommage le remet en jeu, et le demarrage dit combien sont ecartes) — puis `npm run avatars:convertir`, qui traite ce
  dossier AUSSI : aucune liste ne cite ces fichiers, donc un PNG oublie la ne casse rien,
  il pese seulement dix fois son voisin sans que rien ne le signale (503 Ko -> 54 en WebP).
  Le serveur annonce au demarrage combien il en a trouves. Ils
  sont tires au sort a la creation du bot PUIS a chaque depart de manche — le salon n est
  pas refait entre deux manches, le tirage du depart est donc ce qui le fait changer.
  ⚠️ Ils sont **hors de `AVATARS_AUTORISES`** : le tiroir de l accueil ne les propose pas
  et aucun joueur ne peut les porter. Ils voyagent a part dans `/api/avatars` (clef
  `bots`), uniquement pour leur jeton de version — sans quoi un fichier remplace resterait
  en cache un an, le dossier etant servi en « immutable ».
- Les **questions du quiz** vivent en base Supabase (table `questions`). Ajout/édition via la page
  `/question` protégée par `QUESTION_ADMIN_CODE`.

## 🔒 RLS — depuis les comptes, la clef `anon` est dans la page

⚠️ **Toute table du schéma `public` doit avoir RLS activé.** Ce n'était pas vrai avant la v2 et
ça ne se voyait pas : en v1, seul le serveur parlait à Supabase, avec `service_role`. La connexion
par compte a mis la clef `anon` dans le navigateur (`/api/auth-config` — elle est **publique par
conception**, Discord en a besoin), et à partir de là **ce qui protège une table n'est plus le
secret de la clef, c'est RLS**.

Mesuré le 14 novembre 2026, avec la seule clef `anon`, depuis l'extérieur : `questions` rendait
**les 1 965 questions avec `coanswer`**, c'est-à-dire la bonne réponse ; `users` les 380 pseudos
et identifiants Twitch de la v1 ; `visits` **28 981 lignes avec `twitch_username` et
`user_agent`**. Dix autres tables suivaient. Seules `comptes` et `game_history` étaient fermées.

Le correctif est dans [docs/fermer-rls.sql](docs/fermer-rls.sql) : RLS activé, **sans aucune
politique**. Ça ne casse rien — `service_role` ignore RLS, et c'est la seule clef qui lit ces
tables (`dbs.js` pour tout le jeu, et le workflow `keep_alive`, vérifié). Le navigateur ne lit
que `comptes`, qui garde la sienne.

ℹ️ Le réflexe à garder : **une table créée ici part ouverte.** Supabase accorde `select` au rôle
`anon` par défaut, et le bandeau « UNRESTRICTED » du Table Editor est la seule chose qui le dit.

## Tables Supabase (via `dbs.js`)

Lues et écrites : `questions`, `choice_questions`, `comptes`, `game_history`,
`bombanime_suggestions`, `reported_questions`, `retours`, `keep_alive`.

⚠️ **L'historique des questions d'un joueur n'est pas une table** : c'est la colonne
`comptes.questions_vues` (`integer[]`, [docs/questions-vues.sql](docs/questions-vues.sql)), lue une
fois au lancement de la partie et réécrite une fois à la fin. La table `used_questions` de la v1,
qui faisait ça en une ligne par question vue, a été supprimée.

Les tables de comptes de la v1 (`users`, `games`, `player_games`, `titles`, `badges`,
`shop_items`, `user_purchases`, `visits`) ne sont plus lues ni écrites —
[docs/tables-v1-a-supprimer.sql](docs/tables-v1-a-supprimer.sql) les supprime, sauf `shop_items`
qu'on garde le temps du chantier boutique.

Le workflow GitHub `.github/workflows/main.yml` ping `keep_alive` 3x/semaine pour éviter la mise en
veille du projet Supabase free tier.

## Mettre en ligne

🔄 **Chaque redémarrage recharge la page de tout le monde, même en pleine partie** (Adem, 31 déc. 2026) : la partie est morte
avec le processus, et un onglet se rebranchait sinon en gardant l'ancienne version. Le serveur envoie `version` à la connexion
(`DEMARRAGE`), la page recharge si elle change. Une page sans `query.maj` (d'avant ce mécanisme) reçoit `force-refresh`.

Le travail se fait sur `v2` ; `main` est ce que Heroku déploie et n’en est jamais
qu’un ancêtre — personne ne commite dessus directement. Deux lignes suffisent donc,
sans changer de branche :

```bash
git push origin v2        # sauvegarde la branche de travail
git push origin v2:main   # avance main, ce qui déclenche le déploiement
```

Le second push est refusé si `main` a divergé — c’est le garde-fou : il ne
réécrit jamais rien. Dans ce cas seulement, il faut fusionner à la main.

Sur Heroku, vérifier que `NODE_ENV=production` est posée : sans elle, les bots
de mise au point et `/admin/ascension/solution` resteraient ouverts.
ℹ️ `CLASH_CODE` ne sert plus à rien depuis la 1.4 (10 déc. 2026) : Clash est ouvert à tous et
la garde qui la lisait est retirée.

## Accès

- `/` : le jeu (saisie du pseudo puis lobby).
- `/XXXX` : **le meme jeu, code du salon deja rempli** — l hote colle un lien dans son
  chat au lieu d epeler quatre caracteres, ce qui retire deux gestes au viewer. Le client
  lit le code a l ouverture et rejoint tout seul, une seule fois, jamais si une partie est
  deja en cours.
  ⚠️ Le motif est volontairement ETROIT (quatre caracteres de l alphabet des codes, ni I,
  ni L, ni O, ni 0, ni 1) : un `/:code` plus large avalerait `/question`, `/prototypes`,
  `/saisie` et tous les fichiers servis a la racine. Les minuscules passent, le client
  remet en majuscules. Un code inconnu sert la page quand meme — c est le client qui dit
  « code invalide » ; un 404 laisserait un ecran blanc a qui a clique trop tard.
  🔗 **Son aperçu** (Discord, WhatsApp, X) : si le salon est ouvert, la route réécrit les balises
  `og:` — titre « Salon K7QF · BombAnime — rejoins la partie » et la vignette du MODE,
  `src/img/og-salon-<mode>.jpg`. ⚠️ Ces images sont **fabriquées d'avance** par `npm run apercus`
  (serveur lancé à côté), depuis `/prototypes/apercu-salon` : aucune bibliothèque d'image côté
  serveur, le code vit dans le TITRE. À relancer quand on touche à la page source. L'adresse porte
  `?v=` + la date du fichier, sinon Discord garderait l'ancienne vignette en cache. Salon inconnu :
  l'aperçu du site, inchangé. ℹ️ Twitch, lui, n'affiche aucun aperçu dans son chat.
- `/admin/*` : plus aucune page, mais les routes HTTP que le client de l'hôte appelle (réglages,
  démarrer, question suivante, camps, exclure). **Toutes exigent le jeton d'hôte**, sauf l'ouverture
  d'un salon — c'est elle qui le crée. L'événement socket `kick-player` le porte aussi.
- `/confidentialite` et `/conditions` : **les deux pages légales**, servies à tout le monde.
  ⚠️ Elles ne sont pas décoratives : **Google refuse de publier l'application OAuth sans un lien
  public vers la politique de confidentialité**, et tant qu'elle reste « en Test », seuls des
  comptes inscrits à la main peuvent se connecter — avec une session qui expire au bout de **sept
  jours**, ce qu'on irait chercher dans le code. Les retirer casserait donc la connexion Google.
  Style dans `src/style/legal.css`, **volontairement indépendant de `home.css`** : celui-ci pose un
  `overflow: hidden` et une hauteur bloquée à `100dvh` sur des pages qui doivent défiler.
  🎴 **Refaite le 7 déc. 2026 dans la DA de l'accueil** (papier, encre, or, pavés à tranche),
  et partagée par les QUATRE pages du pied : conditions, confidentialité, **`/regles`** et
  **`/signaler`**. Même ossature que le classement — sommaire papier collant à gauche, texte à
  droite —, et `src/script/legal.js` allume l'entrée de la section qu'on lit.
  ❓ **`/faq`** (12 déc. 2026) s'y ajoute, même feuille : six rubriques de questions repliables
  (`<details>`), une recherche sans accents qui ouvre et surligne ce qu'elle trouve, et une ancre
  par question (`/faq#rejoindre` l'ouvre — c'est ce qu'on colle en chat). ⚠️ Le texte de chaque
  question est dans un `<span class="f-t">` : le `<summary>` est une grille, et sans enveloppe
  les `<mark>` du surlignage en devenaient des cases. ⚠️ Ses réponses RÉSUMENT des règles
  écrites ailleurs (planchers du classement, XP, Classique à cinq) : une règle qui change se
  change aussi ici. Liée depuis le pied de l'accueil, le tiroir mobile et le pied des cinq autres pages.
  ⚠️ Le sommaire des pages légales est construit **à la main** depuis leurs `<h2 id="sN">` :
  une section ajoutée doit l'être aux deux endroits. Il **disparaît sous 900 px**, sauf sur
  `/regles`, où il passe en grille de deux (huit modes font 7 000 px de page).
  ⚠️ **Le kanji et la couleur de chaque mode sur `/regles` sont RECOPIÉS de `modes[]`
  (app.js)** — un mode qui change de kanji là-bas doit le changer ici, et un mode ajouté
  doit y recevoir sa fiche. Clash y a sa fiche depuis la 1.4 (« Six modes »).
  ⚠️ Et leur tableau perd son `min-width` sous 600 px : mesuré, il tenait 500 px dans un cadre de
  350, donc il fallait le **balayer de côté** pour lire la seconde colonne. La page, elle, ne
  débordait pas — l'`overflow-x` du cadre jouait son rôle —, donc le défaut est **invisible à qui
  ne mesure que le défilement de la page**.
- `/prototypes/*` : pages de travail sur le visuel (boutons, timer, cœurs, HUD, podium, icônes…).
  Dont `/prototypes/rush-passage` : six facons d enchainer les portraits du Rush.
  Et `/prototypes/rush-multi` : le multiplicateur RETENU, isole hors d une manche
  pour qu on puisse le regler sans jouer, avec le vrai bareme deroule a cote.
  Et `/prototypes/bomb-visuel` : six visuels de la bombe de BombAnime, joues en vrai
  sur une seule horloge. Deux contraintes y decident : la bombe DESIGNE quelqu un
  (d ou le curseur d angle) et elle est PETITE (d ou celui de taille — une piste qui
  ne tient pas a 44 px ne tiendra pas a huit joueurs).
  Et les deux pages du clic sur une reponse du quiz, qui se lisent dans
  l ordre : `/prototypes/quiz-clic` (neuf facons de rendre le clic plus
  franc, l etat d alors en reference) et `/prototypes/quiz-gicle` (la
  piste retenue — le repere gicle — et huit ajouts possibles). ⚠️ Cette
  seconde page ne donne pas une liste de pistes fermees mais des
  INGREDIENTS : le rail propose des dosages, la table du dessous les
  melange librement, et le melange s ecrit dans l adresse (`#m=…`) pour
  se renvoyer un choix. Retenu : le socle + les eclats.
  Et `/prototypes/code` : cinq facons de demander le code du salon, avec un
  basculeur ordinateur/telephone.
  Et `/prototypes/rush-multi` : cinq facons d afficher le multiplicateur de Rush,
  la meme sequence rejouee en boucle (8, 9, 10 = deblocage, 11, 12, rate).
  Et `/prototypes/collect-duel` : les trois temps du vol — choisir la serie, choisir
  la carte, l arene — trois pistes chacun, rejouables au clic.
  Et `/prototypes/collect-sons` : les cinq gestes de Collect et leurs candidats
  sonores, plus un bouton qui joue une manche entiere — deux sons trop proches ne
  s entendent qu enchaines. Le choix s ecrit dans l adresse.
  Et `/prototypes/collect-attente` : huit facons de dire « il reflechit », posees
  sur un vrai siege, avec un curseur de taille.
  Et `/prototypes/collect-gestes` : quatre pioches et quatre facons de poser un
  set. ⚠️ Les images y sont en chemin ABSOLU (`/collectpic/…`) : une page servie
  sous `/prototypes/` chercherait sinon `/prototypes/collectpic/…`, qui n existe pas.
  Et `/prototypes/modes-mobile` : cinq facons de choisir un mode au doigt.
  Et `/prototypes/clash-mobile` : six facons de poser le VS quand les deux cartes
  s empilent, aux vraies mesures du jeu. ⚠️ Un CURSEUR DE HAUTEUR (640 a 900) le
  traverse : sur cet ecran c est la hauteur qui decide de tout, et une piste qui ne
  tient qu a 812 n en est pas une. Retenu : D, le tampon de cote.
  Et `/prototypes/collect-lueur2` : le second tour, en beaucoup plus violent —
  arc electrique, double flux conique, circuit, neon liquide, eclats irreguliers.
  Et `/prototypes/collect-lueur` : six facons de signaler une carte dont on tient
  deja la serie, eprouvees a une, trois et cinq cartes allumees a la fois.
  Et `/prototypes/collect-hud` : le chrono, la pioche et les boutons d action de
  Collect, quatre pistes chacun — le chrono y tourne pour de vrai.
  Et `/prototypes/collect-triangle` : trois facons d afficher le triangle des classes
  en permanence — il n est pas decoratif, un joueur qui ne le comprend pas rate 99 %
  de ses vols contre 86 % de reussite pour celui qui choisit sa classe.
  Et `/prototypes/bomb-ellipse` : le cercle de BombAnime contre l ellipse,
  avec un curseur de joueurs et les mesures sous chaque telephone.
  Et les trois pages du cadenas « deja cite », qui se lisent dans l ordre :
  `/prototypes/bomb-cadenas` (huit facons de le dire, et l etat des lieux en
  reference), `/prototypes/bomb-cadenas2` (six dilatations, ce qui les separe
  etant la longueur du PALIER a l echelle 1), et surtout
  `/prototypes/bomb-cadenas3` — **un banc de reglage**, chaque nombre sur un
  curseur, qui RECRACHE LE CSS a coller. Les animations y sont fabriquees en JS
  parce qu un pourcentage de `@keyframes` ne peut pas etre une variable ; c est
  le CSS produit qui part en jeu, jamais ce JS. ⚠️ Le ralenti de la barre ne
  touche a aucune valeur exportee, sinon on regle au ralenti et on livre du
  ralenti. Les reglages s ecrivent dans l adresse, pour se renvoyer un choix.
- `/admin` : **le panneau du site**, pour Adem seul. Cinq onglets — **Vue d ensemble**,
  **Comptes**, **Questions** (la banque : ajouter, lister, modifier, supprimer),
  **Vrai / Faux** et **Suggestions** (les personnages proposes depuis BombAnime). Chaque
  onglet ne va chercher ses donnees qu a sa premiere ouverture.

  🚩 **L onglet Signalements** (12 déc. 2026) lit `reported_questions`, que le drapeau de
  l hote remplit depuis septembre et que RIEN n affichait. Chaque signalement montre la
  question TELLE QU ELLE EST EN BANQUE (jointe par `question_id`, reponses et bonne reponse
  comprises), dit si elle a ete modifiee depuis, et ouvre la fiche (« Modifier la question »).
  ⚠️ Ce bouton charge la banque s il le faut : `ouvrirForm` lit `QUESTIONS`, que seul l onglet
  Questions remplit, et sans elle il ouvrirait « Ajouter » — un doublon au lieu d une
  correction. ⚠️ Seule exception a la regle du chargement differe : sa pastille est lue des
  l entree, une alerte qu il faut ouvrir pour voir n alerte personne. Routes
  `/admin/site/signalements` et `/admin/site/signalement` (traite / supprimer, colonne
  `resolved`), derriere `gardePanneau`.

  🖼️ **Le fond d accueil de chaque compte** se lit dans l onglet Comptes (2 janv. 2027) : `comptes.fond_pc` et `fond_mob`
  ([docs/fonds-choisis.sql](docs/fonds-choisis.sql), à passer à la main), écrits par l événement `mon-fond` à la connexion et à
  chaque changement. Le jeu, lui, lit toujours `localStorage`. Vide = le joueur n est pas revenu depuis, `auto` = Aléatoire.

  👤 **L onglet Comptes** liste les inscrits avec leur niveau (calcule par le serveur depuis
  `src/script/niveaux.js`, jamais recalcule dans la page), leur XP, leurs parties et leurs
  victoires. Tout s y corrige **sur place** — un clic sur le pseudo ou sur le titre, on tape,
  Entree : une modale par champ, sur une vue qu on ouvre justement pour corriger deux choses,
  personne ne s en servirait. C est la lecon des suggestions.
  ⚠️ Les deux gestes IRREVERSIBLES — **remettre les compteurs a zero** et **supprimer le
  compte** — exigent le SECOND mot de passe, `QUESTION_DELETE_CODE`, le meme que pour effacer
  une question. Etre entre dans le panneau ne suffit pas a effacer le profil de quelqu un.
  ⚠️ **« Supprimer » efface l utilisateur SUPABASE**, pas seulement sa ligne de profil
  (`auth.admin.deleteUser`, le `on delete cascade` fait partir le reste). Effacer la seule
  ligne de `comptes` n aurait rien supprime : l identite serait restee, le joueur se serait
  reconnecte et aurait retrouve une ligne neuve a zero — une remise a zero, pas une
  suppression, et le bouton aurait menti. ℹ️ Ce n est pas pour autant un **bannissement** :
  il peut revenir avec le meme Discord et repartir d un compte neuf. Il n existe aucune liste
  noire sur ce projet.
  `npm run test:comptes-panneau` tient le tout — il **fabrique son propre compte** (un
  utilisateur Supabase sur un domaine `.invalid`, qui ne peut exister nulle part), s en sert
  pour les deux gestes destructeurs, puis le supprime. Sans ca, eprouver « remettre a zero »
  coutait l XP de quelqu un, donc on ne l aurait pas eprouve.
  ⚠️ `codeBackOffice()` accepte desormais DEUX clefs : `adminCode` =
  `QUESTION_ADMIN_CODE` (la porte historique, dont `/saisie` se sert encore) et l en-tete
  `X-Admin-Code` = `PANEL_ADMIN_CODE`. Le panneau est la porte LARGE — il ouvre deja
  l historique du site et sa suppression —, donc qu il ouvre aussi les questions ne lui
  donne rien de plus. **La reciproque reste fausse** : le code des questions n ouvre
  toujours pas le panneau. `npm run test:banque` tient les deux sens.
  ⚠️ Une suggestion se **corrige sur place** avant d etre acceptee : un clic sur
  le nom (ou la serie) le change en champ, Entree valide, Echap annule
  (`/api/update-suggestion`, borne a 80 / 60 caracteres). Les joueurs la tapent en
  pleine partie, les fautes sont la regle — et « Accepter » ne fait que marquer un
  statut : c est la liste des acceptees qu on recopie ensuite A LA MAIN dans
  `bombdata.json`, donc une faute non corrigee y reste. Un refus de la base REMET
  l ancien texte a l ecran, sans quoi on croirait la correction enregistree.
  ⚠️ Le bouton **spoil** de la liste appelait `toggleSpoil()`, une fonction qui
  n existait NULLE PART dans l ancienne page : il ne faisait rien depuis toujours, en
  silence. Il passe maintenant par `/api/update-question`, qui exige la question ENTIERE
  — n envoyer que le drapeau effacerait les six reponses.
  La **Vue d ensemble** tient sur un seul ecran :
  ce qui se joue EN CE MOMENT (salons ouverts, leur HOTE, joueurs dedans, temps
  de partie — rafraichi seul toutes les 10 s), les compteurs, le classement des
  modes AU TEMPS et non au nombre (une partie de BombAnime pese dix manches de
  Rush), et la liste des parties a cote. Toutes les parties y sont montrees, y
  compris celles a deux joueurs.
  ⚠️ Deux compteurs de presence, a ne pas confondre : `surLeSite` compte TOUTES
  les sockets ouvertes (accueil et saisie de pseudo compris), `joueursEnLigne`
  seulement ceux qui sont DANS un salon.
  ⚠️ Seul le DIRECT se rafraichit tout seul (10 s) ; l historique est lu UNE
  FOIS a l entree. Un bouton dans l en-tete relit tout — direct, historique, et
  ce qui est deja charge dans les autres onglets, rien de plus : rouvrir la
  banque de questions pour voir une partie de plus ferait une requete paginee
  pour rien.
  La vignette d un salon porte un bouton qui ouvre la liste de ses joueurs —
  avatar, couronne pour l hote, marque « bot ». L URL de l avatar est fabriquee
  par le SERVEUR (`srcAvatarServeur`), jeton de version compris : la recomposer
  dans la page la ferait diverger de `srcAvatar()` cote jeu, et le dossier est
  servi en « immutable » pour un an. ⚠️ Elle ne s affiche
  QUE sur demande : montree d office dans une bulle, a quinze joueurs, elle
  debordait et personne ne la lisait. La modale se rafraichit avec le direct et
  dit si le salon a ferme pendant qu on le regardait.
  ⚠️ L hote d un salon : le jeton dit qu on EST l hote, il ne dit pas QUI. Le
  client envoie son `playerId` a l ouverture (`gameState.hostPlayerId`), et le
  panneau le resout au moment d afficher. La resolution se fait **sur le champ**
  `playerId` des valeurs : `gameState.players` est indexee par **socket.id**, un
  `get(hostPlayerId)` rend toujours `undefined`.

  Chaque partie garde ses **reglages** (`game_history.reglages`, jsonb) :
  `reglagesDeLaPartie()` les releve A LA FIN — l hote a pu les changer entre
  l ouverture et le depart — et un point info les montre TOUS a cote du mode,
  mode par mode.
  ⚠️ **La bulle est une grille a DEUX COLONNES, et ce n est pas un choix de
  forme.** Le tableau defile dans un cadre en `overflow-y: auto` : une bulle
  posee en absolu y est COUPEE des qu elle depasse. A onze reglages en
  Classique, une liste d une seule colonne faisait deux cents pixels de haut
  et se perdait hors du cadre ; appariees, les memes tiennent en six lignes.
  L hote garde la derniere ligne pour lui seul — ce n est pas un reglage.
  ⚠️ **Une ligne absente veut dire « on ne sait pas », pas « non ».** Les
  parties d avant l ajout d un reglage ne le portent pas : on saute la ligne
  plutot que d afficher un vide, qui ferait croire que la partie s est jouee
  sans. D ou le test sur `undefined`, jamais sur la verite de la valeur — un
  `g.jokers &&` mangerait un faux legitime, et `limite: 0` veut dire « aucune
  limite par portrait », pas « pas de reglage ».
  ⚠️ **Ce qui n est pas ecrit a la fin d une partie est perdu pour toujours** :
  on ne peut pas y revenir apres coup. Un reglage ajoute a un mode doit donc
  etre ajoute a `reglagesDeLaPartie` LE MEME JOUR, sinon les parties de
  l intervalle ne l auront jamais.
  ⚠️ Trois pieges ici :
  - La colonne est arrivee APRES la table. Sans elle, l insertion entiere
    echouait et l on perdait TOUT l historique, pas seulement les reglages. Le
    serveur reessaie donc sans, une fois, et retient que la colonne manque
    (`colonneReglagesOk`). Les parties d avant rendent `null` : le panneau
    n affiche alors aucun point info, plutot qu un rond vide.
  - `recentGames` part tel quel sur **`/api/home-stats`, qui est publique** : on
    y pousse une copie SANS les reglages, sinon la serie et le bareme de chaque
    partie sortiraient sur l accueil. Le trou ne se voyait qu apres la premiere
    vraie partie terminee — au demarrage, `loadRecentGamesFromDb()` refabrique
    des entrees propres.
  - Le libelle se fabrique dans la PAGE, pas en base : un texte fige a
    l enregistrement vieillirait mal, les valeurs brutes restent justes.
  ⚠️ Le raccourci vers `/question` ne porte **pas** de `?code=` : cette page
  ne lit RIEN dans l adresse, elle a son propre formulaire qui interroge
  `/api/verify-question-code`. Le `?code=` qu on y mettait n avait jamais rien
  fait — et les deux secrets etant distincts, il n y aurait eu que le mauvais a
  y mettre.
  Les lignes se cochent — case par case ou **Maj+clic pour une plage** — et
  partent ensemble (`/admin/site/supprimer`, qui accepte `id` comme `ids`) :
  on ne garde que les vraies parties et l on jette celles de mise au point.
  Une seule requete Supabase (`.in`), plafonnee a 500.
  ⚠️ **Pas de case « tout cocher »**, volontairement : elle armait la
  suppression de TOUTES les parties d un clic, juste a cote du bouton qui les
  jette. « Vider l historique » fait deja ca, avec sa confirmation. La colonne
  de l en-tete reste vide, pour l alignement.
  ⚠️ La barre de selection ne compte que le VISIBLE : cocher puis changer de
  filtre annoncerait sinon des lignes qu on ne voit plus, et « Supprimer » en
  jetterait sans les montrer.
  ⚠️ La suppression rappelle `loadRecentGamesFromDb()` : le compteur public et
  la liste de l accueil vivent EN MEMOIRE, sans ce rechargement ils garderaient
  la partie effacee jusqu au prochain redemarrage du dyno.
  ⚠️ Deux pieges de routage. D abord le **garde-fou de l hote** est monte sur
  TOUT `/admin` et exige un `X-Host-Token` : un navigateur qui ouvre la page n en
  a aucun, donc `req.path === '/'` et `/site/*` sont exemptes dans le middleware.
  Ensuite, l exemption etant faite, ces chemins doivent etre gardes AUTREMENT —
  c est `PANEL_ADMIN_CODE`. Sans lui les routes seraient ouvertes a tous, avec
  la suppression de l historique dedans.

  **La page, elle, se sert a tout le monde** — comme `/question`, c est une
  coquille vide qui demande le code puis va chercher le reste. Exiger un code
  pour servir le HTML empecherait le formulaire d exister. Ce sont les routes
  `/admin/site/*` qui gardent les donnees, et elles seules.
  ⚠️ Donc la page ne doit **porter aucun secret** : `test:panneau` verifie que
  le HTML servi ne contient pas le code.

  Le code est saisi une fois (`POST /admin/site/verifier`), retenu en
  `localStorage`, et presente ensuite en en-tete **`X-Admin-Code`**.
  ⚠️ Le formulaire de code porte un champ identifiant INVISIBLE MAIS PRESENT
  (`autocomplete="username"`, classe `.hors-vue`). Sans cible, Chrome garnissait le
  premier champ texte de la page avec une adresse e-mail — la recherche des
  questions, qui renvoyait alors « aucune question ne correspond ». Ni `hidden` ni
  `display:none` : un champ reellement masque est ignore par le remplissage, et
  Chrome repart en chasse ailleurs.
  ⚠️ Il ne voyage plus dans l adresse : il y restait dans l historique du
  navigateur et s affichait en clair dans la barre pendant un partage d ecran —
  or il ouvre la suppression de tout l historique. `?code=` reste accepte par
  `gardePanneau` (les suites s en servent, et un vieux favori doit marcher) mais
  la page le retire aussitot de la barre.
  ⚠️ L echec du portail est **volontairement ralenti de 600 ms** : sans cela on
  essaie des milliers de codes a la seconde. Et un 401 recu en cours de route
  ramene a l ecran de saisie — le code a change sur le serveur — plutot que
  d afficher « Erreur 401 » dans chaque bloc.

  🧭 **Refonte du 2 janv. 2027** (ce qui precede decrit les donnees, toujours justes ; la mise en page, c est ceci).
  Six rubriques dans le rail, leurs vues en onglets en haut : Accueil (le direct, les chiffres et TOUTES les parties), Statistiques (les diagrammes), **Joueurs** (Comptes, Amis, Achats,
  Visites), **A traiter** (questions signalees, retours, suggestions, noms refuses, une seule pastille),
  **Banques** (questions, Vrai / Faux, persos), Courrier. Table `RUBRIQUES` ; la vue est dans le hash (`/admin#stats`).
  - ⚠️ **On ne dessine que la vue ouverte, et seules les parties autour de l ecran existent** (`fenetre`, entre deux cales).
    ⚠️ Toutes les lignes ont donc la MEME hauteur : rien n y passe a la ligne. L ancienne page
    posait 123 000 noeuds et gelait plus de 3 s ; 3 000 et aucun gel. Ne jamais reverser une liste entiere d un coup.
  - Les nouvelles parties se demandent seules (`/admin/site/stats?apres=<id>`, toutes les 50 s, onglet visible).
  - Cliquer une partie ou un compte ouvre sa **fiche a droite** (`/admin/site/compte/fiche` : 30 jours d activite,
    modes, quetes, amis, parrainage, achats, fonds). Ctrl K cherche un joueur de partout.
  - **« Prevenir les joueurs »** (`/admin/site/annonce`) : une pilule chez tous ceux qui sont sur le site. C est le
    SEUL `io.emit` voulu du serveur. A cote, « Mise a jour possible » dit qu aucune partie ne tourne.
  - Tout est en rem (`html` en clamp) : le 2K grandit d un bloc. Sous 1000 px le rail passe en haut et la page defile.

  Trois choix de forme, qui tiennent ensemble :
  - **La page ne defile pas.** C est la contrainte qui decide de toute la mise
    en page : hauteur bloquee a `100dvh`, rail fixe a gauche, et DEUX VUES qu on
    echange au lieu d empiler. Seul le tableau des parties defile, dans son
    cadre. Tout mettre a la suite redonnerait la page a rallonge d avant.
  - **Aucune emoji a l ecran** : elles dependent de la police du systeme, ne s
    alignent pas sur le texte et changent d un appareil a l autre. Des `<symbol>`
    SVG sont definis en haut de la page et repris par `<use href="#i-…">` ; le JS
    en cite par concatenation (`icone('couronne')`), donc un grep de `#i-` ne les
    trouve pas tous. Les ⚠️ des COMMENTAIRES restent, elles ne sont pas affichees.
  - **`rivalry` est replie sur `classic`** dans la page (`REPLI` dans le script).
    Ce n est pas un mode mais le reglage *Format* du quiz, et le jeu affiche deja
    « Classique » des deux cotes ; les anciennes parties le portent encore en
    base. Le panneau dirait sinon un sixieme mode qui n existe pas.

  Une seule page (`src/html/admin.html`), sans Vue : charger un framework pour
  quelques compteurs n aurait servi a rien.
- `/question` : **n existe plus**. Le back-office a demenage dans `/admin` ; la route ET
  `question.html` ont ete supprimes, l adresse rend un 404. Deux interfaces pour la meme
  chose se seraient mises a diverger, et il aurait fallu porter chaque changement deux fois.
  ⚠️ Ne pas y remettre de redirection : elle laisserait croire que `/question` est
  encore une adresse du site.
  ⚠️ Et **le fichier devait partir, pas seulement la route** :
  `express.static('src/html')` sert tout le dossier, donc `/question.html` restait
  joignable en direct — mesure d alors : HTTP 200. `npm run test:banque` tient les deux.
  Les routes `/api/*` du back-office n ont PAS bouge et gardent leur code : c est ce qui
  permet aux pages `/saisie/:lot` de continuer a fonctionner.

## Variables d'environnement (`.env`, non versionné)

`NODE_ENV`, `PORT` (7000), `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `QUESTION_ADMIN_CODE`,
`PANEL_ADMIN_CODE`, `CLASH_CODE`.

📣 `DISCORD_WEBHOOK_PARTIES` (Heroku seulement) : adresse du webhook Discord privé d Adem. Posée, chaque
partie lancée par un autre que lui le prévient (`prevenirAdem`, server.js), une fois par salon et par
demi-heure. Absente ou hors production : rien. ⚠️ Adem s y reconnaît à son COMPTE (`COMPTES_ADEM`, des
empreintes `cleDeCompte`), pas au pseudo : il en change.

ℹ️ `CLASH_CODE` est **morte** depuis la 1.4 (10 déc. 2026) : Clash est ouvert à tous et la
garde de `/admin/toggle-game` qui la lisait est retirée. Ne pas la poser.

⚠️ `PANEL_ADMIN_CODE` garde `/admin` et n est **PAS** `QUESTION_ADMIN_CODE` : le panneau
ouvre l historique du site entier et sa suppression, le back-office des questions n ouvre que
les questions. Aucun repli de l un sur l autre — un code partage ferait que donner l un
donnerait l autre. Et **sans la variable, on REFUSE** : oubliee au deploiement, un repli
silencieux ouvrirait le panneau a tout le monde.

Facultative aussi, et de mise au point : `ASC_ETAGE_FORCE` impose le premier étage
d'Ascension (`wordle`, ou `match:anime_author` pour viser un sous-type de Liaison). Les
étages suivants restent tirés au sort — sauf si `ASC_ETAGE_FORCE_TOUS=1` l'accompagne,
qui verrouille alors TOUTE la tour sur cet écran. Sans elle, régler un étage au visuel
demandait de relancer une partie à chaque essai, et de tomber dessus par chance.
Elle ne vit que dans `.env` — rien à défaire dans
le code — et le serveur l'annonce au démarrage pour qu'on ne l'oublie pas en ligne.

## 🧪 Les parties de mise au point n'entrent plus en base

Le serveur local parle à la base de **production** — c'est la même `SUPABASE_URL` des deux
côtés, et il n'y en a jamais eu qu'une. Chaque partie jouée pour éprouver un mode atterrissait
donc dans l'historique du site, mêlée aux vraies, et il fallait aller les cocher à la main
dans `/admin`. Depuis le 5 déc. 2026, **hors production on n'insère plus rien**
(`SANS_HISTORIQUE`, `server.js`).

⚠️ **Le SENS de la garde est ce qui compte.** En production on écrit **toujours**, et aucune
variable ne peut l'éteindre : ce qui n'est pas écrit à la fin d'une partie est perdu pour
toujours, alors qu'une ligne de test en trop se supprime d'un clic. On se trompe du côté qui
se rattrape — exactement la leçon de `MIN_JOUEURS_COMPTEUR`, qui filtrait à l'ÉCRITURE et
faisait disparaître les parties à deux joueurs.

⚠️ **Elle couvre DEUX tables, et la seconde est la plus importante.** `game_history` (le
panneau) **et `parties_jouees`** (les lignes de score). La première version n'avait que
`game_history` — or c'est `parties_jouees` qui alimente la **page classement, qui est
publique** : une manche d'essai jouée depuis un compte serait entrée dans le palmarès du site,
sous le pseudo de quelqu'un. Le trou était plus grave que celui qu'on venait de fermer.

ℹ️ **Ce qui n'est PAS couvert, volontairement** : le crédit d'XP sur `comptes`. Ce n'est pas
une *partie enregistrée* mais un total de profil, il se corrige depuis `/admin`, et
`XP_SANS_LIMITES` existe justement pour éprouver le barème en local. Couper les trois rendrait
l'XP inessayable.

⚠️ **Elle ne coupe que des INSERTIONS.** Le podium, le compteur et la liste de l'accueil
continuent de vivre en mémoire : sans eux on ne pourrait plus éprouver en local ni l'écran de
fin, ni les seuils.

⚠️ **Et les deux états s'annoncent au démarrage**, comme `XP_SANS_LIMITES` : « ma partie
n'apparaît pas dans `/admin` » doit trouver sa réponse là, pas au bout d'une demi-heure.
Chaque partie non écrite se dit aussi en une ligne (`🧪 Rush a 2 joueur(s) — PAS enregistree`).

🙈 **Les parties HÉBERGÉES PAR ADEM n'entrent pas non plus dans `game_history`, même en production** (11 déc. 2026) — `HOTES_SANS_HISTORIQUE` (naahas, nahass, slayer, sans casse), reconnu au pseudo de l'hôte relevé par `reglagesDeLaPartie`. ⚠️ Seul le panneau est concerné : XP et `parties_jouees` (classement) suivent leur cours. Les 79 anciennes ont été supprimées le même jour.

**`HISTORIQUE_LOCAL=1` remet l'écriture hors production**, et deux suites en ont besoin :
`npm run test:panneau` (qui vérifie justement qu'une partie à deux entre en base) et le
dernier bloc de `npm run test:codanime-salon`. Les deux le **disent** au lieu d'échouer —
et le second **se saute** plutôt que de retomber sur une vieille partie codanime de la base,
ce qui aurait fait un faux vert. C'est `/admin/site/stats` qui porte le drapeau
(`ecritLHistorique`), toujours vrai en ligne.

`EXCLUSION_MS` (15 000) : un joueur exclu par l hote est refuse par `join-lobby` pendant ce delai, sur son
`playerId` (`gameState.exclus`) — recharger `/XXXX` ou retaper le code n y change rien. Choisi court par Adem
(20 dec. 2026) : il couvre l erreur de clic sans liste a gerer. Seul un nouveau playerId (navigation privee) passe.
Cote client, RIEN NE S AFFICHE : `kicked` porte `exclusion { code, id, ms }`, et la carte du salon reste grisee et
incliquable (`exclusion`, `poserExclusion`, `localStorage` `sm-exclu`, survit au rechargement) ; le lien `/XXXX` recharge
ne tente meme pas d entrer. `joinRoom` ne lance qu UNE tentative a la fois (`_joinEnVol`), et toute erreur recue depuis
l envoi (`_dernierRefus`) annule l entree : le spam de clics faisait sinon jouer « Salon rejoint ».

`GRACE_LOBBY_MS` (60 000) est le sursis d un joueur qui se deconnecte DU SALON — jamais
en cours de partie, ou il est conserve quoi qu il arrive. Il valait cinq secondes, ce qui ne
se voyait qu a plusieurs sur telephone : verrouiller son ecran ou passer sur le chat du stream
coupe la socket bien au-dela, le joueur etait retire, et `join-lobby` le refusait ensuite des
que l hote avait relance. Il restait devant SON ecran de salon sans etre nulle part.

Facultatives : `MAX_CONNECTIONS_PER_IP` (100 par défaut — les opérateurs mobiles placent leurs
abonnés derrière une même IP, un plafond bas couperait la moitié d'un public) et `MAX_ROOMS` (50).

`EVENEMENTS_PAR_SECONDE` (25) borne ce qu'**une socket** peut envoyer : le plafond par IP ne
comptait que les connexions ouvertes, une seule suffisait ensuite à noyer la boucle du dyno —
partagée par tous les salons. Un seau à jetons posé en `socket.use()` laisse passer une rafale
de 2× puis jette en silence ; au-delà de 300 refus la socket est fermée. Le client le plus
bavard est celui du Rush, qui se limite lui-même à seize envois par seconde.

`ADMIN_PASSWORD` (l'ancien panneau d'administration) resservait à fermer le mode Classique :
cette mesure est levée depuis le 3 octobre 2026 et **la variable ne sert plus**. Comme les
variables Twitch, `SESSION_SECRET` et `MASTER_ADMIN_PASSWORD`.

## ⏳ Mesure temporaire — quatre filtres de serie sont suspendus

Les filtres d une SEULE serie — One Piece, Naruto, Dragon Ball, Bleach — sont retires du
quiz le temps d etoffer leurs banques. Deux endroits, et il faut les deux : `SERIES_FILTERS`
dans `dbs.js` (le serveur refuse ce qui n y est pas) et `serieCartes` dans `app.js` (le tiroir
n affiche que ce qui y est).

⚠️ La raison n est pas le volume mais le GOULOT par difficulte : le mode Points reclame 10 %
d extreme, et Bleach n en a AUCUNE — son barème est donc impossible a honorer. One Piece en a
quatre, Naruto et Dragon Ball trois : epuises en une ou deux parties. « Big 3 » reste, il
reunit 218 questions et sept extreme.

## Le mode Classique et son plancher de cinq joueurs

Le Classique **s'ouvre librement**. Le mot de passe (`ADMIN_PASSWORD`) qui le fermait a été
retiré le **3 octobre 2026** et remplacé par un **plancher au lancement** : `MIN_CLASSIQUE`
dans `app.js`.

⚠️ **Il a valu DIX, puis TROIS, puis HUIT, puis TROIS, il vaut CINQ** — les trois premiers le
7 novembre 2026, puis le 25 novembre, et **cinq depuis le 6 décembre**. Tous disent la même
tension. Le quiz est le mode qui demande du monde : à deux ou trois il se joue en quelques
questions et donne de lui une idée bien plus pauvre que ce qu'il est à quinze. Mais dix, c'est un
salon qu'on ne remplit pas en montrant le site à un ami, et un mode qu'on ne peut pas essayer ne
se fait pas connaître. Huit était le point d'équilibre théorique ; la première soirée avec de
vrais joueurs a tranché autrement — on ne réunit pas huit personnes pour essayer un site. Trois,
à l'inverse, laissait lancer le mode phare à deux joueurs plus soi. **Cinq** est le premier
chiffre où l'on sent ce qu'est le mode sans avoir à réunir une soirée.

ℹ️ **C'est un chiffre de PRODUIT, pas une constante de calcul** : rien ne s'en déduit ailleurs,
il se change d'une ligne quand l'usage le demande — ce qui est arrivé **cinq** fois.
Inutile de chercher la raison dans le code, elle est dans le salon.

⚠️ **Il n'est PLUS égal au seuil d'XP du mode, et c'est voulu.** `BAREME.classic.seuil`
(`server-comptes.js`) garde **huit**. Les deux ont été le même chiffre jusqu'au 25 novembre, et
cette page disait « ils se changent ensemble ou pas du tout » : la boutique les a séparés. Le
plancher invite à **essayer** le mode ; le seuil décide quand une victoire **paye**. À cinq, une
partie gagnée rapporterait 2500 rubis de bonus en soixante secondes, là où le titre le plus cher en vaut
150 000 — cinq onglets suffiraient. Une porte et un robinet ne s'ouvrent pas du même cran.

⚠️ **Conséquence à connaître, ce n'est pas un bug** : un Classique à 5–7 joueurs **se lance**, et
la victoire n'y rapporte **pas** son bonus (ni XP ni rubis). L'XP de base, elle, tombe toujours.

⚠️ **Le plancher vit dans l'INTERFACE, pas dans le serveur**, comme celui de deux joueurs qu'il
remplace pour ce mode (`canStart` / `minPourDemarrer`). Le serveur accepterait une partie à deux.
C'est délibéré : c'est un garde-fou de produit, pas de sécurité, et le poser côté serveur mettrait
à genoux toutes les suites, qui jouent le quiz à deux joueurs.

⚠️ **`MIN_CLASSIQUE` s'écrit UNE fois.** La carte du mode sur l'accueil (`modes[].min`) et le
bouton Démarrer lisent la même constante — sinon la pastille annonce un chiffre et le bouton en
exige un autre, exactement la maladie qui figeait les réglages d'un salon à l'autre.

⚠️ **Deux gardes survivent à la mesure, et il faut les garder tous les deux** — ils ne
protégeaient pas le mot de passe mais le fait qu'un salon puisse devenir un Classique par la
bande :

- **La liste blanche des modes** dans `/admin/toggle-game`. `/admin/start-game` aiguille sur les
  modes qu'il connaît et **retombe SINON sur le quiz** : un salon ouvert avec
  `lobbyMode: "pizza"` démarrait donc un vrai Classique. Le contrôle vient **avant `creerRoom()`**,
  un refus ne doit pas laisser de salon fantôme.
- **`/admin/set-teams`** (le réglage *Format*) **écrit `lobbyMode`** et ne refusait que BombAnime :
  ouvrir en Rush, Collect ou Ascension puis appeler la route donnait un salon Classique. L'hôte a
  un jeton valable sur **toutes** les routes `/admin` de son salon, donc une seule route qui écrit
  `lobbyMode` suffit à tout défaire.

La leçon vaut au-delà : une liste noire ne couvre que les modes qui existaient le jour où on l'a
écrite. `npm run test:portes` tient les deux (anciennement `test:mdp`).

ℹ️ `scripts/mdp-hote.js` **survit** : dix-neuf suites l'importent et envoient encore `motDePasse`,
que le serveur ignore désormais. Les toucher toutes pour retirer un champ inerte, c'est dix-neuf
occasions de casser le filet. À nettoyer un jour, hors d'un chantier.

## Conventions du code

- **Tout est en français** : commentaires, noms de sections, messages d'erreur, UI. Les identifiants
  de code sont en anglais/franglais (`lobbyMode`, `playerBonuses`, `usedNames`).
- Sections délimitées par des bannières `// ====` / `// ═══` avec emoji. S'en servir pour naviguer
  dans `server.js` et `app.js` (grep `^// [^=═]`).
- État serveur : une `Map` `rooms`, du code de salon vers son état. `etatNeuf()` en fabrique un,
  `creerRoom()` / `fermerRoom()` l'ouvrent et le referment. Chaque point d'entrée résout le sien :
  `req.room` pour les routes `/admin`, `roomDeSocket(socket)` pour les événements, `roomParCode()`
  pour la jointure et `/game/state?code=`. Les fonctions de jeu reçoivent l'état en **premier
  paramètre**, toujours nommé `gameState`.
- Toute diffusion passe par `diffuser(gameState, evt, payload)` → `io.to(roomCode)`. **Ne jamais
  appeler `io.emit` directement** : le message partirait à tous les salons.
- ⚠️ **Les valeurs par défaut d'un réglage s'écrivent À UN SEUL ENDROIT : `etatNeuf()`.**
  `/admin/toggle-game` renvoie `reglagesDuSalon(gameState)` à l'ouverture, et le client les
  applique par `appliquerReglagesSalon` — il n'affiche jamais ce qu'il croit savoir.
  Sans ça, l'hôte qui revenait à l'accueil après une partie puis rouvrait un salon gardait
  **à l'écran** la série BombAnime de la session d'avant pendant que le serveur repartait de
  son défaut : le tiroir annonçait « Bleach », la manche se jouait en Naruto. Le même défaut
  dormait dans Collect — l'écran annonçait douze animes quand `ANIMES_DEFAUT` en vaut dix.
  ⚠️ Un réglage ajouté au tiroir **doit** être ajouté à `reglagesDuSalon`, sans quoi il restera
  figé entre deux salons, en silence. `npm run test:reglages` tient les deux bouts.
  ⚠️ Et côté client, tester `undefined`, jamais la vérité de la valeur : un
  `r.speedBonus || this.speedBonus` ignore un `false` venu du serveur.
- ⚠️ **Le bot de BombAnime ne compte pas comme quelqu un** dans les deux menages de salons
  (`humainsDuSalon`). Il siege dans `players` comme un joueur, mais il n a pas de socket —
  donc jamais de `disconnectedAt` — et il ne part jamais de lui-meme. Les deux tests le
  comptaient : un hote qui posait un bot puis fermait son onglet laissait un salon ouvert
  POUR TOUJOURS. Vu en ligne, un salon reste la matinee entiere avec le seul bot dedans.
  `npm run test:bot-fantome` tient les deux bouts — le salon fantome se ferme, et celui ou
  reste un humain NE se ferme PAS.
- Un salon vide se referme après dix minutes ; à `MAX_ROOMS` (50), les salons abandonnés depuis
  plus d'une minute sont récupérés d'abord. Le délai protège un salon qui vient d'ouvrir : son hôte
  n'y est pas encore entré.
- `Map`/`Set` pour les états volatils (joueurs, réponses, timers) → jamais sérialisables tels quels,
  toujours convertir avant un `emit`.
- Les joueurs sont identifiés par `playerId` (pseudo invité) **et** `socket.id` (volatile).
- Le serveur est **autoritaire** : toute validation de réponse se fait côté serveur, le client
  n'affiche que le résultat.

## 📝 L'écran du quiz — un module à part (8-9 déc. 2026)

Le Classique (solo et camps) n'est plus dessiné par le gabarit Vue : `home.html` ne pose qu'un
conteneur vide `<div class="qz" id="qz" ref="qz">`, et **`src/script/quiz-ecran.js`** le remplit
(`QuizEcran.maj(etat, el, rappels)`). Feuille : **`src/style/home-quiz.css`**, tout sous `.qz`,
animations préfixées `qz-`. Porté depuis le banc `/prototypes/quiz-refonte`.

- ⚠️ **Tout part de la calculée `etatQuiz` (app.js)**, et un observateur `flush: 'post'` appelle
  `maj`. Elle ne doit **JAMAIS lire `timeRemaining`, `timerProgress` ni un compte à rebours** :
  elle se recalculerait à chaque image. Le chrono tourne DANS le module, sur `finA` (`qzFin`).
- Vue ne touche jamais à l'intérieur du conteneur (il n'a pas d'enfant dans le gabarit) : le
  module rend en entier à chaque question, puis ne fait que poser des classes.
- Les boutons repassent par `qzRappels()` (réponse, jokers, suivante, auto, quitter, signaler) :
  le module ne parle jamais au serveur.
- Thème **papier par défaut** depuis le 9 déc. 2026, nuit au choix (`localStorage` `sm-quiz-theme` ; seul `nuit` y est lu, tout le reste donne le papier).
- **Ordinateur** : « Auto » (une icône) et « Question suivante » (style *Encre*) vivent **sous le
  panneau de droite**, à sa largeur et sous la même inclinaison — elle est posée sur la PILE
  (`.cote-pile`), pas sur chacun, sinon les bords se décalent de 2-3 px. La case du panneau garde
  une hauteur minimale et le pose en bas : sans elle les boutons sauteraient à la révélation.
  **Téléphone** : « Suivante » reste dans la barre du bas, et pas d'Auto.
  Les deux boutons ne paraissent **qu'à la révélation**, avec le panneau, et repartent avec lui
  (`visibility` : leur place reste réservée).
- La sortie (« Quitter », pour l'hôte comme pour les joueurs) est **fixée tout en bas à
  gauche** de la page.
- ⏱️ **Révélation anticipée** (`server.js`, `armerRevelation` / `revelerSiToutLeMondeARepondu`) :
  dès que tous ceux qui PEUVENT répondre l'ont fait, la question se révèle 600 ms plus tard sans
  attendre le chrono. ⚠️ Le minuteur de révélation vit dans le salon (`minuteurRevelation`) et
  s'annule : laissé filer, il tombait pendant la question SUIVANTE et la révélait avec la bonne
  réponse de la précédente. « Peut répondre » reprend exactement la porte de `submit-answer`
  (branché, pas parti, pas éliminé en vies) — en cas de doute on inclut, le pire est d'attendre
  le chrono. Pas d'anticipation pendant le départage en camps, qui a son propre circuit.
- 🖼 **Le fond et le minuteur sont tirés par le SERVEUR, un de chaque pour toute la partie, les mêmes pour tout
  le salon** (2 janv. 2027, `tirerDecorQuiz`) : ville, bibliothèque, mur de mangas, cerisier ; chat, bougie, éventail.
  Jamais ceux de la partie d'avant. Ils voyagent dans chaque question (`decor`), donc dans `/game/state`. Dessins dans
  `quiz-fonds.js` (`.qf`, forces `jour` / `nuit` choisies par Adem) et `quiz-minuteurs.js` (`.qm`), style en fin de
  `home-quiz.css`. ⚠️ En ajouter un : le nom va AUSSI dans `QUIZ_FONDS` / `QUIZ_MINUTEURS` (server.js). ⚠️ `rendre()`
  vide tout sauf `.qf`, sinon le fond clignote. Gratuits, jamais en boutique (Adem). Banc : `/prototypes-quiz-timer.html`.
- Survol des réponses « Lame » (sur `::after` — `::before` porte la barre des % à la révélation).
  Choisi sur un banc `/prototypes/quiz-boutons`, supprimé une fois le choix porté.
- ⚠️ **Les jokers passent UNIQUEMENT par l'état** : le 50/50 et le Joker remplissent
  `reponsesMasquees`, que `etatQuiz` transmet au module (`masquees`). Ce champ et `jetonRefuse`
  ont longtemps vécu **par erreur DANS l'objet `questionResults`** de `data()` — une insertion
  tombée dans la mauvaise accolade. Vue ne les suivait donc pas : le joker se décomptait, le
  serveur le validait, et rien ne s'éteignait à l'écran. L'ancien écran le masquait parce qu'il
  posait ses classes à la main dans le DOM. Un champ ajouté à `data()` se vérifie avec
  `Object.hasOwn(vm.$data, 'champ')`, pas en lisant le code.
- ⚠️ Et 50/50 / Joker ne s'appliquent **qu'à `bonus-validated`** : il leur faut la bonne
  réponse, que seul le serveur envoie. `applyBonusEffect` ne traite plus que bouclier et ×2.
- La colonne de droite est invisible pendant la question mais garde sa hauteur : elle est en
  `pointer-events: none` (sauf ses contenus), sinon elle recouvre les jokers qui en dépassent.
- Le conteneur `#qz` a un fond de repli (`var(--fond, #0e0c09)`) : il est monté au lancement
  mais ne reçoit son thème qu'à la première question, et l'on voyait passer les particules.
  ⚠️ **Il ne doit JAMAIS être caché vide** : un `.qz:empty { display: none }` a longtemps
  été LA cause du flash de particules entre le salon et la partie — le salon disparaît au
  lancement, le conteneur reste vide jusqu'au premier état, et caché il laissait voir
  `#particles-js`. Le repli suit le thème choisi : `quiz-ecran.js` pose
  `data-qz-theme` sur `<html>`, sinon un joueur en papier voyait un éclair sombre.
  Le `fadeInUp` de `.content-section` est aussi coupé, dans tous les modes.
- 📣 **« X a répondu »** (ordinateur seulement, cinq au plus, ~3 s chacune) :
  `notifReponse` dans app.js, sur l'événement `player-answered`, qui porte désormais
  `playerId`, `avatarUrl` et `team` — jamais le choix. ⚠️ Le calque `#qz-notifs` vit sur
  `<body>`, HORS de `#qz` : le module refait tout son contenu à chaque question et
  emporterait les notifs en cours ; ses couleurs de thème sont donc redites dans
  `home-quiz.css`. Le pseudo passe par `textContent`, jamais en HTML. Retenu au banc
  `/prototypes/quiz-direct` (piste 3, parmi sept façons de dire qui répond).
  La même file dit aussi **« X utilise le Bouclier »** (et 50/50, Joker, ×2) : événement
  `player-bonus`, diffusé par `use-bonus` — le TYPE seulement, jamais la bonne réponse.
- 🛡️ **Le bouclier qui sauve** (`bouclierSauve`, quiz-ecran.js) : le sceau 盾 revient à côté
  des cœurs, se fend et tombe en deux, le cœur gardé rebondit dans l'or. Il remplace l'onde
  bleue plein écran de l'ancien écran. ⚠️ Le champ `sauve` d'`etatQuiz` exige `shieldUsed`
  **ET** une mauvaise réponse : le serveur pose `shieldUsed` dès que le bouclier était actif,
  bonne réponse comprise — l'onde jouait donc aussi quand il n'avait rien protégé.
- L'ancien CSS (`v2q-*`, `v2-hud`, `v2-hostbar`) a été purgé de `home.css` le 9 déc. 2026 :
  seules les règles dont TOUTES les classes avaient disparu du dépôt. Celles qui restent servent
  encore (podium, feuilles de statistiques). La section qui suit décrit l'ANCIEN clic : le
  nouvel écran a ses propres sons (`SFX` dans le module, synthétisés dans le contexte de son.js).

## Le clic sur une réponse du quiz

⚠️ **Tout part du REPÈRE — la pastille colorée —, et surtout pas d’ailleurs.** Le clic posait
avant trois choses : le bouton se tassait à 0,968, un anneau grandissait de 7 % **autour** de
lui, et un sceau « 選 » tombait à sa droite et y restait. Les trois se jouaient loin du doigt ;
il ne se passait rien là où l’on venait de toucher.

La pastille grossit maintenant, vire au **blanc**, lâche un anneau, et **huit éclats** s’en
échappent (`jouerClicReponse`, `app.js`). Neuf pistes ont été écartées au banc
`/prototypes/quiz-clic`, puis huit ajouts au banc `/prototypes/quiz-gicle`.

⚠️ **Le sceau 選 est RETIRÉ**, et ne doit pas revenir : il disait « tu as répondu » une seconde
fois alors que la bordure or et les autres réponses ternies le disent déjà, et il prenait la
place du pourcentage. Ses **deux** blocs CSS sont partis avec — il s’en déclarait un second
cinquante lignes plus bas qui le redimensionnait, on réglait l’un et l’autre gagnait.

Quatre choses à connaître, et chacune a coûté une mesure :

- ⚠️ **La teinte se LIT sur la pastille, elle ne se recopie pas.** Les six couleurs vivent une
  seule fois, dans `.v2q-mark.m0` à `.m5` ; une seconde copie dans `app.js` serait exactement
  la maladie des défauts écrits deux fois. L’anneau et les éclats la reçoivent par `--c`.
- ⚠️ **Et il faut ANNULER ce qui tourne encore sur la pastille avant de la lire.** En pleine
  animation elle est à mi-chemin du blanc : mesuré, une pastille reprise 55 ms après un clic
  rendait `rgb(2, 5, 6)` au lieu de son or, et l’effet serait sorti presque noir. Vue refait
  normalement les boutons à chaque question (le bloc est keyé sur son numéro), mais un
  départage qui rejoue le même numéro, lui, les réutilise.
- ⚠️ **La taille de la pastille se MESURE à chaque clic.** Elle vaut 1,75 rem, mais 1,4 rem sur
  un quiz à six réponses **et seulement sur écran étroit** — relevé : 28 px sur ordinateur,
  22 px à 390 px. Une taille écrite en dur enverrait l’anneau à côté dans ce cas précis.
- ⚠️ **L’anneau et les éclats vivent sur `<body>` en `position: fixed`, à `z-index: 800`.**
  `.v2q-answer` porte un `overflow: hidden` qui les couperait presque aussitôt — la pastille
  est à 1 rem du bord gauche. Et 800, pas 9997 : c’est la leçon que le sceau avait déjà
  coûtée, au-dessus de 9000 ces calques passent **par-dessus les modales**. 800 domine le jeu
  (l’icône des défis est à 600) et s’efface devant les voiles (900) et les modales (1000).

⚠️ **Le pop est joué au Web Animations, jamais par une classe posée sur le bouton** : Vue
repatche les réponses et l’emporterait en silence. Et **l’assouplissement est posé SUR CHAQUE
IMAGE**, pas dans les options — là il déformerait la progression *d’ensemble*, alors qu’une
animation CSS l’applique segment par segment ; avec un rebond (`0.2, 1.6, …`) l’écart ne se
rattrape pas.

ℹ️ `nettoyerClicReponse()` (cinq appels : fin du temps, question suivante, sortie de partie)
n’est là que pour la question qui change **avant** les 640 ms, sans quoi les éclats se
poseraient sur la suivante.

## Le lien de preuve d’une question

Chaque question du quiz peut porter un `proof_url`, saisi dans `/question`. Une pastille bleue le
rejoint sous le drapeau de signalement pendant les resultats, **reservee a l’hote** comme le
drapeau : c’est lui qui arbitre.

⚠️ **Il ne part qu’APRES la revelation.** L’URL nomme tres souvent la reponse —
`…/wiki/One_For_All` sous « Quel est le pouvoir de Deku ? ». Il voyageait avec `new-question`,
donc lisible dans l’onglet reseau avant d’avoir repondu. Il vit maintenant dans
`gameState.currentQuestion`, d’ou `questionSansReponse()` le retire avec `correctAnswer` :
`/game/state` s’ouvre avec le seul code du salon pendant que la question est posee, et n’aurait
fait que deplacer la fuite. Le client le recoit par `question-results`.
`npm run test:preuve` tient les trois portes.

## L'XP, les niveaux et les titres

Un joueur **connecté** (Discord ou Google — `server-comptes.js`) cumule de l'XP, des parties et
des victoires. Un invité ne cumule rien : c'est la seule différence que le compte fait pendant
une partie, et il n'est **jamais requis pour jouer**.

**Le barème vit dans `XP_MODES` (`server-comptes.js`), à un seul endroit.** Le client reçoit des
**totaux** et les dessine ; il ne recalcule jamais ce qu'une partie a rapporté.

| mode | XP partie | + victoire | 💎 partie | + victoire | seuil du bonus | durée mini |
|---|---|---|---|---|---|---|
| Classique / Rivalité | 100 | 300 | 1 000 | 2 500 | **8** | 60 s |
| Ascension | 100 | 225 | 400 | 1 000 | 4 | 60 s |
| Collect | 100 | 200 | 300 | 700 | **3** | 50 s |
| Rush | 80 | 150 | 300 | 800 | 4 | **25 s** |
| Codanime | 50 | 125 | 700 | 1 000 | 4 | 60 s |
| Choice | 50 | 125 | 300 | 700 | 4 | 60 s |
| BombAnime | 25 | 75 | 200 | 500 | 4 | 45 s |

💎 **Les rubis** sont la monnaie (`comptes.rubis`). Ils suivent **exactement** les mêmes règles que
l'XP — même seuil de joueurs, même durée minimale, même bonus qui s'ajoute — et vivent sur la
**même ligne** de `XP_MODES` : deux tables auraient voulu dire deux fois `seuil` et `duree`, donc
deux occasions de les désaccorder. Un joueur n'a pas à retenir deux jeux de conditions.

⚠️ Ils valent environ **cinq fois** l'XP, et ce n'est pas une erreur d'échelle : l'XP dit « combien
j'ai joué » et se compte en centaines ; les rubis achètent des titres, dont les prix de la v1
allaient de 500 à 260 000.

ℹ️ L'icône du rubis est **provisoire** — un SVG tracé à la main, en attendant celle qu'Adem fera
générer. Elle est en ligne dans `home.html` et dans les `<symbol>` du panneau, pas en fichier : à
13 px une image perdrait ses facettes, et le tracé suit la couleur du texte.

⚠️ **`victoire` est un BONUS QUI S'AJOUTE**, pas un total : un Rush gagné vaut 80 + 150 = **230**.
Le lire comme un total diviserait par deux ce que rapporte toute partie gagnée, sans rien casser
nulle part — le genre d'erreur qui ne se voit qu'au bout d'un mois.

⚠️ **Le seuil ne borne QUE le bonus de victoire, jamais l'XP de base.** Rush et Ascension se jouent
seuls, BombAnime a son bot : un plancher posé sur toute l'XP aurait rendu le solo stérile, alors
que c'est par là qu'on découvre le site. Mais « gagner » à deux ne veut rien dire, et c'est
exactement ce qu'un joueur aurait envie de forcer — d'où la porte, posée là et seulement là.

⚠️ Le Classique est à **huit**, et son plancher de lancement (`MIN_CLASSIQUE`) est à **cinq**
depuis le 6 décembre 2026. L'écart est **voulu** : le plancher invite à essayer le mode, le seuil
décide quand une victoire paye, et à cinq le second ouvrirait une ferme à cinq onglets face aux
prix de la boutique. Un Classique à 5–7 joueurs se lance donc sans payer son bonus de victoire.

⚠️ **Collect est à trois, et c'est son PLAFOND qui le décide** — le mode se joue à cinq au maximum.
À quatre, la fenêtre où une victoire paye n'aurait fait que deux valeurs sur quatre, alors que la
partie médiane s'y joue à deux : le bonus du mode aurait été éteint presque partout. Un seuil se
lit toujours **contre le plafond du mode**, jamais en absolu.

⚠️ `rivalry` porte **exactement** le barème de `classic`. Un écart ferait choisir le *Format*
pour l'XP plutôt que pour la partie.

⚠️ **Le compteur « Victoires » suit le BONUS, pas le classement.** Gagner sous le seuil ne
rapporte rien, donc ne s'affiche pas non plus : un profil à « 30 victoires » dont l'XP n'aurait
jamais bougé n'aurait aucune explication à l'écran.

### La courbe des niveaux

Dans **`src/script/niveaux.js`**, **deux constantes et rien d'autre** : `XP_BASE` (300, le prix du
niveau 2) et `XP_PAS` (100, ce que chaque niveau suivant coûte en plus). Cumulé : `50·(n−1)·(n+4)`.

⚠️ **Le fichier est lu des DEUX CÔTÉS** : `home.html` le charge en `<script>` **avant `app.js`**,
et `server.js` le `require` pour que le panneau `/admin` affiche le niveau de chaque compte. Il
vit à part pour cette seule raison — recalculer la courbe dans la page du panneau aurait fait
diverger le jeu et le panneau sur le profil des joueurs. Double sortie en bas du fichier ; **ni
`import` ni `export`**, la balise `<script>` n'est pas un module et un `export` y blanchirait la
page. Si la page blanchit sur `XP_BASE is not defined`, c'est l'ordre des deux balises.
Apprenti (3) à 700, Combattant (5) à 1 800, Vétéran (8) à 4 200, Maître (12) à 8 800,
Légende (20) à **22 800** — environ 190 parties.

⚠️ **Ni colonne `niveau` ni colonne `titre` en base, et il ne faut pas en ajouter** : les deux se
déduisent de l'XP. Les stocker garantirait deux vérités qui divergent le jour où le barème change
— et un barème d'XP change toujours.

⚠️ Croissance **linéaire, pas géométrique**. Un facteur (×1,5 par niveau) mettrait Légende à deux
millions : hors d'atteinte, donc un titre que personne ne porte, donc un titre qui ne dit rien.

⚠️ **Le palier n'est plus constant, donc un modulo ne marche plus.** `xpDansNiveau` retranche le
cumulé du niveau courant, et `xpParNiveau` est le prix **de ce niveau-là** — l'écrire en dur
figerait la barre sur le prix du niveau 2 et elle déborderait dès le niveau 3.

### Où ça se crédite

Tout passe par **`recordFinishedGame`**, qui gagne un paramètre `gagnants` et appelle
`crediterXpDeLaPartie` (`server.js`).

⚠️ **`gagnants` est une liste de `playerId`, JAMAIS de pseudos.** Rien n'interdit deux joueurs du
même nom dans un salon, et résoudre le vainqueur par son nom aurait crédité les deux. C'est aussi
le seul trou qu'on aurait eu intérêt à creuser : deux comptes, le même pseudo, le bonus deux fois.
C'est pour ça que les quatre `winnerData` du quiz portent désormais `playerId`.

⚠️ **En camps, TOUT le camp gagnant** (`gagnantsDuQuiz` pour le quiz, `etat.equipes[x]` pour
Codanime, espion compris). Ne payer que le meilleur score ferait jouer chacun pour soi dans le
seul format qui demande le contraire.

⚠️ **Le plancher se compte en HUMAINS et en joueurs DISTINCTS** : le bot de BombAnime siège dans
`players` comme un joueur (trois amis plus un bot auraient ouvert un bonus qui en demande quatre),
et un joueur peut y figurer deux fois — une entrée laissée par une socket morte, une neuve à côté.

### ⏱️ La durée minimale (`partieAssezLongue`)

Sous le plancher de son mode, une partie ne rapporte **rien du tout** — ni XP, ni victoire, ni
même le « +1 partie ». Elle reste **enregistrée dans l'historique** : c'est le crédit qui saute,
pas la trace. Ce qui n'entre pas en base est perdu pour toujours ; l'inverse se rattrape.

⚠️ **PAR MODE, et une valeur unique ne marcherait pas** : chaque chiffre se lit contre la durée
réelle de **son** mode — un plancher global calé sur le plus long aurait éteint l'XP d'un réglage
normal du plus court, un bug déguisé en garde-fou. (Le Rush, dont la manche descendait à 30 s quand
ce plancher a été écrit, ne joue plus qu'à 60, 90 ou 120 s.)

Ce que ça ferme, mesuré : **quatre modes terminent la partie sur-le-champ quand il ne reste qu'un
joueur** — BombAnime (il reste dans le cercle à 0 vie, `restants <= 1`), Collect (`ordre < 2`),
Choice (`vivants <= 1`, après 600 ms) et le Classique en vies (à la question suivante, il n'y a
pas de contrôle au départ). Deux onglets, l'un part, l'autre encaissait. Codanime, lui, se
terminait en 25 s en désignant l'assassin exprès. Ces parties étaient bel et bien **finies** —
elles n'avaient juste pas été **jouées**.

⚠️ **Ça ne couvre PAS le Rush** : une manche farmée *est* une vraie manche, la durée ne les
distingue pas. Le levier serait un plafond quotidien, **écarté le 7 déc. 2026** : la manche la plus
courte dure désormais 60 s, et Adem juge le trou refermé par là.

⚠️ `partieAssezLongue` vit **à part de `xpDeLaPartie`** : l'une répond « combien », l'autre « est-ce
que ça compte ». Les mélanger aurait donné une fonction rendant 0 XP, et `crediterXpDeLaPartie`
aurait quand même écrit « +1 partie » — robinet d'XP fermé, compteur de parties ouvert.

⚠️ **Une durée absente vaut zéro, donc refuse.** C'est le bon côté pour se tromper : un chemin qui
oublierait de la passer cesserait de payer, au lieu d'ouvrir un robinet que personne ne verrait
couler. Le refus **s'écrit dans le journal** — sans ça, « pas inscrit » et « partie trop courte »
seraient indiscernables.

⚠️ **QUI PART NE TOUCHE RIEN.** Une partie terminée, c'est une partie où l'on était encore là pour
l'écran du vainqueur. `leave-lobby` pose donc `player.parti = true`, et `crediterXpDeLaPartie`
écarte aussi bien `parti` que `disconnectedAt` — fermer son onglet est la façon la plus courante
d'abandonner, et ne garder que le bouton *Quitter* laissait le trou ouvert.

⚠️ **`player.parti` se pose en PREMIÈRE LIGNE de `leave-lobby`**, avant les gestionnaires de mode.
`quitterAscension` et `quitterCollect` **terminent la partie dans la foulée** — la tour se finit
quand tout le monde a « fini », et abandonner compte comme finir —, donc le crédit se joue *à
l'intérieur* de ces appels. Posé après, il payait le dernier partant : deux onglets, une Ascension
démarrée puis quittée des deux côtés, et c'était 100 XP en dix secondes.

⚠️ **Et `parti` se nettoie dans `/admin/start-game`**, le seul point de passage des sept modes.
BombAnime garde dans le cercle celui qui s'en va (le retirer redistribuerait les places au milieu
d'un tour) : sans ce nettoyage, son drapeau le suivrait d'une manche à l'autre et il resterait
privé d'XP pour toutes les parties du salon, en silence.

ℹ️ Le prix assumé de `disconnectedAt` : un téléphone dont l'écran se verrouille coupe la socket.
Si la partie se termine pendant ce temps, le joueur ne touche rien. Une coupure brève ne coûte
rien — le drapeau s'efface au retour — mais c'est la raison pour laquelle on ne peut pas durcir
davantage.

⚠️ **L'XP s'écrit À LA FIN DE LA MANCHE**, jamais au fil de l'eau. Les salons vivent dans la
mémoire du dyno, qui est recyclé tous les jours : une partie coupée en plein milieu n'écrit rien,
c'est architectural. Créditer au fil de l'eau n'y changerait rien de bon.

⚠️ **On LIT puis on ÉCRIT** (`comptes.crediter`), en deux requêtes, plutôt qu'une fonction SQL
`xp = xp + n`. Le pas atomique serait plus juste mais demanderait une migration de plus — donc une
étape de déploiement de plus, donc une occasion de plus de l'oublier en production, où l'échec
serait **silencieux**. La course qu'on s'autorise : un même joueur terminant deux parties dans la
même fraction de seconde. Et **une seule requête pour toute la table**, jamais une par joueur — un
Classique à quinze inscrits ferait trente allers-retours sur la boucle que tous les salons partagent.

⚠️ **Un mode ajouté doit recevoir sa ligne dans `XP_MODES`**, même s'il n'est pas encore ouvert
(Choice a la sienne). Sans elle il tombe sur `XP_DEFAUT` en silence. Le défaut paye **peu mais
jamais zéro** : à zéro, le joueur verrait son XP s'arrêter sans pouvoir dire depuis quand.
`npm run test:comptes` le tient — il vérifie que les huit modes du jeu ont leur ligne.

### 🎖️ Les rangs et les titres — deux choses différentes

Elles ont longtemps été confondues sur la carte du joueur, et c'est ce qui rendait l'une des deux
incompréhensible.

- **Le RANG** (Novice, Apprenti, Combattant, Vétéran, Maître, Légende) se **déduit** du niveau,
  personne ne le donne, il s'affiche **en permanence**. Il vit dans `src/script/niveaux.js`.
- **Le TITRE** se **compose** : un préfixe et un suffixe, « Shinigami des ombres ». Il ne se déduit
  de rien — on le gagne, on l'achète ou l'hôte le donne — et **la plupart des joueurs n'en ont
  aucun**. Catalogue dans `src/script/titres.js`, lu des deux côtés comme `niveaux.js`.

**89 titres** : 44 préfixes (16 à gagner, 28 en boutique) et 45 suffixes (8 / 37), repris de la v1.

⚠️ **Cinq titres de la v1 ont été RETIRÉS** — Novice, Soldat, Guerrier, Commandant, General. Ils
formaient l'échelle « parties jouées » de la v1, c'est-à-dire exactement ce que les rangs font
maintenant : les garder aurait donné deux échelles militaires côte à côte (« Soldat » affiché sous
« VÉTÉRAN ») et personne n'aurait su laquelle compte. **Capitaine** survit seul — il tient debout
sans l'échelle, et il portait une faute en base (« Capitale »). Quatre autres accents corrigés :
Étudiant, Fantôme, Garçon, Démon.

⚠️ **C'est l'IDENTIFIANT qui est stocké, jamais le nom** : corriger un nom ne doit pas faire perdre
son titre à quelqu'un. Et trois suffixes portent le même nom qu'un préfixe (paisible, renégat,
ultime) — ce ne sont pas des doublons, ils occupent deux emplacements, d'où les suffixes d'id
`_p` / `_s`.

⚠️ **Les deux emplacements sont indépendants** : « Shinigami » seul est un titre valable. Exiger
les deux aurait rendu inutile le premier titre qu'on reçoit.

`prix: null` partout — **la boutique est vide**, les prix de la v1 (100 à 55 000) ne tiennent plus
face au barème des rubis et seront refaits. ⚠️ `null` veut dire « pas encore en vente », jamais
« gratuit » : c'est ce que la boutique devra tester.

Trois colonnes : `titres` (jsonb, la collection), `titre_prefixe` et `titre_suffixe` (ce qu'il
porte). Une route unique `/admin/site/compte/titres` donne, reprend et habille — sans second mot
de passe, comme les rubis : c'est réversible d'un clic. ⚠️ Deux garde-fous qu'elle porte :
**donner un titre quand l'emplacement est vide l'habille aussitôt** (un titre donné qui ne se voit
nulle part donne l'impression que le clic n'a rien fait), et **lui reprendre un titre qu'il porte
le déshabille** (sans quoi il garderait à l'écran un titre qu'il ne possède plus).

### Le pseudo d'un compte, et les deux colonnes du panneau

`comptes.pseudo` **fait foi** (1er janv. 2027) : à la connexion, c'est le navigateur qui adopte le nom du compte
(`adopterPseudo`, champ `pseudo` de `compte-profil`), et `join-lobby` reprend `socket.data.comptePseudo`. Avant, chaque
connexion écrivait le pseudo du navigateur : un compte ouvert sur deux navigateurs changeait de nom sans arrêt, et la
recherche d'amis ne le trouvait plus.

⚠️ **Seul un changement voulu l'écrit** : `setPseudo` envoie le jeton et `pseudoChoisi`. Le drapeau `sm-pseudo-choisi`
reste posé jusqu'à la confirmation du serveur, et les autres navigateurs du compte reçoivent `compte-pseudo`.
`pseudoAPoser(duJeu, duFournisseur, existant, choisi)` décide ; le nom du fournisseur n'est qu'une amorce du premier login.

👥 **Un compte n'a qu'une place par salon.** Il y entre depuis un second navigateur : le dernier arrivé prend la place,
l'autre reçoit `place-prise` et revient à l'accueil (sa socket n'est plus coupée). Refusé (`dejaIci`) si cette place est
celle de l'HÔTE, encore branché ailleurs, ou si la partie est en cours.

⚠️⚠️ **DANS `crediter`, LA COLONNE `pseudo` EST DANS TOUTES LES LIGNES DE L'UPSERT, OU DANS
AUCUNE.** Elle n'y figurait que pour les joueurs dont le pseudo avait changé — or l'upsert est
**groupé**, et supabase-js prend l'union des clefs puis remplit les absentes avec **NULL**
(`defaultToNull`, vrai par défaut). Un seul joueur qui changeait de pseudo **effaçait celui de
tous les autres inscrits de la partie**. Trois comptes s'en sont retrouvés sans nom au classement
(relevé le 7 déc. 2026, réparés à la main : un nom retrouvé en jeu, deux `Guest-XXXX` faute
d'en retrouver). On renvoie donc le pseudo actuel quand rien ne change. **La règle vaut pour
toute colonne ajoutée à cet upsert** : présente partout, ou nulle part.

**Deux colonnes se posent à la main depuis `/admin`**, et elles ne se déduisent de rien :

- **`titre`** — un titre spécial (« Bêta-testeur »). Rempli, il **écrase** celui du niveau, dans
  une teinte à part (rose `#ff7a9c`, pas l'or de Légende : sur une ligne de texte c'est la teinte
  qui sépare, et un titre offert qui ressemble au dernier palier ferait croire au palier).
- **`pseudo_impose`** — le pseudo qu'on force. Il gagne sur tout et le joueur l'adopte à la volée
  (`compte-profil` le porte). ⚠️ **Deux colonnes et non une** : écraser `pseudo` aurait perdu ce
  qu'il voulait s'appeler, donc ce qu'il reprendra dès qu'on le relâche.

⚠️ **Les deux sont arrivées APRÈS la table**, donc les nommer dans un `select` quand elles manquent
fait échouer la **requête entière** (42703) — plus de profil du tout, plus d'XP, et rien à l'écran
pour le dire. `colonnesManquantes()` retient leur absence au premier refus et tout repart sur les
colonnes d'origine ; le panneau l'affiche au lieu de laisser cliquer. Même garde-fou que
`colonneReglagesOk`. ⚠️ Il doit être posé sur **les quatre** lectures (`toucherCompte`, `crediter`,
`listerComptes`, `majCompte`) — oublié sur la dernière, « remettre à zéro » échouait alors que
l'écriture, elle, était parfaitement valide : c'était le `select` de retour qui fautait.

ℹ️ Le total revient au client par l'événement socket **`compte-profil`**, qui sert deux fois : à la
connexion, et à la fin de chaque partie. C'est ce qui fait monter la barre sans rechargement. Il
porte des **totaux**, jamais un gain, et part **par socket** — l'XP d'un joueur ne regarde pas les
quatorze autres.

## 📱 Safari iOS n'est pas Chrome en mode téléphone

⚠️ **UN DÉFAUT SIGNALÉ SUR UN VRAI IPHONE NE SE REPRODUIT PAS DANS LES OUTILS DE CHROME, et il
faut le dire plutôt que de prétendre l'avoir vérifié.** Le 30 nov. 2026, la grille d'avatars du
panneau de profil sortait sur iPhone avec des vignettes **étirées et superposées** — des traînées
de visages les unes sur les autres, deux ou trois tuiles nettes seulement — là où le rendu
émulé était parfait.

Ce n'est pas une erreur de mise en page, c'est un défaut de **repeinture** : une zone qui défile,
posée dans un panneau qui porte à la fois `clip-path` et `overflow: hidden`, et dont chaque enfant
porte encore un `clip-path`. Trois découpes emboîtées autour de quelque chose qui bouge, et WebKit
ne recalcule pas la région à repeindre.

Trois parades, toutes justifiables séparément :
· **`overflow-x: hidden` explicite** sur chaque zone qui défile (`.sm-pnl-grille`, `.sm-fonds`,
  `.rush-gal-defile`). Une seule valeur non visible fait calculer l'autre axe en `auto` : ces
  zones pouvaient défiler en largeur sans rien avoir à y défiler. Même leçon que `.rush` ;
· **`transform: translateZ(0)`** sur `.sm-pnl-grille` : elle prend son propre calque et se
  repeint elle-même, au lieu de dépendre de celle du panneau découpé ;
· **les images en `position: absolute`** dans toute vignette dont la hauteur vient d'un
  `aspect-ratio` (`.sm-pnl-vig`, `.sm-fond-vue`, `.rush-gal-vue`). En flux, avec `height: 100 %`
  contre un parent de hauteur indéfinie, l'image décide de la taille minimale automatique de la
  case dans certains moteurs, et la vignette cesse d'avoir son format.

## Points d'attention

- L accueil compte les parties et en montre les dernieres, avec deux seuils :
  `MIN_JOUEURS_COMPTEUR` (3) pour ce qu on COMPTE — c est ce chiffre qui
  renseigne sur le trafic —, `MIN_JOUEURS_LISTE` (5) pour ce qu on AFFICHE, tous
  modes confondus.
  ⚠️ Les deux filtrent **a la lecture**. Le premier etait a l ECRITURE : une
  partie a deux joueurs n entrait jamais en base, et etait donc perdue pour
  toujours — impossible de la retrouver apres coup. Le panneau `/admin` devant
  les montrer, `recordFinishedGame()` ecrit desormais TOUT et ne fait qu eviter
  d incrementer `gamesPlayedTotal` sous le seuil. Le chiffre public est
  inchange : les requetes de `loadRecentGamesFromDb()` portaient deja leur
  `.gte('players_count', …)`. `npm run test:panneau` tient les deux bouts —
  la partie a deux DOIT entrer en base, le compteur public NE DOIT PAS bouger.
- ⚠️ **Supabase ne rend jamais plus de MILLE lignes** par requete — le plafond `max-rows` de
  PostgREST. Il ne leve aucune erreur : on recoit mille lignes et l on croit avoir tout. La
  banque de questions a franchi ce seuil, et six questions etaient devenues invisibles pour le
  jeu comme pour le back-office, qui affichait « 1000 / 1000 » en en ayant 1006. Toute lecture
  d une table qui grossit passe par `toutesLesLignes()` (dbs.js), qui pagine.
- Gros fichiers (`home.css` 11.5k lignes, `server.js` 6.2k, `app.js` 4.9k) : cibler via grep/offset,
  ne jamais relire en entier.
- Les portraits de Rush et d'Ascension sont en **WebP**, pas en PNG : à 225×350 de trait manga,
  le PNG demandait 150 Ko là où le WebP en prend 15. Un portrait ajouté doit suivre, sans quoi
  il pèsera dix fois ses voisins. Les noms cités dans `rushdata.json` et `ascensiondata.json`
  portent l'extension : elle doit correspondre au fichier.
- Valider une modif : `npm run check`, puis `npm start` et les trois suites, et ouvrir `/` dans le
  navigateur.
- ⚠️ **Une echeance du SERVEUR ne se compare pas a l horloge du CLIENT.** Le Rush envoyait
  `finA` (une date de son horloge) et le client faisait `finA - Date.now()` : une machine en
  retard de trois secondes voyait 93 s au depart et « 3 s » au moment ou la manche s arretait.
  Le serveur envoie desormais **`reste`** en millisecondes, et le client fabrique son echeance
  sur SA montre. La latence reseau (quelques dizaines de ms) est sans commune mesure avec le
  decalage d horloge.
  ⚠️ Ascension avait le meme defaut — la jauge de l etage s arretait avant le bout. Corrige
  AUTREMENT, et c est la bonne facon : le client MESURE l ecart entre les deux horloges a
  chaque connexion (`mesurerHorloge`, evenement socket `horloge`, avec la moitie de
  l aller-retour retranchee) et l applique par **`maintenant()`**.
  ⚠️ **Toute comparaison a une echeance venue du serveur passe par `maintenant()`**, jamais
  par `Date.now()`. Corriger le decalage a la source evite d ajouter un temps restant dans
  chacune des six emissions d Ascension, et tout minuteur ajoute plus tard en profite sans
  rien faire. Sans mesure, l ecart vaut zero : le comportement d avant, jamais pire.
- ⚠️ **L'icône d'onglet est `/favicon-192.png`**, sur toutes les pages. Les pages hors accueil
  pointaient sur `/logo.png`, **qui n'existe pas** (404) : l'onglet restait sans logo sur le
  classement, les rangs, les règles… sans rien pour le signaler. Une page ajoutée reprend les deux
  balises de l'accueil.
- ⚠️ `transform` sur un ancêtre crée un bloc conteneur et casse le `position: fixed` de ses
  descendants. C'est l'erreur qui revient le plus souvent sur ce projet.
- ⚠️ Une reconnexion socket passe par `register-authenticated` (qui rebranche l'entrée du joueur sur
  la nouvelle socket) **puis** `join-lobby`. Ne jamais déconnecter « l'ancienne » socket sans
  vérifier qu'elle n'est pas la socket courante.
- ⚠️ **UN JOUEUR PEUT FIGURER DANS PLUSIEURS SALONS À LA FOIS**, et c'est le cas courant de qui
  enchaîne deux parties : quitter un salon ne retire pas tout de suite — en partie on le conserve
  quoi qu'il arrive, en salon un `pendingRemoval` l'efface une minute plus tard, et un salon vide
  tient dix minutes. Sur une socket neuve, le serveur cherchait son salon par un `.find()` sur la
  Map, c'est-à-dire **le plus ancien** : il rebranchait le joueur sur la partie qu'il venait de
  quitter pendant que celle qu'il joue le comptait déconnecté. Le client envoie donc désormais son
  `roomCode` dans `register-authenticated`, et le serveur le croit **à condition que le joueur y
  figure déjà** — le code ne donne aucun droit, il ne fait que choisir. Sans code (vieil onglet),
  on retombe sur la déduction : le salon où il est encore branché, sinon la coupure la plus
  fraîche. ⚠️ Et quitter un SALON ne pose pas de `disconnectedAt` — ça n'arrive qu'en partie ;
  l'entrée laissée derrière ressemble donc, champ pour champ, à celle de quelqu'un de branché.
  C'est `pendingRemoval` qui les sépare. Le symptôme qui a mené là : `test:codanime-salon` ne
  passait qu'**une fois par démarrage du serveur**, et échouait à toutes les relances suivantes.
- 🚪 **Un joueur n'est que dans UN salon** (3 janv. 2027, `quitterLesAutresSalons`, server.js). Entrer quelque part le sort
  d'ailleurs, et l'hôte qui ouvre un second salon referme l'ancien : la liste et `/admin` montraient deux fois le même hôte.
  Il faut la même socket ou un compte prouvé, jamais le seul `playerId`. Une partie en cours n'est pas coupée aux autres.
  `npm run test:un-salon`.
- ⚠️ `home.html` est un template Vue inline : un `v-else` séparé de son `v-if` par un autre
  élément casse toute la page (écran blanc). `npm run check` attrape ce cas, et depuis qu il
  analyse aussi les expressions (`prefixIdentifiers`), il attrape également un `@click` dont
  la syntaxe JavaScript est fautive — qui compilait sans broncher et blanchissait la page.
