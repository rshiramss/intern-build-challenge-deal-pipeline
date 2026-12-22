import { expect, test, type Page } from "@playwright/test";

test.describe("flows", () => {
  test.beforeEach(async ({ page }) => {
    await page.goto("/");
    await page.getByRole("button", { name: "Reset demo data" }).click();
    await page.getByRole("button", { name: "Erase and reset" }).click();
    await expect(page.getByRole("button", { name: "Reset demo data" })).toBeVisible();
  });

  test("Daniel sees his day, works a deal, and it survives a refresh", async ({ page }) => {
    await expect(page.getByRole("heading", { level: 1 })).toContainText("4 deals are overdue");

    await page.getByRole("link", { name: "2765 Walnut Dr", exact: true }).click();
    const drawer = page.getByRole("dialog", { name: "2765 Walnut Dr" });
    await expect(drawer.getByText("Follow Up 2d overdue")).toBeVisible();

    await drawer.getByLabel("What happened", { exact: true }).fill("Seller wants $145,000");
    await drawer.getByRole("button", { name: "Add to timeline" }).click();
    await expect(
      drawer.getByRole("listitem").filter({ hasText: "Seller wants $145,000" }),
    ).toBeVisible();

    await drawer.getByLabel("Action").selectOption("Call Seller");
    await drawer.getByLabel("Due").fill(getDateInDays(7));
    await drawer.getByRole("button", { name: "Save next step" }).click();
    await expect(drawer.getByText("Follow Up 2d overdue")).toBeHidden();

    await drawer.getByRole("button", { name: "Move to Negotiating" }).click();
    await drawer.getByLabel("What happened?").fill("Countered at $145,000");
    await drawer.getByRole("button", { name: "Move to Negotiating" }).last().click();
    await expect(drawer.getByRole("heading", { name: "Negotiating, since today" })).toBeVisible();

    await page.reload();
    await expect(drawer.getByText("Offer Sent to Negotiating")).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(drawer).toBeHidden();
    await expect(page.getByRole("heading", { level: 1 })).toContainText("3 deals are overdue");
  });

  test("losing a deal needs a reason, and the closing-date rule keeps what was typed", async ({
    page,
  }) => {
    await page.goto("/?deal=P003");
    const drawer = page.getByRole("dialog");
    await drawer.getByRole("button", { name: "Mark dead" }).click();
    await drawer.getByRole("button", { name: "Mark dead" }).last().click();
    await expect(drawer.getByRole("heading", { name: /^Negotiating/ })).toBeVisible();

    await drawer.getByRole("button", { name: "Move to Under Contract" }).click();
    await drawer.getByLabel("Effective date (both sides signed)").fill("2020-02-01");
    await drawer.getByLabel("Target closing date").fill("2020-01-01");
    await drawer.getByRole("button", { name: "Move to Under Contract" }).last().click();
    await expect(drawer.getByRole("alert")).toContainText("can't be before the effective date");
    await expect(drawer.getByLabel("Target closing date")).toHaveValue("2020-01-01");
  });

  test("a stale tab can't undo a newer offer, and logging keeps unsaved numbers", async ({
    page,
    context,
  }) => {
    await page.goto("/?deal=P003");
    const daniel = page.getByRole("dialog");
    await daniel.getByText("Edit numbers").click();
    await daniel.getByLabel("ARV estimate ($)").fill("450000");

    const priyaPage = await context.newPage();
    await priyaPage.goto("/manager?deal=P003");
    const priya = priyaPage.getByRole("dialog");
    await priya.getByText("Edit numbers").click();
    await priya.getByLabel("Offer ($)").fill("250000");
    await priya.getByRole("button", { name: "Save numbers" }).click();
    await expect(priya.getByText("Offer $245,000 → $250,000")).toBeVisible();

    await daniel.getByRole("button", { name: "Save numbers" }).click();
    await expect(daniel.getByRole("alert")).toContainText("changed while you had it open");
    await expect(daniel.getByLabel("Offer ($)")).toHaveValue("250000");

    await daniel.getByLabel("What happened", { exact: true }).fill("Quick call");
    await daniel.getByRole("button", { name: "Add to timeline" }).click();
    await expect(daniel.getByRole("listitem").filter({ hasText: "Quick call" })).toBeVisible();
    await expect(daniel.getByLabel("ARV estimate ($)")).toHaveValue("450000");

    await daniel.getByRole("button", { name: "Save numbers" }).click();
    await expect(daniel.getByText("ARV estimate $449,000 → $450,000")).toBeVisible();
  });

  test("Priya sees everyone's deals and one deal's history", async ({ page }) => {
    await page.getByRole("link", { name: /Priya/ }).click();
    await expect(page.getByRole("heading", { level: 1 })).toContainText("deals need attention");
    const table = page.getByRole("table").last();
    await expect(table.getByRole("row", { name: /923 Birch Ave.*Marco/ })).toBeVisible();

    await table.getByRole("link", { name: "5139 Elm St" }).click();
    await expect(page.getByRole("dialog").getByText("Greg countered at $270,000")).toBeVisible();
  });

  test("Daniel can't open another agent's deal by URL", async ({ page }) => {
    await page.goto("/?deal=P029");
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    await expect(page.getByRole("dialog")).toBeHidden();
  });
});

for (const path of ["/", "/?view=board", "/?deal=P009", "/manager", "/manager?deal=P009"]) {
  test(`${path} never scrolls sideways`, async ({ page }) => {
    for (const width of [320, 390, 768, 1024, 1440]) {
      await page.setViewportSize({ width, height: 844 });
      await page.goto(path);
      expect(await getSidewaysOverflow(page), `at ${width}px`).toBeLessThanOrEqual(0);
    }
  });
}

function getSidewaysOverflow(page: Page): Promise<number> {
  return page.evaluate(() => {
    const roots = [document.documentElement, ...document.querySelectorAll("dialog")];
    return Math.max(...roots.map((root) => root.scrollWidth - root.clientWidth));
  });
}

function getDateInDays(days: number): string {
  return new Date(Date.now() + days * 86_400_000).toISOString().slice(0, 10);
}
