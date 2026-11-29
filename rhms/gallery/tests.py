from django.test import TestCase
from django.core.files.uploadedfile import SimpleUploadedFile
from rest_framework.test import APIClient
from rest_framework import status
from accounts.models import CustomUser


class GallerySecurityTests(TestCase):
    def setUp(self):
        self.client = APIClient()
        self.admin = CustomUser.objects.create_superuser(
            username='gallery_admin',
            email='admin@robomed.org',
            password='AdminPassword123!',
            role='administrateur',
            is_approved=True
        )
        self.client.force_authenticate(user=self.admin)

    def test_upload_allowed_image(self):
        file = SimpleUploadedFile("test_photo.jpg", b"fake-jpeg-content", content_type="image/jpeg")
        res = self.client.post('/api/gallery/', {
            'titre': 'Photo de mission',
            'fichier': file,
            'type': 'image'
        }, format='multipart')
        self.assertEqual(res.status_code, status.HTTP_201_CREATED)

    def test_upload_dangerous_file_extension_rejected(self):
        # Attempt to upload dangerous HTML / SVG / Script files
        for bad_filename, mime in [('exploit.html', 'text/html'), ('payload.svg', 'image/svg+xml'), ('malware.exe', 'application/octet-stream')]:
            file = SimpleUploadedFile(bad_filename, b"<script>alert(1)</script>", content_type=mime)
            res = self.client.post('/api/gallery/', {
                'titre': 'Test Upload',
                'fichier': file,
                'type': 'image'
            }, format='multipart')
            self.assertEqual(res.status_code, status.HTTP_400_BAD_REQUEST)
            self.assertIn('fichier', res.data)
