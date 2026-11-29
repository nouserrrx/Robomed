from datetime import date, timedelta
from django.test import TestCase
from rest_framework.test import APIClient
from rest_framework import status
from accounts.models import CustomUser
from volunteers.models import Benevole
from projects.models import Projet, Mission, MissionCandidature


class ProjectsAndMissionsTests(TestCase):
    def setUp(self):
        self.client = APIClient()
        self.admin = CustomUser.objects.create_superuser(
            username='admin_proj',
            email='admin_proj@robomed.org',
            password='Password123!',
            role='administrateur',
            is_approved=True
        )
        self.user = CustomUser.objects.create_user(
            username='volunteer_user',
            email='volunteer@robomed.org',
            first_name='Jean',
            last_name='Dupont',
            password='Password123!',
            role='benevole',
            is_approved=True
        )
        self.benevole = Benevole.objects.create(
            utilisateur=self.user,
            competences='Logistique & Soins',
            disponibilites='Weekends'
        )

        today = date.today()
        self.projet = Projet.objects.create(
            titre='Construction Puits Sahel 2026',
            description='Accès à l eau potable',
            budget=15000.00,
            date_debut=today,
            date_fin=today + timedelta(days=90),
            statut='en_cours'
        )
        self.mission = Mission.objects.create(
            projet=self.projet,
            titre="Coordination Forage N'Djamena",
            description='Supervision technique',
            date_debut=today + timedelta(days=5),
            date_fin=today + timedelta(days=15),
            statut='en_cours'
        )

    def test_candidature_creation_and_duplicate_prevention(self):
        self.client.force_authenticate(user=self.admin)
        res = self.client.post('/api/projects/candidatures/', {
            'mission': self.mission.pk,
            'benevole': self.benevole.pk,
            'motivation': 'Très motivé pour aider le village',
            'disponibilites': 'Temps plein'
        })
        self.assertEqual(res.status_code, status.HTTP_201_CREATED)
        self.assertEqual(MissionCandidature.objects.count(), 1)

        # Attempting duplicate should fail
        res_dup = self.client.post('/api/projects/candidatures/', {
            'mission': self.mission.pk,
            'benevole': self.benevole.pk,
        })
        self.assertEqual(res_dup.status_code, status.HTTP_400_BAD_REQUEST)

    def test_candidature_lifecycle_and_attestation_pdf(self):
        self.client.force_authenticate(user=self.admin)
        candidature = MissionCandidature.objects.create(
            mission=self.mission,
            benevole=self.benevole,
            motivation='Engagé pour la cause',
            statut='en_attente'
        )

        # 1. Validation
        res_val = self.client.post(f'/api/projects/candidatures/{candidature.pk}/validate/')
        self.assertEqual(res_val.status_code, status.HTTP_200_OK)
        candidature.refresh_from_db()
        self.assertEqual(candidature.statut, 'validee')

        # 2. Terminaison et certification des heures
        res_comp = self.client.post(f'/api/projects/candidatures/{candidature.pk}/complete/', {
            'heures_validees': 35,
            'notes': 'Excellente implication sur le terrain'
        })
        self.assertEqual(res_comp.status_code, status.HTTP_200_OK)
        candidature.refresh_from_db()
        self.assertEqual(candidature.statut, 'terminee')
        self.assertEqual(candidature.heures_validees, 35)

        # 3. Téléchargement attestation officielle PDF
        res_pdf = self.client.get(f'/api/projects/candidatures/{candidature.pk}/attestation/')
        self.assertEqual(res_pdf.status_code, status.HTTP_200_OK)
        self.assertEqual(res_pdf['Content-Type'], 'application/pdf')
        self.assertTrue(res_pdf.content.startswith(b'%PDF-'))
        self.assertGreater(len(res_pdf.content), 1000)


class CandidatureCreationSecurityTests(ProjectsAndMissionsTests):
    """La création directe de candidatures est réservée à la coordination.
    Les bénévoles postulent via /missions/<id>/apply/, qui utilise leur propre compte."""

    def test_anonymous_cannot_create_candidature(self):
        res = self.client.post('/api/projects/candidatures/', {
            'mission': self.mission.pk,
            'benevole': self.benevole.pk,
            'applicant_email': 'admin_proj@robomed.org',
        })
        self.assertIn(res.status_code, [status.HTTP_401_UNAUTHORIZED, status.HTTP_403_FORBIDDEN])
        self.assertEqual(MissionCandidature.objects.count(), 0)
        self.assertFalse(Benevole.objects.filter(utilisateur=self.admin).exists())

    def test_volunteer_cannot_create_candidature_for_another_volunteer(self):
        other = CustomUser.objects.create_user(
            username='autre', email='autre@robomed.org', password='Password123!',
            role='benevole', is_approved=True,
        )
        self.client.force_authenticate(user=other)
        res = self.client.post('/api/projects/candidatures/', {
            'mission': self.mission.pk,
            'benevole': self.benevole.pk,
        })
        self.assertEqual(res.status_code, status.HTTP_403_FORBIDDEN)
        self.assertEqual(MissionCandidature.objects.count(), 0)

    def test_volunteer_applies_through_apply_endpoint(self):
        self.client.force_authenticate(user=self.user)
        res = self.client.post(f'/api/projects/missions/{self.mission.pk}/apply/', {'motivation': 'Motivé'})
        self.assertEqual(res.status_code, status.HTTP_201_CREATED)
        self.assertEqual(MissionCandidature.objects.get().benevole, self.benevole)


