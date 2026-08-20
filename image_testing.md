## Image Integration Testing Rules

- Always use base64-encoded JPEG/PNG/WEBP images.
- Do not upload blank or solid-color images. Must contain real visual features.
- If PNG/JPEG conversion changes format, re-detect the MIME.
- If animated, extract first frame only.
- Resize very large images before upload.
