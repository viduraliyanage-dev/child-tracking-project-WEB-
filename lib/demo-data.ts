import { Driver, Route, Student } from "./types";
export const students:Student[]=[
 {id:"LR-2401",name:"Ayaan Perera",age:4,className:"Sunflower",parentName:"Dinuka Perera",parentEmail:"parent@littleroutes.lk",phone:"077 234 5678",address:"42, Lake Road, Nugegoda",driverId:"DRV-01",routeId:"RT-01",status:"boarded"},
 {id:"LR-2402",name:"Sewmini Fernando",age:5,className:"Rainbow",parentName:"Malini Fernando",parentEmail:"malini@example.com",phone:"071 225 8890",address:"15, Green Park, Colombo",driverId:"DRV-01",routeId:"RT-01",status:"boarded"},
 {id:"LR-2403",name:"Minuli Abeysekara",age:4,className:"Sunflower",parentName:"Kasun Abeysekara",parentEmail:"kasun@example.com",phone:"075 441 2211",address:"8, School Lane",driverId:"DRV-01",routeId:"RT-01",status:"waiting"}
];
export const drivers:Driver[]=[{id:"DRV-01",name:"Kumara Silva",phone:"077 555 0192",license:"B1234567",vehicle:"WP-AB 1234",routeId:"RT-01",status:"active"},{id:"DRV-02",name:"Nimal Jayasinghe",phone:"071 909 2233",license:"B7654321",vehicle:"WP-CA 8841",routeId:"RT-02",status:"active"}];
export const routes:Route[]=[{id:"RT-01",name:"Morning Garden Route",start:"Nugegoda Home Area",destination:"Ilama Preschool",driverId:"DRV-01",stops:["Lake Road","Green Park","School Lane"]},{id:"RT-02",name:"Morning City Route",start:"Colombo 05",destination:"Ilama Preschool",driverId:"DRV-02",stops:["Park Road","Havelock Town"]}];
