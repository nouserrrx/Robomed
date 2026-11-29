from django.test import TestCase
from rest_framework.test import APIClient
from rest_framework import status
from accounts.models import CustomUser


class ReportsGenerationTests(TestCase):
    def setUp(self):
        self.client = APIClient()
        self.admin = CustomUser.objects.create_superuser(
            username='report_admin',
            email='admin@robomed.org',
            password='AdminPassword123!',
            role='administrateur',
            is_approved=True
        )
        self.client.force_authenticate(user=self.admin)

    def test_impact_stats_public(self):
        self.client.logout()
        res = self.client.get('/api/reports/stats/')
        self.assertEqual(res.status_code, status.HTTP_200_OK)
        self.assertIn('beneficiaires', res.data)
        self.assertIn('dons', res.data)

    def test_export_pdf_activity_report(self):
        self.client.force_authenticate(user=self.admin)
        res = self.client.get('/api/reports/export/pdf/')
        self.assertEqual(res.status_code, status.HTTP_200_OK)
        self.assertEqual(res['Content-Type'], 'application/pdf')
        self.assertTrue(len(res.content) > 1000)

    def test_export_excel_activity_report(self):
        self.client.force_authenticate(user=self.admin)
        res = self.client.get('/api/reports/export/excel/')
        self.assertEqual(res.status_code, status.HTTP_200_OK)
        self.assertIn('openxmlformats', res['Content-Type'])
        self.assertTrue(len(res.content) > 1000)


class ImpactStatsVolunteeringTests(TestCase):
    """Les chiffres publics de bénévolat viennent des données réelles (heures certifiées, missions terminées)."""

    def test_volunteer_hours_and_completed_missions(self):
        from datetime import date
        from projects.models import Projet, Mission, MissionCandidature
        from volunteers.models import Benevole
        today = date.today()
        projet = Projet.objects.create(titre='P', description='d', budget=1, date_debut=today, date_fin=today)
        m_done = Mission.objects.create(projet=projet, titre='Terminée', date_debut=today, date_fin=today, statut='terminee')
        m_open = Mission.objects.create(projet=projet, titre='En cours', date_debut=today, date_fin=today, statut='en_cours')
        users = [CustomUser.objects.create_user(username=f'b{i}', email=f'b{i}@x.org', password='Password123!xyz') for i in range(2)]
        bens = [Benevole.objects.create(utilisateur=u) for u in users]
        MissionCandidature.objects.create(mission=m_done, benevole=bens[0], statut='terminee', heures_validees=12)
        MissionCandidature.objects.create(mission=m_open, benevole=bens[1], statut='terminee', heures_validees=5)
        # Non certifiées : ne comptent pas
        MissionCandidature.objects.create(mission=m_open, benevole=bens[0], statut='validee', heures_validees=40)

        res = APIClient().get('/api/reports/stats/')
        self.assertEqual(res.status_code, status.HTTP_200_OK)
        self.assertEqual(res.data['heures_benevolat'], 17)
        self.assertEqual(res.data['missions_realisees'], 1)
