from __future__ import annotations

import inspect
import time
from collections.abc import Callable
from datetime import UTC, datetime
from typing import Any, TypeVar

from garminconnect import (
    Garmin,
    GarminConnectAuthenticationError,
    GarminConnectConnectionError,
    GarminConnectTooManyRequestsError,
)

RETRY_DELAYS = (1, 5, 10)
_DEFAULT_SLEEP = time.sleep

_T = TypeVar("_T")


class GarminTransientError(Exception):
    """Raised when a Garmin request may succeed if retried."""


class GarminAuthFailure(Exception):
    """Raised when Garmin rejects the stored authentication."""


def call_with_retry(
    fn: Callable[..., _T],
    *args: Any,
    sleep: Callable[[float], None] = time.sleep,
    delays: tuple[float, ...] = RETRY_DELAYS,
    **kwargs: Any,
) -> _T:
    """Call a Garmin operation, retrying transient failures."""
    sleep_fn = time.sleep if sleep is _DEFAULT_SLEEP else sleep

    for attempt in range(len(delays) + 1):
        try:
            return fn(*args, **kwargs)
        except (GarminAuthFailure, GarminConnectAuthenticationError) as exc:
            if isinstance(exc, GarminAuthFailure):
                raise
            raise GarminAuthFailure(str(exc)) from exc
        except (
            GarminTransientError,
            GarminConnectConnectionError,
            GarminConnectTooManyRequestsError,
        ) as exc:
            transient = (
                exc
                if isinstance(exc, GarminTransientError)
                else GarminTransientError(str(exc))
            )
            if attempt >= len(delays):
                if transient is exc:
                    raise
                raise transient from exc
            sleep_fn(delays[attempt])

    raise RuntimeError("unreachable")  # pragma: no cover


def _garmin_kwargs(*, retry_attempts: int = 0) -> dict[str, Any]:
    """Build Garmin() kwargs supported by the installed garminconnect version.

    0.3.6+ accepts retry_attempts; 0.3.2 (Python <3.12 lock) does not.
    """
    params = inspect.signature(Garmin.__init__).parameters
    kwargs: dict[str, Any] = {}
    if "retry_attempts" in params:
        kwargs["retry_attempts"] = retry_attempts
    return kwargs


def garmin_from_tokens(tokens_json: str) -> Garmin:
    """Create an authenticated Garmin client from an inline tokenstore."""
    api = Garmin(**_garmin_kwargs(retry_attempts=0))
    call_with_retry(api.login, tokens_json)
    return api


def map_hrv_status(raw: str | None) -> str:
    """Map Garmin HRV status values to the API's curated status set."""
    if not raw:
        return "unavailable"
    normalized = raw.lower()
    if normalized in {"balanced", "unbalanced", "low", "poor"}:
        return normalized
    return "unavailable"


_ACTIVITY_TYPE_MAP = {
    "strength_training": "strength_training",
    "indoor_cardio": "cardio",
    "cardio": "cardio",
    "running": "running",
    "trail_running": "running",
    "treadmill_running": "running",
    "cycling": "cycling",
    "road_biking": "cycling",
    "indoor_cycling": "cycling",
    "walking": "walking",
    "hiking": "hiking",
}


def map_activity_type(type_key: str | None) -> str:
    """Map a Garmin activity type key to the API's activity type set."""
    if not type_key:
        return "other"
    return _ACTIVITY_TYPE_MAP.get(type_key, "other")


def _optional_call(fn: Callable[..., _T], *args: Any) -> _T | None:
    try:
        return call_with_retry(fn, *args)
    except GarminTransientError:
        return None


def _dict(value: Any) -> dict[str, Any]:
    return value if isinstance(value, dict) else {}


def _number(value: Any, default: int | float = 0) -> Any:
    return value if isinstance(value, (int, float)) else default


def _seconds_to_hours(value: Any) -> float:
    return round(_number(value) / 3600, 1)


def _normalize_activities(raw: Any) -> list[dict[str, Any]]:
    if isinstance(raw, list):
        return [activity for activity in raw if isinstance(activity, dict)]
    if isinstance(raw, dict):
        for key in ("activityList", "activities", "ActivitiesForDay"):
            activities = raw.get(key)
            if isinstance(activities, list):
                return [
                    activity for activity in activities if isinstance(activity, dict)
                ]
    return []


