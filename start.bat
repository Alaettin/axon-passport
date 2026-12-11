@echo off
title AXON Passport
cd /d "%~dp0"
set DB_PATH=./data/db/axon-passport.db
if not exist "node_modules" (
    echo Installing dependencies...
    npm install
)
npm run dev
