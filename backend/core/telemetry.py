import logging

from .models import TelemetryEvent

logger = logging.getLogger(__name__)


def feature_for_path(path):
    parts = [part for part in path.split('/') if part]
    if len(parts) >= 2 and parts[0] == 'api':
        return parts[1].replace('-', '_')
    return parts[0].replace('-', '_') if parts else 'other'


def record_event(*, profile=None, event_name, feature='', method='', path='',
                 status_code=None, duration_ms=None, metadata=None):
    """Record telemetry without allowing telemetry failures to affect the app."""
    try:
        safe_metadata = metadata if isinstance(metadata, dict) else {}
        TelemetryEvent.objects.create(
            profile=profile,
            event_name=str(event_name)[:80],
            feature=str(feature)[:80],
            method=str(method)[:10],
            path=str(path).split('?', 1)[0][:200],
            status_code=status_code,
            duration_ms=duration_ms,
            metadata=safe_metadata,
        )
    except Exception:
        logger.exception('Telemetry recording failed')
