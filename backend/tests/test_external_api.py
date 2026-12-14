from __future__ import annotations

import uuid
from datetime import date, datetime, timedelta, timezone
from pathlib import Path

import pytest
import requests
from fastapi import HTTPException

from backend.api import external_service
from backend.api.external_time import today_key
from backend.api.routes import external
from backend.config import Settings
from backend.database import get_db
from backend.db_models import (
    CheckInPhotoRow,
    CheckInRow,
    DayStatusRow,
    GarminDailyHealthRow,
    GarminMetricSnapshotRow,
    HevyWorkoutRow,
    UserRow,
)
from backend.hevy_client import HevyAPIError
from backend.tests.conftest import register_user
from backend.tests.test_health_api import connect_garmin, health_payload


GOAL = {"calories": 2000, "protein": 150, "carbs": 200, "fat": 70}


def issue_key(client, headers) -> str:
    response = client.post("/api/settings/external-api-key", headers=headers)
    assert response.status_code == 201, response.text
    return response.json()["apiKey"]


def external_headers(api_key: str) -> dict[str, str]:
    return {"Authorization": f"Bearer {api_key}"}


def set_goal(client, headers) -> None:
    response = client.put("/api/goals", headers=headers, json=GOAL)
    assert response.status_code == 200, response.text


def db_session(client):
    gen = client.app.dependency_overrides[get_db]()
    db = next(gen)
    return db, gen


def close_db(gen) -> None:
    try:
        next(gen)
    except StopIteration:
        pass


@pytest.fixture()
def disconnected_garmin(client):
    headers = register_user(client, "range-off@example.com")
    client.headers.update(external_headers(issue_key(client, headers)))


@pytest.fixture()
def seeded_garmin_days(client):
    headers = register_user(client, "range@example.com")
    client.headers.update(external_headers(issue_key(client, headers)))
    user_id = client.get("/api/users/me", headers=headers).json()["id"]
    connect_garmin(client, headers)
    db, gen = db_session(client)
    try:
        for day in ("2026-09-01", "2026-09-02", "2026-09-03"):
            payload = health_payload(day, steps=12000)
            payload["sleepScore"] = 71
            db.add(
                GarminDailyHealthRow(
                    user_id=user_id,
                    date=day,
                    payload=payload,
                    fetched_at=datetime.utcnow(),
                    is_complete=True,
                )
            )
        db.commit()
    finally:
        db.close()
        close_db(gen)


def test_external_docs_ship_inside_the_backend_package() -> None:
    from backend.api.routes.external import _DOCS_PATH, _INFO_PATH

    backend_root = Path(__file__).resolve().parents[1]
    assert _DOCS_PATH.is_file()
    assert _INFO_PATH.is_file()
    assert _DOCS_PATH.is_relative_to(backend_root)
    assert _INFO_PATH.is_relative_to(backend_root)


def test_info_and_docs_are_public(client) -> None:
    info = client.get("/api/external/info")
    assert info.status_code == 200
    assert "text/plain" in info.headers["content-type"]
    body = info.text
    assert "POST /api/external/quick-log" in body
    assert "POST /api/external/log-food" in body
    assert "POST /api/external/meals" in body
    assert "PATCH /api/external/foods/{foodId}" in body
    assert "DELETE /api/external/foods/{foodId}" in body
    assert "PATCH /api/external/meals/{mealId}" in body
    assert "DELETE /api/external/meals/{mealId}" in body
    assert "POST /api/external/log-meal" in body
    assert "DELETE /api/external/entries/{entryId}" in body
    assert "PUT /api/external/weight" in body
    assert "AI estimate" in body

    docs = client.get("/api/external/docs")
    assert docs.status_code == 200
    assert "text/markdown" in docs.headers["content-type"]
    assert "Authorization: Bearer ht_" in docs.text


def test_external_routes_reject_missing_and_jwt_credentials(client, auth_headers) -> None:
    assert client.get("/api/external/foods").status_code == 401
    jwt_response = client.get("/api/external/foods", headers=auth_headers)
    assert jwt_response.status_code == 401
    assert client.get("/api/external/estimate", headers=auth_headers).status_code == 404


def test_generate_revoke_and_rotate_external_api_key(client, auth_headers) -> None:
    missing = client.get("/api/settings/external-api-key", headers=auth_headers)
    assert missing.status_code == 200
    assert missing.json()["hasKey"] is False

    created = client.post("/api/settings/external-api-key", headers=auth_headers)
    assert created.status_code == 201
    api_key = created.json()["apiKey"]
    assert api_key.startswith("ht_")
    assert created.json()["prefix"] == api_key[:12]

    status = client.get("/api/settings/external-api-key", headers=auth_headers)
    assert status.json()["hasKey"] is True
    assert status.json()["prefix"] == api_key[:12]
    assert "apiKey" not in status.json()

    foods = client.get("/api/external/foods", headers=external_headers(api_key))
    assert foods.status_code == 200
    assert foods.json() == []

    revoked = client.delete("/api/settings/external-api-key", headers=auth_headers)
    assert revoked.status_code == 204
    assert client.get("/api/external/foods", headers=external_headers(api_key)).status_code == 401

    rotated = issue_key(client, auth_headers)
    assert client.get("/api/external/foods", headers=external_headers(api_key)).status_code == 401
    assert client.get("/api/external/foods", headers=external_headers(rotated)).status_code == 200


def test_food_and_meal_search_is_compact(client, auth_headers) -> None:
    api_key = issue_key(client, auth_headers)
    headers = external_headers(api_key)
    created = client.post(
        "/api/external/foods",
        headers=headers,
        json={
            "name": "  Chicken breast  ",
            "description": "grilled",
            "calories": 165,
            "protein": 31,
            "carbs": 0,
            "fat": 3.6,
        },
    )
    assert created.status_code == 201, created.text
    food = created.json()
    assert food["name"] == "Chicken breast"
    assert food["description"] == "grilled"
    assert "imageUrl" not in food
    assert food["calories"] == 165

    other = client.post(
        "/api/foods",
        headers=auth_headers,
        json={"name": "Rice", "calories": 200, "protein": 4, "carbs": 45, "fat": 0.5},
    )
    assert other.status_code == 201, other.text

    listed = client.get("/api/external/foods", headers=headers, params={"q": "CHICK"})
    assert listed.status_code == 200
    assert [item["name"] for item in listed.json()] == ["Chicken breast"]
    assert listed.json()[0]["description"] == "grilled"
    assert "imageUrl" not in listed.json()[0]

    meal = client.post(
        "/api/meals",
        headers=auth_headers,
        json={
            "name": "Chicken bowl",
            "calories": 500,
            "protein": 40,
            "carbs": 50,
            "fat": 12,
            "items": [{"foodId": food["id"], "quantity": 1, "sortOrder": 0}],
        },
    )
    assert meal.status_code == 201, meal.text
    meals = client.get("/api/external/meals", headers=headers, params={"q": "bowl"})
    assert meals.status_code == 200
    body = meals.json()
    assert len(body) == 1
    assert body[0]["name"] == "Chicken bowl"
    assert body[0]["description"] is None
    assert "imageUrl" not in body[0]
    assert body[0]["items"] == [
        {"foodId": food["id"], "foodName": "Chicken breast", "quantity": 1}
    ]


def test_manual_meal_create_saves_description_and_does_not_log(client, auth_headers) -> None:
    api_key = issue_key(client, auth_headers)
    headers = external_headers(api_key)
    created = client.post(
        "/api/external/meals",
        headers=headers,
        json={
            "name": "  Restaurant pasta  ",
            "description": "estimated from the menu",
            "calories": 700,
            "protein": 25,
            "carbs": 80,
            "fat": 28,
        },
    )
    assert created.status_code == 201, created.text
    meal = created.json()
    assert meal["name"] == "Restaurant pasta"
    assert meal["description"] == "estimated from the menu"
    assert meal["calories"] == 700
    assert meal["protein"] == 25
    assert meal["items"] == []
    assert "imageUrl" not in meal

    listed = client.get("/api/external/meals", headers=headers).json()
    assert listed[0]["id"] == meal["id"]
    assert listed[0]["description"] == "estimated from the menu"
    assert client.get("/api/entries", headers=auth_headers).json() == []

    missing_macros = client.post(
        "/api/external/meals",
        headers=headers,
        json={"name": "Incomplete", "calories": 100},
    )
    assert missing_macros.status_code == 422


