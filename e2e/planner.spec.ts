import { expect, test } from "@playwright/test";
import { DESTINATIONS } from "../src/data/destinations";

const DEMO = "/?t=Maya:MAN:underseat,Leo:DUB:underseat,Anna:RIX:underseat";

test("the demo trip loads three friends and can be undone", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toContainText("Two homes");

  await page.getByRole("button", { name: "Try a demo trip" }).click();
  await expect(page.getByRole("heading", { level: 1 })).toContainText("Three homes");
  await expect(page.getByText("Maya (MAN) + Leo (DUB) + Anna (RIX)").first()).toBeVisible();

  await page.getByRole("button", { name: "Exit demo" }).click();
  await expect(page.getByRole("heading", { level: 1 })).toContainText("Two homes");
});

test("a trip can be planned, saved and found again after a reload", async ({ page }) => {
  await page.goto("/");
  await page.locator("#hero-plan-btn").click();
  const trip = page.getByRole("dialog", { name: /trip planning workbench/ });
  const city = await trip.getByRole("heading", { level: 2 }).innerText();
  await trip.locator("#drawer-save-trip-btn").click();
  await expect(trip.locator("#drawer-save-trip-btn")).toHaveText("Saved");
  await trip.getByRole("button", { name: "Close trip workbench" }).click();
  await expect(trip).toBeHidden();

  await page.reload();
  await expect(page.locator("#open-trip-board-btn")).toContainText("1");
  await page.locator("#open-trip-board-btn").click();
  await expect(page.getByRole("dialog")).toContainText(city.split(",")[0]);
});

test("How it works leads to the demo trip", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("link", { name: "How it works" }).first().click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("How TwoWay picks a city");
  await page.getByRole("link", { name: "Try a demo trip" }).click();
  await expect(page.getByRole("heading", { level: 1 })).toContainText("Three homes");
});

test("a shared link previews its city, price and map", async ({ request }) => {
  // Chat apps read the first HTML only, so ask the way WhatsApp does.
  const html = await (
    await request.get(`${DEMO}&dest=alicante`, {
      headers: { "User-Agent": "WhatsApp/2.23.20.0" },
    })
  ).text();
  const head = html.slice(0, html.indexOf("</head>")).replaceAll("&amp;", "&");
  expect(head).toMatch(/property="og:title" content="Meet in Alicante for about £\d/);

  const imageUrl = head.match(/property="og:image" content="([^"]+)"/)![1];
  const { pathname, search } = new URL(imageUrl);
  const image = await request.get(pathname + search);
  expect(image.headers()["content-type"]).toBe("image/png");
  // WhatsApp ignores large images.
  expect((await image.body()).length).toBeLessThan(300_000);
});

test("no page scrolls sideways", async ({ page }) => {
  for (const path of ["/", DEMO, "/how-it-works"]) {
    await page.goto(path);
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - window.innerWidth
    );
    expect(overflow, path).toBeLessThanOrEqual(0);
  }
});

test("the map shows the real total once every flight has a recent fare", async ({ page }) => {
  await page.route("**/api/saved-fares?*", async (route) => {
    const month = new URL(route.request().url()).searchParams.get("month")!;
    // Every weekend and city, so the test holds whatever ranks first today.
    const airports = [...new Set(DESTINATIONS.flatMap((d) => d.airportCodes))];
    const fares = [];
    for (let day = 1; day <= 31; day++) {
      const depart = new Date(`${month}-01T00:00:00Z`);
      depart.setUTCDate(day);
      if (depart.getUTCDay() !== 5) continue;
      const ret = new Date(depart);
      ret.setUTCDate(day + 3);
      for (const originCode of ["MAN", "DUB", "RIX"]) {
        for (const destAirportCode of airports) {
          fares.push({
            originCode,
            destAirportCode,
            departDate: depart.toISOString().slice(0, 10),
            returnDate: ret.toISOString().slice(0, 10),
            priceGbp: 100,
            seenAtIso: new Date(Date.now() - 2 * 86_400_000).toISOString(),
          });
        }
      }
    }
    await route.fulfill({ json: { fares } });
  });
  await page.goto(DEMO);
  await expect(page.getByText("real fares + est. hotel")).toBeVisible();
  // The name tags on the map must tell the same story as the total.
  await expect(page.getByText("RIX £100").first()).toBeVisible();
  await expect(page.getByText(/Fares seen 2 days ago\. Our estimate was £\d/)).toBeVisible();
});
