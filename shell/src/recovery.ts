/**
 * What she sees if the engine fails to load or stops: a plain message and a
 * reload. Her saved game is untouched (design.md §8, Updates).
 */
export function showRecovery(root: HTMLElement, detail: string): void {
  const box = document.createElement("div");
  box.className = "recovery";
  const message = document.createElement("p");
  message.textContent = "Something went wrong loading the game. Your game is saved.";
  const small = document.createElement("p");
  small.className = "recovery-detail";
  small.textContent = detail;
  const reload = document.createElement("button");
  reload.textContent = "Reload";
  reload.addEventListener("click", () => {
    location.reload();
  });
  box.append(message, small, reload);
  root.replaceChildren(box);
}
