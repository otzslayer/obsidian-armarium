import { execFile } from "node:child_process";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { promisify } from "node:util";
import esbuild from "esbuild";
import sveltePlugin from "esbuild-svelte";

// Obsidian 없이 Svelte 화면을 브라우저에서 보려고 preview/main.ts를 묶어 내장 서버로 띄운다.
// `--shot <out.png>`을 주면 한 번만 묶어 헤드리스 Chrome으로 스크린숏을 찍고 서버를 닫는다.
// 배율을 주면 같은 화면을 그 배수의 픽셀로 찍어, 얇은 막대나 그림자처럼 작은 부분을 확대해 볼 수 있다.
// `--pull <제목>`을 주면 그 책을 꺼낸 화면을 찍고, 빈 제목을 주면 아무 책도 꺼내지 않는다. 주지 않으면 첫 책을 꺼낸다.
const CHROME = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
/** 헤드리스 Chrome이 실제로 그리는 가장 좁은 창 폭. 더 좁은 화면은 preview/frame.html의 iframe 안에 그린다. */
const MIN_WINDOW_WIDTH = 500;
/** 표지와 책등 이미지를 네트워크에서 불러오는 화면이라 3초로는 이미지가 다 그려지지 않는다. */
const VIRTUAL_TIME_BUDGET_MS = 8000;

const pullIndex = process.argv.indexOf("--pull");
const pull = pullIndex === -1 ? undefined : process.argv[pullIndex + 1];
if (pullIndex !== -1 && pull === undefined) throw new Error("사용법: --pull <제목>");
// --pull과 그 값을 빼야 아래의 위치 인자(가로x세로, 배율)가 제자리에 남는다.
if (pullIndex !== -1) process.argv.splice(pullIndex, 2);

const shotIndex = process.argv.indexOf("--shot");
const shotPath = shotIndex === -1 ? undefined : process.argv[shotIndex + 1];
if (shotIndex !== -1 && !shotPath) {
	throw new Error("사용법: npm run preview:shot -- <out.png> [가로x세로] [배율] [--pull <제목>]");
}

const context = await esbuild.context({
	entryPoints: ["preview/main.ts"],
	bundle: true,
	mainFields: ["svelte", "browser", "module", "main"],
	conditions: ["svelte", "browser"],
	plugins: [sveltePlugin({ compilerOptions: { css: "injected" } })],
	format: "iife",
	target: "es2020",
	sourcemap: "inline",
	outfile: "preview/build/preview.js",
	logLevel: shotPath ? "warning" : "info",
});

if (shotPath) {
	const size = process.argv[shotIndex + 2] ?? "1200x1100";
	const scale = Number(process.argv[shotIndex + 3] ?? 1);
	const width = Number(size.split("x")[0]);
	if (!(scale > 0)) throw new Error(`배율은 0보다 큰 수여야 합니다: ${process.argv[shotIndex + 3]}`);
	// 서버는 요청을 받을 때 다시 묶으므로 watch 없이 띄우고, 빈 포트를 골라 이미 떠 있는 미리보기와 겹치지 않게 한다.
	const { port } = await context.serve({ servedir: "preview", host: "127.0.0.1", port: 0 });
	const query = new URLSearchParams(pull === undefined ? {} : { pull });
	// 좁은 화면은 500px 창 왼쪽에 그 폭의 iframe을 두고, 스크린숏을 요청한 폭으로 잘라 iframe만 남긴다.
	if (width < MIN_WINDOW_WIDTH) query.set("width", String(width));
	const page = width < MIN_WINDOW_WIDTH ? "frame.html" : "";
	const profile = await mkdtemp(join(tmpdir(), "armarium-preview-"));
	try {
		await promisify(execFile)(CHROME, [
			"--headless=new",
			"--hide-scrollbars",
			`--user-data-dir=${profile}`,
			`--window-size=${size.replace("x", ",")}`,
			`--force-device-scale-factor=${scale}`,
			`--virtual-time-budget=${VIRTUAL_TIME_BUDGET_MS}`,
			`--screenshot=${resolve(shotPath)}`,
			`http://127.0.0.1:${port}/${page}${query.size > 0 ? `?${query}` : ""}`,
		]);
		console.info(`스크린숏: ${resolve(shotPath)}`);
	} finally {
		await context.dispose();
		await rm(profile, { recursive: true, force: true });
	}
} else {
	await context.watch();
	const { port } = await context.serve({ servedir: "preview", port: Number(process.env.PORT ?? 8123) });
	console.info(`책장 미리보기: http://localhost:${port}/`);
}
