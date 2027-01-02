# Changer de domaine : la marche à suivre

Aujourd'hui, `levangileduroyaume.com` affiche l'ancien site WordPress. Ce document explique comment
y mettre le nouveau site, sans perdre les e-mails, la radio ni les anciens liens.

**Rien n'est encore changé.** Relevé du 02/01/2027, à refaire à tout moment avec une seule commande,
qui lit sans rien modifier :

```bash
node scripts/verifier-domaine.mjs
```

---

## 1. Ce qu'il faut savoir avant

**Garde l'abonnement HostGator.** Il héberge l'ancien site, mais aussi les e-mails `@levangileduroyaume.com`
et les réglages du domaine. Le résilier couperait les e-mails, la radio et le nouveau site.

| | Après le changement | Pourquoi |
|---|---|---|
| E-mails | Continuent d'arriver | Ils passent par `mail.levangileduroyaume.com`, qui a sa propre adresse. On n'y touche pas |
| Radio | Ne bouge pas | `parole-prophetique-fm` a aussi sa propre adresse |
| `levangileduroyaume.com/webmail` | **Ne marchera plus** | Cette page est servie par l'ancien site. Adresse de remplacement : <https://gator4218.hostgator.com:2096> |
| `webmail.`, `cpanel.` et `ftp.` | **Casseraient** sans l'étape 2.4 | Ils suivent l'adresse principale |
| Application de messagerie réglée sur `levangileduroyaume.com` | **Ne recevrait plus** | Le serveur doit être `mail.levangileduroyaume.com` (étape 2.3) |
| Ancien site WordPress | N'est plus visible | Ses fichiers restent chez HostGator. Sauvegarde à l'étape 2.2 |

**Il y aura une coupure.** GitHub ne prépare le certificat de sécurité (HTTPS) qu'une fois le domaine
changé. En attendant, les visiteurs voient une alerte de sécurité : jusqu'à une heure d'après GitHub,
24 heures au pire. Ceux qui sont venus dans les 30 derniers jours ne pourront pas passer outre, parce
que l'ancien site impose le HTTPS à leur navigateur. Choisis donc un moment calme, jamais un dimanche.

---

## 2. La veille : aucun effet pour les visiteurs

- [ ] **2.1 Essayer le webmail** à <https://gator4218.hostgator.com:2096>, avec l'adresse e-mail et son
  mot de passe habituels. S'il ne s'ouvre pas, s'arrêter là : il faut d'abord trouver la bonne adresse.
- [ ] **2.2 Sauvegarder l'ancien site.** Dans WordPress : *Outils → Exporter → Tout le contenu*.
  Dans HostGator : *cPanel → Sauvegarde → Télécharger une sauvegarde complète*.
- [ ] **2.3 Vérifier les applications de messagerie** (téléphone, Outlook, Mail). Si le serveur de
  réception ou d'envoi est `levangileduroyaume.com`, mettre `mail.levangileduroyaume.com`, ou
  `gator4218.hostgator.com` si l'application se plaint du certificat.
- [ ] **2.4 Détacher webmail, cpanel et ftp.** Dans *cPanel → Zone Editor → Manage*, faire une capture
  d'écran de toute la liste. Puis, pour `webmail`, `cpanel` et `ftp` : supprimer l'enregistrement
  `CNAME` et créer un enregistrement `A` du même nom vers `216.172.184.159`. Si un autre nom de la liste
  est un `CNAME` vers `levangileduroyaume.com`, hors `www`, faire pareil.
- [ ] **2.5 Raccourcir le délai.** Sur les lignes `levangileduroyaume.com` (type `A`) et `www`, passer le
  TTL de `14400` à `300`. Un retour en arrière prendra alors 5 minutes au lieu de 4 heures.
