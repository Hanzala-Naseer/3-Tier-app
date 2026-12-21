"""End-to-end browser tests for the deployed Task Management System.

Tests run in order and share one browser session; each test creates/uses records named with the run prefix.
"""
import urllib.error
import urllib.request

import pytest
from selenium.webdriver.common.by import By
from selenium.webdriver.support import expected_conditions as EC
from selenium.webdriver.support.ui import Select, WebDriverWait

TIMEOUT = 15


def wait(driver):
    return WebDriverWait(driver, TIMEOUT)


def open_app(driver, base_url):
    driver.get(base_url + "/")
    wait(driver).until(lambda d: d.find_elements(By.CSS_SELECTOR, "[data-testid=task-list], [data-testid=empty-state]"))


def stat(driver, name):
    return int(driver.find_element(By.CSS_SELECTOR, f"[data-testid=stat-{name}]").text)


def task_item(driver, title):
    xpath = f"//li[@data-testid='task-item'][.//h3[normalize-space()='{title}']]"
    return wait(driver).until(EC.visibility_of_element_located((By.XPATH, xpath)))


def task_absent(driver, title):
    xpath = f"//li[@data-testid='task-item'][.//h3[normalize-space()='{title}']]"
    return wait(driver).until(EC.invisibility_of_element_located((By.XPATH, xpath)))


def fill_form(driver, title, description="", priority=None, status=None):
    t = driver.find_element(By.ID, "title")
    t.clear()
    t.send_keys(title)
    d = driver.find_element(By.ID, "description")
    d.clear()
    d.send_keys(description)
    if priority:
        Select(driver.find_element(By.ID, "priority")).select_by_value(priority)
    if status:
        Select(driver.find_element(By.ID, "status")).select_by_value(status)


def test_01_application_available(base_url):
    with urllib.request.urlopen(base_url + "/", timeout=10) as res:
        assert res.status == 200
    with urllib.request.urlopen(base_url + "/api/tasks/stats", timeout=10) as res:
        assert res.status == 200


def test_02_page_title_and_header(driver, base_url, screenshot):
    open_app(driver, base_url)
    assert "Task Manager" in driver.title
    assert driver.find_element(By.TAG_NAME, "h1").text == "Task Manager"
    screenshot("home")


def test_03_create_task(driver, base_url, prefix, screenshot):
    open_app(driver, base_url)
    total_before = stat(driver, "total")
    fill_form(driver, f"{prefix} Write project report", "Selenium created this task", priority="high")
    screenshot("form_filled")
    driver.find_element(By.ID, "submit-task").click()
    item = task_item(driver, f"{prefix} Write project report")
    wait(driver).until(lambda d: stat(d, "total") == total_before + 1)
    assert "high" in item.text.lower()
    screenshot("created")


def test_04_task_listed_with_details(driver, base_url, prefix):
    open_app(driver, base_url)
    item = task_item(driver, f"{prefix} Write project report")
    assert "Selenium created this task" in item.text
    assert item.find_element(By.CSS_SELECTOR, "[data-testid=task-status]").text.lower() == "pending"
    assert "Created" in item.text and "Updated" in item.text


def test_05_edit_task(driver, base_url, prefix, screenshot):
    open_app(driver, base_url)
    item = task_item(driver, f"{prefix} Write project report")
    item.find_element(By.CSS_SELECTOR, ".edit-btn").click()
    wait(driver).until(EC.text_to_be_present_in_element((By.ID, "submit-task"), "Save changes"))
    fill_form(driver, f"{prefix} Write final project report", "Edited by Selenium", priority="medium")
    driver.find_element(By.ID, "submit-task").click()
    edited = task_item(driver, f"{prefix} Write final project report")
    assert "Edited by Selenium" in edited.text
    assert "medium" in edited.text.lower()
    screenshot("edited")


def test_06_complete_task(driver, base_url, prefix, screenshot):
    open_app(driver, base_url)
    completed_before = stat(driver, "completed")
    item = task_item(driver, f"{prefix} Write final project report")
    item.find_element(By.CSS_SELECTOR, "input.toggle").click()
    wait(driver).until(lambda d: stat(d, "completed") == completed_before + 1)
    item = task_item(driver, f"{prefix} Write final project report")
    assert item.find_element(By.CSS_SELECTOR, "[data-testid=task-status]").text.lower() == "completed"
    assert "done" in item.get_attribute("class")
    screenshot("completed")


def test_07_filter_tasks(driver, base_url, prefix, screenshot):
    open_app(driver, base_url)
    fill_form(driver, f"{prefix} Pending filter check", priority="low")
    driver.find_element(By.ID, "submit-task").click()
    task_item(driver, f"{prefix} Pending filter check")

    driver.find_element(By.ID, "filter-completed").click()
    task_item(driver, f"{prefix} Write final project report")
    task_absent(driver, f"{prefix} Pending filter check")
    screenshot("filter_completed")

    driver.find_element(By.ID, "filter-pending").click()
    task_item(driver, f"{prefix} Pending filter check")
    task_absent(driver, f"{prefix} Write final project report")
    screenshot("filter_pending")

    driver.find_element(By.ID, "filter-all").click()
    task_item(driver, f"{prefix} Write final project report")
    task_item(driver, f"{prefix} Pending filter check")


def test_08_delete_task(driver, base_url, prefix, screenshot):
    open_app(driver, base_url)
    total_before = stat(driver, "total")
    item = task_item(driver, f"{prefix} Pending filter check")
    item.find_element(By.CSS_SELECTOR, ".delete-btn").click()
    wait(driver).until(EC.alert_is_present()).accept()
    task_absent(driver, f"{prefix} Pending filter check")
    wait(driver).until(lambda d: stat(d, "total") == total_before - 1)
    screenshot("deleted")


def test_09_required_field_validation(driver, base_url, screenshot):
    open_app(driver, base_url)
    total_before = stat(driver, "total")
    fill_form(driver, "")
    driver.find_element(By.ID, "submit-task").click()
    err = wait(driver).until(EC.visibility_of_element_located((By.CSS_SELECTOR, "[data-testid=title-error]")))
    assert err.text == "Title is required"
    assert stat(driver, "total") == total_before
    screenshot("required_error")


@pytest.mark.parametrize("title,description,expected", [
    ("ab", "", "Title must be between 3 and 100 characters"),
    ("Valid title", "x" * 501, "Description must be at most 500 characters"),
])
def test_10_invalid_input_handling(driver, base_url, screenshot, title, description, expected):
    open_app(driver, base_url)
    fill_form(driver, title, description)
    driver.find_element(By.ID, "submit-task").click()
    errors = wait(driver).until(lambda d: d.find_elements(By.CSS_SELECTOR, ".field-error"))
    assert expected in [e.text for e in errors]
    screenshot("invalid_input")


def test_11_server_side_validation_via_api(base_url):
    """The API must reject invalid data even if the browser validation is bypassed."""
    req = urllib.request.Request(base_url + "/api/tasks", data=b'{"title":"Valid","priority":"urgent"}',
                                 method="POST", headers={"Content-Type": "application/json"})
    with pytest.raises(urllib.error.HTTPError) as exc:
        urllib.request.urlopen(req, timeout=10)
    assert exc.value.code == 400
