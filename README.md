# POS Retail — Garage & Spare Parts POS

Standalone Point of Sale, Workshop Job Tickets, Purchasing, and Inventory Management system for auto garages and retail spare parts businesses (English LTR / Arabic RTL, KWD).

## Quick Start

```bash
# Backend
cd backend
python3 -m venv .venv
.venv/bin/pip install -r requirements.txt
.venv/bin/uvicorn app.main:app --reload --port 8091

# Frontend
cd frontend
npm install
npm run dev
```
