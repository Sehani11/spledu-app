import type { User } from "@/types";
import { mockUsers } from "./mock-data/users";

const delay = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/** @deprecated Legacy mock functions for existing UI components. Will be replaced with API calls. */

export async function getAll(): Promise<User[]> {
  await delay(150);
  return mockUsers.map(({ password: _, ...u }) => u as User);
}

export async function getById(id: string): Promise<User | undefined> {
  await delay(100);
  const user = mockUsers.find((u) => u.id === id);
  if (!user) return undefined;
  const { password: _, ...safeUser } = user;
  return safeUser as User;
}

export async function update(id: string, data: Partial<User>): Promise<User> {
  await delay(200);
  const idx = mockUsers.findIndex((u) => u.id === id);
  if (idx === -1) throw new Error("User not found");
  Object.assign(mockUsers[idx], data);
  const { password: _, ...safeUser } = mockUsers[idx];
  return safeUser as User;
}

export async function toggleStatus(id: string): Promise<User> {
  await delay(200);
  const user = mockUsers.find((u) => u.id === id);
  if (!user) throw new Error("User not found");
  user.status = user.status === "active" ? "deactivated" : "active";
  const { password: _, ...safeUser } = user;
  return safeUser as User;
}
