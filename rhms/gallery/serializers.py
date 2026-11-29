import os
from rest_framework import serializers
from .models import Media

ALLOWED_EXTENSIONS = {'.jpg', '.jpeg', '.png', '.webp', '.gif', '.mp4', '.webm', '.mov'}
MAX_FILE_SIZE = 25 * 1024 * 1024  # 25 Mo max


class MediaSerializer(serializers.ModelSerializer):
    class Meta:
        model = Media
        fields = '__all__'

    def validate_fichier(self, value):
        if value:
            ext = os.path.splitext(value.name)[1].lower()
            if ext not in ALLOWED_EXTENSIONS:
                raise serializers.ValidationError(
                    f"Format de fichier '{ext}' non autorisé. Formats acceptés : {', '.join(sorted(ALLOWED_EXTENSIONS))}."
                )
            if value.size > MAX_FILE_SIZE:
                raise serializers.ValidationError("Le fichier dépasse la taille maximale autorisée (25 Mo).")
        return value

    def to_representation(self, instance):
        ret = super().to_representation(instance)
        if instance.fichier and not instance.url:
            request = self.context.get('request')
            ret['url'] = request.build_absolute_uri(instance.fichier.url) if request else instance.fichier.url
        return ret

