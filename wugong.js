class CentipedeVirtualMouse {
    constructor(canvas, config, explorationMap) {
        this.canvas = canvas;
        this.config = config;
        this.explorationMap = explorationMap;
        this.x = canvas.width - 200;
        this.y = canvas.height / 2 + (Math.random() - 0.5) * 100;
        this.targetX = this.x;
        this.targetY = this.y;

        this.state = 'wander';
        this.stateTimer = 0;
        this.stateDuration = 0;

        this.wanderSpeed = 0;
        this.wanderAngle = Math.PI + (Math.random() - 0.5) * 0.3;
        this.windAmplitude = 30;
        this.windFreq = 1.5;
        this.windPhase = 0;

        this.pauseTimer = 0;
        this.pauseDuration = 0;
        this.headWobblePhase = 0;

        this.sprintTargetX = 0;
        this.sprintTargetY = 0;
        this.sprintSpeed = 0;

        this._setState('wander');
    }

    _setState(newState) {
        this.state = newState;
        this.stateTimer = 0;

        switch (newState) {
            case 'wander':
                this.stateDuration = 4 + Math.random() * 6;
                this.wanderSpeed = 80 + Math.random() * 200;
                if (Math.random() < 0.35) {
                    this.windAmplitude = 25 + Math.random() * 50;
                    this.windFreq = 1 + Math.random() * 2;
                } else {
                    this.windAmplitude = 5 + Math.random() * 15;
                    this.windFreq = 0.5 + Math.random();
                }
                break;
            case 'pause':
                this.pauseDuration = 2;
                this.stateDuration = this.pauseDuration;
                this.headWobblePhase = 0;
                break;
            case 'sprint':
                this.stateDuration = 1.2;
                const sprintDist = 400 + Math.random() * 500;
                this.sprintTargetX = this.x + Math.cos(this.wanderAngle) * sprintDist;
                this.sprintTargetY = this.y + Math.sin(this.wanderAngle) * sprintDist;
                this.sprintSpeed = 500 + Math.random() * 200;
                break;
            case 'wind':
                this.stateDuration = 3 + Math.random() * 5;
                this.windAmplitude = 40 + Math.random() * 70;
                this.windFreq = 2 + Math.random() * 2.5;
                this.wanderSpeed = 200 + Math.random() * 60;
                break;
        }
    }

    _applySoftBoundary() {
        const cw = this.canvas.width;
        const ch = this.canvas.height;
        const safeMargin = -80;

        let pullX = 0;
        if (this.x < safeMargin) {
            pullX = (safeMargin - this.x) / Math.abs(safeMargin);
        } else if (this.x > cw - safeMargin) {
            pullX = (this.x - (cw - safeMargin)) / Math.abs(safeMargin);
        }

        let pullY = 0;
        if (this.y < safeMargin) {
            pullY = (safeMargin - this.y) / Math.abs(safeMargin);
        } else if (this.y > ch - safeMargin) {
            pullY = (this.y - (ch - safeMargin)) / Math.abs(safeMargin);
        }

        const maxPull = Math.max(pullX, pullY);
        if (maxPull > 0) {
            const force = Math.pow(maxPull, 1.5) * 3;
            const centerX = cw / 2;
            const centerY = ch / 2;
            const toCenterAngle = Math.atan2(centerY - this.y, centerX - this.x);

            this.targetX += Math.cos(toCenterAngle) * force;
            this.targetY += Math.sin(toCenterAngle) * force;

            const angleInfluence = Math.pow(maxPull, 2) * 0.12;
            let angleDiff = toCenterAngle - this.wanderAngle;
            while (angleDiff > Math.PI) angleDiff -= Math.PI * 2;
            while (angleDiff < -Math.PI) angleDiff += Math.PI * 2;
            this.wanderAngle += angleDiff * angleInfluence;
        }
    }

    _applyExplorationInfluence() {
        if (Math.random() < 0.02) {
            const best = this.explorationMap.getBestDirection(this.x, this.y, this.wanderAngle);
            if (best.heat < 25) {
                let angleDiff = best.angle - this.wanderAngle;
                while (angleDiff > Math.PI) angleDiff -= Math.PI * 2;
                while (angleDiff < -Math.PI) angleDiff += Math.PI * 2;
                this.wanderAngle += angleDiff * 0.35;
            }
        }

        const centerX = this.canvas.width / 2;
        const centerY = this.canvas.height / 2;
        const distToCenter = Math.hypot(this.x - centerX, this.y - centerY);
        if (distToCenter > 280 && Math.random() < 0.02) {
            const toCenterAngle = Math.atan2(centerY - this.y, centerX - this.x);
            this.wanderAngle = this.wanderAngle * 0.72 + toCenterAngle * 0.28;
        }
    }

    _pickNextState() {
        const r = Math.random();
        if (r < 0.05) return 'pause';
        if (r < 0.50) return 'wander';
        if (r < 0.75) return 'sprint';
        return 'wind';
    }

    update(deltaTime, time) {
        this.stateTimer += deltaTime;

        switch (this.state) {
            case 'wander': {
                if (this.stateTimer >= this.stateDuration) {
                    this._setState(this._pickNextState());
                } else {
                    this._applySoftBoundary();
                    this._applyExplorationInfluence();

                    this.windPhase += deltaTime * this.windFreq;
                    const lateralOffset = Math.sin(this.windPhase) * this.windAmplitude * deltaTime;
                    const perpAngle = this.wanderAngle + Math.PI / 2;

                    this.targetX += Math.cos(this.wanderAngle) * this.wanderSpeed * deltaTime 
                                 + Math.cos(perpAngle) * lateralOffset;
                    this.targetY += Math.sin(this.wanderAngle) * this.wanderSpeed * deltaTime 
                                 + Math.sin(perpAngle) * lateralOffset;

                    if (Math.random() < 0.003) {
                        this.wanderAngle += (Math.random() - 0.5) * 0.15;
                    }

                    this._applySoftBoundary();
                    this._applyExplorationInfluence();
                }
                break;
            }
            case 'pause':
                this.headWobblePhase += deltaTime * 2;

                if (this.stateTimer >= this.stateDuration) {
                    const r = Math.random();
                    if (r < 0.55) this._setState('sprint');
                    else this._setState('wander');
                } else {
                    const wobbleAmt = Math.sin(this.headWobblePhase) * 0.15;
                    const wobbleAmt2 = Math.sin(this.headWobblePhase * 1.7) * 0.1;
                    this.targetX += wobbleAmt;
                    this.targetY += wobbleAmt2;
                }
                break;
            case 'sprint': {
                if (this.stateTimer >= this.stateDuration) {
                    this._setState('wander');
                } else {
                    this._applySoftBoundary();
                    this._applyExplorationInfluence();

                    const t = Math.min(this.stateTimer / this.stateDuration, 1);
                    const ease = t * t * (3 - 2 * t);

                    const dx = this.sprintTargetX - this.x;
                    const dy = this.sprintTargetY - this.y;
                    const dist = Math.hypot(dx, dy);

                    if (dist > 5) {
                        const moveAmount = this.sprintSpeed * deltaTime * ease * 0.5;
                        this.targetX += (dx / dist) * moveAmount;
                        this.targetY += (dy / dist) * moveAmount;
                    }
                    this._applySoftBoundary();
                    this._applyExplorationInfluence();
                }
                break;
            }
            case 'wind': {
                if (this.stateTimer >= this.stateDuration) {
                    const r = Math.random();
                    if (r < 0.4) this._setState('sprint');
                    else this._setState('wander');
                } else {
                    this._applySoftBoundary();
                    this._applyExplorationInfluence();

                    this.windPhase += deltaTime * this.windFreq;
                    const lateralOffset = Math.sin(this.windPhase) * this.windAmplitude * deltaTime;
                    const perpAngle = this.wanderAngle + Math.PI / 2;

                    this.targetX += Math.cos(this.wanderAngle) * this.wanderSpeed * deltaTime
                                 + Math.cos(perpAngle) * lateralOffset;
                    this.targetY += Math.sin(this.wanderAngle) * this.wanderSpeed * deltaTime
                                 + Math.sin(perpAngle) * lateralOffset;

                    this.wanderAngle += Math.sin(this.windPhase * 0.7) * 0.01;
                    this._applySoftBoundary();
                    this._applyExplorationInfluence();
                }
                break;
            }
        }

        this.x += (this.targetX - this.x) * this.config.followSpeed;
        this.y += (this.targetY - this.y) * this.config.followSpeed;

        this.explorationMap.update(this.x, this.y, deltaTime);
    }
}

