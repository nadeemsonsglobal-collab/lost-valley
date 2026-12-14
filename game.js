/* ==========================================
   LOST VALLEY — THE ADVENTURE
   NADEEM & SONS
   GAME.JS — PART 1/4
   CORE SYSTEM + SAVE + LEVEL DATA
========================================== */

(() => {
"use strict";

/* ==========================================
   1. GAME SETTINGS
========================================== */

const TOTAL_LEVELS = 7;
const MAX_HEARTS = 3;
const MAX_JUMPS = 3;

const GAME_WIDTH = 960;
const GAME_HEIGHT = 540;
const WORLD_LENGTH = 4550;

const SAVE_KEY = "lostValley_NadeemSons_V3";

const GRAVITY = 0.58;
const JUMP_POWER = -12.5;
const MOVE_SPEED = 4.2;
const RESPAWN_BACK = 240;

const COINS_PER_LEVEL = 20;

/* ==========================================
   2. HTML ELEMENTS
========================================== */

const $ = (id) => document.getElementById(id);

const entryScreen = $("entryScreen");
const homeScreen = $("homeScreen");
const gameScreen = $("gameScreen");

const enterBtn = $("enterBtn");
const startBtn = $("startBtn");

const canvas = $("gameCanvas");
const ctx = canvas ? canvas.getContext("2d") : null;

const levelTitle = $("levelTitle");
const levelCounter = $("levelCounter");
const heartsLabel = $("hearts");
const gameCoinCount = $("gameCoinCount");
const gameTimeLabel = $("gameTimeLabel");

const progressFill = $("progressFill");
const currentLevelLabel = $("currentLevelLabel");
const completedLabel = $("completedLabel");

const pauseScreen = $("pauseScreen");
const lossScreen = $("lossScreen");
const winScreen = $("winScreen");

/* ==========================================
   3. LEVEL INFORMATION
========================================== */

const levels = [
    {
        id: 1,
        name: "GREEN VALLEY",
        theme: "day",
        difficulty: "EASY",
        length: 4200,
        boss: false,
        enemyCount: 4,
        coinCount: 20,
        description: "Begin your adventure."
    },
    {
        id: 2,
        name: "ANCIENT RUINS",
        theme: "dawn",
        difficulty: "EASY",
        length: 4300,
        boss: false,
        enemyCount: 5,
        coinCount: 20,
        description: "Explore the forgotten ruins."
    },
    {
        id: 3,
        name: "FROZEN MOUNTAIN",
        theme: "night",
        difficulty: "LOW",
        length: 4400,
        boss: true,
        enemyCount: 5,
        coinCount: 20,
        description: "Face the mountain guardian."
    },
    {
        id: 4,
        name: "SHADOW FOREST",
        theme: "night",
        difficulty: "MEDIUM",
        length: 4450,
        boss: true,
        enemyCount: 6,
        coinCount: 20,
        description: "Enter the dark forest."
    },
    {
        id: 5,
        name: "DESERT KINGDOM",
        theme: "day",
        difficulty: "MEDIUM",
        length: 4500,
        boss: false,
        enemyCount: 7,
        coinCount: 20,
        description: "Cross the burning desert."
    },
    {
        id: 6,
        name: "VOLCANO PATH",
        theme: "dawn",
        difficulty: "HARD",
        length: 4550,
        boss: false,
        enemyCount: 7,
        coinCount: 20,
        description: "Survive the volcanic path."
    },
    {
        id: 7,
        name: "FINAL TRIAL",
        theme: "night",
        difficulty: "HARD",
        length: 4550,
        boss: true,
        enemyCount: 7,
        coinCount: 20,
        description: "Defeat the final guardian."
    }
];

/* ==========================================
   4. DEFAULT SAVE DATA
========================================== */

function createDefaultSave() {
    return {
        coins: 0,

        unlockedLevel: 1,
        completedLevels: [],

        selectedCharacter: 0,
        unlockedCharacters: [0],

        selectedOutfit: 0,
        unlockedOutfits: [0],

        skills: {
            tripleBoost: false,
            shield: false
        },

        missions: {
            date: new Date().toDateString(),
            progress: [0, 0, 0, 0],
            claimed: [false, false, false, false]
        },

        totalCoinsCollected: 0,
        totalLevelsPlayed: 0
    };
}

/* ==========================================
   5. LOAD AND CHECK SAVE DATA
========================================== */

function loadSave() {
    let saved;

    try {
        saved = JSON.parse(localStorage.getItem(SAVE_KEY));
    } catch (error) {
        saved = null;
    }

    const defaults = createDefaultSave();

    if (!saved || typeof saved !== "object") {
        return defaults;
    }

    return {
        ...defaults,
        ...saved,

        completedLevels:
            Array.isArray(saved.completedLevels)
                ? saved.completedLevels
                : [],

        unlockedCharacters:
            Array.isArray(saved.unlockedCharacters)
                ? saved.unlockedCharacters
                : [0],

        unlockedOutfits:
            Array.isArray(saved.unlockedOutfits)
                ? saved.unlockedOutfits
                : [0],

        skills: {
            ...defaults.skills,
            ...(saved.skills || {})
        },

        missions: {
            ...defaults.missions,
            ...(saved.missions || {})
        }
    };
}

let saveData = loadSave();

function saveGame() {
    try {
        localStorage.setItem(
            SAVE_KEY,
            JSON.stringify(saveData)
        );
    } catch (error) {
        console.warn("Game save could not be stored.", error);
    }
}

/* ==========================================
   6. SCREEN NAVIGATION
========================================== */

function showScreen(screenId) {
    document.querySelectorAll(".screen").forEach(screen => {
        screen.classList.remove("active");
    });

    const target = $(screenId);

    if (target) {
        target.classList.add("active");
    }
}

function showHome() {
    gameRunning = false;
    gamePaused = false;

    clearMovement();

    showScreen("homeScreen");

    updateHome();
}

/* ==========================================
   7. HOME SCREEN PROGRESS
========================================== */

function updateHome() {
    const completed = saveData.completedLevels.length;

    const percentage = Math.round(
        (completed / TOTAL_LEVELS) * 100
    );

    if (progressFill) {
        progressFill.style.width = percentage + "%";
    }

    if (currentLevelLabel) {
        currentLevelLabel.textContent =
            completed >= TOTAL_LEVELS
                ? "ALL LEVELS COMPLETED"
                : "NEXT: " + levels[
                    Math.min(saveData.unlockedLevel - 1, 6)
                ].name;
    }

    if (completedLabel) {
        completedLabel.textContent =
            "COMPLETED: " + completed + " / " + TOTAL_LEVELS;
    }
}

/* ==========================================
   8. GAME STATE
========================================== */

let currentLevel = 1;

let gameRunning = false;
let gamePaused = false;
let levelFinished = false;

let animationFrame = null;
let levelStartTime = 0;
let elapsedSeconds = 0;

let cameraX = 0;

let player = null;

let platforms = [];
let coins = [];
let enemies = [];
let hazards = [];

let boss = null;

let collectedCoins = 0;
let hearts = MAX_HEARTS;

let leftPressed = false;
let rightPressed = false;
let jumpRequested = false;

let keys = {};

let lastFrameTime = 0;

/* ==========================================
   9. PLAYER INITIAL DATA
========================================== */

function createPlayer() {
    return {
        x: 100,
        y: 300,

        width: 38,
        height: 68,

        vx: 0,
        vy: 0,

        onGround: false,

        jumpsUsed: 0,

        facing: 1,

        invincible: 0,

        shieldActive: false,

        boostActive: false,

        animation: 0
    };
}

/* ==========================================
   10. CANVAS SETUP
========================================== */

if (canvas) {
    canvas.width = GAME_WIDTH;
    canvas.height = GAME_HEIGHT;
}

/* ==========================================
   11. ENTRY BUTTON
========================================== */

if (enterBtn) {
    enterBtn.addEventListener("click", () => {
        showScreen("homeScreen");
        updateHome();
    });
}

/* ==========================================
   12. START BUTTON
========================================== */

if (startBtn) {
    startBtn.addEventListener("click", () => {
        const levelToStart = Math.max(
            1,
            Math.min(saveData.unlockedLevel, TOTAL_LEVELS)
        );

        startLevel(levelToStart);
    });
}

/* ==========================================
   PART 1 COMPLETE
   PART 2 WILL ADD:
   LEVEL BUILDING + WORLD + PLAYER
========================================== */
        y + player.height + 2,
        22,
        6,
        0,
        0,
        Math.PI * 2
    );

    ctx.fill();

    // Body
    const outfitColors = [
        "#b98a50",
        "#d4ae55",
        "#34333d",
        "#b7d0db"
    ];

    const outfitId = saveData.selectedOutfit || 0;
    const bodyColor = outfitColors[outfitId] || outfitColors[0];

    ctx.fillStyle = bodyColor;

    ctx.fillRect(
        x + 7,
        y + 24,
        25,
        29
    );

    // Head
    ctx.fillStyle = "#d5a477";

    ctx.beginPath();
    ctx.arc(
        x + 19,
        y + 13,
        13,
        0,
        Math.PI * 2
    );
    ctx.fill();

    // Hair
    ctx.fillStyle = "#38271d";

    ctx.beginPath();
    ctx.arc(
        x + 19,
        y + 8,
        13,
        Math.PI,
        Math.PI * 2
    );
    ctx.fill();

    // Eyes
    ctx.fillStyle = "#211a14";

    ctx.fillRect(x + 14, y + 13, 3, 3);
    ctx.fillRect(x + 23, y + 13, 3, 3);

    // Legs
    ctx.fillStyle = "#35291e";

    ctx.fillRect(x + 8, y + 52, 9, 14);
    ctx.fillRect(x + 22, y + 52, 9, 14);

    // Shield effect
    if (player.shieldActive) {
        ctx.strokeStyle = "rgba(100,190,255,.8)";
        ctx.lineWidth = 4;

        ctx.beginPath();
        ctx.arc(
            x + 19,
            y + 32,
            43,
            0,
            Math.PI * 2
        );
        ctx.stroke();
    }
}

