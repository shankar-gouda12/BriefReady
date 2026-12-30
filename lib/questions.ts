import type { Item, Group } from "./engine";

// Use extracted facts only. Never promote an unclear feature to a commitment.
export function tailorQuestions(rows: Item[]) {
  const confirmed = (group: Group) =>
    rows.filter((r) => r.status === "Confirmed" && r.group === group);
  const project = confirmed("Project")
    .map((r) => r.value)
    .find((v) => v.length < 65 && !/[\r\n?]/.test(v));
  const target = project ? " for the " + project : "";
  const features = confirmed("Deliverables")
    .map((r) => r.value)
    .filter((v) => v.length < 45);
  const assets = confirmed("Content owner")
    .map((r) => r.value)
    .join(" ");
  const deadlines = [
    ...new Set(
      rows
        .filter(
          (r) => r.group === "Deadline" && r.reason.startsWith("Conflict"),
        )
        .map((r) => r.value),
    ),
  ];
  for (const row of rows) {
    if (row.status === "Confirmed") continue;
    const { group, value, status } = row;
    if (row.reason.startsWith("Conflict")) {
      if (group === "Deadline" && deadlines.length > 1)
        row.question =
          "Which deadline should we use" +
          target +
          " — " +
          deadlines.slice(0, 3).join(" or ") +
          ", or another date?";
      continue;
    }
    if (status === "Unclear") {
      if (!row.quote.includes(value) || value.length > 75) continue;
      if (group === "Design")
        row.question =
          "What does “" +
          value +
          "” mean" +
          target +
          "? Could you share a reference and explain what you like about it?";
      if (group === "Deadline")
        row.question =
          "You mentioned “" +
          value +
          "”. What exact delivery date should we plan for" +
          target +
          "?";
      if (
        group === "Deliverables" &&
        /^(?:Which features|What work should)/i.test(row.question || "")
      )
        row.question =
          "Should “" +
          value +
          "” be included in the first release, or left for later?";
      continue;
    }
    switch (group) {
      case "Pages": {
        if (value !== "Pages") break;
        const type =
          project && /\bapp\b/i.test(project)
            ? "screens"
            : project && /site|portal/i.test(project)
              ? "pages"
              : "pages or screens";
        row.question =
          "Which " +
          type +
          " do you need" +
          target +
          "? Please list them by name.";
        break;
      }
      case "Deadline":
        row.question =
          "What is the target delivery date" + target + ", and is it flexible?";
        break;
      case "Deliverables":
        row.question =
          value === "Form destination"
            ? "Which email address or team should receive contact form submissions" +
              (project ? " from the " + project : "") +
              "?"
            : "Which features are essential for the first release" +
              target +
              "?";
        break;
      case "Content owner": {
        const needs = ["text"];
        if (!/\b(?:photos?|images?|graphics?|visuals?)\b/i.test(assets))
          needs.push("images");
        const known = /\blogo\b/i.test(assets) ? "The logo is covered. " : "";
        row.question =
          known + "Who will supply the " + needs.join(" and ") + target + "?";
        break;
      }
      case "Acceptance":
        row.question = features.length
          ? "What should we test before you approve the work, particularly for " +
            features.slice(0, 2).join(" and ") +
            "?"
          : "What must be working before you sign off on " +
            (project ? "the " + project : "the project") +
            "?";
        break;
    }
  }
}

export type Gap = { id: number; question: string; item: Item; members: Item[] };
export function openDecisions(items: Item[]): Gap[] {
  const entries = new Map<string, Gap>();
  items.forEach((item, id) => {
    if (item.status === "Confirmed" || !item.question) return;
    const key = item.group + "|" + item.question;
    const existing = entries.get(key);
    if (existing) existing.members.push(item);
    else
      entries.set(key, {
        id,
        item,
        question: item.question,
        members: [item],
      });
  });
  return Array.from(entries.values());
}

export function placeholderFor(r: Item) {
  return (r.value === r.group ? "" : r.value + " — ") + "To be confirmed";
}

// Replace only the targeted unresolved line. Preserve manual edits and other decisions.
export function withAnswer(field: string, gap: Gap, answer: string) {
  const { item, members } = gap;
  const keys = members
    .filter((m) => m.group === item.group)
    .map(placeholderFor);
  const lines = field.split("\n");
  const value = answer.trim().replace(/\s*\n\s*/g, " ");
  if (!value) return field;
  const label =
    item.status === "Missing" && item.value !== item.group
      ? item.value + " — "
      : "";
  const next = label + value;
  let inserted = false;
  const updated = lines.flatMap((line) => {
    if (!keys.includes(line)) return [line];
    if (inserted) return [];
    inserted = true;
    return [next];
  });
  if (!inserted && !updated.includes(next)) updated.push(next);
  return updated.join("\n").trim();
}
