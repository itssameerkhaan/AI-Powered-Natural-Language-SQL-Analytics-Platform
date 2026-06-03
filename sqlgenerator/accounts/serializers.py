from django.contrib.auth.models import User
from rest_framework import serializers
from .models import SubjectAreaEntry, SubjectAreaSetting


class RegisterSerializer(serializers.ModelSerializer):

    class Meta:
        model = User
        fields = ['username', 'email', 'password']

        extra_kwargs = {
            'password': {'write_only': True}
        }

    def create(self, validated_data):

        user = User.objects.create_user(
            username=validated_data['username'],
            email=validated_data['email'],
            password=validated_data['password']
        )
        return user
    
class UserSerializer(serializers.ModelSerializer):

    class Meta:
        model = User
        fields = ['id', 'username', 'email', 'is_staff']


class SubjectAreaSettingSerializer(serializers.ModelSerializer):

    class Meta:
        model = SubjectAreaSetting
        fields = [
            'id',
            'container_details',
            'preparation_order',
            'silo',
            'repacking',
            'created_at',
            'updated_at',
        ]


class SubjectAreaEntrySerializer(serializers.ModelSerializer):

    class Meta:
        model = SubjectAreaEntry
        fields = [
            'id',
            'subject_area',
            'description',
            'kpi',
            'questions',
            'tables',
            'created_at',
            'updated_at',
        ]