/* ==========================================
   20. DRAW BOSS
========================================== */

function drawBoss() {
    if (!boss || !boss.alive) return;

    const x = boss.x - cameraX;

    if (x < -150 || x > GAME_WIDTH + 150) return;

    ctx.fillStyle =
        boss.flash > 0
            ? "#ffffff"
            : "#492d3e";

    ctx.beginPath();

    ctx.roundRect(
        x,
        boss.y,
        boss.width,
        boss.height,
        18
    );

    ctx.fill();

    // Boss eyes
    ctx.fillStyle = "#ffca61";

    ctx.fillRect(x + 19, boss.y + 27, 13, 8);
    ctx.fillRect(x + 57, boss.y + 27, 13, 8);

    // Boss horns
    ctx.fillStyle = "#d0c2a1";

    ctx.beginPath();
    ctx.moveTo(x + 12, boss.y + 12);
    ctx.lineTo(x - 2, boss.y - 20);
    ctx.lineTo(x + 28, boss.y + 7);
    ctx.fill();

    ctx.beginPath();
    ctx.moveTo(x + 78, boss.y + 12);
    ctx.lineTo(x + 92, boss.y - 20);
    ctx.lineTo(x + 64, boss.y + 7);
    ctx.fill();

    // Health bar
    const barWidth = 110;
    const healthRatio = Math.max(
        0,
        boss.health / boss.maxHealth
    );

    ctx.fillStyle = "#38231d";
    ctx.fillRect(x - 10, boss.y - 32, barWidth, 10);

    ctx.fillStyle = "#c44b3d";
    ctx.fillRect(
        x - 10,
        boss.y - 32,
        barWidth * healthRatio,
        10
    );

    ctx.fillStyle = "#fff";
    ctx.font = "bold 12px Georgia";
    ctx.textAlign = "center";

    ctx.fillText(
        "GUARDIAN",
        x + boss.width / 2,
        boss.y - 39
    );
}

