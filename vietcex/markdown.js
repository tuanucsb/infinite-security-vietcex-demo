import { el } from "./util.js";
function inline(node, value, citation) {
  const tokens = /(`[^`]+`|\[[^\]\n]+\]\([^\s()]+\)|\[[\w.-]+\]|\\\*\\\*(?=\S).+?\\\*\\\*|\*\*\*(?=\S).+?\*\*\*|\*\*(?=\S).+?\*\*|__(?=\S).+?__|\*(?![\s*])[^*]+?\*)/g;
  let offset = 0;
  for (const match of value.matchAll(tokens)) {
    const part = match[0];
    node.append(value.slice(offset, match.index));
    if (part.startsWith("`")) node.append(el("code", null, part.slice(1, -1)));
    else if (part.startsWith("[")) {
      const link = /^\[([^\]]+)\]\(([^)]+)\)$/.exec(part);
      if (!link) node.append(citation?.(part.slice(1, -1)) || part);
      else if (/^https?:\/\//i.test(link[2])) {
        const a = el("a", null, link[1]);
        a.href = link[2]; a.target = "_blank"; a.rel = "noopener noreferrer";
        node.append(a);
      } else node.append(link[1]);
    } else {
      const escaped = part.startsWith("\\");
      const triple = part.startsWith("***");
      const bold = escaped || triple || part.startsWith("**") || part.startsWith("__");
      const width = escaped ? 4 : triple ? 3 : bold ? 2 : 1;
      const emphasis = el(bold ? "strong" : "em");
      const content = triple ? emphasis.appendChild(el("em")) : emphasis;
      inline(content, part.slice(width, -width), citation);
      node.append(emphasis);
    }
    offset = match.index + part.length;
  }
  node.append(value.slice(offset));
  return node;
}
const listItem = /^(\s*)([-*+•]|\d+[.)])\s+(.*)$/;
const heading = /^\s{0,3}(#{1,6})\s+(.*)$/;
const fence = /^\s{0,3}(`{3,}|~{3,})[^`]*$/;
const rule = /^\s*(?:-{3,}|\*{3,}|_{3,})\s*$/;
const cells = line => line.trim().replace(/^\||(?<!\\)\|$/g, "").split(/(?<!\\)\|/).map(v => v.trim().replace(/\\\|/g, "|"));
function tableStart(lines, i) {
  if (!lines[i]?.includes("|") || !lines[i+1]?.includes("|")) return false;
  const separators = cells(lines[i+1]);
  return separators.every(cell => /^:?-{3,}:?$/.test(cell)) && separators.length === cells(lines[i]).length;
}
export function markdown(src, citation) {
  const root = el("div", "vx-md");
  const lines = src.replace(/\r\n?/g, "\n").split("\n");
  let i = 0;
  while (i < lines.length) {
    const line = lines[i];
    if (!line.trim()) { i++; continue; }
    const code = fence.exec(line);
    if (code) {
      const marker = code[1];
      const body = [];
      i++;
      while (i < lines.length) {
        const next = lines[i++], trimmed = next.trim();
        if (trimmed.startsWith(marker) && !trimmed.replaceAll(marker[0], "")) break;
        body.push(next);
      }
      const pre = el("pre");
      pre.append(el("code", null, body.join("\n")));
      root.append(pre);
      continue;
    }
    const h = heading.exec(line);
    if (h) { root.append(inline(el("h" + Math.min(6, h[1].length + 1), "vx-md-h"), h[2], citation)); i++; continue; }
    if (rule.test(line)) { root.append(el("hr")); i++; continue; }
    if (tableStart(lines, i)) {
      const table = el("table", "vx-table"), head = el("thead"), row = el("tr"), body = el("tbody");
      const headers = cells(line);
      for (const label of headers) {
        const th = el("th"); th.scope = "col"; row.append(inline(th, label, citation));
      }
      head.append(row);
      i += 2;
      while (i < lines.length && lines[i].includes("|") && !fence.test(lines[i])) {
        const tr = el("tr"), fields = cells(lines[i++]);
        headers.forEach((_, j) => tr.append(inline(el("td"), fields[j] || "", citation)));
        body.append(tr);
      }
      table.append(head, body);
      const wrap = el("div", "vx-data-table"); wrap.append(table); root.append(wrap);
      continue;
    }
    if (listItem.test(line)) {
      const stack = [];
      while (i < lines.length) {
        const item = listItem.exec(lines[i]);
        if (!item) {
          if (/^\s{2,}\S/.test(lines[i]) && !fence.test(lines[i]) && !tableStart(lines, i)) {
            inline(stack.at(-1).last, " " + lines[i++].trim(), citation);
            continue;
          }
          if (!lines[i].trim() && listItem.test(lines[i+1] || "")) { i++; continue; }
          break;
        }
        const indent = item[1].length, ordered = /^\d/.test(item[2]);
        while (stack.length && stack.at(-1).indent > indent) stack.pop();
        if (stack.at(-1)?.indent === indent && stack.at(-1).ordered !== ordered) stack.pop();
        if (stack.at(-1)?.indent !== indent) {
          const list = el(ordered ? "ol" : "ul");
          if (ordered && parseInt(item[2], 10) !== 1) list.start = parseInt(item[2], 10);
          (stack.at(-1)?.last || root).append(list);
          stack.push({indent, ordered, list});
        }
        const level = stack.at(-1);
        level.last = level.list.appendChild(inline(el("li"), item[3], citation));
        i++;
      }
      continue;
    }
    let paragraph = lines[i++].trim();
    while (i < lines.length && lines[i].trim() && !heading.test(lines[i]) && !fence.test(lines[i])
      && !rule.test(lines[i]) && !listItem.test(lines[i]) && !tableStart(lines, i)) paragraph += " " + lines[i++].trim();
    root.append(inline(el("p"), paragraph, citation));
  }
  return root;
}
