import os
import re
import json
import uuid
import base64
import logging
import math
import asyncio
from datetime import datetime, timezone, timedelta
from pathlib import Path
from typing import List, Optional

import bcrypt
import httpx
import requests
from dotenv import load_dotenv
from fastapi import FastAPI, APIRouter, HTTPException, Depends, Header, UploadFile, File, Form
from fastapi.responses import Response, StreamingResponse
from starlette.middleware.cors import CORSMiddleware
from starlette.concurrency import run_in_threadpool
from motor.motor_asyncio import AsyncIOMotorClient
from pydantic import BaseModel, EmailStr, Field

from emergentintegrations.llm.chat import LlmChat, UserMessage, ImageContent


ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / ".env")

# ---------- Config ----------
MONGO_URL = os.environ["MONGO_URL"]
DB_NAME = os.environ["DB_NAME"]
EMERGENT_LLM_KEY = os.environ.get("EMERGENT_LLM_KEY", "")
STORAGE_BASE = (os.environ.get("INTEGRATION_PROXY_URL") or "").strip() or "https://integrations.emergentagent.com"
STORAGE_URL = STORAGE_BASE.rstrip("/") + "/objstore/api/v1/storage"
APP_NAME = "ecosort-ai"

client = AsyncIOMotorClient(MONGO_URL)
db = client[DB_NAME]

app = FastAPI()
api_router = APIRouter(prefix="/api")

logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(message)s")
logger = logging.getLogger("ecosort")

# ---------- Storage ----------
_storage_key: Optional[str] = None


def _init_storage_sync() -> str:
    global _storage_key
    if _storage_key:
        return _storage_key
    resp = requests.post(f"{STORAGE_URL}/init", json={"emergent_key": EMERGENT_LLM_KEY}, timeout=30)
    resp.raise_for_status()
    _storage_key = resp.json()["storage_key"]
    return _storage_key


def _put_object_sync(path: str, data: bytes, content_type: str) -> dict:
    key = _init_storage_sync()
    r = requests.put(
        f"{STORAGE_URL}/objects/{path}",
        headers={"X-Storage-Key": key, "Content-Type": content_type},
        data=data,
        timeout=120,
    )
    r.raise_for_status()
    return r.json()


def _get_object_sync(path: str):
    global _storage_key
    key = _init_storage_sync()
    r = requests.get(f"{STORAGE_URL}/objects/{path}", headers={"X-Storage-Key": key}, timeout=60)
    if r.status_code == 503:
        _storage_key = None
        key = _init_storage_sync()
        r = requests.get(f"{STORAGE_URL}/objects/{path}", headers={"X-Storage-Key": key}, timeout=60)
    r.raise_for_status()
    return r.content, r.headers.get("Content-Type", "application/octet-stream")


# ---------- Models ----------
class SignupBody(BaseModel):
    email: EmailStr
    password: str
    name: str


class LoginBody(BaseModel):
    email: EmailStr
    password: str


class SessionBody(BaseModel):
    session_id: str


class UserOut(BaseModel):
    user_id: str
    email: str
    name: str
    picture: Optional[str] = None
    eco_score: int = 0
    scan_count: int = 0


class AssistantBody(BaseModel):
    message: str
    session_id: Optional[str] = None


class ScanCreateBody(BaseModel):
    image_path: str
    latitude: Optional[float] = None
    longitude: Optional[float] = None
    location_name: Optional[str] = None


class DeleteScanBody(BaseModel):
    scan_id: str


# ---------- Auth helpers ----------
def _hash_password(password: str) -> str:
    return bcrypt.hashpw(password.encode(), bcrypt.gensalt()).decode()


def _verify_password(password: str, hashed: str) -> bool:
    try:
        return bcrypt.checkpw(password.encode(), hashed.encode())
    except Exception:
        return False


def _new_token() -> str:
    return uuid.uuid4().hex + uuid.uuid4().hex


