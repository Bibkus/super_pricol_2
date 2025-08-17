const express = require('express');
const fs = require('fs');
const path = require('path');
const { createCanvas, loadImage } = require('canvas');
const StackBlur = require('stackblur-canvas');

const app = express();
const PORT = 3000;

app.use(express.static('public'));

const MIN_SIZE = 400;
const MAX_SIZE = 800;

app.get('/puzzle-data', async (req, res) => {
    try {
        const folder = path.join(__dirname, 'images');
        const files = fs.readdirSync(folder).filter(f => f.endsWith('.jpg') || f.endsWith('.png'));
        if (files.length === 0) return res.status(404).json({ error: 'No images found' });

        const randomFile = files[Math.floor(Math.random() * files.length)];
        const filePath = path.join(folder, randomFile);
        const img = await loadImage(filePath);

        // Рассчитываем новые размеры, чтобы вписаться в диапазон MIN_SIZE-MAX_SIZE
        let newWidth, newHeight;

        if (img.width < img.height) {
            newWidth = MIN_SIZE;
            newHeight = img.height * (MIN_SIZE / img.width);
        } else {
            newHeight = MIN_SIZE;
            newWidth = img.width * (MIN_SIZE / img.height);
        }

        if (newWidth > MAX_SIZE || newHeight > MAX_SIZE) {
            if (newWidth > newHeight) {
                newWidth = MAX_SIZE;
                newHeight = img.height * (MAX_SIZE / img.width);
            } else {
                newHeight = MAX_SIZE;
                newWidth = img.width * (MAX_SIZE / img.height);
            }
        }

        // Создаем холст для размытой картинки
        const blurredCanvas = createCanvas(newWidth, newHeight);
        const blurredCtx = blurredCanvas.getContext('2d');
        blurredCtx.drawImage(img, 0, 0, newWidth, newHeight);
        StackBlur.canvasRGBA(blurredCanvas, 0, 0, blurredCanvas.width, blurredCanvas.height, 25);
        const blurredDataUrl = blurredCanvas.toDataURL('image/png');

        // Создаем холст для оригинальной картинки
        const originalCanvas = createCanvas(newWidth, newHeight);
        const originalCtx = originalCanvas.getContext('2d');
        originalCtx.drawImage(img, 0, 0, newWidth, newHeight);
        const originalDataUrl = originalCanvas.toDataURL('image/png');

        // Отправляем всё в одном JSON-объекте
        res.json({
            width: newWidth,
            height: newHeight,
            blurredImage: blurredDataUrl,
            originalImage: originalDataUrl
        });

    } catch (err) {
        console.error('Ошибка сервера:', err);
        res.status(500).json({ error: 'Server error' });
    }
});

app.listen(PORT, () => {
    console.log(`Server running at http://localhost:${PORT}`);
});