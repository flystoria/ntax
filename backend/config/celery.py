import os
from celery import Celery

os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'config.settings')
app = Celery('ntax')
app.config_from_object('django.conf:settings', namespace='CELERY')
app.autodiscover_tasks()
app.conf.beat_schedule = {
    'send-daily-compliance-reminders': {'task': 'core.tasks.send_due_reminders', 'schedule': 60 * 60 * 24},
    'sync-mono-accounts': {'task': 'core.tasks.daily_mono_sync', 'schedule': 60 * 60 * 24},
}