/* ==========================================
   21. COLLECT COINS
========================================== */

function collectCoins() {
    if (!player) return;

    coins.forEach(coin => {
        if (coin.collected) return;

        const dx = player.x + player.width / 2 - coin.x;
        const dy = player.y + player.height / 2 - coin.y;

        if (Math.hypot(dx, dy) < 35) {
            coin.collected = true;

            collectedCoins++;
            saveData.coins += 1;
            saveData.totalCoinsCollected += 1;

            updateMissionProgress("coins", 1);
            updateCoinDisplays();
            saveGame();
        }
    });
}

/* ==========================================
   22. ENEMY MOVEMENT
========================================== */

function updateEnemies() {
    enemies.forEach(enemy => {
        if (!enemy.alive) return;

        enemy.x += enemy.speed * enemy.direction;

        if (
            enemy.x > enemy.startX + enemy.range ||
            enemy.x < enemy.startX - enemy.range
        ) {
            enemy.direction *= -1;
        }

        if (enemy.type === "flyer") {
            enemy.y += Math.sin(
                performance.now() / 250 + enemy.startX
            ) * 0.7;
        }
    });
}

/* ==========================================
   23. BOSS MOVEMENT
========================================== */

function updateBoss() {
    if (!boss || !boss.alive) return;

    boss.x += boss.speed * boss.direction;

    if (
        boss.x > boss.startX + boss.range ||
        boss.x < boss.startX - boss.range
    ) {
        boss.direction *= -1;
    }

    if (boss.flash > 0) {
        boss.flash--;
    }

    boss.attackTimer++;

    if (boss.attackTimer > 150) {
        boss.attackTimer = 0;
    }
}

/* ==========================================
   24. WORLD DRAW
========================================== */

function drawWorld() {
    if (!ctx) return;

    ctx.clearRect(
        0,
        0,
        GAME_WIDTH,
        GAME_HEIGHT
    );

    drawBackground();
    drawPlatforms();
    drawHazards();
    drawCoins();
    drawEnemies();
    drawBoss();
    drawPlayer();
}

/* ==========================================
   PART 2 COMPLETE
   PART 3 WILL ADD:
   PHYSICS + COLLISIONS + HEARTS
   PAUSE + WIN + LOSS + GAME LOOP
========================================== */
   GAME.JS — PART 3/4
   PHYSICS + COLLISIONS + GAME FLOW
========================================== */

/* ==========================================
   25. UPDATE GAME HUD
========================================== */

function updateCoinDisplays() {
    const balance = saveData.coins || 0;

    if ($("coinBalance")) {
        $("coinBalance").textContent = "🪙 " + balance + " COINS";
    }

    if ($("shopCoins")) {
        $("shopCoins").textContent = "🪙 " + balance + " COINS";
    }

    if (gameCoinCount) {
        gameCoinCount.textContent =
            "🪙 " + collectedCoins;
    }
}

function updateHearts() {
    if (heartsLabel) {
        heartsLabel.textContent =
            "❤️".repeat(Math.max(0, hearts)) +
            "🖤".repeat(Math.max(0, MAX_HEARTS - hearts));
    }
}

function updateGameTimer() {
    if (!gameRunning || gamePaused) return;

    elapsedSeconds = Math.floor(
        (performance.now() - levelStartTime) / 1000
    );

    if (gameTimeLabel) {
        const minutes = Math.floor(elapsedSeconds / 60);
        const seconds = elapsedSeconds % 60;

        gameTimeLabel.textContent =
            String(minutes).padStart(2, "0") +
            ":" +
            String(seconds).padStart(2, "0");
    }
}

/* ==========================================
   26. RECTANGLE COLLISION
========================================== */

function rectanglesTouch(a, b) {
    return (
        a.x < b.x + b.width &&
        a.x + a.width > b.x &&
        a.y < b.y + b.height &&
        a.y + a.height > b.y
    );
}

/* ==========================================
   27. PLAYER MOVEMENT
========================================== */

