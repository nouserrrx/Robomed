from django.test import TestCase
from django.core.exceptions import ValidationError
from beneficiaries.models import Beneficiaire
from stocks.models import Produit, Stock
from distributions.models import Distribution


class DistributionStockLogicTests(TestCase):
    def setUp(self):
        self.beneficiaire = Beneficiaire.objects.create(
            nom="Touré",
            prenom="Fatima",
            telephone="+23566000000",
            type_aide="alimentaire"
        )
        self.produit = Produit.objects.create(
            nom="Riz 50kg",
            categorie="Aide alimentaire",
            unite_mesure="sacs"
        )
        self.stock = Stock.objects.create(
            produit=self.produit,
            quantite=100,
            seuil_alerte=20,
            location="N'Djamena"
        )

    def test_distribution_deducts_stock(self):
        dist = Distribution.objects.create(
            produit=self.produit,
            beneficiaire=self.beneficiaire,
            quantite=25,
            lieu="N'Djamena Centre"
        )
        self.stock.refresh_from_db()
        self.assertEqual(self.stock.quantite, 75)

    def test_distribution_exceeding_stock_raises_error(self):
        with self.assertRaises(ValidationError):
            dist = Distribution(
                produit=self.produit,
                beneficiaire=self.beneficiaire,
                quantite=150,
                lieu="N'Djamena"
            )
            dist.save()

    def test_distribution_deletion_restores_stock(self):
        dist = Distribution.objects.create(
            produit=self.produit,
            beneficiaire=self.beneficiaire,
            quantite=30,
            lieu="N'Djamena"
        )
        self.stock.refresh_from_db()
        self.assertEqual(self.stock.quantite, 70)
        dist.delete()
        self.stock.refresh_from_db()
        self.assertEqual(self.stock.quantite, 100)

    def test_distribution_creates_mouvement_stock(self):
        from stocks.models import MouvementStock
        dist = Distribution.objects.create(
            produit=self.produit,
            beneficiaire=self.beneficiaire,
            quantite=15,
            lieu="Mandélia"
        )
        mvt = MouvementStock.objects.filter(reference_document=f"DIST-{dist.pk}").first()
        self.assertIsNotNone(mvt)
        self.assertEqual(mvt.type_mouvement, 'sortie')
        self.assertEqual(mvt.quantite, 15)
        self.assertEqual(mvt.stock_avant, 100)
        self.assertEqual(mvt.stock_apres, 85)


