import { z } from "zod";

/** Input validation schemas. Every server action parses its input with these. */

export const registerSchema = z.object({
  name: z.string().trim().min(2, "Name must be at least 2 characters").max(80),
  email: z.string().trim().toLowerCase().email("Enter a valid email address"),
  password: z
    .string()
    .min(8, "Password must be at least 8 characters")
    .max(100)
    .regex(/[a-zA-Z]/, "Password must contain a letter")
    .regex(/[0-9]/, "Password must contain a number"),
});

export const loginSchema = z.object({
  email: z.string().trim().toLowerCase().email("Enter a valid email address"),
  password: z.string().min(1, "Password is required"),
});

export const forgotPasswordSchema = z.object({
  email: z.string().trim().toLowerCase().email("Enter a valid email address"),
});

export const resetPasswordSchema = z.object({
  token: z.string().min(10),
  password: registerSchema.shape.password,
});

export const verifyEmailSchema = z.object({
  token: z.string().min(10),
});

export const workspaceCreateSchema = z.object({
  name: z.string().trim().min(2, "Workspace name is too short").max(80),
  description: z.string().trim().max(400).optional().default(""),
});

export const workspaceUpdateSchema = workspaceCreateSchema.partial();

export const inviteSchema = z.object({
  email: z.string().trim().toLowerCase().email("Enter a valid email address"),
  role: z.enum(["MANAGER", "MEMBER", "VIEWER"]),
});

export const roleUpdateSchema = z.object({
  memberId: z.string().min(1),
  role: z.enum(["OWNER", "MANAGER", "MEMBER", "VIEWER"]),
});

export const projectCreateSchema = z.object({
  workspaceId: z.string().min(1),
  name: z.string().trim().min(2, "Project name is too short").max(120),
  description: z.string().trim().max(2000).optional().default(""),
  priority: z.enum(["LOW", "MEDIUM", "HIGH", "CRITICAL"]).default("MEDIUM"),
  status: z.enum(["PLANNING", "ACTIVE", "ON_HOLD", "COMPLETED"]).default("PLANNING"),
  startDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Invalid date").optional().or(z.literal("")),
  endDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Invalid date").optional().or(z.literal("")),
  memberIds: z.array(z.string()).optional().default([]),
  managerIds: z.array(z.string()).optional().default([]),
});

export const projectUpdateSchema = projectCreateSchema
  .omit({ workspaceId: true, memberIds: true, managerIds: true })
  .partial()
  .extend({ addMemberIds: z.array(z.string()).optional(), removeMemberIds: z.array(z.string()).optional() });

export const taskCreateSchema = z.object({
  projectId: z.string().min(1),
  title: z.string().trim().min(2, "Task title is too short").max(160),
  description: z.string().trim().max(4000).optional().default(""),
  assigneeId: z.string().optional().or(z.literal("")),
  priority: z.enum(["LOW", "MEDIUM", "HIGH", "URGENT"]).default("MEDIUM"),
  status: z.enum(["BACKLOG", "TODO", "IN_PROGRESS", "IN_REVIEW", "COMPLETED"]).default("BACKLOG"),
  startDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional().or(z.literal("")),
  dueDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional().or(z.literal("")),
  estimatedHours: z.coerce.number().min(0).max(1000).optional(),
});

export const taskUpdateSchema = z.object({
  taskId: z.string().min(1),
  title: z.string().trim().min(2).max(160).optional(),
  description: z.string().trim().max(4000).optional(),
  assigneeId: z.string().optional().or(z.literal("")),
  priority: z.enum(["LOW", "MEDIUM", "HIGH", "URGENT"]).optional(),
  status: z.enum(["BACKLOG", "TODO", "IN_PROGRESS", "IN_REVIEW", "COMPLETED"]).optional(),
  startDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional().or(z.literal("")),
  dueDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional().or(z.literal("")),
  estimatedHours: z.coerce.number().min(0).max(1000).optional(),
  actualHours: z.coerce.number().min(0).max(1000).optional(),
  position: z.number().int().min(0).optional(),
});

export const commentSchema = z.object({
  taskId: z.string().min(1),
  body: z.string().trim().min(1, "Comment cannot be empty").max(2000),
});

export const feedbackSchema = z.object({
  toUserId: z.string().min(1),
  taskId: z.string().optional().or(z.literal("")),
  dimension: z.enum(["QUALITY", "RELIABILITY", "COLLABORATION", "COMMUNICATION"]),
  rating: z.coerce.number().int().min(1).max(5),
  comment: z.string().trim().max(1000).optional().default(""),
});

export const profileSchema = z.object({
  name: z.string().trim().min(2).max(80),
  avatarColor: z.string().regex(/^#[0-9a-fA-F]{6}$/),
});

/** Flatten a ZodError into a single user-facing message. */
export function firstIssue(error: z.ZodError): string {
  return error.issues[0]?.message ?? "Invalid input";
}
