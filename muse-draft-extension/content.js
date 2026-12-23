// Put your agent's sending address here to ignore everyone else. Empty = any sender.
const ALLOWED_SENDER = "";

function parseSubject(subject) {
  const m = subject.match(/^(.*?)\s*\|-->(.*)$/);
  if (!m) return null;
  const to = m[2].split(/[\s,;]+/).filter(Boolean);
  const isEmail = (a) => /^[^\s@<>|]+@[^\s@<>|]+\.[^\s@<>|]+$/.test(a);
  return to.length && to.every(isEmail) ? { subject: m[1].trim(), to } : null;
}

function composeUrl(base, draft) {
  return base + "?" + new URLSearchParams({ view: "cm", fs: "1", to: draft.to, su: draft.subject, body: draft.body });
}

function readOpenEmail() {
  const heading = document.querySelector("h2.hP");
  const body = document.querySelector("div.a3s");
  const parsed = heading && parseSubject(heading.innerText);
  if (!parsed || !body) return null;
  const sender = document.querySelector("span.gD")?.getAttribute("email") || "";
  if (ALLOWED_SENDER && sender.toLowerCase() !== ALLOWED_SENDER.toLowerCase()) return null;
  return { ...parsed, body: body.innerText.trim() };
}

function update() {
  const email = readOpenEmail();
  let box = document.getElementById("muse-draft");
  const key = email ? email.to.join(",") : "";
  if (box && box.dataset.key === key) return;
  box?.remove();
  if (!email) return;
  box = document.createElement("div");
  box.id = "muse-draft";
  box.dataset.key = key;
  box.style.cssText = "position:fixed;right:24px;bottom:24px;z-index:9999;display:flex;flex-direction:column;gap:8px";
  const choices = email.to.length > 1 ? [email.to.join(","), ...email.to] : email.to;
  for (const to of choices) {
    const button = document.createElement("button");
    button.style.cssText = "padding:12px 18px;border:0;border-radius:8px;background:#1a73e8;color:#fff;cursor:pointer";
    button.textContent = "Draft to " + to.replaceAll(",", " + ");
    button.onclick = () => {
      const now = readOpenEmail();   // re-read so it matches what is on screen
      if (!now || !to.split(",").every((a) => now.to.includes(a))) return;
      const user = location.pathname.match(/\/mail\/u\/\d+\//)?.[0] || "/mail/";
      window.open(composeUrl(location.origin + user, { ...now, to }), "_blank");
    };
    box.appendChild(button);
  }
  document.body.appendChild(box);
}

if (typeof document !== "undefined") setInterval(update, 1000);
if (typeof module !== "undefined") module.exports = { parseSubject, composeUrl };
