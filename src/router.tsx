import { QueryClient } from "@tanstack/react-query";
import { createRouter } from "@tanstack/react-router";
import { routeTree } from "./routeTree.gen";

export const getRouter = () => {
  const queryClient = new QueryClient();

  const router = createRouter({
    routeTree,
    context: { queryClient },
    scrollRestoration: true,
    // A new page always opens at its top, at once. Back and forward return to where you were.
    scrollRestorationBehavior: "instant",
    // The next page is fetched when a finger or the mouse reaches its link, before the click lands.
    defaultPreload: "intent",
    defaultPreloadDelay: 20,
    defaultPreloadStaleTime: 30_000,
  });

  return router;
};
