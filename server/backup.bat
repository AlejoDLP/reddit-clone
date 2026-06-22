@echo off
set TIMESTAMP=%date:~10,4%%date:~7,2%%date:~4,2%_%time:~0,2%%time:~3,2%%time:~6,2%
set TIMESTAMP=%TIMESTAMP: =0%
set BACKUP_DIR=backups\%TIMESTAMP%

mkdir %BACKUP_DIR%
mongodump --uri="mongodb://localhost:27017/reddit-clone" --out="%BACKUP_DIR%"

echo Backup created: %BACKUP_DIR%
pause
