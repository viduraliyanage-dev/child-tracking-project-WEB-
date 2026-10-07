import { NextRequest, NextResponse } from "next/server";
import { adminServices } from "@/lib/firebase-admin";
export const runtime = "nodejs";
export async function POST(request: NextRequest) {
  try {
    const token=request.headers.get("authorization")?.replace(/^Bearer\s+/i,"");
    if(!token)return NextResponse.json({error:"Admin authentication is required."},{status:401});
    const {adminAuth,adminDb}=adminServices();
    const caller=await adminAuth.verifyIdToken(token);
    if((await adminDb.ref(`users/${caller.uid}/role`).get()).val()!=="admin")return NextResponse.json({error:"Only admins can change parent access."},{status:403});
    const body=await request.json(),action=body.action==="revoke"?"revoke":"grant",email=String(body.email||"").trim().toLowerCase(),studentId=String(body.studentId||"").trim(),studentKey=String(body.studentKey||"").trim(),parentName=String(body.parentName||"").trim();
    if(!email||!studentId||!studentKey)return NextResponse.json({error:"Email and student details are required."},{status:400});
    const emailKey=Buffer.from(email).toString("base64url");let parent;
    try{parent=await adminAuth.getUserByEmail(email)}catch(error:unknown){const code=typeof error==="object"&&error&&"code" in error?String(error.code):"";if(code!=="auth/user-not-found")throw error}
    if(action==="revoke"){
      const existing=(await adminDb.ref(`parentAccess/${emailKey}`).get()).val()||{},studentIds={...(existing.studentIds||{})};delete studentIds[studentId];const allStudents=(await adminDb.ref("students").get()).val()||{};for(const [key,value] of Object.entries(allStudents) as [string,any][]){if(key!==studentKey&&value.parentUid===parent?.uid&&value.accessStatus==="active")studentIds[value.id]=key}const hasChildren=Object.keys(studentIds).length>0;
      if(parent&&!hasChildren)await adminAuth.updateUser(parent.uid,{disabled:true});
      await adminDb.ref().update({[`parentAccess/${emailKey}/studentIds`]:hasChildren?studentIds:null,[`parentAccess/${emailKey}/status`]:hasChildren?"active":"revoked",[`parentAccess/${emailKey}/revokedAt`]:Date.now(),[`users/${parent?.uid}/studentIds`]:hasChildren?studentIds:null,[`students/${studentKey}/parentUid`]:null,[`students/${studentKey}/accessStatus`]:"revoked"});
      return NextResponse.json({ok:true,status:"revoked"});
    }
    if(!parent)parent=await adminAuth.createUser({email,displayName:parentName||undefined,emailVerified:false});else await adminAuth.updateUser(parent.uid,{disabled:false,displayName:parentName||parent.displayName});
    await adminAuth.setCustomUserClaims(parent.uid,{...(parent.customClaims||{}),role:"parent"});
    const existingAccess=(await adminDb.ref(`parentAccess/${emailKey}`).get()).val()||{},studentIds={...(existingAccess.studentIds||{}),[studentId]:studentKey};
    await adminDb.ref().update({[`users/${parent.uid}/email`]:email,[`users/${parent.uid}/name`]:parentName,[`users/${parent.uid}/role`]:"parent",[`users/${parent.uid}/studentIds`]:studentIds,[`students/${studentKey}/parentUid`]:parent.uid,[`students/${studentKey}/accessStatus`]:"active",[`parentAccess/${emailKey}`]:{...existingAccess,email,parentUid:parent.uid,studentIds,status:"active",grantedAt:Date.now(),grantedBy:caller.uid}});
    return NextResponse.json({ok:true,status:"active"});
  }catch(error){console.error("Parent access update failed",error);return NextResponse.json({error:error instanceof Error?error.message:"Could not update parent access."},{status:500})}
}
