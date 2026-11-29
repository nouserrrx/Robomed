from django.test import TestCase
from rest_framework.test import APIClient
from rest_framework import status
from accounts.models import CustomUser
from volunteers.models import Benevole


class VolunteerSecurityTests(TestCase):
    def setUp(self):
        self.client = APIClient()
        self.admin = CustomUser.objects.create_superuser(
            username='admin_boss',
            email='boss@robomed.org',
            password='AdminPassword123!',
            role='administrateur',
            is_approved=True
        )

    def test_anonymous_application_with_admin_email_rejected(self):
        """Un utilisateur anonyme ne peut pas usurper l'email d'un compte admin."""
        res = self.client.post('/api/volunteers/', {
            'applicant_email': 'boss@robomed.org',
            'applicant_name': 'Attaquant Usurpateur',
            'competences': 'Tentative d usurpation'
        })
        self.assertEqual(res.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn('applicant_email', res.data)

    def test_approve_volunteer_preserves_admin_role_if_linked(self):
        """L'approbation d'un bénévole ne doit jamais rétrograder un compte admin."""
        benevole = Benevole.objects.create(
            utilisateur=self.admin,
            competences='Chirurgie pédiatrique',
            statut=False
        )

        self.client.force_authenticate(user=self.admin)
        res = self.client.post(f'/api/volunteers/{benevole.id}/approve/')
        self.assertEqual(res.status_code, status.HTTP_200_OK)

        self.admin.refresh_from_db()
        self.assertEqual(self.admin.role, 'administrateur')
        self.assertTrue(self.admin.is_superuser)
        self.assertTrue(self.admin.is_staff)

    def test_legitimate_volunteer_application_flow(self):
        """Une candidature bénévole légitime crée le compte et peut être approuvée."""
        res = self.client.post('/api/volunteers/', {
            'applicant_email': 'nouvel_aide@example.com',
            'applicant_name': 'Amina Diallo',
            'applicant_phone': '+235 66 11 22 33',
            'competences': 'Logistique de terrain'
        })
        self.assertEqual(res.status_code, status.HTTP_201_CREATED)
        cand_id = res.data['id']

        # Compte bénévole en attente
        user = CustomUser.objects.get(email='nouvel_aide@example.com')
        self.assertFalse(user.is_approved)

        # Admin approuve
        self.client.force_authenticate(user=self.admin)
        appr_res = self.client.post(f'/api/volunteers/{cand_id}/approve/')
        self.assertEqual(appr_res.status_code, status.HTTP_200_OK)

        user.refresh_from_db()
        self.assertTrue(user.is_approved)
        self.assertEqual(user.role, 'benevole')
