import { test, expect } from "@playwright/test";
import { pathToFileURL } from "node:url";
import { resolve } from "node:path";
import { PDFDocument } from "pdf-lib";
import { Document, Packer, Paragraph } from "docx";
import { readFileSync } from "node:fs";
test.use({
  channel: process.env.BROWSER_CHANNEL || "chrome",
  viewport: { width: 1440, height: 938 },
});
test.beforeEach(async ({ page }) => {
  page.on("pageerror", (e) => console.error(e.message));
  if (process.env.TEST_BUILD) {
    await page.route("https://briefready.test/**", async (route) => {
      const path = new URL(route.request().url()).pathname;
      const file =
        path === "/"
          ? ".next/server/app/index.html"
          : path.startsWith("/_next/static/")
            ? ".next/" + path.slice(7)
            : path === "/pdf.worker.min.mjs"
              ? "public/pdf.worker.min.mjs"
              : "";
      if (!file || file.includes("..")) return route.abort();
      await route.fulfill({ path: file });
    });
    await page.goto("https://briefready.test/");
    await page.waitForLoadState("networkidle");
  } else
    await page.goto(
      process.env.BASE_URL ||
        pathToFileURL(resolve("dist/BriefReady.html")).href,
    );
  await expect(
    page.getByRole("heading", { name: "Review a project request" }),
  ).toBeVisible();
});
test("sample, filter, evidence, edit, checklist, export and reset", async ({
  page: p,
}, info) => {
  const shot = (s: string) =>
    p.screenshot({ path: info.outputPath(s + ".png"), fullPage: true });
  await shot("intake");
  await p.getByText("Try a sample").click();
  await p.getByText("Bakery website", { exact: true }).click();
  await p.getByText("Analyze request").click();
  await p.getByText("Unclear 2").click();
  await p.getByText("ASAP", { exact: true }).click();
  await expect(p.locator("mark")).toContainText("ASAP");
  await shot("review");
  await p.getByText("Edit brief", { exact: true }).click();
  await p.locator("#Deadline").fill("Ask about March");
  await p.getByLabel("Complete menu", { exact: true }).check();
  await shot("editor");
  const dl = p.waitForEvent("download");
  await p.getByText("Download .txt").click();
  const content = readFileSync(await (await dl).path(), "utf8");
  expect(content).toContain("[x] menu");
  expect(content).toContain("Ask about March");
  expect(content).not.toContain("[ ] online payments");
  await p.getByRole("button", { name: "New review" }).click();
  await p.getByRole("button", { name: "Start new review" }).click();
  await expect(p.locator("#request")).toHaveValue("");
});
test("PDF, TXT, DOCX attachment-only request and page-level citations", async ({
  page: p,
}) => {
  const pdf = await PDFDocument.create();
  pdf.addPage().drawText("Build a bakery website.");
  pdf.addPage().drawText("Include a menu and contact form.");
  const docx = await Packer.toBuffer(
    new Document({
      sections: [{ children: [new Paragraph("We will supply the logo.")] }],
    }),
  );
  await p.locator("input[type=file]").setInputFiles([
    {
      name: "request.pdf",
      mimeType: "application/pdf",
      buffer: Buffer.from(await pdf.save()),
    },
    {
      name: "notes.docx",
      mimeType:
        "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
      buffer: docx,
    },
    {
      name: "deadline.txt",
      mimeType: "text/plain",
      buffer: Buffer.from("Launch ASAP."),
    },
  ]);
  await expect(p.locator(".file")).toHaveCount(3, { timeout: 10000 });
  await p.getByText("Analyze request").click();
  await p.getByText("menu", { exact: true }).click();
  await expect(p.locator("mark")).toContainText("menu");
  await expect(p.locator("select option:checked")).toContainText("p. 2");
  await expect(p.locator(".results")).toContainText("notes.docx");
  await expect(p.locator(".results")).toContainText("deadline.txt");
});
test("Gemini opt-in expires after a quota error", async ({ page: p }) => {
  await p.getByRole("button", { name: "Local review", exact: true }).click();
  const consent = p.getByRole("checkbox", { name: /Use Gemini/ });
  test.skip(await consent.isDisabled(), "Requires a build with Gemini enabled");
  let calls = 0;
  await p.route("**/api/review", async (route) => {
    calls++;
    await route.fulfill({ status: 429, json: {} });
  });
  await expect(consent).not.toBeChecked();
  await consent.check();
  await p.getByRole("button", { name: "Done" }).click();
  await p.locator("#request").fill("Build a bakery website with a menu.");
  await p.getByText("Analyze request").click();
  await expect(p.getByText(/review limit was reached/)).toBeVisible();
  await expect(p.getByText(/Local rules and AI/)).toBeVisible();
  await p.getByText("Edit request").click();
  await expect(
    p.getByRole("button", { name: "Local review", exact: true }),
  ).toBeVisible();
  await p.getByText("Analyze request").click();
  await expect(p.locator(".results")).toContainText("menu");
  await expect(p.getByText(/review limit was reached/)).toHaveCount(0);
  expect(calls).toBe(1);
});
test("mobile, input errors and unsupported attachments", async ({
  page: p,
}, info) => {
  await p.setViewportSize({ width: 375, height: 812 });
  await p.screenshot({ path: info.outputPath("mobile.png"), fullPage: true });
  expect(await p.evaluate(() => document.body.scrollWidth)).toBeLessThanOrEqual(
    375,
  );
  await p.getByText("Analyze request").click();
  await expect(p.locator(".warning")).toContainText("Paste a request");
  await p.locator("input[type=file]").setInputFiles({
    name: "bad.csv",
    mimeType: "text/csv",
    buffer: Buffer.from("bad"),
  });
  await expect(p.locator(".warning")).toContainText("Choose a PDF");
  await p.locator("#request").fill("Create a website. No payments.");
  await p.getByText("Analyze request").click();
  await expect(p.locator(".results")).toContainText("Exclusions");
  expect(await p.evaluate(() => document.body.scrollWidth)).toBeLessThanOrEqual(
    375,
  );
});