async def _create_session(user_id: str) -> str:
    token = _new_token()
    await db.user_sessions.insert_one({
        "session_token": token,
        "user_id": user_id,
        "expires_at": datetime.now(timezone.utc) + timedelta(days=7),
        "created_at": datetime.now(timezone.utc),
    })
    return token


async def get_current_user(authorization: Optional[str] = Header(None)) -> dict:
    if not authorization or not authorization.startswith("Bearer "):
        raise HTTPException(401, "Missing token")
    token = authorization.split(" ", 1)[1].strip()
    sess = await db.user_sessions.find_one({"session_token": token}, {"_id": 0})
    if not sess:
        raise HTTPException(401, "Invalid token")
    expires = sess["expires_at"]
    if expires.tzinfo is None:
        expires = expires.replace(tzinfo=timezone.utc)
    if expires < datetime.now(timezone.utc):
        raise HTTPException(401, "Expired token")
    user = await db.users.find_one({"user_id": sess["user_id"]}, {"_id": 0, "password_hash": 0})
    if not user:
        raise HTTPException(401, "User not found")
    return user


def _user_out(user: dict) -> dict:
    return {
        "user_id": user["user_id"],
        "email": user["email"],
        "name": user.get("name", ""),
        "picture": user.get("picture"),
        "eco_score": user.get("eco_score", 0),
        "scan_count": user.get("scan_count", 0),
    }


# ---------- Auth routes ----------
@api_router.post("/auth/signup")
async def signup(body: SignupBody):
    existing = await db.users.find_one({"email": body.email.lower()}, {"_id": 0})
    if existing:
        raise HTTPException(400, "Email already registered")
    user_id = f"user_{uuid.uuid4().hex[:12]}"
    await db.users.insert_one({
        "user_id": user_id,
        "email": body.email.lower(),
        "name": body.name,
        "password_hash": _hash_password(body.password),
        "picture": None,
        "eco_score": 0,
        "scan_count": 0,
        "auth_provider": "email",
        "created_at": datetime.now(timezone.utc),
    })
    user = await db.users.find_one({"user_id": user_id}, {"_id": 0, "password_hash": 0})
    token = await _create_session(user_id)
    return {"session_token": token, "user": _user_out(user)}


@api_router.post("/auth/login")
async def login(body: LoginBody):
    user = await db.users.find_one({"email": body.email.lower()}, {"_id": 0})
    if not user or not user.get("password_hash"):
        raise HTTPException(401, "Invalid credentials")
    if not _verify_password(body.password, user["password_hash"]):
        raise HTTPException(401, "Invalid credentials")
    token = await _create_session(user["user_id"])
    return {"session_token": token, "user": _user_out(user)}


@api_router.post("/auth/session")
async def auth_session(body: SessionBody):
    if not body.session_id:
        raise HTTPException(400, "Missing session_id")
    try:
        async with httpx.AsyncClient(timeout=30) as hc:
            r = await hc.get(
                "https://demobackend.emergentagent.com/auth/v1/env/oauth/session-data",
                headers={"X-Session-ID": body.session_id},
            )
        if r.status_code != 200:
            raise HTTPException(401, "Invalid session id")
        data = r.json()
    except HTTPException:
        raise
    except Exception as e:
        logger.exception("session-data failed: %s", e)
        raise HTTPException(401, "Session exchange failed")

    email = (data.get("email") or "").lower()
    name = data.get("name") or email.split("@")[0]
    picture = data.get("picture")
    session_token = data.get("session_token") or _new_token()

    user = await db.users.find_one({"email": email}, {"_id": 0})
    if not user:
        user_id = f"user_{uuid.uuid4().hex[:12]}"
        await db.users.insert_one({
            "user_id": user_id,
            "email": email,
            "name": name,
            "picture": picture,
            "password_hash": None,
            "eco_score": 0,
            "scan_count": 0,
            "auth_provider": "google",
            "created_at": datetime.now(timezone.utc),
        })
        user = await db.users.find_one({"user_id": user_id}, {"_id": 0})
    else:
        if picture and not user.get("picture"):
            await db.users.update_one({"user_id": user["user_id"]}, {"$set": {"picture": picture}})
            user["picture"] = picture

    await db.user_sessions.insert_one({
        "session_token": session_token,
        "user_id": user["user_id"],
        "expires_at": datetime.now(timezone.utc) + timedelta(days=7),
        "created_at": datetime.now(timezone.utc),
    })
    return {"session_token": session_token, "user": _user_out(user)}


