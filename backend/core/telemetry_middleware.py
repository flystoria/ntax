import time

from .telemetry import feature_for_path, record_event


class TelemetryMiddleware:
    """Track API activity while excluding request bodies and query strings."""

    def __init__(self, get_response):
        self.get_response = get_response

    def __call__(self, request):
        path = request.path
        should_track = path.startswith('/api/') and not path.startswith('/api/telemetry/')
        if not should_track:
            return self.get_response(request)

        started = time.perf_counter()
        try:
            response = self.get_response(request)
        except Exception:
            self._record(request, 500, started)
            raise

        self._record(request, response.status_code, started)
        return response

    @staticmethod
    def _record(request, status_code, started):
        user = getattr(request, 'user', None)
        profile = None
        if user is not None and getattr(user, 'is_authenticated', False):
            profile = getattr(user, 'taxpayerprofile', None)
        record_event(
            profile=profile,
            event_name='api_error' if status_code >= 400 else 'api_request',
            feature=feature_for_path(request.path),
            method=request.method,
            path=request.path,
            status_code=status_code,
            duration_ms=max(0, round((time.perf_counter() - started) * 1000)),
        )
