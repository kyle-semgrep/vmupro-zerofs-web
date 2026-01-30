// ooo Gives Zero Fs - Semgrep ZeroFs (Web Version)
// A supply chain security themed game

const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');

// Game constants
const SCREEN_WIDTH = 480;
const SCREEN_HEIGHT = 480;
const SCALE = 2; // Scale factor from VMU Pro (240x240)
const GRID_SIZE = 32; // 16 * SCALE
const GRID_WIDTH = 15;
const GRID_HEIGHT = 13;
const GRID_OFFSET_Y = 1;
const MOVE_DELAY = 150; // ms between moves
const WIN_SCORE = 200;
const BORDER_THICKNESS = 4;

// Direction constants
const DIR_UP = 1;
const DIR_DOWN = 2;
const DIR_LEFT = 3;
const DIR_RIGHT = 4;

// Game state constants
const STATE_TITLE = 1;
const STATE_PLAYING = 2;
const STATE_GAMEOVER = 3;
const STATE_WIN = 4;

// Colors
const COLOR_BLACK = '#000000';
const COLOR_WHITE = '#ffffff';
const COLOR_GREEN = '#00ff00';
const COLOR_DARK_GREEN = '#00b400';
const COLOR_DARKER_GREEN = '#006400';
const COLOR_DARKEST_GREEN = '#003200';
const COLOR_RED = '#ff0000';
const COLOR_YELLOW = '#ffff00';
const COLOR_CYAN = '#00ffff';

// Rainbow colors for title
const RAINBOW_COLORS = [
    '#ff0000', '#ff8000', '#ffff00', '#80ff00',
    '#00ff00', '#00ffff', '#0000ff', '#ff00ff'
];

// CVE list
const CVE_LIST = [
    "CVE-2021-44228", "CVE-2014-0160", "CVE-2017-5638", "CVE-2019-0708",
    "CVE-2021-34527", "CVE-2020-1472", "CVE-2017-0144", "CVE-2021-26855",
    "CVE-2018-7600", "CVE-2021-21972", "CVE-2020-0688", "CVE-2019-11510",
    "CVE-2021-22986", "CVE-2020-5902", "CVE-2021-27065", "CVE-2022-22965",
    "CVE-2023-44487", "CVE-2024-3094", "CVE-2021-3156", "CVE-2022-0847"
];

// Matrix characters
const MATRIX_CHARS = "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ!@#$%^&*(){}[]<>?/|~";

// Hidden S constants
const HIDDEN_S_COLOR = '#1a1a1a';
const HIDDEN_S_POINTS = 50;
const HIDDEN_S_SPAWN_CHANCE = 0.002;
const HIDDEN_S_DURATION = 5000;
const HIDDEN_S_MAX_SCORE = 150;

// Game state
let gameState = STATE_TITLE;
let snake = [];
let direction = DIR_RIGHT;
let nextDirection = DIR_RIGHT;
let food = { x: 0, y: 0 };
let obstacle = { x: 0, y: 0 };
let score = 0;
let lastMoveTime = 0;
let cveIndex = 0;

// Hidden S state
let hiddenS = { x: -1, y: -1, active: false, spawnTime: 0 };

// Popup state
let popupLeft = { active: false, message: '', startTime: 0, duration: 1000 };
let popupRight = { active: false, message1: '', message2: '', startTime: 0, duration: 1200 };

// Title screen state
let rainbowIndex = 0;
let lastColorChange = 0;
const COLOR_CHANGE_DELAY = 50;

// Matrix effect
let matrixColumns = [];
let lastMatrixUpdate = 0;
const MATRIX_UPDATE_DELAY = 80;
const MATRIX_COLS = 40;

// Audio context
let audioCtx = null;

// Initialize audio
function initAudio() {
    if (!audioCtx) {
        audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    }
}

// Play a tone
function playTone(frequency, duration, type = 'square', volume = 0.3) {
    if (!audioCtx) return;

    const oscillator = audioCtx.createOscillator();
    const gainNode = audioCtx.createGain();

    oscillator.connect(gainNode);
    gainNode.connect(audioCtx.destination);

    oscillator.type = type;
    oscillator.frequency.setValueAtTime(frequency, audioCtx.currentTime);

    gainNode.gain.setValueAtTime(volume, audioCtx.currentTime);
    gainNode.gain.exponentialRampToValueAtTime(0.01, audioCtx.currentTime + duration);

    oscillator.start(audioCtx.currentTime);
    oscillator.stop(audioCtx.currentTime + duration);
}

