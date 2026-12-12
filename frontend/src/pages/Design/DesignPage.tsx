import { useRef, useState, type ReactNode } from "react";
import {
    EllipsisVerticalIcon,
    InboxIcon,
    PencilIcon,
    PlusIcon,
    TrashIcon,
} from "lucide-react";
import { cn } from "../../util/cn";
import ActionBar from "../../components/ActionBar/ActionBar";
import AppLogo from "../../components/AppLogo/AppLogo";
import AskCard, { AskMark } from "../../components/AskCard/AskCard";
import AvatarStack from "../../components/AvatarStack/AvatarStack";
import BoothMark from "../../components/BoothMark/BoothMark";
import Breadcrumb from "../../components/Breadcrumb/Breadcrumb";
import Button from "../../components/Button/Button";
import Card from "../../components/Card/Card";
import Checkbox from "../../components/Checkbox/Checkbox";
import Chip from "../../components/Chip/Chip";
import ClickableGroup from "../../components/ClickableGroup/ClickableGroup";
import ClickableText from "../../components/Text/ClickableText";
import CodeInput from "../../components/CodeInput/CodeInput";
import ConfidenceMeter from "../../components/ConfidenceMeter/ConfidenceMeter";
import ConfirmPopup from "../../components/ConfirmPopup/ConfirmPopup";
import CountBadge from "../../components/CountBadge/CountBadge";
import DatePicker from "../../components/DatePicker/DatePicker";
import Disclosure from "../../components/Disclosure/Disclosure";
import Divider from "../../components/Divider/Divider";
import Dropdown from "../../components/Dropdown/Dropdown";
import EmptyStateCard from "../../components/EmptyStateCard/EmptyStateCard";
import FactChip from "../../components/FactChip/FactChip";
import FileUpload from "../../components/FileUpload/FileUpload";
import InlineEditText from "../../components/InlineEditText/InlineEditText";
import Input from "../../components/Input/Input";
import KeyHint from "../../components/KeyHint/KeyHint";
import LinkButton from "../../components/Button/LinkButton";
import LoadingSpinner from "../../components/LoadingSpinner/LoadingSpinner";
import MetaLabel from "../../components/Text/MetaLabel";
import MultiSelect from "../../components/MultiSelect/MultiSelect";
import Navigator from "../../components/Navigator/Navigator";
import Page from "../../components/Page/Page";
import Panel from "../../components/Panel/Panel";
import PanelRow from "../../components/Panel/PanelRow";
import Popout from "../../components/Popout/Popout";
import Popup from "../../components/Popup/Popup";
import PopupButtonsContainer from "../../components/Popup/PopupButtonsContainer";
import PriorityFlag from "../../components/PriorityTag/PriorityFlag";
import PriorityTag from "../../components/PriorityTag/PriorityTag";
import ProgressBar from "../../components/ProgressBar/ProgressBar";
import ProviderIcon from "../../components/ProviderIcon/ProviderIcon";
import { PROVIDER_LABELS } from "../../components/ProviderIcon/providerLabels";
import RadioGroup from "../../components/RadioGroup/RadioGroup";
import RationaleDisclosure from "../../components/RationaleDisclosure/RationaleDisclosure";
import SearchBar from "../../components/SearchBar/SearchBar";
import SearchPopup from "../../components/SearchPopup/SearchPopup";
import SideNav from "../../components/SideNav/SideNav";
import Skeleton from "../../components/Skeleton/Skeleton";
import SkeletonRow from "../../components/Skeleton/SkeletonRow";
import SkeletonText from "../../components/Skeleton/SkeletonText";
import Slider from "../../components/Slider/Slider";
import SpecCard from "../../components/SpecCard/SpecCard";
import StatusDot from "../../components/StatusDot/StatusDot";
import StatusTag from "../../components/StatusTag/StatusTag";
import Tag from "../../components/Tag/Tag";
import TeamIcon from "../../components/TeamIcon/TeamIcon";
import Textarea from "../../components/Textarea/Textarea";
import Timeline from "../../components/Timeline/Timeline";
import TimelineItem from "../../components/Timeline/TimelineItem";
import TimePicker from "../../components/TimePicker/TimePicker";
import Toggle from "../../components/Toggle/Toggle";
import TranslateStage, {
    type TranslateStageHandle,
} from "../../components/TranslateStage/TranslateStage";
import UserAvatar from "../../components/UserAvatar/UserAvatar";
import useToast from "../../components/Toast/useToast";
import useClickOutside from "../../hooks/useClickOutside";
import usePageTitle from "../../hooks/usePageTitle";
import { useTheme } from "../../contexts/ThemeContext";
import type { ConnectionStatus } from "../../api/connections";
import type { UserProfile } from "../../api/profiles";
import { ALL_REQUEST_STATUSES } from "../../api/requests";
import type { Team } from "../../api/teams";
import { ALL_TICKET_PRIORITIES, ALL_TICKET_STATUSES } from "../../api/tickets";
import {
    ALL_CUSTOM_APP_COLORS,
    type CustomAppColor,
} from "../../constants/colors";
import {
    ALL_STATUS_TONES,
    toneOf,
    type AnyStatus,
    type StatusTone,
} from "../../constants/status";
import type { IconProvider } from "../../components/ProviderIcon/ProviderIcon";

// Development-only gallery of every token and shared component. Routed at
// /design when running the dev server, never part of a production build.

const TABS = ["foundations", "materials", "status", "components"] as const;
type Tab = (typeof TABS)[number];

// -- Sample data, nothing here is fetched --

const profile = (id: string, first: string, last: string): UserProfile => ({
    id,
    first_name: first,
    last_name: last,
    avatar_url: "",
    country: "",
    created_at: "2026-11-02T09:00:00Z",
});

