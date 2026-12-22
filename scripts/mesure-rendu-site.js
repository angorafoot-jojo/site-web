/* ============================================================
   scripts/mesure-rendu-site.js — la sonde, sur tout le site

   Passe mesure-rendu-page.js sur les pages de la racine et une page
   générée de chaque type, à 3 largeurs, dans des iframes.

   USAGE (serveur local, console sur http://localhost:3000/robots.txt)
     const s = document.createElement('script');
     s.src = '/scripts/mesure-rendu-site.js'; document.head.append(s);
     await site.passer('relever')     // avant la modification
     await site.passer('comparer')    // après → uniquement les pages qui bougent

   Compter une à deux minutes par passage, fenêtre visible. Lancer « comparer »
   sans rien changer donne le bruit de fond : le relever AVANT de conclure.
   `serve` peut tomber (EMFILE) après quelques passages : le relancer.

   États mesurés : page au repos, puis menu mobile ouvert (375 px) ou
   premier sous-menu ouvert au clavier (1280 px), puis tous les survols et
   focus activés à la fois.
   ============================================================ */
window.site = (function () {
  var PAGES = ['index', '404', 'articles', 'audios', 'confidentialite', 'livres', 'louange',
    'nospartenaires', 'nouveau', 'podcasts', 'qui-sommes-nous', 'radio', 'videos',
    'livres/1101', 'articles/1', 'audios/audios_007_en-attendant-sa-bienheureuse-esperance-partie-2',
    'podcasts/podcasts_010_l-eau-de-vie', 'videos/la-vraie-vigne-partie-2'];
  var LARGEURS = [375, 768, 1280];
  function attendre(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }

  /* Polices chargées et hauteur stable pendant 600 ms : sans cela, une liste
     encore en cours de rendu ferait passer du bruit pour un écart. */
  async function stable(d) {
    await d.fonts.ready;
    for (var h = -1, calme = 0, i = 0; calme < 3 && i < 40; i++) {
      await attendre(200);
      calme = d.documentElement.scrollHeight === h ? calme + 1 : 0;
      h = d.documentElement.scrollHeight;
    }
  }

  /* Le direct (titre, progression, auditeurs) change entre deux passages :
     on fige tout ce que la page radio écrit d'elle-même. */
  function figer(d) {
    ['nowplaying-title', 'nowplaying-artist', 'radio-status'].forEach(function (id) {
      var el = d.getElementById(id);
      if (el) el.textContent = '—';
    });
    var barre = d.getElementById('nowplaying-progress');
    if (barre) barre.style.width = '0';
  }

  /* Un seul cadre peut avoir le focus : les mesures qui en dépendent passent
     l'une après l'autre. */
  var verrou = Promise.resolve();
  function chacunSonTour(tache) {
    var suite = verrou.then(tache);
    verrou = suite.catch(function () {});
    return suite;
  }

  /* Active d'un coup tous les :hover, :focus et :active, en les remplaçant par
     un sélecteur toujours vrai de MÊME spécificité : l'ordre de la cascade est
     donc celui qu'un visiteur verrait en survolant. */
  function toutSurvoler(d) {
    (function parcourir(regles) {
      Array.prototype.forEach.call(regles, function (r) {
        if (r.selectorText && /:(hover|focus|active)/.test(r.selectorText)) {
          r.selectorText = r.selectorText.replace(/:(hover|focus-visible|focus-within|focus|active)(?![\w-])/g, ':not(.jamais)');
        } else if (r.cssRules) parcourir(r.cssRules);
      });
    }).call(null, Array.prototype.reduce.call(d.styleSheets, function (t, f) {
      return f.href && f.href.indexOf(location.origin) === 0 ? t.concat(Array.from(f.cssRules)) : t;
    }, []));
  }

  async function mesurer(mode, page, largeur, essai) {
    var f = document.createElement('iframe');
    f.style.cssText = 'position:fixed;left:0;top:0;border:0;height:900px;width:' + largeur + 'px';
    f.src = '/' + page + '.html';
    await new Promise(function (r) { f.onload = r; document.body.append(f); });
    await attendre(1200);
    var w = f.contentWindow, d = f.contentDocument;
    if (!d || !d.querySelector('h1')) {          /* page non chargée */
      f.remove();
      if ((essai || 0) < 3) return mesurer(mode, page, largeur, (essai || 0) + 1);
      return [{ nom: page, largeur: largeur, erreur: 'page non chargée' }];
    }
    d.querySelectorAll('[data-animate]').forEach(function (el) { el.classList.add('visible'); });
    await stable(d);
    await new Promise(function (r) {
      var s = d.createElement('script'); s.src = '/scripts/mesure-rendu-page.js'; s.onload = r; d.head.append(s);
    });
    var res = [];
    async function noter(etat) {
      figer(d);
      var nom = page + '#' + etat, r = await w.sonde[mode](nom);
      res.push(Object.assign({ nom: nom, largeur: largeur }, r));
    }
    await noter('repos');
    if (largeur === 375 && d.querySelector('.hamburger')) {
      d.querySelector('.hamburger').click(); await attendre(700); await noter('menu');
    }
    if (largeur === 1280 && d.querySelector('.dropdown-link')) {
      await chacunSonTour(async function () {
        w.focus(); d.querySelector('.dropdown').parentElement.querySelector('a').focus();
        await attendre(700); await noter('sous-menu');
      });
    }
    toutSurvoler(d); await attendre(700); await noter('survol');
    f.remove();
    return res;
  }

  return {
    passer: async function (mode) {
      var file = [], sortie = [], n = 0;
      LARGEURS.forEach(function (l) { PAGES.forEach(function (p) { file.push([p, l]); }); });
      async function ouvrier() {
        while (file.length) {
          var x = file.shift();
          /* Attendre PUIS ajouter : `sortie.concat(await …)` lirait `sortie` avant
             l'attente, et les trois ouvriers effaceraient leurs résultats. */
          var r = await mesurer(mode, x[0], x[1]);
          sortie.push.apply(sortie, r); n++;
          window.site.avancement = n + '/' + (PAGES.length * LARGEURS.length);
        }
      }
      await Promise.all([ouvrier(), ouvrier(), ouvrier()]);
      var somme = function (c) { return sortie.reduce(function (t, r) { return t + (r[c] || 0); }, 0); };
      var bilan = { releves: sortie.length, elements: somme('elements') };
      if (mode === 'relever') return bilan;
      bilan.valeurs = somme('valeurs');
      bilan.enEcart = sortie.filter(function (r) { return r.ecarts || r.absents || r.nouveaux || r.erreur; });
      /* Le premier chiffre à lire : height, width ou inline-size ici = la mise
         en page a bougé ; color ou font-weight seuls = non. */
      bilan.proprietes = {};
      sortie.forEach(function (r) {
        Object.keys(r.proprietes || {}).forEach(function (p) {
          bilan.proprietes[p] = (bilan.proprietes[p] || 0) + r.proprietes[p];
        });
      });
      return bilan;
    }
  };
})();
