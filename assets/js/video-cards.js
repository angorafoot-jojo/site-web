/* ============================================================
   assets/js/video-cards.js — Cartes de vidéos YouTube
   Utilisé par : videos.html (video-renderer.js), louange.html (louange-init.js)
   Style : assets/css/components/video-cards.css

   Dépendance : assets/js/utils.js (EduRoyaume.escapeHtml), chargé avant.
   ============================================================ */

(function (global) {
  'use strict';

  var esc = global.EduRoyaume.escapeHtml;

  /* v = { youtube_id, title, meta, surPlace }
     surPlace : true  → bouton, la vidéo s'ouvre dans la page (modal-player.js)
                sinon → lien vers YouTube */
  function carte(v) {
    var id = esc(v.youtube_id), titre = esc(v.title);
    var debut = v.surPlace
      ? '<button type="button" class="vc" data-yt="' + id + '" data-title="' + titre + '" aria-label="Lire — ' + titre + '">'
      : '<a href="https://youtu.be/' + id + '" target="_blank" rel="noopener noreferrer" class="vc">';
    return debut +
        '<span class="vc-img">' +
          '<img src="https://img.youtube.com/vi/' + id + '/mqdefault.jpg" alt="Miniature — ' + titre + '" loading="lazy">' +
          '<span class="vc-overlay"><span class="vc-play">' +
            '<svg width="18" height="18" aria-hidden="true"><use href="#icon-play"/></svg>' +
          '</span></span>' +
        '</span>' +
        '<span class="vc-body">' +
          '<span class="vc-title">' + titre + '</span>' +
          '<span class="vc-meta">' + esc(v.meta || '') + '</span>' +
        '</span>' +
      (v.surPlace ? '</button>' : '</a>');
  }

  /* s = { nom, icone, compte, lien, cartes: [html] } */
  function section(s) {
    return '<section class="series-section">' +
      '<div class="series-hd">' +
        '<div class="series-hd-icon"><svg width="14" height="14" aria-hidden="true"><use href="#' + esc(s.icone) + '"/></svg></div>' +
        '<span class="series-hd-name">'  + esc(s.nom) + '</span>' +
        '<span class="series-hd-count">' + esc(s.compte) + '</span>' +
        (s.lien
          ? '<a href="' + esc(s.lien) + '" target="_blank" rel="noopener noreferrer" class="series-hd-link">' +
            'YouTube <svg width="11" height="11" aria-hidden="true"><use href="#icon-arrow-right"/></svg></a>'
          : '') +
      '</div>' +
      '<div class="series-grid">' + s.cartes.join('') + '</div>' +
    '</section>';
  }

  /* Repli affiché quand une miniature YouTube est indisponible.
     Avant : un attribut onerror= était écrit dans le HTML généré. La CSP
     (script-src 'self') interdit les gestionnaires inline : le repli ne
     s'exécutait donc JAMAIS, et chaque vignette ajoutait une violation
     dans la console — 89 erreurs sur videos.html, une par image.
     CLAUDE.md §4 interdit onerror= ; être produit par JS n'y change rien.
     On pose maintenant un écouteur après insertion dans le DOM. */
  var MINIATURE_REPLI = 'data:image/svg+xml,%3Csvg xmlns=%22http://www.w3.org/2000/svg%22'
    + ' width=%22320%22 height=%22180%22 viewBox=%220 0 320 180%22%3E'
    + '%3Crect width=%22320%22 height=%22180%22 fill=%22%23e8e0d0%22/%3E'
    + '%3Ctext x=%22160%22 y=%2295%22 font-family=%22sans-serif%22 font-size=%2214%22'
    + ' fill=%22%23999%22 text-anchor=%22middle%22%3EImage non disponible%3C/text%3E%3C/svg%3E';

  function surErreurMiniature() {
    /* Une seule fois : si le repli lui-même échouait, on tournerait en boucle.
       C'est ce que faisait `this.onerror=null` dans l'ancienne version. */
    if (this.getAttribute('data-repli')) return;
    this.setAttribute('data-repli', '1');
    this.src = MINIATURE_REPLI;
  }

  function poserRepliMiniatures(container) {
    var imgs = container.querySelectorAll('.vc-img img');
    for (var i = 0; i < imgs.length; i++) {
      imgs[i].addEventListener('error', surErreurMiniature);
      /* L'image a pu échouer avant que l'écouteur soit posé. */
      if (imgs[i].complete && imgs[i].naturalWidth === 0) {
        surErreurMiniature.call(imgs[i]);
      }
    }
  }

  global.EduRoyaume.VideoCards = { carte: carte, section: section, poserRepli: poserRepliMiniatures };

})(window);
