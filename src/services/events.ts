import { postEvent } from "./community-cares";
import { createEventQueue } from "./event-queue";
import { onSessionChange } from "./session";

export const appEvents = createEventQueue(postEvent);

// Every sign-out and sign-in empties the queue, also a sign-in that skips the
// profile, such as a link to the sign-in screen.
onSessionChange(() => appEvents.clear());
