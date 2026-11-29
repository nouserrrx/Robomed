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
            nom_donateur='Jean Dupont',
            email_donateur='jean.dupont@example.com',
        )
        success = send_donation_receipt_email(don)
        self.assertTrue(success)
        self.assertEqual(len(mail.outbox), 1)
        email = mail.outbox[0]
        self.assertIn('jean.dupont@example.com', email.to)
        self.assertIn('Reçu Fiscal n° RBM-EMAIL-TEST-1', email.subject)
        self.assertEqual(len(email.attachments), 1)
        self.assertEqual(email.attachments[0][0], 'Recu_Fiscal_RBM-EMAIL-TEST-1.pdf')



class DonationSecurityTests(TestCase):
    """Failles du lot 1 : identité du donateur, champs forcés côté serveur, reçus fiscaux."""

    def setUp(self):
        self.client = APIClient()
        self.victim = CustomUser.objects.create_user(
            username='victime', email='victime@example.org',
            password='VictimPassword123!', role='donateur', is_approved=True,
        )
        self.attacker = CustomUser.objects.create_user(
            username='attaquant', email='attaquant@example.org',
            password='AttackPassword123!', role='donateur', is_approved=True,
        )
        self.admin = CustomUser.objects.create_superuser(
            username='admin_dons', email='admin_dons@robomed.org',
            password='AdminPassword123!', role='administrateur', is_approved=True,
        )

    def test_email_in_message_does_not_grant_access(self):
        """Un email présent dans le message ne donne accès ni au don ni au reçu."""
        don = Don.objects.create(
            montant=80, statut='confirme', reference='RBM-MSG-1',
            message='Don de X (attaquant@example.org)',
        )
        self.client.force_authenticate(user=self.attacker)
        res = self.client.get('/api/donations/')
        self.assertEqual(res.status_code, status.HTTP_200_OK)
        self.assertEqual(len(res.data), 0)
        res_recu = self.client.get(f'/api/donations/{don.id}/recu/')
        self.assertEqual(res_recu.status_code, status.HTTP_404_NOT_FOUND)

    def test_email_donateur_does_not_grant_access(self):
        """Même un email donateur correspondant ne suffit pas : seul le lien de compte compte."""
        Don.objects.create(
            montant=80, statut='confirme', reference='RBM-MAIL-1',
            email_donateur='attaquant@example.org',
        )
        self.client.force_authenticate(user=self.attacker)
        res = self.client.get('/api/donations/')
        self.assertEqual(len(res.data), 0)

    def test_anonymous_cannot_attribute_donation_to_another_user(self):
        res = self.client.post('/api/donations/', {
            'montant': 10, 'donateur': self.victim.id,
        })
        self.assertEqual(res.status_code, status.HTTP_201_CREATED)
        self.assertIsNone(Don.objects.get(pk=res.data['id']).donateur)

    def test_logged_in_donor_cannot_attribute_donation_to_another_user(self):
        self.client.force_authenticate(user=self.attacker)
        res = self.client.post('/api/donations/', {
            'montant': 10, 'donateur': self.victim.id,
        })
        self.assertEqual(res.status_code, status.HTTP_201_CREATED)
        self.assertEqual(Don.objects.get(pk=res.data['id']).donateur, self.attacker)

    def test_public_cannot_choose_reference_status_or_upload_receipt(self):
        from django.core.files.uploadedfile import SimpleUploadedFile
        res = self.client.post('/api/donations/', {
            'montant': 10,
            'reference': 'RBM-CHOISIE',
            'statut': 'confirme',
            'recu_pdf': SimpleUploadedFile('x.html', b'<script>alert(1)</script>', content_type='text/html'),
        }, format='multipart')
        self.assertEqual(res.status_code, status.HTTP_201_CREATED)
        don = Don.objects.get(pk=res.data['id'])
        self.assertNotEqual(don.reference, 'RBM-CHOISIE')
        self.assertEqual(don.statut, 'en_attente')
        self.assertFalse(don.recu_pdf)
        self.assertEqual(res.data['reference'], don.reference)

    def test_public_donation_stores_donor_identity_fields(self):
        res = self.client.post('/api/donations/', {
            'montant': 25,
            'nom_donateur': 'Awa Mahamat',
            'email_donateur': 'awa@example.org',
            'telephone_donateur': '+235 66 00 00 00',
        })
        self.assertEqual(res.status_code, status.HTTP_201_CREATED)
        don = Don.objects.get(pk=res.data['id'])
        self.assertEqual(don.email_donateur, 'awa@example.org')
        self.assertEqual(don.nom_donateur, 'Awa Mahamat')
        self.assertEqual(res.data['donateur_nom'], 'Awa Mahamat')

    def test_admin_can_still_link_donation_to_a_donor(self):
        self.client.force_authenticate(user=self.admin)
        res = self.client.post('/api/donations/', {
            'montant': 50, 'donateur': self.victim.id, 'statut': 'confirme',
        })
        self.assertEqual(res.status_code, status.HTTP_201_CREATED)
        don = Don.objects.get(pk=res.data['id'])
        self.assertEqual(don.donateur, self.victim)
        self.assertEqual(don.statut, 'confirme')

    def test_no_tax_receipt_for_unconfirmed_donation(self):
        don = Don.objects.create(
            donateur=self.victim, montant=40, statut='en_attente', reference='RBM-PEND-1',
        )
        for user in (self.victim, self.admin):
            self.client.force_authenticate(user=user)
            res = self.client.get(f'/api/donations/{don.id}/recu/')
            self.assertEqual(res.status_code, status.HTTP_400_BAD_REQUEST, user.username)
