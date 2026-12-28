#!/usr/bin/env python3
"""Allège un EPUB en réduisant ses photos à la taille d'un écran.

Le lecteur du site doit télécharger un EPUB en entier avant la première page.
Des photos prévues pour l'impression font attendre pour rien.

    python3 scripts/alleger-epub.py assets/books/1099.epub

Seules les images JPEG changent : le texte et les noms de fichiers restent
les mêmes, donc les pages enregistrées par les lecteurs aussi. Une image déjà
légère est laissée telle quelle. L'original reste dans l'historique Git.
Demande Pillow : pip3 install Pillow
"""
import io
import os
import sys
import zipfile

from PIL import Image, ImageOps

LARGEUR_MAX = 1600   # px : net sur un téléphone comme sur un grand écran
QUALITE     = 82
LEGERE      = 150_000   # octets : en dessous, on n'y touche pas


def alleger_image(octets):
    if len(octets) < LEGERE:
        return octets
    image = ImageOps.exif_transpose(Image.open(io.BytesIO(octets)))
    profil = image.info.get('icc_profile')
    image.thumbnail((LARGEUR_MAX, LARGEUR_MAX * 2), Image.LANCZOS)
    sortie = io.BytesIO()
    image.save(sortie, 'JPEG', quality=QUALITE, optimize=True, progressive=True, icc_profile=profil)
    leger = sortie.getvalue()
    return leger if len(leger) < len(octets) * 0.9 else octets


def alleger(chemin):
    provisoire = chemin + '.tmp'
    with zipfile.ZipFile(chemin) as source, zipfile.ZipFile(provisoire, 'w') as cible:
        for fiche in source.infolist():          # même ordre : `mimetype` doit rester premier
            octets = source.read(fiche)
            if fiche.filename.lower().endswith(('.jpg', '.jpeg')):
                octets = alleger_image(octets)
            cible.writestr(fiche, octets, compress_type=fiche.compress_type)
    avant, apres = os.path.getsize(chemin), os.path.getsize(provisoire)
    if apres < avant:
        os.replace(provisoire, chemin)
    else:
        os.remove(provisoire)
    print(f'{chemin} : {avant / 1e6:.1f} Mo -> {min(avant, apres) / 1e6:.1f} Mo')


if __name__ == '__main__':
    if len(sys.argv) < 2:
        sys.exit(__doc__)
    for chemin in sys.argv[1:]:
        alleger(chemin)
