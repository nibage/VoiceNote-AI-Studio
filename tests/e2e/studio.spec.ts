import { test as base, expect, type Page } from "@playwright/test";
import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { randomUUID } from "node:crypto";
import { unzipSync, strFromU8 } from "fflate";
const test = base.extend({
  context: async ({ playwright }, runFixture, info) => {
    const context = await playwright.chromium.launchPersistentContext(
      resolve("test-results", "profiles", randomUUID().slice(0, 8)),
      {
        headless: true,
        acceptDownloads: true,
        downloadsPath: info.outputPath("downloads"),
        channel: process.platform === "win32" ? "chrome" : undefined,
        baseURL: "http://127.0.0.1:4173",
        permissions: ["microphone"],
        serviceWorkers: process.env.TEST_ALLOW_SW === "1" ? "allow" : "block",
        args: [
          "--use-fake-ui-for-media-stream",
          "--use-fake-device-for-media-stream",
        ],
      },
    );
    await runFixture(context);
    await context.close();
  },
});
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
    Object.defineProperty(window, "showSaveFilePicker", { value: undefined });
    navigator.mediaDevices.getUserMedia = async () => {
      const ctx = new AudioContext();
      await ctx.resume();
      const oscillator = ctx.createOscillator();
      oscillator.frequency.value = 880;
      const output = ctx.createMediaStreamDestination();
      oscillator.connect(output);
      oscillator.start();
      return output.stream;
    };
    navigator.mediaDevices.getDisplayMedia = async () => {
      const c = document.createElement("canvas");
      c.width = 640;
      c.height = 360;
      c.getContext("2d")!.fillRect(0, 0, 640, 360);
      const stream = c.captureStream(15);
      const ctx = new AudioContext();
      await ctx.resume();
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
  await page
    .locator(".audio-sources .source")
    .filter({ hasText: "Mikrofon" })
    .getByRole("button", { name: "Ztlumit", exact: true })
    .click();
  await page.getByRole("button", { name: "Zahájit nahrávání" }).click();
  await page.waitForTimeout(2300);
  await page.getByRole("button", { name: "Ukončit a uložit" }).click();
  await expect(page.locator("audio")).toBeVisible();
  await expect(
    page.getByRole("button", { name: /Audio stopa source-/ }),
  ).toHaveCount(2);
  const levels: number[] = [];
  for (const index of [0, 1]) {
    const downloadPromise = page.waitForEvent("download");
    await page
      .getByRole("button", { name: `Audio stopa source-${index}`, exact: true })
      .click();
    const download = await downloadPromise;
    const bytes = Array.from(await readFile((await download.path())!));
    levels.push(
      await page.evaluate(async (data) => {
        const ctx = new AudioContext();
        try {
          const audio = await ctx.decodeAudioData(new Uint8Array(data).buffer);
          const samples = audio.getChannelData(0);
          return Math.sqrt(
            samples.reduce((sum, value) => sum + value * value, 0) /
              samples.length,
          );
        } finally {
          await ctx.close();
        }
      }, bytes),
    );
  }
  expect(levels[0]).toBeGreaterThan(0.1);
  expect(levels[1]).toBeLessThan(0.0001);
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
  page.on("console", (message) => {
    if (message.type() === "error") console.error(message.text());
  });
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

test("a source ended during permission setup cannot start a meeting", async ({
  page,
}) => {
  await page.addInitScript(() => {
    navigator.mediaDevices.getDisplayMedia = async () => {
      const canvas = document.createElement("canvas");
      const stream = canvas.captureStream(15);
      const ctx = new AudioContext();
      const audio = ctx
        .createMediaStreamDestination()
        .stream.getAudioTracks()[0];
      audio.stop();
      stream.addTrack(audio);
      await ctx.close();
      return stream;
    };
  });
  await page.goto("/#meeting");
  await page.getByRole("button", { name: "Připravit zdroje" }).click();
  await expect(page.getByRole("status")).toContainText(
    "Zdroj byl ukončen během přípravy",
  );
  await expect(
    page.getByRole("button", { name: "Zahájit nahrávání" }),
  ).toHaveCount(0);
});

test("screen and webcam compose into a playable video with actual dimensions", async ({
  page,
  context,
}) => {
  await context.grantPermissions(["microphone", "camera"]);
  await page.addInitScript(() => {
    navigator.mediaDevices.getDisplayMedia = async () => {
      const canvas = document.createElement("canvas");
      canvas.width = 640;
      canvas.height = 360;
      const ctx = canvas.getContext("2d")!;
      let frame = 0;
      setInterval(() => {
        ctx.fillStyle = frame++ % 2 ? "#f35421" : "#171717";
        ctx.fillRect(0, 0, 640, 360);
      }, 66);
      return canvas.captureStream(15);
    };
  });
  await page.goto("/#screen");
  await page.getByRole("button", { name: "Pokročilá nastavení" }).click();
  await page.getByLabel("Webkamera v obraze").check();
  await page.getByRole("button", { name: "Připravit zdroje" }).click();
  await expect(page.locator("video.capture-preview")).toBeVisible();
  await page.getByRole("button", { name: "Zahájit nahrávání" }).click();
  await page.waitForTimeout(1500);
  await page.getByRole("button", { name: "Ukončit a uložit" }).click();
  await expect(page.locator(".media-panel video")).toBeVisible();
  const dimensions = await page
    .locator(".media-panel video")
    .evaluate(async (video: HTMLVideoElement) => {
      await video.play();
      return [video.videoWidth, video.videoHeight, video.readyState];
    });
  expect(dimensions.slice(0, 2)).toEqual([640, 360]);
  expect(dimensions[2]).toBeGreaterThanOrEqual(2);
});

test("real document exports, WAV and backup restore preserve recorded media", async ({
  page,
}) => {
  test.setTimeout(90000);
  await page.addInitScript(() =>
    Object.defineProperty(window, "showSaveFilePicker", { value: undefined }),
  );
  await page.goto("/#library");
  await page.getByRole("button", { name: "+ Textová poznámka" }).click();
  await page
    .getByRole("textbox", { name: "Název položky" })
    .fill("Export archive");
  await page.getByRole("button", { name: "Přidat segment" }).click();
  await page
    .getByRole("textbox", { name: "Text segmentu 1" })
    .fill('<script>alert("x")</script> Český přepis.');
  const format = page.getByRole("combobox", { name: "Export", exact: true });
  await format.selectOption("html");
  const htmlPromise = page.waitForEvent("download");
  await page
    .getByRole("button", { name: "Exportovat HTML", exact: true })
    .click();
  const html = await htmlPromise;
  const htmlText = await readFile((await html.path())!, "utf8");
  expect(htmlText).toContain("&lt;script&gt;");
  expect(htmlText).not.toContain("<script>alert");
  await format.selectOption("docx");
  const docxPromise = page.waitForEvent("download");
  await page
    .getByRole("button", { name: "Exportovat DOCX", exact: true })
    .click();
  const docx = await docxPromise;
  const doc = unzipSync(new Uint8Array(await readFile((await docx.path())!)));
  expect(strFromU8(doc["word/document.xml"])).toContain("Český přepis.");
  await navigate(page, "Přehled");
  await page
    .getByRole("textbox", { name: "Název nahrávky" })
    .fill("Backup tone");
  await page.getByRole("button", { name: "Připravit zdroje" }).click();
  await page.getByRole("button", { name: "Zahájit nahrávání" }).click();
  await page.waitForTimeout(1200);
  await page.getByRole("button", { name: "Ukončit a uložit" }).click();
  await expect(page.locator("audio")).toBeVisible();
  const wavPromise = page.waitForEvent("download");
  await page.getByRole("button", { name: "Export WAV · mono 16 kHz" }).click();
  const wav = await wavPromise;
  const wavBytes = await readFile((await wav.path())!);
  expect(wavBytes.subarray(0, 4).toString()).toBe("RIFF");
  expect(wavBytes.readUInt32LE(24)).toBe(16000);
  expect(wavBytes.length).toBeGreaterThan(44);
  await navigate(page, "Nastavení");
  const zipPromise = page.waitForEvent("download");
  await page.getByRole("button", { name: "Kompletní záloha ZIP" }).click();
  const zip = await zipPromise;
  const zipPath = (await zip.path())!;
  const archive = unzipSync(new Uint8Array(await readFile(zipPath)));
  expect(archive["manifest.json"]).toBeDefined();
  expect(Object.keys(archive).some((path) => path.startsWith("media/"))).toBe(
    true,
  );
  await navigate(page, "Knihovna");
  page.on("dialog", (dialog) => {
    expect(dialog.type()).toBe("confirm");
    void dialog.accept();
  });
  for (const title of ["Export archive", "Backup tone"]) {
    const row = page
      .locator(".library-row")
      .filter({ has: page.getByRole("button", { name: new RegExp(title) }) });
    await row.locator("summary").click();
    await row.getByRole("button", { name: "Odstranit", exact: true }).click();
  }
  await expect(page.getByText("Zatím je tu volno.")).toBeVisible();
  await navigate(page, "Nastavení");
  await page.locator("input[type=file]").setInputFiles(zipPath);
  await expect(page.getByRole("status")).toContainText("Hotovo.");
  await navigate(page, "Knihovna");
  await expect(page.locator(".library-row")).toHaveCount(2);
  await page
    .getByRole("button", { name: /Backup tone/ })
    .first()
    .click();
  expect(
    await page.locator("audio").evaluate(async (el: HTMLAudioElement) => {
      await el.play();
      return el.readyState >= 2;
    }),
  ).toBe(true);
});
