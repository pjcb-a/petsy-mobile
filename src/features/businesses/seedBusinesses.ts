import type { BusinessProfile } from "./model";

// Fictional discovery examples. They are not owner-editable accounts or certified businesses.
export const seedBusinesses: BusinessProfile[] = [
  {
    id: "seed-paw-and-whisker",
    ownerAccountId: "seed-paw-and-whisker",
    name: "Paw & Whisker Grooming",
    description: "A calm grooming studio with wash, trim, and coat care for dogs and cats.",
    address: "Barangay Triangulo, Naga City, Camarines Sur",
    imageUris: ["https://images.unsplash.com/photo-1517849845537-4d257902454a?w=1000&q=80"],
    services: [
      {
        id: "grooming",
        name: "Bath and grooming",
        category: "grooming-hygiene",
        description: "Bath, brush, and a tidy trim tailored to your pet's coat.",
        imageUris: ["https://images.unsplash.com/photo-1601758228041-f3b2795255f1?w=1000&q=80"],
      },
      {
        id: "nail-care",
        name: "Nail care",
        category: "grooming-hygiene",
        description: "Gentle nail trimming and paw care.",
        imageUris: [],
      },
    ],
  },
  {
    id: "seed-happy-tails",
    ownerAccountId: "seed-happy-tails",
    name: "Happy Tails Training Studio",
    description: "Small-group classes focused on everyday manners and confidence.",
    address: "Barangay San Felipe, Naga City, Camarines Sur",
    imageUris: ["https://images.unsplash.com/photo-1587300003388-59208cc962cb?w=1000&q=80"],
    services: [
      {
        id: "puppy-class",
        name: "Puppy basics",
        category: "training-behavior",
        description: "Foundational cues, social skills, and positive routines.",
        imageUris: ["https://images.unsplash.com/photo-1552053831-71594a27632d?w=1000&q=80"],
      },
    ],
  },
];
