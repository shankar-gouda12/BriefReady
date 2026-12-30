import { tailorQuestions, placeholderFor } from "./questions";
export type Source = { name: string; text: string };
export const groups = [
  "Project",
  "Deliverables",
  "Pages",
  "Deadline",
  "Content owner",
  "Acceptance",
  "Constraints",
  "Exclusions",
  "Design",
  "Budget",
] as const;
export type Group = (typeof groups)[number];
export type Claim = {
  group: Group;
  value: string;
  quote: string;
  source: number;
  question?: string;
  unclear?: boolean;
};
export type Item = Claim & {
  status: "Confirmed" | "Unclear" | "Missing";
  start: number;
  reason: string;
};
export const samples = [
  [
    "Bakery website",
    "We need a modern bakery website with a menu and a contact form. Launch ASAP. We’ll provide the logo, but no online payments.",
  ],
  [
    "Restaurant booking",
    "Build a restaurant website with a menu and online booking. It should be simple. We need it by 20 January 2027. We will supply the photos and copy. No delivery or online payments.",
  ],
  [
    "Conflicting deadlines",
    "Create a mobile app with login and a dashboard. Launch by 12 February 2027. The launch date is 19 February 2027. Maybe add push notifications. Our budget is ₹45,000.",
  ],
  [
    "Portfolio redesign",
    "Redesign my portfolio website. Pages: Home, Work, About and Contact. I will supply the text and images. Include a contact form. Use WordPress. Deadline: 3 March 2027. Done when the form sends an email to our team.",
  ],
];
const questions: Record<Group, string> = {
  Project: "What should the finished project achieve?",
  Deliverables:
    "Which features or deliverables should be included in the first release?",
  Pages: "Which pages or screens should be included?",
  Deadline: "What is the exact delivery date, and is it fixed?",
  "Content owner":
    "Who will supply any remaining text, images and other content?",
  Acceptance:
    "What must work or be approved before you consider the project complete?",
  Constraints: "Are there required platforms or technical restrictions?",
  Exclusions: "Which items should stay outside the scope?",
  Design: "Can you share a design reference or describe the look you want?",
  Budget: "What budget range should we work within?",
};
const soft =
  /\b(maybe|might|possibly|perhaps|optional|ideally|could|consider|if possible|if needed|nice to have|later|eventually|not sure|either|or)\b|\?/i;
const negative =
  /\b(no|without|exclude[ds]?|not|never|avoid|skip|except|do[n’']t|does[n’']t|won[’']t|isn[’']t|out of scope|not required)\b/i;
const vague =
  /\b(modern|simple|clean|beautiful|elegant|sleek|premium|professional|intuitive|user[- ]friendly|fast|responsive-looking|attractive|easy to use|cool|good looking|like [a-z]+)\b/i;
const rush =
  /\b(asap|as soon as possible|quickly|soon|urgent(?:ly)?|immediately|fast turnaround|next (?:week|month|friday|monday)|in \w+ weeks?|tomorrow|this week|by (?:monday|tuesday|wednesday|thursday|friday|saturday|sunday))\b/i;
