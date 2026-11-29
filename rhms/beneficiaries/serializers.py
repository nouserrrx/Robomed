from rest_framework import serializers
from .models import Beneficiaire


class BeneficiaireSerializer(serializers.ModelSerializer):
    class Meta:
        model = Beneficiaire
        fields = '__all__'
        read_only_fields = ['anonymise', 'date_anonymisation']
