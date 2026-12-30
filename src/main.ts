import "./ui/styles/theme.css";
import { mount } from "svelte";
import App from "./App.svelte";
import Home from "./ui/Home.svelte";
import StyleguideView from "./ui/StyleguideView.svelte";
import { appRoute } from "./ui/routing";

const target = document.getElementById("app");
if (!target) {
  throw new Error("Root #app element not found");
}

const route = appRoute(window.location.pathname, window.location.search);
const app =
  route === "styleguide"
    ? mount(StyleguideView, { target })
    : route === "home"
      ? mount(Home, { target })
      : mount(App, { target, props: { lab: route === "practice-lab" } });

export default app;
