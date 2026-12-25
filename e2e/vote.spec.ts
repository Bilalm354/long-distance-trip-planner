import { expect, test, type BrowserContext } from "@playwright/test";
import { setVote, type RoomVote } from "../src/lib/tripVotes";

const DEMO = "/?t=Maya:MAN:underseat,Leo:DUB:underseat,Anna:RIX:underseat";
const ROOM = "abcdefgh23";

/** Stands in for the database, shared by every browser in a test. */
function fakeRooms() {
  let votes: RoomVote[] = [];
  return async (context: BrowserContext) => {
    await context.route("**/api/rooms", (route) =>
      route.fulfill({ status: 201, json: { id: ROOM } })
    );
    await context.route(`**/api/rooms/${ROOM}`, async (route) => {
      if (route.request().method() === "PUT") {
        const { voter, slug, liked } = route.request().postDataJSON();
        votes = setVote(votes, { voter, slug }, liked);
      }
      await route.fulfill({ json: { votes } });
    });
  };
}

test("three people vote from one link until they agree", async ({ browser }) => {
  const connect = fakeRooms();
  const open = async (path: string) => {
    const context = await browser.newContext();
    await connect(context);
    const page = await context.newPage();
    await page.goto(path);
    return page;
  };

  const maya = await open(DEMO);
  await maya.getByRole("button", { name: "Vote together" }).click();
  const vote = maya.getByRole("region", { name: "Where should we meet?" });
  await vote.getByRole("button", { name: "Maya" }).click();
  // Not the top city, so the map has somewhere new to fly.
  const second = vote.getByRole("button", { name: /^Vote for/ }).nth(1);
  const label = (await second.getAttribute("aria-label"))!;
  const city = label.replace("Vote for ", "");
  await second.click();
  await expect(vote.getByText("Waiting for Leo and Anna")).toBeVisible();

  const link = maya.url();
  expect(link).toContain(`room=${ROOM}`);
  for (const name of ["Leo", "Anna"]) {
    const friend = await open(link);
    const theirs = friend.getByRole("region", { name: "Where should we meet?" });
    await expect(theirs.getByText("Maya likes it")).toBeAttached();
    await theirs.getByRole("button", { name, exact: true }).click();
    await theirs.getByRole("button", { name: label }).click();
  }

  // Maya's page catches up by itself, and her map flies there.
  await expect(vote.getByText(`${city} it is.`)).toBeVisible({ timeout: 10_000 });
  await expect(
    maya.getByRole("img", { name: new RegExp(`Map of flights to ${city}`) })
  ).toBeVisible();

  await maya.reload();
  await expect(vote.getByRole("button", { name: "Maya" })).toHaveAttribute(
    "aria-pressed",
    "true"
  );
});

test("changing the trip leaves its vote", async ({ page, context }) => {
  await fakeRooms()(context);
  await page.goto(`${DEMO}&room=${ROOM}`);
  await expect(page.getByRole("heading", { name: "Where should we meet?" })).toBeVisible();
  await page.getByRole("button", { name: "Exit demo" }).click();
  await expect(page.getByRole("button", { name: "Vote together" })).toBeVisible();
  expect(page.url()).not.toContain("room=");
});

test("a site without a database says so", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Vote together" }).click();
  await expect(page.getByText("Voting isn't set up on this site.")).toBeVisible();
});
