from decimal import Decimal
from django.test import TestCase
from rest_framework.test import APIClient
from rest_framework import status
from accounts.models import CustomUser, IncidentLog
from stocks.models import Produit, Stock, MouvementStock
from beneficiaries.models import Beneficiaire
from distributions.models import Distribution


class StocksAndMouvementsTests(TestCase):
    def setUp(self):
        self.client = APIClient()
        self.admin = CustomUser.objects.create_superuser(
            username='stock_admin',
            email='stock_admin@robomed.org',
            password='Password123!',
            role='administrateur',
            is_approved=True
        )
        self.client.force_authenticate(user=self.admin)

        # Create Produit and Stock
        self.produit = Produit.objects.create(
            nom='Amoxicilline 500mg',
            categorie='medical',
            unite_mesure='boite',
            description='Antibiotique pour missions cliniques'
        )
        self.stock = Stock.objects.create(
            produit=self.produit,
            quantite=Decimal('100.00'),
            seuil_alerte=Decimal('20.00'),
            location="Entrepôt N'Djamena"
        )

        self.beneficiaire = Beneficiaire.objects.create(
            nom='Deby',
            prenom='Fatimé',
            telephone='+23566112233',
            type_aide='medicale'
        )

    def test_mouvement_entree_increases_stock(self):
        res = self.client.post('/api/stocks/mouvements/', {
            'produit': self.produit.pk,
            'type_mouvement': 'entree',
            'quantite': '50.00',
            'motif': 'Réception convoi médical Canada',
            'reference_document': 'BL-2026-004'
        })
        self.assertEqual(res.status_code, status.HTTP_201_CREATED)
        self.stock.refresh_from_db()
        self.assertEqual(self.stock.quantite, Decimal('150.00'))

        mouvement = MouvementStock.objects.get(id=res.data['id'])
        self.assertEqual(mouvement.stock_avant, Decimal('100.00'))
        self.assertEqual(mouvement.stock_apres, Decimal('150.00'))
        self.assertEqual(mouvement.auteur, self.admin)

    def test_mouvement_sortie_decreases_stock(self):
        res = self.client.post('/api/stocks/mouvements/', {
            'produit': self.produit.pk,
            'type_mouvement': 'sortie',
            'quantite': '30.00',
            'motif': 'Envoi dispensaire rural',
        })
        self.assertEqual(res.status_code, status.HTTP_201_CREATED)
        self.stock.refresh_from_db()
        self.assertEqual(self.stock.quantite, Decimal('70.00'))

    def test_mouvement_insufficient_stock_fails(self):
        res = self.client.post('/api/stocks/mouvements/', {
            'produit': self.produit.pk,
            'type_mouvement': 'sortie',
            'quantite': '150.00',  # Exceeds 100.00
            'motif': 'Dotation trop élevée',
        })
        self.assertEqual(res.status_code, status.HTTP_400_BAD_REQUEST)
        self.stock.refresh_from_db()
        self.assertEqual(self.stock.quantite, Decimal('100.00'))

    def test_mouvement_low_stock_triggers_incident_log(self):
        # Initial stock 100, threshold 20. Removing 85 leaves 15 (below 20)
        res = self.client.post('/api/stocks/mouvements/', {
            'produit': self.produit.pk,
            'type_mouvement': 'perte',
            'quantite': '85.00',
            'motif': 'Périmé après forte chaleur',
        })
        self.assertEqual(res.status_code, status.HTTP_201_CREATED)
        self.stock.refresh_from_db()
        self.assertEqual(self.stock.quantite, Decimal('15.00'))

        # Check IncidentLog created
        incident = IncidentLog.objects.filter(
            source='STOCK',
            level='WARNING'
        ).first()
        self.assertIsNotNone(incident)
        self.assertIn('Alerte stock bas', incident.message)

    def test_distribution_creates_automatic_mouvement(self):
        # Creating a distribution should automatically create a 'sortie' MouvementStock
        dist = Distribution.objects.create(
            produit=self.produit,
            beneficiaire=self.beneficiaire,
            quantite=Decimal('10.00'),
            lieu="Centre Médical N'Djamena"
        )
        self.stock.refresh_from_db()
        self.assertEqual(self.stock.quantite, Decimal('90.00'))

        mouv = MouvementStock.objects.filter(
            produit=self.produit,
            type_mouvement='sortie',
            reference_document=f'DIST-{dist.id}'
        ).first()
        self.assertIsNotNone(mouv)
        self.assertEqual(mouv.quantite, Decimal('10.00'))
        self.assertEqual(mouv.stock_apres, Decimal('90.00'))

        # Deleting distribution should restore stock and create 'retour' MouvementStock
        dist_id = dist.id
        dist.delete()
        self.stock.refresh_from_db()
        self.assertEqual(self.stock.quantite, Decimal('100.00'))

        retour = MouvementStock.objects.filter(
            produit=self.produit,
            type_mouvement='retour',
            reference_document=f'DIST-CANCEL-{dist_id}'
        ).first()
        self.assertIsNotNone(retour)
        self.assertEqual(retour.quantite, Decimal('10.00'))


