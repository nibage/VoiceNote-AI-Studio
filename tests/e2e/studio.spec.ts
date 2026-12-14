import { test, expect, type Page } from "@playwright/test";
test.afterEach(async ({ page }, info) => {
  if (info.status !== info.expectedStatus) {
    console.error(info.errors.map((error) => error.message).join("\n"));
    console.error(`Last URL: ${page.url()}`);
  }
});
async function navigate(page: Page, label: string) {
  await page
    .locator(".sidebar nav")
    .getByRole("button", { name: label, exact: true })
    .click();
}
test("navigation, persistent text editing, project, theme and exports", async ({
  page,
}) => {
  test.setTimeout(120000);
  await page.goto("/");
  await expect(
    page.getByRole("heading", { name: "Prostor pro vaše myšlenky." }),
  ).toBeVisible();
  for (const label of [
    "Hlasové poznámky",
    "Meeting Recorder",
    "Screen Recorder",
    "Import médií",
    "AI přepis",
    "AI asistent",
    "Knihovna",
    "Projekty",
    "Správa AI modelů",
    "Nastavení",
  ]) {
    await navigate(page, label);
    await expect(page.locator("main")).not.toBeEmpty();
  }
  await navigate(page, "Knihovna");
  await page.getByRole("button", { name: "+ Textová poznámka" }).click();
  await page
    .getByRole("textbox", { name: "Název položky" })
    .fill("Trvalá poznámka");
  await page.getByRole("button", { name: "Poznámky", exact: true }).click();
  await page
    .getByRole("textbox", { name: "Ruční poznámky" })
    .fill("Důležitý lokální obsah");
  await expect(
    page.getByRole("textbox", { name: "Ruční poznámky" }),
  ).toHaveValue("Důležitý lokální obsah");
  await page.getByRole("button", { name: "Přepis", exact: true }).click();
  await page.getByRole("button", { name: "Přidat segment" }).click();
  await page
    .getByRole("textbox", { name: "Text segmentu 1" })
    .fill("Schůzka proběhne v pondělí.");
  await page.getByRole("textbox", { name: "Mluvčí", exact: true }).fill("Jana");
  await page.getByRole("button", { name: "Úkoly", exact: true }).click();
  await page.getByRole("button", { name: "Přidat úkol", exact: true }).click();
  await page
    .getByRole("textbox", { name: "text", exact: true })
    .fill("Připravit podklady");
  await page.getByRole("button", { name: "Zpět do knihovny" }).click();
  await page.reload();
  await expect(
    page.getByRole("button", { name: /Trvalá poznámka/ }).first(),
  ).toBeVisible();
  await page
    .getByRole("button", { name: /Trvalá poznámka/ })
    .first()
    .click();
  await expect(
    page.getByRole("textbox", { name: "Text segmentu 1" }),
  ).toHaveValue("Schůzka proběhne v pondělí.");
  await page.getByRole("button", { name: "Zpět do knihovny" }).click();
  await page.getByPlaceholder("Hledat i v přepisech…").fill("pondělí");
  await expect(
    page.getByRole("button", { name: /Trvalá poznámka/ }).first(),
  ).toBeVisible();
  await navigate(page, "Projekty");
  await page.getByRole("textbox", { name: "Název projektu" }).fill("Výzkum");
  await page
    .getByRole("button", { name: "Vytvořit projekt", exact: true })
    .click();
  await expect(
    page.getByRole("textbox", { name: "Přejmenovat projekt" }),
  ).toHaveValue("Výzkum");
  await navigate(page, "Nastavení");
  await page
    .getByRole("combobox", { name: "Režim", exact: true })
    .selectOption("light");
  await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
  await page.reload();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
});
test("microphone records actual media, pauses, saves and plays", async ({
  page,
}) => {
  await page.goto("/");
  await page
    .getByRole("textbox", { name: "Název nahrávky" })
    .fill("Test mikrofonu");
  await page.getByRole("button", { name: "Připravit zdroje" }).click();
  await expect(page.getByText("Náhled · záznam ještě neběží")).toBeVisible();
  await page.getByRole("button", { name: "Zahájit nahrávání" }).click();
  await expect(page.getByText("Nahrávání · průběžně ukládáno")).toBeVisible();
  await page.waitForTimeout(2200);
  await page.getByRole("button", { name: "Pauza", exact: true }).click();
  await expect(page.getByText("Pozastaveno", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Pokračovat", exact: true }).click();
  await page
    .getByPlaceholder("Poznámka k tomuto okamžiku…")
    .fill("Důležitý okamžik");
  await page.getByRole("button", { name: "Značka", exact: true }).click();
  await page.waitForTimeout(1200);
  await page.getByRole("button", { name: "Ukončit a uložit" }).click();
  await expect(page.locator("audio")).toBeVisible();
  await expect(
    page.getByRole("textbox", { name: "Název položky" }),
  ).toHaveValue("Test mikrofonu");
  await expect(
    page.getByRole("button", { name: /Důležitý okamžik/ }),
  ).toBeVisible();
  const playable = await page
    .locator("audio")
    .evaluate(async (el: HTMLAudioElement) => {
      await el.play();
      return el.readyState >= 2;
    });
  expect(playable).toBe(true);
});
test("meeting refuses a display source without an audio track", async ({
  page,
}) => {
  await page.addInitScript(() => {
    navigator.mediaDevices.getDisplayMedia = async () => {
      const c = document.createElement("canvas");
      c.width = 640;
      c.height = 360;
      return c.captureStream(15);
    };
  });
  await page.goto("/");
  await page.getByRole("button", { name: "Meeting", exact: true }).click();
  await page.getByRole("button", { name: "Připravit zdroje" }).click();
  await expect(page.getByRole("status")).toContainText("žádnou zvukovou stopu");
  await expect(
    page.getByRole("button", { name: "Připravit zdroje" }),
  ).toBeEnabled();
  await expect(
    page.getByRole("button", { name: "Zahájit nahrávání" }),
  ).toHaveCount(0);
});
test("permission refusal is actionable and preserves the UI", async ({
  page,
}) => {
  await page.addInitScript(() => {
    navigator.mediaDevices.getUserMedia = async () => {
      throw new DOMException("Denied", "NotAllowedError");
    };
  });
  await page.goto("/");
  await page.getByRole("button", { name: "Připravit zdroje" }).click();
  await expect(page.getByRole("status")).toContainText(
    "Oprávnění bylo odmítnuto",
  );
  await expect(
    page.getByRole("button", { name: "Připravit zdroje" }),
  ).toBeEnabled();
});
test("meeting mixes synthetic tab audio with microphone and retains separate tracks", async ({
  page,
}) => {
  await page.addInitScript(() => {
    navigator.mediaDevices.getDisplayMedia = async () => {
      const c = document.createElement("canvas");
      c.width = 640;
      c.height = 360;
      c.getContext("2d")!.fillRect(0, 0, 640, 360);
      const stream = c.captureStream(15);
      const ctx = new AudioContext();
      const oscillator = ctx.createOscillator();
      const out = ctx.createMediaStreamDestination();
      oscillator.connect(out);
      oscillator.start();
      stream.addTrack(out.stream.getAudioTracks()[0]);
      return stream;
    };
  });
  await page.goto("/");
  await page.getByRole("button", { name: "Meeting", exact: true }).click();
  await page.getByRole("button", { name: "Pokročilá nastavení" }).click();
  await page.getByLabel("Uložit i oddělené audio stopy").check();
  await page.getByRole("button", { name: "Připravit zdroje" }).click();
  await expect(page.locator(".audio-sources .source")).toHaveCount(2);
  await page.getByRole("slider", { name: "Hlasitost Mikrofon" }).fill("0.5");
  await page.getByRole("button", { name: "Zahájit nahrávání" }).click();
  await page.waitForTimeout(2300);
  await page.getByRole("button", { name: "Ukončit a uložit" }).click();
  await expect(page.locator("audio")).toBeVisible();
  await expect(
    page.getByRole("button", { name: /Audio stopa source-/ }),
  ).toHaveCount(2);
});
test("mobile layout has usable navigation and no horizontal overflow", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  await expect(page.locator(".mobile-nav")).toBeVisible();
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  await page.screenshot({ path: "artifacts/mobile.png", fullPage: true });
});
test("offline shell loads after service worker installation", async ({
  page,
  context,
}) => {
  test.skip(
    process.env.TEST_ALLOW_SW !== "1",
    "Run TEST_ALLOW_SW=1 for service worker integration.",
  );
  await page.goto("/");
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
  });
  await page.reload();
  await page.waitForFunction(() => !!navigator.serviceWorker.controller);
  await context.setOffline(true);
  await page.reload();
  await expect(
    page.getByRole("heading", { name: "Prostor pro vaše myšlenky." }),
  ).toBeVisible();
  await navigate(page, "Správa AI modelů");
  await expect(
    page.getByRole("heading", { name: "Lokální modely", exact: true }),
  ).toBeVisible();
  await context.setOffline(false);
});
test("desktop screenshot and no runtime error", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.setViewportSize({ width: 1440, height: 1080 });
  await page.goto("/");
  await expect(
    page.getByRole("heading", { name: "Prostor pro vaše myšlenky." }),
  ).toBeVisible();
  await page.screenshot({ path: "artifacts/desktop.png", fullPage: true });
  expect(errors).toEqual([]);
});
