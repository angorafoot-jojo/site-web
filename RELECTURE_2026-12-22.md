# Relecture — travaux du 21 et 22 décembre 2026

Ce document te sert à relire ce qui a été fait et à savoir ce qui reste.
**Toutes les PR sont fusionnées depuis le 26/12, et tout le code est en ligne.** Côté site : la 29 et les 33 à 39, puis la 40,
qui ne contient que des documents (celui-ci et trois guides). Côté radio : la 41 (jingles de minuit) le 22/12, la 31 (faux trou de minuit) et la 32 (crons en retard) le 24/12, la 43 (le rapport prévient quand il échoue)
et la 42 (texte) le 26/12.

Sauf autre date indiquée, les chiffres ont été relevés le 22/12/2026. La commande ou l'outil est donné à chaque fois.

---

## 1. En bref

**Ce qui était cassé pour les visiteurs, et qui est réparé**

| Défaut (corrigé) | Où le vérifier | PR |
|---|---|---|
| Changer de mode dans un livre le fait disparaître | un livre → « Défilement » | 33 |
| La page Confidentialité débordait sur téléphone (1 328 px au lieu de 375) | corrigé en ligne le 26/12 | 38 |
| Les 227 pages de détail sont presque illisibles, menu mobile inerte | n'importe quelle page de livre ou de vidéo | 29 |
| Le menu ne s'utilise pas au clavier ; sur mobile, son bouton est mal visible | toutes les pages | 29 |
| Le titre de la page 404 est noir sur noir | une adresse inexistante | 39 |
| Le rapport radio signale un silence à minuit qui n'existe pas | rapports quotidiens | 31 |

**Ce qui a été vérifié ensemble** : les dix branches de code ont été fusionnées dans une copie de
`main`. Résultat : 0 conflit, les 6 contrôles du site passent, 191 tests radio passent, et la
publication simulée donne 387 fichiers, 0 fichier interne exposé, 0 page manquante.

**Vérifié en ligne le 26/12**, dans Chrome, après chaque fusion. **Jamais vérifié** : Safari et un vrai iPhone.

---

## 2. Comment les PR ont été fusionnées

Plus rien à fusionner. La méthode reste utile si d'autres PR sont empilées un jour.

⚠️ **Utilise toujours « Create a merge commit », jamais « Squash and merge ».**

Les PR du site sont empilées : chacune part de la précédente. Avec un squash, GitHub ne reconnaît
plus les morceaux communs. J'ai fait l'essai : **5 fichiers en conflit dès la deuxième PR, 264 si on
fusionne la dernière ensuite**. Avec un merge commit : aucun.

**Pour chaque PR**

1. Vérifie que la page affiche « into `main` ».
2. Fusionne avec « Create a merge commit ».
3. Clique sur « Delete branch ». C'est ce qui fait pointer la PR suivante vers `main`.
   Si tu l'oublies, la suivante se fusionnerait dans l'ancienne branche, et pas sur le site.

**L'ordre**

