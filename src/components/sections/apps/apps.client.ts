import { required, scene, wait } from "@/scripts/motion";

const folder = required(document, "[data-apps]");
const apps = [...folder.querySelectorAll<HTMLElement>("[data-tile]")];
const current = required(folder, "[data-current]");

const step = 490;
folder.style.setProperty("--step", step + "ms");

function prepare() {
  folder.dataset["state"] = "start";
  current.textContent = "Preparando…";
}
scene(folder, {
  reset: prepare,
  async play() {
    prepare();
    await wait(100);
    folder.dataset["state"] = "run";
    await wait(460);
    // O contador fica no mesmo lugar mesmo quando os nomes dos apps têm larguras diferentes.
    for (const [index, app] of apps.entries()) {
      current.textContent = `Instalando ${index + 1} de ${apps.length}`;
      app.classList.add("installing");
      folder.style.setProperty("--progress", String((index + 1) / apps.length));
      await wait(step);
      app.classList.replace("installing", "ok");
    }
    await wait(220);
    delete folder.dataset["state"];
  },
});