def test_composed_meal_create_uses_a_portion_of_each_food(client, auth_headers) -> None:
    api_key = issue_key(client, auth_headers)
    headers = external_headers(api_key)
    chicken = client.post(
        "/api/external/foods",
        headers=headers,
        json={"name": "Chicken", "description": "grilled", "calories": 100, "protein": 10, "carbs": 20, "fat": 4},
    ).json()
    rice = client.post(
        "/api/external/foods",
        headers=headers,
        json={"name": "Rice", "calories": 80, "protein": 2, "carbs": 16, "fat": 2},
    ).json()

    created = client.post(
        "/api/external/meals",
        headers=headers,
        json={
            "name": "Chicken bowl",
            "description": "lunch combo",
            "items": [
                {"foodId": chicken["id"], "quantity": 1.5},
                {"foodId": rice["id"], "quantity": 0.5},
            ],
        },
    )
    assert created.status_code == 201, created.text
    meal = created.json()
    assert meal["description"] == "lunch combo"
    assert meal["calories"] == 190
    assert meal["protein"] == 16
    assert meal["carbs"] == 38
    assert meal["fat"] == 7
    assert meal["items"] == [
        {"foodId": chicken["id"], "foodName": "Chicken", "quantity": 1.5},
        {"foodId": rice["id"], "foodName": "Rice", "quantity": 0.5},
    ]

    duplicate = client.post(
        "/api/external/meals",
        headers=headers,
        json={
            "name": "Double chicken",
            "items": [
                {"foodId": chicken["id"], "quantity": 1},
                {"foodId": chicken["id"], "quantity": 0.5},
            ],
        },
    )
    assert duplicate.status_code == 400

    missing_food = client.post(
        "/api/external/meals",
        headers=headers,
        json={"name": "Ghost", "items": [{"foodId": str(uuid.uuid4()), "quantity": 1}]},
    )
    assert missing_food.status_code == 404

    other_headers = register_user(client, "meal-other@example.com")
    other_key = issue_key(client, other_headers)
    foreign = client.post(
        "/api/external/meals",
        headers=external_headers(other_key),
        json={"name": "Stolen", "items": [{"foodId": chicken["id"], "quantity": 1}]},
    )
    assert foreign.status_code == 404


def test_log_meal_scales_saved_macros(client, auth_headers) -> None:
    api_key = issue_key(client, auth_headers)
    headers = external_headers(api_key)
    meal = client.post(
        "/api/external/meals",
        headers=headers,
        json={
            "name": "Oats",
            "description": "with milk",
            "calories": 300,
            "protein": 12,
            "carbs": 40,
            "fat": 8,
        },
    ).json()

    logged = client.post(
        "/api/external/log-meal",
        headers=headers,
        json={"mealId": meal["id"], "servings": 1.5, "slot": "breakfast", "date": "2026-09-20"},
    )
    assert logged.status_code == 201, logged.text
    body = logged.json()
    assert body["name"] == "Oats"
    assert body["servings"] == 1.5
    assert body["calories"] == 450
    assert body["protein"] == 18
    assert body["carbs"] == 60
    assert body["fat"] == 12
    assert body["slot"] == "breakfast"
    assert body["logDate"] == "2026-09-20"

    entries = client.get("/api/entries", headers=auth_headers, params={"date": "2026-09-20"})
    assert entries.status_code == 200, entries.text
    assert entries.json()[0]["savedMealId"] == meal["id"]

    missing = client.post(
        "/api/external/log-meal",
        headers=headers,
        json={"mealId": str(uuid.uuid4()), "servings": 1, "slot": "lunch"},
    )
    assert missing.status_code == 404

    other_headers = register_user(client, "log-meal-other@example.com")
    other_key = issue_key(client, other_headers)
    foreign = client.post(
        "/api/external/log-meal",
        headers=external_headers(other_key),
        json={"mealId": meal["id"], "servings": 1, "slot": "lunch", "date": "2026-09-20"},
    )
    assert foreign.status_code == 404


def test_quick_log_does_not_save_a_food_and_log_food_scales_saved_macros(client, auth_headers) -> None:
    api_key = issue_key(client, auth_headers)
    headers = external_headers(api_key)
    food = client.post(
        "/api/external/foods",
        headers=headers,
        json={"name": "Yogurt", "calories": 100, "protein": 2.5, "carbs": 12, "fat": 0},
    ).json()

    quick = client.post(
        "/api/external/quick-log",
        headers=headers,
        json={
            "name": "Estimated toast",
            "slot": "breakfast",
            "calories": 220,
            "protein": 6,
            "carbs": 30,
            "fat": 8,
            "date": "2026-09-20",
        },
    )
    assert quick.status_code == 201, quick.text
    logged = quick.json()
    assert logged["servings"] == 1
    assert logged["calories"] == 220
    assert logged["slot"] == "breakfast"
    assert logged["logDate"] == "2026-09-20"
    assert logged["time"]

    foods = client.get("/api/external/foods", headers=headers).json()
    assert [item["name"] for item in foods] == ["Yogurt"]

    scaled = client.post(
        "/api/external/log-food",
        headers=headers,
        json={"foodId": food["id"], "servings": 1, "slot": "snack", "date": "2026-09-20"},
    )
    assert scaled.status_code == 201, scaled.text
    assert scaled.json()["name"] == "Yogurt"
    assert scaled.json()["calories"] == 100
    assert scaled.json()["protein"] == 3

    half = client.post(
        "/api/external/log-food",
        headers=headers,
        json={"foodId": food["id"], "servings": 0.5, "slot": "snack", "date": "2026-09-20"},
    )
    assert half.status_code == 201, half.text
    assert half.json()["calories"] == 50
    assert half.json()["servings"] == 0.5

    missing = client.post(
        "/api/external/log-food",
        headers=headers,
        json={"foodId": str(uuid.uuid4()), "servings": 1, "slot": "lunch"},
    )
    assert missing.status_code == 404

    other_headers = register_user(client, "other@example.com")
    other_key = issue_key(client, other_headers)
    foreign = client.post(
        "/api/external/log-food",
        headers=external_headers(other_key),
        json={"foodId": food["id"], "servings": 1, "slot": "lunch", "date": "2026-09-20"},
    )
    assert foreign.status_code == 404

    future = client.post(
        "/api/external/quick-log",
        headers=headers,
        json={
            "name": "Tomorrow",
            "slot": "dinner",
            "calories": 1,
            "protein": 0,
            "carbs": 0,
            "fat": 0,
            "date": "2099-01-01",
        },
    )
    assert future.status_code == 400


def test_delete_entry_is_owner_scoped(client, auth_headers) -> None:
    api_key = issue_key(client, auth_headers)
    headers = external_headers(api_key)
    created = client.post(
        "/api/external/quick-log",
        headers=headers,
        json={
            "name": "Apple",
            "slot": "snack",
            "calories": 80,
            "protein": 0,
            "carbs": 20,
            "fat": 0,
            "date": "2026-09-20",
        },
    )
    entry_id = created.json()["id"]
    other_headers = register_user(client, "deleter@example.com")
    other_key = issue_key(client, other_headers)
    denied = client.delete(
        f"/api/external/entries/{entry_id}",
        headers=external_headers(other_key),
    )
    assert denied.status_code == 404
    deleted = client.delete(f"/api/external/entries/{entry_id}", headers=headers)
    assert deleted.status_code == 204
    assert client.delete(f"/api/external/entries/{entry_id}", headers=headers).status_code == 404


def test_today_remaining_macros_and_disconnected_health(client, auth_headers) -> None:
    set_goal(client, auth_headers)
    api_key = issue_key(client, auth_headers)
    headers = external_headers(api_key)
    client.post(
        "/api/external/quick-log",
        headers=headers,
        json={
            "name": "Lunch",
            "slot": "lunch",
            "calories": 500,
            "protein": 40,
            "carbs": 50,
            "fat": 10,
            "date": "2026-09-20",
        },
    )
    missing_goal = register_user(client, "nogoal@example.com")
    no_goal_key = issue_key(client, missing_goal)
    no_goal = client.get(
        "/api/external/today",
        headers=external_headers(no_goal_key),
        params={"date": "2026-09-20"},
    )
    assert no_goal.status_code == 404
    assert no_goal.json()["detail"] == "Daily goal is not configured"

    today = client.get("/api/external/today", headers=headers, params={"date": "2026-09-20"})
    assert today.status_code == 200, today.text
    body = today.json()
    assert body["eaten"] == {"calories": 500, "protein": 40, "carbs": 50, "fat": 10}
    assert body["remaining"]["calories"] == 1500
    assert body["remaining"]["protein"] == 110
    assert body["entries"][0]["name"] == "Lunch"
    assert body["notTracked"] is False
    assert body["weightKg"] is None
    assert body["health"]["status"] == "unavailable"
    assert body["health"]["reason"] == "disconnected"
    assert "totalCalories" not in body["health"]

    marked = client.put(
        "/api/day-statuses",
        headers=auth_headers,
        json={"statusDate": "2026-09-20"},
    )
    assert marked.status_code == 200, marked.text
    tracked = client.get("/api/external/today", headers=headers, params={"date": "2026-09-20"})
    assert tracked.json()["notTracked"] is True