// Sound effects
function playEatSound() {
    playTone(523.25, 0.08, 'square', 0.2); // C5
}

function playDeathSound() {
    playTone(150, 0.4, 'sawtooth', 0.3);
}

function playSecretSound() {
    playTone(1046.5, 0.15, 'sine', 0.3); // C6
}

function playWinSound() {
    setTimeout(() => playTone(523.25, 0.15, 'triangle', 0.3), 0);
    setTimeout(() => playTone(659.25, 0.15, 'triangle', 0.3), 150);
    setTimeout(() => playTone(783.99, 0.15, 'triangle', 0.3), 300);
    setTimeout(() => playTone(1046.5, 0.4, 'triangle', 0.3), 450);
}

// Initialize matrix columns
function initMatrix() {
    matrixColumns = [];
    for (let i = 0; i < MATRIX_COLS; i++) {
        matrixColumns.push({
            y: Math.random() * -20 * 24,
            speed: 4 + Math.random() * 8,
            length: 4 + Math.floor(Math.random() * 8),
            chars: []
        });
        // Initialize trail characters
        for (let j = 0; j < matrixColumns[i].length; j++) {
            matrixColumns[i].chars.push(MATRIX_CHARS[Math.floor(Math.random() * MATRIX_CHARS.length)]);
        }
    }
}

// Update matrix effect
function updateMatrix() {
    for (let col of matrixColumns) {
        col.y += col.speed;

        if (col.y - col.length * 24 > SCREEN_HEIGHT) {
            col.y = Math.random() * -15 * 24;
            col.speed = 4 + Math.random() * 8;
            col.length = 4 + Math.floor(Math.random() * 8);
            col.chars = [];
            for (let j = 0; j < col.length; j++) {
                col.chars.push(MATRIX_CHARS[Math.floor(Math.random() * MATRIX_CHARS.length)]);
            }
        }

        // Randomly change characters
        if (Math.random() < 0.3) {
            const idx = Math.floor(Math.random() * col.length);
            col.chars[idx] = MATRIX_CHARS[Math.floor(Math.random() * MATRIX_CHARS.length)];
        }
    }
}

// Draw matrix effect
function drawMatrix() {
    ctx.font = '14px Courier New';
    const colWidth = SCREEN_WIDTH / MATRIX_COLS;

    for (let i = 0; i < MATRIX_COLS; i++) {
        const col = matrixColumns[i];
        const x = i * colWidth;

        for (let j = 0; j < col.length; j++) {
            const charY = col.y - j * 24;

            if (charY >= 0 && charY < SCREEN_HEIGHT) {
                const brightness = 1.0 - (j / col.length);

                if (j === 0) {
                    ctx.fillStyle = COLOR_GREEN;
                } else if (brightness > 0.6) {
                    ctx.fillStyle = COLOR_DARK_GREEN;
                } else if (brightness > 0.3) {
                    ctx.fillStyle = COLOR_DARKER_GREEN;
                } else {
                    ctx.fillStyle = COLOR_DARKEST_GREEN;
                }

                ctx.fillText(col.chars[j], x, charY);
            }
        }
    }
}

// Check if position is on snake
function isOnSnake(x, y) {
    return snake.some(seg => seg.x === x && seg.y === y);
}

// Find empty position
function findEmptyPosition() {
    let attempts = 0;
    const maxAttempts = GRID_WIDTH * GRID_HEIGHT;

    while (attempts < maxAttempts) {
        const x = Math.floor(Math.random() * GRID_WIDTH);
        const y = Math.floor(Math.random() * GRID_HEIGHT);

        if (!isOnSnake(x, y) &&
            !(obstacle.x === x && obstacle.y === y) &&
            !(food.x === x && food.y === y) &&
            !(hiddenS.active && hiddenS.x === x && hiddenS.y === y)) {
            return { x, y };
        }
        attempts++;
    }

    // Fallback: scan grid
    for (let x = 0; x < GRID_WIDTH; x++) {
        for (let y = 0; y < GRID_HEIGHT; y++) {
            if (!isOnSnake(x, y) &&
                !(obstacle.x === x && obstacle.y === y) &&
                !(food.x === x && food.y === y)) {
                return { x, y };
            }
        }
    }

    return { x: -1, y: -1 };
}

// Spawn food
function spawnFood() {
    const pos = findEmptyPosition();
    if (pos.x >= 0) {
        food.x = pos.x;
        food.y = pos.y;
    }
}

