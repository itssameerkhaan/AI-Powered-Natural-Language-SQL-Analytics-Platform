# Generated manually on 2026-04-29

from django.db import migrations, models


class Migration(migrations.Migration):

    dependencies = [
        ('chat', '0004_conversation_histo_subject_area'),
    ]

    operations = [
        migrations.AddField(
            model_name='queryhistory',
            name='final_question',
            field=models.TextField(blank=True, null=True),
        ),
    ]
