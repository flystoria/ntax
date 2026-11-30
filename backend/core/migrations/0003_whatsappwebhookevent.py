from django.db import migrations, models


class Migration(migrations.Migration):
    dependencies = [('core', '0002_taxrulesource_transaction_classification_confidence_and_more')]

    operations = [
        migrations.CreateModel(
            name='WhatsAppWebhookEvent',
            fields=[
                ('id', models.BigAutoField(auto_created=True, primary_key=True, serialize=False, verbose_name='ID')),
                ('event_id', models.CharField(max_length=255, unique=True)),
                ('event_type', models.CharField(blank=True, max_length=80)),
                ('message_id', models.CharField(blank=True, max_length=255)),
                ('status', models.CharField(blank=True, max_length=40)),
                ('phone_number_id', models.CharField(blank=True, max_length=80)),
                ('sender_number', models.CharField(blank=True, max_length=40)),
                ('payload', models.JSONField(default=dict)),
                ('received_at', models.DateTimeField(auto_now_add=True)),
            ],
            options={'ordering': ['-received_at']},
        ),
    ]
