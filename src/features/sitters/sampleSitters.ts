import type { Sitter } from "./model";

export const CURRENT_SITTER_ID = "mika-reyes";

// Seed records for the frontend. Replace this source with a sitter API before launch.
export const sampleSitters: Sitter[] = [
  {
    id: "mika-reyes",
    name: "Mika Reyes",
    initials: "MR",
    area: "Concepcion Pequeña",
    city: "Naga City, Camarines Sur",
    petTypes: ["Dogs", "Cats"],
    careTypes: ["Drop-in visits", "Dog walking", "Overnight care"],
    experienceYears: 5,
    experience:
      "I care for dogs and cats with different routines, including busy homes with several pets.",
    careApproach:
      "I start with their usual schedule, favorite comforts, and an introduction before the first stay.",
    maxPets: 5,
    longStayNights: 14,
    introAvailable: true,
    services: [
      {
        name: "Drop-in visits",
        description: "Feeding, play, and a home check-in",
        price: 450,
        unit: "visit",
      },
      {
        name: "Dog walking",
        description: "A neighborhood walk at your dog's pace",
        price: 400,
        unit: "walk",
      },
      {
        name: "Overnight care",
        description: "Care in your home through the night",
        price: 1150,
        unit: "night",
      },
    ],
  },
  {
    id: "paolo-santos",
    name: "Paolo Santos",
    initials: "PS",
    area: "San Felipe",
    city: "Naga City, Camarines Sur",
    petTypes: ["Dogs"],
    careTypes: ["Dog walking", "Overnight care"],
    experienceYears: 6,
    experience:
      "I have cared for energetic dogs and multi-dog households while their families travel.",
    careApproach:
      "I learn each dog's walking style and feeding routine, then share clear updates with owners.",
    maxPets: 7,
    longStayNights: 21,
    introAvailable: true,
    services: [
      {
        name: "Dog walking",
        description: "A structured walk with water breaks",
        price: 450,
        unit: "walk",
      },
      {
        name: "Overnight care",
        description: "In-home care for longer trips",
        price: 1350,
        unit: "night",
      },
    ],
  },
  {
    id: "bea-cruz",
    name: "Bea Cruz",
    initials: "BC",
    area: "Cadlan",
    city: "Pili, Camarines Sur",
    petTypes: ["Cats", "Dogs"],
    careTypes: ["Drop-in visits", "Overnight care"],
    experienceYears: 4,
    experience:
      "I enjoy patient care for shy cats and senior pets that need a familiar routine.",
    careApproach:
      "I give new pets space, follow their household routine, and check care notes closely.",
    maxPets: 4,
    longStayNights: 10,
    introAvailable: true,
    services: [
      {
        name: "Drop-in visits",
        description: "Food, litter, play, and a quiet check-in",
        price: 500,
        unit: "visit",
      },
      {
        name: "Overnight care",
        description: "An overnight stay at your home",
        price: 1200,
        unit: "night",
      },
    ],
  },
  {
    id: "carla-lim",
    name: "Carla Lim",
    initials: "CL",
    area: "Triangulo",
    city: "Naga City, Camarines Sur",
    petTypes: ["Dogs", "Cats"],
    careTypes: ["Drop-in visits", "Dog walking", "Overnight care"],
    experienceYears: 7,
    experience:
      "I have looked after mixed dog-and-cat homes, from quick visits to extended care.",
    careApproach:
      "A calm first meeting helps me learn what keeps each pet comfortable and safe.",
    maxPets: 6,
    longStayNights: 14,
    introAvailable: true,
    services: [
      {
        name: "Drop-in visits",
        description: "Meals, play, and routine care",
        price: 550,
        unit: "visit",
      },
      {
        name: "Dog walking",
        description: "A tailored walk around your area",
        price: 500,
        unit: "walk",
      },
      {
        name: "Overnight care",
        description: "In-home care for the whole household",
        price: 1450,
        unit: "night",
      },
    ],
  },
];

export function getSampleSitter(id: string | undefined): Sitter | undefined {
  return sampleSitters.find((sitter) => sitter.id === id);
}
