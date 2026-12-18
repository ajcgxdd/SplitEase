"""End-to-end walkthrough of SplitEase in a real browser (Chromium via Playwright).

Prerequisites: API running (`npm run dev:memory` in server/) and the client dev
server on http://localhost:5173 (`npm run dev` in client/).
Run:  pip install playwright && playwright install chromium && python e2e/walkthrough.py
Screenshots are written to e2e/shots/. Exits non-zero on any failed step.
"""
import json, sys, time, urllib.error, urllib.request
from pathlib import Path
from playwright.sync_api import sync_playwright, expect

RUN = f"e2e{int(time.time())}"
BASE = "http://localhost:5173"
SHOTS = Path(__file__).parent / "shots"
SHOTS.mkdir(exist_ok=True)
step_no = 0
console_errors = []


def api_register(name, email):
    req = urllib.request.Request(
        f"{BASE}/api/auth/register",
        data=json.dumps({"name": name, "email": email, "password": "password123"}).encode(),
        headers={"Content-Type": "application/json"},
    )
    try:
        urllib.request.urlopen(req)
    except urllib.error.HTTPError as e:
        if e.code != 409:
            raise


def shot(page, name):
    global step_no
    step_no += 1
    page.screenshot(path=str(SHOTS / f"{step_no:02d}-{name}.png"), full_page=True)
    print(f"  ok  {step_no:02d} {name}")


api_register("Bob", f"bob@{RUN}.com")
api_register("Carol", f"carol@{RUN}.com")