class IKLeg3Segment {
    constructor(baseX, baseY, length1, length2, length3) {
        this.baseX = baseX;
        this.baseY = baseY;
        this.length1 = length1;
        this.length2 = length2;
        this.length3 = length3;
        this.totalLength = length1 + length2 + length3;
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

    updateStep(idealTargetX, idealTargetY, bodyAngle, isLeft, deltaTime, config) {
        const dx = idealTargetX - this.targetX;
        const dy = idealTargetY - this.targetY;
        const distance = Math.hypot(dx, dy);

        if (distance > config.stepDistance && !this.isStepping) {
            this.isStepping = true;
            this.stepProgress = 0;
            this.startX = this.targetX;
            this.startY = this.targetY;
            this.endX = idealTargetX;
            this.endY = idealTargetY;
        }

        if (this.isStepping) {
            this.stepProgress += deltaTime * 6.5;
            if (this.stepProgress >= 1) {
                this.stepProgress = 1;
                this.isStepping = false;
                this.targetX = this.endX;
                this.targetY = this.endY;
            } else {
                const t = this.stepProgress;
                const curve = Math.sin(t * Math.PI);
                this.targetX = this.startX + (this.endX - this.startX) * t;
                this.targetY = this.startY + (this.endY - this.startY) * t - curve * config.stepHeight;
            }
        }

        return this.calculateIK3();
    }

    calculateIK3() {
        const dx = this.targetX - this.baseX;
        const dy = this.targetY - this.baseY;
        const angleToTarget = Math.atan2(dy, dx);
        
        const joint1Angle = angleToTarget + 0.35;
        const joint1X = this.baseX + Math.cos(joint1Angle) * this.length1;
        const joint1Y = this.baseY + Math.sin(joint1Angle) * this.length1;
        
        const angleToTarget2 = Math.atan2(this.targetY - joint1Y, this.targetX - joint1X);
        
        const joint2Angle = angleToTarget2 + 0.45;
        const joint2X = joint1X + Math.cos(joint2Angle) * this.length2;
        const joint2Y = joint1Y + Math.sin(joint2Angle) * this.length2;

        return {
            joint1X, joint1Y,
            joint2X, joint2Y,
            endX: this.targetX,
            endY: this.targetY
        };
    }
}

class CentipedeBodySegment {
    constructor(length, index, totalCount, config) {
        this.x = 0;
        this.y = 0;
        this.length = length;
        this.angle = 0;
        this.index = index;
        this.config = config;
        const midIndex = totalCount / 2;
        const distFromMid = Math.abs(index - midIndex) / midIndex;
        this.legLength = config.legMaxLength - (config.legMaxLength - config.legMinLength) * distFromMid;
        
        const seg1 = this.legLength * 0.38;
        const seg2 = this.legLength * 0.35;
        const seg3 = this.legLength * 0.27;
        this.leftLeg = new IKLeg3Segment(0, 0, seg1, seg2, seg3);
        this.rightLeg = new IKLeg3Segment(0, 0, seg1, seg2, seg3);
    }

