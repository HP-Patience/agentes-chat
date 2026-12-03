import { afterEach, expect, test } from "bun:test";
import { existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { deleteLocalSkill, listLocalSkills } from "../src/local-skills";

let root: string | null = null;
afterEach(() => {
  if (root) rmSync(root, { recursive: true, force: true });
  root = null;
});

test("deleteLocalSkill removes one listed folder and keeps the library and a traversal attempt refused", () => {
  root = mkdtempSync(join(tmpdir(), "agentes-local-skills-"));
  const config = {
    PUBLIC_URL: "http://127.0.0.1:4311",
    INSTALL_MODE: "desktop",
    LOCAL_SKILLS_DIR: root,
  };
  mkdirSync(join(root, "deploy"));
  writeFileSync(join(root, "deploy", "SKILL.md"), "---\nname: deploy\ndescription: Ships safely.\n---\n# Deploy\n");
  writeFileSync(join(root, "deploy", "notes.md"), "keep with the skill");

  expect(listLocalSkills(config).skills).toMatchObject([{ folder: "deploy", name: "deploy" }]);
  expect(deleteLocalSkill(config, "deploy")).toMatchObject({ folder: "deploy", name: "deploy" });
  expect(existsSync(join(root, "deploy"))).toBe(false);
  expect(existsSync(root)).toBe(true);
  expect(() => deleteLocalSkill(config, "../outside")).toThrow("no longer available");
});
