(() => {
  "use strict";

  const stage = document.getElementById("game-stage");
  const canvas = document.getElementById("game-canvas");
  const ctx = canvas.getContext("2d");
  const statusLabel = document.getElementById("status-label");
  const startScreen = document.getElementById("start-screen");
  const raceMessage = document.getElementById("race-message");
  const gameOverPanel = document.getElementById("game-over-panel");
  const pauseChip = document.getElementById("pause-chip");
  const laneSlots = [...document.querySelectorAll(".lane-slot")];
  const keys = new Set();
  const heldButtons = new Set();
  const palette = {
    traffic: ["#3296dc", "#f0a244", "#45a982", "#ad65d1", "#e7e4d8", "#53667a", "#d35445"]
  };
  const carOptions = {
    "crimson-bolt": { name: "Crimson Bolt", color: "#e83e4c" },
    "arctic-gt": { name: "Arctic GT", color: "#3296dc" },
    "sunset-racer": { name: "Sunset Racer", color: "#f0a244" },
    "violet-flash": { name: "Violet Flash", color: "#ad65d1" }
  };
  const playerNameKey = "neonRunPlayerName";
  const playerCarKey = "neonRunPlayerCar";

  const ui = {
    speed: document.getElementById("speed-value"),
    meter: document.getElementById("speed-meter"),
    distance: document.getElementById("distance-value"),
    score: document.getElementById("score-value"),
    best: document.getElementById("best-value"),
    bestMini: document.getElementById("best-mini"),
    mode: document.getElementById("mode-label"),
    autoState: document.getElementById("auto-state"),
    finalScore: document.getElementById("final-score"),
    pauseIcon: document.getElementById("pause-icon"),
    pauseLabel: document.getElementById("pause-label"),
    themeIcon: document.getElementById("theme-icon"),
    themeLabel: document.getElementById("theme-label"),
    viewLabel: document.getElementById("view-label"),
    playerWelcome: document.getElementById("player-welcome"),
    selectedCarLabel: document.getElementById("selected-car-label"),
    gameOverMessage: document.getElementById("game-over-message")
  };

  const lane = { current: 1, x: 0 };
  const player = { x: 0, y: 0, width: 35, height: 66, tilt: 0 };
  const traffic = [];
  const buildings = [];
  const maxSpeed = 280;
  const highScoreKey = "neonRunHighScore";

  let width = 0;
  let height = 0;
  let pixelRatio = 1;
  let roadWidth = 0;
  let laneWidth = 0;
  let gameState = "ready";
  let speed = 0;
  let distance = 0;
  let score = 0;
  let bestScore = Number(localStorage.getItem(highScoreKey) || 0);
  let autoMode = false;
  let nightMode = false;
  let frontView = false;
  let cameraAngle = 0;
  let targetCameraAngle = 0;
  let playerName = localStorage.getItem(playerNameKey) || "";
  const savedCarId = localStorage.getItem(playerCarKey);
  let selectedCar = Object.prototype.hasOwnProperty.call(carOptions, savedCarId)
    ? carOptions[savedCarId]
    : carOptions["crimson-bolt"];
  let spawnTimer = 0;
  let stripeOffset = 0;
  let sceneryOffset = 0;
  let countdown = 0;
  let countdownTimer = 0;
  let goMessageTimer = 0;
  let autoThinkTimer = 0;
  let lastTime = 0;

  function resize() {
    const rect = stage.getBoundingClientRect();
    width = rect.width;
    height = rect.height;
    pixelRatio = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(width * pixelRatio);
    canvas.height = Math.round(height * pixelRatio);
    canvas.style.width = `${width}px`;
    canvas.style.height = `${height}px`;
    ctx.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);
    roadWidth = Math.min(width * 0.62, 560);
    laneWidth = roadWidth / 3;
    player.width = Math.max(29, Math.min(42, laneWidth * 0.34));
    player.height = player.width * 1.8;
    player.y = height * 0.72;
    lane.x = laneCenter(lane.current);
    player.x = lane.x;
  }

  function laneCenter(index) {
    return width / 2 - roadWidth / 2 + laneWidth * (index + 0.5);
  }

  function drawBackground() {
    ctx.fillStyle = nightMode ? "#111c25" : "#596b5f";
    ctx.fillRect(0, 0, width, height);

    const sideW = (width - roadWidth) / 2;
    const leftX = (width - roadWidth) / 2;
    const rightX = leftX + roadWidth;
    ctx.fillStyle = nightMode ? "#182631" : "#6e806e";
    ctx.fillRect(0, 0, leftX, height);
    ctx.fillRect(rightX, 0, sideW, height);

    ctx.fillStyle = nightMode ? "#20252d" : "#393e43";
    ctx.fillRect(leftX, 0, roadWidth, height);

    ctx.fillStyle = nightMode ? "#44474a" : "#8b8b82";
    ctx.fillRect(leftX, 0, 5, height);
    ctx.fillRect(rightX - 5, 0, 5, height);

    ctx.fillStyle = nightMode ? "rgba(255,215,132,.34)" : "rgba(255,250,226,.84)";
    ctx.fillRect(leftX + 7, 0, 2, height);
    ctx.fillRect(rightX - 9, 0, 2, height);

    const dashHeight = Math.max(24, height * 0.065);
    const gap = dashHeight * 0.85;
    ctx.fillStyle = nightMode ? "#b9a96f" : "#e4e0ce";
    for (let divider = 1; divider < 3; divider++) {
      const x = leftX + laneWidth * divider;
      for (let y = -dashHeight + stripeOffset; y < height; y += dashHeight + gap) {
        ctx.fillRect(x - 1.5, y, 3, dashHeight);
      }
    }

    drawRoadside(sideW, leftX, rightX);
  }

  function drawRoadside(sideW, leftX, rightX) {
    const itemGap = 118;
    const count = Math.ceil(height / itemGap) + 2;
    for (let i = 0; i < count; i++) {
      const y = ((i * itemGap + sceneryOffset) % (height + itemGap)) - itemGap / 2;
      const seed = i * 19;
      const buildingHeight = 42 + (seed % 47);
      for (const side of [-1, 1]) {
        const outerX = side < 0 ? 0 : rightX + 8;
        const available = Math.max(16, sideW - 13);
        const buildingW = Math.min(available, 34 + (seed % 26));
        const x = side < 0 ? Math.max(4, leftX - buildingW - 13) : outerX;
        ctx.fillStyle = nightMode
          ? ["#252d38", "#30333a", "#26363b"][i % 3]
          : ["#b18c70", "#c5a187", "#9d8a78"][i % 3];
        ctx.fillRect(x, y - buildingHeight / 2, buildingW, buildingHeight);

        const rows = Math.floor(buildingHeight / 15);
        const cols = Math.max(1, Math.floor(buildingW / 13));
        ctx.fillStyle = nightMode ? "rgba(255,193,101,.72)" : "rgba(91,61,48,.65)";
        for (let row = 0; row < rows; row++) {
          for (let col = 0; col < cols; col++) {
            if ((row + col + i) % 3 === 0) continue;
            ctx.fillRect(x + 5 + col * 12, y - buildingHeight / 2 + 7 + row * 14, 5, 6);
          }
        }
        ctx.fillStyle = nightMode ? "rgba(194,204,205,.36)" : "rgba(235,211,183,.72)";
        for (let floor = 1; floor < rows; floor++) {
          ctx.fillRect(x + 2, y - buildingHeight / 2 + floor * 15, buildingW - 4, 2);
        }

        const treeX = side < 0 ? leftX - 20 : rightX + 20;
        ctx.fillStyle = "#473d30";
        ctx.fillRect(treeX - 2, y + 22, 4, 17);
        ctx.fillStyle = nightMode ? "#28453e" : "#4c7357";
        ctx.beginPath();
        ctx.arc(treeX, y + 15, 10, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = nightMode ? "#56745a" : "#71905c";
        ctx.lineWidth = 2;
        for (let frond = 0; frond < 5; frond++) {
          const angle = -Math.PI * 0.92 + frond * Math.PI * 0.23;
          ctx.beginPath();
          ctx.moveTo(treeX, y + 15);
          ctx.lineTo(treeX + Math.cos(angle) * 13, y + 15 + Math.sin(angle) * 9);
          ctx.stroke();
        }

        if (nightMode) {
          const glow = ctx.createRadialGradient(treeX, y + 54, 2, treeX, y + 54, 25);
          glow.addColorStop(0, "rgba(255,207,122,.24)");
          glow.addColorStop(1, "rgba(255,207,122,0)");
          ctx.fillStyle = glow;
          ctx.fillRect(treeX - 25, y + 29, 50, 50);
          ctx.fillStyle = "#ffcf7a";
          ctx.fillRect(treeX - 2, y + 51, 4, 3);
        }
      }
    }
  }

  function roundedRect(x, y, w, h, radius) {
    const r = Math.min(radius, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  function drawCar(car, color, isPlayer = false) {
    const w = car.width;
    const h = car.height;
    ctx.save();
    ctx.translate(car.x, car.y);
    if (car.tilt) ctx.rotate(car.tilt);

    ctx.fillStyle = "rgba(0,0,0,.32)";
    roundedRect(-w * 0.49 + 3, -h * 0.46 + 5, w * 0.98, h * 0.94, w * 0.23);
    ctx.fill();

    ctx.fillStyle = "#10151b";
    roundedRect(-w * 0.54, -h * 0.32, w * 1.08, h * 0.23, w * 0.08);
    ctx.fill();
    roundedRect(-w * 0.54, h * 0.12, w * 1.08, h * 0.23, w * 0.08);
    ctx.fill();

    ctx.fillStyle = color;
    roundedRect(-w / 2, -h / 2, w, h, w * 0.24);
    ctx.fill();
    ctx.fillStyle = isPlayer ? "#ff6871" : "#f2f4f3";
    roundedRect(-w * 0.37, -h * 0.42, w * 0.74, h * 0.13, w * 0.08);
    ctx.fill();

    ctx.fillStyle = "#172b3b";
    roundedRect(-w * 0.36, -h * 0.23, w * 0.72, h * 0.28, w * 0.13);
    ctx.fill();
    ctx.fillStyle = "#203b4d";
    roundedRect(-w * 0.32, h * 0.1, w * 0.64, h * 0.2, w * 0.11);
    ctx.fill();

    ctx.fillStyle = "#ffe8a3";
    ctx.fillRect(-w * 0.36, -h * 0.49, w * 0.22, h * 0.055);
    ctx.fillRect(w * 0.14, -h * 0.49, w * 0.22, h * 0.055);
    ctx.fillStyle = isPlayer ? "#ff374a" : "#ff5151";
    ctx.fillRect(-w * 0.37, h * 0.42, w * 0.24, h * 0.055);
    ctx.fillRect(w * 0.13, h * 0.42, w * 0.24, h * 0.055);

    if (isPlayer) {
      ctx.fillStyle = "rgba(84,217,255,.35)";
      ctx.beginPath();
      ctx.ellipse(0, -h * 0.58, w * 0.38, h * 0.19, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  function drawHeadlightBeam(car) {
    if (!nightMode) return;

    const w = car.width;
    const h = car.height;
    const beamLength = Math.min(height * 0.62, 460);
    const beamStart = -h * 0.46;
    const beamEnd = beamStart - beamLength;

    ctx.save();
    ctx.translate(car.x, car.y);
    if (car.tilt) ctx.rotate(car.tilt);
    const gradient = ctx.createLinearGradient(0, beamStart, 0, beamEnd);
    gradient.addColorStop(0, "rgba(255,241,165,.28)");
    gradient.addColorStop(0.18, "rgba(255,235,139,.19)");
    gradient.addColorStop(0.72, "rgba(255,225,112,.07)");
    gradient.addColorStop(1, "rgba(255,225,112,0)");
    ctx.fillStyle = gradient;
    for (const side of [-1, 1]) {
      const lampX = side * w * 0.25;
      ctx.beginPath();
      ctx.moveTo(lampX - w * 0.08, beamStart);
      ctx.lineTo(lampX - w * 0.78, beamEnd);
      ctx.lineTo(lampX + w * 0.78, beamEnd);
      ctx.lineTo(lampX + w * 0.08, beamStart);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }

  function drawScene() {
    if (frontView) {
      drawFrontView();
      return;
    }

    drawBackground();
    drawHeadlightBeam(player);
    for (const car of traffic) drawCar(car, car.color);
    drawCar(player, selectedCar.color, true);
  }

  function drawFrontView() {
    const horizon = height * 0.24;
    const frontPlayerY = height * 0.76;
    const sky = ctx.createLinearGradient(0, 0, 0, horizon);
    sky.addColorStop(0, nightMode ? "#101b2a" : "#7ba2b0");
    sky.addColorStop(1, nightMode ? "#34404b" : "#d1c9a9");
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, width, height);

    ctx.fillStyle = nightMode ? "#14231f" : "#627b62";
    ctx.fillRect(0, horizon, width, height - horizon);

    const vanishingX = width / 2 + cameraAngle * roadWidth * 0.46;
    drawMumbaiSkyline(horizon, vanishingX);
    const topHalfWidth = roadWidth * 0.07;
    const bottomHalfWidth = roadWidth * 0.5;
    ctx.fillStyle = nightMode ? "#25292d" : "#48494a";
    ctx.beginPath();
    ctx.moveTo(vanishingX - topHalfWidth, horizon);
    ctx.lineTo(vanishingX + topHalfWidth, horizon);
    ctx.lineTo(width / 2 + bottomHalfWidth, height);
    ctx.lineTo(width / 2 - bottomHalfWidth, height);
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = nightMode ? "rgba(255,215,132,.72)" : "rgba(255,246,214,.9)";
    ctx.lineWidth = Math.max(2, roadWidth * 0.012);
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(vanishingX + side * topHalfWidth, horizon);
      ctx.lineTo(width / 2 + side * bottomHalfWidth, height);
      ctx.stroke();
    }

    ctx.strokeStyle = nightMode ? "rgba(211,196,135,.82)" : "rgba(236,232,216,.9)";
    ctx.lineWidth = Math.max(1.5, roadWidth * 0.009);
    ctx.setLineDash([Math.max(10, height * 0.055), Math.max(8, height * 0.045)]);
    ctx.lineDashOffset = -stripeOffset;
    for (const laneDivider of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(vanishingX + laneDivider * topHalfWidth / 3, horizon);
      ctx.lineTo(width / 2 + laneDivider * bottomHalfWidth / 3, height);
      ctx.stroke();
    }
    ctx.setLineDash([]);

    const frontTraffic = traffic
      .filter(car => car.y < player.y + player.height)
      .slice()
      .sort((a, b) => a.y - b.y);
    for (const car of frontTraffic) {
      const depth = Math.max(0, player.y - car.y);
      const perspective = 0.16 + 0.84 * Math.exp(-depth / Math.max(1, height * 0.55));
      const y = horizon + (frontPlayerY - horizon) * perspective;
      const laneX = width / 2 + (car.lane - 1) * bottomHalfWidth * (2 / 3);
      const x = vanishingX + (laneX - vanishingX) * perspective;
      drawCar({
        x,
        y,
        width: car.width * perspective,
        height: car.height * perspective,
        tilt: 0
      }, car.color);
    }

    const lanePosition = (player.x - (width / 2 - roadWidth / 2)) / roadWidth;
    const frontPlayer = {
      x: width / 2 + (lanePosition - 0.5) * roadWidth,
      y: frontPlayerY,
      width: player.width * 1.12,
      height: player.height * 1.12,
      tilt: player.tilt * 0.5
    };
    drawHeadlightBeam(frontPlayer);
    drawCar(frontPlayer, selectedCar.color, true);
  }

  function drawMumbaiSkyline(horizon, centerX) {
    const baseY = horizon + 3;
    const distantColors = nightMode
      ? ["#253541", "#1d2c37", "#2c3940"]
      : ["#8b9690", "#9c9b8c", "#77888a"];
    const towerCount = 18;

    for (let i = 0; i < towerCount; i++) {
      const buildingWidth = Math.max(15, width / 24 + (i * 17) % Math.max(12, width / 34));
      const buildingHeight = horizon * (0.18 + ((i * 13) % 43) / 100);
      const x = i * width / (towerCount - 1) - buildingWidth / 2;
      const y = baseY - buildingHeight;
      ctx.fillStyle = distantColors[i % distantColors.length];
      ctx.fillRect(x, y, buildingWidth, buildingHeight);
      if (i % 4 === 1) {
        ctx.fillRect(x + buildingWidth * 0.42, y - 9, Math.max(2, buildingWidth * 0.12), 9);
        ctx.fillRect(x + buildingWidth * 0.47, y - 17, 1, 8);
      }

      const columns = Math.max(1, Math.floor(buildingWidth / 9));
      const rows = Math.max(1, Math.floor(buildingHeight / 12));
      ctx.fillStyle = nightMode ? "rgba(255,202,126,.74)" : "rgba(235,218,180,.62)";
      for (let row = 0; row < rows; row++) {
        for (let column = 0; column < columns; column++) {
          if ((row + column + i) % 3 === 0) continue;
          ctx.fillRect(x + 3 + column * 8, y + 5 + row * 11, 3, 4);
        }
      }
    }

    const landmarkWidth = Math.max(58, Math.min(130, width * 0.12));
    const landmarkHeight = Math.max(28, horizon * 0.48);
    const landmarkX = Math.max(landmarkWidth * 0.62, Math.min(width - landmarkWidth * 0.62, centerX));
    const landmarkBase = baseY;
    const stone = nightMode ? "#9d8468" : "#d0b38b";
    ctx.fillStyle = stone;
    ctx.fillRect(landmarkX - landmarkWidth * 0.4, landmarkBase - landmarkHeight * 0.46, landmarkWidth * 0.8, landmarkHeight * 0.46);
    ctx.fillRect(landmarkX - landmarkWidth * 0.56, landmarkBase - landmarkHeight * 0.38, landmarkWidth * 0.2, landmarkHeight * 0.38);
    ctx.fillRect(landmarkX + landmarkWidth * 0.36, landmarkBase - landmarkHeight * 0.38, landmarkWidth * 0.2, landmarkHeight * 0.38);
    ctx.fillRect(landmarkX - landmarkWidth * 0.59, landmarkBase - landmarkHeight * 0.5, landmarkWidth * 0.26, landmarkHeight * 0.12);
    ctx.fillRect(landmarkX + landmarkWidth * 0.33, landmarkBase - landmarkHeight * 0.5, landmarkWidth * 0.26, landmarkHeight * 0.12);

    ctx.fillStyle = nightMode ? "#253541" : "#81796d";
    ctx.beginPath();
    ctx.moveTo(landmarkX - landmarkWidth * 0.22, landmarkBase);
    ctx.lineTo(landmarkX - landmarkWidth * 0.22, landmarkBase - landmarkHeight * 0.14);
    ctx.quadraticCurveTo(landmarkX, landmarkBase - landmarkHeight * 0.58, landmarkX + landmarkWidth * 0.22, landmarkBase - landmarkHeight * 0.14);
    ctx.lineTo(landmarkX + landmarkWidth * 0.22, landmarkBase);
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = stone;
    ctx.lineWidth = Math.max(2, landmarkWidth * 0.045);
    ctx.beginPath();
    ctx.moveTo(landmarkX - landmarkWidth * 0.29, landmarkBase - landmarkHeight * 0.16);
    ctx.quadraticCurveTo(landmarkX, landmarkBase - landmarkHeight * 0.68, landmarkX + landmarkWidth * 0.29, landmarkBase - landmarkHeight * 0.16);
    ctx.stroke();

    const signWidth = Math.min(104, Math.max(68, width * 0.12));
    const signX = Math.max(8, Math.min(width - signWidth - 8, centerX + roadWidth * 0.3));
    const signY = baseY - landmarkHeight * 0.68;
    ctx.fillStyle = "#244b3e";
    roundedRect(signX, signY, signWidth, 20, 3);
    ctx.fill();
    ctx.strokeStyle = "#d4bd83";
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.fillStyle = "#fff1c8";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.font = "700 10px sans-serif";
    ctx.fillText("MUMBAI", signX + signWidth / 2, signY + 10);
    ctx.textAlign = "start";

    ctx.fillStyle = nightMode ? "#24483f" : "#55765a";
    for (const side of [-1, 1]) {
      const palmX = side < 0 ? Math.max(12, centerX - roadWidth * 0.58) : Math.min(width - 12, centerX + roadWidth * 0.58);
      const palmBase = baseY;
      const palmTop = baseY - landmarkHeight * 0.68;
      ctx.strokeStyle = "#564b3a";
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(palmX, palmBase);
      ctx.quadraticCurveTo(palmX + side * 4, palmTop + 8, palmX, palmTop);
      ctx.stroke();
      ctx.strokeStyle = nightMode ? "#557257" : "#638858";
      ctx.lineWidth = 2;
      for (let frond = 0; frond < 5; frond++) {
        const angle = Math.PI + frond * Math.PI * 0.25;
        ctx.beginPath();
        ctx.moveTo(palmX, palmTop);
        ctx.quadraticCurveTo(
          palmX + Math.cos(angle) * 10,
          palmTop + Math.sin(angle) * 3 - 3,
          palmX + Math.cos(angle) * 20,
          palmTop + Math.sin(angle) * 10
        );
        ctx.stroke();
      }
    }
  }

  function updatePlayerProfile() {
    ui.playerWelcome.textContent = playerName
      ? `${playerName}, your ${selectedCar.name} is ready.`
      : "One city. Three lanes. No second chances.";
    ui.selectedCarLabel.textContent = selectedCar.name.toUpperCase();
    ui.gameOverMessage.textContent = playerName
      ? `${playerName}, every great driver gets back on the road.`
      : "Every great driver gets back on the road.";
  }

  function updateHud() {
    ui.speed.textContent = String(Math.round(speed)).padStart(3, "0");
    ui.meter.style.width = `${Math.min(100, speed / maxSpeed * 100)}%`;
    ui.distance.textContent = (distance / 1000).toFixed(2);
    ui.score.textContent = String(Math.floor(score)).padStart(6, "0");
    ui.best.textContent = String(bestScore).padStart(6, "0");
    ui.bestMini.textContent = String(bestScore).padStart(6, "0");
  }

  function updateLaneIndicator() {
    laneSlots.forEach((slot, index) => slot.classList.toggle("active", index === lane.current));
  }

  function changeLane(direction) {
    if (gameState !== "running" || autoMode) return;
    lane.current = Math.max(0, Math.min(2, lane.current + direction));
    updateLaneIndicator();
  }

  function updateAutoButton() {
    document.getElementById("auto-button").classList.toggle("active", autoMode);
    ui.autoState.textContent = autoMode ? "ON" : "OFF";
    ui.autoState.style.color = autoMode ? "#54d9ff" : "";
    ui.mode.textContent = autoMode ? "AUTO PILOT" : "MANUAL";
  }

  function toggleAuto() {
    autoMode = !autoMode;
    updateAutoButton();
  }

  function toggleView() {
    frontView = !frontView;
    if (!frontView) targetCameraAngle = 0;
    ui.viewLabel.textContent = frontView ? "TOP" : "FRONT";
    const nextView = frontView ? "top-down" : "front";
    document.getElementById("view-button").setAttribute("aria-label", `Switch to ${nextView} view`);
    document.getElementById("view-button").title = `Switch to ${nextView} view`;
    canvas.setAttribute("aria-label", frontView ? "Forward-facing racing view" : "Top-down 2D racing game");
    updateCameraButtons();
  }

  function setCameraAngle(angle) {
    frontView = true;
    targetCameraAngle = angle;
    ui.viewLabel.textContent = "TOP";
    document.getElementById("view-button").setAttribute("aria-label", "Switch to top-down view");
    document.getElementById("view-button").title = "Switch to top-down view";
    canvas.setAttribute("aria-label", angle < 0 ? "Forward-facing racing view angled left" : "Forward-facing racing view angled right");
    updateCameraButtons();
  }

  function updateCameraButtons() {
    const lookingLeft = frontView && targetCameraAngle < 0;
    const lookingRight = frontView && targetCameraAngle > 0;
    const leftButton = document.getElementById("view-left-button");
    const rightButton = document.getElementById("view-right-button");
    leftButton.classList.toggle("active", lookingLeft);
    rightButton.classList.toggle("active", lookingRight);
    leftButton.setAttribute("aria-pressed", String(lookingLeft));
    rightButton.setAttribute("aria-pressed", String(lookingRight));
  }

  function startGame() {
    if (gameState === "running" || gameState === "countdown") return;
    if (gameState === "over") resetGame();
    startScreen.classList.add("hidden");
    gameOverPanel.classList.add("hidden");
    pauseChip.classList.add("hidden");
    countdown = 3;
    countdownTimer = 0;
    raceMessage.textContent = "3";
    gameState = "countdown";
    statusLabel.textContent = "GET READY";
  }

  function resetGame() {
    traffic.length = 0;
    lane.current = 1;
    lane.x = laneCenter(1);
    player.x = lane.x;
    player.tilt = 0;
    speed = 0;
    distance = 0;
    score = 0;
    spawnTimer = 0;
    autoMode = false;
    updateAutoButton();
    updateLaneIndicator();
    updateHud();
  }

  function endGame() {
    if (gameState === "over") return;
    gameState = "over";
    statusLabel.textContent = "RACE OVER";
    raceMessage.textContent = "";
    ui.finalScore.textContent = String(Math.floor(score)).padStart(6, "0");
    if (score > bestScore) {
      bestScore = Math.floor(score);
      localStorage.setItem(highScoreKey, String(bestScore));
    }
    updateHud();
    gameOverPanel.classList.remove("hidden");
  }

  function setPaused() {
    if (gameState === "running") {
      gameState = "paused";
      statusLabel.textContent = "PAUSED";
      pauseChip.classList.remove("hidden");
      ui.pauseIcon.textContent = "▶";
      ui.pauseLabel.textContent = "RESUME";
    } else if (gameState === "paused") {
      gameState = "running";
      statusLabel.textContent = "RACE IN PROGRESS";
      pauseChip.classList.add("hidden");
      ui.pauseIcon.textContent = "Ⅱ";
      ui.pauseLabel.textContent = "PAUSE";
    }
  }

  function spawnTraffic() {
    const available = [0, 1, 2].filter(laneIndex =>
      !traffic.some(car => car.lane === laneIndex && car.y < height * 0.48)
    );
    if (available.length === 0) return;
    const laneIndex = available[Math.floor(Math.random() * available.length)];
    const carWidth = Math.max(28, Math.min(39, laneWidth * 0.34));
    traffic.push({
      lane: laneIndex,
      x: laneCenter(laneIndex),
      y: -90,
      width: carWidth,
      height: carWidth * (Math.random() > 0.74 ? 1.65 : 1.85),
      speed: 28 + Math.random() * 65,
      color: palette.traffic[Math.floor(Math.random() * palette.traffic.length)],
      passed: false
    });
  }

  function nearestTrafficInLane(laneIndex) {
    return traffic
      .filter(car => car.lane === laneIndex && car.y < player.y + player.height)
      .sort((a, b) => b.y - a.y)[0];
  }

  function updateAutoMode(delta) {
    autoThinkTimer -= delta;
    if (autoThinkTimer > 0) return;
    autoThinkTimer = 0.22;
    const currentCar = nearestTrafficInLane(lane.current);
    const blocked = currentCar && currentCar.y > player.y - height * 0.55;
    if (!blocked) return;

    const options = [lane.current - 1, lane.current + 1]
      .filter(candidate => candidate >= 0 && candidate <= 2)
      .map(candidate => ({ lane: candidate, car: nearestTrafficInLane(candidate) }))
      .filter(option => !option.car || option.car.y < player.y - height * 0.28)
      .sort((a, b) => (a.car ? a.car.y : -Infinity) - (b.car ? b.car.y : -Infinity));

    if (options.length) {
      lane.current = options[0].lane;
      updateLaneIndicator();
    }
  }

  function update(delta) {
    if (goMessageTimer > 0) {
      goMessageTimer -= delta;
      if (goMessageTimer <= 0) raceMessage.textContent = "";
    }

    if (gameState === "countdown") {
      countdownTimer += delta;
      if (countdownTimer >= 0.75) {
        countdownTimer = 0;
        countdown -= 1;
        if (countdown > 0) {
          raceMessage.textContent = String(countdown);
        } else {
          raceMessage.textContent = "GO!";
          gameState = "running";
          statusLabel.textContent = "RACE IN PROGRESS";
          speed = 42;
          goMessageTimer = 0.7;
        }
      }
    }

    if (gameState !== "running") return;

    const braking = keys.has("ArrowDown") || keys.has("s") || heldButtons.has("brake-button");
    const accelerating = keys.has("ArrowUp") || keys.has("w") || heldButtons.has("accelerate-button");
    const targetSpeed = autoMode ? 194 : (accelerating ? maxSpeed : 192);
    speed += (targetSpeed - speed) * delta * (braking ? 1.2 : (accelerating || autoMode ? 0.42 : 0.12));
    if (braking) speed = Math.max(35, speed - 175 * delta);

    if (autoMode) updateAutoMode(delta);
    lane.x += (laneCenter(lane.current) - lane.x) * Math.min(1, delta * 8);
    player.x += (lane.x - player.x) * Math.min(1, delta * 8);
    player.tilt = (lane.x - player.x) * 0.008;

    const roadMotion = (90 + speed * 1.22) * delta;
    stripeOffset = (stripeOffset + roadMotion) % 92;
    sceneryOffset = (sceneryOffset + roadMotion * 0.8) % 118;
    distance += speed * delta / 3.6;
    score += speed * delta * 0.42;

    spawnTimer += delta;
    const spawnInterval = Math.max(0.58, 1.3 - distance / 18000);
    if (spawnTimer >= spawnInterval) {
      spawnTimer = 0;
      spawnTraffic();
    }

    for (let i = traffic.length - 1; i >= 0; i--) {
      const car = traffic[i];
      car.y += roadMotion * (1 - car.speed / 420);
      car.x += (laneCenter(car.lane) - car.x) * Math.min(1, delta * 4);
      if (!car.passed && car.y > player.y + player.height) {
        car.passed = true;
        score += 100;
      }
      const overlapX = Math.abs(car.x - player.x) < (car.width + player.width) * 0.42;
      const overlapY = Math.abs(car.y - player.y) < (car.height + player.height) * 0.4;
      if (overlapX && overlapY) {
        endGame();
        break;
      }
      if (car.y > height + car.height) traffic.splice(i, 1);
    }

    updateHud();
  }

  function frame(timestamp) {
    requestAnimationFrame(frame);
    const delta = Math.min((timestamp - lastTime) / 1000 || 0, 0.04);
    lastTime = timestamp;
    cameraAngle += (targetCameraAngle - cameraAngle) * Math.min(1, delta * 8);
    update(delta);
    if (gameState === "over") {
      player.tilt *= 0.9;
    }
    drawScene();
  }

  const playerNameInput = document.getElementById("player-name");
  const carChoices = [...document.querySelectorAll('input[name="car"]')];
  playerNameInput.value = playerName;
  const savedCarChoice = carChoices.find(choice => carOptions[choice.value] === selectedCar);
  if (savedCarChoice) savedCarChoice.checked = true;
  updatePlayerProfile();

  document.getElementById("setup-form").addEventListener("submit", event => {
    event.preventDefault();
    playerName = playerNameInput.value.trim();
    if (!playerName) {
      playerNameInput.value = "";
      playerNameInput.reportValidity();
      return;
    }

    const chosenCar = carChoices.find(choice => choice.checked);
    if (!chosenCar) {
      carChoices[0].reportValidity();
      return;
    }
    selectedCar = carOptions[chosenCar.value];
    localStorage.setItem(playerNameKey, playerName);
    localStorage.setItem(playerCarKey, chosenCar.value);
    updatePlayerProfile();
    document.getElementById("setup-screen").classList.add("hidden");
    document.getElementById("start-button").focus();
  });

  document.getElementById("start-button").addEventListener("click", startGame);
  document.getElementById("restart-button").addEventListener("click", () => {
    resetGame();
    startGame();
  });
  document.getElementById("pause-button").addEventListener("click", setPaused);
  document.getElementById("auto-button").addEventListener("click", toggleAuto);
  document.getElementById("view-button").addEventListener("click", toggleView);
  document.getElementById("view-left-button").addEventListener("click", () => setCameraAngle(-1));
  document.getElementById("view-right-button").addEventListener("click", () => setCameraAngle(1));

  document.getElementById("theme-button").addEventListener("click", () => {
    nightMode = !nightMode;
    ui.themeIcon.textContent = nightMode ? "☾" : "☼";
    ui.themeLabel.textContent = nightMode ? "NIGHT" : "DAY";
  });

  document.getElementById("left-button").addEventListener("pointerdown", event => {
    event.preventDefault();
    changeLane(-1);
  });
  document.getElementById("right-button").addEventListener("pointerdown", event => {
    event.preventDefault();
    changeLane(1);
  });

  for (const id of ["accelerate-button", "brake-button"]) {
    const button = document.getElementById(id);
    button.addEventListener("pointerdown", event => {
      event.preventDefault();
      heldButtons.add(id);
      button.classList.add("pressed");
      button.setPointerCapture(event.pointerId);
    });
    const release = () => {
      heldButtons.delete(id);
      button.classList.remove("pressed");
    };
    button.addEventListener("pointerup", release);
    button.addEventListener("pointercancel", release);
    button.addEventListener("lostpointercapture", release);
  }

  window.addEventListener("keydown", event => {
    if (event.target instanceof HTMLElement && ["INPUT", "SELECT", "TEXTAREA"].includes(event.target.tagName)) return;
    const key = event.key.length === 1 ? event.key.toLowerCase() : event.key;
    if (["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown", " "].includes(event.key)) event.preventDefault();
    if (keys.has(key)) return;
    keys.add(key);
    if (key === " " && (gameState === "running" || gameState === "paused")) setPaused();
    if (key === "m") toggleAuto();
    if (key === "v") toggleView();
    if (key === "ArrowLeft" || key === "a") changeLane(-1);
    if (key === "ArrowRight" || key === "d") changeLane(1);
  });

  window.addEventListener("keyup", event => {
    keys.delete(event.key.length === 1 ? event.key.toLowerCase() : event.key);
  });
  window.addEventListener("blur", () => {
    keys.clear();
    heldButtons.clear();
  });
  window.addEventListener("resize", resize);

  resize();
  updateAutoButton();
  updateLaneIndicator();
  updateHud();
  requestAnimationFrame(frame);
})();