@api_router.get("/auth/me")
async def auth_me(user: dict = Depends(get_current_user)):
    return {"user": _user_out(user)}


@api_router.post("/auth/logout")
async def logout(authorization: Optional[str] = Header(None)):
    if authorization and authorization.startswith("Bearer "):
        token = authorization.split(" ", 1)[1].strip()
        await db.user_sessions.delete_one({"session_token": token})
    return {"ok": True}


# ---------- Storage routes ----------
@api_router.post("/upload")
async def upload_file(file: UploadFile = File(...), user: dict = Depends(get_current_user)):
    data = await file.read()
    if not data:
        raise HTTPException(400, "Empty file")
    ext = "jpg"
    if file.filename and "." in file.filename:
        ext = file.filename.rsplit(".", 1)[-1].lower()[:5] or "jpg"
    path = f"{APP_NAME}/uploads/{user['user_id']}/{uuid.uuid4().hex}.{ext}"
    content_type = file.content_type or "image/jpeg"
    await run_in_threadpool(_put_object_sync, path, data, content_type)
    await db.files.insert_one({
        "path": path,
        "owner_id": user["user_id"],
        "content_type": content_type,
        "created_at": datetime.now(timezone.utc),
    })
    return {"path": path}


@api_router.get("/files/{path:path}")
async def get_file(path: str, token: Optional[str] = None, authorization: Optional[str] = Header(None)):
    # Accept token via Authorization header or query string
    bearer = None
    if authorization and authorization.startswith("Bearer "):
        bearer = authorization.split(" ", 1)[1].strip()
    tok = bearer or token
    if not tok:
        raise HTTPException(401, "Missing token")
    sess = await db.user_sessions.find_one({"session_token": tok}, {"_id": 0})
    if not sess:
        raise HTTPException(401, "Invalid token")
    meta = await db.files.find_one({"path": path}, {"_id": 0})
    if not meta or meta.get("owner_id") != sess["user_id"]:
        raise HTTPException(404, "Not found")
    content, ctype = await run_in_threadpool(_get_object_sync, path)
    return Response(content=content, media_type=ctype)


# ---------- Waste categories ----------
CATEGORIES = {
    "biodegradable": {"name": "Biodegradable", "color": "#6E8C6A"},
    "plastic": {"name": "Plastic", "color": "#667F91"},
    "recyclable": {"name": "Recyclable", "color": "#C17D5B"},
    "toxic": {"name": "Toxic / Hazardous", "color": "#AD5D54"},
}


VISION_SYSTEM = (
    "You are an expert waste-identification AI. Given a photo, identify every visible piece of waste. "
    "Return STRICT JSON only, no markdown, no prose. Schema:\n"
    "{\n"
    '  "detections": [\n'
    '    {\n'
    '      "label": "short item name (e.g., Plastic Bottle)",\n'
    '      "category": "biodegradable|plastic|recyclable|toxic",\n'
    '      "confidence": 0.0-1.0,\n'
    '      "bbox": [x, y, w, h],  // normalized 0-1, x/y top-left, w/h size\n'
    '      "disposal": "one to two sentences of specific disposal guidance",\n'
    '      "fact": "one short interesting environmental fact about this item"\n'
    "    }\n"
    "  ],\n"
    '  "summary": "one sentence overall summary"\n'
    "}\n"
    "Categories: biodegradable=food/organic/leaves; plastic=any plastic; recyclable=paper/glass/metal/cardboard; toxic=batteries/electronics/chemicals/medical.\n"
    "If nothing recognizable, return {\"detections\": [], \"summary\": \"No waste detected. Try a clearer photo.\"}."
)


