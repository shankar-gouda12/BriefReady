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
  it("flags vague wording missed by Gemini without adding confirmed features", () => {
    const text = "Build a modern website with a menu. Launch ASAP.";
    const rows = review(
      [{ name: "Request", text }],
      [
        {
          source: 0,
          group: "Project",
          quote: "Build a modern website with a menu.",
          value: "website",
        },
        {
          source: 0,
          group: "Deadline",
          quote: "Launch ASAP.",
          value: "ASAP",
          unclear: true,
        },
      ],
    );
    expect(
      rows
        .filter((r) => r.status === "Unclear")
        .map((r) => r.value)
        .sort(),
    ).toEqual(["ASAP", "modern"]);
    expect(tasksFor(rows)).toEqual(["website"]);
  });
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
  it("keeps page scope open when Gemini classifies a feature as a page", () => {
    const quote = "Include a contact form.";
    const rows = review(
      [{ name: "Request", text: "Build a website. " + quote }],
      [{ source: 0, group: "Pages", quote, value: "contact form" }],
    );
    expect(rows).toContainEqual(
      expect.objectContaining({ group: "Pages", status: "Missing" }),
    );
    expect(rows).toContainEqual(
      expect.objectContaining({
        group: "Deliverables",
        value: "contact form",
        status: "Confirmed",
      }),
    );
  });
  it("preserves explicitly requested pages", () => {
    const quote = "Include a contact page.";
    const rows = review(
      [{ name: "Request", text: quote }],
      [{ source: 0, group: "Pages", quote, value: "contact page" }],
    );
    expect(rows).toContainEqual(
      expect.objectContaining({ group: "Pages", status: "Confirmed" }),
    );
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
  it.each(["", "   "])("ignores a blank API key %j", async (key) => {
    vi.stubEnv("GEMINI_API_KEY", key);
    const provider = vi.fn();
    vi.stubGlobal("fetch", provider);
    try {
      expect((await send()).status).toBe(503);
      expect(provider).not.toHaveBeenCalled();
    } finally {
      vi.unstubAllGlobals();
      vi.unstubAllEnvs();
    }
  });
  it.each([
    [403, 503],
    [429, 429],
    [500, 502],
  ])(
    "sanitizes provider status %i and keeps credentials server-side",
    async (status, expected) => {
      vi.stubEnv("GEMINI_API_KEY", "  test-only  ");
      const provider = vi.fn(
        async (_url: string, _init: RequestInit) =>
          new Response("private error: test-only", { status }),
      );
      vi.stubGlobal("fetch", provider);
      try {
        const r = await send();
        expect(r.status).toBe(expected);
        expect(await r.text()).not.toMatch(/private error|test-only/);
        const [url, init] = provider.mock.calls[0];
        expect(url).toBe(
          "https://generativelanguage.googleapis.com/v1beta/openai/chat/completions",
        );
        expect(new Headers(init.headers).get("authorization")).toBe(
          "Bearer test-only",
        );
        expect(JSON.parse(String(init.body)).messages[1].content).toBe(
          JSON.stringify(["Build a website."]),
        );
        expect(String(init.body)).not.toContain("test-only");
      } finally {
        vi.unstubAllGlobals();
        vi.unstubAllEnvs();
      }
    },
  );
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
          expect(r.status).toBe(bad ? 422 : 200);
          if (!bad) expect((await r.json())[0].status).toBe("Confirmed");
        } finally {
          vi.unstubAllGlobals();
          vi.unstubAllEnvs();
        }
      },
    );
});
