import { offerImplant } from "../gio-operations.js";
import { offer } from "../gio-traits.js";
// Campaign Critical Trauma; retain the upstream export for existing callers.
const resolving = new Set();
export async function rollBattered(actor) {
  if (!game.user.isGM || !actor.isOwner || actor.type !== "character") return ui.notifications.warn("GM only: Critical Trauma.");
  if (actor.system.hitPoints.value > 0) return ui.notifications.warn("Critical Trauma requires 0 HP or less.");
  if (resolving.has(actor.uuid)) return;
  resolving.add(actor.uuid);
  try {
    const fatal = actor.system.hitPoints.value <= -actor.system.hitPoints.max;
    const state = actor.system.traumaState ?? "none";
    if (state === "dead" || (!fatal && state !== "none")) return ui.notifications.warn("Trauma already resolved. Use the campaign controls.");
    let roll = fatal ? null : await new Roll("1d6").evaluate();
    if(roll&&(await offer(actor,"death-defiant","Critical Trauma result: "+roll.total+". Reroll and accept the second result?")||await offerImplant(actor,"emergency-cardiopump","Critical Trauma result: "+roll.total+". Reroll and accept the second result?"))){await roll.toMessage({speaker:ChatMessage.getSpeaker({actor}),flavor:"Critical Trauma — discarded first result"});roll=await new Roll("1d6").evaluate();}
    const result = fatal ? 1 : roll.total;
    const states = ["", "dead", "dying", "injured", "system-failure", "shock", "none"];
    const rounds = [2,5].includes(result) ? (await new Roll("1d4").evaluate()).total : 0;
    const descriptions = ["", "Fatal trauma: death.", "Dying: stabilise within " + rounds + " rounds.", "Unconscious; record a permanent injury.", "Unconscious until medical treatment.", "Incapacitated for " + rounds + " rounds, then 1 HP.", "Second chance: return to 1 HP."];
    const update = {"system.traumaState":states[result], "system.traumaRounds":rounds};
    if (result === 6) update["system.hitPoints.value"] = 1;
    if (result === 3) update["system.injuries"] = [actor.system.injuries, "Permanent injury — GM to describe"].filter(Boolean).join("\n");
    await actor.update(update);
    const flavor = "Critical Trauma: " + (fatal ? "Negative maximum HP reached. " : "") + descriptions[result];
    const speaker = ChatMessage.getSpeaker({actor});
    if (roll) await roll.toMessage({flavor,speaker});
    else await ChatMessage.create({content:flavor,speaker});
  } finally { resolving.delete(actor.uuid); }
}