    follow(targetX, targetY) {
        const dx = targetX - this.x;
        const dy = targetY - this.y;
        this.angle = Math.atan2(dy, dx);
        
        const distance = Math.hypot(dx, dy);
        const offset = distance - this.length;
        this.x += Math.cos(this.angle) * offset;
        this.y += Math.sin(this.angle) * offset;

        const normalLeft = this.angle + Math.PI / 2;
        const normalRight = this.angle - Math.PI / 2;
        const baseOffset = this.config.bodyRadius * 0.95;
        this.leftLeg.updateBase(
            this.x + Math.cos(normalLeft) * baseOffset,
            this.y + Math.sin(normalLeft) * baseOffset
        );
        this.rightLeg.updateBase(
            this.x + Math.cos(normalRight) * baseOffset,
            this.y + Math.sin(normalRight) * baseOffset
        );
    }

    updateLegs(bodyAngle, isLeftStep, deltaTime) {
        const downAngle = bodyAngle + Math.PI / 2;
        const idealLeftX = this.x + Math.cos(downAngle) * this.legLength;
        const idealLeftY = this.y + Math.sin(downAngle) * this.legLength;
        const idealRightX = this.x + Math.cos(downAngle + Math.PI) * this.legLength;
        const idealRightY = this.y + Math.sin(downAngle + Math.PI) * this.legLength;

        const leftData = this.leftLeg.updateStep(idealLeftX, idealLeftY, bodyAngle, true, deltaTime, this.config);
        const rightData = this.rightLeg.updateStep(idealRightX, idealRightY, bodyAngle, false, deltaTime, this.config);

        return { leftData, rightData };
    }
}

function drawCentipedeBody(ctx, segments, config, globalStepPhase, deltaTime) {
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = config.lineWidth;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    ctx.beginPath();
    ctx.moveTo(segments[0].x, segments[0].y);
    for (let i = 1; i < segments.length; i++) {
        const prev = segments[i-1];
        const curr = segments[i];
        const midX = (prev.x + curr.x) / 2;
        const midY = (prev.y + curr.y) / 2;
        ctx.quadraticCurveTo(prev.x, prev.y, midX, midY);
    }
    ctx.lineTo(segments[segments.length-1].x, segments[segments.length-1].y);
    ctx.stroke();

    for (let i = 1; i < segments.length - 1; i++) {
        const seg = segments[i];
        const normalLeft = seg.angle + Math.PI / 2;
        const normalRight = seg.angle - Math.PI / 2;
        
        const bodyScale = 1 - Math.abs(i - segments.length / 2) / (segments.length / 2) * 0.25;
        const radius = config.bodyRadius * bodyScale;
        
        const prevSeg = i > 0 ? segments[i-1] : seg;
        const nextSeg = i < segments.length-1 ? segments[i+1] : seg;
        const prevMidX = (seg.x + prevSeg.x) / 2;
        const prevMidY = (seg.y + prevSeg.y) / 2;
        const nextMidX = (seg.x + nextSeg.x) / 2;
        const nextMidY = (seg.y + nextSeg.y) / 2;

        const leftX = seg.x + Math.cos(normalLeft) * radius;
        const leftY = seg.y + Math.sin(normalLeft) * radius;
        const rightX = seg.x + Math.cos(normalRight) * radius;
        const rightY = seg.y + Math.sin(normalRight) * radius;

        ctx.beginPath();
        ctx.moveTo(prevMidX, prevMidY);
        ctx.lineTo(leftX, leftY);
        ctx.lineTo(nextMidX, nextMidY);
        ctx.stroke();

        ctx.beginPath();
        ctx.moveTo(prevMidX, prevMidY);
        ctx.lineTo(rightX, rightY);
        ctx.lineTo(nextMidX, nextMidY);
        ctx.stroke();

        const topX = seg.x + Math.cos(normalLeft) * radius * 1.15;
        const topY = seg.y + Math.sin(normalLeft) * radius * 1.15;
        const bottomX = seg.x + Math.cos(normalRight) * radius * 1.15;
        const bottomY = seg.y + Math.sin(normalRight) * radius * 1.15;

        ctx.beginPath();
        ctx.moveTo(seg.x, seg.y);
        ctx.lineTo(topX, topY);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(seg.x, seg.y);
        ctx.lineTo(bottomX, bottomY);
        ctx.stroke();

        if (i % 2 === 0) {
            const spikeLen = 8;
            const spikeAngle = normalLeft;
            ctx.beginPath();
            ctx.moveTo(leftX, leftY);
            ctx.lineTo(leftX + Math.cos(spikeAngle) * spikeLen, leftY + Math.sin(spikeAngle) * spikeLen);
            ctx.stroke();
            ctx.beginPath();
            ctx.moveTo(rightX, rightY);
            ctx.lineTo(rightX + Math.cos(normalRight) * spikeLen, rightY + Math.sin(normalRight) * spikeLen);
            ctx.stroke();
        }

        if (i % 3 === 0) {
            const dorsalSpikeLen = 12;
            const dorsalAngle = normalLeft;
            const dorsalX = seg.x + Math.cos(dorsalAngle) * dorsalSpikeLen;
            const dorsalY = seg.y + Math.sin(dorsalAngle) * dorsalSpikeLen;
            
            ctx.lineWidth = config.lineWidth * 0.8;
            ctx.beginPath();
            ctx.moveTo(seg.x, seg.y);
            ctx.lineTo(dorsalX, dorsalY);
            ctx.stroke();
            
            ctx.beginPath();
            ctx.arc(dorsalX, dorsalY, 2, 0, Math.PI * 2);
            ctx.stroke();
            ctx.lineWidth = config.lineWidth;
        }

        if (i % 4 === 0) {
            const plateRadius = radius * 0.4;
            ctx.beginPath();
            ctx.arc(seg.x, seg.y, plateRadius, 0, Math.PI * 2);
            ctx.stroke();
        }
    }
}

function drawCentipedeLeg(ctx, legData, baseX, baseY, config) {
    ctx.strokeStyle = '#ffffff';
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    ctx.lineWidth = config.lineWidth * 0.9;
    ctx.beginPath();
    ctx.moveTo(baseX, baseY);
    ctx.lineTo(legData.joint1X, legData.joint1Y);
    ctx.stroke();
    
    ctx.lineWidth = config.lineWidth * 0.75;
    ctx.beginPath();
    ctx.moveTo(legData.joint1X, legData.joint1Y);
    ctx.lineTo(legData.joint2X, legData.joint2Y);
    ctx.stroke();
    
    ctx.lineWidth = config.lineWidth * 0.6;
    ctx.beginPath();
    ctx.moveTo(legData.joint2X, legData.joint2Y);
    ctx.lineTo(legData.endX, legData.endY);
    ctx.stroke();

    const baseAngle = Math.atan2(legData.endY - legData.joint2Y, legData.endX - legData.joint2X);
    
    ctx.lineWidth = config.lineWidth * 0.45;
    const clawCount = 5;
    for (let f = -2; f <= 2; f++) {
        const clawLen = 12 - Math.abs(f) * 2;
        const clawAngle = baseAngle + f * 0.35;
        ctx.beginPath();
        ctx.moveTo(legData.endX, legData.endY);
        ctx.lineTo(
            legData.endX + Math.cos(clawAngle) * clawLen,
            legData.endY + Math.sin(clawAngle) * clawLen
        );
        ctx.stroke();
    }

    ctx.lineWidth = config.lineWidth * 0.35;
    const spineCount = 4;
    for (let s = 1; s <= spineCount; s++) {
        const t = s / (spineCount + 1);
        
        const spineX1 = legData.joint1X + (legData.joint2X - legData.joint1X) * t;
        const spineY1 = legData.joint1Y + (legData.joint2Y - legData.joint1Y) * t;
        const spineAngle1 = baseAngle + Math.PI / 2;
        const spineLen1 = 5 + s;
        
        ctx.beginPath();
        ctx.moveTo(spineX1, spineY1);
        ctx.lineTo(spineX1 + Math.cos(spineAngle1) * spineLen1, spineY1 + Math.sin(spineAngle1) * spineLen1);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(spineX1, spineY1);
        ctx.lineTo(spineX1 - Math.cos(spineAngle1) * spineLen1, spineY1 - Math.sin(spineAngle1) * spineLen1);
        ctx.stroke();

        if (s <= 2) {
            const spineX2 = legData.joint2X + (legData.endX - legData.joint2X) * t;
            const spineY2 = legData.joint2Y + (legData.endY - legData.joint2Y) * t;
            const spineLen2 = 3;
            
            ctx.beginPath();
            ctx.moveTo(spineX2, spineY2);
            ctx.lineTo(spineX2 + Math.cos(spineAngle1) * spineLen2, spineY2 + Math.sin(spineAngle1) * spineLen2);
            ctx.stroke();
            ctx.beginPath();
            ctx.moveTo(spineX2, spineY2);
            ctx.lineTo(spineX2 - Math.cos(spineAngle1) * spineLen2, spineY2 - Math.sin(spineAngle1) * spineLen2);
            ctx.stroke();
        }
    }
}

function drawCentipedeHead(ctx, headSeg, config, globalStepPhase) {
    ctx.strokeStyle = '#ffffff';
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    const headRadius = config.bodyRadius * 2;
    const headX = headSeg.x;
    const headY = headSeg.y;
    const angle = headSeg.angle;

    ctx.lineWidth = config.lineWidth * 1.3;
    ctx.beginPath();
    ctx.moveTo(headX + Math.cos(angle + Math.PI) * headRadius * 0.6, headY + Math.sin(angle + Math.PI) * headRadius * 0.6);
    ctx.lineTo(headX + Math.cos(angle - 0.6) * headRadius * 0.5, headY + Math.sin(angle - 0.6) * headRadius * 0.5);
    ctx.lineTo(headX + Math.cos(angle - 0.3) * headRadius * 0.9, headY + Math.sin(angle - 0.3) * headRadius * 0.9);
    ctx.lineTo(headX + Math.cos(angle) * headRadius * 1.1, headY + Math.sin(angle) * headRadius * 1.1);
    ctx.lineTo(headX + Math.cos(angle + 0.3) * headRadius * 0.9, headY + Math.sin(angle + 0.3) * headRadius * 0.9);
    ctx.lineTo(headX + Math.cos(angle + 0.6) * headRadius * 0.5, headY + Math.sin(angle + 0.6) * headRadius * 0.5);
    ctx.closePath();
    ctx.stroke();

    for (let side = -1; side <= 1; side += 2) {
        const eyeClusterX = headX + Math.cos(angle + side * 0.5) * headRadius * 0.5;
        const eyeClusterY = headY + Math.sin(angle + side * 0.5) * headRadius * 0.5;
        
        ctx.lineWidth = config.lineWidth * 0.6;
        for (let ring = 0; ring < 2; ring++) {
            const ringRadius = 4 + ring * 3;
            const eyeCount = 3 + ring * 2;
            for (let e = 0; e < eyeCount; e++) {
                const eyeAngle = (e / eyeCount) * Math.PI * 2 + globalStepPhase * 0.5;
                const eyeX = eyeClusterX + Math.cos(eyeAngle) * ringRadius;
                const eyeY = eyeClusterY + Math.sin(eyeAngle) * ringRadius;
                
                ctx.beginPath();
                ctx.arc(eyeX, eyeY, 1.5, 0, Math.PI * 2);
                ctx.stroke();
                
                ctx.fillStyle = '#ffffff';
                ctx.beginPath();
                ctx.arc(eyeX, eyeY, 0.7, 0, Math.PI * 2);
                ctx.fill();
            }
        }
    }

    const antennaLength = 60;
    const antennaSegments = 6;
    
    for (let side = -1; side <= 1; side += 2) {
        const baseAntAngle = angle + side * 0.6;
        let antX = headX + Math.cos(angle) * headRadius * 0.8;
        let antY = headY + Math.sin(angle) * headRadius * 0.8;
        
        ctx.lineWidth = config.lineWidth * 0.9;
        ctx.beginPath();
        ctx.moveTo(antX, antY);
        
        for (let s = 1; s <= antennaSegments; s++) {
            const segLen = antennaLength / antennaSegments * (1 - s * 0.1);
            const waveOffset = Math.sin(globalStepPhase * 2.5 + s * 0.8) * 0.2;
            const segAngle = baseAntAngle + waveOffset * side;
            antX += Math.cos(segAngle) * segLen;
            antY += Math.sin(segAngle) * segLen;
            ctx.lineTo(antX, antY);
        }
        ctx.stroke();

        ctx.lineWidth = config.lineWidth * 0.5;
        for (let s = 1; s <= antennaSegments; s++) {
            const segLen = antennaLength / antennaSegments;
            const t = s / antennaSegments;
            const spikeX = headX + Math.cos(angle) * headRadius * 0.8;
            const spikeY = headY + Math.sin(angle) * headRadius * 0.8;
            const spikeAngle = baseAntAngle + Math.sin(globalStepPhase * 2.5 + s * 0.8) * 0.2 * side;
            
            const midX = spikeX + Math.cos(spikeAngle) * segLen * s * (1 - s * 0.1);
            const midY = spikeY + Math.sin(spikeAngle) * segLen * s * (1 - s * 0.1);
            
            const perpAngle = spikeAngle + Math.PI / 2;
            const spikeLen = 6 - s * 0.5;
            
            ctx.beginPath();
            ctx.moveTo(midX, midY);
            ctx.lineTo(midX + Math.cos(perpAngle) * spikeLen * side, midY + Math.sin(perpAngle) * spikeLen * side);
            ctx.stroke();
        }
    }

    const mandibleLength = 35;
    const mandibleSegments = 4;
    
    for (let side = -1; side <= 1; side += 2) {
        const baseMandAngle = angle + side * 0.25;
        let mandX = headX + Math.cos(angle) * headRadius * 0.6;
        let mandY = headY + Math.sin(angle) * headRadius * 0.6;
        
        ctx.lineWidth = config.lineWidth * 1.1;
        ctx.beginPath();
        ctx.moveTo(mandX, mandY);
        
        for (let s = 1; s <= mandibleSegments; s++) {
            const segLen = mandibleLength / mandibleSegments * (1 - s * 0.08);
            const segAngle = baseMandAngle + (s - 1) * side * 0.15;
            mandX += Math.cos(segAngle) * segLen;
            mandY += Math.sin(segAngle) * segLen;
            ctx.lineTo(mandX, mandY);
        }
        ctx.stroke();

        ctx.lineWidth = config.lineWidth * 0.7;
        const toothCount = 5;
        for (let t = 1; t <= toothCount; t++) {
            const toothT = t / (toothCount + 1);
            const toothX = headX + Math.cos(angle) * headRadius * 0.6 + Math.cos(baseMandAngle) * mandibleLength * toothT;
            const toothY = headY + Math.sin(angle) * headRadius * 0.6 + Math.sin(baseMandAngle) * mandibleLength * toothT;
            const toothLen = 4 + Math.sin(t) * 2;
            const toothAngle = baseMandAngle + Math.PI / 2 * side;
            
            ctx.beginPath();
            ctx.moveTo(toothX, toothY);
            ctx.lineTo(toothX + Math.cos(toothAngle) * toothLen, toothY + Math.sin(toothAngle) * toothLen);
            ctx.stroke();
        }

        ctx.lineWidth = config.lineWidth * 0.5;
        ctx.beginPath();
        ctx.arc(mandX, mandY, 3, 0, Math.PI * 2);
        ctx.stroke();
    }

    const fangLength = 25;
    for (let side = -1; side <= 1; side += 2) {
        const fangBaseAngle = angle + side * 0.5;
        const fangBaseX = headX + Math.cos(fangBaseAngle) * headRadius * 0.4;
        const fangBaseY = headY + Math.sin(fangBaseAngle) * headRadius * 0.4;
        
        ctx.lineWidth = config.lineWidth * 0.8;
        ctx.beginPath();
        ctx.moveTo(fangBaseX, fangBaseY);
        
        const fangCurve = Math.sin(globalStepPhase * 3) * 0.1;
        const fangEndX = fangBaseX + Math.cos(angle + side * 0.3 + fangCurve) * fangLength;
        const fangEndY = fangBaseY + Math.sin(angle + side * 0.3 + fangCurve) * fangLength;
        
        ctx.quadraticCurveTo(
            fangBaseX + Math.cos(angle) * fangLength * 0.7,
            fangBaseY + Math.sin(angle) * fangLength * 0.7,
            fangEndX, fangEndY
        );
        ctx.stroke();

        ctx.lineWidth = config.lineWidth * 0.4;
        ctx.beginPath();
        ctx.arc(fangEndX, fangEndY, 2, 0, Math.PI * 2);
        ctx.stroke();
    }

    ctx.lineWidth = config.lineWidth * 0.6;
    const crownSpikes = 5;
    for (let s = 0; s < crownSpikes; s++) {
        const spikeAngle = angle - 0.4 + s * 0.2;
        const spikeLen = 8 + Math.sin(s) * 3;
        const spikeBaseX = headX + Math.cos(spikeAngle) * headRadius * 0.7;
        const spikeBaseY = headY + Math.sin(spikeAngle) * headRadius * 0.7;
        const normalAngle = spikeAngle + Math.PI / 2;
        
        ctx.beginPath();
        ctx.moveTo(spikeBaseX, spikeBaseY);
        ctx.lineTo(spikeBaseX + Math.cos(normalAngle) * spikeLen, spikeBaseY + Math.sin(normalAngle) * spikeLen);
        ctx.stroke();
    }
}

function drawCentipedeTail(ctx, tailSeg, globalStepPhase) {
    ctx.strokeStyle = '#ffffff';
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    const tailRadius = 14 * 0.7;
    const tailX = tailSeg.x;
    const tailY = tailSeg.y;
    const angle = tailSeg.angle;

    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.arc(tailX, tailY, tailRadius, 0, Math.PI * 2);
    ctx.stroke();

    const stingerLength = 30;
    const stingerSegments = 4;
    let stingerX = tailX;
    let stingerY = tailY;
    const stingerBaseAngle = angle + Math.PI;
    
    ctx.lineWidth = 1.4 * 0.9;
    ctx.beginPath();
    ctx.moveTo(stingerX, stingerY);
    
    for (let s = 1; s <= stingerSegments; s++) {
        const segLen = stingerLength / stingerSegments * (1 - s * 0.1);
        const waveOffset = Math.sin(globalStepPhase * 4 + s) * 0.1;
        const segAngle = stingerBaseAngle + waveOffset;
        stingerX += Math.cos(segAngle) * segLen;
        stingerY += Math.sin(segAngle) * segLen;
        ctx.lineTo(stingerX, stingerY);
    }
    ctx.stroke();

    ctx.lineWidth = 1.4 * 0.5;
    ctx.beginPath();
    ctx.arc(stingerX, stingerY, 3, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(stingerX, stingerY, 1.5, 0, Math.PI * 2);
    ctx.fill();

    const cerciLength = 45;
    const cerciSegments = 5;
    
    for (let side = -1; side <= 1; side += 2) {
        const baseCerciAngle = angle + Math.PI + side * 0.5;
        let cerciX = tailX;
        let cerciY = tailY;
        
        ctx.lineWidth = 1.4 * 0.75;
        ctx.beginPath();
        ctx.moveTo(cerciX, cerciY);
        
        for (let s = 1; s <= cerciSegments; s++) {
            const segLen = cerciLength / cerciSegments * (1 - s * 0.12);
            const waveOffset = Math.sin(globalStepPhase * 3.5 + s * 0.6 + side) * 0.15;
            const segAngle = baseCerciAngle + waveOffset;
            cerciX += Math.cos(segAngle) * segLen;
            cerciY += Math.sin(segAngle) * segLen;
            ctx.lineTo(cerciX, cerciY);
        }
        ctx.stroke();

        ctx.lineWidth = 1.4 * 0.4;
        for (let s = 1; s <= cerciSegments; s++) {
            const segLen = cerciLength / cerciSegments;
            const t = s / cerciSegments;
            const waveOffset = Math.sin(globalStepPhase * 3.5 + s * 0.6 + side) * 0.15;
            const segAngle = baseCerciAngle + waveOffset;
            
            const midX = tailX + Math.cos(segAngle) * segLen * s * (1 - s * 0.12);
            const midY = tailY + Math.sin(segAngle) * segLen * s * (1 - s * 0.12);
            
            const perpAngle = segAngle + Math.PI / 2;
            const spikeLen = 5 - s * 0.6;
            
            ctx.beginPath();
            ctx.moveTo(midX, midY);
            ctx.lineTo(midX + Math.cos(perpAngle) * spikeLen * side, midY + Math.sin(perpAngle) * spikeLen * side);
            ctx.stroke();
        }
        
        ctx.lineWidth = 1.4 * 0.5;
        ctx.beginPath();
        ctx.arc(cerciX, cerciY, 2.5, 0, Math.PI * 2);
        ctx.stroke();
    }

    ctx.lineWidth = 1.4 * 0.6;
    const tailSpikes = 4;
    for (let s = 0; s < tailSpikes; s++) {
        const spikeAngle = angle + Math.PI + (s - 1.5) * 0.3;
        const spikeLen = 10 - Math.abs(s - 1.5) * 2;
        const spikeX = tailX + Math.cos(spikeAngle) * tailRadius * 0.5;
        const spikeY = tailY + Math.sin(spikeAngle) * tailRadius * 0.5;
        
        ctx.beginPath();
        ctx.moveTo(spikeX, spikeY);
        ctx.lineTo(spikeX + Math.cos(spikeAngle) * spikeLen, spikeY + Math.sin(spikeAngle) * spikeLen);
        ctx.stroke();
    }
}

CentipedeVirtualMouse.prototype.setChaseController = function(chaseController) {
    this.chaseController = chaseController;
};

CentipedeVirtualMouse.prototype.updateWithChase = function(deltaTime, time, playerX, playerY, currentHP, maxHP, isPlayerDead) {
    if (this.chaseController) {
        const isChasing = this.chaseController.update(deltaTime, playerX, playerY, currentHP, maxHP, isPlayerDead);
        
        if (isChasing) {
            this.chaseController.applyChaseMovement(deltaTime, currentHP, maxHP);
            if (this.explorationMap) {
                this.explorationMap.update(this.x, this.y, deltaTime);
            }
            return;
        }
    }
    
    this.update(deltaTime, time);
};
