// Whether an AI drafting service is wired up behind the API. Off unless the
// build says otherwise. It only ever chooses copy: with it off, booth says
// plainly that drafting is not connected and never pretends to be working.
export const AI_DRAFTING_ENABLED: boolean =
    import.meta.env.VITE_AI_DRAFTING_ENABLED === "true";
