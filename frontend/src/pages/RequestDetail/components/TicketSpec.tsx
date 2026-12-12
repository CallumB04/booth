import { useState, type ReactNode } from "react";
import type { Ticket } from "../../../api/tickets";
import Button from "../../../components/Button/Button";
import Textarea from "../../../components/Textarea/Textarea";
import { parseCriteria } from "../../../util/tickets";

type SpecValues = Pick<
    Ticket,
    "problem" | "acceptance_criteria" | "context" | "notes"
>;

interface SpecPartProps {
    label: string;
    children: ReactNode;
}

// One part of a spec: a quiet key, then what it says, held to a readable
// measure so mono never runs the full width of the card.
const SpecPart = ({ label, children }: SpecPartProps) => (
    <div className="space-y-1.5">
        <dt className="text-fg-faint text-meta">{label}</dt>
        <dd className="max-w-[72ch]">{children}</dd>
    </div>
);

interface TicketSpecViewProps {
    ticket: SpecValues;
}

// The body of a spec as engineering will read it. The problem is the part to
// read first, so it is the brightest. Acceptance criteria are a checklist,
// because that is how they get used. Context and notes sit back. Empty parts
// are left out rather than shown as blank headings.
export const TicketSpecView = ({ ticket }: TicketSpecViewProps) => {
    const { problem, acceptance_criteria, context, notes } = ticket;
    const isEmpty =
        !problem && acceptance_criteria.length === 0 && !context && !notes;

    if (isEmpty) {
        return (
            <p className="text-fg-muted">
                no spec yet. add the problem and how you'll know it's done.
            </p>
        );
    }

    return (
        <dl className="flex flex-col gap-4 leading-relaxed">
            {problem && (
                <SpecPart label="problem">
                    <p className="text-fg whitespace-pre-line">{problem}</p>
                </SpecPart>
            )}
            {acceptance_criteria.length > 0 && (
                <SpecPart label="done when">
                    <ul
                        aria-label="acceptance criteria"
                        className="flex flex-col gap-1.5"
                    >
                        {acceptance_criteria.map((criterion, index) => (
                            <li key={index} className="flex gap-2.5">
                                {/* an empty box: it is checked by whoever builds it */}
                                <span
                                    aria-hidden="true"
                                    className="border-hairline-strong mt-0.75 size-3.5 shrink-0 border"
                                    style={{ borderRadius: 2 }}
                                />
                                <span className="text-fg">{criterion}</span>
                            </li>
                        ))}
                    </ul>
                </SpecPart>
            )}
            {context && (
                <SpecPart label="context">
                    <p className="text-fg-muted whitespace-pre-line">
                        {context}
                    </p>
                </SpecPart>
            )}
            {notes && (
                <SpecPart label="notes">
                    <p className="text-fg-muted whitespace-pre-line">{notes}</p>
                </SpecPart>
            )}
        </dl>
    );
};

interface TicketSpecEditorProps {
    ticket: SpecValues;
    saving?: boolean;
    onSave: (values: SpecValues) => void;
    onCancel: () => void;
}

// The spec is a machine artefact, so it is edited in the face it is read in
const FIELD = "font-mono text-small leading-relaxed";

export const TicketSpecEditor = ({
    ticket,
    saving,
    onSave,
    onCancel,
}: TicketSpecEditorProps) => {
    const [problem, setProblem] = useState<string>(ticket.problem);
    const [criteria, setCriteria] = useState<string>(
        ticket.acceptance_criteria.join("\n")
    );
    const [context, setContext] = useState<string>(ticket.context);
    const [notes, setNotes] = useState<string>(ticket.notes);

    const save = () =>
        onSave({
            problem: problem.trim(),
            acceptance_criteria: parseCriteria(criteria),
            context: context.trim(),
            notes: notes.trim(),
        });

    return (
        <form
            className="flex flex-col gap-3 font-sans"
            onSubmit={(event) => {
                event.preventDefault();
                save();
            }}
            onKeyDown={(event) => {
                if (event.key === "Enter" && (event.metaKey || event.ctrlKey)) {
                    event.preventDefault();
                    save();
                }
                if (event.key === "Escape") {
                    event.stopPropagation();
                    onCancel();
                }
            }}
        >
            <Textarea
                label="problem"
                className={FIELD}
                rows={3}
                value={problem}
                autoFocus
                onChange={setProblem}
            />
            <Textarea
                label="done when (acceptance criteria, one per line)"
                className={FIELD}
                rows={4}
                value={criteria}
                onChange={setCriteria}
            />
            <Textarea
                label="context"
                className={FIELD}
                rows={2}
                value={context}
                onChange={setContext}
            />
            <Textarea
                label="notes"
                className={FIELD}
                rows={2}
                value={notes}
                onChange={setNotes}
            />
            <div className="flex items-center gap-2">
                <Button
                    variant="secondary"
                    size="sm"
                    type="submit"
                    loading={saving}
                >
                    save spec
                </Button>
                <Button
                    variant="ghost"
                    size="sm"
                    disabled={saving}
                    onClick={onCancel}
                >
                    cancel
                </Button>
            </div>
        </form>
    );
};
