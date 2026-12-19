"""Run separately against the local server with playwright installed."""
from pathlib import Path
from playwright.sync_api import sync_playwright
out=Path("docs/screens")
out.mkdir(parents=True,exist_ok=True)
with sync_playwright() as pw:
    import os
    browser=pw.chromium.launch(executable_path=os.getenv("CF_TEST_CHROME"))
    for width in [1440,390]:
        page=browser.new_page(viewport={"width":width,"height":960},color_scheme="light")
        page.goto("http://127.0.0.1:8766/")
        page.get_by_text("Try a sample project",exact=True).first.wait_for(timeout=7000)
        page.screenshot(path=out/f"home-{width}.png",animations="disabled")
        page.goto("http://127.0.0.1:8766/round3.html?stage=sample")
        page.locator("#demoMode").check()
        page.get_by_text("Compare sources →",exact=True).click(timeout=5000)
        page.get_by_text("2 conflicts",exact=True).wait_for(timeout=5000)
        page.screenshot(path=out/f"compare-{width}.png",animations="disabled")
        assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
        page.close()
    browser.close()
