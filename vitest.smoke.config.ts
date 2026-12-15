import { defineConfig } from "vitest/config";

// 빌드한 main.js가 있어야 돌아가므로 기본 테스트와 나눠 npm run test:smoke로 돌린다.
export default defineConfig({
	test: {
		environment: "jsdom",
		include: ["test/smoke/**/*.test.ts"],
	},
});
