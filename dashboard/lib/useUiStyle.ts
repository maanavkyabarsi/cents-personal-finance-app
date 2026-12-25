"use client";

import { useSyncExternalStore } from "react";

export type UiStyle = "classic" | "y2k";

// `data-ui` on <html> is the source of truth, like the `dark` class in useTheme: the
// inline script in app/layout.tsx sets it before hydration. New visitors get "y2k".
function subscribe(onChange: () => void) {
  const observer = new MutationObserver(onChange);
  observer.observe(document.documentElement, {
    attributes: true,
    attributeFilter: ["data-ui"],
  });
  return () => observer.disconnect();
}

function getSnapshot(): UiStyle {
  return document.documentElement.dataset.ui === "classic" ? "classic" : "y2k";
}

function getServerSnapshot(): UiStyle {
  return "y2k";
}

function setUiStyle(next: UiStyle) {
  document.documentElement.dataset.ui = next;
  try {
    localStorage.setItem("fp-ui", next);
  } catch {}
}

export function useUiStyle(): [UiStyle, (next: UiStyle) => void] {
  const ui = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
  return [ui, setUiStyle];
}