const PEOPLE = [
    profile("1", "Callum", "Burgoyne"),
    profile("2", "Maya", "Chen"),
    profile("3", "Devon", "Okafor"),
    profile("4", "Priya", "Natarajan"),
    profile("5", "Kacper", "Nowak"),
    profile("6", "Ines", "Moreau"),
];

const TEAM: Team = {
    id: "t1",
    name: "Backend",
    description: "apis, data and anything with a queue in it",
    color: "blue",
    member_count: 4,
    created_at: "2026-11-02T09:00:00Z",
};

const DROPDOWN_OPTIONS = [
    { label: "anyone", value: "any" },
    { label: "Callum Burgoyne", value: "callum", description: "owner" },
    { label: "Maya Chen", value: "maya", description: "admin" },
    { label: "Devon Okafor", value: "devon", description: "backend" },
];

const TONE_OPTIONS = [
    {
        label: "neutral",
        value: "neutral",
        description: "plain statements, no softening",
    },
    {
        label: "concise",
        value: "concise",
        description: "as few words as the spec allows",
    },
    {
        label: "friendly",
        value: "friendly",
        description: "the way a helpful teammate would write it",
    },
];

const CONNECTION_STATUSES: ConnectionStatus[] = [
    "pending",
    "connected",
    "error",
    "disconnected",
];

const PROVIDERS: IconProvider[] = [
    "slack",
    "teams",
    "discord",
    "jira",
    "linear",
    "github",
    "notion",
    "granola",
];

// -- Tokens, as documented --

type Swatch = { token: string; note: string };

const COLOUR_GROUPS: { label: string; swatches: Swatch[] }[] = [
    {
        label: "materials",
        swatches: [
            { token: "paper", note: "the page" },
            { token: "surface", note: "cards and panels" },
            { token: "surface-sunken", note: "the rail, inset wells" },
            { token: "surface-hover", note: "hovered rows" },
            { token: "ink", note: "machine surfaces" },
            { token: "ink-raised", note: "hover, on ink" },
        ],
    },
    {
        label: "text",
        swatches: [
            { token: "fg", note: "body and headings" },
            { token: "fg-muted", note: "secondary" },
            { token: "fg-faint", note: "meta, never alone" },
            { token: "fg-disabled", note: "disabled, placeholder" },
        ],
    },
    {
        label: "brand",
        swatches: [
            { token: "brand", note: "icons, dots, bars" },
            { token: "forest", note: "button fills" },
            { token: "forest-text", note: "accent text" },
            { token: "mint", note: "tint" },
            { token: "mint-strong", note: "highlight, selection" },
        ],
    },
    {
        label: "semantic",
        swatches: [
            { token: "attention", note: "needs a human: dots" },
            { token: "attention-text", note: "needs a human: text" },
            { token: "attention-tint", note: "needs a human: fill" },
            { token: "danger", note: "destructive: icons" },
            { token: "danger-text", note: "destructive: text" },
            { token: "danger-tint", note: "destructive: fill" },
        ],
    },
    {
        label: "lines and controls",
        swatches: [
            { token: "hairline", note: "every divider" },
            { token: "hairline-strong", note: "emphasis, dashed" },
            { token: "control-border", note: "inputs at rest" },
            { token: "control-border-hover", note: "inputs, hovered" },
            { token: "focus-ring", note: "keyboard focus" },
            { token: "float-bg", note: "popouts, dialogs" },
        ],
    },
];

const TYPE_SCALE: { name: string; size: string; role: string }[] = [
    { name: "text-meta", size: "11", role: "captions, timestamps, counts" },
    { name: "text-small", size: "12.5", role: "buttons, labels, dense rows" },
    { name: "text-body", size: "14", role: "the default" },
    { name: "text-lead", size: "16", role: "asks, intros, popup titles" },
    { name: "text-h4", size: "20", role: "section titles" },
    { name: "text-h3", size: "26", role: "page titles" },
    { name: "text-h2", size: "34", role: "landing section heads" },
    { name: "text-h1", size: "44", role: "landing, small screens" },
    { name: "text-display", size: "60", role: "landing hero" },
    { name: "text-display-lg", size: "72", role: "landing hero, wide" },
];

const RADII: { name: string; px: string; means: string }[] = [
    { name: "rounded-machine", px: "4", means: "booth made it" },
    { name: "rounded-control", px: "6", means: "you can operate it" },
    { name: "rounded-card", px: "12", means: "it holds human content" },
    { name: "rounded-pill", px: "999", means: "a count, a person, a filter" },
];

const DURATIONS: { token: string; ms: number; use: string }[] = [
    { token: "--dur-instant", ms: 120, use: "hover, press, exits" },
    { token: "--dur-quick", ms: 200, use: "popouts, highlights" },
    { token: "--dur-standard", ms: 280, use: "a card arriving" },
    { token: "--dur-deliberate", ms: 420, use: "a bar filling" },
];

const TONE_NOTES: Record<StatusTone, string> = {
    "neutral-open": "still being worked out. hollow ring, no fill.",
    attention: "waiting on a human. the only amber in the product.",
    "neutral-ready": "decided, nothing left but to send. solid ink dot.",
    done: "out the door. brand dot on mint.",
    "neutral-closed": "ended without being sent. faded.",
};

// -- Layout helpers for the gallery itself --

