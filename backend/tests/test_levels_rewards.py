"""Iteration 2 tests: flat +10 eco_delta, level system boundaries, and /me/rewards.

Uses direct MongoDB writes to force user.eco_score for fast boundary verification,
then queries /api/me/stats via the public URL to confirm the backend's computed level.
"""
import os
import io
import uuid
import time
import pytest
import requests
from pathlib import Path
from PIL import Image, ImageDraw
from dotenv import load_dotenv
from pymongo import MongoClient

load_dotenv(Path(__file__).resolve().parents[1] / ".env")

MONGO_URL = os.environ["MONGO_URL"]
DB_NAME = os.environ["DB_NAME"]

EXISTING_EMAIL = "test@ecosort.dev"
EXISTING_PASSWORD = "testpass123"


def _make_jpeg_bytes() -> bytes:
    img = Image.new("RGB", (240, 240), (245, 240, 230))
    d = ImageDraw.Draw(img)
    d.rectangle([70, 40, 170, 220], fill=(70, 130, 200), outline=(20, 40, 100), width=4)
    d.rectangle([90, 18, 150, 48], fill=(50, 110, 180), outline=(20, 40, 100), width=3)
    buf = io.BytesIO()
    img.save(buf, format="JPEG", quality=80)
    return buf.getvalue()


@pytest.fixture(scope="module")
def mongo():
    c = MongoClient(MONGO_URL)
    yield c[DB_NAME]
    c.close()


@pytest.fixture(scope="module")
def token(api_client, base_url):
    r = api_client.post(f"{base_url}/api/auth/login", json={
        "email": EXISTING_EMAIL, "password": EXISTING_PASSWORD,
    })
    assert r.status_code == 200, r.text
    return r.json()["session_token"]


@pytest.fixture(scope="module")
def user_id(mongo):
    u = mongo.users.find_one({"email": EXISTING_EMAIL}, {"user_id": 1})
    assert u, "seed user missing"
    return u["user_id"]


def _set_score(mongo, uid, score):
    mongo.users.update_one({"user_id": uid}, {"$set": {"eco_score": int(score)}})


def _stats(api_client, base_url, tok):
    r = api_client.get(f"{base_url}/api/me/stats",
                       headers={"Authorization": f"Bearer {tok}"})
    assert r.status_code == 200, r.text
    return r.json()


# ---------- /api/me/stats shape ----------
class TestStatsShape:
    def test_stats_has_all_new_fields(self, api_client, base_url, token):
        j = _stats(api_client, base_url, token)
        required = {"eco_score", "scan_count", "total_items", "by_category",
                    "level", "next_level", "current_floor", "next_floor", "level_progress"}
        missing = required - set(j.keys())
        assert not missing, f"missing fields: {missing}"
        assert isinstance(j["level"], int)
        assert j["next_level"] == j["level"] + 1
        assert 0.0 <= float(j["level_progress"]) <= 1.0
        assert set(j["by_category"].keys()) == {"biodegradable", "plastic", "recyclable", "toxic"}


# ---------- Level boundary math via direct-write ----------
@pytest.mark.parametrize("score,expected_level,expected_floor,expected_next", [
    (0,    1,  0,    100),
    (99,   1,  0,    100),
    (100,  2,  100,  200),
    (2900, 30, 2900, 3000),
    (2999, 30, 2900, 3000),
    (3000, 31, 3000, 3200),
    (3199, 31, 3000, 3200),
    (3200, 32, 3200, 3400),
])
def test_level_boundaries(api_client, base_url, token, mongo, user_id,
                          score, expected_level, expected_floor, expected_next):
    _set_score(mongo, user_id, score)
    j = _stats(api_client, base_url, token)
    assert j["eco_score"] == score
    assert j["level"] == expected_level, f"score {score} -> level {j['level']} (expected {expected_level})"
    assert j["current_floor"] == expected_floor
    assert j["next_floor"] == expected_next


