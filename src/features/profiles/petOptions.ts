export const PET_TYPES = [
  "Dog",
  "Cat",
  "Bird",
  "Rabbit",
  "Hamster",
  "Guinea Pig",
  "Fish",
  "Turtle",
  "Other",
] as const;

export type PetType = (typeof PET_TYPES)[number];
export type PetGender = "Boy" | "Girl";

const FALLBACK_BREEDS = ["Mixed breed", "Other", "Unknown"];

// Short offline lists from the AKC, CFA, and ARBA breed directories. They are
// intentionally not presented as complete registries; fallback choices remain available.
// https://www.akc.org/dog-breeds/
// https://cfa.org/breeds/
// https://arba.net/recognized-breeds/
const BREEDS: Partial<Record<PetType, string[]>> = {
  Dog: [
    "Australian Shepherd",
    "Aspin",
    "Beagle",
    "Bernese Mountain Dog",
    "Border Collie",
    "Boston Terrier",
    "Boxer",
    "Bulldog",
    "Cane Corso",
    "Cavalier King Charles Spaniel",
    "Chihuahua",
    "Dachshund",
    "Doberman Pinscher",
    "French Bulldog",
    "German Shepherd Dog",
    "Golden Retriever",
    "Great Dane",
    "Labrador Retriever",
    "Maltese",
    "Miniature Schnauzer",
    "Pembroke Welsh Corgi",
    "Pomeranian",
    "Poodle",
    "Pug",
    "Rottweiler",
    "Shih Tzu",
    "Siberian Husky",
    "Yorkshire Terrier",
  ],
  Cat: [
    "Abyssinian",
    "American Bobtail",
    "American Shorthair",
    "Balinese",
    "Bengal",
    "Birman",
    "Bombay",
    "British Shorthair",
    "Burmese",
    "Cornish Rex",
    "Devon Rex",
    "Egyptian Mau",
    "Exotic",
    "Maine Coon",
    "Norwegian Forest Cat",
    "Oriental",
    "Persian",
    "Ragdoll",
    "Russian Blue",
    "Scottish Fold",
    "Siamese",
    "Siberian",
    "Sphynx",
    "Turkish Angora",
  ],
  Rabbit: [
    "American",
    "Californian",
    "Dutch",
    "Dwarf Hotot",
    "English Angora",
    "English Lop",
    "Flemish Giant",
    "French Lop",
    "Holland Lop",
    "Jersey Wooly",
    "Lionhead",
    "Mini Lop",
    "Mini Rex",
    "Netherland Dwarf",
    "New Zealand",
    "Rex",
  ],
};

const TEMPERAMENTS = [
  "Calm",
  "Friendly",
  "Playful",
  "Energetic",
  "Shy",
  "Anxious",
  "Independent",
  "Not sure",
] as const;

export function breedOptionsFor(type: PetType | undefined): string[] {
  return type && BREEDS[type] ? [...BREEDS[type], ...FALLBACK_BREEDS] : [];
}

export function temperamentOptionsFor(type: PetType | undefined): string[] {
  if (type === "Fish" || type === "Turtle")
    return ["Calm", "Energetic", "Shy", "Independent", "Not sure"];
  if (type === "Hamster" || type === "Guinea Pig")
    return [
      "Calm",
      "Friendly",
      "Playful",
      "Energetic",
      "Shy",
      "Anxious",
      "Not sure",
    ];
  return [...TEMPERAMENTS];
}

export function isPetType(value: unknown): value is PetType {
  return PET_TYPES.includes(value as PetType);
}

export function isPetGender(value: unknown): value is PetGender {
  return value === "Boy" || value === "Girl";
}
