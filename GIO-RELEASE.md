# GOD_IS_OFFLINE 1.0.0-rc.1
Release candidate for Foundry VTT 14; not a production certification. Latest live-tested baseline is 0.2.0 (16/16 user checks).
## Install
Download the successful RC workflow artifact from GitHub Actions, not the source archive. Stop Foundry, back up the entire world and existing system folder, extract the artifact, replace Data/systems/god-is-offline with its god-is-offline directory. Do not merge folders. Never install over cy-borg. Start Foundry and use a copied test world first. Check the system manifest version. GM opens Campaign Manager via Actors.
Install player journals and catalogues. Import private GM adventure JSON, player and private journal images, then scene JSON. Private files are supplied separately, not in this public repository. Review map access and activate scenes deliberately. Save campaign edits before other manager actions.
## Acceptance checklist
- Launch, existing data, character generator, NPC/vehicle, five core packs, restart persistence.
- Milestones 2–6, +D4 HP, ability cap, trait choices, duplicate/cancel, all trait effects and usage resets.
- Conventional implant purchase, removal, insufficient funds, armour nonstacking, rerolls and session/mission resets.
- Restricted implant install, healing, cap, voluntary bargains, threshold agency, event history.
- Natural dice, defence, damage display, manual HP, trauma outcomes, stabilisation, recovery, optional round automation.
- All sheet tabs, resizing, owner versus observer actions, native item drag and drop.
- Private manager state, contract publication excludes notes, objectives, clocks, session archive and crew resets.
- Import scenes twice, inspect map boundaries, doors, lights, tokens, pins and visibility; reveal only intended handouts.
- Broadcast consent/preview, client ambience toggle, no action replacement.
- Two clients (GM and player): verify document access, roll prompts, concurrent use and restart.
## Known limitations
No live Foundry tests since 0.2.0. Automated tests are rule/schema/static checks, not UI or network integration. Unique forbidden implants and narrative powers require GM adjudication; damage is manually applied. Automatic trauma defaults off. Local usage guards are not distributed locks. Scene backgrounds are schematic and must be inspected; asset URLs are not private storage. No automated scene transitions or custom login screen. Private campaign data must never be committed. Inherited assets/licences require redistribution review before public release.
## Rollback
Restore both the backed-up world and previous system directory; do not rely on a downgrade of a migrated world. Tested branch backup/tested-v0.2.0 remains available.
