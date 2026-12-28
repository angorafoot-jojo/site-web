/* ============================================================
   assets/js/utils.js — Fonctions utilitaires partagées
   Exposées sur window.EduRoyaume.*
   ============================================================ */
(function (global) {
  'use strict';

  /**
   * Protection XSS : échappe les caractères HTML dangereux.
   * À utiliser sur toute valeur insérée via innerHTML.
   * @param {*} s
   * @returns {string}
   */
  function escapeHtml(s) {
    return String(s)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#039;');
  }

  /**
   * Formate une durée en secondes : "M:SS", ou "H:MM:SS" à partir d'une heure.
   * @param {number} seconds
   * @returns {string}
   */
  function formatDuration(seconds) {
    if (!seconds || isNaN(seconds)) return '0:00';
    const h   = Math.floor(seconds / 3600);
    const m   = Math.floor((seconds % 3600) / 60);
    const sec = String(Math.floor(seconds % 60)).padStart(2, '0');
    return h ? h + ':' + String(m).padStart(2, '0') + ':' + sec : m + ':' + sec;
  }

  /**
   * Emprisonne le focus dans un conteneur (modale, drawer, etc.).
   * À appeler dans un écouteur keydown sur le document lorsque la modale est ouverte.
   *
   * @param {HTMLElement} container  — élément racine de la modale
   * @param {KeyboardEvent} e        — événement keydown
   *
   * Exemple d'usage :
   *   document.addEventListener('keydown', function(e) {
   *     if (e.key === 'Tab' && modal.classList.contains('open')) {
   *       EduRoyaume.trapFocus(modal, e);
   *     }
   *   });
   */
  function trapFocus(container, e) {
    var FOCUSABLE = 'a[href], button:not([disabled]), textarea, input, select, [tabindex]:not([tabindex="-1"])';
    var nodes = Array.from(container.querySelectorAll(FOCUSABLE))
      .filter(function(el) { return el.offsetParent !== null; }); /* exclure les éléments cachés */
    if (!nodes.length) return;
    var first = nodes[0];
    var last  = nodes[nodes.length - 1];
    if (e.shiftKey) {
      if (document.activeElement === first) { e.preventDefault(); last.focus(); }
    } else {
      if (document.activeElement === last)  { e.preventDefault(); first.focus(); }
    }
  }

  /**
   * Charge un fichier de assets/data/.
   *
   * L'adresse porte les versions (?v=) des scripts de la page : quand le code
   * change, le navigateur redemande aussi les données. Sans cela, pendant les
   * 10 minutes de cache de GitHub Pages, il donnerait d'anciennes données au
   * nouveau code. Forcer la vérification à chaque visite (cache: 'no-cache')
   * créerait le mélange inverse : ancienne page, nouvelles données.
   * @param {string} url — ex. 'assets/data/audios.json'
   * @returns {Promise<Array>}
   */
  function loadJson(url) {
    var versions = Array.from(document.querySelectorAll('script[src*="?v="]'))
      .filter(function (s) { return !s.async; })   /* scripts ajoutés après coup : ordre d'arrivée variable */
      .map(function (s) { return s.src.split('?v=')[1]; });
    return fetch(url + '?code=' + versions.join('-'))
      .then(function (r) {
        if (!r.ok) throw new Error('HTTP ' + r.status);
        return r.json();
      });
  }

  /* ── Namespace global ───────────────────────────────────── */
  global.EduRoyaume            = global.EduRoyaume || {};
  global.EduRoyaume.escapeHtml    = escapeHtml;
  global.EduRoyaume.formatDuration = formatDuration;
  global.EduRoyaume.trapFocus      = trapFocus;
  global.EduRoyaume.loadJson       = loadJson;

})(window);
