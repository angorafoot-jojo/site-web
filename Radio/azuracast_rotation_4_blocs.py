#!/usr/bin/env python3
from __future__ import annotations

import argparse
import json
import os
import random
import re
import unicodedata
from dataclasses import dataclass
from datetime import datetime, timedelta, timezone
from pathlib import Path
from typing import Any

import requests


@dataclass
class Episode:
    series_name: str
    title: str
    path: str


@dataclass
class MediaItem:
    id: int
    path: str
    title: str
    length: int
    source: str


MUSIC_PLAYLIST_NAME = "001_LA_MUSIQUE"
BIBLE_PLAYLIST_NAME = "002_BIBLE AUDIO"
JINGLE_PLAYLIST_NAME = "014_Jingles"

BLOCK_PLAYLISTS = [
    "BLOC_A_SERIE_DU_JOUR",
    "BLOC_B_SERIE_DU_JOUR",
    "BLOC_C_SERIE_DU_JOUR",
    "BLOC_D_SERIE_DU_JOUR",
]

# Durée d'un créneau de bloc (grille de 4 blocs de 6h).
SLOT_SECONDS = 6 * 3600

# Créneaux plus courts que la grille de 6h, par bloc. BLOC_D s'arrête à 23h29 :
# la rotation de 23h30 reconstruisait D pendant qu'il était à l'antenne, sa file
# repartait en position 1 et diffusait le message du LENDEMAIN ~23h40 (« teaser »
# coupé net par le restart de minuit — mesuré 4 nuits/4 sur l'audit 06-25→07-01).
# De 23h30 à minuit, la playlist statique BLOC_E_LOUANGE_NUIT (louange en
# aléatoire, jamais reconstruite) prend l'antenne : plus aucun bloc n'est à
# l'antenne pendant la rotation.
BLOCK_SLOT_SECONDS = {
    "BLOC_D_SERIE_DU_JOUR": int(5.5 * 3600),
}

# Les jingles plus courts que ça sont écartés de la construction des blocs.
# Mesuré en prod (04-05/07/2026) : les fichiers de 1 à 5 s ne sont JAMAIS
# diffusés — l'AutoDJ échoue à les lancer et ressert à la place un titre déjà
# en file, souvent LE MESSAGE DE 30 MIN (rejoué 2× d'affilée à 05:59, 12:24,
# 17:34…), ce qui décale tout le bloc et ampute sa fin de 40-80 min/jour.
#
# ATTENTION — ce seuil porte sur la durée DÉCLARÉE du fichier, alors que
# l'AutoDJ échoue sur la durée RÉELLE À L'ANTENNE. Un jingle non normalisé
# garde le crossfade station (2 s de chaque côté) et perd ~4 s : un fichier
# de 9 s n'en dure plus que 5 et saute malgré ce garde-fou. C'est ce qui a
# fait sauter 220 jingles en août 2026 (80,3 % de diffusion seulement) alors
# qu'aucun ne descendait sous 9 s déclarées.
# → la durée seule ne suffit pas : les fondus doivent être à 0.
#   C'est le rôle de set_jingle_fades.py / workflow radio-jingle-fades.yml.
# Seuil réellement fiable, fondus à 0 : 9 s (voir RELIABLE_JINGLE_SECONDS).
MIN_JINGLE_SECONDS = 6

# Même garde-fou pour le pool musique : la bibliothèque 001_LA_MUSIQUE peut
# contenir des jingles catalogués par erreur comme cantiques (ex. fichiers
# jingle_-_*.mp3 de 5-7 s importés avec « Cantiques du royaume »). Un slot
# musique de quelques secondes ne sert à rien à l'antenne et subit le même
# échec AutoDJ que les jingles courts. Ne s'applique PAS à la Bible
# (Psaumes 117 = 16 s est un chapitre légitime).
MIN_MUSIC_SECONDS = 60

# Le redémarrage AutoDJ relance le bloc à l'antenne depuis son début.
# Utile dans les premières minutes d'un créneau (le bloc repart proprement
# sur le nouveau contenu), destructeur en plein milieu (coupe le message en
# cours). Les crons GitHub Actions pouvant tourner avec des heures de
# retard, on ne redémarre que si on est au début d'un créneau ; sinon le
# changement de bloc suivant applique le nouveau contenu naturellement.
# NB: dépend du fuseau de la station = UTC (vérifié, et validé chaque midi).
RESTART_GRACE_MINUTES = 30

# La rotation tourne à 23h30 UTC pour que le bloc A démarre sur le message à
# 00h00. Le contenu construit le soir (≥ cette heure UTC) est donc destiné à la
# diffusion du LENDEMAIN. On estampille / déduplique le state sur ce JOUR DE
# DIFFUSION (et non le jour d'exécution) — voir compute_broadcast_date().
EVENING_PREP_HOUR_UTC = 22

# Les cibles bible/louange ci-dessous totalisent 6h SANS le message du jour.
# Elles sont réduites à chaque run au prorata de la durée réelle du message
# pour que message + bible + louange ≈ 6h. Voir scale_cycle_plan().
CYCLE_PLAN = [
    ("jingle", "avant_message"),
    ("message", None),
    ("jingle", "avant_bible"),
    ("bible", 60 * 60),
    ("jingle", "avant_louange"),
    ("music", 60 * 60),
    ("jingle", "avant_bible"),
    ("bible", 30 * 60),
    ("jingle", "avant_louange"),
    ("music", 60 * 60),
    ("jingle", "avant_bible"),
    ("bible", 45 * 60),
    ("jingle", "avant_louange"),
    ("music", 60 * 60),
    ("jingle", "avant_bible"),
    ("bible", 20 * 60),
    ("jingle", "avant_louange"),
    ("music", 25 * 60),
]


def load_json(path: Path) -> dict[str, Any]:
    if not path.exists():
        raise FileNotFoundError(f"Fichier introuvable: {path}")
    return json.loads(path.read_text(encoding="utf-8"))


def save_json(path: Path, data: dict[str, Any]) -> None:
    path.write_text(json.dumps(data, indent=2, ensure_ascii=False), encoding="utf-8")


