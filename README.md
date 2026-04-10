# FiverrRank — Gig Rank Tracker

Full-stack Fiverr rank tracker. React frontend + Flask API + Playwright scraper.

```
fiverr-rank-tracker/
├── backend/
│   ├── scraper.py       ← Playwright stealth scraper (core logic)
│   ├── server.py        ← Flask REST API + SSE streaming
│   └── requirements.txt
├── frontend/
│   ├── src/
│   │   ├── App.jsx      ← Complete multi-page React app
│   │   ├── api.js       ← All API calls to backend
│   │   ├── index.css    ← Global styles + animations
│   │   └── main.jsx     ← Entry point
│   ├── index.html
│   ├── package.json
│   └── vite.config.js   ← Proxy /api → localhost:5000
└── README.md
```

---

## Setup

### Backend (Python)

```bash
cd backend

pip install -r requirements.txt
playwright install chromium

python server.py
# Runs on http://localhost:5000
```

### Frontend (React)

```bash
cd frontend

npm install
npm run dev
# Runs on http://localhost:3000
```

Open **http://localhost:3000**

---

## How It Works

1. React frontend sends POST `/api/scan` with keyword + gig URL
2. Flask starts a background thread running Playwright
3. Logs stream in real-time via SSE (`/api/stream/<id>`)
4. If CAPTCHA appears → user clicks "CAPTCHA Solved" in UI → POST `/api/captcha/<id>` → scan resumes
5. Result returned in final SSE event

---

## API Endpoints

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/health` | Check server + scraper status |
| POST | `/api/scan` | Start a new scan |
| GET | `/api/stream/<id>` | SSE live log stream |
| POST | `/api/captcha/<id>` | Signal CAPTCHA solved |
| GET | `/api/status/<id>` | Get scan result |

### POST /api/scan body
```json
{
  "keyword": "website development react",
  "gig_url": "https://www.fiverr.com/username/gig-title",
  "max_pages": 10
}
```

---

## Config (backend/scraper.py)

```python
HEADLESS     = False   # False = visible browser (required for Fiverr)
PAGE_TIMEOUT = 60_000  # 60 second timeout per page
SLOW_MO      = 80      # ms delay between actions
```

---

## Troubleshooting

**"It needs a human touch"** — Fiverr CAPTCHA. HEADLESS must be False.

**No gigs extracted** — Check `debug_page.html` saved in backend folder.

**Backend offline** — Make sure `python server.py` is running first.

**playwright-stealth not found** — `pip install playwright-stealth`
