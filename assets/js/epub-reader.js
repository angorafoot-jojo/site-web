/* ============================================================
   assets/js/epub-reader.js — Lecteur EPUB partagé
   Utilisé par : livres.html, articles.html

   Lazy-charge JSZip + epub.js au premier appel.

   Usage :
     EduRoyaume.EpubReader.open({ id, title, epub, pdf });
   ============================================================ */

(function (global) {
  'use strict';

  /* ── CDN avec SRI (Subresource Integrity) ───────────────────── */
  var CDN_SCRIPTS = [
    {
      url: 'https://cdn.jsdelivr.net/npm/jszip@3.10.1/dist/jszip.min.js',
      integrity: 'sha384-+mbV2IY1Zk/X1p/nWllGySJSUN8uMs+gUAN10Or95UBH0fpj6GfKgPmgC5EXieXG'
    },
    {
      url: 'https://cdn.jsdelivr.net/npm/epubjs@0.3.93/dist/epub.min.js',
      integrity: 'sha384-ZqmkDa/1AGF4SKdSmXgEG+3G+Gsb6yNqUSq2Mqp0jDf1GWk+UY5eNbEd7hgwiywI'
    }
  ];

  /* ── Chargement dynamique de script avec SRI ────────────────── */
  function loadScript(url, integrity) {
    return new Promise(function(resolve, reject) {
      var s = document.createElement('script');
      s.src = url;
      if (integrity) {
        s.integrity   = integrity;
        s.crossOrigin = 'anonymous';
      }
      s.onload  = resolve;
      /* Retirée du document : « Réessayer » doit pouvoir la redemander. */
      s.onerror = function() { s.remove(); reject(new Error('Failed to load ' + url)); };
      document.head.appendChild(s);
    });
  }

  /* Un seul chargement, partagé si deux ouvertures se suivent de près. */
  var chargementEpubJs = null;

  function ensureEpubJs() {
    if (!chargementEpubJs) {
      chargementEpubJs = loadScript(CDN_SCRIPTS[0].url, CDN_SCRIPTS[0].integrity)
        .then(function() { return loadScript(CDN_SCRIPTS[1].url, CDN_SCRIPTS[1].integrity); })
        .catch(function(err) { chargementEpubJs = null; throw err; });
    }
    return chargementEpubJs;
  }

  /* ── Refs DOM (résolues à l'init) ──────────────────────── */
  var overlay, readerTitle, pageInfo, progressFill, epubViewerEl;
  var readerBody, pageLoading, readerError, errorLink;
  var arrowPrev, arrowNext, btnPageMode, btnScrollMode;
  var btnClose, btnBack, btnErrClose, btnZoomIn, btnZoomOut, zoomLevel, btnReaderDl;

  /* ── État ─────────────────────────────────────────────── */
  var epubBook      = null;
  var rendition     = null;
  var cadre         = null;   /* élément qui porte le rendu du livre ouvert */
  var travail       = null;   /* affichage ou indexation en cours (promesse) */
  var currentMode   = 'page';
  var fontSizePct   = 100;
  var currentBookId = null;
  var currentItem   = null;   /* livre ouvert : Réessayer, changement de mode */
  var ouverture     = 0;      /* numéro de l'ouverture en cours (voir openItem) */
  var lastFocused   = null;
  var bound         = false;

  /* ── Préférences de lecture ─────────────────────────────── */
  var PREF_MODE = 'epub_pref_mode';   /* 'page' | 'scroll' */
  var PREF_FONT = 'epub_pref_font';   /* taille police en % */

  function savePref(key, val) { try { localStorage.setItem(key, String(val)); } catch(e) {} }
  function getPref(key)       { try { return localStorage.getItem(key); }       catch(e) { return null; } }

  /* ── Sauvegarde / restauration de position ─────────────── */
  /* Clé versionnée v1 — migration automatique depuis l'ancien format */
  function posKey(id) { return 'epub_pos_v1_' + id; }
  function savePos(id, cfi) {
    try { localStorage.setItem(posKey(id), cfi); } catch(e) {}
  }
  function getPos(id) {
    try {
      var v = localStorage.getItem(posKey(id));
      if (v) return v;
      /* Migration depuis l'ancienne clé sans version */
      var legacy = localStorage.getItem('epub_pos_' + id);
      if (legacy) {
        try { localStorage.setItem(posKey(id), legacy); localStorage.removeItem('epub_pos_' + id); } catch(e) {}
        return legacy;
      }
      return null;
    } catch(e) { return null; }
  }

  /* ── Thème lisible ──────────────────────────────────────── */
  function applyEpubTheme() {
    if (!rendition) return;
    rendition.themes.register('site', {
      'body'      : { 'font-family': 'Georgia,"Times New Roman",serif', 'line-height': '1.75',
                      'padding': '1.5rem 2.5rem', 'color': '#1C1C28', 'background': '#FFFDF7' },
      'p'         : { 'margin-bottom': '.85em', 'text-align': 'justify' },
      'h1,h2,h3'  : { 'color': '#07122a', 'margin-top': '1.4em', 'line-height': '1.3' },
      'img'       : { 'max-width': '100%', 'height': 'auto' }
    });
    rendition.themes.select('site');
    rendition.themes.fontSize(fontSizePct + '%');
  }

  /* ── Tourner la page (flèches, clavier, glissement) ─────── */
  function tournerPage(sens) {
    /* Tant que le premier chapitre n'est pas affiché, epub.js n'a pas de
       `manager` et next()/prev() lèvent une exception au lieu de rejeter. */
    if (!rendition || !rendition.manager) return;
    rendition[sens]().catch(function() {});
  }

  /* ── Progress bar + flèches ─────────────────────────────── */
  function handleRelocated(location) {
    pageLoading.style.display = 'none';
    if (location.start && location.start.cfi) {
      if (currentBookId) savePos(currentBookId, location.start.cfi);
      /* Tant que l'index des positions n'est pas complet, epub.js renvoie 0 :
         on n'affiche rien plutôt qu'un « 0 % » faux (voir indexerPositions). */
      if (indexParLivre[currentBookId]) {
        var pct = location.atEnd ? 100 : Math.round(location.start.percentage * 100);
        pageInfo.textContent     = pct + ' %';
        progressFill.style.width = pct + '%';
      }
    }
    arrowPrev.classList.toggle('disabled', !!location.atStart);
    arrowNext.classList.toggle('disabled', !!location.atEnd);
  }

  /* ── Index des positions ────────────────────────────────────
     Nécessaire au pourcentage de lecture. Calculé après l'affichage de la
     première page, une seule fois par livre et par visite. */
  var indexParLivre = {};

  function indexerPositions(numero) {
    var livre = epubBook, id = currentBookId;
    livre.locations.pause = 10;   /* ms entre deux chapitres ; 100 par défaut */
    var pret  = indexParLivre[id]
      ? Promise.resolve(livre.locations.load(indexParLivre[id]))
      : livre.locations.generate(1000).then(function() {
          indexParLivre[id] = livre.locations.save();
        });
    travail = pret;
    pret.then(function() {
      if (numero === ouverture && rendition) rendition.reportLocation();
    }).catch(function() { /* le livre reste lisible, sans pourcentage */ });
  }

  /* ── Nettoyage ──────────────────────────────────────────── */
  /* Le livre quitte l'écran tout de suite, mais n'est détruit qu'une fois son
     travail en cours terminé : epub.js lève des exceptions si on le détruit
     pendant qu'il charge un chapitre. */
  function destroyReader() {
    var livre = epubBook, rendu = rendition;
    if (cadre) cadre.remove();
    cadre = epubBook = rendition = null;
    if (!livre) return;
    var detruire = function() {
      try { if (rendu) rendu.destroy(); } catch(e) {}
      try { livre.destroy(); } catch(e) {}
    };
    Promise.resolve(travail).then(detruire, detruire);
    travail = null;
  }

  /* ── Fermer le lecteur ──────────────────────────────────── */
  function closeReader() {
    ouverture++;              /* abandonne un chargement encore en cours */
    overlay.classList.remove('open');
    document.body.style.overflow = '';
    readerError.classList.remove('visible');
    destroyReader();
    if (lastFocused && lastFocused.focus) lastFocused.focus();
  }

  /* ── Changement de mode lecture ─────────────────────────── */
  function switchMode(newMode) {
    if (currentMode === newMode || !currentItem) return;
    savePref(PREF_MODE, newMode);    /* mémoriser le choix explicite de l'utilisateur */
    var cfi = null;
    if (rendition) {
      try {
        var loc = rendition.currentLocation();
        if (loc && loc.start) cfi = loc.start.cfi;
      } catch(e) {}
    }
    currentMode = newMode;
    openItem(currentItem, { cfi: cfi });
  }

  /* ── Zoom ───────────────────────────────────────────────── */
  function applyZoom() {
    if (rendition) rendition.themes.fontSize(fontSizePct + '%');
    if (zoomLevel) zoomLevel.textContent = fontSizePct + '%';
  }

  /* ── Ouverture principale ───────────────────────────────── */
  /* item    : { id, title, epub, pdf }
     options : { cfi } position à reprendre · { sansReprise: true } repartir du
               début parce que la position enregistrée est invalide

     Une ouverture remplace la précédente. Chacune prend un numéro : si le
     lecteur est fermé, ou un autre livre ouvert, pendant un `await`, la suite
     de l'ancienne ouverture ne touche plus à l'écran. */
  async function openItem(item, options) {
    var reprise = (options && options.cfi) || null;
    var numero  = ++ouverture;
    /* Premier appel : résoudre DOM + lier événements */
    if (!bound) bindEvents();

    var dejaOuvert = overlay.classList.contains('open');
    currentBookId  = item.id;
    currentItem    = item;
    /* Pas lors d'un changement de mode : le bouton actif est dans le lecteur. */
    if (!dejaOuvert) lastFocused = document.activeElement;
    /* Restaurer la taille de police depuis la préférence sauvegardée */
    var savedFont = parseInt(getPref(PREF_FONT), 10);
    fontSizePct   = (!isNaN(savedFont) && savedFont >= 70 && savedFont <= 200) ? savedFont : 100;

    destroyReader();

    overlay.classList.add('open');
    document.body.style.overflow = 'hidden';

    /* Reset UI */
    readerTitle.textContent   = item.title || '';
    pageInfo.textContent      = '—';
    progressFill.style.width  = '0%';
    pageLoading.style.display = 'flex';
    readerError.classList.remove('visible');
    if (errorLink) {
      errorLink.href = item.pdf || '#';
      errorLink.classList.toggle('hidden', !item.pdf);
    }
    if (zoomLevel) zoomLevel.textContent = fontSizePct + '%';

    if (item.pdf) { btnReaderDl.href = item.pdf; btnReaderDl.classList.remove('hidden'); }
    else          { btnReaderDl.classList.add('hidden'); }

    /* Mode scroll sur mobile — sauf si l'utilisateur a explicitement choisi un mode */
    if (window.innerWidth < 900 && !getPref(PREF_MODE)) currentMode = 'scroll';

    btnPageMode.classList.toggle('active',   currentMode === 'page');
    btnScrollMode.classList.toggle('active', currentMode === 'scroll');
    readerBody.classList.toggle('scroll-mode', currentMode === 'scroll');

    if (!dejaOuvert) setTimeout(function() { if (btnBack) btnBack.focus(); }, 80);

    var cfiEnregistre = null;
    var introuvable   = false;

    try {
      await ensureEpubJs();
      if (numero !== ouverture) return;

      epubBook  = ePub(item.epub);  /* global ePub fourni par epub.js */

      /* Fichier absent ou réseau coupé : epub.js l'annonce par cet événement et
         laisse display() en attente. Sans cette écoute, l'erreur ne s'affichait
         qu'au bout du délai de 15 s. */
      var echecOuverture = new Promise(function(_, rej) {
        epubBook.on('openFailed', function(err) { introuvable = true; rej(err); });
      });

      /* Feuilles de style liées par le livre : retirées AVANT le rendu.
         57 EPUB sur 73 réclament un clean.css absent de leur manifeste, d'où
         un 404 par chapitre. Le déclarer au manifeste ne suffirait pas :
         epub.js le servirait en blob:, que la CSP refuse (style-src). Le
         thème 'site' (applyEpubTheme) reste donc l'unique source du style. */
      epubBook.spine.hooks.content.register(function(doc) {
        doc.querySelectorAll('link[rel~="stylesheet"]').forEach(function(lien) {
          lien.parentNode.removeChild(lien);
        });
      });

      var flowMode = currentMode === 'page' ? 'paginated' : 'scrolled-continuous';
      cadre = document.createElement('div');
      cadre.className = 'epub-cadre';
      epubViewerEl.appendChild(cadre);
      rendition = epubBook.renderTo(cadre, {
        flow: flowMode, width: '100%', height: '100%', spread: 'none'
      });

      /* Swipe dans les iframes */
      rendition.hooks.content.register(function(contents) {
        var doc = contents.document;
        if (!doc) return;
        var tx = 0;
        doc.addEventListener('touchstart', function(e) {
          tx = e.changedTouches[0].clientX;
        }, { passive: true });
        doc.addEventListener('touchend', function(e) {
          var dx = e.changedTouches[0].clientX - tx;
          if (Math.abs(dx) > 50 && rendition && currentMode === 'page') {
            tournerPage(dx < 0 ? 'next' : 'prev');
          }
        });
      });

      rendition.on('relocated', function(location) {
        if (numero === ouverture) handleRelocated(location);
      });

      if (!reprise && !(options && options.sansReprise)) cfiEnregistre = getPos(item.id);

      travail = rendition.display(reprise || cfiEnregistre || undefined);
      await Promise.race([
        travail,
        echecOuverture,
        new Promise(function(_, rej) { setTimeout(function() { rej(new Error('timeout')); }, 15000); })
      ]);

      if (numero !== ouverture) return;
      applyEpubTheme();
      pageLoading.style.display = 'none';
      indexerPositions(numero);

    } catch(err) {
      if (numero !== ouverture) return;
      console.warn('EPUB load error:', err.message || err);
      pageLoading.style.display = 'none';
      /* Position enregistrée invalide → on réessaie depuis le début. Pas si le
         livre lui-même est introuvable : la position n'y est pour rien, et
         l'effacer ferait perdre sa page au lecteur. */
      if (cfiEnregistre && !introuvable) {
        try { localStorage.removeItem(posKey(item.id)); } catch(e) {}
        openItem(item, { sansReprise: true });
        return;
      }
      readerError.classList.add('visible');
    }
  }

  /* ── Liaison des événements (une seule fois) ────────────── */
  function bindEvents() {
    overlay      = document.getElementById('reader-overlay');
    readerTitle  = document.getElementById('reader-book-title');
    pageInfo     = document.getElementById('reader-page-info');
    progressFill = document.getElementById('reader-progress-fill');
    epubViewerEl = document.getElementById('epub-viewer');
    readerBody   = document.querySelector('.reader-body');
    pageLoading  = document.getElementById('page-loading');
    readerError  = document.getElementById('reader-error');
    errorLink    = document.getElementById('error-open-link');   /* optionnel */
    arrowPrev    = document.getElementById('arrow-prev');
    arrowNext    = document.getElementById('arrow-next');
    btnPageMode  = document.getElementById('btn-page-mode');
    btnScrollMode= document.getElementById('btn-scroll-mode');
    btnClose     = document.getElementById('btn-reader-close');
    btnBack      = document.getElementById('btn-reader-back');
    btnErrClose  = document.getElementById('btn-error-close');
    btnZoomIn    = document.getElementById('btn-zoom-in');
    btnZoomOut   = document.getElementById('btn-zoom-out');
    zoomLevel    = document.getElementById('reader-zoom-level');
    btnReaderDl  = document.getElementById('btn-reader-dl');

    /* Mode initial — restaurer la préférence sauvegardée ou calculer selon l'appareil */
    var savedMode = getPref(PREF_MODE);
    currentMode = savedMode || (window.innerWidth < 900 ? 'scroll' : 'page');

    /* Taille police — restaurer la préférence sauvegardée */
    var savedFont = parseInt(getPref(PREF_FONT), 10);
    if (!isNaN(savedFont) && savedFont >= 70 && savedFont <= 200) {
      fontSizePct = savedFont;
    }

    /* Fermer */
    btnClose.addEventListener('click',    closeReader);
    btnBack.addEventListener('click',     closeReader);
    btnErrClose.addEventListener('click', closeReader);

    /* Réessayer depuis le début */
    var btnErrRetry = document.getElementById('btn-error-retry');
    if (btnErrRetry) {
      btnErrRetry.addEventListener('click', function() {
        if (currentItem) openItem(currentItem);
      });
    }

    /* Navigation */
    arrowPrev.addEventListener('click', function() { tournerPage('prev'); });
    arrowNext.addEventListener('click', function() { tournerPage('next'); });

    /* Mode lecture */
    btnPageMode.addEventListener('click',   function() { switchMode('page');   });
    btnScrollMode.addEventListener('click', function() { switchMode('scroll'); });

    /* Zoom */
    btnZoomIn.addEventListener('click', function() {
      if (fontSizePct >= 200) return;
      fontSizePct += 15; applyZoom(); savePref(PREF_FONT, fontSizePct);
    });
    btnZoomOut.addEventListener('click', function() {
      if (fontSizePct <= 70) return;
      fontSizePct -= 15; applyZoom(); savePref(PREF_FONT, fontSizePct);
    });

    /* Clavier */
    document.addEventListener('keydown', function(e) {
      if (!overlay.classList.contains('open')) return;
      if (e.key === 'Escape') { closeReader(); return; }
      if (!rendition || currentMode !== 'page') return;
      if (e.key === 'ArrowLeft'  || e.key === 'ArrowUp')   { e.preventDefault(); tournerPage('prev'); }
      if (e.key === 'ArrowRight' || e.key === 'ArrowDown') { e.preventDefault(); tournerPage('next'); }
    });

    /* Focus trap */
    overlay.addEventListener('keydown', function(e) {
      if (e.key !== 'Tab') return;
      var focusable = Array.from(overlay.querySelectorAll(
        'button:not([disabled]), a[href], select, input, [tabindex]:not([tabindex="-1"])'
      ));
      if (!focusable.length) return;
      var first = focusable[0], last = focusable[focusable.length - 1];
      if (e.shiftKey) {
        if (document.activeElement === first) { e.preventDefault(); last.focus(); }
      } else {
        if (document.activeElement === last)  { e.preventDefault(); first.focus(); }
      }
    });

    /* Swipe sur le conteneur (fallback) */
    var touchStartX = 0;
    epubViewerEl.addEventListener('touchstart', function(e) {
      touchStartX = e.changedTouches[0].clientX;
    }, { passive: true });
    epubViewerEl.addEventListener('touchend', function(e) {
      var dx = e.changedTouches[0].clientX - touchStartX;
      if (Math.abs(dx) > 50 && rendition && currentMode === 'page') {
        tournerPage(dx < 0 ? 'next' : 'prev');
      }
    });

    /* Resize avec debounce */
    var resizeTimer;
    window.addEventListener('resize', function() {
      clearTimeout(resizeTimer);
      resizeTimer = setTimeout(function() { if (rendition) rendition.resize('100%', '100%'); }, 100);
    });

    bound = true;
  }

  /* ── Export ─────────────────────────────────────────────── */
  global.EduRoyaume            = global.EduRoyaume || {};
  global.EduRoyaume.EpubReader = { open: openItem };

})(window);
