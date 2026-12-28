/* ============================================================
   assets/js/video-renderer.js — Rendu dynamique des vidéos
   Utilisé par : videos.html

   Dépendances :
     - assets/js/utils.js        (EduRoyaume.escapeHtml)
     - assets/js/video-cards.js  (EduRoyaume.VideoCards)

   Charge assets/data/videos.json et génère le HTML des
   sections de vidéos dans #video-sections-container.
   ============================================================ */

(function (global) {
  'use strict';

  var esc = function(s) {
    return (global.EduRoyaume && global.EduRoyaume.escapeHtml)
      ? global.EduRoyaume.escapeHtml(s)
      : String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
  };

  var cartes = global.EduRoyaume.VideoCards;
  var YT_CHANNEL = 'https://www.youtube.com/channel/UCycAoa7k7LqyvG_TQWlG5_g';

  /* ── Rendu des sections vidéo ─────────────────────────── */
  function renderVideoSections(videos) {
    /* Regrouper par série en conservant l'ordre d'apparition */
    var order  = [];
    var groups = {};
    for (var i = 0; i < videos.length; i++) {
      var v = videos[i];
      var s = v.series || 'Messages individuels';
      if (!groups[s]) { groups[s] = []; order.push(s); }
      groups[s].push(v);
    }

    var html = order.map(function(name) {
      var items = groups[name];
      return cartes.section({
        nom    : name,
        icone  : 'icon-film',
        compte : items.length + ' vidéo' + (items.length > 1 ? 's' : ''),
        lien   : name === 'Messages individuels' ? '' : YT_CHANNEL,
        cartes : items.map(function(v) {
          return cartes.carte({ youtube_id: v.youtube_id, title: v.title, meta: v.meta });
        })
      });
    }).join('');

    var container = document.getElementById('video-sections-container');
    if (!container) return;
    container.innerHTML = html;
    /* Après CHAQUE rendu : la recherche réécrit innerHTML, donc les
       écouteurs posés au rendu précédent ont disparu avec les nœuds. */
    cartes.poserRepli(container);
  }

  /* ── Message "aucun résultat" ─────────────────────────── */
  function renderEmpty(query) {
    var container = document.getElementById('video-sections-container');
    if (!container) return;
    container.innerHTML =
      '<p class="etat-vide">' +
      'Aucun résultat pour « ' + esc(query) + ' »</p>';
  }

  /* ── Chargement depuis JSON + init recherche ──────────── */
  var _allVideos = [];

  fetch('assets/data/videos.json')
    .then(function(r) {
      if (!r.ok) throw new Error('HTTP ' + r.status);
      return r.json();
    })
    .then(function(videos) {
      _allVideos = videos;
      renderVideoSections(videos);

      /* Activer la recherche si le module EduRoyaume.Search est chargé */
      if (global.EduRoyaume && global.EduRoyaume.Search) {
        global.EduRoyaume.Search.init({
          inputId  : 'video-search',
          countId  : 'video-count',
          getData  : function () { return _allVideos; },
          getTerms : function (v) {
            return (v.title || '') + ' ' + (v.series || '') + ' ' + (v.meta || '');
          },
          renderFn : function (items, query) {
            if (items.length === 0 && query) { renderEmpty(query); }
            else { renderVideoSections(items); }
          },
        });
      }
    })
    .catch(function(e) {
      var container = document.getElementById('video-sections-container');
      if (container) {
        container.innerHTML =
          '<p class="etat-vide">' +
          'Impossible de charger les vidéos. Veuillez réessayer.' +
          '</p>';
      }
      console.error('videos.json load error:', e);
    });

})(window);
