"use client";
import { createContext,useContext,useEffect,useState } from "react";
import { onAuthStateChanged,signInWithEmailAndPassword,signOut as fbSignOut,User } from "firebase/auth";
import { auth,firebaseReady } from "@/lib/firebase";
import type { Role } from "@/lib/types";
type Session={user:User|null;role:Role|null;email:string|null;loading:boolean;login:(email:string,password:string,role:Role)=>Promise<void>;logout:()=>Promise<void>};
const C=createContext<Session|null>(null);
export function AuthProvider({children}:{children:React.ReactNode}){const [user,setUser]=useState<User|null>(null),[role,setRole]=useState<Role|null>(null),[email,setEmail]=useState<string|null>(null),[loading,setLoading]=useState(true);
 useEffect(()=>{if(!auth){const raw=localStorage.getItem("little-routes-session");if(raw){try{const s=JSON.parse(raw);if(s&&typeof s.email==="string"&&(s.role==="admin"||s.role==="parent")){setRole(s.role);setEmail(s.email)}}catch{/* An invalid saved session must not crash the application. */}}setLoading(false);return}return onAuthStateChanged(auth,u=>{setUser(u);setEmail(u?.email||null);setLoading(false)})},[]);
 const login=async(e:string,p:string,r:Role)=>{if(auth)await signInWithEmailAndPassword(auth,e,p);else {if(!e||p.length<4)throw new Error("Enter a valid email and password (4+ characters).");localStorage.setItem("little-routes-session",JSON.stringify({email:e,role:r}))}setEmail(e);setRole(r)};
 const logout=async()=>{if(auth)await fbSignOut(auth);localStorage.removeItem("little-routes-session");setUser(null);setEmail(null);setRole(null)};
 return <C.Provider value={{user,role,email,loading,login,logout}}>{children}</C.Provider>}
export const useAuth=()=>{const v=useContext(C);if(!v)throw Error("AuthProvider missing");return v};
export {firebaseReady};
