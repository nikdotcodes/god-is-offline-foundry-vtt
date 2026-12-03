// Native V14 schemas, preserving the legacy template field names and defaults.
export const legacyDefaults = {
  "Actor": {
    "character": {
      "abilities": {
        "agility": {
          "value": 0
        },
        "knowledge": {
          "value": 0
        },
        "presence": {
          "value": 0
        },
        "strength": {
          "value": 0
        },
        "toughness": {
          "value": 0
        }
      },
      "description": "",
      "hitPoints": {
        "max": 1,
        "value": 1
      },
      "appFumbleOn": 1,
      "credits": 0,
      "debt": {
        "amount": 0,
        "to": ""
      },
      "glitches": {
        "min": 0,
        "max": 0,
        "value": 0
      },
      "nanoFumbleOn": 1,
      "level": 1,
      "corruption": 0,
      "injuries": "",
      "traumaState": "none",
      "traumaRounds": 0,
      "shortRestUsed": false
    },
    "npc": {
      "armor": "",
      "attack": "",
      "description": "",
      "hitPoints": {
        "max": 1,
        "value": 1
      },
      "morale": 7,
      "special": ""
    },
    "vehicle": {
      "abilities": {
        "agility": {
          "value": 0
        },
        "knowledge": {
          "value": 0
        },
        "presence": {
          "value": 0
        },
        "strength": {
          "value": 0
        },
        "toughness": {
          "value": 0
        }
      },
      "description": "",
      "hitPoints": {
        "max": 1,
        "value": 1
      },
      "ownerId": null
    }
  },
  "Item": {
    "app": {
      "burned": false,
      "cyberdeckId": null,
      "description": ""
    },
    "armor": {
      "carrySlots": 1,
      "description": "",
      "equipped": false,
      "illegal": false,
      "price": 0,
      "quantity": 1,
      "cybertech": false,
      "tier": {
        "min": 0,
        "max": 1,
        "value": 1
      }
    },
    "class": {
      "actorCreateMacro": "",
      "agility": "3d6",
      "armorTable": "1d3",
      "credits": "2d6*10",
      "debt": "3d6*1000",
      "description": "",
      "glitches": "1d2",
      "hitPoints": "1d8",
      "items": null,
      "knowledge": "3d6",
      "onlyApps": false,
      "onlyCybertech": false,
      "onlyNano": false,
      "presence": "3d6",
      "rolls": null,
      "strength": "3d6",
      "toughness": "3d6",
      "weaponTable": "1d12"
    },
    "cyberdeck": {
      "carrySlots": 1,
      "description": "",
      "equipped": false,
      "illegal": false,
      "price": 0,
      "quantity": 1,
      "createMacro": "",
      "cybertech": false,
      "slotFormula": ""
    },
    "equipment": {
      "carrySlots": 1,
      "description": "",
      "equipped": false,
      "illegal": false,
      "price": 0,
      "quantity": 1,
      "cybertech": false
    },
    "feat": {
      "description": "",
      "rollMacro": "",
      "rollLabel": ""
    },
    "infestation": {
      "description": "",
      "nanoId": null,
      "triggered": ""
    },
    "nanoPower": {
      "description": ""
    },
    "weapon": {
      "carrySlots": 1,
      "description": "",
      "equipped": false,
      "illegal": false,
      "price": 0,
      "quantity": 1,
      "autofire": false,
      "critMultiplier": 2,
      "critOn": 20,
      "cybertech": false,
      "damage": "1d2",
      "fumbleOn": 1,
      "sound": "",
      "special": "",
      "targets": 1,
      "usesAmmo": false,
      "vehicleDamage": "1d2",
      "weaponType": "ranged"
    }
  }
};
const F=()=>foundry.data.fields;
const constraints={
 "Actor.character.level":{integer:true,min:1,max:6},
 "Actor.character.corruption":{integer:true,min:0,max:6},
 "Actor.character.traumaRounds":{integer:true,min:0},
 "Actor.character.traumaState":{choices:["none","dead","dying","injured","system-failure","shock","stable"]},
};
function makeField(value,path){
 const f=F(),options={required:true,nullable:value===null,initial:value,...constraints[path]};
 const key=path.split(".").at(-1);
 if(value===null)return new f.StringField(options);
 if(typeof value==="boolean")return new f.BooleanField(options);
 if(typeof value==="number")return new f.NumberField(options);
 if(typeof value==="string")return ["description","special"].includes(key)?new f.HTMLField(options):new f.StringField({...options,blank:true});
 if(value&&typeof value==="object"&&!Array.isArray(value))return new f.SchemaField(Object.fromEntries(Object.entries(value).map(([k,v])=>[k,makeField(v,path+"."+k)])));
 throw Error("Unsupported schema field: "+path);
}
export function makeModels(){
 const models={Actor:{},Item:{}};
 for(const kind of Object.keys(legacyDefaults))for(const [type,defaults] of Object.entries(legacyDefaults[kind])){
  models[kind][type]=class extends foundry.abstract.TypeDataModel{
   static defineSchema(){return Object.fromEntries(Object.entries(defaults).map(([key,value])=>[key,makeField(value,kind+"."+type+"."+key)]));}
  };
 }
 return models;
}
export function registerGIODataModels(){
 const models=makeModels();
 Object.assign(CONFIG.Actor.dataModels,models.Actor);
 Object.assign(CONFIG.Item.dataModels,models.Item);
}