def test_week_averages_skip_empty_and_untracked_days_and_pair_burn(
    client, auth_headers, monkeypatch
) -> None:
    def fake_build_fetch_day(_settings_row, _timezone: str):
        def fetch_day(date_str: str) -> dict:
            raise RuntimeError(f"no cached garmin day for {date_str}")

        return fetch_day, lambda _db, _row: None

    monkeypatch.setattr(
        "backend.api.external_service.build_fetch_day",
        fake_build_fetch_day,
    )

    set_goal(client, auth_headers)
    api_key = issue_key(client, auth_headers)
    headers = external_headers(api_key)
    user_id = client.get("/api/users/me", headers=auth_headers).json()["id"]

    def log(name: str, day: str, calories: int) -> None:
        response = client.post(
            "/api/external/quick-log",
            headers=headers,
            json={
                "name": name,
                "slot": "dinner",
                "calories": calories,
                "protein": 10,
                "carbs": 10,
                "fat": 10,
                "date": day,
            },
        )
        assert response.status_code == 201, response.text

    log("Mon", "2026-09-21", 1500)
    log("Tue", "2026-09-22", 1000)
    log("Wed", "2026-09-23", 2500)
    skipped = client.put(
        "/api/day-statuses",
        headers=auth_headers,
        json={"statusDate": "2026-09-22"},
    )
    assert skipped.status_code == 200, skipped.text

    connect_garmin(client, auth_headers)
    db, gen = db_session(client)
    try:
        db.add(
            GarminDailyHealthRow(
                user_id=user_id,
                date="2026-09-21",
                payload=health_payload("2026-09-21", steps=1000),
                fetched_at=datetime.utcnow(),
                is_complete=True,
            )
        )
        db.commit()
    finally:
        db.close()
        close_db(gen)

    week = client.get("/api/external/week", headers=headers, params={"date": "2026-09-21"})
    assert week.status_code == 200, week.text
    body = week.json()
    assert body["startDate"] == "2026-09-21"
    assert body["endDate"] == "2026-09-27"
    assert body["nutrition"]["daysLogged"] == 2
    assert body["nutrition"]["daysOnTarget"] == 1
    assert body["nutrition"]["averages"]["calories"] == 2000
    assert body["energy"]["status"] == "ready"
    assert body["energy"]["daysUsed"] == 1
    assert body["energy"]["averageEaten"] == 1500
    assert body["energy"]["averageBurned"] == 2100
    assert body["energy"]["averageNet"] == 1500 - 2100

    month = client.get(
        "/api/external/month",
        headers=headers,
        params={"year": 2026, "month": 9},
    )
    assert month.status_code == 200, month.text
    assert month.json()["nutrition"]["daysLogged"] == 2
    assert month.json()["energy"]["daysUsed"] == 1


def test_today_returns_cached_burn_and_activities(client, auth_headers) -> None:
    set_goal(client, auth_headers)
    api_key = issue_key(client, auth_headers)
    user_id = client.get("/api/users/me", headers=auth_headers).json()["id"]
    connect_garmin(client, auth_headers)
    payload = health_payload("2026-09-21", steps=12000)
    payload["stepGoal"] = 10000
    payload["restingHr"] = 44
    payload["avgRestingHr7d"] = 45
    payload["sleepHours"] = 7.4
    payload["deepSleepHours"] = 1.2
    payload["remSleepHours"] = 1.8
    payload["lightSleepHours"] = 4.1
    payload["sleepAvgHr"] = 48
    payload["sleepScore"] = 71
    payload["hrvWeeklyAvg"] = 58
    payload["trainingReadiness"] = {
        "score": 64, "level": "MODERATE", "sleepScore": 71,
        "sleepFactorPercent": 56, "recoveryTime": 1, "recoveryTimeHours": 0.0,
        "recoveryFactorPercent": 99, "acwrFactorPercent": 94, "acuteLoad": 395,
    }
    payload["bodyBattery"] = {"charged": 59, "drained": 41, "highest": 81, "lowest": 22}
    payload["activities"] = [
        {
            "id": "act-1",
            "name": "Run",
            "type": "running",
            "startTime": "07:00",
            "durationMin": 30,
            "calories": 280,
            "avgHr": 148,
            "distanceKm": 5.0,
        }
    ]
    db, gen = db_session(client)
    try:
        db.add(
            GarminDailyHealthRow(
                user_id=user_id,
                date="2026-09-21",
                payload=payload,
                fetched_at=datetime.utcnow(),
                is_complete=True,
            )
        )
        db.commit()
    finally:
        db.close()
        close_db(gen)

    response = client.get(
        "/api/external/today",
        headers=external_headers(api_key),
        params={"date": "2026-09-21"},
    )
    assert response.status_code == 200, response.text
    health = response.json()["health"]
    assert health["status"] == "ready"
    assert health["totalCalories"] == 2100
    assert health["activeCalories"] == 400
    assert health["bmrCalories"] == 1700
    assert "reason" not in health
    assert health["restingHr"] == 44
    assert health["restingHr7dAvg"] == 45
    assert health["minHr"] == 48 and health["maxHr"] == 145
    assert health["trainingReadiness"] == payload["trainingReadiness"]
    assert health["bodyBattery"] == payload["bodyBattery"]
    assert health["hrv"] == {"value": 61, "status": "balanced", "weeklyAvg": 58}
    assert health["sleep"] == {"totalHours": 7.4, "deepHours": 1.2, "remHours": 1.8,
                               "lightHours": 4.1, "avgHr": 48, "score": 71}
    assert health["steps"] == 12000 and health["stepGoal"] == 10000
    assert health["activities"][0]["avgHr"] == 148
    assert health["activities"] == [
        {
            "id": "act-1",
            "name": "Run",
            "type": "running",
            "startTime": "07:00",
            "durationMin": 30,
            "calories": 280,
            "avgHr": 148,
            "distanceKm": 5.0,
        }
    ]


def test_today_emits_none_blocks_for_legacy_cached_row(client, auth_headers) -> None:
    set_goal(client, auth_headers)
    api_key = issue_key(client, auth_headers)
    user_id = client.get("/api/users/me", headers=auth_headers).json()["id"]
    connect_garmin(client, auth_headers)
    db, gen = db_session(client)
    try:
        db.add(
            GarminDailyHealthRow(
                user_id=user_id,
                date="2026-09-21",
                payload=health_payload("2026-09-21", steps=900),
                fetched_at=datetime.utcnow(),
                is_complete=True,
            )
        )
        db.commit()
    finally:
        db.close()
        close_db(gen)

    response = client.get(
        "/api/external/today",
        headers=external_headers(api_key),
        params={"date": "2026-09-21"},
    )
    assert response.status_code == 200, response.text
    health = response.json()["health"]
    assert health["status"] == "ready"
    assert health["trainingReadiness"] is None
    assert health["trainingStatus"] is None
    assert health["bodyBattery"] is None
    assert health["stress"] is None
    assert health["enduranceScore"] is None
    assert health["intensityMinutes"] is None
    assert health["hillScore"] is None
    assert health["fitnessAge"] is None
    assert health["respiration"] is None
    assert health["spo2"] is None


