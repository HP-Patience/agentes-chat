import type { AgentSkill } from "@agenteschat/client";
import type { ComposerCommand } from "@agenteschat/ui";

const skillTitle = (s: Pick<SlashSkill, "name" | "title">) => s.title?.trim() || s.name;
const skillLine = (s: Pick<SlashSkill, "summary" | "description">) =>
  s.summary?.trim() || s.description.split(/\n/)[0]?.trim() || "";

/** The fields a slash command needs; AgentSkill has them all. */
export type SlashSkill = Pick<
  AgentSkill,
  "id" | "name" | "title" | "summary" | "description" | "enabled" | "ownerUserId"
>;

/** A personal skill of the same name wins over the team's, as it does in a run (`usableInRun`). */
function usableSkills(skills: readonly SlashSkill[], personId: string): SlashSkill[] {
  const byName = new Map<string, SlashSkill>();
  for (const s of skills) {
    if (!s.enabled || (s.ownerUserId && s.ownerUserId !== personId)) continue;
    if (!byName.has(s.name) || s.ownerUserId === personId) byName.set(s.name, s);
  }
  return [...byName.values()];
}

/**
 * The agent's own skills as composer commands. Paused, detached and another person's personal skills stay out:
 * the run could not load them. Picking one leaves `/skill-name ` in the box; sending expands it for the agent.
 */
export function slashSkillCommands({
  skills,
  personId,
  group,
}: {
  skills: readonly SlashSkill[];
  personId: string;
  group?: string;
}): ComposerCommand[] {
  return usableSkills(skills, personId)
    .sort((a, b) => skillTitle(a).localeCompare(skillTitle(b)) || a.name.localeCompare(b.name))
    .map((s) => ({
      key: `skill:${s.id}`,
      label: `/${s.name}`,
      description: [skillTitle(s), skillLine(s)].filter(Boolean).join(" · "),
      group,
      insert: `/${s.name} `,
    }));
}

/** `/skill-name task`: the skill to load and the rest of the message. */
export function parseSkillCommand(
  text: string,
  skills: readonly SlashSkill[],
  personId: string,
): { skill: SlashSkill; task: string } | null {
  const match = /^\/([a-z0-9]+(?:-[a-z0-9]+)*)(?:\s+([\s\S]*))?$/.exec(text.trim());
  if (!match) return null;
  const skill = usableSkills(skills, personId).find((s) => s.name === match[1]);
  return skill ? { skill, task: match[2]?.trim() ?? "" } : null;
}
