import { z } from "zod";

const petTypes = [
  "Dog", "Cat", "Bird", "Rabbit", "Hamster", "Guinea Pig", "Fish", "Turtle", "Other",
] as const;
const ageRanges = [
  "Less than 6 months",
  "6 months to under 2 years",
  "2 years to under 6 years",
  "6 years to under 12 years",
  "12 years and above",
] as const;
const sizeCategories = ["Small", "Medium", "Large", "XL/Giant"] as const;

export const petSchema = z.object({
  name: z.string().trim().min(2).max(80),
  petType: z.enum(petTypes),
  weightKg: z.number().finite().positive().nullable().optional(),
  sizeCategory: z.enum(sizeCategories).nullable().optional(),
  weightUpdatedAt: z.iso.datetime().nullable().optional(),
  gender: z.enum(["Boy", "Girl"]),
  birthday: z.string().max(10),
  ageRange: z.enum(ageRanges).nullable().optional(),
  previousAge: z.string().max(80).optional(),
  breed: z.string().max(80),
  temperament: z.string().trim().min(1).max(80),
  details: z.string().max(2000),
  careNeeds: z.string().max(2000),
  // The URI is never trusted or persisted; Storage paths are checked against the account in the route.
  imageUri: z.null(),
  photoPath: z.string().regex(/^[0-9a-f-]{36}\/[a-z0-9-]{10,64}\.(jpg|png|webp|heic)$/).nullable().optional(),
}).refine((pet) => pet.petType === "Other" || pet.breed.trim().length > 0, {
  message: "Choose a breed or enter Other.",
  path: ["breed"],
});

export const ownerSchema = z.object({
  name: z.string().trim().min(2).max(80),
  email: z.email().max(254),
  address: z.string().trim().min(5).max(200),
  petCount: z.number().int().min(0).max(20),
  pets: z.array(petSchema).max(20),
}).refine((owner) => owner.petCount === owner.pets.length, {
  message: "Pet count must match the pet profiles.",
  path: ["petCount"],
});

export type OwnerInput = z.infer<typeof ownerSchema>;