def test_weight_put_keeps_notes_and_photos_and_reports_averages(client, auth_headers) -> None:
    api_key = issue_key(client, auth_headers)
    headers = external_headers(api_key)
    user_id = client.get("/api/users/me", headers=auth_headers).json()["id"]
    created = client.put(
        "/api/check-ins",
        headers=auth_headers,
        json={"checkInDate": "2026-09-25", "weightKg": 81, "notes": "keep me", "photoPaths": []},
    )
    assert created.status_code == 200, created.text
    check_in_id = created.json()["id"]

    db, gen = db_session(client)
    try:
        db.add(
            CheckInPhotoRow(
                id=str(uuid.uuid4()),
                check_in_id=check_in_id,
                image_url="users/test/check-ins/photo.jpg",
                sort_order=0,
            )
        )
        db.commit()
    finally:
        db.close()
        close_db(gen)

    updated = client.put(
        "/api/external/weight",
        headers=headers,
        json={"date": "2026-09-28", "weightKg": 80},
    )
    assert updated.status_code == 200, updated.text

    earlier = client.put(
        "/api/external/weight",
        headers=headers,
        json={"date": "2026-09-25", "weightKg": 81},
    )
    assert earlier.status_code == 200, earlier.text
    check_in = client.get("/api/check-ins", headers=auth_headers, params={"date": "2026-09-25"})
    assert check_in.json()["weightKg"] == 81
    assert check_in.json()["notes"] == "keep me"
    assert len(check_in.json()["photos"]) == 1

    snapshot = client.get("/api/external/weight", headers=headers, params={"date": "2026-09-28"})
    assert snapshot.status_code == 200, snapshot.text
    body = snapshot.json()
    assert body["weightKg"] == 80
    assert body["sevenDayAverage"]["sampleCount"] == 2
    assert body["sevenDayAverage"]["averageKg"] == 80.5
    assert len(body["series7"]) == 7
    assert len(body["series30"]) == 30
    seven_day = next(delta for delta in body["deltas"] if delta and delta["periodDays"] == 7)
    assert seven_day["label"] == "3 days"
    assert seven_day["deltaKg"] == -0.5
    assert seven_day["startDate"] == "2026-09-25"
    assert seven_day["endDate"] == "2026-09-28"

    too_light = client.put(
        "/api/external/weight",
        headers=headers,
        json={"date": "2026-09-28", "weightKg": 29},
    )
    assert too_light.status_code == 400
    future = client.get("/api/external/weight", headers=headers, params={"date": "2099-01-01"})
    assert future.status_code == 400


class _FakeHevyClient:
    """Records get/put/create_body_measurement calls; raises the canned errors when set.

    ``error`` raises on every call; ``get_error``/``put_error``/``create_error``
    raise on one only. A canned error given as a list feeds one error per call
    in order (``None`` entries succeed) — e.g. a PUT 404 then a successful
    retry PUT after the create-409 race recovery. ``measurement`` is what GET
    returns (``None`` = Hevy has no measurement for the date, i.e. a 404); a
    list feeds GET responses in order for the same multi-step scenarios.
    """

    def __init__(
        self,
        error: Exception | None = None,
        *,
        get_error: Exception | list | None = None,
        put_error: Exception | list | None = None,
        create_error: Exception | list | None = None,
        measurement: dict | list | None = None,
    ) -> None:
        self.calls: list[tuple[str, tuple]] = []
        self.get_error = error if get_error is None else get_error
        self.put_error = error if put_error is None else put_error
        self.create_error = error if create_error is None else create_error
        self.measurement = measurement

    @staticmethod
    def _next_error(error: Exception | list | None) -> Exception | None:
        """Consume one entry when the canned error is a FIFO list of per-call errors."""
        if isinstance(error, list):
            return error.pop(0) if error else None
        return error

    def get_body_measurement(self, date: str) -> dict | None:
        self.calls.append(("get_body_measurement", (date,)))
        error = self._next_error(self.get_error)
        if error is not None:
            raise error
        if isinstance(self.measurement, list):
            return self.measurement.pop(0) if self.measurement else None
        return self.measurement

    def put_body_measurement(self, date: str, body: dict) -> dict:
        self.calls.append(("put_body_measurement", (date, body)))
        error = self._next_error(self.put_error)
        if error is not None:
            raise error
        return {}

    def create_body_measurement(self, body: dict) -> dict:
        self.calls.append(("create_body_measurement", (body,)))
        error = self._next_error(self.create_error)
        if error is not None:
            raise error
        return {}


HEVY_PUT_FAILURE = HevyAPIError(
    'Hevy PUT /v1/body_measurements/2026-09-28 failed with status 500: {"error":"boom"}',
    status=500,
)


def _patch_hevy(client, monkeypatch, fake: _FakeHevyClient, api_key: str = "hevy-key") -> None:
    settings = Settings(hevy_api_key=api_key)
    monkeypatch.setattr(external_service, "get_settings", lambda: settings)
    # Mirror the real factory's contract: no key configured -> no client.
    monkeypatch.setattr(
        external_service,
        "hevy_client_from_settings",
        lambda settings: fake if settings.hevy_api_key else None,
    )


def test_upsert_weight_dual_writes_weight_to_hevy(client, auth_headers, monkeypatch) -> None:
    fake = _FakeHevyClient()
    _patch_hevy(client, monkeypatch, fake)
    api_key = issue_key(client, auth_headers)
    headers = external_headers(api_key)

    response = client.put(
        "/api/external/weight",
        headers=headers,
        json={"date": "2026-09-28", "weightKg": 80.5},
    )

    assert response.status_code == 200, response.text
    # Hevy holds no measurement for the date (GET 404s), so the merged body is
    # weight-only. Hevy's PutBodyMeasurement weight unit is kilograms (verified
    # against the live OpenAPI spec), so the local kg value is forwarded
    # unchanged.
    assert fake.calls == [
        ("get_body_measurement", ("2026-09-28",)),
        ("put_body_measurement", ("2026-09-28", {"weight_kg": 80.5})),
    ]
    assert "hevy_error" not in response.json()
    check_in = client.get("/api/check-ins", headers=auth_headers, params={"date": "2026-09-28"})
    assert check_in.json()["weightKg"] == 80.5


def test_upsert_weight_merges_existing_hevy_measurement(client, auth_headers, monkeypatch) -> None:
    fake = _FakeHevyClient(
        measurement={
            "date": "2026-09-28",
            "weight_kg": 79.0,
            "fat_percent": 18.5,
            "waist": 80.0,
        }
    )
    _patch_hevy(client, monkeypatch, fake)
    api_key = issue_key(client, auth_headers)
    headers = external_headers(api_key)

    response = client.put(
        "/api/external/weight",
        headers=headers,
        json={"date": "2026-09-28", "weightKg": 80.5},
    )

    assert response.status_code == 200, response.text
    # Hevy's PUT overwrites every field for the date, so the dual-write reads
    # the existing measurement first and merges: the old fat_percent and waist
    # survive alongside the new weight, and Hevy's `date` echo is not sent back
    # (PutBodyMeasurement carries no date field).
    assert fake.calls == [
        ("get_body_measurement", ("2026-09-28",)),
        (
            "put_body_measurement",
            ("2026-09-28", {"weight_kg": 80.5, "fat_percent": 18.5, "waist": 80.0}),
        ),
    ]
    assert "hevy_error" not in response.json()


# --- PUT 404 -> POST-create fallback (Hevy's PUT is update-only) -----------------


HEVY_PUT_NOT_FOUND = HevyAPIError(
    'Hevy PUT /v1/body_measurements/2026-09-28 failed with status 404: {"error":"Body measurement not found"}',
    status=404,
)
HEVY_CREATE_CONFLICT = HevyAPIError(
    'Hevy POST /v1/body_measurements failed with status 409: {"error":"A measurement for this date already exists"}',
    status=409,
)
HEVY_CREATE_FAILURE = HevyAPIError(
    'Hevy POST /v1/body_measurements failed with status 400: {"error":"Invalid request body"}',
    status=400,
)


def test_upsert_weight_put_404_creates_hevy_measurement(client, auth_headers, monkeypatch) -> None:
    """Hevy's PUT /v1/body_measurements/{date} is update-only — it answers 404
    when the date has no measurement yet — so the dual-write's first weight
    for a date falls back to POST /v1/body_measurements, whose BodyMeasurement
    schema carries the date inside its body."""
    fake = _FakeHevyClient(put_error=HEVY_PUT_NOT_FOUND)
    _patch_hevy(client, monkeypatch, fake)
    api_key = issue_key(client, auth_headers)
    headers = external_headers(api_key)

    response = client.put(
        "/api/external/weight",
        headers=headers,
        json={"date": "2026-09-28", "weightKg": 80.5},
    )

    assert response.status_code == 200, response.text
    assert fake.calls == [
        ("get_body_measurement", ("2026-09-28",)),
        ("put_body_measurement", ("2026-09-28", {"weight_kg": 80.5})),
        ("create_body_measurement", ({"date": "2026-09-28", "weight_kg": 80.5},)),
    ]
    assert "hevy_error" not in response.json()
    check_in = client.get("/api/check-ins", headers=auth_headers, params={"date": "2026-09-28"})
    assert check_in.json()["weightKg"] == 80.5


