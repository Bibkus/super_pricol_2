const canvas = document.getElementById('puzzleCanvas');
const ctx = canvas.getContext('2d');

let img;
let originalImg;
let pieces = [];
let pieceWidth, pieceHeight;
const rows = 3;
const cols = 3;
let draggingPiece = null;
let offsetX = 0;
let offsetY = 0;
const snapThreshold = 20;
const maxOffset = 100;
let puzzleSolved = false;
let currentImageSize = {};
let animationFrameId = null; // <-- Новая переменная для хранения ID анимации

// загружаем размытое изображение для пазла
async function loadImage() {
    puzzleSolved = false;

    // Останавливаем старую анимацию, если она есть
    if (animationFrameId) {
        cancelAnimationFrame(animationFrameId);
    }

    ctx.clearRect(0, 0, canvas.width, canvas.height);

    // Делаем один запрос и получаем все данные
    const response = await fetch('/puzzle-data');
    const data = await response.json();

    currentImageSize = { width: data.width, height: data.height };

    img = new Image();
    originalImg = new Image();

    // Ждем, пока загрузятся оба изображения
    const imagePromises = [
        new Promise(resolve => { img.onload = resolve; }),
        new Promise(resolve => { originalImg.onload = resolve; })
    ];

    img.src = data.blurredImage;
    originalImg.src = data.originalImage;

    await Promise.all(imagePromises);

    createPuzzle();
}

// создаем пазл
function createPuzzle() {
    const puzzleWidth = currentImageSize.width;
    const puzzleHeight = currentImageSize.height;

    pieceWidth = puzzleWidth / cols;
    pieceHeight = puzzleHeight / rows;

    canvas.width = puzzleWidth + maxOffset * 2;
    canvas.height = puzzleHeight + maxOffset * 2;

    ctx.clearRect(0, 0, canvas.width, canvas.height);

    pieces = [];

    for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
            const baseX = c * pieceWidth;
            const baseY = r * pieceHeight;

            const randX = baseX + Math.random() * maxOffset * 2 - maxOffset;
            const randY = baseY + Math.random() * maxOffset * 2 - maxOffset;

            pieces.push({
                x: baseX,
                y: baseY,
                currentX: randX + maxOffset,
                currentY: randY + maxOffset,
                snapped: false
            });
        }
    }

    drawPuzzle();
}

// рисуем пазл
function drawPuzzle() {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.strokeStyle = 'rgba(255,255,255,0.1)';
    ctx.lineWidth = 2;

    for (let r = 0; r <= rows; r++) {
        const y = maxOffset + r * pieceHeight;
        ctx.beginPath();
        ctx.moveTo(maxOffset, y);
        ctx.lineTo(maxOffset + cols * pieceWidth, y);
        ctx.stroke();
    }

    for (let c = 0; c <= cols; c++) {
        const x = maxOffset + c * pieceWidth;
        ctx.beginPath();
        ctx.moveTo(x, maxOffset);
        ctx.lineTo(x, maxOffset + rows * pieceHeight);
        ctx.stroke();
    }

    for (const piece of pieces) {
        ctx.drawImage(
            img,
            piece.x, piece.y, pieceWidth, pieceHeight,
            piece.currentX, piece.currentY, pieceWidth, pieceHeight
        );
        ctx.strokeStyle = 'rgba(255,255,255,0.2)';
        ctx.strokeRect(piece.currentX, piece.currentY, pieceWidth, pieceHeight);
    }
}


// проверяем, какой кусок под курсором
function getPieceAt(x, y) {
    for (let i = pieces.length - 1; i >= 0; i--) {
        const p = pieces[i];
        if (!p.snapped &&
            x >= p.currentX && x <= p.currentX + pieceWidth &&
            y >= p.currentY && y <= p.currentY + pieceHeight) {
            return p;
        }
    }
    return null;
}

// Drag & Drop
canvas.addEventListener('mousedown', e => {
    const rect = canvas.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;

    const piece = getPieceAt(x, y);
    if (piece) {
        draggingPiece = piece;
        offsetX = x - piece.currentX;
        offsetY = y - piece.currentY;
        pieces = pieces.filter(p => p !== piece);
        pieces.push(piece);
    }
});

canvas.addEventListener('mousemove', e => {
    if (!draggingPiece) return;
    const rect = canvas.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;

    draggingPiece.currentX = x - offsetX;
    draggingPiece.currentY = y - offsetY;
    drawPuzzle();
});

canvas.addEventListener('mouseup', e => {
    if (draggingPiece) {
        const dx = draggingPiece.currentX - maxOffset - draggingPiece.x;
        const dy = draggingPiece.currentY - maxOffset - draggingPiece.y;
        if (Math.abs(dx) < snapThreshold && Math.abs(dy) < snapThreshold) {
            draggingPiece.currentX = draggingPiece.x + maxOffset;
            draggingPiece.currentY = draggingPiece.y + maxOffset;
            draggingPiece.snapped = true;
        }
        drawPuzzle();
        checkPuzzleSolved();
    }
    draggingPiece = null;
});

canvas.addEventListener('mouseleave', e => {
    draggingPiece = null;
});

// проверка решения пазла
function checkPuzzleSolved() {
    if (puzzleSolved) return;
    const allSnapped = pieces.every(p => p.snapped);
    if (allSnapped) {
        puzzleSolved = true;
        revealOriginal();
    }
}

// показываем оригинал после сборки
function revealOriginal() {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(originalImg, maxOffset, maxOffset, currentImageSize.width, currentImageSize.height);

    // Конфети эффект
    const confettiCount = 300;
    const confetti = [];

    for (let i = 0; i < confettiCount; i++) {
        confetti.push({
            x: canvas.width / 2,
            y: canvas.height / 2,
            vx: (Math.random() - 0.5) * 15,
            vy: (Math.random() - 1.5) * 15,
            size: Math.random() * 8 + 4,
            angle: Math.random() * 2 * Math.PI,
            angularVelocity: (Math.random() - 0.5) * 0.2,
            color: `hsl(${Math.random() * 360}, 100%, 50%)`,
            alpha: 1
        });
    }

    function drawConfetti() {
        // Добавляем очистку и отрисовку в сам цикл
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        ctx.drawImage(originalImg, maxOffset, maxOffset, currentImageSize.width, currentImageSize.height);

        confetti.forEach(p => {
            ctx.save();
            ctx.translate(p.x, p.y);
            ctx.rotate(p.angle);
            ctx.fillStyle = p.color;
            ctx.globalAlpha = p.alpha;
            ctx.fillRect(-p.size / 2, -p.size / 2, p.size, p.size);
            ctx.restore();

            p.x += p.vx;
            p.y += p.vy;
            p.vy += 0.3;
            p.angle += p.angularVelocity;
            p.alpha -= 0.01;
        });
        ctx.globalAlpha = 1;

        if (confetti.some(p => p.alpha > 0)) {
            animationFrameId = requestAnimationFrame(drawConfetti); // <-- Сохраняем ID
        }
    }

    drawConfetti();
}

// Добавляем функционал для кнопки "Начать заново"
const newGameButton = document.getElementById('newGameButton');
newGameButton.addEventListener('click', () => {
    puzzleSolved = false;
    loadImage();
});

loadImage();