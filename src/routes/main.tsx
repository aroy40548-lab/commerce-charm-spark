import { createFileRoute } from "@tanstack/react-router";
import { TeamDoor } from "@/components/zk/TeamDoor";

/** zankyo.in/main lets the team into the full store while the launch page is on. Everybody else stays outside. */
export const Route = createFileRoute("/main")({
  head: () => ({ meta: [{ title: "ZANKYO" }, { name: "robots", content: "noindex, nofollow" }] }),
  component: () => <TeamDoor go={open} />,
});

const open = () => window.location.replace("/");
