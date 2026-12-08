import type pg from 'pg';
import {PHYSICAL_ACTIONS,type ActivityAction} from '@the-pall/game-core';
import {HOME_ID, type State} from './shared-home-state.js';
import {readCharacterCondition,restoreLegacyRestCondition} from './character-condition-store.js';
import {physicallyAtHome} from './character-location.js';

/** Definitions own the rules of an activity. The engine owns time and persistence.
 * All hooks execute inside the caller's character-locked transaction. */
export type ActivityDefinition = Readonly<{
  label: string;
  location: string;
  blockedActions: readonly ActivityAction[];
  completionNotice: {title:string;message:string};
  durationSeconds: number;
  prepare(db: pg.PoolClient, characterId: string): Promise<void>;
  complete(db: pg.PoolClient, characterId: string, at:Date): Promise<void>;
}>;

async function savedHome(db: pg.PoolClient, id: string): Promise<State> {
  const result = await db.query<{state: State}>(
    'SELECT state FROM player_character_tutorial_home WHERE character_id=$1 FOR UPDATE', [id]);
  const state = result.rows[0]?.state;
  if (!state || state.phase !== 'COMPLETE' || state.homeId !== HOME_ID)
    throw Error('activity_home_not_ready');
  return state;
}

/** Increment only the existing Home command revision. Historical condition is immutable. */
export async function advanceHomeActivityRevision(db:pg.PoolClient,id:string){
  const state=await savedHome(db,id);
  const next={...state,revision:state.revision+1};
  await db.query('UPDATE player_character_tutorial_home SET revision=$2,state=$3::jsonb,updated_at=NOW() WHERE character_id=$1',
    [id,next.revision,JSON.stringify(next)]);
  return next.revision;
}

export const ACTIVITIES: Readonly<Record<string, ActivityDefinition>> = {
  'home.rest': {
    label: 'Resting',
    location: 'Home',
    blockedActions: PHYSICAL_ACTIONS,
    completionNotice: {title:'Rest complete',message:'You have finished resting. Stamina and Composure have been restored.'},
    durationSeconds: 30, // Provisional first Free Play activity duration.
    async prepare(db, id) {
      await savedHome(db, id);
      await readCharacterCondition(db,id);
      if (!await physicallyAtHome(db, id)) throw Error('not_at_home');
    },
    async complete(db, id, at) {
      const state=await savedHome(db,id);
      await restoreLegacyRestCondition(db,id,at);
      // Preserve the Home command revision, not a second condition owner.
      const next={...state,revision:state.revision+1};
      await db.query(
        'UPDATE player_character_tutorial_home SET revision=$2,state=$3::jsonb,updated_at=NOW() WHERE character_id=$1',
        [id,next.revision,JSON.stringify(next)]);
    }
  }
};

export function activityDefinition(key: string): ActivityDefinition {
  if (!Object.prototype.hasOwnProperty.call(ACTIVITIES, key)) throw Error('unknown_activity');
  return ACTIVITIES[key];
}