def flatten_episodes(config: dict[str, Any]) -> list[Episode]:
    episodes = []
    for serie in config["series"]:
        for ep in serie["episodes"]:
            episodes.append(Episode(serie["name"], ep["title"], ep["path"]))
    if not episodes:
        raise ValueError("Aucun épisode dans la configuration.")
    return episodes


def request_api(method: str, url: str, api_key: str, timeout: int = 30, **kwargs: Any) -> requests.Response:
    headers = kwargs.pop("headers", {})
    headers["Authorization"] = f"Bearer {api_key}"
    headers["X-API-Key"] = api_key
    return requests.request(method, url, headers=headers, timeout=timeout, **kwargs)


def parse_json_or_explain(response: requests.Response) -> Any:
    try:
        return response.json()
    except Exception:
        raise RuntimeError(
            "AzuraCast n'a pas retourné du JSON.\n"
            f"Status HTTP: {response.status_code}\n"
            f"Content-Type: {response.headers.get('content-type')}\n"
            f"Réponse début:\n{response.text[:800]}"
        )


def seconds_to_hms(seconds: int) -> str:
    seconds = int(seconds)
    h = seconds // 3600
    m = (seconds % 3600) // 60
    s = seconds % 60
    return f"{h}h{m:02d}m{s:02d}s" if h else f"{m}m{s:02d}s"


def extract_rows(data: Any) -> list[dict[str, Any]]:
    if isinstance(data, list):
        return data
    if isinstance(data, dict):
        return data.get("rows") or data.get("items") or data.get("results") or []
    return []


def find_playlist(base_url: str, station_id: int, api_key: str, name: str) -> dict[str, Any]:
    url = f"{base_url.rstrip('/')}/api/station/{station_id}/playlists"
    response = request_api("GET", url, api_key)
    if not response.ok:
        raise RuntimeError(f"Impossible de lister les playlists. Status={response.status_code}\n{response.text[:800]}")
    playlists = parse_json_or_explain(response)
    for playlist in playlists:
        if playlist.get("name") == name:
            return playlist
    available = [p.get("name") for p in playlists]
    raise RuntimeError(f"Playlist cible introuvable: {name}. Disponibles: {available}")


def get_playlist_files(base_url: str, station_id: int, api_key: str, playlist_id: int,
                       source_name: str, allow_empty: bool = False) -> list[MediaItem]:
    """Fichiers utilisables d'une playlist (filtrage côté client obligatoire :
    l'API `GET /files?playlist=X` ignore le paramètre et renvoie toute la
    médiathèque — voir README §5).

    Une bibliothèque source vide est une anomalie qui doit arrêter la rotation
    (Bible ou jingles introuvables = antenne cassée), d'où l'exception par
    défaut. `allow_empty=True` pour les playlists qu'on est en train de
    remplir, où « vide » est un état de départ normal.
    """
    url = f"{base_url.rstrip('/')}/api/station/{station_id}/files"
    response = request_api("GET", url, api_key, timeout=180, params={"playlist": playlist_id})
    if not response.ok:
        raise RuntimeError(f"Impossible de lister les fichiers playlist={playlist_id}. Status={response.status_code}\n{response.text[:800]}")
    rows = extract_rows(parse_json_or_explain(response))

    items = []
    for row in rows:
        playlists = row.get("playlists", [])
        if not any(p.get("id") == playlist_id for p in playlists):
            continue
        path = row.get("path")
        length = int(row.get("length") or 0)
        if not path or length <= 0:
            continue
        items.append(MediaItem(
            id=int(row["id"]),
            path=path,
            title=row.get("title") or row.get("text") or path,
            length=length,
            source=source_name,
        ))

    if not items and not allow_empty:
        raise RuntimeError(f"Aucun fichier utilisable trouvé pour playlist_id={playlist_id} ({source_name}).")
    return items


def clear_playlist_contents(base_url: str, station_id: int, playlist_id: int, api_key: str, dry_run: bool) -> int:
    url = f"{base_url.rstrip('/')}/api/station/{station_id}/files"
    # rowsPerPage=500 pour récupérer tous les fichiers (défaut AzuraCast ~50 → clear incomplet)
    response = request_api("GET", url, api_key, timeout=120, params={"playlist": playlist_id, "rowsPerPage": 500})
    if not response.ok:
        raise RuntimeError(f"Impossible de lister les fichiers. Status={response.status_code}\n{response.text[:800]}")

    all_files = extract_rows(parse_json_or_explain(response))
    files_in_playlist = [
        f for f in all_files
        if any(p.get("id") == playlist_id for p in f.get("playlists", []))
    ]

    count = len(files_in_playlist)
    print(f"Nettoyage playlist ID {playlist_id}: {count} fichier(s) à retirer.")

    if dry_run:
        return count

    for f in files_in_playlist:
        file_id = f["id"]
        remaining_playlists = [p["id"] for p in f.get("playlists", []) if p["id"] != playlist_id]
        update_url = f"{base_url.rstrip('/')}/api/station/{station_id}/file/{file_id}"
        resp = request_api("PUT", update_url, api_key, json={"playlists": remaining_playlists})
        if not resp.ok:
            raise RuntimeError(f"Impossible de retirer le fichier {file_id}. Status={resp.status_code}\n{resp.text[:400]}")

    print(f"Playlist ID {playlist_id} vidée.")
    return count


def filter_short_items(
    items: list[MediaItem],
    min_seconds: int = MIN_JINGLE_SECONDS,
) -> tuple[list[MediaItem], list[MediaItem]]:
    """Écarte les fichiers trop courts pour être diffusables (voir
    MIN_JINGLE_SECONDS et MIN_MUSIC_SECONDS). Retourne (gardés, écartés)."""
    kept = [j for j in items if j.length >= min_seconds]
    rejected = [j for j in items if j.length < min_seconds]
    return kept, rejected


# Alias historique (tests et scripts existants).
filter_short_jingles = filter_short_items


