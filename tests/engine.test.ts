import { describe, expect, it, vi } from "vitest";
import {
  review,
  draftFor,
  tasksFor,
  samples,
  questionsFor,
} from "../lib/engine";
import { POST } from "../app/api/review/route";
const run = (text: string) => review([{ name: "Client", text }]);
describe("Evidence and commitments", () => {
  for (const [name, text] of samples)
    it(name + " keeps exact source offsets", () => {
      const rows = run(text);
      expect(rows.length).toBeGreaterThan(3);
      for (const r of rows)
        if (r.status === "Missing") expect(r.quote).toBe("");
        else
          expect(text.slice(r.start, r.start + r.quote.length)).toBe(r.quote);
    });
  it("excludes payments and preserves content ownership", () => {
    const rows = run(samples[0][1]);
    expect(tasksFor(rows)).toEqual(["bakery website", "menu", "contact form"]);
    expect(draftFor(rows).Exclusions).toBe("online payments");
    expect(draftFor(rows)["Content owner"]).toContain("logo");
  });
  it("separates paired exclusions", () =>
    expect(draftFor(run(samples[1][1])).Exclusions).toBe(
      "delivery\nonline payments",
    ));
  it("keeps vague dates open", () =>
    expect(draftFor(run("Build a modern website quickly.")).Deadline).toContain(
      "To be confirmed",
    ));
  it("does not commit optional work", () =>
    expect(
      tasksFor(run("Maybe add a dashboard. Could we have login?")),
    ).toEqual([]));
  it("treats a conflicting deadline as unresolved", () =>
    expect(
      run(samples[2][1])
        .filter((r) => r.group === "Deadline")
        .every((r) => r.status === "Unclear"),
    ).toBe(true));
  it("flags opposing requirements across documents", () => {
    const rows = review([
      { name: "A", text: "Include online payments." },
      { name: "B", text: "No payments." },
    ]);
    expect(tasksFor(rows)).toEqual([]);
    expect(questionsFor(rows)[0]).toContain("excluded");
  });
  it("refuses an invented feature inside a real quote", () => {
    const rows = review(
      [{ name: "A", text: "Create a website" }],
      [
        {
          source: 0,
          group: "Deliverables",
          quote: "Create a website",
          value: "Chatbot",
        },
      ],
    );
    expect(tasksFor(rows)).toEqual([]);
  });
  it("rejects shortened evidence that hides a negative", () => {
    const rows = review(
      [{ name: "A", text: "We do not need login." }],
      [{ source: 0, group: "Deliverables", quote: "login", value: "login" }],
    );
    expect(tasksFor(rows)).toEqual([]);
  });
  it("does not invent a date, site or pages for empty scope", () =>
    expect(tasksFor(run("hello"))).toEqual([]));
  it("keeps exclusions out of regular tasks", () =>
    expect(tasksFor(run("Build a website without login."))).not.toContain(
      "login",
    ));
  it("does not commit a reference to existing work", () =>
    expect(
      tasksFor(run("Our current website has login and payments.")),
    ).toEqual([]));
  it("marks delivery of client assets separately from launch", () =>
    expect(
      run("We will send our logo by 12 February 2027.").some(
        (r) => r.group === "Deadline" && r.status === "Confirmed",
      ),
    ).toBe(false));
});
describe("AI boundary with simulated provider", () => {
  const payload = JSON.stringify([
    { name: "Request", text: "Build a website." },
  ]);
  const send = () =>
    POST(
      new Request("http://localhost/api/review", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          "content-length": String(payload.length),
        },
        body: payload,
      }),
    );
  it("falls back safely without a key", async () => {
    vi.stubEnv("GEMINI_API_KEY", "");
    expect((await send()).status).toBe(503);
    vi.unstubAllEnvs();
  });
  for (const bad of [true, false])
    it(
      bad ? "refuses fabricated quotes" : "validates structured AI output",
      async () => {
        vi.stubEnv("GEMINI_API_KEY", "test-only");
        const result = {
          items: [
            {
              group: "Project",
              value: "website",
              quote: bad ? "A quote that does not exist" : "Build a website",
              source: 0,
              unclear: false,
              question: "",
            },
          ],
        };
        vi.stubGlobal("fetch", async () =>
          Response.json({
            choices: [{ message: { content: JSON.stringify(result) } }],
          }),
        );
        try {
          const r = await send();
          expect(r.status).toBe(bad ? 502 : 200);
          if (!bad) expect((await r.json())[0].status).toBe("Confirmed");
        } finally {
          vi.unstubAllGlobals();
          vi.unstubAllEnvs();
        }
      },
    );
});
