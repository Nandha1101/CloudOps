import { z } from "zod";

const teamName = z.string().trim().min(1).max(100);
const teamDescription = z.string().trim().max(500).optional();
const objectId = z.string().regex(/^[a-f\d]{24}$/i, "Invalid ID");

export const createTeamSchema = z.object({
  name: teamName,
  description: teamDescription
});

export const updateTeamSchema = z
  .object({
    name: teamName.optional(),
    description: teamDescription
  })
  .refine((value) => Object.keys(value).length > 0, "Provide at least one field");

export const teamIdParamsSchema = z.object({ id: objectId });
export const updateTeamStatusSchema = z.object({ isActive: z.boolean() });
export const teamMemberParamsSchema = z.object({
  id: objectId,
  userId: objectId
});
export const addTeamMemberSchema = z.object({ userId: objectId });
