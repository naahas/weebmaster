# Mode Échelle — conception

> Nom de travail. Rien n'est codé : ce document pose les règles avant la première ligne.
> Conçu avec Adem le 21 novembre 2026.

## L'idée en trois phrases

Chaque joueur reçoit un **nombre secret entre 1 et 100** que lui seul voit. Un **thème**
s'affiche pour tout le monde — « personnage le plus fort », « meilleur arc », « plus beau
manga ». Chacun à son tour annonce **une réponse qui correspond à l'intensité de son
nombre** ; le groupe la place dans une ligne, et l'on gagne ensemble si, à la révélation,
les nombres sont dans l'ordre croissant.

C'est le premier mode **coopératif** du site, et le premier à consommer le verbe
**situer** — placer sur un axe — que les cinq autres n'utilisent pas.

## Ce qui existe déjà, et pourquoi ça ne condamne pas le mode

⚠️ **La mécanique est prise.** Elle s'appelle **ITO** (イト), un jeu de cartes japonais
coopératif : un nombre secret de 1 à 100, un thème, on classe dans l'ordre croissant. Et il
en existe déjà **des versions en ligne, gratuites, sans compte** : `playito.io` (banque de
100 thèmes en 5 catégories **et** saisie libre), `ito.kkpwebninja.com` (un lien privé par
joueur), plus plusieurs sites japonais dont `chogame.jp/ito`.

Le critère d'un nouveau mode ici est « injouable ailleurs ». Sur la mécanique seule, ce mode
**échoue** au critère. Il faut donc être précis sur ce qu'il apporte vraiment.

**Le précédent qui compte, c'est Codanime.** Codenames existe aussi en ligne, gratuit et sans
compte, et Codanime marche quand même — parce que **les 25 portraits sont le jeu**. Le
contenu anime n'y est pas un habillage, c'est la matière.

⚠️ **La vraie faiblesse est là, pas dans l'existence d'ITO.** Dans Codanime, le contenu est
*dans* l'écran : 25 visages à chaque manche. Ici, l'apport anime est **une ligne de texte**.
Une question de quiz porte un fait sourcé ; une manche de Rush porte un portrait recadré ;
BombAnime porte 8 900 noms collectés. Un thème porte quarante caractères. C'est la couche de
contenu la plus mince de tous les modes du site.

**Ce qui la sauve :** la banque de 100 thèmes de playito contient *un seul* thème anime, et
il est générique — « manga/anime célèbres ». Les thèmes d'ici peuvent être **par série et par
angle** : « le perso le plus fort de Jujutsu Kaisen », « l'arc le mieux écrit de One Piece »,
« le plus gros glow-up de Naruto ». Aucun site existant ne sert ça, et c'est exactement le
rapport que Codanime entretient avec Codenames.

## Le déroulé

| Phase | Ce qui se passe |
|---|---|
| **Tirage** | Chaque joueur reçoit son nombre. ⚠️ **Sans remise** — voir plus bas. |
| **Thème** | Un thème s'affiche à tout le monde, en même temps. |
| **Tour d'un joueur** | Il tape sa réponse. Les autres attendent et lisent. |
| **Vote d'insertion** | Tout le monde vote la **place** où glisser ce joueur dans la ligne. |
| … | On recommence jusqu'à ce que chacun soit passé une fois. |
| **Trois échanges** | Le groupe vote trois échanges de son choix, la ligne étant complète. |
| **Révélation** | Les nombres apparaissent au-dessus de chaque joueur. |

### L'insertion

La ligne part **vide**. Quand un joueur a annoncé sa réponse, le groupe vote pour la
**place** où le glisser : avant tout le monde, entre deux joueurs déjà placés, ou en
dernier. Au n-ième tour il y a donc **n emplacements possibles**.

⚠️ **Insertion et non échange, et ce n'est pas un détail.** Avec une ligne pleine dès le
départ et un échange par tour, il faudrait jusqu'à neuf échanges *tous justes* pour trier
dix joueurs qui devinent : le tri parfait devient inatteignable à dix et trivial à quatre.
L'insertion fait monter la difficulté doucement avec le nombre de joueurs.

### Les trois échanges de la fin

Une fois tout le monde placé, le groupe dispose de **trois échanges**, chacun voté.

⚠️ **Ils réparent un défaut structurel de l'insertion :** le premier à parler n'a qu'un
emplacement, le deuxième un choix à deux, le troisième à trois. Leurs placements sont des
quasi-tirages au sort. Sans rattrapage, une erreur du premier tour reste jusqu'à la fin.
Les trois échanges arrivent quand le groupe a enfin tout entendu — et créent un pic juste
avant la révélation.

## Les règles chiffrées

| | |
|---|---|
| Joueurs | **4 minimum, 10 maximum** |
| Nombres | **1 à 100**, tirés **sans remise** |
| Victoire | l'ordre **parfaitement** croissant, rien d'autre |
| Score affiché | **% de joueurs à leur place exacte** |
| Votes | majorité ; **égalité → tirage au sort** |
| Non-votants | ignorés, le vote se clôt au chrono |

⚠️ **TIRAGE SANS REMISE, et c'est une règle de correction, pas de confort.** Dix nombres
tirés indépendamment entre 1 et 100 ont environ **37 % de chances** de contenir un doublon.
Deux joueurs au même nombre rendent « l'ordre croissant » ambigu : deux lignes différentes
seraient toutes deux justes, et le jeu ne saurait plus dire qui a gagné.

### Pourquoi 1 à 100 et pas 1 à 10

À dix joueurs sur 1-10, l'ensemble des nombres est *exactement* {1…10}. La déduction
remplace alors l'intuition : si trois personnes ont montré du très faible, on calcule le
reste. Sur 1-100 il faut juger, et c'est tout le sel du jeu.

