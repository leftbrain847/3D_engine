// The act sets the tests run over: a new src/acts_*.js file adds its line here.
import { KITCHEN_ACTS } from '../src/acts_kitchen.js';
import { TABLE_ACTS } from '../src/acts_table.js';
import { DUTY_ACTS } from '../src/acts_duty.js';
import { CLIMB_ACTS } from '../src/acts_climb.js';
import { EVERYDAY_ACTS } from '../src/acts_everyday.js';
import { RIDE_ACTS } from '../src/acts_ride.js';
import { STEP_ACTS } from '../src/acts_step.js';
import { PAIR_ACTS } from '../src/acts_pair.js';
export const all = [...KITCHEN_ACTS, ...TABLE_ACTS, ...DUTY_ACTS, ...CLIMB_ACTS, ...EVERYDAY_ACTS, ...RIDE_ACTS, ...STEP_ACTS, ...PAIR_ACTS];
