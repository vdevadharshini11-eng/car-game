export function checkCollisions({
  playerX,
  playerY,
  playerZ,
  playerD,
  playerRoadY,
  playerHalfW = 1.0,
  playerHalfL = 2.2,
  entities,
  onCoin,
  onRamp,
  onObstacleHit,
  onVehicleHit
}) {
  // 1. Coins
  for (const c of entities.coins) {
    if (c.collected) continue;
    const dx = playerX - c.mesh.position.x;
    const dy = (playerY + 0.9) - c.mesh.position.y;
    const dz = playerZ - c.mesh.position.z;
    if (dx * dx + dz * dz < (c.radius + 1.1) * (c.radius + 1.1) && Math.abs(dy) < 2.6) {
      c.collected = true;
      c.mesh.visible = false;
      onCoin(c);
    }
  }

  // 2. Stunt Ramps
  for (const r of entities.ramps) {
    if (r.triggered) continue;
    const dx = Math.abs(playerX - r.group.position.x);
    const dz = Math.abs(playerZ - r.group.position.z);
    if (dx < r.width * 0.55 + playerHalfW * 0.5 && dz < r.length * 0.45 && (playerY - playerRoadY) < 1.5) {
      r.triggered = true;
      onRamp(r);
    }
  }

  // Skip ground obstacles/traffic if flying high off a stunt ramp
  const airborneClear = (playerY - playerRoadY) > 2.2;
  if (airborneClear) return;

  // 3. Road Obstacles
  for (const obs of entities.obstacles) {
    if (obs.hitCooldown > 0) continue;
    const dx = Math.abs(playerX - obs.group.position.x);
    const dz = Math.abs(playerZ - obs.group.position.z);
    if (dx < obs.width * 0.5 + playerHalfW - 0.12 && dz < obs.length * 0.5 + playerHalfL - 0.3) {
      obs.hitCooldown = 1.1;
      onObstacleHit(obs);
    }
  }

  // 4. Traffic Vehicles
  for (const t of entities.traffic) {
    if (t.hitCooldown > 0) continue;
    const dx = Math.abs(playerX - t.group.position.x);
    const dz = Math.abs(playerZ - t.group.position.z);
    if (dx < t.width * 0.5 + playerHalfW - 0.1 && dz < t.length * 0.5 + playerHalfL - 0.35) {
      t.hitCooldown = 1.0;
      onVehicleHit(t, 'traffic', 20);
    }
  }

  // 5. Police Cars
  for (const p of entities.police) {
    if (p.hitCooldown > 0) continue;
    const dx = Math.abs(playerX - p.group.position.x);
    const dz = Math.abs(playerZ - p.group.position.z);
    if (dx < p.width * 0.5 + playerHalfW - 0.08 && dz < p.length * 0.5 + playerHalfL - 0.25) {
      p.hitCooldown = 1.2;
      onVehicleHit(p, 'police', 24);
    }
  }

  // 6. AI Opponents (gentle bump)
  for (const a of entities.aiRacers) {
    if (a.hitCooldown > 0) continue;
    const dx = Math.abs(playerX - a.root.position.x);
    const dz = Math.abs(playerZ - a.root.position.z);
    if (dx < 1.9 && dz < 4.0) {
      a.hitCooldown = 0.8;
      onVehicleHit(a, 'ai', 8);
    }
  }
}
