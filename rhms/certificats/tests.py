import re
from datetime import date

from django.test import TestCase
from rest_framework import status
from rest_framework.test import APIClient

from accounts.models import CustomUser, TeamMember
from certificats.models import Certificat


class CertificatTests(TestCase):
    def setUp(self):
        self.client = APIClient()
        # Les certificats portent la signature de la Présidente : seuls les superadmins les gèrent.
        self.admin = CustomUser.objects.create_user(
            username='sa_cert', email='sa_cert@robomed.org', password='Password123!xyz',
            role='superadmin', is_approved=True)
        self.administrateur = CustomUser.objects.create_user(
            username='adm_cert', email='adm_cert@robomed.org', password='Password123!xyz',
            role='administrateur', is_approved=True)
        self.coord = CustomUser.objects.create_user(
            username='coord_cert', email='coord_cert@robomed.org', password='Password123!xyz',
            role='coordinateur', is_approved=True)
        self.membre = TeamMember.objects.create(nom='Khatera Amiri', role='Rédactrice & Communication', branch='🇨🇦 Canada')

    def emettre(self, user=None):
        self.client.force_authenticate(user=user or self.admin)
        return self.client.post('/api/certificats/', {'type': 'engagement', 'membre': self.membre.pk}, format='json')

    # ── Émission ──
    def test_admin_issues_engagement_certificate(self):
        res = self.emettre()
        self.assertEqual(res.status_code, status.HTTP_201_CREATED, res.data)
        cert = Certificat.objects.get(pk=res.data['id'])
        self.assertRegex(cert.numero, r'^RBM-\d{4}-\d{4}$')
        self.assertRegex(cert.code, r'^[0-9A-F]{4}-[0-9A-F]{4}-[0-9A-F]{2}$')
        self.assertEqual(cert.titulaire_nom, 'Khatera Amiri')
        self.assertEqual(cert.fonction, 'Rédactrice & Communication')
        self.assertEqual(cert.branche, '')  # la fonction s'exerce au sein de l'association, pas d'une branche
        self.assertEqual(cert.signataire_nom, 'Aïcha Baradine')
        self.assertEqual(cert.emis_par, self.admin)

    def test_issuing_twice_returns_the_same_valid_certificate(self):
        first = self.emettre().data['id']
        res = self.emettre()
        self.assertEqual(res.status_code, status.HTTP_200_OK)
        self.assertEqual(res.data['id'], first)
        self.assertEqual(Certificat.objects.count(), 1)

    def test_only_superadmins_issue_certificates(self):
        self.assertEqual(self.emettre(user=self.administrateur).status_code, status.HTTP_403_FORBIDDEN)
        self.assertEqual(self.emettre(user=self.coord).status_code, status.HTTP_403_FORBIDDEN)
        self.client.force_authenticate(user=None)
        res = self.client.post('/api/certificats/', {'type': 'engagement', 'membre': self.membre.pk}, format='json')
        self.assertEqual(res.status_code, status.HTTP_401_UNAUTHORIZED)
        self.assertEqual(Certificat.objects.count(), 0)

    def test_engagement_text_names_the_association_not_a_branch(self):
        from certificats.pdf import _corps
        cert = Certificat.objects.get(pk=self.emettre().data['id'])
        texte = _corps(cert)
        self.assertIn("au sein de l'association RoBomed", texte)
        self.assertNotIn('branche', texte)

    def test_pdf_is_generated(self):
        cert_id = self.emettre().data['id']
        res = self.client.get(f'/api/certificats/{cert_id}/pdf/')
        self.assertEqual(res.status_code, status.HTTP_200_OK)
        self.assertEqual(res['Content-Type'], 'application/pdf')
        self.assertTrue(res.content.startswith(b'%PDF-'))

    # ── Vérification publique ──
    def test_public_verification_of_a_valid_certificate(self):
        cert = Certificat.objects.get(pk=self.emettre().data['id'])
        res = APIClient().get(f'/api/certificats/verifier/{cert.code}/')
        self.assertEqual(res.status_code, status.HTTP_200_OK)
        self.assertTrue(res.data['valide'])
        self.assertEqual(res.data['numero'], cert.numero)
        self.assertEqual(res.data['titulaire_nom'], 'Khatera Amiri')
        # Rien d'interne n'est exposé publiquement
        for champ in ('emis_par', 'membre', 'candidature', 'id', 'motif_revocation', 'branche'):
            self.assertNotIn(champ, res.data)

    def test_verification_is_case_insensitive_and_unknown_code_is_404(self):
        cert = Certificat.objects.get(pk=self.emettre().data['id'])
        self.assertEqual(APIClient().get(f'/api/certificats/verifier/{cert.code.lower()}/').status_code, 200)
        self.assertEqual(APIClient().get('/api/certificats/verifier/0000-0000-00/').status_code, 404)

    def test_revoked_certificate_is_reported_invalid_and_can_be_reissued(self):
        cert_id = self.emettre().data['id']
        res = self.client.post(f'/api/certificats/{cert_id}/revoquer/', {'motif': 'Erreur de fonction'}, format='json')
        self.assertEqual(res.status_code, status.HTTP_200_OK)
        cert = Certificat.objects.get(pk=cert_id)
        verif = APIClient().get(f'/api/certificats/verifier/{cert.code}/')
        self.assertFalse(verif.data['valide'])
        self.assertTrue(verif.data['revoque'])
        # Une nouvelle émission crée un nouveau certificat valide
        res = self.emettre()
        self.assertEqual(res.status_code, status.HTTP_201_CREATED)
        self.assertNotEqual(res.data['id'], cert_id)

    def test_only_superadmins_list_or_revoke(self):
        cert_id = self.emettre().data['id']
        for user in (self.administrateur, self.coord):
            self.client.force_authenticate(user=user)
            self.assertEqual(self.client.get('/api/certificats/').status_code, status.HTTP_403_FORBIDDEN)
            res = self.client.post(f'/api/certificats/{cert_id}/revoquer/', {}, format='json')
            self.assertEqual(res.status_code, status.HTTP_403_FORBIDDEN)
        self.assertFalse(Certificat.objects.get(pk=cert_id).revoque)


