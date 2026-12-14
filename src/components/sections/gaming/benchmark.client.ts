import { integer } from "@/lib/format";
import { ARRIVE, required, scene, tween } from "@/scripts/motion";

const race = required(document, "[data-bench]");
const extra = required(race, "[data-extra]");
const result = required(race, "[data-result]");
const lanes = [...race.querySelectorAll<HTMLElement>("[data-score]")].map((score) => ({
  score,
  final: Number(score.dataset["final"]),
}));

scene(race, {
  reset() {
    race.dataset["state"] = "start";
    for (const { score } of lanes) score.textContent = "0";
  },
  async play() {
    // O mesmo progresso controla o tamanho da barra e a pontuação, inclusive em telas lentas.
    race.dataset["state"] = "start";
    await tween(1500, (p) => {
      race.style.setProperty("--progress", String(p));
      lanes.forEach(({ score, final }) => {
        const next = integer(final * p);
        if (score.textContent !== next) score.textContent = next;
      });
    });
    delete race.dataset["state"];
    race.style.removeProperty("--progress");
    extra.animate([{ clipPath: "inset(0 100% 0 0)" }, { clipPath: "inset(0)" }], {
      duration: 480,
      easing: ARRIVE,
    });
    result.animate(
      [
        { opacity: 0, transform: "translateY(5px)" },
        { opacity: 1, transform: "none" },
      ],
      { duration: 560, delay: 130, easing: ARRIVE, fill: "backwards" },
    );
  },
});
