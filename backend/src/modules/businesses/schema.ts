import { z } from "zod";

const categories = [
  "pet-supplies-retail", "veterinary-healthcare", "grooming-hygiene",
  "boarding-daycare", "training-behavior", "breeding-adoption", "other-pet-services",
] as const;
const imagePath = z.string().regex(/^[0-9a-f-]{36}\/[a-z0-9-]{10,64}\.(jpg|png|webp|heic)$/);
const logoPath = z.string().regex(/^business\/[0-9a-f-]{36}\/[a-z0-9-]{10,64}\.(jpg|png|webp|heic)$/);

const serviceSchema = z.object({
  id: z.string().min(1).max(100),
  name: z.string().trim().min(2).max(80),
  category: z.enum(categories).optional(),
  description: z.string().trim().min(5).max(250),
  imageUris: z.array(z.string()).length(0),
  imagePaths: z.array(imagePath).max(8).default([]),
});

export const businessSchema = z.object({
  name: z.string().trim().min(2).max(80),
  description: z.string().trim().min(10).max(500),
  address: z.string().trim().min(5).max(200),
  imageUris: z.array(z.string()).length(0),
  imagePaths: z.array(imagePath).max(8).default([]),
  logoPath: logoPath.nullish(),
  services: z.array(serviceSchema).min(1).max(10),
}).refine((business) => new Set(business.services.map((service) => service.id)).size === business.services.length, {
  message: "Service IDs must be unique.",
  path: ["services"],
});

export const reviewSchema = z.object({
  score: z.number().int().min(1).max(5),
  comment: z.string().trim().min(1).max(500),
});

export type BusinessInput = z.infer<typeof businessSchema>;
