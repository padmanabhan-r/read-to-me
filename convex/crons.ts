import { cronJobs } from "convex/server";
import { internal } from "./_generated/api";

const crons = cronJobs();
crons.hourly("clear old reading rooms", { minuteUTC: 17 }, internal.rooms.clearOld, {});
export default crons;