def _start_time_utc(activity: dict[str, Any]) -> str | None:
    """ISO-8601 UTC start from Garmin's ``startTimeGMT``, or None when absent.

    Garmin sends a naive timestamp such as ``2026-07-18 05:30:00``. That clock
    is GMT, not the watch's local zone — overseas activities need it so Hevy
    linking does not treat the local clock as Africa/Johannesburg.
    """
    raw = activity.get("startTimeGMT")
    if not isinstance(raw, str) or not raw.strip():
        return None
    text = raw.strip().replace("Z", "+00:00").replace(" ", "T", 1)
    if "T" in text:
        _, _, time_part = text.partition("T")
        if time_part and "+" not in time_part and "-" not in time_part:
            text = f"{text}+00:00"
    try:
        parsed = datetime.fromisoformat(text)
    except ValueError:
        return None
    if parsed.tzinfo is None:
        parsed = parsed.replace(tzinfo=UTC)
    return parsed.astimezone(UTC).isoformat()


def _activity_payload(activity: dict[str, Any]) -> dict[str, Any]:
    activity_type = _dict(activity.get("activityType"))
    start_local = activity.get("startTimeLocal")
    start_local = start_local if isinstance(start_local, str) else ""
    start_time = (
        start_local.split(" ", maxsplit=1)[1][:5]
        if " " in start_local
        else start_local[:5]
    )
    duration = _number(activity.get("duration"))
    distance = activity.get("distance")

    return {
        "id": str(activity.get("activityId") or ""),
        "name": str(activity.get("activityName") or ""),
        "type": map_activity_type(activity_type.get("typeKey")),
        "startTime": start_time,
        "startTimeUtc": _start_time_utc(activity),
        "durationMin": round(duration / 60) if duration else 0,
        "calories": round(_number(activity.get("calories"))),
        "avgHr": round(
            _number(activity.get("avgHR") or activity.get("averageHR"))
        ),
        "distanceKm": (
            round(_number(distance) / 1000, 2)
            if isinstance(distance, (int, float)) and distance
            else None
        ),
    }


def _pick_primary_entry(raw: Any) -> dict[str, Any]:
    """Pick the primary-training-device entry, else the first usable entry."""
    if not isinstance(raw, list):
        return {}
    entries = [entry for entry in raw if isinstance(entry, dict)]
    for entry in entries:
        if entry.get("primaryTrainingDevice") is True:
            return entry
    return entries[0] if entries else {}


def _normalize_training_readiness(raw: Any) -> dict[str, Any] | None:
    entry = _pick_primary_entry(raw)
    if not entry:
        return None
    recovery_time = entry.get("recoveryTime")
    return {
        "score": entry.get("score"),
        "level": entry.get("level"),
        "sleepScore": entry.get("sleepScore"),
        "sleepFactorPercent": entry.get("sleepScoreFactorPercent"),
        "recoveryTime": recovery_time,
        "recoveryTimeHours": (
            round(recovery_time / 60, 1)
            if isinstance(recovery_time, (int, float))
            else None
        ),
        "recoveryFactorPercent": entry.get("recoveryTimeFactorPercent"),
        "acwrFactorPercent": entry.get("acwrFactorPercent"),
        "acuteLoad": entry.get("acuteLoad"),
    }


def _normalize_training_status(raw: Any) -> dict[str, Any] | None:
    if not isinstance(raw, dict) or not raw:
        return None

    vo2_generic = _dict(_dict(raw.get("mostRecentVO2Max")).get("generic"))

    status_entries = _dict(
        _dict(raw.get("mostRecentTrainingStatus")).get("latestTrainingStatusData")
    )
    status_entry = _pick_primary_entry(list(status_entries.values()))
    acute_load_dto = _dict(status_entry.get("acuteTrainingLoadDTO"))

    balance_entries = _dict(
        _dict(raw.get("mostRecentTrainingLoadBalance")).get(
            "metricsTrainingLoadBalanceDTOMap"
        )
    )
    balance_entry = _pick_primary_entry(list(balance_entries.values()))
    load_balance = None
    if balance_entry:
        load_balance = {
            "aerobicLow": round(balance_entry.get("monthlyLoadAerobicLow"), 1)
            if isinstance(balance_entry.get("monthlyLoadAerobicLow"), (int, float))
            else None,
            "aerobicHigh": round(balance_entry.get("monthlyLoadAerobicHigh"), 1)
            if isinstance(balance_entry.get("monthlyLoadAerobicHigh"), (int, float))
            else None,
            "anaerobic": round(balance_entry.get("monthlyLoadAnaerobic"), 1)
            if isinstance(balance_entry.get("monthlyLoadAnaerobic"), (int, float))
            else None,
            "aerobicLowTarget": [
                balance_entry.get("monthlyLoadAerobicLowTargetMin"),
                balance_entry.get("monthlyLoadAerobicLowTargetMax"),
            ],
            "aerobicHighTarget": [
                balance_entry.get("monthlyLoadAerobicHighTargetMin"),
                balance_entry.get("monthlyLoadAerobicHighTargetMax"),
            ],
            "anaerobicTarget": [
                balance_entry.get("monthlyLoadAnaerobicTargetMin"),
                balance_entry.get("monthlyLoadAnaerobicTargetMax"),
            ],
            "feedbackPhrase": balance_entry.get("trainingBalanceFeedbackPhrase"),
        }

    return {
        "vo2Max": vo2_generic.get("vo2MaxValue"),
        "vo2MaxPrecise": vo2_generic.get("vo2MaxPreciseValue"),
        "vo2MaxDate": vo2_generic.get("calendarDate"),
        "statusCode": status_entry.get("trainingStatus"),
        "statusPhrase": status_entry.get("trainingStatusFeedbackPhrase"),
        "statusDate": status_entry.get("calendarDate"),
        "acuteLoad": acute_load_dto.get("dailyTrainingLoadAcute"),
        "chronicLoad": acute_load_dto.get("dailyTrainingLoadChronic"),
        "acwr": acute_load_dto.get("dailyAcuteChronicWorkloadRatio"),
        "acwrPercent": acute_load_dto.get("acwrPercent"),
        "acwrStatus": acute_load_dto.get("acwrStatus"),
        "loadBalance": load_balance,
    }