- [ ] **2.6 Réserver le domaine chez GitHub** (conseillé par GitHub, pour que personne d'autre ne puisse
  l'utiliser). *Photo de profil → Settings → Pages → Add a domain*, puis ajouter dans HostGator
  l'enregistrement `TXT` que GitHub affiche.
- [ ] **2.7 Lancer la vérification.** Les cinq premières lignes doivent être ✅.

---

## 3. Le jour même : compter deux heures

Fais les étapes 3.1 à 3.3 à la suite, sans pause.

- [ ] **3.1 GitHub.** Dans le dépôt : *Settings → Pages → Custom domain*, écrire
  `levangileduroyaume.com`, puis *Save*. Un message d'erreur sur le DNS est normal à ce stade.
  Dès maintenant, l'adresse `github.io` renvoie vers le domaine, donc encore vers l'ancien site.
- [ ] **3.2 HostGator, adresse principale.** Dans *Zone Editor*, remplacer l'enregistrement `A` de
  `levangileduroyaume.com` par ces quatre-là. L'ancien (`216.172.184.159`) ne doit pas rester sur
  cette ligne, sinon le certificat peut échouer.

  | Type | Nom | Valeur |
  |---|---|---|
  | `A` | `levangileduroyaume.com` | `185.199.108.153` |
  | `A` | `levangileduroyaume.com` | `185.199.109.153` |
  | `A` | `levangileduroyaume.com` | `185.199.110.153` |
  | `A` | `levangileduroyaume.com` | `185.199.111.153` |

- [ ] **3.3 HostGator, www.** Modifier le `CNAME` de `www` : `angorafoot-jojo.github.io`.
- [ ] **3.4 Ne toucher à rien d'autre** : ni `MX`, ni `mail`, ni `TXT`, ni `parole-prophetique-fm`.
- [ ] **3.5 Attendre**, en relançant la vérification de temps en temps. La ligne « Le domaine mène à
  GitHub » passe à ✅ d'abord, le HTTPS ensuite.
- [ ] **3.6 Cocher *Enforce HTTPS*** dans *Settings → Pages*, dès que la case est disponible. Si le
  certificat n'arrive pas après une heure : *Remove*, réécrire le domaine, *Save*.
- [ ] **3.7 Republier le site.** Onglet *Actions → CI — Validation & Déploiement → Run workflow*, branche
  `main`. Sans cela, la page « introuvable » s'affiche sans couleurs ni menu sur le nouveau domaine.

---

## 4. Vérifier

- [ ] `node scripts/verifier-domaine.mjs` : tout est ✅.
- [ ] **E-mails, dans les deux sens** : écrire à `nousecrire@levangileduroyaume.com` depuis une autre
  adresse, puis répondre. C'est le seul vrai test : l'outil vérifie les réglages, pas la livraison.
- [ ] Sur un téléphone : accueil, un livre, un message audio, une vidéo, la radio.
- [ ] Trois anciens liens : `/le-rocher-des-ages/`, `/category/medias/livres/`, `/contacts/`.
- [ ] Le lendemain : ajouter le domaine dans Google Search Console et lui donner
  `https://levangileduroyaume.com/sitemap.xml`.
- [ ] Une semaine plus tard, si tout va bien : remettre le TTL à `14400`.

---

## 5. Revenir en arrière

À tout moment, et sans rien perdre :

1. HostGator : remettre un seul enregistrement `A` pour `levangileduroyaume.com`, vers `216.172.184.159`,
   et le `CNAME` de `www` vers `levangileduroyaume.com`.
2. GitHub : *Settings → Pages → Custom domain → Remove*.
3. Republier le site (étape 3.7).

L'ancien site revient en 5 minutes si l'étape 2.5 a été faite, en 4 heures sinon.

---

## 6. Les anciens liens

L'ancien site compte 307 adresses, hors accueil : 266 articles, 13 pages, 11 catégories, 15 étiquettes et
2 auteurs. **Chacune mène maintenant à une page du nouveau site.** La liste est dans
`assets/data/redirections.json`, et la CI refuse une adresse qui ne mène nulle part.

- 233 mènent au même contenu : rapproché par l'identifiant, la vidéo YouTube ou le fichier audio, et par
  le titre pour les autres.
- 74 mènent à une page générale, parce que le contenu exact n'existe pas ici ou n'a pas de page à lui
  (catégories, cantiques, bandeaux d'accueil).

GitHub Pages ne sait pas faire de vraie redirection (code 301). Chaque ancienne adresse est donc une petite
page qui envoie aussitôt vers la nouvelle. Google traite ce renvoi immédiat comme une redirection
permanente.

**Ce qui n'est pas couvert** : les PDF et images ouverts directement (`/wp-content/uploads/…`) et les pages 2,
3… des catégories. Ils affichent la page « introuvable », avec le menu.

### Ce que l'ancien site a, et pas le nouveau

Relevé le 02/01/2027. À décider avant le changement, car ces contenus ne seront plus visibles :

| Vidéo, toujours publiée sur la chaîne | YouTube |
|---|---|
| Le mystère du Tabernacle, parties 3 et 4 (1 et 2 sont sur le site) | `Waktbdc9HB0`, `zZWhA8aBKvg` |
| Le mystère de Babylone : la lumière se lève pour le dévoiler | `oU8pW3vBNa4` |
| Le témoignage du combattant : l'arrosage divin, parties 1 et 2 | `-A5T4Dr2NUQ`, `Z2GKHwaAZKk` |
| L'appel de Dieu et notre responsabilité, partie 1, puis 2 et 3 | `-pcF0rBcUFw`, `fa2WYfmZSJg` |
| Le cœur de l'homme, comment avoir un cœur pur, parties 1 et 2 | `v40afqYlGg8`, `KvGigt8K5zA` |
| Comment vit une personne réellement née de nouveau, parties 1 et 2 | `-CYBVhIIJDQ`, `ELaNK67CcB4` |

Un message audio manque aussi, « Quel sort est réservé aux juifs » : son fichier n'existe plus sur Drive.

---

## 7. Autre voie, non retenue

Mettre le nouveau site **chez HostGator**, à la place de WordPress, éviterait la coupure et permettrait de vraies
redirections. Mais il faudrait confier un mot de passe HostGator à GitHub et réécrire la mise en ligne. À
revoir si GitHub Pages pose problème.