class StockLedgerIntegrityTests(TestCase):
    """Le registre des mouvements est la seule façon de changer une quantité en stock."""

    def setUp(self):
        self.client = APIClient()
        self.admin = CustomUser.objects.create_user(
            username='ledger', email='ledger@robomed.org', password='Password123!xyz',
            role='coordinateur', is_approved=True,
        )
        self.client.force_authenticate(user=self.admin)
        self.produit = Produit.objects.create(nom='Kits scolaires', unite_mesure='kits')
        self.stock = Stock.objects.create(produit=self.produit, quantite=Decimal('20'), location="N'Djamena")

    def qty(self):
        self.stock.refresh_from_db()
        return self.stock.quantite

    def test_patch_cannot_change_quantity_directly(self):
        res = self.client.patch(f'/api/stocks/{self.stock.pk}/', {'quantite': 999, 'seuil_alerte': 5}, format='json')
        self.assertEqual(res.status_code, status.HTTP_200_OK)
        self.assertEqual(self.qty(), Decimal('20'))
        self.assertEqual(self.stock.seuil_alerte, Decimal('5'))

    def test_creating_a_stock_records_an_initial_entry(self):
        res = self.client.post('/api/stocks/', {'nom': 'Moustiquaires', 'quantite': 30, 'location': 'Abéché'}, format='json')
        self.assertEqual(res.status_code, status.HTTP_201_CREATED, res.data)
        mvt = MouvementStock.objects.get(stock_id=res.data['id'])
        self.assertEqual((mvt.type_mouvement, mvt.quantite, mvt.stock_apres), ('entree', Decimal('30'), Decimal('30')))
        self.assertEqual(Stock.objects.get(pk=res.data['id']).quantite, Decimal('30'))

    def test_adjustment_to_zero_is_allowed(self):
        res = self.client.post('/api/stocks/mouvements/', {
            'produit': self.produit.pk, 'stock': self.stock.pk, 'type_mouvement': 'ajustement', 'quantite': 0,
        })
        self.assertEqual(res.status_code, status.HTTP_201_CREATED, res.data)
        self.assertEqual(self.qty(), Decimal('0'))

    def test_zero_entry_is_rejected(self):
        res = self.client.post('/api/stocks/mouvements/', {
            'produit': self.produit.pk, 'stock': self.stock.pk, 'type_mouvement': 'entree', 'quantite': 0,
        })
        self.assertEqual(res.status_code, status.HTTP_400_BAD_REQUEST)

    def test_stock_must_belong_to_product(self):
        autre = Produit.objects.create(nom='Savon')
        res = self.client.post('/api/stocks/mouvements/', {
            'produit': autre.pk, 'stock': self.stock.pk, 'type_mouvement': 'sortie', 'quantite': 1,
        })
        self.assertEqual(res.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertEqual(self.qty(), Decimal('20'))

    def test_movement_on_multi_location_product_requires_stock(self):
        Stock.objects.create(produit=self.produit, quantite=Decimal('5'), location='Abéché')
        res = self.client.post('/api/stocks/mouvements/', {
            'produit': self.produit.pk, 'type_mouvement': 'sortie', 'quantite': 1,
        })
        self.assertEqual(res.status_code, status.HTTP_400_BAD_REQUEST)

    def test_cannot_delete_a_non_empty_stock(self):
        res = self.client.delete(f'/api/stocks/{self.stock.pk}/')
        self.assertEqual(res.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertTrue(Stock.objects.filter(pk=self.stock.pk).exists())
        self.stock.quantite = 0
        self.stock.save()
        res = self.client.delete(f'/api/stocks/{self.stock.pk}/')
        self.assertEqual(res.status_code, status.HTTP_204_NO_CONTENT)

    def test_cannot_delete_a_product_that_has_history(self):
        self.client.post('/api/stocks/mouvements/', {
            'produit': self.produit.pk, 'stock': self.stock.pk, 'type_mouvement': 'sortie', 'quantite': 1,
        })
        res = self.client.delete(f'/api/stocks/produits/{self.produit.pk}/')
        self.assertIn(res.status_code, [status.HTTP_400_BAD_REQUEST, status.HTTP_409_CONFLICT])
        self.assertTrue(MouvementStock.objects.filter(produit=self.produit).exists())