def _normalize_body_battery(raw: Any) -> dict[str, Any] | None:
    entry = raw[0] if isinstance(raw, list) and raw else None
    if not isinstance(entry, dict):
        return None
    return {
        "charged": entry.get("charged"),
        "drained": entry.get("drained"),
        "highest": entry.get("bodyBatteryHighestValue"),
        "lowest": entry.get("bodyBatteryLowestValue"),
    }


def _normalize_stress(raw: Any) -> dict[str, Any] | None:
    avg = _dict(raw).get("avgStressLevel")
    if avg is None:
        return None
    return {"avg": avg, "max": _dict(raw).get("maxStressLevel")}


def _normalize_endurance_score(raw: Any) -> dict[str, Any] | None:
    entry = _dict(raw)
    overall = entry.get("overallScore")
    if overall is None:
        return None
    return {"overall": overall, "classification": entry.get("classification")}


def _normalize_intensity_minutes(raw: Any) -> dict[str, Any] | None:
    entry = _dict(raw)
    moderate = entry.get("moderateMinutes")
    vigorous = entry.get("vigorousMinutes")
    if moderate is None or vigorous is None:
        return None
    return {
        "moderate": moderate,
        "vigorous": vigorous,
        "weeklyModerate": entry.get("weeklyModerate"),
        "weeklyVigorous": entry.get("weeklyVigorous"),
        "weeklyTotal": entry.get("weeklyTotal"),
        "weekGoal": entry.get("weekGoal"),
    }


def _normalize_hill_score(raw: Any) -> dict[str, Any] | None:
    entry = _dict(raw)
    overall = entry.get("overallScore")
    if overall is None:
        return None
    return {
        "strength": entry.get("strengthScore"),
        "endurance": entry.get("enduranceScore"),
        "overall": overall,
    }


def _normalize_fitness_age(raw: Any) -> dict[str, Any] | None:
    entry = _dict(raw)
    fitness_age = entry.get("fitnessAge")
    if fitness_age is None:
        return None
    return {
        "fitnessAge": fitness_age,
        "chronologicalAge": entry.get("chronologicalAge"),
    }


def _normalize_respiration(raw: Any) -> dict[str, Any] | None:
    avg = _dict(raw).get("avgSleepRespirationValue")
    if avg is None:
        return None
    return {"avgSleep": avg}


def _normalize_spo2(raw: Any) -> dict[str, Any] | None:
    entry = _dict(raw)
    avg_sleep = entry.get("avgSleepSpO2")
    avg_7d = entry.get("lastSevenDaysAvgSpO2")
    if avg_sleep is None and avg_7d is None:
        return None
    return {"avgSleep": avg_sleep, "avg7d": avg_7d}


def normalize_lactate_threshold(raw: Any) -> dict[str, Any] | None:
    """Map garminconnect lactate threshold payload to API fields."""
    if not isinstance(raw, dict):
        return None
    entry = _dict(raw.get("speed_and_heart_rate"))
    power = _dict(raw.get("power"))
    speed_raw = entry.get("speed")
    heart = entry.get("heartRate")
    ftp = power.get("functionalThresholdPower")
    ptw = power.get("powerToWeight")
    if (
        speed_raw is None
        and heart is None
        and ftp is None
        and ptw is None
    ):
        return None
    speed_mps = (
        round(speed_raw * 10, 4) if isinstance(speed_raw, (int, float)) else None
    )
    heart_rate = (
        round(_number(heart)) or None if isinstance(heart, (int, float)) else None
    )
    power_watts = (
        round(_number(ftp)) or None if isinstance(ftp, (int, float)) else None
    )
    power_wkg = (
        round(float(ptw), 2) if isinstance(ptw, (int, float)) else None
    )
    return {
        "heartRate": heart_rate,
        "speedMps": speed_mps,
        "paceSecPerKm": round(1000 / speed_mps) if speed_mps else None,
        "powerWatts": power_watts,
        "powerWkg": power_wkg,
        "asOf": entry.get("calendarDate") or power.get("calendarDate"),
    }


