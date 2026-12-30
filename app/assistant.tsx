import { useEffect, useRef, useState } from "react";
import {
  Sparkles,
  Copy,
  ArrowRight,
  Check,
  LoaderCircle,
  ChevronLeft,
  ChevronRight,
  MessagesSquare,
} from "lucide-react";
import type { Item } from "../lib/engine";
import type { Gap } from "../lib/questions";

type Props = {
  items: Item[];
  gaps: Gap[];
  active: number;
  hasAI: boolean;
  change: (id: number) => void;
  copy: (s: string) => void;
  answers: Record<number, string>;
  typeAnswer: (id: number, text: string) => void;
  add: (g: Gap) => void;
  suggestions: Record<number, string>;
  personalize: (values: Record<number, string>) => void;
};
export function QuestionAssistant({
  items,
  gaps,
  active,
  hasAI,
  change,
  copy,
  answers,
  typeAnswer,
  add,
  suggestions,
  personalize,
}: Props) {
  const [loading, setLoading] = useState(false);
  const [notice, setNotice] = useState("");
  const request = useRef<AbortController | null>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => () => request.current?.abort(), []);
  const index = Math.max(
    0,
    gaps.findIndex((g) => g.id === active),
  );
  const gap = gaps[index];
  const selectedRef = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    const button = selectedRef.current,
      list = button?.parentElement;
    if (!list || !button) return;
    const bottom = button.offsetTop + button.offsetHeight;
    if (bottom > list.scrollTop + list.clientHeight)
      list.scrollTop = bottom - list.clientHeight;
    if (button.offsetTop < list.scrollTop) list.scrollTop = button.offsetTop;
  }, [gap?.id, index]);
  if (!gap)
    return (
      <section id="assistant" tabIndex={-1} className="card assistant">
        <h2>
          <Check />
          No open questions
        </h2>
        <p>Review the draft below before sharing it.</p>
      </section>
    );
  const question = suggestions[gap.id] || gap.question;
  const context = items
    .filter((r) => r.status === "Confirmed" && r.value.length <= 160)
    .slice(0, 12)
    .map(({ group, value }) => ({ group, value }));
  const pending = gaps.filter((g) => !suggestions[g.id]).slice(0, 12);
  async function generate() {
    dialog.current?.close();
    const controller = new AbortController();
    request.current = controller;
    setNotice("");
    setLoading(true);
    try {
      const response = await fetch("/api/review", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mode: "questions",
          context,
          gaps: pending.map(({ id, item, question }) => ({
            id,
            group: item.group,
            status: item.status,
            question: question.slice(0, 500),
          })),
        }),
        signal: AbortSignal.any([
          controller.signal,
          AbortSignal.timeout(42000),
        ]),
      });
      if (!response.ok) throw Error();
      const result: { questions: { id: number; text: string }[] } =
        await response.json();
      if (controller.signal.aborted) return;
      personalize(
        Object.fromEntries(result.questions.map(({ id, text }) => [id, text])),
      );
      setNotice("Gemini suggestions are ready. Check them before sharing.");
    } catch {
      if (!controller.signal.aborted)
        setNotice(
          "Gemini couldn’t tailor these questions. Your original questions are still available.",
        );
    } finally {
      if (!controller.signal.aborted) setLoading(false);
    }
  }
  const answer = answers[gap.id] || "";
  return (
    <section
      className="card assistant"
      tabIndex={-1}
      id="assistant"
      aria-label="Question assistant"
    >
      <div className="row wrap">
        <h2>
          <MessagesSquare />
          Question assistant{" "}
          <span className="remaining">{gaps.length} open</span>
        </h2>
        {hasAI && pending.length > 0 && (
          <button
            className="outline aiTailor"
            disabled={loading}
            onClick={() => dialog.current?.showModal()}
          >
            {loading ? (
              <>
                <LoaderCircle className="spin" />
                Tailoring questions…
              </>
            ) : (
              <>
                <Sparkles />
                Tailor with Gemini
              </>
            )}
          </button>
        )}
      </div>
      {notice && <p role="status">{notice}</p>}
      <div className="assistantBody">
        <select
          className="topicPicker"
          value={gap.id}
          aria-label="Choose an open decision"
          onChange={(e) => change(Number(e.target.value))}
        >
          {gaps.map(({ id, item }) => (
            <option key={id} value={id}>
              {item.status === "Missing"
                ? item.value
                : item.group + " · " + item.value}
            </option>
          ))}
        </select>
        <div className="guideList" aria-label="Open decisions">
          {gaps.map(({ id, item }, i) => (
            <button
              key={id}
              onClick={() => change(id)}
              aria-pressed={i === index}
              ref={i === index ? selectedRef : undefined}
              className={item.status}
            >
              <i />
              <span>
                {item.status === "Missing"
                  ? item.value
                  : item.group + " · " + item.value}
              </span>
              <ChevronRight />
            </button>
          ))}
        </div>
        <div className="ask">
          <div className="row">
            <small className={gap.item.status}>
              {gap.item.status} · {gap.item.group}
              {suggestions[gap.id] ? " · Gemini" : ""}
            </small>
            <div className="inline pager">
              <button
                className="icon"
                aria-label="Previous question"
                disabled={index === 0}
                onClick={() => change(gaps[index - 1].id)}
              >
                <ChevronLeft />
              </button>
              <small>
                {index + 1} / {gaps.length}
              </small>
              <button
                className="icon"
                aria-label="Next question"
                disabled={index === gaps.length - 1}
                onClick={() => change(gaps[index + 1].id)}
              >
                <ChevronRight />
              </button>
            </div>
          </div>
          <h3 aria-live="polite">{question}</h3>
          <textarea
            aria-label="Client answer"
            rows={2}
            maxLength={1200}
            value={answer}
            onChange={(e) => typeAnswer(gap.id, e.target.value)}
            placeholder="Enter the client’s answer, or skip this question for now…"
          />
          <div className="row wrap">
            <button className="link" onClick={() => copy(question)}>
              <Copy />
              Copy question
            </button>
            <div className="inline">
              {gaps.length > 1 && (
                <button
                  className="link subdued"
                  onClick={() => change(gaps[(index + 1) % gaps.length].id)}
                >
                  Skip
                </button>
              )}
              <button
                className="primary"
                disabled={loading || !answer.trim()}
                onClick={() => add(gap)}
              >
                Add to brief <ArrowRight />
              </button>
            </div>
          </div>
        </div>
      </div>
      <dialog ref={dialog} aria-label="Tailor questions with Gemini">
        <div className="dialog">
          <h2>
            <Sparkles />
            Tailor questions with Gemini
          </h2>
          <p>
            Send the following review details and {pending.length} open question
            {pending.length === 1 ? "" : "s"} to Google Gemini for this request.
            Your answers, edited brief and uploaded files stay out of this step.
          </p>
          <div className="excerpt">
            {context.map(({ group, value }, i) => (
              <p key={i}>
                {group} · {value}
              </p>
            ))}
            {pending.map((g) => (
              <p key={g.id}>{g.question}</p>
            ))}
          </div>
          <div className="inline">
            <button className="outline" onClick={() => dialog.current?.close()}>
              Cancel
            </button>
            <button className="primary" onClick={generate}>
              Generate questions
            </button>
          </div>
        </div>
      </dialog>
    </section>
  );
}