def _extract_json(text: str) -> dict:
    text = text.strip()
    m = re.search(r"\{[\s\S]*\}", text)
    if not m:
        return {"detections": [], "summary": text[:200] if text else "No results."}
    try:
        return json.loads(m.group(0))
    except Exception:
        return {"detections": [], "summary": "Could not parse AI response."}


# ---------- Scans ----------
@api_router.post("/scans")
async def create_scan(body: ScanCreateBody, user: dict = Depends(get_current_user)):
    file_meta = await db.files.find_one({"path": body.image_path}, {"_id": 0})
    if not file_meta or file_meta.get("owner_id") != user["user_id"]:
        raise HTTPException(404, "Image not found")

    # Load bytes from storage and base64-encode for Gemini
    content, ctype = await run_in_threadpool(_get_object_sync, body.image_path)
    b64 = base64.b64encode(content).decode()

    chat = LlmChat(
        api_key=EMERGENT_LLM_KEY,
        session_id=f"scan-{uuid.uuid4().hex}",
        system_message=VISION_SYSTEM,
    ).with_model("gemini", "gemini-3-flash-preview")

    try:
        msg = UserMessage(
            text="Identify and classify all waste items in this photo. Return strict JSON per schema.",
            file_contents=[ImageContent(image_base64=b64)],
        )
        raw = await chat.send_message(msg)
    except Exception as e:
        logger.exception("Gemini vision failed: %s", e)
        raise HTTPException(502, "AI analysis failed. Please try again.")

    result = _extract_json(raw if isinstance(raw, str) else str(raw))
    detections = []
    for d in result.get("detections", []) or []:
        cat = str(d.get("category", "")).lower()
        if cat not in CATEGORIES:
            cat = "recyclable"
        bbox = d.get("bbox") or [0.1, 0.1, 0.8, 0.8]
        if not (isinstance(bbox, list) and len(bbox) == 4):
            bbox = [0.1, 0.1, 0.8, 0.8]
        try:
            conf = float(d.get("confidence", 0.7))
        except Exception:
            conf = 0.7
        detections.append({
            "id": uuid.uuid4().hex[:8],
            "label": str(d.get("label", "Item")),
            "category": cat,
            "category_name": CATEGORIES[cat]["name"],
            "color": CATEGORIES[cat]["color"],
            "confidence": max(0.0, min(1.0, conf)),
            "bbox": [float(x) for x in bbox],
            "disposal": str(d.get("disposal", "Dispose per local guidelines.")),
            "fact": str(d.get("fact", "Proper segregation helps the environment.")),
        })

    # Eco score: flat 10 pts per scan
    eco_delta = 10

    scan_id = uuid.uuid4().hex
    scan_doc = {
        "scan_id": scan_id,
        "user_id": user["user_id"],
        "image_path": body.image_path,
        "detections": detections,
        "summary": str(result.get("summary", "")),
        "latitude": body.latitude,
        "longitude": body.longitude,
        "location_name": body.location_name,
        "eco_delta": eco_delta,
        "created_at": datetime.now(timezone.utc),
    }
    await db.scans.insert_one(scan_doc)
    await db.users.update_one(
        {"user_id": user["user_id"]},
        {"$inc": {"eco_score": eco_delta, "scan_count": 1}},
    )
    scan_doc.pop("_id", None)
    scan_doc["created_at"] = scan_doc["created_at"].isoformat()
    return scan_doc


@api_router.get("/scans")
async def list_scans(user: dict = Depends(get_current_user)):
    cursor = db.scans.find({"user_id": user["user_id"]}, {"_id": 0}).sort("created_at", -1).limit(200)
    items = []
    async for s in cursor:
        if isinstance(s.get("created_at"), datetime):
            s["created_at"] = s["created_at"].isoformat()
        items.append(s)
    return {"scans": items}