def test_upsert_weight_create_409_race_refetches_merges_and_puts(client, auth_headers, monkeypatch) -> None:
    """A 409 on the fallback create (another writer created the day's entry in
    between) re-fetches it, re-merges the weight on top, and retries the PUT:
    the race winner's other fields survive, no hevy_error is reported."""
    fake = _FakeHevyClient(
        put_error=[HEVY_PUT_NOT_FOUND, None],  # retry after the race succeeds
        create_error=HEVY_CREATE_CONFLICT,
        measurement=[None, {"date": "2026-09-28", "weight_kg": 75.0, "fat_percent": 18.5}],
    )
    _patch_hevy(client, monkeypatch, fake)
    api_key = issue_key(client, auth_headers)
    headers = external_headers(api_key)

    response = client.put(
        "/api/external/weight",
        headers=headers,
        json={"date": "2026-09-28", "weightKg": 80.5},
    )

    assert response.status_code == 200, response.text
    assert fake.calls == [
        ("get_body_measurement", ("2026-09-28",)),
        ("put_body_measurement", ("2026-09-28", {"weight_kg": 80.5})),
        ("create_body_measurement", ({"date": "2026-09-28", "weight_kg": 80.5},)),
        ("get_body_measurement", ("2026-09-28",)),
        ("put_body_measurement", ("2026-09-28", {"weight_kg": 80.5, "fat_percent": 18.5})),
    ]
    assert "hevy_error" not in response.json()


def test_upsert_weight_create_failure_reports_hevy_error(client, auth_headers, monkeypatch) -> None:
    """A fallback create that fails for any reason other than 409 is reported
    via hevy_error; the local check-in still succeeds."""
    fake = _FakeHevyClient(put_error=HEVY_PUT_NOT_FOUND, create_error=HEVY_CREATE_FAILURE)
    _patch_hevy(client, monkeypatch, fake)
    api_key = issue_key(client, auth_headers)
    headers = external_headers(api_key)

    response = client.put(
        "/api/external/weight",
        headers=headers,
        json={"date": "2026-09-28", "weightKg": 80.5},
    )

    assert response.status_code == 200, response.text
    assert response.json()["hevy_error"] == str(HEVY_CREATE_FAILURE)
    assert [kind for kind, _ in fake.calls] == [
        "get_body_measurement",
        "put_body_measurement",
        "create_body_measurement",
    ]
    check_in = client.get("/api/check-ins", headers=auth_headers, params={"date": "2026-09-28"})
    assert check_in.json()["weightKg"] == 80.5


def test_upsert_weight_hevy_failure_keeps_local_check_in(client, auth_headers, monkeypatch) -> None:
    fake = _FakeHevyClient(put_error=HEVY_PUT_FAILURE)
    _patch_hevy(client, monkeypatch, fake)
    api_key = issue_key(client, auth_headers)
    headers = external_headers(api_key)

    response = client.put(
        "/api/external/weight",
        headers=headers,
        json={"date": "2026-09-28", "weightKg": 80.5},
    )

    assert response.status_code == 200, response.text
    assert response.json()["weightKg"] == 80.5
    assert response.json()["hevy_error"] == str(HEVY_PUT_FAILURE)
    check_in = client.get("/api/check-ins", headers=auth_headers, params={"date": "2026-09-28"})
    assert check_in.json()["weightKg"] == 80.5


def test_upsert_weight_hevy_get_failure_keeps_local_check_in(client, auth_headers, monkeypatch) -> None:
    fake = _FakeHevyClient(
        get_error=HevyAPIError(
            'Hevy GET /v1/body_measurements/2026-09-28 failed with status 500: {"error":"boom"}',
            status=500,
        )
    )
    _patch_hevy(client, monkeypatch, fake)
    api_key = issue_key(client, auth_headers)
    headers = external_headers(api_key)

    response = client.put(
        "/api/external/weight",
        headers=headers,
        json={"date": "2026-09-28", "weightKg": 80.5},
    )

    assert response.status_code == 200, response.text
    assert response.json()["weightKg"] == 80.5
    assert "hevy_error" in response.json()
    # No PUT without the existing measurement: a weight-only PUT could wipe
    # same-day fat/circumference data Hevy still holds.
    assert [kind for kind, _ in fake.calls] == ["get_body_measurement"]
    check_in = client.get("/api/check-ins", headers=auth_headers, params={"date": "2026-09-28"})
    assert check_in.json()["weightKg"] == 80.5


def test_upsert_weight_hevy_network_failure_keeps_local_check_in(client, auth_headers, monkeypatch) -> None:
    fake = _FakeHevyClient(put_error=requests.ConnectionError("Hevy unreachable"))
    _patch_hevy(client, monkeypatch, fake)
    api_key = issue_key(client, auth_headers)
    headers = external_headers(api_key)

    response = client.put(
        "/api/external/weight",
        headers=headers,
        json={"date": "2026-09-28", "weightKg": 80.5},
    )

    assert response.status_code == 200, response.text
    assert response.json()["hevy_error"] == "Hevy unreachable"
    check_in = client.get("/api/check-ins", headers=auth_headers, params={"date": "2026-09-28"})
    assert check_in.json()["weightKg"] == 80.5


def test_upsert_weight_skips_hevy_without_api_key(client, auth_headers, monkeypatch) -> None:
    fake = _FakeHevyClient()
    _patch_hevy(client, monkeypatch, fake, api_key="")
    api_key = issue_key(client, auth_headers)
    headers = external_headers(api_key)

    response = client.put(
        "/api/external/weight",
        headers=headers,
        json={"date": "2026-09-28", "weightKg": 80.5},
    )

    assert response.status_code == 200, response.text
    assert fake.calls == []
    assert "hevy_error" not in response.json()


def test_day_status_get_defaults_to_today_and_requires_auth(client, auth_headers) -> None:
    assert client.get("/api/external/day-status").status_code == 401
    api_key = issue_key(client, auth_headers)
    headers = external_headers(api_key)
    response = client.get("/api/external/day-status", headers=headers)
    assert response.status_code == 200, response.text
    assert response.json() == {"date": today_key(), "notTracked": False}


def test_day_status_put_true_creates_row_for_today(client, auth_headers) -> None:
    api_key = issue_key(client, auth_headers)
    headers = external_headers(api_key)
    user_id = client.get("/api/users/me", headers=auth_headers).json()["id"]

    response = client.put("/api/external/day-status", headers=headers, json={"notTracked": True})
    assert response.status_code == 200, response.text
    assert response.json() == {"date": today_key(), "notTracked": True}

    db, gen = db_session(client)
    try:
        rows = db.query(DayStatusRow).filter_by(user_id=user_id, status_date=today_key()).all()
    finally:
        db.close()
        close_db(gen)
    assert len(rows) == 1

    today = client.get("/api/external/day-status", headers=headers)
    assert today.status_code == 200, today.text
    assert today.json() == {"date": today_key(), "notTracked": True}


def test_day_status_put_false_removes_row_and_is_idempotent(client, auth_headers) -> None:
    api_key = issue_key(client, auth_headers)
    headers = external_headers(api_key)
    user_id = client.get("/api/users/me", headers=auth_headers).json()["id"]

    marked = client.put("/api/external/day-status", headers=headers, json={"notTracked": True})
    assert marked.status_code == 200, marked.text

    cleared = client.put("/api/external/day-status", headers=headers, json={"notTracked": False})
    assert cleared.status_code == 200, cleared.text
    assert cleared.json() == {"date": today_key(), "notTracked": False}

    db, gen = db_session(client)
    try:
        count = db.query(DayStatusRow).filter_by(user_id=user_id, status_date=today_key()).count()
    finally:
        db.close()
        close_db(gen)
    assert count == 0

    again = client.put("/api/external/day-status", headers=headers, json={"notTracked": False})
    assert again.status_code == 200, again.text
    assert again.json() == {"date": today_key(), "notTracked": False}


def test_day_status_put_explicit_past_date_creates_row(client, auth_headers) -> None:
    api_key = issue_key(client, auth_headers)
    headers = external_headers(api_key)
    user_id = client.get("/api/users/me", headers=auth_headers).json()["id"]

    response = client.put(
        "/api/external/day-status",
        headers=headers,
        json={"date": "2026-09-01", "notTracked": True},
    )
    assert response.status_code == 200, response.text
    assert response.json() == {"date": "2026-09-01", "notTracked": True}

    db, gen = db_session(client)
    try:
        rows = db.query(DayStatusRow).filter_by(user_id=user_id, status_date="2026-09-01").all()
    finally:
        db.close()
        close_db(gen)
    assert len(rows) == 1


