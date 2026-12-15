import type { HttpGetBytes } from "../sources/http";
import { type Rgb, representativeColor } from "./synthetic-spine";

/** 표지 주소에서 대표색을 뽑는다. 불러오지 못하면 undefined를 돌려준다. */
export type CoverColorLoader = (coverUrl: string) => Promise<Rgb | undefined>;

/** 대표색은 작게 줄인 표지에서 센다. 큰 표지를 그대로 세면 책이 많은 책장에서 느려진다. */
const SAMPLE_PX = 32;

/**
 * 표지 바이트를 받아 대표색을 뽑는 함수를 만든다. canvas가 교차 출처 이미지를 읽지 못하는 출처도 있어
 * img 요소 대신 requestUrl로 받은 바이트를 디코딩한다. 같은 표지는 한 번만 받고, 실패한 표지는
 * 기억하지 않아 책장을 다시 열면 다시 시도한다.
 */
export function coverColorLoader(getBytes: HttpGetBytes): CoverColorLoader {
	const cache = new Map<string, Promise<Rgb | undefined>>();
	return (coverUrl) => {
		let color = cache.get(coverUrl);
		if (!color) {
			color = colorOf(getBytes, coverUrl).catch((error: unknown) => {
				cache.delete(coverUrl);
				console.warn("Armarium: 표지 대표색을 뽑지 못함", coverUrl, error);
				return undefined;
			});
			cache.set(coverUrl, color);
		}
		return color;
	};
}

async function colorOf(getBytes: HttpGetBytes, coverUrl: string): Promise<Rgb | undefined> {
	const { status, bytes } = await getBytes(coverUrl);
	if (status < 200 || status >= 300) throw new Error(`HTTP ${status}`);
	const bitmap = await createImageBitmap(new Blob([bytes]));
	try {
		const canvas = document.createElement("canvas");
		canvas.width = SAMPLE_PX;
		canvas.height = SAMPLE_PX;
		const context = canvas.getContext("2d");
		if (!context) throw new Error("canvas 2d 컨텍스트를 만들지 못함");
		context.drawImage(bitmap, 0, 0, SAMPLE_PX, SAMPLE_PX);
		return representativeColor(context.getImageData(0, 0, SAMPLE_PX, SAMPLE_PX).data);
	} finally {
		bitmap.close();
	}
}
