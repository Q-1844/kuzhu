/**
 * 探索地图模块 - 让生物倾向于向未探索区域移动
 * 
 * 原理：
 * 1. 将屏幕划分为网格
 * 2. 记录每个网格的"热度"（被访问次数）
 * 3. 热度随时间衰减（让之前走过的地方可以重新探索）
 * 4. 提供API查询某个方向的"吸引力"
 */

class ExplorationMap {
    constructor(canvasWidth, canvasHeight, cellSize = 60) {
        this.cellSize = cellSize;
        this.cols = Math.ceil(canvasWidth / cellSize);
        this.rows = Math.ceil(canvasHeight / cellSize);
        
        this.heatMap = [];
        for (let i = 0; i < this.rows; i++) {
            this.heatMap[i] = [];
            for (let j = 0; j < this.cols; j++) {
                this.heatMap[i][j] = 0;
            }
        }
        
        this.decayRate = 0.002;
        this.heatIncrement = 1.0;
        this.maxHeat = 100;
        
        this.lastUpdateX = -1000;
        this.lastUpdateY = -1000;
        this.minMoveDistance = cellSize * 0.3;
    }

    resize(canvasWidth, canvasHeight) {
        const newCols = Math.ceil(canvasWidth / this.cellSize);
        const newRows = Math.ceil(canvasHeight / this.cellSize);
        
        if (newCols !== this.cols || newRows !== this.rows) {
            this.cols = newCols;
            this.rows = newRows;
            this.heatMap = [];
            for (let i = 0; i < this.rows; i++) {
                this.heatMap[i] = [];
                for (let j = 0; j < this.cols; j++) {
                    this.heatMap[i][j] = 0;
                }
            }
        }
    }

    update(x, y, deltaTime) {
        for (let i = 0; i < this.rows; i++) {
            for (let j = 0; j < this.cols; j++) {
                if (this.heatMap[i][j] > 0) {
                    this.heatMap[i][j] *= (1 - this.decayRate * deltaTime * 60);
                    if (this.heatMap[i][j] < 0.1) this.heatMap[i][j] = 0;
                }
            }
        }

        const dist = Math.hypot(x - this.lastUpdateX, y - this.lastUpdateY);
        if (dist > this.minMoveDistance) {
            const col = Math.floor(x / this.cellSize);
            const row = Math.floor(y / this.cellSize);
            
            if (row >= 0 && row < this.rows && col >= 0 && col < this.cols) {
                this.heatMap[row][col] = Math.min(
                    this.heatMap[row][col] + this.heatIncrement,
                    this.maxHeat
                );
                
                if (row > 0) this.heatMap[row-1][col] = Math.min(this.heatMap[row-1][col] + 0.3, this.maxHeat);
                if (row < this.rows-1) this.heatMap[row+1][col] = Math.min(this.heatMap[row+1][col] + 0.3, this.maxHeat);
                if (col > 0) this.heatMap[row][col-1] = Math.min(this.heatMap[row][col-1] + 0.3, this.maxHeat);
                if (col < this.cols-1) this.heatMap[row][col+1] = Math.min(this.heatMap[row][col+1] + 0.3, this.maxHeat);
            }
            
            this.lastUpdateX = x;
            this.lastUpdateY = y;
        }
    }

    getHeatAt(x, y) {
        const col = Math.floor(x / this.cellSize);
        const row = Math.floor(y / this.cellSize);
        
        if (row >= 0 && row < this.rows && col >= 0 && col < this.cols) {
            return this.heatMap[row][col];
        }
        return 0;
    }

    getAverageHeatInDirection(x, y, angle, distance, sampleCount = 5) {
        let totalHeat = 0;
        let count = 0;
        
        for (let i = 1; i <= sampleCount; i++) {
            const t = i / sampleCount;
            const sampleX = x + Math.cos(angle) * distance * t;
            const sampleY = y + Math.sin(angle) * distance * t;
            totalHeat += this.getHeatAt(sampleX, sampleY);
            count++;
        }
        
        return count > 0 ? totalHeat / count : 0;
    }