function updatePlayer() {
    if (!player || !gameRunning || gamePaused) return;

    player.vx = 0;

    if (leftPressed || keys["ArrowLeft"] || keys["a"]) {
        player.vx = -MOVE_SPEED;
        player.facing = -1;
    }

    if (rightPressed || keys["ArrowRight"] || keys["d"]) {
        player.vx = MOVE_SPEED;
        player.facing = 1;
    }

    if (jumpRequested) {
        if (player.jumpsUsed < MAX_JUMPS) {
            let jumpPower = JUMP_POWER;

            if (saveData.skills.tripleBoost) {
                jumpPower *= 1.12;
            }

            player.vy = jumpPower;
            player.jumpsUsed++;
            player.onGround = false;
        }

        jumpRequested = false;
    }

    player.x += player.vx;

    player.x = Math.max(
        0,
        Math.min(
            levels[currentLevel - 1].length - player.width,
            player.x
        )
    );

    // Gravity
    player.vy += GRAVITY;
    player.vy = Math.min(player.vy, 15);

    const previousBottom = player.y + player.height;

    player.y += player.vy;
    player.onGround = false;

    // Platform collision
    platforms.forEach(platform => {
        const horizontal =
            player.x + player.width > platform.x &&
            player.x < platform.x + platform.width;

        const currentBottom = player.y + player.height;

        if (
            horizontal &&
            player.vy >= 0 &&
            previousBottom <= platform.y + 5 &&
            currentBottom >= platform.y
        ) {
            player.y = platform.y - player.height;
            player.vy = 0;
            player.onGround = true;
            player.jumpsUsed = 0;
        }
    });

    // Camera follow
    cameraX = player.x - GAME_WIDTH * 0.38;

    cameraX = Math.max(
        0,
        Math.min(
            levels[currentLevel - 1].length - GAME_WIDTH,
            cameraX
        )
    );

    if (player.invincible > 0) {
        player.invincible--;
    }

    if (player.shieldActive) {
        player.shieldTimer--;

        if (player.shieldTimer <= 0) {
            player.shieldActive = false;
        }
    }

    if (player.boostTimer > 0) {
        player.boostTimer--;
    }
}

/* ==========================================
   28. ENEMY COLLISION
========================================== */

function checkEnemyCollisions() {
    if (!player) return;

    enemies.forEach(enemy => {
        if (!enemy.alive) return;

        if (rectanglesTouch(player, enemy)) {
            const playerBottom = player.y + player.height;

            if (
                player.vy > 0 &&
                playerBottom - enemy.y < 22
            ) {
                enemy.alive = false;
                player.vy = -7;
            } else {
                hurtPlayer();
            }
        }
    });
}

/* ==========================================
   29. HAZARD COLLISION
========================================== */

function checkHazardCollisions() {
    if (!player) return;

    hazards.forEach(hazard => {
        if (!hazard.active) return;

        const hazardBox = {
            x: hazard.x,
            y: hazard.y,
            width: hazard.width,
            height: hazard.height
        };

        if (rectanglesTouch(player, hazardBox)) {
            hurtPlayer();
        }
    });
}

/* ==========================================
   30. BOSS COLLISION
========================================== */

function checkBossCollision() {
    if (!boss || !boss.alive || !player) return;

    if (!rectanglesTouch(player, boss)) return;

    const playerBottom = player.y + player.height;

    // Jump on the boss to damage it
    if (
        player.vy > 0 &&
        playerBottom - boss.y < 28
    ) {
        boss.health--;
        boss.flash = 8;

        player.vy = -9;

        if (boss.health <= 0) {
            boss.alive = false;
        }
    } else {
        hurtPlayer();
    }
}

/* ==========================================
   31. PLAYER DAMAGE AND RESPAWN
========================================== */

function hurtPlayer() {
    if (!player || player.invincible > 0) return;

    if (
        player.shieldActive ||
        saveData.skills.shield
    ) {
        if (player.shieldActive) {
            player.shieldActive = false;
            player.shieldTimer = 0;
            player.invincible = 60;
            return;
        }
    }

    hearts--;
    updateHearts();

    if (hearts <= 0) {
        loseLevel();
        return;
    }

    player.invincible = 100;

    player.x = Math.max(
        0,
        player.x - RESPAWN_BACK
    );

    player.y = 250;
    player.vx = 0;
    player.vy = 0;
    player.jumpsUsed = 0;

    cameraX = Math.max(0, player.x - 300);
}

/* ==========================================
   32. FALL DETECTION
========================================== */

function checkPlayerFall() {
    if (!player) return;

    if (player.y > GAME_HEIGHT + 100) {
        hurtPlayer();

        if (hearts > 0 && gameRunning) {
            player.y = 250;
        }
    }
}

/* ==========================================
   33. BOSS DEFEAT CHECK
========================================== */

function canFinishLevel() {
    if (boss && boss.alive) {
        return false;
    }

    return true;
}

/* ==========================================
   34. LEVEL FINISH
========================================== */

function finishLevel() {
    if (levelFinished || !gameRunning) return;

    if (!canFinishLevel()) return;

    levelFinished = true;
    gameRunning = false;

    clearMovement();

    const reward = 100 + collectedCoins * 2;

    saveData.coins += reward;

    if (!saveData.completedLevels.includes(currentLevel)) {
        saveData.completedLevels.push(currentLevel);
    }

    saveData.unlockedLevel = Math.max(
        saveData.unlockedLevel,
        Math.min(TOTAL_LEVELS, currentLevel + 1)
    );

    updateMissionProgress("complete", 1);

    saveGame();
    updateHome();
    updateCoinDisplays();

    if ($("winTitle")) {
        $("winTitle").textContent =
            currentLevel === TOTAL_LEVELS
                ? "VALLEY MASTER!"
                : "LEVEL COMPLETED!";
    }

    if ($("winReward")) {
        $("winReward").textContent =
            "🪙 +" + reward + " COINS";
    }

    const decoration = document.querySelector(".win-decoration");

    if (decoration) {
        decoration.textContent = "🏆 ✨ 👑 ✨ 🏆";
    }

    const message = document.querySelector(".win-message");

    if (message) {
        message.textContent =
            currentLevel === TOTAL_LEVELS
                ? "You conquered the LOST VALLEY. A legendary journey completed!"
                : "Excellent adventure! Your next challenge is waiting.";
    }

    showScreen("winScreen");
}

/* ==========================================
   35. LEVEL LOSS
========================================== */

function loseLevel() {
    if (!gameRunning) return;

    gameRunning = false;
    gamePaused = false;

    clearMovement();

    showScreen("lossScreen");
}

/* ==========================================
   36. GAME UPDATE
========================================== */

