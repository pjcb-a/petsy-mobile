import { readableDate } from "@/features/availability/dates";
import type { BookingPet } from "./BookingStore";

export function formatBookingPets(pets: BookingPet[], fallback: string): string {
  if (pets.length === 0) return fallback;
  return pets.map((pet) => [
    `${pet.name} · ${pet.breed} · Born ${readableDate(pet.birthday)}`,
    `Temperament: ${pet.temperament}`,
    `Details: ${pet.details}`,
    `Care instructions and needs: ${pet.careNeeds}`,
  ].join("\n")).join("\n\n");
}
