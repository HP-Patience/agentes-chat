import { afterEach, expect, test } from "bun:test";
import { setupDom } from "../testing/dom";

setupDom();

import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { useState } from "react";
import { Composer, type ComposerCommand } from "../src/components/Composer";

afterEach(() => cleanup());

const COMMANDS: ComposerCommand[] = [
  { key: "report", label: "/report", description: "Opens the report", insert: "@kai report\n" },
  {
    key: "skill:weekly-report",
    label: "/weekly-report",
    description: "Weekly report · Builds the Friday report",
    group: "Skills",
    insert: "/weekly-report ",
  },
];

function Box({ sent }: { sent: string[] }) {
  const [value, setValue] = useState("");
  return (
    <Composer
      value={value}
      onChange={setValue}
      onSend={(text) => {
        sent.push(text);
        setValue("");
      }}
      label="Mensagem"
      sendLabel="Enviar"
      commands={{ list: COMMANDS, listLabel: "Comandos" }}
    />
  );
}

test("typing / lists commands with the skills under their heading, and picking one leaves its slash command", async () => {
  const sent: string[] = [];
  render(<Box sent={sent} />);
  const box = screen.getByLabelText("Mensagem") as HTMLTextAreaElement;
  const type = (value: string) =>
    act(async () => {
      fireEvent.change(box, { target: { value, selectionStart: value.length, selectionEnd: value.length } });
    });

  await type("/");
  const list = screen.getByRole("listbox", { name: "Comandos" });
  expect(list.textContent).toContain("/report");
  expect(list.textContent).toContain("/weekly-report");
  expect(list.textContent).toContain("Skills");

  await type("/week");
  await act(async () => fireEvent.keyDown(box, { key: "Enter" }));
  expect(sent).toEqual([]);
  expect(box.value).toBe("/weekly-report ");
});