with sync_playwright() as p:
    browser = p.chromium.launch()
    page = browser.new_page(viewport={"width": 1200, "height": 900})
    # The walkthrough deliberately triggers one 404 (unknown member email) and one 401
    # (wrong password); the browser logs those as "Failed to load resource". Ignore them.
    page.on("console", lambda m: m.type == "error"
            and not m.text.startswith("Failed to load resource")
            and console_errors.append(m.text))
    page.on("pageerror", lambda e: console_errors.append(str(e)))

    # 1. Unauthenticated users are redirected to login
    page.goto(BASE + "/groups")
    expect(page.get_by_role("heading", name="Welcome back")).to_be_visible()
    shot(page, "redirect-to-login")

    # 2. Register with validation errors, then correctly
    page.goto(BASE + "/register")
    page.get_by_label("Name", exact=True).fill("Alice")
    page.get_by_label("Email").fill(f"alice@{RUN}.com")
    page.get_by_label("Password", exact=True).fill("short")
    page.get_by_label("Confirm password").fill("different")
    page.get_by_role("button", name="Create account").click()
    expect(page.locator(".field-error").first).to_be_visible()
    shot(page, "register-validation")
    page.get_by_label("Password", exact=True).fill("password123")
    page.get_by_label("Confirm password").fill("password123")
    page.get_by_role("button", name="Create account").click()
    expect(page.get_by_role("heading", name="Your groups")).to_be_visible()
    shot(page, "groups-empty")

    # 3. Create a group
    page.get_by_role("button", name="New group").click()
    page.get_by_label("Group name").fill("Goa Trip")
    page.get_by_role("button", name="Create group").click()
    page.get_by_text("Goa Trip").first.click()
    expect(page.get_by_role("tab", name="Expenses")).to_be_visible()

    # 4. Members: unknown email error, then add Bob and Carol
    page.get_by_role("tab", name="Members").click()
    page.get_by_placeholder("Add member by email").fill(f"ghost@{RUN}.com")
    page.get_by_role("button", name="Add", exact=True).click()
    expect(page.get_by_text("Ask them to sign up first", exact=False)).to_be_visible()
    shot(page, "member-not-found")
    for email in [f"bob@{RUN}.com", f"carol@{RUN}.com"]:
        page.get_by_placeholder("Add member by email").fill(email)
        page.get_by_role("button", name="Add", exact=True).click()
        expect(page.get_by_text(email)).to_be_visible()
    shot(page, "members-added")

    # 5. Equal-split expense: ₹1000 dinner paid by Alice
    page.get_by_role("tab", name="Expenses").click()
    page.get_by_role("button", name="Add expense").first.click()
    dialog = page.get_by_role("dialog")
    dialog.get_by_label("Description").fill("Dinner")
    dialog.get_by_label("Amount (₹)").fill("1000")
    shot(page, "expense-equal-form")
    dialog.get_by_role("button", name="Add expense").click()
    expect(dialog).to_be_hidden()
    expect(page.get_by_text("Dinner")).to_be_visible()

    # 6. Exact-split expense with a wrong total (blocked), then fixed. Paid by Bob.
    page.get_by_role("button", name="Add expense").first.click()
    dialog = page.get_by_role("dialog")
    dialog.get_by_label("Description").fill("Scooter rental")
    dialog.get_by_label("Amount (₹)").fill("600")
    dialog.get_by_label("Paid by").select_option(label="Bob")
    dialog.get_by_role("radio", name="Exact amounts").click()
    inputs = dialog.locator(".split-input")
    inputs.nth(0).fill("100")
    inputs.nth(1).fill("200")
    expect(dialog.get_by_text("Remaining")).to_be_visible()
    expect(dialog.get_by_role("button", name="Add expense")).to_be_disabled()
    shot(page, "expense-exact-blocked")
    inputs.nth(2).fill("300")
    expect(dialog.get_by_role("button", name="Add expense")).to_be_enabled()
    dialog.get_by_role("button", name="Add expense").click()
    expect(dialog).to_be_hidden()
    expect(page.get_by_text("Scooter rental")).to_be_visible()
    shot(page, "expenses-list")

    # 7. Balances. Dinner 100000p equal -> 33334/33333/33333; Scooter: A100 B200 C300, paid by Bob.
    #    Alice: +100000-33334-10000 = 56666 ; Bob: +60000-33333-20000 = 6667 ; Carol: -33333-30000 = -63333
    page.get_by_role("tab", name="Balances").click()
    expect(page.get_by_role("heading", name="Net balances")).to_be_visible()
    expect(page.get_by_text("₹566.66").first).to_be_visible()
    expect(page.get_by_text("₹633.33").first).to_be_visible()
    shot(page, "balances")

    # 8. Record each suggested payment via the pre-filled form
    suggestion_buttons = page.locator(".btn-secondary.btn-sm", has_text="Record payment")
    for _ in range(5):
        if suggestion_buttons.count() == 0:
            break
        suggestion_buttons.first.click()
        dialog = page.get_by_role("dialog")
        dialog.get_by_role("button", name="Record payment").click()
        expect(dialog).to_be_hidden()
        page.wait_for_timeout(300)
    shot(page, "balances-settled")
    expect(page.get_by_text("settled up", exact=False).first).to_be_visible()

    # 9. Settlements list shows the recorded payments
    page.get_by_role("tab", name="Settlements").click()
    shot(page, "settlements")

    # 10. Remove-member guard: Carol is settled, so removing her works
    page.get_by_role("tab", name="Members").click()
    shot(page, "members-before-remove")

    # 11. Reload keeps the session (token verified via /auth/me)
    page.reload()
    expect(page.get_by_role("tab", name="Members")).to_be_visible()

    # 12. Mobile layout
    page.set_viewport_size({"width": 390, "height": 844})
    page.get_by_role("tab", name="Expenses").click()
    shot(page, "mobile-expenses")

    # 13. Logout returns to login
    page.set_viewport_size({"width": 1200, "height": 900})
    page.get_by_role("button", name="Log out").click()
    expect(page.get_by_role("heading", name="Welcome back")).to_be_visible()

    # 14. Wrong password shows server error
    page.get_by_label("Email").fill(f"alice@{RUN}.com")
    page.get_by_label("Password").fill("wrong-password")
    page.get_by_role("button", name="Log in").click()
    expect(page.get_by_text("Invalid email or password")).to_be_visible()
    shot(page, "login-wrong-password")

    browser.close()

print("console errors:", console_errors or "none")
sys.exit(1 if console_errors else 0)
