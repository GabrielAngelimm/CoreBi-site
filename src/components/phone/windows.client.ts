import { openSheet } from "@/components/ui/sheet.client";

const notice = document.querySelector<HTMLDialogElement>("#m-windows");
const nav = navigator as Navigator & { userAgentData?: { platform?: string } };
const platform = nav.userAgentData?.platform || nav.platform;
const windows = /^win/i.test(platform) || /Windows NT/.test(nav.userAgent);
const mobile = /Android|iPhone|iPad|iPod/i.test(nav.userAgent);
if (notice && (!windows || mobile)) {
  for (const link of document.querySelectorAll<HTMLAnchorElement>("[data-download]")) {
    link.addEventListener("click", (event) => {
      if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      openSheet(notice);
    });
  }
}
