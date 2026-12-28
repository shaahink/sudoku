export function element(tag: string, className: string, parent: Element): HTMLElement {
  const created = document.createElement(tag);
  created.className = className;
  parent.append(created);
  return created;
}
