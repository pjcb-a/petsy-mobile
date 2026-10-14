import { readableDate } from "@/features/availability/dates";
import { combinedPetNotes } from "@/features/profiles/petNotes";
import type { BookingPet } from "./BookingStore";

export function formatBookingPets(
  pets: BookingPet[],
  fallback: string,
): string {
  if (pets.length === 0) return fallback;
  return pets
    .map((pet) =>
      [
        [pet.name, pet.petType, pet.breed, `Born ${readableDate(pet.birthday)}`]
          .filter(Boolean)
          .join(" · "),
        pet.gender ? `Gender: ${pet.gender}` : "",
        `Temperament: ${pet.temperament}`,
        combinedPetNotes(pet)
          ? `Additional details and care instructions: ${combinedPetNotes(pet)}`
          : "",
      ]
        .filter(Boolean)
        .join("\n"),
    )
    .join("\n\n");
}
