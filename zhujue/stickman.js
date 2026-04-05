class IKLeg {
    constructor(baseX, baseY, length1, length2) {
        this.baseX = baseX;
        this.baseY = baseY;
        this.length1 = length1;
        this.length2 = length2;
        this.totalLength = length1 + length2;
        
        this.targetX = baseX;
        this.targetY = baseY + this.totalLength;
        
        this.isStepping = false;
        this.stepProgress = 0;
        this.startX = this.targetX;
        this.startY = this.targetY;
        this.endX = this.targetX;
        this.endY = this.targetY;
    }
    
    updateBase(baseX, baseY) {
        this.baseX = baseX;
        this.baseY = baseY;
    }
    
    updateStep(idealTargetX, idealTargetY, stepDistance, stepHeight, deltaTime, forceStep = false) {
        const dx = idealTargetX - this.targetX;
        const dy = idealTargetY - this.targetY;
        const distance = Math.hypot(dx, dy);
        
        if ((distance > stepDistance || forceStep) && !this.isStepping) {
            this.isStepping = true;
            this.stepProgress = 0;
            this.startX = this.targetX;
            this.startY = this.targetY;
            this.endX = idealTargetX;
            this.endY = idealTargetY;
        }
        
        if (this.isStepping) {
            this.stepProgress += deltaTime * 12;
            if (this.stepProgress >= 1) {
                this.stepProgress = 1;
                this.isStepping = false;
                this.targetX = this.endX;
                this.targetY = this.endY;
            } else {
                const t = this.stepProgress;
                const curve = Math.sin(t * Math.PI);
                this.targetX = this.startX + (this.endX - this.startX) * t;
                this.targetY = this.startY + (this.endY - this.startY) * t - curve * stepHeight;
            }
        }
        
        return this.calculateIK();
    }
    
    calculateIK() {
        const dx = this.targetX - this.baseX;
        const dy = this.targetY - this.baseY;
        const distance = Math.hypot(dx, dy);
        
        const maxReach = this.totalLength * 0.85;
        const clampedDistance = Math.min(distance, maxReach);
        
        const angleToTarget = Math.atan2(dy, dx);
        
        const cosAngle = (this.length1 * this.length1 + clampedDistance * clampedDistance - this.length2 * this.length2) / 
                         (2 * this.length1 * clampedDistance);
        const clampedCos = Math.max(-1, Math.min(1, cosAngle));
        const angle1 = Math.acos(clampedCos);
        
        const jointAngle = angleToTarget - angle1;
        const joint1X = this.baseX + Math.cos(jointAngle) * this.length1;
        const joint1Y = this.baseY + Math.sin(jointAngle) * this.length1;
        
        return {
            jointX: joint1X,
            jointY: joint1Y,
            endX: this.targetX,
            endY: this.targetY
        };
    }
}

class Stickman {
    constructor(x, y) {
        this.x = x;
        this.y = y;
        this.speed = 8;
        this.scale = 0.8;
        
        this.headRadius = 12 * this.scale;
        this.bodyLength = 30 * this.scale;
        this.armLength = 25 * this.scale;
        this.legLength = 25 * this.scale;
        this.lineWidth = 3;
        
        const thighLength = this.legLength * 0.55;
        const shinLength = this.legLength * 0.55;
        
        this.legs = [];
        const legCount = 5;
        
        this.legAngles = [
            Math.PI / 2,
            Math.PI / 2 + 0.6,
            Math.PI / 2 - 0.6,
            Math.PI / 2 + 1.2,
            Math.PI / 2 - 1.2
        ];
        
        for (let i = 0; i < legCount; i++) {
            this.legs.push(new IKLeg(0, 0, thighLength, shinLength));
        }
        
        this.stepDistance = 8;
        this.stepHeight = 5;
        
        this.walkPhase = 0;
        this.walkSpeed = 15;
        
        this.mouseX = x;
        this.mouseY = y;
        
        this.velocityX = 0;
        this.velocityY = 0;
        
        this.facingAngle = 0;
        
        this.collisionRadius = 20;
    }
    
    getHeadPosition() {
        return {
            x: this.x,
            y: this.y - this.bodyLength - this.headRadius
        };
    }
    
    getBodyCenter() {
        return {
            x: this.x,
            y: this.y - this.bodyLength / 2
        };
    }
    
