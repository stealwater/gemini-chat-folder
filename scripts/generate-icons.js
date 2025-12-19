import sharp from 'sharp';
import fs from 'fs';
import path from 'path';

const svgPath = 'public/icon.svg';
const iconDir = 'public/icon';
const sizes = [16, 32, 48, 96, 128];

if (!fs.existsSync(iconDir)) {
    fs.mkdirSync(iconDir, { recursive: true });
}

async function generate() {
    try {
        const svgBuffer = fs.readFileSync(svgPath);
        for (const size of sizes) {
            await sharp(svgBuffer)
                .resize(size, size)
                .toFile(path.join(iconDir, `${size}.png`));
            console.log(`Generated public/icon/${size}.png`);
        }
    } catch (err) {
        console.error('Failed to generate icons:', err);
        process.exit(1);
    }
}

generate();
