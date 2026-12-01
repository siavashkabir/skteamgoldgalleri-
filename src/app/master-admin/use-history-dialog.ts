"use client";

import { useEffect, useState } from "react";

export function useHistoryDialog(dialogId: string) {
  const [isOpen, setIsOpen] = useState(false);

  useEffect(() => {
    function handlePopState(event: PopStateEvent) {
      setIsOpen(event.state?.skteamDialogId === dialogId);
    }

    window.addEventListener("popstate", handlePopState);
    return () => window.removeEventListener("popstate", handlePopState);
  }, [dialogId]);

  function open() {
    window.history.pushState(
      { ...(window.history.state ?? {}), skteamDialogId: dialogId },
      "",
      window.location.href,
    );
    setIsOpen(true);
  }

  function close() {
    window.history.back();
  }

  return { isOpen, open, close };
}