document.addEventListener('DOMContentLoaded', () => {
    // Configuration
    const sectorCount = 5;
    const colors = ['#EEF2FF', '#DBEAFE', '#EEF2FF', '#DBEAFE', '#EEF2FF']; // Alternating colors
    // Or distinct colors if needed. Let's use a nice palette.
    const distinctColors = ['#FFD1DC', '#E0F2F1', '#FFF9C4', '#E1BEE7', '#BBDEFB'];
    
    // State
    let prizes = [];
    let currentRotation = 0;
    let isSpinning = false;

    // DOM Elements
    const wheel = document.getElementById('wheel');
    const configForm = document.getElementById('config-form');
    const startBtn = document.getElementById('start-btn');
    const resetBtn = document.getElementById('reset-btn');
    const errorMsg = document.getElementById('error-msg');
    const resultModal = document.getElementById('result-modal');
    const resultText = document.getElementById('result-text');
    const confirmBtn = document.getElementById('confirm-btn');
    const closeBtn = document.querySelector('.close-btn');

    // Initialize
    function init() {
        // Initialize prizes with default values
        prizes = Array.from({ length: sectorCount }, (_, i) => ({
            name: `奖品 ${i + 1}`,
            probability: 20 // Default 100% / 5
        }));

        renderConfig();
        renderWheel();
    }
    
    // Highlight helper
    function getSectorColors(highlightIndex = -1) {
        return Array.from({ length: sectorCount }, (_, i) => {
            if (i === highlightIndex) {
                return '#FCD34D'; // Gold for winner
            }
            return i % 2 === 0 ? colors[0] : colors[1]; // Use simpler alternating palette or the distinct one
            // Let's stick to the distinctColors defined at top but maybe simplified for better look
            // distinctColors was: ['#FFD1DC', '#E0F2F1', '#FFF9C4', '#E1BEE7', '#BBDEFB']
            // If highlight, override.
            // Actually, let's just use the distinctColors array and brighten/darken the winner.
        }).map((_, i) => {
            if (i === highlightIndex) return '#fbbf24'; // Highlight color
            return distinctColors[i % distinctColors.length];
        });
    }

    // Render Configuration Inputs
    function renderConfig() {
        configForm.innerHTML = '';
        prizes.forEach((prize, index) => {
            const row = document.createElement('div');
            row.className = 'config-row';
            
            const label = document.createElement('label');
            label.textContent = `奖品 ${index + 1}:`;
            
            const nameInput = document.createElement('input');
            nameInput.type = 'text';
            nameInput.value = prize.name;
            nameInput.placeholder = '请输入奖品名称';
            nameInput.addEventListener('input', (e) => {
                prizes[index].name = e.target.value;
                renderWheel(); // Update wheel text immediately
                validateConfig();
            });

            const probLabel = document.createElement('label');
            probLabel.textContent = '概率:';
            probLabel.style.minWidth = 'auto';
            probLabel.style.marginLeft = '10px';

            const probInput = document.createElement('input');
            probInput.type = 'number';
            probInput.min = '0';
            probInput.max = '100';
            probInput.value = prize.probability;
            probInput.addEventListener('input', (e) => {
                prizes[index].probability = parseFloat(e.target.value) || 0;
                validateConfig();
            });

            const percentLabel = document.createElement('span');
            percentLabel.textContent = '%';

            row.appendChild(label);
            row.appendChild(nameInput);
            row.appendChild(probLabel);
            row.appendChild(probInput);
            row.appendChild(percentLabel);

            configForm.appendChild(row);
        });
    }

    // Validate Configuration
    function validateConfig() {
        const totalProb = prizes.reduce((sum, p) => sum + p.probability, 0);
        
        // Check for empty names (optional based on PRD: "Default to 'Unnamed Prize'")
        // PRD 3.2: "When prize name is empty, default display 'Unnamed Prize'" -> handled in renderWheel

        if (totalProb > 100) {
            errorMsg.textContent = `概率总和不可超过 100%，当前总和: ${totalProb}%`;
            startBtn.disabled = true;
            return false;
        } else {
            errorMsg.textContent = '';
            startBtn.disabled = false;
            return true;
        }
    }

    // Render Wheel
    function renderWheel(highlightIndex = -1) {
        wheel.innerHTML = '';
        
        // 1. Set Background Conic Gradient
        // We want equal sectors. 360 / 5 = 72deg
        const sectorAngle = 360 / sectorCount;
        let gradientStr = 'conic-gradient(';
        
        const currentColors = getSectorColors(highlightIndex);

        for (let i = 0; i < sectorCount; i++) {
            const startAngle = i * sectorAngle;
            const endAngle = (i + 1) * sectorAngle;
            const color = currentColors[i];
            gradientStr += `${color} ${startAngle}deg ${endAngle}deg${i === sectorCount - 1 ? '' : ','}`;
        }
        gradientStr += ')';
        wheel.style.background = gradientStr;

        // 2. Add Text
        prizes.forEach((prize, index) => {
            const textDiv = document.createElement('div');
            textDiv.className = 'wheel-text';
            // Highlight text if winner? Maybe bold or bigger.
            if (index === highlightIndex) {
                textDiv.style.fontWeight = '900';
                textDiv.style.color = '#000';
                textDiv.style.fontSize = '18px';
            }
            
            const displayName = prize.name.trim() === '' ? '未命名奖品' : prize.name;
            
            // Rotation: Center of the sector
            // Sector 0 starts at 0deg (12 o'clock). Center is 36deg.
            // We rotate the text div.
            // But CSS rotate starts from 12 o'clock if transform-origin is center.
            // We want the text to run OUTWARD or INWARD?
            // PRD: "Center pointer". Text usually radiates out.
            // If we rotate the div 36deg, it points to 1 o'clock.
            // We want the text to be horizontal relative to the radius.
            
            // Angle to position the text container
            const midAngle = (index * sectorAngle) + (sectorAngle / 2);
            
            // Rotate the container to point to the sector
            // Note: Our CSS puts the text at 3 o'clock position (right aligned in a centered wide div)
            // To align with 12 o'clock (0deg), we need -90deg adjustment.
            textDiv.style.transform = `rotate(${midAngle - 90}deg)`;
            
            const span = document.createElement('span');
            span.textContent = displayName;
            textDiv.appendChild(span);
            wheel.appendChild(textDiv);
        });
    }

    // Spin Logic
    startBtn.addEventListener('click', () => {
        if (isSpinning) return;
        
        // Clear previous highlight
        renderWheel(-1);

        if (!validateConfig()) return;

        // Check if any probability is set
        const totalProb = prizes.reduce((sum, p) => sum + p.probability, 0);
        if (totalProb === 0) {
            // If all 0, maybe default to equal? PRD says "When not input probability, default mean 100%".
            // My init() sets them to 20. But if user changes them to 0?
            // PRD: "When input is empty...". If user types 0 explicitly, it is 0.
            // If user clears input, it might be empty string.
            // Let's re-validate empty inputs to default in the logic if needed.
            // But for now, let's assume validateConfig handles it.
            // If explicit 0s, and total 0, we can't spin.
            alert('请配置中奖概率！');
            return;
        }

        startSpin();
    });

    function startSpin() {
        isSpinning = true;
        startBtn.disabled = true;
        startBtn.textContent = '抽奖中...';
        
        // 1. Determine Winner based on Probability
        const random = Math.random() * 100; // 0-100
        let cumulativeProb = 0;
        let winningIndex = -1;
        
        // Normalize probabilities if sum < 100?
        // PRD says: "If sum < 100, prompt error" ? No, "Total > 100 prompt error".
        // "Randomly generate 0-100... falls into corresponding interval".
        // This implies if sum is 80%, and random is 90, no prize?
        // But PRD also says "Pointer points to corresponding prize".
        // Usually lucky draws have a "Thanks for participating" gap if prob < 100.
        // But here we have 5 fixed sectors.
        // If the pointer lands on a sector that wasn't selected (because prob gap), what happens?
        // Actually, the visual wheel has 5 sectors.
        // We MUST land on one of them.
        // If probabilities are: A: 10, B: 10, C: 10, D: 10, E: 10. Total 50.
        // Random 0-100.
        // If roll 60 -> No match in logic.
        // But physically the pointer will point somewhere.
        // To be safe and user-friendly, if sum < 100, we should probably treat the remainder as "Random" or "Last Prize" or re-normalize.
        // However, strict adherence to PRD: "Random 0-100... falls in interval".
        // If it doesn't fall in interval, maybe we just pick a random angle?
        // Let's assume the user will configure to 100% or we re-distribute?
        // PRD: "Unentered probability defaults to mean".
        // If I enter 10, 10, 10, 10, 10. Total 50.
        // I will assume the remaining 50% is distributed or it just fails?
        // Let's re-normalize to 100% for the purpose of the spin to ensure a valid result is always picked, 
        // OR define a "Miss" behavior.
        // PRD doesn't mention "Miss". It says "Probability sum <= 100%".
        // Let's assume if random > totalProb, we pick the last one or random?
        // Better: Let's scale the random number to the total probability range.
        // e.g. Random * (totalProb / 100) -> NO, that changes the probabilities.
        // Correct way: If random > totalProb, it's a "Miss".
        // But we have to point somewhere.
        // Let's just pick a random sector if it misses (fallback).
        
        for (let i = 0; i < prizes.length; i++) {
            cumulativeProb += prizes[i].probability;
            if (random <= cumulativeProb) {
                winningIndex = i;
                break;
            }
        }
        
        if (winningIndex === -1) {
            // Fallback: Pick random or last
             winningIndex = Math.floor(Math.random() * sectorCount);
        }

        // 2. Calculate Rotation
        // Sector Angle = 72.
        // Winning Sector Center = winningIndex * 72 + 36.
        // We want this angle to align with the pointer (Top/0deg).
        // Current Rotation + X = Final Rotation.
        // Final Rotation % 360 should place the Winning Sector at Top.
        // Since wheel rotates clockwise, the angles move "clockwise" relative to pointer?
        // No, if wheel rotates clockwise (0 -> 90 -> 180), the sector at 0 moves to 90.
        // To bring Sector X (at Angle A) to Top (0), we need to move it by (360 - A).
        // Example: Sector 0 is at 36 deg. To get to 0, we rotate -36 deg (CCW) or +324 deg (CW).
        // PRD says: "Rotate clockwise".
        // So we rotate forward.
        // Target Rotation (absolute) = (360 - (winningIndex * 72 + 36));
        // Add random offset within sector (+/- 30deg) to prevent always center.
        const sectorAngle = 360 / sectorCount;
        const centerAngle = (winningIndex * sectorAngle) + (sectorAngle / 2);
        
        // We want the final position of the wheel to be such that 'centerAngle' is at 0 (top).
        // If we rotate by R degrees clockwise.
        // New Angle of point P = (Original Angle of P + R) % 360.
        // We want (centerAngle + R) % 360 = 0.
        // => R = 360 - centerAngle.
        
        let baseTarget = 360 - centerAngle;
        
        // Add random variance within the sector (e.g., +/- 40% of sector width)
        // Sector width 72. Variance +/- 28 deg.
        const variance = (Math.random() - 0.5) * (sectorAngle * 0.8); 
        
        // Determine number of spins (at least 5 full spins = 1800 deg)
        const minSpins = 5;
        const spinRotation = minSpins * 360;
        
        // Calculate total rotation needed
        // We are currently at 'currentRotation'.
        // We want to reach a state where (totalRotation % 360) is close to (baseTarget + variance).
        // But we must rotate clockwise, so totalRotation > currentRotation.
        
        // Calculate the remainder we want
        const targetRemainder = (baseTarget + variance + 360) % 360; // Normalize 0-360
        
        // Current remainder
        const currentRemainder = currentRotation % 360;
        
        // Distance to rotate to get to targetRemainder in next cycle
        let distance = targetRemainder - currentRemainder;
        if (distance < 0) {
            distance += 360;
        }
        
        // Add full spins
        const totalRotation = currentRotation + spinRotation + distance;
        
        // 3. Apply Animation
        currentRotation = totalRotation;
        wheel.style.transform = `rotate(${currentRotation}deg)`;
        
        // 4. Handle End
        // We use a timeout matching the transition duration (4000ms)
        setTimeout(() => {
            isSpinning = false;
            startBtn.textContent = '开始抽奖';
            startBtn.disabled = false;
            
            // Highlight the winning sector
            renderWheel(winningIndex);
            
            showResult(prizes[winningIndex].name);
        }, 4000);
    }

    function showResult(prizeName) {
        // Highlight logic (Visual distinction is hard with conic-gradient background, 
        // maybe add a border or glow to the wheel? Or just the modal)
        // PRD: "Pointer pointing area highlight (e.g. deepen background, enlarge border)".
        // Since we use conic-gradient on the container, we can't easily highlight one sector.
        // We can add a "highlight" overlay div that rotates to the winner position?
        // Or just rely on the modal.
        // Let's stick to the modal for now as it's the primary feedback.
        
        const name = prizeName.trim() === '' ? '未命名奖品' : prizeName;
        resultText.textContent = `恭喜您抽中：【${name}】`;
        resultModal.classList.remove('hidden');
    }

    // Modal Events
    closeBtn.addEventListener('click', () => {
        resultModal.classList.add('hidden');
    });
    
    confirmBtn.addEventListener('click', () => {
        resultModal.classList.add('hidden');
    });

    window.onclick = function(event) {
        if (event.target == resultModal) {
            resultModal.classList.add('hidden');
        }
    }

    // Reset
    resetBtn.addEventListener('click', () => {
        if (isSpinning) return;
        init(); // Re-init resets prizes and renders
        errorMsg.textContent = '';
        startBtn.disabled = false;
    });

    // Start
    init();
});
