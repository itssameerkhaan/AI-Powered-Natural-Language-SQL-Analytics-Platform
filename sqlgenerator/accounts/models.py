from django.db import models
from django.contrib.auth.models import User

class PasswordResetOTP(models.Model):

    user = models.ForeignKey(User, on_delete=models.CASCADE)

    otp = models.CharField(max_length=6)

    created_at = models.DateTimeField(auto_now_add=True)

    is_verified = models.BooleanField(default=False)

    def __str__(self):
        return f"{self.user.email} - {self.otp}"


class SubjectAreaSetting(models.Model):
    container_details = models.TextField(blank=True)
    preparation_order = models.TextField(blank=True)
    silo = models.TextField(blank=True)
    repacking = models.TextField(blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        verbose_name = "Subject Area Setting"
        verbose_name_plural = "Subject Area Settings"

    def __str__(self):
        return f"Subject Area Setting #{self.pk}"


class SubjectAreaEntry(models.Model):
    SUBJECT_AREA_CHOICES = [
        ("Container Details", "Container Details"),
        ("Preparation Order", "Preparation Order"),
        ("Silo", "Silo"),
        ("Repacking", "Repacking"),
    ]

    subject_area = models.CharField(max_length=100, unique=True, choices=SUBJECT_AREA_CHOICES)
    description = models.TextField(blank=True)
    kpi = models.TextField(blank=True)
    questions = models.TextField(blank=True)
    tables = models.TextField(blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["id"]
        verbose_name = "Subject Area Entry"
        verbose_name_plural = "Subject Area Entries"

    def __str__(self):
        return self.subject_area
