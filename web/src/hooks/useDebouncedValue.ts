import { useEffect, useState } from "react"

/**
 * Returns `value`, but only after it has stopped changing for `delayMs`.
 *
 * Typing "mumbai" into the search box changes the input 6 times; without this,
 * that is 6 query keys and 6 requests. With it, only "mumbai" is sent.
 * The input itself still updates on every keystroke (it uses the raw value).
 */
export function useDebouncedValue<T>(value: T, delayMs = 300): T {
    const [debounced, setDebounced] = useState(value)

    useEffect(() => {
        const timer = setTimeout(() => setDebounced(value), delayMs)
        // A new keystroke runs this cleanup first, cancelling the pending update.
        // That is the whole debounce.
        return () => clearTimeout(timer)
    }, [value, delayMs])

    return debounced
}
