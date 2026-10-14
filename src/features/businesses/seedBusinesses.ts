import type { BusinessProfile } from "./model";

// Fictional discovery examples. They are not owner-editable accounts or certified businesses.
export const seedBusinesses: BusinessProfile[] = [
  {
    id: "seed-paw-and-whisker",
    ownerAccountId: "seed-paw-and-whisker",
    name: "Paw & Whisker Grooming",
    description:
      "A calm grooming studio with wash, trim, and coat care for dogs and cats.",
    address: "Barangay Triangulo, Naga City, Camarines Sur",
    imageUris: [
      "https://images.unsplash.com/photo-1517849845537-4d257902454a?w=1000&q=80",
    ],
    services: [
      {
        id: "grooming",
        name: "Bath and grooming",
        category: "grooming-hygiene",
        description:
          "Bath, brush, and a tidy trim tailored to your pet's coat.",
        imageUris: [
          "https://images.unsplash.com/photo-1601758228041-f3b2795255f1?w=1000&q=80",
        ],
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
    description:
      "Small-group classes focused on everyday manners and confidence.",
    address: "Barangay San Felipe, Naga City, Camarines Sur",
    imageUris: [
      "https://images.unsplash.com/photo-1587300003388-59208cc962cb?w=1000&q=80",
    ],
    services: [
      {
        id: "puppy-class",
        name: "Puppy basics",
        category: "training-behavior",
        description: "Foundational cues, social skills, and positive routines.",
        imageUris: [
          "https://images.unsplash.com/photo-1552053831-71594a27632d?w=1000&q=80",
        ],
      },
    ],
  },
  {
    id: "seed-bicol-pet-supply",
    ownerAccountId: "seed-bicol-pet-supply",
    name: "Bicol Pet Supply House",
    description:
      "A neighborhood stop for food, toys, and practical daily supplies for companion animals.",
    address: "Barangay Peñafrancia, Naga City, Camarines Sur",
    imageUris: [
      "https://images.unsplash.com/photo-1601758228041-f3b2795255f1?w=1000&q=80",
    ],
    services: [
      {
        id: "retail",
        name: "Pet Supplies and Retail",
        category: "pet-supplies-retail",
        description:
          "Dog and cat food, enrichment toys, bowls, and walking essentials.",
        imageUris: [
          "https://images.unsplash.com/photo-1587300003388-59208cc962cb?w=1000&q=80",
        ],
      },
    ],
  },
  {
    id: "seed-riverside-vet",
    ownerAccountId: "seed-riverside-vet",
    name: "Riverside Pet Health Clinic",
    description:
      "Routine veterinary consultations and preventive care for pets in the Naga area.",
    address: "Barangay Bagumbayan Norte, Naga City, Camarines Sur",
    imageUris: [
      "https://images.unsplash.com/photo-1517849845537-4d257902454a?w=1000&q=80",
    ],
    services: [
      {
        id: "health",
        name: "Veterinary and Healthcare",
        category: "veterinary-healthcare",
        description:
          "Wellness checks, vaccination guidance, and follow-up consultations.",
        imageUris: [
          "https://images.unsplash.com/photo-1552053831-71594a27632d?w=1000&q=80",
        ],
      },
    ],
  },
  {
    id: "seed-mabolo-daycare",
    ownerAccountId: "seed-mabolo-daycare",
    name: "Mabolo Pet Daycare",
    description:
      "Supervised daytime stays with rest breaks and small play groups.",
    address: "Barangay Mabolo, Naga City, Camarines Sur",
    imageUris: [
      "https://images.unsplash.com/photo-1587300003388-59208cc962cb?w=1000&q=80",
    ],
    services: [
      {
        id: "daycare",
        name: "Boarding and Daycare",
        category: "boarding-daycare",
        description: "Daytime care, play, and quiet spaces for dogs and cats.",
        imageUris: [
          "https://images.unsplash.com/photo-1601758228041-f3b2795255f1?w=1000&q=80",
        ],
      },
    ],
  },
  {
    id: "seed-pili-pet-haven",
    ownerAccountId: "seed-pili-pet-haven",
    name: "Pili Pet Haven",
    description:
      "A small pet-care space serving families in Pili and nearby communities.",
    address: "Barangay Cadlan, Pili, Camarines Sur",
    imageUris: [
      "https://images.unsplash.com/photo-1552053831-71594a27632d?w=1000&q=80",
    ],
    services: [
      {
        id: "boarding",
        name: "Boarding and Daycare",
        category: "boarding-daycare",
        description:
          "Short stays with feeding, exercise, and a quiet sleeping area.",
        imageUris: [
          "https://images.unsplash.com/photo-1587300003388-59208cc962cb?w=1000&q=80",
        ],
      },
      {
        id: "grooming",
        name: "Grooming and Hygiene",
        category: "grooming-hygiene",
        description: "Bathing and basic coat care during a stay.",
        imageUris: [],
      },
    ],
  },
  {
    id: "seed-second-chance-pets",
    ownerAccountId: "seed-second-chance-pets",
    name: "Second Chance Pet Corner",
    description:
      "A community-focused pet placement and adoption information space.",
    address: "Barangay San Felipe, Naga City, Camarines Sur",
    imageUris: [
      "https://images.unsplash.com/photo-1517849845537-4d257902454a?w=1000&q=80",
    ],
    services: [
      {
        id: "adoption",
        name: "Breeding and Adoption",
        category: "breeding-adoption",
        description:
          "Adoption inquiries, family matching, and care guidance for newly adopted pets.",
        imageUris: [
          "https://images.unsplash.com/photo-1552053831-71594a27632d?w=1000&q=80",
        ],
      },
    ],
  },
  {
    id: "seed-casa-exotics",
    ownerAccountId: "seed-casa-exotics",
    name: "Casa Exotics Care Hub",
    description:
      "Care advice and basic supplies for rabbits, guinea pigs, birds, and other small pets.",
    address: "Barangay Triangulo, Naga City, Camarines Sur",
    imageUris: [
      "https://images.unsplash.com/photo-1601758228041-f3b2795255f1?w=1000&q=80",
    ],
    services: [
      {
        id: "other",
        name: "Other Pet Services",
        category: "other-pet-services",
        description:
          "Habitat setup advice and care guidance for small companion animals.",
        imageUris: [],
      },
      {
        id: "retail",
        name: "Pet Supplies and Retail",
        category: "pet-supplies-retail",
        description: "Food, bedding, and enrichment items for small pets.",
        imageUris: [
          "https://images.unsplash.com/photo-1587300003388-59208cc962cb?w=1000&q=80",
        ],
      },
    ],
  },
];
