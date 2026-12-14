import { required, scene, wait } from "@/scripts/motion";

const folder = required(document, "[data-apps]");
// Cada ícone começa a ganhar cor um pouco antes do anterior terminar.
const count = folder.querySelectorAll("[data-tile]").length;
const leadIn = 280;
const step = 580;
const interval = 420;
const duration = interval * (count - 1) + step;
folder.style.setProperty("--lead-in", leadIn + "ms");
folder.style.setProperty("--interval", interval + "ms");
folder.style.setProperty("--step", step + "ms");
folder.style.setProperty("--total", duration + "ms");

scene(folder, {
  reset() {
    folder.dataset["state"] = "start";
  },
  async play() {
    folder.dataset["state"] = "run";
    await wait(leadIn + duration + 260);
    delete folder.dataset["state"];
  },
});
