import { required, scene, wait } from "@/scripts/motion";

const folder = required(document, "[data-apps]");
const apps = [...folder.querySelectorAll<HTMLElement>("[data-tile]")];
const current = required(folder, "[data-current]");

function prepare() {
  folder.dataset["state"] = "start";
  current.textContent = "Preparando…";
}
scene(folder, {
  reset: prepare,
  async play() {
    prepare();
    await wait(160);
    folder.dataset["state"] = "run";
    await wait(660);
    for (const [index, app] of apps.entries()) {
      current.textContent = "Instalando " + app.dataset["tile"];
      folder.style.setProperty("--progress", String((index + 1) / apps.length));
      await wait(320);
      app.classList.add("ok");
    }
    await wait(360);
    delete folder.dataset["state"];
  },
});