function updateGame() {
    if (!gameRunning || gamePaused) return;

    updatePlayer();
    updateEnemies();
    updateBoss();

    collectCoins();

    checkEnemyCollisions();
    checkHazardCollisions();
    checkBossCollision();
    checkPlayerFall();

    updateGameTimer();

    if (
        player &&
        player.x >= levels[currentLevel - 1].length - 100 &&
        canFinishLevel()
    ) {
        finishLevel();
    }
}

/* ==========================================
   37. GAME LOOP
========================================== */

function gameLoop(timestamp) {
    animationFrame = requestAnimationFrame(gameLoop);

    if (!ctx) return;

    if (!gameRunning || gamePaused) return;

    const delta = timestamp - lastFrameTime;

    if (delta < 12) return;

    lastFrameTime = timestamp;

    updateGame();
    drawWorld();
}

/* ==========================================
   38. START LEVEL
========================================== */

function startLevel(levelNumber) {
    if (
        levelNumber < 1 ||
        levelNumber > TOTAL_LEVELS
    ) {
        return;
    }

    currentLevel = levelNumber;

    gamePaused = false;
    gameRunning = true;
    levelFinished = false;

    hearts = MAX_HEARTS;

    collectedCoins = 0;
    elapsedSeconds = 0;

    levelStartTime = performance.now();
    lastFrameTime = 0;

    buildLevel(currentLevel);

    if (levelTitle) {
        levelTitle.textContent =
            levels[currentLevel - 1].name;
    }

    if (levelCounter) {
        levelCounter.textContent =
            "LEVEL " + currentLevel + " / " + TOTAL_LEVELS;
    }

    updateHearts();
    updateCoinDisplays();

    if (gameTimeLabel) {
        gameTimeLabel.textContent = "00:00";
/* ==========================================
   LOST VALLEY — THE ADVENTURE
   NADEEM & SONS
   GAME.JS — PART 4/4
   CONTROLS + MENUS + MISSIONS + ADS
========================================== */

/* ==========================================
   45. MOBILE TOUCH CONTROLS
========================================== */

function setupHoldButton(id, onPress, onRelease) {
    const button = $(id);

    if (!button) return;

    button.addEventListener("pointerdown", event => {
        event.preventDefault();

        if (!gameRunning || gamePaused) return;

        button.setPointerCapture(event.pointerId);
        onPress();
    });

    const release = event => {
        event.preventDefault();
        onRelease();
    };

    button.addEventListener("pointerup", release);
    button.addEventListener("pointercancel", release);
    button.addEventListener("lostpointercapture", release);
    button.addEventListener("contextmenu", event => {
        event.preventDefault();
    });
}

setupHoldButton(
    "leftBtn",
    () => { leftPressed = true; },
    () => { leftPressed = false; }
);

setupHoldButton(
    "rightBtn",
    () => { rightPressed = true; },
    () => { rightPressed = false; }
);

const jumpBtn = $("jumpBtn");

if (jumpBtn) {
    jumpBtn.addEventListener("pointerdown", event => {
        event.preventDefault();

        if (!gameRunning || gamePaused) return;

        jumpRequested = true;
    });

    jumpBtn.addEventListener("contextmenu", event => {
        event.preventDefault();
    });
}

/* ==========================================
   46. KEYBOARD CONTROLS
========================================== */

window.addEventListener("keydown", event => {
    const key = event.key;

    if (
        key === "ArrowLeft" ||
        key === "ArrowRight" ||
        key === "ArrowUp" ||
        key === " "
    ) {
        event.preventDefault();
    }

    keys[key] = true;

    if (
        key === "ArrowUp" ||
        key === " " ||
        key === "w" ||
        key === "W"
    ) {
        if (!event.repeat && gameRunning && !gamePaused) {
            jumpRequested = true;
        }
    }

    if (
        key === "Escape" &&
        gameRunning &&
        !gamePaused
    ) {
        pauseGame();
    }
});

window.addEventListener("keyup", event => {
    keys[event.key] = false;
});

window.addEventListener("blur", clearMovement);

/* ==========================================
   47. NAVIGATION BUTTONS
========================================== */

document.querySelectorAll("[data-screen]").forEach(button => {
    button.addEventListener("click", () => {
        const target = button.dataset.screen;

        if (!target) return;

        if (target === "levelsScreen") {
            renderLevels();
        }

        if (target === "outfitScreen") {
            renderOutfits();
        }

        if (target === "skillsScreen") {
            renderSkills();
        }

        if (target === "missionsScreen") {
            renderMissions();
        }

        if (target === "charactersScreen") {
            renderCharacters();
        }

        showScreen(target);
    });
});

/* ==========================================
   48. LEVEL BUTTONS
========================================== */

function renderLevels() {
    const container = $("levelsGrid");

    if (!container) return;

    container.innerHTML = "";

    levels.forEach((level, index) => {
        const number = index + 1;

        const unlocked =
            number <= saveData.unlockedLevel;

        const completed =
            saveData.completedLevels.includes(number);

        const card = document.createElement("button");

        card.className =
            "level-card" +
            (unlocked ? "" : " locked") +
            (completed ? " completed" : "");

        card.innerHTML = `
            <span class="level-number">${number}</span>
            <strong>${level.name}</strong>
            <small>
                ${completed ? "COMPLETED" : unlocked ? "PLAY NOW" : "LOCKED"}
            </small>
            <span>${unlocked ? "✦" : "🔒"}</span>
        `;

        card.disabled = !unlocked;

        card.addEventListener("click", () => {
            startLevel(number);
        });

        container.appendChild(card);
    });
}

/* ==========================================
   49. CHARACTER SYSTEM
========================================== */

function renderCharacters() {
    const container = $("charactersGrid");

    if (!container) return;

    container.innerHTML = "";

    characters.forEach((character, index) => {
        const unlocked =
            saveData.unlockedCharacters.includes(index);

        const selected =
            saveData.selectedCharacter === index;

        const card = document.createElement("div");

        card.className =
            "item-card" +
            (selected ? " selected" : "");

        card.innerHTML = `
            <div class="item-icon">${character.icon}</div>
            <strong>${character.name}</strong>
            <small>${character.description}</small>
            <button class="item-action">
                ${selected ? "SELECTED" : unlocked ? "SELECT" : "WATCH AD"}
            </button>
        `;

        const action = card.querySelector(".item-action");

        action.addEventListener("click", () => {
            if (unlocked) {
                saveData.selectedCharacter = index;
                saveGame();
                renderCharacters();
                return;
            }

            watchRewardAd(() => {
                saveData.unlockedCharacters.push(index);
                saveData.selectedCharacter = index;

                saveGame();
                renderCharacters();
            });
        });

        container.appendChild(card);
    });
}

/* ==========================================
   50. OUTFIT SYSTEM
========================================== */

function renderOutfits() {
    const container = $("outfitsGrid");

    if (!container) return;

    container.innerHTML = "";

    outfits.forEach((outfit, index) => {
        const unlocked =
            saveData.unlockedOutfits.includes(index);

        const selected =
            saveData.selectedOutfit === index;

        const card = document.createElement("div");

        card.className =
            "item-card" +
            (selected ? " selected" : "");

        card.innerHTML = `
            <div class="item-icon">${outfit.icon}</div>
            <strong>${outfit.name}</strong>
            <small>${outfit.description}</small>
            <button class="item-action">
                ${selected ? "SELECTED" : unlocked ? "SELECT" : "WATCH AD"}
            </button>
        `;

        const action = card.querySelector(".item-action");

        action.addEventListener("click", () => {
            if (unlocked) {
                saveData.selectedOutfit = index;
                saveGame();
                renderOutfits();
                return;
            }

            watchRewardAd(() => {
                saveData.unlockedOutfits.push(index);
                saveData.selectedOutfit = index;

                saveGame();
                renderOutfits();
            });
        });

        container.appendChild(card);
    });
}

/* ==========================================
   51. SKILL SYSTEM
========================================== */

function renderSkills() {
    const container = $("skillsGrid");

    if (!container) return;

    container.innerHTML = "";

    skills.forEach(skill => {
        const unlocked =
            saveData.skills[skill.id];

        const card = document.createElement("div");

        card.className =
            "item-card" +
            (unlocked ? " selected" : "");

        card.innerHTML = `
            <div class="item-icon">${skill.icon}</div>
            <strong>${skill.name}</strong>
            <small>${skill.description}</small>
            <small>🪙 ${skill.price} COINS</small>
            <button class="item-action">
                ${unlocked ? "UNLOCKED" : "UNLOCK"}
            </button>
        `;

        const action = card.querySelector(".item-action");

        action.addEventListener("click", () => {
            if (unlocked) return;

            if (saveData.coins < skill.price) {
                alert("Not enough coins!");
                return;
            }

            saveData.coins -= skill.price;
            saveData.skills[skill.id] = true;

            saveGame();
            updateCoinDisplays();
            renderSkills();
        });

        container.appendChild(card);
    });
}

/* ==========================================
   52. DAILY MISSIONS
========================================== */

function renderMissions() {
    const container = $("missionsList");

    if (!container) return;

    container.innerHTML = "";

    missions.forEach(mission => {
        const progress =
            saveData.missionProgress[mission.id] || 0;

        const completed =
            progress >= mission.target;

        const claimed =
            saveData.claimedMissions.includes(mission.id);

        const card = document.createElement("div");

        card.className =
            "mission-card" +
            (claimed ? " claimed" : "");

        card.innerHTML = `
            <div class="mission-info">
                <strong>${mission.title}</strong>
                <small>${mission.description}</small>
                <small>${Math.min(progress, mission.target)} / ${mission.target}</small>
            </div>
            <div class="mission-reward">
                <strong>🪙 ${mission.reward}</strong>
                <button class="mission-claim">
                    ${
                        claimed
                            ? "CLAIMED"
                            : completed
                                ? "CLAIM"
                                : "IN PROGRESS"
                    }
                </button>
            </div>
        `;

        const claimButton =
            card.querySelector(".mission-claim");

        claimButton.disabled =
            !completed || claimed;

        claimButton.addEventListener("click", () => {
            if (!completed || claimed) return;

            saveData.coins += mission.reward;
            saveData.claimedMissions.push(mission.id);

            saveGame();
            updateCoinDisplays();
            renderMissions();
        });

        container.appendChild(card);
    });
}
        }

        if (target === "charactersScreen") {
            renderCharacters();
        }

        if (target === "shopScreen") {
            renderShop();
        }

        if (target === "coinsScreen") {
            updateCoinDisplays();
        }

        if (target === "missionsScreen") {
            renderMissions();
        }

        showScreen(target);
    });
});

