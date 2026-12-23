#!/usr/bin/env python3
"""
Create a local linkedin_session.json file by logging into LinkedIn manually
in a visible Chromium window.

Usage:
    python create_session.py
"""
import asyncio
from pathlib import Path
from linkedin_scraper import BrowserManager, wait_for_manual_login

SESSION_PATH = Path(__file__).resolve().parent / "linkedin_session.json"


async def main() -> None:
    print("Opening LinkedIn login page in Chromium...")
    print("Log in manually (including any 2FA/CAPTCHA) and wait for your feed to load.")
    async with BrowserManager(headless=False) as browser:
        await browser.page.goto("https://www.linkedin.com/login")
        await wait_for_manual_login(browser.page, timeout=300000)
        await browser.save_session(str(SESSION_PATH))
    print(f"Saved session to {SESSION_PATH}")


if __name__ == "__main__":
    asyncio.run(main())
