// Usa a mesma série do SVG no cursor e na leitura por teclado, sem cronômetro de fundo.
for (const graph of document.querySelectorAll<HTMLElement>(".graph")) {
  const slider = graph.querySelector("input");
  const plot = graph.querySelector<HTMLElement>(".plot");
  const cursor = graph.querySelector<HTMLElement>(".crosshair");
  const label = cursor?.querySelector("output");
  if (!slider || !plot || !cursor || !label) continue;
  const min = Number(plot.dataset["low"]);
  const max = Number(plot.dataset["high"]);
  const unit = plot.dataset["unit"];
  const last = Number(slider.max);
  const channels = ["cpu", "gpu"].map((key) => {
    const number = graph.querySelector<HTMLElement>("." + key + " [data-values]");
    const dot = cursor.querySelector<HTMLElement>("." + key);
    return { key, number, dot, points: number?.dataset["values"]?.split(",").map(Number) ?? [] };
  });
  const render = (index: number, show = true) => {
    const time = index === last ? "Agora" : "−" + (last - index) + " s";
    label.textContent = time;
    label.style.transform = index < last / 2 ? "translateX(100%)" : "none";
    slider.value = String(index);
    cursor.hidden = !show;
    cursor.style.left = (index / last) * 100 + "%";
    const values = [time];
    for (const { key, number, dot, points } of channels) {
      const value = points[index];
      if (!number || !dot || value === undefined) continue;
      number.textContent = String(value);
      dot.style.top = ((max - value) / (max - min)) * 100 + "%";
      values.push(key.toUpperCase() + " " + value + " " + unit);
    }
    slider.setAttribute("aria-valuetext", values.join(", "));
  };
  slider.hidden = false;
  render(last, false);
  slider.addEventListener("input", () => render(Number(slider.value)));
  slider.addEventListener("focus", () => render(Number(slider.value)));
  slider.addEventListener("blur", () => render(last, false));
  slider.addEventListener("pointermove", (event) => {
    if (event.pointerType !== "mouse" || event.buttons !== 0) return;
    const { left, width } = slider.getBoundingClientRect();
    render(Math.round(Math.max(0, Math.min(1, (event.clientX - left) / width)) * last));
  });
  slider.addEventListener("pointerleave", (event) => {
    if (event.pointerType === "mouse" && !slider.matches(":focus-visible")) render(last, false);
  });
}