/* ==========================================
   48. BACK BUTTONS
========================================== */

document.querySelectorAll(".back-btn").forEach(button => {
    button.addEventListener("click", showHome);
});

/* ==========================================
   49. LEVEL SELECTION
========================================== */

function renderLevels() {
    const list = $("levelsList");

    if (!list) return;

    list.innerHTML = "";

    levels.forEach(level => {
        const unlocked = level.id <= saveData.unlockedLevel;
        const completed = saveData.completedLevels.includes(level.id);

        const card = document.createElement("div");

        card.className =
            "level-card " + (unlocked ? "unlocked" : "locked");

        const heading = document.createElement("h3");
        heading.textContent = level.id + ". " + level.name;

        const description = document.createElement("p");
        description.textContent =
            level.description + " · " + level.difficulty;

        const status = document.createElement("p");
        status.textContent = completed
            ? "✓ COMPLETED"
            : unlocked
                ? "AVAILABLE"
                : "🔒 LOCKED";

        const button = document.createElement("button");

        button.textContent = unlocked
            ? completed ? "PLAY AGAIN" : "PLAY LEVEL"
            : "LOCKED";

        button.disabled = !unlocked;

        button.addEventListener("click", () => {
            startLevel(level.id);
        });

        card.append(
            heading,
            description,
            status,
            button
        );

        list.appendChild(card);
    });
}