@api_router.get("/scans/{scan_id}")
async def get_scan(scan_id: str, user: dict = Depends(get_current_user)):
    s = await db.scans.find_one({"scan_id": scan_id, "user_id": user["user_id"]}, {"_id": 0})
    if not s:
        raise HTTPException(404, "Scan not found")
    if isinstance(s.get("created_at"), datetime):
        s["created_at"] = s["created_at"].isoformat()
    return s


@api_router.delete("/scans/{scan_id}")
async def delete_scan(scan_id: str, user: dict = Depends(get_current_user)):
    s = await db.scans.find_one({"scan_id": scan_id, "user_id": user["user_id"]}, {"_id": 0})
    if not s:
        raise HTTPException(404, "Scan not found")
    await db.scans.delete_one({"scan_id": scan_id, "user_id": user["user_id"]})
    await db.users.update_one(
        {"user_id": user["user_id"]},
        {"$inc": {"eco_score": -int(s.get("eco_delta", 0)), "scan_count": -1}},
    )
    return {"ok": True}


# ---------- Assistant ----------
ASSISTANT_SYSTEM = (
    "You are Eco Sort AI's friendly waste-management assistant. Answer questions about recycling, "
    "composting, hazardous disposal, and sustainability. Be concise (2-4 sentences), practical, and "
    "safety-first for batteries/electronics/chemicals. Prefer bullet-free short answers unless asked."
)


@api_router.post("/assistant")
async def assistant(body: AssistantBody, user: dict = Depends(get_current_user)):
    session_id = body.session_id or f"asst-{user['user_id']}-{uuid.uuid4().hex[:8]}"
    chat = LlmChat(
        api_key=EMERGENT_LLM_KEY,
        session_id=session_id,
        system_message=ASSISTANT_SYSTEM,
    ).with_model("gemini", "gemini-3-flash-preview")

    # Persist user message
    await db.assistant_messages.insert_one({
        "session_id": session_id,
        "user_id": user["user_id"],
        "role": "user",
        "content": body.message,
        "created_at": datetime.now(timezone.utc),
    })

    try:
        reply = await chat.send_message(UserMessage(text=body.message))
    except Exception as e:
        logger.exception("Assistant failed: %s", e)
        raise HTTPException(502, "Assistant is temporarily unavailable.")

    if not isinstance(reply, str):
        reply = str(reply)
    await db.assistant_messages.insert_one({
        "session_id": session_id,
        "user_id": user["user_id"],
        "role": "assistant",
        "content": reply,
        "created_at": datetime.now(timezone.utc),
    })
    return {"session_id": session_id, "reply": reply}


@api_router.get("/assistant/history")
async def assistant_history(session_id: str, user: dict = Depends(get_current_user)):
    cursor = db.assistant_messages.find(
        {"session_id": session_id, "user_id": user["user_id"]}, {"_id": 0}
    ).sort("created_at", 1)
    msgs = []
    async for m in cursor:
        if isinstance(m.get("created_at"), datetime):
            m["created_at"] = m["created_at"].isoformat()
        msgs.append(m)
    return {"messages": msgs}


