import { mount } from "svelte";
import App from "./App.svelte";
import "./styles/tokens.css";
import "./styles/base.css";
import "./styles/shell.css";
import "./styles/inbox.css";
import "./styles/pages.css";
import "./styles/landing.css";

const target = document.getElementById("app");
if (target) mount(App, { target });
