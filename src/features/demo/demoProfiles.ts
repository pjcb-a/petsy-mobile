import type { BusinessProfileInput } from "@/features/businesses/model";
import type {
  OwnerProfile,
  SitterProfile,
} from "@/features/profiles/ProfileStore";

export const demoOwnerProfile: OwnerProfile = {
  name: "Nina Villanueva",
  email: "nina.villanueva@example.com",
  address: "Barangay San Felipe, Naga City, Camarines Sur",
  petCount: 2,
  pets: [
    {
      name: "Milo",
      petType: "Dog",
      gender: "Boy",
      birthday: "",
      ageRange: "2 years to under 6 years",
      breed: "Mixed breed",
      temperament: "Playful",
      details:
        "Enjoys short walks and carries his blue rope toy everywhere. Feed twice a day and keep fresh water nearby.",
      careNeeds: "",
      imageUri:
        "https://images.unsplash.com/photo-1552053831-71594a27632d?w=800&q=80",
    },
    {
      name: "Suki",
      petType: "Cat",
      gender: "Girl",
      birthday: "",
      ageRange: "6 months to under 2 years",
      breed: "Mixed breed",
      temperament: "Shy",
      details:
        "Let her approach first. Her food is in the kitchen cupboard, and her litter box should be checked each evening.",
      careNeeds: "",
      imageUri:
        "https://images.unsplash.com/photo-1573865526739-10659fec78a5?w=800&q=80",
    },
  ],
};

export const demoSitterProfile: SitterProfile = {
  name: "Mika Reyes",
  address: "Barangay Concepcion Pequeña, Naga City, Camarines Sur",
  description:
    "I care for dogs and cats around Naga City, following each family's feeding, walking, and play routine.",
  schedule: {
    mode: "weekly",
    dates: [],
    weekdays: [1, 2, 3, 4, 5, 6],
    weeklyRanges: Object.fromEntries(
      [1, 2, 3, 4, 5, 6].map((day) => [
        String(day),
        { start: "09:00", end: "17:00", overnight: false },
      ]),
    ),
  },
  listing: {
    petTypes: ["Dogs", "Cats"],
    experienceYears: 5,
    experienceYearsPlus: true,
    careApproach:
      "I meet each pet first, follow the owner's notes, and send a clear update after each visit.",
    maxPets: 5,
    maxPetsPlus: true,
    longStayNights: 0,
    introAvailable: true,
    services: [
      {
        name: "Drop-in visits",
        description: "Meals, play, and a home check-in",
        price: 450,
        unit: "visit",
      },
      {
        name: "Dog walking",
        description: "A neighborhood walk at your dog's pace",
        price: 400,
        unit: "walk",
      },
    ],
  },
};

export const demoBusinessProfile: BusinessProfileInput = {
  name: "Bicol Pet Corner",
  description:
    "A neighborhood shop for everyday pet essentials, friendly advice, and locally made accessories.",
  address: "Barangay Peñafrancia, Naga City, Camarines Sur",
  imageUris: [
    "https://images.unsplash.com/photo-1601758228041-f3b2795255f1?w=1000&q=80",
  ],
  services: [
    {
      id: "demo-retail",
      name: "Pet Supplies and Retail",
      category: "pet-supplies-retail",
      description:
        "Food, toys, leashes, and daily care essentials for dogs and cats.",
      imageUris: [
        "https://images.unsplash.com/photo-1587300003388-59208cc962cb?w=1000&q=80",
      ],
    },
    {
      id: "demo-other",
      name: "Other Pet Services",
      category: "other-pet-services",
      description: "Help choosing safe, practical accessories for a new pet.",
      imageUris: [],
    },
  ],
};
