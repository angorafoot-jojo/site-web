#!/usr/bin/env python3
"""Fait enregistrer les messages audio au lieu de les ouvrir dans un onglet.

Le navigateur n'enregistre un fichier venu d'un autre site que si ce site le
demande (en-tête « Content-Disposition: attachment »). Backblaze garde cette
demande avec chaque fichier : ni son site web, ni un réglage général ne
permettent de l'ajouter. Le script fait donc recopier chaque MP3 sur lui-même,
chez Backblaze, avec la demande en plus. Rien n'est téléchargé ni renvoyé,
l'adresse ne change pas et l'écoute sur le site non plus.

    python3 scripts/telechargement-audio.py           état, sans rien modifier
    python3 scripts/telechargement-audio.py --essai   crée une copie d'essai à part
    python3 scripts/telechargement-audio.py --un      traite un seul message
    python3 scripts/telechargement-audio.py --tous    traite tous ceux qui restent

Les trois dernières demandent une clé d'application Backblaze, limitée au bucket
audio-site-web (« Read and Write »). Elle se tape au clavier, n'est pas affichée
et n'est enregistrée nulle part.

À relancer après chaque ajout de message : ceux déjà faits sont laissés tels quels.
"""
import base64
import getpass
import json
import sys
import time
import urllib.error
import urllib.parse
import urllib.request
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

DONNEES = Path(__file__).resolve().parent.parent / 'assets' / 'data'
API = 'https://api.backblazeb2.com'
DEMANDE = 'attachment'
NOM_ESSAI = 'essai-telechargement.mp3'
INFO = 'x-bz-info-'


def adresses():
    """Les adresses des MP3 hébergés chez Backblaze, sans doublon."""
    liste = []
    for nom in ('audios.json', 'podcasts.json'):
        for item in json.loads((DONNEES / nom).read_text(encoding='utf-8')):
            if 'backblazeb2.com/file/' in item['src'] and item['src'] not in liste:
                liste.append(item['src'])
    return liste


def relever(url):
    """Ce que Backblaze dit du fichier, sans le télécharger."""
    requete = urllib.request.Request(url, method='HEAD')
    with urllib.request.urlopen(requete, timeout=30) as r:
        entetes = {k.lower(): v for k, v in r.headers.items()}
    return {
        'url': url,
        'id': entetes['x-bz-file-id'],
        'nom': urllib.parse.unquote(entetes['x-bz-file-name']),
        'sha1': entetes['x-bz-content-sha1'],
        'taille': int(entetes['content-length']),
        'type': entetes['content-type'],
        'infos': {k[len(INFO):]: urllib.parse.unquote(v) for k, v in entetes.items()
                  if k.startswith(INFO) and k != INFO + 'b2-content-disposition'},
        'demande': entetes.get('content-disposition', ''),
    }


def a_faire(fichier):
    return not fichier['demande'].startswith(DEMANDE)


def appeler(url, entetes, corps=None):
    """Un appel à Backblaze, repris jusqu'à 3 fois s'il est débordé."""
    donnees = json.dumps(corps).encode() if corps is not None else None
    for essai in range(3):
        try:
            requete = urllib.request.Request(url, data=donnees, headers=entetes)
            with urllib.request.urlopen(requete, timeout=120) as r:
                return json.load(r)
        except urllib.error.HTTPError as e:
            if e.code in (429, 500, 503) and essai < 2:
                time.sleep(2 * (essai + 1))
                continue
            try:
                detail = json.load(e)
            except ValueError:
                detail = {}
            sys.exit(f"Backblaze refuse ({e.code}) : {detail.get('code', '?')} "
                     f"{detail.get('message', '')}")


def connecter():
    print('Clé d\'application Backblaze (elle ne sera ni affichée ni enregistrée).')
    identifiant = input('  keyID : ').strip()
    secret = getpass.getpass('  applicationKey : ').strip()
    jeton = base64.b64encode(f'{identifiant}:{secret}'.encode()).decode()
    compte = appeler(f'{API}/b2api/v3/b2_authorize_account',
                     {'Authorization': f'Basic {jeton}'})
    return compte['apiInfo']['storageApi']['apiUrl'], compte['authorizationToken']


def recopier(session, fichier, nom):
    """Recopie le fichier chez Backblaze avec la demande, puis contrôle le résultat."""
    api, jeton = session
    appeler(f'{api}/b2api/v3/b2_copy_file', {'Authorization': jeton}, {
        'sourceFileId': fichier['id'],
        'fileName': nom,
        'metadataDirective': 'REPLACE',
        'contentType': fichier['type'],
        # REPLACE efface les informations d'origine : on les renvoie avec la demande.
        'fileInfo': {**fichier['infos'], 'b2-content-disposition': DEMANDE},
    })
    base = fichier['url'].rsplit('/', 1)[0]
    apres = relever(f'{base}/{urllib.parse.quote(nom)}')
    ecarts = [c for c in ('sha1', 'taille', 'type', 'infos') if apres[c] != fichier[c]]
    if ecarts or a_faire(apres):
        sys.exit(f"ARRÊT sur {nom} : différence sur {', '.join(ecarts) or 'la demande'}.\n"
                 "L'ancienne version est encore chez Backblaze : supprimer la nouvelle "
                 "la remet en place.")
    return apres


def main():
    choix = sys.argv[1:]
    if len(choix) > 1 or any(c not in ('--essai', '--un', '--tous') for c in choix):
        sys.exit(__doc__)

    with ThreadPoolExecutor(8) as groupe:
        fichiers = list(groupe.map(relever, adresses()))
    reste = sorted((f for f in fichiers if a_faire(f)), key=lambda f: f['taille'])
    print(f"{len(fichiers) - len(reste)} message(s) sur {len(fichiers)} s'enregistrent, "
          f"{len(reste)} s'ouvrent dans un onglet "
          f"({sum(f['taille'] for f in reste) / 1e6:.0f} Mo).")
    if not choix:
        for f in reste:
            print(f"  à faire : {f['nom']}")
        return

    if choix == ['--essai']:
        apres = recopier(connecter(), min(fichiers, key=lambda f: f['taille']), NOM_ESSAI)
        print(f"Copie d'essai prête, aucun message modifié : {apres['url']}")
        return
    if not reste:
        return

    lot = reste[:1] if choix == ['--un'] else reste
    session = connecter()
    for n, f in enumerate(lot, 1):
        recopier(session, f, f['nom'])
        print(f"  {n}/{len(lot)} fait et contrôlé : {f['nom']}", flush=True)


if __name__ == '__main__':
    main()
