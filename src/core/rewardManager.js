export function createRewardManager(progressManager, scoreManager) {
  return {
    awardOnce(rewardId, points) {
      if (!progressManager.claimReward(rewardId, points)) {
        return {
          awarded: false,
          points: 0,
          totalRewardPoints: progressManager.state.totalRewardPoints,
        };
      }

      scoreManager.addPoints(points);
      return {
        awarded: true,
        points,
        totalRewardPoints: progressManager.state.totalRewardPoints,
      };
    },
  };
}
