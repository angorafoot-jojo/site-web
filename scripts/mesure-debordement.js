/* ============================================================
   scripts/mesure-debordement.js — pages plus larges que l'écran

   Sur téléphone, un seul élément trop large rend toute la page
   zoomable et décalée. Ce contrôle ouvre chaque page type à trois
   largeurs et nomme les éléments qui dépassent.

   USAGE (serveur local, console sur http://localhost:3000/robots.txt)
     const s = document.createElement('script');
     s.src = '/scripts/mesure-debordement.js'; document.head.append(s);
     await debordement.passer()      // { releves: 51, defauts: {} } attendu
   ============================================================ */
window.debordement = (function () {
  var PAGES = ['index', '404', 'articles', 'audios', 'confidentialite', 'livres', 'louange',
    'nospartenaires', 'nouveau', 'podcasts', 'qui-sommes-nous', 'radio', 'videos',
    'livres/1101', 'articles/1', 'videos/la-vraie-vigne-partie-2', 'podcasts/podcasts_010_l-eau-de-vie'];
  var LARGEURS = [320, 375, 768];

  /* Un élément qui défile dans son propre cadre, ou en position fixe, ne compte pas. */
  function compte(el, d, w) {
    for (var q = el; q; q = q.parentElement) {
      var s = w.getComputedStyle(q);
      if (s.position === 'fixed') return false;
      if (q !== el && q !== d.body && q !== d.documentElement && /auto|scroll|hidden/.test(s.overflowX)) return false;
    }
    return true;
  }
  async function page(p, largeur) {
    var f = document.createElement('iframe');
    f.style.cssText = 'position:fixed;left:0;top:0;border:0;height:900px;width:' + largeur + 'px';
    f.src = '/' + p + '.html';
    await new Promise(function (r) { f.onload = r; document.body.append(f); });
    await new Promise(function (r) { setTimeout(r, 900); });
    var d = f.contentDocument, w = f.contentWindow;
    var trop = [].filter.call(d.body.querySelectorAll('*'), function (e) {
      var r = e.getBoundingClientRect(); return r.width > 0 && r.right > largeur + 1 && compte(e, d, w);
    }).map(function (e) {
      return e.tagName.toLowerCase() + '.' + (e.getAttribute('class') || '') + ' → ' + Math.round(e.getBoundingClientRect().right) + ' px';
    });
    var total = d.documentElement.scrollWidth; f.remove();
    return trop.length || total > largeur ? { largeurPage: total, elements: trop.slice(0, 5) } : null;
  }
  return {
    passer: async function () {
      var res = { releves: 0, defauts: {} };
      for (var l of LARGEURS) for (var p of PAGES) {
        var r = await page(p, l); res.releves++; if (r) res.defauts[p + '@' + l] = r;
      }
      return res;
    }
  };
})();
