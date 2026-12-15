import { copyFileSync, existsSync, mkdirSync } from "fs";
import { join } from "path";

// 볼트 경로는 환경마다 다르므로 환경변수 ARMARIUM_VAULT로 받는다. npm run deploy:dev는 .env도 읽는다.
const VAULT = process.env.ARMARIUM_VAULT;
const PLUGIN_ID = "armarium";
const FILES = ["main.js", "manifest.json", "styles.css"];

if (!VAULT || !existsSync(VAULT)) {
	console.error(`볼트 경로를 찾을 수 없습니다: ${VAULT ?? "(지정 안 됨)"}`);
	console.error(
		'.env에 ARMARIUM_VAULT=/path/to/DevVault를 적거나 ARMARIUM_VAULT="/path/to/DevVault" npm run deploy:dev로 실행하세요.',
	);
	process.exit(1);
}

const dest = join(VAULT, ".obsidian", "plugins", PLUGIN_ID);
mkdirSync(dest, { recursive: true });

for (const file of FILES) {
	if (!existsSync(file)) continue;
	copyFileSync(file, join(dest, file));
	console.log(`복사 완료: ${file} → ${dest}`);
}

console.log("Obsidian에서 Armarium 플러그인을 다시 불러오세요.");