def categorize_jingles(
    all_jingles: list[MediaItem],
    config_categories: dict[str, list[str]],
) -> dict[str, list[MediaItem]]:
    """Répartit les jingles en catégories selon les chemins définis dans la config."""
    path_to_item = {item.path: item for item in all_jingles}
    categorized: dict[str, list[MediaItem]] = {}

    categorized_paths: set[str] = set()
    missing: list[tuple[str, str]] = []
    for cat, paths in config_categories.items():
        items = []
        for path in paths:
            item = path_to_item.get(path)
            if item is None:
                # Un chemin configuré introuvable dans le pool était jusqu'ici
                # ignoré en silence : le bloc se rabattait sur un jingle d'une
                # autre catégorie sans que rien ne le signale (fichier renommé,
                # supprimé, sorti de la playlist 014_Jingles, ou écarté par
                # MIN_JINGLE_SECONDS). On le rend visible dans le log du run.
                missing.append((cat, path))
                continue
            items.append(item)
        categorized[cat] = items
        categorized_paths.update(item.path for item in items)

    uncategorized = [j for j in all_jingles if j.path not in categorized_paths]
    if uncategorized:
        categorized.setdefault("transition", []).extend(uncategorized)

    total = sum(len(v) for v in categorized.values())
    for cat, items in categorized.items():
        empty = "  ⚠️ VIDE — repli sur 'transition'" if not items else ""
        print(f"  Catégorie jingle '{cat}': {len(items)} fichier(s){empty}")
    for cat, path in missing:
        print(f"  AVERTISSEMENT: chemin de config absent du pool jingles "
              f"(renommé, supprimé, hors playlist ou écarté trop court) — "
              f"catégorie '{cat}' : {path}")
    if not total:
        raise RuntimeError("Aucun jingle trouvé dans aucune catégorie.")
    return categorized


def pick_jingle_from_category(
    category: str,
    jingle_categories: dict[str, list[MediaItem]],
    used_jingles: set[str],
    previous_path: str | None,
) -> MediaItem:
    """Sélectionne un jingle dans la catégorie demandée, avec fallback sur 'transition' puis tout."""
    fallback_order = [category, "transition"] + [k for k in jingle_categories if k not in (category, "transition")]

    for cat in fallback_order:
        pool = jingle_categories.get(cat, [])[:]
        random.shuffle(pool)
        for item in pool:
            if item.path != previous_path and item.path not in used_jingles:
                used_jingles.add(item.path)
                return item

    # Dernière chance : ignorer used_jingles, juste éviter le précédent
    for cat in fallback_order:
        pool = jingle_categories.get(cat, [])[:]
        random.shuffle(pool)
        for item in pool:
            if item.path != previous_path:
                used_jingles.add(item.path)
                return item

    all_items = [j for lst in jingle_categories.values() for j in lst]
    if not all_items:
        raise RuntimeError("Aucun jingle disponible.")
    item = all_items[0]
    used_jingles.add(item.path)
    return item


def extract_book_chapter(title: str, path: str) -> tuple[str, int]:
    """
    Extrait le nom du livre et le numéro de chapitre depuis le titre ou le chemin.

    Formats supportés :
      - "Lévitique 21" / "Esther 5"   → ("Lévitique", 21)
      - "2 Chroniques 24"              → ("2 Chroniques", 24)
      - "Bible_fr_06_joshua_016"       → ("Joshua", 16)
      - "Bible_fr_01_gen_008"          → ("Gen", 8)
      - "Matthieu" / "1 Corinthiens"  → ("Matthieu", 0)  / ("1 Corinthiens", 0)
    """
    # Normaliser en NFC pour éviter les doublons NFD/NFC (titres macOS vs AzuraCast).
    t = unicodedata.normalize("NFC", title.strip())

    # Format 1 : titre se termine par un espace + entier (ex. "Lévitique 21")
    m = re.match(r'^(.+?)\s+(\d+)$', t)
    if m:
        return m.group(1).strip(), int(m.group(2))

    # Format 2 : chemin/titre type "Bible_fr_06_bookname_NNN"
    base = path.split('/')[-1].replace('.mp3', '').lower()
    m2 = re.match(r'bible_fr_\d+_(.+?)_(\d+)$', base)
    if m2:
        book = m2.group(1).replace('_', ' ').title()
        return book, int(m2.group(2))
    # Même pattern mais dans le titre (le titre IS le nom du fichier)
    m3 = re.match(r'bible_fr_\d+_(.+?)_(\d+)$', t.lower().replace(' ', '_'))
    if m3:
        book = m3.group(1).replace('_', ' ').title()
        return book, int(m3.group(2))

    # Format 3 : livre entier, pas de numéro → chapitre 0
    return t, 0


def group_bible_by_book(bible_files: list[MediaItem]) -> dict[str, list[MediaItem]]:
    """
    Regroupe les fichiers Bible par livre et les trie par numéro de chapitre.
    Retourne {nom_livre: [MediaItem_ch1, MediaItem_ch2, ...]}.
    """
    buckets: dict[str, list[tuple[int, MediaItem]]] = {}
    for item in bible_files:
        book, chapter = extract_book_chapter(item.title, item.path)
        buckets.setdefault(book, []).append((chapter, item))

    return {
        book: [item for _, item in sorted(chapters, key=lambda x: x[0])]
        for book, chapters in buckets.items()
    }


