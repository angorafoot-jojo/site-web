/* ============================================================
   assets/js/detail-video.js — Lecteur des pages videos/[slug].html

   La page affiche une miniature qui est un simple lien vers YouTube.
   Au clic, le lien est remplacé sur place par le lecteur : aucune
   iframe n'est chargée avant (CLAUDE.md §7), et sans JavaScript le
   lien ouvre YouTube.
   ============================================================ */
(function () {
  'use strict';

  var lien = document.querySelector('.detail-video[data-youtube]');
  if (!lien || !/^[a-zA-Z0-9_-]{11}$/.test(lien.dataset.youtube)) return;

  lien.addEventListener('click', function (e) {
    /* Cmd/Ctrl/Maj + clic : le visiteur demande un nouvel onglet. */
    if (e.metaKey || e.ctrlKey || e.shiftKey) return;
    e.preventDefault();

    var iframe = document.createElement('iframe');
    iframe.className = 'detail-video';
    iframe.src   = 'https://www.youtube-nocookie.com/embed/' + lien.dataset.youtube + '?autoplay=1&rel=0';
    iframe.title = document.querySelector('h1').textContent;
    iframe.allow = 'autoplay; encrypted-media; fullscreen; picture-in-picture';
    iframe.allowFullscreen = true;
    lien.replaceWith(iframe);
    iframe.focus();
  });
})();
