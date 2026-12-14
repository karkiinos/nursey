import type { Viewport } from "next";
import Landing from "./Landing";
import "./landing.css";

export const viewport: Viewport = { themeColor: "#c2e3ff" };

export default function Page() {
  return <Landing />;
}