// One documented thing: its name on the left, the thing on the right
const Specimen = ({
    name,
    note,
    children,
    className,
}: {
    name: string;
    note?: string;
    children: ReactNode;
    className?: string;
}) => (
    <div className="border-t-hairline grid gap-x-8 gap-y-3 border-t py-6 md:grid-cols-[176px_1fr]">
        <div className="space-y-1">
            <h3 className="text-fg text-small font-medium">{name}</h3>
            {note && <p className="text-fg-muted text-meta">{note}</p>}
        </div>
        <div
            className={cn(
                "flex min-w-0 flex-wrap items-center gap-3",
                className
            )}
        >
            {children}
        </div>
    </div>
);

const Group = ({ title, children }: { title: string; children: ReactNode }) => (
    <section>
        <h2 className="text-fg text-h4 type-heading pb-4 lowercase">{title}</h2>
        {children}
    </section>
);

// -- Tabs --

const FoundationsTab = () => {
    const { theme, toggleTheme } = useTheme();

    return (
        <div className="space-y-14">
            <Group title="colour">
                <Specimen
                    name="theme"
                    note="every token has a light and a dark value"
                >
                    <Button variant="secondary" onClick={toggleTheme}>
                        switch to {theme === "light" ? "dark" : "light"}
                    </Button>
                </Specimen>
                {COLOUR_GROUPS.map((group) => (
                    <Specimen
                        key={group.label}
                        name={group.label}
                        className="grid grid-cols-2 items-start gap-x-6 gap-y-4 sm:grid-cols-3"
                    >
                        {group.swatches.map((swatch) => (
                            <div
                                key={swatch.token}
                                className="flex min-w-0 items-center gap-3"
                            >
                                <span
                                    className="border-hairline rounded-control size-9 shrink-0 border"
                                    style={{
                                        background: `var(--${swatch.token})`,
                                    }}
                                />
                                <span className="min-w-0">
                                    <span className="text-fg text-meta block truncate font-mono">
                                        {swatch.token}
                                    </span>
                                    <span className="text-fg-muted text-meta block truncate">
                                        {swatch.note}
                                    </span>
                                </span>
                            </div>
                        ))}
                    </Specimen>
                ))}
                <Specimen
                    name="team palette"
                    note="tags and team icons only, never for status"
                >
                    {(ALL_CUSTOM_APP_COLORS as CustomAppColor[]).map(
                        (color) => (
                            <Tag key={color} color={color}>
                                {color}
                            </Tag>
                        )
                    )}
                </Specimen>
            </Group>

            <Group title="type">
                <Specimen
                    name="bricolage grotesque"
                    note="everything a person reads or presses"
                    className="flex-col items-start gap-1"
                >
                    <p className="text-h2 type-heading">
                        the ask, as it was said
                    </p>
                    <p className="text-fg-muted text-body measure">
                        one variable family with weight, width and optical size
                        axes. headings use type-heading (a touch narrower), the
                        landing hero uses type-display.
                    </p>
                </Specimen>
                <Specimen
                    name="jetbrains mono"
                    note="only what a machine wrote"
                    className="flex-col items-start gap-1"
                >
                    <p className="text-body font-mono">
                        ACM-104 ACME-375 fleet#412
                    </p>
                    <p className="text-fg-muted text-body measure">
                        ticket keys, the tracker's keys, specs and code. never
                        labels, navigation, buttons or percentages.
                    </p>
                </Specimen>
                <Specimen
                    name="scale"
                    note="1.25 on a 14px body"
                    className="flex-col items-stretch gap-0"
                >
                    {TYPE_SCALE.map((step) => (
                        <div
                            key={step.name}
                            className="border-b-hairline flex items-baseline gap-4 border-b py-2.5 last:border-b-0"
                        >
                            <span className="text-fg-muted text-meta w-28 shrink-0 font-mono">
                                {step.name}
                            </span>
                            <span className="text-fg-faint text-meta w-8 shrink-0 tabular-nums">
                                {step.size}
                            </span>
                            <span
                                className={cn(
                                    "min-w-0 flex-1 truncate",
                                    step.name
                                )}
                            >
                                {step.role}
                            </span>
                        </div>
                    ))}
                </Specimen>
            </Group>

            <Group title="shape and depth">
                <Specimen
                    name="radius"
                    note="three radii and a pill, each one means something"
                    className="items-start gap-6"
                >
                    {RADII.map((radius) => (
                        <div key={radius.name} className="w-36 space-y-2">
                            <div
                                className={cn(
                                    "border-hairline-strong bg-surface h-14 border",
                                    radius.name
                                )}
                            />
                            <p className="text-fg text-meta font-mono">
                                {radius.name}
                            </p>
                            <p className="text-fg-muted text-meta">
                                {radius.px}px, {radius.means}
                            </p>
                        </div>
                    ))}
                </Specimen>
                <Specimen
                    name="elevation"
                    note="borders everywhere, shadows only on things that float"
                    className="items-start gap-6"
                >
                    <div className="w-44 space-y-2">
                        <div className="border-hairline bg-surface rounded-card h-16 border" />
                        <p className="text-fg-muted text-meta">
                            cards and panels: a hairline, no shadow
                        </p>
                    </div>
                    <div className="w-44 space-y-2">
                        <div className="border-float-border bg-float-bg rounded-card shadow-float h-16 border" />
                        <p className="text-fg-muted text-meta">
                            shadow-float: popouts and toasts
                        </p>
                    </div>
                    <div className="w-44 space-y-2">
                        <div className="border-float-border bg-float-bg rounded-card shadow-dialog h-16 border" />
                        <p className="text-fg-muted text-meta">
                            shadow-dialog: popups and the palette
                        </p>
                    </div>
                </Specimen>
                <Specimen
                    name="focus"
                    note="tab into these: 2px ring, 2px offset, everywhere"
                >
                    <Button variant="secondary">a button</Button>
                    <ClickableText onClick={() => {}}>
                        a text link
                    </ClickableText>
                    <Checkbox label="a checkbox" />
                </Specimen>
            </Group>
        </div>
    );
};

