export type WorkspaceRole = "admin" | "organizer";

export function workspaceRoleForEmail(
  userEmail: string | null | undefined,
  adminEmail: string | null | undefined
): WorkspaceRole {
  const admin = adminEmail?.trim().toLowerCase();
  return admin && userEmail?.trim().toLowerCase() === admin ? "admin" : "organizer";
}