| Ordre | PR | Sujet | Risque |
|---|---|---|---|
| ✅ fusionnée le 22/12 | [41](https://github.com/angorafoot-jojo/site-web/pull/41) | Radio : jingles de minuit à 2 minutes | — |
| ✅ fusionnée le 24/12 | [31](https://github.com/angorafoot-jojo/site-web/pull/31) | Radio : faux trou de minuit | — |
| ✅ fusionnée le 24/12 | [32](https://github.com/angorafoot-jojo/site-web/pull/32) | Radio : crons en retard | — |
| ✅ fusionnée le 26/12 | [43](https://github.com/angorafoot-jojo/site-web/pull/43) | Radio : le rapport prévient quand il échoue | — |
| ✅ fusionnée le 26/12 | [42](https://github.com/angorafoot-jojo/site-web/pull/42) | Radio : texte sur le rapport du 2 décembre | — |
| ✅ fusionnée le 26/12 | [29](https://github.com/angorafoot-jojo/site-web/pull/29) | Site : gros défauts de l'audit | — |
| ✅ fusionnée le 26/12 | [33](https://github.com/angorafoot-jojo/site-web/pull/33) | Lecteur de livres | — |
| ✅ fusionnée le 26/12 | [34](https://github.com/angorafoot-jojo/site-web/pull/34) | Points mineurs de l'audit | — |
| ✅ fusionnée le 26/12 | [35](https://github.com/angorafoot-jojo/site-web/pull/35) | CSS mort et doublons | — |
| ✅ fusionnée le 26/12 | [36](https://github.com/angorafoot-jojo/site-web/pull/36) | Découpage de `style.css` | — |
| ✅ fusionnée le 26/12 | [37](https://github.com/angorafoot-jojo/site-web/pull/37) | Contrôles automatiques | — |
| ✅ fusionnée le 26/12 | [38](https://github.com/angorafoot-jojo/site-web/pull/38) | Débordement sur téléphone | — |
| ✅ fusionnée le 26/12 | [39](https://github.com/angorafoot-jojo/site-web/pull/39) | Textes trop pâles | — |
| ✅ fusionnée en dernier | [40](https://github.com/angorafoot-jojo/site-web/pull/40) | Ce document et trois guides | — |

**La 29, vérifiée en ligne le 26/12 à 03h37 UTC** (Chrome, sur `angorafoot-jojo.github.io/site-web/`) : 303 fichiers sur 303
identiques à la version testée (toutes les pages, CSS, JS, polices et données) ; 23 pages ouvertes en 375 et 1 280 px,
0 erreur, 0 appel à Google, un seul débordement (Confidentialité, réglé par la 38). Un livre s'ouvre, une vidéo se lance.
Pour un audio, seule la durée avait été lue ; la lecture et la pause ont été vérifiées avec la 37. ⚠️ Safari et iPhone : toujours pas testés.

---

## 3. Les décisions qui t'attendent

### Radio

**Jingles de minuit : décidé, revenus de 5 à 2 minutes.** Le 1er décembre, nous avions élargi ce créneau
pour combler un silence. Ce silence n'existait pas : le journal ignore les jingles, et le rapport
prenait cette absence pour un vide. Résultat de l'élargissement : le premier message commence en
médiane à **00:06:09** au lieu de **00:03:30**.
AzuraCast est modifié depuis le 22/12 à 16h13 UTC : `000_TRANSITION` de 00:00 à 00:02, `BLOC_A` à
partir de 00:02. La PR 41, fusionnée le même jour, apprend ces horaires au contrôle quotidien.

### Contenus

| Question | Ce que j'ai constaté |
|---|---|
| « Direction Spirituelle I » (1095) et « II » (718) | C'est le même livre, deux fois. L'un des deux tomes n'est donc pas en ligne. |
| Vidéo 64, « Les bienfaits de la présence de DIEU, 4ème partie » | Non répertoriée sur YouTube, mais publiée sur le site. Est-ce voulu ? |
| Vidéo 87 | « La parole de puissance » sur le site, « La puissance de la parole » sur YouTube. |
| Vidéo 6 | « Message 3 » sur le site, « Part1 » sur YouTube. |
| Noms des orateurs | Les descriptions reprises de YouTube les affichent sur les pages de détail. |
| Livre 1603, « Samuel, jeune héros de la foi » | Aucune ponctuation : le texte vient d'une numérisation automatique. |
| Livre 1783, « Antichrist et Systèmes Antichrists » | Texte de qualité médiocre. |

Je n'ai rien changé à ces contenus.

### Domaine

`levangileduroyaume.com` affiche toujours l'ancien site WordPress (vérifié le 22/12). La bascule se
fait chez ton hébergeur et dans les réglages GitHub, je n'y ai pas accès. La liste des étapes est à
la fin du §18 de `CLAUDE.md`. ⚠️ Ne pas toucher au sous-domaine de la radio.

---

## 4. PR par PR

### PR 29 — Les gros défauts de l'audit

**Ce qui change**

- **Pages de détail** (227) : texte lisible, menu qui s'ouvre, pied de page partout. Elles
  contiennent maintenant un extrait du livre ou la description de la vidéo. Texte médian par page :
  30 mots avant, 79 après.
- **Clavier** : les sous-menus s'ouvrent, Échap les ferme, l'élément actif est entouré.
- **Sécurité** : la politique du site est écrite en tête de chaque page. Avant, elle arrivait trop tard.
- **Mises à jour** : un correctif arrive tout de suite chez les visiteurs. Avant, les scripts
  pouvaient rester périmés dans leur navigateur.
- **Polices** : servies par ton site. Google n'est plus contacté à chaque visite.

**À regarder** : une page de livre, une page de vidéo, un audio ; puis le menu avec la touche Tab.

**Risque** : c'est la plus grosse PR (310 fichiers), mais 227 sont des pages générées.

### PR 33 — Le lecteur de livres

**Ce qui change** : on peut passer de « Pages » à « Défilement » sans perdre le livre. La progression
s'affiche ; avant, elle restait à 0 %. Un livre introuvable donne une erreur tout de suite, au lieu
de 15 à 30 secondes d'attente, et ta page n'est plus oubliée.

**Vérifié** : les 73 livres et articles ouverts un par un, 0 échec.

**Vérifié en ligne le 26/12** (Chrome) : un livre et un article ouverts, mode changé dans les deux sens, texte toujours là.
Sur le livre : 8 pages tournées, 23 % affichés, page retrouvée après fermeture, 0 erreur.

**À regarder** : la même chose sur iPhone.

### PR 34 — Les points mineurs

**Ce qui change** : l'accueil charge 195 Ko d'images au lieu de 481. Le lien « Aller au contenu »
fonctionne sur la page radio. Des fichiers que rien n'utilisait sont supprimés, dont l'ancienne
grille horaire de la radio.

**Vérifié en ligne le 26/12** (Chrome) : 313 fichiers sur 313 identiques à la version testée, les 7 fichiers supprimés
répondent 404 et plus rien ne les appelle, 23 pages en 375 et 1 280 px avec 0 erreur. Au clavier, « Aller au contenu »
fonctionne sur la page radio.

### PR 35 et 36 — Le rangement du CSS

**Ce qui change** : rien de voulu à l'écran, sauf trois détails. Des titres noirs deviennent bleu
nuit (qui sommes-nous, partenaires, confidentialité), la graisse la plus forte des titres baisse d'un
cran, et un halo disparaît au survol de deux boutons.

`style.css` passe de 1 250 à 318 lignes. Le reste est rangé selon la page qui s'en sert.

**Vérifié** : 27 millions de valeurs de style comparées avant et après, sur 18 pages et 3 largeurs.
La mesure a trouvé une vraie erreur de ma part, corrigée depuis : quatre cartes de l'accueil avaient
perdu leur animation.

**La 35, vérifiée en ligne le 26/12** (Chrome) : affichage relevé avant et après la fusion sur 18 pages, en 375 et 1 280 px,
soit 17 126 éléments et 274 016 valeurs. Aucun élément du site déplacé ni redimensionné, 0 erreur. Seuls changements : les
titres passés au bleu nuit, et la graisse 800 devenue 700 (sans effet visible : aucun fichier de police 800 n'existe).

**La 36, vérifiée le 26/12** : en ligne (Chrome), 311 fichiers sur 311 identiques à la version testée et 23 pages en 375 et
1 280 px, 0 erreur. Avant/après comparé en local, sur les deux versions exactes : 451 325 valeurs, animations, menu mobile et
menus déroulants ouverts compris. Un seul changement : au clavier, les liens du menu ont des coins de 4 px au lieu de 2.

### PR 37 — Les contrôles automatiques

**Ce qui change** : GitHub refuse maintenant une page sans titre, sans balises de partage, avec un
menu qui ne s'ouvre pas, ou absente du plan du site. Même chose pour une couleur qui n'existe pas.
J'ai provoqué 19 défauts différents : les 19 ont été refusés.

Un avertissement restera affiché tant que les deux « Direction Spirituelle » seront identiques.

**Vérifié le 26/12** : les deux contrôles tournent sur GitHub à chaque mise en ligne. Avant la fusion, 8 défauts provoqués de
nouveau, 8 refusés. En ligne (Chrome) : 311 fichiers sur 311 identiques à la version testée, un message audio lu et mis en pause.

### PR 38 — Le débordement sur téléphone

**Ce qui change** : la page Confidentialité tient dans l'écran. Quatre autres pages dépassaient un peu
sur les très petits téléphones.

**Vérifié** : 17 pages à 3 largeurs, 0 débordement.

**Vérifié en ligne le 26/12** (Chrome) : 18 pages à 320, 375, 768 et 1 280 px, soit 72 relevés, 0 débordement et 0 erreur, contre
7 débordements juste avant (mesurés en local, sur les deux versions exactes). Rien ne bouge sur ordinateur. Sur téléphone, le
lien « YouTube » des séries de vidéos passe sous le titre, et l'adresse e-mail de « Qui sommes-nous » passe sur deux lignes si l'écran est trop étroit.

### PR 39 — Les textes trop pâles

**Ce qui change** : 26 styles de texte sont plus lisibles. Les boutons dorés de la page 404, de « Qui
sommes-nous » et de « Louange » sont un peu plus foncés : c'est la teinte que l'accueil utilisait déjà.

**Vérifié** : 3 687 textes sur 18 pages, 0 sous le seuil recommandé.

**À regarder** : l'accueil et « Nos partenaires ». Si une teinte ne te plaît pas, dis-le-moi : elle se
change à un seul endroit, dans `style.css`.

**Vérifié le 26/12** : contrastes remesurés avant la fusion, en local, sur 18 pages et 2 largeurs : 25 styles de texte trop pâles
avant, 0 après (3 689 textes). Rien ne se déplace, sauf 2 pixels sur l'accueil : l'étiquette « Cantiques » retrouve sa bordure.
En ligne (Chrome) : 311 fichiers sur 311 identiques à la version testée, 36 relevés, 0 erreur, 0 débordement. Couleurs montrées à
Jonathan avant la fusion, et acceptées, y compris les petits textes de l'accueil passés de l'or au crème.

### PR 31 — Radio, le faux trou de minuit

**Ce qui change** : le rapport ne compte plus les jingles de minuit comme un silence. Sur 89 rapports,
18 journées affichaient ce trou, 0 désormais.

⚠️ C'est prouvé par le journal du serveur, **pas à l'oreille**. Écouter la radio une fois entre 00:00
et 00:07 UTC lèverait le dernier doute.

### PR 41 — Radio, les jingles de minuit

**Ce qui change** : le contrôle quotidien attend de nouveau 2 minutes de jingles, comme AzuraCast.
Fusionnée le 22/12 à 16h38 UTC ; le contrôle, relancé sur `main` juste après, réussit.

**À vérifier** : le premier message devrait recommencer vers 00:03:30. Deux premières nuits : 00:03:40 le 23/12, 00:03:43 le 24/12.
Attendre 14 nuits avant de conclure, car le 19/12 affichait déjà 00:03:20 avec l'ancien réglage.

### PR 32 — Radio, les tâches en retard

**Ce qui change** : une tâche de secours lancée avec un jour de retard ne déclenche plus de fausse
alerte, et un rapport manquant est rattrapé le lendemain. La fusion a fermé l'alerte 30, qui était fausse.

Le rapport manquant du 2 décembre a été récupéré le 24/12. Il affiche un « TROU » à minuit que rien ne
permet de confirmer ni d'écarter : aucun journal du serveur n'a été capturé cette nuit-là.

**État de la radio au 22/12** : 28 rotations sur 28 et 28 remises à zéro sur 28 à l'heure ; aucun
message en double sur 25 jours de rapports.

---

## 5. Après la fusion : dix minutes de vérification

Sur le site en ligne, avec **un iPhone** si possible, car Safari n'a jamais été testé :

- [ ] Accueil : le menu s'ouvre et se ferme, l'image s'affiche
- [ ] Un livre : ouvrir, tourner une page, changer de mode, fermer, rouvrir
- [ ] Un message audio : lecture, pause, avancer dans la barre
- [ ] Une vidéo : elle se lance au clic
- [ ] Radio : le direct se lance
- [ ] Confidentialité : la page ne glisse pas sur le côté
- [ ] Une adresse inventée : la page 404 s'affiche avec son titre
- [ ] Une page de livre, de vidéo et de podcast, ouvertes directement

**Si quelque chose casse**, ouvre la PR concernée et clique sur « Revert ». GitHub prépare
l'annulation. Annule toujours en partant de la dernière PR fusionnée.

---

## 6. Ce que je n'ai pas fait, et pourquoi

| Sujet | Raison |
|---|---|
| Compresser les fichiers CSS et JavaScript | Quelques Ko à gagner, contre un code illisible en ligne |
| Faire arriver plus vite les corrections de contenu | Le délai est de 10 minutes, et la solution compliquerait l'ajout de contenu |
| Un audit d'accessibilité complet | L'outil prévu (axe-core) a été refusé par le mode automatique. J'ai mesuré les contrastes, le clavier et les débordements autrement. Un lecteur d'écran n'a pas été essayé |
| Mesurer le temps de chargement | Mon navigateur de test est ralenti, le chiffre aurait été faux |
| La fin de la louange de nuit parfois coupée (23h5x) | Connue, peu gênante : le titre suivant enchaîne |
| Trois petits défauts du lecteur audio, vus le 26/12 | Anciens, à corriger ensemble : la page Podcasts annonce 24 enseignements, il y en a 23 ; la durée d'un message de plus d'une heure passe de « 3:16:38 » à « 196:37 » quand on le lance ; les boutons ronds de la liste ont une bordure grise, celle du navigateur |

---

## 7. Ce que la documentation disait de faux

Tu m'as demandé de ne plus laisser croire que tout va bien. Voici ce que j'ai corrigé :

- `CLAUDE.md` : « responsive sur toutes les pages, contrastes AA ». **Faux** sur les deux points.
- `DEPLOYMENT.md` : « domaine déjà configuré et en HTTPS ». **Faux**, c'est encore WordPress.
- `ARCHITECTURE.md` : « Safari fonctionnel ». **Non vérifié** depuis les changements de décembre.
- `CONTENT_GUIDE.md` : ses exemples étaient refusés par le contrôle automatique. Ils passent maintenant.
- `AGENTS.md` : copie périmée de `CLAUDE.md`, remplacée par un renvoi.
- L'audit de novembre : au moins trois de ses correctifs auraient aggravé les choses (M4, M5 et m13).
- **Moi-même** : le « trou de minuit » que je t'ai fait corriger le 1er décembre n'existait pas.

---

## 8. Refaire les vérifications

Les contrôles automatiques :

```bash
node scripts/validate-data.mjs --quick && node scripts/validate-links.mjs && node scripts/validate-pages.mjs && node scripts/validate-css.mjs
```

Les tests de la radio :

```bash
python3 -m pytest Radio/ -q
```

Les mesures dans le navigateur ont leur mode d'emploi en tête de fichier :
`scripts/mesure-debordement.js`, `scripts/mesure-contraste-site.js`, `scripts/mesure-rendu-site.js`.

Le détail technique de chaque point est dans `CLAUDE.md`, §18.