// Move obstacle
function moveObstacle() {
    const pos = findEmptyPosition();
    if (pos.x >= 0) {
        obstacle.x = pos.x;
        obstacle.y = pos.y;
    }
}

// Try to spawn hidden S
function trySpawnHiddenS() {
    if (score >= HIDDEN_S_MAX_SCORE) {
        hiddenS.active = false;
        return;
    }

    if (hiddenS.active) {
        if (Date.now() - hiddenS.spawnTime > HIDDEN_S_DURATION) {
            hiddenS.active = false;
        }
        return;
    }

    if (Math.random() < HIDDEN_S_SPAWN_CHANCE) {
        const pos = findEmptyPosition();
        if (pos.x >= 0) {
            hiddenS.x = pos.x;
            hiddenS.y = pos.y;
            hiddenS.active = true;
            hiddenS.spawnTime = Date.now();
        }
    }
}

// Get next CVE
function getNextCVE() {
    const cve = CVE_LIST[cveIndex];
    cveIndex = (cveIndex + 1) % CVE_LIST.length;
    return cve;
}

// Show popups
function showPopupLeft(message) {
    popupLeft.active = true;
    popupLeft.message = message;
    popupLeft.startTime = Date.now();
}

function showPopupRight(cve) {
    popupRight.active = true;
    popupRight.message1 = cve;
    popupRight.message2 = "True Positive!";
    popupRight.startTime = Date.now();
}

// Initialize game
function initGame() {
    snake = [];
    const startX = Math.floor(GRID_WIDTH / 2);
    const startY = Math.floor(GRID_HEIGHT / 2);

    snake.push({ x: startX, y: startY });
    snake.push({ x: startX - 1, y: startY });
    snake.push({ x: startX - 2, y: startY });

    direction = DIR_RIGHT;
    nextDirection = DIR_RIGHT;
    score = 0;
    gameState = STATE_PLAYING;
    lastMoveTime = Date.now();
    cveIndex = 0;

    obstacle.x = -1;
    obstacle.y = -1;
    food.x = -1;
    food.y = -1;
    hiddenS.active = false;
    popupLeft.active = false;
    popupRight.active = false;

    spawnFood();
    moveObstacle();
}

// Convert grid to screen coordinates
function gridToScreen(gx, gy) {
    return {
        x: gx * GRID_SIZE,
        y: (gy + GRID_OFFSET_Y) * GRID_SIZE
    };
}

// Get playfield bounds
function getPlayfieldBounds() {
    return {
        x1: 0,
        y1: GRID_OFFSET_Y * GRID_SIZE,
        x2: GRID_WIDTH * GRID_SIZE,
        y2: (GRID_HEIGHT + GRID_OFFSET_Y) * GRID_SIZE
    };
}

// Update game logic
function updateGame() {
    if (gameState !== STATE_PLAYING) return;

    trySpawnHiddenS();

    // Update popups
    if (popupLeft.active && Date.now() - popupLeft.startTime > popupLeft.duration) {
        popupLeft.active = false;
    }
    if (popupRight.active && Date.now() - popupRight.startTime > popupRight.duration) {
        popupRight.active = false;
    }

    const now = Date.now();
    if (now - lastMoveTime < MOVE_DELAY) return;
    lastMoveTime = now;

    direction = nextDirection;

    const head = snake[0];
    const newHead = { x: head.x, y: head.y };

    switch (direction) {
        case DIR_UP: newHead.y--; break;
        case DIR_DOWN: newHead.y++; break;
        case DIR_LEFT: newHead.x--; break;
        case DIR_RIGHT: newHead.x++; break;
    }

    // Check wall collision
    if (newHead.x < 0 || newHead.x >= GRID_WIDTH ||
        newHead.y < 0 || newHead.y >= GRID_HEIGHT) {
        gameState = STATE_GAMEOVER;
        playDeathSound();
        return;
    }

    // Check obstacle collision
    if (newHead.x === obstacle.x && newHead.y === obstacle.y) {
        gameState = STATE_GAMEOVER;
        playDeathSound();
        return;
    }

    // Check self collision
    if (isOnSnake(newHead.x, newHead.y)) {
        gameState = STATE_GAMEOVER;
        playDeathSound();
        return;
    }

    snake.unshift(newHead);

    // Check hidden S collision
    if (hiddenS.active && newHead.x === hiddenS.x && newHead.y === hiddenS.y) {
        score += HIDDEN_S_POINTS;
        hiddenS.active = false;
        playSecretSound();
        showPopupLeft("+50 Secret Found");

        if (score >= WIN_SCORE) {
            gameState = STATE_WIN;
            playWinSound();
            return;
        }
    }

    // Check food collision
    if (newHead.x === food.x && newHead.y === food.y) {
        score += 10;
        playEatSound();
        showPopupRight(getNextCVE());

        if (score >= WIN_SCORE) {
            gameState = STATE_WIN;
            playWinSound();
            return;
        }

        spawnFood();
        moveObstacle();
    } else {
        snake.pop();
    }
}

