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
  {
    id: "lia-ramos",
    name: "Lia Ramos",
    initials: "LR",
    area: "Bagumbayan Sur",
    city: "Naga City, Camarines Sur",
    petTypes: ["Cats", "Dogs"],
    careTypes: ["Drop-in visits"],
    experienceYears: 2,
    experience:
      "I look after apartment pets and keep their feeding and play routines steady while owners are away.",
    careApproach:
      "I move slowly with nervous pets and share a photo update after each visit.",
    maxPets: 2,
    longStayNights: 0,
    introAvailable: true,
    services: [
      {
        name: "Drop-in visits",
        description: "Meals, litter care, and gentle play",
        price: 420,
        unit: "visit",
      },
    ],
  },
  {
    id: "joel-del-rosario",
    name: "Joel Del Rosario",
    initials: "JD",
    area: "Concepcion Grande",
    city: "Naga City, Camarines Sur",
    petTypes: ["Dogs"],
    careTypes: ["Dog walking", "Drop-in visits"],
    experienceYears: 3,
    experience:
      "I work with active dogs and make sure each walk includes water and rest breaks.",
    careApproach: "I ask about leash habits and routes before a first walk.",
    maxPets: 3,
    longStayNights: 0,
    introAvailable: false,
    services: [
      {
        name: "Dog walking",
        description: "A paced walk with water breaks",
        price: 380,
        unit: "walk",
      },
      {
        name: "Drop-in visits",
        description: "Food, water, and a quick play session",
        price: 420,
        unit: "visit",
      },
    ],
  },
  {
    id: "hazel-ong",
    name: "Hazel Ong",
    initials: "HO",
    area: "Calauag",
    city: "Naga City, Camarines Sur",
    petTypes: ["Cats"],
    careTypes: ["Drop-in visits", "Overnight care"],
    experienceYears: 5,
    experienceYearsPlus: true,
    experience:
      "I have cared for senior cats and cats that need a quiet home routine.",
    careApproach:
      "I follow the owner's medication and feeding notes closely and let each cat set the pace.",
    maxPets: 1,
    longStayNights: 7,
    introAvailable: true,
    services: [
      {
        name: "Drop-in visits",
        description: "Feeding, litter, and calm company",
        price: 520,
        unit: "visit",
      },
      {
        name: "Overnight care",
        description: "A quiet overnight stay in your home",
        price: 1250,
        unit: "night",
      },
    ],
  },
  {
    id: "rafael-abad",
    name: "Rafael Abad",
    initials: "RA",
    area: "San Isidro",
    city: "Pili, Camarines Sur",
    petTypes: ["Dogs", "Other animals"],
    careTypes: ["Dog walking", "Drop-in visits"],
    experienceYears: 1,
    experience:
      "I help nearby families with regular walks and simple care for small companion animals.",
    careApproach:
      "I confirm food portions, safe spaces, and emergency contacts before each visit.",
    maxPets: 4,
    longStayNights: 0,
    introAvailable: true,
    services: [
      {
        name: "Dog walking",
        description: "A relaxed neighborhood walk",
        price: 350,
        unit: "walk",
      },
      {
        name: "Drop-in visits",
        description: "Feeding and a home check-in",
        price: 390,
        unit: "visit",
      },
    ],
  },
  {
    id: "trisha-mercado",
    name: "Trisha Mercado",
    initials: "TM",
    area: "Peñafrancia",
    city: "Naga City, Camarines Sur",
    petTypes: ["Dogs", "Cats"],
    careTypes: ["Drop-in visits", "Overnight care"],
    experienceYears: 4,
    experience:
      "I care for multi-pet homes and maintain the routines owners have already established.",
    careApproach:
      "I keep a written checklist for meals, medicine, and evening check-ins.",
    maxPets: 5,
    maxPetsPlus: true,
    longStayNights: 10,
    introAvailable: true,
    services: [
      {
        name: "Drop-in visits",
        description: "Care for each pet in the household",
        price: 560,
        unit: "visit",
      },
      {
        name: "Overnight care",
        description: "In-home care through the night",
        price: 1500,
        unit: "night",
      },
    ],
  },
  {
    id: "enzo-navarro",
    name: "Enzo Navarro",
    initials: "EN",
    area: "Cararayan",
    city: "Naga City, Camarines Sur",
    petTypes: ["Cats", "Other animals"],
    careTypes: ["Drop-in visits"],
    experienceYears: 0,
    experience:
      "I offer careful check-ins for cats, rabbits, and other small pets around Cararayan.",
    careApproach:
      "I keep enclosures secure and follow the exact feeding instructions provided.",
    maxPets: 2,
    longStayNights: 0,
    introAvailable: false,
    services: [
      {
        name: "Drop-in visits",
        description: "Food, water, and enclosure checks",
        price: 350,
        unit: "visit",
      },
    ],
  },
  {
    id: "camille-tan",
    name: "Camille Tan",
    initials: "CT",
    area: "Magsaysay",
    city: "Naga City, Camarines Sur",
    petTypes: ["Dogs", "Cats"],
    careTypes: ["Dog walking", "Drop-in visits"],
    experienceYears: 3,
    experience:
      "I enjoy caring for playful young pets and helping them use their energy safely.",
    careApproach:
      "I adapt activity to the pet's age, weather, and usual exercise level.",
    maxPets: 3,
    longStayNights: 0,
    introAvailable: true,
    services: [
      {
        name: "Dog walking",
        description: "A walk with time for sniffing and breaks",
        price: 420,
        unit: "walk",
      },
      {
        name: "Drop-in visits",
        description: "Meals, play, and a quick update",
        price: 470,
        unit: "visit",
      },
    ],
  },
  {
    id: "omar-velasco",
    name: "Omar Velasco",
    initials: "OV",
    area: "Tinago",
    city: "Naga City, Camarines Sur",
    petTypes: ["Dogs"],
    careTypes: ["Dog walking", "Overnight care"],
    experienceYears: 5,
    experienceYearsPlus: true,
    experience:
      "I have cared for large dogs and kept their exercise routines consistent during family trips.",
    careApproach:
      "I start with a meet-and-greet and check the dog's cues throughout the stay.",
    maxPets: 4,
    longStayNights: 14,
    introAvailable: true,
    services: [
      {
        name: "Dog walking",
        description: "A longer walk for active dogs",
        price: 500,
        unit: "walk",
      },
      {
        name: "Overnight care",
        description: "A full night of in-home care",
        price: 1400,
        unit: "night",
      },
    ],
  },
];

export function getSampleSitter(id: string | undefined): Sitter | undefined {
  return sampleSitters.find((sitter) => sitter.id === id);
}
