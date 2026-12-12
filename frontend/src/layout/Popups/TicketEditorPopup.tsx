import { useState, type FormEvent } from "react";
import {
    ALL_TICKET_PRIORITIES,
    ALL_TICKET_TYPES,
    type TicketPriority,
    type TicketType,
} from "../../api/tickets";
import { toUserMessage } from "../../api/errors";
import Button from "../../components/Button/Button";
import Disclosure from "../../components/Disclosure/Disclosure";
import Dropdown from "../../components/Dropdown/Dropdown";
import Input from "../../components/Input/Input";
import Popup from "../../components/Popup/Popup";
import PopupButtonsContainer from "../../components/Popup/PopupButtonsContainer";
import Textarea from "../../components/Textarea/Textarea";
import { TICKET_TYPE_LABELS } from "../../constants/status";
import { useOrganisationSettings } from "../../hooks/queries/useOrganisationAdmin";
import { useCreateTicket } from "../../hooks/queries/useRequests";
import useRoutingOptions, {
    NONE,
    toNullable,
} from "../../hooks/queries/useRoutingOptions";
import { parseCriteria } from "../../util/tickets";

interface TicketEditorPopupProps {
    requestId: string;
    closePopup: () => void;
}

// Writes a ticket by hand. Only the title is required: a ticket can start as
// one line and be filled in on its card afterwards.
const TicketEditorPopup = ({
    requestId,
    closePopup,
}: TicketEditorPopupProps) => {
    const createTicket = useCreateTicket(requestId);
    const routing = useRoutingOptions();
    const { data: settings } = useOrganisationSettings();

    const [title, setTitle] = useState<string>("");
    const [type, setType] = useState<TicketType>("task");
    const [priority, setPriority] = useState<TicketPriority>("medium");
    const [problem, setProblem] = useState<string>("");
    const [criteria, setCriteria] = useState<string>("");
    const [context, setContext] = useState<string>("");
    const [notes, setNotes] = useState<string>("");
    const [assignee, setAssignee] = useState<string>(NONE);
    const [team, setTeam] = useState<string>(NONE);
    // undefined until chosen: the organisation's default is used
    const [destination, setDestination] = useState<string | undefined>(
        undefined
    );

    const destinationValue =
        destination ?? settings?.default_destination_connection_id ?? NONE;

    const handleSubmit = (event: FormEvent) => {
        event.preventDefault();
        if (!title.trim() || createTicket.isPending) return;
        createTicket.mutate(
            {
                title: title.trim(),
                type,
                priority,
                problem: problem.trim(),
                acceptance_criteria: parseCriteria(criteria),
                context: context.trim(),
                notes: notes.trim(),
                assignee_id: toNullable(assignee),
                team_id: toNullable(team),
                destination_connection_id: toNullable(destinationValue),
            },
            { onSuccess: closePopup }
        );
    };

    return (
        <Popup
            className="max-h-[calc(100vh-3rem)] w-150 overflow-y-auto"
            title="add ticket"
            description="it starts as a draft on this request, ready to review like any other"
            preventClose={createTicket.isPending}
            closePopup={closePopup}
        >
            <form onSubmit={handleSubmit} className="space-y-4" noValidate>
                <Input
                    label="title"
                    placeholder="what needs doing, in one line"
                    value={title}
                    autoFocus
                    onChange={setTitle}
                />

                <div className="grid gap-4 sm:grid-cols-2">
                    <Dropdown
                        label="type"
                        options={ALL_TICKET_TYPES.map((t) => ({
                            label: TICKET_TYPE_LABELS[t],
                            value: t,
                        }))}
                        value={type}
                        onChange={(value) => setType(value as TicketType)}
                    />
                    <Dropdown
                        label="priority"
                        options={ALL_TICKET_PRIORITIES.map((p) => ({
                            label: p,
                            value: p,
                        }))}
                        value={priority}
                        onChange={(value) =>
                            setPriority(value as TicketPriority)
                        }
                    />
                </div>

                <Textarea
                    label="problem"
                    placeholder="what is wrong or missing, and for whom"
                    rows={3}
                    value={problem}
                    onChange={setProblem}
                />
                <Textarea
                    label="acceptance criteria, one per line"
                    placeholder="how you'll know it's done"
                    rows={3}
                    value={criteria}
                    onChange={setCriteria}
                />

                <Disclosure label="context and notes">
                    <div className="space-y-4">
                        <Textarea
                            label="context"
                            rows={2}
                            value={context}
                            onChange={setContext}
                        />
                        <Textarea
                            label="notes"
                            rows={2}
                            value={notes}
                            onChange={setNotes}
                        />
                    </div>
                </Disclosure>

                <Disclosure label="who it goes to">
                    <div className="grid gap-4 sm:grid-cols-3">
                        <Dropdown
                            label="owner"
                            options={routing.assignees}
                            value={assignee}
                            onChange={setAssignee}
                        />
                        <Dropdown
                            label="team"
                            options={routing.teamOptions}
                            value={team}
                            onChange={setTeam}
                        />
                        <Dropdown
                            label="send to"
                            options={routing.destinations}
                            value={destinationValue}
                            onChange={setDestination}
                        />
                    </div>
                </Disclosure>

                {createTicket.isError && (
                    <p role="alert" className="text-danger-text text-small">
                        the ticket wasn't added.{" "}
                        {toUserMessage(createTicket.error)}
                    </p>
                )}

                <PopupButtonsContainer className="sm:justify-end">
                    <Button
                        variant="secondary"
                        className="w-full sm:w-max"
                        disabled={createTicket.isPending}
                        onClick={closePopup}
                    >
                        cancel
                    </Button>
                    <Button
                        variant="primary"
                        type="submit"
                        className="w-full sm:w-max"
                        disabled={!title.trim()}
                        loading={createTicket.isPending}
                    >
                        add ticket
                    </Button>
                </PopupButtonsContainer>
            </form>
        </Popup>
    );
};

export default TicketEditorPopup;
