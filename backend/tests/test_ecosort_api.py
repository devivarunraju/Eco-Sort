"""EcoSort AI backend regression tests.
Covers auth, upload, files, scans, assistant, centers, and stats endpoints.
"""
import io
import time
import uuid
import pytest
import requests
from PIL import Image, ImageDraw


EXISTING_EMAIL = "test@ecosort.dev"
EXISTING_PASSWORD = "testpass123"


def _make_jpeg_bytes() -> bytes:
    """Generate a realistic small JPEG with visual features (not blank)."""
    img = Image.new("RGB", (256, 256), (240, 240, 220))
    d = ImageDraw.Draw(img)
    # draw a "plastic bottle" shape
    d.rectangle([80, 40, 176, 220], fill=(80, 140, 200), outline=(20, 60, 120), width=4)
    d.rectangle([100, 20, 156, 50], fill=(60, 120, 180), outline=(20, 60, 120), width=3)
    d.ellipse([90, 150, 166, 210], fill=(180, 220, 250), outline=(20, 60, 120), width=2)
    d.text((90, 250 - 20), "PET 1", fill=(0, 0, 0))
    buf = io.BytesIO()
    img.save(buf, format="JPEG", quality=85)
    return buf.getvalue()


# ---------- session-scoped state ----------
@pytest.fixture(scope="module")
def existing_token(api_client, base_url):
    r = api_client.post(f"{base_url}/api/auth/login", json={
        "email": EXISTING_EMAIL, "password": EXISTING_PASSWORD,
    })
    assert r.status_code == 200, f"seed login failed: {r.status_code} {r.text}"
    data = r.json()
    assert "session_token" in data and "user" in data
    return data["session_token"]


@pytest.fixture(scope="module")
def other_token(api_client, base_url):
    """Second signup user for cross-owner tests."""
    email = f"TEST_other_{uuid.uuid4().hex[:8]}@ecosort.dev"
    r = api_client.post(f"{base_url}/api/auth/signup", json={
        "email": email, "password": "otherpass123", "name": "Other User",
    })
    assert r.status_code == 200, f"other signup failed: {r.status_code} {r.text}"
    return r.json()["session_token"]


# ---------- Auth ----------
class TestAuth:
    def test_signup_new_user_returns_token_and_user(self, api_client, base_url):
        email = f"TEST_signup_{uuid.uuid4().hex[:8]}@ecosort.dev"
        r = api_client.post(f"{base_url}/api/auth/signup", json={
            "email": email, "password": "pw12345678", "name": "Signup Tester",
        })
        assert r.status_code == 200, r.text
        j = r.json()
        assert j["session_token"] and len(j["session_token"]) > 10
        assert j["user"]["email"] == email.lower()
        assert j["user"]["eco_score"] == 0
        assert j["user"]["scan_count"] == 0

    def test_signup_duplicate_email_400(self, api_client, base_url):
        r = api_client.post(f"{base_url}/api/auth/signup", json={
            "email": EXISTING_EMAIL, "password": "whatever", "name": "Dup",
        })
        assert r.status_code == 400, r.text

    def test_login_valid(self, api_client, base_url):
        r = api_client.post(f"{base_url}/api/auth/login", json={
            "email": EXISTING_EMAIL, "password": EXISTING_PASSWORD,
        })
        assert r.status_code == 200
        assert "session_token" in r.json()

    def test_login_invalid_401(self, api_client, base_url):
        r = api_client.post(f"{base_url}/api/auth/login", json={
            "email": EXISTING_EMAIL, "password": "wrongpass",
        })
        assert r.status_code == 401

    def test_me_with_token(self, api_client, base_url, existing_token):
        r = api_client.get(f"{base_url}/api/auth/me",
                           headers={"Authorization": f"Bearer {existing_token}"})
        assert r.status_code == 200
        u = r.json()["user"]
        assert u["email"] == EXISTING_EMAIL

    def test_me_missing_token_401(self, api_client, base_url):
        r = api_client.get(f"{base_url}/api/auth/me")
        assert r.status_code == 401

    def test_me_invalid_token_401(self, api_client, base_url):
        r = api_client.get(f"{base_url}/api/auth/me",
                           headers={"Authorization": "Bearer badtoken123"})
        assert r.status_code == 401

    def test_logout_invalidates_token(self, api_client, base_url):
        # create a throwaway user, logout, then me should 401
        email = f"TEST_lo_{uuid.uuid4().hex[:8]}@ecosort.dev"
        r = api_client.post(f"{base_url}/api/auth/signup", json={
            "email": email, "password": "pw12345678", "name": "Logout Tester",
        })
        assert r.status_code == 200
        tok = r.json()["session_token"]

        r2 = api_client.post(f"{base_url}/api/auth/logout",
                             headers={"Authorization": f"Bearer {tok}"})
        assert r2.status_code == 200

        r3 = api_client.get(f"{base_url}/api/auth/me",
                            headers={"Authorization": f"Bearer {tok}"})
        assert r3.status_code == 401