/* ==========================================
   50. CHARACTER DATA
========================================== */

const characterData = [
    {
        id: 0,
        name: "VALLEY EXPLORER",
        description: "The original adventurer.",
        icon: "🧭"
    },
    {
        id: 1,
        name: "SHADOW WARRIOR",
        description: "A mysterious valley warrior.",
        icon: "⚔️"
    }
];

/* ==========================================
   51. CHARACTER SELECTION
========================================== */

function renderCharacters() {
    const list = $("charactersList");

    if (!list) return;

    list.innerHTML = "";

    characterData.forEach(character => {
        const unlocked =
            saveData.unlockedCharacters.includes(character.id);

        const selected =
            saveData.selectedCharacter === character.id;

        const card = document.createElement("div");

        card.className =
            "character-card" +
            (selected ? " selected" : "");

        const icon = document.createElement("div");
        icon.className = "character-icon";
        icon.textContent = character.icon;

        const title = document.createElement("h3");
        title.textContent = character.name;

        const description = document.createElement("p");
        description.textContent = character.description;

        const button = document.createElement("button");

        button.textContent = selected
            ? "SELECTED"
            : unlocked
                ? "SELECT"
                : "UNLOCK WITH AD";

        button.addEventListener("click", () => {
            if (unlocked) {
                saveData.selectedCharacter = character.id;
                saveGame();
                renderCharacters();
                return;
            }

            showAdMessage();
        });

        card.append(icon, title, description, button);
        list.appendChild(card);
    });
}

/* ==========================================
   52. OUTFIT DATA
========================================== */

const outfitData = [
    {
        id: 0,
        name: "CLASSIC OUTFIT",
        description: "The original explorer look.",
        icon: "🥾"
    },
    {
        id: 1,
        name: "GOLDEN ARMOR",
        description: "A royal golden outfit.",
        icon: "🛡️"
    },
    {
        id: 2,
        name: "SHADOW SUIT",
        description: "A dark warrior outfit.",
        icon: "🌑"
    },
    {
        id: 3,
        name: "ARCTIC GEAR",
        description: "Made for frozen mountains.",
        icon: "❄️"
    }
];

/* ==========================================
   53. OUTFIT SHOP
========================================== */

function renderShop() {
    updateCoinDisplays();

    const list = $("shopList");

    if (list) {
        list.innerHTML = "";

        outfitData.forEach(outfit => {
            const unlocked =
                saveData.unlockedOutfits.includes(outfit.id);

            const selected =
                saveData.selectedOutfit === outfit.id;

            const card = document.createElement("div");

            card.className =
                "outfit-card" +
                (selected ? " selected" : "");

            const icon = document.createElement("div");
            icon.className = "character-icon";
            icon.textContent = outfit.icon;

            const title = document.createElement("h3");
            title.textContent = outfit.name;

            const description = document.createElement("p");
            description.textContent = outfit.description;

            const button = document.createElement("button");

            button.textContent = selected
                ? "SELECTED"
                : unlocked
                    ? "WEAR OUTFIT"
                    : "UNLOCK WITH AD";

            button.addEventListener("click", () => {
                if (unlocked) {
                    saveData.selectedOutfit = outfit.id;
                    saveGame();
                    renderShop();
                    return;
                }

                showAdMessage();
            });

            card.append(icon, title, description, button);
            list.appendChild(card);
        });
    }

    renderSkills();
}

/* ==========================================
   54. SKILL DATA
========================================== */

const skillData = [
    {
        id: "tripleBoost",
        name: "TRIPLE BOOST",
        description: "Improves your jumping power.",
        price: 5000
    },
    {
        id: "shield",
        name: "SHIELD SKILL",
        description: "Protects you from one hit per level.",
        price: 15000
    }
];

/* ==========================================
   55. SKILL SHOP
========================================== */

function renderSkills() {
    const list = $("skillsList");

    if (!list) return;

    list.innerHTML = "";

    skillData.forEach(skill => {
        const owned = saveData.skills[skill.id];

        const card = document.createElement("div");
        card.className = "skill-card";

        const title = document.createElement("h3");
        title.textContent = skill.name;

        const description = document.createElement("p");
        description.textContent = skill.description;

        const price = document.createElement("p");
        price.textContent = owned
            ? "OWNED"
            : "🪙 " + skill.price + " COINS";

        const button = document.createElement("button");

        button.textContent = owned ? "PURCHASED" : "BUY SKILL";
        button.disabled = owned;

        button.addEventListener("click", () => {
            if (saveData.coins < skill.price) {
                alert("Not enough coins!");
                return;
            }

            saveData.coins -= skill.price;
            saveData.skills[skill.id] = true;

            saveGame();

            updateCoinDisplays();
            renderSkills();
        });

        card.append(title, description, price, button);
        list.appendChild(card);
    });
}

/* ==========================================
   56. DAILY MISSION DATA
========================================== */

