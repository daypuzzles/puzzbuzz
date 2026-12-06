#!/bin/sh
cd "$(dirname "$0")" && npx tailwindcss -c tailwind.config.js -i input.css -o ../styles.css --minify
