"use client";
import { useEffect, useRef, useState } from "react";
import {
  FileCheck2,
  Plus,
  ClipboardList,
  Files,
  Settings2,
  ShieldCheck,
  FileText,
  ChevronRight,
  MessageSquareText,
  CircleCheck,
  CircleHelp,
  CircleAlert,
  ArrowRight,
  ArrowLeft,
  UploadCloud,
  Paperclip,
  Copy,
  Download,
  RotateCcw,
  Check,
  PenLine,
  LockKeyhole,
  FlaskConical,
  X,
  LoaderCircle,
  Menu,
  FileSearch,
  Info,
  FilePenLine,
  Sparkles,
  ListChecks,
  MessagesSquare,
  CheckCheck,
  ChevronDown,
} from "lucide-react";
import {
  review,
  questionsFor,
  draftFor,
  tasksFor,
  samples,
  type Source,
  type Item,
} from "../lib/engine";
import { extract, type Attachment } from "../lib/files";

const modes = ["New review", "Project review", "Editable brief"];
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
function Guide() {
  return (
    <aside className="card guide">
      <div className="art" aria-hidden="true">
        <div className="halo" />
        <div className="paper back" />
        <div className="paper front">
          <i />
          <i />
          <i />
          <i />
          <i />
        </div>
        <div className="bubble question">
          <CircleHelp />
        </div>
        <div className="bubble tick">
          <Check strokeWidth={3} />
        </div>
      </div>
      <h2>What you’ll get</h2>
      <p>
        A review that separates what’s clear from what still needs an answer.
      </p>
      {statuses.map((s, i) => {
        const Icon = statusIcons[i];
        return (
          <div className="key" key={s}>
            <span className={"square " + s}>
              <Icon />
            </span>
            <div>
              <strong>{s}</strong>
              <p>
                {
                  [
                    "Requirements backed by the client’s exact words.",
                    "Vague wording or conflicting instructions.",
                    "Important decisions left out of the request.",
                  ][i]
                }
              </p>
            </div>
          </div>
        );
      })}
      <div className="outputs">
        <h4>Included in your review</h4>
        <div>
          <FilePenLine />
          Editable project brief
        </div>
        <div>
          <ListChecks />
          Deliverables checklist
        </div>
        <div>
          <MessagesSquare />
          Prioritized client questions
        </div>
      </div>
    </aside>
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
    [modal, setModal] = useState(""),
    [menu, setMenu] = useState(false);
  const [text, setText] = useState(""),
    [attachments, setAttachments] = useState<Attachment[]>([]);
  const [busy, setBusy] = useState(""),
    [error, setError] = useState(""),
    [drag, setDrag] = useState(false);
  const [ai, setAI] = useState(false),
    [usedGemini, setUsedGemini] = useState(false),
    [notice, setNotice] = useState("");
  const engine = usedGemini ? "Gemini + evidence checks" : "Local rules";
  const showGemini = stage === 0 ? ai : usedGemini;
  const [items, setItems] = useState<Item[]>([]),
    [sources, setSources] = useState<Source[]>([]),
    [source, setSource] = useState(0);
  const [selected, setSelected] = useState(-1),
    [filter, setFilter] = useState("All"),
    [toast, setToast] = useState("");
  const [fields, setFields] = useState<Record<string, string>>({}),
    [tasks, setTasks] = useState<string[]>([]),
    [done, setDone] = useState<number[]>([]);
  const [qs, setQs] = useState(""),
    [manual, setManual] = useState(""),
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
  const dirty =
    JSON.stringify(fields) !== JSON.stringify(original) ||
    JSON.stringify(tasks) !== JSON.stringify(originalTasks) ||
    done.length > 0 ||
    qs !== questionsFor(items).slice(0, 5).join("\n");
  function go(s: number) {
    setStage(s);
    setMenu(false);
    setError("");
    window.scrollTo(0, 0);
  }
  function announce(message: string) {
    setToast(message);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setToast(""), 2800);
  }
  useEffect(() => {
    if (selected >= 0 && stage === 1)
      highlight.current?.scrollIntoView({
        block: "nearest",
        behavior: "smooth",
      });
  }, [selected, source, stage]);
  function reset() {
    setItems([]);
    setAttachments([]);
    setSources([]);
    setFields({});
    setText("");
    setDone([]);
    setTasks([]);
    setQs("");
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
    setQs(questionsFor(rows).slice(0, 5).join("\n"));
    setShowAll(false);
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
    setFilter("All");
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
    "PROJECT BRIEF · Draft for review",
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
    setMenu(false);
    setModal(m);
  };
  const questions = (
    <section className="card panel">
      <div className="row wrap">
        <h2>Client questions</h2>
        <button
          className="link"
          disabled={!numbered}
          onClick={() => copy(numbered)}
        >
          <Copy />
          Copy questions
        </button>
      </div>
      {stage === 1 ? (
        <>
          {numbered ? (
            <ol>
              {qs
                .split("\n")
                .filter(Boolean)
                .map((q, i) => (
                  <li key={i}>{q}</li>
                ))}
            </ol>
          ) : (
            <p>No questions listed.</p>
          )}
          {questionsFor(items).length > 5 &&
            !showAll &&
            qs === questionsFor(items).slice(0, 5).join("\n") && (
              <button
                className="link"
                onClick={() => {
                  setQs(questionsFor(items).join("\n"));
                  setShowAll(true);
                }}
              >
                View all questions <ChevronDown />
              </button>
            )}
        </>
      ) : (
        <>
          <p>Edit one question per line.</p>
          <textarea
            aria-label="Client questions"
            value={qs}
            rows={8}
            onChange={(e) => setQs(e.target.value)}
          />
        </>
      )}
    </section>
  );
  const label =
    stage === 0
      ? "Review a project request"
      : stage === 1
        ? "Project review"
        : "Editable project brief";
  return (
    <div className="shell">
      {menu && <div className="shade" onClick={() => setMenu(false)} />}
      <aside className={"sidebar " + (menu ? "open" : "")}>
        <div className="brand">
          <span className="brandicon">
            <FileCheck2 />
          </span>
          BriefReady
          <button
            aria-label="Close navigation"
            className="mobile icon"
            onClick={() => setMenu(false)}
          >
            <X />
          </button>
        </div>
        <nav>
          <button
            className="primary new"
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
          <h4>Workspace</h4>
          {[FileText, FileSearch, ClipboardList].map((Icon, i) => (
            <button
              key={i}
              className={"nav " + (stage === i ? "active" : "")}
              disabled={!!busy || (i > 0 && (!items.length || stale))}
              onClick={() => go(i)}
            >
              <Icon />
              {i ? modes[i] : "Client request"}
              {i > 0 && !items.length && <LockKeyhole className="mini" />}
            </button>
          ))}
          <div className="rule" />
          <button
            className="nav"
            disabled={!!busy}
            onClick={() => open("Sample requests")}
          >
            <Files />
            Sample requests
          </button>
          <button
            className="nav"
            disabled={!!busy}
            onClick={() => open("Review settings")}
          >
            <Settings2 />
            Settings
          </button>
        </nav>
        <div className="foot">
          <button className="nav" onClick={() => open("How it works")}>
            <CircleHelp />
            Help &amp; guide
          </button>
          <div className="rule" />
          <button className="privacy" onClick={() => open("Review settings")}>
            <ShieldCheck />
            <span>
              <strong>{showGemini ? "Gemini review" : "Local review"}</strong>
              <small>
                {stage === 0
                  ? ai
                    ? "Sends text to Gemini"
                    : hasAI
                      ? "Gemini available"
                      : "Processed in your browser"
                  : usedGemini
                    ? "Text shared with Gemini"
                    : notice
                      ? "Gemini fallback"
                      : "Processed in your browser"}
              </small>
            </span>
          </button>
        </div>
      </aside>
      <main>
        <div className="mobile mobiletop">
          <button
            aria-label="Open navigation"
            className="icon"
            onClick={() => setMenu(true)}
          >
            <Menu />
          </button>
          <div className="brand">
            <FileCheck2 />
            BriefReady
          </div>
          <button
            className="icon"
            aria-label="Settings"
            onClick={() => open("Review settings")}
          >
            <Settings2 />
          </button>
        </div>
        <div className="content">
          <header>
            <div>
              <h1>{label}</h1>
              <p>
                {stage === 0
                  ? "Paste a client message or upload documents to create a clear, editable brief."
                  : stage === 1
                    ? engine +
                      " · Select a requirement to see the original wording."
                    : "Draft for review · Changes are labeled as edits."}
              </p>
            </div>
            {stage === 0 ? (
              <button
                className="outline"
                disabled={!!busy}
                onClick={() => open("Sample requests")}
              >
                <FlaskConical />
                Try a sample
              </button>
            ) : stage === 1 ? (
              <button className="primary" onClick={() => go(2)}>
                <PenLine />
                Edit brief
                <ArrowRight />
              </button>
            ) : (
              <button className="primary" onClick={() => copy(output)}>
                <Copy />
                Copy brief
              </button>
            )}
          </header>
          {stage === 0 ? (
            <div className="grid intake">
              <section className="card form">
                <div className="row">
                  <label className="heading" htmlFor="request">
                    <MessageSquareText />
                    Client request
                  </label>
                  {text && (
                    <button
                      className="link subdued"
                      disabled={!!busy}
                      onClick={() => setText("")}
                    >
                      Clear
                    </button>
                  )}
                </div>
                <div className="textwrap">
                  <textarea
                    id="request"
                    ref={area}
                    disabled={!!busy}
                    maxLength={40000}
                    placeholder={
                      "Paste your client’s message here…\n\n“We need a modern bakery website with a menu and a contact form. Launch ASAP.”"
                    }
                    value={text}
                    onChange={(e) => {
                      setText(e.target.value);
                      setError("");
                    }}
                  />
                  <small>{size.toLocaleString("en-US")} / 40,000</small>
                </div>
                <div className="heading attach">
                  <Paperclip />
                  Supporting documents <small>Optional</small>
                </div>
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
                  disabled={!!busy}
                  className={"drop " + (drag ? "drag" : "")}
                  onDrop={(e) => {
                    e.preventDefault();
                    load(Array.from(e.dataTransfer.files));
                  }}
                  onDragOver={(e) => {
                    e.preventDefault();
                    setDrag(true);
                  }}
                  onDragLeave={() => setDrag(false)}
                  onClick={() => file.current?.click()}
                >
                  <span className="cloud">
                    <UploadCloud />
                  </span>
                  <span>
                    Drop files here or <b>browse files</b>
                  </span>
                  <small>PDF, DOCX or TXT · Up to 3 files, 10 MB each</small>
                </button>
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
                        Analyze request
                        <ArrowRight />
                      </>
                    )}
                  </button>
                </div>
              </section>
              <Guide />
            </div>
          ) : (
            <>
              <div className="row wrap subhead">
                <button className="link subdued" onClick={() => go(stage - 1)}>
                  <ArrowLeft />
                  {stage === 1 ? "Edit request" : "Back to review"}
                </button>
                {stage === 2 ? (
                  <div className="inline">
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
                  </div>
                ) : (
                  <small>
                    {items.length} findings across {sources.length} source
                    {sources.length === 1 ? "" : "s"}
                  </small>
                )}
              </div>
              {notice && <div className="warning">{notice}</div>}
              {stage === 1 ? (
                <div className="grid review">
                  <section className="card panel source">
                    <h2>Source material</h2>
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
                    <p className="note">
                      <Info />
                      Local rules and AI can miss details. Check the source
                      before sharing.
                    </p>
                  </section>
                  <div className="column">
                    <section className="card panel">
                      <h2>Requirements &amp; evidence</h2>
                      <div className="filters">
                        {["All", ...statuses].map((s) => (
                          <button
                            key={s}
                            className={filter === s ? "chosen" : ""}
                            onClick={() => setFilter(s)}
                          >
                            {s}{" "}
                            {
                              items.filter((r) => s === "All" || r.status === s)
                                .length
                            }
                          </button>
                        ))}
                      </div>
                      <div className="results">
                        {items.map((r, i) =>
                          filter !== "All" && filter !== r.status ? null : (
                            <button
                              key={i}
                              className={
                                "finding " + (selected === i ? "selected" : "")
                              }
                              onClick={() => {
                                setSelected(i);
                                if (r.source >= 0) setSource(r.source);
                              }}
                            >
                              <div className="row wrap">
                                <strong>{r.value}</strong>
                                <Status status={r.status} />
                              </div>
                              {r.quote && <q>{r.quote}</q>}
                              <small>
                                {r.group} ·{" "}
                                {r.source >= 0
                                  ? sources[r.source].name
                                  : r.reason}
                                {r.reason.startsWith("Conflict")
                                  ? " · " + r.reason
                                  : ""}
                              </small>
                              {selected === i && r.question && (
                                <p>{r.question}</p>
                              )}
                            </button>
                          ),
                        )}
                        {!items.some(
                          (r) => filter === "All" || r.status === filter,
                        ) && <p>No matching findings.</p>}
                      </div>
                    </section>
                    {questions}
                  </div>
                </div>
              ) : (
                <div className="grid editor">
                  <section className="card panel">
                    <h2>Project details</h2>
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
                      <h2>Deliverables checklist</h2>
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
              )}
            </>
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
                1. Paste one request or add text-based PDFs, Word DOCX or TXT
                files. Image-only pages are skipped. Click an attachment name to
                check its extracted text.
              </p>
              <p>
                2. Analyze the request and select a finding to check its source.
                Missing items have no supporting quote.
              </p>
              <p>
                3. Edit the brief, tasks and questions. Copy or download your
                work before reloading the page.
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