// Draw title screen
function drawTitle() {
    const now = Date.now();

    // Update matrix
    if (now - lastMatrixUpdate > MATRIX_UPDATE_DELAY) {
        updateMatrix();
        lastMatrixUpdate = now;
    }

    // Update rainbow
    if (now - lastColorChange > COLOR_CHANGE_DELAY) {
        rainbowIndex = (rainbowIndex + 1) % RAINBOW_COLORS.length;
        lastColorChange = now;
    }

    ctx.fillStyle = COLOR_BLACK;
    ctx.fillRect(0, 0, SCREEN_WIDTH, SCREEN_HEIGHT);

    drawMatrix();

    // Semi-transparent box
    ctx.fillStyle = 'rgba(0, 0, 0, 0.8)';
    ctx.fillRect(20, 100, SCREEN_WIDTH - 40, 200);

    // Title text
    ctx.fillStyle = RAINBOW_COLORS[rainbowIndex];
    ctx.font = 'bold 64px Courier New';
    ctx.textAlign = 'center';
    ctx.fillText('ooo', SCREEN_WIDTH / 2, 160);
    ctx.fillText('Gives', SCREEN_WIDTH / 2, 220);
    ctx.fillText('Zero Fs', SCREEN_WIDTH / 2, 280);

    // Instructions
    ctx.fillStyle = COLOR_WHITE;
    ctx.font = '24px Courier New';
    ctx.fillText('Press SPACE to', SCREEN_WIDTH / 2, 360);
    ctx.fillText('start the scan', SCREEN_WIDTH / 2, 390);

    ctx.textAlign = 'left';
}

// Draw playfield border
function drawPlayfieldBorder(color = COLOR_WHITE) {
    const bounds = getPlayfieldBounds();
    ctx.strokeStyle = color;
    ctx.lineWidth = BORDER_THICKNESS;
    ctx.strokeRect(bounds.x1, bounds.y1, bounds.x2 - bounds.x1, bounds.y2 - bounds.y1);
}

// Draw popups
function drawPopups() {
    ctx.font = '20px Courier New';

    if (popupLeft.active) {
        const elapsed = Date.now() - popupLeft.startTime;
        const progress = elapsed / popupLeft.duration;
        const alpha = progress > 0.7 ? 1 - ((progress - 0.7) / 0.3) : 1;
        const y = SCREEN_HEIGHT - 50 - progress * 20;

        ctx.fillStyle = `rgba(0, 255, 255, ${alpha})`;
        ctx.fillText(popupLeft.message, 10, y);
    }

    if (popupRight.active) {
        const elapsed = Date.now() - popupRight.startTime;
        const progress = elapsed / popupRight.duration;
        const alpha = progress > 0.7 ? 1 - ((progress - 0.7) / 0.3) : 1;
        const y = SCREEN_HEIGHT - 56 - progress * 20;

        ctx.fillStyle = `rgba(0, 255, 0, ${alpha})`;
        ctx.fillText(popupRight.message1, 10, y);
        ctx.fillText(popupRight.message2, 260, y);
    }
}

// Draw game
function drawGame() {
    ctx.fillStyle = COLOR_BLACK;
    ctx.fillRect(0, 0, SCREEN_WIDTH, SCREEN_HEIGHT);

    drawPlayfieldBorder();

    ctx.font = 'bold 24px Courier New';

    // Score
    ctx.fillStyle = COLOR_WHITE;
    ctx.fillText('Score: ' + score, 4, 24);

    // Hidden S
    if (hiddenS.active) {
        const pos = gridToScreen(hiddenS.x, hiddenS.y);
        ctx.fillStyle = HIDDEN_S_COLOR;
        ctx.fillText('S', pos.x + 8, pos.y + 24);
    }

    // Food (green O)
    const foodPos = gridToScreen(food.x, food.y);
    ctx.fillStyle = COLOR_GREEN;
    ctx.fillText('O', foodPos.x + 8, foodPos.y + 24);

    // Obstacle (yellow F)
    const obsPos = gridToScreen(obstacle.x, obstacle.y);
    ctx.fillStyle = COLOR_YELLOW;
    ctx.fillText('F', obsPos.x + 8, obsPos.y + 24);

    // Snake (green O's)
    ctx.fillStyle = COLOR_GREEN;
    for (const segment of snake) {
        const pos = gridToScreen(segment.x, segment.y);
        ctx.fillText('O', pos.x + 8, pos.y + 24);
    }

    drawPopups();
}

