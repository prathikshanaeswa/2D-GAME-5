export const ENEMY_TYPE_CONFIG = Object.freeze({
  walker: Object.freeze({
    health: 2,
    speedMultiplier: 1,
    detectionRange: 240,
    attackRange: 54,
    attackCooldown: 1.15,
    attackWindup: 0,
    movementPattern: "patrol",
  }),
  fast: Object.freeze({
    health: 1,
    speedMultiplier: 1.55,
    detectionRange: 250,
    attackRange: 50,
    attackCooldown: 0.95,
    attackWindup: 0.12,
    movementPattern: "burst",
  }),
  heavy: Object.freeze({
    health: 4,
    speedMultiplier: 0.62,
    detectionRange: 220,
    attackRange: 62,
    attackCooldown: 2.3,
    attackWindup: 0.62,
    movementPattern: "heavy",
  }),
  flyer: Object.freeze({
    health: 2,
    speedMultiplier: 1,
    detectionRange: 240,
    attackRange: 54,
    attackCooldown: 1.15,
    attackWindup: 0,
    movementPattern: "fly",
  }),
});

export const LEVEL_DIFFICULTY = Object.freeze([
  Object.freeze({
    levelId: 1,
    tier: "Beginner",
    speedMultiplier: 1,
    detectionMultiplier: 0.9,
    attackCooldownMultiplier: 1.12,
    healthBonus: 0,
  }),
  Object.freeze({
    levelId: 2,
    tier: "Beginner",
    speedMultiplier: 1.02,
    detectionMultiplier: 0.94,
    attackCooldownMultiplier: 1.08,
    healthBonus: 0,
  }),
  Object.freeze({
    levelId: 3,
    tier: "Easy to Medium",
    speedMultiplier: 1.05,
    detectionMultiplier: 0.98,
    attackCooldownMultiplier: 1.05,
    healthBonus: 0,
  }),
  Object.freeze({
    levelId: 4,
    tier: "Easy to Medium",
    speedMultiplier: 1.08,
    detectionMultiplier: 1.01,
    attackCooldownMultiplier: 1.02,
    healthBonus: 0,
  }),
  Object.freeze({
    levelId: 5,
    tier: "Medium",
    speedMultiplier: 1.11,
    detectionMultiplier: 1.04,
    attackCooldownMultiplier: 1,
    healthBonus: 0,
  }),
  Object.freeze({
    levelId: 6,
    tier: "Medium",
    speedMultiplier: 1.14,
    detectionMultiplier: 1.07,
    attackCooldownMultiplier: 0.98,
    healthBonus: 0,
  }),
  Object.freeze({
    levelId: 7,
    tier: "Hard",
    speedMultiplier: 1.17,
    detectionMultiplier: 1.1,
    attackCooldownMultiplier: 0.96,
    healthBonus: 0,
  }),
  Object.freeze({
    levelId: 8,
    tier: "Hard",
    speedMultiplier: 1.2,
    detectionMultiplier: 1.13,
    attackCooldownMultiplier: 0.94,
    healthBonus: 0,
  }),
  Object.freeze({
    levelId: 9,
    tier: "Advanced",
    speedMultiplier: 1.23,
    detectionMultiplier: 1.16,
    attackCooldownMultiplier: 0.92,
    healthBonus: 0.5,
  }),
  Object.freeze({
    levelId: 10,
    tier: "Advanced",
    speedMultiplier: 1.26,
    detectionMultiplier: 1.19,
    attackCooldownMultiplier: 0.9,
    healthBonus: 1,
  }),
]);

export function getEnemyTypeConfig(type) {
  const config = ENEMY_TYPE_CONFIG[type];
  if (!config) {
    throw new RangeError(`Unknown enemy type: ${type}`);
  }
  return config;
}

export function getLevelDifficulty(levelId) {
  return LEVEL_DIFFICULTY.find((difficulty) => difficulty.levelId === levelId)
    ?? LEVEL_DIFFICULTY[0];
}
