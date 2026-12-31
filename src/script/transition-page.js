/* ════════════════════════════════════════════════════════════════
   transition-page.js — LA FRAPPE, SUR LES PAGES SANS VUE
   ════════════════════════════════════════════════════════════════
   /classement, /rangs et /boutique sont de vrais documents : ni Vue,
   ni `frapper()`. Elles doivent pourtant jouer EXACTEMENT la même
   coupe que l'accueil — la même, pas une qui y ressemble. Ce fichier
   pose donc le même balisage que `home.html` et laisse `transition.css`
   faire tout le reste ; il n'y a pas une ligne de dessin ici.

   ⚠️ DEUX DOCUMENTS, DEUX MOITIÉS D'UNE SEULE ANIMATION. Sur l'accueil
   la coupe couvre puis découvre en 620 ms sans quitter la page. D'un
   document à l'autre, c'est impossible : la page qui part ne peut pas
   découvrir celle qui arrive. On la coupe donc en son milieu, à 290 ms
   — le moment où l'écran est entièrement couvert, et la raison pour
   laquelle `FRAPPE_MILIEU` vaut 290 dans app.js :
     · la page qu'on QUITTE joue 0 → 290, puis se fige (`tient`) ;
     · la page qui ARRIVE la reprend à 290 et joue jusqu’à 620.
   Reprendre au milieu se fait avec un `animation-delay` NÉGATIF : une
   animation ainsi retardée démarre déjà avancée d'autant.

   ⚠️ CE N'ÉTAIT PAS UN FONDU, ET ÇA NE PEUT PAS L'ÊTRE. La première
   version faisait monter l'opacité d'un voile `#0a0a0a` — mesuré, le
   fond de ces pages est `rgb(10,10,10)`. Rien ne bougeait à l'écran :
   la page se contentait de se vider. C'est le défaut qui a conduit
   ici, et il vaut d'être noté : une transition se voit par un
   DÉPLACEMENT, pas par une teinte.
   ════════════════════════════════════════════════════════════════ */