# ---------- /api/me/rewards ----------
class TestRewards:
    def test_rewards_requires_auth(self, api_client, base_url):
        r = api_client.get(f"{base_url}/api/me/rewards")
        assert r.status_code == 401

    def test_rewards_shape_and_ordering(self, api_client, base_url, token, mongo, user_id):
        _set_score(mongo, user_id, 0)  # level 1
        r = api_client.get(f"{base_url}/api/me/rewards",
                           headers={"Authorization": f"Bearer {token}"})
        assert r.status_code == 200
        j = r.json()
        assert set(j.keys()) >= {"level", "eco_score", "rewards"}
        assert j["level"] == 1
        assert j["eco_score"] == 0
        assert isinstance(j["rewards"], list) and len(j["rewards"]) == 10
        # ordered ascending by level
        levels = [r["level"] for r in j["rewards"]]
        assert levels == sorted(levels) == [10, 20, 30, 40, 50, 60, 70, 80, 90, 100]
        for r_item in j["rewards"]:
            for k in ("level", "name", "description", "emoji", "unlocked", "progress_percent"):
                assert k in r_item, f"reward missing key {k}: {r_item}"
            assert isinstance(r_item["unlocked"], bool)
            assert 0.0 <= float(r_item["progress_percent"]) <= 1.0
        # all locked at level 1
        assert all(r["unlocked"] is False for r in j["rewards"])

    def test_rewards_unlocked_iff_level_ge(self, api_client, base_url, token, mongo, user_id):
        # score 2500 -> level 26 -> unlock 10, 20 only
        _set_score(mongo, user_id, 2500)
        r = api_client.get(f"{base_url}/api/me/rewards",
                           headers={"Authorization": f"Bearer {token}"})
        assert r.status_code == 200
        rewards = r.json()["rewards"]
        unlocked_levels = [x["level"] for x in rewards if x["unlocked"]]
        assert unlocked_levels == [10, 20]

        # score 3000 -> level 31 -> unlock 10, 20, 30
        _set_score(mongo, user_id, 3000)
        r = api_client.get(f"{base_url}/api/me/rewards",
                           headers={"Authorization": f"Bearer {token}"})
        rewards = r.json()["rewards"]
        assert [x["level"] for x in rewards if x["unlocked"]] == [10, 20, 30]

        # score 6000 -> level 31 + (6000-3000)/200 = 31 + 15 = 46 -> unlock 10..40
        _set_score(mongo, user_id, 6000)
        r = api_client.get(f"{base_url}/api/me/rewards",
                           headers={"Authorization": f"Bearer {token}"})
        rewards = r.json()["rewards"]
        assert [x["level"] for x in rewards if x["unlocked"]] == [10, 20, 30, 40]


# ---------- Scan flat +10 & delete decrements exactly 10 ----------
class TestScanEcoDelta:
    def test_scan_awards_flat_10_and_delete_decrements_10(
        self, api_client, base_url, token, mongo, user_id
    ):
        # Reset score to a known value for deterministic delta check
        _set_score(mongo, user_id, 500)
        # Upload
        up = api_client.post(
            f"{base_url}/api/upload",
            headers={"Authorization": f"Bearer {token}"},
            files={"file": ("bottle.jpg", _make_jpeg_bytes(), "image/jpeg")},
        )
        assert up.status_code == 200, up.text
        path = up.json()["path"]

        s0 = _stats(api_client, base_url, token)
        r = api_client.post(
            f"{base_url}/api/scans",
            headers={"Authorization": f"Bearer {token}"},
            json={"image_path": path},
            timeout=90,
        )
        assert r.status_code == 200, r.text
        scan = r.json()
        # eco_delta MUST equal exactly 10 regardless of detections
        assert scan.get("eco_delta") == 10, f"expected flat 10, got {scan.get('eco_delta')}"

        s1 = _stats(api_client, base_url, token)
        assert s1["eco_score"] == s0["eco_score"] + 10
        assert s1["scan_count"] == s0["scan_count"] + 1

        # Delete decrements by exactly 10
        rd = api_client.delete(
            f"{base_url}/api/scans/{scan['scan_id']}",
            headers={"Authorization": f"Bearer {token}"},
        )
        assert rd.status_code == 200

        s2 = _stats(api_client, base_url, token)
        assert s2["eco_score"] == s0["eco_score"], (s2["eco_score"], s0["eco_score"])
        assert s2["scan_count"] == s0["scan_count"]
