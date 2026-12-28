/* assets/js/pages/louange-init.js
   Affiche les cantiques de louange.json, avec les cartes de la page Vidéos.
   Le clic est géré par modal-player.js.
   Dépendances (chargées avant) : utils.js, video-cards.js */
(function () {
  'use strict';

  var YT_CHANNEL = 'https://www.youtube.com/channel/UCycAoa7k7LqyvG_TQWlG5_g';
  var cartes = window.EduRoyaume.VideoCards;
  var zone   = document.getElementById('cantiques');

  fetch('assets/data/louange.json')
    .then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); })
    .then(function (cantiques) {
      zone.innerHTML = cartes.section({
        nom    : 'Cantiques',
        icone  : 'icon-cantique',
        compte : cantiques.length + ' cantiques',
        lien   : YT_CHANNEL,
        cartes : cantiques.map(function (c) {
          return cartes.carte({ youtube_id: c.source, title: c.title, meta: 'Cantique · ' + c.duration, surPlace: true });
        })
      });
      cartes.poserRepli(zone);
    })
    .catch(function (e) {
      zone.innerHTML = '<p class="etat-vide">Impossible de charger les cantiques. Veuillez réessayer.</p>';
      console.error('louange.json load error:', e);
    });
})();
