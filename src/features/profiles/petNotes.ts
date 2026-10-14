export function combinedPetNotes(pet: {
  details: string;
  careNeeds: string;
}): string {
  if (!pet.careNeeds.trim()) return pet.details;
  if (!pet.details.trim()) return pet.careNeeds;
  return `${pet.details.trim()}\n\n${pet.careNeeds.trim()}`;
}