# ---------- Upload & Files ----------
class TestUploadFiles:
    def test_upload_requires_auth(self, api_client, base_url):
        r = api_client.post(f"{base_url}/api/upload",
                            files={"file": ("t.jpg", _make_jpeg_bytes(), "image/jpeg")})
        assert r.status_code == 401

    def test_upload_returns_path(self, api_client, base_url, existing_token):
        r = api_client.post(
            f"{base_url}/api/upload",
            headers={"Authorization": f"Bearer {existing_token}"},
            files={"file": ("bottle.jpg", _make_jpeg_bytes(), "image/jpeg")},
        )
        assert r.status_code == 200, r.text
        j = r.json()
        assert "path" in j and j["path"].startswith("ecosort-ai/uploads/")
        pytest.uploaded_path = j["path"]

    def test_owner_can_read_file(self, api_client, base_url, existing_token):
        path = getattr(pytest, "uploaded_path", None)
        assert path, "upload must run first"
        r = api_client.get(f"{base_url}/api/files/{path}",
                           params={"token": existing_token})
        assert r.status_code == 200
        assert len(r.content) > 500
        assert r.headers.get("content-type", "").startswith("image/")

    def test_non_owner_gets_404(self, api_client, base_url, other_token):
        path = getattr(pytest, "uploaded_path", None)
        assert path
        r = api_client.get(f"{base_url}/api/files/{path}",
                           params={"token": other_token})
        assert r.status_code == 404


