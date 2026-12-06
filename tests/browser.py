# Isolated browser smoke test. All authentication and data requests intercepted.
from playwright.sync_api import sync_playwright
from pathlib import Path
import json

with sync_playwright() as engine:
    browser = engine.chromium.launch()
    for width in (375, 1366):
        page = browser.new_page(viewport={"width": width, "height": 850})
        errors = []
        page.on("pageerror", lambda err: errors.append(str(err)))
        page.route("**/config.js",lambda route: route.fulfill(content_type="text/javascript",
            body='const URL_API="https://test.supabase.co",KEY="sb_publishable_123456789012",CONTACT="qa@example.org"'))
        def respond(route):
            data = {"access_token":"test","expires_in":3600} if "/auth/" in route.request.url else {
                "uid":"u","users":{"u":{"name":"QA","role":"d"}},"total":0,"gifts":[],"needs":[]}
            route.fulfill(headers={"Access-Control-Allow-Origin":"*"},content_type="application/json",body=json.dumps(data))
        page.route("https://test.supabase.co/**",respond)
        page.goto("http://localhost:8000/docs/")
        page.locator('[name=email]').fill("qa@example.org")
        page.locator('[name=password]').fill("test-isolated")
        page.locator("form button").click()
        page.locator(".hero").wait_for()
        assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
        page.locator(".hero a").click()
        page.locator("[name=qty]").wait_for()
        page.reload()
        page.locator("[name=qty]").wait_for()
        assert not errors, errors
        page.close()
    browser.close()
