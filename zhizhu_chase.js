class SpiderChaseController {
    constructor(vMouse, config) {
        this.vMouse = vMouse;
        this.config = config;
        
        this.isChasing = false;
        this.baseChaseSpeed = 250;
        this.maxChaseSpeed = 500;
        this.playerX = 0;
        this.playerY = 0;
        this.detectionRange = 400;
        this.wasHit = false;
        this.hitTimer = 0;
        this.hitDuration = 3;
        this.startupDelay = 2;
        
        this.chaseState = 'chaseCreep';
        this.chaseStateTimer = 0;
        this.chaseStateDuration = 1;
        this.chaseSpeed = 200;
        this.chaseAngle = 0;
        
        this.circleAngle = 0;
        this.circleRadius = 100;
        this.circleDir = 1;
        this.circleSpeed = 3;
        
        this.ambushWaitTime = 0;
        this.ambushBurstDone = false;
        this.dashTargetX = 0;
        this.dashTargetY = 0;
        this.dashSpeed = 400;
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
        this._setChaseState('chaseCreep');
    }
    
    stopChasing() {
        this.isChasing = false;
        this.vMouse.state = 'idle';
        this.vMouse.stateTimer = 0;
        this.vMouse.stateDuration = 1 + Math.random() * 2;
    }
    
    _setChaseState(state) {
        this.chaseState = state;
        this.chaseStateTimer = 0;
        
        switch (state) {
            case 'chaseCreep':
                this.chaseStateDuration = 1.5 + Math.random() * 2;
                this.chaseSpeed = 150 + Math.random() * 100;
                break;
            case 'chaseDash':
                this.chaseStateDuration = 0.3 + Math.random() * 0.3;
                this.chaseSpeed = 400 + Math.random() * 200;
                const dashDist = 100 + Math.random() * 150;
                this.dashTargetX = this.playerX;
                this.dashTargetY = this.playerY;
                break;
            case 'chaseCircle':
                this.chaseStateDuration = 1 + Math.random() * 1.5;
                this.chaseSpeed = 200 + Math.random() * 100;
                this.circleRadius = 80 + Math.random() * 60;
                this.circleDir = Math.random() > 0.5 ? 1 : -1;
                this.circleSpeed = 3 + Math.random() * 3;
                this.circleAngle = Math.atan2(this.vMouse.y - this.playerY, this.vMouse.x - this.playerX);
                break;
            case 'chaseAmbush':
                this.chaseStateDuration = 1.5 + Math.random() * 2;
                this.chaseSpeed = 0;
                this.ambushWaitTime = 0.5 + Math.random() * 0.8;
                this.ambushBurstDone = false;
                break;
        }
    }
    
    _pickNextChaseState() {
        const r = Math.random();
        if (r < 0.35) return 'chaseDash';
        if (r < 0.50) return 'chaseCreep';
        if (r < 0.80) return 'chaseCircle';
        return 'chaseAmbush';
    }
    
    getSpeedMultiplier(hpPercent) {
        const hpRatio = Math.max(0, Math.min(1, hpPercent));
        return 1 + (1 - hpRatio) * 1.8;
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
            if (!this.wasHit && distToPlayer > this.detectionRange * 2.5) {
                this.stopChasing();
                return false;
            }
            return true;
        }
    }
    
    applyChaseMovement(deltaTime, currentHP, maxHP) {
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
            
            const turnRate = 0.08 + (1 - hpPercent) * 0.04;
            this.chaseAngle += angleDiff * turnRate;
            
            this.chaseStateTimer += deltaTime;
            if (this.chaseStateTimer >= this.chaseStateDuration) {
                this._setChaseState(this._pickNextChaseState());
            }
            
            let newX = this.vMouse.x;
            let newY = this.vMouse.y;
            
            switch (this.chaseState) {
                case 'chaseCreep':
                    newX += Math.cos(this.chaseAngle) * currentSpeed * deltaTime;
                    newY += Math.sin(this.chaseAngle) * currentSpeed * deltaTime;
                    if (Math.random() < 0.03) {
                        this.chaseAngle += (Math.random() - 0.5) * 0.3;
                    }
                    break;
                    
                case 'chaseDash':
                    const dashDx = this.dashTargetX - this.vMouse.x;
                    const dashDy = this.dashTargetY - this.vMouse.y;
                    const dashDist = Math.hypot(dashDx, dashDy);
                    if (dashDist > 10) {
                        const dashAngle = Math.atan2(dashDy, dashDx);
                        newX += Math.cos(dashAngle) * currentSpeed * deltaTime;
                        newY += Math.sin(dashAngle) * currentSpeed * deltaTime;
                    }
                    break;
                    
                case 'chaseCircle':
                    this.circleAngle += this.circleDir * this.circleSpeed * deltaTime;
                    const targetCircleX = this.playerX + Math.cos(this.circleAngle) * this.circleRadius;
                    const targetCircleY = this.playerY + Math.sin(this.circleAngle) * this.circleRadius;
                    newX += (targetCircleX - this.vMouse.x) * 0.1;
                    newY += (targetCircleY - this.vMouse.y) * 0.1;
                    break;
                    
                case 'chaseAmbush':
                    if (!this.ambushBurstDone && this.chaseStateTimer >= this.ambushWaitTime) {
                        this.ambushBurstDone = true;
                        this.chaseSpeed = 450 + Math.random() * 150;
                    }
                    if (this.ambushBurstDone) {
                        newX += Math.cos(this.chaseAngle) * this.chaseSpeed * deltaTime;
                        newY += Math.sin(this.chaseAngle) * this.chaseSpeed * deltaTime;
                    }
                    break;
            }
            
            const margin = 60;
            const canvasWidth = this.vMouse.canvas ? this.vMouse.canvas.width : 800;
            const canvasHeight = this.vMouse.canvas ? this.vMouse.canvas.height : 600;
            newX = Math.max(margin, Math.min(canvasWidth - margin, newX));
            newY = Math.max(margin, Math.min(canvasHeight - margin, newY));
            
            if (isFinite(newX) && isFinite(newY)) {
                this.vMouse.x = newX;
                this.vMouse.y = newY;
                this.vMouse.targetX = newX;
                this.vMouse.targetY = newY;
                this.vMouse.creepAngle = this.chaseAngle;
            }
        }
    }
    
    reset() {
        this.isChasing = false;
        this.wasHit = false;
        this.hitTimer = 0;
        this.chaseAngle = 0;
        this.chaseState = 'chaseCreep';
    }
}
