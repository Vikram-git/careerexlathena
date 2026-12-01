export function focusFirstError(
  errors: Record<string, unknown>,
  root?: ParentNode | null,
): void {
  const firstKey = Object.keys(errors)[0];
  if (!firstKey) return;
  const scope = root ?? document;
  const el =
    (scope.querySelector(`[name="${firstKey}"]`) as HTMLElement | null) ||
    (scope.querySelector(`#${CSS.escape(firstKey)}`) as HTMLElement | null) ||
    (scope.querySelector("[aria-invalid='true']") as HTMLElement | null);
  el?.focus();
  el?.scrollIntoView({ block: "center", behavior: "smooth" });
}
