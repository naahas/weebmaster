/* ════════════════════════════════════════════════════════════════
   transition-page.js — LA FRAPPE, SUR LES PAGES SANS VUE
   ════════════════════════════════════════════════════════════════
   /classement, /rangs et /boutique sont de vrais documents : ni Vue,
   ni `frapper()`. Elles doivent pourtant jouer EXACTEMENT la même
   coupe que l'accueil — la même, pas une qui y ressemble. Ce fichier
   pose donc le même balisage que `home.html` et laisse `transition.css`
   faire tout le reste ; il n'y a pas une ligne de dessin ici.

   ⚠️ DEUX DOCUMENTS, DEUX MOITIÉS D'UNE SEULE ANIMATION. Sur l'accueil
   la coupe couvre puis découvre en 820 ms sans quitter la page. D'un
   document à l'autre, c'est impossible : la page qui part ne peut pas
   découvrir celle qui arrive. On la coupe donc en son milieu, à 380 ms
   — le moment où l'écran est entièrement couvert, et la raison pour
   laquelle `FRAPPE_MILIEU` vaut 380 dans app.js :
     · la page qu'on QUITTE joue 0 → 380, puis se fige (`tient`) ;
     · la page qui ARRIVE la reprend à 380 et joue jusqu'à 820.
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
    // touchent (40 % à 54 % de 820 ms, soit 328 à 443).
    var DUREE = 820;
    var MILIEU = 380;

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
    function decouvrir() {
        if (sobre) return;
        // Pas de témoin, pas d'arrivée : on est entré par la porte (lien
        // externe, favori, rafraîchissement), et il n'y a aucun geste à
        // finir.
        var relais = prendreRelais();
        if (!relais) return;
        var d = batir(relais.kj || '結', relais.nom || '');
        // On reprend l'animation à son milieu : retard négatif.
        var r = '-' + MILIEU + 'ms';
        var n = d.querySelectorAll('.sm-moitie, .sm-eclair, .sm-carton');
        for (var i = 0; i < n.length; i++) n[i].style.animationDelay = r;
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
        setTimeout(oter, 4000);
    }

    decouvrir();

    // ── LA MOITIÉ DE DÉPART ──
    var parti = false;

    function partir(url) {
        if (parti) return;
        parti = true;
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
