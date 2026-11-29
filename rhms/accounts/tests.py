from django.test import TestCase
from rest_framework.test import APIClient
from rest_framework import status
from .models import CustomUser


class AccountsAuthTests(TestCase):
    def setUp(self):
        self.client = APIClient()
        self.admin_user = CustomUser.objects.create_superuser(
            username='admin_test',
            email='admin@robomed.org',
            password='AdminPassword123!',
            role='administrateur',
            is_approved=True
        )
        self.regular_user = CustomUser.objects.create_user(
            username='user_test',
            email='user@robomed.org',
            password='UserPassword123!',
            role='visiteur',
            is_approved=False
        )

    def test_login_approved_admin(self):
        res = self.client.post('/api/accounts/login/', {
            'email': 'admin@robomed.org',
            'password': 'AdminPassword123!'
        })
        self.assertEqual(res.status_code, status.HTTP_200_OK)
        self.assertIn('token', res.data)
        self.assertEqual(res.data['user']['role'], 'administrateur')

    def test_login_unapproved_user_blocked(self):
        res = self.client.post('/api/accounts/login/', {
            'email': 'user@robomed.org',
            'password': 'UserPassword123!'
        })
        self.assertEqual(res.status_code, status.HTTP_403_FORBIDDEN)
        self.assertEqual(res.data.get('error'), 'pending_approval')

    def test_public_registration_requires_approval(self):
        res = self.client.post('/api/accounts/users/', {
            'username': 'new_candidate',
            'email': 'candidate@test.org',
            'password': 'StrongPassword123!',
            'role': 'administrateur'  # Privilege escalation attempt should be stripped
        })
        self.assertEqual(res.status_code, status.HTTP_201_CREATED)
        new_u = CustomUser.objects.get(username='new_candidate')
        self.assertFalse(new_u.is_approved)
        self.assertNotEqual(new_u.role, 'administrateur')

    def test_password_reset_request_valid_email(self):
        from django.core import mail
        res = self.client.post('/api/accounts/password-reset/', {
            'email': 'admin@robomed.org'
        })
        self.assertEqual(res.status_code, status.HTTP_200_OK)
        self.assertIn('message', res.data)
        # Check that email was sent to django test outbox
        self.assertEqual(len(mail.outbox), 1)
        self.assertIn('admin@robomed.org', mail.outbox[0].to)
        self.assertIn('jeton', mail.outbox[0].body)

    def test_password_reset_request_nonexistent_email_safe(self):
        from django.core import mail
        res = self.client.post('/api/accounts/password-reset/', {
            'email': 'unknown_person@fake.com'
        })
        # Must return 200 to prevent email enumeration attacks
        self.assertEqual(res.status_code, status.HTTP_200_OK)
        self.assertEqual(len(mail.outbox), 0)

    def test_password_reset_confirm_flow(self):
        from accounts.views import reset_signer
        # Generate valid token using the view's signer
        token = reset_signer.sign(f"{self.admin_user.pk}:{self.admin_user.password[-12:]}")

        # Confirm with new password
        res = self.client.post('/api/accounts/password-reset/confirm/', {
            'token': token,
            'new_password': 'BrandNewPassword999!'
        })
        self.assertEqual(res.status_code, status.HTTP_200_OK)

        # Verify login works with new password
        login_res = self.client.post('/api/accounts/login/', {
            'email': 'admin@robomed.org',
            'password': 'BrandNewPassword999!'
        })
        self.assertEqual(login_res.status_code, status.HTTP_200_OK)

        # Verify token is single-use and fails when re-attempted
        reuse_res = self.client.post('/api/accounts/password-reset/confirm/', {
            'token': token,
            'new_password': 'AnotherPassword123!'
        })
        self.assertEqual(reuse_res.status_code, status.HTTP_400_BAD_REQUEST)

    def test_password_reset_confirm_tampered_token(self):
        res = self.client.post('/api/accounts/password-reset/confirm/', {
            'token': 'invalid.tampered.token',
            'new_password': 'SomePassword123!'
        })
        self.assertEqual(res.status_code, status.HTTP_400_BAD_REQUEST)

    def test_password_reset_rejects_weak_password(self):
        from accounts.views import reset_signer
        token = reset_signer.sign(f"{self.admin_user.pk}:{self.admin_user.password[-12:]}")
        res = self.client.post('/api/accounts/password-reset/confirm/', {
            'token': token,
            'new_password': '12345678'  # Common numeric password, must be rejected by validators
        })
        self.assertEqual(res.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn('error', res.data)

    def test_token_invalidated_after_password_change(self):
        from accounts.authentication import generate_user_token
        old_token = generate_user_token(self.admin_user)

        # Token works before change
        self.client.credentials(HTTP_AUTHORIZATION=f'Bearer {old_token}')
        res_before = self.client.get('/api/accounts/me/')
        self.assertEqual(res_before.status_code, status.HTTP_200_OK)

        # Admin changes their password
        self.admin_user.set_password('BrandNewSuperPassword2026!')
        self.admin_user.save()

        # Old token is now immediately invalidated (revoked)
        res_after = self.client.get('/api/accounts/me/')
        self.assertIn(res_after.status_code, [status.HTTP_401_UNAUTHORIZED, status.HTTP_403_FORBIDDEN])



class EmailUniquenessTests(TestCase):
    """Deux comptes ne peuvent pas partager un email (connexion et réinitialisation se font par email)."""

    def setUp(self):
        from django.core.cache import cache
        cache.clear()  # remet à zéro le throttling de connexion (10/min) partagé entre tests
        self.client = APIClient()
        self.victim = CustomUser.objects.create_user(
            username='victime', email='victime@example.org',
            password='VictimPassword123!', role='donateur', is_approved=True,
        )
        self.attacker = CustomUser.objects.create_user(
            username='attaquant', email='attaquant@example.org',
            password='AttackPassword123!', role='donateur', is_approved=True,
        )

    def test_registration_with_existing_email_rejected_case_insensitive(self):
        res = self.client.post('/api/accounts/users/', {
            'username': 'clone', 'email': 'VICTIME@example.org',
            'password': 'ClonePassword123!',
        })
        self.assertEqual(res.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn('email', res.data)

    def test_user_cannot_take_another_users_email_via_me(self):
        self.client.force_authenticate(user=self.attacker)
        res = self.client.patch('/api/accounts/me/', {'email': 'victime@example.org'}, format='json')
        self.assertEqual(res.status_code, status.HTTP_400_BAD_REQUEST)
        self.attacker.refresh_from_db()
        self.assertEqual(self.attacker.email, 'attaquant@example.org')

    def test_user_cannot_take_another_users_email_via_users_endpoint(self):
        self.client.force_authenticate(user=self.attacker)
        res = self.client.patch(f'/api/accounts/users/{self.attacker.id}/', {'email': 'victime@example.org'}, format='json')
        self.assertEqual(res.status_code, status.HTTP_400_BAD_REQUEST)

    def test_user_can_keep_own_email_on_update(self):
        self.client.force_authenticate(user=self.attacker)
        res = self.client.patch('/api/accounts/me/', {'email': 'attaquant@example.org', 'phone': '123'}, format='json')
        self.assertEqual(res.status_code, status.HTTP_200_OK)

    def test_login_email_is_case_insensitive(self):
        res = self.client.post('/api/accounts/login/', {
            'email': 'Victime@Example.org', 'password': 'VictimPassword123!',
        })
        self.assertEqual(res.status_code, status.HTTP_200_OK)
        self.assertIn('token', res.data)


class RoleHierarchyTests(TestCase):
    """Rôles centralisés et hiérarchie : superadmin > administrateur > coordinateur > autres."""

    def setUp(self):
        from django.core.cache import cache
        cache.clear()
        self.client = APIClient()
        mk = CustomUser.objects.create_user
        # Superadmin « pur » : ni is_superuser ni is_staff, seul le rôle compte.
        self.superadmin = mk(username='sa', email='sa@robomed.org', password='Password123!xyz',
                             role='superadmin', is_approved=True)
        self.admin = mk(username='adm', email='adm@robomed.org', password='Password123!xyz',
                        role='administrateur', is_approved=True)
        self.admin2 = mk(username='adm2', email='adm2@robomed.org', password='Password123!xyz',
                         role='administrateur', is_approved=True)
        self.visitor = mk(username='vis', email='vis@robomed.org', password='Password123!xyz',
                          role='visiteur', is_approved=True)

    def patch_user(self, actor, target, data):
        self.client.force_authenticate(user=actor)
        return self.client.patch(f'/api/accounts/users/{target.id}/', data, format='json')

    # ── Le rôle superadmin doit avoir au moins les droits d'un administrateur ──
    def test_superadmin_role_sees_all_volunteers_and_draft_news(self):
        from volunteers.models import Benevole
        from news.models import Actualite
        Benevole.objects.create(utilisateur=self.visitor, competences='x')
        Actualite.objects.create(titre='Brouillon interne', statut='brouillon')
        self.client.force_authenticate(user=self.superadmin)
        self.assertEqual(len(self.client.get('/api/volunteers/').data), 1)
        titres = [a['titre'] for a in self.client.get('/api/news/actualites/').data]
        self.assertIn('Brouillon interne', titres)

    # ── Attribution des rôles administrateurs ──
    def test_admin_cannot_promote_self_to_superadmin(self):
        res = self.patch_user(self.admin, self.admin, {'role': 'superadmin'})
        self.assertIn(res.status_code, [status.HTTP_400_BAD_REQUEST, status.HTTP_403_FORBIDDEN])
        self.admin.refresh_from_db()
        self.assertEqual(self.admin.role, 'administrateur')

    def test_admin_cannot_promote_self_via_me(self):
        self.client.force_authenticate(user=self.admin)
        self.client.patch('/api/accounts/me/', {'role': 'superadmin'}, format='json')
        self.admin.refresh_from_db()
        self.assertEqual(self.admin.role, 'administrateur')

    def test_admin_cannot_grant_admin_roles(self):
        for role in ('administrateur', 'superadmin'):
            res = self.patch_user(self.admin, self.visitor, {'role': role})
            self.assertEqual(res.status_code, status.HTTP_403_FORBIDDEN, role)
        self.visitor.refresh_from_db()
        self.assertEqual(self.visitor.role, 'visiteur')

    def test_admin_cannot_create_admin_account(self):
        self.client.force_authenticate(user=self.admin)
        res = self.client.post('/api/accounts/users/', {
            'username': 'nouveau_sa', 'email': 'nouveau_sa@robomed.org',
            'password': 'Password123!xyz', 'role': 'superadmin',
        }, format='json')
        self.assertEqual(res.status_code, status.HTTP_403_FORBIDDEN)
        self.assertFalse(CustomUser.objects.filter(username='nouveau_sa').exists())

    def test_admin_can_still_manage_lower_roles(self):
        res = self.patch_user(self.admin, self.visitor, {'role': 'coordinateur'})
        self.assertEqual(res.status_code, status.HTTP_200_OK)
        self.visitor.refresh_from_db()
        self.assertEqual(self.visitor.role, 'coordinateur')
        res = self.client.delete(f'/api/accounts/users/{self.visitor.id}/')
        self.assertEqual(res.status_code, status.HTTP_204_NO_CONTENT)

    def test_superadmin_can_grant_admin_role(self):
        res = self.patch_user(self.superadmin, self.visitor, {'role': 'administrateur'})
        self.assertEqual(res.status_code, status.HTTP_200_OK)
        self.visitor.refresh_from_db()
        self.assertEqual(self.visitor.role, 'administrateur')

    # ── Comptes administrateurs protégés ──
    def test_admin_cannot_modify_or_delete_superadmin_or_other_admin(self):
        for target in (self.superadmin, self.admin2):
            res = self.patch_user(self.admin, target, {'role': 'visiteur'})
            self.assertEqual(res.status_code, status.HTTP_403_FORBIDDEN, target.username)
            res = self.patch_user(self.admin, target, {'is_approved': False})
            self.assertEqual(res.status_code, status.HTTP_403_FORBIDDEN, target.username)
            res = self.client.delete(f'/api/accounts/users/{target.id}/')
            self.assertEqual(res.status_code, status.HTTP_403_FORBIDDEN, target.username)
        self.superadmin.refresh_from_db()
        self.assertEqual(self.superadmin.role, 'superadmin')
        self.assertTrue(CustomUser.objects.filter(pk=self.admin2.pk).exists())

    def test_admin_can_edit_own_profile_fields(self):
        res = self.patch_user(self.admin, self.admin, {'phone': '+235 60 00 00 00'})
        self.assertEqual(res.status_code, status.HTTP_200_OK)

    # ── Garde-fous anti-verrouillage ──
    def test_nobody_can_delete_own_account_via_admin_api(self):
        self.client.force_authenticate(user=self.superadmin)
        res = self.client.delete(f'/api/accounts/users/{self.superadmin.id}/')
        self.assertEqual(res.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertTrue(CustomUser.objects.filter(pk=self.superadmin.pk).exists())

    def test_superadmin_cannot_change_own_role(self):
        res = self.patch_user(self.superadmin, self.superadmin, {'role': 'visiteur'})
        self.assertEqual(res.status_code, status.HTTP_400_BAD_REQUEST)
        self.superadmin.refresh_from_db()
        self.assertEqual(self.superadmin.role, 'superadmin')

    # ── Désactivation via le champ `statut` (bouton « Désactiver » de l'admin) ──
    def test_deactivated_account_cannot_login_nor_use_token(self):
        from .authentication import generate_user_token
        token = generate_user_token(self.visitor)
        self.visitor.statut = False
        self.visitor.save()
        res = self.client.post('/api/accounts/login/', {'email': 'vis@robomed.org', 'password': 'Password123!xyz'})
        self.assertEqual(res.status_code, status.HTTP_403_FORBIDDEN)
        self.client.credentials(HTTP_AUTHORIZATION=f'Bearer {token}')
        res = self.client.get('/api/accounts/me/')
        self.assertEqual(res.status_code, status.HTTP_401_UNAUTHORIZED)

    def test_user_cannot_change_own_statut(self):
        self.client.force_authenticate(user=self.visitor)
        self.client.patch(f'/api/accounts/users/{self.visitor.id}/', {'statut': False}, format='json')
        self.visitor.refresh_from_db()
        self.assertTrue(self.visitor.statut)

    def test_login_response_exposes_is_superuser(self):
        res = self.client.post('/api/accounts/login/', {'email': 'sa@robomed.org', 'password': 'Password123!xyz'})
        self.assertEqual(res.status_code, status.HTTP_200_OK)
        self.assertIn('is_superuser', res.data['user'])


class LoginThrottleBehindProxyTests(TestCase):
    """Derrière nginx, un X-Forwarded-For falsifié ne doit pas contourner la limite de 10 connexions/minute."""

    def setUp(self):
        from django.core.cache import cache
        cache.clear()
        self.client = APIClient()

    def test_spoofed_forwarded_for_does_not_bypass_login_throttle(self):
        codes = []
        for i in range(12):
            # Le client injecte une fausse IP ; nginx ajoute la vraie (203.0.113.7) en dernier.
            res = self.client.post(
                '/api/accounts/login/',
                {'email': 'inconnu@example.org', 'password': 'mauvais'},
                HTTP_X_FORWARDED_FOR=f'10.0.0.{i}, 203.0.113.7',
            )
            codes.append(res.status_code)
        self.assertIn(status.HTTP_429_TOO_MANY_REQUESTS, codes)
