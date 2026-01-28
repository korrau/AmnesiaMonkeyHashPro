const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');

canvas.width = Math.min(800, window.innerWidth - 40);
canvas.height = Math.min(600, window.innerHeight - 200);

const WORLD_WIDTH = 2000;
const WORLD_HEIGHT = canvas.height;

// Игровые объекты
let player = {
    x: 100, y: 100, vx: 0, vy: 0,
    width: 40, height: 50,
    onGround: false, facing: 1,
    frame: 0, animTime: 0
};

let camera = { x: 0, y: 0 };
let keys = {};
let bananas = [];
let enemies = [];
let platforms = [];
let puzzles = [];
let gameState = 'playing'; // playing, puzzle, win
let score = { bananas: 0, lives: 3, memory: 0, level: 1 };

// Платформы уровня
const LEVELS = [
    // Уровень 1
    [
        {x:0,y:500,w:2000,h:100}, {x:200,y:400,w:150,h:20}, {x:400,y:300,w:150,h:20},
        {x:600,y:450,w:100,h:20}, {x:800,y:350,w:150,h:20}, {x:1100,y:400,w:200,h:20},
        {x:1500,y:250,w:500,h:20}, // Финиш
    ],
    // Уровень 2 (сложнее)
    [
        {x:0,y:500,w:2000,h:100}, {x:150,y:450,w:100,h:20}, {x:300,y:350,w:120,h:20},
        {x:500,y:250,w:100,h:20}, {x:650,y:400,w:80,h:20}, {x:850,y:300,w:150,h:20},
        {x:1100,y:200,w:200,h:20}, {x:1500,y:150,w:500,h:20},
    ]
];

// Головоломки
const PUZZLES = [
    {q:"Какой фрукт любит обезьяна?", a:"банан", hash:"banana_hash"},
    {q:"Где живет обезьяна?", a:"джунгли", hash:"jungle_hash"},
    {q:"Что собирает обезьяна?", a:"бананы", hash:"bananas_hash"},
    {q:"Как обезьяна передвигается?", a:"прыгает", hash:"jump_hash"},
    {q:"Кто враг обезьяны?", a:"змея", hash:"snake_hash"},
    {q:"Что ест обезьяна?", a:"фрукты", hash:"fruits_hash"},
    {q:"Где спит обезьяна?", a:"на дереве", hash:"tree_hash"},
    {q:"Как зовут детенышей?", a:"мартышки", hash:"monkeys_hash"},
    {q:"Что качает обезьяна?", a:"лианы", hash:"vines_hash"},
    {q:"Лучший друг обезьяны?", a:"попугай", hash:"parrot_hash"}
];

// Инициализация
function init() {
    platforms = LEVELS[0].map(p => ({...p}));
    spawnBananas();
    spawnEnemies();
    spawnPuzzles();
    updateUI();
}

// Физика и управление
const GRAVITY = 0.8;
const JUMP = -16;
const SPEED = 0.6;
const FRICTION = 0.85;

function update() {
    if (gameState !== 'playing') return;

    // Управление
    player.vx *= FRICTION;
    if (keys.left || keys.a) player.vx = -SPEED;
    if (keys.right || keys.d) player.vx = SPEED;
    if ((keys.up || keys.w || keys.space) && player.onGround) {
        player.vy = JUMP;
        player.onGround = false;
    }

    // Гравитация
    player.vy += GRAVITY;
    player.y += player.vy;
    player.x += player.vx;

    // Границы мира
    if (player.x < 0) player.x = 0;
    if (player.x > WORLD_WIDTH - player.width) player.x = WORLD_WIDTH - player.width;

    // Столкновения с платформами
    player.onGround = false;
    platforms.forEach(platform => {
        if (player.x < platform.x + platform.w &&
            player.x + player.width > platform.x &&
            player.y + player.height > platform.y &&
            player.y + player.height - player.vy <= platform.y) {
            player.y = platform.y - player.height;
            player.vy = 0;
            player.onGround = true;
        }
    });

    // Камера
    camera.x = player.x - canvas.width / 2;
    if (camera.x < 0) camera.x = 0;
    if (camera.x > WORLD_WIDTH - canvas.width) camera.x = WORLD_WIDTH - canvas.width;

    // Коллизии с объектами
    checkCollisions();
    updateAnimations();
}

