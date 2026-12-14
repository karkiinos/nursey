"use client";

import { useEffect, useRef, type ReactNode } from "react";

export default function StudyDialog({
  children,
  label,
  onClose,
  drawer = false,
}: {
  children: ReactNode;
  label: string;
  onClose: () => void;
  drawer?: boolean;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = ref.current!;
    dialog.showModal();
    return () => dialog.close();
  }, []);
  useEffect(() => {
    if (!drawer) return;
    const desktop = matchMedia("(min-width: 768px)");
    const closeOnResize = () => {
      if (desktop.matches) onClose();
    };
    desktop.addEventListener("change", closeOnResize);
    return () => desktop.removeEventListener("change", closeOnResize);
  }, [drawer, onClose]);
  return (
    <dialog
      ref={ref}
      aria-label={label}
      className={drawer ? "study-dialog drawer" : "study-dialog"}
      onCancel={onClose}
      onPointerDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      {children}
    </dialog>
  );
}
