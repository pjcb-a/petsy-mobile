export const validSitter = {
  name: "Mika Reyes",
  address: "Naga City, Camarines Sur",
  description: "I care for pets at home and on walks every week.",
  schedule: {
    mode: "weekly",
    dates: [],
    weekdays: [1, 3],
    weeklyRanges: {
      "1": { start: "08:00", end: "17:00", overnight: false },
      "3": { start: "08:00", end: "17:00", overnight: false },
    },
  },
  listing: {
    petTypes: ["Dogs"], experienceYears: 3, experienceYearsPlus: false,
    careApproach: "Careful introductions", maxPets: 2, maxPetsPlus: false,
    longStayNights: 0, introAvailable: true,
    services: [{ name: "Dog walking", description: "One hour neighborhood walk", price: 350, unit: "walk" }],
  },
};
