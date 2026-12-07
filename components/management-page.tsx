"use client";
import {useEffect,useState} from "react";import {DashboardShell} from "./dashboard-shell";import {useFirebaseData} from "./use-firebase-data";import {auth,database} from "@/lib/firebase";import {get,onValue,push,ref,remove,set} from "firebase/database";import {Users,Bus,Route as RouteIcon,Trash2} from "./icons";
import {displayRecords,driverRecords,routeRecords,savedRecords} from "@/lib/records";
import {studentDriverId} from "@/lib/student-assignment";
export function ManagementPage({type}:{type:"students"|"drivers"|"routes"}){
 const {drivers,routes}=useFirebaseData(),[items,setItems]=useState<any[]>([]),[search,setSearch]=useState(""),[show,setShow]=useState(false),[editing,setEditing]=useState<any>(null),[multiple,setMultiple]=useState(false),[notice,setNotice]=useState("");
 const meta={students:["Student management",Users],drivers:["Driver management",Bus],routes:["Route management",RouteIcon]}[type],Icon=meta[1] as typeof Users;
 useEffect(()=>{if(database)return onValue(ref(database,type),s=>setItems(displayRecords(s.val(),type)),e=>setNotice(e.message));const saved=localStorage.getItem(`little-routes-${type}`);setItems(savedRecords(saved,type))},[type]);
 const filtered=search.trim()?items.filter(x=>[x.name,x.id,x.parentName,x.parentEmail,x.phone,x.vehicle,x.routeId,x.license].some(v=>String(v||"").toLowerCase().includes(search.trim().toLowerCase()))):items;
 function open(item:any=null){setEditing(item);setMultiple(false);setShow(true)}
 async function save(form:FormData){
  const raw:any={};form.forEach((value,key)=>raw[key]=value);
  if (type === "students" && typeof raw.parentEmail === "string") {
  raw.parentEmail = raw.parentEmail.trim();
}
  const sibling={name:raw.secondName,age:raw.secondAge,className:raw.secondClassName};
  delete raw.secondName;delete raw.secondAge;delete raw.secondClassName;delete raw.multiple;
  const id=editing?.id||(type==="students"?`LR-${Date.now().toString().slice(-5)}`:type==="drivers"?`DRV-${Date.now().toString().slice(-4)}`:`RT-${Date.now().toString().slice(-4)}`);
  const obj:any={...(editing||{}),...raw,id};delete obj.firebaseKey;
  if(type==="students"){obj.age=Number(obj.age);obj.status=obj.status||"waiting";obj.accessStatus=obj.accessStatus||"pending"}
  if(type==="drivers")obj.status=obj.status||"active";
  if(type==="routes"&&typeof obj.stops==="string")obj.stops=obj.stops.split(",").map((stop:string)=>stop.trim()).filter(Boolean);
  try{
   if(type==="students"){
    let assignmentRoutes=routes,assignmentDrivers=drivers;
    if(database&&obj.routeId){
     // Resolve at save time so a newly added child gets the current driver.
     const [routeSnapshot,driverSnapshot]=await Promise.all([get(ref(database,"routes")),get(ref(database,"drivers"))]);
     assignmentRoutes=routeRecords(routeSnapshot.val());assignmentDrivers=driverRecords(driverSnapshot.val());
    }
    // Always recompute, including clearing a previous driver when the route is removed.
    obj.driverId=studentDriverId(obj.routeId||"",assignmentRoutes,assignmentDrivers);
   }
   if(database){
    await set(editing?.firebaseKey?ref(database,`${type}/${editing.firebaseKey}`):push(ref(database,type)),obj);
    if(type==="students"&&multiple&&sibling.name)await set(push(ref(database,"students")),{...obj,id:`LR-${(Date.now()+1).toString().slice(-5)}`,name:sibling.name,age:Number(sibling.age),className:sibling.className});
   }else{
    let next=editing?items.map(item=>item.id===editing.id?obj:item):[...items,obj];
    if(type==="students"&&multiple&&sibling.name)next.push({...obj,id:`LR-${(Date.now()+1).toString().slice(-5)}`,...sibling,age:Number(sibling.age)});
    localStorage.setItem(`little-routes-${type}`,JSON.stringify(next));setItems(next);
   }
   setShow(false);setNotice(`${editing?"Updated":"Saved"} successfully.`);
  }catch(error){setNotice(error instanceof Error?error.message:"Save failed")}
 }
 async function changeAccess(s:any,grant=s.accessStatus!=="active"){if(database&&auth?.currentUser){const token=await auth.currentUser.getIdToken(),response=await fetch("/api/parent-access",{method:"POST",headers:{"Content-Type":"application/json",Authorization:`Bearer ${token}`},body:JSON.stringify({action:grant?"grant":"revoke",email:s.parentEmail,parentName:s.parentName,studentId:s.id,studentKey:s.firebaseKey})}),result=await response.json();if(!response.ok)throw new Error(result.error||"Access failed")}else{const next=items.map(x=>x.id===s.id?{...x,accessStatus:grant?"active":"revoked"}:x);localStorage.setItem("little-routes-students",JSON.stringify(next));setItems(next)}setNotice(grant?`Access granted to ${s.parentEmail}.`:`Access removed for ${s.name}.`)}
 async function deleteItem(item:any){if(!window.confirm(`Delete ${item.name}? This cannot be undone.`))return;try{if(type==="students"&&item.accessStatus==="active")await changeAccess(item,false);if(database&&item.firebaseKey)await remove(ref(database,`${type}/${item.firebaseKey}`));else{const next=items.filter(x=>x.id!==item.id);localStorage.setItem(`little-routes-${type}`,JSON.stringify(next));setItems(next)}setNotice(`${item.name} deleted from Firebase.`)}catch(e){setNotice(e instanceof Error?e.message:"Delete failed")}}
 return <DashboardShell><header className="dash-head"><div><span>Nursery administration</span><h1>{meta[0] as string}</h1><p>Keep your nursery community and journeys up to date.</p></div><button className="btn primary" onClick={()=>open()}>+ Add {type.slice(0,-1)}</button></header>{notice&&<div className="notice">{notice}</div>}<section className="panel management"><div className="search"><Icon/><input value={search} onChange={e=>setSearch(e.target.value)} placeholder={`Search ${type}...`}/><span>{filtered.length} of {items.length}</span></div><div className="cards-list">{filtered.map(x=><article key={x.firebaseKey||x.id}><span className="avatar large">{x.name?.[0]||"R"}</span><div><b>{x.name}</b><small>{x.id} · {type==="students"?`${x.className} · Age ${x.age}`:type==="drivers"?`${x.vehicle} · ${x.license}`:`${x.start} → ${x.destination}`}</small></div><div className="list-detail"><small>{type==="students"?"Parent":type==="drivers"?"Phone":"Driver"}</small><b>{type==="students"?x.parentName:type==="drivers"?x.phone:x.driverId||"Not assigned"}</b>{type==="students"&&<><small>{x.parentEmail}</small><small>Driver: {drivers.find(driver=>driver.id===x.driverId)?.name||x.driverId||"Not assigned"}</small></>}</div><button className="edit-btn" onClick={()=>open(x)}>Edit</button><button className="delete-btn" title={`Delete ${x.name}`} onClick={()=>deleteItem(x)}><Trash2/></button>{type==="students"?<button className={`access-btn ${x.accessStatus==="active"?"accessed":""}`} onClick={()=>changeAccess(x).catch(e=>setNotice(e instanceof Error?e.message:"Could not update access."))}>{x.accessStatus==="active"?"✓ Accessed":"Access"}</button>:<span className="pill green">Active</span>}</article>)}{!filtered.length&&<div className="empty-list">No matching {type} found.</div>}</div></section>{show&&<Editor type={type} editing={editing} multiple={multiple} setMultiple={setMultiple} close={()=>setShow(false)} save={save} routes={routes} drivers={drivers} Icon={Icon}/>}</DashboardShell>
}
function Editor({type,editing,multiple,setMultiple,close,save,routes,drivers,Icon}:any) {
  const [parentEmailError, setParentEmailError] = useState("");

  return <div className="modal"><form action={save}><button type="button" className="modal-close" onClick={close}>×</button><span className="stat-icon peach"><Icon/></span><h2>{editing?"Edit":"Add"} {type.slice(0,-1)}</h2>{type!=="routes"&&<label>Full name<input name="name" defaultValue={editing?.name||""} required/></label>}{type==="students"&&<><div className="form-row"><label>Age<input name="age" type="number" min="2" max="7" defaultValue={editing?.age||""} required/></label><label>Class<input name="className" defaultValue={editing?.className||""} required/></label></div><label>Parent name<input name="parentName" defaultValue={editing?.parentName||""} required/></label><label>
  Parent access email
  <input
    name="parentEmail"
    type="email"
    defaultValue={editing?.parentEmail || ""}
    required
    aria-invalid={Boolean(parentEmailError)}
    aria-describedby={parentEmailError ? "parent-email-error" : undefined}
    onChange={() => setParentEmailError("")}
    onInvalid=onInvalid={(event) => {
  const { valueMissing, typeMismatch } = event.currentTarget.validity;

  if (valueMissing) {
    event.preventDefault();
    setParentEmailError("Parent access email is required.");
  } else if (typeMismatch) {
    event.preventDefault();
    setParentEmailError("Enter a valid email address.");
  }
}}
  />
  {parentEmailError && (
    <small id="parent-email-error" role="alert">
      {parentEmailError}
    </small>
  )}
</label><div className="form-row"><label>Telephone<input name="phone" defaultValue={editing?.phone||""} required/></label><label>Route<RouteSelect routes={routes} value={editing?.routeId}/><small>The route&apos;s driver is assigned automatically when you save.</small></label></div><label>Address<textarea name="address" defaultValue={editing?.address||""} required/></label><label className="multiple-check"><input type="checkbox" name="multiple" checked={multiple} onChange={e=>setMultiple(e.target.checked)}/> Multiple children for this parent</label>{multiple&&<div className="sibling-fields"><h3>Add another child</h3><label>Child name<input name="secondName" required/></label><div className="form-row"><label>Age<input name="secondAge" type="number" min="2" max="7" required/></label><label>Class<input name="secondClassName" required/></label></div></div>}</>}{type==="drivers"&&<><div className="form-row"><label>Phone<input name="phone" defaultValue={editing?.phone||""} required/></label><label>License<input name="license" defaultValue={editing?.license||""} required/></label></div><label>Vehicle<input name="vehicle" defaultValue={editing?.vehicle||""} required/></label><label>Route<RouteSelect routes={routes} value={editing?.routeId}/></label></>}{type==="routes"&&<><label>Route name<input name="name" defaultValue={editing?.name||""} required/></label><div className="form-row"><label>Start<input name="start" defaultValue={editing?.start||""} required/></label><label>Destination<input name="destination" defaultValue={editing?.destination||"Ilama Preschool"} required/></label></div><label>Driver<select name="driverId" defaultValue={editing?.driverId||""}><option value="">Not assigned</option>{drivers.map((d:any)=><option key={d.id} value={d.id}>{d.name}</option>)}</select></label><label>Stops<input name="stops" defaultValue={Array.isArray(editing?.stops)?editing.stops.join(", "):editing?.stops||""}/><small>Separate stops with commas, e.g. Town Hall, Main Gate.</small></label></>}<button className="btn primary full">{editing?"Update":"Save"}</button></form></div>}
function RouteSelect({routes,value}:{routes:any[];value?:string}){return <select name="routeId" defaultValue={value||""}><option value="">Not assigned</option>{routes.map(r=><option key={r.id} value={r.id}>{r.name}</option>)}</select>}
