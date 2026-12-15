import esbuild from "esbuild";
import sveltePlugin from "esbuild-svelte";

// Obsidian 없이 Svelte 화면을 브라우저에서 보려고 preview/main.ts를 묶어 내장 서버로 띄운다.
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
	logLevel: "info",
});

await context.watch();
const { port } = await context.serve({ servedir: "preview", port: Number(process.env.PORT ?? 8123) });
console.info(`책장 미리보기: http://localhost:${port}/`);