// Коллизии
function checkCollisions() {
    // Бананы
    bananas = bananas.filter(banana => {
        if (Math.abs(player.x - banana.x) < 30 && Math.abs(player.y - banana.y) < 30) {
            score.bananas++;
            score.lives = Math.min(5, score.lives + 1);
            playSound('collect');
            updateUI();
            return false;
        }
        return true;
    });

    // Враги
    enemies.forEach(enemy => {
        if (Math.abs(player.x - enemy.x) < 40 && Math.abs(player.y - enemy.y) < 40) {
            score.lives--;
            playSound('hurt');
            updateUI();
            if (score.lives <= 0) gameOver();
        }
    });

    // Головоломки
    puzzles.forEach(puzzle => {
        if (Math.abs(player.x - puzzle.x) < 50 && Math.abs(player.y - puzzle.y) < 50) {
            showPuzzle(puzzle.id);
        }
    });

    // Финиш уровня
    if (player.x > 1800 && score.memory >= 5) {
        nextLevel();
    }
}

// Головоломки
let currentPuzzle = 0;
function showPuzzle(id) {
    currentPuzzle = id;
    const puzzle = PUZZLES[id];
    document.getElementById('puzzleQuestion').textContent = puzzle.q;
    document.getElementById('puzzleHash').textContent = puzzle.hash;
    document.getElementById('puzzlePopup').style.display = 'block';
    gameState = 'puzzle';
    document.getElementById('puzzleAnswer').focus();
}

window.checkPuzzle = function() {
    const answer = document.getElementById('puzzleAnswer').value.toLowerCase().trim();
    const puzzle = PUZZLES[currentPuzzle];
    if (answer === puzzle.a) {
        score.memory++;
        playSound('success');
        closePuzzle();
        updateUI();
        if (score.memory >= 10) winGame();
    } else {
        score.lives--;
        playSound('wrong');
        updateUI();
        if (score.lives <= 0) gameOver();
    }
};

window.useBanana = function() {
    if (score.bananas > 0) {
        score.bananas--;
        alert(`💡 Подсказка: ответ "${PUZZLES[currentPuzzle].a}"`);
        updateUI();
    }
};

window.closePuzzle = function() {
    document.getElementById('puzzlePopup').style.display = 'none';
    gameState = 'playing';
    document.getElementById('puzzleAnswer').value = '';
};

function spawnBananas() { bananas = [{x:300,y:350},{x:500,y:250},{x:850,y:300},{x:1200,y:350},{x:1600,y:200}]; }
function spawnEnemies() { enemies = [{x:450,y:380,vx:1},{x:950,y:330,vx:-1},{x:1300,y:380,vx:1}]; }
function spawnPuzzles() { puzzles = [{x:250,y:370,id:0},{x:650,y:430,id:1},{x:900,y:330,id:2},{x:1150,y:380,id:3},{x:1550,y:230,id:4}]; }

function nextLevel() {
    score.level++;
    player.x = 100;
    platforms = LEVELS[score.level-1] ? LEVELS[score.level-1].map(p => ({...p})) : platforms;
    spawnBananas();
    spawnEnemies();
    spawnPuzzles();
    playSound('levelup');
}

function winGame() {
    gameState = 'win';
    document.getElementById('winScreen').style.display = 'block';
}

function gameOver() {
    gameState = 'gameover';
    score.lives = 3;
    setTimeout(restartGame, 2000);
}

window.restartGame = function() {
    score = {bananas:0, lives:3, memory:0, level:1};
    player.x = 100; player.y = 100;
    gameState = 'playing';
    document.getElementById('winScreen').style.display = 'none';
    platforms = LEVELS[0].map(p => ({...p}));
    spawnBananas(); spawnEnemies(); spawnPuzzles();
    updateUI();
};

function updateAnimations() {
    player.animTime++;
    if (player.vx !== 0 || !player.onGround) {
        player.frame = Math.floor(player.animTime / 10) % 4;
    }
}

function playSound(type) {
    // Визуальные эффекты вместо звука
    if (type === 'collect') canvas.style.boxShadow = '0 0 30px gold';
    setTimeout(() => canvas.style.boxShadow = '0 10px 30px rgba(0,0,0,0.5)', 200);
}

function updateUI() {
    document.getElementById('bananas').textContent = score.bananas;
    document.getElementById('lives').textContent = score.lives;
    document.getElementById('memory').textContent = score.memory + '/10';
    document.getElementById('level').textContent = score.level;
}

