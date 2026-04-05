const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');

canvas.width = window.innerWidth;
canvas.height = window.innerHeight;

const stickman = new Stickman(canvas.width / 2, canvas.height / 2);
const teleport = new TeleportEffect();
const bulletSystem = new BulletSystem();

const keys = {};
let spacePressed = false;

document.addEventListener('keydown', (e) => {
    keys[e.key.toLowerCase()] = true;
    
    if (e.code === 'Space' && !spacePressed) {
        spacePressed = true;
        e.preventDefault();
        teleport.teleport(stickman, stickman.velocityX, stickman.velocityY);
    }
});

document.addEventListener('keyup', (e) => {
    keys[e.key.toLowerCase()] = false;
    if (e.code === 'Space') {
        spacePressed = false;
    }
});

canvas.addEventListener('mousemove', (e) => {
    const rect = canvas.getBoundingClientRect();
    stickman.setMousePosition(e.clientX - rect.left, e.clientY - rect.top);
});

canvas.addEventListener('mousedown', (e) => {
    if (e.button === 0) {
        bulletSystem.startFire();
    }
});

canvas.addEventListener('mouseup', (e) => {
    if (e.button === 0) {
        bulletSystem.stopFire();
    }
});

canvas.addEventListener('mouseleave', () => {
    bulletSystem.stopFire();
});

let lastTime = 0;

function gameLoop(timestamp) {
    const deltaTime = Math.min((timestamp - lastTime) / 1000, 0.05);
    lastTime = timestamp;
    
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    
    ctx.fillStyle = '#000000';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    
    teleport.update(deltaTime);
    teleport.draw(ctx, stickman);
    
    bulletSystem.fire(stickman, stickman.mouseX, stickman.mouseY, timestamp);
    bulletSystem.update(deltaTime);
    bulletSystem.draw(ctx);
    
    stickman.update(keys, deltaTime);
    const legData = stickman.updateLegs(deltaTime);
    stickman.draw(ctx, legData);
    
    requestAnimationFrame(gameLoop);
}

window.addEventListener('resize', () => {
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;
});

requestAnimationFrame(gameLoop);
