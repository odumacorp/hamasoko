import { accountRoutes } from "./account";
import { marketRoutes } from "./market";
import { messagingRoutes } from "./messaging";
import { adminRoutes } from "./admin";

export const routes = [...accountRoutes, ...marketRoutes, ...messagingRoutes, ...adminRoutes];
