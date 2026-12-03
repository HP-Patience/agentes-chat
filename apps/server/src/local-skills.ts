import { existsSync, lstatSync, readdirSync, readFileSync, rmSync } from "node:fs";
import { homedir } from "node:os";
import { isAbsolute, join, relative, resolve } from "node:path";
import { isLoopback } from "@agenteschat/client/lib/server";
import { type LocalSkillLibrary, parseSkillMarkdown, ValidationError, zip } from "@agenteschat/engine";
import { SKILL_ZIP_BYTES } from "@agenteschat/tokens/skills";

export interface LocalSkillsConfig {
  PUBLIC_URL: string;
  INSTALL_MODE?: string;
  LOCAL_SKILLS_DIR?: string | null;
}

export interface LocalSkillEntry {
  folder: string;
  name: string;
  description: string;
}

const localSkillsRoot = (config: LocalSkillsConfig) => config.LOCAL_SKILLS_DIR ?? join(homedir(), ".agents", "skills");

const localSkillsAvailable = (config: LocalSkillsConfig) =>
  isLoopback(new URL(config.PUBLIC_URL).origin) &&
  (config.INSTALL_MODE === "desktop" || config.INSTALL_MODE === "native");

/** Every direct child of the local library with a readable `SKILL.md`; symlinks and hidden folders stay out. */
export function listLocalSkills(config: LocalSkillsConfig): {
  available: boolean;
  root: string;
  skills: LocalSkillEntry[];
} {
  const root = localSkillsRoot(config);
  if (!localSkillsAvailable(config) || !existsSync(root)) return { available: false, root, skills: [] };
  const skills: LocalSkillEntry[] = [];
  for (const entry of readdirSync(root, { withFileTypes: true })) {
    if (!entry.isDirectory() || entry.isSymbolicLink() || entry.name.startsWith(".")) continue;
    try {
      const folder = join(root, entry.name);
      const skillMd = join(folder, "SKILL.md");
      if (!lstatSync(skillMd).isFile()) continue;
      const parsed = parseSkillMarkdown(readFileSync(skillMd, "utf8"));
      skills.push({ folder: entry.name, name: parsed.name, description: parsed.description });
    } catch {
      // A folder without a valid SKILL.md is not offered; importing it would fail with the same reason.
    }
  }
  return { available: true, root, skills: skills.sort((a, b) => a.name.localeCompare(b.name)) };
}

/** One local skill as the same folder zip the existing installer reads, without following symlinks. */
export function localSkillZip(config: LocalSkillsConfig, entry: LocalSkillEntry) {
  const root = join(localSkillsRoot(config), entry.folder);
  const files: [string, Uint8Array][] = [];
  let bytes = 0;
  const walk = (dir: string) => {
    for (const child of readdirSync(dir, { withFileTypes: true })) {
      if (child.name.startsWith(".") || child.name === "__MACOSX" || child.name === "node_modules") continue;
      const path = join(dir, child.name);
      const stat = lstatSync(path);
      if (stat.isSymbolicLink()) continue;
      if (stat.isDirectory()) {
        walk(path);
        continue;
      }
      if (!stat.isFile()) continue;
      bytes += stat.size;
      if (bytes > SKILL_ZIP_BYTES) {
        throw new ValidationError(`The skill folder is larger than ${SKILL_ZIP_BYTES / 1024 / 1024} MB`);
      }
      files.push([relative(root, path).replaceAll("\\", "/"), readFileSync(path)]);
    }
  };
  walk(root);
  return zip(files);
}

/** Delete one listed local skill folder, never following a symlink or leaving the library root. */
export function deleteLocalSkill(config: LocalSkillsConfig, folder: string): LocalSkillEntry {
  const listed = listLocalSkills(config);
  if (!listed.available) throw new ValidationError("The local skill library is not available here");
  const entry = listed.skills.find((skill) => skill.folder === folder);
  if (!entry) throw new ValidationError("The local skill folder is no longer available");
  const root = resolve(localSkillsRoot(config));
  const target = resolve(root, entry.folder);
  const inside = relative(root, target);
  if (!inside || inside.startsWith("..") || isAbsolute(inside) || inside.includes("\\") || inside.includes("/")) {
    throw new ValidationError("The local skill folder is outside the library");
  }
  const stat = lstatSync(target);
  if (!stat.isDirectory() || stat.isSymbolicLink()) {
    throw new ValidationError("The local skill folder is not a directory");
  }
  rmSync(target, { recursive: true, force: false });
  return entry;
}

/** The same local library, exposed to the agent's install tool. */
export function localSkillLibrary(config: LocalSkillsConfig): LocalSkillLibrary {
  return {
    list: () => listLocalSkills(config),
    zip: (folder) => {
      const entry = listLocalSkills(config).skills.find((skill) => skill.folder === folder);
      if (!entry) throw new ValidationError("The skill folder is no longer available");
      return localSkillZip(config, entry);
    },
  };
}
