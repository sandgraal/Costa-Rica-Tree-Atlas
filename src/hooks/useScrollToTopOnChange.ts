import { useEffect, useRef } from "react";

/** A new step or screen starts at its top, not where the last one ended. */
export function useScrollToTopOnChange(value: unknown) {
  const last = useRef(value);
  useEffect(() => {
    if (last.current !== value) window.scrollTo(0, 0);
    last.current = value;
  }, [value]);
}
