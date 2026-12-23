// The act sets the tests run over: a new src/acts_*.js file adds its line here.
import { KITCHEN_ACTS } from '../src/acts_kitchen.js';
import { TABLE_ACTS } from '../src/acts_table.js';
import { DUTY_ACTS } from '../src/acts_duty.js';
export const all = [...KITCHEN_ACTS, ...TABLE_ACTS, ...DUTY_ACTS];
