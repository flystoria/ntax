"""Run safe pre-staging checks without mutating application data.

This command deliberately reports external integrations as configured or
manual-check rather than pretending that a local run proves a live provider.
Run with ``--strict`` in CI/deployment; local development may omit secrets.
"""

import json
import os
from pathlib import Path

from django.conf import settings
from django.core.management.base import BaseCommand
from django.db import connection
from django.db.migrations.executor import MigrationExecutor
from django.urls import reverse


class Command(BaseCommand):
    help = 'Validate deployment, migration, integration, and route readiness.'

    def add_arguments(self, parser):
        parser.add_argument('--strict', action='store_true', help='Return a failing exit code for missing production configuration.')
        parser.add_argument('--json', action='store_true', help='Print machine-readable results.')

    def handle(self, *args, **options):
        strict = options['strict']
        project_root = Path(settings.BASE_DIR).parent
        results = []

        def check(name, status, detail, blocking=False):
            results.append({'name': name, 'status': status, 'detail': detail, 'blocking': blocking})

        try:
            with connection.cursor() as cursor:
                cursor.execute('SELECT 1')
            check('database', 'pass', 'Database connection succeeded.')
        except Exception as exc:
            check('database', 'fail', str(exc), True)

        try:
            executor = MigrationExecutor(connection)
            plan = executor.migration_plan(executor.loader.graph.leaf_nodes())
            if plan:
                check('migrations', 'fail', f'{len(plan)} migration operation(s) are unapplied.', True)
            else:
                check('migrations', 'pass', 'All migrations are applied.')
        except Exception as exc:
            check('migrations', 'fail', str(exc), True)

        required = {
            'MONO_SECRET_KEY': os.environ.get('MONO_SECRET_KEY'),
            'CRON_SECRET': os.environ.get('CRON_SECRET'),
            'CELERY_BROKER_URL': os.environ.get('CELERY_BROKER_URL') or os.environ.get('REDIS_URL'),
            'PUSH_VAPID_PUBLIC_KEY': settings.PUSH_VAPID_PUBLIC_KEY,
            'PUSH_VAPID_PRIVATE_KEY': settings.PUSH_VAPID_PRIVATE_KEY,
            'PUSH_VAPID_SUBJECT': settings.PUSH_VAPID_SUBJECT,
        }
        for name, value in required.items():
            if value:
                check(name, 'pass', 'Configured.')
            else:
                check(name, 'fail' if strict else 'warn', 'Missing configuration.', strict)

        if not settings.DEBUG and os.environ.get('DJANGO_SECRET_KEY'):
            check('production-security', 'pass', 'Production mode and secret key are configured.')
        else:
            check('production-security', 'fail' if strict else 'warn', 'Run with DEBUG=false and a deployment secret before production.', strict)

        if not settings.DEBUG and settings.ENABLE_DJANGO_ADMIN:
            check('django-admin', 'fail', 'Django admin must remain disabled in production.', True)
        else:
            check('django-admin', 'pass', 'Privileged Django admin surface is disabled.')

        routes = ('register', 'banking_sync', 'push_vapid_public_key', 'push_subscription', 'daily_reminders')
        for route in routes:
            try:
                reverse(route)
                check(f'route:{route}', 'pass', 'Route resolves.')
            except Exception as exc:
                check(f'route:{route}', 'fail', str(exc), True)

        vercel_file = project_root / 'backend' / 'vercel.json'
        if vercel_file.exists() and 'daily-reminders' in vercel_file.read_text(encoding='utf-8'):
            check('vercel-cron', 'pass', 'Daily reminder cron is declared.')
        else:
            check('vercel-cron', 'fail', 'Daily reminder cron declaration is missing.', True)

        parser_file = project_root / 'frontend' / 'src' / 'utils' / 'statementParser.ts'
        if parser_file.exists() and 'parseScannedPdfWithOcr' in parser_file.read_text(encoding='utf-8'):
            check('document-ingestion', 'pass', 'Spreadsheet parser and scanned-PDF OCR fallback are present; real bank files still require fixture review.')
        else:
            check('document-ingestion', 'fail', 'Document ingestion/OCR fallback is missing.', True)

        check('mono-live-connectivity', 'manual', 'Run one sandbox link and sync in staging; secrets alone do not prove Mono connectivity.')
        check('push-device-delivery', 'manual', 'Subscribe one real phone, trigger a test reminder, and confirm receipt.')
        check('auth-provider-flow', 'manual', 'Verify email confirmation, Google callback, and returning sign-in on the deployed domain.')

        failed = [item for item in results if item['blocking'] and item['status'] == 'fail']
        if options['json']:
            self.stdout.write(json.dumps({'ok': not failed, 'checks': results}, indent=2))
        else:
            for item in results:
                self.stdout.write(f"[{item['status'].upper()}] {item['name']}: {item['detail']}")
            self.stdout.write('STAGING CHECK: ' + ('PASS' if not failed else f'BLOCKED ({len(failed)} blocking check(s))'))
        if failed:
            raise SystemExit(1)
