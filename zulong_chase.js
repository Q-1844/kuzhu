class DragonChaseController {
    constructor(vMouse, config) {
        this.vMouse = vMouse;
        this.config = config;
        
        this.isChasing = false;
        this.baseChaseSpeed = 400;
        this.maxChaseSpeed = 700;
        this.playerX = 0;
        this.playerY = 0;
        this.detectionRange = 500;
        this.wasHit = false;
        this.hitTimer = 0;
        this.hitDuration = 4;
        this.startupDelay = 1.5;
        
        this.chaseState = 'chasePatrol';
        this.chaseStateTimer = 0;
        this.chaseStateDuration = 1;
        this.chaseSpeed = 350;
        this.slitherAmp = 50;
        this.slitherSpd = 5;
        this.chaseAngle = 0;
    }
    
    setPlayerPosition(x, y) {
        this.playerX = x;
        this.playerY = y;
    }
    
    onHit() {
        this.wasHit = true;
        this.hitTimer = this.hitDuration;
        if (!this.isChasing) {
            this.startChasing();
        }
    }
    
    startChasing() {
        if (!isFinite(this.playerX) || !isFinite(this.playerY)) {
            return;
        }
        if (!isFinite(this.vMouse.x) || !isFinite(this.vMouse.y)) {
            return;
        }
        
        this.isChasing = true;
        const dx = this.playerX - this.vMouse.x;
        const dy = this.playerY - this.vMouse.y;
        this.chaseAngle = Math.atan2(dy, dx);
        this._setChaseState('chaseSwim');
    }
    
    stopChasing() {
        this.isChasing = false;
        this.vMouse.state = 'patrol';
        this.vMouse.stateTimer = 0;
        this.vMouse.stateDuration = 4 + Math.random() * 6;
        this.vMouse.speed = 150 + Math.random() * 200;
        this.vMouse.slitherAmp = 50 + Math.random() * 40;
        this.vMouse.slitherSpd = 5 + Math.random() * 3;
    }
    
    _setChaseState(state) {
        this.chaseState = state;
        this.chaseStateTimer = 0;
        
        switch (state) {
            case 'chasePatrol':
                this.chaseStateDuration = 1.5 + Math.random() * 2;
                this.chaseSpeed = 350 + Math.random() * 150;
                if (Math.random() < 0.35) {
                    this.slitherAmp = 60 + Math.random() * 40;
                    this.slitherSpd = 5 + Math.random() * 2;
                } else {
                    this.slitherAmp = 30 + Math.random() * 20;
                    this.slitherSpd = 4 + Math.random() * 2;
                }
                break;
            case 'chaseSwim':
                this.chaseStateDuration = 0.8 + Math.random() * 1.2;
                this.chaseSpeed = 500 + Math.random() * 200;
                this.slitherAmp = 80 + Math.random() * 50;
                this.slitherSpd = 7 + Math.random() * 3;
                break;
            case 'chaseGlide':
                this.chaseStateDuration = 1 + Math.random() * 0.8;
                this.chaseSpeed = 280 + Math.random() * 120;
                this.slitherAmp = 40 + Math.random() * 30;
                this.slitherSpd = 5 + Math.random() * 2;
                break;
        }
    }
    
    _pickNextChaseState() {
        const r = Math.random();
        if (r < 0.45) return 'chaseSwim';
        if (r < 0.75) return 'chasePatrol';
        return 'chaseGlide';
    }
    
    getSpeedMultiplier(hpPercent) {
        const hpRatio = Math.max(0, Math.min(1, hpPercent));
        return 1 + (1 - hpRatio) * 2.5;
    }
    
    update(deltaTime, playerX, playerY, currentHP, maxHP, isPlayerDead) {
        if (this.startupDelay > 0) {
            this.startupDelay -= deltaTime;
            return false;
        }
        
        if (isPlayerDead) {
            if (this.isChasing) {
                this.stopChasing();
            }
            return false;
        }
        
        if (!isFinite(playerX) || !isFinite(playerY)) {
            return false;
        }
        
        this.setPlayerPosition(playerX, playerY);
        
        if (this.hitTimer > 0) {
            this.hitTimer -= deltaTime;
            if (this.hitTimer <= 0) {
                this.wasHit = false;
            }
        }
        
        const distToPlayer = Math.hypot(this.playerX - this.vMouse.x, this.playerY - this.vMouse.y);
        
        if (!this.isChasing) {
            if (distToPlayer < this.detectionRange || this.wasHit) {
                this.startChasing();
                return true;
            }
            return false;
        } else {
            if (!this.wasHit && distToPlayer > this.detectionRange * 3) {
                this.stopChasing();
                return false;
            }
            return true;
        }
    }
    
    applyChaseMovement(deltaTime, time, currentHP, maxHP) {
        if (!this.isChasing) return;
        
        const safeCurrentHP = Math.max(1, currentHP || 1);
        const safeMaxHP = Math.max(1, maxHP || 1);
        const hpPercent = safeCurrentHP / safeMaxHP;
        const speedMult = this.getSpeedMultiplier(hpPercent);
        const currentSpeed = Math.min(this.chaseSpeed * speedMult, this.maxChaseSpeed);
        
        const dx = this.playerX - this.vMouse.x;
        const dy = this.playerY - this.vMouse.y;
        const distToPlayer = Math.hypot(dx, dy);
        
        if (distToPlayer > 15 && isFinite(dx) && isFinite(dy)) {
            const targetAngle = Math.atan2(dy, dx);
            let angleDiff = targetAngle - this.chaseAngle;
            while (angleDiff > Math.PI) angleDiff -= Math.PI * 2;
            while (angleDiff < -Math.PI) angleDiff += Math.PI * 2;
            
            const turnRate = 0.08 + (1 - hpPercent) * 0.05;
            this.chaseAngle += angleDiff * turnRate;
            
            this.chaseStateTimer += deltaTime;
            if (this.chaseStateTimer >= this.chaseStateDuration) {
                this._setChaseState(this._pickNextChaseState());
            }
            
            const lateralWave = Math.sin(time * this.slitherSpd) * this.slitherAmp * deltaTime;
            const perpAngle = this.chaseAngle + Math.PI / 2;
            
            const baseMove = currentSpeed * deltaTime;
            let newX = this.vMouse.x + Math.cos(this.chaseAngle) * baseMove;
            let newY = this.vMouse.y + Math.sin(this.chaseAngle) * baseMove;
            
            newX += Math.cos(perpAngle) * lateralWave;
            newY += Math.sin(perpAngle) * lateralWave;
            
            if (Math.random() < 0.01) {
                this.chaseAngle += (Math.random() - 0.5) * 0.06;
            }

            const canvasWidth = this.vMouse.canvas ? this.vMouse.canvas.width : 800;
            const canvasHeight = this.vMouse.canvas ? this.vMouse.canvas.height : 600;
            const safeMargin = -120;

            let pullX = 0;
            if (newX < safeMargin) {
                pullX = (safeMargin - newX) / Math.abs(safeMargin);
            } else if (newX > canvasWidth - safeMargin) {
                pullX = (newX - (canvasWidth - safeMargin)) / Math.abs(safeMargin);
            }

            let pullY = 0;
            if (newY < safeMargin) {
                pullY = (safeMargin - newY) / Math.abs(safeMargin);
            } else if (newY > canvasHeight - safeMargin) {
                pullY = (newY - (canvasHeight - safeMargin)) / Math.abs(safeMargin);
            }

            const maxPull = Math.max(pullX, pullY);
            if (maxPull > 0) {
                const force = Math.pow(maxPull, 1.5) * 4;
                const centerX = canvasWidth / 2;
                const centerY = canvasHeight / 2;
                const toCenterAngle = Math.atan2(centerY - newY, centerX - newX);

                newX += Math.cos(toCenterAngle) * force;
                newY += Math.sin(toCenterAngle) * force;

                let angleDiff = toCenterAngle - this.chaseAngle;
                while (angleDiff > Math.PI) angleDiff -= Math.PI * 2;
                while (angleDiff < -Math.PI) angleDiff += Math.PI * 2;
                this.chaseAngle += angleDiff * Math.pow(maxPull, 2) * 0.12;
            }

            if (isFinite(newX) && isFinite(newY)) {
                this.vMouse.x = newX;
                this.vMouse.y = newY;
                this.vMouse.targetX = newX;
                this.vMouse.targetY = newY;
                this.vMouse.baseAngle = this.chaseAngle;
            }
        }
    }
    
    reset() {
        this.isChasing = false;
        this.wasHit = false;
        this.hitTimer = 0;
        this.chaseAngle = 0;
        this.chaseState = 'chasePatrol';
    }
}
