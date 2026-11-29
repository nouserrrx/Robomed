from decimal import Decimal

from django.core.files.uploadedfile import SimpleUploadedFile
from django.test import TestCase, override_settings
from rest_framework import status
from rest_framework.test import APIClient

from accounts.models import CustomUser, IncidentLog
from beneficiaries.models import Beneficiaire
from distributions.models import Distribution
from stocks.models import MouvementStock, Produit, Stock

# Plus petit GIF valide : ImageField refuse un fichier qui n'est pas une image.
GIF = b'GIF89a\x01\x00\x01\x00\x80\x00\x00\x00\x00\x00\xff\xff\xff!\xf9\x04\x01\x00\x00\x00\x00,\x00\x00\x00\x00\x01\x00\x01\x00\x00\x02\x02D\x01\x00;'


class AnonymisationTests(TestCase):
    """Droit à l'effacement (RGPD / Loi 25) pour un bénéficiaire qui a un historique de distributions."""

    def setUp(self):
        import tempfile
        self.media = tempfile.mkdtemp()
        self.override = override_settings(MEDIA_ROOT=self.media)
        self.override.enable()
        self.addCleanup(self.override.disable)

        self.client = APIClient()
        self.admin = CustomUser.objects.create_user(
            username='adm_rgpd', email='adm_rgpd@robomed.org', password='Password123!xyz',
            role='administrateur', is_approved=True)
        self.coord = CustomUser.objects.create_user(
            username='coord_rgpd', email='coord_rgpd@robomed.org', password='Password123!xyz',
            role='coordinateur', is_approved=True)
        self.benef = Beneficiaire.objects.create(
            nom='Touré', prenom='Fatima', email='fatima@example.org', telephone='+23566000000',
            adresse='Quartier Moursal', type_aide='alimentaire',
            photo=SimpleUploadedFile('fatima.gif', GIF, content_type='image/gif'))
        produit = Produit.objects.create(nom='Riz', unite_mesure='sacs')
        Stock.objects.create(produit=produit, quantite=100)
        self.dist = Distribution.objects.create(
            produit=produit, beneficiaire=self.benef, quantite=Decimal('5'),
            notes='Remis en main propre à Fatima Touré', coordonnee=self.coord)

    def anonymise(self, user=None, benef=None):
        self.client.force_authenticate(user=user or self.admin)
        return self.client.post(f'/api/beneficiaries/beneficiaires/{(benef or self.benef).pk}/anonymiser/')

    def test_admin_anonymises_personal_data_and_keeps_history(self):
        photo_path = self.benef.photo.path
        # La photo est effacée après validation de la transaction (on_commit) : on exécute ces rappels.
        with self.captureOnCommitCallbacks(execute=True):
            res = self.anonymise()
        self.assertEqual(res.status_code, status.HTTP_200_OK, res.data)
        b = Beneficiaire.objects.get(pk=self.benef.pk)
        self.assertTrue(b.anonymise)
        self.assertIsNotNone(b.date_anonymisation)
        for value in (b.nom, b.prenom, b.email, b.telephone, b.adresse):
            self.assertNotIn('Fatima', value)
            self.assertNotIn('Touré', value)
        self.assertEqual((b.email, b.telephone, b.adresse), ('', '', ''))
        self.assertFalse(b.photo)
        import os
        self.assertFalse(os.path.exists(photo_path), "le fichier photo doit être effacé du disque")
        # Statistiques et historique conservés
        self.assertEqual(b.type_aide, 'alimentaire')
        self.assertTrue(Distribution.objects.filter(pk=self.dist.pk, beneficiaire=b).exists())

    def test_name_is_scrubbed_from_stock_journal_and_notes(self):
        # Mouvement historique écrit avec l'ancien format (nom en clair dans le motif)
        legacy = MouvementStock.objects.create(
            produit=self.dist.produit, type_mouvement='sortie', quantite=1,
            motif='Distribution à Fatima Touré (Terrain)', reference_document='DIST-OLD')
        self.anonymise()
        legacy.refresh_from_db()
        self.assertNotIn('Fatima', legacy.motif)
        self.dist.refresh_from_db()
        self.assertNotIn('Fatima', self.dist.notes)
        for m in MouvementStock.objects.all():
            self.assertNotIn('Fatima', m.motif)
            self.assertNotIn('Touré', m.motif)

    def test_new_stock_movements_never_contain_the_name(self):
        for m in MouvementStock.objects.all():
            self.assertNotIn('Fatima', m.motif)
        self.assertIn(f'#{self.benef.pk}', MouvementStock.objects.latest('id').motif)

    def test_audit_log_records_who_but_not_the_name(self):
        self.anonymise()
        log = IncidentLog.objects.filter(source='RGPD').latest('id')
        self.assertEqual(log.user, self.admin)
        self.assertIn(f'#{self.benef.pk}', log.message)
        self.assertNotIn('Fatima', log.message)

    def test_only_admins_can_anonymise(self):
        res = self.anonymise(user=self.coord)
        self.assertEqual(res.status_code, status.HTTP_403_FORBIDDEN)
        self.assertFalse(Beneficiaire.objects.get(pk=self.benef.pk).anonymise)

    def test_anonymising_twice_is_refused(self):
        self.anonymise()
        self.assertEqual(self.anonymise().status_code, status.HTTP_400_BAD_REQUEST)

    def test_anonymised_record_cannot_be_edited_or_receive_distributions(self):
        self.anonymise()
        res = self.client.patch(f'/api/beneficiaries/beneficiaires/{self.benef.pk}/',
                                {'nom': 'Touré'}, format='json')
        self.assertEqual(res.status_code, status.HTTP_400_BAD_REQUEST)
        res = self.client.post('/api/distributions/', {
            'produit': self.dist.produit.pk, 'beneficiaire': self.benef.pk, 'quantite': 1,
        }, format='json')
        self.assertEqual(res.status_code, status.HTTP_400_BAD_REQUEST)

    def test_delete_without_history_also_removes_the_photo_file(self):
        import os
        other = Beneficiaire.objects.create(
            nom='Sans', prenom='Historique', telephone='1',
            photo=SimpleUploadedFile('x.gif', GIF, content_type='image/gif'))
        path = other.photo.path
        self.client.force_authenticate(user=self.admin)
        with self.captureOnCommitCallbacks(execute=True):
            res = self.client.delete(f'/api/beneficiaries/beneficiaires/{other.pk}/')
        self.assertEqual(res.status_code, status.HTTP_204_NO_CONTENT)
        self.assertFalse(os.path.exists(path))
