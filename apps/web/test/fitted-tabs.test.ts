import { expect, test } from "bun:test";
import { fittedTabs } from "@/lib/fitted-tabs";

const tabs = [
  "overview",
  "instructions",
  "skills",
  "memory",
  "activity",
  "access",
  "files",
  "usage",
  "settings",
] as const;
const widths = [60, 65, 45, 55, 60, 120, 55, 40, 90];

test("fitted tabs: all of them stay when the strip has room", () => {
  expect(fittedTabs(tabs, widths, 70, 4, 700, "usage")).toEqual([...tabs]);
});

test("fitted tabs: the last ones move to More only when the strip is too narrow", () => {
  expect(fittedTabs(tabs, widths, 70, 4, 360, "overview")).toEqual(["overview", "instructions", "skills", "memory"]);
});

test("fitted tabs: the tab the address opened keeps its place while the others fit", () => {
  expect(fittedTabs(tabs, widths, 70, 4, 360, "usage")).toEqual([
    "overview",
    "instructions",
    "skills",
    "memory",
    "usage",
  ]);
});
