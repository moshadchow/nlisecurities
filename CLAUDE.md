# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

**NLS Securities** — Financial services website with three distinct services:

| Service | Tech | Dev Port | Entry |
|---------|------|----------|-------|
| Frontend | React 19 + Vite 7 (JSX, no TS) | 5173 | `nls_frontend/` (`npm run dev`) |
| Backend | Django 5.2 + DRF | 8000 | `nls_backend/` (`python manage.py runserver`) |
| Market Data | FastAPI + Selenium scraper | 8080 | `fastapi/main.py` (`uvicorn main:app --host 127.0.0.1 --port 8080`) |

Shared MySQL database `nlsdb` (Django connects as `nls_user`, FastAPI as `root`).

## Architecture

### Three-Tier Architecture

```
nls_securities/
├── nls_frontend/          # React frontend (JSX, not TypeScript)
│   ├── src/
│   │   ├── App.jsx        # Main app with routes
│   │   ├── pages/         # Page components (Home, About, Service, etc.)
│   │   ├── components/    # Reusable UI components
│   │   └── services/      # API service functions (chartService, getApi, postApi)
│   ├── dist/              # Build output
│   └── package.json
│
├── nls_backend/           # Django REST API
│   ├── nls_backend/       # Django project settings
│   │   ├── settings.py    # MySQL config, installed apps
│   │   └── urls.py
│   └── api/
│       ├── views.py       # API endpoints (function-based @api_view)
│       ├── serializers.py # DRF serializers for models
│       ├── models.py      # Django models (About, Services, Events, etc.)
│       ├── admin.py       # Django admin registration
│       └── urls.py        # URL routing
│
└── fastapi/               # Market data scraper/API
    ├── main.py            # FastAPI app with CORS, periodic scraper
    ├── models/
    │   ├── db.py          # MySQL connection and table creation
    │   └── repository.py  # DB save/query operations
    ├── services/
    │   └── dse_service.py # Web scraping functions for DSE/CSE
    ├── utils/
    │   └── parser.py      # HTML/JSON parsing for market data
    └── tests/             # pytest tests
```

### Data Flow

1. **FastAPI Scraper** → Scrapes DSE/CSE websites → Saves to MySQL tables (api_share_prices, api_ticker_price, etc.)
2. **Django Views** → Reads from same MySQL tables → Serves as REST API
3. **Frontend** → Proxy to Django API (`/api`) and FastAPI endpoints (`/ipo_offer`, `/dse_news`, etc.)

## Development Commands

### Frontend (`nls_frontend/`)
```bash
npm run dev      # Start dev server (port 5173)
npm run build    # Build for production (output to dist/)
npm run lint     # Run ESLint
```

### Django Backend (`nls_backend/`)
```bash
python manage.py runserver      # Start dev server (port 8000)
python manage.py migrate        # Run migrations (currently none)
python manage.py collectstatic  # Collect static files to assets/
```

### FastAPI Market Data (`fastapi/`)
```bash
uvicorn main:app --host 127.0.0.1 --port 8080  # Run API
pytest tests/                                   # Run tests
```

> **Important**: Run FastAPI with `--workers 1` or scrapes will duplicate.

## Proxy Configuration (Dev)

Proxy rules in `nls_frontend/vite.config.js`:
- `/api/*` → Django (port 8000) with path rewrite (strips `/api` prefix)
- `/media/*` → Django (port 8000)
- `/ipo_offer`, `/dse_news`, `/cse_news`, `/minutes_index_cse` → FastAPI (port 8080)

## Key Files Reference

| Purpose | File |
|---------|------|
| Django settings | `nls_backend/nls_backend/settings.py` |
| Django URLs | `nls_backend/api/urls.py` |
| Django models | `nls_backend/api/models.py` |
| Django views | `nls_backend/api/views.py` |
| FastAPI app | `fastapi/main.py` |
| FastAPI DB | `fastapi/models/db.py` |
| FastAPI scraper | `fastapi/services/dse_service.py` |
| FastAPI parsers | `fastapi/utils/parser.py` |
| Proxy config | `nls_frontend/vite.config.js` |

## Known Bugs

- `nls_frontend/src/services/chartService.jsx`: Functions `fetchIPO`, `fetchDSENews`, `fetchCSENews`, `fetchSectorWiseSymbol` use double-quoted strings instead of backticks for template literals — API URLs are never interpolated.

## Gotchas

- **Root-level endpoints**: Django endpoints are mounted at root (no `/api/` prefix in `urls.py`), but frontend calls them with `/api/` prefix due to proxy rewrite.
- **Market data read path**: Frontend reads market_info/, minutes_index/, ticker_price/ etc. from Django (which reads FastAPI-scraped tables). FastAPI live endpoints (`/dse_index`, `/latest_share_price`) are scrape triggers, not direct API reads.
- **Secret keys**: `.env`, `.env.production`, `*.pem`, `venv/`, `nlsDB/` are gitignored.
- **No TypeScript**: Frontend is JSX only; no TS, no CI/CD configured.

## Deployment

Per-service deploy docs:
- `nls_frontend/nls_frontend_deployment_process.md`
- `nls_backend/nls_backend_deployment_process.md`
- `fastapi/fastapi_deployment_process.md`

Production: AlmaLinux + Nginx + systemd with SELinux `httpd_can_network_connect`.