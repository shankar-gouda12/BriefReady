"use client";
import { useEffect, useRef, useState } from "react";
import {
  Plus,
  ShieldCheck,
  FileText,
  ChevronRight,
  CircleCheck,
  CircleHelp,
  CircleAlert,
  ArrowRight,
  ArrowDown,
  Paperclip,
  Copy,
  Download,
  RotateCcw,
  PenLine,
  X,
  LoaderCircle,
  Info,
  Sparkles,
  CheckCheck,
  ChevronDown,
  Settings,
  Dices,
  TextAlignStart,
  ChartColumn,
  FilePenLine,
  ListChecks,
  MessagesSquare,
  Search,
} from "lucide-react";
import { QuestionAssistant } from "./assistant";
import { openDecisions, withAnswer, type Gap } from "../lib/questions";
import { Aurora, Brand } from "./art";
import {
  review,
  draftFor,
  tasksFor,
  samples,
  type Source,
  type Item,
} from "../lib/engine";
import { extract, type Attachment } from "../lib/files";

const statuses = ["Confirmed", "Unclear", "Missing"] as const;
const statusIcons = [CircleCheck, CircleHelp, CircleAlert];
function Status({ status }: { status: Item["status"] }) {
  const Icon = statusIcons[statuses.indexOf(status)];
  return (
    <span className={"badge " + status}>
      <Icon size={15} />
      {status}
    </span>
  );
}
function Dialog({
  title,
  close,
  children,
}: {
  title: string;
  close: () => void;
  children: React.ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    ref.current?.showModal();
  }, []);
  return (
    <dialog
      ref={ref}
      onCancel={close}
      aria-label={title}
      onClick={(e) => {
        if (e.target === ref.current) close();
      }}
    >
      <div className="dialog">
        <div className="row">
          <h2>{title}</h2>
          <button className="icon" onClick={close} aria-label="Close">
            <X />
          </button>
        </div>
        {children}
      </div>
    </dialog>
  );
}
export default function Workspace({ hasAI }: { hasAI: boolean }) {
  const [stage, setStage] = useState(0),
    [modal, setModal] = useState("");
  const [text, setText] = useState(""),
    [attachments, setAttachments] = useState<Attachment[]>([]);
  const [busy, setBusy] = useState(""),
    [error, setError] = useState(""),
    [drag, setDrag] = useState(false);
  const [ai, setAI] = useState(false),
    [usedGemini, setUsedGemini] = useState(false),
    [notice, setNotice] = useState("");
  const engine = usedGemini ? "Gemini + evidence checks" : "Local rules";
  const [items, setItems] = useState<Item[]>([]),
    [sources, setSources] = useState<Source[]>([]),
    [source, setSource] = useState(0);
  const [selected, setSelected] = useState(-1),
    [filter, setFilter] = useState(""),
    [toast, setToast] = useState("");
  const [fields, setFields] = useState<Record<string, string>>({}),
    [tasks, setTasks] = useState<string[]>([]),
    [done, setDone] = useState<number[]>([]);
  const [active, setActive] = useState(-1);
  const [applied, setApplied] = useState<number[]>([]);
  const [answers, setAnswers] = useState<Record<number, string>>({});
  const [suggestions, setSuggestions] = useState<Record<number, string>>({});
  const [revision, setRevision] = useState(0);
  const [editedQuestions, setEditedQuestions] = useState<string | null>(null);
  const [manual, setManual] = useState(""),
    [preview, setPreview] = useState<Attachment>();
  const [showAll, setShowAll] = useState(false);
  const file = useRef<HTMLInputElement>(null),
    area = useRef<HTMLTextAreaElement>(null),
    highlight = useRef<HTMLElement>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const attached = attachments.flatMap((a) => a.pages);
  const size = text.length + attached.reduce((a, b) => a + b.text.length, 0);
  const stale =
    !!items.length &&
    JSON.stringify(sources) !==
      JSON.stringify([
        ...(text.trim() ? [{ name: "Pasted request", text }] : []),
        ...attached,
      ]);
  const original = draftFor(items),
    originalTasks = tasksFor(items);
  const current = items[selected],
    src = sources[source];
  const decisions = openDecisions(items);
  const pending = decisions.filter((g) => !applied.includes(g.id));
  const queries = pending.map((g) => suggestions[g.id] || g.question);
  const qs =
    editedQuestions ?? queries.slice(0, showAll ? undefined : 5).join("\n");
  function clearAssistant() {
    setRevision((r) => r + 1);
    setApplied([]);
    setSuggestions({});
    setAnswers({});
    setEditedQuestions(null);
    setActive(-1);
    setShowAll(false);
  }
  function applyAnswer(gap: Gap) {
    const group = gap.item.group;
    if (!answers[gap.id]?.trim()) return;
    setFields((old) => ({
      ...old,
      [group]: withAnswer(old[group], gap, answers[gap.id]),
    }));
    setApplied((old) => [...old, gap.id]);
    setEditedQuestions((old) =>
      old === null
        ? null
        : old
            .split("\n")
            .filter(
              (line) => line !== gap.question && line !== suggestions[gap.id],
            )
            .join("\n"),
    );
    const n = pending.indexOf(gap);
    setActive((pending[n + 1] || pending[0])?.id ?? -1);
    announce("Added to " + group + " in the draft");
  }
  function showGap(item: Item) {
    const gap = pending.find((g) => g.members.includes(item));
    if (gap) {
      setActive(gap.id);
      jump("assistant");
    }
  }
  function suggestion(item: Item) {
    const gap = decisions.find((g) => g.members.includes(item));
    return (gap && suggestions[gap.id]) || item.question;
  }
  const dirty =
    JSON.stringify(fields) !== JSON.stringify(original) ||
    JSON.stringify(tasks) !== JSON.stringify(originalTasks) ||
    done.length > 0 ||
    editedQuestions !== null ||
    Object.values(answers).some(Boolean);
  function go(s: number) {
    setStage(s);
    setError("");
    window.scrollTo(0, 0);
  }
  function announce(message: string) {
    setToast(message);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setToast(""), 2800);
  }
  useEffect(() => {
    const mark = highlight.current;
    const box = mark?.parentElement;
    if (stage === 1 && mark && box) {
      // Keep the current finding in view when the source is far above it.
      box.scrollTop +=
        mark.getBoundingClientRect().top - box.getBoundingClientRect().top - 24;
    }
  }, [selected, source, stage]);
  function reset() {
    setItems([]);
    setSelected(-1);
    setFilter("");
    setUsedGemini(false);
    setAttachments([]);
    setSources([]);
    setFields({});
    setText("");
    setDone([]);
    setTasks([]);
    clearAssistant();
    setAI(false);
    setModal("");
    setPreview(undefined);
    setManual("");
    setNotice("");
    go(0);
  }
  function fill(rows: Item[]) {
    setFields(draftFor(rows));
    setTasks(tasksFor(rows));
    setDone([]);
    clearAssistant();
  }
  function sample(index: number) {
    reset();
    setText(samples[index][1]);
    setTimeout(() => area.current?.focus(), 0);
  }
  async function load(files: File[]) {
    if (!files.length || busy) return;
    setError("");
    setDrag(false);
    if (files.length + attachments.length > 3) {
      setError("Attach up to three files per review.");
      return;
    }
    const list = [...attachments],
      errors: string[] = [];
    for (const f of files) {
      if (list.some((a) => a.name === f.name)) {
        errors.push(f.name + " is already attached.");
        continue;
      }
      setBusy("Reading " + f.name);
      try {
        const a = await extract(f);
        if (
          [...list, a]
            .flatMap((x) => x.pages)
            .reduce((n, p) => n + p.text.length, 0) +
            text.length >
          40000
        )
          throw Error(
            "Use a shorter document. The combined limit is 40,000 characters.",
          );
        list.push(a);
      } catch (e) {
        const message = e instanceof Error ? e.message : "";
        errors.push(
          f.name +
            " — " +
            (/^(Each file|Choose a|This file|Use a shorter|Please select|No readable)/.test(
              message,
            )
              ? message
              : "Unable to read this file. Check its format or paste its text."),
        );
      }
    }
    setAttachments(list);
    setError(errors.join(" "));
    setBusy("");
  }
  async function analyze() {
    if (busy) return;
    const docs = [
      ...(text.trim() ? [{ name: "Pasted request", text }] : []),
      ...attached,
    ];
    if (!docs.length || size > 40000) {
      setError(
        size > 40000
          ? "Shorten the combined request to 40,000 characters."
          : "Paste a request or attach a document to start.",
      );
      area.current?.focus();
      return;
    }
    if (
      items.length &&
      dirty &&
      !window.confirm("A fresh analysis will replace your edits. Continue?")
    )
      return;
    setBusy("Analyzing request…");
    setNotice("");
    setError("");
    let rows: Item[] | undefined;
    if (ai && hasAI) {
      let reason =
        "Gemini was unavailable or its evidence could not be verified.";
      try {
        const r = await fetch("/api/review", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(docs),
          signal: AbortSignal.timeout(42000),
        });
        if (r.status === 422)
          reason = "A Gemini quote could not be verified against your request.";
        if (r.status === 429)
          reason = "The review limit was reached. Try again later.";
        if (r.status === 503)
          reason =
            "Gemini access is unavailable. The site owner can check the API key and model settings.";
        if (!r.ok) throw Error();
        rows = await r.json();
      } catch {
        setNotice(
          reason +
            " We used local rules for this review. Check the results against your source.",
        );
      } finally {
        setAI(false);
      }
    }
    setUsedGemini(!!rows);
    try {
      rows = rows || review(docs);
    } catch {
      setBusy("");
      setError(
        "Too many findings to review at once. Please analyze a shorter section.",
      );
      return;
    }
    setItems(rows);
    setSources(docs);
    setSource(0);
    setSelected(-1);
    setFilter("");
    fill(rows);
    go(1);
    setBusy("");
  }
  async function copy(t: string) {
    try {
      await navigator.clipboard.writeText(t);
      announce("Copied to clipboard");
    } catch {
      setManual(t);
      setModal("Copy text");
    }
  }
  const numbered = qs
    .split("\n")
    .filter((x) => x.trim())
    .map((q, i) => i + 1 + ". " + q)
    .join("\n");
  const taskEdited = JSON.stringify(tasks) !== JSON.stringify(originalTasks);
  const output = [
    "PROJECT BRIEF — Draft for review",
    ...Object.entries(fields).map(
      ([g, v]) =>
        g +
        (original[g] !== v ? " (edited)" : "") +
        "\n" +
        (v.trim() || "To be confirmed"),
    ),
    "DELIVERABLES" +
      (taskEdited ? " (edited)" : "") +
      "\n" +
      (tasks
        .map((t, i) => (done.includes(i) ? "[x] " : "[ ] ") + t)
        .join("\n") || "To be confirmed"),
    "CLIENT QUESTIONS\n" + (numbered || "None listed"),
  ].join("\n\n");
  function download() {
    const link = document.createElement("a");
    link.download = "BriefReady-draft.txt";
    link.href = URL.createObjectURL(
      new Blob([output], { type: "text/plain;charset=utf-8" }),
    );
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 2000);
  }
  const open = (m: string) => {
    setModal(m);
  };

  const questions = (
    <section className="card panel">
      <div className="row wrap">
        <h2>
          <MessagesSquare />
          Client questions
        </h2>
        <button
          className="link"
          disabled={!numbered}
          onClick={() => copy(numbered)}
        >
          <Copy /> Copy questions
        </button>
      </div>
      <p>
        {editedQuestions === null
          ? "Open questions in priority order. Edit one per line."
          : "Your edited list is preserved."}
        {editedQuestions !== null && (
          <button
            className="link"
            onClick={() => {
              if (
                window.confirm(
                  "Replace your question edits with the current open questions?",
                )
              )
                setEditedQuestions(null);
            }}
          >
            Restore open questions
          </button>
        )}
      </p>
      <textarea
        aria-label="Client questions"
        value={qs}
        rows={9}
        onChange={(e) => setEditedQuestions(e.target.value)}
      />
      {queries.length > 5 && !showAll && editedQuestions === null && (
        <button
          className="link"
          onClick={() => {
            setShowAll(true);
          }}
        >
          View all questions <ChevronDown />
        </button>
      )}
    </section>
  );
  const columns = statuses.map((status) =>
    items
      .map((r, i) => ({ r, i }))
      .filter(
        ({ r }) =>
          r.status === status &&
          [r.group, r.value, r.quote, suggestion(r), sources[r.source]?.name]
            .join(" ")
            .toLowerCase()
            .includes(filter.trim().toLowerCase()),
      ),
  );
  const descriptions = [
    "Requirements backed by the client’s exact words.",
    "Vague or conflicting details that need clarification.",
    "Key decisions the client hasn’t addressed yet.",
  ];
  function jump(id: string) {
    const target = document.getElementById(id);
    target?.focus({ preventScroll: true });
    target?.scrollIntoView({
      block: "start",
      behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches
        ? "auto"
        : "smooth",
    });
  }
  return (
    <div className={stage ? "shell reviewed" : "shell"}>
      <div className="topbar">
        <nav>
          <div className="brand">
            <Brand />
            BriefReady
          </div>
          <div className="tools">
            <button
              className="help"
              aria-label="How it works"
              onClick={() => open("How it works")}
            >
              <CircleHelp />
              <span>How it works</span>
            </button>
            <button
              className="icon"
              aria-label="Settings"
              title="Review settings"
              onClick={() => open("Review settings")}
            >
              <Settings />
            </button>
            <span className="divider" />
            <button
              className="outline new"
              disabled={!!busy}
              onClick={() =>
                text || attachments.length || stage
                  ? open("Start a new review?")
                  : area.current?.focus()
              }
            >
              <Plus />
              New review
            </button>
          </div>
        </nav>
      </div>
      <main>
        <Aurora />
        <div className="content">
          {!stage ? (
            <>
              <header className="intro">
                <h1>
                  Project brief <span>analyzer</span>
                </h1>
                <p>
                  Turn client requests into clear briefs and get questions for
                  the details they leave out.
                </p>
              </header>
              <section
                className={"card form" + (drag ? " drag" : "")}
                onDragOver={(e) => {
                  e.preventDefault();
                  if (!busy) setDrag(true);
                }}
                onDragLeave={(e) => {
                  if (!e.currentTarget.contains(e.relatedTarget as Node))
                    setDrag(false);
                }}
                onDrop={(e) => {
                  e.preventDefault();
                  setDrag(false);
                  load(Array.from(e.dataTransfer.files));
                }}
              >
                <div className="row formtitle">
                  <label className="heading" htmlFor="request">
                    <TextAlignStart />
                    Client request
                  </label>
                  <div className="inline">
                    {text && (
                      <button
                        className="clear"
                        disabled={!!busy}
                        onClick={() => {
                          setText("");
                          setError("");
                        }}
                      >
                        Clear
                      </button>
                    )}
                    <button
                      className="sampleLink"
                      disabled={!!busy}
                      onClick={() => open("Sample requests")}
                    >
                      <Dices />
                      Try a sample
                    </button>
                  </div>
                </div>
                <div className="compose">
                  <textarea
                    id="request"
                    ref={area}
                    disabled={!!busy}
                    maxLength={40000}
                    placeholder="Paste your client’s message, email, or project description here…"
                    value={text}
                    onChange={(e) => {
                      setText(e.target.value);
                      setError("");
                    }}
                  />
                  <div className="row filetools">
                    <div className="inline">
                      <input
                        hidden
                        type="file"
                        multiple
                        ref={file}
                        accept=".pdf,.docx,.txt"
                        onChange={(e) => {
                          load(Array.from(e.target.files || []));
                          e.target.value = "";
                        }}
                      />

                      <button
                        className="outline attach"
                        title="Select or drop up to 3 files, 10 MB each"
                        onClick={() => file.current?.click()}
                        disabled={!!busy}
                      >
                        <Paperclip />
                        Attach files
                      </button>
                      <small>PDF, DOCX, TXT</small>
                    </div>
                    <small>{size.toLocaleString("en-US")} / 40,000</small>
                  </div>
                </div>
                {drag && (
                  <div className="drop">
                    <Paperclip /> Drop up to 3 files here
                  </div>
                )}
                {attachments.map((a, i) => (
                  <div className="file" key={a.name}>
                    <button
                      className="link"
                      onClick={() => {
                        setPreview(a);
                        open("Extracted text");
                      }}
                    >
                      <FileText />
                      {a.name}
                    </button>
                    <small>{Math.ceil(a.size / 1024)} KB</small>
                    <button
                      disabled={!!busy}
                      className="icon"
                      aria-label={"Remove " + a.name}
                      onClick={() =>
                        setAttachments(attachments.filter((_, j) => i !== j))
                      }
                    >
                      <X />
                    </button>
                  </div>
                ))}
                {stale && (
                  <div className="warning">
                    Your source changed. Analyze again to update the brief.
                  </div>
                )}
                {error && (
                  <div className="warning" role="alert">
                    {error}
                  </div>
                )}
                {ai && (
                  <div className="warning">
                    Gemini will receive your request and extracted document
                    text. Only share authorized content.
                  </div>
                )}

                <div className="actionwrap">
                  <div className="actions">
                    <button
                      className="link subdued"
                      disabled={!!busy}
                      onClick={() => open("Review settings")}
                    >
                      {ai ? <Sparkles /> : <ShieldCheck />}
                      {ai ? "Gemini review" : "Local review"}
                      <ChevronDown />
                    </button>
                    <button
                      className="primary analyze"
                      onClick={analyze}
                      disabled={!!busy}
                    >
                      {busy ? (
                        <>
                          <LoaderCircle className="spin" />
                          {busy}
                        </>
                      ) : (
                        <>
                          <Sparkles /> Analyze request
                          <ArrowRight />
                        </>
                      )}
                    </button>
                  </div>
                </div>
              </section>
              {items.length > 0 && !stale && (
                <button
                  className="link resume"
                  onClick={() => go(1)}
                  disabled={!!busy}
                >
                  Return to review <ArrowRight />
                </button>
              )}
            </>
          ) : (
            <>
              <header className="row wrap compact">
                <div>
                  <h1>
                    Project <span>review</span>
                  </h1>
                  <p>
                    {engine} · {items.length} findings across {sources.length}{" "}
                    source{sources.length === 1 ? "" : "s"}
                  </p>
                </div>
                <button className="outline" onClick={() => go(0)}>
                  <PenLine />
                  Edit request
                </button>
              </header>
              {notice && (
                <div role="status" className="warning">
                  {notice}
                </div>
              )}
              <section className="card source" id="source" tabIndex={-1}>
                <div className="row">
                  <h2>
                    <FileText />
                    Source material
                  </h2>
                  <select
                    aria-label="Source material"
                    value={source}
                    onChange={(e) => {
                      setSource(+e.target.value);
                      setSelected(-1);
                    }}
                  >
                    {sources.map((s, i) => (
                      <option key={i} value={i}>
                        {s.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="excerpt">
                  {current?.source === source ? (
                    <>
                      {src.text.slice(0, current.start)}
                      <mark ref={highlight}>{current.quote}</mark>
                      {src.text.slice(current.start + current.quote.length)}
                    </>
                  ) : (
                    src.text
                  )}
                </div>
              </section>
            </>
          )}
          <section className="analysis">
            <div className="row analysisTitle">
              <h2>
                <ChartColumn />
                Request analysis
              </h2>
              {stage ? (
                <div className="inline analysisTools">
                  <label className="search">
                    <Search />
                    <input
                      type="search"
                      aria-label="Filter findings"
                      placeholder="Filter findings"
                      value={filter}
                      onChange={(e) => {
                        setFilter(e.target.value);
                        setSelected(-1);
                      }}
                    />
                  </label>
                  {pending.length > 0 && (
                    <button
                      className="link clarify"
                      onClick={() => jump("assistant")}
                    >
                      <Sparkles />
                      Clarify gaps ({pending.length})
                    </button>
                  )}
                  <button className="link jump" onClick={() => jump("draft")}>
                    <PenLine /> Edit brief <ArrowDown />
                  </button>
                </div>
              ) : (
                <small className="waiting">
                  <i />
                  {busy
                    ? "Processing"
                    : text.trim() || attachments.length
                      ? "Ready to analyze"
                      : "Awaiting input"}
                </small>
              )}
            </div>
            <div className="card results">
              <table aria-label="Request analysis">
                <thead>
                  <tr>
                    {statuses.map((s, j) => (
                      <th className={s} key={s} scope="col">
                        <div>
                          <Status status={s} />
                          <span className="count">{columns[j].length}</span>
                        </div>
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    {statuses.map((s, j) => (
                      <td key={s} className={s}>
                        <div className="mobileHead" aria-hidden="true">
                          <Status status={s} />
                          <span className="count">{columns[j].length}</span>
                        </div>
                        {!stage ? (
                          <p className="empty">{descriptions[j]}</p>
                        ) : columns[j].length === 0 ? (
                          <p className="empty">
                            {filter
                              ? "No matches."
                              : "No " + s.toLowerCase() + " items."}
                          </p>
                        ) : (
                          <ul>
                            {columns[j].map(({ r, i }) => (
                              <li key={i}>
                                <button
                                  className={
                                    "finding" +
                                    (selected === i ? " selected" : "")
                                  }
                                  aria-expanded={selected === i}
                                  onClick={() => {
                                    setSelected(i === selected ? -1 : i);
                                    if (r.source >= 0) setSource(r.source);
                                  }}
                                >
                                  <span className="row">
                                    <strong>
                                      {r.group === "Exclusions" &&
                                        "Excluded · "}
                                      {r.value}
                                    </strong>
                                    <ChevronDown />
                                  </span>
                                  {r.quote ? (
                                    <q>{r.quote}</q>
                                  ) : (
                                    <span>{suggestion(r) || r.reason}</span>
                                  )}
                                  <small>
                                    {r.group}
                                    {r.source >= 0
                                      ? " · " + sources[r.source].name
                                      : ""}
                                    {r.reason.startsWith("Conflict")
                                      ? " · " + r.reason
                                      : ""}
                                  </small>
                                </button>
                                {selected === i && (
                                  <div className="detail">
                                    {r.quote && r.question && (
                                      <p>{suggestion(r)}</p>
                                    )}
                                    {!r.question && <p>{r.reason}</p>}
                                    {r.status !== "Confirmed" &&
                                      (pending.some((g) =>
                                        g.members.includes(r),
                                      ) ? (
                                        <button
                                          className="link answerLink"
                                          onClick={() => showGap(r)}
                                        >
                                          <MessagesSquare />
                                          Answer question
                                        </button>
                                      ) : (
                                        <p>Answer added to draft</p>
                                      ))}
                                    <div className="inline wrap">
                                      {r.quote && (
                                        <button
                                          className="link"
                                          onClick={() => jump("source")}
                                        >
                                          View source
                                        </button>
                                      )}
                                      <button
                                        className="link"
                                        onClick={() => jump(r.group)}
                                      >
                                        Edit in brief <ArrowDown />
                                      </button>
                                    </div>
                                  </div>
                                )}
                              </li>
                            ))}
                          </ul>
                        )}
                      </td>
                    ))}
                  </tr>
                </tbody>
              </table>
            </div>
            {stage === 1 && (
              <p className="note">
                <Info />
                Local rules and AI can miss details. Select a finding to check
                the evidence before sharing.
              </p>
            )}
          </section>
          {stage === 1 && (
            <QuestionAssistant
              key={revision}
              items={items}
              gaps={pending}
              active={active}
              change={setActive}
              answers={answers}
              typeAnswer={(id, value) =>
                setAnswers((old) => ({ ...old, [id]: value }))
              }
              hasAI={hasAI}
              copy={copy}
              add={applyAnswer}
              suggestions={suggestions}
              personalize={(values) =>
                setSuggestions((old) => ({ ...old, ...values }))
              }
            />
          )}
          {stage === 1 && (
            <section className="draft" id="draft" tabIndex={-1}>
              <div className="row wrap draftheading">
                <div>
                  <h2>
                    <PenLine />
                    Project brief
                  </h2>
                  <p>Your edits stay separate from the original analysis.</p>
                </div>
                <div className="inline wrap">
                  <button
                    className="link subdued"
                    onClick={() => open("Reset edits?")}
                  >
                    <RotateCcw />
                    Reset edits
                  </button>
                  <button className="outline" onClick={download}>
                    <Download />
                    Download .txt
                  </button>
                  <button className="primary" onClick={() => copy(output)}>
                    <Copy />
                    Copy brief
                  </button>
                </div>
              </div>
              <div className="grid editor">
                <section className="card panel">
                  <h2>
                    <FilePenLine />
                    Project details
                  </h2>
                  {Object.entries(fields).map(([g, v]) => (
                    <div className="field" key={g}>
                      <div className="row wrap">
                        <label htmlFor={g}>{g}</label>
                        {original[g] !== v ? (
                          <span className="badge edit">Edited by you</span>
                        ) : (
                          <div className="inline wrap">
                            {statuses
                              .filter((s) =>
                                items.some(
                                  (r) => r.group === g && r.status === s,
                                ),
                              )
                              .map((s) => (
                                <Status key={s} status={s} />
                              ))}
                          </div>
                        )}
                      </div>
                      <textarea
                        id={g}
                        rows={Math.min(
                          8,
                          Math.max(2, v.split("\n").length + 1),
                        )}
                        value={v}
                        onChange={(e) =>
                          setFields({ ...fields, [g]: e.target.value })
                        }
                      />
                      <details>
                        <summary>Review evidence</summary>
                        {items
                          .filter((r) => r.group === g)
                          .map((r, i) => (
                            <p key={i}>
                              {r.quote
                                ? "“" +
                                  r.quote +
                                  "” · " +
                                  sources[r.source].name
                                : "No source for " + r.value}
                            </p>
                          ))}
                      </details>
                    </div>
                  ))}
                </section>
                <div className="column">
                  <section className="card panel">
                    <h2>
                      <ListChecks />
                      Deliverables checklist
                    </h2>
                    <p>
                      {taskEdited ? "Edited by you. " : ""}Review tasks
                      separately after changing the brief.
                    </p>
                    {tasks.map((t, i) => (
                      <div key={i} className="task">
                        <input
                          type="checkbox"
                          aria-label={"Complete " + t}
                          checked={done.includes(i)}
                          onChange={() =>
                            setDone(
                              done.includes(i)
                                ? done.filter((n) => n !== i)
                                : [...done, i],
                            )
                          }
                        />
                        <input
                          aria-label={"Task " + (i + 1)}
                          value={t}
                          onChange={(e) =>
                            setTasks(
                              tasks.map((old, j) =>
                                i === j ? e.target.value : old,
                              ),
                            )
                          }
                        />
                        <button
                          className="icon"
                          aria-label={"Remove task " + (i + 1)}
                          onClick={() => {
                            setTasks(tasks.filter((_, j) => j !== i));
                            setDone(
                              done
                                .filter((n) => n !== i)
                                .map((n) => (n > i ? n - 1 : n)),
                            );
                          }}
                        >
                          <X />
                        </button>
                      </div>
                    ))}
                    {!tasks.length && <p>To be confirmed</p>}
                    <button
                      className="link"
                      onClick={() => setTasks([...tasks, ""])}
                    >
                      <Plus />
                      Add task
                    </button>
                  </section>
                  {questions}
                </div>
              </div>
            </section>
          )}
        </div>
      </main>
      {modal && (
        <Dialog title={modal} close={() => setModal("")}>
          {modal === "Sample requests" ? (
            <>
              <p>
                Choose a request to try the full review. This replaces the
                current workspace.
              </p>
              {samples.map(([title, value], i) => (
                <button
                  key={i}
                  className="sample"
                  onClick={() => {
                    if (
                      !(text || items.length || attachments.length) ||
                      confirm("Replace the current request and edits?")
                    )
                      sample(i);
                  }}
                >
                  <strong>
                    {title}
                    <ChevronRight />
                  </strong>
                  <p>{value}</p>
                </button>
              ))}
            </>
          ) : modal === "Review settings" ? (
            <>
              <p>
                Local review uses English language rules. Your text stays in
                this tab. Refreshing clears the workspace.
              </p>
              <label className="option">
                <input
                  type="checkbox"
                  disabled={!hasAI || !!busy}
                  checked={ai}
                  onChange={(e) => setAI(e.target.checked)}
                />
                Use Gemini for the next analysis
              </label>
              <p>
                {hasAI
                  ? "Your request and extracted text will be sent through the server to Google Gemini. Remove sensitive information first. An unavailable AI service falls back to local review."
                  : "Gemini is unavailable. The site owner can enable it with GEMINI_API_KEY on the server."}
              </p>
              <button className="primary" onClick={() => setModal("")}>
                Done
              </button>
            </>
          ) : modal === "How it works" ? (
            <>
              <p>
                1. Paste one request or attach up to three text-based PDF, DOCX
                or TXT files (10 MB each). Image-only pages are skipped. Click
                an attachment name to check its extracted text.
              </p>
              <p>
                2. Analyze the request and select a finding to check its source.
                Missing items have no supporting quote.
              </p>
              <p>
                3. Use Clarify gaps to copy questions or add client answers to
                the draft. Scroll down to edit the brief, tasks and questions.
                Copy or download your work before reloading the page.
              </p>
            </>
          ) : modal === "Extracted text" ? (
            <div className="excerpt">
              {preview?.pages.map((p) => (
                <div key={p.name}>
                  <strong>{p.name}</strong>
                  <p>{p.text}</p>
                </div>
              ))}
            </div>
          ) : modal === "Copy text" ? (
            <>
              <p>Clipboard access is unavailable. Select and copy this text.</p>
              <textarea
                readOnly
                autoFocus
                onFocus={(e) => e.target.select()}
                rows={10}
                value={manual}
              />
            </>
          ) : (
            <>
              <p>
                {modal.startsWith("Start")
                  ? "This clears the request, documents and all edits."
                  : "This restores the original brief, checklist and questions."}
              </p>
              <div className="inline">
                <button className="outline" onClick={() => setModal("")}>
                  Cancel
                </button>
                <button
                  className="primary"
                  onClick={() => {
                    if (modal.startsWith("Start")) reset();
                    else fill(items);
                    setModal("");
                  }}
                >
                  {modal.startsWith("Start")
                    ? "Start new review"
                    : "Reset edits"}
                </button>
              </div>
            </>
          )}
        </Dialog>
      )}
      {toast && (
        <div className="toast" role="status">
          <CheckCheck />
          {toast}
        </div>
      )}
    </div>
  );
}
