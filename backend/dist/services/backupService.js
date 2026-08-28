"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.BackupService = void 0;
const fs_1 = __importDefault(require("fs"));
const path_1 = __importDefault(require("path"));
const crypto_1 = __importDefault(require("crypto"));
const telegramBot_1 = require("./telegramBot");
/**
 * Resolves the actual SQLite database file path from DATABASE_URL env.
 * Handles both relative paths (local/VPS) and absolute paths (Railway/Render with DATA_DIR).
 */
function getDbFilePath() {
    const dbUrl = process.env.DATABASE_URL || '';
    if (dbUrl.startsWith('file:')) {
        const filePart = dbUrl.replace(/^file:/, '');
        if (path_1.default.isAbsolute(filePart))
            return filePart;
        // Relative: resolve relative to CWD (backend dir on VPS)
        return path_1.default.resolve(process.cwd(), filePart);
    }
    // Fallback: conventional Prisma default location
    return path_1.default.join(process.cwd(), 'prisma', 'dev.db');
}
class BackupService {
    static isBackupDaemonRunning = false;
    static backupIntervalTimer = null;
    /**
     * Generates a safe point-in-time backup copy of the SQLite database
     */
    static async createBackup(prisma) {
        const dbPath = getDbFilePath();
        const backupDir = path_1.default.join(process.cwd(), 'backups');
        if (!fs_1.default.existsSync(backupDir)) {
            fs_1.default.mkdirSync(backupDir, { recursive: true });
        }
        if (!fs_1.default.existsSync(dbPath)) {
            throw new Error(`Database file not found at path: ${dbPath}`);
        }
        const timestamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
        const fileName = `nyx-backup-${timestamp}.db`;
        const destPath = path_1.default.join(backupDir, fileName);
        // Perform safe atomic file copy
        fs_1.default.copyFileSync(dbPath, destPath);
        const stats = fs_1.default.statSync(destPath);
        const fileBuffer = fs_1.default.readFileSync(destPath);
        const sha256 = crypto_1.default.createHash('sha256').update(fileBuffer).digest('hex');
        const userCount = await prisma.user.count();
        const inboundCount = await prisma.inbound.count();
        console.log(`[Backup Service] 📦 Created database backup: ${fileName} (${(stats.size / 1024).toFixed(1)} KB, Users: ${userCount}, Inbounds: ${inboundCount})`);
        return {
            filePath: destPath,
            fileName,
            fileSize: stats.size,
            userCount,
            inboundCount,
            sha256
        };
    }
    /**
     * Restores database from a backup file buffer or path
     */
    static async restoreBackup(prisma, sourceFilePath, reloadXrayCore) {
        const dbPath = getDbFilePath();
        if (!fs_1.default.existsSync(sourceFilePath)) {
            throw new Error(`Source backup file does not exist: ${sourceFilePath}`);
        }
        // Create a rollback safety copy of current db before overwriting
        const rollbackPath = path_1.default.join(process.cwd(), 'prisma/dev.db.rollback');
        if (fs_1.default.existsSync(dbPath)) {
            fs_1.default.copyFileSync(dbPath, rollbackPath);
        }
        try {
            // Disconnect Prisma client momentarily to release SQLite file lock
            await prisma.$disconnect();
            // Overwrite dev.db with backup file
            fs_1.default.copyFileSync(sourceFilePath, dbPath);
            // Reconnect Prisma
            await prisma.$connect();
            const userCount = await prisma.user.count();
            const inboundCount = await prisma.inbound.count();
            console.log(`[Backup Service] ✅ Database restored successfully! (Users: ${userCount}, Inbounds: ${inboundCount})`);
            // Reload Xray core to apply restored users and inbounds
            await reloadXrayCore();
            // Clean up rollback copy
            if (fs_1.default.existsSync(rollbackPath)) {
                fs_1.default.unlinkSync(rollbackPath);
            }
            return { userCount, inboundCount };
        }
        catch (err) {
            console.error('[Backup Service] ❌ Restore failed! Rolling back to original database...', err);
            // Rollback to original db if restore failed
            if (fs_1.default.existsSync(rollbackPath)) {
                fs_1.default.copyFileSync(rollbackPath, dbPath);
                await prisma.$connect();
                fs_1.default.unlinkSync(rollbackPath);
            }
            throw new Error(`Database restore failed: ${err.message}`);
        }
    }
    /**
     * Performs backup and sends document directly to Telegram Admin Chat
     */
    static async sendBackupToTelegram(prisma) {
        const backup = await this.createBackup(prisma);
        const caption = `📦 <b>[Nyx Database Backup / بکاپ اتوماتیک دیتابیس]</b>\n\n` +
            `👤 <b>Total Users:</b> ${backup.userCount}\n` +
            `🌐 <b>Total Inbounds:</b> ${backup.inboundCount}\n` +
            `📅 <b>Date:</b> ${new Date().toLocaleTimeString('fa-IR')} - ${new Date().toLocaleDateString('fa-IR')}\n` +
            `🔒 <b>SHA256:</b> <code>${backup.sha256.slice(0, 16)}...</code>\n\n` +
            `<i>To restore this backup, simply upload/forward this .db file to the Telegram bot!</i>`;
        const sent = await (0, telegramBot_1.sendAdminDocument)(backup.filePath, backup.fileName, caption);
        if (!sent) {
            throw new Error('BOT_NOT_CONFIGURED');
        }
        return backup;
    }
    /**
     * Starts daily automated backup daemon
     */
    static startBackupDaemon(prisma, intervalMs = 86400000) {
        if (this.isBackupDaemonRunning)
            return;
        this.isBackupDaemonRunning = true;
        console.log(`[Backup Service] Automated Telegram backup daemon started (Runs every ${intervalMs / 3600000}h)...`);
        // Run initial backup 30 seconds after server startup
        setTimeout(() => {
            this.sendBackupToTelegram(prisma).catch(() => { });
        }, 30000);
        this.backupIntervalTimer = setInterval(() => {
            this.sendBackupToTelegram(prisma).catch(() => { });
        }, intervalMs);
    }
}
exports.BackupService = BackupService;
