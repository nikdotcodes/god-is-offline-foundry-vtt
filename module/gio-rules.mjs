export function succeeds(natural,total,dr){return natural===20||(natural!==1&&total>=Number(dr));}
export function unarmouredSoak(armor,plating){return !armor&&plating?"1d2":"";}
export function recoveryUpdate(system,amount){
 if(!["none","stable"].includes(system.traumaState??"none"))return null;
 const hp=Math.min(system.hitPoints.max,system.hitPoints.value+amount);
 const update={"system.hitPoints.value":hp};
 if(hp>0&&system.traumaState==="stable"){update["system.traumaState"]="none";update["system.traumaRounds"]=0;}
 return update;
}
export function corruptionUpdate(before,delta){
 if(!Number.isInteger(before)||before<0||before>6||!Number.isInteger(delta))throw Error("Invalid Corruption change.");
 if(before+delta>6)throw Error("Insufficient Corruption capacity. Resolve the Threshold first.");
 return Math.max(0,before+delta);
}
export function traumaTick(system){
 if(!["dying","shock"].includes(system.traumaState))return null;
 const rounds=Math.max(0,system.traumaRounds-1),update={"system.traumaRounds":rounds};
 if(!rounds){update["system.traumaState"]=system.traumaState==="dying"?"dead":"none";if(system.traumaState==="shock")update["system.hitPoints.value"]=1;}
 return update;
}
