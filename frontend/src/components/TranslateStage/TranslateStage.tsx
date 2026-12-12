import {
    useImperativeHandle,
    type CSSProperties,
    type ReactNode,
    type Ref,
} from "react";
import { cn } from "../../util/cn";
import useTranslateSequence from "../../hooks/useTranslateSequence";

export type TranslateStageHandle = {
    play: () => void; // rewind and run the sequence again
};

interface TranslateStageProps {
    className?: string;
    ref?: Ref<TranslateStageHandle>;
    ask: ReactNode; // an AskCard, its phrases wrapped in AskMark
    specs: ReactNode[]; // SpecCards, they enter in order
    layout?: "row" | "stack"; // row sits side by side from lg up
    autoplay?: boolean;
    baseDelay?: number; // ms before the first highlight
    stagger?: number; // ms between spec cards
    onDone?: () => void;
}

// How long the three highlights and the pause after them take, in ms
const MARKS_MS = 700;

// booth's one piece of choreography: the ask on paper, a seam, the specs on
// ink. Everything is laid out from the first paint and nothing moves position.
// The highlights run through the ask, the seam lights, the specs arrive, the
// confidence bars fill, and then it stays still.
const TranslateStage = ({
    className,
    ref,
    ask,
    specs,
    layout = "row",
    autoplay = true,
    baseDelay = 400,
    stagger = 400,
    onDone,
}: TranslateStageProps) => {
    // specs are steps 2, 3, ... so the first lands two beats after the base
    const lastSpecDelay = baseDelay + (specs.length + 1) * stagger;
    const fillDelay = lastSpecDelay + 300;

    const { stageProps, play } = useTranslateSequence({
        autoplay,
        baseDelay,
        stagger,
        fillDelay,
        seamDelay: baseDelay + MARKS_MS,
        duration: fillDelay + 420,
        onDone,
    });

    useImperativeHandle(ref, () => ({ play }), [play]);

    const isRow = layout === "row";

    return (
        <div
            {...stageProps}
            className={cn(
                "grid grid-cols-1 gap-y-5",
                isRow && "lg:grid-cols-[5fr_auto_7fr] lg:gap-x-6",
                className
            )}
        >
            {/* Paper: the ask */}
            <div className="min-w-0">{ask}</div>

            {/* The seam between the two materials */}
            <div
                aria-hidden="true"
                className={cn(
                    "relative flex items-center justify-center",
                    isRow && "lg:flex-col"
                )}
            >
                <span
                    className={cn(
                        "bg-hairline-strong h-px w-full",
                        isRow && "lg:h-full lg:w-px"
                    )}
                />
                <span
                    data-seam-dot=""
                    className="rounded-pill ring-paper absolute size-1.5 ring-4"
                />
            </div>

            {/* Ink: the specs. Each slot is outlined from the start so the
                space is held and nothing shifts as the cards arrive. */}
            <div className="flex min-w-0 flex-col gap-3">
                {specs.map((spec, index) => (
                    <div
                        key={index}
                        className="border-hairline rounded-machine border border-dashed"
                    >
                        <div
                            data-step=""
                            className="-m-px"
                            style={{ "--step": index + 2 } as CSSProperties}
                        >
                            {spec}
                        </div>
                    </div>
                ))}
            </div>
        </div>
    );
};

export default TranslateStage;
