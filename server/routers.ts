import { z } from "zod";
import { COOKIE_NAME } from "../shared/const";
import { createFranchiseDocument, listPublishedFranchiseDocuments } from "./db";
import { getSessionCookieOptions } from "./_core/cookies";
import { systemRouter } from "./_core/systemRouter";
import { adminProcedure, publicProcedure, router } from "./_core/trpc";
import { storagePut } from "./storage";

const folderKeySchema = z.enum(["01", "02", "03", "04", "05"]);
const allowedDocumentExtensions = ["pdf", "docx", "xlsx", "zip"];

const uploadDocumentSchema = z.object({
  folderKey: folderKeySchema,
  title: z.string().min(1).max(255),
  description: z.string().max(1000).optional().default(""),
  fileName: z
    .string()
    .min(1)
    .max(255)
    .refine((value) => allowedDocumentExtensions.includes(value.split(".").pop()?.toLowerCase() ?? ""), {
      message: "Допустимы только PDF, DOCX, XLSX и ZIP файлы",
    }),
  mimeType: z.string().min(1).max(160),
  fileSize: z.number().int().positive().max(25 * 1024 * 1024),
  contentBase64: z.string().min(1),
  sortOrder: z.number().int().min(0).max(9999).optional().default(0),
});

export const appRouter = router({
  // if you need to use socket.io, read and register route in server/_core/index.ts, all api should start with '/api/' so that the gateway can route correctly
  system: systemRouter,
  auth: router({
    me: publicProcedure.query((opts) => opts.ctx.user),
    logout: publicProcedure.mutation(({ ctx }) => {
      const cookieOptions = getSessionCookieOptions(ctx.req);
      ctx.res.clearCookie(COOKIE_NAME, { ...cookieOptions, maxAge: -1 });
      return {
        success: true,
      } as const;
    }),
  }),
  franchiseDocuments: router({
    list: publicProcedure.query(async () => {
      return listPublishedFranchiseDocuments();
    }),
    upload: adminProcedure.input(uploadDocumentSchema).mutation(async ({ ctx, input }) => {
      const fileBuffer = Buffer.from(input.contentBase64, "base64");
      const storagePath = `franchise-documents/${input.folderKey}/${Date.now()}-${input.fileName}`;
      const uploaded = await storagePut(storagePath, fileBuffer, input.mimeType);

      return createFranchiseDocument({
        folderKey: input.folderKey,
        title: input.title,
        description: input.description || null,
        fileName: input.fileName,
        fileKey: uploaded.key,
        fileUrl: uploaded.url,
        mimeType: input.mimeType,
        fileSize: input.fileSize,
        sortOrder: input.sortOrder,
        isPublished: 1,
        uploadedByUserId: ctx.user.id,
      });
    }),
  }),
});

export type AppRouter = typeof appRouter;
