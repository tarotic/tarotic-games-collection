/* Tarotic motion kit, shared by every game.
   Motion explains a change of state; under prefers-reduced-motion every call here does nothing,
   so the game just shows the new state. */
(function () {
  "use strict";
  const mq = window.matchMedia ? window.matchMedia("(prefers-reduced-motion: reduce)") : null;
  const reduced = () => Boolean(mq && mq.matches);
  const canAnimate = () => !reduced() && typeof Element !== "undefined" && "animate" in Element.prototype;

  /** Where each keyed element ([data-card] by default) sits right now. */
  function capture(root, selector) {
    const map = new Map();
    (root || document).querySelectorAll(selector || "[data-card]").forEach((el) => {
      if (el.classList.contains("ghosted")) return;
      map.set(el.dataset.card, el.getBoundingClientRect());
    });
    return map;
  }

  /** After a re-render, slide every keyed element from where `before` saw it to where it is now.
      Elements that weren't there before turn over into place (a card flipped up or drawn). */
  function slide(root, before, opts) {
    if (!canAnimate() || !before || !before.size) return;
    const o = Object.assign({ duration: 220, selector: "[data-card]", flipNew: true }, opts);
    (root || document).querySelectorAll(o.selector).forEach((el) => {
      const was = before.get(el.dataset.card);
      if (!was) {
        if (o.flipNew) el.animate(
          [{ transform: "perspective(600px) rotateY(-90deg)", opacity: 0.4 }, { transform: "none", opacity: 1 }],
          { duration: 260, easing: "cubic-bezier(.2,.8,.3,1)" });
        return;
      }
      const now = el.getBoundingClientRect();
      const dx = was.left - now.left, dy = was.top - now.top;
      if (Math.abs(dx) < 1 && Math.abs(dy) < 1) return;
      el.animate([{ transform: `translate(${dx}px, ${dy}px)` }, { transform: "none" }],
        { duration: o.duration, easing: "cubic-bezier(.2,.7,.3,1)" });
    });
  }

  /** A short burst of suit glyphs and gold flecks for a win. Purely decorative. */
  function celebrate() {
    if (!canAnimate() || !document.body) return;
    const layer = document.createElement("div");
    layer.setAttribute("aria-hidden", "true");
    layer.style.cssText = "position:fixed;inset:0;pointer-events:none;z-index:1000;overflow:hidden";
    document.body.appendChild(layer);
    const glyphs = ["♠", "♥", "♦", "♣", "", "", ""];
    const w = window.innerWidth, h = window.innerHeight;
    for (let i = 0; i < 36; i++) {
      const g = glyphs[i % glyphs.length];
      const p = document.createElement("span");
      const size = g ? 18 + Math.random() * 16 : 8 + Math.random() * 6;
      p.textContent = g;
      p.style.cssText = `position:absolute;left:${w / 2}px;top:${h * 0.72}px;font:700 ${size}px/1 system-ui;` +
        (g ? `color:${g === "♥" || g === "♦" ? "var(--suit-red, #c0182b)" : "var(--card-face, #fff)"};text-shadow:0 2px 6px #0007`
           : `width:${size}px;height:${size}px;border-radius:2px;background:var(--gold, #f2c14e)`);
      layer.appendChild(p);
      const angle = -Math.PI / 2 + (Math.random() - 0.5) * 1.6;
      const dist = h * (0.35 + Math.random() * 0.4);
      const x = Math.cos(angle) * dist, y = Math.sin(angle) * dist;
      p.animate([
        { transform: "translate(-50%, -50%) scale(0.4) rotate(0deg)", opacity: 1 },
        { transform: `translate(calc(-50% + ${x}px), calc(-50% + ${y}px)) scale(1) rotate(${(Math.random() - 0.5) * 540}deg)`, opacity: 1, offset: 0.55 },
        { transform: `translate(calc(-50% + ${x * 1.15}px), calc(-50% + ${y + h * 0.35}px)) scale(0.9) rotate(${(Math.random() - 0.5) * 720}deg)`, opacity: 0 },
      ], { duration: 1500 + Math.random() * 600, easing: "cubic-bezier(.15,.6,.4,1)", delay: Math.random() * 120, fill: "forwards" });
    }
    setTimeout(() => layer.remove(), 2400);
  }

  /** Count a number up (or down) to `to` in place, for scores. */
  function countTo(el, to) {
    const from = Number(el.dataset.shown != null ? el.dataset.shown : el.textContent) || 0;
    el.dataset.shown = String(to);
    if (!canAnimate() || from === to || !isFinite(from)) { el.textContent = String(to); return; }
    const start = performance.now(), ms = Math.min(600, 120 + Math.abs(to - from) * 12);
    const tick = (t) => {
      const k = Math.min(1, (t - start) / ms), e = 1 - (1 - k) ** 3;
      if (el.dataset.shown !== String(to)) return; // a newer count took over
      el.textContent = String(Math.round(from + (to - from) * e));
      if (k < 1) requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  }

  window.TaroticMotion = { reduced, capture, slide, celebrate, countTo };
})();
