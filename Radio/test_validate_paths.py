"""Tests de validate_paths.py : les créneaux attendus et leur contrôle.

Jusqu'au 22/12/2026, aucun test ne portait sur EXPECTED_SLOTS : une faute de
frappe n'apparaissait qu'à l'exécution contre l'API, par une fausse alerte.
"""

import io
import json

import validate_paths
from validate_paths import EXPECTED_SLOTS, validate_block_schedules


def playlists(**changements):
    """Réponse de l'API où chaque playlist porte son créneau attendu."""
    return [
        {
            "name": nom,
            "is_enabled": True,
            "backend_options": [],
            "schedule_items": [dict(zip(("start_time", "end_time"), changements.get(nom, creneau)))],
        }
        for nom, creneau in EXPECTED_SLOTS.items()
    ]


def controler(monkeypatch, reponse):
    monkeypatch.setattr(
        validate_paths.urllib.request, "urlopen",
        lambda *a, **k: io.BytesIO(json.dumps(reponse).encode()),
    )
    return validate_block_schedules("https://radio.test", 1, "cle")


def minutes(hhmm):
    return hhmm // 100 * 60 + hhmm % 100


def test_les_creneaux_couvrent_la_journee_sans_trou_ni_chevauchement():
    creneaux = sorted(EXPECTED_SLOTS.values())
    assert creneaux[0][0] == 0 and creneaux[-1][1] == 2359
    for (_, fin), (debut, _) in zip(creneaux, creneaux[1:]):
        assert 0 <= minutes(debut) - minutes(fin) <= 1, (fin, debut)


def test_serveur_conforme(monkeypatch):
    assert controler(monkeypatch, playlists()) == []


def test_creneau_de_transition_different_signale(monkeypatch):
    """Le cas du 01/12/2026 : AzuraCast et le code ne disent pas la même chose."""
    problemes = controler(monkeypatch, playlists(**{
        "000_TRANSITION": (0, 5), "BLOC_A_SERIE_DU_JOUR": (5, 559)}))
    assert len(problemes) == 2
    assert problemes[0].startswith("000_TRANSITION : planification [(0, 5)]")