const MaterialsTab = () => {
    const stageRef = useRef<TranslateStageHandle>(null);

    // each press remounts the swatches so their transition runs again
    const [durationRun, setDurationRun] = useState<number>(0);

    return (
        <div className="space-y-14">
            <Group title="paper and ink">
                <Specimen
                    name="the two materials"
                    note="what a person said sits on paper. what booth made of it sits on ink."
                    className="grid items-start gap-5 lg:grid-cols-2"
                >
                    <div className="space-y-2">
                        <AskCard author="callum" source="slack" time="2m ago">
                            the dashboard is <AskMark>broken on mobile</AskMark>{" "}
                            and the export is slow with big datasets
                        </AskCard>
                        <MetaLabel>
                            AskCard: surface-paper, rounded-card, 16px sans
                        </MetaLabel>
                    </div>
                    <div className="space-y-2">
                        <SpecCard
                            id="ACM-104"
                            title="fix dashboard layout on mobile"
                            type="bug"
                            priority="high"
                            owner="@callum"
                            status="needs_review"
                            confidence={0.92}
                            rationale="the ask names the dashboard and mobile together, and callum owns the dashboard routes in the knowledge base."
                            actions={
                                <>
                                    <Button variant="primary" size="sm">
                                        approve
                                    </Button>
                                    <Button variant="ghost" size="sm">
                                        reject
                                    </Button>
                                </>
                            }
                        />
                        <MetaLabel>
                            SpecCard: surface-ink, grid-hairline,
                            rounded-machine, mono
                        </MetaLabel>
                    </div>
                </Specimen>
                <Specimen
                    name="surface-ink"
                    note="inside it every token re-maps, so the same components work unchanged"
                    className="items-stretch"
                >
                    <div className="surface-ink grid-hairline rounded-machine border-hairline-strong flex w-full flex-wrap items-center gap-3 border p-5">
                        <Button variant="inverse" size="sm">
                            inverse
                        </Button>
                        <Button variant="primary" size="sm">
                            primary
                        </Button>
                        <Button variant="secondary" size="sm">
                            secondary
                        </Button>
                        <Button variant="ghost" size="sm">
                            ghost
                        </Button>
                        <StatusTag status="needs_review" />
                        <StatusTag status="sent" />
                        <StatusTag status="draft" />
                        <PriorityTag priority="high" />
                        <ConfidenceMeter value={0.55} threshold={0.75} />
                        <KeyHint keys={["mod", "enter"]} />
                    </div>
                </Specimen>
                <Specimen
                    name="grid-hairline"
                    note="a 24px hairline grid, on either material"
                    className="grid gap-5 sm:grid-cols-2"
                >
                    <div className="surface-paper grid-hairline border-hairline rounded-card h-24 border" />
                    <div className="surface-ink grid-hairline border-hairline-strong rounded-machine h-24 border" />
                </Specimen>
            </Group>

            <Group title="motion">
                <Specimen
                    name="ask to spec"
                    note="the one piece of choreography. it plays once and then holds still."
                    className="flex-col items-stretch gap-4"
                >
                    <TranslateStage
                        ref={stageRef}
                        ask={
                            <AskCard
                                author="callum"
                                source="slack"
                                time="2m ago"
                            >
                                the dashboard is{" "}
                                <AskMark step={0}>broken on mobile</AskMark> and
                                the <AskMark step={1}>export is slow</AskMark>{" "}
                                with <AskMark step={2}>big datasets</AskMark>
                            </AskCard>
                        }
                        specs={[
                            <SpecCard
                                id="ACM-104"
                                title="fix dashboard layout on mobile"
                                type="bug"
                                priority="high"
                                owner="@callum"
                                status="needs_review"
                                confidence={0.92}
                            />,
                            <SpecCard
                                id="ACM-105"
                                title="investigate export performance on large datasets"
                                type="perf"
                                priority="medium"
                                owner="@kacper"
                                status="draft"
                                confidence={0.88}
                            />,
                        ]}
                    />
                    <Button
                        variant="secondary"
                        size="sm"
                        onClick={() => stageRef.current?.play()}
                    >
                        play again
                    </Button>
                </Specimen>
                <Specimen
                    name="durations"
                    note="enter with ease-out, leave with ease-in at half the time"
                    className="flex-col items-stretch gap-3"
                >
                    {DURATIONS.map((duration) => (
                        <div
                            key={duration.token}
                            className="flex items-center gap-4"
                        >
                            <span className="text-fg-muted text-meta w-32 shrink-0 font-mono">
                                {duration.token}
                            </span>
                            <span className="text-fg-faint text-meta w-12 shrink-0 tabular-nums">
                                {duration.ms}ms
                            </span>
                            <span className="bg-hairline rounded-pill relative h-1 flex-1 overflow-hidden">
                                <span
                                    key={durationRun}
                                    className="bg-brand absolute inset-y-0 left-0 w-full origin-left ease-out"
                                    style={{
                                        animation: `design-grow ${duration.ms}ms both`,
                                    }}
                                />
                            </span>
                            <span className="text-fg-muted text-meta hidden w-40 shrink-0 sm:block">
                                {duration.use}
                            </span>
                        </div>
                    ))}
                    <style>{`@keyframes design-grow { from { transform: scaleX(0) } to { transform: scaleX(1) } }`}</style>
                    <Button
                        variant="secondary"
                        size="sm"
                        onClick={() => setDurationRun((run) => run + 1)}
                    >
                        play again
                    </Button>
                </Specimen>
                <Specimen
                    name="skeleton"
                    note="a slow pulse while content loads, never a shimmer"
                    className="grid items-start gap-5 sm:grid-cols-2"
                >
                    <div className="space-y-3">
                        <Skeleton className="h-6 w-32" />
                        <SkeletonText lines={3} />
                    </div>
                    <Panel>
                        <SkeletonRow avatar />
                        <SkeletonRow avatar />
                    </Panel>
                </Specimen>
            </Group>
        </div>
    );
};

