import type CharacterCreature from './character-creature';
import type NpcCreature from './npc-creature';

/** Either a character creature or an NPC creature participating in a challenge. */

type ChallengeCreature = CharacterCreature | NpcCreature;
export type { ChallengeCreature as default };
