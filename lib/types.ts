export type Role = "admin" | "parent";
export type Student = { id:string; firebaseKey?:string; name:string; age:number; className:string; parentName:string; parentEmail:string; parentUid?:string; accessStatus?:"pending"|"active"|"revoked"; phone:string; address:string; driverId?:string; routeId?:string; status?:"boarded"|"waiting" };
export type Driver = { id:string; name:string; phone:string; license:string; vehicle:string; routeId?:string; status:"active"|"off-duty" };
export type Coordinate = { lat:number; lng:number };
export type Route = { id:string; name:string; start:string; destination:string; driverId?:string; stops:string[]; startLocation?:Coordinate; destinationLocation?:Coordinate; routeLocations?:Coordinate[] };
export type LiveLocation = { lat:number; lng:number; speed:number; heading?:number; updatedAt:number };
