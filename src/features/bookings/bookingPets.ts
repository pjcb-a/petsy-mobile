import { readableDate } from "@/features/availability/dates";
import { petAgeRange } from "@/features/profiles/petAge";
import { combinedPetNotes } from "@/features/profiles/petNotes";
import type { BookingPet } from "./BookingStore";

export function formatBookingPets(
  pets: BookingPet[],
  fallback: string,
): string {
  if (pets.length === 0) return fallback;
  return pets
    .map((pet) => {
      const ageRange = petAgeRange(pet);
      const notes = combinedPetNotes(pet);
      return [
        [pet.name, pet.petType, pet.breed].filter(Boolean).join(" · "),
        ageRange ? `Age range: ${ageRange}` : "Age not specified",
        pet.birthday
          ? `Date of birth: ${readableDate(pet.birthday)}`
          : "",
        pet.gender ? `Gender: ${pet.gender}` : "",
        `Temperament: ${pet.temperament}`,
        notes
          ? `Additional details and care instructions: ${notes}`
          : "",
      ]
        .filter(Boolean)
        .join("\n");
    })
    .join("\n\n");
}
