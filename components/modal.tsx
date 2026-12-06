"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { X } from "lucide-react";

export default function Modal({ title, children, onClose, className, id, busy = false }: { title: string; children: ReactNode; onClose: () => void; className?: string; id?: string; busy?: boolean }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const titleId = id ? `${id}-title` : "modal-title";
  useEffect(() => {
    const element = dialog.current;
    const trigger = document.activeElement;
    element?.showModal();
    return () => {
      element?.close();
      if (trigger instanceof HTMLElement && trigger.isConnected) trigger.focus({ preventScroll: true });
    };
  }, []);
  return <dialog ref={dialog} id={id} className={className} onCancel={event => { event.preventDefault(); if (!busy) onClose(); }} onClick={event => {
    if (busy || event.target !== event.currentTarget) return;
    const rect = event.currentTarget.getBoundingClientRect();
    if (event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom) onClose();
  }} aria-labelledby={titleId} aria-busy={busy}>
    <div className="modal-head"><h2 id={titleId} tabIndex={-1}>{title}</h2><button type="button" className="icon-button" disabled={busy} onClick={onClose} aria-label="Close dialog"><X size={20}/></button></div>{children}
  </dialog>;
}