def pick_bible_sequential(
    bible_books: dict[str, list[MediaItem]],
    target_seconds: int,
    used_books_cycle: set[str],
    bible_progress: dict[str, int],
    message_path: str = "",
) -> tuple[list[MediaItem], int, str]:
    """
    Choisit un livre Bible non encore utilisé ce cycle, reprend là où on
    s'était arrêté (bible_progress[livre] = index du prochain fichier à lire),
    lit les chapitres dans l'ordre jusqu'à la durée cible, puis enchaîne avec
    un autre livre si nécessaire.

    `used_books_cycle` est partagé sur toute la journée (les 4 blocs) : on y
    inscrit TOUS les livres réellement lus (pas seulement le premier du slot),
    pour ne rejouer un livre qu'une fois la bibliothèque entièrement parcourue.

    Met à jour bible_progress ET used_books_cycle en place.
    Retourne (fichiers_sélectionnés, durée_totale, nom_du_premier_livre).
    """
    preferred = [b for b in bible_books if b not in used_books_cycle]
    others    = [b for b in bible_books if b in used_books_cycle]
    random.shuffle(preferred)
    random.shuffle(others)
    book_order = preferred + others

    selected: list[MediaItem] = []
    total = 0
    first_book: str | None = None

    for book_name in book_order:
        chapters = bible_books[book_name]
        next_idx = bible_progress.get(book_name, 0)

        # Si on a déjà tout lu, on repart du début
        if next_idx >= len(chapters):
            next_idx = 0

        reading_slice = chapters[next_idx:]

        for local_i, item in enumerate(reading_slice):
            if item.path == message_path:
                continue  # Ne jamais inclure le message du jour dans la Bible
            selected.append(item)
            total += item.length
            used_books_cycle.add(book_name)  # marquer CHAQUE livre lu, pas que le 1er
            if first_book is None:
                first_book = book_name

            # Prochain index après ce fichier
            new_idx = next_idx + local_i + 1
            if new_idx >= len(chapters):
                new_idx = 0  # Livre terminé → repartira du début la prochaine fois
                print(f"  ✅ Livre '{book_name}' terminé — progression remise à zéro")
            bible_progress[book_name] = new_idx

            if total >= target_seconds:
                return selected, total, first_book

        # Livre épuisé avant d'atteindre la cible → on enchaîne avec un autre

    # Fallback extrême : bibliothèque insuffisante
    if total < target_seconds:
        print(f"AVERTISSEMENT: Bible insuffisante: {seconds_to_hms(total)} / {seconds_to_hms(target_seconds)}")

    return selected, total, first_book or "inconnue"


def pick_until_duration(
    files: list[MediaItem],
    target_seconds: int,
    source_name: str,
    avoid_paths: set[str] | None = None,
):
    avoid_paths = avoid_paths or set()
    selected = []
    selected_paths = set()
    total = 0
    repeated_count = 0

    candidates = files[:]
    random.shuffle(candidates)

    for item in candidates:
        if item.path in selected_paths or item.path in avoid_paths:
            continue
        selected.append(item)
        selected_paths.add(item.path)
        total += item.length
        if total >= target_seconds:
            return selected, total, repeated_count

    candidates = files[:]
    random.shuffle(candidates)

    for item in candidates:
        # 2e passage : autorise les répétitions globales (avoid_paths) mais pas les doublons
        # dans ce même appel (selected_paths) ni les répétitions dans le même cycle (avoid_paths)
        if item.path in selected_paths or item.path in avoid_paths:
            continue
        selected.append(item)
        selected_paths.add(item.path)
        total += item.length
        repeated_count += 1
        if total >= target_seconds:
            break

    # 3e passage (dernier recours) : si toujours sous la cible, autorise toutes les répétitions
    if total < target_seconds:
        candidates = files[:]
        random.shuffle(candidates)
        for item in candidates:
            if item.path in selected_paths:
                continue
            selected.append(item)
            selected_paths.add(item.path)
            total += item.length
            repeated_count += 1
            if total >= target_seconds:
                break

    if total < target_seconds:
        print(f"AVERTISSEMENT: bloc {source_name} sous la cible: {seconds_to_hms(total)} / {seconds_to_hms(target_seconds)}")

    return selected, total, repeated_count


def get_media_length(base_url: str, station_id: int, api_key: str, path: str) -> int:
    """Durée en secondes d'un fichier de la médiathèque, 0 si introuvable.

    La comparaison de chemins est normalisée en NFC : un accent encodé en NFD
    (macOS) d'un côté et NFC de l'autre représente le même caractère mais des
    octets différents — sans ça, un message à chemin accentué renvoyait 0
    (durée « inconnue ») et les blocs n'étaient plus redimensionnés (> 6 h).
    """
    target = unicodedata.normalize("NFC", path)
    url = f"{base_url.rstrip('/')}/api/station/{station_id}/files"
    response = request_api("GET", url, api_key, timeout=300)
    if not response.ok:
        return 0
    for f in parse_json_or_explain(response):
        if unicodedata.normalize("NFC", f.get("path") or "") == target:
            return int(f.get("length") or 0)
    return 0


def scale_cycle_plan(message_seconds: int, slot_seconds: int = SLOT_SECONDS) -> list[tuple[str, Any]]:
    """Réduit les cibles bible/louange au prorata pour que le bloc complet
    (message inclus) totalise ~slot_seconds. Sans durée connue du message,
    le plan original est conservé (comportement historique)."""
    if message_seconds <= 0:
        print("AVERTISSEMENT: durée du message inconnue — cibles non ajustées (bloc > 6h).")
        return CYCLE_PLAN

    base_total = sum(p for t, p in CYCLE_PLAN if t in ("bible", "music"))
    available = slot_seconds - message_seconds
    if available < 30 * 60:
        raise RuntimeError(
            f"Message trop long ({seconds_to_hms(message_seconds)}) pour un créneau "
            f"de {seconds_to_hms(slot_seconds)} : moins de 30 min restantes."
        )

    factor = available / base_total
    scaled = [
        (t, int(p * factor)) if t in ("bible", "music") else (t, p)
        for t, p in CYCLE_PLAN
    ]
    scaled_total = sum(p for t, p in scaled if t in ("bible", "music"))
    print(
        f"Cibles ajustées au message ({seconds_to_hms(message_seconds)}) : "
        f"facteur {factor:.2f}, bible+louange {seconds_to_hms(scaled_total)}, "
        f"total visé {seconds_to_hms(message_seconds + scaled_total)} / créneau {seconds_to_hms(slot_seconds)}"
    )
    return scaled


