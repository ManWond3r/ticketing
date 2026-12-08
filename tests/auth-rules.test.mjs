import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import ts from "typescript";

const source = await readFile(new URL("../lib/auth-rules.ts", import.meta.url), "utf8");
const javascript = ts.transpileModule(source, {
  compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 },
}).outputText;
const { workspaceRoleForEmail, canCreateWorkspaceEvent } = await import(
  `data:text/javascript;base64,${Buffer.from(javascript).toString("base64")}`
);

test("workspace role preserves the configured admin and treats other signed-in users as organizers", () => {
  assert.equal(workspaceRoleForEmail(" ADMIN@EXAMPLE.COM ", "admin@example.com"), "admin");
  assert.equal(workspaceRoleForEmail("organizer@example.com", "admin@example.com"), "organizer");
  assert.equal(workspaceRoleForEmail("organizer@example.com", ""), "organizer");
});

test("event creation requires the organizer profile role and preserves platform admin access", () => {
  assert.equal(canCreateWorkspaceEvent("organizer", "organizer"), true);
  assert.equal(canCreateWorkspaceEvent("organizer", "attendee"), false);
  assert.equal(canCreateWorkspaceEvent("organizer", "admin"), false);
  assert.equal(canCreateWorkspaceEvent("organizer", null), false);
  assert.equal(canCreateWorkspaceEvent("admin", "attendee"), true);
  assert.equal(canCreateWorkspaceEvent("admin", null), true);
});