const StatusRow = ({ statuses }: { statuses: AnyStatus[] }) => (
    <>
        {statuses.map((status) => (
            <StatusTag key={status} status={status} />
        ))}
    </>
);

const StatusTab = () => (
    <div className="space-y-14">
        <Group title="five tones">
            {ALL_STATUS_TONES.map((tone) => (
                <Specimen key={tone} name={tone} note={TONE_NOTES[tone]}>
                    <StatusDot tone={tone} />
                    <StatusRow
                        statuses={(
                            [
                                ...ALL_TICKET_STATUSES,
                                ...ALL_REQUEST_STATUSES,
                                ...CONNECTION_STATUSES,
                            ] as AnyStatus[]
                        ).filter(
                            (status, index, all) =>
                                toneOf(status) === tone &&
                                all.indexOf(status) === index
                        )}
                    />
                </Specimen>
            ))}
        </Group>

        <Group title="by thing">
            <Specimen name="tickets">
                <StatusRow statuses={ALL_TICKET_STATUSES} />
            </Specimen>
            <Specimen name="requests">
                <StatusRow statuses={ALL_REQUEST_STATUSES} />
            </Specimen>
            <Specimen name="connections">
                <StatusRow statuses={CONNECTION_STATUSES} />
                <StatusTag status="disconnected" label="not connected" />
            </Specimen>
            <Specimen
                name="on ink"
                note="the same component, inside a spec card"
                className="items-stretch"
            >
                <div className="surface-ink rounded-machine border-hairline-strong flex w-full flex-wrap gap-3 border p-4">
                    <StatusRow statuses={ALL_TICKET_STATUSES} />
                </div>
            </Specimen>
        </Group>

        <Group title="beside status">
            <Specimen
                name="priority"
                note="medium is neutral. amber is not a priority colour."
            >
                {ALL_TICKET_PRIORITIES.map((priority) => (
                    <PriorityTag key={priority} priority={priority} />
                ))}
                {ALL_TICKET_PRIORITIES.map((priority) => (
                    <PriorityFlag
                        key={priority}
                        priority={priority}
                        size={14}
                    />
                ))}
            </Specimen>
            <Specimen
                name="confidence"
                note="amber once it drops below the approval threshold"
            >
                <ConfidenceMeter value={0.92} threshold={0.75} />
                <ConfidenceMeter value={0.68} threshold={0.75} />
                <ConfidenceMeter value={0.31} threshold={0.75} />
            </Specimen>
            <Specimen name="counts" note="amber only for things waiting on you">
                <CountBadge>12</CountBadge>
                <CountBadge variant="attention">3</CountBadge>
            </Specimen>
        </Group>
    </div>
);

