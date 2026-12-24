import { z } from "zod";

const objectId = z.string().regex(/^[a-f\d]{24}$/i, "Invalid ID");
const priorities = ["low", "medium", "high", "critical"];
const statuses = ["open", "acknowledged", "in_progress", "resolved", "closed"];

export const createIncidentSchema = z.object({
  title: z.string().trim().min(1).max(200),
  description: z.string().trim().min(1).max(5000),
  priority: z.enum(priorities).optional(),
  assignedTeam: objectId.nullable().optional(),
  assignedResponder: objectId.nullable().optional()
});

export const updateIncidentSchema = z
  .object({
    title: z.string().trim().min(1).max(200).optional(),
    description: z.string().trim().min(1).max(5000).optional(),
    priority: z.enum(priorities).optional(),
    status: z.enum(statuses).optional(),
    assignedTeam: objectId.nullable().optional(),
    assignedResponder: objectId.nullable().optional()
  })
  .refine((value) => Object.keys(value).length > 0, "Provide at least one field");

export const updateIncidentStatusSchema = z.object({
  status: z.enum(statuses)
});

export const incidentIdParamsSchema = z.object({ id: objectId });
export const createIncidentCommentSchema = z.object({
  content: z.string().trim().min(1).max(5000)
});

export const listIncidentsQuerySchema = z.object({
  search: z.string().trim().max(200).optional(),
  status: z.enum(statuses).optional(),
  priority: z.enum(priorities).optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20)
});
