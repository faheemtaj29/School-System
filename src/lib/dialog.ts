/**
 * In-app replacement for window.prompt(), which browsers can block and Electron does not
 * support at all. Returns the typed text, or null when the user cancels.
 * Uses the app's own modal styles, so it looks like every other dialog.
 */
export function askText(
  message: string,
  options: { title?: string; defaultValue?: string; confirmLabel?: string; placeholder?: string } = {}
): Promise<string | null> {
  return new Promise((resolve) => {
    const backdrop = document.createElement("div");
    backdrop.className = "modal-backdrop";
    backdrop.style.zIndex = "1000";

    const dialog = document.createElement("div");
    dialog.className = "modal pad";
    dialog.setAttribute("role", "dialog");
    dialog.setAttribute("aria-modal", "true");
    dialog.style.maxWidth = "460px";

    const heading = document.createElement("h2");
    heading.textContent = options.title || "Please enter";
    heading.style.marginBottom = "8px";

    // textContent keeps the message safe even if it contains user-entered text.
    const text = document.createElement("p");
    text.textContent = message;
    text.style.cssText = "white-space:pre-wrap;color:var(--text-2);margin-bottom:12px;max-height:40vh;overflow:auto";

    const input = document.createElement("input");
    input.className = "inp";
    input.type = "text";
    input.value = options.defaultValue || "";
    if (options.placeholder) input.placeholder = options.placeholder;
    input.style.width = "100%";

    const row = document.createElement("div");
    row.style.cssText = "display:flex;justify-content:flex-end;gap:8px;margin-top:16px";
    const cancel = document.createElement("button");
    cancel.type = "button";
    cancel.className = "btn-ghost";
    cancel.textContent = "Cancel";
    const ok = document.createElement("button");
    ok.type = "button";
    ok.className = "btn-primary";
    ok.textContent = options.confirmLabel || "OK";
    row.append(cancel, ok);

    dialog.append(heading, text, input, row);
    backdrop.append(dialog);

    const previous = document.activeElement as HTMLElement | null;
    const close = (value: string | null) => {
      document.removeEventListener("keydown", onKey, true);
      backdrop.remove();
      previous?.focus?.();
      resolve(value);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        close(null);
      } else if (e.key === "Enter" && document.activeElement !== cancel) {
        e.preventDefault();
        close(input.value);
      }
    };
    cancel.onclick = () => close(null);
    ok.onclick = () => close(input.value);
    backdrop.onmousedown = (e) => {
      if (e.target === backdrop) close(null);
    };
    document.addEventListener("keydown", onKey, true);
    document.body.append(backdrop);
    input.focus();
    input.select();
  });
}
