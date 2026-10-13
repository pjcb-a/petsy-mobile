# Petsy backend design: EER, RDM, and architecture

## Status and modeling basis

This is a **proposed design**, not a reverse-engineered database. The repository contains an Expo mobile client, AsyncStorage stores, and seed sitter listings; it contains no backend service or database migrations. The model follows the sequence in *Modern Database Management*, 12th edition: identify entities, attributes, business rules, identifiers, and cardinalities (Chapter 2); express the `USER` supertype and overlapping subtypes (Chapter 3); then map the EER model into relations, keys, foreign keys, and normalized repeating data (Chapter 4). [Pearson's contents](https://www.pearsoned.co.in/prc/book/jeffrey-a-hoffer-modern-database-management-12e--12/9789386873262) confirm those chapter topics. The [12th-edition text's mapping summary](https://studylib.net/doc/28165791/modern-databse-management-hoffer) describes a separate relation for each supertype and subtype, shared subtype keys, associative relations, and separate relations for multivalued attributes.

**Bibliographic note:** The supplied citation names Prescott. Public records for the 2016 12th edition list Hoffer, V. Ramesh, and Topi ([Google Books](https://books.google.com/books/about/Modern_Database_Management.html?id=F7MWrgEACAAJ)). The chapter structure above is for that 12th edition. Check the local library copy if its title page differs.

## Business rules traced from the frontend

1. A completed Petsy user is a pet owner, a pet sitter, or both. Selecting the active workspace changes the UI context; it does not change identity or grant authorization. Authentication may create an identity before Petsy profile setup, but the `USER` business entity is created with its first subtype in one transaction.
2. An owner profile has at least one pet after setup. The current `petCount` is the count of pet records, not an independent owner attribute. Owner name, address, and preferred care schedule belong to `PET_OWNER` because the sitter profile has different values.
3. A sitter listing offers at least one service and accepts at least one pet type. Its schedule is `none`, `weekly`, or `custom`; explicit date overrides take precedence. A service has a price and unit, but there is no payment flow.
4. An owner can request one sitter service for one or more **individual dates**, including nonconsecutive dates. Pending requests do not reserve a day. The first valid acceptance reserves each requested date; a second acceptance for the same sitter and date fails.
5. A booking can be pending, accepted, declined, or cancelled. `draft` exists only for migrated, unsent local care plans. An accepted booking can receive at most one rating after its last care date.
6. The current booking form records a pet count and free-text pet details; it does **not** select pet IDs. `BOOKING_PET` is a target relationship requiring a form change. Existing requests must retain their text snapshots and must not be assigned guessed pet IDs.
7. Chat, identity verification, and payments are placeholders. No chat, verification, payment, or notification entity is asserted as an existing feature.

## Conceptual EER model

### `USER` supertype and role subtypes

![USER supertype with total overlapping PET_OWNER and PET_SITTER subtypes](./petsy-user-specialization.svg)

This uses the book's **total specialization** rule (double line) and **overlap** rule (`o` in the specialization circle). `UserType(Owner?, Sitter?)` is a composite subtype discriminator: `(true,false)`, `(false,true)`, and `(true,true)` are valid for a completed user. `(false,false)` is invalid. The subtypes inherit `UserID`; they hold only their distinct attributes and relationships. [Chapter 3's overlap and discriminator discussion](https://studylib.net/doc/28165791/modern-databse-management-hoffer) describes the `o` marker and Boolean components. The active role saved in `RoleStore` is merely a workspace preference and is **not** this discriminator.

`USER` has `UserID`, `AuthSubject`, and creation time. `PET_OWNER` has owner name, owner address, and care preference mode. `PET_SITTER` has sitter name, service area, description, care approach, experience, capacity, overnight limit, introduction preference, and availability mode. Keeping the two names and locations separate matches the current forms; a person may present them differently in the two roles.

### Domain relationships and cardinality

The subtype figure above is authoritative for specialization semantics. The following crow's-foot diagram shows ordinary business relationships; it does not replace the `o` circle or total-specialization rule.

```mermaid
erDiagram
    PET_OWNER ||--|{ PET : owns
    PET_OWNER ||--o{ BOOKING : requests
    PET_SITTER ||--|{ SITTER_SERVICE : offers
    PET_SITTER ||--|{ SITTER_PET_TYPE : accepts
    PET_SITTER ||--o{ BOOKING : receives
    SERVICE_TYPE ||--o{ SITTER_SERVICE : defines
    SITTER_SERVICE ||--o{ BOOKING : selected_for
    BOOKING ||--|{ BOOKING_DATE : covers
    BOOKING ||--o{ BOOKING_PET : includes
    PET ||--o{ BOOKING_PET : selected_for
    BOOKING ||--o| RATING : receives
    BOOKING ||--o{ SITTER_DAY_RESERVATION : holds
    PET_SITTER ||--o{ SITTER_DAY_RESERVATION : reserves

    PET_OWNER {
        uuid UserID PK
        string OwnerName
        string OwnerAddress
        string CarePreferenceMode
    }
    PET_SITTER {
        uuid UserID PK
        string SitterName
        string ServiceArea
        int MaxPets
        string AvailabilityMode
    }
    PET {
        uuid PetID PK
        uuid OwnerID FK
        string PetName
        date Birthday
    }
    SERVICE_TYPE {
        string ServiceCode PK
        string DisplayName
        string Unit
    }
    SITTER_SERVICE {
        uuid SitterServiceID PK
        uuid SitterID FK
        string ServiceCode FK
        int PriceCentavos
    }
    SITTER_PET_TYPE {
        uuid SitterID PK, FK
        string PetType PK
    }
    BOOKING {
        uuid BookingID PK
        uuid OwnerID FK
        uuid SitterID FK
        string Status
    }
    BOOKING_DATE {
        uuid BookingID PK, FK
        date CareDate PK
    }
    BOOKING_PET {
        uuid BookingID PK, FK
        uuid PetID PK, FK
    }
    RATING {
        uuid BookingID PK, FK
        int Score
    }
    SITTER_DAY_RESERVATION {
        uuid SitterID PK, FK
        date CareDate PK
        uuid BookingID FK
    }
```

`BOOKING_PET` is optional in the diagram to accommodate the existing free-text form and migrated records. Once the form selects pets, new bookings should have one or more linked pets. `PET_OWNER` and `PET_SITTER` schedule details are shown in the relational model below to keep this conceptual figure readable.

## RDM: logical relational model

Chapter 4's mapping applies directly: `APP_USER` is the supertype relation; `PET_OWNER` and `PET_SITTER` are separate subtype relations using `UserID` as both **PK and FK**. A user may have rows in both subtype relations. The `OwnerMember` and `SitterMember` columns implement the composite discriminator; the API and a deferred database integrity check must keep them equal to subtype-row existence. Require `OwnerMember OR SitterMember` for every completed `APP_USER`.

### Identity, profiles, catalog, and schedules

```mermaid
erDiagram
    APP_USER ||--o| PET_OWNER : specializes
    APP_USER ||--o| PET_SITTER : specializes
    PET_OWNER ||--o{ PET : owns
    PET_OWNER ||--o{ OWNER_PREFERRED_DATE : selects
    PET_OWNER ||--o{ OWNER_PREFERRED_WEEKDAY : repeats_on
    PET_SITTER ||--o{ SITTER_PET_TYPE : accepts
    PET_SITTER ||--o{ SITTER_SERVICE : offers
    SERVICE_TYPE ||--o{ SITTER_SERVICE : classifies
    PET_SITTER ||--o{ SITTER_SCHEDULE_DATE : opens
    PET_SITTER ||--o{ SITTER_SCHEDULE_WEEKDAY : repeats_on
    PET_SITTER ||--o{ SITTER_DATE_OVERRIDE : overrides

    APP_USER {
        uuid UserID PK
        string AuthSubject UK
        bool OwnerMember
        bool SitterMember
        datetime CreatedAt
    }
    PET_OWNER {
        uuid UserID PK, FK
        string OwnerName
        string OwnerAddress
        string CarePreferenceMode
    }
    PET_SITTER {
        uuid UserID PK, FK
        string SitterName
        string ServiceArea
        string Description
        string CareApproach
        int ExperienceYears
        int MaxPets
        int LongStayNights
        bool IntroAvailable
        string AvailabilityMode
    }
    PET {
        uuid PetID PK
        uuid OwnerID FK
        string PetName
        date Birthday
        string Breed
        string Temperament
        string CareNeeds
        string ImageObjectKey
    }
    OWNER_PREFERRED_DATE {
        uuid OwnerID PK, FK
        date PreferredDate PK
    }
    OWNER_PREFERRED_WEEKDAY {
        uuid OwnerID PK, FK
        int Weekday PK
    }
    SITTER_PET_TYPE {
        uuid SitterID PK, FK
        string PetType PK
    }
    SERVICE_TYPE {
        string ServiceCode PK
        string DisplayName
        string Unit
    }
    SITTER_SERVICE {
        uuid SitterServiceID PK
        uuid SitterID FK
        string ServiceCode FK
        string Description
        int PriceCentavos
        bool Active
    }
    SITTER_SCHEDULE_DATE {
        uuid SitterID PK, FK
        date OpenDate PK
    }
    SITTER_SCHEDULE_WEEKDAY {
        uuid SitterID PK, FK
        int Weekday PK
    }
    SITTER_DATE_OVERRIDE {
        uuid SitterID PK, FK
        date CareDate PK
        bool IsAvailable
    }
```

`PET.Details` and optional `PET.PetType` are also needed. `PetType` is **not captured as a structured field today**; add it to the pet form before enforcing compatibility with `SITTER_PET_TYPE`. `ImageObjectKey` replaces a local file URI or browser base64 string when photos are synchronized. For both role-specific schedules, the mode determines which date/weekday relation applies; rows in the nonselected mode should be absent. Weekday values are `0–6`, matching the current client convention.

### Booking, associative entities, reservation, and rating

The reference nodes in this diagram represent the same relations shown above.

```mermaid
erDiagram
    PET_OWNER ||--o{ BOOKING : requests
    PET_SITTER ||--o{ BOOKING : receives
    SITTER_SERVICE ||--o{ BOOKING : selected_for
    BOOKING ||--|{ BOOKING_DATE : covers
    BOOKING ||--o{ BOOKING_PET : includes
    PET ||--o{ BOOKING_PET : selected_for
    BOOKING ||--o{ SITTER_DAY_RESERVATION : holds
    PET_SITTER ||--o{ SITTER_DAY_RESERVATION : reserves
    BOOKING ||--o{ BOOKING_STATUS_EVENT : records
    APP_USER ||--o{ BOOKING_STATUS_EVENT : acts
    BOOKING ||--o| RATING : receives

    APP_USER {
        uuid UserID PK
    }
    PET_OWNER {
        uuid UserID PK
    }
    PET_SITTER {
        uuid UserID PK
    }
    SITTER_SERVICE {
        uuid SitterServiceID PK
        uuid SitterID FK
    }
    PET {
        uuid PetID PK
        uuid OwnerID FK
    }
    BOOKING {
        uuid BookingID PK
        uuid OwnerID FK
        uuid SitterID FK
        uuid SitterServiceID FK
        string Status
        int PetCountSnapshot
        string PetDetailsSnapshot
        datetime CreatedAt
    }
    BOOKING_DATE {
        uuid BookingID PK, FK
        date CareDate PK
    }
    BOOKING_PET {
        uuid BookingID PK, FK
        uuid PetID PK, FK
        string PetNameSnapshot
        string CareNeedsSnapshot
    }
    SITTER_DAY_RESERVATION {
        uuid SitterID PK, FK
        date CareDate PK
        uuid BookingID FK
    }
    BOOKING_STATUS_EVENT {
        uuid EventID PK
        uuid BookingID FK
        uuid ActorUserID FK
        string FromStatus
        string ToStatus
        datetime OccurredAt
    }
    RATING {
        uuid BookingID PK, FK
        int Score
        string Comment
        datetime CreatedAt
    }
```

Additional `BOOKING` attributes carried from the form are `OwnerNameSnapshot`, `CareAddressSnapshot`, `OwnerContactSnapshot`, `SitterNameSnapshot`, `ServiceNameSnapshot`, `TimePreference`, `CareNotes`, and `IntroPreferred`. `UnitPriceCentavosSnapshot` should capture the offered rate when a server-owned request is created; it is a quote record, **not** a payment. Store `UpdatedAt` and optionally an idempotency key for retry-safe creation.

### Keys, dependencies, and integrity

| Mapping or dependency | Relational rule |
| --- | --- |
| Supertype/subtype | `APP_USER.UserID` is inherited by `PET_OWNER.UserID` and `PET_SITTER.UserID` as PK/FK. A row may exist in both. The two membership flags agree with subtype-row existence. |
| One-to-many | `PET.OwnerID`, `SITTER_SERVICE.SitterID`, and `BOOKING.OwnerID/SitterID` carry parent keys on the many side. |
| Many-to-many | `BOOKING_PET(BookingID, PetID)` resolves booking–pet. Require that the pet belongs to `BOOKING.OwnerID`; a plain FK alone does not prove this. |
| Multivalued attributes | Dates, weekdays, accepted pet types, and booking dates become separate relations, never arrays or comma-separated values in a SQL column. |
| Weak/dependent entity | `BOOKING_DATE(BookingID, CareDate)` uses its owner's key and the care date as a composite PK. |
| Service consistency | `SITTER_SERVICE` is unique on `(SitterID, ServiceCode)`. A booking's selected service must belong to its `SitterID`; enforce with a composite FK or transaction. |
| Reservation consistency | `SITTER_DAY_RESERVATION` has PK `(SitterID, CareDate)` and references a matching `(BookingID, CareDate)` and booking sitter. Accepting a request inserts all its dates and changes status in one transaction. |
| Rating eligibility | `RATING.BookingID` is PK/FK, enforcing at most one rating. Server checks owner identity, accepted status, and that the last care date has passed. |
| Historical values | Booking snapshots deliberately preserve submitted contact, address, pet details, sitter/service labels, and offered rate after later profile edits. They are not substitutes for identity FKs. |

The principal functional dependencies are `UserID → AuthSubject, OwnerMember, SitterMember`, `PetID → OwnerID, pet attributes`, `SitterServiceID → SitterID, ServiceCode, price`, and `BookingID → OwnerID, SitterID, SitterServiceID, status, snapshots`. `BookingID, CareDate` identifies a booking date; `SitterID, CareDate` identifies a reservation. Separating each repeating group and keeping nonkey attributes dependent on its relation's key supports the Chapter 4 normalization check. Booking snapshots are intentional historical facts about the booking, not current profile facts.

## Frontend-to-model traceability

| Existing frontend source | Existing value or behavior | Backend relation or change |
| --- | --- | --- |
| `RoleStore.tsx`, `RoleGate.tsx` | Local `owner`/`sitter` choice and fixed sitter ID | Authenticated `APP_USER`; membership in both subtype relations. Active role remains a client preference, never authorization evidence. |
| `ProfileStore.tsx`, `OwnerProfileForm.tsx` | Owner name, address, pet count, pets, care preferences | `PET_OWNER`, `PET`, `OWNER_PREFERRED_DATE`, `OWNER_PREFERRED_WEEKDAY`. Compute pet count from `PET`. |
| `OwnerProfileForm.tsx` | Pet image URI or browser base64 | Private object storage key in `PET`; upload and cleanup lifecycle. |
| `SitterProfileForm.tsx`, `useSitters.ts` | Sitter listing, dogs/cats, services, per-service PHP prices | `PET_SITTER`, `SITTER_PET_TYPE`, `SERVICE_TYPE`, `SITTER_SERVICE`. Seed records become consented persisted listings. |
| `AvailabilityStore.tsx`, `SchedulePicker.tsx` | Sitter weekly/custom schedule and day override | `PET_SITTER.AvailabilityMode`, `SITTER_SCHEDULE_DATE`, `SITTER_SCHEDULE_WEEKDAY`, `SITTER_DATE_OVERRIDE`. Owner schedule maps separately. |
| `BookingForm.tsx`, `BookingStore.tsx` | Sitter, service name, pet count/free text, selected dates, contact, notes | `BOOKING` plus `BOOKING_DATE`; snapshots retain submitted values. Add pet selection to populate `BOOKING_PET` for new requests. |
| `SitterInboxScreen.tsx`, `bookingDates.ts` | Sitter accepts or declines after local date check | API transaction updates `BOOKING`, writes `BOOKING_STATUS_EVENT`, and inserts unique `SITTER_DAY_RESERVATION` rows. |
| `BookingStatusScreen.tsx`, `ratings.ts` | One local rating after last care date | `RATING` with server-checked eligibility; aggregate score is derived from rows. |

The current `PET` form stores breed but no structured dog/cat species. The current booking form lets an owner change the pet count without choosing which saved pets are included. Those are explicit frontend changes required for fully relational pet matching; the backend must retain free-text snapshots until they are made.

### Attribute-level alignment

| Frontend field | RDM attribute | Treatment |
| --- | --- | --- |
| `OwnerProfile.name`, `.address` | `PET_OWNER.OwnerName`, `.OwnerAddress` | Owner-specific values, separate from sitter public identity. |
| `OwnerProfile.schedule.mode/dates/weekdays` | `PET_OWNER.CarePreferenceMode`, `OWNER_PREFERRED_DATE`, `OWNER_PREFERRED_WEEKDAY` | Optional owner preferences; booking dates are still selected separately. |
| `OwnerProfile.petCount` | Count of `PET` rows for `OwnerID` | Derived after setup; do not maintain a second count in the owner relation. |
| `PetProfile.name/birthday/breed/temperament/details/careNeeds` | `PET.PetName/Birthday/Breed/Temperament/Details/CareNeeds` | One row per pet; `PetID` is new. |
| `PetProfile.imageUri` | `PET.ImageObjectKey` | Requires a photo upload and migration path. |
| `SitterProfile.name/address/description` | `PET_SITTER.SitterName/ServiceArea/Description` | `address` currently supplies an owner-facing area, so avoid exposing a private home address by default. |
| `SitterListing.petTypes` | `SITTER_PET_TYPE.PetType` | One row per accepted type, presently Dogs or Cats. |
| `SitterListing.experienceYears/careApproach/maxPets/longStayNights/introAvailable` | Corresponding `PET_SITTER` attributes | Current validation limits remain server-enforced. |
| `CareService.name/description/price/unit` | `SERVICE_TYPE.DisplayName/Unit` and `SITTER_SERVICE.Description/PriceCentavos` | Use a stable service code; convert the current whole-peso rate to centavos. |
| `SitterProfile.schedule` and local date overrides | Sitter schedule date/weekday relations and `SITTER_DATE_OVERRIDE` | Explicit override wins over the selected base schedule mode. |
| `BookingInput.sitterId/serviceName/dates` | `BOOKING.SitterID/SitterServiceID`, `BOOKING_DATE.CareDate` | Replace string-name matching with FKs; keep display snapshots. |
| `BookingInput.ownerName/ownerAddress/ownerContact/petCount/petDetails/timePreference/careNotes/introPreferred` | Corresponding `BOOKING` snapshot and request columns | These are submitted request facts, not editable profile attributes. |
| `Booking.rating` | `RATING.Score/Comment/CreatedAt` | One row per eligible completed care request. |

## Proposed backend architecture

Chapters 2–4 guide the data model and relational mapping; they do not prescribe a runtime stack. This architecture is a Petsy implementation proposal consistent with the repository's existing backend direction. One HTTPS API owns authorization, validation, state transitions, and database writes. PostgreSQL is the authoritative store; photo bytes live in private object storage. The mobile client never writes booking status or reservations directly.

```mermaid
flowchart LR
    mobile["Expo mobile app"] -->|"HTTPS requests"| api["Petsy API"]
    mobile -.->|"Sign in"| identity["Identity provider"]
    api -.->|"Verify identity"| identity
    api -->|"Transactions and queries"| postgres[(PostgreSQL)]
    api -->|"Photo upload and access"| photos[(Private object storage)]
```

The API can be a modular Express service as contemplated in `docs/mvp-direction.md`. Its internal modules are identity/profile, sitter catalog, availability, booking, and rating; they remain one deployment for this MVP. The identity provider may be Supabase Auth or another provider, but `AuthSubject` must be stable and verified. If Supabase tables are exposed to mobile clients, configure [row level security](https://supabase.com/docs/guides/database/postgres/row-level-security) for each exposed table as an additional control. A privileged API database connection still needs explicit authorization checks.

| API resource | Frontend consumer | Server responsibility |
| --- | --- | --- |
| `PUT /v1/me/owner-profile`, `/v1/me/pets` | Owner setup and Settings | Mutate only caller's owner subtype and pets. |
| `PUT /v1/me/sitter-profile`, `/v1/me/services`, `/v1/me/availability` | Sitter setup and Calendar | Mutate only caller's sitter subtype; validate service, capacity, schedule, and overrides. |
| `GET /v1/sitters`, `/v1/sitters/:id`, `/v1/sitters/:id/availability` | Discover, sitter profile, booking calendar | Return consented public listing fields, live rates, and calculated availability. |
| `POST /v1/bookings`, `GET /v1/bookings`, `GET /v1/bookings/:id` | Booking form, receipt, owner list, sitter inbox | Derive owner from verified identity; expose private booking data only to its owner and assigned sitter. |
| `POST /v1/bookings/:id/accept`, `/decline`, `/cancel` | Sitter inbox and owner actions | Enforce actor, current status, capacity, availability, and atomic day reservations. |
| `POST /v1/bookings/:id/rating` | Booking status | Enforce owner, date, status, score range, and one-rating rule. |

On request creation, validate the sitter and offered service, save snapshots and dates, then return a committed booking ID. On acceptance, lock the pending booking, recheck service and dates, insert reservations, change status, and append a status event in **one transaction**. A uniqueness conflict on `(SitterID, CareDate)` becomes a clear conflict response. PostgreSQL's [constraints](https://www.postgresql.org/docs/current/ddl-constraints.html) provide the uniqueness guarantee; its [transaction isolation documentation](https://www.postgresql.org/docs/current/sql-set-transaction.html) explains concurrent behavior. Pending requests may overlap; only one can be accepted for a given sitter day. Cancellation releases relevant reservations and records the status change.

## Decisions and migration boundary

- **Day versus time slot:** The existing app treats one accepted request as occupying the sitter's whole day even for a walk or drop-in visit. This model preserves that rule. If multiple visits per day are required, introduce service time windows and a capacity rule before changing the reservation key.
- **Completed subtype requirement:** Treat the identity provider's pre-onboarding identity separately. Insert `APP_USER` and its first subtype together after setup. Adding the second role inserts the other subtype and updates its discriminator in one transaction.
- **Existing local records:** Do not silently merge all devices' data or map `mika-reyes` to an authenticated person. Provide an explicit claim/import flow or retire demo records. Keep legacy drafts unsent. Seed sitter data remains demo content until sitters consent to published listings and rates.
- **Privacy and operations:** Names, addresses, contact details, care notes, and pet photos need access controls, retention/deletion rules, backups with restore checks, migrations, monitoring, and API rate limits before a public release. The current repository supplies none of those backend controls.

## Verification boundary

This document maps repository behavior to a proposed conceptual and logical design. It does not assert that the backend, database, or external services already exist. The diagrams and table names are design artifacts; no migration or API code was applied.