def build_full_cycle(
    block_name: str,
    message: Episode,
    music_files: list[MediaItem],
    bible_books: dict[str, list[MediaItem]],
    jingle_categories: dict[str, list[MediaItem]],
    used_music_global: set[str],
    bible_progress: dict[str, int],
    used_bible_books_global: set[str] | None = None,
    cycle_plan: list[tuple[str, Any]] = CYCLE_PLAN,
):
    playlist_paths = []
    debug_blocks = []
    # Liste explicite et ordonnée de chaque titre du bloc (pour l'instantané de
    # plan lu ensuite par playback_report.py : section « réel vs prévu »).
    plan_items: list[dict[str, Any]] = []
    used_music_cycle = set()
    # Livres Bible déjà lus AUJOURD'HUI (partagé sur les 4 blocs via main).
    # None → set local (usage en test/un seul bloc).
    if used_bible_books_global is None:
        used_bible_books_global = set()
    used_jingles_cycle = set()
    previous_jingle = None
    total_duration_without_message = 0

    for block_type, param in cycle_plan:
        if block_type == "message":
            playlist_paths.append(message.path)
            debug_blocks.append({
                "type": "message",
                "title": message.title,
                "path": message.path,
                "duration": "inconnue dans config",
                "files": 1,
            })
            plan_items.append({"type": "message", "title": message.title, "duration_seconds": None})
            continue

        if block_type == "jingle":
            jingle_category = param  # "avant_message", "avant_bible" ou "avant_louange"
            item = pick_jingle_from_category(jingle_category, jingle_categories, used_jingles_cycle, previous_jingle)
            previous_jingle = item.path
            playlist_paths.append(item.path)
            total_duration_without_message += item.length
            debug_blocks.append({
                "type": "jingle",
                "category": jingle_category,
                "title": item.title,
                "path": item.path,
                "duration_seconds": item.length,
                "duration": seconds_to_hms(item.length),
                "files": 1,
            })
            plan_items.append({"type": "jingle", "title": item.title,
                               "duration_seconds": item.length, "category": jingle_category})
            continue

        if block_type == "bible":
            target_seconds = param
            selected, duration, starting_book = pick_bible_sequential(
                bible_books, target_seconds, used_bible_books_global,
                bible_progress, message.path,
            )
            for item in selected:
                playlist_paths.append(item.path)
                book, chapter = extract_book_chapter(item.title, item.path)
                plan_items.append({"type": "bible", "title": item.title,
                                   "duration_seconds": item.length,
                                   "book": book, "chapter": chapter})
            # (pick_bible_sequential a déjà inscrit tous les livres lus dans le set global)
            total_duration_without_message += duration
            books_in_slot = list(dict.fromkeys(
                extract_book_chapter(i.title, i.path)[0] for i in selected
            ))
            debug_blocks.append({
                "type": "bible",
                "target": seconds_to_hms(target_seconds),
                "duration_seconds": duration,
                "duration": seconds_to_hms(duration),
                "files": len(selected),
                "starting_book": starting_book,
                "books_in_slot": books_in_slot,
            })
            continue

        if block_type == "music":
            target_seconds = param
            avoid = used_music_global | used_music_cycle | {message.path}
            selected, duration, repeats = pick_until_duration(music_files, target_seconds, "music", avoid)
            for item in selected:
                playlist_paths.append(item.path)
                used_music_cycle.add(item.path)
                used_music_global.add(item.path)
                plan_items.append({"type": "music", "title": item.title,
                                   "duration_seconds": item.length})
            total_duration_without_message += duration
            debug_blocks.append({
                "type": "music",
                "target": seconds_to_hms(target_seconds),
                "duration_seconds": duration,
                "duration": seconds_to_hms(duration),
                "files": len(selected),
                "repetitions_in_block": 0,
                "repetitions_global": repeats,
            })
            continue

        raise ValueError(f"Type de bloc inconnu: {block_type}")

    debug = {
        "block_name": block_name,
        "message_series": message.series_name,
        "message_title": message.title,
        "message_path": message.path,
        "known_duration_without_message_seconds": total_duration_without_message,
        "known_duration_without_message": seconds_to_hms(total_duration_without_message),
        "total_files": len(playlist_paths),
        "blocks": debug_blocks,
        "items": plan_items,
    }
    return playlist_paths, debug


def print_debug_summary(debug: dict[str, Any]) -> None:
    print(f"\n========== RÉSUMÉ {debug['block_name']} ==========")
    print(f"Message: {debug['message_series']} — {debug['message_title']}")
    print(f"Durée connue hors message: {debug['known_duration_without_message']}")
    print(f"Nombre total fichiers: {debug['total_files']}")
    print("-------------------------------------")
    for idx, block in enumerate(debug["blocks"], start=1):
        if block["type"] == "message":
            print(f"{idx:02d}. MESSAGE | {block['title']} | durée {block['duration']}")
        elif block["type"] == "jingle":
            print(f"{idx:02d}. JINGLE  | {block['duration']} | {block['title']}")
        else:
            print(
                f"{idx:02d}. {block['type'].upper():7s} | cible {block['target']} | réel {block['duration']} "
                f"| fichiers {block['files']} | répétitions globales {block.get('repetitions_global', 0)}"
            )
    print("=====================================\n")


def reorder_playlist(base_url: str, station_id: int, playlist_id: int, api_key: str, m3u_paths: list[str], dry_run: bool) -> bool:
    """Réordonne la playlist selon l'ordre exact du M3U après import.
    Nécessaire car l'import M3U d'AzuraCast ne préserve pas l'ordre des fichiers.
    """
    if dry_run:
        print("[DRY-RUN] Reorder ignoré.")
        return True

    from collections import defaultdict

    # 1. Récupère tous les items SPM avec leur spm_id et media_id
    order_url = f"{base_url.rstrip('/')}/api/station/{station_id}/playlist/{playlist_id}/order"
    r = request_api("GET", order_url, api_key, timeout=30)
    if not r.ok:
        print(f"AVERTISSEMENT: Impossible de lire l'ordre de la playlist. Status={r.status_code}")
        return False
    spm_items = r.json()
    if not isinstance(spm_items, list):
        print("AVERTISSEMENT: Format inattendu de /order.")
        return False

    # 2. Récupère le chemin de chaque fichier dans la playlist
    files_url = f"{base_url.rstrip('/')}/api/station/{station_id}/files"
    r2 = request_api("GET", files_url, api_key, timeout=180,
                     params={"playlist": playlist_id, "rowsPerPage": 500})
    if not r2.ok:
        print(f"AVERTISSEMENT: Impossible de lister les fichiers pour reorder. Status={r2.status_code}")
        return False
    all_files = extract_rows(parse_json_or_explain(r2))
    media_path = {
        int(f["id"]): f["path"]
        for f in all_files
        if any(p.get("id") == playlist_id for p in f.get("playlists", []))
    }

    # 3. Groupe les spm_id disponibles par media_id (gère les doublons)
    spm_by_media: dict[int, list[int]] = defaultdict(list)
    for item in spm_items:
        spm_by_media[int(item["media_id"])].append(int(item["id"]))

    # 4. path → media_id
    path_to_media = {v: k for k, v in media_path.items()}

    # 5. Construit la liste ordonnée des spm_id en suivant l'ordre du M3U
    used_spm: set[int] = set()
    ordered_ids: list[int] = []
    missing = 0
    for path in m3u_paths:
        media_id = path_to_media.get(path)
        if media_id is None:
            missing += 1
            continue
        available = [s for s in spm_by_media.get(media_id, []) if s not in used_spm]
        if available:
            used_spm.add(available[0])
            ordered_ids.append(available[0])

    if missing:
        print(f"  AVERTISSEMENT reorder: {missing} chemin(s) M3U introuvable(s) dans la playlist.")

    # 6. Envoie le nouvel ordre à AzuraCast.
    # Format attendu par PutOrderAction (0.17.2) : {"order": {spm_id: poids}}
    order_payload = {"order": {str(spm_id): i + 1 for i, spm_id in enumerate(ordered_ids)}}
    r3 = request_api("PUT", order_url, api_key, json=order_payload, timeout=60)
    if r3.ok:
        print(f"  Reorder OK — {len(ordered_ids)} fichiers réordonnés.")
    else:
        print(f"  AVERTISSEMENT reorder échoué: {r3.status_code} — {r3.text[:200]}")
    return r3.ok


