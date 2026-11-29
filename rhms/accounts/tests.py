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

