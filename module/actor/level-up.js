import { selectTrait } from "../gio-traits.js";
// GOD_IS_OFFLINE milestone advancement. The GM authorises each milestone.
export async function rollLevelUp(actor) {
  if (!game.user.isGM || !actor.isOwner || actor.type !== "character") {
    return ui.notifications.warn("Only the GM can advance a character.");
  }
  const level = Number(actor.system.level ?? 1);
  if (!Number.isInteger(level) || level < 1 || level >= 6) {
    return ui.notifications.warn("Character level must be 1–5 to advance.");
  }
  if (actor.system.hitPoints.value <= 0) {
    return ui.notifications.warn("Resolve Critical Trauma before advancing.");
  }
  const next = level + 1;
  const abilities = ["agility", "knowledge", "presence", "strength", "toughness"];
  const eligible = abilities.filter(a => actor.system.abilities[a].value < 4);
  const improve = next % 2 === 0 && eligible.length > 0;
  const choice = await new Promise(resolve => {
    new Dialog({
      title: "Milestone — Level " + next,
      content: improve
        ? '<p>Choose an ability to improve by +1.</p><select name="ability">' +
          eligible.map(a => '<option value="' + a + '">' + a + '</option>').join("") + "</select>"
        : "<p>Gain 1d4 maximum HP." + (next % 2 ? " Choose a permanent trait separately." : " All abilities have reached their advancement cap.") + "</p>",
      buttons: {
        cancel: { label: "Cancel", callback: () => resolve(null) },
        advance: { label: "Advance", callback: html => resolve(improve ? html.find('[name="ability"]').val() : "") }
      },
      default: "cancel",
      close: () => resolve(null)
    }).render(true);
  });
  if (choice === null || Number(actor.system.level ?? 1) !== level) return;
  if (improve && (!eligible.includes(choice) || actor.system.abilities[choice].value >= 4)) return;
  const roll = await new Roll("1d4").evaluate();
  const gain = roll.total + (choice === "toughness" ? 1 : 0);
  const update = {
    "system.level": next,
    "system.hitPoints.max": actor.system.hitPoints.max + gain,
    "system.hitPoints.value": Math.min(actor.system.hitPoints.max + gain, actor.system.hitPoints.value + gain)
  };
  if (improve) update["system.abilities." + choice + ".value"] = actor.system.abilities[choice].value + 1;
  await actor.update(update);
  if (next === 3 || next === 5) await selectTrait(actor);
  await roll.toMessage({
    speaker: ChatMessage.getSpeaker({ actor }),
    flavor: "Level " + next + " — +" + gain + " HP" + (improve ? ", +1 " + choice : "") +
      (next % 2 ? ". Trait slot unlocked; unfilled slots can be selected in GIO." : "")
  });
}
