class Bullet {
    constructor(x, y, targetX, targetY) {
        this.x = x;
        this.y = y;
        this.speed = 25;
        this.radius = 4;
        this.life = 1;
        this.damage = 10;
        
        const angle = Math.atan2(targetY - y, targetX - x);
        this.velocityX = Math.cos(angle) * this.speed;
        this.velocityY = Math.sin(angle) * this.speed;
    }
    
    update(deltaTime) {
        this.x += this.velocityX;
        this.y += this.velocityY;
        this.life -= deltaTime * 0.5;
        return this.life > 0 && 
               this.x > -50 && this.x < window.innerWidth + 50 &&
               this.y > -50 && this.y < window.innerHeight + 50;
    }
    
    draw(ctx) {
        ctx.save();
        ctx.globalAlpha = Math.max(0, this.life);
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 2;
        ctx.lineCap = 'round';
        
        const tailLength = 15;
        const tailX = this.x - (this.velocityX / this.speed) * tailLength;
        const tailY = this.y - (this.velocityY / this.speed) * tailLength;
        
        ctx.beginPath();
        ctx.moveTo(tailX, tailY);
        ctx.lineTo(this.x, this.y);
        ctx.stroke();
        
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(this.x, this.y, this.radius, 0, Math.PI * 2);
        ctx.fill();
        
        ctx.restore();
    }
}

class BulletSystem {
    constructor() {
        this.bullets = [];
        this.fireRate = 0.03;
        this.lastFireTime = 0;
        this.isFiring = false;
    }
    
    fire(stickman, mouseX, mouseY, currentTime) {
        if (!this.isFiring) return;
        
        if (currentTime - this.lastFireTime < this.fireRate * 1000) return;
        this.lastFireTime = currentTime;
        
        const shoulderY = stickman.y - stickman.bodyLength * 0.8;
        
        for (let i = 0; i < 3; i++) {
            const spreadX = (Math.random() - 0.5) * 10;
            const spreadY = (Math.random() - 0.5) * 10;
            
            const bullet = new Bullet(
                stickman.x + spreadX,
                shoulderY + spreadY,
                mouseX + spreadX,
                mouseY + spreadY
            );
            this.bullets.push(bullet);
        }
    }
    
    startFire() {
        this.isFiring = true;
    }
    
    stopFire() {
        this.isFiring = false;
    }
    
    update(deltaTime) {
        for (let i = this.bullets.length - 1; i >= 0; i--) {
            if (!this.bullets[i].update(deltaTime)) {
                this.bullets.splice(i, 1);
            }
        }
    }
    
    draw(ctx) {
        for (const bullet of this.bullets) {
            bullet.draw(ctx);
        }
    }
}