const dates =
  /\b(?:\d{4}-\d{2}-\d{2}|\d{1,2}[/.]\d{1,2}[/.]\d{2,4}|\d{1,2}(?:st|nd|rd|th)?\s+(?:of\s+)?(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*(?:,?\s+\d{4})?|(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\s+\d{1,2}(?:st|nd|rd|th)?(?:,?\s+\d{4})?)\b/gi;
const product =
  /\b(?:(?:bakery|restaurant|real estate|school|business|company|personal|travel|hotel|fitness|clinic|portfolio|e-?commerce|online|mobile|web|android|ios|desktop|shopping|food delivery|marketing|educational|blog|saas|news|photography|event|booking|fashion|retail|coffee shop|hospital|management|inventory)\s+){0,3}(?:web\s?site|web\s?app(?:lication)?|app(?:lication)?|site|landing page|store|shop|portal|platform|software|system|brochure|brand identity|presentation|poster|chatbot)\b/i;
const feature =
  /\b(?:contact(?: us)? form|contact page|(?:food |restaurant |digital |product )?menu|(?:table |appointment |online |hotel |ticket )?(?:bookings?|reservations?)|(?:online |card |digital )?payments?(?: gateway| processing| integration)?|(?:online )?ordering|shopping cart|checkout|(?:admin |user |analytics )?dashboard|admin panel|search(?: bar| filters)?|reviews?|ratings?|gallery|photo gallery|login|sign[- ]?(?:in|up)|registration|(?:user |customer )?accounts?|authentication|chat(?:bot)?|blog|maps?|notifications?|push notifications?|newsletter|wishlist|(?:product )?catalog(?:ue)?|inventory tracking|delivery|reporting|reports?|analytics|file uploads?|social media links|testimonials|faq|calendar|live chat|dark mode|subscriptions?|(?:product |order )?tracking|shopping basket|video calls?|profile[s]?|product listings?|export to pdf|email alerts?|invoices?|logo design|wireframes?|mockups?|source code|prototype|api integration|stripe|razorpay|paypal|seo|feedback form|enquiry form|inquiry form|WhatsApp(?: integration)?|Google Maps)\b/gi;
const content =
  /\b(?:we|i|client|customer|our team|you|designer|developer|they|agency)\b.{0,32}\b(?:provid\w*|send|supply|share|create|write|prepar\w*|giv\w*|hand over)\b.*\b(?:photos?|images?|text|assets?|logo|copy|content|information|videos?|branding|descriptions?|details|graphics?)\b|\b(?:photos?|images?|text|assets?|logo|copy|content|videos?)\b.{0,20}(?:by|from) (?:us|me|client|you|our team)\b/i;
const accept =
  /\b(?:done when|complete when|success (?:means|criteria)|acceptance criteria|sign[- ]?off|approved when|ready when|considered complete|passes? (?:all )?tests)\b/i;
const platform =
  /\b(?:WordPress|Shopify|React(?:\.js)?|Next\.js|Webflow|Wix|mobile[- ]friendly|responsive|WCAG [\d.]+|multilingual|GDPR|no[- ]code|Figma|Flutter|iOS and Android|Android and iOS|Vercel|SSL|HTTPS)\b/i;
const pageList =
  /(?:\b(?:\d+|one|two|three|four|five|six|seven|eight|nine|ten)[ -](?:pages?|screens?)\b|\b(?:pages|screens)\s*(?:include|are|:|–|-)\s*.+|\bhome\s*,.+\bcontact\b)/i;
function tentative(text: string) {
  return (
    soft.test(negative.test(text) ? text.replace(/\bor\b/gi, "") : text) ||
    /\b(existing|currently|current|used to|example|previous|reference|old|if|wish|prefer|considering)\b/i.test(
      text,
    )
  );
}
function chunks(text: string) {
  return text
    .split(
      /(?:[.!?](?=\s|$)(?<!\?)|(?<=\?)\s+|[\n;•]+|\s+but\s+|\s+(?=without\b)|,\s*(?=(?:no|without|exclude|we |i |maybe|please|do not)\b)|\s+and\s+(?=(?:no|without|we |i |maybe|exclude|do not)\b))/i,
    )
    .map((s) => s.trim().replace(/,$/, ""))
    .filter(Boolean);
}
function local(sources: Source[]) {
  const result: Claim[] = [];
  sources.forEach(({ text }, source) => {
    for (const clause of chunks(text)) {
      const flag = tentative(clause),
        neg = negative.test(clause);
      const add = (
        group: Group,
        value: string,
        unclear = false,
        question?: string,
      ) =>
        result.push({
          group,
          value,
          source,
          quote: clause,
          unclear: unclear || flag,
          question,
        });
      if (clause.length > 550) {
        add(
          "Project",
          clause.slice(0, 80) + "…",
          true,
          "Can you split this long section into individual requirements?",
        );
        continue;
      }
      if (accept.test(clause)) {
        add(
          "Acceptance",
          clause,
          /\b(tbd|unclear|unknown|later|pending|to be confirmed|to be decided)\b/i.test(
            clause,
          ),
        );
        continue;
      }
      if (neg && !/no[- ]code/i.test(clause)) {
        const terms = [...clause.matchAll(feature)];
        if (
          terms.length &&
          terms.every((m) => m.index! >= clause.search(negative))
        ) {
          for (const m of terms)
            add(
              "Exclusions",
              m[0],
              /\b(not only|not sure|unless)\b/i.test(clause) ||
                /\b(if|maybe)\b/i.test(clause),
            );
        } else
          add(
            "Exclusions",
            clause,
            true,
            "Can you clarify exactly what should be excluded?",
          );
        continue;
      }
      const before = result.length;
      const kind = clause.match(product)?.[0],
        owner = clause.match(content)?.[0];
      if (kind) add("Project", kind);
      if (owner) add("Content owner", owner);
      if (pageList.test(clause))
        add(
          "Pages",
          clause.match(pageList)![0],
          /\b(few|around|about \d+)\b/i.test(clause),
        );
      if (!owner)
        for (const m of clause.matchAll(feature)) {
          if (
            m[0].toLowerCase() === "delivery" &&
            /delivery (?:by|date|on)/i.test(clause)
          )
            continue;
          add("Deliverables", m[0]);
          if (/booking|reservation/i.test(m[0]))
            add(
              "Deliverables",
              "Booking details",
              true,
              "What should customers be able to book, and how should a booking be confirmed?",
            );
        }
      const style = clause.match(vague)?.[0];
      if (style) add("Design", style, true);
      const speed = clause.match(rush)?.[0];
      if (speed) add("Deadline", speed, true);
      for (const d of clause.matchAll(dates))
        add(
          "Deadline",
          d[0],
          !/\d{4}/.test(d[0]) ||
            /[/.]/.test(d[0]) ||
            !!owner ||
            !/\b(launch|finish|deliver\w*|due|deadline|need\w*|release|ready|live|complete\w*|go-live|by)\b/i.test(
              clause,
            ),
        );
      const system = clause.match(platform)?.[0];
      if (system) add("Constraints", system);
      if (/(?:₹|\$|€|£|budget|\bINR\b|\bUSD\b)/i.test(clause))
        add("Budget", clause, !/\d/.test(clause));
      if (
        before === result.length &&
        clause.length > 3 &&
        !/^(hi|hello|thanks|thank you|regards)\b.{0,12}$/i.test(clause)
      )
        add(
          "Deliverables",
          clause,
          true,
          "What work should we include for “" + clause.slice(0, 70) + "”?",
        );
    }
  });
  return result;
}
export function review(sources: Source[], model?: Claim[]) {
  const rows: Item[] = [];
  // Gemini may extract a concrete feature while skipping a vague modifier.
  // Supplement only open questions, never new commitments.
  const candidates = model?.length ? [...model] : local(sources);
  if (model?.length) {
    for (const flag of local(sources)) {
      if (
        flag.unclear &&
        (flag.group === "Design" ||
          (flag.group === "Deadline" && rush.test(flag.value))) &&
        !model.some(
          (item) =>
            item.group === flag.group &&
            item.source === flag.source &&
            item.value.toLowerCase().includes(flag.value.toLowerCase()) &&
            (item.quote.includes(flag.quote) ||
              flag.quote.includes(item.quote)),
        )
      )
        candidates.push(flag);
    }
  }
  for (const candidate of candidates) {
    // A named feature alone doesn't establish a page or screen in scope.
    const c: Claim =
      model &&
      candidate.group === "Pages" &&
      !/\b(?:pages?|screens?|webpages?|homepage)\b/i.test(candidate.quote)
        ? { ...candidate, group: "Deliverables" }
        : candidate;
    const text = sources[c.source]?.text;
    const start = text?.indexOf(c.quote) ?? -1;
    if (start < 0 || !c.quote.trim() || !c.value.trim()) continue;
    const clause = model?.length
      ? chunks(text).find((s) => s.includes(c.quote)) || c.quote
      : c.quote;
    const unsupported =
      !c.quote.toLowerCase().includes(c.value.toLowerCase()) && !c.unclear;
    const uncertain =
      c.unclear ||
      unsupported ||
      tentative(clause) ||
      (c.group === "Exclusions"
        ? !negative.test(clause)
        : negative.test(clause) && !/\bno[- ]code\b/i.test(clause)) ||
      (c.group === "Deadline" &&
        (rush.test(c.value) || !/\d{4}/.test(c.value))) ||
      (vague.test(c.value) && c.group === "Design");
    if (rows.length >= 180)
      throw Error(
        "Too many individual findings. Please review a shorter section.",
      );
    if (
      rows.some(
        (r) =>
          r.group === c.group &&
          r.value.toLowerCase() === c.value.toLowerCase() &&
          r.source === c.source &&
          r.quote === c.quote,
      )
    )
      continue;
    rows.push({
      ...c,
      start,
      status: uncertain ? "Unclear" : "Confirmed",
      reason: uncertain ? "Needs clarification" : "Explicitly stated",
    });
  }
  if (model?.length && !rows.length) return review(sources);
  for (const r of rows) {
    const conflicts = rows.some(
      (t) =>
        t !== r &&
        ((r.group === "Deadline" &&
          t.group === "Deadline" &&
          /\d{4}/.test(r.value) &&
          /\d{4}/.test(t.value) &&
          t.value !== r.value) ||
          ((r.group === "Exclusions") !== (t.group === "Exclusions") &&
            r.value.toLowerCase().replace(/^online /, "") ===
              t.value.toLowerCase().replace(/^online /, ""))),
    );
    if (conflicts) {
      r.status = "Unclear";
      r.reason = "Conflicting instructions";
      r.question =
        r.group === "Deadline"
          ? "We found more than one date. Which is the final deadline?"
          : "Should " + r.value + " be included or excluded?";
    }
  }
  if (
    rows.some(
      (r) =>
        r.group === "Deliverables" &&
        r.status === "Confirmed" &&
        /contact form/i.test(r.value),
    ) &&
    !sources.some((s) =>
      /(?:send|email|forward|deliver|route|go)\s+(?:submissions?\s+)?to|recipient|@/i.test(
        s.text,
      ),
    )
  ) {
    rows.push({
      group: "Deliverables",
      value: "Form destination",
      status: "Missing",
      source: -1,
      quote: "",
      start: -1,
      reason: "No recipient found",
      question: "Where should contact form submissions be sent?",
    });
  }
  // A count establishes scope size, but not the names of the pages.
  const count = rows.find(
    (r) =>
      r.group === "Pages" &&
      r.status === "Confirmed" &&
      /^(?:\d+|two|three|four|five|six|seven|eight|nine|ten)[ -](?:pages|screens)$/i.test(
        r.value,
      ),
  );
  if (
    count &&
    !sources.some((s) =>
      /\b(?:pages|screens)\s*(?:include|are|:|[-–—])\s*.+|\bhome\s*,|(?:pages|screens)\s*\([^)]*\)/i.test(
        s.text,
      ),
    ) &&
    !rows.some((r) => r !== count && r.group === "Pages")
  ) {
    rows.push({
      group: "Pages",
      value: /screens/i.test(count.value) ? "Screen names" : "Page names",
      status: "Missing",
      source: -1,
      quote: "",
      start: -1,
      reason: "Only a count was specified",
      question:
        "Which " +
        count.value +
        " should be included? Please list them by name.",
    });
  }
  const required: Group[] = [
    "Project",
    "Deliverables",
    "Deadline",
    "Content owner",
    "Acceptance",
  ];
  if (
    sources.some((s) =>
      /\b(site|web\s?site|app|portal|webapp|screens?|pages?)\b/i.test(s.text),
    )
  )
    required.push("Pages");
  for (const group of required)
    if (!rows.some((r) => r.group === group))
      rows.push({
        source: -1,
        quote: "",
        value: group,
        group,
        start: -1,
        status: "Missing",
        reason: "No clear match found",
      });
  if (
    rows.some((r) => r.group === "Content owner") &&
    !rows.some(
      (r) =>
        r.group === "Content owner" && /\b(copy|text|content)\b/i.test(r.value),
    )
  )
    rows.push({
      source: -1,
      quote: "",
      value: "Text and other content",
      group: "Content owner",
      start: -1,
      status: "Missing",
      reason: "Ownership is incomplete",
    });
  const priority: Group[] = [
    "Project",
    "Deliverables",
    "Pages",
    "Deadline",
    "Content owner",
    "Acceptance",
    "Design",
    "Constraints",
    "Budget",
    "Exclusions",
  ];
  rows.forEach((r) => {
    if (r.status !== "Confirmed") r.question = r.question || questions[r.group];
  });
  tailorQuestions(rows);
  const rank = (r: Item) =>
    r.reason.startsWith("Conflict") ? -1 : priority.indexOf(r.group);
  return rows.sort(
    (a, b) =>
      Number(b.status === "Confirmed") - Number(a.status === "Confirmed") ||
      rank(a) - rank(b),
  );
}
export function draftFor(rows: Item[]) {
  const fields: Record<string, string> = {};
  for (const g of groups) {
    const items = rows.filter((r) => r.group === g);
    if (!items.length) continue;
    const lines = [
      ...new Set(
        items.filter((r) => r.status === "Confirmed").map((r) => r.value),
      ),
    ];
    for (const r of items.filter((r) => r.status !== "Confirmed"))
      lines.push(placeholderFor(r));
    fields[g] = [...new Set(lines)].join("\n");
  }
  return fields;
}
export function tasksFor(rows: Item[]) {
  return [
    ...new Set(
      rows
        .filter(
          (r) =>
            r.status === "Confirmed" &&
            ["Project", "Deliverables", "Pages"].includes(r.group),
        )
        .map((r) => r.value),
    ),
  ];
}
export function questionsFor(rows: Item[]) {
  return [
    ...new Set(
      rows.filter((r) => r.status !== "Confirmed").map((r) => r.question!),
    ),
  ];
}
