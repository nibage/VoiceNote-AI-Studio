import { test as base, expect } from "@playwright/test";
const studioURL = process.env.STUDIO_URL ?? "http://127.0.0.1:4173/";
const test = base.extend({
  context: async ({ playwright }, runFixture) => {
    const context = await playwright.chromium.launchPersistentContext(
      "artifacts/model-test-profile",
      {
        headless: true,
        acceptDownloads: true,
        channel: process.platform === "win32" ? "chrome" : undefined,
        serviceWorkers: "allow",
      },
    );
    const cleanup = context.pages()[0] ?? (await context.newPage());
    await cleanup.goto(studioURL);
    await cleanup.evaluate(async () => {
      for (const registration of await navigator.serviceWorker.getRegistrations())
        await registration.unregister();
      for (const name of await caches.keys())
        if (name !== "voicenote-models-v1") await caches.delete(name);
    });
    for (const page of context.pages()) await page.close();
    await runFixture(context);
    await context.close();
  },
});
test.skip(
  process.env.RUN_MODEL_TESTS !== "1",
  "Opt-in tests download model weights into an isolated, reusable test profile.",
);
test.use({ serviceWorkers: "allow" });
test.afterEach(async ({ page }, info) => {
  if (info.status !== info.expectedStatus) {
    console.error(info.errors.map((error) => error.message).join("\n"));
    console.error(`Last URL: ${page.url()}`);
  }
});
test("real Tiny download, cache verification and offline ASR inference", async ({
  page,
  context,
}) => {
  test.skip(
    process.env.RUN_MODEL_TESTS !== "1",
    "Opt-in: downloads model weights from Hugging Face.",
  );
  test.setTimeout(300000);
  await page.goto(`${studioURL}#models`);
  const audio = await page.evaluate(async () => {
    const sample = await fetch(
      "https://huggingface.co/datasets/Xenova/transformers.js-docs/resolve/main/jfk.wav",
      { signal: AbortSignal.timeout(20000) },
    );
    if (!sample.ok)
      throw new Error(`Test audio download: HTTP ${sample.status}`);
    return Array.from(new Uint8Array(await sample.arrayBuffer()));
  });
  const card = page.locator(".model-card").filter({
    has: page.getByRole("heading", { name: "Whisper Tiny", exact: true }),
  });
  await card.getByRole("button", { name: /Stáhnout|Ověřit/ }).click();
  await expect(
    card.getByText("Cache ověřena · model načten při stažení"),
  ).toBeVisible({ timeout: 240000 });
  await page
    .locator(".sidebar nav")
    .getByRole("button", { name: "Import médií", exact: true })
    .click();
  await page.locator("input[type=file]").setInputFiles({
    name: "jfk.wav",
    mimeType: "audio/wav",
    buffer: Buffer.from(audio),
  });
  await expect(page.locator("audio")).toBeVisible();
  // A fresh page destroys the warm inference worker: prove a cold cache load.
  await page.reload();
  await page
    .locator(".sidebar nav")
    .getByRole("button", { name: "Knihovna", exact: true })
    .click();
  await page.getByRole("button", { name: /jfk/ }).first().click();
  await page
    .getByRole("combobox", { name: "Jazyk", exact: true })
    .selectOption("english");
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
  });
  await context.setOffline(true);
  await page.getByRole("button", { name: "Přepsat / pokračovat" }).click();
  await expect(
    page.getByRole("textbox", { name: "Text segmentu 1" }),
  ).toBeVisible({ timeout: 120000 });
  await expect(
    page.locator(".transcript-segment textarea").first(),
  ).toHaveValue(/fellow|country|Americans/i, { timeout: 120000 });
  await context.setOffline(false);
});

test("real Qwen download and offline meeting summary preserves original transcript", async ({
  page,
  context,
}) => {
  test.skip(
    process.env.RUN_MODEL_TESTS !== "1",
    "Opt-in: downloads approximately 400 MB of local model weights.",
  );
  test.setTimeout(360000);
  await page.goto(`${studioURL}#models`);
  const card = page.locator(".model-card").filter({
    has: page.getByRole("heading", {
      name: "Qwen 2.5 · 0.5B Instruct",
      exact: true,
    }),
  });
  await card.getByRole("button", { name: /Stáhnout|Ověřit/ }).click();
  const toast = page.getByRole("status");
  await expect(toast).toBeVisible({ timeout: 240000 });
  expect(await toast.innerText()).toContain("Model načten");
  await expect(
    card.getByText("Cache ověřena · model načten při stažení"),
  ).toBeVisible({ timeout: 240000 });
  await page
    .locator(".sidebar nav")
    .getByRole("button", { name: "Knihovna", exact: true })
    .click();
  await page.getByRole("button", { name: "+ Textová poznámka" }).click();
  await page
    .getByRole("textbox", { name: "Název položky" })
    .fill("AI smoke test");
  await page.getByRole("button", { name: "Přidat segment" }).click();
  const source =
    "Na poradě jsme rozhodli dokončit web do pátku. Jana připraví testy. Termín testů nebyl určen. Petr zkontroluje dokumentaci.";
  await page.getByRole("textbox", { name: "Text segmentu 1" }).fill(source);
  await page.getByRole("button", { name: "Zpět do knihovny" }).click();
  await page.reload();
  await page
    .getByRole("button", { name: /AI smoke test/ })
    .first()
    .click();
  await expect(
    page.getByRole("textbox", { name: "Text segmentu 1" }),
  ).toHaveValue(source);
  await page
    .getByRole("combobox", { name: "Akce asistenta", exact: true })
    .selectOption("brief");
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
  });
  await context.setOffline(true);
  await page.getByRole("button", { name: "Zpracovat lokálně" }).click();
  await expect(page.getByRole("status")).toBeVisible({ timeout: 180000 });
  expect(await page.getByRole("status").innerText()).toContain(
    "Lokální zpracování dokončeno",
  );
  await expect(
    page.getByRole("textbox", { name: "AI zápis", exact: true }),
  ).toBeVisible({ timeout: 180000 });
  await expect(
    page.getByRole("textbox", { name: "AI zápis", exact: true }),
  ).not.toHaveValue("");
  await page.getByRole("button", { name: "Přepis", exact: true }).click();
  await expect(
    page.getByRole("textbox", { name: "Text segmentu 1" }),
  ).toHaveValue(source);
  await context.setOffline(false);
});
