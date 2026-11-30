"""Small, explainable forecasting primitives for tax dashboards."""

from dataclasses import dataclass
from math import isfinite
from statistics import mean


@dataclass(frozen=True)
class ForecastResult:
    values: list[float]
    confidence: str
    method: str
    warning: str | None = None


def forecast_linear(history, periods=3, minimum_points=3):
    """Project a series with a least-squares trend, refusing low-data input."""
    values = [float(value) for value in history]
    if periods < 1:
        raise ValueError('periods must be at least 1')
    if any(not isfinite(value) for value in values):
        raise ValueError('history must contain only finite numbers')
    if len(values) < minimum_points:
        return ForecastResult([], 'insufficient', 'linear-trend',
                              f'At least {minimum_points} observations are required.')
    x_mean = (len(values) - 1) / 2
    y_mean = mean(values)
    denominator = sum((index - x_mean) ** 2 for index in range(len(values)))
    slope = sum((index - x_mean) * (value - y_mean)
                for index, value in enumerate(values)) / denominator
    intercept = y_mean - slope * x_mean
    forecast = [max(0.0, intercept + slope * (len(values) + step))
                for step in range(periods)]
    return ForecastResult(forecast, 'baseline', 'linear-trend')


def backtest_linear(history, holdout=1):
    """Evaluate the baseline with a chronological holdout and MAE/MAPE."""
    values = [float(value) for value in history]
    if holdout < 1 or len(values) <= holdout + 2:
        return {'status': 'insufficient', 'mae': None, 'mape': None}
    train, actual = values[:-holdout], values[-holdout:]
    predicted = forecast_linear(train, holdout).values
    errors = [abs(expected - estimate) for expected, estimate in zip(actual, predicted)]
    percentage_errors = [error / abs(expected) * 100
                         for expected, error in zip(actual, errors) if expected != 0]
    return {'status': 'ok', 'mae': mean(errors),
            'mape': mean(percentage_errors) if percentage_errors else None}
