import type { TimeRange } from "@/features/availability/timeSlots";

import type { Sitter } from "./model";

// Fictional profiles for the frontend-only demo. These are never saved as accounts.
export const demoSitters: Sitter[] = [
  {
    id: "demo-mika-reyes", name: "Mika Reyes", initials: "MR",
    area: "Concepcion Pequeña", city: "Naga City, Camarines Sur",
    petTypes: ["Dogs", "Cats"], careTypes: ["Drop-in visits", "Dog walking"],
    experienceYears: 5, maxPets: 5, longStayNights: 0, introAvailable: true,
    experience: "I care for dogs and cats with different routines, including busy homes with several pets.",
    careApproach: "I start with their usual schedule, favorite comforts, and an introduction before the first visit.",
    services: [
      { name: "Drop-in visits", description: "Feeding, play, and a home check-in", price: 450, unit: "visit" },
      { name: "Dog walking", description: "A neighborhood walk at your dog's pace", price: 400, unit: "walk" },
    ],
  },
  {
    id: "demo-paolo-santos", name: "Paolo Santos", initials: "PS",
    area: "San Felipe", city: "Naga City, Camarines Sur",
    petTypes: ["Dogs"], careTypes: ["Dog walking", "Drop-in visits"],
    experienceYears: 6, maxPets: 4, longStayNights: 0, introAvailable: true,
    experience: "I have cared for energetic dogs and multi-dog households while their families travel.",
    careApproach: "I learn each dog's walking style and feeding routine, then share clear updates with owners.",
    services: [
      { name: "Dog walking", description: "A structured walk with water breaks", price: 450, unit: "walk" },
      { name: "Drop-in visits", description: "Food, water, and a home check-in", price: 420, unit: "visit" },
    ],
  },
  {
    id: "demo-bea-cruz", name: "Bea Cruz", initials: "BC",
    area: "Cadlan", city: "Pili, Camarines Sur",
    petTypes: ["Cats", "Dogs"], careTypes: ["Drop-in visits"],
    experienceYears: 4, maxPets: 3, longStayNights: 0, introAvailable: true,
    experience: "I enjoy patient care for shy cats and senior pets that need a familiar routine.",
    careApproach: "I give new pets space, follow their household routine, and check care notes closely.",
    services: [
      { name: "Drop-in visits", description: "Food, litter, play, and a quiet check-in", price: 500, unit: "visit" },
    ],
  },
  {
    id: "demo-carla-lim", name: "Carla Lim", initials: "CL",
    area: "Triangulo", city: "Naga City, Camarines Sur",
    petTypes: ["Dogs", "Cats"], careTypes: ["Drop-in visits", "Dog walking"],
    experienceYears: 7, maxPets: 5, longStayNights: 0, introAvailable: true,
    experience: "I have looked after mixed dog-and-cat homes, from quick visits to extended care.",
    careApproach: "A calm first meeting helps me learn what keeps each pet comfortable and safe.",
    services: [
      { name: "Drop-in visits", description: "Meals, play, and routine care", price: 550, unit: "visit" },
      { name: "Dog walking", description: "A tailored walk around your area", price: 500, unit: "walk" },
    ],
  },
  {
    id: "demo-lia-ramos", name: "Lia Ramos", initials: "LR",
    area: "Bagumbayan Sur", city: "Naga City, Camarines Sur",
    petTypes: ["Cats", "Dogs"], careTypes: ["Drop-in visits"],
    experienceYears: 2, maxPets: 2, longStayNights: 0, introAvailable: true,
    experience: "I look after apartment pets and keep their feeding and play routines steady while owners are away.",
    careApproach: "I move slowly with nervous pets and share an update after each visit.",
    services: [
      { name: "Drop-in visits", description: "Meals, litter care, and gentle play", price: 420, unit: "visit" },
    ],
  },
  {
    id: "demo-joel-del-rosario", name: "Joel Del Rosario", initials: "JD",
    area: "Concepcion Grande", city: "Naga City, Camarines Sur",
    petTypes: ["Dogs"], careTypes: ["Dog walking", "Drop-in visits"],
    experienceYears: 3, maxPets: 3, longStayNights: 0, introAvailable: false,
    experience: "I work with active dogs and make sure each walk includes water and rest breaks.",
    careApproach: "I ask about leash habits and routes before a first walk.",
    services: [
      { name: "Dog walking", description: "A paced walk with water breaks", price: 380, unit: "walk" },
      { name: "Drop-in visits", description: "Food, water, and a quick play session", price: 420, unit: "visit" },
    ],
  },
  {
    id: "demo-hazel-ong", name: "Hazel Ong", initials: "HO",
    area: "Calauag", city: "Naga City, Camarines Sur",
    petTypes: ["Cats"], careTypes: ["Overnight care"],
    experienceYears: 5, experienceYearsPlus: true, maxPets: 1,
    longStayNights: 7, introAvailable: true,
    experience: "I have cared for senior cats and cats that need a quiet home routine.",
    careApproach: "I follow feeding and care notes closely and let each cat set the pace.",
    services: [
      { name: "Overnight care", description: "A quiet overnight stay in your home", price: 1250, unit: "night" },
    ],
  },
];

const hours: Record<string, { days: number[]; range: TimeRange }> = {
  "demo-mika-reyes": { days: [1, 2, 3, 4, 5, 6], range: { start: "09:00", end: "17:00", overnight: false } },
  "demo-paolo-santos": { days: [1, 2, 3, 4, 5, 6], range: { start: "07:00", end: "15:00", overnight: false } },
  "demo-bea-cruz": { days: [0, 2, 3, 4, 5, 6], range: { start: "10:00", end: "18:00", overnight: false } },
  "demo-carla-lim": { days: [1, 2, 3, 4, 5], range: { start: "08:30", end: "16:30", overnight: false } },
  "demo-lia-ramos": { days: [0, 1, 3, 4, 5], range: { start: "11:00", end: "17:00", overnight: false } },
  "demo-joel-del-rosario": { days: [1, 2, 3, 4, 5, 6], range: { start: "06:30", end: "12:30", overnight: false } },
  "demo-hazel-ong": { days: [0, 1, 2, 3, 4, 5, 6], range: { start: "19:00", end: "07:00", overnight: true } },
};

export function demoSitterRanges(sitterId: string, date: string): TimeRange[] {
  const schedule = hours[sitterId];
  if (!schedule) return [];
  const [year, month, day] = date.split("-").map(Number);
  return schedule.days.includes(new Date(year, month - 1, day, 12).getDay())
    ? [schedule.range]
    : [];
}
