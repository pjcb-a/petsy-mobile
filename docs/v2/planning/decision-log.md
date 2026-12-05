# V2 decision log

The following business decisions are approved for the V2 target. They do not mean the corresponding app behavior exists today. Requirement IDs appear in [business requirements](../requirements/business-requirements.md) and [business rules](../requirements/business-rules.md).

| ID | Approved decision |
| --- | --- |
| D-01 | Each authenticated account has exactly one role. |
| D-02 | Remove self-service role acquisition and ordinary role switching. |
| D-03 | Keep unauthenticated public browsing. |
| D-04 | Add a dedicated Admin role. |
| D-05 | Separate Pet Sitter and Pet Business Owner onboarding. |
| D-06 | Require onboarding completion and authorization before provider dashboard access or public listing. |
| D-07 | Adopt a hybrid marketplace as the long-term architecture. |
| D-08 | Make Pet Nanny the primary pet sitting partner for the initial V2 release. |
| D-09 | Represent Pet Nanny as one Pet Sitter account. |
| D-10 | Give Pet Nanny one public provider profile. |
| D-11 | Do not create public profiles for Pet Nanny's individual sitters. |
| D-12 | Pet Owners submit requests directly to Pet Nanny. |
| D-13 | Pet Nanny selects and assigns workers externally. |
| D-14 | Exclude Pet Nanny workforce management and employee assignment from Petsy. |
| D-15 | Support independent and organization Pet Sitter classifications. |
| D-16 | Keep classification, verification, and partnership status independent. |
| D-17 | Prioritize Admin as the first new feature after required foundations. |

## Unresolved operating decisions

These are **not approved requirements** and must not be inferred from the current single-sitter implementation.

| ID | Decision still needed | Needed before |
| --- | --- | --- |
| O-01 | Pet Nanny pricing/quoting and payment boundary | Partner booking implementation and customer copy |
| O-02 | Aggregate availability and any public calendar promise | Partner discovery and request UI |
| O-03 | Organization booking capacity and concurrency rules | Booking commit logic |
| O-04 | Cancellation policy, fees, deadlines, and status transitions | Booking lifecycle release |
| O-05 | Criteria and rollout timing for future independent sitter onboarding | Independent sitter launch |
| O-06 | Exact provider evidence, verification standards, authorization procedure, and appeal/re-review handling | Admin/onboarding implementation detail |
| O-07 | Controlled handling of existing multi-profile or null-role accounts | Single-role data migration |
| O-08 | Pet Nanny response process and communications, without internal worker assignment | Partner booking release |
| O-09 | Initial account-role assignment and controlled provider/Admin provisioning, without self-service role acquisition | Single-role foundation and onboarding |

Resolve each open item by adding a dated decision and updating the affected requirements, workflow, and acceptance criteria. Do not silently close it in code.
