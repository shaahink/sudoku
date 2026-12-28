/**
 * SKELETON. One fixed puzzle, so there is a game to play before the bank and
 * the picker exist. It is the first rating-3.0 puzzle of the public bank,
 * never a grid from the reference app (D7).
 */

import type { Action } from "../generated/Action";

export const FIXED_PUZZLE: Action = {
  type: "newGame",
  level: "master",
  puzzleId: "00011fedd787",
  givens: "000050000000206000064000390045000810000020000000107000053000980090804060100030004",
  solution: "921453678378296145564781392245369817617528439839147256453672981792814563186935724",
  mistakesOn: false,
  hintsOn: false,
};