    getBestDirection(x, y, currentAngle, numDirections = 8, lookDistance = 150) {
        const directions = [];
        const angleStep = (Math.PI * 2) / numDirections;
        
        for (let i = 0; i < numDirections; i++) {
            const testAngle = currentAngle - Math.PI + i * angleStep;
            
            const testX = x + Math.cos(testAngle) * lookDistance;
            const testY = y + Math.sin(testAngle) * lookDistance;
            
            if (testX < -200 || testX > canvas.width + 200 ||
                testY < -200 || testY > canvas.height + 200) {
                continue;
            }
            
            const heat = this.getAverageHeatInDirection(x, y, testAngle, lookDistance, 4);
            
            directions.push({
                angle: testAngle,
                heat: heat,
                score: 1 / (1 + heat)
            });
        }
        
        if (directions.length === 0) {
            return { angle: currentAngle, heat: 0, score: 1 };
        }
        
        directions.sort((a, b) => b.score - a.score);
        
        const topN = directions.slice(0, Math.min(3, directions.length));
        const totalScore = topN.reduce((sum, d) => sum + d.score, 0);
        let rand = Math.random() * totalScore;
        
        for (const dir of topN) {
            rand -= dir.score;
            if (rand <= 0) {
                return dir;
            }
        }
        
        return directions[0];
    }

    getExplorationInfluence(x, y, currentAngle, strength = 0.3) {
        const best = this.getBestDirection(x, y, currentAngle);
        
        let angleDiff = best.angle - currentAngle;
        while (angleDiff > Math.PI) angleDiff -= Math.PI * 2;
        while (angleDiff < -Math.PI) angleDiff += Math.PI * 2;
        
        return {
            angleAdjustment: angleDiff * strength * best.score,
            targetAngle: best.angle,
            score: best.score,
            heat: best.heat
        };
    }

    draw(ctx, alpha = 0.3) {
        const originalAlpha = ctx.globalAlpha;
        ctx.globalAlpha = alpha;
        
        for (let row = 0; row < this.rows; row++) {
            for (let col = 0; col < this.cols; col++) {
                const heat = this.heatMap[row][col];
                if (heat > 0.5) {
                    const intensity = Math.min(heat / this.maxHeat, 1);
                    const r = Math.floor(255 * intensity);
                    const g = Math.floor(100 * (1 - intensity));
                    const b = Math.floor(100 * (1 - intensity));
                    
                    ctx.fillStyle = `rgb(${r}, ${g}, ${b})`;
                    ctx.fillRect(
                        col * this.cellSize,
                        row * this.cellSize,
                        this.cellSize,
                        this.cellSize
                    );
                }
            }
        }
        
        ctx.globalAlpha = originalAlpha;
    }

    reset() {
        for (let i = 0; i < this.rows; i++) {
            for (let j = 0; j < this.cols; j++) {
                this.heatMap[i][j] = 0;
            }
        }
        this.lastUpdateX = -1000;
        this.lastUpdateY = -1000;
    }

    getStats() {
        let totalHeat = 0;
        let maxHeat = 0;
        let heatedCells = 0;
        
        for (let row = 0; row < this.rows; row++) {
            for (let col = 0; col < this.cols; col++) {
                const h = this.heatMap[row][col];
                if (h > 0) {
                    totalHeat += h;
                    heatedCells++;
                    if (h > maxHeat) maxHeat = h;
                }
            }
        }
        
        return {
            totalCells: this.rows * this.cols,
            heatedCells: heatedCells,
            avgHeat: heatedCells > 0 ? totalHeat / heatedCells : 0,
            maxHeat: maxHeat,
            coverage: heatedCells / (this.rows * this.cols)
        };
    }
}

window.ExplorationMap = ExplorationMap;
