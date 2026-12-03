import type { Driver, Route } from "./types";

export function studentDriverId(
  routeId: string,
  routes: readonly Pick<Route, "id" | "driverId">[],
  drivers: readonly Pick<Driver, "id" | "routeId">[],
): string {
  if (!routeId) return "";
  const route = routes.find(item => item.id === routeId);
  if (!route) throw new Error("The selected route is no longer available. Choose another route.");

  if (route.driverId) {
    if (!drivers.some(driver => driver.id === route.driverId)) {
      throw new Error("The driver assigned to this route is no longer available. Update the route's driver first.");
    }
    return route.driverId;
  }

  // Drivers can also be assigned from Driver management > Assign route.
  const assigned = drivers.filter(driver => driver.id && driver.routeId === routeId);
  if (assigned.length > 1) {
    throw new Error("More than one driver is linked to this route. Select its driver in Route management first.");
  }
  return assigned[0]?.id || "";
}
