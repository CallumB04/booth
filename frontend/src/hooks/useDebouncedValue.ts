import { useEffect, useState } from "react";

// The value, once it has stopped changing for `delay` ms. For sending what is
// typed to the server without a request per keystroke.
const useDebouncedValue = <T>(value: T, delay = 250): T => {
    const [debounced, setDebounced] = useState<T>(value);

    useEffect(() => {
        const timer = window.setTimeout(() => setDebounced(value), delay);
        return () => window.clearTimeout(timer);
    }, [value, delay]);

    return debounced;
};

export default useDebouncedValue;