const ComponentsTab = () => {
    const { toast } = useToast();

    const [popup, setPopup] = useState<"popup" | "confirm" | "palette" | null>(
        null
    );
    const [popoutOpen, setPopoutOpen] = useState<boolean>(false);
    const popoutRef = useRef<HTMLDivElement>(null);
    useClickOutside(popoutRef, () => setPopoutOpen(false));

    const [loading, setLoading] = useState<boolean>(false);
    const [title, setTitle] = useState<string>(
        "export is slow on big datasets"
    );
    const [threshold, setThreshold] = useState<number>(75);
    const [name, setName] = useState<string>("Acme Robotics");
    const [chip, setChip] = useState<string>("bugs");

    const runLoading = () => {
        setLoading(true);
        window.setTimeout(() => setLoading(false), 1400);
    };

    return (
        <div className="space-y-14">
            <Group title="actions">
                <Specimen
                    name="Button"
                    note="one primary per screen. verb first, lowercase."
                >
                    <Button variant="primary">approve</Button>
                    <Button variant="secondary">edit spec</Button>
                    <Button variant="tonal">ask booth to revise</Button>
                    <Button variant="ghost">cancel</Button>
                    <Button variant="danger">discard request</Button>
                    <Button variant="danger-ghost">remove</Button>
                </Specimen>
                <Specimen name="sizes">
                    <Button variant="secondary">default, 36</Button>
                    <Button variant="secondary" size="sm">
                        sm, 32
                    </Button>
                    <Button variant="secondary" size="xs">
                        xs, 28
                    </Button>
                </Specimen>
                <Specimen name="states">
                    <Button variant="primary" disabled>
                        disabled
                    </Button>
                    <Button variant="secondary" disabled>
                        disabled
                    </Button>
                    <Button
                        variant="primary"
                        loading={loading}
                        onClick={runLoading}
                    >
                        {loading ? "sending" : "press to load"}
                    </Button>
                    <Button variant="primary">
                        <PlusIcon size={15} className="-ml-1" />
                        with an icon
                    </Button>
                    <Button variant="secondary">
                        send
                        <KeyHint keys={["mod", "enter"]} />
                    </Button>
                </Specimen>
                <Specimen name="LinkButton, ClickableText, ClickableGroup">
                    <LinkButton to="/design" variant="secondary">
                        a link that looks like a button
                    </LinkButton>
                    <ClickableText onClick={() => {}}>
                        reset to default
                    </ClickableText>
                    <ClickableGroup title="more">
                        <EllipsisVerticalIcon size={16} />
                    </ClickableGroup>
                </Specimen>
                <Specimen
                    name="ActionBar"
                    note="sticks to the bottom of the scroll area. shortcuts work when you are not typing."
                    className="items-stretch"
                >
                    <div className="border-hairline rounded-card w-full overflow-hidden border">
                        <div className="text-fg-muted text-small p-6">
                            page content scrolls above the bar
                        </div>
                        <ActionBar
                            meta={
                                <>
                                    <StatusTag status="needs_review" />
                                    <span>3 drafts, 1 approved, 0 sent</span>
                                </>
                            }
                            secondary={{
                                label: "approve all",
                                onClick: () =>
                                    toast({ title: "approved 3 drafts" }),
                            }}
                            primary={{
                                label: "send approved",
                                keys: ["mod", "enter"],
                                onClick: () =>
                                    toast({
                                        title: "sent 1 ticket to jira",
                                        tone: "success",
                                    }),
                            }}
                        />
                    </div>
                </Specimen>
            </Group>

            <Group title="forms">
                <Specimen
                    name="Input, Textarea, SearchBar"
                    note="all take value for controlled use"
                    className="grid items-start gap-4 sm:grid-cols-2"
                >
                    <Input
                        label="organisation name"
                        value={name}
                        onChange={setName}
                    />
                    <Input
                        label="disabled"
                        defaultValue="acme.atlassian.net"
                        disabled
                    />
                    <Textarea
                        label="ticket template"
                        placeholder="describe it the way you'd say it in slack"
                        rows={3}
                    />
                    <SearchBar label="search" placeholder="search requests" />
                </Specimen>
                <Specimen
                    name="Dropdown, MultiSelect"
                    className="grid items-start gap-4 sm:grid-cols-2"
                >
                    <Dropdown
                        label="assignee"
                        options={DROPDOWN_OPTIONS}
                        defaultValue="callum"
                    />
                    <MultiSelect
                        label="members"
                        options={DROPDOWN_OPTIONS.slice(1)}
                        defaultValues={["callum", "maya"]}
                    />
                    <Dropdown
                        size="sm"
                        inlineLabel="owner"
                        options={DROPDOWN_OPTIONS}
                        defaultValue="any"
                    />
                </Specimen>
                <Specimen
                    name="DatePicker, TimePicker, CodeInput"
                    className="grid items-start gap-4 sm:grid-cols-2"
                >
                    <DatePicker label="due" />
                    <TimePicker label="at" />
                    <CodeInput label="verification code" />
                </Specimen>
                <Specimen name="Checkbox, Toggle" className="gap-6">
                    <Checkbox label="include rejected" defaultChecked />
                    <Checkbox label="disabled" disabled />
                    <Toggle label="send approved tickets automatically" />
                    <Toggle label="on" defaultChecked />
                    <Toggle label="disabled" disabled />
                </Specimen>
                <Specimen
                    name="RadioGroup"
                    className="grid items-start gap-6 sm:grid-cols-2"
                >
                    <RadioGroup
                        label="tone"
                        options={TONE_OPTIONS}
                        defaultValue="neutral"
                        boxed
                    />
                    <RadioGroup
                        label="scope"
                        options={[
                            { label: "mine", value: "mine" },
                            { label: "everyone's", value: "all" },
                        ]}
                        defaultValue="mine"
                    />
                </Specimen>
                <Specimen
                    name="Slider"
                    note={`tickets booth is less than ${threshold}% sure about wait in the inbox`}
                    className="items-stretch"
                >
                    <Slider
                        containerClassName="w-full max-w-md"
                        label="approval threshold"
                        value={threshold}
                        onChange={setThreshold}
                        formatValue={(value) => `${value}%`}
                    />
                </Specimen>
                <Specimen
                    name="InlineEditText"
                    note="click the title. enter saves, escape cancels."
                    className="items-stretch"
                >
                    <InlineEditText
                        className="text-h4 type-heading w-full"
                        value={title}
                        aria-label="request title"
                        onSave={setTitle}
                    />
                </Specimen>
                <Specimen name="FileUpload">
                    <FileUpload label="attachments" />
                </Specimen>
            </Group>

            <Group title="navigation">
                <Specimen name="Navigator" note="activeLabel for URL-held tabs">
                    <Navigator
                        aria-label="example tabs"
                        options={[
                            {
                                label: "needs review",
                                count: 3,
                                countVariant: "attention",
                            },
                            { label: "drafts" },
                            { label: "approved" },
                            { label: "rejected" },
                        ]}
                    />
                </Specimen>
                <Specimen name="SideNav" className="items-start">
                    <SideNav
                        className="w-48"
                        aria-label="example sections"
                        options={[
                            { label: "terms", count: 12 },
                            { label: "people", count: 5 },
                            { label: "rules", count: 2 },
                            { label: "sources" },
                        ]}
                    />
                </Specimen>
                <Specimen name="Breadcrumb, Chip, KeyHint">
                    <Breadcrumb items={["knowledge", "people"]} />
                    {["bugs", "features", "questions"].map((label) => (
                        <Chip
                            key={label}
                            selected={chip === label}
                            onClick={() => setChip(label)}
                        >
                            {label}
                        </Chip>
                    ))}
                    <KeyHint keys={["mod", "k"]} />
                    <KeyHint keys={["j"]} />
                    <KeyHint keys={["esc"]} />
                </Specimen>
            </Group>

            <Group title="people, teams and tools">
                <Specimen name="UserAvatar, AvatarStack">
                    <UserAvatar profile={PEOPLE[0]} size="lg" />
                    <UserAvatar profile={PEOPLE[1]} />
                    <UserAvatar profile={PEOPLE[2]} size="sm" />
                    <UserAvatar profile={PEOPLE[3]} size="xs" />
                    <UserAvatar profile={undefined} />
                    <AvatarStack profiles={PEOPLE} />
                </Specimen>
                <Specimen name="TeamIcon, Tag, FactChip">
                    <TeamIcon team={TEAM} />
                    <TeamIcon team={TEAM} size="lg" />
                    <Tag color="blue">backend</Tag>
                    <Tag color="pink">design</Tag>
                    <FactChip label="via" value="slack" />
                    <FactChip label="mode" value="transcript" />
                </Specimen>
                <Specimen
                    name="ProviderIcon"
                    note="generic glyphs, the name always sits beside them"
                    className="gap-x-5"
                >
                    {PROVIDERS.map((provider) => (
                        <span
                            key={provider}
                            className="text-small flex items-center gap-2"
                        >
                            <ProviderIcon provider={provider} />
                            {PROVIDER_LABELS[provider]}
                        </span>
                    ))}
                </Specimen>
                <Specimen name="AppLogo, BoothMark">
                    <AppLogo />
                    <BoothMark size={32} className="text-brand" />
                    <BoothMark size={20} />
                    <BoothMark size={16} className="text-fg-muted" />
                    <MetaLabel>the mark holds at 16px</MetaLabel>
                </Specimen>
            </Group>

            <Group title="containers">
                <Specimen
                    name="Card"
                    note="a border, never a shadow"
                    className="grid items-start gap-4 sm:grid-cols-2"
                >
                    <Card
                        className="w-full"
                        title="default"
                        description="surface on paper, for anything self-contained."
                    />
                    <Card
                        className="w-full"
                        variant="muted"
                        title="muted"
                        description="sunken, for supporting notes."
                    />
                    <Card
                        className="w-full"
                        variant="tonal"
                        title="tonal"
                        description="mint, for something booth produced or wants you to see."
                    />
                    <Card
                        className="w-full"
                        variant="dashed"
                        title="dashed"
                        description="a slot waiting to be filled."
                    />
                </Specimen>
                <Specimen name="Panel, PanelRow" className="items-stretch">
                    <Panel
                        title="requests"
                        count={3}
                        action={
                            <Button variant="ghost" size="xs">
                                view all
                            </Button>
                        }
                    >
                        <PanelRow onClick={() => {}} unread>
                            <UserAvatar profile={PEOPLE[1]} />
                            <span className="min-w-0 flex-1 truncate">
                                checkout fails for saved cards on safari
                            </span>
                            <StatusTag status="needs_review" />
                        </PanelRow>
                        <PanelRow onClick={() => {}}>
                            <UserAvatar profile={PEOPLE[2]} />
                            <span className="min-w-0 flex-1 truncate">
                                weekly sync transcript, 14 november
                            </span>
                            <StatusTag status="ready" />
                        </PanelRow>
                        <PanelRow onClick={() => {}}>
                            <UserAvatar profile={PEOPLE[0]} />
                            <span className="min-w-0 flex-1 truncate">
                                add csv export to the audit log
                            </span>
                            <StatusTag status="sent" />
                        </PanelRow>
                    </Panel>
                </Specimen>
                <Specimen name="EmptyStateCard" className="items-stretch">
                    <EmptyStateCard
                        icon={<InboxIcon size={18} />}
                        title="nothing needs your review"
                        description="tickets booth is unsure about will wait here. you can lower the approval threshold in settings to see more of them."
                        button={{
                            label: "new request",
                            onClick: () => {},
                        }}
                    />
                </Specimen>
                <Specimen
                    name="Timeline, ProgressBar"
                    className="grid items-start gap-6 sm:grid-cols-2"
                >
                    <Timeline>
                        <TimelineItem
                            avatar={
                                <UserAvatar profile={PEOPLE[1]} size="sm" />
                            }
                            actor="maya"
                            verb="approved"
                            time="10:42"
                        />
                        <TimelineItem
                            avatar={
                                <UserAvatar profile={PEOPLE[0]} size="sm" />
                            }
                            actor="callum"
                            verb="sent to jira"
                            time="10:44"
                            last
                        >
                            <p className="text-fg-muted text-small">
                                link pending, the tracker has not returned its
                                key yet.
                            </p>
                        </TimelineItem>
                    </Timeline>
                    <ProgressBar
                        currentValue={2}
                        targetValue={4}
                        currentLabel="setting up booth"
                        targetLabel="2 of 4"
                    />
                </Specimen>
                <Specimen
                    name="Disclosure, RationaleDisclosure"
                    className="grid items-start gap-6 sm:grid-cols-2"
                >
                    <Disclosure label="add a logo">
                        <Input label="logo url" placeholder="https://" />
                    </Disclosure>
                    <RationaleDisclosure summary="why booth chose this, 82%">
                        the ask mentions the export and large datasets. kacper
                        closed the last three export tickets, so booth routed it
                        to him.
                    </RationaleDisclosure>
                </Specimen>
                <Specimen name="Divider, LoadingSpinner, MetaLabel">
                    <span className="w-24">
                        <Divider />
                    </span>
                    <Divider direction="vertical" />
                    <LoadingSpinner variant="bg" />
                    <LoadingSpinner variant="btn-disabled" />
                    <MetaLabel>sent 2 days ago</MetaLabel>
                </Specimen>
            </Group>

            <Group title="floating layers">
                <Specimen
                    name="Popup, ConfirmPopup"
                    note="native dialogs: focus is trapped, escape closes, focus returns"
                >
                    <Button
                        variant="secondary"
                        onClick={() => setPopup("popup")}
                    >
                        open a popup
                    </Button>
                    <Button
                        variant="secondary"
                        onClick={() => setPopup("confirm")}
                    >
                        open a confirmation
                    </Button>
                </Specimen>
                <Specimen
                    name="SearchPopup"
                    note="the command palette. arrow keys, enter, escape."
                >
                    <Button
                        variant="secondary"
                        onClick={() => setPopup("palette")}
                    >
                        open the palette
                        <KeyHint keys={["mod", "k"]} />
                    </Button>
                </Specimen>
                <Specimen name="Popout">
                    <div className="relative" ref={popoutRef}>
                        <Button
                            variant="secondary"
                            onClick={() => setPopoutOpen((open) => !open)}
                        >
                            open a menu
                        </Button>
                        {popoutOpen && (
                            <Popout xPos="right" yPos="bottom" title="ticket">
                                <div className="flex flex-col p-1">
                                    <Button
                                        variant="ghost"
                                        size="sm"
                                        className="w-full justify-start px-2 font-normal"
                                    >
                                        <PencilIcon size={14} />
                                        edit
                                    </Button>
                                    <Button
                                        variant="danger-ghost"
                                        size="sm"
                                        className="w-full justify-start px-2 font-normal"
                                    >
                                        <TrashIcon size={14} />
                                        delete
                                    </Button>
                                </div>
                            </Popout>
                        )}
                    </div>
                </Specimen>
                <Specimen
                    name="Toast"
                    note="bottom left of the content, three at most, escape dismisses the newest"
                >
                    <Button
                        variant="secondary"
                        onClick={() => toast({ title: "saved your changes" })}
                    >
                        neutral
                    </Button>
                    <Button
                        variant="secondary"
                        onClick={() =>
                            toast({
                                title: "sent 2 tickets to jira",
                                tone: "success",
                            })
                        }
                    >
                        success
                    </Button>
                    <Button
                        variant="secondary"
                        onClick={() =>
                            toast({
                                title: "approved 'fix dashboard layout'",
                                tone: "attention",
                                action: {
                                    label: "undo",
                                    onClick: () =>
                                        toast({
                                            title: "moved back to drafts",
                                        }),
                                },
                            })
                        }
                    >
                        with undo
                    </Button>
                    <Button
                        variant="secondary"
                        onClick={() =>
                            toast({
                                title: "couldn't approve that ticket",
                                description:
                                    "it was put back as a draft. check your connection and try again.",
                                tone: "danger",
                            })
                        }
                    >
                        danger
                    </Button>
                </Specimen>
            </Group>

            {popup === "popup" && (
                <Popup
                    className="w-110"
                    title="add a term"
                    description="words your team uses that booth should understand"
                    closePopup={() => setPopup(null)}
                >
                    <Input label="term" placeholder="the hub" autoFocus />
                    <Textarea
                        label="what it means"
                        placeholder="the internal admin dashboard at hub.acme.dev"
                        rows={3}
                    />
                    <Dropdown
                        label="owned by"
                        options={DROPDOWN_OPTIONS}
                        placeholder="nobody in particular"
                    />
                    <PopupButtonsContainer className="sm:justify-end">
                        <Button
                            variant="secondary"
                            className="w-full sm:w-max"
                            onClick={() => setPopup(null)}
                        >
                            cancel
                        </Button>
                        <Button
                            variant="primary"
                            className="w-full sm:w-max"
                            onClick={() => {
                                setPopup(null);
                                toast({ title: "added 'the hub'" });
                            }}
                        >
                            add term
                        </Button>
                    </PopupButtonsContainer>
                    <ClickableText
                        onClick={() =>
                            toast({
                                title: "toasts stay visible above a popup",
                            })
                        }
                    >
                        show a toast from in here
                    </ClickableText>
                </Popup>
            )}
            {popup === "confirm" && (
                <ConfirmPopup
                    title="discard this request?"
                    description="its 2 draft tickets are discarded with it. tickets already sent keep their links. this can't be undone."
                    confirmLabel="discard request"
                    danger
                    onConfirm={() =>
                        new Promise<void>((resolve) =>
                            window.setTimeout(resolve, 900)
                        )
                    }
                    closePopup={() => setPopup(null)}
                />
            )}
            {popup === "palette" && (
                <SearchPopup
                    groups={[
                        {
                            label: "actions",
                            options: [
                                {
                                    label: "new request",
                                    value: "new",
                                    shortcut: ["c"],
                                    run: () =>
                                        toast({ title: "ran: new request" }),
                                },
                                {
                                    label: "switch theme",
                                    value: "theme",
                                    run: () =>
                                        toast({ title: "ran: switch theme" }),
                                },
                            ],
                        },
                        {
                            label: "go to",
                            options: [
                                { label: "requests", value: "/requests" },
                                { label: "inbox", value: "/inbox" },
                                { label: "sent", value: "/sent" },
                                { label: "knowledge", value: "/knowledge" },
                            ],
                        },
                    ]}
                    onSelect={(option) =>
                        toast({ title: `chose: ${option.label}` })
                    }
                    closePopup={() => setPopup(null)}
                />
            )}
        </div>
    );
};

const TAB_CONTENT: Record<Tab, ReactNode> = {
    foundations: <FoundationsTab />,
    materials: <MaterialsTab />,
    status: <StatusTab />,
    components: <ComponentsTab />,
};

const DesignPage = () => {
    usePageTitle("design / booth");

    const [activeTab, setActiveTab] = useState<Tab>("foundations");

    return (
        <Page
            title="design"
            navigation={
                <Navigator
                    aria-label="design sections"
                    options={TABS.map((tab) => ({ label: tab }))}
                    activeLabel={activeTab}
                    onChange={(option) => setActiveTab(option.label as Tab)}
                />
            }
        >
            {TAB_CONTENT[activeTab]}
        </Page>
    );
};

export default DesignPage;
