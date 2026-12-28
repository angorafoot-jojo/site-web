/* ============================================================
   scripts/mesure-lecteur.js — Le lecteur EPUB en défilement, mesuré

   Lit les livres et articles de la première à la dernière ligne, comme un
   visiteur, et vérifie que :
     · le texte ne saute jamais quand un chapitre arrive ou se vide ;
     · l'écran n'est jamais vide ;
     · la fin est atteinte (100 %), et le début aussi en remontant ;
     · après un grand saut, la page enregistrée est bien la nouvelle ;
     · un livre fermé puis rouvert retrouve le même paragraphe. `repriseMax` est
       le plus grand écart, en px : la reprise se fait au début du paragraphe,
       d'où 963 px à 375 px de large pour les plus longs (28/12/2026).

   Usage : ouvrir livres.html à la largeur voulue (375 px pour un téléphone),
   coller ce fichier dans la console, puis :

     await mesureLecteur()              les 73 contenus, environ 10 minutes
     await mesureLecteur({ lot: 0, sur: 18 })     un dix-huitième seulement
     await mesureGrosLivre()            un livre fabriqué de 120 chapitres

   Un ordinateur rapide cache les défauts d'attente. Refaire l'essai avec le
   processeur ralenti 6 fois (outils de développement de Chrome, Performance).

   ⚠️ Efface puis réécrit les positions de lecture enregistrées sur ce site.
   ============================================================ */