def test_day_status_rejects_future_and_malformed_dates(client, auth_headers) -> None:
    api_key = issue_key(client, auth_headers)
    headers = external_headers(api_key)

    future = client.put(
        "/api/external/day-status",
        headers=headers,
        json={"date": "2099-01-01", "notTracked": True},
    )
    assert future.status_code == 400
    assert future.json()["detail"] == "Cannot mark future dates as not tracked"

    malformed = client.get("/api/external/day-status", headers=headers, params={"date": "2026-13"})
    assert malformed.status_code == 400
    assert malformed.json()["detail"] == "Invalid date"

    calendar_invalid = client.put(
        "/api/external/day-status",
        headers=headers,
        json={"date": "2026-02-30", "notTracked": True},
    )
    assert calendar_invalid.status_code == 400
    assert calendar_invalid.json()["detail"] == "Invalid date"


def _save_food(client, headers, name: str, calories: int, protein: float = 10, carbs: float = 0, fat: float = 1) -> dict:
    response = client.post(
        "/api/external/foods",
        headers=headers,
        json={
            "name": name,
            "description": f"{name} notes",
            "calories": calories,
            "protein": protein,
            "carbs": carbs,
            "fat": fat,
        },
    )
    assert response.status_code == 201, response.text
    return response.json()


def test_update_and_delete_food(client, auth_headers) -> None:
    api_key = issue_key(client, auth_headers)
    headers = external_headers(api_key)
    chicken = _save_food(client, headers, "Chicken", 100, protein=20, carbs=0, fat=2)
    rice = _save_food(client, headers, "Rice", 80, protein=2, carbs=18, fat=0)

    meal = client.post(
        "/api/external/meals",
        headers=headers,
        json={
            "name": "Bowl",
            "items": [
                {"foodId": chicken["id"], "quantity": 1},
                {"foodId": rice["id"], "quantity": 1},
            ],
        },
    )
    assert meal.status_code == 201, meal.text
    meal_id = meal.json()["id"]
    assert meal.json()["kind"] == "composed"
    assert meal.json()["calories"] == 180

    logged = client.post(
        "/api/external/log-food",
        headers=headers,
        json={"foodId": chicken["id"], "servings": 1, "slot": "lunch", "date": "2026-09-20"},
    )
    assert logged.status_code == 201, logged.text
    entry_id = logged.json()["id"]

    updated = client.patch(
        f"/api/external/foods/{chicken['id']}",
        headers=headers,
        json={"description": "grilled", "calories": 150},
    )
    assert updated.status_code == 200, updated.text
    assert updated.json()["name"] == "Chicken"
    assert updated.json()["description"] == "grilled"
    assert updated.json()["calories"] == 150
    assert updated.json()["protein"] == 20

    meals = client.get("/api/external/meals", headers=headers).json()
    bowl = next(item for item in meals if item["id"] == meal_id)
    assert bowl["calories"] == 230

    entry = client.get("/api/entries", headers=auth_headers, params={"date": "2026-09-20"}).json()[0]
    assert entry["id"] == entry_id
    assert entry["calories"] == 100

    cleared = client.patch(
        f"/api/external/foods/{chicken['id']}",
        headers=headers,
        json={"description": None},
    )
    assert cleared.status_code == 200, cleared.text
    assert cleared.json()["description"] is None
    assert cleared.json()["calories"] == 150

    blocked = client.delete(f"/api/external/foods/{rice['id']}", headers=headers)
    assert blocked.status_code == 409
    conflict = blocked.json()["detail"]
    assert conflict["affectedMealIds"] == [meal_id]
    assert conflict["affectedMealNames"] == ["Bowl"]

    removed = client.delete(f"/api/external/foods/{rice['id']}?confirm=true", headers=headers)
    assert removed.status_code == 204
    meals_after = client.get("/api/external/meals", headers=headers).json()
    bowl_after = next(item for item in meals_after if item["id"] == meal_id)
    assert bowl_after["calories"] == 150
    assert bowl_after["items"] == [{"foodId": chicken["id"], "foodName": "Chicken", "quantity": 1}]

    only = client.delete(f"/api/external/foods/{chicken['id']}?confirm=true", headers=headers)
    assert only.status_code == 204
    assert client.get("/api/external/meals", headers=headers).json() == []
    assert client.get("/api/external/foods", headers=headers).json() == []
    still_logged = client.get("/api/entries", headers=auth_headers, params={"date": "2026-09-20"}).json()[0]
    assert still_logged["calories"] == 100

    missing = client.delete(f"/api/external/foods/{uuid.uuid4()}", headers=headers)
    assert missing.status_code == 404
    other_headers = register_user(client, "food-edit-other@example.com")
    other_key = issue_key(client, other_headers)
    foreign_food = _save_food(client, external_headers(other_key), "Other", 50)
    foreign_patch = client.patch(
        f"/api/external/foods/{foreign_food['id']}",
        headers=headers,
        json={"calories": 60},
    )
    assert foreign_patch.status_code == 404
    foreign_delete = client.delete(f"/api/external/foods/{foreign_food['id']}", headers=headers)
    assert foreign_delete.status_code == 404


def test_update_and_delete_manual_and_composed_meals(client, auth_headers) -> None:
    api_key = issue_key(client, auth_headers)
    headers = external_headers(api_key)
    manual = client.post(
        "/api/external/meals",
        headers=headers,
        json={
            "name": "Pasta",
            "description": "restaurant",
            "calories": 700,
            "protein": 25,
            "carbs": 80,
            "fat": 28,
        },
    )
    assert manual.status_code == 201, manual.text
    manual_body = manual.json()
    assert manual_body["kind"] == "manual"
    manual_id = manual_body["id"]

    patched = client.patch(
        f"/api/external/meals/{manual_id}",
        headers=headers,
        json={"description": "updated estimate", "calories": 650, "name": "  Pasta bowl  "},
    )
    assert patched.status_code == 200, patched.text
    assert patched.json()["name"] == "Pasta bowl"
    assert patched.json()["description"] == "updated estimate"
    assert patched.json()["calories"] == 650
    assert patched.json()["protein"] == 25
    assert patched.json()["kind"] == "manual"

    rejected_items = client.patch(
        f"/api/external/meals/{manual_id}",
        headers=headers,
        json={"items": [{"foodId": str(uuid.uuid4()), "quantity": 1}]},
    )
    assert rejected_items.status_code == 422

    chicken = _save_food(client, headers, "Chicken", 100, protein=20, carbs=1, fat=2)
    rice = _save_food(client, headers, "Rice", 80, protein=2, carbs=16, fat=1)
    composed = client.post(
        "/api/external/meals",
        headers=headers,
        json={
            "name": "Chicken rice",
            "description": "lunch",
            "items": [
                {"foodId": chicken["id"], "quantity": 1},
                {"foodId": rice["id"], "quantity": 1},
            ],
        },
    )
    assert composed.status_code == 201, composed.text
    composed_id = composed.json()["id"]
    assert composed.json()["calories"] == 180

    logged = client.post(
        "/api/external/log-meal",
        headers=headers,
        json={"mealId": composed_id, "servings": 1, "slot": "dinner", "date": "2026-09-21"},
    )
    assert logged.status_code == 201, logged.text

    changed = client.patch(
        f"/api/external/meals/{composed_id}",
        headers=headers,
        json={
            "description": "bigger rice",
            "items": [
                {"foodId": chicken["id"], "quantity": 1},
                {"foodId": rice["id"], "quantity": 2},
            ],
        },
    )
    assert changed.status_code == 200, changed.text
    body = changed.json()
    assert body["description"] == "bigger rice"
    assert body["kind"] == "composed"
    assert body["calories"] == 260
    assert body["items"] == [
        {"foodId": chicken["id"], "foodName": "Chicken", "quantity": 1},
        {"foodId": rice["id"], "foodName": "Rice", "quantity": 2},
    ]
    entry = client.get("/api/entries", headers=auth_headers, params={"date": "2026-09-21"}).json()[0]
    assert entry["calories"] == 180
    assert entry["savedMealId"] == composed_id

    macros_rejected = client.patch(
        f"/api/external/meals/{composed_id}",
        headers=headers,
        json={"calories": 100},
    )
    assert macros_rejected.status_code == 422

    duplicate = client.patch(
        f"/api/external/meals/{composed_id}",
        headers=headers,
        json={
            "items": [
                {"foodId": chicken["id"], "quantity": 1},
                {"foodId": chicken["id"], "quantity": 0.5},
            ]
        },
    )
    assert duplicate.status_code == 400
    unchanged = next(
        item for item in client.get("/api/external/meals", headers=headers).json() if item["id"] == composed_id
    )
    assert unchanged["calories"] == 260

    missing_food = client.patch(
        f"/api/external/meals/{composed_id}",
        headers=headers,
        json={"items": [{"foodId": str(uuid.uuid4()), "quantity": 1}]},
    )
    assert missing_food.status_code == 404

    deleted = client.delete(f"/api/external/meals/{composed_id}", headers=headers)
    assert deleted.status_code == 204
    entry_after = client.get("/api/entries", headers=auth_headers, params={"date": "2026-09-21"}).json()[0]
    assert entry_after["calories"] == 180
    assert entry_after["savedMealId"] is None
    assert client.delete(f"/api/external/meals/{composed_id}", headers=headers).status_code == 404

    other_headers = register_user(client, "meal-edit-other@example.com")
    other_key = issue_key(client, other_headers)
    foreign = client.patch(
        f"/api/external/meals/{manual_id}",
        headers=external_headers(other_key),
        json={"calories": 100},
    )
    assert foreign.status_code == 404
    assert client.delete(f"/api/external/meals/{manual_id}", headers=external_headers(other_key)).status_code == 404
    still = client.get("/api/external/meals", headers=headers).json()
    pasta = next(item for item in still if item["id"] == manual_id)
    assert pasta["calories"] == 650


