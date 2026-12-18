# Plant Doctor

An animated Next.js web app that identifies a plant from a leaf photo and tells you whether it has a disease. If it does, it shows the disease name, symptoms, likely cause, treatment and prevention. Images are analysed by a vision-capable model on the **NVIDIA API** (build.nvidia.com).

## Features
- Upload a photo (click or drag and drop) or take one with your device camera
- Photos are resized in the browser before upload, so analysis is fast
- Animated UI: drawn leaf veins, scanning beam, animated verdict stamp and confidence meter (Framer Motion)
- Your API key stays on the server inside a Next.js route handler and is never sent to the browser
- Handles non-plant photos, healthy plants, and errors with clear messages
- Responsive, keyboard-friendly, respects reduced-motion settings

## Setup
Requires Node.js 18.17 or newer.

```bash
npm install
cp .env.example .env.local      # then edit .env.local
npm run dev
```

Open http://localhost:3000.

### Environment variables
| Variable | Required | Description |
|---|---|---|
| `NVIDIA_API_KEY` | yes | Key from https://build.nvidia.com (starts with `nvapi-`) |
| `NVIDIA_MODEL` | no | Any vision chat model that supports image input. Default: `meta/llama-3.2-90b-vision-instruct` |

## Project structure
```
app/
  layout.js            fonts and metadata
  page.js              upload, drag and drop, camera, loading and result states
  globals.css          styling and animations
  api/analyze/route.js server-side call to the NVIDIA chat completions API
components/
  CameraModal.js       live camera capture (getUserMedia)
  Result.js            animated diagnosis view
```

## How it works
1. The browser shrinks the image (max 896 px, JPEG) and POSTs it as a base64 data URL to `/api/analyze`.
2. The route calls `https://integrate.api.nvidia.com/v1/chat/completions` with the image and a prompt that asks for a strict JSON diagnosis.
3. The JSON is parsed and rendered in the UI.

## Troubleshooting
- **Camera won't open**: browsers only allow the camera on `https://` or `localhost`. Allow permission, or use Upload instead.
- **NVIDIA API error 4xx**: check your key, and that the model name exists and supports images.
- **Image too large errors**: lower `max` in `compress()` in `app/page.js`.
- **Vercel deploys**: add the same env vars in project settings.

## Disclaimer
Results are an AI estimate from a single photo, not a professional diagnosis. For valuable crops, confirm with a local agricultural extension service.
