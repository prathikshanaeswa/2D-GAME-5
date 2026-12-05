import { COLLECTIBLE_SCORES } from "../config.js";

const COLLECTIBLE_LAYOUT = Object.freeze([
  { id: "coin-1", type: "coin", x: 132, y: 356 },
  { id: "coin-2", type: "coin", x: 282, y: 296 },
  { id: "gem-1", type: "gem", x: 450, y: 356 },
  { id: "coin-3", type: "coin", x: 620, y: 296 },
  { id: "bonus-1", type: "bonus", x: 808, y: 356 },
  { id: "coin-4", type: "coin", x: 1040, y: 356 },
  { id: "gem-2", type: "gem", x: 1238, y: 296 },
  { id: "coin-5", type: "coin", x: 1410, y: 356 },
  { id: "gem-3", type: "gem", x: 1574, y: 296 },
  { id: "bonus-2", type: "bonus", x: 1762, y: 356 },
]);

export function createCollectibleSystem(scoreManager) {
  let layout = COLLECTIBLE_LAYOUT;
  let collectibles = layout.map((item) => ({
    ...item,
    collected: false,
  }));
  const effects = [];

  let audioContext = null;

  function playCollectionSound(type) {
    try {
      const AudioContextClass =
        window.AudioContext || window.webkitAudioContext;
      if (!AudioContextClass) {
        return;
      }

      audioContext ||= new AudioContextClass();
      if (audioContext.state === "suspended") {
        audioContext.resume();
      }

      const oscillator = audioContext.createOscillator();
      const gain = audioContext.createGain();
      oscillator.type = "sine";
      oscillator.frequency.setValueAtTime(
        type === "bonus" ? 880 : type === "gem" ? 660 : 440,
        audioContext.currentTime,
      );
      gain.gain.setValueAtTime(0.08, audioContext.currentTime);
      gain.gain.exponentialRampToValueAtTime(
        0.001,
        audioContext.currentTime + 0.12,
      );
      oscillator.connect(gain);
      gain.connect(audioContext.destination);
      oscillator.start();
      oscillator.stop(audioContext.currentTime + 0.12);
    } catch {
      // Audio is optional; gameplay remains unaffected.
    }
  }

  function overlapsPlayer(player, item) {
    const radius = item.type === "coin" ? 12 : 14;
    return (
      player.x < item.x + radius &&
      player.x + player.width > item.x - radius &&
      player.y < item.y + radius &&
      player.y + player.height > item.y - radius
    );
  }

  function reset() {
    for (const item of collectibles) {
      item.collected = false;
    }
    effects.length = 0;
  }

  function configureLevel(level) {
    layout = level.collectibles;
    collectibles = layout.map((item) => ({
      ...item,
      collected: false,
    }));
    effects.length = 0;
  }

  function update(deltaSeconds, player, elapsedSeconds) {
    for (const item of collectibles) {
      if (item.collected || !overlapsPlayer(player, item)) {
        continue;
      }

      item.collected = true;
      scoreManager.collect(item.type);
      effects.push({
        x: item.x,
        y: item.y,
        points: COLLECTIBLE_SCORES[item.type],
        age: 0,
        type: item.type,
      });
      playCollectionSound(item.type);
    }

    for (let index = effects.length - 1; index >= 0; index -= 1) {
      effects[index].age += deltaSeconds;
      if (effects[index].age >= 0.65) {
        effects.splice(index, 1);
      }
    }

    return elapsedSeconds;
  }

  function draw(context, elapsedSeconds) {
    for (const item of collectibles) {
      if (item.collected) {
        continue;
      }

      const floatOffset = Math.sin(elapsedSeconds * 3 + item.x * 0.02) * 5;
      const y = item.y + floatOffset;

      context.save();
      context.translate(item.x, y);

      if (item.type === "coin") {
        context.fillStyle = "#f2c35b";
        context.strokeStyle = "#ffe29a";
        context.lineWidth = 2;
        context.beginPath();
        context.ellipse(0, 0, 9 * (0.7 + Math.abs(Math.sin(elapsedSeconds * 4 + item.x)) * 0.3), 12, 0, 0, Math.PI * 2);
        context.fill();
        context.stroke();
        context.fillStyle = "#9d702d";
        context.fillRect(-2, -7, 4, 14);
      } else {
        const isBonus = item.type === "bonus";
        context.rotate(elapsedSeconds * 1.8 + item.x * 0.01);
        context.fillStyle = isBonus ? "#b783d8" : "#67aebd";
        context.strokeStyle = isBonus ? "#dcb7ef" : "#a4dce4";
        context.lineWidth = 2;
        context.beginPath();
        context.moveTo(0, -14);
        context.lineTo(12, 0);
        context.lineTo(0, 14);
        context.lineTo(-12, 0);
        context.closePath();
        context.fill();
        context.stroke();
        context.fillStyle = "rgb(255 255 255 / 45%)";
        context.beginPath();
        context.moveTo(-2, -9);
        context.lineTo(5, -2);
        context.lineTo(-2, 3);
        context.closePath();
        context.fill();
      }

      context.restore();
    }

    for (const effect of effects) {
      const rise = effect.age * 48;
      context.save();
      context.globalAlpha = Math.max(0, 1 - effect.age / 0.65);
      context.fillStyle = "#ffe29a";
      context.font = "700 16px Segoe UI, sans-serif";
      context.textAlign = "center";
      context.fillText(`+${effect.points}`, effect.x, effect.y - rise);

      context.strokeStyle = "rgb(255 226 154 / 80%)";
      context.lineWidth = 1;
      for (let angle = 0; angle < Math.PI * 2; angle += Math.PI / 3) {
        const distance = 12 + effect.age * 32;
        const sparkX = effect.x + Math.cos(angle) * distance;
        const sparkY = effect.y - rise + Math.sin(angle) * distance;
        context.beginPath();
        context.moveTo(sparkX - 2, sparkY);
        context.lineTo(sparkX + 2, sparkY);
        context.moveTo(sparkX, sparkY - 2);
        context.lineTo(sparkX, sparkY + 2);
        context.stroke();
      }
      context.restore();
    }
  }

  return {
    reset,
    configureLevel,
    update,
    draw,
  };
}
