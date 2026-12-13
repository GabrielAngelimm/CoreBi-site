import { required, scene, wait } from "@/scripts/motion";

const pack = required(document, "[data-apps]");
const apps = [...pack.querySelectorAll<HTMLElement>("[data-tile]")];
const current = required(pack, "[data-current]");

function prepare() {
  pack.dataset["state"] = "start";
  current.textContent = "Preparando a fila…";
}

scene(pack, {
  reset: prepare,
  async play() {
    prepare();
    await wait(250);
    pack.dataset["state"] = "run";
    await wait(620);
    for (const [i, app] of apps.entries()) {
      current.textContent = "Instalando " + app.dataset["tile"];
      current.animate(
        [
          { opacity: 0, transform: "translateY(.38em)" },
          { opacity: 1, transform: "none" },
        ],
        { duration: 155, easing: "ease-out" },
      );
      await wait(Math.max(235, 440 - 32 * i));
      app.classList.add("ok");
    }
    await wait(455);
    delete pack.dataset["state"];
  },
});
