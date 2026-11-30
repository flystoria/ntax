from django.db import migrations, models


class Migration(migrations.Migration):
    dependencies = [
        ('core', '0004_pushsubscription'),
    ]

    operations = [
        migrations.AlterField(
            model_name='taxpayerprofile',
            name='state_of_residence',
            field=models.CharField(blank=True, default='', max_length=50),
        ),
    ]