(function () {
    'use strict';

    // ⚠️ CES DEUX NOMBRES SONT CEUX D'app.js (`FRAPPE_DUREE`,
    // `FRAPPE_MILIEU`) ET DE transition.css. Les trois doivent bouger
    // ensemble : 380 tombe dans la fenêtre où les deux moitiés se
    // touchent (40 % à 54 % de 620 ms, soit 248 à 335 — 820 / 380 avant le
    // 21 déc. 2026).
    var DUREE = 620;
    var MILIEU = 290;

    // 🪟 DANS LE CADRE DE L'ACCUEIL (11 déc. 2026) : /classement et /rangs
    // s'ouvrent aussi dans un cadre posé sur l'accueil (`ouvrirInterne`,
    // app.js). La coupe se joue alors LÀ-HAUT, en entier : ici on ne pose
    // ni moitié d'arrivée, ni préchauffage, et les liens internes remontent
    // à l'accueil au lieu de naviguer.
    var DANS_CADRE = (function () {
        try { return window.self !== window.top && window.parent.location.origin === location.origin; }
        catch (e) { return false; }
    })();

    // La page dit qu'elle a fini de se peindre (données comprises) : dans le
    // cadre, l'accueil attend ce signal avant de rouvrir sa coupe. Sans lui,
    // la page construisait son tableau PENDANT la seconde moitié de
    // l'animation — même fil que l'accueil, donc des images sautées.
    window.smPagePrete = function () {
        if (DANS_CADRE) window.parent.postMessage({ sm: 'pret' }, location.origin);
    };

    // 👁 Classement, rangs et quêtes ouverts par leur ADRESSE (favori, lien, F5) : l'accueil
    // ne les voit pas passer. Lu dans /admin, onglet Visites. Dans le cadre, c'est lui qui compte.
    if (!DANS_CADRE && /^\/(classement|rangs|quetes)$/.test(location.pathname)) {
        try {
            fetch('/api/clic', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({
                icone: 'page-' + location.pathname.slice(1),
                joueur: localStorage.getItem('playerId') || '', pseudo: localStorage.getItem('pseudo') || '' }) }).catch(function () {});
        } catch (e) { /* un compteur ne casse jamais rien */ }
    }

    var sobre = window.matchMedia &&
                window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    // ⚠️⚠️ LE RELAIS : LA MOITIÉ D'ARRIVÉE NE SE JOUE QUE SI UNE MOITIÉ
    // DE DÉPART VIENT D'ÊTRE JOUÉE. Sans ce passage de témoin, elle
    // jouait à CHAQUE chargement de document — y compris en allant vers
    // /classement, où l'on voyait donc deux coupes de suite : celle du
    // départ avec son kanji 位, puis celle de l'arrivée avec 結. Et au
    // simple rafraîchissement d'une page, une coupe sortie de nulle
    // part.
    // ⚠️ IL PORTE AUSSI LE KANJI ET LE NOM, ce qui règle le second
    // défaut du même coup : l'arrivée affichait « 結 Accueil » quelle
    // que soit la destination. C'est le DÉPART qui sait où l'on va, lui
    // seul ; l'arrivée ne fait que finir son geste, et doit donc hériter
    // de son carton.
    // ⚠️ `sessionStorage` ET NON UNE VARIABLE : on change de document,
    // rien ne survit en mémoire. Il est propre à l'onglet et au trajet,
    // et il se CONSOMME à la lecture — sans quoi un rafraîchissement
    // rejouerait la coupe du trajet précédent.
    var CLEF = 'smTransRelais';

    function poserRelais(kj, nom) {
        try { sessionStorage.setItem(CLEF, JSON.stringify({ kj: kj, nom: nom })); }
        catch (e) { /* navigation privée : on perdra la moitié d'arrivée, pas la page */ }
    }

    function prendreRelais() {
        try {
            var v = sessionStorage.getItem(CLEF);
            if (!v) return null;
            sessionStorage.removeItem(CLEF);
            return JSON.parse(v);
        } catch (e) { return null; }
    }

    // Le même balisage que dans home.html, aux mêmes classes.
    function batir(kanji, titre) {
        var d = document.createElement('div');
        d.className = 'sm-trans joue';
        d.setAttribute('aria-hidden', 'true');
        d.style.setProperty('--kjc', '#ffd700');
        d.innerHTML =
            '<div class="sm-moitie ht"></div>' +
            '<div class="sm-moitie bs"></div>' +
            '<div class="sm-eclair"></div>' +
            '<div class="sm-carton">' +
            '<div class="sm-trans-kj"></div>' +
            '<div class="sm-trans-nom"></div>' +
            '</div>';
        // ⚠️ `textContent` ET NON `innerHTML` pour le kanji et le nom :
        // ils viennent d'un appel, et un jour quelqu'un y passera une
        // valeur venue d'ailleurs.
        d.querySelector('.sm-trans-kj').textContent = kanji;
        d.querySelector('.sm-trans-nom').textContent = titre;
        return d;
    }

    // ── LA MOITIÉ D'ARRIVÉE ──
    //
    // ⚠️⚠️ ELLE SE POSE À LA LECTURE DU SCRIPT, PAS À `DOMContentLoaded`,
    // ET C'EST MESURÉ. La première version attendait l'événement : relevé
    // dans la page, le document était créé à 0 ms, `DOMContentLoaded`
    // tombait à 208, et la coupe n'apparaissait qu'à 257. Elle couvrait
    // donc un écran que le joueur avait DÉJÀ VU — le contraire exact de
    // ce qu'une transition fait. On la pose maintenant pendant l'analyse
    // du `<head>`, avant la première image.
    // ⚠️ `document.documentElement` PARCE QUE `<body>` N'EXISTE PAS
    // ENCORE à cet instant. Un élément `position: fixed` accroché à
    // `<html>` se peint exactement pareil ; attendre le body aurait
    // ramené le problème qu'on vient de corriger.
    // ⚠️ ET LA BALISE QUI CHARGE CE FICHIER N'A PAS DE `defer` : avec
    // lui, le navigateur repousse l'exécution à la fin de l'analyse,
    // c'est-à-dire précisément au moment qu'on cherche à devancer.
    // ════════════════════════════════════════════════════════════════
    // ⚡ LA PAGE PRÉ-RENDUE (5 décembre 2026)
    // ════════════════════════════════════════════════════════════════
    // L'accueil demande au navigateur de PRÉPARER /classement, /rangs… au
    // survol (règles de spéculation, dans home.html) : au clic, la page est
    // déjà prête et le changement est instantané. Le « lag » de la coupe
    // venait de là — le trou entre la moitié de départ et la moitié
    // d'arrivée, le temps que la page se charge et attende ses polices.
    // ⚠️ MAIS UNE PAGE PRÉ-RENDUE S'EXÉCUTE AVANT LE CLIC, donc avant que le
    // départ ait posé son témoin : lire le relais maintenant ne trouverait
    // rien, et la page s'afficherait d'un coup, sans moitié d'arrivée.
    // On pose donc la coupe FERMÉE et FIGÉE pendant la préparation (le
    // pré-rendu ne se voit pas), puis, à l'activation (`prerenderingchange`) :
    // témoin présent → on la relâche et elle s'ouvre ; absent → on l'ôte.
    // Fermée d'avance, elle couvre déjà la première image de l'activation :
    // la poser à l'activation laisserait voir la page une fraction de
    // seconde avant la coupe.
    var enPrerendu = document.prerendering === true;

    function decouvrir() {
        if (sobre || DANS_CADRE) return;
        // Pas de témoin, pas d'arrivée : on est entré par la porte (lien
        // externe, favori, rafraîchissement), et il n'y a aucun geste à
        // finir.
        var relais = enPrerendu ? { kj: '結', nom: '' } : prendreRelais();
        if (!relais) return;
        // ⚠️ L'ÉCRAN DE CHARGEMENT DE L'ACCUEIL (#sm-ec) CÈDE LA PLACE : la
        // coupe couvre déjà ce moment, et les deux à la suite se liraient
        // comme deux chargements. Une classe sur <html>, posée ici dans
        // <head>, avant que <body> ne soit lu : il n'est jamais peint.
        document.documentElement.classList.add('sm-par-coupe');
        var d = batir(relais.kj || '結', relais.nom || '');
        // On reprend l'animation à son milieu : retard négatif.
        var r = '-' + MILIEU + 'ms';
        var n = d.querySelectorAll('.sm-moitie, .sm-eclair, .sm-carton');
        for (var i = 0; i < n.length; i++) n[i].style.animationDelay = r;
        if (enPrerendu) {
            d.classList.add('tient');
            document.addEventListener('prerenderingchange', function () {
                var vrai = prendreRelais();
                if (!vrai) { if (d.parentNode) d.parentNode.removeChild(d); return; }
                d.querySelector('.sm-trans-kj').textContent = vrai.kj || '結';
                d.querySelector('.sm-trans-nom').textContent = vrai.nom || '';
                d.classList.remove('tient');
            }, { once: true });
        }
        (document.body || document.documentElement).appendChild(d);

        // ⚠️⚠️ ON ATTEND LA FIN DE L'ANIMATION, PAS UN MINUTEUR — et c'est
        // l'accueil qui l'a imposé. Relevé dans la page : la coupe y
        // reste figée à couvert de 238 à 570 ms, parce que le fil
        // principal monte l'application Vue et ne produit aucune image ;
        // une animation CSS n'avance pas sans images. Un minuteur de
        // 440 ms l'aurait donc ARRACHÉE en plein milieu, et l'écran
        // serait passé du noir à l'accueil d'un coup sec — exactement
        // ce qu'on voulait éviter. Sur /rangs, où rien ne bloque, elle
        // se déroule normalement : le défaut ne se voyait que là où le
        // chargement est lourd, c'est-à-dire là où la coupe sert le
        // plus.
        // ⚠️ LE MINUTEUR RESTE, EN FILET, mais long. `animationend` ne
        // part pas si l'onglet passe en arrière-plan, et un calque
        // plein écran oublié bloquerait la page pour de bon — c'est le
        // seul risque qui compte ici.
        var oter = function () { if (d.parentNode) d.parentNode.removeChild(d); };
        var ht = d.querySelector('.sm-moitie.ht');
        if (ht) ht.addEventListener('animationend', oter, { once: true });
        // Le filet ne démarre qu'à l'activation : pendant le pré-rendu la
        // coupe attend, et l'ôter au bout de 4 s rendrait l'arrivée muette.
        if (enPrerendu) document.addEventListener('prerenderingchange', function () { setTimeout(oter, 4000); }, { once: true });
        else setTimeout(oter, 4000);
    }

    decouvrir();

    // ── LE PRÉCHARGEMENT AU SURVOL, POUR SAFARI ET FIREFOX ──
    // Ils n'ont pas le pré-rendu des règles de spéculation : on leur fait au
    // moins TÉLÉCHARGER la page au survol (ou au toucher), une fois par
    // adresse. Le trou entre les deux moitiés rétrécit, sans disparaître.
    // Chrome ignore ce doublon : la page qu'il a déjà préparée sert d'abord.
    var PAGES = ['/regles', '/signaler', '/conditions', '/confidentialite'];
    var dejaPrecharge = {};
    function precharger(e) {
        var a = e.target && e.target.closest && e.target.closest('a[href]');
        if (!a || a.origin !== location.origin) return;
        var p = a.pathname;
        if (PAGES.indexOf(p) < 0 || dejaPrecharge[p] || p === location.pathname) return;
        dejaPrecharge[p] = true;
        var l = document.createElement('link');
        l.rel = 'prefetch'; l.href = p;
        document.head.appendChild(l);
    }
    document.addEventListener('pointerover', precharger, { passive: true });
    document.addEventListener('touchstart', precharger, { passive: true });

    // ── LA MOITIÉ DE DÉPART ──
    var parti = false;

    // ════════════════════════════════════════════════════════════════
    // 🔥 LE PRÉCHAUFFAGE — pourquoi la PREMIÈRE coupe saccadait
    // ════════════════════════════════════════════════════════════════
    // La frappe était hachée à sa première ou deuxième exécution, puis
    // parfaitement fluide ensuite. Ce n'est pas un défaut de l'animation :
    // c'est la facture du PREMIER rendu, payée en plein geste.
    // Trois choses se créent la toute première fois et jamais plus :
    //   · deux calques plein écran découpés au `clip-path`, qu'il faut
    //     tramer avant de pouvoir les faire glisser ;
    //   · le flou de l'éclair (`box-shadow` de 30 px sur un élément large
    //     de 220 %), qui se calcule une fois et se garde ;
    //   · et le kanji de 11 rem en contour (`-webkit-text-stroke`), dont
    //     le glyphe doit être tracé puis mis en cache.
    // Tout cela tombe pendant les 820 ms de l'animation, c'est-à-dire au
    // seul moment où l'on regarde. Les fois suivantes, tout est en
    // cache : d'où « ça bugue une ou deux fois puis ça va ».
    //
    // On la joue donc UNE FOIS À VIDE, après le chargement, pendant que
    // la page ne fait rien. Même balisage, mêmes animations, même durée —
    // la seule différence est l'opacité à 0,4 %, assez pour que le
    // navigateur peigne réellement (à zéro il saute le rendu) et bien
    // trop peu pour qu'on voie quoi que ce soit.
    //
    // ⚠️ APRÈS `document.fonts.ready`, ET C'EST LA MOITIÉ DU TRAVAIL. La
    // plaque du nom est en Bebas Neue : préchauffée avant que la police
    // soit là, elle se tramerait dans la police de secours, et la vraie
    // coupe repaierait tout.
    // ⚠️ EN TEMPS MORT (`requestIdleCallback`), ET JAMAIS SI UNE COUPE
    // EST DÉJÀ À L'ÉCRAN : la moitié d'arrivée joue au chargement, et
    // deux calques plein écran en même temps coûteraient plus cher que
    // ce qu'on cherche à économiser.
    // ⚠️ `pointer-events: none` dans la feuille : le calque réel mange
    // les clics exprès, celui-ci ne doit toucher à rien.
    function prechauffer() {
        if (sobre || parti || DANS_CADRE) return;
        if (document.querySelector('.sm-trans')) return;
        var d = batir('結', 'Accueil');
        d.className = 'sm-trans prechauffe joue';
        document.body.appendChild(d);
        var oter = function () { if (d.parentNode) d.parentNode.removeChild(d); };
        var ht = d.querySelector('.sm-moitie.ht');
        if (ht) ht.addEventListener('animationend', oter, { once: true });
        setTimeout(oter, DUREE + 800);
    }

    function planifierPrechauffage() {
        if (sobre) return;
        var lancer = function () {
            if (parti) return;
            // La moitié d'arrivée dure 440 ms ; on repasse après elle.
            if (document.querySelector('.sm-trans')) { setTimeout(lancer, 500); return; }
            if (window.requestIdleCallback) window.requestIdleCallback(prechauffer, { timeout: 2000 });
            else setTimeout(prechauffer, 300);
        };
        var attendre = function () { setTimeout(lancer, 500); };
        // ⚠️ ON DEMANDE LES POLICES DU CARTON, on n'attend pas seulement
        // celles qui sont prêtes (5 déc. 2026). `fonts.ready` ne couvre que
        // les polices DÉJÀ employées par la page : depuis la refonte le
        // kanji et le nom de la coupe sont en Dela Gothic One, que ni le
        // classement ni les pages légales n'affichent ailleurs. Elle ne se
        // chargeait donc qu'à la PREMIÈRE vraie coupe — en plein geste, d'où
        // l'à-coup de la première fois. `fonts.load` la fait venir d'avance.
        if (document.fonts && document.fonts.load) {
            Promise.all([
                document.fonts.load('400 1em "Dela Gothic One"', '結'),
                document.fonts.load('400 1em "Bebas Neue"'),
            ]).then(function () { return document.fonts.ready; }).then(attendre, attendre);
        } else if (document.fonts && document.fonts.ready) document.fonts.ready.then(attendre, attendre);
        else setTimeout(lancer, 1500);
    }

    if (document.readyState === 'complete') planifierPrechauffage();
    else window.addEventListener('load', planifierPrechauffage, { once: true });

    // 🔊 LA COUPE SONNE, ICI AUSSI.
    //
    // ⚠️ ELLE SONNAIT DEJA SUR L ACCUEIL ET PAS AILLEURS, et personne ne
    // pouvait deviner pourquoi : `frapper()` dans app.js appelle `Son.frappe()`
    // depuis toujours, mais les liens du PIED de page et les « retour au jeu »
    // des pages legales ne passent pas par lui — ils passent par ici. Le meme
    // geste, la meme image, et le son d un cote seulement : on l entendait
    // comme un bug du son, pas comme un oubli de branchement.
    //
    // ⚠️ `typeof` ET UN `try` : toutes les pages ne chargent pas `son.js`, et
    // `Son` est une liaison de script — pas une propriete de `window`. Sur une
    // page qui ne l a pas, `typeof` rend « undefined » sans rien casser ; le
    // `try` couvre le cas ou le fichier serait la mais pas encore evalue.
    function sonner() {
        try { if (typeof Son !== 'undefined' && Son.frappe) Son.frappe(); }
        catch (e) { /* pas de son sur cette page, la coupe se joue quand meme */ }
    }

    function partir(url) {
        if (parti) return;
        parti = true;
        sonner();
        // Le témoin part AVANT la navigation : c'est lui qui autorisera
        // la page suivante à finir le geste, et qui lui dira avec quel
        // carton.
        poserRelais('結', 'Accueil');
        var d = batir('結', 'Accueil');
        document.body.appendChild(d);
        // ⚠️ `tient` FIGE L'ANIMATION (`animation-play-state: paused`),
        // exactement comme le fait `frapper()` quand il attend une
        // promesse. Sans ça la coupe repartirait en sens inverse sur la
        // page qu'on quitte, et l'on verrait réapparaître le classement
        // une demi-seconde avant de le quitter.
        setTimeout(function () { d.classList.add('tient'); }, MILIEU);
        // ⚠️ UN MINUTEUR ET NON `animationend` : l'événement ne part pas
        // si l'onglet passe en arrière-plan, et le lien resterait mort
        // jusqu'au retour. Un clic sans effet est pire qu'une
        // transition sautée.
        setTimeout(function () { window.location.href = url; }, MILIEU);
    }

    document.addEventListener('click', function (e) {
        // ⚠️ LES CLICS MODIFIÉS PASSENT LEUR CHEMIN : Ctrl, ⌘, Maj, Alt
        // et le clic du milieu sont autant de façons d'ouvrir dans un
        // onglet. Les intercepter sans distinguer les casserait toutes.
        if (e.defaultPrevented || e.button || e.metaKey || e.ctrlKey ||
            e.shiftKey || e.altKey) return;

        var a = e.target.closest ? e.target.closest('a[href]') : null;
        if (!a) return;
        if (a.target && a.target !== '_self') return;
        if (a.hasAttribute('download')) return;

        var href = a.getAttribute('href');
        // Seulement les liens internes, et jamais une ancre : « # » ne
        // change pas de page, couvrir l'écran pour un saut dans la même
        // page serait absurde.
        if (!href || href.charAt(0) !== '/' || href.charAt(1) === '/') return;

        var url = new URL(href, location.href);
        if (url.origin !== location.origin) return;
        if (url.pathname === location.pathname && url.search === location.search) return;

        if (DANS_CADRE) {
            e.preventDefault();
            window.parent.postMessage({ sm: 'aller', href: url.href }, location.origin);
            return;
        }
        // Sur l'accueil, classement et rangs s'ouvrent dans le cadre.
        if (!url.search && typeof window.smPageInterne === 'function' && window.smPageInterne(url.pathname)) {
            e.preventDefault();
            return;
        }

        if (sobre) return;          // le navigateur fait son travail, sans coupe
        e.preventDefault();
        partir(url.href);
    });

    // ⚠️ LE RETOUR ARRIÈRE REMET LA PAGE D'APLOMB. Les navigateurs la
    // restaurent depuis leur cache mémoire sans la recharger : sans
    // ceci, on revenait en arrière sur une page restée couverte par la
    // coupe figée, définitivement.
    window.addEventListener('pageshow', function (ev) {
        if (!ev.persisted) return;
        parti = false;
        var v = document.querySelectorAll('.sm-trans');
        for (var i = 0; i < v.length; i++) v[i].parentNode.removeChild(v[i]);
    });
})();
