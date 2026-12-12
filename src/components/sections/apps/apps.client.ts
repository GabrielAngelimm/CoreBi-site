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
    await wait(510);
    for (const app of apps) {
      current.textContent = "Instalando " + app.dataset["tile"];
      await wait(310);
      app.classList.add("ok");
    }
    await wait(360);
    delete pack.dataset["state"];
  },
});