class DistributionIntegrityTests(TestCase):
    """Cohérence stock ↔ distributions via l'API, y compris pour un produit stocké à plusieurs endroits."""

    def setUp(self):
        from decimal import Decimal
        from rest_framework.test import APIClient
        from accounts.models import CustomUser
        self.D = Decimal
        self.client = APIClient()
        self.admin = CustomUser.objects.create_user(
            username='coord_dist', email='coord_dist@robomed.org', password='Password123!xyz',
            role='coordinateur', is_approved=True,
        )
        self.other = CustomUser.objects.create_user(
            username='autre_dist', email='autre_dist@robomed.org', password='Password123!xyz',
            role='coordinateur', is_approved=True,
        )
        self.client.force_authenticate(user=self.admin)
        self.benef = Beneficiaire.objects.create(nom='Touré', prenom='Fatima', telephone='+23566000000')
        self.riz = Produit.objects.create(nom='Riz 50kg', unite_mesure='sacs')
        self.stock_a = Stock.objects.create(produit=self.riz, quantite=100, location="N'Djamena")
        self.stock_b = Stock.objects.create(produit=self.riz, quantite=50, location='Abéché')
        self.huile = Produit.objects.create(nom='Huile 5L', unite_mesure='bidons')
        self.stock_c = Stock.objects.create(produit=self.huile, quantite=40, location="N'Djamena")

    def post(self, **data):
        payload = {'beneficiaire': self.benef.pk, 'lieu': 'Terrain', **data}
        return self.client.post('/api/distributions/', payload, format='json')

    def qty(self, stock):
        stock.refresh_from_db()
        return stock.quantite

    def test_explicit_stock_is_the_one_debited(self):
        res = self.post(produit=self.riz.pk, stock=self.stock_b.pk, quantite=10)
        self.assertEqual(res.status_code, 201, res.data)
        self.assertEqual(self.qty(self.stock_b), 40)
        self.assertEqual(self.qty(self.stock_a), 100)

    def test_ambiguous_product_without_stock_returns_400(self):
        res = self.post(produit=self.riz.pk, quantite=10)
        self.assertEqual(res.status_code, 400)
        self.assertIn('stock', res.data)
        self.assertEqual(self.qty(self.stock_a), 100)
        self.assertEqual(self.qty(self.stock_b), 50)

    def test_single_stock_product_works_without_stock_field(self):
        res = self.post(produit=self.huile.pk, quantite=5)
        self.assertEqual(res.status_code, 201, res.data)
        self.assertEqual(self.qty(self.stock_c), 35)
        self.assertEqual(Distribution.objects.get(pk=res.data['id']).stock, self.stock_c)

    def test_product_without_any_stock_returns_400(self):
        savon = Produit.objects.create(nom='Savon')
        res = self.post(produit=savon.pk, quantite=1)
        self.assertEqual(res.status_code, 400)

    def test_insufficient_stock_returns_400(self):
        res = self.post(produit=self.huile.pk, quantite=1000)
        self.assertEqual(res.status_code, 400)
        self.assertEqual(self.qty(self.stock_c), 40)

    def test_stock_must_belong_to_product(self):
        res = self.post(produit=self.huile.pk, stock=self.stock_a.pk, quantite=1)
        self.assertEqual(res.status_code, 400)
        self.assertEqual(self.qty(self.stock_a), 100)
        self.assertEqual(self.qty(self.stock_c), 40)

    def test_changing_product_restores_the_old_stock(self):
        res = self.post(produit=self.huile.pk, quantite=10)
        self.assertEqual(self.qty(self.stock_c), 30)
        res = self.client.patch(f"/api/distributions/{res.data['id']}/",
                                {'produit': self.riz.pk, 'stock': self.stock_a.pk}, format='json')
        self.assertEqual(res.status_code, 200, res.data)
        self.assertEqual(self.qty(self.stock_c), 40)
        self.assertEqual(self.qty(self.stock_a), 90)

    def test_quantity_change_on_same_stock_moves_only_the_difference(self):
        from stocks.models import MouvementStock
        res = self.post(produit=self.huile.pk, quantite=10)
        before = MouvementStock.objects.count()
        res = self.client.patch(f"/api/distributions/{res.data['id']}/", {'quantite': 15}, format='json')
        self.assertEqual(res.status_code, 200, res.data)
        self.assertEqual(self.qty(self.stock_c), 25)
        self.assertEqual(MouvementStock.objects.count(), before + 1)
        mvt = MouvementStock.objects.latest('id')
        self.assertEqual((mvt.type_mouvement, mvt.quantite), ('sortie', self.D('5')))

    def test_editing_notes_creates_no_stock_movement(self):
        from stocks.models import MouvementStock
        res = self.post(produit=self.huile.pk, quantite=10)
        before = MouvementStock.objects.count()
        self.client.patch(f"/api/distributions/{res.data['id']}/", {'notes': 'RAS'}, format='json')
        self.assertEqual(MouvementStock.objects.count(), before)
        self.assertEqual(self.qty(self.stock_c), 30)

    def test_delete_restores_the_right_stock(self):
        res = self.post(produit=self.riz.pk, stock=self.stock_b.pk, quantite=10)
        res = self.client.delete(f"/api/distributions/{res.data['id']}/")
        self.assertEqual(res.status_code, 204)
        self.assertEqual(self.qty(self.stock_b), 50)
        self.assertEqual(self.qty(self.stock_a), 100)

    def test_coordinator_is_always_the_acting_user(self):
        from stocks.models import MouvementStock
        res = self.post(produit=self.huile.pk, quantite=2, coordonnee=self.other.pk)
        self.assertEqual(res.status_code, 201, res.data)
        self.assertEqual(Distribution.objects.get(pk=res.data['id']).coordonnee, self.admin)
        self.assertEqual(MouvementStock.objects.latest('id').auteur, self.admin)