def fetch_lactate_threshold(api: Garmin) -> dict[str, Any] | None:
    """Latest running lactate threshold; None when Garmin has no data or call fails."""
    try:
        raw = call_with_retry(api.get_lactate_threshold)
    except Exception:
        return None
    return normalize_lactate_threshold(raw)


def fetch_and_normalize_day(api: Garmin, date_str: str) -> dict[str, Any]:
    """Fetch and normalize one Garmin day into a DailyHealth payload."""
    summary = _dict(call_with_retry(api.get_user_summary, date_str))
    sleep = _dict(_optional_call(api.get_sleep_data, date_str))
    heart_rates = _dict(_optional_call(api.get_heart_rates, date_str))
    hrv = _dict(_optional_call(api.get_hrv_data, date_str))
    activities_raw = _optional_call(
        api.get_activities_by_date,
        date_str,
        date_str,
    )
    readiness = _optional_call(api.get_training_readiness, date_str)
    status_raw = _optional_call(api.get_training_status, date_str)
    battery_raw = _optional_call(api.get_body_battery, date_str)
    stress_raw = _optional_call(api.get_stress_data, date_str)
    endurance_raw = _optional_call(api.get_endurance_score, date_str)
    intensity_raw = _optional_call(api.get_intensity_minutes_data, date_str)
    hill_raw = _optional_call(api.get_hill_score, date_str)
    fitness_age_raw = _optional_call(api.get_fitnessage_data, date_str)
    respiration_raw = _optional_call(api.get_respiration_data, date_str)
    spo2_raw = _optional_call(api.get_spo2_data, date_str)

    sleep_dto = _dict(sleep.get("dailySleepDTO"))
    sleep_scores = _dict(sleep_dto.get("sleepScores"))
    overall_sleep_score = _dict(sleep_scores.get("overall"))
    hrv_summary = _dict(hrv.get("hrvSummary"))

    return {
        "date": date_str,
        "steps": round(_number(summary.get("totalSteps"))),
        "stepGoal": round(_number(summary.get("dailyStepGoal"))),
        "totalCalories": round(_number(summary.get("totalKilocalories"))),
        "activeCalories": round(_number(summary.get("activeKilocalories"))),
        "bmrCalories": round(_number(summary.get("bmrKilocalories"))),
        "restingHr": round(
            _number(
                heart_rates.get("restingHeartRate")
                or summary.get("restingHeartRate")
            )
        ),
        "minHr": round(
            _number(heart_rates.get("minHeartRate") or summary.get("minHeartRate"))
        ),
        "maxHr": round(
            _number(heart_rates.get("maxHeartRate") or summary.get("maxHeartRate"))
        ),
        "avgRestingHr7d": round(
            _number(heart_rates.get("lastSevenDaysAvgRestingHeartRate"))
        ),
        "sleepHours": _seconds_to_hours(sleep_dto.get("sleepTimeSeconds")),
        "deepSleepHours": _seconds_to_hours(sleep_dto.get("deepSleepSeconds")),
        "remSleepHours": _seconds_to_hours(sleep_dto.get("remSleepSeconds")),
        "lightSleepHours": _seconds_to_hours(sleep_dto.get("lightSleepSeconds")),
        "sleepAvgHr": round(_number(sleep_dto.get("avgHeartRate"))),
        "sleepScore": overall_sleep_score.get("value"),
        "hrv": hrv_summary.get("lastNightAvg"),
        "hrvStatus": map_hrv_status(hrv_summary.get("status")),
        "hrvWeeklyAvg": hrv_summary.get("weeklyAvg"),
        "activities": [
            _activity_payload(activity)
            for activity in _normalize_activities(activities_raw)
        ],
        "trainingReadiness": _normalize_training_readiness(readiness),
        "trainingStatus": _normalize_training_status(status_raw),
        "bodyBattery": _normalize_body_battery(battery_raw),
        "stress": _normalize_stress(stress_raw),
        "enduranceScore": _normalize_endurance_score(endurance_raw),
        "intensityMinutes": _normalize_intensity_minutes(intensity_raw),
        "hillScore": _normalize_hill_score(hill_raw),
        "fitnessAge": _normalize_fitness_age(fitness_age_raw),
        "respiration": _normalize_respiration(respiration_raw),
        "spo2": _normalize_spo2(spo2_raw),
    }
