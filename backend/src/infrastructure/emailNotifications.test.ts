import assert from "node:assert/strict";
import test from "node:test";

import {
  createNotificationEmail,
  type EmailNotification,
} from "./emailNotifications.js";

test("notification emails use an internal app route and escape dynamic HTML", () => {
  const notification: EmailNotification = {
    eventKey: "booking:123:request",
    recipient: "sitter@example.com",
    subject: "New booking",
    heading: "You received a request",
    message: "<script>alert('x')</script>",
    buttonLabel: "Review request",
    path: "/sitters/inbox",
  };
  const email = createNotificationEmail(
    notification,
    "https://petsy-ph.vercel.app/",
  );

  assert.equal(email.subject, "New booking");
  assert.match(email.text, /https:\/\/petsy-ph\.vercel\.app\/sitters\/inbox/);
  assert.match(email.html, /background-color: #00788A/);
  assert.match(
    email.html,
    /href="https:\/\/petsy-ph\.vercel\.app\/sitters\/inbox"/,
  );
  assert.match(
    email.html,
    /&lt;script&gt;alert\(&#39;x&#39;\)&lt;\/script&gt;/,
  );
  assert.doesNotMatch(email.html, /<script>/);
});
