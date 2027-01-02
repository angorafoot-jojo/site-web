# Architecture technique — L'Évangile du Royaume

Ce document décrit la structure technique du projet, les conventions de code et le cycle de vie d'une modification.

---

## Principe général

Site **statique** HTML/CSS/JS vanilla. Aucun framework, aucun serveur backend.

- Les **données** vivent dans `assets/data/*.json`
- Les **pages** sont des fichiers `.html` à la racine
- Le **rendu dynamique** est assuré par JavaScript côté client
- Le **déploiement** est automatique via GitHub Actions → GitHub Pages

---

## Structure des dossiers

```
/
├── assets/
│   ├── css/
│   │   ├── style.css           → Socle : polices, variables, reset, typographie, boutons, focus
│   │   ├── navigation.css      → Ce que nav.js écrit : en-tête, menus, pied de page
│   │   ├── media-player.css    → Player audio sticky
│   │   ├── components/         → Blocs partagés par plusieurs pages (bibliothèque, lecteur EPUB, onglets…)
│   │   └── pages/              → Styles d'une seule page
│   ├── js/
│   │   ├── main.js             → Navigation, menu mobile, comportements globaux
│   │   ├── nav.js              → Injection du header/footer (composant partagé)
│   │   ├── utils.js            → escapeHtml(), formatDuration(), loadJson(), fonctions communes
│   │   ├── search.js           → Module de recherche/filtrage côté client
│   │   ├── epub-reader.js      → Lecteur EPUB (epub.js + JSZip, lazy-load)
│   │   ├── epub-defilement.js  → Chapitres chargés au fil du défilement
│   │   ├── media-player.js     → Player audio sticky (audios + podcasts)
│   │   ├── modal-player.js     → Lecteur YouTube en surimpression (Louange)
│   │   ├── video-cards.js      → Cartes de vidéos partagées (Vidéos, Louange)
│   │   ├── video-renderer.js   → Rendu de la page Vidéos depuis videos.json
│   │   ├── book-catalogue.js   → Catalogue livres depuis books.json
│   │   ├── radio-player.js     → Lecteur radio AzuraCast
│   │   ├── error-monitor.js    → Surveillance des erreurs JS (console)
│   │   └── pages/              → Scripts d'initialisation par page
│   │       ├── livres-init.js
│   │       ├── articles-init.js
│   │       ├── audios-init.js
│   │       ├── podcasts-init.js
│   │       ├── louange-init.js
│   │       ├── partners-init.js
│   │       ├── nouveau-init.js
│   │       └── index-init.js
│   ├── data/
│   │   ├── books.json          → Livres numériques
│   │   ├── articles.json       → Articles / études
│   │   ├── audios.json         → Messages audio
│   │   ├── podcasts.json       → Épisodes de podcast
│   │   ├── videos.json         → Vidéos YouTube
│   │   ├── louange.json        → Cantiques de louange
│   │   ├── partners.json       → Partenaires / liens
│   │   └── redirections.json   → Adresses de l'ancien WordPress → pages d'ici
│   ├── images/                 → Images, favicon, og-images
│   └── books/                  → Fichiers EPUB (assets/books/*.epub)
├── scripts/
│   ├── validate-data.mjs       → Validation JSON + médias
│   ├── validate-links.mjs      → Validation liens internes HTML
│   ├── validate-pages.mjs      → Contenu obligatoire de chaque page
│   ├── validate-css.mjs        → Variables, animations et images du CSS
│   ├── mesure-*.js             → Mesures à lancer dans le navigateur (rendu, contraste, débordement)
│   ├── adresses.mjs            → Pages de redirection et base de 404.html, à la mise en ligne
│   ├── verifier-domaine.mjs    → État du domaine : e-mails, radio, site
│   ├── generate-pages.mjs      → Génération pages individuelles
│   └── generate-rss.mjs        → Génération flux RSS podcasts
├── Radio/                      → Système radio AzuraCast (voir Radio/README.md)
└── .github/
    └── workflows/
        ├── ci.yml              → Validation + déploiement du site
        └── radio-*.yml         → 10 workflows radio : rotation, reset minuit, garde de frontière, healthcheck, capture liquidsoap, rapport, validation, tests (voir Radio/README.md §2)
```

---

## Namespace JavaScript

Tous les modules partagés s'attachent à `window.EduRoyaume` :

```js
window.EduRoyaume = {
  escapeHtml,        // utils.js
  formatDuration,    // utils.js
  loadJson,          // utils.js — seul moyen de charger assets/data/
  Search: { init },  // search.js
  // ...
}
```

Chaque module vérifie la présence de ses dépendances avant de s'activer.

---

## Conventions JSON

### Champs obligatoires (tous les types)

| Champ | Type | Description |
|-------|------|-------------|
| `id` | string | Identifiant unique dans le fichier |
| `title` | string | Titre affiché |
| `slug` | string | Identifiant URL (minuscules, tirets) |
| `type` | string | Type de contenu (`book`, `audio`, `video`…) |
| `source` | string | Origine (`local`, `backblaze`, `youtube`, `drive`) |

