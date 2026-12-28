export class ScoringSystem {
  constructor() {
    this.reset();
  }

  reset() {
    this.distancePoints = 0;
    this.coinsCollected = 0;
    this.coinPoints = 0;
    this.stuntCount = 0;
    this.stuntPoints = 0;
    this.collisions = 0;
    this.collisionPenalty = 0;
    this.topSpeedKmh = 0;
    this.liveScore = 0;
  }

  updateDistance(distanceMeters) {
    this.distancePoints = Math.round(distanceMeters * 1.4);
    this._recalcLive();
  }

  addCoin() {
    this.coinsCollected += 1;
    this.coinPoints += 120;
    this._recalcLive();
  }

  addStunt(bonus = 350) {
    this.stuntCount += 1;
    this.stuntPoints += bonus;
    this._recalcLive();
  }

  addCollision(penalty = 110) {
    this.collisions += 1;
    this.collisionPenalty += penalty;
    this._recalcLive();
  }

  updateTopSpeed(kmh) {
    if (kmh > this.topSpeedKmh) this.topSpeedKmh = Math.round(kmh);
  }

  _recalcLive() {
    this.liveScore = Math.max(
      0,
      this.distancePoints + this.coinPoints + this.stuntPoints - this.collisionPenalty
    );
  }

  finalize(phase, { timeRemaining, healthPercent, racePosition = 1 }) {
    const missionBonus = 600 + phase.id * 50;
    const timeBonus = Math.round(Math.max(0, timeRemaining) * 32);
    const cleanBonus = this.collisions === 0 ? 450 : 0;
    const speedBonus = Math.round(this.topSpeedKmh * 2.5);
    const podiumBonus = phase.missionType === 'race'
      ? (racePosition === 1 ? 1000 : racePosition === 2 ? 550 : racePosition === 3 ? 250 : 0)
      : 0;

    const totalScore = Math.max(
      100,
      this.distancePoints +
      this.coinPoints +
      this.stuntPoints +
      missionBonus +
      timeBonus +
      cleanBonus +
      speedBonus +
      podiumBonus -
      this.collisionPenalty
    );

    // Compute 1–3 stars fairly
    let stars = 1;
    if (phase.missionType === 'race') {
      if (racePosition <= 2 && healthPercent > 25) stars = 2;
      if (racePosition === 1 && (healthPercent > 40 || totalScore >= phase.starThresholds.score3)) stars = 3;
    } else {
      if (totalScore >= phase.starThresholds.score2 || (timeRemaining > 10 && healthPercent >= 55)) {
        stars = 2;
      }
      if (
        (totalScore >= phase.starThresholds.score3 && healthPercent >= 45) ||
        (this.collisions <= 1 && timeRemaining >= 12 && healthPercent >= 75)
      ) {
        stars = 3;
      }
    }

    const coinsEarned = phase.rewardBase + this.coinsCollected * 10 + stars * 25;

    const breakdown = [
      { label: 'Distance Covered', value: this.distancePoints, type: 'pos' },
      { label: `Coins (${this.coinsCollected})`, value: this.coinPoints, type: 'pos' },
      { label: 'Mission Bonus', value: missionBonus, type: 'pos' },
      { label: `Time Bonus (${Math.max(0, Math.round(timeRemaining))}s)`, value: timeBonus, type: 'pos' }
    ];
    if (this.stuntPoints > 0) {
      breakdown.push({ label: `Stunt Jumps (${this.stuntCount})`, value: this.stuntPoints, type: 'pos' });
    }
    if (podiumBonus > 0) {
      breakdown.push({ label: `Race Finish (#${racePosition})`, value: podiumBonus, type: 'pos' });
    }
    if (cleanBonus > 0) {
      breakdown.push({ label: 'Clean Drive Bonus', value: cleanBonus, type: 'pos' });
    }
    if (this.collisionPenalty > 0) {
      breakdown.push({ label: `Collisions (${this.collisions})`, value: -this.collisionPenalty, type: 'neg' });
    }

    return {
      totalScore,
      stars,
      coinsEarned,
      breakdown
    };
  }
}
