/* ============================================================
   assets/js/epub-defilement.js — Défilement progressif du lecteur EPUB
   Utilisé par : epub-reader.js, en mode « Défilement »

   Seuls les chapitres proches de l'écran sont dans la page : chargés à
   l'approche, vidés une fois loin. Un livre de 5 ou de 500 chapitres demande
   donc le même effort au téléphone.

   epub.js sait déjà le faire, mais il RETIRE les chapitres éloignés et corrige
   la position dans la foulée : le texte saute sous le doigt. Ici, un chapitre
   vidé garde sa hauteur, et rien ne bouge.

   Usage (une fois le livre attaché à la page) :
     EduRoyaume.epubDefilement(rendition);
   ============================================================ */

(function (global) {
  'use strict';

  /* Distances en hauteurs d'écran. VIDER est plus grand que CHARGER, sinon un
     chapitre à la limite serait chargé et vidé sans arrêt. */
  var CHARGER = 3;
  var VIDER   = 6;
  var REPOS   = 150;   /* ms sans défilement avant de se dire à l'arrêt */
  var CADENCE = 80;    /* ms entre deux vérifications pendant le défilement */

  function epubDefilement(rendition) {
    var gestion    = rendition.manager;      /* « continuous » d'epub.js */
    var boite      = gestion.container;      /* l'élément qui défile */
    var enRepos    = true;
    var demandee   = false;                  /* une vérification attend déjà */
    var aRelever   = false;                  /* un chapitre est arrivé à l'écran */
    var attentes   = [];                     /* chargements en cours */
    var pose       = 0;                      /* numéro du dernier passage demandé */
    var minuteurRepos, minuteurCadence;

    /* ── Attendre un chapitre sans rester bloqué ──────────────── */
    /* Tourner le téléphone vide le lecteur : un chapitre en cours de chargement
       ne répond alors jamais, et tout ce qui suit l'attendrait. L'attente se
       termine donc dans les deux cas : `true` si le chapitre est là, `false`
       si le lecteur a été vidé entre-temps. */
    function attendre(chargement) {
      return new Promise(function(fini, echec) {
        function terminer() {
          attentes = attentes.filter(function(autre) { return autre !== fini; });
        }
        attentes.push(fini);
        chargement.then(function()    { terminer(); fini(true); },
                        function(err) { terminer(); echec(err); });
      });
    }

    var toutVider = gestion.clear;
    gestion.clear = function() {
      var interrompues = attentes;
      attentes = [];
      toutVider.call(gestion);
      interrompues.forEach(function(fini) { fini(false); });
    };

    /* ── Afficher un chapitre ─────────────────────────────────── */
    /* vue.vide : déjà affiché, puis vidé. vue.illisible : fichier abîmé. */
    function afficher(vue) {
      vue.vide = false;
      return attendre(vue.display(gestion.request))
        .then(function(present) {
          if (!present) return;
          vue.show();
          if (distance(vue, boite.getBoundingClientRect()) === 0) aRelever = true;
        }, function() { vue.illisible = true; })
        .then(gestion.check);
    }

    /* ── Choisir quoi charger, un chapitre à la fois ──────────── */
    function distance(vue, ecran) {          /* 0 si le chapitre est à l'écran */
      var place = vue.position();
      return Math.max(0, place.top - ecran.bottom, ecran.top - place.bottom) / ecran.height;
    }

    /* Appelée par epub.js après chaque affichage et chaque défilement. */
    gestion.check = function() {
      var vues = gestion.views.all();
      /* Rien, ou un chapitre que `display` est en train de poser : il
         rappellera lui-même cette fonction. */
      if (!vues.length || vues.some(function(vue) {
        return !vue.displayed && !vue.vide && !vue.illisible;
      })) return Promise.resolve(false);

      var ecran   = boite.getBoundingClientRect();
      var hauteur = ecran.height;

      /* 1. Un chapitre vidé redevient proche : le plus près d'abord. */
      var proche = null, ecart = CHARGER;
      vues.forEach(function(vue) {
        if (!vue.vide) return;
        var d = distance(vue, ecran);
        if (d < ecart) { proche = vue; ecart = d; }
      });
      if (proche) return afficher(proche);

      /* 2. La suite du livre. */
      var suivant = vues[vues.length - 1].section.next();
      var reste   = boite.scrollHeight - boite.scrollTop - hauteur;
      if (suivant && reste <= CHARGER * hauteur) return afficher(gestion.append(suivant));

      /* 3. Le chapitre précédent, quand on a repris au milieu du livre. Lui
         seul pousse le texte vers le bas ; epub.js compense en déplaçant la
         position, ce qui peut interrompre un défilement en cours. D'où l'attente. */
      var precedent = vues[0].section.prev();
      if (precedent && enRepos && boite.scrollTop <= CHARGER * hauteur) {
        return afficher(gestion.prepend(precedent));
      }

      /* 4. Tout ce qui est proche est là : vider ce qui est loin. */
      vues.forEach(function(vue) {
        if (!vue.displayed || distance(vue, ecran) <= VIDER) return;
        vue.destroy();                       /* sa hauteur reste réservée */
        vue.vide = true;
        vue.sectionRender = null;
        vue.section.unload();
      });

      /* 5. epub.js relève la page lue dès que le défilement s'arrête. Après un
         grand saut, l'écran est encore vide à ce moment-là : il ne trouve rien,
         et le livre rouvrirait à l'ancien endroit. On la lui fait relever de
         nouveau, maintenant que le texte est là. */
      if (aRelever && enRepos) {
        aRelever = false;
        rendition.reportLocation();
      }
      return Promise.resolve(false);
    };

    /* ── Aller à un passage ───────────────────────────────────── */
    /* Deux fois : à la première, le chapitre suivant n'est pas encore là, et
       une fin de chapitre ne peut pas monter en haut de l'écran. */
    var aller = gestion.display;
    function poser(section, cible, fois) {
      var numero = ++pose;
      return attendre(aller.call(gestion, section, cible)).then(function(present) {
        /* Sinon, un autre passage a été demandé entre-temps. */
        if (present && numero === pose && fois > 1) return poser(section, cible, fois - 1);
      });
    }

    /* Les chapitres vidés sont retirés : après un zoom, la hauteur qu'ils
       réservent n'est plus la bonne. Ils reviendront à l'approche. */
    gestion.display = function(section, cible) {
      gestion.views.all().slice().forEach(function(vue) {
        if (vue.vide) gestion.views.remove(vue);
      });
      return poser(section, cible, 2);
    };

    /* ── Suivre le défilement ─────────────────────────────────── */
    function verifier() {
      if (demandee || !gestion.rendered) return;
      demandee = true;
      gestion.q.enqueue(function() { demandee = false; return gestion.check(); });
    }

    function attendreRepos() {
      enRepos = false;
      clearTimeout(minuteurRepos);
      minuteurRepos = setTimeout(function() {
        enRepos = true;
        verifier();
      }, REPOS);
    }

    /* epub.js attend la fin du défilement pour vérifier : sur un long
       glissement, on arriverait au bout du texte chargé. */
    boite.addEventListener('scroll', function() {
      attendreRepos();
      if (minuteurCadence) return;
      minuteurCadence = setTimeout(function() { minuteurCadence = null; verifier(); }, CADENCE);
    }, { passive: true });
  }

  global.EduRoyaume                = global.EduRoyaume || {};
  global.EduRoyaume.epubDefilement = epubDefilement;

})(window);