def test_health_range_returns_rows_and_validation(client, seeded_garmin_days) -> None:
    resp = client.get("/api/external/health?from=2026-09-01&to=2026-09-03")
    assert resp.status_code == 200
    body = resp.json()
    assert body["from"] == "2026-09-01" and body["to"] == "2026-09-03"
    assert [d["date"] for d in body["days"]] == ["2026-09-01", "2026-09-02", "2026-09-03"]
    assert body["days"][0]["sleep"]["score"] == 71


def test_health_range_validation(client, disconnected_garmin) -> None:
    assert client.get("/api/external/health?from=2026-09-03&to=2026-09-01").status_code == 400
    assert client.get("/api/external/health?from=2026-09-01&to=2026-09-01").status_code == 200
    assert client.get("/api/external/health?from=nonsense&to=2026-09-01").status_code == 400
    too_long = f"from=2026-01-01&to=2026-04-01"  # > 90 days
    assert client.get(f"/api/external/health?{too_long}").status_code == 400


def test_health_range_rejects_calendar_invalid_dates(client, disconnected_garmin) -> None:
    assert client.get("/api/external/health?from=2026-02-30&to=2026-03-02").status_code == 400
    assert client.get("/api/external/health?from=2026-13-01&to=2026-13-02").status_code == 400


def test_health_range_disconnected(client, disconnected_garmin) -> None:
    resp = client.get("/api/external/health?from=2026-09-01&to=2026-09-02")
    assert resp.status_code == 200
    assert resp.json() == {"from": "2026-09-01", "to": "2026-09-02",
                           "status": "unavailable", "reason": "disconnected", "days": []}


def test_health_range_past_days_are_cache_only_without_fetch_or_cache_writes(
    client, seeded_garmin_days, monkeypatch
) -> None:
    def bomb_build_fetch_day(_settings_row, _timezone: str):
        raise AssertionError("live fetch must not run for past-only spans")

    monkeypatch.setattr(
        "backend.api.external_service.build_fetch_day", bomb_build_fetch_day
    )
    resp = client.get("/api/external/health?from=2026-08-01&to=2026-08-05")
    assert resp.status_code == 200
    body = resp.json()
    assert body["status"] == "ready"
    assert [(day["date"], day["reason"]) for day in body["days"]] == [
        (f"2026-08-0{offset}", "missing") for offset in range(1, 6)
    ]
    db, gen = db_session(client)
    try:
        assert db.query(GarminDailyHealthRow).count() == 3  # only the seeded days
    finally:
        db.close()
        close_db(gen)


def _hevy_range_set(index: int) -> dict:
    return {
        "index": index,
        "type": "normal",
        "weight_kg": 40.0,
        "reps": 10,
        "distance_meters": None,
        "duration_seconds": None,
        "rpe": None,
        "custom_metric": None,
        "rep_range": None,
    }


def test_health_range_includes_strength_for_days_missing_garmin_rows(
    client, seeded_garmin_days
) -> None:
    # A day with a Hevy workout but no cached Garmin row must still surface the
    # strength block in the range view, like /today does.
    db, gen = db_session(client)
    try:
        user_id = db.query(UserRow).first().id
        db.add(
            HevyWorkoutRow(
                id="w-range",
                user_id=user_id,
                title="Push Day",
                start_time=datetime(2026, 8, 14, 22, 30, tzinfo=timezone.utc),
                end_time=datetime(2026, 8, 14, 23, 15, tzinfo=timezone.utc),
                local_date="2026-08-15",  # 2026-08-14T22:30Z == 00:30 SAST 08-15
                garmin_activity_ids=[],
                payload={
                    "id": "w-range",
                    "title": "Push Day",
                    "routine_id": None,
                    "description": "Hard session",
                    "start_time": "2026-08-14T22:30:00+00:00",
                    "end_time": "2026-08-14T23:15:00+00:00",
                    "exercises": [
                        {
                            "index": 0,
                            "title": "Bent Over Row (Barbell)",
                            "exercise_template_id": "55E6546F",
                            "superset_id": None,
                            "rest_seconds": None,
                            "notes": None,
                            "sets": [_hevy_range_set(index) for index in range(3)],
                        }
                    ],
                },
            )
        )
        db.commit()
    finally:
        db.close()
        close_db(gen)

    resp = client.get("/api/external/health?from=2026-08-14&to=2026-08-16")

    assert resp.status_code == 200, resp.text
    days = {day["date"]: day for day in resp.json()["days"]}
    target = days["2026-08-15"]
    assert target["status"] == "unavailable"
    assert target["reason"] == "missing"
    assert target["strength"]["sessions"][0]["workout_id"] == "w-range"
    assert target["strength"]["total_volume_kg"] == 1200.0
    assert target["strength"]["hard_sets"] == 3
    # Workout-less days keep the payload unchanged: no strength key at all.
    assert "strength" not in days["2026-08-14"]
    assert "strength" not in days["2026-08-16"]


def test_health_range_refreshes_incomplete_past_days_and_leaves_uncached_days(
    client, seeded_garmin_days, monkeypatch
) -> None:
    fetched_dates: list[str] = []

    def fake_build_fetch_day(_settings_row, _timezone: str):
        def fetch_day(date_str: str) -> dict:
            fetched_dates.append(date_str)
            return health_payload(date_str, steps=9000)

        return fetch_day, lambda _db, _row: None

    monkeypatch.setattr(
        "backend.api.external_service.build_fetch_day", fake_build_fetch_day
    )
    db, gen = db_session(client)
    try:
        user_id = db.query(UserRow).one().id
    finally:
        db.close()
        close_db(gen)
    db, gen = db_session(client)
    try:
        db.add(
            GarminDailyHealthRow(
                user_id=user_id,
                date="2026-09-04",
                payload=health_payload("2026-09-04", steps=100),
                fetched_at=datetime.utcnow(),
                is_complete=False,
            )
        )
        db.commit()
    finally:
        db.close()
        close_db(gen)

    resp = client.get("/api/external/health?from=2026-09-04&to=2026-09-05")

    assert resp.status_code == 200, resp.text
    days = {day["date"]: day for day in resp.json()["days"]}
    assert fetched_dates == ["2026-09-04"]
    assert days["2026-09-04"]["status"] == "ready"
    assert days["2026-09-04"]["steps"] == 9000
    assert days["2026-09-05"]["reason"] == "missing"
    db, gen = db_session(client)
    try:
        row = (
            db.query(GarminDailyHealthRow)
            .filter_by(user_id=user_id, date="2026-09-04")
            .one()
        )
        assert row.is_complete is True
        assert row.payload["steps"] == 9000
    finally:
        db.close()
        close_db(gen)


def test_today_refreshes_incomplete_historical_garmin_day(
    client, auth_headers, monkeypatch
) -> None:
    fetched_dates: list[str] = []

    def fake_build_fetch_day(_settings_row, _timezone: str):
        def fetch_day(date_str: str) -> dict:
            fetched_dates.append(date_str)
            return health_payload(date_str, steps=8000)

        return fetch_day, lambda _db, _row: None

    monkeypatch.setattr(
        "backend.api.external_service.build_fetch_day", fake_build_fetch_day
    )
    set_goal(client, auth_headers)
    connect_garmin(client, auth_headers)
    api_key = issue_key(client, auth_headers)
    user_id = client.get("/api/users/me", headers=auth_headers).json()["id"]
    db, gen = db_session(client)
    try:
        db.add(
            GarminDailyHealthRow(
                user_id=user_id,
                date="2026-09-04",
                payload=health_payload("2026-09-04", steps=100),
                fetched_at=datetime.utcnow(),
                is_complete=False,
            )
        )
        db.commit()
    finally:
        db.close()
        close_db(gen)

    resp = client.get(
        "/api/external/today",
        headers=external_headers(api_key),
        params={"date": "2026-09-04"},
    )

    assert resp.status_code == 200, resp.text
    assert fetched_dates == ["2026-09-04"]
    assert resp.json()["health"]["steps"] == 8000