# ---------- Scans (with real Gemini call) ----------
class TestScans:
    def test_create_scan_calls_ai(self, api_client, base_url, existing_token):
        path = getattr(pytest, "uploaded_path", None)
        assert path
        # snapshot stats
        s0 = api_client.get(f"{base_url}/api/me/stats",
                            headers={"Authorization": f"Bearer {existing_token}"}).json()
        r = api_client.post(
            f"{base_url}/api/scans",
            headers={"Authorization": f"Bearer {existing_token}"},
            json={"image_path": path, "latitude": 12.97, "longitude": 77.59},
            timeout=90,
        )
        assert r.status_code == 200, r.text
        scan = r.json()
        assert scan.get("scan_id") and scan.get("user_id")
        assert isinstance(scan.get("detections"), list)
        # Validate detection shape (skip strict if AI returned zero items)
        if scan["detections"]:
            d0 = scan["detections"][0]
            assert d0["category"] in {"biodegradable", "plastic", "recyclable", "toxic"}
            assert d0["color"].startswith("#")
            assert isinstance(d0["bbox"], list) and len(d0["bbox"]) == 4
            assert "disposal" in d0 and "fact" in d0
            assert 0.0 <= d0["confidence"] <= 1.0
            assert scan["eco_delta"] > 0
        else:
            # No detections => eco_delta 0, but should still persist scan
            pytest.skip("AI returned zero detections for synthetic image")
        pytest.scan_id = scan["scan_id"]

        s1 = api_client.get(f"{base_url}/api/me/stats",
                            headers={"Authorization": f"Bearer {existing_token}"}).json()
        assert s1["scan_count"] == s0["scan_count"] + 1
        assert s1["eco_score"] >= s0["eco_score"] + scan["eco_delta"]

    def test_list_scans_owner_only(self, api_client, base_url, existing_token):
        r = api_client.get(f"{base_url}/api/scans",
                           headers={"Authorization": f"Bearer {existing_token}"})
        assert r.status_code == 200
        scans = r.json()["scans"]
        assert isinstance(scans, list) and len(scans) >= 1
        # sorted desc
        ts = [s["created_at"] for s in scans]
        assert ts == sorted(ts, reverse=True)

    def test_get_scan_owner_ok_foreign_404(self, api_client, base_url, existing_token, other_token):
        sid = getattr(pytest, "scan_id", None)
        if not sid:
            pytest.skip("scan not created")
        r_ok = api_client.get(f"{base_url}/api/scans/{sid}",
                              headers={"Authorization": f"Bearer {existing_token}"})
        assert r_ok.status_code == 200
        r_foreign = api_client.get(f"{base_url}/api/scans/{sid}",
                                   headers={"Authorization": f"Bearer {other_token}"})
        assert r_foreign.status_code == 404

    def test_delete_scan_decrements_score(self, api_client, base_url, existing_token):
        sid = getattr(pytest, "scan_id", None)
        if not sid:
            pytest.skip("scan not created")
        s0 = api_client.get(f"{base_url}/api/me/stats",
                            headers={"Authorization": f"Bearer {existing_token}"}).json()
        r = api_client.delete(f"{base_url}/api/scans/{sid}",
                              headers={"Authorization": f"Bearer {existing_token}"})
        assert r.status_code == 200
        s1 = api_client.get(f"{base_url}/api/me/stats",
                            headers={"Authorization": f"Bearer {existing_token}"}).json()
        assert s1["scan_count"] == s0["scan_count"] - 1
        assert s1["eco_score"] <= s0["eco_score"]
        # verify 404 on subsequent get
        r2 = api_client.get(f"{base_url}/api/scans/{sid}",
                            headers={"Authorization": f"Bearer {existing_token}"})
        assert r2.status_code == 404


# ---------- Assistant ----------
class TestAssistant:
    def test_assistant_reply_and_history(self, api_client, base_url, existing_token):
        msg = "How should I dispose of used AA batteries?"
        r = api_client.post(
            f"{base_url}/api/assistant",
            headers={"Authorization": f"Bearer {existing_token}"},
            json={"message": msg},
            timeout=60,
        )
        assert r.status_code == 200, r.text
        j = r.json()
        assert j.get("session_id")
        assert isinstance(j.get("reply"), str) and len(j["reply"]) > 5
        sid = j["session_id"]

        h = api_client.get(f"{base_url}/api/assistant/history",
                           headers={"Authorization": f"Bearer {existing_token}"},
                           params={"session_id": sid})
        assert h.status_code == 200
        msgs = h.json()["messages"]
        assert len(msgs) >= 2
        assert msgs[0]["role"] == "user"
        assert msgs[0]["content"] == msg
        assert msgs[-1]["role"] == "assistant"


# ---------- Centers ----------
class TestCenters:
    def test_centers_returns_8_sorted(self, api_client, base_url, existing_token):
        r = api_client.get(f"{base_url}/api/centers",
                           headers={"Authorization": f"Bearer {existing_token}"},
                           params={"lat": 12.97, "lng": 77.59})
        assert r.status_code == 200
        centers = r.json()["centers"]
        assert len(centers) == 8
        dists = [c["distance_km"] for c in centers]
        assert dists == sorted(dists)
        for c in centers:
            assert c["distance_km"] >= 0
            assert isinstance(c["types"], list) and len(c["types"]) >= 1


# ---------- Stats ----------
class TestStats:
    def test_stats_shape(self, api_client, base_url, existing_token):
        r = api_client.get(f"{base_url}/api/me/stats",
                           headers={"Authorization": f"Bearer {existing_token}"})
        assert r.status_code == 200
        j = r.json()
        assert "eco_score" in j and "scan_count" in j and "total_items" in j
        assert set(j["by_category"].keys()) == {"biodegradable", "plastic", "recyclable", "toxic"}