const missionData = [
    {
        id: 0,
        name: "PLAY A LEVEL",
        description: "Start one level.",
        type: "play",
        target: 1,
        reward: 100
    },
    {
        id: 1,
        name: "COIN COLLECTOR",
        description: "Collect 10 coins.",
        type: "coins",
        target: 10,
        reward: 100
    },
    {
        id: 2,
        name: "LEVEL CHAMPION",
        description: "Complete one level.",
        type: "complete",
        target: 1,
        reward: 100
    },
    {
        id: 3,
        name: "ADVENTURE TIME",
        description: "Start two levels.",
        type: "play",
        target: 2,
        reward: 100
    }
];

/* ==========================================
   57. DAILY RESET
========================================== */

function checkMissionReset() {
    const today = new Date().toDateString();

    if (saveData.missions.date !== today) {
        saveData.missions = {
            date: today,
            progress: [0, 0, 0, 0],
            claimed: [false, false, false, false]
        };

        saveGame();
    }

    if (!Array.isArray(saveData.missions.progress)) {
        saveData.missions.progress = [0, 0, 0, 0];
    }

    if (!Array.isArray(saveData.missions.claimed)) {
        saveData.missions.claimed = [false, false, false, false];
    }
}

/* ==========================================
   58. UPDATE MISSION PROGRESS
========================================== */

function updateMissionProgress(type, amount) {
    checkMissionReset();

    missionData.forEach(mission => {
        if (mission.type !== type) return;

        const index = mission.id;

        if (saveData.missions.claimed[index]) return;

        const current =
            saveData.missions.progress[index] || 0;

        saveData.missions.progress[index] =
            Math.min(
                mission.target,
                current + amount
            );
    });

    saveGame();
}

/* ==========================================
   59. CLAIM MISSION REWARD
========================================== */

function claimMission(index) {
    checkMissionReset();

    const mission = missionData[index];

    if (!mission) return;

    const progress =
        saveData.missions.progress[index] || 0;

    if (progress < mission.target) {
        alert("Mission is not completed yet.");
        return;
    }

    if (saveData.missions.claimed[index]) {
        return;
    }

    saveData.missions.claimed[index] = true;
    saveData.coins += mission.reward;

    saveGame();

    updateCoinDisplays();
    renderMissions();
}

/* ==========================================
   60. RENDER MISSIONS
========================================== */

function renderMissions() {
    checkMissionReset();

    const list = $("missionsList");

    if (!list) return;

    list.innerHTML = "";

    missionData.forEach(mission => {
        const index = mission.id;

        const progress =
            saveData.missions.progress[index] || 0;

        const claimed =
            saveData.missions.claimed[index];

        const complete = progress >= mission.target;

        const card = document.createElement("div");
        card.className = "mission-card";

        const title = document.createElement("h3");
        title.textContent = mission.name;

        const description = document.createElement("p");
        description.textContent = mission.description;

        const progressText = document.createElement("p");
        progressText.textContent =
            "PROGRESS: " +
            progress +
            " / " +
            mission.target;

        const rewardText = document.createElement("p");
        rewardText.textContent =
            "REWARD: " + mission.reward + " COINS";

        const button = document.createElement("button");

        button.textContent = claimed
            ? "CLAIMED"
            : complete
                ? "CLAIM REWARD"
                : "IN PROGRESS";

        button.disabled = claimed || !complete;

        button.addEventListener("click", () => {
            claimMission(index);
        });

        card.append(
            title,
            description,
            progressText,
            rewardText,
            button
        );

        list.appendChild(card);
    });

    updateMissionTimer();
}

/* ==========================================
   61. MISSION RESET TIMER
========================================== */

function updateMissionTimer() {
    const timer = $("missionTimer");

    if (!timer) return;

    const now = new Date();

    const tomorrow = new Date(now);
    tomorrow.setHours(24, 0, 0, 0);

    const remaining = Math.max(
        0,
        tomorrow.getTime() - now.getTime()
    );

    const hours = Math.floor(remaining / 3600000);

    const minutes = Math.floor(
        (remaining % 3600000) / 60000
    );

    const seconds = Math.floor(
        (remaining % 60000) / 1000
    );

    timer.textContent =
        "DAILY RESET IN: " +
        String(hours).padStart(2, "0") + ":" +
        String(minutes).padStart(2, "0") + ":" +
        String(seconds).padStart(2, "0");
}

/* ==========================================
   62. AD SYSTEM PLACEHOLDER
========================================== */

function showAdMessage() {
    alert(
        "Rewarded ads are not connected yet. " +
        "No reward has been added."
    );
}

/* ==========================================
   63. COIN REWARD AD BUTTONS
========================================== */

document.querySelectorAll(".ad-reward").forEach(button => {
    button.addEventListener("click", () => {
        const coins = Number(button.dataset.coins || 0);
        const ads = Number(button.dataset.ads || 1);

        if (coins <= 0 || ads <= 0) return;

        showAdMessage();
    });
});

/* ==========================================
   64. SKIP LEVEL AD
========================================== */

if ($("skipLevelAdBtn")) {
    $("skipLevelAdBtn").addEventListener("click", () => {
        showAdMessage();
    });
}

/* ==========================================
   65. INITIALIZE GAME
========================================== */

function initializeGame() {
    checkMissionReset();

    updateHome();
    updateCoinDisplays();
    updateHearts();

    renderLevels();
    renderCharacters();
    renderShop();
    renderMissions();

    if (gameTimeLabel) {
        gameTimeLabel.textContent = "00:00";
    }
}

/* ==========================================
   66. MISSION TIMER UPDATE
========================================== */

setInterval(() => {
    checkMissionReset();
    updateMissionTimer();
}, 1000);

/* ==========================================
   67. FINAL INITIALIZATION
========================================== */

initializeGame();

/* ==========================================
   LOST VALLEY — GAME.JS COMPLETE
   NADEEM & SONS
========================================== */

})();
