import { NextRequest, NextResponse } from "next/server";
import { adminServices } from "@/lib/firebase-admin";
export const runtime="nodejs";
export async function POST(request:NextRequest){
 try{const {adminAuth,adminDb}=adminServices(),body=await request.json(),email=String(body.email||"").trim().toLowerCase(),password=String(body.password||"");
  if(!email||password.length<6)return NextResponse.json({error:"Use the approved email and a password of at least 6 characters."},{status:400});
  const emailKey=Buffer.from(email).toString("base64url"),access=(await adminDb.ref(`parentAccess/${emailKey}`).get()).val();
  if(!access||access.status!=="active")return NextResponse.json({error:"This email has not been given access by the nursery."},{status:403});
  const parent=await adminAuth.getUserByEmail(email),claims=parent.customClaims||{};
  if(claims.passwordCreated)return NextResponse.json({error:"A password already exists. Please sign in or use password reset."},{status:409});
  await adminAuth.updateUser(parent.uid,{password,disabled:false});await adminAuth.setCustomUserClaims(parent.uid,{...claims,role:"parent",passwordCreated:true});
  await adminDb.ref().update({[`parentAccess/${emailKey}/passwordCreated`]:true,[`parentAccess/${emailKey}/activatedAt`]:Date.now(),[`users/${parent.uid}/passwordCreated`]:true});return NextResponse.json({ok:true});
 }catch(error){console.error("Parent registration failed",error);return NextResponse.json({error:error instanceof Error?error.message:"Could not create password."},{status:500})}
}
