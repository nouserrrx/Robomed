"""Affichage des montants de dons dans leur devise (format français)."""
from decimal import Decimal, ROUND_HALF_UP

SYMBOLES = {'EUR': '€', 'CAD': '$ CA', 'XAF': 'FCFA'}
SANS_DECIMALES = {'XAF'}  # le franc CFA ne s'utilise pas avec des centimes


def format_montant(montant, devise: str) -> str:
    """Ex. 1 234,50 € · 1 234,50 $ CA · 5 000 FCFA"""
    montant = Decimal(montant or 0)
    if devise in SANS_DECIMALES:
        texte = f"{montant.quantize(Decimal('1'), rounding=ROUND_HALF_UP):,}"
    else:
        texte = f"{montant.quantize(Decimal('0.01'), rounding=ROUND_HALF_UP):,}"
    texte = texte.replace(',', ' ').replace('.', ',')
    return f"{texte} {SYMBOLES.get(devise, devise)}"