    update(keys, deltaTime) {
        this.velocityX = 0;
        this.velocityY = 0;
        
        if (keys['w'] || keys['arrowup']) {
            this.velocityY = -this.speed;
        }
        if (keys['s'] || keys['arrowdown']) {
            this.velocityY = this.speed;
        }
        if (keys['a'] || keys['arrowleft']) {
            this.velocityX = -this.speed;
        }
        if (keys['d'] || keys['arrowright']) {
            this.velocityX = this.speed;
        }
        
        if (this.velocityX !== 0 && this.velocityY !== 0) {
            const factor = 1 / Math.sqrt(2);
            this.velocityX *= factor;
            this.velocityY *= factor;
        }
        
        this.x += this.velocityX;
        this.y += this.velocityY;

        const margin = 20;
        if (typeof canvas !== 'undefined') {
            this.x = Math.max(margin, Math.min(canvas.width - margin, this.x));
            this.y = Math.max(margin, Math.min(canvas.height - margin, this.y));
        }
        
        if (this.velocityX !== 0 || this.velocityY !== 0) {
            this.facingAngle = Math.atan2(this.velocityY, this.velocityX);
            this.walkPhase += deltaTime * this.walkSpeed;
        }
    }
    
    updateLegs(deltaTime) {
        const bodyY = this.y;
        const legCount = this.legs.length;
        const legData = [];
        
        const isMoving = this.velocityX !== 0 || this.velocityY !== 0;
        const moveAngle = Math.atan2(this.velocityY, this.velocityX);
        
        for (let i = 0; i < legCount; i++) {
            const angle = this.legAngles[i];
            const legX = this.x + Math.cos(angle) * 4 * this.scale;
            const legY = bodyY;
            
            this.legs[i].updateBase(legX, legY);
            
            const phaseOffset = [0, 0.15, -0.15, 0.3, -0.3][i];
            const shouldStep = Math.sin(this.walkPhase + phaseOffset) > 0;
            
            const spreadAngle = [0.1, -0.4, 0.4, -0.4, 0.4][i];
            const targetAngle = angle + Math.PI / 2 + spreadAngle;
            const targetX = legX + Math.cos(targetAngle) * this.legLength * 0.8;
            const targetY = legY + Math.sin(targetAngle) * this.legLength * 0.8;
            
            const data = this.legs[i].updateStep(
                targetX, targetY,
                this.stepDistance, this.stepHeight, deltaTime,
                isMoving && shouldStep && !this.legs[i].isStepping
            );
            
            legData.push(data);
        }
        
        return legData;
    }
    
    setMousePosition(x, y) {
        this.mouseX = x;
        this.mouseY = y;
    }
    
    draw(ctx, legData) {
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = this.lineWidth;
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        
        const headY = this.y - this.bodyLength - this.headRadius;
        
        ctx.beginPath();
        ctx.arc(this.x, headY, this.headRadius, 0, Math.PI * 2);
        ctx.stroke();
        
        const bodyTopY = headY + this.headRadius;
        const bodyBottomY = bodyTopY + this.bodyLength;
        
        ctx.beginPath();
        ctx.moveTo(this.x, bodyTopY);
        ctx.lineTo(this.x, bodyBottomY);
        ctx.stroke();
        
        const angleToMouse = Math.atan2(this.mouseY - this.y, this.mouseX - this.x);
        const lookFactor = 0.2;
        const headOffsetX = Math.cos(angleToMouse) * this.headRadius * lookFactor;
        const headOffsetY = Math.sin(angleToMouse) * this.headRadius * lookFactor * 0.3;
        
        ctx.beginPath();
        ctx.arc(this.x + headOffsetX, headY + headOffsetY, this.headRadius, 0, Math.PI * 2);
        ctx.stroke();
        
        const shoulderY = bodyTopY + this.bodyLength * 0.2;
        const armAngle1 = angleToMouse - 0.4;
        const armAngle2 = angleToMouse + 0.4;
        
        ctx.beginPath();
        ctx.moveTo(this.x, shoulderY);
        ctx.lineTo(
            this.x + Math.cos(armAngle1) * this.armLength,
            shoulderY + Math.sin(armAngle1) * this.armLength
        );
        ctx.stroke();
        
        ctx.beginPath();
        ctx.moveTo(this.x, shoulderY);
        ctx.lineTo(
            this.x + Math.cos(armAngle2) * this.armLength,
            shoulderY + Math.sin(armAngle2) * this.armLength
        );
        ctx.stroke();
        
        if (legData) {
            ctx.lineWidth = this.lineWidth * 0.9;
            
            for (let i = 0; i < this.legs.length; i++) {
                const leg = this.legs[i];
                const data = legData[i];
                
                ctx.beginPath();
                ctx.moveTo(leg.baseX, leg.baseY);
                ctx.lineTo(data.jointX, data.jointY);
                ctx.stroke();
                
                ctx.beginPath();
                ctx.moveTo(data.jointX, data.jointY);
                ctx.lineTo(data.endX, data.endY);
                ctx.stroke();
            }
        }
    }
}
