/* ============================================================
   assets/js/modal-player.js — Lecteur YouTube en surimpression
   Utilisé par : louange.html

   S'ouvre au clic sur tout élément portant :
     data-yt    : identifiant YouTube
     data-title : titre affiché

   Sécurité : l'identifiant est validé par regex, et l'iframe créée par
   createElement (pas innerHTML).
   ============================================================ */

(function () {
  'use strict';

  var modal        = document.getElementById('mediaModal');
  var modalTitle   = document.getElementById('modalTitle');
  var modalContent = document.getElementById('modalContent');
  var modalClose   = document.getElementById('modalClose');

  if (!modal) return; /* sécurité : page sans modale */

  /* ── Focus restoration ──────────────────────────────────────── */
  var _focusBeforeOpen = null; /* mémorise l'élément actif avant l'ouverture */

  var RE_YT = /^[a-zA-Z0-9_-]{11}$/;

  function buildIframe(id) {
    var iframe = document.createElement('iframe');
    iframe.setAttribute('allowfullscreen', '');
    iframe.title = 'Lecteur YouTube';
    iframe.src   = 'https://www.youtube-nocookie.com/embed/' + id + '?autoplay=1&rel=0';
    iframe.allow = 'accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture';
    return iframe;
  }

  /* ── Ouvrir ─────────────────────────────────────────────────── */
  function openModal(id, title) {
    if (!RE_YT.test(id)) {
      console.warn('modal-player: identifiant YouTube invalide :', id);
      return;
    }

    modalTitle.textContent = title || '';

    /* Vider le contenu précédent */
    while (modalContent.firstChild) {
      modalContent.removeChild(modalContent.firstChild);
    }

    /* Wrapper 16:9 avec spinner + iframe */
    var wrapper = document.createElement('div');
    wrapper.className = 'media-modal-yt';

    /* Spinner — retiré automatiquement quand l'iframe répond */
    var spinner = document.createElement('div');
    spinner.className = 'modal-loading';
    spinner.setAttribute('aria-hidden', 'true');
    wrapper.appendChild(spinner);

    var iframe = buildIframe(id);
    iframe.addEventListener('load', function () {
      var loading = wrapper.querySelector('.modal-loading');
      if (loading) loading.parentNode.removeChild(loading);
    });
    wrapper.appendChild(iframe);
    modalContent.appendChild(wrapper);

    /* Lien de secours pour les bloqueurs / restrictions régionales */
    var fallback = document.createElement('a');
    fallback.className    = 'modal-fallback-link';
    fallback.href         = 'https://youtu.be/' + id;
    fallback.target       = '_blank';
    fallback.rel          = 'noopener noreferrer';
    fallback.textContent  = 'Ouvrir sur YouTube ↗';
    modalContent.appendChild(fallback);

    /* Mémoriser le focus avant ouverture pour le restaurer à la fermeture */
    _focusBeforeOpen = document.activeElement;

    modal.classList.add('open');
    document.body.style.overflow = 'hidden';

    /* Focus sur le bouton fermer (premier élément focusable) */
    setTimeout(function() { if (modalClose) modalClose.focus(); }, 80);
  }

  /* ── Fermer ─────────────────────────────────────────────────── */
  function closeModal() {
    modal.classList.remove('open');
    /* Vider via DOM pour arrêter la lecture */
    while (modalContent.firstChild) {
      modalContent.removeChild(modalContent.firstChild);
    }
    document.body.style.overflow = '';
    /* Restaurer le focus sur l'élément qui avait le focus avant l'ouverture */
    if (_focusBeforeOpen && typeof _focusBeforeOpen.focus === 'function') {
      _focusBeforeOpen.focus();
      _focusBeforeOpen = null;
    }
  }

  /* ── Délégation d'événements sur le conteneur ──────────────────
     Fonctionne avec les cartes injectées dynamiquement (louange.json).  */
  document.addEventListener('click', function(e) {
    var carte = e.target.closest('[data-yt]');
    if (carte) openModal(carte.dataset.yt, carte.dataset.title);
  });

  /* ── Contrôles modale ───────────────────────────────────────── */
  modalClose.addEventListener('click', closeModal);
  modal.addEventListener('click', function(e) { if (e.target === modal) closeModal(); });

  /* Clavier : Escape ferme la modale, Tab reste emprisonné dans la modale */
  document.addEventListener('keydown', function(e) {
    if (!modal.classList.contains('open')) return;
    if (e.key === 'Escape') { closeModal(); return; }
    if (e.key === 'Tab' && window.EduRoyaume && window.EduRoyaume.trapFocus) {
      window.EduRoyaume.trapFocus(modal, e);
    }
  });

})();
