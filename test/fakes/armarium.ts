import { Armarium, type ArmariumDeps } from "../../src/core/armarium";
import { MemoryClaude } from "./memory-claude";
import { MemorySource } from "./memory-source";
import { MemoryVault } from "./memory-vault";

/** 테스트에서 쓰는 오늘 날짜. */
export const TEST_TODAY = "2026-12-15";

/**
 * 메모리 가짜 포트로 핵심 모듈을 만든다. 테스트는 확인할 의존성만 넘기고 나머지는 기본값을 쓴다.
 * 핵심 모듈에 의존성이 늘면 기본값을 여기에만 더한다.
 */
export function testArmarium(overrides: Partial<ArmariumDeps> = {}): Armarium {
	return new Armarium({
		vault: new MemoryVault(),
		sources: [new MemorySource("yes24", [])],
		claude: new MemoryClaude(),
		categories: () => [],
		today: () => TEST_TODAY,
		...overrides,
	});
}
