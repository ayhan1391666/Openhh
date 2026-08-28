"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.ensureXrayBinary = ensureXrayBinary;
const fs_1 = __importDefault(require("fs"));
const path_1 = __importDefault(require("path"));
const axios_1 = __importDefault(require("axios"));
const child_process_1 = require("child_process");
const XRAY_DIR = path_1.default.join(process.cwd(), 'bin');
const XRAY_EXEC = process.platform === 'win32' ? path_1.default.join(XRAY_DIR, 'xray.exe') : path_1.default.join(XRAY_DIR, 'xray');
async function ensureXrayBinary() {
    if (!fs_1.default.existsSync(XRAY_DIR)) {
        fs_1.default.mkdirSync(XRAY_DIR, { recursive: true });
    }
    const testExecution = (execPath) => {
        if (!fs_1.default.existsSync(execPath))
            return false;
        try {
            if (process.platform !== 'win32') {
                fs_1.default.chmodSync(execPath, '755');
            }
            const verOutput = (0, child_process_1.execSync)(`"${execPath}" version`).toString();
            return verOutput.includes('Xray');
        }
        catch (e) {
            return false;
        }
    };
    // 1. Check if binary already exists locally & functions correctly
    if (testExecution(XRAY_EXEC)) {
        console.log(`[Xray Downloader] ✅ Confirmed working Xray binary at: ${XRAY_EXEC}`);
        return XRAY_EXEC;
    }
    // 2. Check if a local xray.zip was manually placed in bin/
    const zipPath = path_1.default.join(XRAY_DIR, 'xray.zip');
    if (fs_1.default.existsSync(zipPath)) {
        console.log('[Xray Downloader] Found local xray.zip! Extracting...');
        try {
            if (process.platform === 'win32') {
                (0, child_process_1.execSync)(`powershell -Command "Expand-Archive -Path '${zipPath}' -DestinationPath '${XRAY_DIR}' -Force"`);
            }
            else {
                (0, child_process_1.execSync)(`unzip -o "${zipPath}" -d "${XRAY_DIR}" && chmod +x "${XRAY_EXEC}"`);
            }
            if (testExecution(XRAY_EXEC)) {
                console.log(`[Xray Downloader] ✅ Extracted local binary to: ${XRAY_EXEC}`);
                return XRAY_EXEC;
            }
        }
        catch (err) {
            console.warn('[Xray Downloader] Failed to extract local xray.zip, attempting web download...');
        }
    }
    console.log('[Xray Downloader] Binary not found or invalid. Fetching release info from GitHub...');
    const platform = process.platform === 'win32' ? 'windows-64' : (process.arch === 'arm64' ? 'linux-arm64-v8a' : 'linux-64');
    const assetFilename = `Xray-${platform}.zip`;
    let latestTag = 'v25.1.30'; // Hardcoded safe fallback version
    let directAssetUrl = '';
    // 3. Try to query GitHub API for exact tag and asset URL
    try {
        const apiRes = await axios_1.default.get('https://api.github.com/repos/XTLS/Xray-core/releases/latest', {
            headers: { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)' },
            timeout: 8000
        });
        if (apiRes.data && apiRes.data.tag_name) {
            latestTag = apiRes.data.tag_name;
            const asset = apiRes.data.assets?.find((a) => a.name === assetFilename);
            if (asset && asset.browser_download_url) {
                directAssetUrl = asset.browser_download_url;
            }
        }
    }
    catch (err) {
        console.warn('[Xray Downloader] GitHub API check skipped/failed, using mirror fallback tag:', latestTag);
    }
    // 4. Candidate Download URLs (Direct + Anti-Block Mirrors)
    const candidateUrls = [];
    candidateUrls.push(`https://github.com/XTLS/Xray-core/releases/latest/download/${assetFilename}`);
    if (directAssetUrl) {
        candidateUrls.push(directAssetUrl);
    }
    candidateUrls.push(`https://github.com/XTLS/Xray-core/releases/download/${latestTag}/${assetFilename}`, `https://ghproxy.net/https://github.com/XTLS/Xray-core/releases/latest/download/${assetFilename}`, `https://mirror.ghproxy.com/https://github.com/XTLS/Xray-core/releases/latest/download/${assetFilename}`);
    let downloadedSuccessfully = false;
    for (const url of candidateUrls) {
        try {
            console.log(`[Xray Downloader] Attempting download from: ${url}`);
            const response = await (0, axios_1.default)({
                method: 'GET',
                url: url,
                responseType: 'arraybuffer',
                maxRedirects: 10,
                timeout: 25000,
                headers: {
                    'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)'
                }
            });
            if (response.status === 200 && response.data && response.data.byteLength > 1000000) {
                fs_1.default.writeFileSync(zipPath, response.data);
                console.log(`[Xray Downloader] Downloaded ${response.data.byteLength} bytes successfully!`);
                downloadedSuccessfully = true;
                break;
            }
        }
        catch (err) {
            console.warn(`[Xray Downloader] Mirror failed (${url}):`, err.message || err);
        }
    }
    if (!downloadedSuccessfully) {
        if (fs_1.default.existsSync(XRAY_EXEC)) {
            return XRAY_EXEC;
        }
        throw new Error(`[Xray Downloader] ❌ Failed to download Xray-core binary. Please manually place 'xray' or 'xray.exe' in ${XRAY_DIR}`);
    }
    // 5. Extract Archive
    try {
        console.log('[Xray Downloader] Extracting Xray archive...');
        if (process.platform === 'win32') {
            (0, child_process_1.execSync)(`powershell -Command "Expand-Archive -Path '${zipPath}' -DestinationPath '${XRAY_DIR}' -Force"`);
        }
        else {
            (0, child_process_1.execSync)(`unzip -o "${zipPath}" -d "${XRAY_DIR}" && chmod +x "${XRAY_EXEC}"`);
        }
        if (fs_1.default.existsSync(zipPath)) {
            fs_1.default.unlinkSync(zipPath);
        }
        if (testExecution(XRAY_EXEC)) {
            console.log(`[Xray Downloader] ✅ Xray-core binary successfully installed and verified at: ${XRAY_EXEC}`);
            return XRAY_EXEC;
        }
        else {
            throw new Error(`Binary extracted at ${XRAY_EXEC} failed execution test`);
        }
    }
    catch (extractErr) {
        console.error('[Xray Downloader] Failed to extract or verify archive:', extractErr.message || extractErr);
        throw extractErr;
    }
}
