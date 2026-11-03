import type { BusinessProfile } from "./model";

// Real Naga City business examples for the UI demo. These are not Petsy accounts.
// Sources: https://homepet.ph/
//          https://happyanimalspetshopnaga.netlify.app/
//          https://www.waze.com/live-map/directions/ph/bicol/naga-city/oragon-pet-clinic?to=place.ChIJSQGCJ7aMoTMRudCSRH8M2gw
export const demoBusinesses: BusinessProfile[] = [
  {
    id: "demo-homepet-naga",
    ownerAccountId: "demo-homepet-naga",
    name: "HomePet Naga City",
    description: "Pet food, grooming products, medicines, and accessories at HomePet's Naga City branch.",
    address: "29 Magsaysay Avenue, Naga City, Camarines Sur",
    imageUris: [],
    services: [
      {
        id: "pet-supplies", name: "Pet food and supplies", category: "pet-supplies-retail",
        description: "Food and treats for dogs, cats, fish, turtles, and small mammals, plus accessories and grooming products.",
        imageUris: [],
      },
    ],
  },
  {
    id: "demo-happy-animals-naga",
    ownerAccountId: "demo-happy-animals-naga",
    name: "Happy Animals Pet Shop",
    description: "Naga City pet shop offering pet food, accessories, medicines, and grooming services.",
    address: "#50 Abella Building, Elias Angeles Street corner Iglesia Street, Sta. Cruz, Naga City",
    imageUris: [],
    services: [
      {
        id: "pet-grooming", name: "Pet grooming", category: "grooming-hygiene",
        description: "Baths, haircuts, nail trimming, and ear cleaning listed by the shop.",
        imageUris: [],
      },
      {
        id: "pet-retail", name: "Pet supplies", category: "pet-supplies-retail",
        description: "Pet food, treats, accessories, medicines, and aquarium supplies.",
        imageUris: [],
      },
    ],
  },
  {
    id: "demo-oragon-pet-clinic",
    ownerAccountId: "demo-oragon-pet-clinic",
    name: "Oragon Pet Clinic",
    description: "A veterinary clinic listed on Panganiban Drive in Naga City. Confirm current services with the clinic.",
    address: "7B-Duplex, Panganiban Drive, Naga City, Camarines Sur",
    imageUris: [],
    services: [
      {
        id: "veterinary-care", name: "Veterinary care", category: "veterinary-healthcare",
        description: "Contact the clinic for consultations, available treatments, and appointment details.",
        imageUris: [],
      },
    ],
  },
];
