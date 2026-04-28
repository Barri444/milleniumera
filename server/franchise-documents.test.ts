import { beforeEach, describe, expect, it, vi } from "vitest";
import { TRPCError } from "@trpc/server";
import type { TrpcContext } from "./_core/context";
import { appRouter } from "./routers";
import { createFranchiseDocument, listPublishedFranchiseDocuments } from "./db";
import { storagePut } from "./storage";

vi.mock("./db", () => ({
  createFranchiseDocument: vi.fn(),
  listPublishedFranchiseDocuments: vi.fn(),
}));

vi.mock("./storage", () => ({
  storagePut: vi.fn(),
}));

type AuthenticatedUser = NonNullable<TrpcContext["user"]>;

function createContext(role: "admin" | "user" = "admin"): TrpcContext {
  const user: AuthenticatedUser = {
    id: 7,
    openId: "owner-open-id",
    email: "owner@example.com",
    name: "Owner",
    loginMethod: "manus",
    role,
    createdAt: new Date(),
    updatedAt: new Date(),
    lastSignedIn: new Date(),
  };

  return {
    user,
    req: {
      protocol: "https",
      headers: {},
    } as TrpcContext["req"],
    res: {} as TrpcContext["res"],
  };
}

describe("franchiseDocuments router", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("returns published documents from the database layer", async () => {
    vi.mocked(listPublishedFranchiseDocuments).mockResolvedValue([
      {
        id: 1,
        folderKey: "01",
        title: "Брендбук MILLENIUMERA",
        description: "Главный документ по бренду",
        fileName: "01_Брендбук_MILLENIUMERA.pdf",
        fileKey: "franchise-documents/01/brandbook.pdf",
        fileUrl: "https://cdn.example.com/brandbook.pdf",
        mimeType: "application/pdf",
        fileSize: 1024,
        sortOrder: 1,
        isPublished: 1,
        uploadedByUserId: 7,
        createdAt: new Date(),
        updatedAt: new Date(),
      },
    ]);

    const caller = appRouter.createCaller(createContext());
    const result = await caller.franchiseDocuments.list();

    expect(listPublishedFranchiseDocuments).toHaveBeenCalledTimes(1);
    expect(result).toHaveLength(1);
    expect(result[0]?.title).toBe("Брендбук MILLENIUMERA");
  });

  it("uploads a file to storage and persists document metadata for admins", async () => {
    vi.mocked(storagePut).mockResolvedValue({
      key: "franchise-documents/02/opening-checklist.pdf",
      url: "https://cdn.example.com/opening-checklist.pdf",
    });

    vi.mocked(createFranchiseDocument).mockResolvedValue({
      id: 2,
      folderKey: "02",
      title: "Чек-лист открытия филиала",
      description: "Пошаговая проверка готовности",
      fileName: "02_Чек_лист_открытия_филиала.pdf",
      fileKey: "franchise-documents/02/opening-checklist.pdf",
      fileUrl: "https://cdn.example.com/opening-checklist.pdf",
      mimeType: "application/pdf",
      fileSize: 2048,
      sortOrder: 2,
      isPublished: 1,
      uploadedByUserId: 7,
      createdAt: new Date(),
      updatedAt: new Date(),
    });

    const caller = appRouter.createCaller(createContext("admin"));
    const result = await caller.franchiseDocuments.upload({
      folderKey: "02",
      title: "Чек-лист открытия филиала",
      description: "Пошаговая проверка готовности",
      fileName: "02_Чек_лист_открытия_филиала.pdf",
      mimeType: "application/pdf",
      fileSize: 2048,
      contentBase64: Buffer.from("pdf bytes").toString("base64"),
      sortOrder: 2,
    });

    expect(storagePut).toHaveBeenCalledTimes(1);
    expect(createFranchiseDocument).toHaveBeenCalledWith(
      expect.objectContaining({
        folderKey: "02",
        title: "Чек-лист открытия филиала",
        fileName: "02_Чек_лист_открытия_филиала.pdf",
        fileKey: "franchise-documents/02/opening-checklist.pdf",
        fileUrl: "https://cdn.example.com/opening-checklist.pdf",
        uploadedByUserId: 7,
      }),
    );
    expect(result.fileUrl).toBe("https://cdn.example.com/opening-checklist.pdf");
  });

  it("rejects upload when the current user is not an admin", async () => {
    const caller = appRouter.createCaller(createContext("user"));

    await expect(
      caller.franchiseDocuments.upload({
        folderKey: "03",
        title: "Операционный мануал",
        description: "Основной регламент",
        fileName: "03_Операционный_мануал.pdf",
        mimeType: "application/pdf",
        fileSize: 1234,
        contentBase64: Buffer.from("manual bytes").toString("base64"),
        sortOrder: 1,
      }),
    ).rejects.toMatchObject<Partial<TRPCError>>({
      code: "FORBIDDEN",
    });
  });
});
