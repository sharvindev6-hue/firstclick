// Runs inside the page. Lists what is visible in the current viewport, in reading order.
(() => {
  const INTERACTIVE = 'a[href], button, input, select, textarea, summary, [role="button"], [role="link"], [role="checkbox"], [role="radio"], [role="tab"], [role="menuitem"]';
  let refs = [];
  const clean = (text) => (text ?? "").replace(/\s+/g, " ").trim().slice(0, 160);

  const visibleRect = (el) => {
    const r = el.getBoundingClientRect();
    if (r.width < 2 || r.height < 2 || r.bottom <= 0 || r.right <= 0 || r.top >= innerHeight || r.left >= innerWidth) return null;
    return el.checkVisibility({ opacityProperty: true, visibilityProperty: true }) ? r : null;
  };

  const clickPoint = (el, r) => {
    const x = (Math.max(r.left, 0) + Math.min(r.right, innerWidth)) / 2;
    const y = (Math.max(r.top, 0) + Math.min(r.bottom, innerHeight)) / 2;
    const top = document.elementFromPoint(x, y);
    return top && (el.contains(top) || top.contains(el) || top.closest("label")?.contains(el)) ? { x, y } : null;
  };

  const nameOf = (el) =>
    clean(el.labels?.[0]?.innerText) || clean(el.innerText) || clean(el.placeholder) || clean(el.getAttribute("aria-label")) || clean(el.title) || "no label";

  const describe = (el) => {
    const tag = el.tagName.toLowerCase();
    const type = tag === "input" ? el.type : "";
    const role = el.getAttribute("role") ?? (tag === "a" ? "link" : ["checkbox", "radio"].includes(type) ? type : ["submit", "button"].includes(type) ? "button" : tag === "input" || tag === "textarea" ? "field" : tag);
    const state = [];
    if (role === "field") state.push(el.value ? `contains "${type === "password" ? "hidden" : clean(el.value)}"` : "empty");
    if (type === "checkbox" || type === "radio") state.push(el.checked ? "selected" : "not selected");
    if (el.getAttribute("aria-pressed") === "true") state.push("selected");
    if (tag === "select") state.push(`choices: ${[...el.options].map((o) => o.text).join(" | ")}; chosen: ${el.selectedOptions[0]?.text ?? "none"}`);
    if (el.disabled) state.push("disabled");
    return `${role} "${nameOf(el)}"${state.length ? ` (${state.join(", ")})` : ""}`;
  };

  window.__firstclick = {
    view() {
      refs = [];
      const lines = [];
      const visit = (node) => {
        if (node.nodeType === Node.TEXT_NODE) {
          const text = clean(node.textContent);
          if (text && node.parentElement && visibleRect(node.parentElement)) lines.push(text);
          return;
        }
        if (!(node instanceof HTMLElement) || ["SCRIPT", "STYLE", "NOSCRIPT", "TEMPLATE"].includes(node.tagName)) return;
        if (node.matches(INTERACTIVE)) {
          const rect = visibleRect(node);
          const point = rect && clickPoint(node, rect);
          if (!point) return;
          refs.push({ el: node, ...point });
          lines.push(`[${refs.length}] ${describe(node)}`);
          return;
        }
        if (node.tagName === "LABEL" && node.control) {
          for (const child of node.childNodes) if (child === node.control || child instanceof HTMLElement) visit(child);
          return;
        }
        node.childNodes.forEach(visit);
      };
      if (document.body) visit(document.body);
      const below = document.documentElement.scrollHeight - innerHeight - scrollY;
      return { lines, moreAbove: scrollY > 4, moreBelow: below > 4, labels: refs.map((r) => nameOf(r.el)) };
    },
    target(ref) {
      const found = refs[ref - 1];
      if (!found?.el.isConnected) return null;
      return { x: found.x, y: found.y, label: nameOf(found.el), tag: found.el.tagName.toLowerCase(), disabled: !!found.el.disabled };
    },
    select(ref, text) {
      const el = refs[ref - 1]?.el;
      const option = el instanceof HTMLSelectElement && [...el.options].find((o) => clean(o.text).toLowerCase() === text.trim().toLowerCase());
      if (!option) return false;
      el.value = option.value;
      el.dispatchEvent(new Event("input", { bubbles: true }));
      el.dispatchEvent(new Event("change", { bubbles: true }));
      return true;
    },
  };
})();
