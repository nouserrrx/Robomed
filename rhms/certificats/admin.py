from django.contrib import admin

from .models import Certificat


@admin.register(Certificat)
class CertificatAdmin(admin.ModelAdmin):
    list_display = ('numero', 'titulaire_nom', 'type', 'date_emission', 'revoque')
    list_filter = ('type', 'revoque')
    search_fields = ('numero', 'code', 'titulaire_nom')
    readonly_fields = ('numero', 'code', 'created_at')
