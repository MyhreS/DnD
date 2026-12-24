import {getFirestore} from "firebase-admin/firestore";
import {HttpsError,onCall} from "firebase-functions/v2/https";
import {recordId} from "./sessionRoster";

// Only an explicitly shared snapshot may cross the table boundary.
// A self-edited inventory is never authority to query the GM catalogue.
export const gearCard=onCall({region:"europe-west1",maxInstances:5},async request=>{
  const uid=request.auth?.uid;
  if(!recordId(uid)||request.auth?.token.email_verified!==true)throw new HttpsError("unauthenticated","Sign in first.");
  const {member,slot,action,text,image,characterId}=request.data??{};
  if(typeof member!=="string"||member.split(".").length!==3||!member.split(".").every(recordId)
    ||!recordId(characterId)||typeof slot!=="string"||!/^[A-Za-z0-9_!~*'().%\-]{1,900}$/.test(slot)
    ||!["read","remove","share"].includes(action))throw new HttpsError("invalid-argument","Invalid card.");
  const db=getFirestore();
  const ref=db.collection("campaignMembers").doc(member);
  return db.runTransaction(async tx=>{
    const seat=(await tx.get(ref)).data();
    if(!seat||seat.characterId!==characterId||!Number.isFinite(seat.joinedAt)
      ||(action==="read"?seat.uid:seat.dmUid)!==uid)throw new HttpsError("permission-denied","Unavailable.");
    const card=ref.collection("gearCards").doc("slot-"+slot);
    if(action==="read"){
      const data=(await tx.get(card)).data();
      if(!data||data.joinedAt!==seat.joinedAt||data.characterId!==characterId)return null;
      return {text:data.text,image:data.image};
    }
    if(action==="remove")tx.delete(card);
    else {
      if(typeof text!=="string"||text.length>40000||typeof image!=="string"||image.length>850000||
        (image&&!/^data:image\/(?:jpeg|webp);base64,[A-Za-z0-9+/]+=*$/.test(image)))
        throw new HttpsError("invalid-argument","Invalid preview.");
      tx.set(card,{characterId,joinedAt:seat.joinedAt,text,image});
    }
    return null;
  });
});
