/* ============================================================
   scripts/mesure-rendu-page.js — sonde de non-régression visuelle

   Compare le rendu d'une page avant et après une refonte CSS/HTML :
   TOUS les éléments, TOUTES les propriétés calculées par le navigateur.
   Complète mesure-styles-composants.js, qui ne suit qu'une liste de
   sélecteurs : ici on ne choisit rien, donc on n'oublie rien.

   USAGE (console du navigateur, serveur local, même largeur de fenêtre)
     const s = document.createElement('script');
     s.src = '/scripts/mesure-rendu-page.js'; document.head.append(s);
     sonde.relever()     // avant la modification → IndexedDB
     sonde.comparer()    // après → { elements, valeurs, ecarts, proprietes, exemples }

   Les deux acceptent un nom : sonde.relever('accueil') sur une copie de
   l'ancienne version, sonde.comparer('accueil') sur la nouvelle.

   LIMITES
   - Un élément est repéré par sa position dans l'arbre : ajouter ou
     retirer un nœud fait apparaître des « absents », pas des écarts.
   - Les animations sont annulées avant la mesure (sinon l'opacité
     d'une pastille clignotante diffère à chaque relevé).
   - N'exerce que l'état affiché : ouvrir menus et états vides à la main.
   ============================================================ */
window.sonde = (function () {
  function chemin(el) {
    var p = [];
    for (; el && el !== document.documentElement; el = el.parentElement) {
      p.unshift(Array.prototype.indexOf.call(el.parentElement.children, el));
    }
    return p.join('.');
  }

  function mesurer() {
    document.getAnimations().forEach(function (a) { a.cancel(); });
    var releve = {};
    document.body.querySelectorAll('*').forEach(function (el) {
      if (el.closest('svg') && el.tagName !== 'svg') return;
      if (el.tagName === 'SCRIPT') return;
      ['', '::before', '::after'].forEach(function (pseudo) {
        var cs = getComputedStyle(el, pseudo || null);
        if (pseudo && (cs.content === 'none' || cs.content === 'normal')) return;
        var v = [];
        for (var i = 0; i < cs.length; i++) {
          /* Les --variables sont énumérées dans un ordre qui change d'un onglet à
             l'autre ; leur effet est mesuré sur les propriétés qui les lisent. */
          if (cs[i].indexOf('--') !== 0) v.push(cs[i] + ':' + cs.getPropertyValue(cs[i]));
        }
        releve[chemin(el) + pseudo] = v;
      });
    });
    return releve;
  }

  function hache(t) {
    var h = 5381;
    for (var i = 0; i < t.length; i++) h = ((h * 33) ^ t.charCodeAt(i)) >>> 0;
    return h.toString(36);
  }

  function cle(nom) {
    return nom ? nom + '@' + innerWidth : 'sonde:' + location.pathname.replace(/\.html$/, '') + '@' + innerWidth;
  }

  return {
    /* Une empreinte par valeur : le relevé complet dépasserait le quota. */
    relever: function (nom) {
      var r = mesurer(), compact = {};
      Object.keys(r).forEach(function (k) { compact[k] = r[k].map(hache).join(' '); });
      return new Promise(function (ok, ko) {
        var req = indexedDB.open('sonde', 1);
        req.onupgradeneeded = function () { req.result.createObjectStore('r'); };
        req.onerror = ko;
        req.onsuccess = function () {
          var tx = req.result.transaction('r', 'readwrite');
          tx.objectStore('r').put(compact, cle(nom));
          tx.oncomplete = function () { ok({ cle: cle(nom), elements: Object.keys(compact).length }); };
        };
      });
    },
    comparer: function (nom) {
      return new Promise(function (ok, ko) {
        var req = indexedDB.open('sonde', 1);
        req.onerror = ko;
        req.onsuccess = function () {
          var get = req.result.transaction('r').objectStore('r').get(cle(nom));
          get.onsuccess = function () {
            var avant = get.result, apres = mesurer();
            if (!avant) return ok({ cle: cle(nom), erreur: 'aucun relevé de référence' });
            var valeurs = 0, ecarts = 0, absents = 0, exemples = [], proprietes = {};
            Object.keys(avant).forEach(function (k) {
              if (!apres[k]) { absents++; return; }
              var a = avant[k].split(' ');
              apres[k].forEach(function (v, i) {
                valeurs++;
                if (hache(v) === a[i]) return;
                ecarts++;
                var prop = v.slice(0, v.indexOf(':'));
                proprietes[prop] = (proprietes[prop] || 0) + 1;
                if (exemples.length < 12) exemples.push(k + ' → ' + v.slice(0, 90));
              });
            });
            var nouveaux = Object.keys(apres).filter(function (k) { return !avant[k]; }).length;
            ok({ cle: cle(nom), elements: Object.keys(avant).length, valeurs: valeurs,
                 ecarts: ecarts, absents: absents, nouveaux: nouveaux,
                 proprietes: proprietes, exemples: exemples });
          };
        };
      });
    }
  };
})();
