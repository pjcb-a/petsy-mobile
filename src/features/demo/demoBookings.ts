import { startsWithinRanges } from "@/features/availability/timeSlots";
import type { Booking, BookingPet } from "@/features/bookings/BookingStore";
import type { OwnerProfile } from "@/features/profiles/ProfileStore";
import { sampleSitterRanges } from "@/features/sitters/sampleSitterAvailability";
import { sampleSitters } from "@/features/sitters/sampleSitters";

import { demoDate, demoTimestamp } from "./demoDates";
import { demoReviewers } from "./demoReviewers";

function availableDate(
  sitterId: string,
  startingOffset: number,
  direction: 1 | -1,
): string {
  for (let step = 0; step < 7; step++) {
    const date = demoDate(startingOffset + step * direction);
    if (sampleSitterRanges(sitterId, date).length) return date;
  }
  throw new Error(`No sample availability for ${sitterId}`);
}

const reviewSpecs = [
  {
    sitterId: "mika-reyes",
    scores: [5, 4, 5],
    comments: [
      "Mika followed our feeding notes and sent a thoughtful update.",
      "Our dog was relaxed after the visit and the timing was reliable.",
      "Patient with both our cat and dog. We would book again.",
    ],
  },
  {
    sitterId: "paolo-santos",
    scores: [5, 5, 4],
    comments: [
      "Great walking pace for our energetic dog.",
      "Paolo checked in after every walk and brought water.",
      "Our dog came home happy and settled.",
    ],
  },
  {
    sitterId: "bea-cruz",
    scores: [5, 4, 5],
    comments: [
      "Bea gave our shy cat the space she needed.",
      "Clear updates and careful attention to the litter routine.",
      "Very gentle with our older pets.",
    ],
  },
  {
    sitterId: "carla-lim",
    scores: [5, 5, 4],
    comments: [
      "Carla handled our two-pet routine smoothly.",
      "The visit notes were detailed and reassuring.",
      "Kind, punctual, and attentive to care instructions.",
    ],
  },
  {
    sitterId: "lia-ramos",
    scores: [4, 5, 5],
    comments: [
      "Lia sent a photo after the check-in.",
      "Our cat warmed up to her quickly.",
      "Food and litter were handled just as requested.",
    ],
  },
  {
    sitterId: "joel-del-rosario",
    scores: [5, 4, 5],
    comments: [
      "Joel adjusted the walk when the weather changed.",
      "Our dog got a steady walk and water breaks.",
      "Good communication before and after the visit.",
    ],
  },
  {
    sitterId: "hazel-ong",
    scores: [5, 5, 4],
    comments: [
      "Hazel kept our senior cat comfortable overnight.",
      "She followed the medicine schedule carefully.",
      "Our cats were calm when we returned.",
    ],
  },
  {
    sitterId: "trisha-mercado",
    scores: [5, 4, 5],
    comments: [
      "Trisha managed our home routine with care.",
      "Helpful updates during the overnight stay.",
      "Both pets were comfortable and well looked after.",
    ],
  },
  {
    sitterId: "camille-tan",
    scores: [4, 5, 5],
    comments: [
      "Camille adapted the walk to our puppy's pace.",
      "Friendly and reliable for a busy weekday.",
      "Our pets enjoyed the play session.",
    ],
  },
] as const;

const reviewDog: BookingPet = {
  name: "Buddy",
  petType: "Dog",
  gender: "Boy",
  birthday: "",
  ageRange: "2 years to under 6 years",
  breed: "Mixed breed",
  temperament: "Friendly",
  details: "Enjoys steady walks.",
  careNeeds: "",
};
const reviewCat: BookingPet = {
  name: "Mimi",
  petType: "Cat",
  gender: "Girl",
  birthday: "",
  ageRange: "6 years to under 12 years",
  breed: "Mixed breed",
  temperament: "Calm",
  details: "Prefers quiet visits.",
  careNeeds: "",
};

