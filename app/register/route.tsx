import { registerContestant } from "@/lib/registration";

export async function POST(req: Request) {
  return registerContestant(req);
}
