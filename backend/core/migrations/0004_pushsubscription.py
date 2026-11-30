from django.db import migrations, models
import django.db.models.deletion

class Migration(migrations.Migration):
    dependencies = [('core', '0003_whatsappwebhookevent')]
    operations = [migrations.CreateModel(
        name='PushSubscription',
        fields=[
            ('id', models.BigAutoField(auto_created=True, primary_key=True, serialize=False, verbose_name='ID')),
            ('endpoint', models.URLField(max_length=1200, unique=True)),
            ('p256dh', models.TextField()), ('auth', models.TextField()),
            ('user_agent', models.TextField(blank=True)), ('is_active', models.BooleanField(default=True)),
            ('created_at', models.DateTimeField(auto_now_add=True)), ('last_seen_at', models.DateTimeField(auto_now=True)),
            ('profile', models.ForeignKey(on_delete=django.db.models.deletion.CASCADE, related_name='push_subscriptions', to='core.taxpayerprofile')),
        ], options={'ordering': ['-last_seen_at']},
    )]
