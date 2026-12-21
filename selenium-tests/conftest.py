"""Shared fixtures for the Selenium end-to-end tests (headless Chrome)."""
import json
import os
import time
import urllib.request

import pytest
from selenium import webdriver
from selenium.webdriver.chrome.options import Options

BASE_URL = os.environ.get("BASE_URL", "http://localhost").rstrip("/")
SCREENSHOT_DIR = os.environ.get("SCREENSHOT_DIR", "reports/selenium-screenshots")
# Every record created by the suite carries this prefix so it is identifiable and can be cleaned up.
RUN_PREFIX = f"SEL-{int(time.time())}"


def api(method, path, body=None):
    data = json.dumps(body).encode() if body is not None else None
    req = urllib.request.Request(f"{BASE_URL}/api{path}", data=data, method=method,
                                 headers={"Content-Type": "application/json"})
    with urllib.request.urlopen(req, timeout=10) as res:
        raw = res.read()
        return res.status, (json.loads(raw) if raw else None)


@pytest.fixture(scope="session")
def base_url():
    return BASE_URL


@pytest.fixture(scope="session")
def prefix():
    return RUN_PREFIX


@pytest.fixture(scope="session")
def driver():
    opts = Options()
    opts.add_argument("--headless=new")
    opts.add_argument("--no-sandbox")
    opts.add_argument("--disable-dev-shm-usage")
    opts.add_argument("--window-size=1920,1080")
    drv = webdriver.Chrome(options=opts)
    drv.implicitly_wait(0)
    yield drv
    drv.quit()


@pytest.fixture(scope="session", autouse=True)
def cleanup_test_records():
    """Delete every task created by this run (identified by RUN_PREFIX) after the session."""
    yield
    try:
        _, tasks = api("GET", "/tasks")
        for task in tasks:
            if task["title"].startswith(RUN_PREFIX):
                api("DELETE", f"/tasks/{task['_id']}")
    except Exception as exc:  # cleanup must never hide real test results
        print(f"cleanup warning: {exc}")


@pytest.fixture
def screenshot(driver, request):
    os.makedirs(SCREENSHOT_DIR, exist_ok=True)
    counter = {"n": 0}

    def take(label):
        counter["n"] += 1
        name = f"{request.node.name}_{counter['n']:02d}_{label}.png"
        driver.save_screenshot(os.path.join(SCREENSHOT_DIR, name))

    return take


@pytest.hookimpl(hookwrapper=True)
def pytest_runtest_makereport(item, call):
    outcome = yield
    rep = outcome.get_result()
    if rep.when == "call" and rep.failed and "driver" in item.fixturenames:
        os.makedirs(SCREENSHOT_DIR, exist_ok=True)
        item.funcargs["driver"].save_screenshot(os.path.join(SCREENSHOT_DIR, f"FAILED_{item.name}.png"))
