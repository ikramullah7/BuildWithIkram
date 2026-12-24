"use client";
import { useCallback, useEffect, useRef, useState } from "react";

export function useAdminGuard(onDiscard: () => void) {
  const [dirty, setDirtyState] = useState(false);
  const dirtyRef = useRef(false),
    busyRef = useRef(false),
    editingUrl = useRef("");
  const editingState = useRef<unknown>(null),
    restoring = useRef(false);
  const setDirty = useCallback((value: boolean) => {
    if (value && !dirtyRef.current) {
      editingUrl.current = window.location.href;
      editingState.current = window.history.state;
    }
    dirtyRef.current = value;
    setDirtyState(value);
  }, []);
  const begin = useCallback(() => {
    if (busyRef.current) return false;
    editingUrl.current = window.location.href;
    editingState.current = window.history.state;
    busyRef.current = true;
    return true;
  }, []);
  const allow = useCallback(() => {
    if (busyRef.current) return false;
    if (dirtyRef.current) {
      if (
        !window.confirm("Discard your unsaved changes and leave this screen?")
      )
        return false;
      onDiscard();
    }
    setDirty(false);
    return true;
  }, [setDirty, onDiscard]);
  useEffect(() => {
    const signOut = (event: Event) => {
      if (!allow()) event.preventDefault();
    };
    window.addEventListener("learning:before-sign-out", signOut);
    const unload = (event: BeforeUnloadEvent) => {
      if (dirtyRef.current || busyRef.current) {
        event.preventDefault();
        event.returnValue = "";
      }
    };
    const click = (event: MouseEvent) => {
      if (
        event.defaultPrevented ||
        event.button !== 0 ||
        event.metaKey ||
        event.ctrlKey ||
        event.shiftKey ||
        event.altKey
      )
        return;
      const anchor = (event.target as Element).closest?.("a[href]");
      if (
        !(anchor instanceof HTMLAnchorElement) ||
        anchor.target === "_blank" ||
        anchor.hasAttribute("download")
      )
        return;
      const target = new URL(anchor.href);
      if (
        target.origin === location.origin &&
        target.pathname === location.pathname &&
        target.search === location.search
      )
        return;
      if (!allow()) {
        event.preventDefault();
        event.stopImmediatePropagation();
      }
    };
    const pop = (event: PopStateEvent) => {
      if (restoring.current) return;
      if (!dirtyRef.current && !busyRef.current) return;
      const restore = editingUrl.current;
      if (!allow()) {
        event.stopImmediatePropagation();
        window.history.pushState(editingState.current, "", restore);
        restoring.current = true;
        window.dispatchEvent(
          new PopStateEvent("popstate", { state: editingState.current }),
        );
        restoring.current = false;
      }
    };
    // Modern Next/Chrome may begin restoring a route before popstate effects run.
    const navigation = (window as Window & { navigation?: EventTarget })
      .navigation;
    const navigate = (event: Event) => {
      if (
        (event as Event & { navigationType?: string }).navigationType !==
          "traverse" ||
        !event.cancelable ||
        (!dirtyRef.current && !busyRef.current)
      )
        return;
      if (!allow()) event.preventDefault();
    };
    navigation?.addEventListener("navigate", navigate);
    document.addEventListener("click", click, true);
    window.addEventListener("popstate", pop, true);
    window.addEventListener("beforeunload", unload);
    return () => {
      window.removeEventListener("learning:before-sign-out", signOut);
      navigation?.removeEventListener("navigate", navigate);
      document.removeEventListener("click", click, true);
      window.removeEventListener("popstate", pop, true);
      window.removeEventListener("beforeunload", unload);
    };
  }, [allow]);
  return { dirty, setDirty, busyRef, allow, begin };
}
