"use client";

import { useEffect, useState } from "react";

export function useHistoryDialog(dialogId: string) {
  const [isOpen, setIsOpen] = useState(
    false,
  );

  useEffect(() => {
    const frame = window.requestAnimationFrame(() => {
      setIsOpen(window.history.state?.platformDialogId === dialogId);
    });

    function handlePopState(event: PopStateEvent) {
      setIsOpen(event.state?.platformDialogId === dialogId);
    }

    window.addEventListener("popstate", handlePopState);
    return () => {
      window.cancelAnimationFrame(frame);
      window.removeEventListener("popstate", handlePopState);
    };
  }, [dialogId]);

  useEffect(() => {
    if (!isOpen) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = previous;
    };
  }, [isOpen]);

  function open() {
    window.history.pushState(
      { ...(window.history.state ?? {}), platformDialogId: dialogId },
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