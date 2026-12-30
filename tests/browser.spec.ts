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
    page.getByRole("heading", { name: "Project brief analyzer" }),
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
  await expect(p.getByRole("columnheader")).toHaveCount(3);
  await expect(p.getByRole("columnheader").nth(1)).toContainText("Unclear");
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
  await p.locator(".results").getByText("menu", { exact: true }).click();
  await expect(p.locator("mark")).toContainText("menu");
  await expect(
    p
      .getByRole("combobox", { name: "Source material" })
      .locator("option:checked"),
  ).toContainText("p. 2");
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

test("analysis stays above the editor and retains the original evidence", async ({
  page: p,
}) => {
  await p.getByText("Try a sample").click();
  await p.getByText("Bakery website", { exact: true }).click();
  await p.getByText("Analyze request").click();
  const table = p.getByRole("table", { name: "Request analysis" });
  await expect(table.getByRole("columnheader")).toHaveText([
    /Confirmed/,
    /Unclear/,
    /Missing/,
  ]);
  await expect(table.getByRole("cell").nth(0)).toContainText(
    /Excluded.*online payments/,
  );
  await expect(table.getByRole("cell").nth(1)).toContainText("ASAP");
  await expect(table.getByRole("cell").nth(2)).toContainText("Pages");
  const bounds = await table.boundingBox();
  const draft = await p.locator("#draft").boundingBox();
  expect(draft!.y).toBeGreaterThanOrEqual(bounds!.y + bounds!.height);
  const search = p.getByRole("searchbox");
  await search.fill("ASAP");
  await expect(table.locator(".finding")).toHaveCount(1);
  await table.locator(".finding").click();
  await table.getByText("Edit in brief").click();
  await expect(p.locator("#Deadline")).toBeFocused();
  await p.locator("#Deadline").fill("Review on Friday");
  await expect(p.getByText("Edited by you", { exact: true })).toBeVisible();
  await expect(table).toContainText("ASAP");
  await search.clear();
  await p.getByText("Reset edits", { exact: true }).click();
  await p
    .getByRole("dialog")
    .getByRole("button", { name: "Reset edits" })
    .click();
  await expect(p.locator("#Deadline")).toHaveValue(/To be confirmed/);
});

test("assistant adds only the chosen answer, preserves evidence and resets", async ({
  page: p,
}, info) => {
  await p.getByText("Try a sample").click();
  await p.getByText("Bakery website", { exact: true }).click();
  await p.getByText("Analyze request").click();
  await p.getByRole("button", { name: /Clarify gaps/ }).click();
  const panel = p.getByRole("region", { name: "Question assistant" });
  await expect(panel).toBeVisible();
  await expect(panel.locator("h3")).toContainText("contact form");
  await panel.screenshot({ path: info.outputPath("assistant.png") });
  await p.locator(".results").getByText("ASAP", { exact: true }).click();
  await p.getByRole("button", { name: "Answer question" }).click();
  await expect(panel.locator("h3")).toContainText("exact delivery date");
  const answer = p.getByLabel("Client answer");
  await answer.fill("21 April 2027");
  await panel.getByText("Skip", { exact: true }).click();
  await expect(answer).toHaveValue("");
  await panel.getByRole("button", { name: /Deadline/ }).click();
  await expect(answer).toHaveValue("21 April 2027");
  await panel.getByText("Add to brief").click();
  await expect(p.locator("#Deadline")).toHaveValue("21 April 2027");
  await expect(p.locator("mark")).toContainText("ASAP");
  await expect(
    p.getByRole("textbox", { name: "Client questions" }),
  ).not.toHaveValue(/ASAP/);
  await p.setViewportSize({ width: 375, height: 812 });
  await panel.screenshot({ path: info.outputPath("assistant-mobile.png") });
  expect(await p.evaluate(() => document.body.scrollWidth)).toBeLessThanOrEqual(
    375,
  );
  await p.getByText("Reset edits", { exact: true }).click();
  await p
    .getByRole("dialog")
    .getByRole("button", { name: "Reset edits" })
    .click();
  await expect(p.locator("#Deadline")).toHaveValue(/To be confirmed/);
  await expect(panel.getByRole("combobox")).toContainText("Deadline");
});
test("Gemini can tailor a question without sending the original request or typed answers", async ({
  page: p,
}) => {
  await p
    .locator("#request")
    .fill("Build a bakery website with a contact form. Launch ASAP.");
  await p.getByText("Analyze request").click();
  const tailor = p.getByRole("button", { name: "Tailor with Gemini" });
  test.skip((await tailor.count()) === 0, "Requires a Gemini-enabled build");
  await p.getByLabel("Client answer").fill("Private answer");
  let calls = 0;
  await p.route("**/api/review", async (route) => {
    calls++;
    const body = route.request().postDataJSON();
    expect(body.mode).toBe("questions");
    expect(JSON.stringify(body)).not.toMatch(
      /Private answer|Build a bakery website/,
    );
    await route.fulfill({
      json: {
        questions: body.gaps.map((g: { id: number }, i: number) => ({
          id: g.id,
          text:
            i === 0
              ? "Who should get bakery inquiries?"
              : "Please clarify item " + i + "?",
        })),
      },
    });
  });
  await tailor.click();
  await expect(p.getByRole("dialog")).toContainText("Google Gemini");
  expect(calls).toBe(0);
  await p.getByText("Generate questions").click();
  await expect(p.locator(".ask h3")).toHaveText(
    "Who should get bakery inquiries?",
  );
  await expect(p.getByLabel("Client answer")).toHaveValue("Private answer");
  await expect(
    p.getByRole("textbox", { name: "Client questions" }),
  ).toHaveValue(/bakery inquiries/);
  expect(calls).toBe(1);
});