class AttestationBenevolatTests(TestCase):
    """L'attestation de mission (déjà réservée aux missions terminées) est inscrite au registre."""

    def setUp(self):
        from projects.models import Projet, Mission, MissionCandidature
        from volunteers.models import Benevole
        self.user = CustomUser.objects.create_user(
            username='vol', email='vol@robomed.org', first_name='Amina', last_name='Diallo',
            password='Password123!xyz', role='benevole', is_approved=True)
        benevole = Benevole.objects.create(utilisateur=self.user)
        today = date.today()
        projet = Projet.objects.create(titre='Puits Sahel', description='d', budget=1, date_debut=today, date_fin=today)
        mission = Mission.objects.create(projet=projet, titre='Forage Mongo', date_debut=today, date_fin=today)
        self.cand = MissionCandidature.objects.create(mission=mission, benevole=benevole, statut='terminee', heures_validees=12)
        self.client = APIClient()
        self.client.force_authenticate(user=self.user)

    def test_attestation_is_registered_once(self):
        for _ in range(2):
            res = self.client.get(f'/api/projects/candidatures/{self.cand.pk}/attestation/')
            self.assertEqual(res.status_code, status.HTTP_200_OK)
            self.assertTrue(res.content.startswith(b'%PDF-'))
        certs = Certificat.objects.filter(candidature=self.cand)
        self.assertEqual(certs.count(), 1)
        cert = certs.get()
        self.assertEqual(cert.type, 'benevolat')
        self.assertEqual(cert.titulaire_nom, 'Amina Diallo')
        self.assertEqual(cert.heures, 12)
        self.assertIn('Forage Mongo', cert.details)
