"use client";

import { startTransition, type FormEvent } from "react";

// React 19 clears a <form action={fn}> after the action runs, even when the
// action returns an error message, so a failed save would wipe everything
// typed (and every photo picked). Submitting through onSubmit instead keeps
// the form as it is; on success the action redirects away anyway.
//
// `prepare` may change the data first (e.g. shrink photos) or return null to
// stop (e.g. a check failed in the browser).
export function keepOnError(
  dispatch: (data: FormData) => void,
  prepare?: (data: FormData, form: HTMLFormElement) => Promise<FormData | null> | FormData | null,
) {
  return async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = event.currentTarget;
    let data: FormData | null = new FormData(form);
    if (prepare) data = await prepare(data, form);
    if (!data) return;
    const ready = data;
    startTransition(() => dispatch(ready));
  };
}

// Puts the cursor on the field a message is about and brings it into view.
export function focusField(id: string | undefined) {
  if (!id) return;
  const el = document.getElementById(id);
  if (!el) return;
  el.scrollIntoView({ behavior: "smooth", block: "center" });
  if (el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement || el instanceof HTMLSelectElement || el instanceof HTMLButtonElement) {
    el.focus({ preventScroll: true });
  }
}
