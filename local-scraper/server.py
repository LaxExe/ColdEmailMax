#!/usr/bin/env python3
"""
Local Flask server wrapping joeyism/linkedin_scraper (v3+ Playwright).
Runs on http://127.0.0.1:8787 so the Cold Email Builder (GitHub Pages or local dev)
can auto-fill recipient name, most recent employer, role, and role description.

Usage:
    python server.py
"""
import asyncio
import os
import threading
from pathlib import Path
from typing import Any, Dict, Optional

from flask import Flask, jsonify, request
from flask_cors import CORS
from linkedin_scraper import BrowserManager, CompanyScraper, PersonScraper

BASE_DIR = Path(__file__).resolve().parent
SESSION_PATH = Path(
    os.environ.get("LINKEDIN_SESSION_PATH", str(BASE_DIR / "linkedin_session.json"))
)
HOST = os.environ.get("SCRAPER_HOST", "127.0.0.1")
PORT = int(os.environ.get("SCRAPER_PORT", "8787"))
HEADLESS = os.environ.get("SCRAPER_HEADLESS", "true").lower() not in ("0", "false", "no")

app = Flask(__name__)
CORS(app, resources={r"/*": {"origins": "*"}})

_scrape_lock = threading.Lock()


@app.after_request
def add_private_network_header(response):
    """Allow HTTPS pages (e.g. GitHub Pages) to reach local 127.0.0.1 in Chromium browsers."""
    response.headers["Access-Control-Allow-Private-Network"] = "true"
    return response


def _normalize_linkedin_url(raw: str) -> Optional[str]:
    url = (raw or "").strip()
    if not url:
        return None
    if not url.startswith(("http://", "https://")):
        url = f"https://{url}"
    if "linkedin.com/in/" not in url.lower():
        return None
    return url


def _normalize_website_url(raw: Optional[str]) -> str:
    url = (raw or "").strip()
    if not url:
        return ""
    if not url.startswith(("http://", "https://")):
        url = f"https://{url}"
    return url


async def _scrape_person(profile_url: str) -> Dict[str, Any]:
    async with BrowserManager(headless=HEADLESS) as browser:
        await browser.load_session(str(SESSION_PATH))
        scraper = PersonScraper(browser.page)
        person = await scraper.scrape(profile_url)

        recent_exp = person.experiences[0] if person.experiences else None
        company_linkedin_url = (
            (recent_exp.linkedin_url or "").strip() if recent_exp else ""
        )
        company_name = (
            (recent_exp.institution_name or "").strip() if recent_exp else ""
        )
        company_website = ""
        company_about = ""

        if company_linkedin_url and "linkedin.com/company/" in company_linkedin_url.lower():
            try:
                company_scraper = CompanyScraper(browser.page)
                company = await company_scraper.scrape(company_linkedin_url)
                company_website = _normalize_website_url(company.website)
                company_about = " ".join((company.about_us or "").split())
                if not company_name and company.name:
                    company_name = company.name.strip()
            except Exception:
                # Don't fail the whole lookup if the company page scrape fails
                pass

    return {
        "ok": True,
        "linkedinUrl": profile_url,
        "name": (person.name or "").strip(),
        "company": company_name,
        "companyUrl": company_website,
        "companyAbout": company_about,
        "companyLinkedinUrl": company_linkedin_url,
        "role": (recent_exp.position_title or "").strip() if recent_exp else "",
        "description": (recent_exp.description or "").strip() if recent_exp else "",
        "location": (person.location or "").strip(),
        "about": (person.about or "").strip(),
    }


@app.get("/health")
def health():
    return jsonify(
        {
            "ok": True,
            "sessionFound": SESSION_PATH.exists(),
            "sessionPath": str(SESSION_PATH),
        }
    )


@app.post("/scrape")
def scrape():
    payload = request.get_json(silent=True) or {}
    profile_url = _normalize_linkedin_url(payload.get("url", ""))
    if not profile_url:
        return (
            jsonify(
                {
                    "ok": False,
                    "error": "Provide a valid LinkedIn profile URL (linkedin.com/in/...).",
                }
            ),
            400,
        )

    if not SESSION_PATH.exists():
        return (
            jsonify(
                {
                    "ok": False,
                    "error": "linkedin_session.json not found. Run `python create_session.py` first.",
                }
            ),
            400,
        )

    with _scrape_lock:
        try:
            data = asyncio.run(_scrape_person(profile_url))
            return jsonify(data)
        except Exception as exc:
            return (
                jsonify(
                    {
                        "ok": False,
                        "error": f"Scrape failed: {exc}",
                    }
                ),
                500,
            )


if __name__ == "__main__":
    print(f"Local LinkedIn scraper listening on http://{HOST}:{PORT}")
    print(f"Session file: {SESSION_PATH} ({'found' if SESSION_PATH.exists() else 'missing'})")
    app.run(host=HOST, port=PORT, debug=False, threaded=True)
