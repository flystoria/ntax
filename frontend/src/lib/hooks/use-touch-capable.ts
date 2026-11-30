import { useEffect, useState } from "react";

export function useTouchCapable(): boolean {
  const [touchCapable, setTouchCapable] = useState(false);

  useEffect(() => {
    const isTouch =
      "ontouchstart" in window ||
      navigator.maxTouchPoints > 0 ||
      window.matchMedia("(pointer: coarse)").matches;
    setTouchCapable(isTouch);
  }, []);

  return touchCapable;
}
