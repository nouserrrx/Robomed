from django.test import TestCase

# Create your tests here.


class ContactAbuseTests(TestCase):
    def setUp(self):
        from django.core.cache import cache
        from rest_framework.test import APIClient
        from accounts.models import CustomUser
        cache.clear()
        self.client = APIClient()
        self.user = CustomUser.objects.create_user(
            username='spam', email='spam@example.org', password='Password123!xyz', is_approved=True)

    def payload(self, **extra):
        return {'nom': 'X', 'email': 'x@example.org', 'sujet': 's', 'message': 'm', **extra}

    def test_logged_in_users_are_throttled_too(self):
        self.client.force_authenticate(user=self.user)
        codes = [self.client.post('/api/contacts/', self.payload()).status_code for _ in range(7)]
        self.assertIn(429, codes)

    def test_sender_cannot_mark_message_as_read(self):
        from contacts.models import Contact
        res = self.client.post('/api/contacts/', self.payload(lu=True))
        self.assertEqual(res.status_code, 201)
        self.assertFalse(Contact.objects.get(pk=res.data['id']).lu)