def import_playlist_paths(base_url: str, station_id: int, playlist_id: int, api_key: str, paths: list[str], dry_run: bool) -> int:
    url = f"{base_url.rstrip('/')}/api/station/{station_id}/playlist/{playlist_id}/import"
    m3u_content = "\n".join(paths).strip() + "\n"

    if dry_run:
        print("[DRY-RUN] Import du bloc")
        print("Nombre de chemins:", len(paths))
        print("Aperçu M3U:")
        print("\n".join(paths[:12]))
        if len(paths) > 12:
            print(f"... + {len(paths) - 12} autres")
        return len(paths)

    files = {"playlist_file": ("bloc_serie_du_jour.m3u", m3u_content.encode("utf-8"), "audio/x-mpegurl")}
    response = request_api("POST", url, api_key, files=files)

    if not response.ok:
        raise RuntimeError(f"Import échoué. Status={response.status_code}\n{response.text[:1500]}")

    result = parse_json_or_explain(response)
    import_results = result.get("import_results", []) if isinstance(result, dict) else []
    matched = sum(1 for item in import_results if item.get("match"))
    expected = len(paths)
    print(f"Import: {matched} fichier(s) trouvé(s) sur {expected} attendu(s).")

    if matched != expected:
        missing = [item.get("path", "?") for item in import_results if not item.get("match")]
        raise RuntimeError(
            f"ERREUR: attendu {expected}, obtenu {matched}.\n"
            f"Fichiers introuvables aperçu:\n" + "\n".join(missing[:20])
        )

    return matched


def compute_broadcast_date(now: datetime) -> str:
    """Jour de diffusion (UTC, ISO) que cette exécution prépare.

    La rotation tourne à 23h30 UTC pour que le bloc A démarre sur le message à
    00h00. Le contenu construit le soir (heure UTC ≥ EVENING_PREP_HOUR_UTC) est
    donc destiné au LENDEMAIN ; un run du matin (ou juste après minuit) vise le
    jour courant. On estampille `last_run_date` sur ce jour de diffusion plutôt
    que sur le jour d'exécution, ce qui :
      1. supprime la collision de bascule (un run du matin et un run du soir le
         même jour UTC visent des jours différents → aucun saut de garde-fou) ;
      2. aligne `last_run_date` sur la date d'antenne réelle, cohérent avec les
         rapports de diffusion et le contrôle de fraîcheur (validate_paths.py).
    """
    day = now.date()
    if now.hour >= EVENING_PREP_HOUR_UTC:
        day += timedelta(days=1)
    return day.isoformat()


def secours_perime(now: datetime, last_run_date: str | None) -> bool:
    """Vrai si ce run de secours arrive pour une rotation déjà faite.

    Le cron GitHub de 23h30 peut arriver presque un jour plus tard : 22 h 43 de
    retard le 03/12/2026. Il est alors 22h13, `compute_broadcast_date` vise déjà
    le lendemain, et le garde-fou `last_run_date` ne reconnaît pas la rotation
    de la veille. Ce jour-là, le secours a fait la rotation suivante 77 min trop
    tôt et ouvert une alerte accusant cron-job.org, qui avait répondu.

    Un run de secours appartient au dernier 23h30 passé, quel que soit son
    retard. Si la journée préparée par ce créneau est déjà prête, il n'a rien à
    faire. Sinon la rotation a vraiment manqué : il continue normalement.
    """
    creneau = now.replace(hour=23, minute=30, second=0, microsecond=0)
    if now < creneau:
        creneau -= timedelta(days=1)
    return last_run_date == (creneau.date() + timedelta(days=1)).isoformat()


# Fenêtres horaires UTC des 4 blocs (cohérentes avec les schedule_items AzuraCast :
# A 00:00-06:00, B 06:00-12:00, C 12:00-18:00, D 18:00-24:00).
# BLOC_D s'arrête à 23h30 : BLOC_E_LOUANGE_NUIT (statique, hors rotation)
# couvre 23h30-minuit pendant que la rotation reconstruit les 4 blocs.
BLOCK_WINDOWS = ["00:00-06:00", "06:00-12:00", "12:00-18:00", "18:00-23:30"]