def test_external_daily_health_surfaces_lactate_threshold_on_live_fetch(
    client, auth_headers, monkeypatch,
) -> None:
    lactate = {
        "heartRate": 175,
        "speedMps": 3.663,
        "paceSecPerKm": 273,
        "powerWatts": 395,
        "powerWkg": 5.1,
        "asOf": "2026-03-14T11:22:05.123",
    }
    today = today_key()

    def fake_build_fetch_day(_settings_row, _timezone: str):
        def fetch_day(date_str: str) -> dict:
            payload = health_payload(date_str, steps=8000)
            if date_str == today:
                payload["lactateThreshold"] = lactate
            return payload

        return fetch_day, lambda _db, _row: None

    monkeypatch.setattr(
        "backend.api.external_service.build_fetch_day", fake_build_fetch_day
    )
    set_goal(client, auth_headers)
    connect_garmin(client, auth_headers)
    api_key = issue_key(client, auth_headers)

    today_resp = client.get(
        "/api/external/today",
        headers=external_headers(api_key),
    )
    assert today_resp.status_code == 200
    assert today_resp.json()["health"]["lactateThreshold"] == lactate

    range_resp = client.get(
        f"/api/external/health?from={today}&to={today}",
        headers=external_headers(api_key),
    )
    assert range_resp.status_code == 200
    assert range_resp.json()["days"][0]["lactateThreshold"] == lactate


def test_health_range_today_is_live_fetched_and_uncached_past_days_stay_missing(
    client, seeded_garmin_days, monkeypatch
) -> None:
    fetched_dates: list[str] = []

    def fake_build_fetch_day(_settings_row, _timezone: str):
        def fetch_day(date_str: str) -> dict:
            fetched_dates.append(date_str)
            return health_payload(date_str, steps=7000)

        return fetch_day, lambda _db, _row: None

    monkeypatch.setattr(
        "backend.api.external_service.build_fetch_day", fake_build_fetch_day
    )
    today = today_key()
    start = (date.fromisoformat(today) - timedelta(days=6)).isoformat()

    resp = client.get(f"/api/external/health?from={start}&to={today}")

    assert resp.status_code == 200
    body = resp.json()
    assert body["status"] == "ready"
    assert [day["status"] for day in body["days"]] == ["unavailable"] * 6 + ["ready"]
    assert fetched_dates == [today]  # only today went live
    today_row = body["days"][-1]
    assert today_row["date"] == today
    assert today_row["steps"] == 7000
    db, gen = db_session(client)
    try:
        assert db.query(GarminDailyHealthRow).count() == 4  # 3 seeded + today
    finally:
        db.close()
        close_db(gen)


def test_health_range_future_only_days_reported_as_future(client, seeded_garmin_days) -> None:
    start = (date.fromisoformat(today_key()) + timedelta(days=2)).isoformat()
    end = (date.fromisoformat(today_key()) + timedelta(days=9)).isoformat()

    resp = client.get(f"/api/external/health?from={start}&to={end}")

    assert resp.status_code == 200
    body = resp.json()
    assert body["status"] == "ready"
    assert [day["reason"] for day in body["days"]] == ["future"] * 8


def test_snapshot_fetch_helpers_normalize(monkeypatch):
    class FakeApi:
        def get_race_predictions(self):
            return {"calendarDate": "2026-10-17", "time5K": 1384, "time10K": 2935,
                    "timeHalfMarathon": 6667, "timeMarathon": 14516}
        def get_lactate_threshold(self):
            return {"speed_and_heart_rate": {"speed": 0.35833233000000003,
                    "heartRate": 179, "calendarDate": "2026-08-24T17:37:34.267"}}
    assert external_service.fetch_race_predictions_snapshot(FakeApi()) == {
        "time5K": 1384, "time10K": 2935,
        "timeHalfMarathon": 6667, "timeMarathon": 14516}
    assert external_service.fetch_lactate_threshold_snapshot(FakeApi()) == {
        "heartRate": 179,
        "speedMps": 3.5833,
        "paceSecPerKm": 279,
        "powerWatts": None,
        "powerWkg": None,
        "asOf": "2026-08-24T17:37:34.267",
    }

def test_snapshot_helpers_partial_failure(monkeypatch):
    class DeadApi:
        def get_race_predictions(self):
            raise RuntimeError("boom")
        def get_lactate_threshold(self):
            return {}
    # each helper independently returns None on failure/empty
    assert external_service.fetch_race_predictions_snapshot(DeadApi()) is None
    assert external_service.fetch_lactate_threshold_snapshot(DeadApi()) is None

def test_list_snapshots_read_only(client, seeded_garmin_days):
    listed = client.get("/api/external/health-snapshots")
    assert listed.status_code == 200
    assert listed.json() == []  # no POST route exists — server-side captures only
    methods = {r.path: set(r.methods) for r in external.router.routes}
    assert "POST" not in methods.get("/external/health-snapshots", set())


def test_create_snapshot_requires_connected_garmin(client, auth_headers):
    user_id = client.get("/api/users/me", headers=auth_headers).json()["id"]
    db, gen = db_session(client)
    try:
        with pytest.raises(HTTPException) as excinfo:
            external_service.create_health_snapshot(db, user_id)
    finally:
        db.close()
        close_db(gen)
    assert excinfo.value.status_code == 503
    assert excinfo.value.detail == "Garmin is not connected"


def test_create_snapshot_returns_502_when_both_metrics_fail(
    client, auth_headers, monkeypatch
):
    class DeadApi:
        def get_race_predictions(self):
            raise RuntimeError("boom")
        def get_lactate_threshold(self):
            return {}

    def fake_client(_tokens):
        return DeadApi()

    user_id = client.get("/api/users/me", headers=auth_headers).json()["id"]
    db, gen = db_session(client)
    try:
        connect_garmin(client, auth_headers)
        monkeypatch.setattr(
            "backend.api.external_service.garmin_from_tokens", fake_client
        )
        with pytest.raises(HTTPException) as excinfo:
            external_service.create_health_snapshot(db, user_id)
    finally:
        db.close()
        close_db(gen)
    assert excinfo.value.status_code == 502
    assert excinfo.value.detail == "Garmin returned no snapshot data"


def test_create_snapshot_duplicate_capture_is_data_safe_and_refreshes(
    client, auth_headers, monkeypatch
):
    class FakeApi:
        def get_race_predictions(self):
            return {"calendarDate": "2026-10-17", "time5K": 1384, "time10K": 2935,
                    "timeHalfMarathon": 6667, "timeMarathon": 14516}
        def get_lactate_threshold(self):
            return {"speed_and_heart_rate": {"speed": 0.35833233000000003,
                    "heartRate": 179, "calendarDate": "2026-08-24T17:37:34.267"}}

    def fake_client(_tokens):
        return FakeApi()

    user_id = client.get("/api/users/me", headers=auth_headers).json()["id"]
    db, gen = db_session(client)
    try:
        connect_garmin(client, auth_headers)
        monkeypatch.setattr(
            "backend.api.external_service.garmin_from_tokens", fake_client
        )
        snapshot_date = today_key()
        existing = GarminMetricSnapshotRow(
            id=str(uuid.uuid4()),
            user_id=user_id,
            snapshot_date=snapshot_date,
            payload={"racePredictions": None, "lactateThreshold": None},
            fetched_at=datetime(2020, 1, 1),
        )
        db.add(existing)
        db.commit()
        existing_id = existing.id
        old_fetched_at = existing.fetched_at.isoformat()

        result = external_service.create_health_snapshot(db, user_id)

        assert result["id"] == existing_id  # re-queried row, not a raise
        assert result["date"] == snapshot_date
        assert result["racePredictions"] == {
            "time5K": 1384, "time10K": 2935,
            "timeHalfMarathon": 6667, "timeMarathon": 14516}
        assert result["lactateThreshold"] == {
            "heartRate": 179,
            "speedMps": 3.5833,
            "paceSecPerKm": 279,
            "powerWatts": None,
            "powerWkg": None,
            "asOf": "2026-08-24T17:37:34.267",
        }
        assert result["fetchedAt"] > old_fetched_at  # payload refreshed
        assert (
            db.query(GarminMetricSnapshotRow).filter_by(user_id=user_id).count() == 1
        )
    finally:
        db.close()
        close_db(gen)
