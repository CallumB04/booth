import type { RequestMode } from "../../../api/requests";
import { AI_DRAFTING_ENABLED } from "../../../constants/features";

interface WhatHappensNextProps {
    mode: RequestMode;
}

type Step = { title: string; detail: string };

const stepsFor = (mode: RequestMode): Step[] => [
    {
        title: "it's saved as you wrote it",
        detail:
            mode === "transcript"
                ? "the whole transcript stays attached, so anyone can check a ticket against what was said."
                : "your words stay attached to every ticket, so engineering can always read the original.",
    },
    AI_DRAFTING_ENABLED
        ? {
              title: "booth drafts the tickets",
              detail:
                  mode === "transcript"
                      ? "one for each ask it finds, each with the problem and how to tell it's done."
                      : "one for each piece of work, each with the problem and how to tell it's done.",
          }
        : {
              title: "tickets are written from it",
              detail: "drafting isn't connected in this environment, so for now a person adds them by hand on the next screen.",
          },
    {
        title: "a person approves before anything is sent",
        detail: "nothing reaches your tracker until someone on your team says yes.",
    },
];

// What engineering ends up with, as an outline. These are the parts of a
// ticket, not a made-up one.
const TICKET_PARTS: { part: string; meaning: string }[] = [
    { part: "title", meaning: "one line an engineer can act on" },
    { part: "problem", meaning: "what's wrong, and who it's wrong for" },
    { part: "done when", meaning: "a checklist to test against" },
    { part: "routing", meaning: "owner, team, priority, where it goes" },
];

// The calm half of the composer: what pressing the button sets in motion, and
// the shape of what comes out the other side. A true sequence, so it is
// numbered; the outline sits on ink because it is the machine's side.
const WhatHappensNext = ({ mode }: WhatHappensNextProps) => {
    return (
        <aside aria-labelledby="next-heading" className="space-y-5">
            <h2 id="next-heading" className="text-fg-muted text-small">
                what happens next
            </h2>

            <ol className="space-y-4">
                {stepsFor(mode).map((step, index) => (
                    <li key={step.title} className="flex gap-3">
                        <span className="border-hairline-strong text-fg-muted rounded-pill text-meta mt-px flex size-5 shrink-0 items-center justify-center border tabular-nums">
                            {index + 1}
                        </span>
                        <div className="space-y-0.5">
                            <p className="text-fg text-small font-medium">
                                {step.title}
                            </p>
                            <p className="text-fg-muted text-small">
                                {step.detail}
                            </p>
                        </div>
                    </li>
                ))}
            </ol>

            <div className="surface-ink grid-hairline border-hairline-strong rounded-machine space-y-2.5 border p-3.5">
                <p className="text-fg-muted text-meta font-sans">
                    what engineering gets
                </p>
                <dl className="text-meta space-y-1.5 font-mono">
                    {TICKET_PARTS.map(({ part, meaning }) => (
                        <div key={part} className="flex gap-3">
                            <dt className="text-fg w-18 shrink-0">{part}</dt>
                            <dd className="text-fg-muted">{meaning}</dd>
                        </div>
                    ))}
                </dl>
            </div>
        </aside>
    );
};

export default WhatHappensNext;