def write_daily_plan(plans_dir: Path, broadcast_date: str, message: Episode,
                     message_seconds: int, all_debug: dict[str, Any]) -> None:
    """Archive l'ordre explicite complet de la journée dans plan_<date>.json.

    Lu ensuite par playback_report.py pour la section « réel vs prévu ».
    Échec non bloquant : ne doit jamais interrompre la rotation.
    """
    try:
        blocks = []
        for idx, block in enumerate(all_debug.get("blocks", [])):
            items = block.get("items", [])
            # La durée du message n'est pas connue dans build_full_cycle (l'Episode
            # n'a pas de champ length) mais l'est dans main() via get_media_length :
            # on la renseigne ici pour que le plan la porte aussi par item.
            if message_seconds:
                for it in items:
                    if it.get("type") == "message" and not it.get("duration_seconds"):
                        it["duration_seconds"] = message_seconds
            blocks.append({
                "block_name": block.get("block_name"),
                "window": BLOCK_WINDOWS[idx] if idx < len(BLOCK_WINDOWS) else "",
                "items": items,
            })
        plan = {
            "date": broadcast_date,
            "generated_at": datetime.now(timezone.utc).isoformat(),
            "message": {
                "series": message.series_name,
                "title": message.title,
                "duration_seconds": message_seconds or None,
            },
            "blocks": blocks,
        }
        plans_dir.mkdir(parents=True, exist_ok=True)
        out = plans_dir / f"plan_{broadcast_date}.json"
        out.write_text(json.dumps(plan, indent=2, ensure_ascii=False), encoding="utf-8")
        print(f"Plan du jour archivé: {out}")
    except Exception as exc:  # noqa: BLE001 — best-effort, ne bloque pas la rotation
        print(f"AVERTISSEMENT: archivage du plan échoué (non bloquant): {exc}")


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--config", default="azuracast_rotation_config_option_a.example.json")
    parser.add_argument("--state", default="azuracast_rotation_state.json")
    parser.add_argument("--debug-output", default="azuracast_4_blocs_debug.json")
    parser.add_argument("--plans-dir", default="Radio/plans",
                        help="dossier où archiver le plan ordonné du jour (réel vs prévu)")
    parser.add_argument("--dry-run", action="store_true")
    parser.add_argument("--force-advance", action="store_true")
    parser.add_argument("--force-restart", action="store_true",
                        help="redémarre l'AutoDJ même en plein milieu d'un créneau")
    parser.add_argument("--secours", action="store_true",
                        help="run du cron GitHub de secours : ne rien faire si la "
                             "rotation du dernier 23h30 a déjà eu lieu")
    args = parser.parse_args()

    config = load_json(Path(args.config))
    state_path = Path(args.state)

    base_url = os.getenv("AZURACAST_BASE_URL") or config.get("azuracast_base_url")
    api_key = os.getenv("AZURACAST_API_KEY") or config.get("azuracast_api_key")
    station_id = int(config.get("station_id", 1))

    if not base_url:
        raise RuntimeError("azuracast_base_url manquant.")
    if not api_key or api_key == "REMPLACE_MOI":
        raise RuntimeError("Clé API manquante. Mets AZURACAST_API_KEY ou modifie le fichier config.")

    episodes = flatten_episodes(config)
    # Jour de DIFFUSION préparé par ce run (UTC explicite : la station est en UTC
    # et le cron tourne en UTC). Run du soir → diffusion du lendemain. Voir
    # compute_broadcast_date() pour le pourquoi (anti-collision + cohérence dates).
    broadcast_date = compute_broadcast_date(datetime.now(timezone.utc))

    if state_path.exists():
        state = load_json(state_path)
    else:
        state = {"episode_index": 0, "last_run_date": None}

    current_index = int(state.get("episode_index", 0))

    if args.secours and secours_perime(datetime.now(timezone.utc),
                                       state.get("last_run_date")):
        print(f"Secours sans objet : la journée du {state['last_run_date']} est déjà prête.")
        return

    if state.get("last_run_date") == broadcast_date and not args.force_advance:
        ep = episodes[current_index]
        print(f"Déjà préparé pour la diffusion du {broadcast_date}.")
        print(f"Épisode actif: {ep.series_name} — {ep.title}")
        return

    next_index = current_index if state.get("last_run_date") is None else (current_index + 1) % len(episodes)
    ep = episodes[next_index]

    print("Épisode du jour pour les 4 blocs:")
    print(f"  Série: {ep.series_name}")
    print(f"  Titre: {ep.title}")
    print(f"  Chemin: {ep.path}")

    print("Chargement des playlists de destination...")
    block_playlists = []
    for name in BLOCK_PLAYLISTS:
        playlist = find_playlist(base_url, station_id, api_key, name)
        block_playlists.append((name, int(playlist["id"])))
        print(f"  {name} -> ID {playlist['id']}")

    print("Chargement bibliothèque musique...")
    music_playlist = find_playlist(base_url, station_id, api_key, MUSIC_PLAYLIST_NAME)
    music_files = get_playlist_files(base_url, station_id, api_key, int(music_playlist["id"]), "music")
    print(f"  Musique: {len(music_files)} fichiers (ID {music_playlist['id']})")
    music_files, rejected_music = filter_short_items(music_files, min_seconds=MIN_MUSIC_SECONDS)
    for m in rejected_music:
        print(f"  AVERTISSEMENT: fichier musique écarté ({m.length}s < {MIN_MUSIC_SECONDS}s, "
              f"probablement un jingle mal catalogué — à retirer de la playlist musique) : {m.path}")
    if not music_files:
        raise RuntimeError(
            f"Tous les fichiers musique font moins de {MIN_MUSIC_SECONDS}s — rien de diffusable.")

    print("Chargement bibliothèque Bible...")
    bible_playlist = find_playlist(base_url, station_id, api_key, BIBLE_PLAYLIST_NAME)
    bible_files = get_playlist_files(base_url, station_id, api_key, int(bible_playlist["id"]), "bible")
    bible_books = group_bible_by_book(bible_files)
    print(f"  Bible: {len(bible_files)} fichiers → {len(bible_books)} livres détectés (ID {bible_playlist['id']})")
    for book, chapters in sorted(bible_books.items()):
        print(f"    {book}: {len(chapters)} fichier(s)")

    print("Chargement bibliothèque jingles...")
    jingle_playlist = find_playlist(base_url, station_id, api_key, JINGLE_PLAYLIST_NAME)
    all_jingles = get_playlist_files(base_url, station_id, api_key, int(jingle_playlist["id"]), "jingle")
    print(f"  Jingles: {len(all_jingles)} fichiers (ID {jingle_playlist['id']})")
    all_jingles, rejected_jingles = filter_short_items(all_jingles)
    for j in rejected_jingles:
        print(f"  AVERTISSEMENT: jingle écarté ({j.length}s < {MIN_JINGLE_SECONDS}s, "
              f"indiffusable — à réenregistrer en 8-15s) : {j.path}")
    if not all_jingles:
        raise RuntimeError(
            f"Tous les jingles font moins de {MIN_JINGLE_SECONDS}s — rien de diffusable.")

    print("Catégorisation des jingles...")
    config_jingle_cats = config.get("jingle_categories", {})
    if not config_jingle_cats:
        print("  AVERTISSEMENT: aucune 'jingle_categories' dans la config — tous les jingles vont en 'transition'.")
        config_jingle_cats = {"transition": [j.path for j in all_jingles]}
    jingle_categories = categorize_jingles(all_jingles, config_jingle_cats)

    all_debug = {
        "date": broadcast_date,
        "message_series": ep.series_name,
        "message_title": ep.title,
        "message_path": ep.path,
        "blocks": [],
    }

    used_music_global: set[str] = set()
    used_bible_books_global: set[str] = set()  # livres Bible déjà lus aujourd'hui (4 blocs)
    bible_progress: dict[str, int] = state.get("bible_progress", {})
    print(f"Progression Bible chargée: {len(bible_progress)} livre(s) en cours")

    print("Durée du message du jour...")
    message_seconds = get_media_length(base_url, station_id, api_key, ep.path)
    cycle_plans = {
        block_name: scale_cycle_plan(message_seconds,
                                     BLOCK_SLOT_SECONDS.get(block_name, SLOT_SECONDS))
        for block_name, _ in block_playlists
    }

    built_blocks: list[tuple[str, int, list[str]]] = []
    for block_name, playlist_id in block_playlists:
        print(f"\n===== Construction {block_name} =====")
        cycle_paths, debug = build_full_cycle(
            block_name=block_name,
            message=ep,
            music_files=music_files,
            bible_books=bible_books,
            jingle_categories=jingle_categories,
            used_music_global=used_music_global,
            bible_progress=bible_progress,
            used_bible_books_global=used_bible_books_global,
            cycle_plan=cycle_plans[block_name],
        )
        print_debug_summary(debug)
        all_debug["blocks"].append(debug)
        built_blocks.append((block_name, playlist_id, cycle_paths))

    # Phase 1 — vider les 4 blocs AVANT tout import.
    # clear_playlist_contents retire chaque fichier via PUT /file/{id}, et cet
    # endpoint AzuraCast détruit puis RECRÉE les lignes du fichier dans TOUTES
    # ses autres playlists (ré-append à poids max+1). L'ancien enchaînement
    # clear→import bloc par bloc faisait donc ré-appender les fichiers partagés
    # (les 9 jingles, présents dans les 4 blocs) à la FIN des blocs déjà
    # construits : jingles « sautés » à ~85 % puis joués en rafale en fin de
    # bloc, seul le dernier bloc traité (D) restant intact — cause racine du
    # défaut n°1 de l'audit 06-25→07-01. En vidant les 4 blocs d'abord, les
    # clears ne touchent que le contenu de la veille, jamais celui du jour.
    for block_name, playlist_id, _ in built_blocks:
        print(f"\n===== Nettoyage {block_name} =====")
        clear_playlist_contents(base_url, station_id, playlist_id, api_key, args.dry_run)

    # Phase 2 — importer et ordonner les 4 blocs, sans plus jamais les vider.
    for block_name, playlist_id, cycle_paths in built_blocks:
        print(f"\n===== Import {block_name} =====")
        import_playlist_paths(base_url, station_id, playlist_id, api_key, cycle_paths, args.dry_run)
        reorder_playlist(base_url, station_id, playlist_id, api_key, cycle_paths, args.dry_run)

    save_json(Path(args.debug_output), all_debug)
    print(f"Résumé debug sauvegardé: {args.debug_output}")

    if not args.dry_run:
        write_daily_plan(Path(args.plans_dir), broadcast_date, ep, message_seconds, all_debug)

    if not args.dry_run:
        now = datetime.now(timezone.utc)
        minutes_into_slot = (now.hour * 60 + now.minute) % (SLOT_SECONDS // 60)
        if args.force_restart or minutes_into_slot <= RESTART_GRACE_MINUTES:
            print("Redémarrage de l'AutoDJ pour remettre les blocs à zéro...")
            restart_url = f"{base_url.rstrip('/')}/api/station/{station_id}/backend/restart"
            restart_resp = request_api("POST", restart_url, api_key)
            if restart_resp.ok:
                print("AutoDJ redémarré. Les blocs repartent de la position 1.")
            else:
                print(f"AVERTISSEMENT: Redémarrage AutoDJ échoué (status {restart_resp.status_code}). Les blocs peuvent reprendre en cours de route.")
            # Les titres déjà transmis à Liquidsoap survivent au redémarrage :
            # on vide la file pour qu'elle se reconstruise sur le nouveau contenu.
            clear_resp = request_api("POST", f"{base_url.rstrip('/')}/api/station/{station_id}/queue/clear", api_key)
            if clear_resp.ok:
                print("File d'attente vidée — reconstruction sur les nouveaux blocs.")
            else:
                print(f"AVERTISSEMENT: Vidage de la file échoué (status {clear_resp.status_code}).")
        else:
            print(
                f"Redémarrage AutoDJ ignoré ({minutes_into_slot} min après le début du créneau, "
                f"> {RESTART_GRACE_MINUTES} min) : le bloc à l'antenne finit son contenu actuel, "
                "les nouveaux blocs prennent effet au prochain changement de créneau. "
                "(--force-restart pour outrepasser)"
            )

        # Nettoyer la progression : supprimer les livres remis à 0 pour alléger le fichier
        bible_progress_clean = {k: v for k, v in bible_progress.items() if v > 0}
        save_json(state_path, {
            "episode_index": next_index,
            "last_run_date": broadcast_date,
            "active_series": ep.series_name,
            "active_title": ep.title,
            "active_path": ep.path,
            "total_episodes": len(episodes),
            "block_playlists": BLOCK_PLAYLISTS,
            "bible_progress": bible_progress_clean,
        })
        print("État sauvegardé:", state_path)
        print(f"Progression Bible sauvegardée: {len(bible_progress_clean)} livre(s) en cours")

    print("Terminé.")


if __name__ == "__main__":
    main()
