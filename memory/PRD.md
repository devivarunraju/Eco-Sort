# Eco Sort AI — PRD

## Vision
Make correct waste segregation as easy as taking a picture. Users snap a photo, AI identifies waste, classifies it, highlights it with color-coded bounding boxes, and provides disposal guidance + facts.

## Personas
- Households, students, apartment communities, environment-conscious individuals.

## MVP Scope (delivered)
1. Auth (Google via Emergent + Email/Password with bcrypt, 7-day session tokens)
2. AI Scanner (camera + gallery upload) → Gemini 3 Flash vision analysis
3. Scan Results with absolute-positioned bounding boxes color-coded by waste category
4. History (chronological list, tap to reopen, delete)
5. Nearby Disposal Centers (curated seed data with distance from user location)
6. AI Assistant (Gemini chat with persistent history per session)
7. Eco Score gamification (points per detection + variety bonus), level, achievements
8. Profile screen with stats + logout

## Waste Categories (colors bound to design tokens)
- Biodegradable — #6E8C6A
- Plastic — #667F91
- Recyclable — #C17D5B
- Toxic / Hazardous — #AD5D54

## Tech Stack
- Backend: FastAPI + MongoDB (motor)
- Frontend: Expo Router SDK 54, React Native, expo-camera, expo-image-picker, expo-location, react-native-maps, expo-blur
- AI: emergentintegrations `LlmChat` with `gemini-3-flash-preview` (vision + chat)
- Auth: Emergent Google Auth + custom email/password
- Storage: Emergent Managed Object Storage (images via backend proxy)

## Key Endpoints
- Auth: POST /api/auth/signup, /login, /session, /logout; GET /api/auth/me
- Upload: POST /api/upload (multipart), GET /api/files/{path}?token=…
- Scans: POST /api/scans, GET /api/scans, GET /api/scans/{id}, DELETE /api/scans/{id}
- Assistant: POST /api/assistant, GET /api/assistant/history?session_id=…
- Centers: GET /api/centers?lat=&lng=
- Stats: GET /api/me/stats
- Facts: GET /api/facts

## Business enhancement
Eco Score + progressive achievements (First Scan, 5 Scans, 10 Scans, Eco Hero) drive retention and habit formation, turning single-use utility into a daily engagement loop.

## Next Steps (post-MVP)
- Community challenges & leaderboards
- Municipal integration + pickup requests
- Multilingual support (Hindi, Telugu, Tamil…)
- Voice assistant
