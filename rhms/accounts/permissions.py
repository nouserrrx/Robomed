"""Règles d'accès centralisées de RHMS.

Hiérarchie : superadmin > administrateur > coordinateur > (bénévole, donateur, visiteur).
Toute vérification de rôle du backend doit passer par les fonctions ci-dessous plutôt
que par des listes de rôles recopiées.
"""
from rest_framework.permissions import BasePermission, SAFE_METHODS

ADMIN_ROLES = ('administrateur', 'superadmin')
STAFF_ROLES = ADMIN_ROLES + ('coordinateur',)


def _authenticated(user) -> bool:
    return bool(user and user.is_authenticated)


def is_superadmin(user) -> bool:
    """Super administrateur : seul habilité à gérer les comptes administrateurs."""
    return _authenticated(user) and (getattr(user, 'role', None) == 'superadmin' or user.is_superuser)


def is_admin(user) -> bool:
    """Administrateur ou super administrateur (le drapeau Django is_staff compte comme administrateur)."""
    return _authenticated(user) and (
        getattr(user, 'role', None) in ADMIN_ROLES or user.is_superuser or user.is_staff
    )


def is_staff_member(user) -> bool:
    """Équipe RoBomed : administrateurs, superadmins et coordinateurs."""
    return is_admin(user) or (_authenticated(user) and getattr(user, 'role', None) == 'coordinateur')


def has_admin_rank(user) -> bool:
    """Le compte (cible) est-il de rang administrateur ? Utilisé pour protéger ces comptes."""
    return bool(user) and (getattr(user, 'role', None) in ADMIN_ROLES or user.is_superuser or user.is_staff)


class IsAdmin(BasePermission):
    """Administrateurs et super administrateurs."""
    def has_permission(self, request, view):
        return is_admin(request.user)


class IsSuperAdmin(BasePermission):
    """Super administrateurs uniquement (ex. certificats signés par la Présidente)."""
    def has_permission(self, request, view):
        return is_superadmin(request.user)


class IsAdminOrCoordinator(BasePermission):
    """Toute l'équipe : administrateurs, superadmins et coordinateurs."""
    def has_permission(self, request, view):
        return is_staff_member(request.user)


class IsAdminOrReadOnly(BasePermission):
    """Lecture publique ; écriture réservée à l'équipe (coordinateurs inclus)."""
    def has_permission(self, request, view):
        return request.method in SAFE_METHODS or is_staff_member(request.user)


class IsSelfOrAdmin(BasePermission):
    """Un utilisateur gère son propre compte ; un administrateur gère tous les comptes."""
    def has_permission(self, request, view):
        return _authenticated(request.user)

    def has_object_permission(self, request, view, obj):
        if is_admin(request.user):
            return True
        target_user = getattr(obj, 'user', obj)
        return target_user == request.user