### Champs spécifiques par type

Un exemple exact par fichier, avec les champs obligatoires, se trouve dans
[CONTENT_GUIDE.md](CONTENT_GUIDE.md). Les règles appliquées par la CI sont dans la constante
`SCHEMAS` de `scripts/validate-data.mjs`, qui fait foi.

---

## Sécurité — règles absolues

1. **`escapeHtml()`** sur toute valeur insérée via `innerHTML`
2. **`rel="noopener noreferrer"`** sur tous les `target="_blank"`
3. **Pas de secrets** dans le code (clés API, tokens)
4. **Validation JSON** avant rendu (champs requis, IDs uniques)

```js
// Exemple correct
container.innerHTML = '<h2>' + EduRoyaume.escapeHtml(item.title) + '</h2>';

// Incorrect — XSS possible
container.innerHTML = '<h2>' + item.title + '</h2>';
```

---

## Cycle de vie d'une modification

```
1. git checkout dev
2. Modifier le JSON ou le code
3. node scripts/validate-data.mjs --quick   (vérification locale)
4. npx serve . → tester dans le navigateur
5. git add + git commit
6. git push → CI s'exécute sur dev (GitHub Actions)
7. PR dev → main → CI valide → merge → déploiement automatique
```

---

## Génération des pages individuelles

`scripts/generate-pages.mjs` lit chaque JSON et génère des pages HTML statiques dans des dossiers dédiés :

```
livres/[slug]/index.html
audios/[slug]/index.html
articles/[slug]/index.html
videos/[slug]/index.html
podcasts/[slug]/index.html
```

Ces pages incluent les métadonnées SEO (title, description, canonical, schema.org) et un lien vers le lecteur correspondant.

Ce script s'exécute automatiquement lors du déploiement CI (jamais besoin de committer les pages générées).

---

## Lecteur EPUB

EPUB.js et JSZip sont **lazy-loadés** : ils ne sont téléchargés que lorsque l'utilisateur clique "Lire" pour la première fois.

- **Téléchargement** : le fichier arrive en entier avant la première page (un EPUB est une archive). L'avancement s'affiche ; abandon après 20 s sans rien recevoir.
- **Affichage** : en « Pages », un chapitre à la fois. En « Défilement », les chapitres à moins de 3 écrans sont chargés, ceux à plus de 6 écrans sont vidés en gardant leur hauteur (`epub-defilement.js`). La longueur du livre ne compte donc plus ; celle d'un chapitre, si.
- **Contrôle** : `scripts/mesure-lecteur.js`, à coller dans la console de `livres.html`.
- Position de lecture sauvegardée : `localStorage['epub_pos_v1_[id]']`
- Préférences (mode, taille) : `localStorage['epub_pref_mode']`, `localStorage['epub_pref_font']`
- Auto-récupération : si une position sauvegardée cause une erreur EPUB, le lecteur efface la clé et réouvre le livre depuis le début.

---

## Limitations connues

### Lecteur EPUB — Compatibilité navigateurs (T66)

⚠️ Relevé fait à la main mi-2026. Le lecteur a été retravaillé en décembre 2026 et n'a été
revérifié que sous Chromium et avec le moteur WebKit de macOS (73 livres et articles). Un vrai
iPhone et Firefox restent à retester.

| Navigateur | Statut | Notes |
|------------|--------|-------|
| Chrome desktop | ✅ Fonctionnel | Référence de développement |
| Firefox desktop | ✅ Fonctionnel | Mineurs différences de rendu de polices |
| Safari macOS | ✅ Fonctionnel | Testé sur macOS 14+ |
| Safari iOS | ⚠️ Partiel | epub.js utilise un `<iframe>` sandboxé ; sur iOS 15 et inférieur certains EPUB avec polices embarquées peuvent ne pas se charger. La navigation par pages fonctionne ; le mode défilement peut sembler saccadé sur anciens appareils. |
| Chrome Android | ✅ Fonctionnel | |

**Mitigation sur Safari iOS** :
- epub.js 0.3.93 est la version la plus stable disponible sur CDN jsDelivr.
- Si la position enregistrée est invalide, elle est effacée et le livre s'ouvre au début (T47). Un EPUB introuvable, lui, ne l'efface pas.
- Le lien PDF de secours (`btn-reader-dl`) reste toujours accessible en cas d'échec EPUB.

### Autres limitations

- **Google Drive** : plus utilisé nulle part. L'audio est sur Backblaze B2, les cantiques sur YouTube ; la CSP ne l'autorise plus.
- **Header/footer** : injectés via `nav.js` (composant JS) — dépendance à ce fichier sur toutes les pages.
- **Miniatures YouTube** : `img.youtube.com/vi/[id]/mqdefault.jpg` peut retourner une image noire pour les vidéos privées/supprimées plutôt qu'une erreur 404. Un écouteur `error` posé par `video-cards.js` affiche un placeholder SVG dans ce cas.
