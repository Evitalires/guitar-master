import "./ui/styles/theme.css";
import { mount } from "svelte";
import App from "./App.svelte";
import StyleguideView from "./ui/StyleguideView.svelte";
import { isPracticeLabPath, isStyleguidePath } from "./ui/routing";

const target = document.getElementById("app");
if (!target) {
  throw new Error("Root #app element not found");
}

const app = isStyleguidePath(window.location.pathname, window.location.search)
  ? mount(StyleguideView, { target })
  : mount(App, {
      target,
      props: { lab: isPracticeLabPath(window.location.pathname) },
    });

export default app;
