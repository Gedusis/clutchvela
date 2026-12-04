import "./starfield.css";

export function mountStarfield() {
  if (document.querySelector(".snowField")) return;
  const field = document.createElement("div");
  field.className = "snowField";
  field.setAttribute("aria-hidden", "true");
  const count = Math.min(170, Math.max(52, Math.round(innerWidth / 10)));
  for (let i = 0; i < count; i++) {
    const star = document.createElement("i");
    const duration = 38 + Math.random() * 48;
    star.style.setProperty("--x", Math.random() * 100 + "%");
    star.style.setProperty("--size", 1 + Math.random() * 1.5 + "px");
    star.style.setProperty("--sway", (Math.random() - .5) * 38 + "px");
    star.style.setProperty("--duration", duration + "s");
    star.style.setProperty("--delay", -Math.random() * duration + "s");
    star.style.setProperty("--alpha", String(.15 + Math.random() * .23));
    star.style.setProperty("--tint", Math.random() < .16 ? "var(--star-accent)" : "#bdc9ce");
    field.append(star);
  }
  document.body.prepend(field);
  const visibility = () => field.classList.toggle("paused", document.hidden);
  document.addEventListener("visibilitychange", visibility);
  visibility();
}