# ---------- Disposal centers ----------
SEED_CENTERS = [
    {"id": "c1", "name": "GreenCycle Community Center", "types": ["recyclable", "plastic"], "address": "12 Park Road", "phone": "+91 98765 43210", "hours": "Mon-Sat 9am-6pm", "lat_offset": 0.008, "lng_offset": 0.010},
    {"id": "c2", "name": "EcoWaste E-Recycler", "types": ["toxic"], "address": "45 Tech Street", "phone": "+91 98111 22233", "hours": "Mon-Fri 10am-5pm", "lat_offset": -0.012, "lng_offset": 0.006},
    {"id": "c3", "name": "City Composting Yard", "types": ["biodegradable"], "address": "Ward 8 Green Belt", "phone": "+91 90000 11122", "hours": "Daily 7am-7pm", "lat_offset": 0.005, "lng_offset": -0.014},
    {"id": "c4", "name": "Paper & Glass Recycler", "types": ["recyclable", "plastic"], "address": "22 Market Lane", "phone": "+91 91234 55667", "hours": "Mon-Sat 8am-8pm", "lat_offset": -0.018, "lng_offset": -0.009},
    {"id": "c5", "name": "Hazardous Waste Depot", "types": ["toxic"], "address": "Industrial Area Sector 3", "phone": "+91 93333 44455", "hours": "Tue/Thu/Sat 10am-2pm", "lat_offset": 0.020, "lng_offset": 0.022},
    {"id": "c6", "name": "Neighborhood Compost Hub", "types": ["biodegradable"], "address": "Society Garden Block A", "phone": "+91 99887 66554", "hours": "Daily 6am-9am, 5pm-8pm", "lat_offset": 0.003, "lng_offset": 0.004},
    {"id": "c7", "name": "PlasticFree Drop-off", "types": ["plastic"], "address": "Riverside Community Hall", "phone": "+91 90909 80808", "hours": "Sat-Sun 10am-4pm", "lat_offset": -0.006, "lng_offset": 0.015},
    {"id": "c8", "name": "Universal Recycling Center", "types": ["biodegradable", "plastic", "recyclable", "toxic"], "address": "Ring Road, Gate 4", "phone": "+91 99999 88888", "hours": "24 x 7 drop bins", "lat_offset": -0.025, "lng_offset": 0.020},
]


def _haversine_km(lat1, lng1, lat2, lng2):
    R = 6371.0
    p1, p2 = math.radians(lat1), math.radians(lat2)
    dp, dl = math.radians(lat2 - lat1), math.radians(lng2 - lng1)
    a = math.sin(dp / 2) ** 2 + math.cos(p1) * math.cos(p2) * math.sin(dl / 2) ** 2
    return 2 * R * math.asin(math.sqrt(a))


@api_router.get("/centers")
async def get_centers(lat: float, lng: float, user: dict = Depends(get_current_user)):
    out = []
    for c in SEED_CENTERS:
        clat = lat + c["lat_offset"]
        clng = lng + c["lng_offset"]
        dist = _haversine_km(lat, lng, clat, clng)
        out.append({
            "id": c["id"],
            "name": c["name"],
            "types": c["types"],
            "address": c["address"],
            "phone": c["phone"],
            "hours": c["hours"],
            "latitude": clat,
            "longitude": clng,
            "distance_km": round(dist, 2),
        })
    out.sort(key=lambda x: x["distance_km"])
    return {"centers": out}


# ---------- Level system ----------
def points_needed_for_level(level: int) -> int:
    if level <= 1:
        return 0
    if level <= 30:
        return (level - 1) * 100
    return 3000 + (level - 31) * 200


def level_from_score(score: int) -> int:
    if score < 0:
        return 1
    if score < 3000:
        return score // 100 + 1
    return 31 + (score - 3000) // 200


