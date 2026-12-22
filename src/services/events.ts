import { postEvent } from "./community-cares";
import { createEventQueue } from "./event-queue";

export const appEvents = createEventQueue(postEvent);
