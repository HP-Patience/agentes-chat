import { describe, expect, test } from "bun:test";
import { parseSkillCommand, type SlashSkill, slashSkillCommands } from "../src/chat/skill-commands";

const skill = (over: Partial<SlashSkill> = {}): SlashSkill => ({
  id: "skill-1",
  name: "weekly-report",
  title: "Weekly report",
  summary: "Builds the Friday report",
  description: "Builds the Friday report from the team's notes.",
  enabled: true,
  ownerUserId: null,
  ...over,
});

describe("slash skill commands", () => {
  test("shows the agent's enabled and usable personal skills, sorted by their display title", () => {
    const commands = slashSkillCommands({
      skills: [
        skill({ id: "b", name: "zebra", title: "Zebra" }),
        skill({ id: "paused", name: "paused", enabled: false }),
        skill({ id: "ours", name: "mine", ownerUserId: "me", title: "Mine" }),
        skill({ id: "theirs", name: "theirs", ownerUserId: "someone-else", title: "Theirs" }),
        skill({ id: "a", name: "alpha", title: "Alpha" }),
      ],
      personId: "me",
      group: "Skill 的技能",
    });

    expect(commands.map((c) => c.label)).toEqual(["/alpha", "/mine", "/zebra"]);
    expect(commands.map((c) => c.key)).toEqual(["skill:a", "skill:ours", "skill:b"]);
  });

  test("a personal skill of the same name replaces the team's, as it does in a run", () => {
    const commands = slashSkillCommands({
      skills: [
        skill({ id: "team", name: "weekly-report", title: "Team report" }),
        skill({ id: "mine", name: "weekly-report", title: "My report", ownerUserId: "me" }),
      ],
      personId: "me",
    });

    expect(commands.map((c) => c.key)).toEqual(["skill:mine"]);
    expect(commands[0]?.description).toBe("My report · Builds the Friday report");
  });

  test("picking a skill leaves a short slash command in the box", () => {
    const [command] = slashSkillCommands({
      skills: [skill()],
      personId: "me",
      group: "Skill 的技能",
    });

    expect(command?.description).toBe("Weekly report · Builds the Friday report");
    expect(command?.group).toBe("Skill 的技能");
    expect(command?.insert).toBe("/weekly-report ");
  });

  test("a sent slash command names the skill for load_skill and keeps the task", () => {
    const parsed = parseSkillCommand("/weekly-report from the notes", [skill()], "me");

    expect(parsed?.skill.name).toBe("weekly-report");
    expect(parsed?.task).toBe("from the notes");
    expect(parseSkillCommand("/unknown task", [skill()], "me")).toBeNull();
  });
});
