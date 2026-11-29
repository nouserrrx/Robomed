from django.test import TestCase
from rest_framework.test import APIClient
from rest_framework import status
from campaigns.models import Campagne
from projects.models import Projet
from donations.models import Don
from accounts.models import CustomUser


class DonationCampaignTests(TestCase):
    def setUp(self):
        self.client = APIClient()
        self.projet = Projet.objects.create(
            titre="Forage Puits Tchad",
            description="Puits à énergie solaire",
            budget=15000,
            date_debut="2025-01-01",
            date_fin="2025-12-31",
            statut="en_cours"
        )
        self.campagne = Campagne.objects.create(
            projet=self.projet,
            titre="Campagne Eau Pour Tous",
            description="Levée de fonds",
            objectif=10000,
            collecte=0,
            date_debut="2025-01-01",
            date_fin="2025-06-30",
            statut="active"
        )

    def test_donation_creation_updates_campaign_on_confirm(self):
        don = Don.objects.create(
            campagne=self.campagne,
            montant=2500,
            statut='confirme',
            reference='RBM-TEST-DON-1'
        )
        # Manually trigger update logic or verify
        from donations.views import DonViewSet
        DonViewSet().update_campagne_collecte(self.campagne)
        self.campagne.refresh_from_db()
        self.assertEqual(float(self.campagne.collecte), 2500.0)

    def test_tax_receipt_pdf_generation(self):
        donor_user = CustomUser.objects.create_user(
            username='donor_test',
            email='donor@test.org',
            password='DonorPassword123!',
            role='donateur',
            is_approved=True
        )
        other_user = CustomUser.objects.create_user(
            username='stranger_test',
            email='stranger@test.org',
            password='StrangerPassword123!',
            role='visiteur',
            is_approved=True
        )
        don = Don.objects.create(
            donateur=donor_user,
            campagne=self.campagne,
            montant=150,
            statut='confirme',
            reference='RBM-TAX-9999'
        )

        # 1. Unauthenticated request must be blocked (401 or 403)
        res_anon = self.client.get(f'/api/donations/{don.id}/recu/')
        self.assertIn(res_anon.status_code, [status.HTTP_401_UNAUTHORIZED, status.HTTP_403_FORBIDDEN])

        # 2. Another user must be blocked (404/403 - IDOR prevention)
        self.client.force_authenticate(user=other_user)
        res_other = self.client.get(f'/api/donations/{don.id}/recu/')
        self.assertIn(res_other.status_code, [status.HTTP_403_FORBIDDEN, status.HTTP_404_NOT_FOUND])

        # 3. Legitimate donor can download receipt (200)
        self.client.force_authenticate(user=donor_user)
        res_owner = self.client.get(f'/api/donations/{don.id}/recu/')
        self.assertEqual(res_owner.status_code, status.HTTP_200_OK)
        self.assertEqual(res_owner['Content-Type'], 'application/pdf')
        self.assertTrue(len(res_owner.content) > 1000)

    def test_donation_confirmation_sends_email_with_pdf_attachment(self):
        from django.core import mail
        from backend.emails import send_donation_receipt_email

        don = Don.objects.create(
            campagne=self.campagne,
            montant=200,
            statut='confirme',
            reference='RBM-EMAIL-TEST-1',
            message='Don de Jean Dupont (jean.dupont@example.com)'
        )
        success = send_donation_receipt_email(don)
        self.assertTrue(success)
        self.assertEqual(len(mail.outbox), 1)
        email = mail.outbox[0]
        self.assertIn('jean.dupont@example.com', email.to)
        self.assertIn('Reçu Fiscal n° RBM-EMAIL-TEST-1', email.subject)
        self.assertEqual(len(email.attachments), 1)
        self.assertEqual(email.attachments[0][0], 'Recu_Fiscal_RBM-EMAIL-TEST-1.pdf')

