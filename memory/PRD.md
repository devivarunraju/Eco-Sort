# Eco Sort AI — PRD

## Vision
Make correct waste segregation as easy as taking a picture.

## MVP Scope + Iteration 2 (delivered)
1. Auth (Google via Emergent + Email/Password with bcrypt, 7-day session tokens)
2. AI Scanner (camera + gallery upload) → Gemini 3 Flash vision analysis
3. Scan Results with color-coded bounding boxes tap-to-reveal
4. History (chronological, delete)
5. Nearby Disposal Centers (8 curated + distance)
6. AI Assistant (Gemini chat)
7. **NEW — Flat Eco Score: +10 pts per scan** (no per-detection bonus)
8. **NEW — Level system**: L1-L30 need 100 pts each, L31+ need 200 pts each
9. **NEW — Rewards tab**: 10 eco-friendly rewards unlocked every 10 levels (tote bag, bamboo bottle, hoodie, wooden utensils, solar charger, reusable straws, compost bin, seed bombs, beeswax wraps, recycled journals)
10. **NEW — Dark + Light mode** with Profile toggle, preference persisted per device
11. **NEW — App logo & tagline** — provided logo image + "Sort Smarter. Dispose Better."

## Waste Categories
- Biodegradable — #6E8C6A
- Plastic — #667F91
- Recyclable — #C17D5B
- Toxic / Hazardous — #AD5D54

## Level Formula
- `level(score)` = `score // 100 + 1` if score < 3000, else `31 + (score - 3000) // 200`
- Reaching level 10 → tote bag; 20 → bamboo bottle; 30 → hoodie; etc.

## Tech Stack
- Backend: FastAPI + MongoDB (motor)
- Frontend: Expo Router SDK 54, React Native, expo-camera, expo-image-picker, expo-location
- AI: emergentintegrations `LlmChat` with `gemini-3-flash-preview`
- Storage: Emergent Managed Object Storage
- Theming: custom ThemeProvider + useThemeColors hook, persisted via expo-secure-store / localStorage

## Endpoints
- Auth: POST /api/auth/signup, /login, /session, /logout; GET /api/auth/me
- Upload: POST /api/upload, GET /api/files/{path}?token=…
- Scans: POST/GET/DELETE /api/scans[/{id}]
- Assistant: POST /api/assistant, GET /api/assistant/history
- Centers: GET /api/centers?lat=&lng=
- Stats: GET /api/me/stats (includes level, next_level, current_floor, next_floor, level_progress)
- **NEW — Rewards: GET /api/me/rewards** (10 items, unlocked flag, progress_percent)
- Facts: GET /api/facts

## Business enhancement
Real eco-friendly rewards tied to leveling turn the app from a one-off utility into a habit engine that ships branded, sustainable merchandise to top users — reinforcing brand advocacy in the real world.
