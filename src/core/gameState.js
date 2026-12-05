import { GAME_STATES } from "../config.js";

const VALID_STATES = new Set(Object.values(GAME_STATES));

export function createGameState(initialState = GAME_STATES.TITLE) {
  if (!VALID_STATES.has(initialState)) {
    throw new Error(`Unknown initial game state: ${initialState}`);
  }

  let currentState = initialState;
  const listeners = new Set();

  return {
    get() {
      return currentState;
    },

    transition(nextState) {
      if (!VALID_STATES.has(nextState)) {
        throw new Error(`Unknown game state: ${nextState}`);
      }

      if (nextState === currentState) {
        return;
      }

      const previousState = currentState;
      currentState = nextState;

      for (const listener of listeners) {
        listener(currentState, previousState);
      }
    },

    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  };
}