// Draw game over
function drawGameOver() {
    ctx.fillStyle = COLOR_BLACK;
    ctx.fillRect(0, 0, SCREEN_WIDTH, SCREEN_HEIGHT);

    // Green border
    ctx.strokeStyle = COLOR_GREEN;
    ctx.lineWidth = 4;
    ctx.strokeRect(50, 160, SCREEN_WIDTH - 100, 220);

    ctx.textAlign = 'center';

    ctx.fillStyle = COLOR_RED;
    ctx.font = 'bold 48px Courier New';
    ctx.fillText('GAME OVER', SCREEN_WIDTH / 2, 220);

    ctx.fillStyle = COLOR_WHITE;
    ctx.font = '28px Courier New';
    ctx.fillText('Score: ' + score, SCREEN_WIDTH / 2, 280);

    ctx.fillStyle = COLOR_GREEN;
    ctx.font = '24px Courier New';
    ctx.fillText('SPACE to Restart', SCREEN_WIDTH / 2, 330);
    ctx.fillText('ESC for Title', SCREEN_WIDTH / 2, 360);

    ctx.textAlign = 'left';
}

// Draw win screen
function drawWin() {
    ctx.fillStyle = COLOR_BLACK;
    ctx.fillRect(0, 0, SCREEN_WIDTH, SCREEN_HEIGHT);

    // Green border
    ctx.strokeStyle = COLOR_GREEN;
    ctx.lineWidth = 4;
    ctx.strokeRect(20, 130, SCREEN_WIDTH - 40, 260);

    ctx.textAlign = 'center';

    ctx.fillStyle = COLOR_GREEN;
    ctx.font = 'bold 48px Courier New';
    ctx.fillText('Scan', SCREEN_WIDTH / 2, 190);
    ctx.fillText('Complete!', SCREEN_WIDTH / 2, 250);

    ctx.fillStyle = COLOR_WHITE;
    ctx.font = '28px Courier New';
    ctx.fillText('Score: ' + score, SCREEN_WIDTH / 2, 310);

    ctx.font = '24px Courier New';
    ctx.fillText('SPACE to Restart', SCREEN_WIDTH / 2, 355);
    ctx.fillText('ESC for Title', SCREEN_WIDTH / 2, 385);

    ctx.textAlign = 'left';
}

// Main draw
function draw() {
    switch (gameState) {
        case STATE_TITLE:
            drawTitle();
            break;
        case STATE_PLAYING:
            drawGame();
            break;
        case STATE_GAMEOVER:
            drawGameOver();
            break;
        case STATE_WIN:
            drawWin();
            break;
    }
}

// Handle keyboard input
document.addEventListener('keydown', (e) => {
    // Initialize audio on first interaction
    initAudio();

    if (gameState === STATE_TITLE) {
        if (e.code === 'Space' || e.code === 'Enter') {
            initGame();
        }
        return;
    }

    if (gameState === STATE_GAMEOVER || gameState === STATE_WIN) {
        if (e.code === 'Space' || e.code === 'Enter') {
            initGame();
        } else if (e.code === 'Escape') {
            gameState = STATE_TITLE;
        }
        return;
    }

    // Playing state
    switch (e.code) {
        case 'ArrowUp':
        case 'KeyW':
            if (direction !== DIR_DOWN) nextDirection = DIR_UP;
            break;
        case 'ArrowDown':
        case 'KeyS':
            if (direction !== DIR_UP) nextDirection = DIR_DOWN;
            break;
        case 'ArrowLeft':
        case 'KeyA':
            if (direction !== DIR_RIGHT) nextDirection = DIR_LEFT;
            break;
        case 'ArrowRight':
        case 'KeyD':
            if (direction !== DIR_LEFT) nextDirection = DIR_RIGHT;
            break;
        case 'Escape':
            gameState = STATE_TITLE;
            break;
    }
});

// Game loop
function gameLoop() {
    updateGame();
    draw();
    requestAnimationFrame(gameLoop);
}

// Start
initMatrix();
gameLoop();