(function () {
  'use strict';

  const dort   = (ms) => new Promise((r) => setTimeout(r, ms));
  const $      = (id) => document.getElementById(id);
  const boite  = () => document.querySelector('.epub-cadre:not(.sortant) .epub-container');
  const cadres = () => (boite() ? [...boite().querySelectorAll('iframe')] : []);
  const pret   = () => getComputedStyle($('page-loading')).display === 'none' && cadres().length > 0;

  async function attendre(condition, delai) {
    const debut = performance.now();
    while (!condition() && performance.now() - debut < delai) await dort(15);
  }

  async function ouvrir(livre) {
    window.EduRoyaume.EpubReader.open(livre);
    await dort(30);
    await attendre(pret, 60000);
    await dort(300);
  }

  async function fermer() { $('btn-reader-close').click(); await dort(200); }

  /* Premier texte visible : de quoi suivre sa position à l'écran. */
  function repere() {
    const haut = boite().getBoundingClientRect().top;
    for (const cadre of cadres()) {
      const place = cadre.getBoundingClientRect();
      if (place.bottom <= haut + 5 || place.height < 5) continue;
      const corps = cadre.contentDocument.body;
      const blocs = [...corps.querySelectorAll('p,h1,h2,h3,h4,li')];
      for (const bloc of blocs.length ? blocs : [corps]) {   /* 1603 : texte sans balise */
        const b = bloc.getBoundingClientRect();
        if (b.height && b.bottom + place.top > haut + 8 && bloc.textContent.trim()) {
          return { cadre, bloc, texte: bloc.textContent.trim().slice(0, 30) };
        }
      }
    }
    return null;
  }

  const position = (r) => (r && r.cadre.isConnected && r.cadre.contentDocument
    ? r.bloc.getBoundingClientRect().top + r.cadre.getBoundingClientRect().top : null);

  /* Position du paragraphe le plus proche du haut qui commence par ce texte. */
  function retrouver(texte) {
    const haut = boite().getBoundingClientRect().top;
    const ys = cadres().flatMap((cadre) => [...cadre.contentDocument.querySelectorAll('p,h1,h2,h3,h4,li,body')]
      .filter((bloc) => bloc.textContent.trim().startsWith(texte))
      .map((bloc) => position({ cadre, bloc })));
    return ys.sort((a, b) => Math.abs(a - haut) - Math.abs(b - haut))[0];
  }

  /* Défile jusqu'au bout. Entre le geste et la mesure, rien ne doit bouger. */
  async function defiler(pas, bilan) {
    const c = boite();
    for (let i = 0; i < 3000; i++) {
      const r = repere(), avant = c.scrollTop;
      if (!r) bilan.blancs++;
      c.scrollTop += pas;
      const y = position(r);
      await dort(28);
      const saut = y === null || position(r) === null ? 0 : Math.round(Math.abs(position(r) - y));
      bilan.saut      = Math.max(bilan.saut, saut);
      bilan.chapitres = Math.max(bilan.chapitres, cadres().length);
      if (Math.abs(c.scrollTop - avant) < 2) {        /* au bout, ou la suite arrive */
        const place = c.scrollTop;
        await dort(400);
        if (c.scrollTop === place && (pas < 0 ? place < 2 : place + c.clientHeight >= c.scrollHeight - 3)) return;
      }
    }
  }

  async function mesureLecteur({ lot = 0, sur = 1 } = {}) {
    localStorage.clear();
    const listes = await Promise.all(['articles', 'books'].map((f) =>
      fetch(`assets/data/${f}.json`).then((r) => r.json())));
    const livres = listes.flat().filter((l) => l.epub);
    const bilan  = { contenus: 0, saut: 0, blancs: 0, chapitres: 0, repriseMax: 0, defauts: [] };

    for (const livre of livres.filter((_, i) => i % sur === lot)) {
      const note = (texte) => bilan.defauts.push(`${livre.id} : ${texte}`);
      await ouvrir(livre);
      if (!repere()) { note('rien à l’écran'); await fermer(); continue; }
      await attendre(() => /%/.test($('reader-page-info').textContent), 4000);
      await defiler(1050, bilan);
      if ($('reader-page-info').textContent !== '100 %') note(`fin à ${$('reader-page-info').textContent}`);

      /* Un grand saut arrive sur un chapitre vidé. Bouger d'un pixel et revenir
         oblige epub.js à relever la page : elle doit déjà être la bonne. */
      const page = () => localStorage.getItem(`epub_pos_v1_${livre.id}`);
      for (const part of [0.1, 0.6]) {
        boite().scrollTop = (boite().scrollHeight - boite().clientHeight) * part;
        await dort(1200);
        const notee = page();
        boite().scrollTop += 1; await dort(250);
        boite().scrollTop -= 1; await dort(400);
        if (page() !== notee) note(`page enregistrée fausse après un saut à ${part * 100} %`);
      }
      const avant = repere(), yAvant = position(avant);
      await fermer();
      await ouvrir(livre);
      const yApres = avant && retrouver(avant.texte);
      if (typeof yApres !== 'number') note(`paragraphe perdu : « ${avant && avant.texte} »`);
      else bilan.repriseMax = Math.max(bilan.repriseMax, Math.round(Math.abs(yApres - yAvant)));
      await defiler(-1400, bilan);
      const premier = boite().querySelector('.epub-view');
      if (premier && Number(premier.getAttribute('ref')) > 0) note('début non atteint');
      await fermer();
      bilan.contenus++;
    }
    return bilan;
  }

  /* Livre fabriqué sur place : aucun EPUB du site n'est assez gros. */
  async function mesureGrosLivre(chapitres = 120, ko = 80) {
    if (!window.JSZip) { await ouvrir({ id: 'essai', title: 'Essai', epub: 'assets/books/1085.epub' }); await fermer(); }
    const zip    = new window.JSZip();
    const phrase = 'Le matin, le peuple marche longtemps vers la ville, et la voix claire du fleuve répond au silence. ';
    const numeros = [...Array(chapitres).keys()];
    zip.file('mimetype', 'application/epub+zip');
    zip.file('META-INF/container.xml', '<?xml version="1.0"?><container version="1.0" xmlns="urn:oasis:names:tc:opendocument:xmlns:container"><rootfiles><rootfile full-path="livre.opf" media-type="application/oebps-package+xml"/></rootfiles></container>');
    zip.file('livre.opf', '<?xml version="1.0"?><package xmlns="http://www.idpf.org/2007/opf" version="2.0" unique-identifier="b"><metadata xmlns:dc="http://purl.org/dc/elements/1.1/"><dc:title>Essai</dc:title><dc:identifier id="b">essai</dc:identifier><dc:language>fr</dc:language></metadata><manifest>'
      + numeros.map((n) => `<item id="c${n}" href="c${n}.xhtml" media-type="application/xhtml+xml"/>`).join('')
      + '</manifest><spine>' + numeros.map((n) => `<itemref idref="c${n}"/>`).join('') + '</spine></package>');
    numeros.forEach((n) => {
      const paragraphes = Array.from({ length: Math.ceil(ko * 1024 / (phrase.length * 5)) },
        (_, i) => `<p>[${n + 1}.${i + 1}] ${phrase.repeat(5)}</p>`).join('');
      zip.file(`c${n}.xhtml`, `<?xml version="1.0" encoding="utf-8"?><html xmlns="http://www.w3.org/1999/xhtml"><head><title>${n + 1}</title></head><body><h1>Chapitre ${n + 1}</h1>${paragraphes}</body></html>`);
    });
    const epub = await zip.generateAsync({ type: 'arraybuffer', compression: 'DEFLATE' });

    /* Une pendule toutes les 20 ms : son retard dit combien de temps l'écran est figé. */
    let fige = 0, dernier = performance.now();
    const pendule = setInterval(() => {
      const t = performance.now(); fige = Math.max(fige, t - dernier - 20); dernier = t;
    }, 20);
    const vraiFetch = window.fetch;
    window.fetch = (url, options) => (url === 'essai.epub' ? Promise.resolve(new Response(epub)) : vraiFetch(url, options));
    const debut = performance.now();
    window.EduRoyaume.EpubReader.open({ id: 'essai', title: 'Essai', epub: 'essai.epub' });
    await dort(30);
    await attendre(pret, 60000);
    const lisible = performance.now() - debut;
    await dort(1000);
    clearInterval(pendule);
    window.fetch = vraiFetch;
    const bilan = { lisibleEnMs: Math.round(lisible), figeMs: Math.round(fige), chapitresDansLaPage: cadres().length };
    await fermer();
    localStorage.removeItem('epub_pos_v1_essai');
    return bilan;
  }

  Object.assign(window, { mesureLecteur, mesureGrosLivre });
})();
