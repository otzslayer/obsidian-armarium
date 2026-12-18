import { compile } from "svelte/compiler";
import { defineConfig, type Plugin } from "vitest/config";

/**
 * 컴포넌트 테스트가 .svelte 파일을 불러올 수 있게 한다. 빌드가 쓰는 esbuild-svelte는 Vite에서 쓸 수 없어
 * 같은 Svelte 컴파일러를 직접 부른다.
 */
const svelte: Plugin = {
	name: "armarium-svelte",
	transform(code, id) {
		if (!id.endsWith(".svelte")) return;
		const { js } = compile(code, { filename: id, css: "injected", generate: "client" });
		return { code: js.code, map: js.map };
	},
};

// 기본 환경은 node다. 컴포넌트를 마운트하는 테스트만 파일 첫 줄의 @vitest-environment 주석으로 jsdom을 고른다.
export default defineConfig({
	plugins: [svelte],
	// browser 조건이 없으면 svelte가 mount를 지원하지 않는 서버용 모듈로 연결된다.
	resolve: { conditions: ["browser"] },
	test: {
		environment: "node",
		include: ["test/**/*.test.ts"],
		exclude: ["test/smoke/**"],
	},
});
