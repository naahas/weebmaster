// ════════════════════════════════════════════════════════════
// legal.js — le sommaire des pages du pied suit la lecture
// ════════════════════════════════════════════════════════════
// Chargé par /conditions, /confidentialite et /regles. Il ne fait
// qu'une chose : allumer dans `.l-sommaire` l'entrée de la section qu'on
// est en train de lire.
//
// ⚠️ LA SECTION LUE EST LA DERNIÈRE DONT LE TITRE EST PASSÉ AU-DESSUS DU
// TIERS DE L'ÉCRAN, pas « celle qui est visible ». Deux sections courtes
// sont souvent visibles à la fois, et l'onglet aurait sauté de l'une à
// l'autre selon la hauteur de la fenêtre.
// ⚠️ ET EN BAS DE PAGE, C'EST LA DERNIÈRE. Les deux ou trois dernières
// sections sont trop courtes pour que leur titre atteigne jamais le tiers
// de l'écran : sans ce cas, on ne pouvait pas allumer « Si ce texte
// change », même en cliquant dessus.
(function () {
    var nav = document.querySelector('.l-sommaire');
    if (!nav) return;
    var liens = [].slice.call(nav.querySelectorAll('a[href^="#"]'));
    var cibles = liens.map(function (a) { return document.getElementById(a.getAttribute('href').slice(1)); });
    var courant = -1;

    function choisir() {
        var seuil = window.innerHeight / 3;
        var i = 0;
        for (var k = 0; k < cibles.length; k++) {
            if (cibles[k] && cibles[k].getBoundingClientRect().top <= seuil) i = k;
        }
        var bas = window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 4;
        if (bas) i = cibles.length - 1;
        if (i === courant) return;
        if (courant >= 0) liens[courant].classList.remove('on');
        liens[i].classList.add('on');
        courant = i;
        // Le sommaire peut défiler lui-même (douze entrées sur un petit
        // écran) : on garde l'onglet allumé dans sa vue.
        var a = liens[i];
        if (a.offsetTop < nav.scrollTop || a.offsetTop + a.offsetHeight > nav.scrollTop + nav.clientHeight) {
            nav.scrollTop = a.offsetTop - nav.clientHeight / 2;
        }
    }

    var prevu = false;
    window.addEventListener('scroll', function () {
        if (prevu) return;
        prevu = true;
        requestAnimationFrame(function () { prevu = false; choisir(); });
    }, { passive: true });
    window.addEventListener('resize', choisir);
    choisir();
})();