// These completed booking snapshots belong to fictional reviewer accounts. They
// provide sitter rating history without appearing in the demo owner's requests.
export function demoRatedSitterBookings(): Booking[] {
  return reviewSpecs.flatMap((spec, sitterIndex) => {
    const sitter = sampleSitters.find((item) => item.id === spec.sitterId)!;
    return spec.scores.map((score, reviewIndex) => {
      const reviewer =
        demoReviewers[(sitterIndex * 2 + reviewIndex) % demoReviewers.length];
      const offset = -14 - sitterIndex * 3 - reviewIndex * 4;
      const date = availableDate(sitter.id, offset, -1);
      const overnight =
        sitter.id === "hazel-ong" || sitter.id === "trisha-mercado";
      const range = sampleSitterRanges(sitter.id, date)[0];
      return {
        id: `demo-sitter-review-${sitter.id}-${reviewer.id}`,
        createdAt: demoTimestamp(-2, 12, date),
        status: "completed" as const,
        completedAt: demoTimestamp(1, 12, date),
        rating: {
          score,
          comment: spec.comments[reviewIndex],
          createdAt: demoTimestamp(2, 12, date),
        },
        sitterId: sitter.id,
        sitterName: sitter.name,
        ownerAccountId: reviewer.id,
        ownerName: reviewer.name,
        ownerAddress: "Naga City, Camarines Sur",
        ownerContact: reviewer.email,
        serviceName: overnight ? "Overnight care" : sitter.services[0].name,
        petCount: 1,
        pets: [sitter.petTypes.includes("Dogs") ? reviewDog : reviewCat],
        petDetails: "Care instructions were shared before the visit.",
        dates: [date],
        timePreference: overnight
          ? range.start
          : startsWithinRanges([range])[0],
        ...(overnight ? { timeEnd: range.end, timeOvernight: true } : {}),
        careNotes: "Follow the usual feeding routine.",
        introPreferred: false,
      };
    });
  });
}

export function demoOwnerBookings(owner: OwnerProfile): Booking[] {
  const pets: BookingPet[] = owner.pets.map((pet) => ({
    name: pet.name,
    petType: pet.petType,
    gender: pet.gender,
    birthday: pet.birthday,
    ageRange: pet.ageRange,
    breed: pet.breed,
    temperament: pet.temperament,
    details: pet.details,
    careNeeds: pet.careNeeds,
  }));
  const common = {
    ownerName: owner.name,
    ownerAddress: owner.address,
    ownerContact: owner.email,
    petCount: pets.length,
    pets,
    petDetails: pets.map((pet) => pet.name).join(" and "),
    careNotes: "Please follow the care details in our pet profiles.",
    introPreferred: false,
  };
  const booking = (
    id: string,
    sitterId: string,
    status: Booking["status"],
    date: string,
    serviceName: string,
    timePreference: string,
    createdOffset: number,
  ): Booking => ({
    ...common,
    id: `demo-owner-${id}`,
    status,
    sitterId,
    sitterName: sampleSitters.find((sitter) => sitter.id === sitterId)!.name,
    serviceName,
    dates: [date],
    timePreference,
    createdAt: demoTimestamp(createdOffset),
  });
  const pending = booking(
    "pending",
    "mika-reyes",
    "pending",
    availableDate("mika-reyes", 5, 1),
    "Drop-in visits",
    "10:00",
    -1,
  );
  const accepted = booking(
    "accepted",
    "mika-reyes",
    "accepted",
    availableDate("mika-reyes", -2, -1),
    "Drop-in visits",
    "11:00",
    -9,
  );
  const declined = booking(
    "declined",
    "carla-lim",
    "declined",
    availableDate("carla-lim", -8, -1),
    "Drop-in visits",
    "10:00",
    -14,
  );
  const cancelled = booking(
    "cancelled",
    "bea-cruz",
    "cancelled",
    availableDate("bea-cruz", 9, 1),
    "Drop-in visits",
    "11:00",
    -3,
  );
  const unrated = booking(
    "completed-unrated",
    "bea-cruz",
    "completed",
    availableDate("bea-cruz", -7, -1),
    "Drop-in visits",
    "11:00",
    -15,
  );
  unrated.completedAt = demoTimestamp(-5);
  const rated = booking(
    "completed-rated",
    "carla-lim",
    "completed",
    availableDate("carla-lim", -20, -1),
    "Drop-in visits",
    "10:00",
    -27,
  );
  rated.completedAt = demoTimestamp(-19);
  rated.rating = {
    score: 5,
    comment: "Carla followed both pets' routines and sent a reassuring update.",
    createdAt: demoTimestamp(-18),
  };
  return [pending, accepted, declined, cancelled, unrated, rated];
}

export function mergeDemoOwnerBookings(
  existing: Booking[],
  owner: OwnerProfile,
): { bookings: Booking[]; changed: boolean } {
  const fixtures = demoOwnerBookings(owner);
  const fixtureIds = new Set(fixtures.map((booking) => booking.id));
  let changed = false;
  const retained = existing.map((booking) => {
    if (!fixtureIds.has(booking.id) || booking.ownerContact === owner.email)
      return booking;
    changed = true;
    return {
      ...booking,
      ownerName: owner.name,
      ownerAddress: owner.address,
      ownerContact: owner.email,
    };
  });
  const existingIds = new Set(retained.map((booking) => booking.id));
  const missing = fixtures.filter((booking) => !existingIds.has(booking.id));
  return {
    bookings: missing.length ? [...missing, ...retained] : retained,
    changed: changed || missing.length > 0,
  };
}