// Сенсорное управление
document.getElementById('leftBtn').ontouchstart = () => keys.left = true;
document.getElementById('leftBtn').ontouchend = () => keys.left = false;
document.getElementById('rightBtn').ontouchstart = () => keys.right = true;
document.getElementById('rightBtn').ontouchend = () => keys.right = false;
document.getElementById('jumpBtn').ontouchstart = () => keys.up = true;
document.getElementById('jumpBtn').ontouchend = () => keys.up = false;

// Клавиатура
window.addEventListener('keydown', e => {
    keys[e.key.toLowerCase()] = true;
    if (e.key === ' ') keys.space = true;
});
window.addEventListener('keyup', e => {
    keys[e.key.toLowerCase()] = false;
    if (e.key === ' ') keys.space = false;
});

// Рендер
function render() {
    // Очистка
    ctx.fillStyle = '#87CEEB';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // Парallax небо/облака
    ctx.fillStyle = '#98D8E9';
    ctx.fillRect(0, 0, canvas.width, 200);
    
    // Деревья (парallax)
    ctx.fillStyle = '#228B22';
    ctx.fillRect(-camera.x * 0.3, 100, WORLD_WIDTH, 150);
    ctx.fillRect(-camera.x * 0.5, 50, WORLD_WIDTH, 100);

    // Платформы
    ctx.fillStyle = '#8B4513';
    platforms.forEach(p => {
        ctx.fillRect(p.x - camera.x, p.y, p.w, p.h);
        ctx.fillStyle = '#654321';
        ctx.fillRect(p.x - camera.x, p.y, p.w, 5);
        ctx.fillStyle = '#8B4513';
    });

    // Бананы
    ctx.fillStyle = 'gold';
    bananas.forEach(banana => {
        ctx.save();
        ctx.translate(banana.x - camera.x + 15, banana.y - 10);
        ctx.rotate(Math.sin(Date.now() * 0.01) * 0.2);
        ctx.fillRect(-10, -5, 20, 10);
        ctx.fillRect(-5, -15, 10, 15);
        ctx.restore();
    });

    // Враги (змеи)
    ctx.fillStyle = '#228B22';
    enemies.forEach(enemy => {
        ctx.fillRect(enemy.x - camera.x, enemy.y, 30, 20);
        ctx.fillStyle = '#006400';
        ctx.fillRect(enemy.x - camera.x + 5, enemy.y + 5, 20, 10);
    });

    // Головоломки
    ctx.fillStyle = '#FF69B4';
    puzzles.forEach(puzzle => {
        ctx.fillRect(puzzle.x - camera.x - 10, puzzle.y - 20, 20, 20);
        ctx.fillStyle = 'white';
        ctx.font = '12px Arial';
        ctx.fillText('?', puzzle.x - camera.x - 3, puzzle.y - 5);
    });

    // Игрок (обезьяна)
    ctx.save();
    ctx.translate(player.x - camera.x + player.width/2, player.y + player.height/2);
    if (player.facing < 0) ctx.scale(-1, 1);
    
    // Тело
    ctx.fillStyle = '#D2691E';
    ctx.fillRect(-player.width/2, -player.height/2, player.width, player.height);
    
    // Голова
    ctx.fillStyle = '#DEB887';
    ctx.beginPath();
    ctx.arc(0, -player.height/2 - 10, 18, 0, Math.PI*2);
    ctx.fill();
    
    // Глаза
    ctx.fillStyle = 'black';
    ctx.beginPath();
    ctx.arc(-8, -player.height/2 - 12, 4, 0, Math.PI*2);
    ctx.arc(8, -player.height/2 - 12, 4, 0, Math.PI*2);
    ctx.fill();
    
    // Ноги (анимация бега)
    ctx.fillStyle = '#8B4513';
    const legOffset = player.onGround && player.vx ? Math.sin(player.animTime * 0.3) * 5 : 0;
    ctx.fillRect(-12, player.height/2 - 15 + legOffset, 8, 20);
    ctx.fillRect(4, player.height/2 - 15 - legOffset, 8, 20);
    
    ctx.restore();
}

// Игровой цикл
function gameLoop() {
    update();
    render();
    requestAnimationFrame(gameLoop);
}

// Запуск
init();
gameLoop();
