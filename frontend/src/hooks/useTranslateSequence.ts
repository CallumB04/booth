import {
    useCallback,
    useEffect,
    useRef,
    useState,
    type CSSProperties,
} from "react";

type TranslateState = "idle" | "done";

type TranslateSequenceOptions = {
    autoplay?: boolean; // play once on mount
    baseDelay?: number; // ms before the first highlight
    stagger?: number; // ms between steps
    fillDelay?: number; // ms before confidence bars fill, defaults to baseDelay
    seamDelay?: number; // ms before the seam dot lights, defaults to baseDelay
    duration?: number; // ms until onDone fires
    onDone?: () => void;
};

export type TranslateStageProps = {
    "data-translate": "";
    "data-state": TranslateState;
    style: CSSProperties;
};

const prefersReducedMotion = () =>
    typeof window !== "undefined" &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches;

// Drives the ask-to-spec motion. Spread stageProps onto the element that wraps
// the ask and the specs: children opt in with data-step (enter), the ask-mark
// class (highlight) or data-fill (bar), and the CSS in App.css does the rest.
// The stage starts "idle" (everything waiting) and flips to "done" (everything
// in place), each child transitioning after its own delay. With reduced motion
// it is "done" from the first paint and never animates.
const useTranslateSequence = ({
    autoplay = true,
    baseDelay = 400,
    stagger = 400,
    fillDelay,
    seamDelay,
    duration,
    onDone,
}: TranslateSequenceOptions = {}) => {
    const [state, setState] = useState<TranslateState>(() =>
        prefersReducedMotion() || !autoplay ? "done" : "idle"
    );

    const frame = useRef<number>(0);
    const timer = useRef<number>(0);
    const onDoneRef = useRef(onDone);
    useEffect(() => {
        onDoneRef.current = onDone;
    });

    const cancel = () => {
        cancelAnimationFrame(frame.current);
        window.clearTimeout(timer.current);
    };

    // two frames, so the idle state is painted before it is left
    // A timer backs the frames up: a hidden tab gets no animation frames, and
    // content must never stay invisible waiting for one.
    const run = useCallback(() => {
        cancel();
        let finished = false;
        const finish = () => {
            if (finished) return;
            finished = true;
            cancel();
            setState("done");
            timer.current = window.setTimeout(
                () => onDoneRef.current?.(),
                duration ?? 0
            );
        };
        frame.current = requestAnimationFrame(() => {
            frame.current = requestAnimationFrame(finish);
        });
        timer.current = window.setTimeout(finish, 120);
    }, [duration]);

    // Rewinds and plays again, e.g. when a new spec arrives
    const play = useCallback(() => {
        if (prefersReducedMotion()) {
            setState("done");
            onDoneRef.current?.();
            return;
        }

        setState("idle");
        run();
    }, [run]);

    useEffect(() => {
        if (autoplay && !prefersReducedMotion()) run();
        return cancel;
        // mount only, play() covers every later run
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    const stageProps: TranslateStageProps = {
        "data-translate": "",
        "data-state": state,
        style: {
            "--translate-base": `${baseDelay}ms`,
            "--translate-stagger": `${stagger}ms`,
            "--translate-fill-delay": `${fillDelay ?? baseDelay}ms`,
            "--translate-seam-delay": `${seamDelay ?? baseDelay}ms`,
        } as CSSProperties,
    };

    return { stageProps, state, play };
};

export default useTranslateSequence;