REWARDS = [
    {"level": 10, "name": "Recycled Cotton Tote Bag", "description": "Ditch single-use plastic with our organic cotton tote.", "emoji": "\U0001F45C"},
    {"level": 20, "name": "Bamboo Water Bottle", "description": "Reusable, biodegradable, and beautiful.", "emoji": "\U0001F38B"},
    {"level": 30, "name": "Organic Cotton Hoodie", "description": "Cozy hoodie with the Eco Sort AI leaf logo.", "emoji": "\U0001F455"},
    {"level": 40, "name": "Wooden Utensil Travel Set", "description": "Skip disposable cutlery on every meal out.", "emoji": "\U0001F962"},
    {"level": 50, "name": "Solar-Powered Charger", "description": "Charge devices with clean sunlight.", "emoji": "\U0001F50B"},
    {"level": 60, "name": "Reusable Straw Set", "description": "Stainless steel straws with a hemp pouch.", "emoji": "\U0001F964"},
    {"level": 70, "name": "Home Compost Bin", "description": "Turn food scraps into rich soil at home.", "emoji": "\U0001FAB4"},
    {"level": 80, "name": "Seed Bomb Kit", "description": "Wildflower seed balls to green up your city.", "emoji": "\U0001F331"},
    {"level": 90, "name": "Beeswax Food Wrap Set", "description": "Replace plastic wrap forever.", "emoji": "\U0001F41D"},
    {"level": 100, "name": "Recycled Journal Set", "description": "Notebooks made from post-consumer paper.", "emoji": "\U0001F4D3"},
]


# ---------- Stats ----------
@api_router.get("/me/stats")
async def me_stats(user: dict = Depends(get_current_user)):
    counts = {k: 0 for k in CATEGORIES.keys()}
    cursor = db.scans.find({"user_id": user["user_id"]}, {"_id": 0, "detections.category": 1})
    total_items = 0
    async for s in cursor:
        for d in s.get("detections", []) or []:
            cat = d.get("category")
            if cat in counts:
                counts[cat] += 1
                total_items += 1
    score = int(user.get("eco_score", 0))
    lvl = level_from_score(score)
    curr_floor = points_needed_for_level(lvl)
    next_floor = points_needed_for_level(lvl + 1)
    span = max(1, next_floor - curr_floor)
    return {
        "eco_score": score,
        "scan_count": user.get("scan_count", 0),
        "total_items": total_items,
        "by_category": counts,
        "level": lvl,
        "next_level": lvl + 1,
        "current_floor": curr_floor,
        "next_floor": next_floor,
        "level_progress": (score - curr_floor) / span,
    }


# ---------- Rewards ----------
@api_router.get("/me/rewards")
async def me_rewards(user: dict = Depends(get_current_user)):
    score = int(user.get("eco_score", 0))
    lvl = level_from_score(score)
    items = []
    for r in REWARDS:
        items.append({
            **r,
            "unlocked": lvl >= r["level"],
            "progress_percent": min(1.0, lvl / r["level"]) if r["level"] > 0 else 1.0,
        })
    return {"level": lvl, "eco_score": score, "rewards": items}


# ---------- Facts ----------
FACTS = [
    "A single plastic bottle can take up to 450 years to decompose in a landfill.",
    "Recycling one aluminum can saves enough energy to power a TV for three hours.",
    "Composting food scraps can reduce household waste by up to 30%.",
    "Batteries contain heavy metals — always drop them at hazardous waste points.",
    "Glass is 100% recyclable and can be recycled endlessly without loss in quality.",
    "About 91% of plastic ever made has not been recycled.",
    "Paper can be recycled 5-7 times before its fibers become too short.",
    "E-waste contains gold, silver, and copper — recycling recovers precious metals.",
]


@api_router.get("/facts")
async def get_facts():
    return {"facts": FACTS}


@api_router.get("/")
async def root():
    return {"message": "Eco Sort AI API"}


# ---------- App wiring ----------
app.include_router(api_router)
app.add_middleware(
    CORSMiddleware,
    allow_credentials=True,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.on_event("startup")
async def startup():
    try:
        await db.users.create_index("email", unique=True)
        await db.users.create_index("user_id", unique=True)
        await db.user_sessions.create_index("session_token", unique=True)
        await db.user_sessions.create_index("user_id")
        await db.scans.create_index([("user_id", 1), ("created_at", -1)])
        await db.files.create_index("path", unique=True)
    except Exception as e:
        logger.warning("Index creation warning: %s", e)
    try:
        await run_in_threadpool(_init_storage_sync)
    except Exception as e:
        logger.warning("Storage init warning: %s", e)


@app.on_event("shutdown")
async def shutdown():
    client.close()