## Ce que chacun voit

| | Son nombre | Les nombres des autres | Les réponses | La ligne |
|---|---|---|---|---|
| Pendant la partie | ✅ | ❌ | ✅ toutes | ✅ |
| À la révélation | ✅ | ✅ | ✅ | ✅ |

Un joueur ne sait **jamais** quels nombres sont en jeu — seulement le sien et que la
plage va de 1 à 100.

## Durées proposées

À régler au rendu, ce sont des points de départ.

| Moment | Durée |
|---|---|
| Annonce d'un joueur | 30 s |
| Vote d'insertion | 10 s |
| Vote d'un échange final | 8 s |
| Lecture de la révélation | libre, l'hôte relance |

⚠️ **C'est le rythme qui tuera ce mode s'il doit mourir, pas les règles.** À dix joueurs,
c'est dix annonces, dix votes et trois échanges. Les votes doivent être **courts et sans
confirmation** — on clique un emplacement, c'est pris.

## Les thèmes

⚠️ **Un thème ne se consomme pas, et ça change tout le coût du contenu.** Une question de
quiz est brûlée après un usage — d'où les 991. Un thème, non : « le perso le plus fort de la
Big 3 » joué dix fois donne dix parties différentes, parce que les nombres tirés et les
joueurs changent à chaque manche. La banque n'a donc pas besoin de mille entrées :
**cinquante à quatre-vingts thèmes suffisent** pour que le mode paraisse inépuisable. Vingt
fois moins de travail que la banque de questions.

Un thème est une **phrase + un axe orienté**. Exemples donnés par Adem : technique d'anime,
taille d'un personnage, beauté, meilleurs arcs, plus beau manga, personnage le plus fort
d'une série.

⚠️ **Un thème doit avoir un axe que tout le monde lit dans le même sens.** « Personnage le
plus fort » marche : 1 = le plus faible, 100 = le plus fort. « Meilleur manga » marche
aussi, le goût se discute mais l'axe est clair. ⚠️ En revanche « personnage le plus
étrange » n'a pas d'axe partagé — chacun placerait au hasard, et le groupe ne pourrait pas
raisonner. Le test : *deux joueurs qui ne se parlent pas placeraient-ils la même réponse
au même endroit ?*

### Banque, ou saisie libre par l'hôte

**Les deux, la banque par défaut.** C'est aussi ce que fait playito : choisir dans la liste,
ou écrire le sien.

⚠️ **La banque reste le défaut pour le rythme, pas pour la qualité.** Si l'hôte doit inventer
un thème à chaque manche, neuf personnes attendent qu'une seule soit créative, au démarrage
de chaque manche. C'est précisément le point qui tuera ce mode s'il doit mourir.

⚠️ **Et si saisie libre, alors les deux pôles sont obligatoires.** C'est le détail à prendre
à playito : on n'écrit pas « la beauté », on écrit `1 = …` et `100 = …`. Deux champs au lieu
d'un, et le mode d'échec « axe non partagé » disparaît presque : un hôte incapable de remplir
les deux pôles a écrit un mauvais thème, et il le découvre **avant** la manche, au lieu que
le groupe le découvre à la révélation.

⚠️ **Reste un risque qui n'est pas de conception : la modération.** Un thème tapé à la main,
affiché à dix inconnus dans un salon listé publiquement, est une surface d'abus. Au minimum :
un thème libre ne sort jamais dans la liste publique des salons, seulement dans le salon.

## Décisions prises, et ce qu'elles coûtent

Trois points ont été tranchés par Adem contre une réserve de ma part. Elles sont notées ici
pour ne pas être rouvertes sans raison — et pour qu'on sache ce qui a été vu.

**1. La saisie reste libre.** ⚠️ C'est le seul mode du site qui demande de taper du texte,
et la saisie au doigt est un frottement connu. L'alternative écartée : choisir dans le
catalogue (575 portraits de Rush, 8 900 noms de BombAnime) au lieu de taper — ce qui aurait
aussi rendu le mode injouable autour d'une table. À rouvrir seulement si le rythme déçoit
en partie réelle.

**2. Le score se compte en positions exactes.** ⚠️ Conséquence connue : une ligne
parfaitement ordonnée mais **décalée d'un cran** affiche **0 %**, alors qu'elle est presque
juste. L'alternative écartée : compter les **paires** bien ordonnées (45 couples à dix
joueurs), qui donne 98 % pour deux voisins intervertis et 80 % pour un décalage complet.

**3. Le plafond à dix joueurs** est assumé : le catalogue porte la variété, pas chaque mode.

## Ce qui reste à décider

- **L'ordre de passage.** Tiré au sort à chaque manche ? ⚠️ La première place est la plus
  ingrate — elle n'a aucun repère. Elle devrait tourner.
- **Le nom du mode.** « Échelle » est un nom de travail.
- **Plusieurs manches par partie**, ou une seule ?
- **Que se passe-t-il si un joueur part** en cours de manche : on retire sa place, ou on la
  laisse vide ?

## Ce que le serveur devra tenir

Rien n'est écrit, mais l'état d'une manche se résume à :

- les nombres secrets, **jamais diffusés** avant la révélation ;
- le thème en cours ;
- la ligne — une liste ordonnée de `playerId` ;
- qui doit parler, et sa réponse une fois donnée ;
- le vote en cours : qui a voté quoi, et le chrono.

⚠️ **Les nombres ne doivent pas partir au client avant la fin**, pas même dans un champ
qu'on croit masqué : tout ce qui est diffusé est lisible. C'est la même règle que
`questionSansReponse` pour le quiz, et que `proofUrl` pour les preuves.