class MissionWorkflowTests(ProjectsAndMissionsTests):
    """Affectation, certification des heures et attestations."""

    def _cand(self, statut='en_attente', heures=0):
        return MissionCandidature.objects.create(
            mission=self.mission, benevole=self.benevole, statut=statut, heures_validees=heures)

    def test_applying_does_not_assign_the_mission_before_validation(self):
        self.client.force_authenticate(user=self.user)
        self.client.post(f'/api/projects/missions/{self.mission.pk}/apply/', {'motivation': 'x'})
        self.mission.refresh_from_db()
        self.assertIsNone(self.mission.benevole)
        cand = MissionCandidature.objects.get()
        self.client.force_authenticate(user=self.admin)
        self.client.post(f'/api/projects/candidatures/{cand.pk}/validate/')
        self.mission.refresh_from_db()
        self.assertEqual(self.mission.benevole, self.benevole)

    def test_complete_requires_a_positive_whole_number_of_hours(self):
        cand = self._cand('validee')
        self.client.force_authenticate(user=self.admin)
        for bad in ({'heures': 'abc'}, {'heures': -3}, {'heures': 0}, {}):
            res = self.client.post(f'/api/projects/candidatures/{cand.pk}/complete/', bad, format='json')
            self.assertEqual(res.status_code, status.HTTP_400_BAD_REQUEST, bad)
        cand.refresh_from_db()
        self.assertEqual(cand.statut, 'validee')
        res = self.client.post(f'/api/projects/candidatures/{cand.pk}/complete/', {'heures': 12}, format='json')
        self.assertEqual(res.status_code, status.HTTP_200_OK)

    def test_attestation_only_for_completed_missions(self):
        self.client.force_authenticate(user=self.user)
        for statut in ('en_attente', 'validee', 'refusee'):
            cand = self._cand(statut)
            res = self.client.get(f'/api/projects/candidatures/{cand.pk}/attestation/')
            self.assertEqual(res.status_code, status.HTTP_400_BAD_REQUEST, statut)
            cand.delete()
        cand = self._cand('terminee', heures=8)
        res = self.client.get(f'/api/projects/candidatures/{cand.pk}/attestation/')
        self.assertEqual(res.status_code, status.HTTP_200_OK)

    def test_attestation_requires_authentication(self):
        cand = self._cand('terminee', heures=8)
        self.client.force_authenticate(user=None)
        res = self.client.get(f'/api/projects/candidatures/{cand.pk}/attestation/')
        self.assertEqual(res.status_code, status.HTTP_401_UNAUTHORIZED)

    def test_attestation_survives_markup_in_user_fields(self):
        self.user.first_name = 'Jean <b'
        self.user.save()
        self.benevole.competences = 'Soins & <logistique>'
        self.benevole.save()
        cand = self._cand('terminee', heures=8)
        self.client.force_authenticate(user=self.user)
        res = self.client.get(f'/api/projects/candidatures/{cand.pk}/attestation/')
        self.assertEqual(res.status_code, status.HTTP_200_OK)


class ListQueryCountTests(ProjectsAndMissionsTests):
    """Le nombre de requêtes SQL d'une liste ne doit pas grandir avec le nombre d'éléments (N+1)."""

    def _count(self, url):
        from django.db import connection
        from django.test.utils import CaptureQueriesContext
        with CaptureQueriesContext(connection) as ctx:
            res = self.client.get(url)
        self.assertEqual(res.status_code, 200)
        return len(ctx.captured_queries)

    def _more_projects(self, n):
        from campaigns.models import Campagne
        today = date.today()
        for i in range(n):
            p = Projet.objects.create(titre=f'P{i}', description='d', budget=1, date_debut=today, date_fin=today)
            Mission.objects.create(projet=p, titre=f'M{i}', date_debut=today, date_fin=today)
            Campagne.objects.create(projet=p, titre=f'C{i}', description='d', objectif=10, date_debut=today, date_fin=today)

    def test_projects_and_campaigns_lists_are_not_n_plus_one(self):
        self._more_projects(1)
        before = {u: self._count(u) for u in ('/api/projects/projets/', '/api/campaigns/campagnes/', '/api/projects/missions/')}
        self._more_projects(5)
        after = {u: self._count(u) for u in before}
        self.assertEqual(before, after)
